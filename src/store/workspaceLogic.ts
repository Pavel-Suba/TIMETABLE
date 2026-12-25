import type {
  FamilyProfile,
  FamilyWorkspaceState,
  InboxItem,
  Project,
  ReviewRating,
  ScheduleItem,
  WeeklyTemplateItem,
} from '../types/models';
import { addDays, getTodayISO } from '../utils/dates';
import { calculateNextReview } from '../utils/learning';

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Automaticky naplní týden z týdenní šablony profilu, pokud ještě nebyl materializován.
 * Ruční změny a mazání v už otevřeném týdnu zůstávají zachovány.
 */
export function ensureWeekMaterialized(
  state: FamilyWorkspaceState,
  profileId: string,
  weekStartISO: string
): FamilyWorkspaceState {
  const key = `${profileId}_${weekStartISO}`;
  if (state.materializedWeeks[key]) {
    return state;
  }

  const activeTemplates = state.weeklyTemplates.filter(
    (t) => t.profileId === profileId && t.active
  );

  const newItems: ScheduleItem[] = activeTemplates.map((tpl, index) => {
    const date = addDays(weekStartISO, tpl.dayOfWeek - 1);
    return {
      id: generateId(`sched-${tpl.dayOfWeek}`),
      profileId,
      date,
      bandId: tpl.bandId,
      order: index + 1,
      sourceTemplateId: tpl.id,
      projectId: tpl.projectId,
      title: tpl.title,
      iconKey: tpl.iconKey,
      color: tpl.color,
      launchUrl: tpl.launchUrl,
      launchLabel: tpl.launchLabel,
      recommendedMinutes: tpl.recommendedMinutes,
      suggestedTimeLabel: tpl.suggestedTimeLabel,
      status: 'todo',
      isRoutine: tpl.isRoutine,
      isReview: false,
    };
  });

  return {
    ...state,
    scheduleItems: [...state.scheduleItems, ...newItems],
    materializedWeeks: {
      ...state.materializedWeeks,
      [key]: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Aplikuje aktuální šablonu na vybraný týden:
 * - Zachová všechny ručně přidané i již splněné položky.
 * - Aktualizuje dosud nesplněné položky ze šablony a doplní nově přidané položky šablony.
 */
export function syncTemplateToWeek(
  state: FamilyWorkspaceState,
  profileId: string,
  weekStartISO: string
): FamilyWorkspaceState {
  const weekDates = new Set(Array.from({ length: 7 }, (_, i) => addDays(weekStartISO, i)));
  const activeTemplates = state.weeklyTemplates.filter(
    (t) => t.profileId === profileId && t.active
  );
  const activeTplMap = new Map(activeTemplates.map((t) => [t.id, t]));

  // Ponecháme položky mimo tento týden, jiných profilů, už splněné, opakovací, nebo ručně vytvořené
  const keptItems = state.scheduleItems.filter((item) => {
    if (item.profileId !== profileId || !weekDates.has(item.date)) return true;
    if (!item.sourceTemplateId) return true;
    if (item.status === 'done') return true;
    // Pokud šablona stále existuje, aktualizujeme ji níže; pokud byla smazána/vypnuta, vyřadíme
    return activeTplMap.has(item.sourceTemplateId);
  });

  const updatedExisting = keptItems.map((item) => {
    if (
      item.profileId !== profileId ||
      !weekDates.has(item.date) ||
      !item.sourceTemplateId ||
      item.status === 'done'
    ) {
      return item;
    }
    const tpl = activeTplMap.get(item.sourceTemplateId);
    if (!tpl) return item;
    return {
      ...item,
      date: addDays(weekStartISO, tpl.dayOfWeek - 1),
      bandId: tpl.bandId,
      title: tpl.title,
      iconKey: tpl.iconKey,
      color: tpl.color,
      projectId: tpl.projectId,
      launchUrl: tpl.launchUrl,
      launchLabel: tpl.launchLabel,
      recommendedMinutes: tpl.recommendedMinutes,
      suggestedTimeLabel: tpl.suggestedTimeLabel,
      isRoutine: tpl.isRoutine,
    };
  });

  const existingTemplateKeys = new Set(
    updatedExisting
      .filter((i) => i.profileId === profileId && weekDates.has(i.date) && i.sourceTemplateId)
      .map((i) => `${i.sourceTemplateId}_${i.date}`)
  );

  const addedFromTemplates: ScheduleItem[] = [];
  activeTemplates.forEach((tpl, index) => {
    const date = addDays(weekStartISO, tpl.dayOfWeek - 1);
    const key = `${tpl.id}_${date}`;
    if (!existingTemplateKeys.has(key)) {
      addedFromTemplates.push({
        id: generateId(`sched-${tpl.dayOfWeek}`),
        profileId,
        date,
        bandId: tpl.bandId,
        order: 100 + index,
        sourceTemplateId: tpl.id,
        projectId: tpl.projectId,
        title: tpl.title,
        iconKey: tpl.iconKey,
        color: tpl.color,
        launchUrl: tpl.launchUrl,
        launchLabel: tpl.launchLabel,
        recommendedMinutes: tpl.recommendedMinutes,
        suggestedTimeLabel: tpl.suggestedTimeLabel,
        status: 'todo',
        isRoutine: tpl.isRoutine,
        isReview: false,
      });
    }
  });

  return {
    ...state,
    scheduleItems: [...updatedExisting, ...addedFromTemplates],
    materializedWeeks: {
      ...state.materializedWeeks,
      [`${profileId}_${weekStartISO}`]: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Označí blok jako hotový / nehotový a přičte/odečte čas do projektu + hvězdičku v dětském módu.
 */
export function toggleScheduleItemDone(
  state: FamilyWorkspaceState,
  itemId: string,
  actualMinutesOverride?: number
): FamilyWorkspaceState {
  const target = state.scheduleItems.find((i) => i.id === itemId);
  if (!target) return state;

  const profile = state.profiles.find((p) => p.id === target.profileId);
  const markingDone = target.status !== 'done';
  const loggedDuration = actualMinutesOverride ?? target.actualMinutes ?? target.recommendedMinutes;

  const scheduleItems = state.scheduleItems.map((item) => {
    if (item.id !== itemId) return item;
    if (markingDone) {
      return {
        ...item,
        status: 'done' as const,
        actualMinutes: loggedDuration,
        starsEarned: profile?.mode === 'child' ? 1 : undefined,
        completedAt: new Date().toISOString(),
      };
    }
    return {
      ...item,
      status: 'todo' as const,
      starsEarned: undefined,
      completedAt: undefined,
    };
  });

  const projects = state.projects.map((proj) => {
    if (!target.projectId || proj.id !== target.projectId) return proj;
    const delta = markingDone ? loggedDuration : -(target.actualMinutes ?? target.recommendedMinutes);
    return {
      ...proj,
      loggedMinutes: Math.max(0, proj.loggedMinutes + delta),
    };
  });

  return {
    ...state,
    scheduleItems,
    projects,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Dokončí studijní blok s hodnocením učiva, uloží záložku "Kde jsem skončil"
 * a automaticky vloží grafický opakovací blok do budoucího rozvrhu podle křivky zapomínání.
 */
export function completeLearningSession(
  state: FamilyWorkspaceState,
  params: {
    itemId: string;
    rating?: ReviewRating;
    bookmarkNote?: string;
    updatedLaunchUrl?: string;
    scheduleReview: boolean;
    reviewBandId?: string;
    actualMinutes?: number;
  }
): FamilyWorkspaceState {
  const target = state.scheduleItems.find((i) => i.id === params.itemId);
  if (!target) return state;

  // Nejprve označíme jako hotové (pokud ještě není)
  let nextState =
    target.status === 'done'
      ? state
      : toggleScheduleItemDone(state, params.itemId, params.actualMinutes);

  const project = target.projectId
    ? nextState.projects.find((p) => p.id === target.projectId)
    : undefined;

  const completedDate = target.date || getTodayISO();

  if (project) {
    let nextSR = project.spacedRepetition;
    let reviewBlockToInsert: ScheduleItem | null = null;

    if (params.scheduleReview && params.rating) {
      const calc = calculateNextReview(project.spacedRepetition, params.rating, completedDate);
      nextSR = calc.nextState;

      const profile = nextState.profiles.find((p) => p.id === target.profileId);
      const fallbackBand =
        params.reviewBandId ??
        target.bandId ??
        profile?.timeBands[profile.timeBands.length - 1]?.id ??
        'evening';

      reviewBlockToInsert = {
        id: generateId('review'),
        profileId: target.profileId,
        date: calc.nextState.nextReviewDate!,
        bandId: fallbackBand,
        order: 0,
        projectId: project.id,
        title: `Opakování: ${project.title}`,
        iconKey: 'brain',
        color: project.color,
        launchUrl: params.updatedLaunchUrl?.trim() || project.launchUrl,
        launchLabel: project.launchLabel,
        note: params.bookmarkNote?.trim() || project.lastBookmarkNote,
        recommendedMinutes: Math.min(20, Math.max(10, Math.round(project.defaultMinutes / 2))),
        suggestedTimeLabel: target.suggestedTimeLabel,
        status: 'todo',
        isRoutine: false,
        isReview: true,
        reviewStep: calc.reviewStep,
      };
    }

    const updatedProjects = nextState.projects.map((p) => {
      if (p.id !== project.id) return p;
      return {
        ...p,
        lastBookmarkNote:
          params.bookmarkNote !== undefined && params.bookmarkNote.trim() !== ''
            ? params.bookmarkNote.trim()
            : p.lastBookmarkNote,
        launchUrl:
          params.updatedLaunchUrl !== undefined && params.updatedLaunchUrl.trim() !== ''
            ? params.updatedLaunchUrl.trim()
            : p.launchUrl,
        spacedRepetition: nextSR,
      };
    });

    const updatedSchedule = reviewBlockToInsert
      ? [...nextState.scheduleItems, reviewBlockToInsert]
      : nextState.scheduleItems;

    nextState = {
      ...nextState,
      projects: updatedProjects,
      scheduleItems: updatedSchedule,
      updatedAt: new Date().toISOString(),
    };
  } else if (params.bookmarkNote?.trim()) {
    nextState = {
      ...nextState,
      scheduleItems: nextState.scheduleItems.map((i) =>
        i.id === params.itemId ? { ...i, note: params.bookmarkNote?.trim() } : i
      ),
      updatedAt: new Date().toISOString(),
    };
  }

  return nextState;
}

/**
 * Přesune všechny nedokončené ne-rutinní úkoly ze včerejška na dnešek (nebo do Šuplíku).
 */
export function rolloverUnfinishedItems(
  state: FamilyWorkspaceState,
  profileId: string,
  fromDateISO: string,
  target: 'today' | 'inbox',
  todayISO = getTodayISO()
): FamilyWorkspaceState {
  const candidates = state.scheduleItems.filter(
    (i) =>
      i.profileId === profileId &&
      i.date === fromDateISO &&
      i.status === 'todo' &&
      !i.isRoutine
  );
  if (candidates.length === 0) return state;

  if (target === 'today') {
    const candidateIds = new Set(candidates.map((c) => c.id));
    return {
      ...state,
      scheduleItems: state.scheduleItems.map((item) =>
        candidateIds.has(item.id) ? { ...item, date: todayISO } : item
      ),
      updatedAt: new Date().toISOString(),
    };
  }

  const candidateIds = new Set(candidates.map((c) => c.id));
  const movedToInbox: InboxItem[] = candidates.map((c) => ({
    id: generateId('inbox'),
    profileId,
    title: c.title,
    projectId: c.projectId,
    color: c.color,
    iconKey: c.iconKey,
    recommendedMinutes: c.recommendedMinutes,
    suggestedTimeLabel: c.suggestedTimeLabel,
    launchUrl: c.launchUrl,
    launchLabel: c.launchLabel,
    note: c.note,
    createdAt: todayISO,
  }));

  return {
    ...state,
    scheduleItems: state.scheduleItems.filter((i) => !candidateIds.has(i.id)),
    inboxItems: [...movedToInbox, ...state.inboxItems],
    updatedAt: new Date().toISOString(),
  };
}

export function scheduleInboxItem(
  state: FamilyWorkspaceState,
  inboxId: string,
  dateISO: string,
  bandId: string
): FamilyWorkspaceState {
  const item = state.inboxItems.find((i) => i.id === inboxId);
  if (!item) return state;

  const newScheduleItem: ScheduleItem = {
    id: generateId('sched'),
    profileId: item.profileId,
    date: dateISO,
    bandId,
    order: state.scheduleItems.length + 1,
    projectId: item.projectId,
    title: item.title,
    iconKey: item.iconKey,
    color: item.color,
    launchUrl: item.launchUrl,
    launchLabel: item.launchLabel,
    note: item.note,
    recommendedMinutes: item.recommendedMinutes,
    suggestedTimeLabel: item.suggestedTimeLabel,
    status: 'todo',
    isRoutine: false,
    isReview: false,
  };

  return {
    ...state,
    inboxItems: state.inboxItems.filter((i) => i.id !== inboxId),
    scheduleItems: [...state.scheduleItems, newScheduleItem],
    updatedAt: new Date().toISOString(),
  };
}

export function upsertProfile(
  state: FamilyWorkspaceState,
  profile: FamilyProfile
): FamilyWorkspaceState {
  const exists = state.profiles.some((p) => p.id === profile.id);
  const profiles = exists
    ? state.profiles.map((p) => (p.id === profile.id ? profile : p))
    : [...state.profiles, profile];
  return {
    ...state,
    profiles,
    updatedAt: new Date().toISOString(),
  };
}

export function upsertProject(
  state: FamilyWorkspaceState,
  project: Project
): FamilyWorkspaceState {
  const exists = state.projects.some((p) => p.id === project.id);
  const projects = exists
    ? state.projects.map((p) => (p.id === project.id ? project : p))
    : [...state.projects, project];
  return {
    ...state,
    projects,
    updatedAt: new Date().toISOString(),
  };
}

export function upsertTemplateItem(
  state: FamilyWorkspaceState,
  item: WeeklyTemplateItem
): FamilyWorkspaceState {
  const exists = state.weeklyTemplates.some((t) => t.id === item.id);
  const weeklyTemplates = exists
    ? state.weeklyTemplates.map((t) => (t.id === item.id ? item : t))
    : [...state.weeklyTemplates, item];
  return {
    ...state,
    weeklyTemplates,
    updatedAt: new Date().toISOString(),
  };
}

export interface ProfileDeletionSummary {
  scheduleItems: number;
  weeklyTemplates: number;
  inboxItems: number;
  projects: number;
}

export function canDeleteProfile(
  state: FamilyWorkspaceState,
  profileId: string
): { allowed: boolean; reason?: string } {
  const target = state.profiles.find((p) => p.id === profileId);
  if (!target) {
    return { allowed: false, reason: 'Profil nebyl nalezen.' };
  }
  if (state.profiles.length <= 1) {
    return { allowed: false, reason: 'Musí zůstat alespoň jeden profil.' };
  }
  if (target.mode === 'adult') {
    const adultCount = state.profiles.filter((p) => p.mode === 'adult').length;
    if (adultCount <= 1) {
      return {
        allowed: false,
        reason: 'Musí zůstat alespoň 1 dospělý profil.',
      };
    }
  }
  return { allowed: true };
}

export function getProfileDeletionSummary(
  state: FamilyWorkspaceState,
  profileId: string
): ProfileDeletionSummary {
  return {
    scheduleItems: state.scheduleItems.filter((i) => i.profileId === profileId).length,
    weeklyTemplates: state.weeklyTemplates.filter((t) => t.profileId === profileId).length,
    inboxItems: state.inboxItems.filter((i) => i.profileId === profileId).length,
    projects: state.projects.filter((p) => p.profileId === profileId).length,
  };
}

export function deleteProfile(
  state: FamilyWorkspaceState,
  profileId: string
): FamilyWorkspaceState {
  if (!canDeleteProfile(state, profileId).allowed) {
    return state;
  }

  const remaining = state.profiles.filter((p) => p.id !== profileId);
  const nextActiveProfileId =
    state.activeProfileId === profileId
      ? (remaining.find((p) => p.mode === 'adult') ?? remaining[0]).id
      : state.activeProfileId;

  const weekKeyPrefix = `${profileId}_`;
  const materializedWeeks = Object.fromEntries(
    Object.entries(state.materializedWeeks).filter(
      ([key]) =>
        !(
          key.startsWith(weekKeyPrefix) &&
          /^\d{4}-\d{2}-\d{2}$/.test(key.slice(weekKeyPrefix.length))
        )
    )
  );

  return {
    ...state,
    profiles: remaining,
    activeProfileId: nextActiveProfileId,
    projects: state.projects.filter((p) => p.profileId !== profileId),
    weeklyTemplates: state.weeklyTemplates.filter((t) => t.profileId !== profileId),
    scheduleItems: state.scheduleItems.filter((i) => i.profileId !== profileId),
    inboxItems: state.inboxItems.filter((i) => i.profileId !== profileId),
    materializedWeeks,
    updatedAt: new Date().toISOString(),
  };
}


import type {
  AccentColor,
  DayOfWeek,
  FamilyWorkspaceState,
  IconKey,
  InboxItem,
  Project,
  ScheduleItem,
  WeeklyTemplateItem,
} from '../types/models';
import { generateId } from '../store/workspaceLogic';
import { getTodayISO } from '../utils/dates';
import {
  ALLOWED_ACCENT_COLORS,
  ALLOWED_ICON_KEYS,
  MAX_PROPOSALS_PER_TURN,
} from './schemas';
import type { PlannerProposal, ProposalEntityType, ProposalOperation } from './types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_COLORS = new Set<string>(ALLOWED_ACCENT_COLORS);
const VALID_ICONS = new Set<string>(ALLOWED_ICON_KEYS);
const VALID_ENTITIES = new Set<string>(['schedule', 'inbox', 'project', 'template']);
const VALID_OPS = new Set<string>(['create', 'update', 'move', 'delete']);

export function validateAndNormalizeProposals(
  rawProposals: unknown[],
  state: FamilyWorkspaceState,
  defaultProfileId: string,
  todayISO = getTodayISO()
): { proposals: PlannerProposal[]; warnings: string[] } {
  const warnings: string[] = [];
  const profileMap = new Map(state.profiles.map((p) => [p.id, p]));
  const scheduleIds = new Set(state.scheduleItems.map((i) => i.id));
  const inboxIds = new Set(state.inboxItems.map((i) => i.id));
  const projectIds = new Set(state.projects.map((p) => p.id));
  const templateIds = new Set(state.weeklyTemplates.map((t) => t.id));

  const fallbackProfile =
    profileMap.get(defaultProfileId) ??
    state.profiles.find((p) => p.mode === 'adult') ??
    state.profiles[0];

  const capped = rawProposals.slice(0, MAX_PROPOSALS_PER_TURN);
  if (rawProposals.length > MAX_PROPOSALS_PER_TURN) {
    warnings.push(`Počet návrhů omezen na ${MAX_PROPOSALS_PER_TURN} položek pro bezpečnost.`);
  }

  const proposals: PlannerProposal[] = [];

  for (const raw of capped) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;

    const entityType = String(obj.entityType ?? '') as ProposalEntityType;
    const operation = String(obj.operation ?? '') as ProposalOperation;
    if (!VALID_ENTITIES.has(entityType) || !VALID_OPS.has(operation)) {
      warnings.push('Neplatný typ akce v návrhu byl přeskočen.');
      continue;
    }

    const rawProfileId = typeof obj.profileId === 'string' ? obj.profileId : '';
    const profile = profileMap.get(rawProfileId) ?? fallbackProfile;
    if (!profile) continue;
    if (rawProfileId && !profileMap.has(rawProfileId)) {
      warnings.push(`Neznámý profil "${rawProfileId}" byl přesměrován na ${profile.name}.`);
    }

    const targetId = typeof obj.targetId === 'string' ? obj.targetId.trim() : undefined;
    if (operation !== 'create') {
      const exists =
        (entityType === 'schedule' && targetId && scheduleIds.has(targetId)) ||
        (entityType === 'inbox' && targetId && inboxIds.has(targetId)) ||
        (entityType === 'project' && targetId && projectIds.has(targetId)) ||
        (entityType === 'template' && targetId && templateIds.has(targetId));

      if (!exists) {
        warnings.push(`Akce ${operation} (${entityType}) přeskočena — cílová položka neexistuje.`);
        continue;
      }
    }

    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 140) : '';
    if (!title && operation === 'create') {
      warnings.push('Návrh bez názvu byl přeskočen.');
      continue;
    }

    // Clamp minutes 5..480
    let recommendedMinutes: number | undefined;
    if (typeof obj.recommendedMinutes === 'number' && Number.isFinite(obj.recommendedMinutes)) {
      recommendedMinutes = Math.min(480, Math.max(5, Math.round(obj.recommendedMinutes)));
    } else if (operation === 'create' && entityType !== 'project') {
      recommendedMinutes = profile.mode === 'child' ? 15 : 30;
    }

    // Extract suggestedTimeLabel early so we can infer/verify bandId
    const suggestedTimeLabel =
      typeof obj.suggestedTimeLabel === 'string' && obj.suggestedTimeLabel.trim()
        ? obj.suggestedTimeLabel.trim().slice(0, 40)
        : undefined;

    // Smart bandId validation: exact id → case-insensitive id/label/CS-EN alias → time inference → fallback
    const validBandIds = profile.timeBands.map((b) => b.id);
    const rawBandId = typeof obj.bandId === 'string' ? obj.bandId.trim() : undefined;
    let bandId = rawBandId && validBandIds.includes(rawBandId) ? rawBandId : undefined;

    const normalizeText = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    const BAND_ALIASES: Record<string, string> = {
      rano: 'morning',
      morning: 'morning',
      dopoledne: 'forenoon',
      forenoon: 'forenoon',
      'late morning': 'forenoon',
      poledne: 'afternoon',
      midday: 'afternoon',
      noon: 'afternoon',
      odpoledne: 'afternoon',
      afternoon: 'afternoon',
      vecer: 'evening',
      evening: 'evening',
      noc: 'evening',
      night: 'evening',
    };

    const parseFirstHour = (label?: string): number | undefined => {
      if (!label) return undefined;
      const m = label.match(/\b(\d{1,2}):(\d{2})\b/);
      if (!m) return undefined;
      const h = Number(m[1]);
      return h >= 0 && h <= 23 ? h : undefined;
    };

    const inferBandFromHour = (hour?: number): string | undefined => {
      if (hour === undefined) return undefined;
      const target =
        hour < 9 ? 'morning' : hour < 12 ? 'forenoon' : hour < 18 ? 'afternoon' : 'evening';
      return validBandIds.includes(target) ? target : undefined;
    };

    if (!bandId && rawBandId) {
      const norm = normalizeText(rawBandId);
      const byLabel = profile.timeBands.find(
        (b) => normalizeText(b.id) === norm || normalizeText(b.label) === norm
      );
      if (byLabel) {
        bandId = byLabel.id;
      } else if (BAND_ALIASES[norm] && validBandIds.includes(BAND_ALIASES[norm])) {
        bandId = BAND_ALIASES[norm];
      }
    }

    const inferredHour = parseFirstHour(suggestedTimeLabel);
    const inferredBand = inferBandFromHour(inferredHour);

    if (!bandId && (entityType === 'schedule' || entityType === 'template') && operation === 'create') {
      if (inferredBand) {
        bandId = inferredBand;
        if (rawBandId) {
          warnings.push(`Neznámé pásmo "${rawBandId}" upraveno podle času na "${bandId}".`);
        }
      } else {
        bandId = validBandIds[0] ?? 'morning';
        if (rawBandId) {
          warnings.push(`Neznámé pásmo "${rawBandId}" upraveno na ${bandId}.`);
        }
      }
    } else if (!bandId && rawBandId) {
      bandId = inferredBand ?? validBandIds[0] ?? 'morning';
      warnings.push(`Neznámé pásmo "${rawBandId}" upraveno na ${bandId}.`);
    }

    // Sanity check: don't leave clearly afternoon/evening activities (13:00+) inside 'morning'
    if (
      bandId === 'morning' &&
      inferredHour !== undefined &&
      inferredHour >= 13 &&
      inferredBand &&
      inferredBand !== 'morning'
    ) {
      warnings.push(`Pásmo upraveno z "morning" na "${inferredBand}" podle času "${suggestedTimeLabel}".`);
      bandId = inferredBand;
    }

    // Validate ISO date
    let date = typeof obj.date === 'string' ? obj.date.trim() : undefined;
    if (date && !ISO_DATE_RE.test(date)) {
      warnings.push(`Neplatný formát data "${date}" opraven na dnešek.`);
      date = todayISO;
    } else if (!date && entityType === 'schedule' && operation === 'create') {
      date = todayISO;
    }

    // Validate dayOfWeek for template
    let dayOfWeek: DayOfWeek | undefined;
    if (entityType === 'template') {
      if (typeof obj.dayOfWeek === 'number' && Number.isFinite(obj.dayOfWeek)) {
        dayOfWeek = Math.min(7, Math.max(1, Math.round(obj.dayOfWeek))) as DayOfWeek;
      } else if (operation === 'create') {
        dayOfWeek = 1;
      }
    }

    // Validate optional projectId
    const rawProjectId = typeof obj.projectId === 'string' ? obj.projectId.trim() : undefined;
    const projectId = rawProjectId && projectIds.has(rawProjectId) ? rawProjectId : undefined;

    // Validate color & iconKey
    const rawColor = typeof obj.color === 'string' ? obj.color : '';
    const color: AccentColor | undefined = VALID_COLORS.has(rawColor)
      ? (rawColor as AccentColor)
      : operation === 'create'
        ? profile.mode === 'child'
          ? 'amber'
          : 'teal'
        : undefined;

    const rawIcon = typeof obj.iconKey === 'string' ? obj.iconKey : '';
    const iconKey: IconKey | undefined = VALID_ICONS.has(rawIcon)
      ? (rawIcon as IconKey)
      : operation === 'create'
        ? profile.mode === 'child'
          ? 'star'
          : 'briefcase'
        : undefined;

    // Sanitize launchUrl (strictly http/https)
    let launchUrl: string | undefined;
    if (typeof obj.launchUrl === 'string' && obj.launchUrl.trim()) {
      const candidate = obj.launchUrl.trim();
      if (/^https?:\/\//i.test(candidate)) {
        launchUrl = candidate;
      } else {
        warnings.push('Nebezpečná URL (mimo http/https) byla z návrhu odstraněna.');
      }
    }

    // Validate deadlineDate
    let deadlineDate = typeof obj.deadlineDate === 'string' ? obj.deadlineDate.trim() : undefined;
    if (deadlineDate && !ISO_DATE_RE.test(deadlineDate)) {
      deadlineDate = undefined;
    }

    const milestones = Array.isArray(obj.milestones)
      ? obj.milestones
          .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
          .map((m) => m.trim().slice(0, 120))
          .slice(0, 15)
      : undefined;

    proposals.push({
      id: generateId('prop'),
      entityType,
      operation,
      profileId: profile.id,
      targetId,
      title: title || '(bez názvu)',
      date,
      bandId,
      dayOfWeek,
      recommendedMinutes,
      suggestedTimeLabel:
        typeof obj.suggestedTimeLabel === 'string' && obj.suggestedTimeLabel.trim()
          ? obj.suggestedTimeLabel.trim().slice(0, 40)
          : undefined,
      projectId,
      color,
      iconKey,
      note:
        typeof obj.note === 'string' && obj.note.trim()
          ? obj.note.trim().slice(0, 300)
          : undefined,
      description:
        typeof obj.description === 'string' && obj.description.trim()
          ? obj.description.trim().slice(0, 300)
          : undefined,
      launchUrl,
      launchLabel:
        typeof obj.launchLabel === 'string' && obj.launchLabel.trim()
          ? obj.launchLabel.trim().slice(0, 60)
          : undefined,
      isRoutine: typeof obj.isRoutine === 'boolean' ? obj.isRoutine : undefined,
      isLearning: typeof obj.isLearning === 'boolean' ? obj.isLearning : undefined,
      deadlineEnabled: typeof obj.deadlineEnabled === 'boolean' ? obj.deadlineEnabled : undefined,
      deadlineDate,
      milestones,
      reason:
        typeof obj.reason === 'string' && obj.reason.trim()
          ? obj.reason.trim().slice(0, 180)
          : undefined,
      status: 'pending',
    });
  }

  return { proposals, warnings };
}

/**
 * Pojistka proti nechtěným destruktivním nebo hromadným změnám:
 * vyžaduje výslovné potvrzení při mazání, změnách šablony nebo více než 3 položkách najednou.
 */
export function needsSafetyConfirmation(proposals: PlannerProposal[]): boolean {
  const pending = proposals.filter((p) => p.status === 'pending');
  if (pending.length > 3) return true;
  return pending.some((p) => p.operation === 'delete' || p.entityType === 'template');
}

/**
 * Bezpečně aplikuje vybrané potvrzené návrhy na FamilyWorkspaceState (immutabilně).
 */
export function applyProposalsToWorkspace(
  state: FamilyWorkspaceState,
  proposalsToApply: PlannerProposal[],
  todayISO = getTodayISO()
): { nextState: FamilyWorkspaceState; appliedIds: string[] } {
  let scheduleItems = [...state.scheduleItems];
  let inboxItems = [...state.inboxItems];
  let projects = [...state.projects];
  let weeklyTemplates = [...state.weeklyTemplates];
  const appliedIds: string[] = [];

  for (const prop of proposalsToApply) {
    if (prop.status !== 'pending') continue;
    const profile = state.profiles.find((p) => p.id === prop.profileId);
    if (!profile) continue;
    const defaultBand = profile.timeBands[0]?.id ?? 'morning';

    if (prop.entityType === 'schedule') {
      if (prop.operation === 'create') {
        const newItem: ScheduleItem = {
          id: generateId('sched-ai'),
          profileId: prop.profileId,
          date: prop.date && ISO_DATE_RE.test(prop.date) ? prop.date : todayISO,
          bandId: prop.bandId || defaultBand,
          order: scheduleItems.length + 1,
          projectId: prop.projectId,
          title: prop.title,
          iconKey: prop.iconKey ?? (profile.mode === 'child' ? 'star' : 'briefcase'),
          color: prop.color ?? (profile.mode === 'child' ? 'amber' : 'teal'),
          launchUrl: prop.launchUrl,
          launchLabel: prop.launchLabel,
          note: prop.note,
          recommendedMinutes: Math.min(480, Math.max(5, prop.recommendedMinutes ?? 30)),
          suggestedTimeLabel: prop.suggestedTimeLabel,
          status: 'todo',
          isRoutine: Boolean(prop.isRoutine),
          isReview: false,
        };
        scheduleItems.push(newItem);
        appliedIds.push(prop.id);
      } else if ((prop.operation === 'update' || prop.operation === 'move') && prop.targetId) {
        let matched = false;
        scheduleItems = scheduleItems.map((item) => {
          if (item.id !== prop.targetId) return item;
          matched = true;
          return {
            ...item,
            profileId: prop.profileId || item.profileId,
            date: prop.date && ISO_DATE_RE.test(prop.date) ? prop.date : item.date,
            bandId: prop.bandId || item.bandId,
            title: prop.title || item.title,
            recommendedMinutes:
              prop.recommendedMinutes !== undefined
                ? Math.min(480, Math.max(5, prop.recommendedMinutes))
                : item.recommendedMinutes,
            suggestedTimeLabel:
              prop.suggestedTimeLabel !== undefined
                ? prop.suggestedTimeLabel
                : item.suggestedTimeLabel,
            projectId: prop.projectId !== undefined ? prop.projectId : item.projectId,
            color: prop.color ?? item.color,
            iconKey: prop.iconKey ?? item.iconKey,
            note: prop.note !== undefined ? prop.note : item.note,
            launchUrl: prop.launchUrl !== undefined ? prop.launchUrl : item.launchUrl,
            launchLabel: prop.launchLabel !== undefined ? prop.launchLabel : item.launchLabel,
            isRoutine: prop.isRoutine !== undefined ? prop.isRoutine : item.isRoutine,
          };
        });
        if (matched) appliedIds.push(prop.id);
      } else if (prop.operation === 'delete' && prop.targetId) {
        const before = scheduleItems.length;
        scheduleItems = scheduleItems.filter((i) => i.id !== prop.targetId);
        if (scheduleItems.length < before) appliedIds.push(prop.id);
      }
    } else if (prop.entityType === 'inbox') {
      if (prop.operation === 'create') {
        const newInbox: InboxItem = {
          id: generateId('inbox-ai'),
          profileId: prop.profileId,
          title: prop.title,
          projectId: prop.projectId,
          color: prop.color ?? 'teal',
          iconKey: prop.iconKey ?? 'briefcase',
          recommendedMinutes: Math.min(480, Math.max(5, prop.recommendedMinutes ?? 30)),
          suggestedTimeLabel: prop.suggestedTimeLabel,
          launchUrl: prop.launchUrl,
          launchLabel: prop.launchLabel,
          note: prop.note,
          createdAt: todayISO,
        };
        inboxItems = [newInbox, ...inboxItems];
        appliedIds.push(prop.id);
      } else if (prop.operation === 'move' && prop.targetId) {
        // Přesun ze Šuplíku do rozvrhu
        const found = inboxItems.find((i) => i.id === prop.targetId);
        if (found) {
          inboxItems = inboxItems.filter((i) => i.id !== prop.targetId);
          scheduleItems.push({
            id: generateId('sched-ai'),
            profileId: prop.profileId || found.profileId,
            date: prop.date && ISO_DATE_RE.test(prop.date) ? prop.date : todayISO,
            bandId: prop.bandId || defaultBand,
            order: scheduleItems.length + 1,
            projectId: prop.projectId ?? found.projectId,
            title: prop.title || found.title,
            iconKey: prop.iconKey ?? found.iconKey,
            color: prop.color ?? found.color,
            launchUrl: prop.launchUrl ?? found.launchUrl,
            launchLabel: prop.launchLabel ?? found.launchLabel,
            note: prop.note ?? found.note,
            recommendedMinutes: prop.recommendedMinutes ?? found.recommendedMinutes,
            suggestedTimeLabel: prop.suggestedTimeLabel ?? found.suggestedTimeLabel,
            status: 'todo',
            isRoutine: false,
            isReview: false,
          });
          appliedIds.push(prop.id);
        }
      } else if (prop.operation === 'update' && prop.targetId) {
        let matched = false;
        inboxItems = inboxItems.map((item) => {
          if (item.id !== prop.targetId) return item;
          matched = true;
          return {
            ...item,
            title: prop.title || item.title,
            recommendedMinutes: prop.recommendedMinutes ?? item.recommendedMinutes,
            note: prop.note !== undefined ? prop.note : item.note,
            projectId: prop.projectId !== undefined ? prop.projectId : item.projectId,
            color: prop.color ?? item.color,
            iconKey: prop.iconKey ?? item.iconKey,
          };
        });
        if (matched) appliedIds.push(prop.id);
      } else if (prop.operation === 'delete' && prop.targetId) {
        const before = inboxItems.length;
        inboxItems = inboxItems.filter((i) => i.id !== prop.targetId);
        if (inboxItems.length < before) appliedIds.push(prop.id);
      }
    } else if (prop.entityType === 'project') {
      if (prop.operation === 'create') {
        const newProj: Project = {
          id: generateId('proj-ai'),
          profileId: prop.profileId,
          title: prop.title,
          description: prop.description ?? prop.note,
          color: prop.color ?? 'teal',
          iconKey: prop.iconKey ?? (prop.isLearning ? 'book' : 'rocket'),
          isLearning: Boolean(prop.isLearning),
          platformPreset: 'custom',
          launchUrl: prop.launchUrl,
          launchLabel: prop.launchLabel,
          defaultMinutes: Math.min(240, Math.max(5, prop.recommendedMinutes ?? 30)),
          deadlineEnabled: Boolean(prop.deadlineEnabled || prop.deadlineDate),
          deadlineDate: prop.deadlineDate,
          loggedMinutes: 0,
          milestones: (prop.milestones ?? []).map((title) => ({
            id: generateId('ms'),
            title,
            done: false,
          })),
          spacedRepetition: {
            enabled: Boolean(prop.isLearning),
            stage: 0,
          },
        };
        projects.push(newProj);
        appliedIds.push(prop.id);
      } else if (prop.operation === 'update' && prop.targetId) {
        let matched = false;
        projects = projects.map((proj) => {
          if (proj.id !== prop.targetId) return proj;
          matched = true;
          const existingTitles = new Set(proj.milestones.map((m) => m.title.toLowerCase()));
          const addedMilestones = (prop.milestones ?? [])
            .filter((t) => !existingTitles.has(t.toLowerCase()))
            .map((title) => ({ id: generateId('ms'), title, done: false }));

          return {
            ...proj,
            title: prop.title || proj.title,
            description: prop.description ?? proj.description,
            deadlineEnabled:
              prop.deadlineEnabled !== undefined ? prop.deadlineEnabled : proj.deadlineEnabled,
            deadlineDate: prop.deadlineDate ?? proj.deadlineDate,
            defaultMinutes: prop.recommendedMinutes ?? proj.defaultMinutes,
            milestones: [...proj.milestones, ...addedMilestones],
          };
        });
        if (matched) appliedIds.push(prop.id);
      } else if (prop.operation === 'delete' && prop.targetId) {
        const before = projects.length;
        projects = projects.filter((p) => p.id !== prop.targetId);
        if (projects.length < before) appliedIds.push(prop.id);
      }
    } else if (prop.entityType === 'template') {
      if (prop.operation === 'create') {
        const newTpl: WeeklyTemplateItem = {
          id: generateId('tpl-ai'),
          profileId: prop.profileId,
          dayOfWeek: prop.dayOfWeek ?? 1,
          bandId: prop.bandId || defaultBand,
          title: prop.title,
          iconKey: prop.iconKey ?? (profile.mode === 'child' ? 'star' : 'briefcase'),
          color: prop.color ?? 'teal',
          projectId: prop.projectId,
          launchUrl: prop.launchUrl,
          launchLabel: prop.launchLabel,
          recommendedMinutes: Math.min(480, Math.max(5, prop.recommendedMinutes ?? 30)),
          suggestedTimeLabel: prop.suggestedTimeLabel,
          isRoutine: prop.isRoutine ?? true,
          active: true,
        };
        weeklyTemplates.push(newTpl);
        appliedIds.push(prop.id);
      } else if ((prop.operation === 'update' || prop.operation === 'move') && prop.targetId) {
        let matched = false;
        weeklyTemplates = weeklyTemplates.map((tpl) => {
          if (tpl.id !== prop.targetId) return tpl;
          matched = true;
          return {
            ...tpl,
            dayOfWeek: prop.dayOfWeek ?? tpl.dayOfWeek,
            bandId: prop.bandId ?? tpl.bandId,
            title: prop.title || tpl.title,
            recommendedMinutes: prop.recommendedMinutes ?? tpl.recommendedMinutes,
            suggestedTimeLabel:
              prop.suggestedTimeLabel !== undefined
                ? prop.suggestedTimeLabel
                : tpl.suggestedTimeLabel,
            isRoutine: prop.isRoutine !== undefined ? prop.isRoutine : tpl.isRoutine,
          };
        });
        if (matched) appliedIds.push(prop.id);
      } else if (prop.operation === 'delete' && prop.targetId) {
        const before = weeklyTemplates.length;
        weeklyTemplates = weeklyTemplates.filter((t) => t.id !== prop.targetId);
        if (weeklyTemplates.length < before) appliedIds.push(prop.id);
      }
    }
  }

  return {
    nextState: {
      ...state,
      scheduleItems,
      inboxItems,
      projects,
      weeklyTemplates,
      updatedAt: new Date().toISOString(),
    },
    appliedIds,
  };
}

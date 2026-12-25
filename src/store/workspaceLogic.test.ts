import { describe, expect, it } from 'vitest';
import { createInitialWorkspaceState } from '../data/seedData';
import {
  canDeleteProfile,
  completeLearningSession,
  deleteProfile,
  ensureWeekMaterialized,
  getProfileDeletionSummary,
  rolloverUnfinishedItems,
  scheduleInboxItem,
  syncTemplateToWeek,
  toggleScheduleItemDone,
} from './workspaceLogic';
import { calculateDeadlinePace, calculateNextReview, getMemoryHealth } from '../utils/learning';
import { buildICSContent } from '../utils/icsExport';
import { addDays, getWeekStartISO, parseSuggestedTime } from '../utils/dates';

describe('Spaced repetition & deadline pacing', () => {
  it('advances intervals on easy/medium and resets on hard', () => {
    const start = { enabled: true, stage: 1 };
    const hard = calculateNextReview(start, 'hard', '2026-12-24');
    expect(hard.intervalDays).toBe(1);
    expect(hard.nextState.nextReviewDate).toBe('2026-12-25');

    const medium = calculateNextReview(start, 'medium', '2026-12-24');
    expect(medium.intervalDays).toBe(7);
    expect(medium.nextState.nextReviewDate).toBe('2026-12-31');

    const easy = calculateNextReview(start, 'easy', '2026-12-24');
    expect(easy.intervalDays).toBe(14);
    expect(easy.nextState.nextReviewDate).toBe('2027-01-07');
  });

  it('reports memory health accurately for due and overdue topics', () => {
    const overdue = getMemoryHealth(
      { enabled: true, stage: 1, nextReviewDate: '2026-12-20' },
      '2026-12-24'
    );
    expect(overdue.level).toBe('overdue');

    const todayDue = getMemoryHealth(
      { enabled: true, stage: 1, nextReviewDate: '2026-12-24' },
      '2026-12-24'
    );
    expect(todayDue.level).toBe('due-soon');
  });

  it('respects toggled-off project deadlines and computes pace when enabled', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const databricks = state.projects.find((p) => p.id === 'proj-databricks')!;
    const paceOn = calculateDeadlinePace(databricks, '2026-12-24');
    expect(paceOn.status).toBe('on-track');
    expect(paceOn.recommendedMinutesPerWeek).toBeGreaterThan(0);

    const paceOff = calculateDeadlinePace({ ...databricks, deadlineEnabled: false }, '2026-12-24');
    expect(paceOff.status).toBe('disabled');
  });
});

describe('Weekly template materialization & schedule logic', () => {
  it('materializes future weeks once and preserves manual deletions', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const nextWeekStart = addDays(getWeekStartISO('2026-12-24'), 7);

    const hydrated = ensureWeekMaterialized(state, 'adult-pavel', nextWeekStart);
    const nextWeekItems = hydrated.scheduleItems.filter(
      (i) => i.profileId === 'adult-pavel' && i.date >= nextWeekStart
    );
    expect(nextWeekItems.length).toBeGreaterThan(0);

    // Ruční smazání 1 položky a opětovné zavolání ensureWeekMaterialized nesmí položku vrátit
    const removedId = nextWeekItems[0].id;
    const afterDelete = {
      ...hydrated,
      scheduleItems: hydrated.scheduleItems.filter((i) => i.id !== removedId),
    };
    const rechecked = ensureWeekMaterialized(afterDelete, 'adult-pavel', nextWeekStart);
    expect(rechecked.scheduleItems.some((i) => i.id === removedId)).toBe(false);
  });

  it('syncs updated weekly templates to current week while preserving completed items', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const weekStart = getWeekStartISO('2026-12-24');
    const targetItem = state.scheduleItems.find(
      (i) => i.profileId === 'adult-pavel' && i.sourceTemplateId && i.date === '2026-12-24'
    )!;

    const doneState = toggleScheduleItemDone(state, targetItem.id);
    const synced = syncTemplateToWeek(doneState, 'adult-pavel', weekStart);
    const stillDone = synced.scheduleItems.find((i) => i.id === targetItem.id);
    expect(stillDone?.status).toBe('done');
  });

  it('awards stars in child mode and logs project minutes in adult mode', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const kidItem = state.scheduleItems.find(
      (i) => i.profileId === 'child-3' && i.status === 'todo'
    )!;
    const afterKidDone = toggleScheduleItemDone(state, kidItem.id);
    const updatedKidItem = afterKidDone.scheduleItems.find((i) => i.id === kidItem.id)!;
    expect(updatedKidItem.status).toBe('done');
    expect(updatedKidItem.starsEarned).toBe(1);

    const dbItem = state.scheduleItems.find(
      (i) => i.profileId === 'adult-pavel' && i.projectId === 'proj-databricks' && i.status === 'todo'
    )!;
    const beforeMins = state.projects.find((p) => p.id === 'proj-databricks')!.loggedMinutes;
    const afterDbDone = toggleScheduleItemDone(state, dbItem.id, 50);
    const afterMins = afterDbDone.projects.find((p) => p.id === 'proj-databricks')!.loggedMinutes;
    expect(afterMins).toBe(beforeMins + 50);
  });

  it('schedules a graphic spaced-repetition review block after learning check-in', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const dbItem = state.scheduleItems.find(
      (i) => i.profileId === 'adult-pavel' && i.projectId === 'proj-databricks' && i.status === 'todo'
    )!;

    const next = completeLearningSession(state, {
      itemId: dbItem.id,
      rating: 'hard',
      bookmarkNote: 'Dokončeno Delta Time Travel, příště cvičení 5.',
      scheduleReview: true,
      reviewBandId: 'evening',
      actualMinutes: 40,
    });

    const reviewBlock = next.scheduleItems.find(
      (i) => i.isReview && i.projectId === 'proj-databricks' && i.date === addDays(dbItem.date, 1)
    );
    expect(reviewBlock).toBeDefined();
    expect(reviewBlock?.note).toContain('Delta Time Travel');
    const proj = next.projects.find((p) => p.id === 'proj-databricks')!;
    expect(proj.lastBookmarkNote).toContain('Delta Time Travel');
  });

  it('moves inbox items into schedule and rolls over unfinished yesterday tasks', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const firstInbox = state.inboxItems[0];
    const scheduled = scheduleInboxItem(state, firstInbox.id, '2026-12-24', 'afternoon');
    expect(scheduled.inboxItems.some((i) => i.id === firstInbox.id)).toBe(false);
    expect(scheduled.scheduleItems.some((i) => i.title === firstInbox.title)).toBe(true);

    // Přidáme včerejší nedokončený ne-rutinní úkol
    const withYesterday = {
      ...scheduled,
      scheduleItems: [
        ...scheduled.scheduleItems,
        {
          id: 'unfinished-yday',
          profileId: 'adult-pavel',
          date: '2026-12-23',
          bandId: 'afternoon',
          order: 99,
          title: 'Nedokončený blok ze včera',
          iconKey: 'briefcase' as const,
          color: 'teal' as const,
          recommendedMinutes: 30,
          status: 'todo' as const,
          isRoutine: false,
          isReview: false,
        },
      ],
    };

    const rolled = rolloverUnfinishedItems(
      withYesterday,
      'adult-pavel',
      '2026-12-23',
      'today',
      '2026-12-24'
    );
    const moved = rolled.scheduleItems.find((i) => i.id === 'unfinished-yday');
    expect(moved?.date).toBe('2026-12-24');
  });
});

describe('ICS calendar & suggested time parsing', () => {
  it('parses Czech suggested time labels and generates valid ICS calendar', () => {
    expect(parseSuggestedTime('cca 19:30')).toEqual({ hours: 19, minutes: 30 });
    expect(parseSuggestedTime('8.15')).toEqual({ hours: 8, minutes: 15 });
    expect(parseSuggestedTime('po škole')).toBeNull();

    const state = createInitialWorkspaceState('2026-12-24');
    const profile = state.profiles[0];
    const items = state.scheduleItems.filter(
      (i) => i.profileId === profile.id && i.date === '2026-12-24'
    );
    const ics = buildICSContent(profile, items);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('END:VCALENDAR');
  });
});

describe('Profile deletion & data cleanup', () => {
  it('blocks deleting the last remaining adult profile', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const adultProfiles = state.profiles.filter((p) => p.mode === 'adult');
    expect(adultProfiles).toHaveLength(1);

    const check = canDeleteProfile(state, adultProfiles[0].id);
    expect(check.allowed).toBe(false);
    expect(check.reason).toBeTruthy();

    const unchanged = deleteProfile(state, adultProfiles[0].id);
    expect(unchanged).toBe(state);
  });

  it('deletes an adult profile when another adult exists, switches active to adult, and cleans up linked data', () => {
    const base = createInitialWorkspaceState('2026-12-24');
    const childFirst = base.profiles.find((p) => p.mode === 'child')!;
    const pavel = base.profiles.find((p) => p.id === 'adult-pavel')!;
    const secondAdult = {
      ...pavel,
      id: 'adult-ruth',
      name: 'Ruth',
    };

    const withTwoAdults = {
      ...base,
      profiles: [childFirst, pavel, secondAdult],
      activeProfileId: 'adult-pavel',
      materializedWeeks: {
        ...base.materializedWeeks,
        'adult-pavel_2026-12-21': true,
        'adult-pavel_2026-12-28': true,
        'adult-ruth_2026-12-21': true,
        'child-3_2026-12-21': true,
        'adult-pavel_extra_2026-12-21': true,
      },
    };

    expect(canDeleteProfile(withTwoAdults, 'adult-pavel').allowed).toBe(true);

    const summary = getProfileDeletionSummary(withTwoAdults, 'adult-pavel');
    expect(summary.scheduleItems).toBeGreaterThan(0);
    expect(summary.weeklyTemplates).toBeGreaterThan(0);
    expect(summary.projects).toBeGreaterThan(0);
    expect(summary.inboxItems).toBe(
      withTwoAdults.inboxItems.filter((i) => i.profileId === 'adult-pavel').length
    );

    const next = deleteProfile(withTwoAdults, 'adult-pavel');
    expect(next.profiles.some((p) => p.id === 'adult-pavel')).toBe(false);
    // Přepne na druhého dospělého, ne na první dítě v poli
    expect(next.activeProfileId).toBe('adult-ruth');

    expect(next.scheduleItems.some((i) => i.profileId === 'adult-pavel')).toBe(false);
    expect(next.weeklyTemplates.some((t) => t.profileId === 'adult-pavel')).toBe(false);
    expect(next.inboxItems.some((i) => i.profileId === 'adult-pavel')).toBe(false);
    expect(next.projects.some((p) => p.profileId === 'adult-pavel')).toBe(false);

    expect(next.materializedWeeks['adult-pavel_2026-12-21']).toBeUndefined();
    expect(next.materializedWeeks['adult-pavel_2026-12-28']).toBeUndefined();
    expect(next.materializedWeeks['adult-ruth_2026-12-21']).toBe(true);
    expect(next.materializedWeeks['child-3_2026-12-21']).toBe(true);
    expect(next.materializedWeeks['adult-pavel_extra_2026-12-21']).toBe(true);
  });

  it('allows deleting a child profile and cleans up its data', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const childId = 'child-3';
    expect(canDeleteProfile(state, childId).allowed).toBe(true);

    const next = deleteProfile(state, childId);
    expect(next.profiles.some((p) => p.id === childId)).toBe(false);
    expect(next.scheduleItems.some((i) => i.profileId === childId)).toBe(false);
    expect(next.weeklyTemplates.some((t) => t.profileId === childId)).toBe(false);
    expect(next.activeProfileId).toBe(state.activeProfileId);
  });
});


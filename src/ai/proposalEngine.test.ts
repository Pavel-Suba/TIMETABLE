import { describe, expect, it } from 'vitest';
import { createInitialWorkspaceState } from '../data/seedData';
import {
  applyProposalsToWorkspace,
  needsSafetyConfirmation,
  validateAndNormalizeProposals,
} from './proposalEngine';
import { buildWorkspaceContextSnapshot } from './schemas';
import { localizeBandHint, localizeBandLabel, TRANSLATIONS } from '../i18n/translations';
import { formatLocalizedDayDate, formatLocalizedWeekRange } from '../utils/dates';

describe('AI Planner proposal validation & safeguards', () => {
  it('validates and normalizes proposals: clamps minutes, fixes bad band/profile, blocks unsafe URLs and unknown target IDs', () => {
    const state = createInitialWorkspaceState('2026-12-24');

    const { proposals, warnings } = validateAndNormalizeProposals(
      [
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'non-existent-profile',
          title: 'Databricks deep dive',
          date: '2026-12-26',
          bandId: 'invalid-band',
          recommendedMinutes: 9999,
          launchUrl: 'javascript:alert(1)',
        },
        {
          entityType: 'schedule',
          operation: 'delete',
          profileId: 'adult-pavel',
          targetId: 'does-not-exist',
          title: 'Phantom delete',
        },
        {
          entityType: 'inbox',
          operation: 'create',
          profileId: 'adult-pavel',
          title: 'Book car service',
          recommendedMinutes: 2, // below minimum 5 -> clamped to 5
          launchUrl: 'https://example.com/service',
        },
      ],
      state,
      'adult-pavel',
      '2026-12-24'
    );

    // Phantom delete should be dropped; 2 valid proposals remain
    expect(proposals).toHaveLength(2);
    expect(warnings.length).toBeGreaterThanOrEqual(4);

    expect(proposals[0].profileId).toBe('adult-pavel');
    expect(proposals[0].bandId).toBe('morning');
    expect(proposals[0].recommendedMinutes).toBe(480);
    expect(proposals[0].launchUrl).toBeUndefined();

    expect(proposals[1].entityType).toBe('inbox');
    expect(proposals[1].recommendedMinutes).toBe(5);
    expect(proposals[1].launchUrl).toBe('https://example.com/service');
  });

  it('caps proposals at 20 per turn for abuse protection', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const many = Array.from({ length: 28 }, (_, idx) => ({
      entityType: 'inbox',
      operation: 'create',
      profileId: 'adult-pavel',
      title: `Task ${idx + 1}`,
    }));

    const { proposals, warnings } = validateAndNormalizeProposals(
      many,
      state,
      'adult-pavel',
      '2026-12-24'
    );

    expect(proposals).toHaveLength(20);
    expect(warnings.some((w) => w.includes('20'))).toBe(true);
  });

  it('triggers safety confirmation for deletions, template edits, or >3 pending items', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const safeTwo = validateAndNormalizeProposals(
      [
        { entityType: 'inbox', operation: 'create', profileId: 'adult-pavel', title: 'A' },
        { entityType: 'inbox', operation: 'create', profileId: 'adult-pavel', title: 'B' },
      ],
      state,
      'adult-pavel',
      '2026-12-24'
    ).proposals;
    expect(needsSafetyConfirmation(safeTwo)).toBe(false);

    const fourItems = validateAndNormalizeProposals(
      ['A', 'B', 'C', 'D'].map((title) => ({
        entityType: 'inbox',
        operation: 'create',
        profileId: 'adult-pavel',
        title,
      })),
      state,
      'adult-pavel',
      '2026-12-24'
    ).proposals;
    expect(needsSafetyConfirmation(fourItems)).toBe(true);

    const templateCreate = validateAndNormalizeProposals(
      [
        {
          entityType: 'template',
          operation: 'create',
          profileId: 'adult-pavel',
          title: 'Morning stretch',
          dayOfWeek: 1,
          bandId: 'morning',
        },
      ],
      state,
      'adult-pavel',
      '2026-12-24'
    ).proposals;
    expect(needsSafetyConfirmation(templateCreate)).toBe(true);

    const existingScheduleId = state.scheduleItems[0].id;
    const singleDelete = validateAndNormalizeProposals(
      [
        {
          entityType: 'schedule',
          operation: 'delete',
          profileId: state.scheduleItems[0].profileId,
          targetId: existingScheduleId,
          title: state.scheduleItems[0].title,
        },
      ],
      state,
      'adult-pavel',
      '2026-12-24'
    ).proposals;
    expect(needsSafetyConfirmation(singleDelete)).toBe(true);
  });

  it('applies create, move, update, and delete proposals across schedule, inbox, projects, and templates cleanly', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const existingSched = state.scheduleItems.find((i) => i.profileId === 'adult-pavel')!;
    const existingInbox = state.inboxItems[0];

    const { proposals } = validateAndNormalizeProposals(
      [
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'child-8',
          title: 'Fotbalový trénink',
          date: '2026-12-26',
          bandId: 'afternoon',
          recommendedMinutes: 60,
        },
        {
          entityType: 'schedule',
          operation: 'move',
          profileId: existingSched.profileId,
          targetId: existingSched.id,
          title: existingSched.title,
          date: '2026-12-27',
          bandId: 'evening',
        },
        {
          entityType: 'inbox',
          operation: 'move',
          profileId: existingInbox.profileId,
          targetId: existingInbox.id,
          title: existingInbox.title,
          date: '2026-12-26',
          bandId: 'forenoon',
        },
        {
          entityType: 'project',
          operation: 'create',
          profileId: 'adult-pavel',
          title: 'AWS Certification',
          isLearning: true,
          milestones: ['IAM & VPC', 'Practice Exam'],
        },
        {
          entityType: 'template',
          operation: 'create',
          profileId: 'adult-pavel',
          title: 'Evening reading',
          dayOfWeek: 3,
          bandId: 'evening',
          recommendedMinutes: 25,
        },
      ],
      state,
      'adult-pavel',
      '2026-12-24'
    );

    const { nextState, appliedIds } = applyProposalsToWorkspace(state, proposals, '2026-12-24');
    expect(appliedIds).toHaveLength(5);

    // Child schedule created
    expect(
      nextState.scheduleItems.some(
        (i) => i.profileId === 'child-8' && i.title === 'Fotbalový trénink' && i.date === '2026-12-26'
      )
    ).toBe(true);

    // Existing schedule moved
    const moved = nextState.scheduleItems.find((i) => i.id === existingSched.id)!;
    expect(moved.date).toBe('2026-12-27');
    expect(moved.bandId).toBe('evening');

    // Inbox item moved out of inbox into schedule
    expect(nextState.inboxItems.some((i) => i.id === existingInbox.id)).toBe(false);
    expect(
      nextState.scheduleItems.some(
        (i) => i.title === existingInbox.title && i.date === '2026-12-26' && i.bandId === 'forenoon'
      )
    ).toBe(true);

    // Project created with milestones
    const newProj = nextState.projects.find((p) => p.title === 'AWS Certification');
    expect(newProj).toBeDefined();
    expect(newProj?.milestones).toHaveLength(2);

    // Template created
    expect(
      nextState.weeklyTemplates.some(
        (t) => t.title === 'Evening reading' && t.dayOfWeek === 3 && t.bandId === 'evening'
      )
    ).toBe(true);
  });

  it('builds a 4-week workspace context snapshot including inbox, projects, profiles, and templates', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const snapshot = buildWorkspaceContextSnapshot(state, '2026-12-24');
    expect(snapshot.todayISO).toBe('2026-12-24');
    expect(snapshot.horizonEndISO).toBe('2027-01-21');
    expect(Array.isArray(snapshot.profiles)).toBe(true);
    expect(Array.isArray(snapshot.projects)).toBe(true);
    expect(Array.isArray(snapshot.weeklyTemplates)).toBe(true);
  });

  it('infers and corrects bandId from Czech/English labels and suggestedTimeLabel instead of falling back to morning', () => {
    const state = createInitialWorkspaceState('2026-12-24');
    const { proposals } = validateAndNormalizeProposals(
      [
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'child-8',
          title: 'Odpolední kroužek',
          date: '2026-12-28',
          bandId: 'Odpoledne',
          suggestedTimeLabel: 'cca 15:00',
        },
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'child-8',
          title: 'Cesta z družiny domů',
          date: '2026-12-28',
          suggestedTimeLabel: 'cca 15:00–15:15',
        },
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'child-8',
          title: 'Domácí úkoly',
          date: '2026-12-28',
          bandId: 'morning',
          suggestedTimeLabel: 'cca 16:40–17:10',
        },
        {
          entityType: 'schedule',
          operation: 'create',
          profileId: 'child-8',
          title: 'Večeře',
          date: '2026-12-28',
          bandId: 'neznama',
          suggestedTimeLabel: 'cca 19:00',
        },
      ],
      state,
      'child-8',
      '2026-12-28'
    );

    expect(proposals[0].bandId).toBe('afternoon');
    expect(proposals[1].bandId).toBe('afternoon');
    expect(proposals[2].bandId).toBe('afternoon');
    expect(proposals[3].bandId).toBe('evening');
  });
});

describe('CZ/EN localization helpers', () => {
  it('has identical keys in Czech and English dictionaries and localizes bands and dates', () => {
    const csKeys = Object.keys(TRANSLATIONS.cs).sort();
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(enKeys).toEqual(csKeys);

    expect(localizeBandLabel({ id: 'morning', label: 'Ráno' }, 'en')).toBe('Morning');
    expect(localizeBandLabel({ id: 'custom', label: 'My Custom Band' }, 'en')).toBe('My Custom Band');
    expect(localizeBandHint({ id: 'evening', hint: 'Pohádka & Spánek' }, 'en')).toBe('Story & Bedtime');

    expect(formatLocalizedDayDate('2026-12-24', 'en')).toBe('Thursday, December 24');
    expect(formatLocalizedWeekRange('2026-12-21', 'en')).toBe('Dec 21–27, 2026');
  });
});

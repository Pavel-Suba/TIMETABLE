import type { Project, ReviewRating, SpacedRepetitionState } from '../types/models';
import { addDays, diffDays } from './dates';

/**
 * Intervaly opakování ve dnech podle křivky zapomínání.
 */
export const SPACED_REPETITION_INTERVALS = [1, 3, 7, 14, 30] as const;

export interface NextReviewResult {
  nextState: SpacedRepetitionState;
  intervalDays: number;
  reviewStep: number;
}

export function calculateNextReview(
  current: SpacedRepetitionState,
  rating: ReviewRating,
  completedDateISO: string
): NextReviewResult {
  let nextStage = current.stage;

  if (rating === 'hard') {
    nextStage = 0;
  } else if (rating === 'medium') {
    nextStage = Math.min(current.stage + 1, SPACED_REPETITION_INTERVALS.length - 1);
  } else {
    // easy -> plynulejší posun vpřed
    nextStage = Math.min(current.stage + 2, SPACED_REPETITION_INTERVALS.length - 1);
  }

  const intervalDays = SPACED_REPETITION_INTERVALS[nextStage];
  const nextReviewDate = addDays(completedDateISO, intervalDays);

  return {
    intervalDays,
    reviewStep: nextStage + 1,
    nextState: {
      enabled: true,
      stage: nextStage,
      lastReviewedDate: completedDateISO,
      lastRating: rating,
      nextReviewDate,
    },
  };
}

export interface MemoryHealth {
  level: 'new' | 'fresh' | 'due-soon' | 'overdue';
  label: string;
  strengthPercent: number;
  daysUntilReview: number | null;
}

export function getMemoryHealth(
  sr: SpacedRepetitionState,
  todayISO: string,
  lang: 'cs' | 'en' = 'cs'
): MemoryHealth {
  if (!sr.enabled || !sr.nextReviewDate) {
    return {
      level: 'new',
      label: lang === 'en' ? 'Ready to study' : 'Připraveno k učení',
      strengthPercent: 25,
      daysUntilReview: null,
    };
  }

  const daysUntil = diffDays(todayISO, sr.nextReviewDate);
  const baseInterval = SPACED_REPETITION_INTERVALS[Math.min(sr.stage, SPACED_REPETITION_INTERVALS.length - 1)];

  if (daysUntil < 0) {
    return {
      level: 'overdue',
      label:
        lang === 'en'
          ? `Review ASAP (${Math.abs(daysUntil)}d overdue)`
          : `Zopakovat co nejdříve (${Math.abs(daysUntil)} d. po termínu)`,
      strengthPercent: 18,
      daysUntilReview: daysUntil,
    };
  }

  if (daysUntil === 0) {
    return {
      level: 'due-soon',
      label: lang === 'en' ? 'Due for review today' : 'Dnes na opakování',
      strengthPercent: 45,
      daysUntilReview: 0,
    };
  }

  if (daysUntil === 1) {
    return {
      level: 'due-soon',
      label: lang === 'en' ? 'Review due tomorrow' : 'Zítra na opakování',
      strengthPercent: 65,
      daysUntilReview: 1,
    };
  }

  const ratio = Math.min(1, Math.max(0.35, daysUntil / Math.max(baseInterval, 1)));
  const stageBonus = sr.stage * 6;
  return {
    level: 'fresh',
    label:
      lang === 'en'
        ? `Strong · next in ${daysUntil}d`
        : `Upevněno · další za ${daysUntil} d.`,
    strengthPercent: Math.min(100, Math.round(55 + ratio * 25 + stageBonus)),
    daysUntilReview: daysUntil,
  };
}

export interface DeadlinePace {
  status: 'disabled' | 'completed' | 'overdue' | 'tight' | 'on-track';
  daysLeft: number;
  remainingMinutes: number;
  recommendedMinutesPerWeek: number;
  summary: string;
}

export function calculateDeadlinePace(
  project: Project,
  todayISO: string,
  lang: 'cs' | 'en' = 'cs'
): DeadlinePace {
  if (!project.deadlineEnabled || !project.deadlineDate) {
    return {
      status: 'disabled',
      daysLeft: 0,
      remainingMinutes: 0,
      recommendedMinutesPerWeek: 0,
      summary: lang === 'en' ? 'No deadline' : 'Bez termínu',
    };
  }

  const target = project.targetMinutes ?? 0;
  const remainingMinutes = Math.max(0, target - project.loggedMinutes);
  const allMilestonesDone =
    project.milestones.length > 0 && project.milestones.every((m) => m.done);

  if (allMilestonesDone || (target > 0 && remainingMinutes === 0)) {
    return {
      status: 'completed',
      daysLeft: Math.max(0, diffDays(todayISO, project.deadlineDate)),
      remainingMinutes: 0,
      recommendedMinutesPerWeek: 0,
      summary: lang === 'en' ? 'Goal reached' : 'Cíl splněn',
    };
  }

  const daysLeft = diffDays(todayISO, project.deadlineDate);
  if (daysLeft < 0) {
    return {
      status: 'overdue',
      daysLeft,
      remainingMinutes,
      recommendedMinutesPerWeek: remainingMinutes,
      summary:
        lang === 'en'
          ? `${Math.abs(daysLeft)}d overdue`
          : `${Math.abs(daysLeft)} d. po termínu`,
    };
  }

  if (daysLeft === 0) {
    return {
      status: 'tight',
      daysLeft: 0,
      remainingMinutes,
      recommendedMinutesPerWeek: remainingMinutes,
      summary: lang === 'en' ? 'Due today' : 'Termín je dnes',
    };
  }

  const weeksLeft = Math.max(1 / 7, daysLeft / 7);
  const perWeek = remainingMinutes > 0 ? Math.ceil(remainingMinutes / weeksLeft) : 0;
  const isTight = daysLeft <= 4 || perWeek >= 360;

  return {
    status: isTight ? 'tight' : 'on-track',
    daysLeft,
    remainingMinutes,
    recommendedMinutesPerWeek: perWeek,
    summary:
      perWeek > 0
        ? lang === 'en'
          ? `${daysLeft}d left · ~${Math.round((perWeek / 60) * 10) / 10} h/wk`
          : `Zbývá ${daysLeft} d. · cca ${Math.round((perWeek / 60) * 10) / 10} h/týden`
        : lang === 'en'
          ? `${daysLeft}d left`
          : `Zbývá ${daysLeft} d.`,
  };
}

export type ProfileMode = 'adult' | 'child';
export type ChildAgeGroup = 'preschool' | 'school';
export type ThemePreference = 'minimal-light' | 'minimal-dark' | 'kids-playful';

export type AccentColor =
  | 'teal'
  | 'sage'
  | 'terracotta'
  | 'amber'
  | 'sky'
  | 'coral'
  | 'slate';

export type IconKey =
  | 'sun'
  | 'cloud-sun'
  | 'sunset'
  | 'moon'
  | 'alarm'
  | 'wash-hands'
  | 'toothbrush'
  | 'shower'
  | 'bath'
  | 'toilet'
  | 'tshirt'
  | 'pajamas'
  | 'bed'
  | 'sleep'
  | 'breakfast'
  | 'snack'
  | 'lunch'
  | 'dinner'
  | 'water'
  | 'coffee'
  | 'cooking'
  | 'backpack'
  | 'school'
  | 'after-school'
  | 'pencil'
  | 'book'
  | 'duolingo'
  | 'databricks'
  | 'globe'
  | 'laptop'
  | 'briefcase'
  | 'brain'
  | 'calendar'
  | 'phone'
  | 'car'
  | 'bus'
  | 'soccer'
  | 'swimming'
  | 'bike'
  | 'dumbbell'
  | 'walk'
  | 'dog'
  | 'music'
  | 'art'
  | 'gamepad'
  | 'tv'
  | 'meditation'
  | 'medicine'
  | 'doctor'
  | 'toys'
  | 'vacuum'
  | 'laundry'
  | 'shopping'
  | 'heart'
  | 'star'
  | 'trophy'
  | 'rocket'
  | 'check';

export interface TimeBand {
  id: string;
  label: string;
  hint: string;
  iconKey: IconKey;
  order: number;
}

export interface RewardConfig {
  title: string;
  targetStars: number;
  rewardIcon: IconKey;
}

export interface FamilyProfile {
  id: string;
  name: string;
  ageLabel?: string;
  mode: ProfileMode;
  childAgeGroup?: ChildAgeGroup;
  theme: ThemePreference;
  avatarColor: AccentColor;
  avatarIcon: IconKey;
  avatarEmoji?: string;
  timeBands: TimeBand[];
  deadlinesEnabled: boolean;
  rewardConfig?: RewardConfig;
}

export type ReviewRating = 'easy' | 'medium' | 'hard';

export interface SpacedRepetitionState {
  enabled: boolean;
  stage: number; // 0..5
  nextReviewDate?: string; // YYYY-MM-DD
  lastReviewedDate?: string; // YYYY-MM-DD
  lastRating?: ReviewRating;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  done: boolean;
}

export type PlatformPreset = 'duolingo' | 'databricks' | 'web' | 'custom';

export interface Project {
  id: string;
  profileId: string;
  title: string;
  description?: string;
  color: AccentColor;
  iconKey: IconKey;
  isLearning: boolean;
  platformPreset?: PlatformPreset;
  launchUrl?: string;
  launchLabel?: string;
  lastBookmarkNote?: string;
  defaultMinutes: number;
  deadlineEnabled: boolean;
  deadlineDate?: string; // YYYY-MM-DD
  targetMinutes?: number;
  loggedMinutes: number;
  milestones: ProjectMilestone[];
  spacedRepetition: SpacedRepetitionState;
}

export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1 = Pondělí .. 7 = Neděle

export interface WeeklyTemplateItem {
  id: string;
  profileId: string;
  dayOfWeek: DayOfWeek;
  bandId: string;
  title: string;
  iconKey: IconKey;
  color: AccentColor;
  projectId?: string;
  launchUrl?: string;
  launchLabel?: string;
  recommendedMinutes: number;
  suggestedTimeLabel?: string;
  isRoutine: boolean;
  active: boolean;
}

export type ScheduleStatus = 'todo' | 'done' | 'skipped';

export interface ScheduleItem {
  id: string;
  profileId: string;
  date: string; // YYYY-MM-DD
  bandId: string;
  order: number;
  sourceTemplateId?: string;
  projectId?: string;
  milestoneId?: string;
  title: string;
  iconKey: IconKey;
  color: AccentColor;
  launchUrl?: string;
  launchLabel?: string;
  note?: string;
  recommendedMinutes: number;
  suggestedTimeLabel?: string;
  actualMinutes?: number;
  status: ScheduleStatus;
  isRoutine: boolean;
  isReview: boolean;
  reviewStep?: number;
  starsEarned?: number;
  completedAt?: string;
}

export interface InboxItem {
  id: string;
  profileId: string;
  title: string;
  projectId?: string;
  color: AccentColor;
  iconKey: IconKey;
  recommendedMinutes: number;
  suggestedTimeLabel?: string;
  launchUrl?: string;
  launchLabel?: string;
  note?: string;
  createdAt: string;
}

export interface FamilyWorkspaceState {
  schemaVersion: number;
  profiles: FamilyProfile[];
  activeProfileId: string;
  parentPin: string;
  kidLockActive: boolean;
  projects: Project[];
  weeklyTemplates: WeeklyTemplateItem[];
  scheduleItems: ScheduleItem[];
  materializedWeeks: Record<string, boolean>;
  inboxItems: InboxItem[];
  notificationsEnabled: boolean;
  updatedAt: string;
}

export type AppTab = 'schedule' | 'planner' | 'inbox' | 'projects' | 'settings';

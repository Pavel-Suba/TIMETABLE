import type { AccentColor, DayOfWeek, IconKey } from '../types/models';
import type { AppLanguage, VoiceLanguage } from '../i18n/translations';

export type ThinkingLevel = 'low' | 'medium';
export type TtsEngine = 'browser' | 'gemini';
export type AiConnectionMode = 'proxy' | 'byok';

export interface AiSettings {
  connectionMode: AiConnectionMode;
  proxyUrl: string;
  byokApiKey: string;
  defaultThinkingLevel: ThinkingLevel;
  ttsEngine: TtsEngine;
  autoSpeak: boolean;
  voiceLanguage: VoiceLanguage;
}

export type ProposalEntityType = 'schedule' | 'inbox' | 'project' | 'template';
export type ProposalOperation = 'create' | 'update' | 'move' | 'delete';
export type ProposalStatus = 'pending' | 'applied' | 'rejected';

export interface PlannerProposal {
  id: string;
  entityType: ProposalEntityType;
  operation: ProposalOperation;
  profileId: string;
  targetId?: string;
  title: string;
  date?: string; // YYYY-MM-DD
  bandId?: string;
  dayOfWeek?: DayOfWeek;
  recommendedMinutes?: number;
  suggestedTimeLabel?: string;
  projectId?: string;
  color?: AccentColor;
  iconKey?: IconKey;
  note?: string;
  description?: string;
  launchUrl?: string;
  launchLabel?: string;
  isRoutine?: boolean;
  isLearning?: boolean;
  deadlineEnabled?: boolean;
  deadlineDate?: string;
  milestones?: string[];
  reason?: string;
  status: ProposalStatus;
}

export interface PlannerMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenSummary?: string;
  rawTranscript?: string;
  detectedLanguage?: AppLanguage;
  offTopicBlocked?: boolean;
  thinkingLevel?: ThinkingLevel;
  validationWarnings?: string[];
  createdAt: string;
}

export interface PlannerSession {
  id: string;
  title: string;
  messages: PlannerMessage[];
  proposals: PlannerProposal[];
  createdAt: string;
  updatedAt: string;
}

export interface AiQuotaSnapshot {
  remainingToday: number;
  dailyLimit: number;
  tokensUsedToday: number;
  dailyTokenCap: number;
}

export interface CleanupResult {
  cleanedText: string;
  detectedLanguage: AppLanguage;
  quota?: AiQuotaSnapshot;
}

export interface PlanResponseResult {
  assistantReply: string;
  spokenSummary: string;
  detectedLanguage: AppLanguage;
  offTopicBlocked: boolean;
  rawProposals: unknown[];
  validationWarnings: string[];
  quota?: AiQuotaSnapshot;
}

export interface TranscribeResult {
  transcript: string;
  cleanedText: string;
  detectedLanguage: AppLanguage;
  quota?: AiQuotaSnapshot;
}

export interface TtsResult {
  audioBase64: string;
  mimeType: string;
  quota?: AiQuotaSnapshot;
}

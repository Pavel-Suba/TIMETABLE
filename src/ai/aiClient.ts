import { GoogleGenAI } from '@google/genai';
import type { FamilyWorkspaceState } from '../types/models';
import type { AppLanguage, VoiceLanguage } from '../i18n/translations';
import { getCurrentIdToken } from '../lib/firebase';
import {
  CLEANUP_RESPONSE_SCHEMA,
  MAX_AI_INPUT_CHARS,
  PLANNER_RESPONSE_SCHEMA,
  buildCleanupSystemInstruction,
  buildPlannerSystemInstruction,
  buildWorkspaceContextSnapshot,
} from './schemas';
import type {
  AiSettings,
  CleanupResult,
  PlanResponseResult,
  PlannerMessage,
  ThinkingLevel,
  TranscribeResult,
  TtsResult,
} from './types';

const AI_SETTINGS_STORAGE_KEY = 'zivy_rozvrh_ai_settings_v1';
const ENV_PROXY_URL = (import.meta.env.VITE_AI_PROXY_URL as string | undefined)?.trim() ?? '';

export function getDefaultAiSettings(): AiSettings {
  return {
    connectionMode: ENV_PROXY_URL ? 'proxy' : 'byok',
    proxyUrl: ENV_PROXY_URL,
    byokApiKey: '',
    defaultThinkingLevel: 'medium',
    ttsEngine: 'browser',
    autoSpeak: true,
    voiceLanguage: 'auto',
  };
}

export function loadAiSettings(): AiSettings {
  const defaults = getDefaultAiSettings();
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return {
      connectionMode: parsed.connectionMode === 'proxy' || parsed.connectionMode === 'byok'
        ? parsed.connectionMode
        : defaults.connectionMode,
      proxyUrl: typeof parsed.proxyUrl === 'string' ? parsed.proxyUrl : defaults.proxyUrl,
      byokApiKey: typeof parsed.byokApiKey === 'string' ? parsed.byokApiKey : '',
      defaultThinkingLevel: parsed.defaultThinkingLevel === 'low' ? 'low' : 'medium',
      ttsEngine: parsed.ttsEngine === 'gemini' ? 'gemini' : 'browser',
      autoSpeak: typeof parsed.autoSpeak === 'boolean' ? parsed.autoSpeak : true,
      voiceLanguage:
        parsed.voiceLanguage === 'cs' || parsed.voiceLanguage === 'en' || parsed.voiceLanguage === 'auto'
          ? parsed.voiceLanguage
          : 'auto',
    };
  } catch {
    return defaults;
  }
}

export function saveAiSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveEffectiveProxyUrl(settings: AiSettings): string {
  const custom = settings.proxyUrl.trim().replace(/\/+$/, '');
  if (custom) return custom;
  if (ENV_PROXY_URL) return ENV_PROXY_URL.replace(/\/+$/, '');
  return '/api/ai';
}

export function isAiConfigured(settings: AiSettings): boolean {
  if (settings.connectionMode === 'byok') {
    return settings.byokApiKey.trim().length > 10;
  }
  return Boolean(settings.proxyUrl.trim() || ENV_PROXY_URL);
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

async function callProxy<TResponse>(
  settings: AiSettings,
  action: 'cleanup' | 'plan' | 'transcribe' | 'tts',
  payload: Record<string, unknown>
): Promise<TResponse> {
  const token = await getCurrentIdToken();
  if (!token) {
    throw new Error(
      'Pro použití Cloud Function proxy se nejprve přihlas přes Google účet (nebo přepni v Nastavení na lokální BYOK klíč).'
    );
  }

  const baseUrl = resolveEffectiveProxyUrl(settings);
  const response = await fetch(`${baseUrl}/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errMsg =
      typeof data.error === 'string'
        ? data.error
        : `AI proxy error (${response.status})`;
    throw new Error(errMsg);
  }
  return data as TResponse;
}

function ensureByokKey(settings: AiSettings): string {
  const key = settings.byokApiKey.trim();
  if (!key) {
    throw new Error(
      'Chybí Gemini API klíč. Přidej ho v Nastavení → Cloud, AI & Hodinky, nebo zapni Cloud Function proxy.'
    );
  }
  return key;
}

/**
 * Rychlé vyčištění nadiktovaného textu (Claude dictation styl) pomocí gemini-helium (thinking_level: low).
 */
export async function cleanupDictationText(
  settings: AiSettings,
  rawText: string,
  languageHint: VoiceLanguage
): Promise<CleanupResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { cleanedText: '', detectedLanguage: languageHint === 'en' ? 'en' : 'cs' };
  }
  if (trimmed.length > MAX_AI_INPUT_CHARS) {
    throw new Error(`Input exceeds ${MAX_AI_INPUT_CHARS} characters.`);
  }

  if (settings.connectionMode === 'proxy') {
    return callProxy<CleanupResult>(settings, 'cleanup', {
      rawText: trimmed,
      language: languageHint,
    });
  }

  const apiKey = ensureByokKey(settings);
  const client = new GoogleGenAI({ apiKey });
  const interaction = await client.interactions.create({
    model: 'gemini-helium',
    system_instruction: buildCleanupSystemInstruction(languageHint),
    input: `RAW DICTATION:\n"""${trimmed}"""`,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: CLEANUP_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
    },
    store: false,
  });

  const parsed = safeParseJson<{ cleanedText: string; detectedLanguage: AppLanguage }>(
    interaction.output_text,
    { cleanedText: trimmed, detectedLanguage: languageHint === 'en' ? 'en' : 'cs' }
  );

  return {
    cleanedText: parsed.cleanedText || trimmed,
    detectedLanguage: parsed.detectedLanguage === 'en' ? 'en' : 'cs',
  };
}

/**
 * Hlavní volání plánovacího AI agenta (gemini-helium low / medium) s kontextem 4 týdnů + Šuplík + Projekty + Šablona.
 */
export async function requestAiPlan(params: {
  settings: AiSettings;
  state: FamilyWorkspaceState;
  todayISO: string;
  activeProfileId: string;
  message: string;
  history: PlannerMessage[];
  thinkingLevel: ThinkingLevel;
  language: AppLanguage;
}): Promise<PlanResponseResult> {
  const trimmed = params.message.trim();
  if (!trimmed) {
    throw new Error('Empty message.');
  }
  if (trimmed.length > MAX_AI_INPUT_CHARS) {
    throw new Error(`Input exceeds ${MAX_AI_INPUT_CHARS} characters.`);
  }

  const workspaceContext = buildWorkspaceContextSnapshot(params.state, params.todayISO);
  const compactHistory = params.history.slice(-12).map((m) => ({
    role: m.role,
    text: m.text.slice(0, 600),
  }));

  if (params.settings.connectionMode === 'proxy') {
    const res = await callProxy<{
      assistantReply: string;
      spokenSummary: string;
      detectedLanguage: AppLanguage;
      offTopicBlocked: boolean;
      proposals: unknown[];
      validationWarnings?: string[];
      quota?: PlanResponseResult['quota'];
    }>(params.settings, 'plan', {
      message: trimmed,
      history: compactHistory,
      workspaceContext,
      thinkingLevel: params.thinkingLevel,
      language: params.language,
      todayISO: params.todayISO,
      activeProfileId: params.activeProfileId,
    });

    return {
      assistantReply: res.assistantReply,
      spokenSummary: res.spokenSummary || res.assistantReply,
      detectedLanguage: res.detectedLanguage === 'en' ? 'en' : 'cs',
      offTopicBlocked: Boolean(res.offTopicBlocked),
      rawProposals: Array.isArray(res.proposals) ? res.proposals : [],
      validationWarnings: Array.isArray(res.validationWarnings) ? res.validationWarnings : [],
      quota: res.quota,
    };
  }

  const apiKey = ensureByokKey(params.settings);
  const client = new GoogleGenAI({ apiKey });

  const historyText = compactHistory
    .map((m) => `${m.role === 'assistant' ? 'ASSISTANT' : 'USER'}: ${m.text}`)
    .join('\n');

  const promptInput = [
    'WORKSPACE CONTEXT (read-only JSON snapshot for the next 4 weeks + Inbox + Projects + Templates):',
    JSON.stringify(workspaceContext).slice(0, 60_000),
    historyText ? `\nRECENT CONVERSATION:\n${historyText}` : '',
    `\nUSER REQUEST:\n"""${trimmed}"""`,
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await client.interactions.create({
    model: 'gemini-helium',
    system_instruction: buildPlannerSystemInstruction({
      todayISO: params.todayISO,
      language: params.language,
      activeProfileId: params.activeProfileId,
    }),
    input: promptInput,
    generation_config: {
      thinking_level: params.thinkingLevel,
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: PLANNER_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
    },
    store: false,
  });

  const parsed = safeParseJson<{
    assistantReply: string;
    spokenSummary: string;
    detectedLanguage: AppLanguage;
    offTopicBlocked: boolean;
    proposals: unknown[];
  }>(interaction.output_text, {
    assistantReply:
      params.language === 'en'
        ? 'I could not structure a plan from that message. Could you rephrase it?'
        : 'Z této zprávy se nepodařilo sestavit plán. Zkus ji prosím upřesnit.',
    spokenSummary:
      params.language === 'en'
        ? 'Could you rephrase your planning request?'
        : 'Zkus prosím upřesnit svůj požadavek.',
    detectedLanguage: params.language,
    offTopicBlocked: false,
    proposals: [],
  });

  return {
    assistantReply: parsed.assistantReply,
    spokenSummary: parsed.spokenSummary || parsed.assistantReply,
    detectedLanguage: parsed.detectedLanguage === 'en' ? 'en' : 'cs',
    offTopicBlocked: Boolean(parsed.offTopicBlocked),
    rawProposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
    validationWarnings: [],
  };
}

/**
 * Fallback přepis nahraného audia přes gemini-transcribe-1 (smart mode) pro prohlížeče bez Web Speech API.
 */
export async function transcribeAudioFallback(
  settings: AiSettings,
  audioBase64: string,
  mimeType: string,
  languageHint: VoiceLanguage
): Promise<TranscribeResult> {
  if (settings.connectionMode === 'proxy') {
    return callProxy<TranscribeResult>(settings, 'transcribe', {
      audioBase64,
      mimeType,
      language: languageHint,
    });
  }

  const apiKey = ensureByokKey(settings);
  const betaClient = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
  const langCodes =
    languageHint === 'cs' ? ['cs-CZ'] : languageHint === 'en' ? ['en-US'] : undefined;

  const interaction = await betaClient.interactions.create({
    model: 'gemini-transcribe-1',
    input: [
      {
        type: 'audio',
        data: audioBase64,
        mime_type: mimeType,
      },
    ],
    generation_config: {
      transcription_config: {
        mode: 'smart',
        ...(langCodes ? { language_codes: langCodes } : {}),
      },
    },
    store: false,
  });

  const transcript = (interaction.output_text || '').trim();
  return {
    transcript,
    cleanedText: transcript,
    detectedLanguage: languageHint === 'en' ? 'en' : 'cs',
  };
}

/**
 * Volitelná přirozená hlasová syntéza přes gemini-3.8-flash-lite-tts (v1beta).
 */
export async function synthesizeGeminiSpeech(
  settings: AiSettings,
  text: string,
  language: AppLanguage
): Promise<TtsResult> {
  const safeText = text.trim().slice(0, 1000);
  if (!safeText) {
    throw new Error('No text to synthesize.');
  }

  if (settings.connectionMode === 'proxy') {
    return callProxy<TtsResult>(settings, 'tts', {
      text: safeText,
      language,
    });
  }

  const apiKey = ensureByokKey(settings);
  const betaClient = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
  const interaction = await betaClient.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text: safeText,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  language === 'cs'
                    ? 'warm, clear, natural Czech planning assistant'
                    : 'warm, clear, natural English planning assistant',
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice: 'Kore' }],
    },
    store: false,
  });

  if (!interaction.output_audio?.data) {
    throw new Error('Gemini TTS returned empty audio.');
  }

  return {
    audioBase64: interaction.output_audio.data,
    mimeType: interaction.output_audio.mime_type || 'audio/wav',
  };
}

import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { GoogleGenAI } from '@google/genai';
import {
  CLEANUP_RESPONSE_SCHEMA,
  PLANNER_RESPONSE_SCHEMA,
  buildCleanupSystemInstruction,
  buildPlannerSystemInstruction,
} from './schemas.js';
import {
  consumeUserQuota,
  isEmailAllowed,
  loadSafeguardConfig,
  recordTokenUsage,
  sanitizeProposalsOnServer,
  type ValidationContext,
} from './safeguards.js';

if (getApps().length === 0) {
  initializeApp();
}

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

function resolveApiKey(): string {
  const key = geminiApiKeySecret.value() || process.env.GEMINI_API_KEY || '';
  if (!key) {
    throw new Error('Server GEMINI_API_KEY is not configured.');
  }
  return key;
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

export const aiPlannerProxy = onRequest(
  {
    region: 'europe-west3',
    cors: true,
    timeoutSeconds: 60,
    memory: '512MiB',
    secrets: [geminiApiKeySecret],
  },
  async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    const config = loadSafeguardConfig();

    // 1. Verify Firebase Auth ID Token
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Missing Authorization Bearer token. Please sign in with Google.' });
      return;
    }

    let decoded: DecodedIdToken;
    try {
      decoded = await getAuth().verifyIdToken(token);
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase Auth token.' });
      return;
    }

    // 2. Enforce Email Allowlist (if configured via ALLOWED_EMAILS)
    if (!isEmailAllowed(decoded.email, config)) {
      res.status(403).json({
        error: 'This Google account is not on the allowed family list for this AI proxy.',
      });
      return;
    }

    // 3. Enforce per-user minute + daily rate limits & token budget
    const quotaCheck = await consumeUserQuota(decoded.uid, config);
    if (!quotaCheck.allowed) {
      res.status(quotaCheck.statusCode).json({
        error: quotaCheck.error,
        quota: quotaCheck.quota,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const pathAction = req.path.replace(/^\/+|\/+$/g, '').split('/').pop() || '';
    const action = (typeof body.action === 'string' ? body.action : pathAction) as
      | 'cleanup'
      | 'plan'
      | 'transcribe'
      | 'tts';

    try {
      const apiKey = resolveApiKey();

      if (action === 'cleanup') {
        const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
        const language = (body.language === 'cs' || body.language === 'en' ? body.language : 'auto') as
          | 'cs'
          | 'en'
          | 'auto';

        if (!rawText) {
          res.status(400).json({ error: 'rawText is required.' });
          return;
        }
        if (rawText.length > config.maxInputChars) {
          res.status(400).json({ error: `Input exceeds ${config.maxInputChars} characters.` });
          return;
        }

        const client = new GoogleGenAI({ apiKey });
        const interaction = await client.interactions.create({
          model: 'gemini-helium',
          system_instruction: buildCleanupSystemInstruction(language),
          input: `RAW DICTATION:\n"""${rawText}"""`,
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

        const totalTokens = interaction.usage?.total_tokens ?? 0;
        await recordTokenUsage(decoded.uid, totalTokens);

        const parsed = safeParseJson<{ cleanedText: string; detectedLanguage: 'cs' | 'en' }>(
          interaction.output_text,
          { cleanedText: rawText, detectedLanguage: language === 'en' ? 'en' : 'cs' }
        );

        res.json({
          cleanedText: parsed.cleanedText || rawText,
          detectedLanguage: parsed.detectedLanguage === 'en' ? 'en' : 'cs',
          quota: quotaCheck.quota,
        });
        return;
      }

      if (action === 'plan') {
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        const thinkingLevel = body.thinkingLevel === 'low' ? 'low' : 'medium';
        const language = body.language === 'en' ? 'en' : 'cs';
        const todayISO =
          typeof body.todayISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayISO)
            ? body.todayISO
            : new Date().toISOString().slice(0, 10);
        const activeProfileId =
          typeof body.activeProfileId === 'string' ? body.activeProfileId : '';
        const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
        const workspaceContext = (body.workspaceContext ?? {}) as Record<string, unknown>;

        if (!message) {
          res.status(400).json({ error: 'message is required.' });
          return;
        }
        if (message.length > config.maxInputChars) {
          res.status(400).json({ error: `Message exceeds ${config.maxInputChars} characters.` });
          return;
        }

        const contextJson = JSON.stringify(workspaceContext);
        const historyText = history
          .map((m) => {
            const entry = m as { role?: string; text?: string };
            return `${entry.role === 'assistant' ? 'ASSISTANT' : 'USER'}: ${String(entry.text ?? '').slice(0, 600)}`;
          })
          .join('\n');

        const promptInput = [
          'WORKSPACE CONTEXT (read-only JSON snapshot for the next 4 weeks + Inbox + Projects + Templates):',
          contextJson.slice(0, 60_000),
          historyText ? `\nRECENT CONVERSATION:\n${historyText}` : '',
          `\nUSER REQUEST:\n"""${message}"""`,
        ]
          .filter(Boolean)
          .join('\n');

        const client = new GoogleGenAI({ apiKey });
        const interaction = await client.interactions.create({
          model: 'gemini-helium',
          system_instruction: buildPlannerSystemInstruction({
            todayISO,
            language,
            activeProfileId,
          }),
          input: promptInput,
          generation_config: {
            thinking_level: thinkingLevel,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PLANNER_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
          },
          store: false,
        });

        const totalTokens = interaction.usage?.total_tokens ?? 0;
        await recordTokenUsage(decoded.uid, totalTokens);

        const parsed = safeParseJson<{
          assistantReply: string;
          spokenSummary: string;
          detectedLanguage: 'cs' | 'en';
          offTopicBlocked: boolean;
          proposals: unknown[];
        }>(interaction.output_text, {
          assistantReply:
            language === 'en'
              ? 'I could not structure a plan from that message. Could you rephrase it?'
              : 'Z této zprávy se nepodařilo sestavit strukturovaný plán. Zkus ji prosím upřesnit.',
          spokenSummary:
            language === 'en'
              ? 'Could you rephrase your planning request?'
              : 'Zkus prosím upřesnit svůj plánovací požadavek.',
          detectedLanguage: language,
          offTopicBlocked: false,
          proposals: [],
        });

        // Build validation context from workspaceContext
        const profilesRaw = Array.isArray(workspaceContext.profiles)
          ? (workspaceContext.profiles as Array<{ id: string; timeBands?: Array<{ id: string }> }>)
          : [];
        const extractIds = (arr: unknown): Set<string> =>
          new Set(
            Array.isArray(arr)
              ? arr
                  .map((x) => (x && typeof x === 'object' ? (x as { id?: string }).id : undefined))
                  .filter((id): id is string => typeof id === 'string')
              : []
          );

        const valCtx: ValidationContext = {
          profiles: profilesRaw.map((p) => ({
            id: p.id,
            timeBandIds: (p.timeBands ?? []).map((b) => b.id),
          })),
          existingIds: {
            schedule: extractIds(workspaceContext.scheduleItems),
            inbox: extractIds(workspaceContext.inboxItems),
            project: extractIds(workspaceContext.projects),
            template: extractIds(workspaceContext.weeklyTemplates),
          },
          defaultProfileId: activeProfileId || profilesRaw[0]?.id || '',
        };

        const { proposals, warnings } = sanitizeProposalsOnServer(
          Array.isArray(parsed.proposals) ? parsed.proposals : [],
          valCtx
        );

        res.json({
          assistantReply: parsed.assistantReply,
          spokenSummary: parsed.spokenSummary || parsed.assistantReply,
          detectedLanguage: parsed.detectedLanguage === 'en' ? 'en' : 'cs',
          offTopicBlocked: Boolean(parsed.offTopicBlocked),
          proposals,
          validationWarnings: warnings,
          quota: quotaCheck.quota,
        });
        return;
      }

      if (action === 'transcribe') {
        const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
        const language = (body.language === 'cs' || body.language === 'en' ? body.language : 'auto') as
          | 'cs'
          | 'en'
          | 'auto';

        if (!audioBase64) {
          res.status(400).json({ error: 'audioBase64 is required.' });
          return;
        }
        // Max ~5 MB base64 payload (~3.7 MB audio)
        if (audioBase64.length > 5_200_000) {
          res.status(400).json({ error: 'Audio recording is too large (max ~60 seconds).' });
          return;
        }

        const betaClient = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
        const langCodes =
          language === 'cs' ? ['cs-CZ'] : language === 'en' ? ['en-US'] : undefined;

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
        await recordTokenUsage(decoded.uid, interaction.usage?.total_tokens ?? 0);

        res.json({
          transcript,
          cleanedText: transcript,
          detectedLanguage: language === 'en' ? 'en' : 'cs',
          quota: quotaCheck.quota,
        });
        return;
      }

      if (action === 'tts') {
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        const language = body.language === 'en' ? 'en' : 'cs';

        if (!text) {
          res.status(400).json({ error: 'text is required.' });
          return;
        }
        const safeText = text.slice(0, 1000);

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

        await recordTokenUsage(decoded.uid, interaction.usage?.total_tokens ?? 0);

        if (!interaction.output_audio?.data) {
          res.status(502).json({ error: 'Gemini TTS returned no audio payload.' });
          return;
        }

        res.json({
          audioBase64: interaction.output_audio.data,
          mimeType: interaction.output_audio.mime_type || 'audio/wav',
          quota: quotaCheck.quota,
        });
        return;
      }

      res.status(400).json({ error: `Unknown action "${action}".` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal AI proxy error.';
      res.status(500).json({ error: msg });
    }
  }
);

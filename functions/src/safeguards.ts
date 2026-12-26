import * as admin from 'firebase-admin';

export interface SafeguardConfig {
  maxInputChars: number;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
  dailyTokenCap: number;
  allowedEmails: string[];
}

export interface QuotaSnapshot {
  remainingToday: number;
  dailyLimit: number;
  tokensUsedToday: number;
  dailyTokenCap: number;
}

export function loadSafeguardConfig(): SafeguardConfig {
  const parsePosInt = (val: string | undefined, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  };

  const rawEmails = (process.env.ALLOWED_EMAILS || '').trim();
  const allowedEmails = rawEmails
    ? rawEmails
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];

  return {
    maxInputChars: parsePosInt(process.env.AI_MAX_INPUT_CHARS, 2000),
    rateLimitPerMinute: parsePosInt(process.env.AI_RATE_LIMIT_PER_MINUTE, 10),
    rateLimitPerDay: parsePosInt(process.env.AI_RATE_LIMIT_PER_DAY, 80),
    dailyTokenCap: parsePosInt(process.env.AI_DAILY_TOKEN_CAP, 250000),
    allowedEmails,
  };
}

export function isEmailAllowed(email: string | undefined, config: SafeguardConfig): boolean {
  if (config.allowedEmails.length === 0) return true;
  if (!email) return false;
  return config.allowedEmails.includes(email.trim().toLowerCase());
}

// Fast in-memory sliding window guard (complemented by Firestore daily quota)
const minuteBuckets = new Map<string, number[]>();

export async function consumeUserQuota(
  uid: string,
  config: SafeguardConfig
): Promise<{ allowed: boolean; statusCode: number; error?: string; quota: QuotaSnapshot }> {
  const now = Date.now();
  const oneMinuteAgo = now - 60_000;
  const recent = (minuteBuckets.get(uid) ?? []).filter((ts) => ts > oneMinuteAgo);
  if (recent.length >= config.rateLimitPerMinute) {
    return {
      allowed: false,
      statusCode: 429,
      error: `Rate limit exceeded (${config.rateLimitPerMinute} requests/min). Please wait a moment.`,
      quota: {
        remainingToday: 0,
        dailyLimit: config.rateLimitPerDay,
        tokensUsedToday: 0,
        dailyTokenCap: config.dailyTokenCap,
      },
    };
  }
  recent.push(now);
  minuteBuckets.set(uid, recent);

  const todayKey = new Date().toISOString().slice(0, 10);
  const db = admin.firestore();
  const ref = db.collection('_ai_quotas').doc(`${uid}_${todayKey}`);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() as { requests?: number; tokens?: number }) : {};
    const requests = Number(data.requests ?? 0);
    const tokens = Number(data.tokens ?? 0);

    if (requests >= config.rateLimitPerDay) {
      return {
        allowed: false,
        statusCode: 429,
        error: `Daily request limit reached (${config.rateLimitPerDay}/day).`,
        quota: {
          remainingToday: 0,
          dailyLimit: config.rateLimitPerDay,
          tokensUsedToday: tokens,
          dailyTokenCap: config.dailyTokenCap,
        },
      };
    }

    if (tokens >= config.dailyTokenCap) {
      return {
        allowed: false,
        statusCode: 429,
        error: `Daily token budget reached (${config.dailyTokenCap} tokens/day).`,
        quota: {
          remainingToday: Math.max(0, config.rateLimitPerDay - requests),
          dailyLimit: config.rateLimitPerDay,
          tokensUsedToday: tokens,
          dailyTokenCap: config.dailyTokenCap,
        },
      };
    }

    const nextRequests = requests + 1;
    tx.set(
      ref,
      {
        uid,
        date: todayKey,
        requests: nextRequests,
        tokens,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      allowed: true,
      statusCode: 200,
      quota: {
        remainingToday: Math.max(0, config.rateLimitPerDay - nextRequests),
        dailyLimit: config.rateLimitPerDay,
        tokensUsedToday: tokens,
        dailyTokenCap: config.dailyTokenCap,
      },
    };
  });

  return result;
}

export async function recordTokenUsage(uid: string, tokensDelta: number): Promise<void> {
  if (!Number.isFinite(tokensDelta) || tokensDelta <= 0) return;
  const todayKey = new Date().toISOString().slice(0, 10);
  const db = admin.firestore();
  const ref = db.collection('_ai_quotas').doc(`${uid}_${todayKey}`);
  await ref.set(
    {
      uid,
      date: todayKey,
      tokens: admin.firestore.FieldValue.increment(Math.round(tokensDelta)),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ContextProfileSummary {
  id: string;
  timeBandIds: string[];
}

export interface ValidationContext {
  profiles: ContextProfileSummary[];
  existingIds: {
    schedule: Set<string>;
    inbox: Set<string>;
    project: Set<string>;
    template: Set<string>;
  };
  defaultProfileId: string;
}

export function sanitizeProposalsOnServer(
  rawProposals: unknown[],
  ctx: ValidationContext
): { proposals: Record<string, unknown>[]; warnings: string[] } {
  const warnings: string[] = [];
  const validProfileMap = new Map(ctx.profiles.map((p) => [p.id, p]));
  const capped = rawProposals.slice(0, 20);
  if (rawProposals.length > 20) {
    warnings.push('Proposals capped at 20 items per turn for safety.');
  }

  const sanitized: Record<string, unknown>[] = [];

  for (const raw of capped) {
    if (!raw || typeof raw !== 'object') continue;
    const item = { ...(raw as Record<string, unknown>) };
    const entityType = item.entityType as 'schedule' | 'inbox' | 'project' | 'template';
    const operation = item.operation as 'create' | 'update' | 'move' | 'delete';
    if (!['schedule', 'inbox', 'project', 'template'].includes(entityType)) continue;
    if (!['create', 'update', 'move', 'delete'].includes(operation)) continue;

    // Validate profileId
    const profileId =
      typeof item.profileId === 'string' && validProfileMap.has(item.profileId)
        ? item.profileId
        : ctx.defaultProfileId;
    if (profileId !== item.profileId) {
      warnings.push(`Unknown profileId replaced with active profile.`);
    }
    item.profileId = profileId;

    // Validate targetId on non-create ops
    if (operation !== 'create') {
      const targetId = typeof item.targetId === 'string' ? item.targetId : '';
      if (!targetId || !ctx.existingIds[entityType].has(targetId)) {
        warnings.push(`Skipped ${operation} on ${entityType}: target ID not found.`);
        continue;
      }
    }

    // Clamp minutes
    if (typeof item.recommendedMinutes === 'number' && Number.isFinite(item.recommendedMinutes)) {
      item.recommendedMinutes = Math.min(480, Math.max(5, Math.round(item.recommendedMinutes)));
    } else if (operation === 'create' && entityType !== 'project') {
      item.recommendedMinutes = 30;
    }

    // Validate bandId
    const profileBands = validProfileMap.get(profileId)?.timeBandIds ?? ['morning', 'forenoon', 'afternoon', 'evening'];
    if (typeof item.bandId === 'string' && item.bandId.length > 0) {
      if (!profileBands.includes(item.bandId)) {
        item.bandId = profileBands[0] ?? 'morning';
        warnings.push(`Invalid bandId normalized to ${String(item.bandId)}.`);
      }
    } else if (entityType === 'schedule' && operation === 'create') {
      item.bandId = profileBands[0] ?? 'morning';
    }

    // Validate ISO date
    if (typeof item.date === 'string' && item.date.length > 0 && !ISO_DATE_RE.test(item.date)) {
      warnings.push(`Invalid date "${item.date}" cleared.`);
      delete item.date;
    }

    // Validate dayOfWeek
    if (entityType === 'template' && typeof item.dayOfWeek === 'number') {
      const dow = Math.round(item.dayOfWeek);
      item.dayOfWeek = Math.min(7, Math.max(1, dow));
    }

    // Sanitize URL (only http/https)
    if (typeof item.launchUrl === 'string' && item.launchUrl.trim()) {
      const url = item.launchUrl.trim();
      if (!/^https?:\/\//i.test(url)) {
        delete item.launchUrl;
        warnings.push('Blocked non-HTTP(S) URL in proposal.');
      } else {
        item.launchUrl = url;
      }
    }

    sanitized.push(item);
  }

  return { proposals: sanitized, warnings };
}

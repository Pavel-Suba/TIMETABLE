import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { FamilyWorkspaceState } from '../types/models';
import { generateId } from './workspaceLogic';
import {
  isFirebaseConfigured,
  saveAiSessionsDoc,
  subscribeAiSessionsDoc,
} from '../lib/firebase';
import { loadAiSettings, saveAiSettings } from '../ai/aiClient';
import type {
  AiQuotaSnapshot,
  AiSettings,
  PlannerMessage,
  PlannerProposal,
  PlannerSession,
  ProposalStatus,
} from '../ai/types';

const SESSIONS_STORAGE_KEY = 'zivy_rozvrh_ai_sessions_v1';
const MAX_STORED_SESSIONS = 20;
const MAX_MESSAGES_PER_SESSION = 60;

export interface AiUndoSnapshot {
  stateBefore: FamilyWorkspaceState;
  appliedCount: number;
  appliedAt: string;
}

interface StoredSessionsState {
  sessions: PlannerSession[];
  activeSessionId: string;
  updatedAt: string;
}

export function createEmptySession(title = 'Nové plánování'): PlannerSession {
  const now = new Date().toISOString();
  return {
    id: generateId('aisess'),
    title,
    messages: [],
    proposals: [],
    createdAt: now,
    updatedAt: now,
  };
}

function loadLocalSessionsState(): StoredSessionsState {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) {
      const initial = createEmptySession();
      return { sessions: [initial], activeSessionId: initial.id, updatedAt: initial.updatedAt };
    }
    const parsed = JSON.parse(raw) as StoredSessionsState;
    if (parsed && Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
      const activeExists = parsed.sessions.some((s) => s.id === parsed.activeSessionId);
      return {
        sessions: parsed.sessions.slice(0, MAX_STORED_SESSIONS),
        activeSessionId: activeExists ? parsed.activeSessionId : parsed.sessions[0].id,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // fall back to fresh session
  }
  const initial = createEmptySession();
  return { sessions: [initial], activeSessionId: initial.id, updatedAt: initial.updatedAt };
}

export function useAiPlannerStore(user: User | null) {
  const [aiSettings, setAiSettingsState] = useState<AiSettings>(() => loadAiSettings());
  const [sessionsState, setSessionsState] = useState<StoredSessionsState>(() =>
    loadLocalSessionsState()
  );
  const [quota, setQuota] = useState<AiQuotaSnapshot | null>(null);
  const [lastUndoSnapshot, setLastUndoSnapshot] = useState<AiUndoSnapshot | null>(null);

  const ignoreNextRemotePushRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Průběžné okamžité ukládání do localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessionsState));
    } catch {
      // ignore storage quota edge cases
    }
  }, [sessionsState]);

  // Real-time synchronizace AI relací s Cloud Firestore (users/{uid}/aiPlanner/sessions)
  useEffect(() => {
    if (!isFirebaseConfigured || !user) return;
    const unsub = subscribeAiSessionsDoc<PlannerSession>(
      user.uid,
      (remote) => {
        if (remote && Array.isArray(remote.sessions) && remote.sessions.length > 0) {
          ignoreNextRemotePushRef.current = true;
          const activeExists = remote.sessions.some((s) => s.id === remote.activeSessionId);
          setSessionsState({
            sessions: remote.sessions.slice(0, MAX_STORED_SESSIONS),
            activeSessionId: activeExists ? remote.activeSessionId : remote.sessions[0].id,
            updatedAt: remote.updatedAt || new Date().toISOString(),
          });
        }
      },
      () => {
        // Offline / error -> localStorage remains source of truth
      }
    );
    return unsub;
  }, [user]);

  const mutateSessions = useCallback(
    (updater: (prev: StoredSessionsState) => StoredSessionsState) => {
      setSessionsState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;

        if (isFirebaseConfigured && user) {
          if (ignoreNextRemotePushRef.current) {
            ignoreNextRemotePushRef.current = false;
            return next;
          }
          if (saveTimerRef.current) {
            window.clearTimeout(saveTimerRef.current);
          }
          saveTimerRef.current = window.setTimeout(() => {
            saveAiSessionsDoc(user.uid, next).catch(() => {
              // ignore transient offline errors; localStorage is already saved
            });
          }, 400);
        }

        return next;
      });
    },
    [user]
  );

  const updateAiSettings = useCallback((patch: Partial<AiSettings>) => {
    setAiSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveAiSettings(next);
      return next;
    });
  }, []);

  const activeSession = useMemo(() => {
    return (
      sessionsState.sessions.find((s) => s.id === sessionsState.activeSessionId) ??
      sessionsState.sessions[0]
    );
  }, [sessionsState]);

  const createNewSession = useCallback(
    (defaultTitle: string) => {
      const fresh = createEmptySession(defaultTitle);
      mutateSessions((prev) => ({
        sessions: [fresh, ...prev.sessions].slice(0, MAX_STORED_SESSIONS),
        activeSessionId: fresh.id,
        updatedAt: fresh.updatedAt,
      }));
    },
    [mutateSessions]
  );

  const selectSession = useCallback(
    (sessionId: string) => {
      mutateSessions((prev) => {
        if (!prev.sessions.some((s) => s.id === sessionId)) return prev;
        return {
          ...prev,
          activeSessionId: sessionId,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [mutateSessions]
  );

  const deleteSession = useCallback(
    (sessionId: string, fallbackTitle: string) => {
      mutateSessions((prev) => {
        const remaining = prev.sessions.filter((s) => s.id !== sessionId);
        if (remaining.length === 0) {
          const fresh = createEmptySession(fallbackTitle);
          return {
            sessions: [fresh],
            activeSessionId: fresh.id,
            updatedAt: fresh.updatedAt,
          };
        }
        const nextActiveId =
          prev.activeSessionId === sessionId ? remaining[0].id : prev.activeSessionId;
        return {
          sessions: remaining,
          activeSessionId: nextActiveId,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [mutateSessions]
  );

  const appendTurn = useCallback(
    (
      userMessage: PlannerMessage,
      assistantMessage: PlannerMessage,
      newProposals: PlannerProposal[]
    ) => {
      const now = new Date().toISOString();
      mutateSessions((prev) => {
        const sessions = prev.sessions.map((sess) => {
          if (sess.id !== prev.activeSessionId) return sess;
          const isFirstMessage = sess.messages.length === 0;
          const derivedTitle = isFirstMessage
            ? userMessage.text.trim().slice(0, 46) || sess.title
            : sess.title;
          // Při upřesnění plánu nahradíme staré čekající návrhy novou variantou,
          // aby se nemíchaly dvě verze stejných karet. Pokud AI vrátí jen dotaz (0 návrhů),
          // stávající čekající návrhy zůstanou zachované.
          const preservedProposals =
            newProposals.length > 0
              ? sess.proposals.filter((p) => p.status !== 'pending')
              : sess.proposals;
          return {
            ...sess,
            title: derivedTitle,
            messages: [...sess.messages, userMessage, assistantMessage].slice(
              -MAX_MESSAGES_PER_SESSION
            ),
            proposals: [...preservedProposals, ...newProposals],
            updatedAt: now,
          };
        });
        return {
          ...prev,
          sessions,
          updatedAt: now,
        };
      });
    },
    [mutateSessions]
  );

  const updateProposal = useCallback(
    (proposalId: string, patch: Partial<PlannerProposal>) => {
      const now = new Date().toISOString();
      mutateSessions((prev) => ({
        ...prev,
        sessions: prev.sessions.map((sess) =>
          sess.id !== prev.activeSessionId
            ? sess
            : {
                ...sess,
                proposals: sess.proposals.map((p) =>
                  p.id === proposalId ? { ...p, ...patch } : p
                ),
                updatedAt: now,
              }
        ),
        updatedAt: now,
      }));
    },
    [mutateSessions]
  );

  const markProposalsStatus = useCallback(
    (proposalIds: string[], status: ProposalStatus) => {
      if (proposalIds.length === 0) return;
      const idSet = new Set(proposalIds);
      const now = new Date().toISOString();
      mutateSessions((prev) => ({
        ...prev,
        sessions: prev.sessions.map((sess) =>
          sess.id !== prev.activeSessionId
            ? sess
            : {
                ...sess,
                proposals: sess.proposals.map((p) =>
                  idSet.has(p.id) ? { ...p, status } : p
                ),
                updatedAt: now,
              }
        ),
        updatedAt: now,
      }));
    },
    [mutateSessions]
  );

  const clearPendingProposals = useCallback(() => {
    const now = new Date().toISOString();
    mutateSessions((prev) => ({
      ...prev,
      sessions: prev.sessions.map((sess) =>
        sess.id !== prev.activeSessionId
          ? sess
          : {
              ...sess,
              proposals: sess.proposals.map((p) =>
                p.status === 'pending' ? { ...p, status: 'rejected' as const } : p
              ),
              updatedAt: now,
            }
      ),
      updatedAt: now,
    }));
  }, [mutateSessions]);

  const recordUndoSnapshot = useCallback(
    (stateBefore: FamilyWorkspaceState, appliedCount: number) => {
      setLastUndoSnapshot({
        stateBefore,
        appliedCount,
        appliedAt: new Date().toISOString(),
      });
    },
    []
  );

  const clearUndoSnapshot = useCallback(() => {
    setLastUndoSnapshot(null);
  }, []);

  return {
    aiSettings,
    updateAiSettings,
    sessions: sessionsState.sessions,
    activeSession,
    createNewSession,
    selectSession,
    deleteSession,
    appendTurn,
    updateProposal,
    markProposalsStatus,
    clearPendingProposals,
    quota,
    setQuota,
    lastUndoSnapshot,
    recordUndoSnapshot,
    clearUndoSnapshot,
  };
}

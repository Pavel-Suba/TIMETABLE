import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { FamilyWorkspaceState } from '../types/models';
import { createInitialWorkspaceState } from '../data/seedData';
import {
  isFirebaseConfigured,
  saveWorkspaceDoc,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  subscribeWorkspaceDoc,
} from '../lib/firebase';

const STORAGE_KEY = 'zivy_rozvrh_workspace_v1';

function loadLocalState(): FamilyWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed = JSON.parse(raw) as FamilyWorkspaceState;
    if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
      return parsed;
    }
    return createInitialWorkspaceState();
  } catch {
    return createInitialWorkspaceState();
  }
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export function useWorkspaceStore() {
  const [state, setState] = useState<FamilyWorkspaceState>(() => loadLocalState());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'syncing' : 'local'
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const ignoreNextRemotePushRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Persist locally immediately for instant offline PWA startup
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota edge cases
    }
  }, [state]);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsub = subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
      setSyncStatus(u ? 'syncing' : 'local');
      if (u) setSyncError(null);
    });
    return unsub;
  }, []);

  // Real-time Firestore listener when signed in
  useEffect(() => {
    if (!isFirebaseConfigured || !user) return;

    const unsub = subscribeWorkspaceDoc(
      user.uid,
      (remoteState) => {
        if (remoteState && Array.isArray(remoteState.profiles) && remoteState.profiles.length > 0) {
          ignoreNextRemotePushRef.current = true;
          setState(remoteState);
          setSyncStatus('synced');
        } else {
          // První přihlášení nového uživatele -> nahrajeme jeho aktuální lokální data do Firestore
          saveWorkspaceDoc(user.uid, loadLocalState())
            .then(() => setSyncStatus('synced'))
            .catch((err) => {
              setSyncStatus('error');
              setSyncError(err instanceof Error ? err.message : 'Chyba ukládání do cloudu');
            });
        }
      },
      (err) => {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
        setSyncError(err.message);
      }
    );

    return unsub;
  }, [user]);

  // Debounced push to Firestore on local mutations
  const updateState = useCallback(
    (updater: (prev: FamilyWorkspaceState) => FamilyWorkspaceState) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;

        if (isFirebaseConfigured && user) {
          if (ignoreNextRemotePushRef.current) {
            ignoreNextRemotePushRef.current = false;
            return next;
          }
          setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
          if (saveTimerRef.current) {
            window.clearTimeout(saveTimerRef.current);
          }
          saveTimerRef.current = window.setTimeout(() => {
            saveWorkspaceDoc(user.uid, next)
              .then(() => {
                setSyncStatus(navigator.onLine ? 'synced' : 'offline');
                setSyncError(null);
              })
              .catch((err) => {
                setSyncStatus(navigator.onLine ? 'error' : 'offline');
                setSyncError(err instanceof Error ? err.message : 'Chyba synchronizace');
              });
          }, 350);
        }

        return next;
      });
    },
    [user]
  );

  // Track online/offline browser transitions
  useEffect(() => {
    const onOnline = () => {
      if (user) setSyncStatus('synced');
    };
    const onOffline = () => {
      if (user) setSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [user]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialWorkspaceState();
    updateState(() => fresh);
  }, [updateState]);

  const activeProfile =
    state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];

  return {
    state,
    activeProfile,
    updateState,
    user,
    authReady,
    isFirebaseConfigured,
    syncStatus,
    syncError,
    signInWithGoogle,
    signOutUser,
    resetDemoData,
  };
}

import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  onSnapshot,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import type { FamilyWorkspaceState } from '../types/models';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = initializeFirestore(app, {});
  }
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<void> {
  if (!auth) {
    throw new Error(
      'Firebase není nakonfigurován. Doplň proměnné prostředí v souboru .env podle .env.example.'
    );
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/**
 * Odstraní nedefinované vlastnosti před uložením do Firestore (Firestore nepřijímá undefined).
 */
function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function subscribeWorkspaceDoc(
  uid: string,
  onData: (state: FamilyWorkspaceState | null) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) return () => {};
  const ref = doc(db, 'users', uid, 'workspace', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as FamilyWorkspaceState);
      } else {
        onData(null);
      }
    },
    (error) => onError(error)
  );
}

export async function saveWorkspaceDoc(
  uid: string,
  state: FamilyWorkspaceState
): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid, 'workspace', 'main');
  await setDoc(ref, stripUndefined(state), { merge: false });
}

export async function getCurrentIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export interface StoredAiSessionsDoc<TSession> {
  sessions: TSession[];
  activeSessionId: string;
  updatedAt: string;
}

export function subscribeAiSessionsDoc<TSession>(
  uid: string,
  onData: (data: StoredAiSessionsDoc<TSession> | null) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) return () => {};
  const ref = doc(db, 'users', uid, 'aiPlanner', 'sessions');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as StoredAiSessionsDoc<TSession>);
      } else {
        onData(null);
      }
    },
    (error) => onError(error)
  );
}

export async function saveAiSessionsDoc<TSession>(
  uid: string,
  payload: StoredAiSessionsDoc<TSession>
): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid, 'aiPlanner', 'sessions');
  await setDoc(ref, stripUndefined(payload), { merge: false });
}

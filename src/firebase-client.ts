import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface CloudUserInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  emailVerified: boolean;
}

interface PendingMutation {
  id: string;
  kind: 'theme' | 'collection' | 'createWatchlist' | 'updateWatchlist' | 'removeWatchlist';
  payload: unknown;
}

/* Blueprint-synchronized constants (verbatim from firebase-blueprint.json) */
const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const VALID_SWATCH_PATTERN = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_THEMES = ['light', 'dark', 'system'];
const ALLOWED_COLLECTIONS = ['curated', 'airing', 'top', 'upcoming', 'movies'];
const ALLOWED_WATCH_STATUSES = ['plan', 'watching', 'completed', 'dropped'];

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let initialized = false;
let initError = '';
let authReady = false;
let currentUser: User | null = null;
let profileReadyPromise: Promise<unknown> = Promise.resolve();
let lastConnectionStatus: 'pending' | 'connected' | 'offline' | 'error' = 'pending';
const pendingCreates: Record<string, Promise<boolean> | undefined> = {};
const retryQueue: PendingMutation[] = [];
const authListeners: Array<(user: CloudUserInfo | null, ready: boolean) => void> = [];

function emitDiagnostic(level: 'info' | 'warn' | 'error', source: string, message: string): void {
  try {
    window.dispatchEvent(
      new CustomEvent('anipick:diagnostic', {
        detail: { level, source, message, ts: Date.now() },
      })
    );
  } catch {
    /* ignore */
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = auth ? auth.currentUser : null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user ? user.uid : null,
      email: user ? user.email : null,
      emailVerified: user ? user.emailVerified : null,
      isAnonymous: user ? user.isAnonymous : null,
      tenantId: user ? user.tenantId : null,
      providerInfo:
        user && Array.isArray(user.providerData)
          ? user.providerData.map((provider) => ({
              providerId: provider.providerId,
              email: provider.email,
            }))
          : [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  emitDiagnostic('error', 'firestore', `${operationType} ${path || ''}: ${errInfo.error}`);
  throw new Error(JSON.stringify(errInfo));
}

function isTransientNetworkError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('deadline-exceeded')
  );
}

function enqueueRetry(mutation: PendingMutation): void {
  const existingIdx = retryQueue.findIndex(
    (m) => m.id === mutation.id && m.kind === mutation.kind
  );
  if (existingIdx !== -1) {
    retryQueue[existingIdx] = mutation;
  } else if (retryQueue.length < 30) {
    retryQueue.push(mutation);
  }
  emitDiagnostic('warn', 'self-heal', `Queued ${mutation.kind} for automatic retry on reconnect`);
}

function safeHttpsString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return '';
  }
  return trimmed.slice(0, maxLen);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const floored = Math.floor(num);
  if (floored < min) return min;
  if (floored > max) return max;
  return floored;
}

function clampFloat(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, num));
  return Math.round(clamped * 100) / 100;
}

function sanitizeId(rawId: unknown): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 128);
  return VALID_ID_PATTERN.test(cleaned) ? cleaned : '';
}

function sanitizeStringArray(arr: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(arr)) {
    return [];
  }
  const result: string[] = [];
  for (let i = 0; i < arr.length && result.length < maxItems; i++) {
    const str = String(arr[i] == null ? '' : arr[i]).trim().slice(0, maxItemLen);
    if (str.length > 0 && result.indexOf(str) === -1) {
      result.push(str);
    }
  }
  return result;
}

function sanitizeTheme(value: unknown): 'light' | 'dark' | 'system' {
  return ALLOWED_THEMES.includes(String(value)) ? (String(value) as 'light' | 'dark' | 'system') : 'system';
}

function sanitizeCollection(value: unknown): string {
  return ALLOWED_COLLECTIONS.includes(String(value)) ? String(value) : 'curated';
}

function sanitizeWatchStatus(value: unknown): 'plan' | 'watching' | 'completed' | 'dropped' {
  return ALLOWED_WATCH_STATUSES.includes(String(value))
    ? (String(value) as 'plan' | 'watching' | 'completed' | 'dropped')
    : 'plan';
}

function sanitizeSwatch(value: unknown): string {
  const str = String(value || '').trim();
  return VALID_SWATCH_PATTERN.test(str) ? str : '#24478F';
}

function buildUserInfo(user: User | null): CloudUserInfo | null {
  if (!user) {
    return null;
  }
  return {
    uid: user.uid,
    displayName: (user.displayName || 'AniPick Member').trim().slice(0, 120) || 'AniPick Member',
    email: user.email || '',
    photoURL: safeHttpsString(user.photoURL || '', 500),
    emailVerified: Boolean(user.emailVerified),
  };
}

function notifyAuthListeners(): void {
  const info = buildUserInfo(currentUser);
  for (let i = 0; i < authListeners.length; i++) {
    try {
      authListeners[i](info, authReady);
    } catch (err) {
      console.error('Auth listener error:', err);
    }
  }
}

async function testConnection(): Promise<'connected' | 'offline' | 'error'> {
  if (!db) {
    lastConnectionStatus = 'error';
    return 'error';
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    lastConnectionStatus = 'connected';
    emitDiagnostic('info', 'firestore', 'Firestore server connection verified');
    return 'connected';
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      lastConnectionStatus = 'offline';
      emitDiagnostic('warn', 'firestore', 'Firestore reported client offline');
      return 'offline';
    }
    /* Permission denied on /test/connection still proves live reachability to Firestore rules! */
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      lastConnectionStatus = 'connected';
      emitDiagnostic('info', 'firestore', 'Firestore endpoint reachable and security rules active');
      return 'connected';
    }
    lastConnectionStatus = 'error';
    emitDiagnostic('warn', 'firestore', `Connection probe error: ${msg}`);
    return 'error';
  }
}

/* Synchronous, immediate initialization using bundled Firebase SDK & config */
function initFirebaseSync(): void {
  try {
    if (
      !firebaseConfig ||
      !firebaseConfig.apiKey ||
      !firebaseConfig.projectId ||
      firebaseConfig.projectId === 'remixed-project-id'
    ) {
      throw new Error('Firebase configuration is incomplete.');
    }

    app = getApps().length ? getApp() : initializeApp(firebaseConfig);

    /* Self-healing Auth initialization: resilient persistence cascade for mobile & embedded iframes */
    try {
      auth = initializeAuth(app, {
        persistence: [
          indexedDBLocalPersistence,
          browserLocalPersistence,
          browserSessionPersistence,
          inMemoryPersistence,
        ],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      auth = getAuth(app);
    }

    /* CRITICAL: Always pass firebaseConfig.firestoreDatabaseId explicitly */
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    initialized = true;
    initError = '';

    emitDiagnostic('info', 'firebase', `Firebase initialized (${firebaseConfig.projectId})`);

    if (typeof window !== 'undefined') {
      testConnection();
    }

    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      profileReadyPromise = Promise.resolve();
      authReady = true;
      emitDiagnostic(
        'info',
        'auth',
        user ? `Signed in (${user.uid.slice(0, 6)}...)` : 'Signed out (guest mode)'
      );
      notifyAuthListeners();
    });
  } catch (err) {
    initError = err instanceof Error ? err.message : String(err);
    console.warn('AniPick Firebase initialization issue:', err);
    emitDiagnostic('error', 'firebase', `Init error: ${initError}`);
    initialized = false;
    authReady = true;
    currentUser = null;
    notifyAuthListeners();
  }
}

/* Call signInWithPopup directly in the user click gesture (no preceding awaits!) */
function signInWithGoogle(): Promise<CloudUserInfo | null> {
  if (!initialized || !auth || !googleProvider) {
    return Promise.reject(
      new Error(initError || 'Firebase Authentication is not initialized yet.')
    );
  }
  emitDiagnostic('info', 'auth', 'Opening Google Sign-In popup');
  return signInWithPopup(auth, googleProvider, browserPopupRedirectResolver)
    .then((result) => {
      currentUser = result.user || null;
      authReady = true;
      emitDiagnostic('info', 'auth', 'Google Sign-In succeeded');
      notifyAuthListeners();
      return buildUserInfo(currentUser);
    })
    .catch((err) => {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      emitDiagnostic('warn', 'auth', `Google Sign-In error: ${code || String(err)}`);
      throw err;
    });
}

async function signOutUser(): Promise<void> {
  if (!initialized || !auth) {
    return;
  }
  retryQueue.length = 0;
  await signOut(auth);
}

async function ensureUserProfile(defaults?: { theme?: string; defaultCollection?: string }) {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return null;
  }
  const user = auth.currentUser;
  const uid = sanitizeId(user.uid);
  if (!uid) {
    return null;
  }

  const run = (async () => {
    const path = 'users/' + uid;
    const profileRef = doc(db!, 'users', uid);

    let snap;
    try {
      snap = await getDoc(profileRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    const displayName =
      (user.displayName || 'AniPick Member').trim().slice(0, 120) || 'AniPick Member';
    const photoURL = safeHttpsString(user.photoURL || '', 500);

    if (!snap.exists()) {
      const newProfile = {
        uid,
        displayName,
        photoURL,
        theme: sanitizeTheme(defaults && defaults.theme),
        defaultCollection: sanitizeCollection(defaults && defaults.defaultCollection),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(profileRef, newProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return {
        uid,
        displayName: newProfile.displayName,
        photoURL: newProfile.photoURL,
        theme: newProfile.theme,
        defaultCollection: newProfile.defaultCollection,
      };
    }

    const existing = snap.data();
    if (existing.displayName !== displayName || existing.photoURL !== photoURL) {
      try {
        await updateDoc(profileRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    return {
      uid,
      displayName,
      photoURL,
      theme: sanitizeTheme(existing.theme),
      defaultCollection: sanitizeCollection(existing.defaultCollection),
    };
  })();

  profileReadyPromise = run.catch(() => null);
  return run;
}

async function updateThemePreference(theme: string): Promise<void> {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return;
  }
  await profileReadyPromise;
  const uid = sanitizeId(auth.currentUser.uid);
  if (!uid) {
    return;
  }
  const path = 'users/' + uid;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: sanitizeTheme(theme),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isTransientNetworkError(error)) {
      enqueueRetry({ id: 'theme', kind: 'theme', payload: theme });
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function updateDefaultCollectionPreference(collectionKey: string): Promise<void> {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return;
  }
  await profileReadyPromise;
  const uid = sanitizeId(auth.currentUser.uid);
  if (!uid) {
    return;
  }
  const path = 'users/' + uid;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultCollection: sanitizeCollection(collectionKey),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isTransientNetworkError(error)) {
      enqueueRetry({ id: 'collection', kind: 'collection', payload: collectionKey });
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function loadCloudWatchlist() {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return [];
  }
  const uid = sanitizeId(auth.currentUser.uid);
  if (!uid) {
    return [];
  }
  const colPath = 'users/' + uid + '/watchlist';
  try {
    const q = query(
      collection(db, 'users', uid, 'watchlist'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const items: Array<Record<string, unknown>> = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      items.push({
        id: data.animeId || docSnap.id,
        malId: data.malId || null,
        title: data.title || 'Untitled',
        year: data.year || 'TBA',
        type: data.type || 'TV',
        episodes: data.episodes > 0 ? data.episodes : null,
        status: data.status || 'Finished',
        score: data.score > 0 ? data.score : null,
        studio: data.studio || 'Studio TBA',
        swatch: sanitizeSwatch(data.swatch),
        imageUrl: safeHttpsString(data.imageUrl || '', 500),
        genres: Array.isArray(data.genres) ? data.genres : [],
        services: Array.isArray(data.services) ? data.services : ['Crunchyroll'],
        watchStatus: sanitizeWatchStatus(data.watchStatus),
        userRating: clampInt(data.userRating, 0, 10, 0),
        episodesWatched: clampInt(data.episodesWatched, 0, 5000, 0),
        notes: typeof data.notes === 'string' ? data.notes.slice(0, 500) : '',
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function'
            ? data.updatedAt.toMillis()
            : 0,
      });
    });
    items.sort((a, b) => Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

async function createWatchlistItem(item: Record<string, unknown>): Promise<boolean> {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return false;
  }
  await profileReadyPromise;
  const uid = sanitizeId(auth.currentUser.uid);
  const animeId = sanitizeId(item && item.id);
  if (!uid || !animeId) {
    return false;
  }
  const docPath = 'users/' + uid + '/watchlist/' + animeId;
  const payload = {
    ownerId: uid,
    animeId,
    malId: clampInt(item.malId, 0, 10000000, 0),
    title: String(item.title || 'Untitled').trim().slice(0, 200) || 'Untitled',
    year: String(item.year == null ? 'TBA' : item.year).trim().slice(0, 16) || 'TBA',
    type: String(item.type || 'TV').trim().slice(0, 32) || 'TV',
    episodes: clampInt(item.episodes, 0, 5000, 0),
    status: String(item.status || 'Finished').trim().slice(0, 32) || 'Finished',
    score: clampFloat(item.score, 0, 10, 0),
    studio: String(item.studio || 'Studio TBA').trim().slice(0, 120) || 'Studio TBA',
    swatch: sanitizeSwatch(item.swatch),
    imageUrl: safeHttpsString(item.imageUrl || '', 500),
    genres: sanitizeStringArray(item.genres, 8, 40),
    services: sanitizeStringArray(item.services, 8, 60),
    watchStatus: sanitizeWatchStatus(item.watchStatus),
    userRating: clampInt(item.userRating, 0, 10, 0),
    episodesWatched: clampInt(item.episodesWatched, 0, 5000, 0),
    notes: String(item.notes || '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const createPromise = (async () => {
    try {
      await setDoc(doc(db!, 'users', uid, 'watchlist', animeId), payload);
      return true;
    } catch (error) {
      if (isTransientNetworkError(error)) {
        enqueueRetry({ id: animeId, kind: 'createWatchlist', payload: item });
      }
      handleFirestoreError(error, OperationType.CREATE, docPath);
    } finally {
      delete pendingCreates[animeId];
    }
  })();

  pendingCreates[animeId] = createPromise.catch(() => false);
  return createPromise;
}

async function updateWatchlistTracking(
  animeIdRaw: string,
  tracking: Record<string, unknown>
): Promise<boolean> {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return false;
  }
  await profileReadyPromise;
  const uid = sanitizeId(auth.currentUser.uid);
  const animeId = sanitizeId(animeIdRaw);
  if (!uid || !animeId) {
    return false;
  }
  if (pendingCreates[animeId]) {
    await pendingCreates[animeId];
  }
  const docPath = 'users/' + uid + '/watchlist/' + animeId;
  const patch = {
    watchStatus: sanitizeWatchStatus(tracking && tracking.watchStatus),
    userRating: clampInt(tracking && tracking.userRating, 0, 10, 0),
    episodesWatched: clampInt(tracking && tracking.episodesWatched, 0, 5000, 0),
    notes: String((tracking && tracking.notes) || '').trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid, 'watchlist', animeId), patch);
    return true;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      enqueueRetry({ id: animeId, kind: 'updateWatchlist', payload: tracking });
    }
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

async function removeWatchlistItem(animeIdRaw: string): Promise<boolean> {
  if (!initialized || !db || !auth || !auth.currentUser) {
    return false;
  }
  await profileReadyPromise;
  const uid = sanitizeId(auth.currentUser.uid);
  const animeId = sanitizeId(animeIdRaw);
  if (!uid || !animeId) {
    return false;
  }
  if (pendingCreates[animeId]) {
    await pendingCreates[animeId];
  }
  const docPath = 'users/' + uid + '/watchlist/' + animeId;
  try {
    await deleteDoc(doc(db, 'users', uid, 'watchlist', animeId));
    return true;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      enqueueRetry({ id: animeId, kind: 'removeWatchlist', payload: null });
    }
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

async function flushRetryQueue(): Promise<{ replayed: number; remaining: number }> {
  if (!initialized || !auth || !auth.currentUser || retryQueue.length === 0) {
    return { replayed: 0, remaining: retryQueue.length };
  }
  const batch = retryQueue.splice(0, retryQueue.length);
  let replayed = 0;
  for (const task of batch) {
    try {
      if (task.kind === 'theme') {
        await updateThemePreference(String(task.payload));
      } else if (task.kind === 'collection') {
        await updateDefaultCollectionPreference(String(task.payload));
      } else if (task.kind === 'createWatchlist') {
        await createWatchlistItem(task.payload as Record<string, unknown>);
      } else if (task.kind === 'updateWatchlist') {
        await updateWatchlistTracking(task.id, task.payload as Record<string, unknown>);
      } else if (task.kind === 'removeWatchlist') {
        await removeWatchlistItem(task.id);
      }
      replayed++;
    } catch {
      /* failed item was re-enqueued if still transient */
    }
  }
  if (replayed > 0) {
    emitDiagnostic('info', 'self-heal', `Replayed ${replayed} queued cloud update(s)`);
  }
  return { replayed, remaining: retryQueue.length };
}

initFirebaseSync();

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushRetryQueue();
  });
}

declare global {
  interface Window {
    AniPickCloud?: Record<string, unknown>;
  }
}

window.AniPickCloud = {
  isAvailable() {
    return initialized;
  },
  isReady() {
    return authReady;
  },
  getInitError() {
    return initError;
  },
  getDiagnostics() {
    return {
      initialized,
      authReady,
      connectionStatus: lastConnectionStatus,
      projectId: firebaseConfig ? firebaseConfig.projectId : '',
      authDomain: firebaseConfig ? firebaseConfig.authDomain : '',
      pendingRetries: retryQueue.length,
    };
  },
  checkConnection: testConnection,
  flushRetryQueue,
  getUser() {
    return buildUserInfo(currentUser);
  },
  onAuthChange(cb: (user: CloudUserInfo | null, ready: boolean) => void) {
    if (typeof cb === 'function') {
      authListeners.push(cb);
      if (authReady) {
        cb(buildUserInfo(currentUser), authReady);
      }
    }
  },
  signIn: signInWithGoogle,
  signOut: signOutUser,
  ensureProfile: ensureUserProfile,
  updateTheme: updateThemePreference,
  updateDefaultCollection: updateDefaultCollectionPreference,
  loadWatchlist: loadCloudWatchlist,
  createWatchlistItem,
  updateWatchlistTracking,
  removeWatchlistItem,
};

window.dispatchEvent(new CustomEvent('anipick:cloud-ready'));

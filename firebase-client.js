import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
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
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

/* Blueprint-synchronized constants (verbatim from firebase-blueprint.json) */
const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const VALID_SWATCH_PATTERN = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_THEMES = ['light', 'dark', 'system'];
const ALLOWED_COLLECTIONS = ['curated', 'airing', 'top', 'upcoming', 'movies'];
const ALLOWED_WATCH_STATUSES = ['plan', 'watching', 'completed', 'dropped'];

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let authReady = false;
let currentUser = null;
let initialized = false;
let profileReadyPromise = Promise.resolve();
const pendingCreates = {};
const authListeners = [];

function handleFirestoreError(error, operationType, path) {
  const user = auth ? auth.currentUser : null;
  const errInfo = {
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
  throw new Error(JSON.stringify(errInfo));
}

function safeHttpsString(value, maxLen) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return '';
  }
  return trimmed.slice(0, maxLen);
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const floored = Math.floor(num);
  if (floored < min) return min;
  if (floored > max) return max;
  return floored;
}

function clampFloat(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, num));
  return Math.round(clamped * 100) / 100;
}

function sanitizeId(rawId) {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 128);
  return VALID_ID_PATTERN.test(cleaned) ? cleaned : '';
}

function sanitizeStringArray(arr, maxItems, maxItemLen) {
  if (!Array.isArray(arr)) {
    return [];
  }
  const result = [];
  for (let i = 0; i < arr.length && result.length < maxItems; i++) {
    const str = String(arr[i] == null ? '' : arr[i]).trim().slice(0, maxItemLen);
    if (str.length > 0 && result.indexOf(str) === -1) {
      result.push(str);
    }
  }
  return result;
}

function sanitizeTheme(value) {
  return ALLOWED_THEMES.includes(value) ? value : 'system';
}

function sanitizeCollection(value) {
  return ALLOWED_COLLECTIONS.includes(value) ? value : 'curated';
}

function sanitizeWatchStatus(value) {
  return ALLOWED_WATCH_STATUSES.includes(value) ? value : 'plan';
}

function sanitizeSwatch(value) {
  const str = String(value || '').trim();
  return VALID_SWATCH_PATTERN.test(str) ? str : '#24478F';
}

function buildUserInfo(user) {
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

function notifyAuthListeners() {
  const info = buildUserInfo(currentUser);
  for (let i = 0; i < authListeners.length; i++) {
    try {
      authListeners[i](info, authReady);
    } catch (err) {
      console.error('Auth listener error:', err);
    }
  }
}

async function testConnection() {
  if (!db) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

async function initFirebase() {
  try {
    const response = await fetch('./firebase-applet-config.json', {
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error('Firebase config unavailable');
    }
    const cfg = await response.json();
    if (!cfg || !cfg.apiKey || !cfg.projectId || cfg.projectId === 'remixed-project-id') {
      throw new Error('Firebase config incomplete');
    }

    app = initializeApp(cfg);
    auth = getAuth(app);
    /* CRITICAL: Always pass cfg.firestoreDatabaseId explicitly */
    db = getFirestore(app, cfg.firestoreDatabaseId);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    initialized = true;

    testConnection();

    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      profileReadyPromise = Promise.resolve();
      authReady = true;
      notifyAuthListeners();
    });
  } catch (err) {
    console.warn('AniPick cloud sync unavailable; falling back to local browser storage.', err);
    initialized = false;
    authReady = true;
    currentUser = null;
    notifyAuthListeners();
  }
}

async function signInWithGoogle() {
  if (!initialized || !auth || !googleProvider) {
    throw new Error('Cloud sign-in is not available in this environment.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  return buildUserInfo(result.user);
}

async function signOutUser() {
  if (!initialized || !auth) {
    return;
  }
  await signOut(auth);
}

async function ensureUserProfile(defaults) {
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
    const profileRef = doc(db, 'users', uid);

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

async function updateThemePreference(theme) {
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
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function updateDefaultCollectionPreference(collectionKey) {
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
    const items = [];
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
    items.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

async function createWatchlistItem(item) {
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
    title: (String(item.title || 'Untitled').trim().slice(0, 200)) || 'Untitled',
    year: (String(item.year == null ? 'TBA' : item.year).trim().slice(0, 16)) || 'TBA',
    type: (String(item.type || 'TV').trim().slice(0, 32)) || 'TV',
    episodes: clampInt(item.episodes, 0, 5000, 0),
    status: (String(item.status || 'Finished').trim().slice(0, 32)) || 'Finished',
    score: clampFloat(item.score, 0, 10, 0),
    studio: (String(item.studio || 'Studio TBA').trim().slice(0, 120)) || 'Studio TBA',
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
      await setDoc(doc(db, 'users', uid, 'watchlist', animeId), payload);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    } finally {
      delete pendingCreates[animeId];
    }
  })();

  pendingCreates[animeId] = createPromise.catch(() => false);
  return createPromise;
}

async function updateWatchlistTracking(animeIdRaw, tracking) {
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
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

async function removeWatchlistItem(animeIdRaw) {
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
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

window.AniPickCloud = {
  isAvailable() {
    return initialized;
  },
  isReady() {
    return authReady;
  },
  getUser() {
    return buildUserInfo(currentUser);
  },
  onAuthChange(cb) {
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
initFirebase();

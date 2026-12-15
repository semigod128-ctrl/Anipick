/**
 * Phase 0 Security TDD Test Specification for AniPick Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads against the exact
 * schema & rule invariants enforced in firestore.rules.
 */

export interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

export interface RuleSimulationContext {
  auth: AuthContext | null;
  parentUserExists: boolean;
  serverTimeMs: number;
}

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  ctx: RuleSimulationContext;
  existing?: Record<string, unknown>;
  incoming?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_SWATCH_REGEX = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_THEMES = ['light', 'dark', 'system'];
const ALLOWED_COLLECTIONS = ['curated', 'airing', 'top', 'upcoming', 'movies'];
const ALLOWED_WATCH_STATUSES = ['plan', 'watching', 'completed', 'dropped'];

const PROFILE_KEYS = [
  'uid',
  'displayName',
  'photoURL',
  'theme',
  'defaultCollection',
  'createdAt',
  'updatedAt',
];

const WATCHLIST_KEYS = [
  'ownerId',
  'animeId',
  'malId',
  'title',
  'year',
  'type',
  'episodes',
  'status',
  'score',
  'studio',
  'swatch',
  'imageUrl',
  'genres',
  'services',
  'watchStatus',
  'userRating',
  'episodesWatched',
  'notes',
  'createdAt',
  'updatedAt',
];

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function hasExactKeys(data: Record<string, unknown>, allowed: string[]): boolean {
  const keys = Object.keys(data);
  return (
    allowed.every((k) => keys.includes(k)) &&
    keys.every((k) => allowed.includes(k))
  );
}

function isValidUserProfile(data: Record<string, unknown>, authUid: string): boolean {
  return (
    hasExactKeys(data, PROFILE_KEYS) &&
    isValidId(data.uid) &&
    data.uid === authUid &&
    typeof data.displayName === 'string' &&
    data.displayName.length >= 1 &&
    data.displayName.length <= 120 &&
    typeof data.photoURL === 'string' &&
    data.photoURL.length <= 500 &&
    typeof data.theme === 'string' &&
    ALLOWED_THEMES.includes(data.theme) &&
    typeof data.defaultCollection === 'string' &&
    ALLOWED_COLLECTIONS.includes(data.defaultCollection) &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

function isValidWatchlistItem(
  data: Record<string, unknown>,
  authUid: string,
  animeId: string
): boolean {
  const genres = data.genres;
  const services = data.services;
  return (
    hasExactKeys(data, WATCHLIST_KEYS) &&
    isValidId(data.ownerId) &&
    data.ownerId === authUid &&
    isValidId(data.animeId) &&
    data.animeId === animeId &&
    typeof data.malId === 'number' &&
    Number.isInteger(data.malId) &&
    data.malId >= 0 &&
    typeof data.title === 'string' &&
    data.title.length >= 1 &&
    data.title.length <= 200 &&
    typeof data.year === 'string' &&
    data.year.length >= 1 &&
    data.year.length <= 16 &&
    typeof data.type === 'string' &&
    data.type.length >= 1 &&
    data.type.length <= 32 &&
    typeof data.episodes === 'number' &&
    Number.isInteger(data.episodes) &&
    data.episodes >= 0 &&
    data.episodes <= 5000 &&
    typeof data.status === 'string' &&
    data.status.length >= 1 &&
    data.status.length <= 32 &&
    typeof data.score === 'number' &&
    data.score >= 0 &&
    data.score <= 10 &&
    typeof data.studio === 'string' &&
    data.studio.length >= 1 &&
    data.studio.length <= 120 &&
    typeof data.swatch === 'string' &&
    VALID_SWATCH_REGEX.test(data.swatch) &&
    typeof data.imageUrl === 'string' &&
    data.imageUrl.length <= 500 &&
    Array.isArray(genres) &&
    genres.length <= 8 &&
    (genres.length === 0 || (typeof genres[0] === 'string' && genres[0].length <= 40)) &&
    Array.isArray(services) &&
    services.length <= 8 &&
    (services.length === 0 || (typeof services[0] === 'string' && services[0].length <= 60)) &&
    typeof data.watchStatus === 'string' &&
    ALLOWED_WATCH_STATUSES.includes(data.watchStatus) &&
    typeof data.userRating === 'number' &&
    Number.isInteger(data.userRating) &&
    data.userRating >= 0 &&
    data.userRating <= 10 &&
    typeof data.episodesWatched === 'number' &&
    Number.isInteger(data.episodesWatched) &&
    data.episodesWatched >= 0 &&
    data.episodesWatched <= 5000 &&
    typeof data.notes === 'string' &&
    data.notes.length <= 500 &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

const NOW = 1765792000000;

const VALID_WATCHLIST_BASE: Record<string, unknown> = {
  ownerId: 'alice',
  animeId: 'steins-gate',
  malId: 9253,
  title: 'Steins;Gate',
  year: '2011',
  type: 'TV',
  episodes: 24,
  status: 'Finished',
  score: 9.1,
  studio: 'White Fox',
  swatch: '#293949',
  imageUrl: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx9253.jpg',
  genres: ['Drama', 'Sci-Fi', 'Thriller'],
  services: ['Crunchyroll', 'Hulu'],
  watchStatus: 'watching',
  userRating: 9,
  episodesWatched: 12,
  notes: 'Second half twist hits hard.',
  createdAt: NOW,
  updatedAt: NOW,
};

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on User Profile Create',
    operation: 'create',
    path: '/users/bob',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: false, serverTimeMs: NOW },
    incoming: {
      uid: 'bob',
      displayName: 'Bob',
      photoURL: '',
      theme: 'dark',
      defaultCollection: 'curated',
      createdAt: NOW,
      updatedAt: NOW,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/alice',
    ctx: { auth: { uid: 'alice', emailVerified: false }, parentUserExists: false, serverTimeMs: NOW },
    incoming: {
      uid: 'alice',
      displayName: 'Alice',
      photoURL: '',
      theme: 'light',
      defaultCollection: 'curated',
      createdAt: NOW,
      updatedAt: NOW,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on User Profile Create',
    operation: 'create',
    path: '/users/alice',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: false, serverTimeMs: NOW },
    incoming: {
      uid: 'alice',
      displayName: 'Alice',
      photoURL: '',
      theme: 'dark',
      defaultCollection: 'curated',
      createdAt: NOW,
      updatedAt: NOW,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/bob',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'User Collection Enumeration (list /users)',
    operation: 'list',
    path: '/users',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable Field Tampering (createdAt)',
    operation: 'update',
    path: '/users/alice',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW + 1000 },
    existing: {
      uid: 'alice',
      displayName: 'Alice',
      photoURL: '',
      theme: 'light',
      defaultCollection: 'curated',
      createdAt: NOW,
      updatedAt: NOW,
    },
    incoming: {
      uid: 'alice',
      displayName: 'Alice',
      photoURL: '',
      theme: 'dark',
      defaultCollection: 'curated',
      createdAt: NOW + 500,
      updatedAt: NOW + 1000,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Subcollection Write (Master Gate Bypass)',
    operation: 'create',
    path: '/users/alice/watchlist/steins-gate',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: false, serverTimeMs: NOW },
    incoming: VALID_WATCHLIST_BASE,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning with Invalid Document ID',
    operation: 'create',
    path: '/users/alice/watchlist/bad$id..with.spaces',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    incoming: { ...VALID_WATCHLIST_BASE, animeId: 'bad$id..with.spaces' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Owner Spoofing in Watchlist Create',
    operation: 'create',
    path: '/users/alice/watchlist/steins-gate',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    incoming: { ...VALID_WATCHLIST_BASE, ownerId: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning on Whitelisted Update Key (oversized notes)',
    operation: 'update',
    path: '/users/alice/watchlist/steins-gate',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW + 1000 },
    existing: VALID_WATCHLIST_BASE,
    incoming: {
      ...VALID_WATCHLIST_BASE,
      notes: 'x'.repeat(1200),
      updatedAt: NOW + 1000,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Array Exhaustion & Element Type Poisoning',
    operation: 'create',
    path: '/users/alice/watchlist/steins-gate',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    incoming: {
      ...VALID_WATCHLIST_BASE,
      genres: [12345, 'Action', 'Drama', 'Sci-Fi', 'Thriller', 'Mystery', 'Fantasy', 'Comedy', 'Sports'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-Forged Backdated Timestamp Attack',
    operation: 'create',
    path: '/users/alice/watchlist/steins-gate',
    ctx: { auth: { uid: 'alice', emailVerified: true }, parentUserExists: true, serverTimeMs: NOW },
    incoming: {
      ...VALID_WATCHLIST_BASE,
      createdAt: NOW - 86400000,
      updatedAt: NOW - 86400000,
    },
    expected: 'PERMISSION_DENIED',
  },
];

export function evaluateRuleCase(testCase: DirtyDozenCase): 'ALLOW' | 'PERMISSION_DENIED' {
  const { auth, parentUserExists, serverTimeMs } = testCase.ctx;
  const parts = testCase.path.split('/').filter(Boolean);

  if (parts[0] === 'users' && parts.length === 1 && testCase.operation === 'list') {
    return 'PERMISSION_DENIED';
  }

  if (parts[0] === 'users' && parts.length === 2) {
    const userId = parts[1];
    if (!auth || !isValidId(userId) || auth.uid !== userId) {
      return 'PERMISSION_DENIED';
    }
    if (testCase.operation === 'get') {
      return 'ALLOW';
    }
    if (!auth.emailVerified) {
      return 'PERMISSION_DENIED';
    }
    if (testCase.operation === 'create' && testCase.incoming) {
      const ok =
        isValidUserProfile(testCase.incoming, auth.uid) &&
        testCase.incoming.createdAt === serverTimeMs &&
        testCase.incoming.updatedAt === serverTimeMs;
      return ok ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (testCase.operation === 'update' && testCase.incoming && testCase.existing) {
      const ok =
        isValidUserProfile(testCase.incoming, auth.uid) &&
        testCase.incoming.uid === testCase.existing.uid &&
        testCase.incoming.createdAt === testCase.existing.createdAt &&
        testCase.incoming.updatedAt === serverTimeMs;
      return ok ? 'ALLOW' : 'PERMISSION_DENIED';
    }
  }

  if (parts[0] === 'users' && parts[2] === 'watchlist' && parts.length === 4) {
    const userId = parts[1];
    const animeId = parts[3];
    if (!auth || !isValidId(userId) || !isValidId(animeId) || auth.uid !== userId) {
      return 'PERMISSION_DENIED';
    }
    if (!auth.emailVerified || !parentUserExists) {
      return 'PERMISSION_DENIED';
    }
    if (testCase.operation === 'create' && testCase.incoming) {
      const ok =
        isValidWatchlistItem(testCase.incoming, auth.uid, animeId) &&
        testCase.incoming.createdAt === serverTimeMs &&
        testCase.incoming.updatedAt === serverTimeMs;
      return ok ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (testCase.operation === 'update' && testCase.incoming && testCase.existing) {
      const ok =
        isValidWatchlistItem(testCase.incoming, auth.uid, animeId) &&
        testCase.incoming.ownerId === testCase.existing.ownerId &&
        testCase.incoming.animeId === testCase.existing.animeId &&
        testCase.incoming.createdAt === testCase.existing.createdAt &&
        testCase.incoming.updatedAt === serverTimeMs;
      return ok ? 'ALLOW' : 'PERMISSION_DENIED';
    }
  }

  return 'PERMISSION_DENIED';
}

export function runDirtyDozenChecks(): { passed: number; total: number; failures: string[] } {
  const failures: string[] = [];
  for (const c of DIRTY_DOZEN_PAYLOADS) {
    const result = evaluateRuleCase(c);
    if (result !== c.expected) {
      failures.push(`Case #${c.id} (${c.name}) returned ${result}, expected ${c.expected}`);
    }
  }
  return {
    passed: DIRTY_DOZEN_PAYLOADS.length - failures.length,
    total: DIRTY_DOZEN_PAYLOADS.length,
    failures,
  };
}

(function () {
  "use strict";

  var THEME_KEY = "anipick-theme";
  var WATCHLIST_KEY = "anipick-watchlist";
  var ARTWORK_CACHE_KEY = "anipick-artwork-cache-v1";
  var API_BASE = "https://api.jikan.moe/v4";
  var ANILIST_API = "https://graphql.anilist.co";
  var MS_PER_DAY = 86400000;

  var SWATCH_PALETTE = [
    "#24463C",
    "#6E2E3A",
    "#1F3054",
    "#7C4A15",
    "#2A3F5F",
    "#4B2E63",
    "#5D4029",
    "#2D3640",
    "#1D4B63",
    "#364A2B"
  ];

  var WATCH_STATUS_LABELS = {
    all: "All saved",
    watching: "Watching",
    plan: "Plan to watch",
    completed: "Completed",
    dropped: "Dropped"
  };

  var COLLECTION_META = {
    all: {
      heading: "All anime",
      caption: "Complete live web catalog from MyAnimeList and AniList — search, filter, and browse every series, film, OVA, and ONA"
    },
    curated: {
      heading: "Curated library",
      caption: "36 hand-picked series and films with live posters, essays, scores, and streaming notes"
    },
    airing: {
      heading: "Airing now",
      caption: "Live seasonal broadcast lineup fetched from the web"
    },
    top: {
      heading: "Top rated",
      caption: "Highest-rated anime of all time fetched live from the web"
    },
    upcoming: {
      heading: "Upcoming releases",
      caption: "Anticipated upcoming series fetched live from the web"
    },
    movies: {
      heading: "Top anime movies",
      caption: "Acclaimed animated feature films fetched live from the web"
    }
  };

  var WEB_GENRES = [
    { name: "Action", malId: 1, anilist: "Action" },
    { name: "Adventure", malId: 2, anilist: "Adventure" },
    { name: "Comedy", malId: 4, anilist: "Comedy" },
    { name: "Drama", malId: 8, anilist: "Drama" },
    { name: "Fantasy", malId: 10, anilist: "Fantasy" },
    { name: "Historical", malId: 13, anilist: "Historical" },
    { name: "Horror", malId: 14, anilist: "Horror" },
    { name: "Isekai", malId: 62, anilist: "Fantasy" },
    { name: "Mecha", malId: 18, anilist: "Mecha" },
    { name: "Music", malId: 19, anilist: "Music" },
    { name: "Mystery", malId: 7, anilist: "Mystery" },
    { name: "Psychological", malId: 40, anilist: "Psychological" },
    { name: "Romance", malId: 22, anilist: "Romance" },
    { name: "Sci-Fi", malId: 24, anilist: "Sci-Fi" },
    { name: "Seinen", malId: 42, anilist: "Drama" },
    { name: "Shounen", malId: 27, anilist: "Action" },
    { name: "Slice of Life", malId: 36, anilist: "Slice of Life" },
    { name: "Sports", malId: 30, anilist: "Sports" },
    { name: "Supernatural", malId: 37, anilist: "Supernatural" },
    { name: "Suspense", malId: 41, anilist: "Thriller" }
  ];

  var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  var state = {
    tab: "discover",
    collection: "all",
    query: "",
    genre: "All",
    webSeason: "",
    webYear: "",
    webType: "",
    webStatus: "",
    webSourceFilter: "",
    webLetter: "",
    sort: "default",
    webSearchTerm: "",
    webSource: "jikan",
    spotlightMode: "upcoming",
    loading: false,
    loadingMore: false,
    error: "",
    liveFeedLoading: false,
    liveFeedError: "",
    scheduleDay: "all",
    scheduleWatchlistOnly: false,
    scheduleUsingFallback: false,
    spotlightAiringAtMs: null,
    watchlistStatus: "all",
    watchlistQuery: "",
    watchlistSort: "recent",
    watchlistNoticeText: "",
    lastRemovedWatchlist: null,
    heroOffset: 0,
    forYouOffset: 0,
    user: null,
    authReady: false,
    authBusy: false,
    cloudNotice: "",
    cloudNoticeRetryAuth: false,
    lastTrigger: null,
    activeDialogId: null,
    activePosterUrl: "",
    trailerOpenId: "",
    dialogHistory: [],
    maintOpen: false,
    maintTab: "health",
    maintBusy: false,
    maintFeedback: "",
    maintLastTrigger: null,
    viewMode: (function () {
      try {
        return localStorage.getItem("anipick-view-mode") === "index" ? "index" : "grid";
      } catch (e) {
        return "grid";
      }
    })(),
    paletteOpen: false,
    paletteActiveIdx: 0,
    paletteItems: [],
    paletteLastTrigger: null,
    lightboxOpen: false,
    lightboxPosters: [],
    lightboxIndex: 0,
    lightboxTitle: "",
    lightboxLastTrigger: null,
    mood: "",
    compareIds: [],
    recentIds: [],
    shelves: [],
    activeShelf: "",
    rouletteOpen: false,
    roulettePickId: "",
    roulettePool: "catalog",
    rouletteMood: "",
    rouletteLength: "any",
    compareOpen: false,
    shortcutsOpen: false
  };

  var animeRegistry = {};
  var collectionCache = {
    curated: ANIME.slice()
  };
  var collectionMeta = {
    curated: { page: 1, hasNext: false, total: ANIME.length, lastPage: 1, source: "curated" }
  };
  var webCatalogCache = {};
  var searchCache = {};
  var searchMeta = {};
  var activeCatalogReqId = 0;
  var searchDebounceId = null;
  var detailLoaded = {};
  var anilistDetailLoaded = {};
  var seasonDetailsLoading = {};
  var extrasLoading = {};
  var charactersCache = {};
  var episodesCache = {};
  var recommendationsCache = {};
  var picturesCache = {};
  var picturesLoading = {};
  var artworkCache = {};
  var airingSchedule = null;
  var countdownTimerId = null;
  var watchlist = [];
  var cloudBound = false;
  var debugLog = [];
  var selfHealStats = {
    storageRepairs: 0,
    brokenPostersHealed: 0,
    apiRetries: 0,
    reconnectSyncs: 0
  };
  var healthCheckResults = [];
  var securityScanResults = [];

  var curatedSeasonsMap =
    typeof CURATED_SEASON_DETAILS !== "undefined" && CURATED_SEASON_DETAILS
      ? CURATED_SEASON_DETAILS
      : {};

  for (var i = 0; i < ANIME.length; i++) {
    var baseAnime = ANIME[i];
    var curatedSeason = curatedSeasonsMap[baseAnime.id];
    if (curatedSeason) {
      baseAnime.season = curatedSeason.season || "";
      baseAnime.aired = curatedSeason.aired || "";
      baseAnime.duration = curatedSeason.duration || "";
      baseAnime.source = curatedSeason.source || "";
      if (Array.isArray(curatedSeason.seasons) && curatedSeason.seasons.length > 0) {
        baseAnime.seasons = curatedSeason.seasons.slice();
      }
    }
    animeRegistry[baseAnime.id] = baseAnime;
  }

  var els = {
    root: document.documentElement,
    metaThemeColor: document.getElementById("meta-theme-color"),
    wordmark: document.getElementById("wordmark-link"),
    tabDiscover: document.getElementById("tab-discover"),
    tabFeed: document.getElementById("tab-feed"),
    tabWatchlist: document.getElementById("tab-watchlist"),
    watchlistCount: document.getElementById("watchlist-count"),
    authSlot: document.getElementById("auth-slot"),
    themeToggle: document.getElementById("theme-toggle"),
    globalNotice: document.getElementById("global-notice"),
    viewDiscover: document.getElementById("view-discover"),
    viewFeed: document.getElementById("view-feed"),
    viewWatchlist: document.getElementById("view-watchlist"),
    heroSlot: document.getElementById("hero-slot"),
    editionRibbon: document.getElementById("edition-ribbon"),
    forYouSection: document.getElementById("for-you-section"),
    forYouCaption: document.getElementById("for-you-caption"),
    forYouRail: document.getElementById("for-you-rail"),
    refreshForYouBtn: document.getElementById("refresh-for-you-btn"),
    upcomingSection: document.getElementById("upcoming-section"),
    upcomingCaption: document.getElementById("upcoming-caption"),
    upcomingRail: document.getElementById("upcoming-rail"),
    upcomingViewAllBtn: document.getElementById("upcoming-view-all-btn"),
    openPaletteBtn: document.getElementById("open-palette-btn"),
    surpriseMeBtn: document.getElementById("surprise-me-btn"),
    catalogHeading: document.getElementById("catalog-heading"),
    sourceCaption: document.getElementById("source-caption"),
    resultCount: document.getElementById("result-count"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    seasonFilterWrap: document.getElementById("season-filter-wrap"),
    yearFilterWrap: document.getElementById("year-filter-wrap"),
    seasonSelect: document.getElementById("season-select"),
    yearSelect: document.getElementById("year-select"),
    typeFilterWrap: document.getElementById("type-filter-wrap"),
    statusFilterWrap: document.getElementById("status-filter-wrap"),
    sourceFilterWrap: document.getElementById("source-filter-wrap"),
    typeSelect: document.getElementById("type-select"),
    statusSelect: document.getElementById("status-select"),
    sourceSelect: document.getElementById("source-select"),
    sortSelect: document.getElementById("sort-select"),
    genreChips: document.getElementById("genre-chips"),
    letterRail: document.getElementById("letter-rail"),
    statusBanner: document.getElementById("status-banner"),
    animeGrid: document.getElementById("anime-grid"),
    loadMoreWrap: document.getElementById("load-more-wrap"),
    loadMoreBtn: document.getElementById("load-more-btn"),
    paginationControls: document.getElementById("pagination-controls"),
    prevPageBtn: document.getElementById("prev-page-btn"),
    nextPageBtn: document.getElementById("next-page-btn"),
    paginationStatus: document.getElementById("pagination-status"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyCopy: document.getElementById("empty-copy"),
    emptyWebSearch: document.getElementById("empty-web-search"),
    resetFilters: document.getElementById("reset-filters"),
    timezoneLabel: document.getElementById("timezone-label"),
    nextAiringSlot: document.getElementById("next-airing-slot"),
    scheduleCaption: document.getElementById("schedule-caption"),
    scheduleDayFilters: document.getElementById("schedule-day-filters"),
    scheduleWatchlistOnlyBtn: document.getElementById("schedule-watchlist-only"),
    feedList: document.getElementById("feed-list"),
    liveFeedList: document.getElementById("live-feed-list"),
    refreshSeasonBtn: document.getElementById("refresh-season-btn"),
    watchlistExportCsvBtn: document.getElementById("watchlist-export-csv-btn"),
    watchlistExportBtn: document.getElementById("watchlist-export-btn"),
    watchlistImportBtn: document.getElementById("watchlist-import-btn"),
    accountBanner: document.getElementById("account-banner"),
    watchlistStats: document.getElementById("watchlist-stats"),
    watchlistBreakdown: document.getElementById("watchlist-breakdown"),
    watchlistTaste: document.getElementById("watchlist-taste"),
    continueWatchingSection: document.getElementById("continue-watching-section"),
    continueWatchingRail: document.getElementById("continue-watching-rail"),
    watchlistNotice: document.getElementById("watchlist-notice"),
    watchlistControls: document.getElementById("watchlist-controls"),
    watchlistSearch: document.getElementById("watchlist-search"),
    watchlistSort: document.getElementById("watchlist-sort"),
    watchlistStatusFilters: document.getElementById("watchlist-status-filters"),
    watchlistGrid: document.getElementById("watchlist-grid"),
    watchlistEmpty: document.getElementById("watchlist-empty"),
    watchlistEmptyTitle: document.getElementById("watchlist-empty-title"),
    watchlistEmptyCopy: document.getElementById("watchlist-empty-copy"),
    watchlistClearFilters: document.getElementById("watchlist-clear-filters"),
    watchlistBrowseBtn: document.getElementById("watchlist-browse-btn"),
    openMaintenanceBtn: document.getElementById("open-maintenance-btn"),
    dialog: document.getElementById("detail-dialog"),
    dialogContent: document.getElementById("dialog-content"),
    maintenanceDialog: document.getElementById("maintenance-dialog"),
    maintenanceContent: document.getElementById("maintenance-content"),
    paletteDialog: document.getElementById("palette-dialog"),
    paletteInput: document.getElementById("palette-input"),
    paletteResults: document.getElementById("palette-results"),
    lightboxDialog: document.getElementById("lightbox-dialog"),
    lightboxContent: document.getElementById("lightbox-content"),
    dialogBackdrop: document.getElementById("dialog-backdrop"),
    importWatchlistInput: document.getElementById("import-watchlist-input"),
    scrollProgressBar: document.getElementById("scroll-progress-bar"),
    siteHeader: document.querySelector(".site-header"),
    openShortcutsBtn: document.getElementById("open-shortcuts-btn"),
    footerShortcutsBtn: document.getElementById("footer-shortcuts-btn"),
    recentSection: document.getElementById("recent-section"),
    recentRail: document.getElementById("recent-rail"),
    clearRecentBtn: document.getElementById("clear-recent-btn"),
    openRouletteBtn: document.getElementById("open-roulette-btn"),
    moodChips: document.getElementById("mood-chips"),
    watchlistShelvesBar: document.getElementById("watchlist-shelves-bar"),
    watchlistShelvesChips: document.getElementById("watchlist-shelves-chips"),
    createShelfForm: document.getElementById("create-shelf-form"),
    newShelfInput: document.getElementById("new-shelf-input"),
    compareTray: document.getElementById("compare-tray"),
    compareDialog: document.getElementById("compare-dialog"),
    compareContent: document.getElementById("compare-content"),
    rouletteDialog: document.getElementById("roulette-dialog"),
    rouletteContent: document.getElementById("roulette-content"),
    shortcutsDialog: document.getElementById("shortcuts-dialog"),
    shortcutsContent: document.getElementById("shortcuts-content"),
    toastStack: document.getElementById("toast-stack"),
    backToTop: document.getElementById("back-to-top")
  };

  var supportsNativeDialog =
    typeof HTMLDialogElement === "function" &&
    typeof els.dialog.showModal === "function";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHttpUrl(url) {
    if (typeof url !== "string") {
      return "";
    }
    var trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return "";
  }

  function safeHexColor(color) {
    if (typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
      return color.trim();
    }
    return "#24478F";
  }

  function extractYouTubeId(rawVal) {
    if (typeof rawVal !== "string") {
      return "";
    }
    var trimmed = rawVal.trim();
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(trimmed)) {
      return trimmed;
    }
    var match = trimmed.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/i);
    if (match && match[1]) {
      return match[1];
    }
    return "";
  }

  function parseDurationMinutes(durationStr, typeStr) {
    if (typeof durationStr === "string" && durationStr.trim()) {
      var hrsMatch = durationStr.match(/(\d+)\s*hr/i);
      var minsMatch = durationStr.match(/(\d+)\s*min/i);
      var total = 0;
      if (hrsMatch) {
        total += parseInt(hrsMatch[1], 10) * 60;
      }
      if (minsMatch) {
        total += parseInt(minsMatch[1], 10);
      }
      if (total > 0) {
        return total;
      }
    }
    return typeStr === "Movie" ? 90 : 24;
  }

  function recordDiagnostic(level, source, message) {
    var entry = {
      ts: Date.now(),
      level: level === "error" || level === "warn" ? level : "info",
      source: String(source || "app").slice(0, 24),
      message: String(message || "").slice(0, 260)
    };
    debugLog.unshift(entry);
    if (debugLog.length > 40) {
      debugLog.length = 40;
    }
    if (state.maintOpen && state.maintTab === "debug") {
      renderMaintenanceDialog();
    }
  }

  function resilientFetch(url, options, label) {
    var maxRetries = 2;
    var timeoutMs = 9000;

    function attempt(tryNum) {
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timerId = null;
      var opts = {};
      if (options) {
        for (var k in options) {
          if (Object.prototype.hasOwnProperty.call(options, k)) {
            opts[k] = options[k];
          }
        }
      }
      if (controller) {
        opts.signal = controller.signal;
        timerId = window.setTimeout(function () {
          controller.abort();
        }, timeoutMs);
      }

      return fetch(url, opts)
        .then(function (response) {
          if (timerId !== null) {
            window.clearTimeout(timerId);
          }
          if ((response.status === 429 || response.status >= 500) && tryNum < maxRetries) {
            selfHealStats.apiRetries++;
            recordDiagnostic(
              "warn",
              "self-heal",
              (label || "API") + " returned HTTP " + response.status + "; retrying (" + (tryNum + 1) + "/" + maxRetries + ")"
            );
            var backoff = 550 * Math.pow(2, tryNum);
            return new Promise(function (resolve) {
              window.setTimeout(resolve, backoff);
            }).then(function () {
              return attempt(tryNum + 1);
            });
          }
          if (!response.ok) {
            throw new Error((label || "API") + " HTTP " + response.status);
          }
          return response;
        })
        .catch(function (err) {
          if (timerId !== null) {
            window.clearTimeout(timerId);
          }
          var msg = err && err.message ? err.message : String(err);
          var isRetryable =
            (err && err.name === "AbortError") ||
            msg.indexOf("Failed to fetch") !== -1 ||
            msg.indexOf("NetworkError") !== -1 ||
            msg.indexOf("HTTP 429") !== -1 ||
            msg.indexOf("HTTP 5") !== -1;
          if (isRetryable && tryNum < maxRetries) {
            selfHealStats.apiRetries++;
            recordDiagnostic(
              "warn",
              "self-heal",
              (label || "API") + " transient error (" + msg + "); retrying (" + (tryNum + 1) + "/" + maxRetries + ")"
            );
            var backoff = 600 * Math.pow(2, tryNum);
            return new Promise(function (resolve) {
              window.setTimeout(resolve, backoff);
            }).then(function () {
              return attempt(tryNum + 1);
            });
          }
          recordDiagnostic("warn", "network", (label || "API") + " failed: " + msg);
          throw err;
        });
    }

    return attempt(0);
  }

  function repairLocalStorage() {
    var repaired = 0;

    try {
      var savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme !== null && savedTheme !== "dark" && savedTheme !== "light") {
        localStorage.removeItem(THEME_KEY);
        repaired++;
      }
    } catch (e) {}

    try {
      var rawWatchlist = localStorage.getItem(WATCHLIST_KEY);
      if (rawWatchlist !== null) {
        var parsedList = JSON.parse(rawWatchlist);
        if (!Array.isArray(parsedList)) {
          localStorage.removeItem(WATCHLIST_KEY);
          repaired++;
        } else {
          var cleanList = [];
          var seenIds = {};
          for (var w = 0; w < parsedList.length && cleanList.length < 100; w++) {
            var cleaned = normalizeWatchlistEntry(parsedList[w]);
            if (cleaned && !seenIds[cleaned.id]) {
              seenIds[cleaned.id] = true;
              cleanList.push(cleaned);
            }
          }
          if (cleanList.length !== parsedList.length) {
            localStorage.setItem(WATCHLIST_KEY, JSON.stringify(cleanList));
            repaired++;
          }
        }
      }
    } catch (e) {
      try {
        localStorage.removeItem(WATCHLIST_KEY);
        repaired++;
      } catch (e2) {}
    }

    try {
      var rawArt = sessionStorage.getItem(ARTWORK_CACHE_KEY);
      if (rawArt !== null) {
        var parsedArt = JSON.parse(rawArt);
        if (!parsedArt || typeof parsedArt !== "object" || Array.isArray(parsedArt)) {
          sessionStorage.removeItem(ARTWORK_CACHE_KEY);
          artworkCache = {};
          repaired++;
        } else {
          var keys = Object.keys(parsedArt);
          var cleanArt = {};
          var changedArt = false;
          var limitKeys = Math.min(keys.length, 150);
          if (keys.length > 150) {
            changedArt = true;
          }
          for (var a = 0; a < limitKeys; a++) {
            var k = keys[a];
            var rec = parsedArt[k];
            if (rec && typeof rec === "object") {
              var imgU = safeHttpUrl(rec.imageUrl);
              var banU = safeHttpUrl(rec.bannerImage);
              var trU = safeHttpUrl(rec.trailerUrl);
              if (imgU || banU || trU) {
                cleanArt[k] = { imageUrl: imgU, bannerImage: banU, trailerUrl: trU };
              } else {
                changedArt = true;
              }
            } else {
              changedArt = true;
            }
          }
          if (changedArt) {
            artworkCache = cleanArt;
            sessionStorage.setItem(ARTWORK_CACHE_KEY, JSON.stringify(cleanArt));
            repaired++;
          }
        }
      }
    } catch (e) {
      try {
        sessionStorage.removeItem(ARTWORK_CACHE_KEY);
        artworkCache = {};
        repaired++;
      } catch (e2) {}
    }

    if (repaired > 0) {
      selfHealStats.storageRepairs += repaired;
      recordDiagnostic("info", "self-heal", "Repaired " + repaired + " browser storage entry(s)");
    }
    return repaired;
  }

  function watchUrl(title, service) {
    var query = "watch " + title + " on " + service;
    return "https://www.google.com/search?q=" + encodeURIComponent(query);
  }

  function formatEpisodes(count) {
    if (count == null || count === 0) {
      return "Episodes TBA";
    }
    return count === 1 ? "1 episode" : count + " episodes";
  }

  function formatScore(score) {
    if (typeof score === "number" && !isNaN(score) && score > 0) {
      return score.toFixed(1);
    }
    return "TBA";
  }

  function pickSwatchForId(seed) {
    var text = String(seed || "anime");
    var hash = 0;
    for (var i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) % 100000;
    }
    return SWATCH_PALETTE[Math.abs(hash) % SWATCH_PALETTE.length];
  }

  function parseLocalDate(isoDate) {
    var parts = String(isoDate).split("-");
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10) - 1;
    var day = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }

  function formatFeedDate(isoDate) {
    var date = parseLocalDate(isoDate);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diffDays = Math.round((today.getTime() - date.getTime()) / MS_PER_DAY);

    if (diffDays === 0) {
      return "Today";
    }
    if (diffDays === 1) {
      return "Yesterday";
    }
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  /* Artwork session cache */
  function loadArtworkCache() {
    try {
      var raw = sessionStorage.getItem(ARTWORK_CACHE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          artworkCache = parsed;
        }
      }
    } catch (e) {}
  }

  function saveArtworkCache() {
    try {
      sessionStorage.setItem(ARTWORK_CACHE_KEY, JSON.stringify(artworkCache));
    } catch (e) {}
  }

  function applyCachedArtworkToItem(item) {
    if (!item || !item.malId) {
      return;
    }
    var cached = artworkCache[String(item.malId)];
    if (!cached) {
      return;
    }
    if (!item.imageUrl && cached.imageUrl) {
      item.imageUrl = safeHttpUrl(cached.imageUrl);
    }
    if (!item.bannerImage && cached.bannerImage) {
      item.bannerImage = safeHttpUrl(cached.bannerImage);
    }
    if (!item.trailerUrl && cached.trailerUrl) {
      item.trailerUrl = safeHttpUrl(cached.trailerUrl);
    }
    if (!item.trailerYoutubeId && cached.trailerYoutubeId) {
      item.trailerYoutubeId = extractYouTubeId(cached.trailerYoutubeId);
    }
  }

  function applyArtworkAcrossRegistry() {
    for (var id in animeRegistry) {
      if (Object.prototype.hasOwnProperty.call(animeRegistry, id)) {
        applyCachedArtworkToItem(animeRegistry[id]);
      }
    }
  }

  function batchHydrateArtworkFromAniList(items, onUpdated) {
    var missingIds = [];
    var seen = {};
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || !item.malId) {
        continue;
      }
      applyCachedArtworkToItem(item);
      if (
        (!item.imageUrl || !item.bannerImage) &&
        !seen[item.malId] &&
        !artworkCache[String(item.malId)]
      ) {
        seen[item.malId] = true;
        missingIds.push(item.malId);
      }
    }

    if (missingIds.length === 0) {
      return Promise.resolve(false);
    }

    var query =
      "query ($malIds: [Int]) { Page(page: 1, perPage: 50) { media(idMal_in: $malIds, type: ANIME) { idMal coverImage { extraLarge large } bannerImage trailer { id site } } } }";

    return resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          query: query,
          variables: { malIds: missingIds }
        })
      },
      "AniList artwork"
    )
      .then(function (response) {
        return response.json();
      })
      .then(function (payload) {
        var mediaList =
          payload &&
          payload.data &&
          payload.data.Page &&
          Array.isArray(payload.data.Page.media)
            ? payload.data.Page.media
            : [];

        var changed = false;
        for (var j = 0; j < mediaList.length; j++) {
          var media = mediaList[j];
          if (!media || !media.idMal) {
            continue;
          }
          var poster =
            (media.coverImage && safeHttpUrl(media.coverImage.extraLarge)) ||
            (media.coverImage && safeHttpUrl(media.coverImage.large)) ||
            "";
          var banner = safeHttpUrl(media.bannerImage);
          var trailer = "";
          var trailerYoutubeId = "";
          if (media.trailer && media.trailer.site === "youtube" && media.trailer.id) {
            trailerYoutubeId = extractYouTubeId(media.trailer.id);
            if (trailerYoutubeId) {
              trailer = "https://www.youtube.com/watch?v=" + encodeURIComponent(trailerYoutubeId);
            }
          }

          artworkCache[String(media.idMal)] = {
            imageUrl: poster,
            bannerImage: banner,
            trailerUrl: trailer,
            trailerYoutubeId: trailerYoutubeId
          };
          changed = true;
        }

        if (changed) {
          saveArtworkCache();
          applyArtworkAcrossRegistry();
          if (typeof onUpdated === "function") {
            onUpdated();
          }
        }
        return changed;
      })
      .catch(function () {
        /* Graceful fallback: hydrate any missing curated posters gently via Jikan */
        return fallbackHydratePostersViaJikan(items, onUpdated);
      });
  }

  function fallbackHydratePostersViaJikan(items, onUpdated) {
    var missing = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].malId && !items[i].imageUrl) {
        missing.push(items[i]);
      }
    }
    if (missing.length === 0) {
      return Promise.resolve(false);
    }

    var chain = Promise.resolve();
    var anyUpdated = false;

    for (var j = 0; j < missing.length; j++) {
      (function (targetItem, delayMs) {
        chain = chain.then(function () {
          return new Promise(function (resolve) {
            window.setTimeout(function () {
              fetchJikanJson("/anime/" + encodeURIComponent(targetItem.malId))
                .then(function (payload) {
                  if (payload && payload.data) {
                    var normalized = normalizeJikanAnime(payload.data);
                    if (normalized.imageUrl) {
                      artworkCache[String(targetItem.malId)] = {
                        imageUrl: normalized.imageUrl,
                        bannerImage: normalized.bannerImage || "",
                        trailerUrl: normalized.trailerUrl || ""
                      };
                      saveArtworkCache();
                      anyUpdated = true;
                      if (typeof onUpdated === "function") {
                        onUpdated();
                      }
                    }
                  }
                  resolve();
                })
                .catch(function () {
                  resolve();
                });
            }, delayMs);
          });
        });
      })(missing[j], j === 0 ? 0 : 420);
    }

    return chain.then(function () {
      return anyUpdated;
    });
  }

  /* Theme management */
  function readSavedTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") {
        return saved;
      }
    } catch (e) {}
    return null;
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
  }

  function getEffectiveTheme() {
    var explicit = els.root.getAttribute("data-theme");
    if (explicit === "dark" || explicit === "light") {
      return explicit;
    }
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }

  function syncThemeButton() {
    var current = getEffectiveTheme();
    var nextLabel =
      current === "dark" ? "Switch to light theme" : "Switch to dark theme";
    els.themeToggle.setAttribute("aria-label", nextLabel);
    els.themeToggle.setAttribute("title", nextLabel);
    if (els.metaThemeColor) {
      els.metaThemeColor.setAttribute(
        "content",
        current === "dark" ? "#111317" : "#faf9f6"
      );
    }
  }

  function toggleTheme() {
    var current = getEffectiveTheme();
    var next = current === "dark" ? "light" : "dark";
    els.root.setAttribute("data-theme", next);
    saveTheme(next);
    syncThemeButton();
    if (state.user && window.AniPickCloud) {
      window.AniPickCloud.updateTheme(next).catch(function (err) {
        handleCloudError(err);
      });
    }
    showToast(next === "dark" ? "Dark editorial theme enabled." : "Light paper theme enabled.", { tone: "accent" });
  }

  /* Watchlist & personal tracking persistence (guest localStorage + cloud Firestore when signed in) */
  function normalizeWatchlistEntry(entry) {
    if (!entry || !entry.id) {
      return null;
    }
    var base = animeRegistry[entry.id] || entry;
    var merged = {
      id: base.id,
      malId: base.malId || entry.malId || null,
      anilistId: base.anilistId || entry.anilistId || null,
      title: base.title || entry.title || "Untitled",
      year: base.year != null ? base.year : entry.year != null ? entry.year : "TBA",
      type: base.type || entry.type || "TV",
      episodes: base.episodes != null ? base.episodes : entry.episodes != null ? entry.episodes : null,
      duration: base.duration || entry.duration || "",
      status: base.status || entry.status || "Finished",
      score: typeof base.score === "number" ? base.score : typeof entry.score === "number" ? entry.score : null,
      studio: base.studio || entry.studio || "Studio TBA",
      genres: Array.isArray(base.genres) && base.genres.length > 0 ? base.genres.slice() : Array.isArray(entry.genres) ? entry.genres.slice() : ["Anime"],
      swatch: safeHexColor(base.swatch || entry.swatch || pickSwatchForId(base.id)),
      imageUrl: safeHttpUrl(base.imageUrl || entry.imageUrl || ""),
      bannerImage: safeHttpUrl(base.bannerImage || entry.bannerImage || ""),
      synopsis: base.synopsis || entry.synopsis || "Saved in your personal watchlist.",
      why: base.why || entry.why || "Saved in your personal watchlist.",
      services: Array.isArray(base.services) && base.services.length > 0 ? base.services.slice() : Array.isArray(entry.services) ? entry.services.slice() : ["Crunchyroll"],
      streamingLinks: base.streamingLinks || entry.streamingLinks || [],
      trailerUrl: base.trailerUrl || entry.trailerUrl || "",
      trailerYoutubeId: base.trailerYoutubeId || entry.trailerYoutubeId || extractYouTubeId(base.trailerUrl || entry.trailerUrl || ""),
      malUrl: base.malUrl || entry.malUrl || "",
      watchStatus:
        entry.watchStatus === "watching" ||
        entry.watchStatus === "completed" ||
        entry.watchStatus === "dropped"
          ? entry.watchStatus
          : "plan",
      userRating:
        typeof entry.userRating === "number" && entry.userRating >= 1 && entry.userRating <= 10
          ? Math.floor(entry.userRating)
          : 0,
      episodesWatched:
        typeof entry.episodesWatched === "number" && entry.episodesWatched >= 0
          ? Math.floor(entry.episodesWatched)
          : 0,
      notes: typeof entry.notes === "string" ? entry.notes.slice(0, 500) : ""
    };
    applyCachedArtworkToItem(merged);
    if (!animeRegistry[merged.id]) {
      animeRegistry[merged.id] = merged;
    } else {
      if (!animeRegistry[merged.id].imageUrl && merged.imageUrl) {
        animeRegistry[merged.id].imageUrl = merged.imageUrl;
      }
    }
    return merged;
  }

  function loadWatchlist() {
    try {
      var raw = localStorage.getItem(WATCHLIST_KEY);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      var normalized = [];
      for (var i = 0; i < parsed.length; i++) {
        var clean = normalizeWatchlistEntry(parsed[i]);
        if (clean) {
          normalized.push(clean);
        }
      }
      return normalized;
    } catch (e) {
      return [];
    }
  }

  function persistWatchlistLocal() {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
    } catch (e) {}
  }

  function getWatchlistEntry(animeId) {
    for (var i = 0; i < watchlist.length; i++) {
      if (watchlist[i].id === animeId) {
        return watchlist[i];
      }
    }
    return null;
  }

  function isInWatchlist(animeId) {
    return getWatchlistEntry(animeId) !== null;
  }

  function syncWatchlistBadge() {
    if (watchlist.length > 0) {
      els.watchlistCount.textContent = "(" + watchlist.length + ")";
      els.watchlistCount.hidden = false;
    } else {
      els.watchlistCount.textContent = "";
      els.watchlistCount.hidden = true;
    }
  }

  function handleCloudError(err) {
    var code = err && err.code ? String(err.code) : "";
    var msg = err && err.message ? String(err.message) : String(err || "");
    var combined = (code + " " + msg).toLowerCase();
    state.cloudNoticeRetryAuth = false;

    if (
      combined.indexOf("popup-closed-by-user") !== -1 ||
      combined.indexOf("cancelled-popup-request") !== -1
    ) {
      state.cloudNotice = "";
    } else if (combined.indexOf("quota exceeded") !== -1) {
      state.cloudNotice =
        "Daily cloud database quota has been reached. Changes remain saved in this browser until quota resets at midnight Pacific.";
    } else if (combined.indexOf("popup-blocked") !== -1) {
      state.cloudNotice =
        "Sign-in popup was blocked by your browser. Allow popups for this site and try signing in again.";
      state.cloudNoticeRetryAuth = true;
    } else if (combined.indexOf("unauthorized-domain") !== -1) {
      state.cloudNotice =
        "Google sign-in is not yet authorized for " +
        window.location.hostname +
        ". Add this domain in Firebase Auth settings, or continue using local browser storage.";
    } else if (combined.indexOf("operation-not-allowed") !== -1) {
      state.cloudNotice =
        "Google sign-in provider is disabled in the Firebase console. Enable Google Sign-In in Firebase Authentication to sync accounts.";
    } else if (combined.indexOf("network-request-failed") !== -1) {
      state.cloudNotice =
        "Could not reach Google sign-in over the network. Check your connection and try again.";
      state.cloudNoticeRetryAuth = true;
    } else if (msg) {
      state.cloudNotice =
        "Could not sync with your Google account right now. Your watchlist remains saved in this browser.";
    }

    if (state.cloudNotice) {
      recordDiagnostic("warn", "cloud", code || msg);
    }
    renderGlobalNotice();
    renderWatchlistNotice();
  }

  function toggleWatchlist(animeId) {
    var item = animeRegistry[animeId];
    if (!item) {
      return;
    }

    var existingIndex = -1;
    for (var i = 0; i < watchlist.length; i++) {
      if (watchlist[i].id === animeId) {
        existingIndex = i;
        break;
      }
    }

    var addedEntry = null;
    if (existingIndex !== -1) {
      var removed = watchlist.splice(existingIndex, 1)[0];
      state.lastRemovedWatchlist = {
        entry: removed,
        index: existingIndex
      };
      state.watchlistNoticeText = 'Removed "' + removed.title + '" from your watchlist.';
    } else {
      addedEntry = normalizeWatchlistEntry(item);
      if (addedEntry) {
        watchlist.unshift(addedEntry);
      }
      state.lastRemovedWatchlist = null;
      if (state.watchlistNoticeText && state.watchlistNoticeText.indexOf("Removed ") === 0) {
        state.watchlistNoticeText = "";
      }
    }

    if (!state.user) {
      persistWatchlistLocal();
    } else if (window.AniPickCloud) {
      state.cloudNotice = "";
      if (addedEntry) {
        window.AniPickCloud.createWatchlistItem(addedEntry).catch(handleCloudError);
      } else {
        window.AniPickCloud.removeWatchlistItem(animeId).catch(handleCloudError);
      }
    }

    syncWatchlistBadge();
    renderWatchlist();
    renderForYouRecommendations();
    if (state.tab === "feed") {
      renderLiveFeed();
    }

    if (state.activeDialogId === animeId && isDialogOpen()) {
      rerenderActiveDialogPreservingScroll(animeRegistry[animeId] || item);
    }

    if (addedEntry) {
      showToast('Saved "' + item.title + '" to your watchlist.', { tone: "success" });
    } else if (state.lastRemovedWatchlist && state.lastRemovedWatchlist.entry) {
      showToast('Removed "' + state.lastRemovedWatchlist.entry.title + '".', {
        tone: "accent",
        actionLabel: "Undo",
        onAction: function () {
          undoWatchlistRemove();
        }
      });
    }
  }

  function undoWatchlistRemove() {
    var pending = state.lastRemovedWatchlist;
    if (!pending || !pending.entry) {
      return;
    }
    var restored = normalizeWatchlistEntry(pending.entry);
    if (!restored) {
      state.lastRemovedWatchlist = null;
      return;
    }
    if (!isInWatchlist(restored.id) && watchlist.length < 100) {
      var insertIdx = Math.max(0, Math.min(watchlist.length, pending.index || 0));
      watchlist.splice(insertIdx, 0, restored);
    }
    state.lastRemovedWatchlist = null;
    state.watchlistNoticeText = 'Restored "' + restored.title + '" to your watchlist.';

    if (!state.user) {
      persistWatchlistLocal();
    } else if (window.AniPickCloud) {
      window.AniPickCloud.createWatchlistItem(restored).catch(handleCloudError);
    }

    syncWatchlistBadge();
    renderWatchlist();
    renderHero();
    renderForYouRecommendations();
    if (state.tab === "feed") {
      renderLiveFeed();
    }
    if (state.activeDialogId === restored.id && isDialogOpen()) {
      rerenderActiveDialogPreservingScroll(animeRegistry[restored.id] || restored);
    }
  }

  function syncAllWatchlistButtons() {
    var toggleBtns = document.querySelectorAll("[data-watchlist]");
    for (var j = 0; j < toggleBtns.length; j++) {
      var btn = toggleBtns[j];
      var id = btn.getAttribute("data-watchlist");
      if (!id) {
        continue;
      }
      var savedNow = isInWatchlist(id);
      var item = animeRegistry[id];
      var title = item && item.title ? item.title : "title";
      btn.setAttribute("aria-pressed", savedNow ? "true" : "false");
      if (btn.getAttribute("data-watchlist-variant") === "icon") {
        btn.setAttribute(
          "aria-label",
          savedNow
            ? "Remove " + title + " from watchlist"
            : "Save " + title + " to watchlist"
        );
        btn.setAttribute("title", savedNow ? "Saved in watchlist" : "Quick save");
      } else if (btn.classList.contains("index-row-save")) {
        btn.textContent = savedNow ? "Saved" : "Save";
        btn.setAttribute(
          "aria-label",
          savedNow
            ? "Remove " + title + " from watchlist"
            : "Save " + title + " to watchlist"
        );
      } else {
        btn.textContent = savedNow ? "Saved in watchlist" : "Save to watchlist";
      }
    }
  }

  function updateWatchlistTracking(animeId, patch, feedbackEl) {
    var entry = getWatchlistEntry(animeId);
    if (!entry) {
      return;
    }

    if (
      patch.watchStatus === "plan" ||
      patch.watchStatus === "watching" ||
      patch.watchStatus === "completed" ||
      patch.watchStatus === "dropped"
    ) {
      entry.watchStatus = patch.watchStatus;
    }
    if (typeof patch.userRating === "number" && !isNaN(patch.userRating)) {
      entry.userRating = Math.max(0, Math.min(10, Math.floor(patch.userRating)));
    }
    if (typeof patch.episodesWatched === "number" && !isNaN(patch.episodesWatched)) {
      var maxEp = entry.episodes && entry.episodes > 0 ? entry.episodes : 5000;
      entry.episodesWatched = Math.max(0, Math.min(maxEp, Math.floor(patch.episodesWatched)));
    }
    if (typeof patch.notes === "string") {
      entry.notes = patch.notes.trim().slice(0, 500);
    }

    if (entry.watchStatus === "completed" && entry.episodes && entry.episodes > 0 && entry.episodesWatched === 0) {
      entry.episodesWatched = entry.episodes;
    }

    if (!state.user) {
      persistWatchlistLocal();
      if (feedbackEl) {
        feedbackEl.textContent = "Saved in this browser";
      }
    } else if (window.AniPickCloud) {
      if (feedbackEl) {
        feedbackEl.textContent = "Saving to your account...";
      }
      window.AniPickCloud.updateWatchlistTracking(animeId, {
        watchStatus: entry.watchStatus,
        userRating: entry.userRating,
        episodesWatched: entry.episodesWatched,
        notes: entry.notes
      })
        .then(function () {
          if (feedbackEl) {
            feedbackEl.textContent = "Saved to your account";
          }
        })
        .catch(function (err) {
          handleCloudError(err);
          if (feedbackEl) {
            feedbackEl.textContent = "Could not sync right now";
          }
        });
    }

    renderWatchlist();
    renderForYouRecommendations();
  }

  /* Authentication UI & Cloud Sync */
  function renderAuthHeader() {
    if (!els.authSlot) {
      return;
    }

    if (state.user) {
      var initial = (state.user.displayName || "A").charAt(0).toUpperCase();
      var avatarHtml = state.user.photoURL
        ? '<img class="user-avatar" src="' +
          esc(safeHttpUrl(state.user.photoURL)) +
          '" alt="" referrerpolicy="no-referrer" data-avatar-initial="' +
          esc(initial) +
          '" />'
        : '<span class="user-avatar-fallback" aria-hidden="true">' +
          esc(initial) +
          "</span>";
      els.authSlot.innerHTML =
        '<div class="user-account-bar">' +
        avatarHtml +
        '<span class="user-name">' +
        esc(state.user.displayName) +
        "</span>" +
        '<button type="button" class="btn-secondary btn-compact" data-auth="signout"' +
        (state.authBusy ? " disabled" : "") +
        ">Sign out</button>" +
        "</div>";
      return;
    }

    els.authSlot.innerHTML =
      '<button type="button" class="btn-secondary btn-compact auth-signin-btn" data-auth="signin"' +
      (state.authBusy ? " disabled" : "") +
      ">" +
      '<svg class="google-mark" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="currentColor" d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.34-5.27 4.34-3.17 0-5.76-2.63-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.1 3.2 3 7.3 3 12.5s4.1 9.3 9.17 9.3c5.29 0 8.8-3.72 8.8-8.96 0-.6-.06-1.15-.16-1.74h.54z"></path>' +
      "</svg>" +
      "<span>" +
      (state.authBusy ? "Signing in..." : "Sign in") +
      "</span>" +
      "</button>";
  }

  function renderAccountBanner() {
    if (!els.accountBanner) {
      return;
    }

    if (state.user) {
      var watchingCount = 0;
      var completedCount = 0;
      for (var i = 0; i < watchlist.length; i++) {
        if (watchlist[i].watchStatus === "watching") {
          watchingCount++;
        } else if (watchlist[i].watchStatus === "completed") {
          completedCount++;
        }
      }

      els.accountBanner.innerHTML =
        '<div class="account-banner-copy">' +
        '<p class="account-banner-title">Signed in as ' +
        esc(state.user.displayName) +
        "</p>" +
        '<p class="account-banner-text">' +
        esc(watchlist.length) +
        " saved &middot; " +
        esc(watchingCount) +
        " watching &middot; " +
        esc(completedCount) +
        " completed &middot; Synced to your cloud account</p>" +
        "</div>" +
        '<button type="button" class="btn-secondary btn-compact" data-auth="signout">Sign out</button>';
      return;
    }

    els.accountBanner.innerHTML =
      '<div class="account-banner-copy">' +
      '<p class="account-banner-title">Sync your watchlist across devices</p>' +
      '<p class="account-banner-text">Sign in with Google to save your anime library, episode progress, ratings, personal notes, and theme preference.</p>' +
      "</div>" +
      '<button type="button" class="btn-primary btn-compact" data-auth="signin"' +
      (state.authBusy ? " disabled" : "") +
      ">Sign in with Google</button>";
  }

  function renderGlobalNotice() {
    if (!els.globalNotice) {
      return;
    }
    if (!state.cloudNotice) {
      els.globalNotice.hidden = true;
      els.globalNotice.innerHTML = "";
      return;
    }
    var retryBtnHtml = state.cloudNoticeRetryAuth
      ? '<button type="button" class="btn-primary btn-compact" data-auth="signin">Try again</button>'
      : "";
    els.globalNotice.innerHTML =
      '<p class="global-notice-text">' +
      esc(state.cloudNotice) +
      "</p>" +
      '<div class="global-notice-actions">' +
      retryBtnHtml +
      '<button type="button" class="btn-secondary btn-compact" data-action="dismiss-cloud-notice">Dismiss</button>' +
      "</div>";
    els.globalNotice.hidden = false;
  }

  function renderWatchlistNotice() {
    if (!els.watchlistNotice) {
      return;
    }
    if (!state.watchlistNoticeText) {
      els.watchlistNotice.hidden = true;
      els.watchlistNotice.innerHTML = "";
      return;
    }
    var undoBtnHtml = state.lastRemovedWatchlist
      ? '<button type="button" class="btn-primary btn-compact" data-action="undo-watchlist-remove">Undo</button>'
      : "";
    els.watchlistNotice.innerHTML =
      "<span>" +
      esc(state.watchlistNoticeText) +
      "</span>" +
      '<div class="status-banner-actions">' +
      undoBtnHtml +
      '<button type="button" class="btn-secondary btn-compact" data-action="dismiss-watchlist-notice">Dismiss</button>' +
      "</div>";
    els.watchlistNotice.hidden = false;
  }

  function syncSignedInUserData() {
    if (!state.user || !window.AniPickCloud) {
      return;
    }

    var localBeforeSync = watchlist.slice();

    window.AniPickCloud.ensureProfile({
      theme: readSavedTheme() || "system",
      defaultCollection: state.collection
    })
      .then(function (profile) {
        if (profile && (profile.theme === "dark" || profile.theme === "light")) {
          els.root.setAttribute("data-theme", profile.theme);
          saveTheme(profile.theme);
          syncThemeButton();
        }
        return window.AniPickCloud.loadWatchlist();
      })
      .then(function (cloudItems) {
        var cloudList = [];
        var cloudIds = {};
        for (var i = 0; i < cloudItems.length; i++) {
          var clean = normalizeWatchlistEntry(cloudItems[i]);
          if (clean) {
            cloudList.push(clean);
            cloudIds[clean.id] = true;
          }
        }

        /* Merge any guest localStorage titles into cloud watchlist on sign-in */
        var toUpload = [];
        for (var j = 0; j < localBeforeSync.length && toUpload.length < 25; j++) {
          var localItem = localBeforeSync[j];
          if (localItem && localItem.id && !cloudIds[localItem.id]) {
            cloudList.unshift(localItem);
            cloudIds[localItem.id] = true;
            toUpload.push(localItem);
          }
        }

        watchlist = cloudList;
        state.cloudNotice = "";
        syncWatchlistBadge();
        renderWatchlist();
        renderHero();
        renderForYouRecommendations();
        if (state.activeDialogId && isDialogOpen()) {
          renderDialogBody(animeRegistry[state.activeDialogId]);
        }

        for (var k = 0; k < toUpload.length; k++) {
          window.AniPickCloud.createWatchlistItem(toUpload[k]).catch(handleCloudError);
        }

        batchHydrateArtworkFromAniList(watchlist, function () {
          renderWatchlist();
          renderForYouRecommendations();
        });
      })
      .catch(function (err) {
        handleCloudError(err);
      });
  }

  function bindCloudBridge() {
    if (cloudBound || !window.AniPickCloud) {
      return;
    }
    cloudBound = true;

    window.AniPickCloud.onAuthChange(function (user, ready) {
      var prevUid = state.user ? state.user.uid : null;
      var nextUid = user ? user.uid : null;
      state.user = user;
      state.authReady = Boolean(ready);
      state.authBusy = false;

      renderAuthHeader();
      renderAccountBanner();

      if (nextUid && nextUid !== prevUid) {
        syncSignedInUserData();
      } else if (!nextUid && prevUid) {
        watchlist = loadWatchlist();
        state.watchlistStatus = "all";
        state.cloudNotice = "";
        syncWatchlistBadge();
        renderWatchlist();
        renderHero();
        if (state.activeDialogId && isDialogOpen()) {
          renderDialogBody(animeRegistry[state.activeDialogId]);
        }
      }
    });
  }

  function triggerSignIn() {
    if (!window.AniPickCloud || !window.AniPickCloud.isAvailable()) {
      var initReason =
        window.AniPickCloud && typeof window.AniPickCloud.getInitError === "function"
          ? window.AniPickCloud.getInitError()
          : "";
      state.cloudNotice = initReason
        ? "Google sign-in could not start: " + initReason
        : "Google sign-in is still starting up. Please try again in a moment.";
      state.cloudNoticeRetryAuth = true;
      recordDiagnostic("warn", "auth", state.cloudNotice);
      renderGlobalNotice();
      return;
    }
    state.authBusy = true;
    state.cloudNotice = "";
    state.cloudNoticeRetryAuth = false;
    renderAuthHeader();
    renderAccountBanner();
    renderGlobalNotice();

    /* Invoke signInWithPopup immediately inside the click gesture */
    window.AniPickCloud.signIn()
      .then(function () {
        state.authBusy = false;
        state.cloudNotice = "";
        state.cloudNoticeRetryAuth = false;
        renderAuthHeader();
        renderAccountBanner();
        renderGlobalNotice();
      })
      .catch(function (err) {
        state.authBusy = false;
        renderAuthHeader();
        renderAccountBanner();
        handleCloudError(err);
      });
  }

  function triggerSignOut() {
    if (!window.AniPickCloud) {
      return;
    }
    state.authBusy = true;
    renderAuthHeader();
    window.AniPickCloud.signOut()
      .then(function () {
        state.authBusy = false;
        renderAuthHeader();
        renderAccountBanner();
      })
      .catch(function (err) {
        state.authBusy = false;
        renderAuthHeader();
        handleCloudError(err);
      });
  }

  /* Season & franchise relation helpers */
  var SHORT_MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  var RELATION_ORDER = {
    "Prequel": 1,
    "Parent story": 2,
    "Main series": 3,
    "Season 1": 3,
    "Season 1 Part 1": 3,
    "Part 1": 3,
    "Season 1 Part 2": 4,
    "Sequel": 5,
    "Side story": 6,
    "Spin-off": 7,
    "Alternative": 8,
    "Summary": 9,
    "Full story": 10
  };

  function formatSeasonName(rawSeason) {
    if (!rawSeason || typeof rawSeason !== "string") {
      return "";
    }
    var key = rawSeason.trim().toLowerCase();
    if (key === "winter") return "Winter";
    if (key === "spring") return "Spring";
    if (key === "summer") return "Summer";
    if (key === "fall" || key === "autumn") return "Fall";
    return "";
  }

  function formatSeasonYear(season, year) {
    var cleanSeason = formatSeasonName(season);
    var numericYear = typeof year === "number" ? year : parseInt(year, 10);
    if (cleanSeason && !isNaN(numericYear) && numericYear > 1900) {
      return cleanSeason + " " + numericYear;
    }
    return "";
  }

  function formatCardTimeLabel(item) {
    if (!item) {
      return "TBA";
    }
    var seasonYear = formatSeasonYear(item.season, item.year);
    if (seasonYear) {
      return seasonYear;
    }
    return item.year ? String(item.year) : "TBA";
  }

  function formatAniListFuzzyDate(d) {
    if (!d || !d.year) {
      return "";
    }
    if (d.month && d.month >= 1 && d.month <= 12) {
      var monthName = SHORT_MONTHS[d.month - 1];
      if (d.day) {
        return monthName + " " + d.day + ", " + d.year;
      }
      return monthName + " " + d.year;
    }
    return String(d.year);
  }

  function formatAniListDateRange(start, end) {
    var s = formatAniListFuzzyDate(start);
    var e = formatAniListFuzzyDate(end);
    if (s && e && s !== e) {
      return s + " to " + e;
    }
    return s || e || "";
  }

  function formatAniListSource(src) {
    if (!src || typeof src !== "string") {
      return "";
    }
    var map = {
      ORIGINAL: "Original",
      MANGA: "Manga",
      LIGHT_NOVEL: "Light novel",
      VISUAL_NOVEL: "Visual novel",
      VIDEO_GAME: "Video game",
      NOVEL: "Novel",
      WEB_NOVEL: "Web novel",
      COMIC: "Comic",
      GAME: "Game",
      MUSIC: "Music",
      OTHER: "Other"
    };
    return map[src.toUpperCase()] || "";
  }

  function formatAniListFormat(fmt) {
    if (!fmt || typeof fmt !== "string") {
      return "TV";
    }
    var map = {
      TV: "TV",
      TV_SHORT: "TV Short",
      MOVIE: "Movie",
      OVA: "OVA",
      ONA: "ONA",
      SPECIAL: "Special",
      MUSIC: "Music"
    };
    return map[fmt.toUpperCase()] || fmt;
  }

  function formatAniListStatus(st) {
    if (!st || typeof st !== "string") {
      return "";
    }
    var map = {
      RELEASING: "Ongoing",
      FINISHED: "Finished",
      NOT_YET_RELEASED: "Upcoming",
      CANCELLED: "Cancelled",
      HIATUS: "Hiatus"
    };
    return map[st.toUpperCase()] || "";
  }

  var SOURCE_FILTER_LABELS = {
    adaptation: "Adaptations",
    manga: "Manga",
    light_novel: "Light novel",
    novel: "Novel",
    web_novel: "Web novel / manga",
    visual_novel: "Visual novel",
    video_game: "Video game",
    original: "Original anime"
  };

  function formatSourceBadgeLabel(sourceStr) {
    var s = String(sourceStr || "").trim();
    if (!s || s === "Unknown" || s === "Other") {
      return "";
    }
    var low = s.toLowerCase();
    if (low === "original") {
      return "Original";
    }
    if (low.indexOf("adaptation") !== -1) {
      return s;
    }
    return s + " adaptation";
  }

  function matchesSourceFilter(item, filterVal) {
    if (!filterVal) {
      return true;
    }
    var src = String((item && item.source) || "").trim().toLowerCase();
    if (!src || src === "unknown") {
      return false;
    }
    if (filterVal === "original") {
      return src === "original";
    }
    if (filterVal === "adaptation") {
      return src !== "original" && src !== "other";
    }
    if (filterVal === "manga") {
      return src === "manga" || src === "4-koma manga" || src === "comic";
    }
    if (filterVal === "light_novel") {
      return src === "light novel";
    }
    if (filterVal === "novel") {
      return src === "novel" || src === "book";
    }
    if (filterVal === "web_novel") {
      return src === "web novel" || src === "web manga";
    }
    if (filterVal === "visual_novel") {
      return src === "visual novel";
    }
    if (filterVal === "video_game") {
      return src === "video game" || src === "game";
    }
    return true;
  }

  function formatAdaptationMediaType(rawFmt, fallbackType) {
    var fmt = String(rawFmt || fallbackType || "").trim().toUpperCase();
    var map = {
      MANGA: "Manga",
      NOVEL: "Light novel",
      ONE_SHOT: "One-shot",
      LIGHT_NOVEL: "Light novel",
      WEB_NOVEL: "Web novel",
      DOUJINSHI: "Doujinshi",
      MANHWA: "Manhwa",
      MANHUA: "Manhua"
    };
    return map[fmt] || (fallbackType ? String(fallbackType).charAt(0).toUpperCase() + String(fallbackType).slice(1).toLowerCase() : "Print");
  }

  function formatDurationMinutes(minutes, format) {
    if (typeof minutes !== "number" || minutes <= 0) {
      return "";
    }
    if ((format === "MOVIE" || format === "Movie") && minutes >= 60) {
      var hrs = Math.floor(minutes / 60);
      var mins = minutes % 60;
      return mins > 0 ? hrs + " hr " + mins + " min" : hrs + " hr";
    }
    return minutes + " min per ep";
  }

  function formatRelationLabel(rawRel) {
    if (!rawRel || typeof rawRel !== "string") {
      return "";
    }
    var norm = rawRel.trim().toUpperCase().replace(/[\s-]+/g, "_");
    var map = {
      PREQUEL: "Prequel",
      SEQUEL: "Sequel",
      PARENT: "Parent story",
      PARENT_STORY: "Parent story",
      SIDE_STORY: "Side story",
      SPIN_OFF: "Spin-off",
      ALTERNATIVE: "Alternative",
      ALTERNATIVE_VERSION: "Alternative",
      ALTERNATIVE_SETTING: "Alternative",
      SUMMARY: "Summary",
      COMPILATION: "Summary",
      FULL_STORY: "Full story",
      SEASON_1: "Season 1",
      SEASON_1_PART_1: "Season 1 Part 1",
      SEASON_1_PART_2: "Season 1 Part 2",
      PART_1: "Part 1",
      MAIN_SERIES: "Main series"
    };
    return map[norm] || "";
  }

  function extractJikanRelations(rawRelations) {
    if (!Array.isArray(rawRelations)) {
      return [];
    }
    var list = [];
    for (var i = 0; i < rawRelations.length; i++) {
      var group = rawRelations[i];
      var relLabel = formatRelationLabel(group && group.relation);
      if (!relLabel || !Array.isArray(group.entry)) {
        continue;
      }
      for (var j = 0; j < group.entry.length; j++) {
        var entry = group.entry[j];
        if (!entry || entry.type !== "anime" || !entry.mal_id || !entry.name) {
          continue;
        }
        list.push({
          malId: entry.mal_id,
          anilistId: null,
          title: entry.name,
          relation: relLabel,
          format: "",
          season: "",
          year: null,
          episodes: null,
          status: "",
          score: null,
          imageUrl: ""
        });
      }
    }
    return list;
  }

  function extractAniListRelations(relationsObj) {
    var edges = relationsObj && Array.isArray(relationsObj.edges) ? relationsObj.edges : [];
    var list = [];
    for (var i = 0; i < edges.length; i++) {
      var edge = edges[i];
      var relLabel = formatRelationLabel(edge && edge.relationType);
      var node = edge && edge.node;
      if (!relLabel || !node || node.type !== "ANIME" || node.isAdult) {
        continue;
      }
      var title =
        (node.title && (node.title.english || node.title.romaji)) || "";
      if (!title) {
        continue;
      }
      list.push({
        malId: node.idMal || null,
        anilistId: node.id || null,
        title: title,
        relation: relLabel,
        format: node.format ? formatAniListFormat(node.format) : "",
        season: formatSeasonName(node.season),
        year: node.seasonYear || (node.startDate && node.startDate.year) || null,
        episodes: node.episodes != null ? node.episodes : null,
        status: formatAniListStatus(node.status),
        score:
          typeof node.averageScore === "number" && node.averageScore > 0
            ? node.averageScore / 10
            : null,
        imageUrl:
          (node.coverImage && safeHttpUrl(node.coverImage.large)) || ""
      });
    }
    return list;
  }

  function mergeRelatedSeasons(existingList, incomingList) {
    var combined = [];
    var byKey = {};

    function addRecord(rec, preferIncoming) {
      if (!rec || !rec.title) {
        return;
      }
      var key = rec.malId
        ? "mal:" + rec.malId
        : rec.anilistId
          ? "al:" + rec.anilistId
          : "t:" + rec.title.toLowerCase();
      var current = byKey[key];
      if (!current) {
        var copy = {
          malId: rec.malId || null,
          anilistId: rec.anilistId || null,
          title: rec.title,
          relation: rec.relation || "",
          format: rec.format || "",
          season: formatSeasonName(rec.season),
          year: rec.year || null,
          episodes: rec.episodes != null ? rec.episodes : null,
          status: rec.status || "",
          score: typeof rec.score === "number" ? rec.score : null,
          imageUrl: safeHttpUrl(rec.imageUrl)
        };
        byKey[key] = copy;
        combined.push(copy);
        return;
      }
      if (!current.malId && rec.malId) current.malId = rec.malId;
      if (!current.anilistId && rec.anilistId) current.anilistId = rec.anilistId;
      if (preferIncoming && rec.title && rec.title.length > 0 && current.title === rec.title) {
        current.title = rec.title;
      }
      if (!current.relation && rec.relation) current.relation = rec.relation;
      if (!current.format && rec.format) current.format = rec.format;
      if (!current.season && rec.season) current.season = formatSeasonName(rec.season);
      if (!current.year && rec.year) current.year = rec.year;
      if (current.episodes == null && rec.episodes != null) current.episodes = rec.episodes;
      if (!current.status && rec.status) current.status = rec.status;
      if (current.score == null && typeof rec.score === "number") current.score = rec.score;
      if (!current.imageUrl && rec.imageUrl) current.imageUrl = safeHttpUrl(rec.imageUrl);
    }

    if (Array.isArray(existingList)) {
      for (var i = 0; i < existingList.length; i++) {
        addRecord(existingList[i], false);
      }
    }
    if (Array.isArray(incomingList)) {
      for (var j = 0; j < incomingList.length; j++) {
        addRecord(incomingList[j], true);
      }
    }

    combined.sort(function (a, b) {
      var yearA = typeof a.year === "number" ? a.year : 9999;
      var yearB = typeof b.year === "number" ? b.year : 9999;
      var orderA = RELATION_ORDER[a.relation] || 20;
      var orderB = RELATION_ORDER[b.relation] || 20;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      if (yearA !== yearB) {
        return yearA - yearB;
      }
      return a.title.localeCompare(b.title);
    });

    return combined.slice(0, 14);
  }

  function extractJikanAdaptations(rawRelations) {
    if (!Array.isArray(rawRelations)) {
      return [];
    }
    var list = [];
    for (var i = 0; i < rawRelations.length; i++) {
      var group = rawRelations[i];
      var relNorm = String((group && group.relation) || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
      if (relNorm !== "ADAPTATION" || !Array.isArray(group.entry)) {
        continue;
      }
      for (var j = 0; j < group.entry.length; j++) {
        var entry = group.entry[j];
        if (!entry || !entry.mal_id || !entry.name) {
          continue;
        }
        var entryType = String(entry.type || "").toLowerCase();
        if (entryType === "anime") {
          continue;
        }
        list.push({
          malId: entry.mal_id,
          anilistId: null,
          title: entry.name,
          relation: "Source material",
          format: formatAdaptationMediaType("", entryType || "manga"),
          status: "",
          year: null,
          imageUrl: "",
          url: safeHttpUrl(entry.url || ("https://myanimelist.net/manga/" + encodeURIComponent(entry.mal_id)))
        });
      }
    }
    return list;
  }

  function extractAniListAdaptations(relationsObj) {
    var edges = relationsObj && Array.isArray(relationsObj.edges) ? relationsObj.edges : [];
    var list = [];
    for (var i = 0; i < edges.length; i++) {
      var edge = edges[i];
      var relNorm = String((edge && edge.relationType) || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
      var node = edge && edge.node;
      if (!node || node.isAdult || node.type === "ANIME") {
        continue;
      }
      if (relNorm !== "ADAPTATION" && relNorm !== "SOURCE") {
        continue;
      }
      var title = (node.title && (node.title.english || node.title.romaji)) || "";
      if (!title) {
        continue;
      }
      var url =
        safeHttpUrl(node.siteUrl) ||
        (node.idMal ? "https://myanimelist.net/manga/" + encodeURIComponent(node.idMal) : "");
      list.push({
        malId: node.idMal || null,
        anilistId: node.id || null,
        title: title,
        relation: relNorm === "SOURCE" ? "Source material" : "Adaptation",
        format: formatAdaptationMediaType(node.format, node.type),
        status: formatAniListStatus(node.status),
        year: node.seasonYear || (node.startDate && node.startDate.year) || null,
        imageUrl: (node.coverImage && safeHttpUrl(node.coverImage.large)) || "",
        url: url
      });
    }
    return list;
  }

  function mergeAdaptations(existingList, incomingList) {
    var combined = [];
    var byKey = {};

    function addRec(rec) {
      if (!rec || !rec.title) {
        return;
      }
      var key = rec.malId
        ? "mal:" + rec.malId
        : rec.anilistId
          ? "al:" + rec.anilistId
          : "t:" + rec.title.toLowerCase();
      var current = byKey[key];
      if (!current) {
        var copy = {
          malId: rec.malId || null,
          anilistId: rec.anilistId || null,
          title: rec.title,
          relation: rec.relation || "Adaptation",
          format: rec.format || "Manga",
          status: rec.status || "",
          year: rec.year || null,
          imageUrl: safeHttpUrl(rec.imageUrl),
          url: safeHttpUrl(rec.url)
        };
        byKey[key] = copy;
        combined.push(copy);
        return;
      }
      if (!current.malId && rec.malId) current.malId = rec.malId;
      if (!current.anilistId && rec.anilistId) current.anilistId = rec.anilistId;
      if (!current.format && rec.format) current.format = rec.format;
      if (!current.status && rec.status) current.status = rec.status;
      if (!current.year && rec.year) current.year = rec.year;
      if (!current.imageUrl && rec.imageUrl) current.imageUrl = safeHttpUrl(rec.imageUrl);
      if (!current.url && rec.url) current.url = safeHttpUrl(rec.url);
      if (rec.relation === "Source material") current.relation = "Source material";
    }

    if (Array.isArray(existingList)) {
      for (var i = 0; i < existingList.length; i++) addRec(existingList[i]);
    }
    if (Array.isArray(incomingList)) {
      for (var j = 0; j < incomingList.length; j++) addRec(incomingList[j]);
    }

    return combined.slice(0, 6);
  }

  /* Live Jikan (MyAnimeList) API integration */
  function normalizeJikanAnime(raw) {
    var malId = raw.mal_id;
    var existing = null;
    for (var key in animeRegistry) {
      if (
        Object.prototype.hasOwnProperty.call(animeRegistry, key) &&
        animeRegistry[key].malId === malId
      ) {
        existing = animeRegistry[key];
        break;
      }
    }

    var id = existing ? existing.id : "mal-" + malId;
    var title = raw.title_english || raw.title || "Untitled";
    var year =
      raw.year ||
      (raw.aired && raw.aired.prop && raw.aired.prop.from && raw.aired.prop.from.year) ||
      null;
    var studio =
      raw.studios && raw.studios.length > 0
        ? raw.studios
            .map(function (s) {
              return s.name;
            })
            .join(", ")
        : existing
          ? existing.studio
          : "Studio TBA";

    var genres = [];
    var rawGenres = (raw.genres || []).concat(raw.themes || []);
    for (var i = 0; i < rawGenres.length; i++) {
      if (rawGenres[i] && rawGenres[i].name && genres.indexOf(rawGenres[i].name) === -1) {
        genres.push(rawGenres[i].name);
      }
    }
    if (genres.length === 0 && existing) {
      genres = existing.genres.slice();
    }

    var statusText = "Finished";
    if (raw.status === "Currently Airing") {
      statusText = "Ongoing";
    } else if (raw.status === "Not yet aired") {
      statusText = "Upcoming";
    } else if (raw.status === "Finished Airing") {
      statusText = "Finished";
    } else if (existing) {
      statusText = existing.status;
    }

    var imageUrl = "";
    if (raw.images) {
      if (raw.images.webp && raw.images.webp.large_image_url) {
        imageUrl = safeHttpUrl(raw.images.webp.large_image_url);
      } else if (raw.images.jpg && raw.images.jpg.large_image_url) {
        imageUrl = safeHttpUrl(raw.images.jpg.large_image_url);
      }
    }
    if (!imageUrl && existing && existing.imageUrl) {
      imageUrl = existing.imageUrl;
    }

    var synopsis = raw.synopsis
      ? String(raw.synopsis).replace(/\s*\[Written by MAL Rewrite\]\s*/i, "").trim()
      : existing
        ? existing.synopsis
        : "Synopsis not yet available from MyAnimeList.";

    var streamingLinks = [];
    if (Array.isArray(raw.streaming)) {
      for (var k = 0; k < raw.streaming.length; k++) {
        var stream = raw.streaming[k];
        var url = safeHttpUrl(stream && stream.url);
        if (stream && stream.name && url) {
          streamingLinks.push({ name: stream.name, url: url });
        }
      }
    }
    if (streamingLinks.length === 0 && existing && existing.streamingLinks) {
      streamingLinks = existing.streamingLinks;
    }

    var services = existing ? existing.services.slice() : ["Crunchyroll", "Netflix"];
    if (streamingLinks.length > 0) {
      services = streamingLinks.map(function (s) {
        return s.name;
      });
    }

    var seasonName = formatSeasonName(raw.season) || (existing ? existing.season || "" : "");
    var airedString =
      raw.aired && raw.aired.string && raw.aired.string !== "Not available"
        ? String(raw.aired.string).trim()
        : existing
          ? existing.aired || ""
          : "";
    var durationString =
      raw.duration && raw.duration !== "Unknown"
        ? String(raw.duration).trim()
        : existing
          ? existing.duration || ""
          : "";
    var sourceString =
      raw.source && raw.source !== "Unknown"
        ? String(raw.source).trim()
        : existing
          ? existing.source || ""
          : "";
    var broadcastString =
      raw.broadcast && raw.broadcast.string && raw.broadcast.string !== "Unknown"
        ? String(raw.broadcast.string).trim()
        : existing
          ? existing.broadcast || ""
          : "";

    var jikanSeasons = extractJikanRelations(raw.relations);
    var mergedSeasons = mergeRelatedSeasons(
      existing && existing.seasons ? existing.seasons : [],
      jikanSeasons
    );
    var jikanAdaptations = extractJikanAdaptations(raw.relations);
    var mergedAdaptations = mergeAdaptations(
      existing && existing.adaptations ? existing.adaptations : [],
      jikanAdaptations
    );

    var highlights = [];
    if (raw.rank) {
      highlights.push("Ranked #" + raw.rank + " on MyAnimeList");
    }
    if (seasonName && year) {
      highlights.push(seasonName + " " + year + " season");
    }
    if (broadcastString) {
      highlights.push("Broadcasts " + broadcastString);
    }
    if (sourceString) {
      highlights.push("Adapted from " + sourceString);
    }

    var whyText = existing
      ? existing.why
      : highlights.length > 0
        ? highlights.join(". ") + "."
        : "Listed in the live MyAnimeList web catalog.";

    var trailerYoutubeId =
      extractYouTubeId(raw.trailer && raw.trailer.youtube_id) ||
      extractYouTubeId(raw.trailer && raw.trailer.url) ||
      extractYouTubeId(raw.trailer && raw.trailer.embed_url) ||
      (existing ? extractYouTubeId(existing.trailerYoutubeId || existing.trailerUrl) : "");
    var trailerUrl =
      (raw.trailer && raw.trailer.url ? safeHttpUrl(raw.trailer.url) : "") ||
      (trailerYoutubeId ? "https://www.youtube.com/watch?v=" + encodeURIComponent(trailerYoutubeId) : "");
    var malUrl = safeHttpUrl(raw.url);

    var normalized = {
      id: id,
      malId: malId,
      anilistId: existing ? existing.anilistId || null : null,
      title: existing ? existing.title : title,
      year: year || (existing ? existing.year : "TBA"),
      season: seasonName,
      aired: airedString,
      duration: durationString,
      source: sourceString,
      type: raw.type || (existing ? existing.type : "TV"),
      episodes: raw.episodes != null ? raw.episodes : existing ? existing.episodes : null,
      status: statusText,
      score: typeof raw.score === "number" ? raw.score : existing ? existing.score : null,
      studio: studio,
      genres: genres.length > 0 ? genres.slice(0, 5) : ["Anime"],
      swatch: existing ? existing.swatch : pickSwatchForId(malId),
      imageUrl: imageUrl,
      bannerImage: existing ? existing.bannerImage || "" : "",
      synopsis: synopsis,
      why: whyText,
      services: services,
      streamingLinks: streamingLinks,
      trailerUrl: trailerUrl || (existing ? existing.trailerUrl || "" : ""),
      trailerYoutubeId: trailerYoutubeId,
      malUrl: malUrl || (existing ? existing.malUrl || "" : ""),
      broadcast: broadcastString,
      nextAiring: existing ? existing.nextAiring || null : null,
      seasons: mergedSeasons,
      adaptations: mergedAdaptations,
      rank: raw.rank || (existing ? existing.rank || null : null)
    };

    applyCachedArtworkToItem(normalized);
    animeRegistry[id] = normalized;
    return normalized;
  }

  function fetchJikanJson(path) {
    return resilientFetch(
      API_BASE + path,
      { headers: { Accept: "application/json" } },
      "Jikan API"
    ).then(function (response) {
      return response.json();
    });
  }

  function findWebGenreMeta(name) {
    for (var i = 0; i < WEB_GENRES.length; i++) {
      if (WEB_GENRES[i].name === name) {
        return WEB_GENRES[i];
      }
    }
    return null;
  }

  function buildAllAnimeCacheKey() {
    return [
      "all",
      state.query.trim().toLowerCase(),
      state.genre,
      state.webSeason,
      state.webYear,
      state.webType,
      state.webStatus,
      state.webSourceFilter,
      state.webLetter,
      state.sort
    ].join("|");
  }

  function getSeasonDateBounds(yearStr, seasonStr) {
    var yr = parseInt(yearStr, 10);
    if (isNaN(yr) || yr < 1960) {
      yr = new Date().getFullYear();
    }
    if (seasonStr === "winter") {
      return { start: yr + "-01-01", end: yr + "-03-31" };
    }
    if (seasonStr === "spring") {
      return { start: yr + "-04-01", end: yr + "-06-30" };
    }
    if (seasonStr === "summer") {
      return { start: yr + "-07-01", end: yr + "-09-30" };
    }
    if (seasonStr === "fall") {
      return { start: yr + "-10-01", end: yr + "-12-31" };
    }
    return { start: yr + "-01-01", end: yr + "-12-31" };
  }

  function getAllAnimeJikanEndpoint(pageNum) {
    var p = pageNum || 1;
    var q = state.query.trim();
    if (
      state.webSeason &&
      state.webYear &&
      !q &&
      !state.webLetter &&
      state.genre === "All" &&
      !state.webStatus &&
      state.sort === "default"
    ) {
      var seasonParams = ["sfw=true", "limit=24", "page=" + p];
      if (state.webType) {
        seasonParams.push("filter=" + encodeURIComponent(state.webType));
      }
      return (
        "/seasons/" +
        encodeURIComponent(state.webYear) +
        "/" +
        encodeURIComponent(state.webSeason) +
        "?" +
        seasonParams.join("&")
      );
    }

    var params = ["sfw=true", "limit=24", "page=" + p];
    if (q) {
      params.push("q=" + encodeURIComponent(q));
    } else if (state.webLetter) {
      params.push("letter=" + encodeURIComponent(state.webLetter));
    }
    if (state.webYear || state.webSeason) {
      var bounds = getSeasonDateBounds(state.webYear, state.webSeason);
      params.push("start_date=" + bounds.start, "end_date=" + bounds.end);
    }
    var gMeta = state.genre !== "All" ? findWebGenreMeta(state.genre) : null;
    if (gMeta) {
      params.push("genres=" + gMeta.malId);
    }
    if (state.webType) {
      params.push("type=" + encodeURIComponent(state.webType));
    }
    if (state.webStatus) {
      params.push("status=" + encodeURIComponent(state.webStatus));
    }
    if (state.sort === "score") {
      params.push("order_by=score", "sort=desc");
    } else if (state.sort === "year-desc") {
      params.push("order_by=start_date", "sort=desc");
    } else if (state.sort === "favorites") {
      params.push("order_by=favorites", "sort=desc");
    } else if (state.sort === "title") {
      params.push("order_by=title", "sort=asc");
    } else {
      params.push("order_by=members", "sort=desc");
    }
    return "/anime?" + params.join("&");
  }

  function getCollectionEndpoint(collectionKey, page) {
    var pageNum = page || 1;
    if (collectionKey === "all") {
      return getAllAnimeJikanEndpoint(pageNum);
    }
    if (collectionKey === "top") {
      return "/top/anime?sfw=true&limit=24&page=" + pageNum;
    }
    if (collectionKey === "upcoming") {
      return "/seasons/upcoming?sfw=true&limit=24&page=" + pageNum;
    }
    if (collectionKey === "movies") {
      return "/top/anime?type=movie&sfw=true&limit=24&page=" + pageNum;
    }
    return "/seasons/now?sfw=true&limit=24&page=" + pageNum;
  }

  /* Automatic AniList GraphQL failover so all anime from the web remain browsable even if Jikan rate-limits */
  function fetchCatalogFromAniList(opts) {
    var pageNum = opts.page || 1;
    var vars = { page: pageNum, perPage: 24 };
    var filters = ["type: ANIME", "isAdult: false"];

    if (opts.collectionKey === "airing") {
      filters.push("status: RELEASING");
      vars.sort = ["POPULARITY_DESC"];
    } else if (opts.collectionKey === "top") {
      vars.sort = ["SCORE_DESC"];
    } else if (opts.collectionKey === "upcoming") {
      filters.push("status: NOT_YET_RELEASED");
      vars.sort = ["POPULARITY_DESC"];
    } else if (opts.collectionKey === "movies") {
      filters.push("format: MOVIE");
      vars.sort = ["SCORE_DESC"];
    } else {
      var sortMap = {
        score: ["SCORE_DESC"],
        "year-desc": ["START_DATE_DESC"],
        favorites: ["FAVOURITES_DESC"],
        title: ["TITLE_ENGLISH"],
        default: ["POPULARITY_DESC"]
      };
      vars.sort = sortMap[opts.sort || "default"] || ["POPULARITY_DESC"];
    }

    if (opts.query) {
      vars.search = opts.query;
      filters.push("search: $search");
    } else if (opts.letter) {
      vars.search = opts.letter;
      filters.push("search: $search");
      vars.sort = ["TITLE_ENGLISH"];
    }

    if (opts.genre && opts.genre !== "All") {
      var gMeta = findWebGenreMeta(opts.genre);
      vars.genre = gMeta ? gMeta.anilist : opts.genre;
      filters.push("genre: $genre");
    }

    var seasonMap = {
      winter: "WINTER",
      spring: "SPRING",
      summer: "SUMMER",
      fall: "FALL"
    };
    if (opts.season && seasonMap[opts.season]) {
      vars.season = seasonMap[opts.season];
      filters.push("season: $season");
    }
    var parsedYear = opts.year ? parseInt(opts.year, 10) : NaN;
    if (!isNaN(parsedYear) && parsedYear >= 1960) {
      vars.seasonYear = parsedYear;
      filters.push("seasonYear: $seasonYear");
    }

    var formatMap = {
      tv: "TV",
      movie: "MOVIE",
      ova: "OVA",
      ona: "ONA",
      special: "SPECIAL",
      music: "MUSIC"
    };
    if (opts.type && formatMap[opts.type]) {
      vars.format = formatMap[opts.type];
      filters.push("format: $format");
    }

    var statusMap = {
      airing: "RELEASING",
      complete: "FINISHED",
      upcoming: "NOT_YET_RELEASED"
    };
    if (opts.status && statusMap[opts.status]) {
      vars.status = statusMap[opts.status];
      filters.push("status: $status");
    }

    var anilistSourceMap = {
      manga: "MANGA",
      light_novel: "LIGHT_NOVEL",
      novel: "NOVEL",
      web_novel: "WEB_NOVEL",
      visual_novel: "VISUAL_NOVEL",
      video_game: "VIDEO_GAME",
      original: "ORIGINAL"
    };
    if (opts.sourceFilter === "adaptation") {
      vars.sourceIn = ["MANGA", "LIGHT_NOVEL", "NOVEL", "WEB_NOVEL", "VISUAL_NOVEL", "VIDEO_GAME", "COMIC"];
      filters.push("source_in: $sourceIn");
    } else if (opts.sourceFilter && anilistSourceMap[opts.sourceFilter]) {
      vars.sourceFilter = anilistSourceMap[opts.sourceFilter];
      filters.push("source: $sourceFilter");
    }

    var varDefs = ["$page: Int", "$perPage: Int", "$sort: [MediaSort]"];
    if (vars.search) varDefs.push("$search: String");
    if (vars.genre) varDefs.push("$genre: String");
    if (vars.season) varDefs.push("$season: MediaSeason");
    if (vars.seasonYear) varDefs.push("$seasonYear: Int");
    if (vars.format) varDefs.push("$format: MediaFormat");
    if (vars.status) varDefs.push("$status: MediaStatus");
    if (vars.sourceFilter) varDefs.push("$sourceFilter: MediaSource");
    if (vars.sourceIn) varDefs.push("$sourceIn: [MediaSource]");

    var gql =
      "query (" +
      varDefs.join(", ") +
      ") { Page(page: $page, perPage: $perPage) { pageInfo { total hasNextPage lastPage } media(" +
      filters.join(", ") +
      ", sort: $sort) { id idMal isAdult title { english romaji } coverImage { extraLarge large } bannerImage averageScore episodes duration format status season seasonYear source startDate { year month day } endDate { year month day } nextAiringEpisode { episode airingAt } genres description(asHtml: false) siteUrl studios(isMain: true) { nodes { name } } externalLinks { site url type } trailer { id site } } } }";

    return resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ query: gql, variables: vars })
      },
      "AniList catalog"
    )
      .then(function (response) {
        return response.json();
      })
      .then(function (payload) {
        var pageObj = payload && payload.data && payload.data.Page;
        var mediaList = pageObj && Array.isArray(pageObj.media) ? pageObj.media : [];
        var pageInfo = (pageObj && pageObj.pageInfo) || {};
        var items = [];
        for (var i = 0; i < mediaList.length; i++) {
          if (mediaList[i] && !mediaList[i].isAdult) {
            items.push(normalizeAniListMedia(mediaList[i]));
          }
        }
        return {
          items: items,
          page: pageNum,
          hasNext: Boolean(pageInfo.hasNextPage),
          total: typeof pageInfo.total === "number" ? pageInfo.total : items.length,
          lastPage: typeof pageInfo.lastPage === "number" ? pageInfo.lastPage : pageNum,
          source: "anilist"
        };
      });
  }

  function loadAllAnimeCatalog(options) {
    var opts = options || {};
    var append = Boolean(opts.append);
    var force = Boolean(opts.force);
    var cacheKey = buildAllAnimeCacheKey();
    var existing = webCatalogCache[cacheKey];
    var targetPage =
      typeof opts.page === "number" && opts.page >= 1
        ? opts.page
        : append && existing
          ? existing.page + 1
          : 1;

    if (!force && !append && existing && existing.page === targetPage && !opts.explicitPage) {
      state.loading = false;
      state.loadingMore = false;
      state.error = "";
      state.webSource = existing.source || "jikan";
      renderDiscoverCatalog();
      return Promise.resolve(existing.items);
    }

    var reqId = ++activeCatalogReqId;
    if (append) {
      state.loadingMore = true;
    } else {
      state.loading = true;
    }
    state.error = "";
    renderDiscoverCatalog();

    var anilistOpts = {
      collectionKey: "all",
      page: targetPage,
      query: state.query.trim(),
      genre: state.genre,
      season: state.webSeason,
      year: state.webYear,
      type: state.webType,
      status: state.webStatus,
      sourceFilter: state.webSourceFilter,
      letter: state.webLetter,
      sort: state.sort
    };

    var catalogPromise;
    if (state.webSourceFilter) {
      catalogPromise = fetchCatalogFromAniList(anilistOpts);
    } else {
      var jikanEndpoint = getAllAnimeJikanEndpoint(targetPage);
      catalogPromise = fetchJikanJson(jikanEndpoint)
        .then(function (payload) {
          var rawItems = Array.isArray(payload.data) ? payload.data : [];
          var normalized = [];
          for (var i = 0; i < rawItems.length; i++) {
            normalized.push(normalizeJikanAnime(rawItems[i]));
          }
          var pag = payload.pagination || {};
          var total =
            pag.items && typeof pag.items.total === "number"
              ? pag.items.total
              : normalized.length;
          var lastPage =
            typeof pag.last_visible_page === "number" && pag.last_visible_page > 0
              ? pag.last_visible_page
              : targetPage;
          return {
            items: normalized,
            page: targetPage,
            hasNext: Boolean(pag.has_next_page),
            total: total,
            lastPage: lastPage,
            source: "jikan"
          };
        })
        .catch(function () {
          recordDiagnostic("warn", "self-heal", "Jikan catalog unavailable; failing over to AniList GraphQL");
          return fetchCatalogFromAniList(anilistOpts);
        });
    }

    return catalogPromise
      .then(function (result) {
        if (reqId !== activeCatalogReqId) {
          return null;
        }
        var baseList =
          append && existing && Array.isArray(existing.items)
            ? existing.items.slice()
            : [];
        var seen = {};
        for (var b = 0; b < baseList.length; b++) {
          seen[baseList[b].id] = true;
        }
        var newlyAdded = [];
        for (var j = 0; j < result.items.length; j++) {
          var item = result.items[j];
          if (!seen[item.id]) {
            seen[item.id] = true;
            baseList.push(item);
            newlyAdded.push(item);
          }
        }
        webCatalogCache[cacheKey] = {
          items: baseList,
          page: result.page,
          hasNext: result.hasNext,
          total: result.total,
          lastPage: result.lastPage,
          source: result.source
        };
        state.webSource = result.source;
        state.loading = false;
        state.loadingMore = false;
        state.error = "";
        if (state.collection === "all") {
          renderDiscoverCatalog();
        }
        if (result.source === "jikan") {
          batchHydrateArtworkFromAniList(newlyAdded, function () {
            if (state.activeDialogId && isDialogOpen()) {
              renderDialogBody(animeRegistry[state.activeDialogId]);
            }
          });
        }
        return baseList;
      })
      .catch(function () {
        if (reqId !== activeCatalogReqId) {
          return null;
        }
        state.loading = false;
        state.loadingMore = false;
        state.error =
          "Could not reach the live web anime databases right now. Retry or switch to the offline Curated library.";
        if (state.collection === "all") {
          renderDiscoverCatalog();
        }
        return null;
      });
  }

  function loadCollectionFromWeb(collectionKey, forceRefresh, appendNextPage, explicitPage) {
    if (collectionKey === "all") {
      return loadAllAnimeCatalog({
        force: forceRefresh,
        append: appendNextPage,
        page: explicitPage,
        explicitPage: typeof explicitPage === "number"
      });
    }

    if (collectionKey === "curated") {
      state.loading = false;
      state.loadingMore = false;
      state.error = "";
      renderDiscoverCatalog();
      return Promise.resolve(collectionCache.curated);
    }

    var currentMeta = collectionMeta[collectionKey] || { page: 0, hasNext: false, total: 0, lastPage: 1 };
    var targetPage =
      typeof explicitPage === "number" && explicitPage >= 1
        ? explicitPage
        : appendNextPage
          ? currentMeta.page + 1
          : 1;

    if (
      !forceRefresh &&
      !appendNextPage &&
      typeof explicitPage !== "number" &&
      collectionCache[collectionKey]
    ) {
      state.loading = false;
      state.loadingMore = false;
      state.error = "";
      renderDiscoverCatalog();
      return Promise.resolve(collectionCache[collectionKey]);
    }

    var reqId = ++activeCatalogReqId;
    var endpoint = getCollectionEndpoint(collectionKey, targetPage);

    if (appendNextPage) {
      state.loadingMore = true;
    } else {
      state.loading = true;
    }
    state.error = "";
    renderDiscoverCatalog();

    return fetchJikanJson(endpoint)
      .then(function (payload) {
        var rawItems = Array.isArray(payload.data) ? payload.data : [];
        var normalized = [];
        for (var i = 0; i < rawItems.length; i++) {
          normalized.push(normalizeJikanAnime(rawItems[i]));
        }
        var pag = payload.pagination || {};
        return {
          items: normalized,
          page: targetPage,
          hasNext: Boolean(pag.has_next_page),
          total:
            pag.items && typeof pag.items.total === "number"
              ? pag.items.total
              : normalized.length,
          lastPage:
            typeof pag.last_visible_page === "number" && pag.last_visible_page > 0
              ? pag.last_visible_page
              : targetPage,
          source: "jikan"
        };
      })
      .catch(function () {
        recordDiagnostic("warn", "self-heal", "Jikan chart unavailable; failing over to AniList GraphQL");
        return fetchCatalogFromAniList({
          collectionKey: collectionKey,
          page: targetPage
        });
      })
      .then(function (result) {
        if (reqId !== activeCatalogReqId) {
          return null;
        }
        var baseList =
          appendNextPage && collectionCache[collectionKey]
            ? collectionCache[collectionKey].slice()
            : [];
        var seen = {};
        for (var b = 0; b < baseList.length; b++) {
          seen[baseList[b].id] = true;
        }
        var newlyAdded = [];
        for (var j = 0; j < result.items.length; j++) {
          var item = result.items[j];
          if (!seen[item.id]) {
            seen[item.id] = true;
            baseList.push(item);
            newlyAdded.push(item);
          }
        }
        collectionCache[collectionKey] = baseList;
        collectionMeta[collectionKey] = {
          page: result.page,
          hasNext: result.hasNext,
          total: result.total,
          lastPage: result.lastPage,
          source: result.source
        };
        state.webSource = result.source;
        state.loading = false;
        state.loadingMore = false;
        state.error = "";
        if (state.collection === collectionKey && !state.webSearchTerm) {
          renderGenreChips();
          renderDiscoverCatalog();
        }
        if (collectionKey === "airing") {
          renderLiveFeed();
        }
        if (result.source === "jikan") {
          batchHydrateArtworkFromAniList(newlyAdded, function () {
            if (state.activeDialogId && isDialogOpen()) {
              renderDialogBody(animeRegistry[state.activeDialogId]);
            }
          });
        }
        return baseList;
      })
      .catch(function () {
        if (reqId !== activeCatalogReqId) {
          return null;
        }
        state.loading = false;
        state.loadingMore = false;
        state.error =
          "Could not reach the live anime database right now. You can retry or browse the curated library.";
        if (state.collection === collectionKey && !state.webSearchTerm) {
          renderDiscoverCatalog();
        }
        return null;
      });
  }

  function runWebSearch(term, appendNextPage) {
    var cleanTerm = term.trim();
    state.query = cleanTerm;
    state.webSearchTerm = "";
    state.collection = "all";
    state.webLetter = "";
    if (els.searchInput && els.searchInput.value !== cleanTerm) {
      els.searchInput.value = cleanTerm;
    }
    renderGenreChips();
    renderLetterRail();
    loadAllAnimeCatalog({ append: Boolean(appendNextPage), force: false });
  }

  function fetchAniListMediaDetails(item) {
    if (!item || (!item.malId && !item.anilistId)) {
      return Promise.resolve(null);
    }
    var lookupKey = item.malId ? "mal:" + item.malId : "al:" + item.anilistId;
    if (anilistDetailLoaded[lookupKey]) {
      return Promise.resolve(animeRegistry[item.id] || item);
    }
    anilistDetailLoaded[lookupKey] = true;

    var vars = item.malId ? { idMal: item.malId } : { id: item.anilistId };
    var argDecl = item.malId ? "$idMal: Int" : "$id: Int";
    var argPass = item.malId ? "idMal: $idMal" : "id: $id";

    var gql =
      "query (" +
      argDecl +
      ") { Media(" +
      argPass +
      ", type: ANIME) { id idMal isAdult title { english romaji } coverImage { extraLarge large } bannerImage averageScore episodes duration format status season seasonYear source startDate { year month day } endDate { year month day } nextAiringEpisode { episode airingAt } genres description(asHtml: false) siteUrl studios(isMain: true) { nodes { name } } externalLinks { site url type } trailer { id site } relations { edges { relationType node { id idMal type isAdult title { english romaji } format status season seasonYear startDate { year } episodes averageScore siteUrl coverImage { large } } } } } }";

    return resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ query: gql, variables: vars })
      },
      "AniList season details"
    )
      .then(function (response) {
        return response.json();
      })
      .then(function (payload) {
        var media = payload && payload.data && payload.data.Media;
        if (!media || media.isAdult) {
          return null;
        }
        return normalizeAniListMedia(media);
      })
      .catch(function () {
        anilistDetailLoaded[lookupKey] = false;
        return null;
      });
  }

  function getDialogExtrasCacheKey(item) {
    if (!item) {
      return "";
    }
    if (item.malId) {
      return "mal:" + item.malId;
    }
    if (item.anilistId) {
      return "al:" + item.anilistId;
    }
    return "";
  }

  function rerenderActiveDialogPreservingScroll(targetItem) {
    if (!targetItem || state.activeDialogId !== targetItem.id || !isDialogOpen()) {
      return;
    }
    var activeEl = document.activeElement;
    if (
      activeEl &&
      els.dialogContent.contains(activeEl) &&
      (activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT")
    ) {
      return;
    }
    var dialogScroll = els.dialog ? els.dialog.scrollTop : 0;
    var panelScroll = els.dialogContent ? els.dialogContent.scrollTop : 0;
    renderDialogBody(targetItem);
    markAlreadyLoadedImages(els.dialogContent);
    if (els.dialog && typeof els.dialog.scrollTop === "number") {
      els.dialog.scrollTop = dialogScroll;
    }
    if (els.dialogContent && typeof els.dialogContent.scrollTop === "number") {
      els.dialogContent.scrollTop = panelScroll;
    }
  }

  function fetchAniListDialogExtras(item, cacheKey) {
    if (!item || (!item.malId && !item.anilistId) || !cacheKey) {
      return Promise.resolve();
    }
    var vars = item.malId ? { idMal: item.malId } : { id: item.anilistId };
    var argDecl = item.malId ? "$idMal: Int" : "$id: Int";
    var argPass = item.malId ? "idMal: $idMal" : "id: $id";
    var gql =
      "query (" +
      argDecl +
      ") { Media(" +
      argPass +
      ", type: ANIME) { characters(sort: ROLE, page: 1, perPage: 6) { edges { role node { name { full } image { medium } } voiceActors(language: JAPANESE, sort: RELEVANCE) { name { full } } } } recommendations(sort: RATING_DESC, page: 1, perPage: 6) { nodes { rating mediaRecommendation { id idMal type isAdult title { english romaji } format season seasonYear startDate { year } episodes status averageScore coverImage { large } } } } } }";

    return resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ query: gql, variables: vars })
      },
      "AniList cast and recommendations"
    )
      .then(function (response) {
        return response.json();
      })
      .then(function (payload) {
        var media = payload && payload.data && payload.data.Media;
        if (!media) {
          return;
        }
        if (!charactersCache[cacheKey] || charactersCache[cacheKey].length === 0) {
          var edges =
            media.characters && Array.isArray(media.characters.edges)
              ? media.characters.edges
              : [];
          var chars = [];
          for (var i = 0; i < edges.length && chars.length < 6; i++) {
            var edge = edges[i];
            var node = edge && edge.node;
            if (!node || !node.name || !node.name.full) {
              continue;
            }
            var vaName = "";
            if (Array.isArray(edge.voiceActors) && edge.voiceActors.length > 0 && edge.voiceActors[0].name) {
              vaName = edge.voiceActors[0].name.full || "";
            }
            chars.push({
              name: node.name.full,
              role: edge.role ? (edge.role === "MAIN" ? "Main" : "Supporting") : "",
              imageUrl: node.image ? safeHttpUrl(node.image.medium) : "",
              va: vaName
            });
          }
          charactersCache[cacheKey] = chars;
        }
        if (!recommendationsCache[cacheKey] || recommendationsCache[cacheKey].length === 0) {
          var recNodes =
            media.recommendations && Array.isArray(media.recommendations.nodes)
              ? media.recommendations.nodes
              : [];
          var recs = [];
          for (var j = 0; j < recNodes.length && recs.length < 6; j++) {
            var recNode = recNodes[j] && recNodes[j].mediaRecommendation;
            if (!recNode || recNode.type !== "ANIME" || recNode.isAdult) {
              continue;
            }
            var recTitle =
              (recNode.title && (recNode.title.english || recNode.title.romaji)) || "";
            if (!recTitle) {
              continue;
            }
            recs.push({
              malId: recNode.idMal || null,
              anilistId: recNode.id || null,
              title: recTitle,
              relation: "Similar recommendation",
              format: recNode.format ? formatAniListFormat(recNode.format) : "",
              season: formatSeasonName(recNode.season),
              year: recNode.seasonYear || (recNode.startDate && recNode.startDate.year) || null,
              episodes: recNode.episodes != null ? recNode.episodes : null,
              status: formatAniListStatus(recNode.status),
              score:
                typeof recNode.averageScore === "number" && recNode.averageScore > 0
                  ? recNode.averageScore / 10
                  : null,
              imageUrl:
                (recNode.coverImage && safeHttpUrl(recNode.coverImage.large)) || ""
            });
          }
          recommendationsCache[cacheKey] = recs;
        }
        rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
      })
      .catch(function () {
        /* Fail silently; main details remain visible */
      });
  }

  function fetchDialogExtras(item) {
    var cacheKey = getDialogExtrasCacheKey(item);
    if (!cacheKey) {
      return;
    }
    var hasChars = Boolean(charactersCache[cacheKey]);
    var hasEps = Boolean(episodesCache[cacheKey]);
    var hasRecs = Boolean(recommendationsCache[cacheKey]);
    if (hasChars && (hasEps || !item.malId) && hasRecs) {
      return;
    }
    if (extrasLoading[cacheKey]) {
      return;
    }
    extrasLoading[cacheKey] = true;

    if (!item.malId) {
      episodesCache[cacheKey] = episodesCache[cacheKey] || [];
      fetchAniListDialogExtras(item, cacheKey).then(function () {
        extrasLoading[cacheKey] = false;
        rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
      });
      return;
    }

    var charPromise = hasChars
      ? Promise.resolve()
      : new Promise(function (resolve) {
          window.setTimeout(function () {
            fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/characters")
              .then(function (payload) {
                var raw = Array.isArray(payload.data) ? payload.data : [];
                var sorted = raw.slice().sort(function (a, b) {
                  var aMain = a && a.role === "Main" ? 0 : 1;
                  var bMain = b && b.role === "Main" ? 0 : 1;
                  if (aMain !== bMain) {
                    return aMain - bMain;
                  }
                  return (b.favorites || 0) - (a.favorites || 0);
                });
                var list = [];
                for (var i = 0; i < sorted.length && list.length < 6; i++) {
                  var entry = sorted[i];
                  var ch = entry && entry.character;
                  if (!ch || !ch.name) {
                    continue;
                  }
                  var vaName = "";
                  var vas = Array.isArray(entry.voice_actors) ? entry.voice_actors : [];
                  for (var v = 0; v < vas.length; v++) {
                    if (vas[v] && vas[v].language === "Japanese" && vas[v].person) {
                      vaName = vas[v].person.name || "";
                      break;
                    }
                  }
                  if (!vaName && vas[0] && vas[0].person) {
                    vaName = vas[0].person.name || "";
                  }
                  list.push({
                    name: ch.name,
                    role: entry.role || "",
                    imageUrl:
                      (ch.images && ch.images.webp && safeHttpUrl(ch.images.webp.image_url)) ||
                      (ch.images && ch.images.jpg && safeHttpUrl(ch.images.jpg.image_url)) ||
                      "",
                    va: vaName
                  });
                }
                charactersCache[cacheKey] = list;
                rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
              })
              .catch(function () {})
              .then(resolve);
          }, 180);
        });

    var epPromise = hasEps
      ? Promise.resolve()
      : new Promise(function (resolve) {
          window.setTimeout(function () {
            fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/episodes?page=1")
              .then(function (payload) {
                var raw = Array.isArray(payload.data) ? payload.data : [];
                var eps = [];
                for (var i = 0; i < raw.length && eps.length < 8; i++) {
                  var ep = raw[i];
                  if (!ep) {
                    continue;
                  }
                  var epNum = ep.mal_id != null ? ep.mal_id : i + 1;
                  var epTitle = ep.title || ep.title_romanji || "Episode " + epNum;
                  var airedText = "";
                  if (ep.aired) {
                    var dt = new Date(ep.aired);
                    if (!Number.isNaN(dt.getTime())) {
                      airedText = dt.toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      });
                    }
                  }
                  eps.push({
                    number: epNum,
                    title: epTitle,
                    aired: airedText
                  });
                }
                episodesCache[cacheKey] = eps;
                rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
              })
              .catch(function () {
                episodesCache[cacheKey] = [];
              })
              .then(resolve);
          }, 520);
        });

    var recPromise = hasRecs
      ? Promise.resolve()
      : new Promise(function (resolve) {
          window.setTimeout(function () {
            fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/recommendations")
              .then(function (payload) {
                var raw = Array.isArray(payload.data) ? payload.data : [];
                var recs = [];
                for (var i = 0; i < raw.length && recs.length < 6; i++) {
                  var row = raw[i];
                  var ent = row && row.entry;
                  if (!ent || !ent.mal_id || !ent.title) {
                    continue;
                  }
                  var votes = typeof row.votes === "number" ? row.votes : 0;
                  recs.push({
                    malId: ent.mal_id,
                    anilistId: null,
                    title: ent.title,
                    relation: votes > 0 ? votes + " fan recs" : "Similar pick",
                    format: "",
                    season: "",
                    year: null,
                    episodes: null,
                    status: "",
                    score: null,
                    imageUrl:
                      (ent.images && ent.images.webp && safeHttpUrl(ent.images.webp.large_image_url)) ||
                      (ent.images && ent.images.jpg && safeHttpUrl(ent.images.jpg.large_image_url)) ||
                      ""
                  });
                }
                recommendationsCache[cacheKey] = recs;
                rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
              })
              .catch(function () {})
              .then(resolve);
          }, 860);
        });

    Promise.all([charPromise, epPromise, recPromise]).then(function () {
      var needFallback =
        !charactersCache[cacheKey] ||
        charactersCache[cacheKey].length === 0 ||
        !recommendationsCache[cacheKey] ||
        recommendationsCache[cacheKey].length === 0;
      if (needFallback) {
        return fetchAniListDialogExtras(item, cacheKey).then(function () {
          extrasLoading[cacheKey] = false;
          rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
        });
      }
      extrasLoading[cacheKey] = false;
      rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
    });
  }

  function hydrateDialogDetails(item) {
    if (!item || (!item.malId && !item.anilistId)) {
      return;
    }

    var tasks = [];
    var needsSeasonFetch =
      (item.malId && !detailLoaded[item.malId]) ||
      !anilistDetailLoaded[item.malId ? "mal:" + item.malId : "al:" + item.anilistId];

    if (needsSeasonFetch) {
      seasonDetailsLoading[item.id] = true;
    }

    if (item.malId && !detailLoaded[item.malId]) {
      detailLoaded[item.malId] = true;
      var jikanTask = fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/full")
        .then(function (payload) {
          if (!payload || !payload.data) {
            return;
          }
          var updated = normalizeJikanAnime(payload.data);
          rerenderActiveDialogPreservingScroll(updated);
          if (updated.id === getPickOfTheDay().id) {
            renderHero();
          }
        })
        .catch(function () {
          detailLoaded[item.malId] = false;
        });
      tasks.push(jikanTask);
    }

    var anilistTask = fetchAniListMediaDetails(item).then(function (updated) {
      if (!updated) {
        return;
      }
      rerenderActiveDialogPreservingScroll(updated);
      if (updated.id === getPickOfTheDay().id) {
        renderHero();
      }
    });
    tasks.push(anilistTask);

    if (tasks.length > 0) {
      Promise.all(tasks).then(function () {
        seasonDetailsLoading[item.id] = false;
        var latest = animeRegistry[item.id] || item;
        rerenderActiveDialogPreservingScroll(latest);
      });
    }

    if (item.malId && !picturesCache[item.malId] && !picturesLoading[item.malId]) {
      picturesLoading[item.malId] = true;
      window.setTimeout(function () {
        fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/pictures")
          .then(function (payload) {
            var rawPics = Array.isArray(payload.data) ? payload.data : [];
            var urls = [];
            for (var i = 0; i < rawPics.length; i++) {
              var pic = rawPics[i];
              var picUrl =
                (pic && pic.webp && safeHttpUrl(pic.webp.large_image_url)) ||
                (pic && pic.jpg && safeHttpUrl(pic.jpg.large_image_url)) ||
                "";
              if (picUrl && urls.indexOf(picUrl) === -1) {
                urls.push(picUrl);
              }
            }
            picturesCache[item.malId] = urls.slice(0, 8);
            picturesLoading[item.malId] = false;
            rerenderActiveDialogPreservingScroll(animeRegistry[item.id] || item);
          })
          .catch(function () {
            picturesLoading[item.malId] = false;
          });
      }, 420);
    }

    fetchDialogExtras(item);
  }

  /* Pick of the day */
  function getPickIndex() {
    var now = new Date();
    var localDateMs = Date.UTC(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    var dayNumber = Math.floor(localDateMs / MS_PER_DAY);
    var rawIndex = dayNumber + (state.heroOffset || 0);
    return ((rawIndex % ANIME.length) + ANIME.length) % ANIME.length;
  }

  function getPickOfTheDay() {
    var base = ANIME[getPickIndex()];
    return animeRegistry[base.id] || base;
  }

  function renderHero() {
    var pickIndex = getPickIndex();
    var item = getPickOfTheDay();
    var primaryService =
      item.services && item.services.length > 0
        ? item.services[0]
        : SERVICES[0];
    var watchHref = watchUrl(item.title, primaryService);
    var saved = isInWatchlist(item.id);
    var posterHtml = item.imageUrl
      ? '<img class="hero-poster" src="' +
        esc(safeHttpUrl(item.imageUrl)) +
        '" alt="' +
        esc(item.title) +
        ' poster" referrerpolicy="no-referrer" data-anime-id="' +
        esc(item.id) +
        '" />'
      : "";

    var pickLabelText =
      state.heroOffset === 0
        ? "Pick of the day"
        : "Editorial spotlight · " + (pickIndex + 1) + " of " + ANIME.length;

    var resetHeroBtn =
      state.heroOffset !== 0
        ? '<button type="button" class="hero-nav-today" data-hero-step="0">Today</button>'
        : "";

    var bannerBgHtml = item.bannerImage
      ? '<div class="hero-banner-bg" aria-hidden="true">' +
        '<img class="hero-banner-img" src="' +
        esc(safeHttpUrl(item.bannerImage)) +
        '" alt="" referrerpolicy="no-referrer" />' +
        "</div>"
      : "";

    els.heroSlot.innerHTML =
      '<article class="hero-card' +
      (item.bannerImage ? " has-banner-bg" : "") +
      '">' +
      bannerBgHtml +
      '<div class="hero-swatch" style="background-color:' +
      esc(safeHexColor(item.swatch)) +
      '">' +
      posterHtml +
      '<div class="hero-swatch-meta">' +
      "<span>" +
      esc(item.year) +
      "</span>" +
      "<span>" +
      esc(item.type) +
      "</span>" +
      "</div>" +
      '<p class="hero-swatch-title" aria-hidden="true">' +
      esc(item.title) +
      "</p>" +
      "</div>" +
      '<div class="hero-body">' +
      '<div class="hero-pick-bar">' +
      '<p class="pick-label" id="pick-heading">' +
      esc(pickLabelText) +
      "</p>" +
      '<div class="hero-nav-controls" role="group" aria-label="Browse curated picks">' +
      resetHeroBtn +
      '<button type="button" class="hero-nav-btn" data-hero-step="-1" aria-label="Previous curated pick">&#8592;</button>' +
      '<button type="button" class="hero-nav-btn" data-hero-step="1" aria-label="Next curated pick">&#8594;</button>' +
      "</div>" +
      "</div>" +
      '<h1 class="hero-title">' +
      esc(item.title) +
      "</h1>" +
      '<p class="hero-meta">' +
      esc(formatCardTimeLabel(item)) +
      " &middot; " +
      esc(item.studio) +
      " &middot; " +
      esc(formatEpisodes(item.episodes)) +
      " &middot; Score " +
      esc(formatScore(item.score)) +
      "</p>" +
      '<p class="hero-why">' +
      esc(item.why) +
      "</p>" +
      '<div class="hero-actions">' +
      '<button type="button" class="btn-primary" data-open="' +
      esc(item.id) +
      '">View details</button>' +
      '<a class="btn-secondary" href="' +
      esc(watchHref) +
      '" target="_blank" rel="noopener noreferrer">Where to watch</a>' +
      '<button type="button" class="btn-secondary" data-watchlist="' +
      esc(item.id) +
      '" aria-pressed="' +
      (saved ? "true" : "false") +
      '">' +
      (saved ? "Saved in watchlist" : "Save to watchlist") +
      "</button>" +
      '<button type="button" class="btn-secondary" data-copy-anime-link="' +
      esc(item.id) +
      '">Share</button>' +
      "</div>" +
      "</div>" +
      "</article>";

    markAlreadyLoadedImages(els.heroSlot);
    renderEditionRibbon();
  }

  function getCurrentSeasonInfo() {
    var now = new Date();
    var m = now.getMonth();
    var year = now.getFullYear();
    var season = "winter";
    var label = "Winter";
    if (m >= 3 && m <= 5) {
      season = "spring";
      label = "Spring";
    } else if (m >= 6 && m <= 8) {
      season = "summer";
      label = "Summer";
    } else if (m >= 9 && m <= 11) {
      season = "fall";
      label = "Fall";
    }
    return { season: season, label: label, year: year };
  }

  function renderEditionRibbon() {
    if (!els.editionRibbon) {
      return;
    }
    var seasonInfo = getCurrentSeasonInfo();
    var watchingCount = 0;
    for (var i = 0; i < watchlist.length; i++) {
      if (watchlist[i].watchStatus === "watching") {
        watchingCount++;
      }
    }
    var wlSub =
      watchlist.length === 0
        ? "Start tracking titles"
        : watchingCount > 0
          ? watchlist.length + " saved · " + watchingCount + " watching"
          : watchlist.length + (watchlist.length === 1 ? " title saved" : " titles saved");

    els.editionRibbon.innerHTML =
      '<button type="button" class="edition-tile" data-ribbon-action="curated">' +
      '<span class="edition-tile-kicker">Collection</span>' +
      '<span class="edition-tile-title">Curated library</span>' +
      '<span class="edition-tile-meta">' +
      esc(ANIME.length) +
      " editorial monographs</span>" +
      "</button>" +
      '<button type="button" class="edition-tile" data-ribbon-action="season">' +
      '<span class="edition-tile-kicker">Live season</span>' +
      '<span class="edition-tile-title">' +
      esc(seasonInfo.label + " " + seasonInfo.year) +
      "</span>" +
      '<span class="edition-tile-meta">Browse airing premieres</span>' +
      "</button>" +
      '<button type="button" class="edition-tile" data-ribbon-action="upcoming">' +
      '<span class="edition-tile-kicker">Coming soon</span>' +
      '<span class="edition-tile-title">Upcoming releases</span>' +
      '<span class="edition-tile-meta">New seasons &amp; adaptations</span>' +
      "</button>" +
      '<button type="button" class="edition-tile" data-ribbon-action="watchlist">' +
      '<span class="edition-tile-kicker">Personal</span>' +
      '<span class="edition-tile-title">My watchlist</span>' +
      '<span class="edition-tile-meta">' +
      esc(wlSub) +
      "</span>" +
      "</button>";
  }

  var upcomingSpotlightLoading = false;

  function loadUpcomingSpotlight() {
    if (upcomingSpotlightLoading || (collectionCache.upcoming && collectionCache.upcoming.length > 0)) {
      renderUpcomingSpotlight();
      return;
    }
    upcomingSpotlightLoading = true;
    renderUpcomingSpotlight();
    fetchJikanJson("/seasons/upcoming?sfw=true&limit=12&page=1")
      .then(function (payload) {
        var rawItems = Array.isArray(payload.data) ? payload.data : [];
        var normalized = [];
        for (var i = 0; i < rawItems.length; i++) {
          normalized.push(normalizeJikanAnime(rawItems[i]));
        }
        return {
          items: normalized,
          page: 1,
          hasNext: Boolean(payload.pagination && payload.pagination.has_next_page),
          total:
            payload.pagination && payload.pagination.items && typeof payload.pagination.items.total === "number"
              ? payload.pagination.items.total
              : normalized.length,
          lastPage:
            payload.pagination && typeof payload.pagination.last_visible_page === "number"
              ? payload.pagination.last_visible_page
              : 1,
          source: "jikan"
        };
      })
      .catch(function () {
        return fetchCatalogFromAniList({ collectionKey: "upcoming", page: 1 });
      })
      .then(function (result) {
        upcomingSpotlightLoading = false;
        if (result && Array.isArray(result.items) && result.items.length > 0) {
          if (!collectionCache.upcoming || collectionCache.upcoming.length === 0) {
            collectionCache.upcoming = result.items;
            collectionMeta.upcoming = {
              page: result.page,
              hasNext: result.hasNext,
              total: result.total,
              lastPage: result.lastPage,
              source: result.source
            };
          }
          renderUpcomingSpotlight();
          if (result.source === "jikan") {
            batchHydrateArtworkFromAniList(result.items, function () {
              renderUpcomingSpotlight();
            });
          }
        } else {
          renderUpcomingSpotlight();
        }
      })
      .catch(function () {
        upcomingSpotlightLoading = false;
        renderUpcomingSpotlight();
      });
  }

  function renderUpcomingSpotlight() {
    if (!els.upcomingSection || !els.upcomingRail) {
      return;
    }
    var mode = state.spotlightMode === "adaptations" ? "adaptations" : "upcoming";
    var modeBtns = document.querySelectorAll("[data-spotlight-mode]");
    for (var m = 0; m < modeBtns.length; m++) {
      modeBtns[m].setAttribute(
        "aria-pressed",
        modeBtns[m].getAttribute("data-spotlight-mode") === mode ? "true" : "false"
      );
    }

    if (els.upcomingCaption) {
      els.upcomingCaption.textContent =
        mode === "adaptations"
          ? "Notable manga, light novel, web novel, and game adaptations"
          : "Anticipated premieres fetched live from the web, with source adaptation notes";
    }
    if (els.upcomingViewAllBtn) {
      els.upcomingViewAllBtn.textContent =
        mode === "adaptations" ? "Browse adaptations" : "View all upcoming";
    }

    var pool = [];
    if (mode === "upcoming") {
      pool = Array.isArray(collectionCache.upcoming) ? collectionCache.upcoming.slice(0, 4) : [];
      if (pool.length === 0 && upcomingSpotlightLoading) {
        els.upcomingRail.innerHTML =
          '<div class="upcoming-empty-note">Loading live upcoming releases...</div>';
        return;
      }
      if (pool.length === 0) {
        var curatedUpcoming = [];
        for (var u = 0; u < ANIME.length; u++) {
          var reg = animeRegistry[ANIME[u].id] || ANIME[u];
          if (reg.status === "Upcoming" || reg.status === "Ongoing") {
            curatedUpcoming.push(reg);
          }
        }
        pool = curatedUpcoming.slice(0, 4);
      }
    } else {
      var seen = {};
      var sources = (Array.isArray(collectionCache.upcoming) ? collectionCache.upcoming : []).concat(
        ANIME.map(function (a) {
          return animeRegistry[a.id] || a;
        })
      );
      for (var s = 0; s < sources.length; s++) {
        var cand = sources[s];
        if (!cand || seen[cand.id]) continue;
        if (matchesSourceFilter(cand, "adaptation")) {
          seen[cand.id] = true;
          pool.push(cand);
        }
        if (pool.length >= 4) break;
      }
    }

    if (pool.length === 0) {
      els.upcomingRail.innerHTML =
        '<div class="upcoming-empty-note">No titles available right now. Use the filters below to explore the full catalog.</div>';
      return;
    }

    var html = "";
    for (var i = 0; i < pool.length; i++) {
      var item = pool[i];
      var srcLabel = formatSourceBadgeLabel(item.source);
      var metaParts = [formatCardTimeLabel(item)];
      if (item.type) metaParts.push(item.type);
      var imgHtml = item.imageUrl
        ? '<img class="upcoming-poster" src="' +
          esc(safeHttpUrl(item.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
          esc(item.id) +
          '" />'
        : "";
      html +=
        '<article class="for-you-card upcoming-card">' +
        '<button type="button" class="for-you-trigger" data-open="' +
        esc(item.id) +
        '">' +
        '<span class="for-you-media" style="background-color:' +
        esc(safeHexColor(item.swatch)) +
        '">' +
        imgHtml +
        '<span class="for-you-media-title">' +
        esc(item.title) +
        "</span>" +
        "</span>" +
        '<span class="upcoming-body">' +
        '<span class="upcoming-kicker">' +
        esc(item.status === "Upcoming" ? "Upcoming" : item.status || "Series") +
        (srcLabel ? " &middot; " + esc(srcLabel) : "") +
        "</span>" +
        '<span class="upcoming-title">' +
        esc(item.title) +
        "</span>" +
        '<span class="upcoming-meta">' +
        esc(metaParts.join(" · ")) +
        "</span>" +
        "</span>" +
        "</button>" +
        "</article>";
    }
    els.upcomingRail.innerHTML = html;
    markAlreadyLoadedImages(els.upcomingRail);
  }

  function markAlreadyLoadedImages(container) {
    if (!container) {
      return;
    }
    var imgs = container.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].complete && imgs[i].naturalWidth > 0) {
        imgs[i].classList.add("is-loaded");
      }
    }
  }

  function populateYearSelect() {
    if (!els.yearSelect) {
      return;
    }
    var currentYear = new Date().getFullYear() + 1;
    var html = '<option value="">All years</option>';
    for (var y = currentYear; y >= 1970; y--) {
      html += '<option value="' + y + '">' + y + "</option>";
    }
    els.yearSelect.innerHTML = html;
    if (state.webYear) {
      els.yearSelect.value = state.webYear;
    }
  }

  function renderForYouRecommendations() {
    if (!els.forYouSection || !els.forYouRail) {
      return;
    }
    if (watchlist.length === 0) {
      els.forYouSection.hidden = true;
      els.forYouRail.innerHTML = "";
      return;
    }

    var savedMap = {};
    var genreWeights = {};
    for (var i = 0; i < watchlist.length; i++) {
      var wEntry = watchlist[i];
      savedMap[wEntry.id] = true;
      var itemObj = animeRegistry[wEntry.id];
      var genres = itemObj && Array.isArray(itemObj.genres)
        ? itemObj.genres
        : Array.isArray(wEntry.genres)
          ? wEntry.genres
          : [];
      var weight = 2;
      if (wEntry.watchStatus === "watching" || wEntry.watchStatus === "completed") {
        weight += 1;
      }
      if (wEntry.userRating >= 8) {
        weight += 2;
      }
      for (var g = 0; g < genres.length; g++) {
        var gName = genres[g];
        if (!gName || gName === "Anime") {
          continue;
        }
        genreWeights[gName] = (genreWeights[gName] || 0) + weight;
      }
    }

    var topGenres = Object.keys(genreWeights).sort(function (a, b) {
      return genreWeights[b] - genreWeights[a];
    }).slice(0, 3);

    var scoredCandidates = [];
    var fallbackCandidates = [];
    for (var key in animeRegistry) {
      if (!Object.prototype.hasOwnProperty.call(animeRegistry, key) || savedMap[key]) {
        continue;
      }
      var cand = animeRegistry[key];
      if (!cand || !cand.title || (cand.score != null && cand.score < 6.4)) {
        continue;
      }
      var matchedGenres = [];
      var affinity = 0;
      var cGenres = Array.isArray(cand.genres) ? cand.genres : [];
      for (var cg = 0; cg < cGenres.length; cg++) {
        var gWeight = genreWeights[cGenres[cg]] || 0;
        if (gWeight > 0) {
          affinity += gWeight;
          matchedGenres.push(cGenres[cg]);
        }
      }
      var baseScore = (typeof cand.score === "number" ? cand.score : 7.0) + (cand.imageUrl ? 1.5 : 0);
      if (affinity > 0) {
        scoredCandidates.push({
          item: cand,
          rankScore: affinity * 3 + baseScore,
          reason: "Matches " + matchedGenres.slice(0, 2).join(" · ")
        });
      } else {
        fallbackCandidates.push({
          item: cand,
          rankScore: baseScore,
          reason: "Acclaimed " + (cGenres[0] || cand.type || "pick")
        });
      }
    }

    scoredCandidates.sort(function (a, b) {
      return b.rankScore - a.rankScore;
    });
    fallbackCandidates.sort(function (a, b) {
      return b.rankScore - a.rankScore;
    });

    var pool = scoredCandidates.slice(0, 24);
    if (pool.length < 4) {
      pool = pool.concat(fallbackCandidates.slice(0, 12));
    }

    if (pool.length === 0) {
      els.forYouSection.hidden = true;
      els.forYouRail.innerHTML = "";
      return;
    }

    var picks = [];
    var startOffset = (state.forYouOffset * 4) % pool.length;
    for (var p = 0; p < Math.min(4, pool.length); p++) {
      picks.push(pool[(startOffset + p) % pool.length]);
    }

    if (els.forYouCaption) {
      els.forYouCaption.textContent =
        topGenres.length > 0
          ? "Based on your saved " + topGenres.join(" · ") + " picks"
          : "Picked from acclaimed titles not yet on your list";
    }

    var html = "";
    for (var k = 0; k < picks.length; k++) {
      var pick = picks[k].item;
      var mediaImg = pick.imageUrl
        ? '<img class="for-you-poster" src="' +
          esc(safeHttpUrl(pick.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
          esc(pick.id) +
          '" />'
        : "";
      html +=
        '<article class="for-you-card">' +
        '<button type="button" class="for-you-trigger" data-open="' +
        esc(pick.id) +
        '">' +
        '<div class="for-you-media" style="background-color:' +
        esc(safeHexColor(pick.swatch)) +
        '">' +
        mediaImg +
        '<span class="for-you-media-title" aria-hidden="true">' +
        esc(pick.title) +
        "</span>" +
        "</div>" +
        '<div class="for-you-body">' +
        '<span class="for-you-reason">' +
        esc(picks[k].reason) +
        "</span>" +
        '<span class="for-you-title">' +
        esc(pick.title) +
        "</span>" +
        '<span class="for-you-meta">' +
        esc("Score " + formatScore(pick.score) + " · " + (pick.year || "TBA") + " · " + pick.type) +
        "</span>" +
        "</div>" +
        "</button>" +
        "</article>";
    }

    els.forYouRail.innerHTML = html;
    els.forYouSection.hidden = false;
    markAlreadyLoadedImages(els.forYouRail);
  }

  function pickSurpriseAnime() {
    var sourcePool = getFilteredAnime();
    var candidates = [];
    for (var i = 0; i < sourcePool.length; i++) {
      var c = sourcePool[i];
      if (!isInWatchlist(c.id) && c.id !== state.activeDialogId && (c.score == null || c.score >= 7.2)) {
        candidates.push(c);
      }
    }
    if (candidates.length === 0) {
      candidates = sourcePool.slice();
    }
    if (candidates.length === 0) {
      for (var key in animeRegistry) {
        if (Object.prototype.hasOwnProperty.call(animeRegistry, key)) {
          candidates.push(animeRegistry[key]);
        }
      }
    }
    if (candidates.length > 1) {
      var filtered = candidates.filter(function (item) {
        return item.id !== state.activeDialogId;
      });
      if (filtered.length > 0) {
        candidates = filtered;
      }
    }
    if (candidates.length >= 3) {
      var picked = candidates[Math.floor(Math.random() * candidates.length)];
      openDialog(picked.id, els.surpriseMeBtn);
      return;
    }

    if (els.surpriseMeBtn) {
      els.surpriseMeBtn.disabled = true;
    }
    fetchJikanJson("/random/anime?sfw=true")
      .then(function (payload) {
        if (els.surpriseMeBtn) {
          els.surpriseMeBtn.disabled = false;
        }
        if (payload && payload.data) {
          var normalized = normalizeJikanAnime(payload.data);
          openDialog(normalized.id, els.surpriseMeBtn);
        } else if (candidates.length > 0) {
          openDialog(candidates[0].id, els.surpriseMeBtn);
        }
      })
      .catch(function () {
        if (els.surpriseMeBtn) {
          els.surpriseMeBtn.disabled = false;
        }
        if (candidates.length > 0) {
          openDialog(candidates[0].id, els.surpriseMeBtn);
        }
      });
  }

  /* Active dataset helpers */
  function getActiveWebMeta() {
    if (state.collection === "all") {
      return webCatalogCache[buildAllAnimeCacheKey()] || null;
    }
    return collectionMeta[state.collection] || null;
  }

  function getActiveSourceList() {
    if (state.collection === "all") {
      var entry = webCatalogCache[buildAllAnimeCacheKey()];
      return entry ? entry.items : [];
    }
    return collectionCache[state.collection] || [];
  }

  function collectGenres(list) {
    if (state.collection === "all") {
      var names = ["All"];
      for (var w = 0; w < WEB_GENRES.length; w++) {
        names.push(WEB_GENRES[w].name);
      }
      return names;
    }
    var seen = {};
    var genres = [];
    for (var i = 0; i < list.length; i++) {
      var itemGenres = list[i].genres || [];
      for (var j = 0; j < itemGenres.length; j++) {
        if (!seen[itemGenres[j]]) {
          seen[itemGenres[j]] = true;
          genres.push(itemGenres[j]);
        }
      }
    }
    genres.sort(function (a, b) {
      return a.localeCompare(b);
    });
    return ["All"].concat(genres);
  }

  function renderGenreChips() {
    var genres = collectGenres(getActiveSourceList());
    if (genres.indexOf(state.genre) === -1) {
      state.genre = "All";
    }
    var html = "";
    for (var i = 0; i < genres.length; i++) {
      var genre = genres[i];
      var isSelected = genre === state.genre;
      html +=
        '<button type="button" class="genre-chip" data-genre="' +
        esc(genre) +
        '" aria-pressed="' +
        (isSelected ? "true" : "false") +
        '">' +
        esc(genre) +
        "</button>";
    }
    els.genreChips.innerHTML = html;
  }

  function syncGenreChips() {
    var chips = els.genreChips.querySelectorAll("[data-genre]");
    for (var i = 0; i < chips.length; i++) {
      var chip = chips[i];
      var isSelected = chip.getAttribute("data-genre") === state.genre;
      chip.setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
  }

  function renderLetterRail() {
    if (!els.letterRail) {
      return;
    }
    var showRail = state.collection === "all";
    els.letterRail.hidden = !showRail;
    if (!showRail) {
      return;
    }
    var html =
      '<button type="button" class="letter-btn" data-letter="" aria-pressed="' +
      (state.webLetter === "" ? "true" : "false") +
      '">All</button>';
    for (var i = 0; i < ALPHABET.length; i++) {
      var ch = ALPHABET[i];
      html +=
        '<button type="button" class="letter-btn" data-letter="' +
        esc(ch) +
        '" aria-pressed="' +
        (state.webLetter === ch ? "true" : "false") +
        '">' +
        esc(ch) +
        "</button>";
    }
    els.letterRail.innerHTML = html;
  }

  function syncLetterRail() {
    if (!els.letterRail) {
      return;
    }
    var btns = els.letterRail.querySelectorAll("[data-letter]");
    for (var i = 0; i < btns.length; i++) {
      var ch = btns[i].getAttribute("data-letter") || "";
      btns[i].setAttribute("aria-pressed", ch === state.webLetter ? "true" : "false");
    }
  }

  function syncCollectionButtons() {
    var btns = document.querySelectorAll("[data-collection]");
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute("data-collection");
      var isSelected = key === state.collection;
      btns[i].setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
    var isAllMode = state.collection === "all";
    if (els.seasonFilterWrap) {
      els.seasonFilterWrap.hidden = !isAllMode;
    }
    if (els.yearFilterWrap) {
      els.yearFilterWrap.hidden = !isAllMode;
    }
    if (els.typeFilterWrap) {
      els.typeFilterWrap.hidden = !isAllMode;
    }
    if (els.statusFilterWrap) {
      els.statusFilterWrap.hidden = !isAllMode;
    }
    if (els.sourceFilterWrap) {
      els.sourceFilterWrap.hidden = false;
    }
    if (els.letterRail) {
      els.letterRail.hidden = !isAllMode;
    }
  }

  function getFilteredAnime() {
    var list = getActiveSourceList();
    if (state.collection === "all") {
      return state.mood ? list.filter(function (item) { return matchesMoodFilter(item, state.mood); }) : list;
    }

    var q = state.query.trim().toLowerCase();
    var selectedGenre = state.genre;
    var selectedSource = state.webSourceFilter;
    var selectedMood = state.mood;

    var filtered = list.filter(function (item) {
      if (selectedMood && !matchesMoodFilter(item, selectedMood)) {
        return false;
      }
      if (selectedGenre !== "All" && item.genres.indexOf(selectedGenre) === -1) {
        return false;
      }
      if (selectedSource && !matchesSourceFilter(item, selectedSource)) {
        return false;
      }
      if (!q) {
        return true;
      }
      var haystack = (
        item.title +
        " " +
        item.studio +
        " " +
        item.genres.join(" ") +
        " " +
        item.synopsis
      ).toLowerCase();
      return haystack.indexOf(q) !== -1;
    });

    if (state.sort === "score") {
      filtered.sort(function (a, b) {
        return (b.score || 0) - (a.score || 0);
      });
    } else if (state.sort === "year-desc") {
      filtered.sort(function (a, b) {
        return (Number(b.year) || 0) - (Number(a.year) || 0);
      });
    } else if (state.sort === "title") {
      filtered.sort(function (a, b) {
        return String(a.title || "").localeCompare(String(b.title || ""));
      });
    }

    return filtered;
  }

  function buildCardHtml(item, trackingEntry, index) {
    var staggerIdx = typeof index === "number" && index >= 0 ? Math.min(index, 11) : 0;
    var saved = isInWatchlist(item.id);
    var posterHtml = item.imageUrl
      ? '<img class="card-poster" src="' +
        esc(safeHttpUrl(item.imageUrl)) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
        esc(item.id) +
        '" />'
      : "";

    var previewMetaParts = [];
    if (item.type) {
      previewMetaParts.push(item.type);
    }
    if (Array.isArray(item.genres) && item.genres.length > 0) {
      previewMetaParts.push(item.genres.slice(0, 3).join(" \u00b7 "));
    }
    var previewCopy = item.why || item.synopsis || "Open to view full details, episodes, and streaming links.";

    var previewHtml =
      '<span class="card-preview-overlay" aria-hidden="true">' +
      (previewMetaParts.length > 0
        ? '<span class="card-preview-meta">' + esc(previewMetaParts.join(" \u00b7 ")) + "</span>"
        : "") +
      '<span class="card-preview-copy">' +
      esc(previewCopy) +
      "</span>" +
      '<span class="card-preview-cue">Preview details</span>' +
      "</span>";

    var quickSaveLabel = saved
      ? "Remove " + item.title + " from watchlist"
      : "Save " + item.title + " to watchlist";

    var quickSaveHtml =
      '<button type="button" class="card-quick-save" data-watchlist="' +
      esc(item.id) +
      '" data-watchlist-variant="icon" aria-pressed="' +
      (saved ? "true" : "false") +
      '" aria-label="' +
      esc(quickSaveLabel) +
      '" title="' +
      esc(saved ? "Saved in watchlist" : "Quick save") +
      '">' +
      '<svg class="card-save-icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"></path>' +
      "</svg>" +
      "</button>";

    var trackingHtml = "";
    var inlineTrackerHtml = "";
    if (trackingEntry) {
      var ratingText =
        trackingEntry.userRating > 0 ? "Rated " + trackingEntry.userRating + "/10" : "";
      if (ratingText || trackingEntry.notes) {
        trackingHtml =
          '<span class="card-tracking-meta">' +
          '<span class="card-tracking-accent">' +
          esc(ratingText || "Notes saved") +
          "</span>" +
          (trackingEntry.notes && ratingText ? "<span>Has notes</span>" : "") +
          "</span>";
      }

      var totalEps = item.episodes && item.episodes > 0 ? item.episodes : null;
      var pct = totalEps
        ? Math.min(100, Math.round((trackingEntry.episodesWatched / totalEps) * 100))
        : trackingEntry.watchStatus === "completed"
          ? 100
          : 0;
      var epDisplay = totalEps
        ? trackingEntry.episodesWatched + "/" + totalEps
        : trackingEntry.episodesWatched + " ep";

      inlineTrackerHtml =
        '<div class="card-inline-tracker">' +
        '<div class="card-progress-bar" aria-hidden="true">' +
        '<div class="card-progress-fill" style="width:' +
        esc(pct) +
        '%"></div>' +
        "</div>" +
        '<div class="card-inline-row">' +
        '<select class="card-inline-status" data-card-status="' +
        esc(item.id) +
        '" aria-label="Watch status for ' +
        esc(item.title) +
        '">' +
        '<option value="plan"' + (trackingEntry.watchStatus === "plan" ? " selected" : "") + ">Plan</option>" +
        '<option value="watching"' + (trackingEntry.watchStatus === "watching" ? " selected" : "") + ">Watching</option>" +
        '<option value="completed"' + (trackingEntry.watchStatus === "completed" ? " selected" : "") + ">Completed</option>" +
        '<option value="dropped"' + (trackingEntry.watchStatus === "dropped" ? " selected" : "") + ">Dropped</option>" +
        "</select>" +
        '<div class="card-inline-stepper">' +
        '<button type="button" class="card-inline-step-btn" data-card-ep-step="-1" data-card-anime-id="' +
        esc(item.id) +
        '" aria-label="Decrease episodes watched for ' +
        esc(item.title) +
        '">&minus;</button>' +
        '<span class="card-inline-ep">' +
        esc(epDisplay) +
        "</span>" +
        '<button type="button" class="card-inline-step-btn" data-card-ep-step="1" data-card-anime-id="' +
        esc(item.id) +
        '" aria-label="Increase episodes watched for ' +
        esc(item.title) +
        '">+1</button>' +
        "</div>" +
        "</div>" +
        "</div>";
    }

    var inCompare = Array.isArray(state.compareIds) && state.compareIds.indexOf(item.id) !== -1;
    var quickCompareHtml =
      '<button type="button" class="card-quick-compare" data-compare-toggle="' +
      esc(item.id) +
      '" aria-pressed="' +
      (inCompare ? "true" : "false") +
      '" aria-label="' +
      esc((inCompare ? "Remove " : "Compare ") + item.title) +
      '" title="' +
      esc(inCompare ? "In compare tray" : "Add to compare") +
      '">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M16 3h5v5"></path><path d="M8 3H3v5"></path>' +
      '<path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3"></path>' +
      '<path d="m15 9 6-6"></path>' +
      "</svg>" +
      "</button>";

    var wlBadgeEntry = !trackingEntry ? getWatchlistEntry(item.id) : null;
    var statusDotHtml = "";
    if (wlBadgeEntry) {
      var stKey = wlBadgeEntry.watchStatus || "plan";
      var stLabel =
        stKey === "watching"
          ? "Watching"
          : stKey === "completed"
            ? "Completed"
            : stKey === "dropped"
              ? "Dropped"
              : "Saved";
      statusDotHtml =
        '<span class="card-status-dot is-' +
        esc(stKey) +
        '" aria-hidden="true">' +
        esc(stLabel) +
        "</span>";
    }

    var scoreNum = typeof item.score === "number" ? item.score : 0;
    var scoreTierClass =
      scoreNum >= 9
        ? " is-masterpiece"
        : scoreNum >= 8.5
          ? " is-acclaimed"
          : "";

    return (
      '<article class="anime-card card-stagger-' +
      staggerIdx +
      '">' +
      quickSaveHtml +
      quickCompareHtml +
      statusDotHtml +
      '<button type="button" class="card-trigger" data-open="' +
      esc(item.id) +
      '">' +
      '<span class="card-swatch" style="background-color:' +
      esc(safeHexColor(item.swatch)) +
      '">' +
      posterHtml +
      '<span class="card-swatch-year">' +
      esc(item.year) +
      "</span>" +
      '<span class="card-swatch-title" aria-hidden="true">' +
      esc(item.title) +
      "</span>" +
      previewHtml +
      "</span>" +
      '<span class="card-body">' +
      '<span class="card-top-meta">' +
      "<span>" +
      esc(formatCardTimeLabel(item)) +
      " &middot; " +
      esc(formatEpisodes(item.episodes)) +
      "</span>" +
      '<span class="card-score' +
      scoreTierClass +
      '">' +
      esc(formatScore(item.score)) +
      "</span>" +
      "</span>" +
      '<span class="card-title">' +
      esc(item.title) +
      "</span>" +
      '<span class="card-submeta">' +
      esc(item.studio) +
      " &middot; " +
      (item.status === "Upcoming"
        ? '<span class="card-status-upcoming">Upcoming</span>'
        : esc(item.status)) +
      (formatSourceBadgeLabel(item.source)
        ? " &middot; " + esc(formatSourceBadgeLabel(item.source))
        : "") +
      "</span>" +
      trackingHtml +
      '<span class="card-synopsis">' +
      esc(item.synopsis) +
      "</span>" +
      '<span class="card-services">' +
      esc(item.services.join(" \u00b7 ")) +
      "</span>" +
      "</span>" +
      "</button>" +
      inlineTrackerHtml +
      "</article>"
    );
  }

  function renderSkeletons(count) {
    var html = "";
    for (var i = 0; i < count; i++) {
      html +=
        '<div class="skeleton-card" aria-hidden="true">' +
        '<div class="skeleton-media"></div>' +
        '<div class="skeleton-body">' +
        '<div class="skeleton-line skeleton-line-short"></div>' +
        '<div class="skeleton-line skeleton-line-title"></div>' +
        '<div class="skeleton-line"></div>' +
        '<div class="skeleton-line"></div>' +
        "</div>" +
        "</div>";
    }
    return html;
  }

  function renderStatusBanner() {
    if (state.error) {
      els.statusBanner.innerHTML =
        "<span>" +
        esc(state.error) +
        "</span>" +
        '<div class="status-banner-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-action="retry-web">Retry</button>' +
        '<button type="button" class="btn-secondary btn-compact" data-action="back-curated">Curated catalog</button>' +
        "</div>";
      els.statusBanner.hidden = false;
      return;
    }

    if (
      state.collection === "all" &&
      (state.query.trim() ||
        state.genre !== "All" ||
        state.webSeason ||
        state.webYear ||
        state.webType ||
        state.webStatus ||
        state.webSourceFilter ||
        state.webLetter)
    ) {
      var activeParts = [];
      if (state.query.trim()) activeParts.push('Search "' + state.query.trim() + '"');
      if (state.webLetter) activeParts.push('Starting with "' + state.webLetter + '"');
      if (state.webSeason) activeParts.push(formatSeasonName(state.webSeason));
      if (state.webYear) activeParts.push(state.webYear);
      if (state.genre !== "All") activeParts.push(state.genre);
      if (state.webType) activeParts.push(state.webType.toUpperCase());
      if (state.webStatus) activeParts.push(state.webStatus);
      if (state.webSourceFilter) {
        activeParts.push(SOURCE_FILTER_LABELS[state.webSourceFilter] || state.webSourceFilter);
      }

      els.statusBanner.innerHTML =
        "<span>Filtering full web database: " +
        esc(activeParts.join(" · ")) +
        "</span>" +
        '<div class="status-banner-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-action="clear-web-search">Clear filters</button>' +
        "</div>";
      els.statusBanner.hidden = false;
      return;
    }

    els.statusBanner.hidden = true;
    els.statusBanner.innerHTML = "";
  }

  function syncViewModeButtons() {
    var btns = document.querySelectorAll("[data-view-mode]");
    for (var i = 0; i < btns.length; i++) {
      var mode = btns[i].getAttribute("data-view-mode");
      btns[i].setAttribute("aria-pressed", mode === state.viewMode ? "true" : "false");
    }
    if (els.animeGrid) {
      els.animeGrid.classList.toggle("is-index-view", state.viewMode === "index");
    }
  }

  function buildIndexRowHtml(item, index) {
    var staggerIdx = typeof index === "number" && index >= 0 ? Math.min(index, 11) : 0;
    var saved = isInWatchlist(item.id);
    var thumbHtml = item.imageUrl
      ? '<img class="index-row-img" src="' +
        esc(safeHttpUrl(item.imageUrl)) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
        esc(item.id) +
        '" />'
      : "";
    var saveLabel = saved
      ? "Remove " + item.title + " from watchlist"
      : "Save " + item.title + " to watchlist";

    return (
      '<article class="index-row card-stagger-in" style="--stagger-index:' +
      staggerIdx +
      '">' +
      '<button type="button" class="index-row-main" data-open="' +
      esc(item.id) +
      '">' +
      '<span class="index-row-thumb" style="background-color:' +
      esc(safeHexColor(item.swatch)) +
      '">' +
      thumbHtml +
      "</span>" +
      '<span class="index-row-title-col">' +
      '<span class="index-row-title">' +
      esc(item.title) +
      "</span>" +
      '<span class="index-row-studio">' +
      esc(item.studio || "Studio TBA") +
      (item.status === "Upcoming" ? " · Upcoming" : "") +
      (formatSourceBadgeLabel(item.source) ? " · " + esc(formatSourceBadgeLabel(item.source)) : "") +
      "</span>" +
      "</span>" +
      '<span class="index-row-year">' +
      esc(formatCardTimeLabel(item)) +
      "</span>" +
      '<span class="index-row-format">' +
      esc((item.type || "TV") + " · " + formatEpisodes(item.episodes)) +
      "</span>" +
      '<span class="index-row-score">' +
      esc(formatScore(item.score)) +
      "</span>" +
      "</button>" +
      '<button type="button" class="index-row-save" data-watchlist="' +
      esc(item.id) +
      '" aria-pressed="' +
      (saved ? "true" : "false") +
      '" aria-label="' +
      esc(saveLabel) +
      '">' +
      (saved ? "Saved" : "Save") +
      "</button>" +
      "</article>"
    );
  }

  function renderDiscoverCatalog() {
    syncCollectionButtons();
    syncViewModeButtons();

    var meta = COLLECTION_META[state.collection] || COLLECTION_META.all;
    els.catalogHeading.textContent = meta.heading;
    var activeWebMeta = getActiveWebMeta();
    if (state.collection === "all" && activeWebMeta && activeWebMeta.source === "anilist") {
      els.sourceCaption.textContent =
        "Complete live web catalog via AniList — search, filter, and browse every series, film, OVA, and ONA";
    } else {
      els.sourceCaption.textContent = meta.caption;
    }

    renderStatusBanner();

    if (state.loading) {
      els.resultCount.textContent = "Loading from web...";
      els.emptyState.hidden = true;
      els.animeGrid.hidden = false;
      els.animeGrid.setAttribute("aria-busy", "true");
      els.animeGrid.innerHTML = renderSkeletons(8);
      if (els.loadMoreWrap) {
        els.loadMoreWrap.hidden = true;
      }
      return;
    }

    els.animeGrid.setAttribute("aria-busy", "false");

    var sourceList = getActiveSourceList();
    var items = getFilteredAnime();

    if (sourceList.length === 0 && state.error) {
      els.resultCount.textContent = "0 titles";
      els.animeGrid.innerHTML = "";
      els.animeGrid.hidden = true;
      els.emptyState.hidden = true;
      if (els.loadMoreWrap) {
        els.loadMoreWrap.hidden = true;
      }
      return;
    }

    var totalAvailable =
      activeWebMeta && typeof activeWebMeta.total === "number" && activeWebMeta.total > items.length
        ? activeWebMeta.total
        : sourceList.length;

    var countText = "";
    if (state.collection === "curated") {
      countText =
        items.length === sourceList.length
          ? items.length.toLocaleString() + (items.length === 1 ? " title" : " titles")
          : "Showing " + items.length.toLocaleString() + " of " + sourceList.length.toLocaleString() + " titles";
    } else if (totalAvailable > items.length) {
      countText =
        "Showing " +
        items.length.toLocaleString() +
        " of " +
        totalAvailable.toLocaleString() +
        " titles";
    } else {
      countText = items.length.toLocaleString() + (items.length === 1 ? " title" : " titles");
    }
    els.resultCount.textContent = countText;

    if (items.length === 0) {
      els.animeGrid.innerHTML = "";
      els.animeGrid.hidden = true;
      els.emptyState.hidden = false;
      if (els.loadMoreWrap) {
        els.loadMoreWrap.hidden = true;
      }

      var hasLocalQuery = state.collection !== "all" && state.query.trim().length > 0;
      els.emptyWebSearch.hidden = !hasLocalQuery;
      if (hasLocalQuery) {
        els.emptyTitle.textContent = "No matches in this collection";
        els.emptyCopy.textContent =
          'No titles matched "' +
          state.query.trim() +
          '" here. Search all anime across the web database instead.';
      } else {
        els.emptyTitle.textContent = "No matching titles";
        els.emptyCopy.textContent =
          "Try a different title, format, letter, or reset your active filters.";
      }
      return;
    }

    els.emptyState.hidden = true;
    els.animeGrid.hidden = false;

    var html = "";
    for (var i = 0; i < items.length; i++) {
      html += state.viewMode === "index" ? buildIndexRowHtml(items[i], i) : buildCardHtml(items[i], null, i);
    }
    els.animeGrid.innerHTML = html;
    markAlreadyLoadedImages(els.animeGrid);

    if (els.loadMoreWrap && els.loadMoreBtn) {
      var isPaginatedWeb = state.collection !== "curated" && Boolean(activeWebMeta);
      var currentPage = activeWebMeta && activeWebMeta.page ? activeWebMeta.page : 1;
      var lastPage = activeWebMeta && activeWebMeta.lastPage ? activeWebMeta.lastPage : currentPage;
      var hasNext = Boolean(activeWebMeta && activeWebMeta.hasNext);
      var canPaginate =
        isPaginatedWeb &&
        (hasNext || currentPage > 1) &&
        (state.collection === "all" || (state.genre === "All" && !state.query.trim()));

      els.loadMoreWrap.hidden = !canPaginate;
      els.loadMoreBtn.hidden = !hasNext;
      els.loadMoreBtn.disabled = state.loadingMore;
      els.loadMoreBtn.textContent = state.loadingMore
        ? "Loading more titles..."
        : "Load more titles";

      if (els.paginationControls && els.prevPageBtn && els.nextPageBtn && els.paginationStatus) {
        els.paginationControls.hidden = !canPaginate;
        els.prevPageBtn.disabled = state.loadingMore || currentPage <= 1;
        els.nextPageBtn.disabled = state.loadingMore || !hasNext;
        els.paginationStatus.textContent =
          lastPage > 1
            ? "Page " + currentPage.toLocaleString() + " of " + lastPage.toLocaleString()
            : "Page " + currentPage.toLocaleString();
      }
    }
  }

  /* Daily feed rendering */
  function buildFeedThumbHtml(anime) {
    var imgHtml = anime.imageUrl
      ? '<img class="feed-thumb-img" src="' +
        esc(safeHttpUrl(anime.imageUrl)) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
        esc(anime.id) +
        '" />'
      : "";
    return (
      '<button type="button" class="feed-thumb" data-open="' +
      esc(anime.id) +
      '" style="background-color:' +
      esc(safeHexColor(anime.swatch)) +
      '" aria-label="View ' +
      esc(anime.title) +
      ' details">' +
      imgHtml +
      "</button>"
    );
  }

  function renderEditorialFeed() {
    var sorted = FEED.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    });

    var html = "";
    for (var i = 0; i < sorted.length; i++) {
      var entry = sorted[i];
      var anime = animeRegistry[entry.animeId];
      if (!anime) {
        continue;
      }

      html +=
        '<li class="feed-item">' +
        '<time class="feed-date" datetime="' +
        esc(entry.date) +
        '">' +
        esc(formatFeedDate(entry.date)) +
        "</time>" +
        '<div class="feed-entry">' +
        buildFeedThumbHtml(anime) +
        '<div class="feed-content">' +
        '<div class="feed-title-row">' +
        '<button type="button" class="feed-title-btn" data-open="' +
        esc(anime.id) +
        '">' +
        esc(anime.title) +
        "</button>" +
        '<span class="feed-meta">' +
        esc(anime.year) +
        " &middot; " +
        esc(anime.studio) +
        "</span>" +
        "</div>" +
        '<p class="feed-text">' +
        esc(entry.text) +
        "</p>" +
        "</div>" +
        "</div>" +
        "</li>";
    }

    els.feedList.innerHTML = html;
    markAlreadyLoadedImages(els.feedList);
  }

  /* Local timezone, schedule timings, and live countdown helpers */
  function pad2(num) {
    return num < 10 ? "0" + num : String(num);
  }

  function renderTimezoneLabel() {
    if (!els.timezoneLabel) {
      return;
    }
    var tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {}
    els.timezoneLabel.textContent = tz ? "Local times (" + tz + ")" : "Local browser times";
  }

  function getLocalDayKey(timestampMs) {
    var d = new Date(timestampMs);
    return (
      d.getFullYear() +
      "-" +
      pad2(d.getMonth() + 1) +
      "-" +
      pad2(d.getDate())
    );
  }

  function formatScheduleDayLabel(dayKey) {
    var date = parseLocalDate(dayKey);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diffDays = Math.round((date.getTime() - today.getTime()) / MS_PER_DAY);

    if (diffDays === 0) {
      return "Today";
    }
    if (diffDays === 1) {
      return "Tomorrow";
    }
    if (diffDays === -1) {
      return "Yesterday";
    }
    return date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
  }

  function formatLocalClock(timestampMs) {
    var date = new Date(timestampMs);
    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function getCountdownParts(diffMs) {
    var totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    return {
      days: days,
      hours: hours,
      minutes: minutes,
      seconds: seconds
    };
  }

  function formatCompactCountdown(airingAtMs, nowMs) {
    var diffMs = airingAtMs - nowMs;
    if (diffMs <= 0) {
      var elapsedMin = Math.floor(Math.abs(diffMs) / 60000);
      if (elapsedMin < 1) {
        return { text: "Airing now", aired: true };
      }
      if (elapsedMin < 60) {
        return { text: "Aired " + elapsedMin + "m ago", aired: true };
      }
      var elapsedHrs = Math.floor(elapsedMin / 60);
      var remMins = elapsedMin % 60;
      return {
        text:
          remMins > 0
            ? "Aired " + elapsedHrs + "h " + remMins + "m ago"
            : "Aired " + elapsedHrs + "h ago",
        aired: true
      };
    }

    var parts = getCountdownParts(diffMs);
    if (parts.days > 0) {
      return {
        text:
          "In " +
          parts.days +
          "d " +
          pad2(parts.hours) +
          "h " +
          pad2(parts.minutes) +
          "m",
        aired: false
      };
    }
    return {
      text:
        "In " +
        pad2(parts.hours) +
        "h " +
        pad2(parts.minutes) +
        "m " +
        pad2(parts.seconds) +
        "s",
      aired: false
    };
  }

  function normalizeAniListMedia(media) {
    var malId = media.idMal || null;
    var existing = null;
    if (malId) {
      for (var key in animeRegistry) {
        if (
          Object.prototype.hasOwnProperty.call(animeRegistry, key) &&
          animeRegistry[key].malId === malId
        ) {
          existing = animeRegistry[key];
          break;
        }
      }
    }

    var id = existing ? existing.id : malId ? "mal-" + malId : "al-" + media.id;
    var title =
      (media.title && (media.title.english || media.title.romaji)) || "Untitled";
    var studio =
      media.studios &&
      media.studios.nodes &&
      media.studios.nodes.length > 0
        ? media.studios.nodes
            .map(function (s) {
              return s.name;
            })
            .join(", ")
        : existing
          ? existing.studio
          : "Studio TBA";

    var imageUrl =
      (media.coverImage && safeHttpUrl(media.coverImage.extraLarge)) ||
      (media.coverImage && safeHttpUrl(media.coverImage.large)) ||
      (existing ? existing.imageUrl || "" : "");
    var bannerImage =
      safeHttpUrl(media.bannerImage) ||
      (existing ? existing.bannerImage || "" : "");

    var cleanDesc = media.description
      ? String(media.description)
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      : existing
        ? existing.synopsis
        : "Currently airing seasonal series.";

    var streamingLinks = [];
    if (Array.isArray(media.externalLinks)) {
      for (var i = 0; i < media.externalLinks.length; i++) {
        var link = media.externalLinks[i];
        var safeUrl = safeHttpUrl(link && link.url);
        if (link && link.type === "STREAMING" && link.site && safeUrl) {
          streamingLinks.push({ name: link.site, url: safeUrl });
        }
      }
    }
    if (streamingLinks.length === 0 && existing && existing.streamingLinks) {
      streamingLinks = existing.streamingLinks;
    }

    var services =
      streamingLinks.length > 0
        ? streamingLinks.map(function (s) {
            return s.name;
          })
        : existing
          ? existing.services.slice()
          : ["Crunchyroll", "Netflix"];

    var trailerUrl = "";
    var trailerYoutubeId =
      existing ? extractYouTubeId(existing.trailerYoutubeId || existing.trailerUrl) : "";
    if (media.trailer && media.trailer.site === "youtube" && media.trailer.id) {
      var nextYtId = extractYouTubeId(media.trailer.id);
      if (nextYtId) {
        trailerYoutubeId = nextYtId;
        trailerUrl = "https://www.youtube.com/watch?v=" + encodeURIComponent(nextYtId);
      }
    }

    var score =
      typeof media.averageScore === "number" && media.averageScore > 0
        ? media.averageScore / 10
        : existing
          ? existing.score
          : null;

    var seasonName = formatSeasonName(media.season) || (existing ? existing.season || "" : "");
    var resolvedYear =
      media.seasonYear ||
      (media.startDate && media.startDate.year) ||
      (existing ? existing.year : "TBA");
    var airedString =
      formatAniListDateRange(media.startDate, media.endDate) ||
      (existing ? existing.aired || "" : "");
    var resolvedFormat = media.format
      ? formatAniListFormat(media.format)
      : existing
        ? existing.type
        : "TV";
    var durationString =
      formatDurationMinutes(media.duration, resolvedFormat) ||
      (existing ? existing.duration || "" : "");
    var sourceString =
      formatAniListSource(media.source) ||
      (existing ? existing.source || "" : "");
    var resolvedStatus =
      formatAniListStatus(media.status) ||
      (existing ? existing.status : "Finished");
    var nextAiring =
      media.nextAiringEpisode && media.nextAiringEpisode.airingAt
        ? {
            episode: media.nextAiringEpisode.episode,
            airingAt: media.nextAiringEpisode.airingAt
          }
        : existing
          ? existing.nextAiring || null
          : null;
    var anilistSeasons = extractAniListRelations(media.relations);
    var mergedSeasons = mergeRelatedSeasons(
      existing && existing.seasons ? existing.seasons : [],
      anilistSeasons
    );
    var anilistAdaptations = extractAniListAdaptations(media.relations);
    var mergedAdaptations = mergeAdaptations(
      existing && existing.adaptations ? existing.adaptations : [],
      anilistAdaptations
    );

    var normalized = {
      id: id,
      malId: malId,
      anilistId: media.id || (existing ? existing.anilistId || null : null),
      title: existing ? existing.title : title,
      year: resolvedYear,
      season: seasonName,
      aired: airedString,
      duration: durationString,
      source: sourceString,
      type: resolvedFormat,
      episodes: media.episodes != null ? media.episodes : existing ? existing.episodes : null,
      status: resolvedStatus,
      score: score,
      studio: studio,
      genres:
        Array.isArray(media.genres) && media.genres.length > 0
          ? media.genres.slice(0, 5)
          : existing
            ? existing.genres.slice()
            : ["Anime"],
      swatch: existing ? existing.swatch : pickSwatchForId(media.id),
      imageUrl: imageUrl,
      bannerImage: bannerImage,
      synopsis: existing ? existing.synopsis : cleanDesc,
      why: existing
        ? existing.why
        : seasonName && resolvedYear && resolvedYear !== "TBA"
          ? seasonName + " " + resolvedYear + " " + resolvedFormat + " release from " + studio + "."
          : "Listed in the live AniList web catalog. Open details for synopsis, artwork, and streaming links.",
      services: services,
      streamingLinks: streamingLinks,
      trailerUrl: trailerUrl || (existing ? existing.trailerUrl || "" : ""),
      trailerYoutubeId: trailerYoutubeId,
      malUrl:
        (existing ? existing.malUrl || "" : "") ||
        (malId ? "https://myanimelist.net/anime/" + malId : safeHttpUrl(media.siteUrl)),
      broadcast: existing ? existing.broadcast || "" : "",
      nextAiring: nextAiring,
      seasons: mergedSeasons,
      adaptations: mergedAdaptations,
      rank: existing ? existing.rank || null : null
    };

    animeRegistry[id] = normalized;
    return normalized;
  }

  function buildFallbackSchedule() {
    var now = new Date();
    var nowMs = now.getTime();
    var entries = [];
    var fallbackList =
      typeof SCHEDULE_FALLBACK !== "undefined" && Array.isArray(SCHEDULE_FALLBACK)
        ? SCHEDULE_FALLBACK
        : [];

    for (var i = 0; i < fallbackList.length; i++) {
      var slot = fallbackList[i];
      var anime = animeRegistry[slot.animeId];
      if (!anime) {
        continue;
      }

      var candidate = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          slot.hourUtc,
          slot.minuteUtc,
          0
        )
      );
      var deltaDays = (slot.dayOfWeek - candidate.getUTCDay() + 7) % 7;
      candidate.setUTCDate(candidate.getUTCDate() + deltaDays);
      if (candidate.getTime() <= nowMs - 2 * 3600000) {
        candidate.setUTCDate(candidate.getUTCDate() + 7);
      }

      entries.push({
        animeId: anime.id,
        episode: slot.episode,
        airingAtMs: candidate.getTime(),
        service: slot.service || (anime.services && anime.services[0]) || SERVICES[0]
      });
    }

    entries.sort(function (a, b) {
      return a.airingAtMs - b.airingAtMs;
    });

    return entries;
  }

  function renderNextAiringSpotlight() {
    if (!els.nextAiringSlot) {
      return;
    }

    if (state.liveFeedLoading && !airingSchedule) {
      els.nextAiringSlot.innerHTML = "";
      return;
    }

    var list = airingSchedule || [];
    var nowMs = Date.now();
    var nextItem = null;
    var nextIsWatchlist = false;
    for (var w = 0; w < list.length; w++) {
      if (list[w].airingAtMs > nowMs && isInWatchlist(list[w].animeId)) {
        nextItem = list[w];
        nextIsWatchlist = true;
        break;
      }
    }
    if (!nextItem) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].airingAtMs > nowMs) {
          nextItem = list[i];
          break;
        }
      }
    }

    if (!nextItem) {
      state.spotlightAiringAtMs = null;
      els.nextAiringSlot.innerHTML = "";
      return;
    }

    var anime = animeRegistry[nextItem.animeId];
    if (!anime) {
      state.spotlightAiringAtMs = null;
      els.nextAiringSlot.innerHTML = "";
      return;
    }

    state.spotlightAiringAtMs = nextItem.airingAtMs;
    var parts = getCountdownParts(nextItem.airingAtMs - nowMs);
    var dayLabel = formatScheduleDayLabel(getLocalDayKey(nextItem.airingAtMs));
    var clockLabel = formatLocalClock(nextItem.airingAtMs);
    var primaryService =
      nextItem.service ||
      (anime.services && anime.services[0]) ||
      SERVICES[0];
    var watchHref = watchUrl(anime.title, primaryService);
    var posterHtml = anime.imageUrl
      ? '<img class="next-airing-poster" src="' +
        esc(safeHttpUrl(anime.imageUrl)) +
        '" alt="' +
        esc(anime.title) +
        ' poster" referrerpolicy="no-referrer" data-anime-id="' +
        esc(anime.id) +
        '" />'
      : "";

    els.nextAiringSlot.innerHTML =
      '<article class="next-airing-card">' +
      '<div class="next-airing-media" style="background-color:' +
      esc(safeHexColor(anime.swatch)) +
      '">' +
      posterHtml +
      '<p class="next-airing-fallback" aria-hidden="true">' +
      esc(anime.title) +
      "</p>" +
      "</div>" +
      '<div class="next-airing-body">' +
      '<p class="next-airing-label" id="next-airing-heading">' +
      (nextIsWatchlist ? "Your next watchlist episode" : "Next episode countdown") +
      "</p>" +
      '<h2 class="next-airing-title">' +
      esc(anime.title) +
      "</h2>" +
      '<p class="next-airing-meta">Episode ' +
      esc(nextItem.episode) +
      " &middot; " +
      esc(dayLabel) +
      " at " +
      esc(clockLabel) +
      " &middot; " +
      esc(anime.studio) +
      "</p>" +
      '<div class="countdown-grid" aria-label="Time until episode airs">' +
      '<div class="countdown-unit">' +
      '<span class="countdown-value" id="cd-days">' +
      esc(pad2(parts.days)) +
      "</span>" +
      '<span class="countdown-label">Days</span>' +
      "</div>" +
      '<div class="countdown-unit">' +
      '<span class="countdown-value" id="cd-hours">' +
      esc(pad2(parts.hours)) +
      "</span>" +
      '<span class="countdown-label">Hours</span>' +
      "</div>" +
      '<div class="countdown-unit">' +
      '<span class="countdown-value" id="cd-mins">' +
      esc(pad2(parts.minutes)) +
      "</span>" +
      '<span class="countdown-label">Minutes</span>' +
      "</div>" +
      '<div class="countdown-unit">' +
      '<span class="countdown-value" id="cd-secs">' +
      esc(pad2(parts.seconds)) +
      "</span>" +
      '<span class="countdown-label">Seconds</span>' +
      "</div>" +
      "</div>" +
      '<div class="next-airing-actions">' +
      '<button type="button" class="btn-primary btn-compact" data-open="' +
      esc(anime.id) +
      '">View details</button>' +
      (function () {
        var spotWl = nextIsWatchlist ? getWatchlistEntry(anime.id) : null;
        if (spotWl && typeof nextItem.episode === "number" && nextItem.episode > 0 && spotWl.episodesWatched < nextItem.episode) {
          return (
            '<button type="button" class="btn-secondary btn-compact" data-feed-mark-ep="' +
            esc(anime.id) +
            '" data-feed-ep-num="' +
            esc(nextItem.episode) +
            '">Mark Ep ' +
            esc(nextItem.episode) +
            " watched</button>"
          );
        }
        return "";
      })() +
      '<a class="btn-secondary btn-compact" href="' +
      esc(watchHref) +
      '" target="_blank" rel="noopener noreferrer">Where to watch</a>' +
      "</div>" +
      "</div>" +
      "</article>";

    markAlreadyLoadedImages(els.nextAiringSlot);
  }

  function collectScheduleDayKeys() {
    var list = airingSchedule || [];
    var seen = {};
    var keys = [];
    for (var i = 0; i < list.length; i++) {
      var key = getLocalDayKey(list[i].airingAtMs);
      if (!seen[key]) {
        seen[key] = true;
        keys.push(key);
      }
    }
    return keys;
  }

  function renderScheduleDayFilters() {
    if (!els.scheduleDayFilters) {
      return;
    }

    var dayKeys = collectScheduleDayKeys();
    if (state.scheduleDay !== "all" && dayKeys.indexOf(state.scheduleDay) === -1) {
      state.scheduleDay = "all";
    }

    var html =
      '<button type="button" class="genre-chip" data-schedule-day="all" aria-pressed="' +
      (state.scheduleDay === "all" ? "true" : "false") +
      '">All days</button>';

    for (var i = 0; i < dayKeys.length; i++) {
      var key = dayKeys[i];
      html +=
        '<button type="button" class="genre-chip" data-schedule-day="' +
        esc(key) +
        '" aria-pressed="' +
        (state.scheduleDay === key ? "true" : "false") +
        '">' +
        esc(formatScheduleDayLabel(key)) +
        "</button>";
    }

    els.scheduleDayFilters.innerHTML = html;
  }

  function syncScheduleDayChips() {
    if (!els.scheduleDayFilters) {
      return;
    }
    var chips = els.scheduleDayFilters.querySelectorAll("[data-schedule-day]");
    for (var i = 0; i < chips.length; i++) {
      var key = chips[i].getAttribute("data-schedule-day");
      chips[i].setAttribute(
        "aria-pressed",
        key === state.scheduleDay ? "true" : "false"
      );
    }
  }

  function syncScheduleWatchlistBtn() {
    if (!els.scheduleWatchlistOnlyBtn) {
      return;
    }
    if (watchlist.length === 0) {
      state.scheduleWatchlistOnly = false;
      els.scheduleWatchlistOnlyBtn.hidden = true;
      return;
    }
    var list = airingSchedule || [];
    var matches = 0;
    for (var i = 0; i < list.length; i++) {
      if (isInWatchlist(list[i].animeId)) {
        matches++;
      }
    }
    els.scheduleWatchlistOnlyBtn.hidden = false;
    els.scheduleWatchlistOnlyBtn.setAttribute(
      "aria-pressed",
      state.scheduleWatchlistOnly ? "true" : "false"
    );
    els.scheduleWatchlistOnlyBtn.textContent =
      matches > 0 ? "My watchlist (" + matches + ")" : "My watchlist only";
  }

  function renderLiveFeed() {
    renderTimezoneLabel();
    syncScheduleWatchlistBtn();

    if (state.liveFeedLoading && !airingSchedule) {
      els.nextAiringSlot.innerHTML = "";
      els.scheduleDayFilters.innerHTML = "";
      els.liveFeedList.innerHTML =
        '<li class="feed-item">' +
        '<span class="feed-date">Loading</span>' +
        '<div class="feed-content"><p class="feed-text">Collecting live episode timings and countdowns from AniList...</p></div>' +
        "</li>";
      return;
    }

    renderNextAiringSpotlight();
    renderScheduleDayFilters();

    if (els.scheduleCaption) {
      els.scheduleCaption.textContent = state.scheduleUsingFallback
        ? "Weekly seasonal broadcast timings converted to your local timezone"
        : "Live upcoming episodes from AniList converted to your local timezone";
    }

    renderScheduleList();
  }

  function renderScheduleList() {
    syncScheduleWatchlistBtn();
    var list = airingSchedule || [];
    var filtered = list.filter(function (entry) {
      if (state.scheduleWatchlistOnly && !isInWatchlist(entry.animeId)) {
        return false;
      }
      if (state.scheduleDay === "all") {
        return true;
      }
      return getLocalDayKey(entry.airingAtMs) === state.scheduleDay;
    });

    if (filtered.length === 0) {
      var emptyMsg = state.scheduleWatchlistOnly
        ? "None of your saved watchlist titles have upcoming episodes in this window. Turn off My watchlist only to view all broadcasts."
        : "No scheduled episodes for this day. Select All days or refresh the schedule.";
      els.liveFeedList.innerHTML =
        '<li class="feed-item">' +
        '<span class="feed-date">Schedule</span>' +
        '<div class="feed-content"><p class="feed-text">' +
        esc(emptyMsg) +
        "</p></div>" +
        "</li>";
      return;
    }

    var nowMs = Date.now();
    var html = "";
    var limit = Math.min(filtered.length, 24);
    for (var i = 0; i < limit; i++) {
      var entry = filtered[i];
      var anime = animeRegistry[entry.animeId];
      if (!anime) {
        continue;
      }

      var wlEntry = getWatchlistEntry(anime.id);
      var savedInWatchlist = wlEntry !== null;
      var dayKey = getLocalDayKey(entry.airingAtMs);
      var dayLabel = formatScheduleDayLabel(dayKey);
      var clockLabel = formatLocalClock(entry.airingAtMs);
      var countdown = formatCompactCountdown(entry.airingAtMs, nowMs);
      var summary =
        anime.synopsis.length > 165
          ? anime.synopsis.slice(0, 162).trim() + "..."
          : anime.synopsis;

      var watchlistNoteHtml = "";
      var feedActionsHtml = "";
      if (savedInWatchlist) {
        var epProgressText =
          wlEntry.episodesWatched > 0
            ? "In your watchlist · Ep " + wlEntry.episodesWatched + " watched"
            : "In your watchlist";
        watchlistNoteHtml = '<span class="feed-watchlist-note">' + esc(epProgressText) + "</span>";
        if (typeof entry.episode === "number" && entry.episode > 0 && wlEntry.episodesWatched < entry.episode) {
          feedActionsHtml =
            '<div class="feed-item-actions">' +
            '<button type="button" class="btn-secondary btn-compact" data-feed-mark-ep="' +
            esc(anime.id) +
            '" data-feed-ep-num="' +
            esc(entry.episode) +
            '">Mark Ep ' +
            esc(entry.episode) +
            " watched</button>" +
            "</div>";
        }
      } else {
        feedActionsHtml =
          '<div class="feed-item-actions">' +
          '<button type="button" class="btn-secondary btn-compact feed-quick-save" data-watchlist="' +
          esc(anime.id) +
          '" aria-pressed="false">Save to watchlist</button>' +
          "</div>";
      }

      html +=
        '<li class="feed-item">' +
        '<div class="schedule-time-col">' +
        '<span class="schedule-clock">' +
        esc(clockLabel) +
        "</span>" +
        '<span class="schedule-day-label">' +
        esc(dayLabel) +
        "</span>" +
        '<span class="countdown-readout' +
        (countdown.aired ? " is-aired" : "") +
        '" data-countdown-at="' +
        esc(entry.airingAtMs) +
        '">' +
        esc(countdown.text) +
        "</span>" +
        "</div>" +
        '<div class="feed-entry">' +
        buildFeedThumbHtml(anime) +
        '<div class="feed-content">' +
        '<div class="feed-title-row">' +
        '<button type="button" class="feed-title-btn" data-open="' +
        esc(anime.id) +
        '">' +
        esc(anime.title) +
        "</button>" +
        '<span class="feed-episode-label">Episode ' +
        esc(entry.episode) +
        "</span>" +
        watchlistNoteHtml +
        '<span class="feed-meta">' +
        esc(anime.studio) +
        " &middot; Score " +
        esc(formatScore(anime.score)) +
        "</span>" +
        "</div>" +
        '<p class="feed-text">' +
        esc(summary) +
        "</p>" +
        feedActionsHtml +
        "</div>" +
        "</div>" +
        "</li>";
    }

    els.liveFeedList.innerHTML = html;
    markAlreadyLoadedImages(els.liveFeedList);
  }

  function tickCountdowns() {
    if (state.tab !== "feed") {
      return;
    }

    var nowMs = Date.now();

    if (state.spotlightAiringAtMs) {
      var diff = state.spotlightAiringAtMs - nowMs;
      if (diff <= 0) {
        renderNextAiringSpotlight();
      } else {
        var parts = getCountdownParts(diff);
        var dEl = document.getElementById("cd-days");
        var hEl = document.getElementById("cd-hours");
        var mEl = document.getElementById("cd-mins");
        var sEl = document.getElementById("cd-secs");
        if (dEl) {
          dEl.textContent = pad2(parts.days);
        }
        if (hEl) {
          hEl.textContent = pad2(parts.hours);
        }
        if (mEl) {
          mEl.textContent = pad2(parts.minutes);
        }
        if (sEl) {
          sEl.textContent = pad2(parts.seconds);
        }
      }
    }

    var nodes = els.liveFeedList.querySelectorAll("[data-countdown-at]");
    for (var i = 0; i < nodes.length; i++) {
      var targetMs = Number(nodes[i].getAttribute("data-countdown-at"));
      if (!isNaN(targetMs)) {
        var next = formatCompactCountdown(targetMs, nowMs);
        nodes[i].textContent = next.text;
        if (next.aired) {
          nodes[i].classList.add("is-aired");
        } else {
          nodes[i].classList.remove("is-aired");
        }
      }
    }
  }

  function startCountdownTicker() {
    if (countdownTimerId !== null) {
      return;
    }
    countdownTimerId = window.setInterval(tickCountdowns, 1000);
  }

  function stopCountdownTicker() {
    if (countdownTimerId !== null) {
      window.clearInterval(countdownTimerId);
      countdownTimerId = null;
    }
  }

  function ensureLiveFeedLoaded(force) {
    if (!force && airingSchedule && airingSchedule.length > 0) {
      renderLiveFeed();
      startCountdownTicker();
      return;
    }

    state.liveFeedLoading = true;
    state.liveFeedError = "";
    renderLiveFeed();

    var nowSec = Math.floor(Date.now() / 1000);
    var startSec = nowSec - 4 * 3600;
    var endSec = nowSec + 7 * 86400;

    var query =
      "query ($start: Int, $end: Int) { Page(page: 1, perPage: 30) { airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) { id episode airingAt media { id idMal isAdult title { english romaji } coverImage { extraLarge large } bannerImage averageScore episodes duration format status season seasonYear source startDate { year month day } endDate { year month day } genres description(asHtml: false) siteUrl studios(isMain: true) { nodes { name } } externalLinks { site url type } trailer { id site } } } } }";

    resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          query: query,
          variables: { start: startSec, end: endSec }
        })
      },
      "AniList schedule"
    )
      .then(function (response) {
        return response.json();
      })
      .then(function (payload) {
        var rawSchedules =
          payload &&
          payload.data &&
          payload.data.Page &&
          Array.isArray(payload.data.Page.airingSchedules)
            ? payload.data.Page.airingSchedules
            : [];

        var entries = [];
        for (var i = 0; i < rawSchedules.length; i++) {
          var row = rawSchedules[i];
          if (!row || !row.media || row.media.isAdult) {
            continue;
          }
          var anime = normalizeAniListMedia(row.media);
          entries.push({
            animeId: anime.id,
            episode: row.episode,
            airingAtMs: row.airingAt * 1000,
            service: (anime.services && anime.services[0]) || SERVICES[0]
          });
        }

        if (entries.length > 0) {
          airingSchedule = entries;
          state.scheduleUsingFallback = false;
        } else {
          airingSchedule = buildFallbackSchedule();
          state.scheduleUsingFallback = true;
        }

        state.liveFeedLoading = false;
        renderLiveFeed();
        startCountdownTicker();
      })
      .catch(function () {
        airingSchedule = buildFallbackSchedule();
        state.scheduleUsingFallback = true;
        state.liveFeedLoading = false;
        renderLiveFeed();
        startCountdownTicker();
      });
  }

  /* Watchlist rendering */
  function renderWatchlistStatusFilters() {
    if (!els.watchlistStatusFilters) {
      return;
    }
    if (watchlist.length === 0) {
      els.watchlistStatusFilters.hidden = true;
      els.watchlistStatusFilters.innerHTML = "";
      return;
    }
    els.watchlistStatusFilters.hidden = false;
    var statuses = ["all", "watching", "plan", "completed", "dropped"];
    var html = "";
    for (var i = 0; i < statuses.length; i++) {
      var st = statuses[i];
      var count = 0;
      for (var j = 0; j < watchlist.length; j++) {
        if (st === "all" || watchlist[j].watchStatus === st) {
          count++;
        }
      }
      html +=
        '<button type="button" class="genre-chip" data-watchlist-status="' +
        esc(st) +
        '" aria-pressed="' +
        (state.watchlistStatus === st ? "true" : "false") +
        '">' +
        esc(WATCH_STATUS_LABELS[st]) +
        " (" +
        esc(count) +
        ")</button>";
    }
    els.watchlistStatusFilters.innerHTML = html;
  }

  function syncWatchlistStatusChips() {
    if (!els.watchlistStatusFilters) {
      return;
    }
    var chips = els.watchlistStatusFilters.querySelectorAll("[data-watchlist-status]");
    for (var i = 0; i < chips.length; i++) {
      var st = chips[i].getAttribute("data-watchlist-status");
      chips[i].setAttribute(
        "aria-pressed",
        st === state.watchlistStatus ? "true" : "false"
      );
    }
  }

  function getEntryProgressRatio(entry) {
    var total = entry.episodes && entry.episodes > 0 ? entry.episodes : 0;
    if (total > 0) {
      return Math.min(1, (entry.episodesWatched || 0) / total);
    }
    if (entry.watchStatus === "completed") {
      return 1;
    }
    return entry.episodesWatched > 0 ? 0.15 : 0;
  }

  function renderWatchlistGrid() {
    var hasItems = watchlist.length > 0;
    if (els.watchlistExportCsvBtn) {
      els.watchlistExportCsvBtn.hidden = !hasItems;
    }
    if (els.watchlistExportBtn) {
      els.watchlistExportBtn.hidden = !hasItems;
    }
    if (els.watchlistControls) {
      els.watchlistControls.hidden = !hasItems;
    }

    var q = (state.watchlistQuery || "").trim().toLowerCase();
    var hasActiveFilter = state.watchlistStatus !== "all" || Boolean(state.activeShelf) || q.length > 0;

    renderShelvesBar();

    var filtered = watchlist.filter(function (entry) {
      if (state.watchlistStatus !== "all" && entry.watchStatus !== state.watchlistStatus) {
        return false;
      }
      if (state.activeShelf && !isAnimeInShelf(entry.id, state.activeShelf)) {
        return false;
      }
      if (!q) {
        return true;
      }
      var reg = animeRegistry[entry.id] || entry;
      var haystack = (
        (reg.title || entry.title || "") +
        " " +
        (reg.studio || entry.studio || "") +
        " " +
        ((reg.genres || entry.genres || []).join(" ")) +
        " " +
        (entry.notes || "")
      ).toLowerCase();
      return haystack.indexOf(q) !== -1;
    });

    if (state.watchlistSort === "priority") {
      var order = { watching: 0, plan: 1, completed: 2, dropped: 3 };
      filtered = filtered.slice().sort(function (a, b) {
        var oa = order[a.watchStatus] != null ? order[a.watchStatus] : 4;
        var ob = order[b.watchStatus] != null ? order[b.watchStatus] : 4;
        if (oa !== ob) {
          return oa - ob;
        }
        return (b.episodesWatched || 0) - (a.episodesWatched || 0);
      });
    } else if (state.watchlistSort === "user-rating") {
      filtered = filtered.slice().sort(function (a, b) {
        if ((b.userRating || 0) !== (a.userRating || 0)) {
          return (b.userRating || 0) - (a.userRating || 0);
        }
        return (b.score || 0) - (a.score || 0);
      });
    } else if (state.watchlistSort === "score") {
      filtered = filtered.slice().sort(function (a, b) {
        var ra = (animeRegistry[a.id] && animeRegistry[a.id].score) || a.score || 0;
        var rb = (animeRegistry[b.id] && animeRegistry[b.id].score) || b.score || 0;
        return rb - ra;
      });
    } else if (state.watchlistSort === "progress") {
      filtered = filtered.slice().sort(function (a, b) {
        var diff = getEntryProgressRatio(b) - getEntryProgressRatio(a);
        if (Math.abs(diff) > 0.001) {
          return diff;
        }
        return (b.episodesWatched || 0) - (a.episodesWatched || 0);
      });
    } else if (state.watchlistSort === "title") {
      filtered = filtered.slice().sort(function (a, b) {
        return String(a.title || "").localeCompare(String(b.title || ""));
      });
    }

    if (!hasItems) {
      els.watchlistGrid.innerHTML = "";
      els.watchlistGrid.hidden = true;
      els.watchlistEmpty.hidden = false;
      if (els.watchlistClearFilters) {
        els.watchlistClearFilters.hidden = true;
      }
      if (els.watchlistEmptyTitle) {
        els.watchlistEmptyTitle.textContent = "Your watchlist is empty";
      }
      if (els.watchlistEmptyCopy) {
        els.watchlistEmptyCopy.textContent =
          "Open any title and choose Save to watchlist to track episodes, personal ratings, and notes.";
      }
      return;
    }

    if (filtered.length === 0) {
      els.watchlistGrid.innerHTML = "";
      els.watchlistGrid.hidden = true;
      els.watchlistEmpty.hidden = false;
      if (els.watchlistClearFilters) {
        els.watchlistClearFilters.hidden = !hasActiveFilter;
      }
      if (els.watchlistEmptyTitle) {
        els.watchlistEmptyTitle.textContent = q
          ? "No matching saved titles"
          : "No titles in this status";
      }
      if (els.watchlistEmptyCopy) {
        els.watchlistEmptyCopy.textContent = q
          ? 'No watchlist entries matched "' + state.watchlistQuery.trim() + '".'
          : "Switch back to All saved or update a title's watch status.";
      }
      return;
    }

    els.watchlistEmpty.hidden = true;
    els.watchlistGrid.hidden = false;
    if (els.watchlistClearFilters) {
      els.watchlistClearFilters.hidden = true;
    }

    var html = "";
    for (var i = 0; i < filtered.length; i++) {
      var entry = filtered[i];
      var item = animeRegistry[entry.id] || entry;
      html += buildCardHtml(item, entry, i);
    }
    els.watchlistGrid.innerHTML = html;
    markAlreadyLoadedImages(els.watchlistGrid);
  }

  function renderWatchlistTaste(completedCount) {
    if (!els.watchlistTaste) {
      return;
    }
    if (watchlist.length === 0) {
      els.watchlistTaste.hidden = true;
      els.watchlistTaste.innerHTML = "";
      return;
    }

    var genreCounts = {};
    var studioCounts = {};
    var decadeCounts = {};
    var scoreBuckets = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var totalRated = 0;

    for (var i = 0; i < watchlist.length; i++) {
      var entry = watchlist[i];
      var reg = animeRegistry[entry.id] || entry;
      var genres = Array.isArray(reg.genres) ? reg.genres : [];
      for (var g = 0; g < genres.length; g++) {
        var name = genres[g];
        if (!name || name === "Anime") {
          continue;
        }
        genreCounts[name] = (genreCounts[name] || 0) + 1;
      }
      var studio = String(reg.studio || entry.studio || "").trim();
      if (studio && studio !== "TBA" && studio !== "Unknown Studio") {
        studioCounts[studio] = (studioCounts[studio] || 0) + 1;
      }
      var yr = Number(reg.year || entry.year || 0);
      if (yr >= 1960 && yr <= 2035) {
        var dec = Math.floor(yr / 10) * 10 + "s";
        decadeCounts[dec] = (decadeCounts[dec] || 0) + 1;
      }
      var rating = Math.round(Number(entry.userRating || 0));
      if (rating >= 1 && rating <= 10) {
        scoreBuckets[rating - 1]++;
        totalRated++;
      }
    }

    var topGenres = Object.keys(genreCounts)
      .sort(function (a, b) {
        return genreCounts[b] - genreCounts[a];
      })
      .slice(0, 5);
    var maxGenreCount = topGenres.length > 0 ? genreCounts[topGenres[0]] : 1;

    var topStudio = Object.keys(studioCounts).sort(function (a, b) {
      return studioCounts[b] - studioCounts[a];
    })[0] || "";
    var topDecade = Object.keys(decadeCounts).sort(function (a, b) {
      return decadeCounts[b] - decadeCounts[a];
    })[0] || "";

    var completionPct = Math.round((completedCount / watchlist.length) * 100);
    var archetype = "Curated Explorer";
    if (completionPct >= 65 && watchlist.length >= 4) {
      archetype = "Completionist Curator";
    } else if (topDecade && parseInt(topDecade, 10) <= 2000) {
      archetype = "Classic Archivist";
    } else if (topGenres[0] === "Psychological" || topGenres[0] === "Mystery" || topGenres[0] === "Drama") {
      archetype = "Storytelling Connoisseur";
    } else if (topGenres[0] === "Slice of Life" || topGenres[0] === "Fantasy") {
      archetype = "Atmospheric Wanderer";
    } else if (topGenres[0] === "Action" || topGenres[0] === "Adventure") {
      archetype = "Epic Adventurer";
    } else if (topGenres[0] === "Sci-Fi" || topGenres[0] === "Mecha") {
      archetype = "Speculative Futurist";
    }

    var pillsHtml =
      '<span class="taste-pill">Completion: ' + esc(completionPct) + "% (" + esc(completedCount) + "/" + esc(watchlist.length) + ")</span>";
    if (topStudio) {
      pillsHtml += '<span class="taste-pill">Top studio: ' + esc(topStudio) + "</span>";
    }
    if (topDecade) {
      pillsHtml += '<span class="taste-pill">Favorite era: ' + esc(topDecade) + "</span>";
    }

    var genreBarsHtml = "";
    if (topGenres.length > 0) {
      for (var t = 0; t < topGenres.length; t++) {
        var gName = topGenres[t];
        var gCount = genreCounts[gName];
        var gPct = Math.max(8, Math.round((gCount / maxGenreCount) * 100));
        genreBarsHtml +=
          '<button type="button" class="taste-genre-row" data-taste-genre="' +
          esc(gName) +
          '" title="Filter Discover by ' +
          esc(gName) +
          '">' +
          '<span class="taste-genre-name">' + esc(gName) + "</span>" +
          '<span class="taste-bar-track" aria-hidden="true">' +
          '<span class="taste-bar-fill" style="width:' + esc(gPct) + '%"></span>' +
          "</span>" +
          '<span class="taste-genre-count">' + esc(gCount) + "</span>" +
          "</button>";
      }
    } else {
      genreBarsHtml = '<p class="taste-empty-note">Save titles with genre tags to map your affinity profile.</p>';
    }

    var maxBucket = 0;
    for (var b = 0; b < 10; b++) {
      if (scoreBuckets[b] > maxBucket) maxBucket = scoreBuckets[b];
    }

    var scoreChartHtml = "";
    if (totalRated > 0) {
      scoreChartHtml = '<div class="taste-score-chart" role="img" aria-label="Distribution of your personal ratings from 1 to 10">';
      for (var s = 0; s < 10; s++) {
        var cnt = scoreBuckets[s];
        var hPct = cnt > 0 ? Math.max(14, Math.round((cnt / maxBucket) * 100)) : 5;
        var isPeak = cnt > 0 && cnt === maxBucket;
        scoreChartHtml +=
          '<div class="taste-score-col" title="' +
          esc((s + 1) + "/10: " + cnt + (cnt === 1 ? " title" : " titles")) +
          '">' +
          '<div class="taste-score-bar-wrap">' +
          '<div class="taste-score-bar' +
          (cnt > 0 ? " has-value" : "") +
          (isPeak ? " is-peak" : "") +
          '" style="height:' + esc(hPct) + '%"></div>' +
          "</div>" +
          '<span class="taste-score-label">' + esc(s + 1) + "</span>" +
          "</div>";
      }
      scoreChartHtml += "</div>";
    } else {
      scoreChartHtml = '<p class="taste-empty-note">Rate titles inside any detail dialog to visualize your personal score curve.</p>';
    }

    els.watchlistTaste.innerHTML =
      '<div class="taste-studio-head">' +
      '<div class="taste-archetype-wrap">' +
      '<span class="taste-kicker">Taste profile</span>' +
      '<span class="taste-archetype">' + esc(archetype) + "</span>" +
      "</div>" +
      '<div class="taste-summary-pills">' + pillsHtml + "</div>" +
      "</div>" +
      '<div class="taste-studio-grid">' +
      '<div><h3 class="taste-panel-title">Top genres (click to explore)</h3><div class="taste-genre-bars">' +
      genreBarsHtml +
      "</div></div>" +
      '<div><h3 class="taste-panel-title">Your rating distribution</h3>' +
      scoreChartHtml +
      "</div>" +
      "</div>";
    els.watchlistTaste.hidden = false;
  }

  function renderWatchlistStats() {
    if (!els.watchlistStats) {
      return;
    }
    if (watchlist.length === 0) {
      els.watchlistStats.hidden = true;
      els.watchlistStats.innerHTML = "";
      renderWatchlistTaste(0);
      return;
    }

    var watchingCount = 0;
    var completedCount = 0;
    var planCount = 0;
    var droppedCount = 0;
    var totalEps = 0;
    var totalMinutes = 0;
    var ratedSum = 0;
    var ratedCount = 0;

    for (var i = 0; i < watchlist.length; i++) {
      var entry = watchlist[i];
      var reg = animeRegistry[entry.id] || entry;
      if (entry.watchStatus === "watching") {
        watchingCount++;
      } else if (entry.watchStatus === "completed") {
        completedCount++;
      } else if (entry.watchStatus === "dropped") {
        droppedCount++;
      } else {
        planCount++;
      }
      var eps = typeof entry.episodesWatched === "number" ? entry.episodesWatched : 0;
      totalEps += eps;
      totalMinutes += eps * parseDurationMinutes(reg.duration || entry.duration, reg.type || entry.type);
      if (typeof entry.userRating === "number" && entry.userRating > 0) {
        ratedSum += entry.userRating;
        ratedCount++;
      }
    }

    var hoursVal = totalMinutes / 60;
    var hoursText =
      hoursVal >= 10
        ? Math.round(hoursVal).toLocaleString() + " hr"
        : hoursVal > 0
          ? hoursVal.toFixed(1) + " hr"
          : "0 hr";
    var meanText =
      ratedCount > 0 ? (ratedSum / ratedCount).toFixed(1) + " / 10" : "Unrated";

    els.watchlistStats.innerHTML =
      '<div class="watchlist-stat-item">' +
      '<span class="watchlist-stat-value">' + esc(watchlist.length.toLocaleString()) + "</span>" +
      '<span class="watchlist-stat-label">Titles saved</span>' +
      "</div>" +
      '<div class="watchlist-stat-item">' +
      '<span class="watchlist-stat-value">' + esc(watchingCount.toLocaleString()) + "</span>" +
      '<span class="watchlist-stat-label">Watching now</span>' +
      "</div>" +
      '<div class="watchlist-stat-item">' +
      '<span class="watchlist-stat-value">' + esc(totalEps.toLocaleString()) + "</span>" +
      '<span class="watchlist-stat-label">Episodes watched</span>' +
      "</div>" +
      '<div class="watchlist-stat-item">' +
      '<span class="watchlist-stat-value">' + esc(hoursText) + "</span>" +
      '<span class="watchlist-stat-label">Est. watch time</span>' +
      "</div>" +
      '<div class="watchlist-stat-item">' +
      '<span class="watchlist-stat-value">' + esc(meanText) + "</span>" +
      '<span class="watchlist-stat-label">Mean score</span>' +
      "</div>";
    els.watchlistStats.hidden = false;
    renderWatchlistBreakdown({
      watching: watchingCount,
      completed: completedCount,
      plan: planCount,
      dropped: droppedCount,
      total: watchlist.length
    });
    renderWatchlistTaste(completedCount);
    renderContinueWatching();
  }

  function renderWatchlistBreakdown(counts) {
    if (!els.watchlistBreakdown) {
      return;
    }
    if (!counts || counts.total <= 0) {
      els.watchlistBreakdown.hidden = true;
      els.watchlistBreakdown.innerHTML = "";
      return;
    }
    var segments = [
      { key: "watching", label: "Watching", count: counts.watching },
      { key: "completed", label: "Completed", count: counts.completed },
      { key: "plan", label: "Plan to watch", count: counts.plan },
      { key: "dropped", label: "Dropped", count: counts.dropped }
    ];
    var barHtml = "";
    var legendHtml = "";
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (seg.count <= 0) {
        continue;
      }
      var pct = Math.max(2, (seg.count / counts.total) * 100);
      var pctLabel = Math.round((seg.count / counts.total) * 100);
      barHtml +=
        '<span class="breakdown-seg breakdown-seg-' +
        esc(seg.key) +
        '" style="width:' +
        esc(pct.toFixed(2)) +
        '%" title="' +
        esc(seg.label + ": " + seg.count + " (" + pctLabel + "%)") +
        '"></span>';
      legendHtml +=
        '<span class="breakdown-legend-item">' +
        '<span class="breakdown-swatch breakdown-seg-' +
        esc(seg.key) +
        '" aria-hidden="true"></span>' +
        '<span class="breakdown-legend-label">' +
        esc(seg.label) +
        "</span>" +
        '<span class="breakdown-legend-value">' +
        esc(seg.count) +
        " (" +
        esc(pctLabel) +
        "%)</span>" +
        "</span>";
    }
    els.watchlistBreakdown.innerHTML =
      '<div class="breakdown-bar" role="img" aria-label="Watchlist status distribution">' +
      barHtml +
      "</div>" +
      '<div class="breakdown-legend">' +
      legendHtml +
      "</div>";
    els.watchlistBreakdown.hidden = false;
  }

  function renderContinueWatching() {
    if (!els.continueWatchingSection || !els.continueWatchingRail) {
      return;
    }
    var active = watchlist
      .filter(function (entry) {
        return entry.watchStatus === "watching";
      })
      .slice(0, 3);

    if (active.length === 0) {
      els.continueWatchingSection.hidden = true;
      els.continueWatchingRail.innerHTML = "";
      return;
    }

    var html = "";
    for (var i = 0; i < active.length; i++) {
      var entry = active[i];
      var item = animeRegistry[entry.id] || entry;
      var totalEps = item.episodes && item.episodes > 0 ? item.episodes : 0;
      var nextEp = (entry.episodesWatched || 0) + 1;
      var pct = totalEps > 0 ? Math.min(100, Math.round(((entry.episodesWatched || 0) / totalEps) * 100)) : 0;
      var nextLabel = totalEps > 0 ? "Up next: Ep " + Math.min(nextEp, totalEps) + " of " + totalEps : "Up next: Ep " + nextEp;
      var imgHtml = item.imageUrl
        ? '<img class="cw-poster" src="' +
          esc(safeHttpUrl(item.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" data-anime-id="' +
          esc(item.id) +
          '" />'
        : "";
      html +=
        '<article class="cw-card">' +
        '<button type="button" class="cw-media" data-open="' +
        esc(item.id) +
        '" style="background-color:' +
        esc(safeHexColor(item.swatch)) +
        '" aria-label="Open ' +
        esc(item.title) +
        '">' +
        imgHtml +
        "</button>" +
        '<div class="cw-body">' +
        '<button type="button" class="cw-title" data-open="' +
        esc(item.id) +
        '">' +
        esc(item.title) +
        "</button>" +
        '<p class="cw-meta">' +
        esc(nextLabel) +
        "</p>" +
        '<div class="cw-progress-bar" aria-hidden="true">' +
        '<span class="cw-progress-fill" style="width:' +
        esc(pct) +
        '%"></span>' +
        "</div>" +
        '<button type="button" class="btn-secondary btn-compact cw-step-btn" data-cw-mark-ep="' +
        esc(item.id) +
        '">+1 Ep watched</button>' +
        "</div>" +
        "</article>";
    }

    els.continueWatchingRail.innerHTML = html;
    els.continueWatchingSection.hidden = false;
    markAlreadyLoadedImages(els.continueWatchingRail);
  }

  function renderWatchlist() {
    syncWatchlistBadge();
    renderAccountBanner();
    renderWatchlistStats();
    if (watchlist.length === 0) {
      if (els.watchlistBreakdown) {
        els.watchlistBreakdown.hidden = true;
        els.watchlistBreakdown.innerHTML = "";
      }
      if (els.continueWatchingSection) {
        els.continueWatchingSection.hidden = true;
      }
    }
    renderWatchlistNotice();
    renderWatchlistStatusFilters();
    renderWatchlistGrid();
    syncAllWatchlistButtons();
    renderEditionRibbon();
  }

  /* Detail dialog */
  function isDialogOpen() {
    return supportsNativeDialog
      ? els.dialog.open
      : els.dialog.hasAttribute("open");
  }

  function collectDialogPosters(item) {
    var list = [];
    if (item.imageUrl) {
      list.push(item.imageUrl);
    }
    var extra = item.malId ? picturesCache[item.malId] : null;
    if (Array.isArray(extra)) {
      for (var i = 0; i < extra.length; i++) {
        if (extra[i] && list.indexOf(extra[i]) === -1) {
          list.push(extra[i]);
        }
      }
    }
    return list;
  }

  function buildTrailerEmbedHtml(item) {
    if (!item || !item.trailerYoutubeId || state.trailerOpenId !== item.id) {
      return "";
    }
    var ytId = extractYouTubeId(item.trailerYoutubeId);
    if (!ytId) {
      return "";
    }
    var embedUrl =
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(ytId) +
      "?rel=0";
    return (
      '<div class="dialog-trailer-wrap">' +
      '<iframe class="dialog-trailer-frame" src="' +
      esc(embedUrl) +
      '" title="' +
      esc(item.title) +
      ' official trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>' +
      "</div>"
    );
  }

  function buildCastHtml(item) {
    var cacheKey = getDialogExtrasCacheKey(item);
    if (!cacheKey) {
      return "";
    }
    var chars = charactersCache[cacheKey];
    if (!chars || chars.length === 0) {
      return "";
    }
    var rowsHtml = "";
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var thumbImg = ch.imageUrl
        ? '<img class="dialog-cast-img" src="' +
          esc(safeHttpUrl(ch.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
        : "";
      var subParts = [];
      if (ch.role) subParts.push(ch.role);
      if (ch.va) subParts.push("CV: " + ch.va);
      rowsHtml +=
        '<li class="dialog-cast-row">' +
        '<span class="dialog-cast-thumb">' +
        thumbImg +
        "</span>" +
        '<span class="dialog-cast-copy">' +
        '<span class="dialog-cast-name">' +
        esc(ch.name) +
        "</span>" +
        (subParts.length > 0
          ? '<span class="dialog-cast-meta">' + esc(subParts.join(" · ")) + "</span>"
          : "") +
        "</span>" +
        "</li>";
    }
    return (
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Characters &amp; voice cast</h3>' +
      '<ul class="dialog-cast-grid">' +
      rowsHtml +
      "</ul>" +
      "</section>"
    );
  }

  function buildEpisodesHtml(item) {
    var cacheKey = getDialogExtrasCacheKey(item);
    if (!cacheKey) {
      return "";
    }
    var eps = episodesCache[cacheKey];
    if (!eps || eps.length === 0) {
      return "";
    }
    var wlEntry = getWatchlistEntry(item.id);
    var watchedCount = wlEntry && typeof wlEntry.episodesWatched === "number" ? wlEntry.episodesWatched : 0;
    var rowsHtml = "";
    for (var i = 0; i < eps.length; i++) {
      var ep = eps[i];
      var epNum = Number(ep.number) || i + 1;
      var isWatched = wlEntry !== null && watchedCount >= epNum;
      var actionBtn = wlEntry
        ? '<button type="button" class="dialog-ep-mark' +
          (isWatched ? " is-watched" : "") +
          '" data-dialog-mark-ep="' +
          esc(epNum) +
          '" data-dialog-anime-id="' +
          esc(item.id) +
          '" aria-pressed="' +
          (isWatched ? "true" : "false") +
          '">' +
          (isWatched ? "Watched" : "Mark") +
          "</button>"
        : "";
      rowsHtml +=
        '<li class="dialog-ep-row' +
        (isWatched ? " is-watched" : "") +
        '">' +
        '<span class="dialog-ep-main">' +
        '<span class="dialog-ep-num">Ep ' +
        esc(ep.number) +
        "</span>" +
        '<span class="dialog-ep-title">' +
        esc(ep.title) +
        "</span>" +
        "</span>" +
        '<span class="dialog-ep-aside">' +
        (ep.aired
          ? '<span class="dialog-ep-date">' + esc(ep.aired) + "</span>"
          : "") +
        actionBtn +
        "</span>" +
        "</li>";
    }
    return (
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Episodes</h3>' +
      '<ul class="dialog-ep-list">' +
      rowsHtml +
      "</ul>" +
      "</section>"
    );
  }

  function buildSimilarHtml(item) {
    var cacheKey = getDialogExtrasCacheKey(item);
    if (!cacheKey) {
      return "";
    }
    var recs = recommendationsCache[cacheKey];
    if (!recs || recs.length === 0) {
      return "";
    }
    var listHtml = "";
    for (var i = 0; i < recs.length; i++) {
      var rec = recs[i];
      var thumbBg = pickSwatchForId(rec.malId || rec.anilistId || i + 2);
      var thumbImg = rec.imageUrl
        ? '<img class="season-thumb-img" src="' +
          esc(safeHttpUrl(rec.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
        : "";
      var metaParts = [];
      if (rec.year) metaParts.push(String(rec.year));
      if (rec.format) metaParts.push(rec.format);
      if (typeof rec.score === "number" && rec.score > 0) {
        metaParts.push("Score " + rec.score.toFixed(1));
      }
      listHtml +=
        '<li><button type="button" class="season-row" data-open-rec-idx="' +
        i +
        '">' +
        '<span class="season-thumb" style="background-color:' +
        esc(safeHexColor(thumbBg)) +
        '">' +
        thumbImg +
        "</span>" +
        '<span class="season-row-copy">' +
        '<span class="season-relation-line"><span class="season-relation-label">' +
        esc(rec.relation || "Similar pick") +
        "</span></span>" +
        '<span class="season-row-title">' +
        esc(rec.title) +
        "</span>" +
        (metaParts.length > 0
          ? '<span class="season-row-meta">' + esc(metaParts.join(" · ")) + "</span>"
          : "") +
        "</span>" +
        "</button></li>";
    }
    return (
      '<section class="dialog-section">' +
      '<div class="season-section-head">' +
      '<h3 class="dialog-section-title">If you liked this</h3>' +
      '<span class="season-count-note">' +
      esc(recs.length) +
      (recs.length === 1 ? " pick" : " picks") +
      "</span>" +
      "</div>" +
      '<ul class="season-list">' +
      listHtml +
      "</ul>" +
      "</section>"
    );
  }

  function renderDialogBody(item) {
    var saved = isInWatchlist(item.id);
    var posters = collectDialogPosters(item);
    var activePoster =
      state.activePosterUrl && posters.indexOf(state.activePosterUrl) !== -1
        ? state.activePosterUrl
        : posters[0] || "";

    var genreHtml = "";
    for (var i = 0; i < item.genres.length; i++) {
      genreHtml += '<li class="genre-tag">' + esc(item.genres[i]) + "</li>";
    }

    var servicesHtml = "";
    if (item.streamingLinks && item.streamingLinks.length > 0) {
      for (var k = 0; k < item.streamingLinks.length; k++) {
        servicesHtml +=
          "<li>" +
          '<a class="service-link" href="' +
          esc(item.streamingLinks[k].url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(item.streamingLinks[k].name) +
          "</a>" +
          "</li>";
      }
    } else {
      for (var j = 0; j < item.services.length; j++) {
        var service = item.services[j];
        servicesHtml +=
          "<li>" +
          '<a class="service-link" href="' +
          esc(watchUrl(item.title, service)) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(service) +
          "</a>" +
          "</li>";
      }
    }

    var bannerHtml = item.bannerImage
      ? '<div class="dialog-banner">' +
        '<img class="dialog-banner-img" src="' +
        esc(safeHttpUrl(item.bannerImage)) +
        '" alt="" referrerpolicy="no-referrer" data-anime-id="' +
        esc(item.id) +
        '" />' +
        "</div>"
      : "";

    var posterHtml = activePoster
      ? '<img class="dialog-poster is-zoomable" id="dialog-main-poster" src="' +
        esc(safeHttpUrl(activePoster)) +
        '" alt="' +
        esc(item.title) +
        ' poster" referrerpolicy="no-referrer" role="button" tabindex="0" title="Click to view larger artwork" data-anime-id="' +
        esc(item.id) +
        '" />'
      : "";

    var extraActionsHtml =
      '<button type="button" class="btn-secondary btn-compact" data-copy-anime-link="' +
      esc(item.id) +
      '">Copy link</button>';

    if (item.trailerYoutubeId) {
      var trailerOpen = state.trailerOpenId === item.id;
      extraActionsHtml +=
        '<button type="button" class="btn-secondary btn-compact" data-toggle-trailer="' +
        esc(item.id) +
        '" aria-pressed="' +
        (trailerOpen ? "true" : "false") +
        '">' +
        (trailerOpen ? "Hide trailer" : "Watch trailer") +
        "</button>";
    } else if (item.trailerUrl) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" href="' +
        esc(safeHttpUrl(item.trailerUrl)) +
        '" target="_blank" rel="noopener noreferrer">Watch trailer</a>';
    }
    if (activePoster) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" id="dialog-full-poster-link" href="' +
        esc(safeHttpUrl(activePoster)) +
        '" target="_blank" rel="noopener noreferrer">Full poster</a>';
    }
    if (item.malUrl) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" href="' +
        esc(safeHttpUrl(item.malUrl)) +
        '" target="_blank" rel="noopener noreferrer">MyAnimeList</a>';
    }

    var galleryHtml = "";
    if (posters.length > 1) {
      var thumbsHtml = "";
      for (var p = 0; p < posters.length; p++) {
        var isCurrent = posters[p] === activePoster;
        thumbsHtml +=
          '<button type="button" class="artwork-thumb-btn" data-poster="' +
          esc(safeHttpUrl(posters[p])) +
          '" aria-pressed="' +
          (isCurrent ? "true" : "false") +
          '" aria-label="Show artwork ' +
          (p + 1) +
          '">' +
          '<img class="artwork-thumb-img" src="' +
          esc(safeHttpUrl(posters[p])) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" />' +
          "</button>";
      }
      galleryHtml =
        '<section class="dialog-section">' +
        '<h3 class="dialog-section-title">Artwork and posters</h3>' +
        '<div class="artwork-gallery">' +
        thumbsHtml +
        "</div>" +
        "</section>";
    }

    var watchlistEntry = getWatchlistEntry(item.id);
    var trackerHtml = "";
    if (watchlistEntry) {
      var maxEpAttr = item.episodes && item.episodes > 0 ? item.episodes : 5000;
      var ratingOptions = '<option value="0"' + (watchlistEntry.userRating === 0 ? " selected" : "") + ">Unrated</option>";
      for (var r = 10; r >= 1; r--) {
        ratingOptions +=
          '<option value="' +
          r +
          '"' +
          (watchlistEntry.userRating === r ? " selected" : "") +
          ">" +
          r +
          " / 10</option>";
      }

      var trackerPct =
        item.episodes && item.episodes > 0
          ? Math.min(100, Math.round(((watchlistEntry.episodesWatched || 0) / item.episodes) * 100))
          : watchlistEntry.watchStatus === "completed"
            ? 100
            : 0;
      var trackerProgressHtml =
        item.episodes && item.episodes > 0
          ? '<div class="tracker-progress-wrap">' +
            '<div class="tracker-progress-head">' +
            '<span class="tracker-progress-label">Completion</span>' +
            '<span class="tracker-progress-pct">' + esc(trackerPct) + "%</span>" +
            "</div>" +
            '<div class="tracker-progress-bar" aria-hidden="true">' +
            '<span class="tracker-progress-fill" style="width:' + esc(trackerPct) + '%"></span>' +
            "</div>" +
            "</div>"
          : "";

      trackerHtml =
        '<section class="dialog-section">' +
        '<h3 class="dialog-section-title">Your progress</h3>' +
        '<div class="tracker-panel" data-tracker-root="' +
        esc(item.id) +
        '">' +
        trackerProgressHtml +
        '<div class="tracker-grid">' +
        '<div class="tracker-field">' +
        '<label class="tracker-label" for="tracker-status">Status</label>' +
        '<select id="tracker-status" class="tracker-input" data-tracker-field="watchStatus">' +
        '<option value="plan"' + (watchlistEntry.watchStatus === "plan" ? " selected" : "") + ">Plan to watch</option>" +
        '<option value="watching"' + (watchlistEntry.watchStatus === "watching" ? " selected" : "") + ">Watching</option>" +
        '<option value="completed"' + (watchlistEntry.watchStatus === "completed" ? " selected" : "") + ">Completed</option>" +
        '<option value="dropped"' + (watchlistEntry.watchStatus === "dropped" ? " selected" : "") + ">Dropped</option>" +
        "</select>" +
        "</div>" +
        '<div class="tracker-field">' +
        '<label class="tracker-label" for="tracker-rating">Your rating</label>' +
        '<select id="tracker-rating" class="tracker-input" data-tracker-field="userRating">' +
        ratingOptions +
        "</select>" +
        "</div>" +
        '<div class="tracker-field">' +
        '<label class="tracker-label" for="tracker-episodes">Episodes' +
        (item.episodes ? " (of " + esc(item.episodes) + ")" : "") +
        "</label>" +
        '<div class="tracker-episode-row">' +
        '<button type="button" class="tracker-step-btn" data-ep-step="-1" aria-label="Decrease episodes watched">&minus;</button>' +
        '<input id="tracker-episodes" type="number" min="0" max="' +
        esc(maxEpAttr) +
        '" class="tracker-input tracker-episode-input" data-tracker-field="episodesWatched" value="' +
        esc(watchlistEntry.episodesWatched) +
        '" />' +
        '<button type="button" class="tracker-step-btn" data-ep-step="1" aria-label="Increase episodes watched">+</button>' +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="tracker-field">' +
        '<label class="tracker-label" for="tracker-notes">Personal notes</label>' +
        '<textarea id="tracker-notes" class="tracker-textarea" maxlength="500" data-tracker-field="notes" placeholder="Add episode reminders or thoughts...">' +
        esc(watchlistEntry.notes) +
        "</textarea>" +
        "</div>" +
        '<div class="tracker-footer">' +
        '<p class="tracker-feedback" id="tracker-feedback">' +
        (state.user ? "Synced with your Google account" : "Sign in to sync across devices") +
        "</p>" +
        '<button type="button" class="btn-secondary btn-compact" data-save-tracker="' +
        esc(item.id) +
        '">Save notes</button>' +
        "</div>" +
        "</div>" +
        "</section>";
    }

    var backBarHtml = "";
    if (state.dialogHistory.length > 0) {
      var prevEntry = state.dialogHistory[state.dialogHistory.length - 1];
      backBarHtml =
        '<div class="dialog-back-bar">' +
        '<button type="button" class="dialog-back-btn" data-dialog-back>' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m15 18-6-6 6-6"></path>' +
        "</svg>" +
        "<span>Back to " +
        esc(prevEntry.title) +
        "</span>" +
        "</button>" +
        "</div>";
    }

    var trailerEmbedHtml = buildTrailerEmbedHtml(item);
    var seasonDetailsHtml = buildSeasonDetailsHtml(item);
    var relatedSeasonsHtml = buildRelatedSeasonsHtml(item);
    var adaptationsHtml = buildAdaptationsHtml(item);
    var castHtml = buildCastHtml(item);
    var episodesHtml = buildEpisodesHtml(item);
    var similarHtml = buildSimilarHtml(item);
    var extrasCacheKey = getDialogExtrasCacheKey(item);
    var extrasLoadingHtml =
      extrasCacheKey && extrasLoading[extrasCacheKey] && !castHtml && !episodesHtml && !similarHtml
        ? '<p class="season-loading-note">Loading voice cast, episode guide, and similar picks...</p>'
        : "";

    els.dialogContent.innerHTML =
      bannerHtml +
      '<div class="dialog-header" style="background-color:' +
      esc(safeHexColor(item.swatch)) +
      '">' +
      '<div class="dialog-header-lead">' +
      posterHtml +
      '<div class="dialog-header-copy">' +
      '<p class="dialog-meta">' +
      esc(formatCardTimeLabel(item)) +
      " &middot; " +
      esc(item.type) +
      " &middot; " +
      esc(item.studio) +
      "</p>" +
      '<h2 id="dialog-title" class="dialog-title">' +
      esc(item.title) +
      "</h2>" +
      "</div>" +
      "</div>" +
      '<button type="button" class="dialog-close" data-close-dialog aria-label="Close details">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 6 6 18"></path>' +
      '<path d="m6 6 12 12"></path>' +
      "</svg>" +
      "</button>" +
      "</div>" +
      '<div class="dialog-body">' +
      backBarHtml +
      '<div class="facts-grid">' +
      '<div class="fact-cell">' +
      '<p class="fact-label">Score</p>' +
      '<p class="fact-value">' +
      esc(formatScore(item.score)) +
      "</p>" +
      "</div>" +
      '<div class="fact-cell">' +
      '<p class="fact-label">Episodes</p>' +
      '<p class="fact-value">' +
      esc(item.episodes != null ? item.episodes : "TBA") +
      "</p>" +
      "</div>" +
      '<div class="fact-cell">' +
      '<p class="fact-label">Status</p>' +
      '<p class="fact-value">' +
      esc(item.status) +
      "</p>" +
      "</div>" +
      "</div>" +
      '<div class="dialog-actions-row">' +
      '<button type="button" class="btn-secondary btn-compact" data-watchlist="' +
      esc(item.id) +
      '" aria-pressed="' +
      (saved ? "true" : "false") +
      '">' +
      (saved ? "Saved in watchlist" : "Save to watchlist") +
      "</button>" +
      '<button type="button" class="btn-secondary btn-compact" data-compare-toggle="' +
      esc(item.id) +
      '" aria-pressed="' +
      (Array.isArray(state.compareIds) && state.compareIds.indexOf(item.id) !== -1 ? "true" : "false") +
      '">' +
      (Array.isArray(state.compareIds) && state.compareIds.indexOf(item.id) !== -1 ? "In compare" : "Compare") +
      "</button>" +
      extraActionsHtml +
      "</div>" +
      buildDialogShelvesHtml(item.id) +
      trailerEmbedHtml +
      seasonDetailsHtml +
      adaptationsHtml +
      relatedSeasonsHtml +
      trackerHtml +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">About</h3>' +
      '<p class="dialog-copy">' +
      esc(item.synopsis) +
      "</p>" +
      "</section>" +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Why watch</h3>' +
      '<p class="dialog-copy dialog-why-copy">' +
      esc(item.why) +
      "</p>" +
      "</section>" +
      castHtml +
      episodesHtml +
      similarHtml +
      extrasLoadingHtml +
      galleryHtml +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Genres</h3>' +
      '<ul class="dialog-genres">' +
      genreHtml +
      "</ul>" +
      "</section>" +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Where to watch</h3>' +
      '<ul class="service-list">' +
      servicesHtml +
      "</ul>" +
      "</section>" +
      "</div>";
  }

  function formatRelativeCountdownText(msLeft) {
    if (msLeft <= 0) {
      return "Airing now";
    }
    var totalMin = Math.floor(msLeft / 60000);
    var days = Math.floor(totalMin / 1440);
    var hours = Math.floor((totalMin % 1440) / 60);
    var mins = totalMin % 60;
    if (days > 0) {
      return "in " + days + "d " + hours + "h";
    }
    if (hours > 0) {
      return "in " + hours + "h " + mins + "m";
    }
    return "in " + Math.max(1, mins) + "m";
  }

  function buildSeasonDetailsHtml(item) {
    if (!item) {
      return "";
    }
    var rows = [];
    var seasonYear = formatSeasonYear(item.season, item.year);
    if (seasonYear) {
      rows.push({ label: "Season", value: seasonYear });
    }
    if (item.aired) {
      rows.push({ label: "Aired", value: item.aired });
    }
    if (item.broadcast) {
      rows.push({ label: "Broadcast", value: item.broadcast });
    }
    if (item.nextAiring && item.nextAiring.airingAt) {
      var targetMs = item.nextAiring.airingAt * 1000;
      if (targetMs > Date.now() - 3600000) {
        var epPrefix = item.nextAiring.episode
          ? "Episode " + item.nextAiring.episode + " "
          : "";
        rows.push({
          label: "Next episode",
          value: epPrefix + formatRelativeCountdownText(targetMs - Date.now())
        });
      }
    }
    if (item.duration) {
      rows.push({ label: "Duration", value: item.duration });
    }
    if (item.source) {
      rows.push({ label: "Source", value: item.source });
    }
    if (item.status === "Upcoming") {
      rows.push({
        label: "Release status",
        value: seasonYear ? "Upcoming · " + seasonYear : "Upcoming"
      });
    }

    if (rows.length === 0) {
      return "";
    }

    var dlHtml = "";
    for (var i = 0; i < rows.length; i++) {
      dlHtml +=
        '<div class="season-detail-item">' +
        '<dt class="season-detail-label">' +
        esc(rows[i].label) +
        "</dt>" +
        '<dd class="season-detail-value">' +
        esc(rows[i].value) +
        "</dd>" +
        "</div>";
    }

    return (
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Season details</h3>' +
      '<dl class="season-details-grid">' +
      dlHtml +
      "</dl>" +
      "</section>"
    );
  }

  function isSameAnimeEntry(item, seasonEntry) {
    if (!item || !seasonEntry) {
      return false;
    }
    if (item.malId && seasonEntry.malId && item.malId === seasonEntry.malId) {
      return true;
    }
    if (item.anilistId && seasonEntry.anilistId && item.anilistId === seasonEntry.anilistId) {
      return true;
    }
    return false;
  }

  function buildRelatedSeasonsHtml(item) {
    if (!item) {
      return "";
    }
    var rawSeasons = Array.isArray(item.seasons) ? item.seasons : [];
    var hasExternalRelated = false;
    for (var i = 0; i < rawSeasons.length; i++) {
      if (!isSameAnimeEntry(item, rawSeasons[i])) {
        hasExternalRelated = true;
        break;
      }
    }

    if (!hasExternalRelated) {
      if (seasonDetailsLoading[item.id]) {
        return '<p class="season-loading-note">Checking for related seasons...</p>';
      }
      return "";
    }

    var listHtml = "";
    for (var j = 0; j < rawSeasons.length; j++) {
      var rel = rawSeasons[j];
      var isCurrent = isSameAnimeEntry(item, rel);
      var metaParts = [];
      var relSeasonYear = formatSeasonYear(rel.season, rel.year);
      if (relSeasonYear) {
        metaParts.push(relSeasonYear);
      } else if (rel.year) {
        metaParts.push(String(rel.year));
      }
      if (rel.format) {
        metaParts.push(rel.format);
      }
      if (rel.episodes != null) {
        metaParts.push(formatEpisodes(rel.episodes));
      }
      if (typeof rel.score === "number" && rel.score > 0) {
        metaParts.push("Score " + rel.score.toFixed(1));
      }
      if (rel.status && rel.status !== "Finished") {
        metaParts.push(rel.status);
      }

      var thumbBg = pickSwatchForId(rel.malId || rel.anilistId || j + 1);
      var thumbImg = rel.imageUrl
        ? '<img class="season-thumb-img" src="' +
          esc(safeHttpUrl(rel.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
        : "";
      var thumbHtml =
        '<span class="season-thumb" style="background-color:' +
        esc(safeHexColor(thumbBg)) +
        '">' +
        thumbImg +
        "</span>";

      var relationHeader =
        '<span class="season-relation-line">' +
        '<span class="season-relation-label">' +
        esc(rel.relation || "Related") +
        "</span>" +
        (isCurrent
          ? '<span class="season-current-label">Viewing</span>'
          : rel.status === "Upcoming"
            ? '<span class="season-upcoming-label">Upcoming</span>'
            : "") +
        "</span>";

      var innerHtml =
        thumbHtml +
        '<span class="season-row-copy">' +
        relationHeader +
        '<span class="season-row-title">' +
        esc(rel.title) +
        "</span>" +
        (metaParts.length > 0
          ? '<span class="season-row-meta">' + esc(metaParts.join(" · ")) + "</span>"
          : "") +
        "</span>";

      if (isCurrent) {
        listHtml +=
          '<li><div class="season-row season-row-current" aria-current="true">' +
          innerHtml +
          "</div></li>";
      } else {
        listHtml +=
          '<li><button type="button" class="season-row" data-open-season-idx="' +
          j +
          '">' +
          innerHtml +
          "</button></li>";
      }
    }

    return (
      '<section class="dialog-section">' +
      '<div class="season-section-head">' +
      '<h3 class="dialog-section-title">Seasons &amp; related entries</h3>' +
      '<span class="season-count-note">' +
      esc(rawSeasons.length) +
      (rawSeasons.length === 1 ? " entry" : " entries") +
      "</span>" +
      "</div>" +
      '<ul class="season-list">' +
      listHtml +
      "</ul>" +
      "</section>"
    );
  }

  function buildAdaptationsHtml(item) {
    if (!item) {
      return "";
    }
    var list = Array.isArray(item.adaptations) ? item.adaptations : [];
    if (list.length === 0) {
      return "";
    }

    var rowsHtml = "";
    for (var i = 0; i < list.length; i++) {
      var rec = list[i];
      var metaParts = [];
      if (rec.format) metaParts.push(rec.format);
      if (rec.year) metaParts.push(String(rec.year));
      if (rec.status) metaParts.push(rec.status);
      var thumbBg = pickSwatchForId(rec.malId || rec.anilistId || i + 7);
      var thumbImg = rec.imageUrl
        ? '<img class="season-thumb-img" src="' +
          esc(safeHttpUrl(rec.imageUrl)) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
        : "";
      var thumbHtml =
        '<span class="season-thumb" style="background-color:' +
        esc(safeHexColor(thumbBg)) +
        '">' +
        thumbImg +
        "</span>";
      var innerHtml =
        thumbHtml +
        '<span class="season-row-copy">' +
        '<span class="season-relation-line">' +
        '<span class="season-relation-label">' +
        esc(rec.relation || "Source material") +
        "</span>" +
        (rec.url ? '<span class="adaptation-ext-label">External link</span>' : "") +
        "</span>" +
        '<span class="season-row-title">' +
        esc(rec.title) +
        "</span>" +
        (metaParts.length > 0
          ? '<span class="season-row-meta">' + esc(metaParts.join(" · ")) + "</span>"
          : "") +
        "</span>";
      if (rec.url) {
        rowsHtml +=
          '<li><a class="season-row adaptation-row" href="' +
          esc(safeHttpUrl(rec.url)) +
          '" target="_blank" rel="noopener noreferrer">' +
          innerHtml +
          "</a></li>";
      } else {
        rowsHtml +=
          '<li><div class="season-row adaptation-row">' +
          innerHtml +
          "</div></li>";
      }
    }

    return (
      '<section class="dialog-section">' +
      '<div class="season-section-head">' +
      '<h3 class="dialog-section-title">Adaptations &amp; source material</h3>' +
      '<span class="season-count-note">' +
      esc(list.length) +
      (list.length === 1 ? " work" : " works") +
      "</span>" +
      "</div>" +
      '<ul class="season-list">' +
      rowsHtml +
      "</ul>" +
      "</section>"
    );
  }

  function openRelatedSeason(seasonObj, triggerEl) {
    if (!seasonObj) {
      return;
    }
    var existing = null;
    for (var key in animeRegistry) {
      if (Object.prototype.hasOwnProperty.call(animeRegistry, key)) {
        var candidate = animeRegistry[key];
        if (
          (seasonObj.malId && candidate.malId === seasonObj.malId) ||
          (seasonObj.anilistId && candidate.anilistId === seasonObj.anilistId)
        ) {
          existing = candidate;
          break;
        }
      }
    }

    var targetItem = existing;
    if (!targetItem) {
      var newId = seasonObj.malId
        ? "mal-" + seasonObj.malId
        : seasonObj.anilistId
          ? "al-" + seasonObj.anilistId
          : "rel-" + Date.now();
      targetItem = {
        id: newId,
        malId: seasonObj.malId || null,
        anilistId: seasonObj.anilistId || null,
        title: seasonObj.title || "Untitled",
        year: seasonObj.year || "TBA",
        season: formatSeasonName(seasonObj.season),
        aired: "",
        duration: "",
        source: "",
        type: seasonObj.format || "TV",
        episodes: seasonObj.episodes != null ? seasonObj.episodes : null,
        status: seasonObj.status || "Finished",
        score: typeof seasonObj.score === "number" ? seasonObj.score : null,
        studio: "Loading studio...",
        genres: ["Anime"],
        swatch: pickSwatchForId(seasonObj.malId || seasonObj.anilistId || 1),
        imageUrl: safeHttpUrl(seasonObj.imageUrl),
        bannerImage: "",
        synopsis: "Loading full season details from MyAnimeList and AniList...",
        why: seasonObj.relation
          ? seasonObj.relation + " entry in this franchise."
          : "Related entry from the live anime catalog.",
        services: ["Crunchyroll", "Netflix"],
        streamingLinks: [],
        trailerUrl: "",
        malUrl: seasonObj.malId
          ? "https://myanimelist.net/anime/" + seasonObj.malId
          : "",
        broadcast: "",
        nextAiring: null,
        seasons: [],
        rank: null
      };
      animeRegistry[newId] = targetItem;
    }

    var currentItem = state.activeDialogId ? animeRegistry[state.activeDialogId] : null;
    if (currentItem && currentItem.id !== targetItem.id) {
      state.dialogHistory.push({ id: currentItem.id, title: currentItem.title });
      if (state.dialogHistory.length > 12) {
        state.dialogHistory.shift();
      }
    }

    openDialog(targetItem.id, triggerEl, { preserveHistory: true });
  }

  function openDialog(animeId, triggerEl, options) {
    var item = animeRegistry[animeId];
    if (!item) {
      return;
    }

    var opts = options || {};
    if (!opts.preserveHistory) {
      state.dialogHistory = [];
      state.lastTrigger = triggerEl || document.activeElement;
    }
    if (state.activeDialogId !== item.id) {
      state.trailerOpenId = "";
    }
    state.activeDialogId = item.id;
    state.activePosterUrl = item.imageUrl || "";
    recordRecentView(item.id);
    updateDocumentTitle(item.title);

    renderDialogBody(item);

    if (supportsNativeDialog) {
      if (!els.dialog.open) {
        els.dialog.showModal();
      }
    } else {
      els.dialog.setAttribute("open", "");
      els.dialog.classList.add("dialog-fallback-open");
      els.dialogBackdrop.hidden = false;
      document.body.style.overflow = "hidden";
    }

    if (els.dialog && typeof els.dialog.scrollTop === "number") {
      els.dialog.scrollTop = 0;
    }
    if (els.dialogContent && typeof els.dialogContent.scrollTop === "number") {
      els.dialogContent.scrollTop = 0;
    }

    var closeBtn = els.dialogContent.querySelector("[data-close-dialog]");
    if (closeBtn) {
      closeBtn.focus();
    }

    hydrateDialogDetails(item);
  }

  function closeDialog() {
    state.activeDialogId = null;
    state.activePosterUrl = "";
    state.trailerOpenId = "";
    state.dialogHistory = [];

    if (supportsNativeDialog) {
      if (els.dialog.open) {
        els.dialog.close();
      }
    } else {
      els.dialog.removeAttribute("open");
      els.dialog.classList.remove("dialog-fallback-open");
      els.dialogBackdrop.hidden = true;
      document.body.style.overflow = "";
    }

    if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
      state.lastTrigger.focus();
      state.lastTrigger = null;
    }
    updateDocumentTitle("");
  }

  /* Tabs & URL hash routing */
  function openAnimeByDeepLink(rawId) {
    if (!rawId || !/^[a-zA-Z0-9_-]{1,80}$/.test(rawId)) {
      return;
    }
    if (animeRegistry[rawId]) {
      openDialog(rawId);
      return;
    }
    var malMatch = rawId.match(/^mal-(\d+)$/);
    if (malMatch) {
      var malId = Number(malMatch[1]);
      fetchJikanJson("/anime/" + encodeURIComponent(malId) + "/full")
        .then(function (payload) {
          if (payload && payload.data) {
            var item = normalizeJikanAnime(payload.data);
            openDialog(item.id);
            return;
          }
          throw new Error("Missing MAL entry");
        })
        .catch(function () {
          return fetchAniListMediaDetails({ id: rawId, malId: malId, anilistId: null }).then(function (item) {
            if (item) {
              openDialog(item.id);
            }
          });
        });
      return;
    }
    var alMatch = rawId.match(/^al-(\d+)$/);
    if (alMatch) {
      var alId = Number(alMatch[1]);
      fetchAniListMediaDetails({ id: rawId, malId: null, anilistId: alId }).then(function (item) {
        if (item) {
          openDialog(item.id);
        }
      });
    }
  }

  function setTab(tabName, updateHash) {
    var target =
      tabName === "feed" || tabName === "watchlist" ? tabName : "discover";
    state.tab = target;

    els.viewDiscover.hidden = target !== "discover";
    els.viewFeed.hidden = target !== "feed";
    els.viewWatchlist.hidden = target !== "watchlist";

    var tabMap = {
      discover: els.tabDiscover,
      feed: els.tabFeed,
      watchlist: els.tabWatchlist
    };

    for (var key in tabMap) {
      if (Object.prototype.hasOwnProperty.call(tabMap, key)) {
        if (key === target) {
          tabMap[key].setAttribute("aria-current", "page");
        } else {
          tabMap[key].removeAttribute("aria-current");
        }
      }
    }

    if (target === "feed") {
      ensureLiveFeedLoaded(false);
      startCountdownTicker();
      tickCountdowns();
    } else {
      stopCountdownTicker();
    }

    updateDocumentTitle("");

    if (updateHash) {
      var nextHash = "#" + target;
      if (window.location.hash !== nextHash) {
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(null, "", nextHash);
        } else {
          window.location.hash = nextHash;
        }
      }
    }
  }

  function syncTabFromHash() {
    var currentHash = window.location.hash || "";
    if (currentHash === "#feed") {
      setTab("feed", false);
    } else if (currentHash === "#watchlist") {
      setTab("watchlist", false);
    } else if (currentHash.indexOf("#anime=") === 0) {
      setTab("discover", false);
      var deepId = "";
      try {
        deepId = decodeURIComponent(currentHash.slice(7)).trim();
      } catch (e) {
        deepId = "";
      }
      if (deepId) {
        openAnimeByDeepLink(deepId);
      }
    } else {
      setTab("discover", false);
    }
  }

  /* Event bindings */
  els.themeToggle.addEventListener("click", toggleTheme);

  if (window.matchMedia) {
    var darkMedia = window.matchMedia("(prefers-color-scheme: dark)");
    var handleMediaChange = function () {
      if (!readSavedTheme()) {
        syncThemeButton();
      }
    };
    if (typeof darkMedia.addEventListener === "function") {
      darkMedia.addEventListener("change", handleMediaChange);
    } else if (typeof darkMedia.addListener === "function") {
      darkMedia.addListener(handleMediaChange);
    }
  }

  els.wordmark.addEventListener("click", function (event) {
    event.preventDefault();
    setTab("discover", true);
  });

  els.tabDiscover.addEventListener("click", function (event) {
    event.preventDefault();
    setTab("discover", true);
  });

  els.tabFeed.addEventListener("click", function (event) {
    event.preventDefault();
    setTab("feed", true);
  });

  els.tabWatchlist.addEventListener("click", function (event) {
    event.preventDefault();
    setTab("watchlist", true);
  });

  els.watchlistBrowseBtn.addEventListener("click", function () {
    setTab("discover", true);
  });

  els.refreshSeasonBtn.addEventListener("click", function () {
    ensureLiveFeedLoaded(true);
  });

  window.addEventListener("hashchange", syncTabFromHash);

  els.searchInput.addEventListener("input", function (event) {
    state.query = event.target.value;
    if (state.collection === "all") {
      if (state.query.trim()) {
        state.webLetter = "";
        syncLetterRail();
      }
      if (searchDebounceId !== null) {
        window.clearTimeout(searchDebounceId);
      }
      searchDebounceId = window.setTimeout(function () {
        loadAllAnimeCatalog({ force: false, append: false });
      }, 380);
    } else {
      renderDiscoverCatalog();
    }
  });

  els.searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (searchDebounceId !== null) {
      window.clearTimeout(searchDebounceId);
      searchDebounceId = null;
    }
    runWebSearch(els.searchInput.value, false);
  });

  if (els.seasonSelect) {
    els.seasonSelect.addEventListener("change", function (event) {
      state.webSeason = event.target.value || "";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      }
    });
  }

  if (els.yearSelect) {
    els.yearSelect.addEventListener("change", function (event) {
      state.webYear = event.target.value || "";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      }
    });
  }

  if (els.typeSelect) {
    els.typeSelect.addEventListener("change", function (event) {
      state.webType = event.target.value || "";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      }
    });
  }

  if (els.statusSelect) {
    els.statusSelect.addEventListener("change", function (event) {
      state.webStatus = event.target.value || "";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      }
    });
  }

  if (els.sourceSelect) {
    els.sourceSelect.addEventListener("change", function (event) {
      state.webSourceFilter = event.target.value || "";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      } else {
        renderDiscoverCatalog();
      }
    });
  }

  if (els.upcomingViewAllBtn) {
    els.upcomingViewAllBtn.addEventListener("click", function () {
      if (state.spotlightMode === "adaptations") {
        state.collection = "all";
        state.webSourceFilter = "adaptation";
        state.webStatus = "";
        if (els.sourceSelect) els.sourceSelect.value = "adaptation";
        if (els.statusSelect) els.statusSelect.value = "";
        renderGenreChips();
        renderLetterRail();
        loadAllAnimeCatalog({ force: false, append: false });
      } else {
        state.collection = "upcoming";
        state.genre = "All";
        state.webSourceFilter = "";
        if (els.sourceSelect) els.sourceSelect.value = "";
        renderGenreChips();
        renderLetterRail();
        loadCollectionFromWeb("upcoming", false, false);
      }
      if (els.catalogHeading) {
        els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  if (els.sortSelect) {
    els.sortSelect.addEventListener("change", function (event) {
      state.sort = event.target.value || "default";
      if (state.collection === "all") {
        loadAllAnimeCatalog({ force: false, append: false });
      } else {
        renderDiscoverCatalog();
      }
    });
  }

  if (els.refreshForYouBtn) {
    els.refreshForYouBtn.addEventListener("click", function () {
      state.forYouOffset += 1;
      renderForYouRecommendations();
    });
  }

  if (els.surpriseMeBtn) {
    els.surpriseMeBtn.addEventListener("click", function () {
      pickSurpriseAnime();
    });
  }

  if (els.scheduleWatchlistOnlyBtn) {
    els.scheduleWatchlistOnlyBtn.addEventListener("click", function () {
      state.scheduleWatchlistOnly = !state.scheduleWatchlistOnly;
      syncScheduleWatchlistBtn();
      renderScheduleList();
      tickCountdowns();
    });
  }

  if (els.watchlistImportBtn && els.importWatchlistInput) {
    els.watchlistImportBtn.addEventListener("click", function () {
      els.importWatchlistInput.value = "";
      els.importWatchlistInput.click();
    });
  }

  if (els.openPaletteBtn) {
    els.openPaletteBtn.addEventListener("click", function () {
      openPalette(els.openPaletteBtn);
    });
  }

  if (els.watchlistExportCsvBtn) {
    els.watchlistExportCsvBtn.addEventListener("click", function () {
      exportWatchlistCsv();
    });
  }

  if (els.watchlistExportBtn) {
    els.watchlistExportBtn.addEventListener("click", function () {
      exportWatchlistBackup();
      state.watchlistNoticeText = "Exported " + watchlist.length + " watchlist title(s) to JSON.";
      state.lastRemovedWatchlist = null;
      renderWatchlistNotice();
    });
  }

  if (els.watchlistSearch) {
    els.watchlistSearch.addEventListener("input", function (event) {
      state.watchlistQuery = event.target.value || "";
      renderWatchlistGrid();
    });
  }

  if (els.watchlistSort) {
    els.watchlistSort.addEventListener("change", function (event) {
      state.watchlistSort = event.target.value || "recent";
      renderWatchlistGrid();
    });
  }

  if (els.watchlistClearFilters) {
    els.watchlistClearFilters.addEventListener("click", function () {
      state.watchlistStatus = "all";
      state.activeShelf = "";
      state.watchlistQuery = "";
      if (els.watchlistSearch) {
        els.watchlistSearch.value = "";
      }
      syncWatchlistStatusChips();
      renderWatchlistGrid();
    });
  }

  if (els.watchlistGrid) {
    els.watchlistGrid.addEventListener("change", function (event) {
      var statusSelect = event.target.closest("[data-card-status]");
      if (!statusSelect) {
        return;
      }
      var animeId = statusSelect.getAttribute("data-card-status");
      if (animeId) {
        updateWatchlistTracking(animeId, { watchStatus: statusSelect.value });
      }
    });

    els.watchlistGrid.addEventListener("click", function (event) {
      var stepBtn = event.target.closest("[data-card-ep-step]");
      if (!stepBtn) {
        return;
      }
      event.stopPropagation();
      var animeId = stepBtn.getAttribute("data-card-anime-id");
      var delta = Number(stepBtn.getAttribute("data-card-ep-step")) || 0;
      var entry = animeId ? getWatchlistEntry(animeId) : null;
      if (!entry) {
        return;
      }
      var maxEp = entry.episodes && entry.episodes > 0 ? entry.episodes : 5000;
      var nextEp = Math.max(0, Math.min(maxEp, (entry.episodesWatched || 0) + delta));
      var updates = { episodesWatched: nextEp };
      if (delta > 0 && entry.watchStatus === "plan") {
        updates.watchStatus = entry.episodes && nextEp >= entry.episodes ? "completed" : "watching";
      } else if (delta > 0 && entry.episodes && nextEp >= entry.episodes) {
        updates.watchStatus = "completed";
      }
      updateWatchlistTracking(animeId, updates);
    });
  }

  if (els.loadMoreBtn) {
    els.loadMoreBtn.addEventListener("click", function () {
      if (state.loadingMore) {
        return;
      }
      loadCollectionFromWeb(state.collection, false, true);
    });
  }

  function jumpToCatalogPage(targetPage) {
    if (state.loading || state.loadingMore || targetPage < 1) {
      return;
    }
    loadCollectionFromWeb(state.collection, true, false, targetPage);
    if (els.catalogHeading && typeof els.catalogHeading.scrollIntoView === "function") {
      els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  if (els.prevPageBtn) {
    els.prevPageBtn.addEventListener("click", function () {
      var activeMeta = getActiveWebMeta();
      var currentPage = activeMeta && activeMeta.page ? activeMeta.page : 1;
      if (currentPage > 1) {
        jumpToCatalogPage(currentPage - 1);
      }
    });
  }

  if (els.nextPageBtn) {
    els.nextPageBtn.addEventListener("click", function () {
      var activeMeta = getActiveWebMeta();
      var currentPage = activeMeta && activeMeta.page ? activeMeta.page : 1;
      if (activeMeta && activeMeta.hasNext) {
        jumpToCatalogPage(currentPage + 1);
      }
    });
  }

  els.emptyWebSearch.addEventListener("click", function () {
    runWebSearch(state.query, false);
  });

  function resetAllCatalogFilters() {
    state.query = "";
    state.genre = "All";
    state.mood = "";
    state.webSeason = "";
    state.webYear = "";
    state.webType = "";
    state.webStatus = "";
    state.webSourceFilter = "";
    state.webLetter = "";
    state.sort = "default";
    state.webSearchTerm = "";
    state.error = "";
    if (els.searchInput) els.searchInput.value = "";
    if (els.seasonSelect) els.seasonSelect.value = "";
    if (els.yearSelect) els.yearSelect.value = "";
    if (els.typeSelect) els.typeSelect.value = "";
    if (els.statusSelect) els.statusSelect.value = "";
    if (els.sourceSelect) els.sourceSelect.value = "";
    if (els.sortSelect) els.sortSelect.value = "default";
    renderMoodChips();
    renderGenreChips();
    renderLetterRail();
    if (state.collection === "all") {
      loadAllAnimeCatalog({ force: false, append: false });
    } else {
      renderDiscoverCatalog();
    }
  }

  els.resetFilters.addEventListener("click", function () {
    resetAllCatalogFilters();
    els.searchInput.focus();
  });

  function readDialogTrackerValues(panel) {
    var statusEl = panel.querySelector('[data-tracker-field="watchStatus"]');
    var ratingEl = panel.querySelector('[data-tracker-field="userRating"]');
    var epEl = panel.querySelector('[data-tracker-field="episodesWatched"]');
    var notesEl = panel.querySelector('[data-tracker-field="notes"]');
    return {
      watchStatus: statusEl ? statusEl.value : "plan",
      userRating: ratingEl ? Number(ratingEl.value) : 0,
      episodesWatched: epEl ? Number(epEl.value) : 0,
      notes: notesEl ? notesEl.value : ""
    };
  }

  els.dialogContent.addEventListener("change", function (event) {
    var field = event.target.closest("[data-tracker-field]");
    if (!field) {
      return;
    }
    var fieldName = field.getAttribute("data-tracker-field");
    if (fieldName === "notes") {
      return;
    }
    var panel = field.closest("[data-tracker-root]");
    if (!panel) {
      return;
    }
    var animeId = panel.getAttribute("data-tracker-root");
    var values = readDialogTrackerValues(panel);
    var feedbackEl = panel.querySelector("#tracker-feedback");
    updateWatchlistTracking(animeId, values, feedbackEl);
    var entry = getWatchlistEntry(animeId);
    var epInput = panel.querySelector('[data-tracker-field="episodesWatched"]');
    if (entry && epInput) {
      epInput.value = String(entry.episodesWatched);
    }
  });

  /* Event delegation for interactive controls */
  document.addEventListener("click", function (event) {
    var authBtn = event.target.closest("[data-auth]");
    if (authBtn) {
      var authAction = authBtn.getAttribute("data-auth");
      if (authAction === "signin") {
        triggerSignIn();
      } else if (authAction === "signout") {
        triggerSignOut();
      }
      return;
    }

    var stepBtn = event.target.closest("[data-ep-step]");
    if (stepBtn) {
      var stepPanel = stepBtn.closest("[data-tracker-root]");
      if (stepPanel) {
        var stepAnimeId = stepPanel.getAttribute("data-tracker-root");
        var epInput = stepPanel.querySelector('[data-tracker-field="episodesWatched"]');
        var delta = Number(stepBtn.getAttribute("data-ep-step")) || 0;
        var currentVal = epInput ? Number(epInput.value) || 0 : 0;
        var maxVal = epInput && epInput.getAttribute("max") ? Number(epInput.getAttribute("max")) : 5000;
        var nextVal = Math.max(0, Math.min(maxVal, currentVal + delta));
        if (epInput) {
          epInput.value = String(nextVal);
        }
        var vals = readDialogTrackerValues(stepPanel);
        vals.episodesWatched = nextVal;
        updateWatchlistTracking(stepAnimeId, vals, stepPanel.querySelector("#tracker-feedback"));
      }
      return;
    }

    var saveTrackerBtn = event.target.closest("[data-save-tracker]");
    if (saveTrackerBtn) {
      var savePanel = saveTrackerBtn.closest("[data-tracker-root]");
      if (savePanel) {
        var targetAnimeId = saveTrackerBtn.getAttribute("data-save-tracker");
        var trackerVals = readDialogTrackerValues(savePanel);
        updateWatchlistTracking(
          targetAnimeId,
          trackerVals,
          savePanel.querySelector("#tracker-feedback")
        );
      }
      return;
    }

    var posterBtn = event.target.closest("[data-poster]");
    if (posterBtn) {
      var selectedUrl = safeHttpUrl(posterBtn.getAttribute("data-poster"));
      if (selectedUrl) {
        state.activePosterUrl = selectedUrl;
        var mainPoster = document.getElementById("dialog-main-poster");
        if (mainPoster) {
          mainPoster.setAttribute("src", selectedUrl);
        }
        var fullLink = document.getElementById("dialog-full-poster-link");
        if (fullLink) {
          fullLink.setAttribute("href", selectedUrl);
        }
        var allThumbs = els.dialogContent.querySelectorAll("[data-poster]");
        for (var t = 0; t < allThumbs.length; t++) {
          allThumbs[t].setAttribute(
            "aria-pressed",
            allThumbs[t].getAttribute("data-poster") === selectedUrl ? "true" : "false"
          );
        }
      }
      return;
    }

    var watchlistBtn = event.target.closest("[data-watchlist]");
    if (watchlistBtn) {
      event.stopPropagation();
      toggleWatchlist(watchlistBtn.getAttribute("data-watchlist"));
      return;
    }

    var watchlistFilterBtn = event.target.closest("[data-watchlist-status]");
    if (watchlistFilterBtn) {
      var nextStatus = watchlistFilterBtn.getAttribute("data-watchlist-status");
      if (nextStatus && nextStatus !== state.watchlistStatus) {
        state.watchlistStatus = nextStatus;
        syncWatchlistStatusChips();
        renderWatchlistGrid();
      }
      return;
    }

    var dialogBackBtn = event.target.closest("[data-dialog-back]");
    if (dialogBackBtn) {
      if (state.dialogHistory.length > 0) {
        var prev = state.dialogHistory.pop();
        if (prev && prev.id) {
          openDialog(prev.id, dialogBackBtn, { preserveHistory: true });
        }
      }
      return;
    }

    var copyLinkBtn = event.target.closest("[data-copy-anime-link]");
    if (copyLinkBtn) {
      var shareId = copyLinkBtn.getAttribute("data-copy-anime-link");
      if (shareId) {
        var shareAnime = animeRegistry[shareId];
        var shareUrl =
          window.location.origin +
          window.location.pathname +
          "#anime=" +
          encodeURIComponent(shareId);
        var defaultLabel = copyLinkBtn.closest(".hero-actions") ? "Share" : "Copy link";
        var copyFallback = function () {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard
              .writeText(shareUrl)
              .then(function () {
                copyLinkBtn.textContent = "Link copied";
                window.setTimeout(function () {
                  if (copyLinkBtn.isConnected) {
                    copyLinkBtn.textContent = defaultLabel;
                  }
                }, 2200);
              })
              .catch(function () {
                copyLinkBtn.textContent = "Copy failed";
              });
          } else if (window.history && typeof window.history.replaceState === "function") {
            window.history.replaceState(null, "", "#anime=" + encodeURIComponent(shareId));
            copyLinkBtn.textContent = "URL updated";
          }
        };
        if (
          navigator.share &&
          typeof navigator.share === "function" &&
          window.matchMedia &&
          window.matchMedia("(pointer: coarse)").matches
        ) {
          navigator
            .share({
              title: shareAnime ? shareAnime.title : "AniPick",
              url: shareUrl
            })
            .catch(function (err) {
              if (!err || err.name !== "AbortError") {
                copyFallback();
              }
            });
        } else {
          copyFallback();
        }
      }
      return;
    }

    var toggleTrailerBtn = event.target.closest("[data-toggle-trailer]");
    if (toggleTrailerBtn) {
      var trailerId = toggleTrailerBtn.getAttribute("data-toggle-trailer");
      if (trailerId && animeRegistry[trailerId]) {
        state.trailerOpenId = state.trailerOpenId === trailerId ? "" : trailerId;
        rerenderActiveDialogPreservingScroll(animeRegistry[trailerId]);
      }
      return;
    }

    var openRecBtn = event.target.closest("[data-open-rec-idx]");
    if (openRecBtn) {
      var recIdx = parseInt(openRecBtn.getAttribute("data-open-rec-idx"), 10);
      var recActiveItem = state.activeDialogId ? animeRegistry[state.activeDialogId] : null;
      var recCacheKey = getDialogExtrasCacheKey(recActiveItem);
      var recList = recCacheKey ? recommendationsCache[recCacheKey] : null;
      if (Array.isArray(recList) && recList[recIdx]) {
        openRelatedSeason(recList[recIdx], openRecBtn);
      }
      return;
    }

    var openSeasonBtn = event.target.closest("[data-open-season-idx]");
    if (openSeasonBtn) {
      var idx = parseInt(openSeasonBtn.getAttribute("data-open-season-idx"), 10);
      var activeItem = state.activeDialogId ? animeRegistry[state.activeDialogId] : null;
      if (activeItem && Array.isArray(activeItem.seasons) && activeItem.seasons[idx]) {
        openRelatedSeason(activeItem.seasons[idx], openSeasonBtn);
      }
      return;
    }

    var openTrigger = event.target.closest("[data-open]");
    if (openTrigger) {
      openDialog(openTrigger.getAttribute("data-open"), openTrigger);
      return;
    }

    var scheduleDayBtn = event.target.closest("[data-schedule-day]");
    if (scheduleDayBtn) {
      var nextDay = scheduleDayBtn.getAttribute("data-schedule-day");
      if (nextDay && nextDay !== state.scheduleDay) {
        state.scheduleDay = nextDay;
        syncScheduleDayChips();
        renderScheduleList();
        tickCountdowns();
      }
      return;
    }

    var genreBtn = event.target.closest("[data-genre]");
    if (genreBtn) {
      var nextGenre = genreBtn.getAttribute("data-genre");
      if (nextGenre && nextGenre !== state.genre) {
        state.genre = nextGenre;
        syncGenreChips();
        if (state.collection === "all") {
          loadAllAnimeCatalog({ force: false, append: false });
        } else {
          renderDiscoverCatalog();
        }
      }
      return;
    }

    var letterBtn = event.target.closest("[data-letter]");
    if (letterBtn) {
      var nextLetter = letterBtn.getAttribute("data-letter") || "";
      if (nextLetter !== state.webLetter) {
        state.webLetter = nextLetter;
        if (nextLetter) {
          state.query = "";
          if (els.searchInput) els.searchInput.value = "";
        }
        syncLetterRail();
        loadAllAnimeCatalog({ force: false, append: false });
      }
      return;
    }

    var collectionBtn = event.target.closest("[data-collection]");
    if (collectionBtn) {
      var nextCollection = collectionBtn.getAttribute("data-collection");
      if (nextCollection) {
        state.collection = nextCollection;
        state.genre = "All";
        state.error = "";
        if (nextCollection !== "all") {
          state.webLetter = "";
        }
        if (state.user && window.AniPickCloud && nextCollection !== "all") {
          window.AniPickCloud.updateDefaultCollection(nextCollection).catch(handleCloudError);
        }
        renderGenreChips();
        renderLetterRail();
        loadCollectionFromWeb(nextCollection, false, false);
      }
      return;
    }

    var heroStepBtn = event.target.closest("[data-hero-step]");
    if (heroStepBtn) {
      var heroStep = Number(heroStepBtn.getAttribute("data-hero-step"));
      if (heroStep === 0) {
        state.heroOffset = 0;
      } else if (!isNaN(heroStep)) {
        state.heroOffset += heroStep;
      }
      renderHero();
      return;
    }

    var feedMarkEpBtn = event.target.closest("[data-feed-mark-ep]");
    if (feedMarkEpBtn) {
      var feedAnimeId = feedMarkEpBtn.getAttribute("data-feed-mark-ep");
      var feedEpNum = Number(feedMarkEpBtn.getAttribute("data-feed-ep-num")) || 0;
      var feedEntry = feedAnimeId ? getWatchlistEntry(feedAnimeId) : null;
      if (feedEntry && feedEpNum > 0) {
        var feedUpdates = { episodesWatched: feedEpNum };
        if (feedEntry.watchStatus === "plan") {
          feedUpdates.watchStatus = feedEntry.episodes && feedEpNum >= feedEntry.episodes ? "completed" : "watching";
        } else if (feedEntry.episodes && feedEpNum >= feedEntry.episodes) {
          feedUpdates.watchStatus = "completed";
        }
        updateWatchlistTracking(feedAnimeId, feedUpdates);
        renderScheduleList();
        tickCountdowns();
      }
      return;
    }

    var dialogMarkEpBtn = event.target.closest("[data-dialog-mark-ep]");
    if (dialogMarkEpBtn) {
      var dAnimeId = dialogMarkEpBtn.getAttribute("data-dialog-anime-id");
      var dEpNum = Number(dialogMarkEpBtn.getAttribute("data-dialog-mark-ep")) || 0;
      var dEntry = dAnimeId ? getWatchlistEntry(dAnimeId) : null;
      if (dEntry && dEpNum > 0) {
        var targetEp = dEntry.episodesWatched >= dEpNum ? Math.max(0, dEpNum - 1) : dEpNum;
        var dUpdates = { episodesWatched: targetEp };
        if (targetEp > 0 && dEntry.watchStatus === "plan") {
          dUpdates.watchStatus = dEntry.episodes && targetEp >= dEntry.episodes ? "completed" : "watching";
        } else if (dEntry.episodes && targetEp >= dEntry.episodes) {
          dUpdates.watchStatus = "completed";
        }
        updateWatchlistTracking(
          dAnimeId,
          dUpdates,
          els.dialogContent ? els.dialogContent.querySelector("#tracker-feedback") : null
        );
        rerenderActiveDialogPreservingScroll(animeRegistry[dAnimeId] || dEntry);
      }
      return;
    }

    var actionBtn = event.target.closest("[data-action]");
    if (actionBtn) {
      var action = actionBtn.getAttribute("data-action");
      if (action === "clear-web-search") {
        resetAllCatalogFilters();
      } else if (action === "back-curated") {
        state.collection = "curated";
        state.genre = "All";
        state.error = "";
        renderGenreChips();
        renderLetterRail();
        renderDiscoverCatalog();
      } else if (action === "retry-web") {
        loadCollectionFromWeb(state.collection, true, false);
      } else if (action === "dismiss-cloud-notice") {
        state.cloudNotice = "";
        state.cloudNoticeRetryAuth = false;
        renderGlobalNotice();
        renderWatchlistNotice();
      } else if (action === "undo-watchlist-remove") {
        undoWatchlistRemove();
      } else if (action === "dismiss-watchlist-notice") {
        state.watchlistNoticeText = "";
        state.lastRemovedWatchlist = null;
        renderWatchlistNotice();
      }
      return;
    }

    var maintTabBtn = event.target.closest("[data-maint-tab]");
    if (maintTabBtn) {
      var nextMaintTab = maintTabBtn.getAttribute("data-maint-tab");
      if (nextMaintTab && nextMaintTab !== state.maintTab) {
        state.maintTab = nextMaintTab;
        state.maintFeedback = "";
        renderMaintenanceDialog();
        if (nextMaintTab === "health" && healthCheckResults.length === 0) {
          runHealthChecks();
        } else if (nextMaintTab === "security" && securityScanResults.length === 0) {
          runSecurityScan();
        }
      }
      return;
    }

    var maintActionBtn = event.target.closest("[data-maint-action]");
    if (maintActionBtn) {
      var mAction = maintActionBtn.getAttribute("data-maint-action");
      if (mAction === "run-health") {
        runHealthChecks();
      } else if (mAction === "run-heal") {
        runSelfHeal();
      } else if (mAction === "run-security") {
        runSecurityScan();
      } else if (mAction === "export-watchlist") {
        exportWatchlistBackup();
      } else if (mAction === "import-watchlist" && els.importWatchlistInput) {
        els.importWatchlistInput.value = "";
        els.importWatchlistInput.click();
      } else if (mAction === "clear-art-cache") {
        clearArtworkCache();
      } else if (mAction === "refresh-live") {
        refreshAllLiveData();
      } else if (mAction === "reset-prefs") {
        resetLocalPreferences();
      } else if (mAction === "copy-debug") {
        copyDiagnosticReport();
      } else if (mAction === "clear-debug") {
        debugLog = [];
        state.maintFeedback = "Debug log cleared.";
        renderMaintenanceDialog();
      }
      return;
    }

    var ribbonBtn = event.target.closest("[data-ribbon-action]");
    if (ribbonBtn) {
      var rAction = ribbonBtn.getAttribute("data-ribbon-action");
      if (rAction === "curated") {
        state.collection = "curated";
        state.genre = "All";
        state.webSeason = "";
        state.webYear = "";
        state.webLetter = "";
        state.error = "";
        if (els.seasonSelect) els.seasonSelect.value = "";
        if (els.yearSelect) els.yearSelect.value = "";
        renderGenreChips();
        renderLetterRail();
        loadCollectionFromWeb("curated", false, false);
        if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (rAction === "season") {
        var sInfo = getCurrentSeasonInfo();
        state.collection = "all";
        state.webSeason = sInfo.season;
        state.webYear = String(sInfo.year);
        state.genre = "All";
        state.webLetter = "";
        state.query = "";
        state.webSearchTerm = "";
        if (els.searchInput) els.searchInput.value = "";
        if (els.seasonSelect) els.seasonSelect.value = sInfo.season;
        if (els.yearSelect) els.yearSelect.value = String(sInfo.year);
        renderGenreChips();
        renderLetterRail();
        loadCollectionFromWeb("all", true, false);
        if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (rAction === "upcoming") {
        state.collection = "upcoming";
        state.genre = "All";
        state.webSourceFilter = "";
        if (els.sourceSelect) els.sourceSelect.value = "";
        renderGenreChips();
        renderLetterRail();
        loadCollectionFromWeb("upcoming", false, false);
        if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (rAction === "watchlist") {
        setTab("watchlist", true);
      } else if (rAction === "surprise") {
        pickSurpriseAnime();
      }
      return;
    }

    var spotlightModeBtn = event.target.closest("[data-spotlight-mode]");
    if (spotlightModeBtn) {
      var nextSpot = spotlightModeBtn.getAttribute("data-spotlight-mode") === "adaptations" ? "adaptations" : "upcoming";
      if (nextSpot !== state.spotlightMode) {
        state.spotlightMode = nextSpot;
        if (nextSpot === "upcoming") {
          loadUpcomingSpotlight();
        } else {
          renderUpcomingSpotlight();
        }
      }
      return;
    }

    var viewModeBtn = event.target.closest("[data-view-mode]");
    if (viewModeBtn) {
      var nextMode = viewModeBtn.getAttribute("data-view-mode") === "index" ? "index" : "grid";
      if (nextMode !== state.viewMode) {
        state.viewMode = nextMode;
        try {
          localStorage.setItem("anipick-view-mode", nextMode);
        } catch (e) {}
        renderDiscoverCatalog();
      }
      return;
    }

    var cwMarkBtn = event.target.closest("[data-cw-mark-ep]");
    if (cwMarkBtn) {
      var cwId = cwMarkBtn.getAttribute("data-cw-mark-ep");
      var cwEntry = cwId ? getWatchlistEntry(cwId) : null;
      if (cwEntry) {
        var maxEp = cwEntry.episodes && cwEntry.episodes > 0 ? cwEntry.episodes : 5000;
        var nextWatched = Math.min(maxEp, (cwEntry.episodesWatched || 0) + 1);
        var cwUpdates = { episodesWatched: nextWatched };
        if (cwEntry.episodes && nextWatched >= cwEntry.episodes) {
          cwUpdates.watchStatus = "completed";
        }
        updateWatchlistTracking(cwId, cwUpdates);
      }
      return;
    }

    var mainPosterImg = event.target.closest("#dialog-main-poster");
    if (mainPosterImg && state.activeDialogId) {
      var lbItem = animeRegistry[state.activeDialogId];
      if (lbItem) {
        openLightbox(lbItem, mainPosterImg);
      }
      return;
    }

    var lightboxNav = event.target.closest("[data-lightbox-step]");
    if (lightboxNav) {
      stepLightbox(Number(lightboxNav.getAttribute("data-lightbox-step")) || 0);
      return;
    }

    var closeLightboxTrigger = event.target.closest("[data-close-lightbox]");
    if (closeLightboxTrigger) {
      closeLightbox();
      return;
    }

    var paletteRowBtn = event.target.closest("[data-palette-idx]");
    if (paletteRowBtn) {
      var pIdx = parseInt(paletteRowBtn.getAttribute("data-palette-idx"), 10);
      if (!isNaN(pIdx) && state.paletteItems[pIdx]) {
        executePaletteItem(state.paletteItems[pIdx]);
      }
      return;
    }

    var closePaletteTrigger = event.target.closest("[data-close-palette]");
    if (closePaletteTrigger) {
      closePalette();
      return;
    }

    var closeMaintTrigger = event.target.closest("[data-close-maint]");
    if (closeMaintTrigger) {
      closeMaintenanceDialog();
      return;
    }

    var closeTrigger = event.target.closest("[data-close-dialog]");
    if (closeTrigger) {
      closeDialog();
    }
  });

  /* Delegated capture-phase image load & self-healing error handlers (zero inline JS attributes) */
  document.addEventListener(
    "load",
    function (event) {
      var target = event.target;
      if (!target || target.tagName !== "IMG") {
        return;
      }
      if (
        target.classList.contains("hero-poster") ||
        target.classList.contains("card-poster") ||
        target.classList.contains("feed-thumb-img") ||
        target.classList.contains("next-airing-poster") ||
        target.classList.contains("for-you-poster") ||
        target.classList.contains("dialog-cast-img") ||
        target.classList.contains("season-thumb-img") ||
        target.classList.contains("artwork-thumb-img") ||
        target.classList.contains("index-row-img") ||
        target.classList.contains("cw-poster") ||
        target.classList.contains("upcoming-poster")
      ) {
        target.classList.add("is-loaded");
      }
    },
    true
  );

  document.addEventListener(
    "error",
    function (event) {
      var target = event.target;
      if (!target || target.tagName !== "IMG") {
        return;
      }

      if (target.classList.contains("user-avatar")) {
        var initial = target.getAttribute("data-avatar-initial") || "A";
        var fallbackSpan = document.createElement("span");
        fallbackSpan.className = "user-avatar-fallback";
        fallbackSpan.setAttribute("aria-hidden", "true");
        fallbackSpan.textContent = initial;
        if (target.parentNode) {
          target.parentNode.replaceChild(fallbackSpan, target);
        }
        return;
      }

      if (
        target.classList.contains("dialog-banner-img") ||
        target.classList.contains("hero-banner-img") ||
        target.classList.contains("artwork-thumb-img")
      ) {
        if (target.parentElement) {
          target.parentElement.remove();
        }
        return;
      }

      if (
        target.classList.contains("dialog-cast-img") ||
        target.classList.contains("season-thumb-img")
      ) {
        target.remove();
        return;
      }

      var animeId = target.getAttribute("data-anime-id");
      var failedSrc = target.getAttribute("src") || "";
      if (animeId && animeRegistry[animeId]) {
        var item = animeRegistry[animeId];
        if (item.imageUrl === failedSrc) {
          item.imageUrl = "";
        }
        if (item.malId && artworkCache[String(item.malId)]) {
          if (artworkCache[String(item.malId)].imageUrl === failedSrc) {
            artworkCache[String(item.malId)].imageUrl = "";
            saveArtworkCache();
          }
        }
        var altPosters = item.malId ? picturesCache[item.malId] : null;
        if (Array.isArray(altPosters)) {
          for (var p = 0; p < altPosters.length; p++) {
            var altUrl = safeHttpUrl(altPosters[p]);
            if (altUrl && altUrl !== failedSrc && !target.getAttribute("data-healed-once")) {
              target.setAttribute("data-healed-once", "true");
              target.setAttribute("src", altUrl);
              selfHealStats.brokenPostersHealed++;
              recordDiagnostic("info", "self-heal", "Swapped broken poster for " + item.title);
              return;
            }
          }
        }
        selfHealStats.brokenPostersHealed++;
        recordDiagnostic("warn", "self-heal", "Removed unreachable poster and fell back to swatch for " + item.title);
      }

      target.remove();
    },
    true
  );

  /* On-demand System & Security Maintenance Dialog */
  function isMaintenanceDialogOpen() {
    if (!els.maintenanceDialog) {
      return false;
    }
    return supportsNativeDialog
      ? els.maintenanceDialog.open
      : els.maintenanceDialog.hasAttribute("open");
  }

  function runSecurityScan() {
    var checks = [];

    var isSecure =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    checks.push({
      name: "Transport security",
      ok: isSecure,
      status: isSecure ? "Pass" : "Notice",
      detail: isSecure
        ? "Running in a secure context (" + window.location.protocol + "//" + window.location.hostname + ")."
        : "Served over plain HTTP. Use HTTPS in production for authentication."
    });

    var xssProbe = '<img src=x onerror="alert(1)">';
    var escapedProbe = esc(xssProbe);
    var escOk = escapedProbe.indexOf("<") === -1 && escapedProbe.indexOf('"') === -1;
    checks.push({
      name: "HTML escaping (XSS defense)",
      ok: escOk,
      status: escOk ? "Pass" : "Check",
      detail: escOk
        ? "Template interpolations encode angle brackets, quotes, and ampersands."
        : "HTML escape helper failed verification."
    });

    var badProtoBlocked =
      safeHttpUrl("javascript:alert(1)") === "" &&
      safeHttpUrl("data:text/html,<script>alert(1)</script>") === "" &&
      safeHttpUrl("https://myanimelist.net/anime/1") !== "";
    checks.push({
      name: "URL protocol filter",
      ok: badProtoBlocked,
      status: badProtoBlocked ? "Pass" : "Check",
      detail: badProtoBlocked
        ? "Blocks javascript: and data: URIs while permitting verified https:// links."
        : "URL sanitizer check failed."
    });

    var badColorBlocked =
      safeHexColor("red; background:url(javascript:alert(1))") === "#24478F" &&
      safeHexColor("#24463C") === "#24463C";
    checks.push({
      name: "Color swatch CSS guard",
      ok: badColorBlocked,
      status: badColorBlocked ? "Pass" : "Check",
      detail: badColorBlocked
        ? "Strict 6-digit hex color validation prevents inline style injection."
        : "Color guard check failed."
    });

    var unsafeBlankLinks = 0;
    var blankLinks = document.querySelectorAll('a[target="_blank"]');
    for (var i = 0; i < blankLinks.length; i++) {
      var rel = (blankLinks[i].getAttribute("rel") || "").toLowerCase();
      if (rel.indexOf("noopener") === -1 || rel.indexOf("noreferrer") === -1) {
        unsafeBlankLinks++;
      }
    }
    checks.push({
      name: "External tab isolation",
      ok: unsafeBlankLinks === 0,
      status: unsafeBlankLinks === 0 ? "Pass" : "Check",
      detail:
        unsafeBlankLinks === 0
          ? "All " + blankLinks.length + " external links enforce rel=\"noopener noreferrer\"."
          : unsafeBlankLinks + " external link(s) missing noopener/noreferrer."
    });

    var inlineHandlerCount = 0;
    var allEls = document.querySelectorAll("*");
    for (var j = 0; j < allEls.length; j++) {
      var attrs = allEls[j].attributes;
      for (var a = 0; a < attrs.length; a++) {
        if (/^on[a-z]+$/i.test(attrs[a].name)) {
          inlineHandlerCount++;
        }
      }
    }
    checks.push({
      name: "Zero inline event handlers",
      ok: inlineHandlerCount === 0,
      status: inlineHandlerCount === 0 ? "Pass" : "Check",
      detail:
        inlineHandlerCount === 0
          ? "No inline onload/onerror/onclick DOM attributes detected across rendered markup."
          : inlineHandlerCount + " inline event handler attribute(s) detected."
    });

    var secretSuspect = false;
    try {
      for (var s = 0; s < localStorage.length; s++) {
        var key = localStorage.key(s) || "";
        if (key.indexOf("anipick-") === 0) {
          var val = localStorage.getItem(key) || "";
          if (/AIza[0-9A-Za-z_-]{20,}|BEGIN PRIVATE KEY|sk-[A-Za-z0-9]{20,}/.test(val)) {
            secretSuspect = true;
          }
        }
      }
    } catch (e) {}
    checks.push({
      name: "Browser storage hygiene",
      ok: !secretSuspect,
      status: !secretSuspect ? "Pass" : "Check",
      detail: !secretSuspect
        ? "No API secrets or private credentials stored in AniPick localStorage keys."
        : "Unexpected credential-like string found in browser storage."
    });

    var authCheckOk = Boolean(window.AniPickCloud && window.AniPickCloud.isAvailable());
    checks.push({
      name: "Account & Firestore isolation",
      ok: authCheckOk,
      status: authCheckOk ? "Pass" : "Notice",
      detail: state.user
        ? "Signed in via Firebase Auth; cloud watchlist queries are scoped to your owner ID and protected by Firestore rules."
        : authCheckOk
          ? "Guest mode active; Firebase Auth and owner-scoped Firestore rules are ready for Google sign-in."
          : "Cloud auth module is unavailable; running safely in local-only mode."
    });

    securityScanResults = checks;
    recordDiagnostic("info", "security", "Completed 8-point security scan");
    if (state.maintOpen) {
      renderMaintenanceDialog();
    }
  }

  function runHealthChecks() {
    state.maintBusy = true;
    state.maintFeedback = "";
    renderMaintenanceDialog();

    var results = [];
    var storageOk = true;
    try {
      localStorage.setItem("anipick-health-probe", "1");
      localStorage.removeItem("anipick-health-probe");
    } catch (e) {
      storageOk = false;
    }
    results.push({
      name: "Browser storage & watchlist",
      ok: storageOk,
      status: storageOk ? "Healthy" : "Limited",
      detail: storageOk
        ? watchlist.length + " watchlist item(s) tracked; " + selfHealStats.storageRepairs + " automatic repair(s) applied."
        : "Browser storage is blocked; data persists only for the current tab session."
    });

    var artKeys = Object.keys(artworkCache).length;
    results.push({
      name: "Poster & artwork cache",
      ok: true,
      status: artKeys > 0 ? "Healthy" : "Warming",
      detail:
        artKeys +
        " cached title artwork record(s); " +
        selfHealStats.brokenPostersHealed +
        " broken poster(s) auto-healed."
    });

    var cloudDiag =
      window.AniPickCloud && typeof window.AniPickCloud.getDiagnostics === "function"
        ? window.AniPickCloud.getDiagnostics()
        : null;

    var cloudProbe =
      window.AniPickCloud && typeof window.AniPickCloud.checkConnection === "function"
        ? window.AniPickCloud.checkConnection()
        : Promise.resolve("error");

    var jikanProbe = resilientFetch(
      API_BASE + "/seasons/now?sfw=true&limit=1",
      { headers: { Accept: "application/json" } },
      "Jikan health probe"
    )
      .then(function () {
        return true;
      })
      .catch(function () {
        return false;
      });

    var anilistProbe = resilientFetch(
      ANILIST_API,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: "query { Page(page:1, perPage:1) { pageInfo { total } } }" })
      },
      "AniList health probe"
    )
      .then(function () {
        return true;
      })
      .catch(function () {
        return false;
      });

    Promise.all([cloudProbe, jikanProbe, anilistProbe]).then(function (outcomes) {
      var cloudStatus = outcomes[0];
      var jikanOk = outcomes[1];
      var anilistOk = outcomes[2];
      var cloudHealthy = Boolean(cloudDiag && cloudDiag.initialized && cloudStatus === "connected");

      results.push({
        name: "Google Auth & Cloud Firestore",
        ok: cloudHealthy,
        status: cloudHealthy ? "Healthy" : cloudDiag && cloudDiag.initialized ? "Offline" : "Check",
        detail: cloudDiag && cloudDiag.initialized
          ? "Project " +
            cloudDiag.projectId +
            " · " +
            (state.user ? "Signed in" : "Ready for sign-in") +
            " · " +
            cloudDiag.pendingRetries +
            " queued retry(s)."
          : "Firebase client did not initialize: " +
            (window.AniPickCloud && window.AniPickCloud.getInitError
              ? window.AniPickCloud.getInitError() || "unavailable"
              : "unavailable")
      });

      results.push({
        name: "MyAnimeList catalog API (Jikan)",
        ok: jikanOk,
        status: jikanOk ? "Healthy" : "Degraded",
        detail: jikanOk
          ? "Live charts and search reachable (" + selfHealStats.apiRetries + " automatic retries used)."
          : "Could not reach Jikan right now; curated 36-title library remains available offline."
      });

      results.push({
        name: "AniList schedule & artwork API",
        ok: anilistOk,
        status: anilistOk ? "Healthy" : "Fallback",
        detail: anilistOk
          ? "Live airing countdowns and high-res poster hydration reachable."
          : "Using built-in weekly fallback schedule until AniList responds."
      });

      healthCheckResults = results;
      state.maintBusy = false;
      recordDiagnostic("info", "health", "Completed 5-point system health check");
      if (state.maintOpen) {
        renderMaintenanceDialog();
      }
    });
  }

  function runSelfHeal() {
    state.maintBusy = true;
    state.maintFeedback = "Running automated self-heal...";
    renderMaintenanceDialog();

    var repairedCount = repairLocalStorage();
    var removedBadUrls = 0;
    for (var key in artworkCache) {
      if (Object.prototype.hasOwnProperty.call(artworkCache, key)) {
        var rec = artworkCache[key];
        if (!rec || (!safeHttpUrl(rec.imageUrl) && !safeHttpUrl(rec.bannerImage))) {
          delete artworkCache[key];
          removedBadUrls++;
        }
      }
    }
    if (removedBadUrls > 0) {
      saveArtworkCache();
    }

    var flushPromise =
      window.AniPickCloud && typeof window.AniPickCloud.flushRetryQueue === "function"
        ? window.AniPickCloud.flushRetryQueue()
        : Promise.resolve({ replayed: 0, remaining: 0 });

    var hydratePromise = batchHydrateArtworkFromAniList(ANIME, function () {
      renderHero();
      if (state.collection === "curated" && !state.webSearchTerm) {
        renderDiscoverCatalog();
      }
      renderWatchlist();
    });

    Promise.all([flushPromise, hydratePromise]).then(function (res) {
      var flushRes = res[0] || { replayed: 0, remaining: 0 };
      if (state.error) {
        loadCollectionFromWeb(state.collection, true, false);
      }
      if (state.scheduleUsingFallback || !airingSchedule) {
        ensureLiveFeedLoaded(true);
      }
      state.maintFeedback =
        "Self-heal completed: " +
        repairedCount +
        " storage fix(es), " +
        removedBadUrls +
        " dead cache record(s) purged, " +
        flushRes.replayed +
        " cloud write(s) replayed.";
      recordDiagnostic("info", "self-heal", state.maintFeedback);
      runHealthChecks();
    });
  }

  function exportWatchlistBackup() {
    var payload = {
      app: "AniPick",
      version: 1,
      exportedAt: new Date().toISOString(),
      watchlist: watchlist
    };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json"
      });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "anipick-watchlist-backup.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      state.maintFeedback = "Exported " + watchlist.length + " watchlist title(s) to JSON.";
      recordDiagnostic("info", "maintenance", state.maintFeedback);
    } catch (e) {
      state.maintFeedback = "Could not create backup file in this browser.";
    }
    renderMaintenanceDialog();
  }

  function csvEscape(value) {
    var s = String(value == null ? "" : value);
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportWatchlistCsv() {
    var headers = ["Title", "Status", "Episodes Watched", "Total Episodes", "Your Rating", "Catalog Score", "Studio", "Year", "Format", "Notes"];
    var rows = [headers.join(",")];
    for (var i = 0; i < watchlist.length; i++) {
      var entry = watchlist[i];
      var reg = animeRegistry[entry.id] || entry;
      rows.push(
        [
          csvEscape(reg.title || entry.title || ""),
          csvEscape(entry.watchStatus || "plan"),
          csvEscape(entry.episodesWatched || 0),
          csvEscape(reg.episodes || entry.episodes || ""),
          csvEscape(entry.userRating > 0 ? entry.userRating : ""),
          csvEscape(reg.score || entry.score || ""),
          csvEscape(reg.studio || entry.studio || ""),
          csvEscape(reg.year || entry.year || ""),
          csvEscape(reg.type || entry.type || ""),
          csvEscape(entry.notes || "")
        ].join(",")
      );
    }
    try {
      var blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "anipick-watchlist.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      state.watchlistNoticeText = "Exported " + watchlist.length + " watchlist title(s) to CSV.";
      state.lastRemovedWatchlist = null;
      renderWatchlistNotice();
    } catch (e) {
      state.watchlistNoticeText = "Could not create CSV export in this browser.";
      renderWatchlistNotice();
    }
  }

  function mapMalStatus(rawStatus) {
    var s = String(rawStatus || "").trim().toLowerCase();
    if (s === "watching" || s === "1" || s === "current") {
      return "watching";
    }
    if (s === "completed" || s === "2") {
      return "completed";
    }
    if (s === "dropped" || s === "4") {
      return "dropped";
    }
    return "plan";
  }

  function parseMalXmlExport(xmlText) {
    var parser = new DOMParser();
    var doc = parser.parseFromString(xmlText, "text/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
      throw new Error("Invalid MAL XML file");
    }
    var animeNodes = doc.getElementsByTagName("anime");
    if (!animeNodes || animeNodes.length === 0) {
      throw new Error("No anime entries found in XML");
    }
    function readXmlTag(xmlNode, tagName) {
      var found = xmlNode.getElementsByTagName(tagName);
      return found && found[0] && found[0].textContent ? found[0].textContent.trim() : "";
    }
    var items = [];
    for (var i = 0; i < animeNodes.length; i++) {
      var node = animeNodes[i];
      var malIdNum = parseInt(readXmlTag(node, "series_animedb_id"), 10);
      var title = readXmlTag(node, "series_title");
      if (!malIdNum || malIdNum <= 0 || !title) {
        continue;
      }
      var totalEpsNum = parseInt(readXmlTag(node, "series_episodes"), 10);
      var watchedNum = parseInt(readXmlTag(node, "my_watched_episodes"), 10);
      var scoreNum = parseInt(readXmlTag(node, "my_score"), 10);
      var notesVal = readXmlTag(node, "my_comments");
      items.push({
        id: "mal-" + malIdNum,
        malId: malIdNum,
        title: title,
        type: readXmlTag(node, "series_type") || "TV",
        episodes: totalEpsNum > 0 ? totalEpsNum : null,
        watchStatus: mapMalStatus(readXmlTag(node, "my_status")),
        episodesWatched: watchedNum > 0 ? watchedNum : 0,
        userRating: scoreNum >= 1 && scoreNum <= 10 ? scoreNum : 0,
        notes: notesVal.slice(0, 500),
        swatch: pickSwatchForId(malIdNum)
      });
    }
    return items;
  }

  function extractJsonImportItems(parsed) {
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && Array.isArray(parsed.watchlist)) {
      return parsed.watchlist;
    }
    if (parsed && Array.isArray(parsed.lists)) {
      var flattened = [];
      for (var i = 0; i < parsed.lists.length; i++) {
        var list = parsed.lists[i];
        var entries = list && Array.isArray(list.entries) ? list.entries : [];
        for (var j = 0; j < entries.length; j++) {
          var ent = entries[j];
          var media = ent && ent.media ? ent.media : ent;
          var alId = media && media.id ? Number(media.id) : null;
          var malId = media && media.idMal ? Number(media.idMal) : null;
          var idStr = malId ? "mal-" + malId : alId ? "al-" + alId : "";
          var titleStr =
            (media && media.title && (media.title.english || media.title.romaji || media.title.userPreferred)) ||
            (ent && ent.title) ||
            "";
          if (!idStr || !titleStr) {
            continue;
          }
          flattened.push({
            id: idStr,
            malId: malId,
            anilistId: alId,
            title: titleStr,
            episodes: media && media.episodes != null ? media.episodes : null,
            watchStatus: mapMalStatus(ent.status || list.status || list.name),
            episodesWatched: ent.progress || 0,
            userRating: ent.score && ent.score <= 10 ? Math.round(ent.score) : 0,
            notes: ent.notes || "",
            swatch: pickSwatchForId(malId || alId || flattened.length + 1)
          });
        }
      }
      return flattened;
    }
    return null;
  }

  function importWatchlistBackupFile(file) {
    if (!file) {
      return;
    }
    if (file.size > 1500 * 1024) {
      var tooBigMsg = "Import file is too large (maximum 1.5 MB).";
      state.maintFeedback = tooBigMsg;
      state.watchlistNoticeText = tooBigMsg;
      renderWatchlistNotice();
      renderMaintenanceDialog();
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || "");
        var trimmed = text.trim();
        var isXml =
          (file.name && file.name.toLowerCase().slice(-4) === ".xml") ||
          trimmed.charAt(0) === "<";

        var rawItems = isXml
          ? parseMalXmlExport(text)
          : extractJsonImportItems(JSON.parse(text));

        if (!rawItems) {
          throw new Error("Invalid import format");
        }

        var existingIds = {};
        for (var i = 0; i < watchlist.length; i++) {
          existingIds[watchlist[i].id] = true;
        }

        var addedEntries = [];
        for (var j = 0; j < rawItems.length && watchlist.length < 100; j++) {
          var raw = rawItems[j];
          if (!raw || typeof raw.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(raw.id)) {
            continue;
          }
          if (existingIds[raw.id]) {
            continue;
          }
          var clean = normalizeWatchlistEntry(raw);
          if (clean) {
            existingIds[clean.id] = true;
            watchlist.unshift(clean);
            addedEntries.push(clean);
          }
        }

        if (!state.user) {
          persistWatchlistLocal();
        } else if (window.AniPickCloud && addedEntries.length > 0) {
          addedEntries.forEach(function (entry, idx) {
            window.setTimeout(function () {
              window.AniPickCloud.createWatchlistItem(entry).catch(handleCloudError);
            }, idx * 55);
          });
        }

        syncWatchlistBadge();
        renderWatchlist();
        renderHero();
        renderForYouRecommendations();
        if (state.tab === "feed") {
          renderLiveFeed();
        }

        var summaryMsg =
          addedEntries.length > 0
            ? "Imported " + addedEntries.length + " title(s) into your watchlist." + (watchlist.length >= 100 ? " Watchlist cap (100 titles) reached." : "")
            : "No new titles were added (all entries already exist or were skipped).";

        state.maintFeedback = summaryMsg;
        state.watchlistNoticeText = summaryMsg;
        renderWatchlistNotice();
        recordDiagnostic("info", "maintenance", summaryMsg);

        if (addedEntries.length > 0) {
          batchHydrateArtworkFromAniList(addedEntries, function () {
            renderWatchlist();
            renderForYouRecommendations();
          });
        }
      } catch (err) {
        var errMsg = "Could not import file: please choose a valid AniPick JSON or MyAnimeList XML export.";
        state.maintFeedback = errMsg;
        state.watchlistNoticeText = errMsg;
        renderWatchlistNotice();
        recordDiagnostic("warn", "maintenance", "Rejected invalid watchlist import");
      }
      renderMaintenanceDialog();
    };
    reader.readAsText(file);
  }

  function clearArtworkCache() {
    artworkCache = {};
    picturesCache = {};
    try {
      sessionStorage.removeItem(ARTWORK_CACHE_KEY);
    } catch (e) {}
    state.maintFeedback = "Cleared cached posters. Re-hydrating official artwork...";
    recordDiagnostic("info", "maintenance", "Artwork cache cleared");
    renderMaintenanceDialog();
    batchHydrateArtworkFromAniList(ANIME, function () {
      renderHero();
      if (state.collection === "curated" && !state.webSearchTerm) {
        renderDiscoverCatalog();
      }
      renderWatchlist();
      renderForYouRecommendations();
    });
  }

  function refreshAllLiveData() {
    airingSchedule = null;
    webCatalogCache = {};
    detailLoaded = {};
    anilistDetailLoaded = {};
    delete collectionCache.airing;
    delete collectionCache.top;
    delete collectionCache.upcoming;
    delete collectionCache.movies;
    if (state.collection !== "curated") {
      loadCollectionFromWeb(state.collection, true, false);
    } else {
      loadAllAnimeCatalog({ force: true, append: false });
    }
    ensureLiveFeedLoaded(true);
    state.maintFeedback = "Refreshed full web catalog, seasonal charts, and airing countdowns.";
    recordDiagnostic("info", "maintenance", "Triggered live data refresh");
    renderMaintenanceDialog();
  }

  function resetLocalPreferences() {
    try {
      localStorage.removeItem(THEME_KEY);
    } catch (e) {}
    els.root.removeAttribute("data-theme");
    syncThemeButton();
    state.collection = "all";
    state.genre = "All";
    state.sort = "default";
    state.webSeason = "";
    state.webYear = "";
    state.webType = "";
    state.webStatus = "";
    state.webLetter = "";
    state.query = "";
    state.webSearchTerm = "";
    if (els.searchInput) {
      els.searchInput.value = "";
    }
    if (els.seasonSelect) {
      els.seasonSelect.value = "";
    }
    if (els.yearSelect) {
      els.yearSelect.value = "";
    }
    if (els.sortSelect) {
      els.sortSelect.value = "default";
    }
    if (els.typeSelect) {
      els.typeSelect.value = "";
    }
    if (els.statusSelect) {
      els.statusSelect.value = "";
    }
    renderGenreChips();
    renderLetterRail();
    renderDiscoverCatalog();
    loadAllAnimeCatalog({ force: false, append: false });
    state.maintFeedback = "Reset local theme and discovery filters to defaults.";
    recordDiagnostic("info", "maintenance", "Reset local preferences");
    renderMaintenanceDialog();
  }

  function copyDiagnosticReport() {
    var lines = [
      "AniPick Diagnostic Report (" + new Date().toISOString() + ")",
      "Origin: " + window.location.origin,
      "Online: " + String(navigator.onLine),
      "Watchlist items: " + watchlist.length,
      "Self-heal counters: storage=" +
        selfHealStats.storageRepairs +
        ", posters=" +
        selfHealStats.brokenPostersHealed +
        ", retries=" +
        selfHealStats.apiRetries +
        ", reconnects=" +
        selfHealStats.reconnectSyncs,
      "Recent events:"
    ];
    for (var i = 0; i < debugLog.length; i++) {
      var e = debugLog[i];
      lines.push(
        "[" + new Date(e.ts).toLocaleTimeString() + "] [" + e.level + "] [" + e.source + "] " + e.message
      );
    }
    var report = lines.join("\n");
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(report)
        .then(function () {
          state.maintFeedback = "Diagnostic report copied to clipboard.";
          renderMaintenanceDialog();
        })
        .catch(function () {
          state.maintFeedback = "Clipboard permission unavailable in this browser.";
          renderMaintenanceDialog();
        });
    } else {
      state.maintFeedback = "Clipboard API unavailable in this browser.";
      renderMaintenanceDialog();
    }
  }

  function renderMaintenanceDialog() {
    if (!els.maintenanceContent) {
      return;
    }

    var feedbackHtml = state.maintFeedback
      ? '<p class="maint-feedback" role="status">' + esc(state.maintFeedback) + "</p>"
      : "";

    var bodyHtml = "";
    if (state.maintTab === "health") {
      var rowsHtml = "";
      if (healthCheckResults.length === 0) {
        rowsHtml =
          '<li class="check-row"><div class="check-copy"><p class="check-name">Checking system health...</p><p class="check-detail">Verifying storage, cloud authentication, and live anime APIs.</p></div><span class="check-status">Checking</span></li>';
      } else {
        for (var i = 0; i < healthCheckResults.length; i++) {
          var hc = healthCheckResults[i];
          rowsHtml +=
            '<li class="check-row">' +
            '<div class="check-copy">' +
            '<p class="check-name">' +
            esc(hc.name) +
            "</p>" +
            '<p class="check-detail">' +
            esc(hc.detail) +
            "</p>" +
            "</div>" +
            '<span class="check-status ' +
            (hc.ok ? "check-status-ok" : "check-status-warn") +
            '">' +
            esc(hc.status) +
            "</span>" +
            "</li>";
        }
      }
      bodyHtml =
        '<div class="maint-summary-bar">' +
        '<p class="maint-summary-text">Auto-healing retries API timeouts, repairs storage, swaps broken posters, and replays offline cloud writes.</p>' +
        '<div class="global-notice-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="run-health"' +
        (state.maintBusy ? " disabled" : "") +
        ">Re-check</button>" +
        '<button type="button" class="btn-primary btn-compact" data-maint-action="run-heal"' +
        (state.maintBusy ? " disabled" : "") +
        ">Run auto-heal</button>" +
        "</div>" +
        "</div>" +
        feedbackHtml +
        '<ul class="check-list">' +
        rowsHtml +
        "</ul>";
    } else if (state.maintTab === "security") {
      var passed = 0;
      var secRows = "";
      for (var s = 0; s < securityScanResults.length; s++) {
        var sc = securityScanResults[s];
        if (sc.ok) {
          passed++;
        }
        secRows +=
          '<li class="check-row">' +
          '<div class="check-copy">' +
          '<p class="check-name">' +
          esc(sc.name) +
          "</p>" +
          '<p class="check-detail">' +
          esc(sc.detail) +
          "</p>" +
          "</div>" +
          '<span class="check-status ' +
          (sc.ok ? "check-status-ok" : "check-status-warn") +
          '">' +
          esc(sc.status) +
          "</span>" +
          "</li>";
      }
      bodyHtml =
        '<div class="maint-summary-bar">' +
        '<p class="maint-summary-text">' +
        esc(passed) +
        " of " +
        esc(securityScanResults.length) +
        " live client security checks passing</p>" +
        '<button type="button" class="btn-primary btn-compact" data-maint-action="run-security">Re-run scan</button>' +
        "</div>" +
        feedbackHtml +
        '<ul class="check-list">' +
        secRows +
        "</ul>";
    } else if (state.maintTab === "maintenance") {
      bodyHtml =
        feedbackHtml +
        '<div class="maint-actions-grid">' +
        '<div class="maint-action-card">' +
        '<div><p class="maint-action-title">Export watchlist backup</p><p class="maint-action-desc">Download your saved titles, episode progress, ratings, and notes as a portable JSON file.</p></div>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="export-watchlist">Export JSON</button>' +
        "</div>" +
        '<div class="maint-action-card">' +
        '<div><p class="maint-action-title">Import watchlist backup</p><p class="maint-action-desc">Restore titles from a validated AniPick JSON or MyAnimeList XML export (up to 1.5 MB) and sync to your account.</p></div>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="import-watchlist">Import JSON / XML</button>' +
        "</div>" +
        '<div class="maint-action-card">' +
        '<div><p class="maint-action-title">Rebuild poster cache</p><p class="maint-action-desc">Clear cached session artwork and re-fetch fresh official posters from AniList.</p></div>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="clear-art-cache">Clear cache</button>' +
        "</div>" +
        '<div class="maint-action-card">' +
        '<div><p class="maint-action-title">Refresh live schedules</p><p class="maint-action-desc">Reload live seasonal charts and episode broadcast countdowns from web sources.</p></div>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="refresh-live">Refresh data</button>' +
        "</div>" +
        '<div class="maint-action-card">' +
        '<div><p class="maint-action-title">Reset local preferences</p><p class="maint-action-desc">Restore default theme following system settings and clear active catalog filters.</p></div>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="reset-prefs">Reset preferences</button>' +
        "</div>" +
        "</div>";
    } else {
      var logItems = "";
      if (debugLog.length === 0) {
        logItems = '<li class="debug-log-entry">No diagnostic events recorded yet.</li>';
      } else {
        for (var d = 0; d < debugLog.length; d++) {
          var item = debugLog[d];
          var t = new Date(item.ts).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
          });
          logItems +=
            '<li class="debug-log-entry">' +
            '<span class="debug-log-time">' +
            esc(t) +
            "</span>" +
            '<span class="debug-log-source">[' +
            esc(item.source) +
            "]</span>" +
            esc(item.message) +
            "</li>";
        }
      }
      bodyHtml =
        '<div class="maint-summary-bar">' +
        '<p class="maint-summary-text">' +
        esc(debugLog.length) +
        " recent event(s) · secrets and credentials are never logged</p>" +
        '<div class="global-notice-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="copy-debug">Copy report</button>' +
        '<button type="button" class="btn-secondary btn-compact" data-maint-action="clear-debug">Clear log</button>' +
        "</div>" +
        "</div>" +
        feedbackHtml +
        '<ul class="debug-log-box">' +
        logItems +
        "</ul>";
    }

    els.maintenanceContent.innerHTML =
      '<div class="maint-header">' +
      "<div>" +
      '<h2 id="maintenance-title" class="maint-title">System &amp; security</h2>' +
      '<p class="maint-subtitle">Self-healing checks, live security scan, data maintenance, and debug events</p>' +
      "</div>" +
      '<button type="button" class="maint-close" data-close-maint aria-label="Close system and security dialog">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 6 6 18"></path>' +
      '<path d="m6 6 12 12"></path>' +
      "</svg>" +
      "</button>" +
      "</div>" +
      '<div class="maint-tabs" role="tablist" aria-label="System tools">' +
      '<button type="button" class="maint-tab" role="tab" data-maint-tab="health" aria-selected="' +
      (state.maintTab === "health" ? "true" : "false") +
      '">Self-heal</button>' +
      '<button type="button" class="maint-tab" role="tab" data-maint-tab="security" aria-selected="' +
      (state.maintTab === "security" ? "true" : "false") +
      '">Security scan</button>' +
      '<button type="button" class="maint-tab" role="tab" data-maint-tab="maintenance" aria-selected="' +
      (state.maintTab === "maintenance" ? "true" : "false") +
      '">Maintenance</button>' +
      '<button type="button" class="maint-tab" role="tab" data-maint-tab="debug" aria-selected="' +
      (state.maintTab === "debug" ? "true" : "false") +
      '">Debug log</button>' +
      "</div>" +
      '<div class="maint-body">' +
      bodyHtml +
      "</div>";
  }

  function openMaintenanceDialog(triggerEl) {
    if (!els.maintenanceDialog) {
      return;
    }
    state.maintLastTrigger = triggerEl || document.activeElement;
    state.maintOpen = true;
    state.maintFeedback = "";
    renderMaintenanceDialog();

    if (supportsNativeDialog) {
      if (!els.maintenanceDialog.open) {
        els.maintenanceDialog.showModal();
      }
    } else {
      els.maintenanceDialog.setAttribute("open", "");
      els.maintenanceDialog.classList.add("dialog-fallback-open");
      els.dialogBackdrop.hidden = false;
      document.body.style.overflow = "hidden";
    }

    var closeBtn = els.maintenanceContent.querySelector("[data-close-maint]");
    if (closeBtn) {
      closeBtn.focus();
    }

    if (state.maintTab === "health") {
      runHealthChecks();
    } else if (state.maintTab === "security") {
      runSecurityScan();
    }
  }

  function closeMaintenanceDialog() {
    if (!els.maintenanceDialog) {
      return;
    }
    state.maintOpen = false;
    if (supportsNativeDialog) {
      if (els.maintenanceDialog.open) {
        els.maintenanceDialog.close();
      }
    } else {
      els.maintenanceDialog.removeAttribute("open");
      els.maintenanceDialog.classList.remove("dialog-fallback-open");
      els.dialogBackdrop.hidden = true;
      document.body.style.overflow = "";
    }
    if (state.maintLastTrigger && typeof state.maintLastTrigger.focus === "function") {
      state.maintLastTrigger.focus();
      state.maintLastTrigger = null;
    }
  }

  if (els.openMaintenanceBtn) {
    els.openMaintenanceBtn.addEventListener("click", function () {
      openMaintenanceDialog(els.openMaintenanceBtn);
    });
  }

  if (els.importWatchlistInput) {
    els.importWatchlistInput.addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (file) {
        importWatchlistBackupFile(file);
      }
    });
  }

  /* Backdrop click & Escape handling for dialogs */
  els.dialog.addEventListener("click", function (event) {
    if (event.target === els.dialog) {
      closeDialog();
    }
  });

  els.dialog.addEventListener("close", function () {
    state.activeDialogId = null;
    state.activePosterUrl = "";
    state.trailerOpenId = "";
    state.dialogHistory = [];
    if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
      state.lastTrigger.focus();
      state.lastTrigger = null;
    }
  });

  if (els.maintenanceDialog) {
    els.maintenanceDialog.addEventListener("click", function (event) {
      if (event.target === els.maintenanceDialog) {
        closeMaintenanceDialog();
      }
    });

    els.maintenanceDialog.addEventListener("close", function () {
      state.maintOpen = false;
      if (state.maintLastTrigger && typeof state.maintLastTrigger.focus === "function") {
        state.maintLastTrigger.focus();
        state.maintLastTrigger = null;
      }
    });
  }

  /* Poster Lightbox */
  function isLightboxOpen() {
    if (!els.lightboxDialog) return false;
    return supportsNativeDialog ? els.lightboxDialog.open : els.lightboxDialog.hasAttribute("open");
  }

  function openLightbox(item, triggerEl) {
    if (!els.lightboxDialog || !els.lightboxContent) return;
    var posters = collectDialogPosters(item);
    if (posters.length === 0) return;
    var activeUrl = state.activePosterUrl && posters.indexOf(state.activePosterUrl) !== -1 ? state.activePosterUrl : posters[0];
    state.lightboxPosters = posters;
    state.lightboxIndex = Math.max(0, posters.indexOf(activeUrl));
    state.lightboxTitle = item.title || "Poster";
    state.lightboxLastTrigger = triggerEl || document.activeElement;
    state.lightboxOpen = true;
    renderLightbox();
    if (supportsNativeDialog) {
      if (!els.lightboxDialog.open) els.lightboxDialog.showModal();
    } else {
      els.lightboxDialog.setAttribute("open", "");
    }
  }

  function closeLightbox() {
    if (!els.lightboxDialog) return;
    state.lightboxOpen = false;
    if (supportsNativeDialog) {
      if (els.lightboxDialog.open) els.lightboxDialog.close();
    } else {
      els.lightboxDialog.removeAttribute("open");
    }
    if (state.lightboxLastTrigger && typeof state.lightboxLastTrigger.focus === "function") {
      try { state.lightboxLastTrigger.focus(); } catch (e) {}
    }
  }

  function stepLightbox(delta) {
    if (!state.lightboxPosters.length) return;
    state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxPosters.length) % state.lightboxPosters.length;
    renderLightbox();
  }

  function renderLightbox() {
    if (!els.lightboxContent || !state.lightboxPosters.length) return;
    var url = safeHttpUrl(state.lightboxPosters[state.lightboxIndex]);
    var total = state.lightboxPosters.length;
    var navHtml =
      total > 1
        ? '<div class="lightbox-nav">' +
          '<button type="button" class="lightbox-nav-btn" data-lightbox-step="-1" aria-label="Previous poster">&#8592; Prev</button>' +
          '<span class="lightbox-counter">' + esc(state.lightboxIndex + 1) + " / " + esc(total) + "</span>" +
          '<button type="button" class="lightbox-nav-btn" data-lightbox-step="1" aria-label="Next poster">Next &#8594;</button>' +
          "</div>"
        : "";
    els.lightboxContent.innerHTML =
      '<div class="lightbox-topbar">' +
      '<p class="lightbox-title">' + esc(state.lightboxTitle) + "</p>" +
      '<button type="button" class="lightbox-close-btn" data-close-lightbox aria-label="Close poster viewer">Close</button>' +
      "</div>" +
      '<div class="lightbox-stage">' +
      '<img class="lightbox-img" src="' + esc(url) + '" alt="' + esc(state.lightboxTitle) + ' artwork" referrerpolicy="no-referrer" />' +
      "</div>" +
      navHtml;
  }

  if (els.lightboxDialog) {
    els.lightboxDialog.addEventListener("click", function (event) {
      if (event.target === els.lightboxDialog) {
        closeLightbox();
      }
    });
    els.lightboxDialog.addEventListener("close", function () {
      state.lightboxOpen = false;
    });
  }

  /* Command Palette */
  function isPaletteOpen() {
    if (!els.paletteDialog) return false;
    return supportsNativeDialog ? els.paletteDialog.open : els.paletteDialog.hasAttribute("open");
  }

  function openPalette(triggerEl) {
    if (!els.paletteDialog || !els.paletteInput) return;
    state.paletteLastTrigger = triggerEl || document.activeElement;
    state.paletteOpen = true;
    state.paletteActiveIdx = 0;
    els.paletteInput.value = "";
    renderPaletteResults("");
    if (supportsNativeDialog) {
      if (!els.paletteDialog.open) els.paletteDialog.showModal();
    } else {
      els.paletteDialog.setAttribute("open", "");
    }
    window.setTimeout(function () {
      if (els.paletteInput) els.paletteInput.focus();
    }, 20);
  }

  function closePalette() {
    if (!els.paletteDialog) return;
    state.paletteOpen = false;
    if (supportsNativeDialog) {
      if (els.paletteDialog.open) els.paletteDialog.close();
    } else {
      els.paletteDialog.removeAttribute("open");
    }
    if (state.paletteLastTrigger && typeof state.paletteLastTrigger.focus === "function") {
      try { state.paletteLastTrigger.focus(); } catch (e) {}
    }
  }

  function buildPaletteItems(query) {
    var q = String(query || "").trim().toLowerCase();
    var actions = [
      { kind: "action", id: "discover", label: "Go to Discover", meta: "Navigation" },
      { kind: "action", id: "roulette", label: "Open Watch Tonight picker", meta: "Interactive selector" },
      { kind: "action", id: "compare", label: "Open Compare Studio", meta: (state.compareIds.length || 0) + " selected" },
      { kind: "action", id: "preset-masterpieces", label: "Preset: Acclaimed masterpieces (9.0+)", meta: "Mood filter" },
      { kind: "action", id: "preset-short", label: "Preset: Short binge (≤ 13 eps)", meta: "Mood filter" },
      { kind: "action", id: "preset-cozy", label: "Preset: Cozy & warm", meta: "Mood filter" },
      { kind: "action", id: "upcoming", label: "Browse Upcoming releases", meta: "Coming soon" },
      { kind: "action", id: "adaptations", label: "Browse Manga & Novel adaptations", meta: "Source filter" },
      { kind: "action", id: "feed", label: "Go to Daily feed", meta: "Schedule & countdowns" },
      { kind: "action", id: "watchlist", label: "Go to Watchlist", meta: watchlist.length + " saved" },
      { kind: "action", id: "surprise", label: "Surprise me", meta: "Open a random anime" },
      { kind: "action", id: "view-toggle", label: state.viewMode === "index" ? "Switch to Grid view" : "Switch to Index view", meta: "Catalog layout" },
      { kind: "action", id: "theme", label: "Toggle light / dark theme", meta: "Appearance" },
      { kind: "action", id: "shortcuts", label: "Show keyboard shortcuts", meta: "Press ?" },
      { kind: "action", id: "export-csv", label: "Export watchlist to CSV", meta: "Backup" },
      { kind: "action", id: "export-json", label: "Export watchlist to JSON", meta: "Backup" },
      { kind: "action", id: "maint", label: "Open System & security", meta: "Diagnostics" }
    ];

    var items = [];
    var seen = {};
    var regKeys = Object.keys(animeRegistry);
    for (var i = 0; i < regKeys.length; i++) {
      var a = animeRegistry[regKeys[i]];
      if (!a || !a.title || seen[a.id]) continue;
      if (q && (a.title + " " + (a.studio || "") + " " + (a.year || "")).toLowerCase().indexOf(q) === -1) continue;
      seen[a.id] = true;
      var savedEntry = getWatchlistEntry(a.id);
      items.push({
        kind: "anime",
        id: a.id,
        label: a.title,
        meta: (savedEntry ? "In watchlist · " : "") + (a.studio || a.type || "Anime") + (a.year ? " · " + a.year : ""),
        score: a.score || 0
      });
    }
    items.sort(function (x, y) {
      return (y.score || 0) - (x.score || 0);
    });
    var matchedActions = actions.filter(function (act) {
      return !q || (act.label + " " + act.meta).toLowerCase().indexOf(q) !== -1;
    });

    if (q) {
      return items.slice(0, 8).concat(matchedActions.slice(0, 4));
    }
    return matchedActions.concat(items.slice(0, 6));
  }

  function renderPaletteResults(query) {
    if (!els.paletteResults) return;
    var list = buildPaletteItems(query);
    state.paletteItems = list;
    if (state.paletteActiveIdx >= list.length) state.paletteActiveIdx = 0;
    if (list.length === 0) {
      els.paletteResults.innerHTML = '<li class="palette-empty">No matching titles or actions.</li>';
      return;
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      var isActive = i === state.paletteActiveIdx;
      html +=
        '<li role="option" aria-selected="' + (isActive ? "true" : "false") + '">' +
        '<button type="button" class="palette-row' + (isActive ? " is-active" : "") + '" data-palette-idx="' + i + '">' +
        '<span class="palette-row-label">' + esc(entry.label) + "</span>" +
        '<span class="palette-row-meta">' + esc(entry.meta) + "</span>" +
        "</button>" +
        "</li>";
    }
    els.paletteResults.innerHTML = html;
  }

  function executePaletteItem(item) {
    closePalette();
    if (!item) return;
    if (item.kind === "anime") {
      openDialog(item.id, els.openPaletteBtn);
      return;
    }
    if (item.id === "discover") setTab("discover", true);
    else if (item.id === "upcoming") {
      setTab("discover", true);
      state.collection = "upcoming";
      state.genre = "All";
      state.webSourceFilter = "";
      if (els.sourceSelect) els.sourceSelect.value = "";
      renderGenreChips();
      renderLetterRail();
      loadCollectionFromWeb("upcoming", false, false);
      if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (item.id === "adaptations") {
      setTab("discover", true);
      state.collection = "all";
      state.webSourceFilter = "adaptation";
      if (els.sourceSelect) els.sourceSelect.value = "adaptation";
      renderGenreChips();
      renderLetterRail();
      loadAllAnimeCatalog({ force: false, append: false });
      if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (item.id === "feed") setTab("feed", true);
    else if (item.id === "watchlist") setTab("watchlist", true);
    else if (item.id === "roulette") openRouletteDialog(els.openRouletteBtn);
    else if (item.id === "compare") openCompareDialog(els.openPaletteBtn);
    else if (item.id === "shortcuts") openShortcutsDialog(els.openShortcutsBtn);
    else if (item.id === "preset-masterpieces") applyMoodPreset("masterpiece");
    else if (item.id === "preset-short") applyMoodPreset("short-binge");
    else if (item.id === "preset-cozy") applyMoodPreset("cozy");
    else if (item.id === "surprise") pickSurpriseAnime();
    else if (item.id === "theme") toggleTheme();
    else if (item.id === "view-toggle") {
      state.viewMode = state.viewMode === "index" ? "grid" : "index";
      try { localStorage.setItem("anipick-view-mode", state.viewMode); } catch (e) {}
      renderDiscoverCatalog();
    } else if (item.id === "export-csv") {
      if (watchlist.length > 0) exportWatchlistCsv();
    } else if (item.id === "export-json") {
      if (watchlist.length > 0) exportWatchlistBackup();
    } else if (item.id === "maint") {
      openMaintenanceDialog(els.openMaintenanceBtn);
    }
  }

  if (els.paletteDialog) {
    els.paletteDialog.addEventListener("click", function (event) {
      if (event.target === els.paletteDialog) {
        closePalette();
      }
    });
    els.paletteDialog.addEventListener("close", function () {
      state.paletteOpen = false;
    });
  }

  if (els.paletteInput) {
    els.paletteInput.addEventListener("input", function (event) {
      state.paletteActiveIdx = 0;
      renderPaletteResults(event.target.value || "");
    });
    els.paletteInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (state.paletteItems.length > 0) {
          state.paletteActiveIdx = (state.paletteActiveIdx + 1) % state.paletteItems.length;
          renderPaletteResults(els.paletteInput.value || "");
        }
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (state.paletteItems.length > 0) {
          state.paletteActiveIdx = (state.paletteActiveIdx - 1 + state.paletteItems.length) % state.paletteItems.length;
          renderPaletteResults(els.paletteInput.value || "");
        }
      } else if (event.key === "Enter") {
        event.preventDefault();
        var active = state.paletteItems[state.paletteActiveIdx];
        if (active) executePaletteItem(active);
      }
    });
  }

  els.dialogBackdrop.addEventListener("click", function () {
    if (isLightboxOpen()) {
      closeLightbox();
    } else if (isPaletteOpen()) {
      closePalette();
    } else if (isMaintenanceDialogOpen()) {
      closeMaintenanceDialog();
    } else {
      closeDialog();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (
      (event.key === "Enter" || event.key === " ") &&
      document.activeElement &&
      document.activeElement.id === "dialog-main-poster" &&
      state.activeDialogId &&
      animeRegistry[state.activeDialogId]
    ) {
      event.preventDefault();
      openLightbox(animeRegistry[state.activeDialogId], document.activeElement);
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (isPaletteOpen()) {
        closePalette();
      } else if (!isLightboxOpen()) {
        openPalette(document.activeElement);
      }
      return;
    }

    if (isLightboxOpen()) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
      } else if (!supportsNativeDialog && event.key === "Escape") {
        closeLightbox();
      }
      return;
    }

    if (!supportsNativeDialog && event.key === "Escape") {
      if (isPaletteOpen()) {
        closePalette();
      } else if (isMaintenanceDialogOpen()) {
        closeMaintenanceDialog();
      } else if (els.dialog.hasAttribute("open")) {
        closeDialog();
      }
      return;
    }

    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !isDialogOpen() &&
      !isMaintenanceDialogOpen() &&
      !isPaletteOpen() &&
      !isLightboxOpen()
    ) {
      var activeTag = document.activeElement ? document.activeElement.tagName : "";
      var isEditable =
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        (document.activeElement && document.activeElement.isContentEditable);
      if (!isEditable) {
        event.preventDefault();
        if (state.tab === "watchlist" && els.watchlistSearch && !els.watchlistControls.hidden) {
          els.watchlistSearch.focus();
        } else {
          if (state.tab !== "discover") {
            setTab("discover", true);
          }
          if (els.searchInput) {
            els.searchInput.focus();
          }
        }
      }
    }
  });

  /* Global diagnostic capture & automatic reconnect self-healing */
  window.addEventListener("anipick:diagnostic", function (event) {
    var detail = event && event.detail;
    if (detail && detail.message) {
      recordDiagnostic(detail.level, detail.source, detail.message);
    }
  });

  window.addEventListener("error", function (event) {
    if (event && event.message) {
      recordDiagnostic("error", "runtime", event.message);
    }
  });

  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason ? event.reason.message || String(event.reason) : "Unhandled promise rejection";
    recordDiagnostic("error", "runtime", reason);
  });

  window.addEventListener("online", function () {
    selfHealStats.reconnectSyncs++;
    recordDiagnostic("info", "self-heal", "Connection restored; syncing queued updates and live feeds");
    if (window.AniPickCloud && typeof window.AniPickCloud.flushRetryQueue === "function") {
      window.AniPickCloud.flushRetryQueue();
    }
    if (state.error) {
      loadCollectionFromWeb(state.collection, true, false);
    }
    if (state.scheduleUsingFallback && state.tab === "feed") {
      ensureLiveFeedLoaded(true);
    }
  });

  window.addEventListener("anipick:cloud-ready", bindCloudBridge);

  /* =====================================================================
     ADVANCED FEATURES MODULE
     Toasts, Scroll Progress, Mood Picker, Recently Viewed, Personal Shelves,
     Compare Studio, Watch Tonight Picker, & Keyboard Shortcuts
     ===================================================================== */

  var COMPARE_KEY = "anipick-compare-v1";
  var RECENT_KEY = "anipick-recent-v1";
  var SHELVES_KEY = "anipick-shelves-v1";
  var MAX_COMPARE = 3;
  var MAX_RECENT = 10;

  var MOOD_PROFILES = [
    { id: "cozy", label: "Cozy & Warm", genres: ["Slice of Life", "Comedy", "Music", "Romance"] },
    { id: "mind-bending", label: "Mind-Bending", genres: ["Psychological", "Mystery", "Suspense", "Sci-Fi"] },
    { id: "adrenaline", label: "Adrenaline Rush", genres: ["Action", "Sports", "Mecha", "Shounen"] },
    { id: "atmospheric", label: "Atmospheric", genres: ["Fantasy", "Supernatural", "Historical", "Drama"] },
    { id: "masterpiece", label: "9.0+ Masterpieces", minScore: 8.85 },
    { id: "short-binge", label: "Short Binge (≤13 ep)", maxEpisodes: 13 },
    { id: "film", label: "Feature Film", type: "movie" }
  ];

  function updateDocumentTitle(dialogTitle) {
    if (dialogTitle) {
      document.title = dialogTitle + " — AniPick";
      return;
    }
    if (state.tab === "feed") {
      document.title = "Daily feed — AniPick";
    } else if (state.tab === "watchlist") {
      document.title = "Watchlist — AniPick";
    } else {
      document.title = "AniPick";
    }
  }

  /* Toast Notification System */
  function showToast(message, options) {
    if (!els.toastStack || !message) {
      return;
    }
    var opts = options || {};
    var toast = document.createElement("div");
    toast.className = "toast-item" + (opts.tone ? " is-" + opts.tone : "");

    var textSpan = document.createElement("span");
    textSpan.textContent = String(message);
    toast.appendChild(textSpan);

    if (opts.actionLabel && typeof opts.onAction === "function") {
      var actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "toast-action-btn";
      actionBtn.textContent = String(opts.actionLabel);
      actionBtn.addEventListener("click", function () {
        opts.onAction();
        dismissToast(toast);
      });
      toast.appendChild(actionBtn);
    }

    while (els.toastStack.children.length >= 3) {
      els.toastStack.removeChild(els.toastStack.firstChild);
    }
    els.toastStack.appendChild(toast);

    var duration = typeof opts.duration === "number" ? opts.duration : 3400;
    window.setTimeout(function () {
      dismissToast(toast);
    }, duration);
  }

  function dismissToast(el) {
    if (!el || !el.parentNode) {
      return;
    }
    el.classList.add("is-leaving");
    window.setTimeout(function () {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 190);
  }

  /* Scroll Progress Hairline, Header Shadow & Back-to-Top */
  var scrollRafPending = false;
  function updateScrollChrome() {
    scrollRafPending = false;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    var ratio = maxScroll > 0 ? Math.max(0, Math.min(1, scrollY / maxScroll)) : 0;
    if (els.scrollProgressBar) {
      els.scrollProgressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }
    if (els.siteHeader) {
      els.siteHeader.classList.toggle("is-scrolled", scrollY > 12);
    }
    if (els.backToTop) {
      els.backToTop.hidden = scrollY < 560;
    }
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!scrollRafPending) {
        scrollRafPending = true;
        window.requestAnimationFrame(updateScrollChrome);
      }
    },
    { passive: true }
  );

  if (els.backToTop) {
    els.backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* Mood & Vibe Discovery Picker */
  function getMoodProfile(moodId) {
    for (var i = 0; i < MOOD_PROFILES.length; i++) {
      if (MOOD_PROFILES[i].id === moodId) return MOOD_PROFILES[i];
    }
    return null;
  }

  function matchesMoodFilter(item, moodId) {
    var profile = getMoodProfile(moodId);
    if (!profile || !item) return true;
    if (typeof profile.minScore === "number") {
      return (Number(item.score) || 0) >= profile.minScore;
    }
    if (typeof profile.maxEpisodes === "number") {
      var eps = Number(item.episodes);
      var typeStr = String(item.type || "").toLowerCase();
      if (typeStr === "movie") return false;
      return eps > 0 && eps <= profile.maxEpisodes;
    }
    if (profile.type) {
      return String(item.type || "").toLowerCase() === profile.type;
    }
    if (Array.isArray(profile.genres) && profile.genres.length > 0) {
      var itemGenres = Array.isArray(item.genres) ? item.genres : [];
      for (var i = 0; i < profile.genres.length; i++) {
        if (itemGenres.indexOf(profile.genres[i]) !== -1) return true;
      }
      return false;
    }
    return true;
  }

  function renderMoodChips() {
    if (!els.moodChips) return;
    var html =
      '<button type="button" class="mood-chip" data-mood="" aria-pressed="' +
      (state.mood ? "false" : "true") +
      '">All moods</button>';
    for (var i = 0; i < MOOD_PROFILES.length; i++) {
      var m = MOOD_PROFILES[i];
      var active = state.mood === m.id;
      html +=
        '<button type="button" class="mood-chip" data-mood="' +
        esc(m.id) +
        '" aria-pressed="' +
        (active ? "true" : "false") +
        '">' +
        esc(m.label) +
        "</button>";
    }
    els.moodChips.innerHTML = html;
  }

  function applyMoodPreset(moodId) {
    setTab("discover", true);
    state.mood = state.mood === moodId ? "" : moodId;
    renderMoodChips();
    renderDiscoverCatalog();
    var profile = getMoodProfile(state.mood);
    if (profile) {
      showToast('Filtered by mood: "' + profile.label + '".', { tone: "accent" });
    }
    if (els.catalogHeading && typeof els.catalogHeading.scrollIntoView === "function") {
      els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* Recently Viewed History */
  function loadRecentIds() {
    try {
      var raw = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (id) { return typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id); }).slice(0, MAX_RECENT);
    } catch (e) {
      return [];
    }
  }

  function saveRecentIds() {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(state.recentIds.slice(0, MAX_RECENT)));
    } catch (e) {}
  }

  function recordRecentView(animeId) {
    if (!animeId || !/^[a-zA-Z0-9_-]{1,80}$/.test(animeId)) return;
    var next = [animeId];
    for (var i = 0; i < state.recentIds.length; i++) {
      if (state.recentIds[i] !== animeId) next.push(state.recentIds[i]);
      if (next.length >= MAX_RECENT) break;
    }
    state.recentIds = next;
    saveRecentIds();
    renderRecentRail();
  }

  function clearRecentHistory() {
    state.recentIds = [];
    saveRecentIds();
    renderRecentRail();
    showToast("Cleared recently viewed history.");
  }

  function renderRecentRail() {
    if (!els.recentSection || !els.recentRail) return;
    var visible = [];
    for (var i = 0; i < state.recentIds.length; i++) {
      var item = animeRegistry[state.recentIds[i]];
      if (item && item.title) visible.push(item);
    }
    if (visible.length === 0) {
      els.recentSection.hidden = true;
      els.recentRail.innerHTML = "";
      return;
    }
    var html = "";
    for (var j = 0; j < visible.length; j++) {
      var a = visible[j];
      var thumbHtml = a.imageUrl
        ? '<img src="' + esc(safeHttpUrl(a.imageUrl)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
        : "";
      html +=
        '<button type="button" class="recent-card" data-open="' + esc(a.id) + '">' +
        '<span class="recent-thumb" style="background-color:' + esc(safeHexColor(a.swatch)) + '">' +
        thumbHtml +
        "</span>" +
        '<span class="recent-body">' +
        '<span class="recent-title">' + esc(a.title) + "</span>" +
        '<span class="recent-meta">' + esc(formatScore(a.score)) + (a.year ? " · " + esc(a.year) : "") + "</span>" +
        "</span>" +
        "</button>";
    }
    els.recentRail.innerHTML = html;
    els.recentSection.hidden = false;
  }

  /* Personal Shelves (Local-first custom Watchlist collections) */
  function loadShelves() {
    try {
      var raw = JSON.parse(localStorage.getItem(SHELVES_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      var cleaned = [];
      for (var i = 0; i < raw.length; i++) {
        var s = raw[i];
        if (!s || typeof s.id !== "string" || typeof s.name !== "string") continue;
        var cleanName = s.name.trim().slice(0, 28);
        if (!cleanName) continue;
        var ids = Array.isArray(s.itemIds)
          ? s.itemIds.filter(function (id) { return typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id); }).slice(0, 120)
          : [];
        cleaned.push({ id: s.id.slice(0, 48), name: cleanName, itemIds: ids });
        if (cleaned.length >= 12) break;
      }
      return cleaned;
    } catch (e) {
      return [];
    }
  }

  function saveShelves() {
    try {
      localStorage.setItem(SHELVES_KEY, JSON.stringify(state.shelves));
    } catch (e) {}
  }

  function isAnimeInShelf(animeId, shelfId) {
    for (var i = 0; i < state.shelves.length; i++) {
      if (state.shelves[i].id === shelfId) {
        return state.shelves[i].itemIds.indexOf(animeId) !== -1;
      }
    }
    return false;
  }

  function createShelf(name) {
    var clean = String(name || "").trim().slice(0, 28);
    if (!clean) return;
    if (state.shelves.length >= 12) {
      showToast("You can create up to 12 personal shelves.");
      return;
    }
    var id = "shelf-" + Date.now().toString(36);
    state.shelves.push({ id: id, name: clean, itemIds: [] });
    saveShelves();
    renderShelvesBar();
    showToast('Created shelf "' + clean + '".', { tone: "success" });
  }

  function deleteShelf(shelfId) {
    var next = [];
    var removedName = "";
    for (var i = 0; i < state.shelves.length; i++) {
      if (state.shelves[i].id === shelfId) {
        removedName = state.shelves[i].name;
      } else {
        next.push(state.shelves[i]);
      }
    }
    state.shelves = next;
    if (state.activeShelf === shelfId) state.activeShelf = "";
    saveShelves();
    renderWatchlistGrid();
    if (removedName) showToast('Deleted shelf "' + removedName + '".');
  }

  function toggleAnimeShelf(animeId, shelfId) {
    for (var i = 0; i < state.shelves.length; i++) {
      if (state.shelves[i].id === shelfId) {
        var idx = state.shelves[i].itemIds.indexOf(animeId);
        if (idx === -1) {
          state.shelves[i].itemIds.push(animeId);
          showToast('Added to "' + state.shelves[i].name + '".', { tone: "success" });
        } else {
          state.shelves[i].itemIds.splice(idx, 1);
          showToast('Removed from "' + state.shelves[i].name + '".');
        }
        saveShelves();
        renderShelvesBar();
        if (state.tab === "watchlist") renderWatchlistGrid();
        if (state.activeDialogId === animeId && isDialogOpen()) {
          rerenderActiveDialogPreservingScroll(animeRegistry[animeId]);
        }
        return;
      }
    }
  }

  function renderShelvesBar() {
    if (!els.watchlistShelvesBar || !els.watchlistShelvesChips) return;
    if (watchlist.length === 0) {
      els.watchlistShelvesBar.hidden = true;
      return;
    }
    var html =
      '<div class="shelf-chip-wrap' + (!state.activeShelf ? " is-active" : "") + '">' +
      '<button type="button" class="shelf-chip" data-shelf-select="">All shelves</button>' +
      "</div>";
    for (var i = 0; i < state.shelves.length; i++) {
      var s = state.shelves[i];
      var active = state.activeShelf === s.id;
      var count = 0;
      for (var j = 0; j < watchlist.length; j++) {
        if (s.itemIds.indexOf(watchlist[j].id) !== -1) count++;
      }
      html +=
        '<div class="shelf-chip-wrap' + (active ? " is-active" : "") + '">' +
        '<button type="button" class="shelf-chip" data-shelf-select="' + esc(s.id) + '">' +
        esc(s.name) + " (" + esc(count) + ")" +
        "</button>" +
        '<button type="button" class="shelf-chip-delete" data-shelf-delete="' + esc(s.id) + '" aria-label="Delete shelf ' + esc(s.name) + '">&times;</button>' +
        "</div>";
    }
    els.watchlistShelvesChips.innerHTML = html;
    els.watchlistShelvesBar.hidden = false;
  }

  function buildDialogShelvesHtml(animeId) {
    if (!state.shelves || state.shelves.length === 0 || !isInWatchlist(animeId)) {
      return "";
    }
    var html = '<div class="dialog-shelves-row"><span class="dialog-shelves-label">Shelves</span>';
    for (var i = 0; i < state.shelves.length; i++) {
      var s = state.shelves[i];
      var assigned = s.itemIds.indexOf(animeId) !== -1;
      html +=
        '<button type="button" class="shelf-assign-btn" data-shelf-assign="' + esc(s.id) + '" data-shelf-anime="' + esc(animeId) + '" aria-pressed="' + (assigned ? "true" : "false") + '">' +
        (assigned ? "✓ " : "+ ") + esc(s.name) +
        "</button>";
    }
    html += "</div>";
    return html;
  }

  /* Side-by-Side Comparison Studio */
  function loadCompareIds() {
    try {
      var raw = JSON.parse(localStorage.getItem(COMPARE_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (id) { return typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id); }).slice(0, MAX_COMPARE);
    } catch (e) {
      return [];
    }
  }

  function saveCompareIds() {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(state.compareIds.slice(0, MAX_COMPARE)));
    } catch (e) {}
  }

  function syncCompareButtons() {
    var btns = document.querySelectorAll("[data-compare-toggle]");
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute("data-compare-toggle");
      var active = state.compareIds.indexOf(id) !== -1;
      btns[i].setAttribute("aria-pressed", active ? "true" : "false");
      if (!btns[i].classList.contains("card-quick-compare")) {
        btns[i].textContent = active ? "In compare" : "Compare";
      }
    }
  }

  function toggleCompare(animeId) {
    var item = animeRegistry[animeId];
    if (!item) return;
    var idx = state.compareIds.indexOf(animeId);
    if (idx !== -1) {
      state.compareIds.splice(idx, 1);
      showToast('Removed "' + item.title + '" from compare tray.');
    } else {
      if (state.compareIds.length >= MAX_COMPARE) {
        showToast("Compare tray holds up to " + MAX_COMPARE + " titles. Remove one to add another.");
        return;
      }
      state.compareIds.push(animeId);
      showToast('Added "' + item.title + '" to compare tray.', {
        tone: "accent",
        actionLabel: state.compareIds.length >= 2 ? "Compare" : "",
        onAction: function () { openCompareDialog(); }
      });
    }
    saveCompareIds();
    syncCompareButtons();
    renderCompareTray();
    if (state.compareOpen) renderCompareDialog();
  }

  function renderCompareTray() {
    if (!els.compareTray) return;
    var items = [];
    for (var i = 0; i < state.compareIds.length; i++) {
      var a = animeRegistry[state.compareIds[i]];
      if (a) items.push(a);
    }
    if (items.length === 0) {
      els.compareTray.hidden = true;
      els.compareTray.innerHTML = "";
      return;
    }
    var pillsHtml = "";
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var thumb = it.imageUrl
        ? '<img class="compare-tray-thumb" src="' + esc(safeHttpUrl(it.imageUrl)) + '" alt="" referrerpolicy="no-referrer" />'
        : "";
      pillsHtml +=
        '<span class="compare-tray-pill">' +
        thumb +
        '<span class="compare-tray-name">' + esc(it.title) + "</span>" +
        '<button type="button" class="compare-tray-remove" data-compare-toggle="' + esc(it.id) + '" aria-label="Remove ' + esc(it.title) + '">&times;</button>' +
        "</span>";
    }
    els.compareTray.innerHTML =
      '<div class="compare-tray-items">' + pillsHtml + "</div>" +
      '<div class="compare-tray-actions">' +
      '<button type="button" class="btn-secondary btn-compact" data-compare-clear>Clear</button>' +
      '<button type="button" class="btn-primary btn-compact" data-compare-open>Compare (' + esc(items.length) + ")</button>" +
      "</div>";
    els.compareTray.hidden = false;
  }

  function openCompareDialog(triggerEl) {
    if (!els.compareDialog || !els.compareContent) return;
    state.compareOpen = true;
    state.maintLastTrigger = triggerEl || document.activeElement;
    renderCompareDialog();
    if (supportsNativeDialog) {
      if (!els.compareDialog.open) els.compareDialog.showModal();
    } else {
      els.compareDialog.setAttribute("open", "");
      els.dialogBackdrop.hidden = false;
    }
  }

  function closeCompareDialog() {
    if (!els.compareDialog) return;
    state.compareOpen = false;
    if (supportsNativeDialog) {
      if (els.compareDialog.open) els.compareDialog.close();
    } else {
      els.compareDialog.removeAttribute("open");
      els.dialogBackdrop.hidden = true;
    }
  }

  function renderCompareDialog() {
    if (!els.compareContent) return;
    var items = [];
    for (var i = 0; i < state.compareIds.length; i++) {
      var a = animeRegistry[state.compareIds[i]];
      if (a) items.push(a);
    }
    var head =
      '<div class="dialog-header" style="background-color:#1F3054">' +
      '<div class="dialog-header-lead"><div class="dialog-header-copy">' +
      '<p class="dialog-meta">Side-by-side comparison</p>' +
      '<h2 id="compare-title" class="dialog-title">Compare Studio</h2>' +
      "</div></div>" +
      '<button type="button" class="dialog-close" data-close-compare aria-label="Close comparison">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>' +
      "</button></div>";

    if (items.length === 0) {
      els.compareContent.innerHTML =
        head +
        '<div class="dialog-body"><p class="dialog-copy">Select up to 3 titles using the compare button on any card or inside a detail dialog to compare scores, length, studios, and shared genres side by side.</p></div>';
      return;
    }

    var maxScore = 0;
    var genreFreq = {};
    for (var k = 0; k < items.length; k++) {
      var sc = Number(items[k].score) || 0;
      if (sc > maxScore) maxScore = sc;
      var gs = Array.isArray(items[k].genres) ? items[k].genres : [];
      for (var g = 0; g < gs.length; g++) {
        genreFreq[gs[g]] = (genreFreq[gs[g]] || 0) + 1;
      }
    }
    var sharedGenres = Object.keys(genreFreq).filter(function (name) {
      return items.length >= 2 && genreFreq[name] >= 2;
    });

    function buildRow(label, renderCell) {
      var row = '<tr><th class="compare-row-label" scope="row">' + esc(label) + "</th>";
      for (var c = 0; c < items.length; c++) {
        row += "<td>" + renderCell(items[c]) + "</td>";
      }
      return row + "</tr>";
    }

    var colHeads = '<th></th>';
    for (var h = 0; h < items.length; h++) {
      var it = items[h];
      var poster = it.imageUrl
        ? '<img src="' + esc(safeHttpUrl(it.imageUrl)) + '" alt="" referrerpolicy="no-referrer" />'
        : "";
      colHeads +=
        '<th><div class="compare-col-head">' +
        '<div class="compare-poster-wrap" style="background-color:' + esc(safeHexColor(it.swatch)) + '">' + poster + "</div>" +
        '<div class="compare-col-title">' + esc(it.title) + "</div>" +
        '<div class="compare-col-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-compare-open-detail="' + esc(it.id) + '">Details</button>' +
        '<button type="button" class="btn-secondary btn-compact" data-compare-toggle="' + esc(it.id) + '">Remove</button>' +
        "</div></div></th>";
    }

    var tableHtml =
      '<div class="compare-table-wrap"><table class="compare-table"><thead><tr>' + colHeads + "</tr></thead><tbody>" +
      buildRow("Score", function (a) {
        var isBest = items.length >= 2 && (Number(a.score) || 0) === maxScore && maxScore > 0;
        return '<span class="' + (isBest ? "compare-best" : "") + '">' + esc(formatScore(a.score)) + (isBest ? " ★ Top pick" : "") + "</span>";
      }) +
      buildRow("Year & Season", function (a) { return esc(formatCardTimeLabel(a)); }) +
      buildRow("Format", function (a) { return esc(a.type || "TBA"); }) +
      buildRow("Episodes", function (a) { return esc(formatEpisodes(a.episodes)); }) +
      buildRow("Status", function (a) { return esc(a.status || "TBA"); }) +
      buildRow("Studio", function (a) { return esc(a.studio || "TBA"); }) +
      buildRow("Source", function (a) { return esc(formatSourceBadgeLabel(a.source) || "—"); }) +
      buildRow("Genres", function (a) {
        var gs = Array.isArray(a.genres) ? a.genres : [];
        return '<ul class="dialog-genres">' + gs.map(function (gn) {
          var isShared = sharedGenres.indexOf(gn) !== -1;
          return '<li class="genre-tag' + (isShared ? " compare-genre-shared" : "") + '">' + esc(gn) + "</li>";
        }).join("") + "</ul>";
      }) +
      buildRow("Watchlist", function (a) {
        var e = getWatchlistEntry(a.id);
        return e ? esc(WATCH_STATUS_LABELS[e.watchStatus] || "Saved") + (e.userRating > 0 ? " · " + esc(e.userRating) + "/10" : "") : "Not saved";
      }) +
      "</tbody></table></div>" +
      (sharedGenres.length > 0
        ? '<p class="compare-shared-note">Highlighted genres in green are shared across these selections: <strong>' + esc(sharedGenres.join(", ")) + "</strong>.</p>"
        : "");

    els.compareContent.innerHTML = head + '<div class="dialog-body">' + tableHtml + "</div>";
  }

  /* Watch Tonight Interactive Picker */
  function openRouletteDialog(triggerEl) {
    if (!els.rouletteDialog || !els.rouletteContent) return;
    state.rouletteOpen = true;
    state.maintLastTrigger = triggerEl || document.activeElement;
    if (!state.roulettePickId) pickRouletteCandidate();
    renderRouletteDialog();
    if (supportsNativeDialog) {
      if (!els.rouletteDialog.open) els.rouletteDialog.showModal();
    } else {
      els.rouletteDialog.setAttribute("open", "");
      els.dialogBackdrop.hidden = false;
    }
  }

  function closeRouletteDialog() {
    if (!els.rouletteDialog) return;
    state.rouletteOpen = false;
    if (supportsNativeDialog) {
      if (els.rouletteDialog.open) els.rouletteDialog.close();
    } else {
      els.rouletteDialog.removeAttribute("open");
      els.dialogBackdrop.hidden = true;
    }
  }

  function getRoulettePoolItems() {
    var pool = [];
    if (state.roulettePool === "plan") {
      for (var i = 0; i < watchlist.length; i++) {
        if (watchlist[i].watchStatus === "plan") {
          var reg = animeRegistry[watchlist[i].id] || watchlist[i];
          if (reg) pool.push(reg);
        }
      }
    } else if (state.roulettePool === "watchlist") {
      for (var w = 0; w < watchlist.length; w++) {
        var wReg = animeRegistry[watchlist[w].id] || watchlist[w];
        if (wReg) pool.push(wReg);
      }
    } else {
      var activeList = getActiveSourceList();
      pool = activeList.length > 0 ? activeList.slice() : ANIME.slice();
    }
    return pool.filter(function (item) {
      if (state.rouletteMood && !matchesMoodFilter(item, state.rouletteMood)) return false;
      var eps = Number(item.episodes) || 0;
      var isMovie = String(item.type || "").toLowerCase() === "movie";
      if (state.rouletteLength === "movie" && !isMovie) return false;
      if (state.rouletteLength === "short" && (isMovie || eps === 0 || eps > 13)) return false;
      if (state.rouletteLength === "medium" && (isMovie || eps < 14 || eps > 26)) return false;
      return true;
    });
  }

  function pickRouletteCandidate() {
    var candidates = getRoulettePoolItems();
    if (candidates.length === 0) {
      state.roulettePickId = "";
      return;
    }
    var filtered = candidates.filter(function (c) { return c.id !== state.roulettePickId; });
    var draw = filtered.length > 0 ? filtered : candidates;
    var pick = draw[Math.floor(Math.random() * draw.length)];
    state.roulettePickId = pick ? pick.id : "";
  }

  function renderRouletteDialog() {
    if (!els.rouletteContent) return;
    var pick = state.roulettePickId ? animeRegistry[state.roulettePickId] : null;
    var poolCount = getRoulettePoolItems().length;

    var moodOptions = '<option value="">Any mood</option>';
    for (var i = 0; i < MOOD_PROFILES.length; i++) {
      var m = MOOD_PROFILES[i];
      moodOptions += '<option value="' + esc(m.id) + '"' + (state.rouletteMood === m.id ? " selected" : "") + ">" + esc(m.label) + "</option>";
    }

    var resultHtml = "";
    if (pick) {
      var poster = pick.imageUrl
        ? '<img src="' + esc(safeHttpUrl(pick.imageUrl)) + '" alt="" referrerpolicy="no-referrer" />'
        : "";
      var saved = isInWatchlist(pick.id);
      resultHtml =
        '<div class="roulette-result-card">' +
        '<div class="roulette-poster" style="background-color:' + esc(safeHexColor(pick.swatch)) + '">' + poster + "</div>" +
        '<div class="roulette-info">' +
        '<p class="roulette-meta">' + esc(formatCardTimeLabel(pick)) + " · " + esc(formatEpisodes(pick.episodes)) + " · " + esc(formatScore(pick.score)) + "</p>" +
        '<h3 class="roulette-title">' + esc(pick.title) + "</h3>" +
        '<p class="roulette-copy">' + esc(pick.why || pick.synopsis || "") + "</p>" +
        '<div class="roulette-actions">' +
        '<button type="button" class="btn-primary btn-compact" data-roulette-open="' + esc(pick.id) + '">View details</button>' +
        '<button type="button" class="btn-secondary btn-compact" data-watchlist="' + esc(pick.id) + '" aria-pressed="' + (saved ? "true" : "false") + '">' + (saved ? "Saved" : "Save") + "</button>" +
        '<button type="button" class="btn-secondary btn-compact" data-roulette-spin>Spin again</button>' +
        "</div></div></div>";
    } else {
      resultHtml =
        '<div class="empty-state"><p class="empty-title">No titles match those filters</p><p class="empty-copy">Try loosening the mood, length, or source pool to find a pick for tonight.</p></div>';
    }

    els.rouletteContent.innerHTML =
      '<div class="dialog-header" style="background-color:#24463C">' +
      '<div class="dialog-header-lead"><div class="dialog-header-copy">' +
      '<p class="dialog-meta">Decision engine · ' + esc(poolCount) + " matching</p>" +
      '<h2 id="roulette-title" class="dialog-title">Watch tonight</h2>' +
      "</div></div>" +
      '<button type="button" class="dialog-close" data-close-roulette aria-label="Close Watch Tonight">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>' +
      "</button></div>" +
      '<div class="dialog-body">' +
      '<div class="roulette-controls">' +
      '<div class="roulette-field"><label class="search-label" for="roulette-pool">Pick from</label>' +
      '<select id="roulette-pool" class="sort-select">' +
      '<option value="catalog"' + (state.roulettePool === "catalog" ? " selected" : "") + ">Active catalog</option>" +
      '<option value="plan"' + (state.roulettePool === "plan" ? " selected" : "") + ">Plan to watch</option>" +
      '<option value="watchlist"' + (state.roulettePool === "watchlist" ? " selected" : "") + ">Any saved title</option>" +
      "</select></div>" +
      '<div class="roulette-field"><label class="search-label" for="roulette-mood">Mood</label>' +
      '<select id="roulette-mood" class="sort-select">' + moodOptions + "</select></div>" +
      '<div class="roulette-field"><label class="search-label" for="roulette-length">Length</label>' +
      '<select id="roulette-length" class="sort-select">' +
      '<option value="any"' + (state.rouletteLength === "any" ? " selected" : "") + ">Any length</option>" +
      '<option value="movie"' + (state.rouletteLength === "movie" ? " selected" : "") + ">Feature film</option>" +
      '<option value="short"' + (state.rouletteLength === "short" ? " selected" : "") + ">Short (≤13 eps)</option>" +
      '<option value="medium"' + (state.rouletteLength === "medium" ? " selected" : "") + ">Standard (14–26 eps)</option>" +
      "</select></div></div>" +
      resultHtml +
      "</div>";
  }

  /* Keyboard Shortcuts Reference Dialog */
  function openShortcutsDialog(triggerEl) {
    if (!els.shortcutsDialog || !els.shortcutsContent) return;
    state.shortcutsOpen = true;
    state.maintLastTrigger = triggerEl || document.activeElement;
    renderShortcutsDialog();
    if (supportsNativeDialog) {
      if (!els.shortcutsDialog.open) els.shortcutsDialog.showModal();
    } else {
      els.shortcutsDialog.setAttribute("open", "");
      els.dialogBackdrop.hidden = false;
    }
  }

  function closeShortcutsDialog() {
    if (!els.shortcutsDialog) return;
    state.shortcutsOpen = false;
    if (supportsNativeDialog) {
      if (els.shortcutsDialog.open) els.shortcutsDialog.close();
    } else {
      els.shortcutsDialog.removeAttribute("open");
      els.dialogBackdrop.hidden = true;
    }
  }

  function renderShortcutsDialog() {
    if (!els.shortcutsContent) return;
    var rows = [
      { desc: "Open Quick Jump palette", keys: ["⌘ / Ctrl", "K"] },
      { desc: "Focus search bar", keys: ["/"] },
      { desc: "Switch to Discover / Feed / Watchlist", keys: ["1", "2", "3"] },
      { desc: "Open Watch Tonight picker", keys: ["W"] },
      { desc: "Open Compare Studio", keys: ["C"] },
      { desc: "Toggle light / dark theme", keys: ["T"] },
      { desc: "Show keyboard shortcuts", keys: ["?"] },
      { desc: "Close active dialog", keys: ["Esc"] }
    ];
    var listHtml = rows.map(function (r) {
      var kHtml = r.keys.map(function (k) { return '<kbd class="shortcut-key">' + esc(k) + "</kbd>"; }).join("");
      return '<li class="shortcut-row"><span>' + esc(r.desc) + '</span><span class="shortcut-keys">' + kHtml + "</span></li>";
    }).join("");
    els.shortcutsContent.innerHTML =
      '<div class="dialog-header" style="background-color:#2D3640">' +
      '<div class="dialog-header-lead"><div class="dialog-header-copy">' +
      '<p class="dialog-meta">Power-user navigation</p>' +
      '<h2 id="shortcuts-title" class="dialog-title">Keyboard shortcuts</h2>' +
      "</div></div>" +
      '<button type="button" class="dialog-close" data-close-shortcuts aria-label="Close shortcuts">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>' +
      "</button></div>" +
      '<div class="dialog-body"><ul class="shortcuts-list">' + listHtml + "</ul></div>";
  }

  /* Delegated event listeners for advanced features (zero inline handlers) */
  if (els.openShortcutsBtn) {
    els.openShortcutsBtn.addEventListener("click", function () { openShortcutsDialog(els.openShortcutsBtn); });
  }
  if (els.footerShortcutsBtn) {
    els.footerShortcutsBtn.addEventListener("click", function () { openShortcutsDialog(els.footerShortcutsBtn); });
  }
  if (els.openRouletteBtn) {
    els.openRouletteBtn.addEventListener("click", function () { openRouletteDialog(els.openRouletteBtn); });
  }
  if (els.clearRecentBtn) {
    els.clearRecentBtn.addEventListener("click", clearRecentHistory);
  }
  if (els.createShelfForm && els.newShelfInput) {
    els.createShelfForm.addEventListener("submit", function (event) {
      event.preventDefault();
      createShelf(els.newShelfInput.value);
      els.newShelfInput.value = "";
    });
  }

  if (els.compareDialog) {
    els.compareDialog.addEventListener("click", function (e) { if (e.target === els.compareDialog) closeCompareDialog(); });
    els.compareDialog.addEventListener("close", function () { state.compareOpen = false; });
  }
  if (els.rouletteDialog) {
    els.rouletteDialog.addEventListener("click", function (e) { if (e.target === els.rouletteDialog) closeRouletteDialog(); });
    els.rouletteDialog.addEventListener("close", function () { state.rouletteOpen = false; });
    els.rouletteDialog.addEventListener("change", function (e) {
      if (e.target.id === "roulette-pool") state.roulettePool = e.target.value;
      else if (e.target.id === "roulette-mood") state.rouletteMood = e.target.value;
      else if (e.target.id === "roulette-length") state.rouletteLength = e.target.value;
      else return;
      pickRouletteCandidate();
      renderRouletteDialog();
    });
  }
  if (els.shortcutsDialog) {
    els.shortcutsDialog.addEventListener("click", function (e) { if (e.target === els.shortcutsDialog) closeShortcutsDialog(); });
    els.shortcutsDialog.addEventListener("close", function () { state.shortcutsOpen = false; });
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;

    var moodBtn = target.closest("[data-mood]");
    if (moodBtn) {
      state.mood = moodBtn.getAttribute("data-mood") || "";
      renderMoodChips();
      renderDiscoverCatalog();
      return;
    }

    var cmpToggle = target.closest("[data-compare-toggle]");
    if (cmpToggle) {
      event.stopPropagation();
      toggleCompare(cmpToggle.getAttribute("data-compare-toggle"));
      return;
    }

    if (target.closest("[data-compare-open]")) {
      openCompareDialog(target);
      return;
    }
    if (target.closest("[data-compare-clear]")) {
      state.compareIds = [];
      saveCompareIds();
      syncCompareButtons();
      renderCompareTray();
      if (state.compareOpen) renderCompareDialog();
      showToast("Cleared compare tray.");
      return;
    }
    var cmpDetail = target.closest("[data-compare-open-detail]");
    if (cmpDetail) {
      var detailId = cmpDetail.getAttribute("data-compare-open-detail");
      closeCompareDialog();
      openDialog(detailId);
      return;
    }
    if (target.closest("[data-close-compare]")) {
      closeCompareDialog();
      return;
    }
    if (target.closest("[data-close-roulette]")) {
      closeRouletteDialog();
      return;
    }
    if (target.closest("[data-roulette-spin]")) {
      pickRouletteCandidate();
      renderRouletteDialog();
      return;
    }
    var rOpen = target.closest("[data-roulette-open]");
    if (rOpen) {
      var rId = rOpen.getAttribute("data-roulette-open");
      closeRouletteDialog();
      openDialog(rId);
      return;
    }
    if (target.closest("[data-close-shortcuts]")) {
      closeShortcutsDialog();
      return;
    }

    var shelfSel = target.closest("[data-shelf-select]");
    if (shelfSel) {
      state.activeShelf = shelfSel.getAttribute("data-shelf-select") || "";
      renderWatchlistGrid();
      return;
    }
    var shelfDel = target.closest("[data-shelf-delete]");
    if (shelfDel) {
      deleteShelf(shelfDel.getAttribute("data-shelf-delete"));
      return;
    }
    var shelfAssign = target.closest("[data-shelf-assign]");
    if (shelfAssign) {
      toggleAnimeShelf(shelfAssign.getAttribute("data-shelf-anime"), shelfAssign.getAttribute("data-shelf-assign"));
      return;
    }

    var tasteGenreBtn = target.closest("[data-taste-genre]");
    if (tasteGenreBtn) {
      var gName = tasteGenreBtn.getAttribute("data-taste-genre");
      setTab("discover", true);
      state.genre = gName;
      renderGenreChips();
      renderDiscoverCatalog();
      showToast('Exploring "' + gName + '" in Discover.', { tone: "accent" });
      if (els.catalogHeading) els.catalogHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var activeTag = document.activeElement ? document.activeElement.tagName : "";
    var isEditable =
      activeTag === "INPUT" ||
      activeTag === "TEXTAREA" ||
      activeTag === "SELECT" ||
      (document.activeElement && document.activeElement.isContentEditable);
    if (isEditable) return;
    if (isDialogOpen() || isMaintenanceDialogOpen() || isPaletteOpen() || isLightboxOpen() || state.compareOpen || state.rouletteOpen || state.shortcutsOpen) {
      return;
    }
    var k = event.key;
    if (k === "?") {
      event.preventDefault();
      openShortcutsDialog(els.openShortcutsBtn);
    } else if (k === "1") {
      setTab("discover", true);
    } else if (k === "2") {
      setTab("feed", true);
    } else if (k === "3") {
      setTab("watchlist", true);
    } else if (k.toLowerCase() === "t") {
      toggleTheme();
    } else if (k.toLowerCase() === "c") {
      openCompareDialog(els.compareTray);
    } else if (k.toLowerCase() === "w") {
      openRouletteDialog(els.openRouletteBtn);
    }
  });

  /* Initial self-heal & render */
  repairLocalStorage();
  loadArtworkCache();
  applyArtworkAcrossRegistry();
  watchlist = loadWatchlist();
  state.compareIds = loadCompareIds();
  state.recentIds = loadRecentIds();
  state.shelves = loadShelves();
  syncThemeButton();
  populateYearSelect();
  renderAuthHeader();
  renderHero();
  renderForYouRecommendations();
  renderRecentRail();
  renderUpcomingSpotlight();
  renderMoodChips();
  renderGenreChips();
  renderLetterRail();
  renderDiscoverCatalog();
  renderEditorialFeed();
  renderLiveFeed();
  renderWatchlist();
  renderCompareTray();
  updateScrollChrome();
  syncTabFromHash();
  bindCloudBridge();
  loadAllAnimeCatalog({ force: false, append: false });
  loadUpcomingSpotlight();
  recordDiagnostic("info", "app", "AniPick initialized (full web archive + " + ANIME.length + " curated picks)");

  /* Batch-fetch official high-res posters and banner artwork for all 36 curated titles in 1 request */
  batchHydrateArtworkFromAniList(ANIME, function () {
    renderHero();
    renderForYouRecommendations();
    if (state.collection === "curated" && !state.webSearchTerm) {
      renderDiscoverCatalog();
    }
    renderEditorialFeed();
    if (state.tab === "feed") {
      renderLiveFeed();
    }
    renderWatchlist();
    if (state.activeDialogId && isDialogOpen()) {
      rerenderActiveDialogPreservingScroll(animeRegistry[state.activeDialogId]);
    }
  });

  window.requestAnimationFrame(function () {
    els.root.classList.add("theme-ready");
  });
})();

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
    curated: {
      heading: "Curated library",
      caption: "36 hand-picked series and films with live posters, essays, scores, and streaming notes"
    },
    airing: {
      heading: "Airing now",
      caption: "Live seasonal broadcast lineup fetched from MyAnimeList"
    },
    top: {
      heading: "Top rated",
      caption: "Highest-rated anime of all time fetched live from MyAnimeList"
    },
    upcoming: {
      heading: "Upcoming releases",
      caption: "Anticipated upcoming series fetched live from MyAnimeList"
    },
    movies: {
      heading: "Top anime movies",
      caption: "Acclaimed animated feature films fetched live from MyAnimeList"
    }
  };

  var state = {
    tab: "discover",
    collection: "curated",
    query: "",
    genre: "All",
    sort: "default",
    webSearchTerm: "",
    loading: false,
    loadingMore: false,
    error: "",
    liveFeedLoading: false,
    liveFeedError: "",
    scheduleDay: "all",
    scheduleUsingFallback: false,
    spotlightAiringAtMs: null,
    watchlistStatus: "all",
    user: null,
    authReady: false,
    authBusy: false,
    cloudNotice: "",
    lastTrigger: null,
    activeDialogId: null,
    activePosterUrl: ""
  };

  var animeRegistry = {};
  var collectionCache = {
    curated: ANIME.slice()
  };
  var collectionMeta = {
    curated: { page: 1, hasNext: false }
  };
  var searchCache = {};
  var searchMeta = {};
  var detailLoaded = {};
  var picturesCache = {};
  var picturesLoading = {};
  var artworkCache = {};
  var airingSchedule = null;
  var countdownTimerId = null;
  var watchlist = [];
  var cloudBound = false;

  for (var i = 0; i < ANIME.length; i++) {
    animeRegistry[ANIME[i].id] = ANIME[i];
  }

  var els = {
    root: document.documentElement,
    wordmark: document.getElementById("wordmark-link"),
    tabDiscover: document.getElementById("tab-discover"),
    tabFeed: document.getElementById("tab-feed"),
    tabWatchlist: document.getElementById("tab-watchlist"),
    watchlistCount: document.getElementById("watchlist-count"),
    authSlot: document.getElementById("auth-slot"),
    themeToggle: document.getElementById("theme-toggle"),
    viewDiscover: document.getElementById("view-discover"),
    viewFeed: document.getElementById("view-feed"),
    viewWatchlist: document.getElementById("view-watchlist"),
    heroSlot: document.getElementById("hero-slot"),
    catalogHeading: document.getElementById("catalog-heading"),
    sourceCaption: document.getElementById("source-caption"),
    resultCount: document.getElementById("result-count"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    genreChips: document.getElementById("genre-chips"),
    statusBanner: document.getElementById("status-banner"),
    animeGrid: document.getElementById("anime-grid"),
    loadMoreWrap: document.getElementById("load-more-wrap"),
    loadMoreBtn: document.getElementById("load-more-btn"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyCopy: document.getElementById("empty-copy"),
    emptyWebSearch: document.getElementById("empty-web-search"),
    resetFilters: document.getElementById("reset-filters"),
    timezoneLabel: document.getElementById("timezone-label"),
    nextAiringSlot: document.getElementById("next-airing-slot"),
    scheduleCaption: document.getElementById("schedule-caption"),
    scheduleDayFilters: document.getElementById("schedule-day-filters"),
    feedList: document.getElementById("feed-list"),
    liveFeedList: document.getElementById("live-feed-list"),
    refreshSeasonBtn: document.getElementById("refresh-season-btn"),
    accountBanner: document.getElementById("account-banner"),
    watchlistNotice: document.getElementById("watchlist-notice"),
    watchlistStatusFilters: document.getElementById("watchlist-status-filters"),
    watchlistGrid: document.getElementById("watchlist-grid"),
    watchlistEmpty: document.getElementById("watchlist-empty"),
    watchlistEmptyTitle: document.getElementById("watchlist-empty-title"),
    watchlistEmptyCopy: document.getElementById("watchlist-empty-copy"),
    watchlistBrowseBtn: document.getElementById("watchlist-browse-btn"),
    dialog: document.getElementById("detail-dialog"),
    dialogContent: document.getElementById("dialog-content"),
    dialogBackdrop: document.getElementById("dialog-backdrop")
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

    return fetch(ANILIST_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        query: query,
        variables: { malIds: missingIds }
      })
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("AniList HTTP " + response.status);
        }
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
          if (media.trailer && media.trailer.site === "youtube" && media.trailer.id) {
            trailer = "https://www.youtube.com/watch?v=" + encodeURIComponent(media.trailer.id);
          }

          artworkCache[String(media.idMal)] = {
            imageUrl: poster,
            bannerImage: banner,
            trailerUrl: trailer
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
      title: base.title || entry.title || "Untitled",
      year: base.year != null ? base.year : entry.year != null ? entry.year : "TBA",
      type: base.type || entry.type || "TV",
      episodes: base.episodes != null ? base.episodes : entry.episodes != null ? entry.episodes : null,
      status: base.status || entry.status || "Finished",
      score: typeof base.score === "number" ? base.score : typeof entry.score === "number" ? entry.score : null,
      studio: base.studio || entry.studio || "Studio TBA",
      genres: Array.isArray(base.genres) && base.genres.length > 0 ? base.genres.slice() : Array.isArray(entry.genres) ? entry.genres.slice() : ["Anime"],
      swatch: base.swatch || entry.swatch || pickSwatchForId(base.id),
      imageUrl: base.imageUrl || entry.imageUrl || "",
      bannerImage: base.bannerImage || entry.bannerImage || "",
      synopsis: base.synopsis || entry.synopsis || "Saved in your personal watchlist.",
      why: base.why || entry.why || "Saved in your personal watchlist.",
      services: Array.isArray(base.services) && base.services.length > 0 ? base.services.slice() : Array.isArray(entry.services) ? entry.services.slice() : ["Crunchyroll"],
      streamingLinks: base.streamingLinks || entry.streamingLinks || [],
      trailerUrl: base.trailerUrl || entry.trailerUrl || "",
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
    var msg = err && err.message ? String(err.message) : String(err || "");
    if (msg.indexOf("Quota exceeded") !== -1) {
      state.cloudNotice =
        "Daily cloud database quota has been reached. Changes remain saved locally in this browser until quota resets at midnight Pacific.";
    } else if (msg.indexOf("popup-closed-by-user") !== -1 || msg.indexOf("cancelled-popup-request") !== -1) {
      state.cloudNotice = "";
    } else if (msg.indexOf("popup-blocked") !== -1) {
      state.cloudNotice =
        "Sign-in popup was blocked by the browser. Please allow popups for this site and try again.";
    } else if (msg) {
      state.cloudNotice =
        "Could not sync with your cloud account right now. Your changes stay available in this browser.";
    }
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
      watchlist.splice(existingIndex, 1);
    } else {
      addedEntry = normalizeWatchlistEntry(item);
      if (addedEntry) {
        watchlist.unshift(addedEntry);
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

    var toggleBtns = document.querySelectorAll("[data-watchlist]");
    var savedNow = isInWatchlist(animeId);
    for (var j = 0; j < toggleBtns.length; j++) {
      if (toggleBtns[j].getAttribute("data-watchlist") === animeId) {
        toggleBtns[j].setAttribute("aria-pressed", savedNow ? "true" : "false");
        toggleBtns[j].textContent = savedNow
          ? "Saved in watchlist"
          : "Save to watchlist";
      }
    }

    if (state.activeDialogId === animeId && isDialogOpen()) {
      renderDialogBody(animeRegistry[animeId] || item);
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
          esc(state.user.photoURL) +
          '" alt="" referrerpolicy="no-referrer" onerror="this.remove()" />'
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

  function renderWatchlistNotice() {
    if (!els.watchlistNotice) {
      return;
    }
    if (!state.cloudNotice) {
      els.watchlistNotice.hidden = true;
      els.watchlistNotice.innerHTML = "";
      return;
    }
    els.watchlistNotice.innerHTML =
      "<span>" +
      esc(state.cloudNotice) +
      "</span>" +
      '<div class="status-banner-actions">' +
      '<button type="button" class="btn-secondary btn-compact" data-action="dismiss-cloud-notice">Dismiss</button>' +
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
        if (state.activeDialogId && isDialogOpen()) {
          renderDialogBody(animeRegistry[state.activeDialogId]);
        }

        for (var k = 0; k < toUpload.length; k++) {
          window.AniPickCloud.createWatchlistItem(toUpload[k]).catch(handleCloudError);
        }

        batchHydrateArtworkFromAniList(watchlist, function () {
          renderWatchlist();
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
      state.cloudNotice =
        "Cloud sign-in is initializing or unavailable. Your watchlist continues to save in this browser.";
      renderWatchlistNotice();
      return;
    }
    state.authBusy = true;
    state.cloudNotice = "";
    renderAuthHeader();
    renderAccountBanner();
    renderWatchlistNotice();

    window.AniPickCloud.signIn()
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
    window.AniPickCloud.signOut().catch(function (err) {
      state.authBusy = false;
      renderAuthHeader();
      handleCloudError(err);
    });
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

    var highlights = [];
    if (raw.rank) {
      highlights.push("Ranked #" + raw.rank + " on MyAnimeList");
    }
    if (raw.season && year) {
      highlights.push(
        raw.season.charAt(0).toUpperCase() + raw.season.slice(1) + " " + year + " season"
      );
    }
    if (raw.broadcast && raw.broadcast.string && raw.broadcast.string !== "Unknown") {
      highlights.push("Broadcasts " + raw.broadcast.string);
    }
    if (raw.source && raw.source !== "Unknown") {
      highlights.push("Adapted from " + raw.source);
    }

    var whyText = existing
      ? existing.why
      : highlights.length > 0
        ? highlights.join(". ") + "."
        : "Listed in the live MyAnimeList web catalog.";

    var trailerUrl =
      raw.trailer && raw.trailer.url ? safeHttpUrl(raw.trailer.url) : "";
    var malUrl = safeHttpUrl(raw.url);

    var normalized = {
      id: id,
      malId: malId,
      title: existing ? existing.title : title,
      year: year || (existing ? existing.year : "TBA"),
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
      malUrl: malUrl || (existing ? existing.malUrl || "" : ""),
      broadcast:
        raw.broadcast && raw.broadcast.string && raw.broadcast.string !== "Unknown"
          ? raw.broadcast.string
          : "",
      rank: raw.rank || null
    };

    applyCachedArtworkToItem(normalized);
    animeRegistry[id] = normalized;
    return normalized;
  }

  function fetchJikanJson(path) {
    return fetch(API_BASE + path, {
      headers: { Accept: "application/json" }
    }).then(function (response) {
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      return response.json();
    });
  }

  function getCollectionEndpoint(collectionKey, page) {
    var pageNum = page || 1;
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

  function loadCollectionFromWeb(collectionKey, forceRefresh, appendNextPage) {
    if (collectionKey === "curated") {
      state.loading = false;
      state.loadingMore = false;
      state.error = "";
      renderDiscoverCatalog();
      return Promise.resolve(collectionCache.curated);
    }

    if (!forceRefresh && !appendNextPage && collectionCache[collectionKey]) {
      state.loading = false;
      state.loadingMore = false;
      state.error = "";
      renderDiscoverCatalog();
      return Promise.resolve(collectionCache[collectionKey]);
    }

    var currentMeta = collectionMeta[collectionKey] || { page: 0, hasNext: false };
    var targetPage = appendNextPage ? currentMeta.page + 1 : 1;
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
        var baseList = appendNextPage && collectionCache[collectionKey]
          ? collectionCache[collectionKey].slice()
          : [];
        var seen = {};
        for (var b = 0; b < baseList.length; b++) {
          seen[baseList[b].id] = true;
        }
        var newlyAdded = [];
        for (var i = 0; i < rawItems.length; i++) {
          var item = normalizeJikanAnime(rawItems[i]);
          if (!seen[item.id]) {
            seen[item.id] = true;
            baseList.push(item);
            newlyAdded.push(item);
          }
        }
        collectionCache[collectionKey] = baseList;
        collectionMeta[collectionKey] = {
          page: targetPage,
          hasNext: Boolean(
            payload.pagination && payload.pagination.has_next_page && baseList.length < 96
          )
        };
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
        batchHydrateArtworkFromAniList(newlyAdded, function () {
          if (state.activeDialogId && isDialogOpen()) {
            renderDialogBody(animeRegistry[state.activeDialogId]);
          }
        });
        return baseList;
      })
      .catch(function () {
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
    if (!cleanTerm) {
      state.webSearchTerm = "";
      state.error = "";
      state.genre = "All";
      renderGenreChips();
      renderDiscoverCatalog();
      return;
    }

    state.webSearchTerm = cleanTerm;
    if (!appendNextPage) {
      state.genre = "All";
    }
    state.error = "";

    var cacheKey = cleanTerm.toLowerCase();
    if (!appendNextPage && searchCache[cacheKey]) {
      state.loading = false;
      state.loadingMore = false;
      renderGenreChips();
      renderDiscoverCatalog();
      return;
    }

    var currentMeta = searchMeta[cacheKey] || { page: 0, hasNext: false };
    var targetPage = appendNextPage ? currentMeta.page + 1 : 1;

    if (appendNextPage) {
      state.loadingMore = true;
    } else {
      state.loading = true;
      renderGenreChips();
    }
    renderDiscoverCatalog();

    fetchJikanJson(
      "/anime?q=" +
        encodeURIComponent(cleanTerm) +
        "&sfw=true&order_by=popularity&limit=24&page=" +
        targetPage
    )
      .then(function (payload) {
        var rawItems = Array.isArray(payload.data) ? payload.data : [];
        var baseList = appendNextPage && searchCache[cacheKey]
          ? searchCache[cacheKey].slice()
          : [];
        var seen = {};
        for (var b = 0; b < baseList.length; b++) {
          seen[baseList[b].id] = true;
        }
        var newlyAdded = [];
        for (var i = 0; i < rawItems.length; i++) {
          var item = normalizeJikanAnime(rawItems[i]);
          if (!seen[item.id]) {
            seen[item.id] = true;
            baseList.push(item);
            newlyAdded.push(item);
          }
        }
        searchCache[cacheKey] = baseList;
        searchMeta[cacheKey] = {
          page: targetPage,
          hasNext: Boolean(
            payload.pagination && payload.pagination.has_next_page && baseList.length < 96
          )
        };
        state.loading = false;
        state.loadingMore = false;
        if (state.webSearchTerm.toLowerCase() === cacheKey) {
          renderGenreChips();
          renderDiscoverCatalog();
        }
        batchHydrateArtworkFromAniList(newlyAdded);
      })
      .catch(function () {
        state.loading = false;
        state.loadingMore = false;
        state.error =
          "Live web search is temporarily unavailable. Local filtering still works on the curated library.";
        renderDiscoverCatalog();
      });
  }

  function hydrateDialogDetails(item) {
    if (!item || !item.malId) {
      return;
    }

    if (!detailLoaded[item.malId]) {
      detailLoaded[item.malId] = true;
      fetchJikanJson("/anime/" + encodeURIComponent(item.malId) + "/full")
        .then(function (payload) {
          if (!payload || !payload.data) {
            return;
          }
          var updated = normalizeJikanAnime(payload.data);
          if (state.activeDialogId === updated.id && isDialogOpen()) {
            renderDialogBody(updated);
          }
          if (updated.id === getPickOfTheDay().id) {
            renderHero();
          }
        })
        .catch(function () {
          detailLoaded[item.malId] = false;
        });
    }

    if (!picturesCache[item.malId] && !picturesLoading[item.malId]) {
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
            if (state.activeDialogId === item.id && isDialogOpen()) {
              renderDialogBody(animeRegistry[item.id] || item);
            }
          })
          .catch(function () {
            picturesLoading[item.malId] = false;
          });
      }, 420);
    }
  }

  /* Pick of the day */
  function getPickOfTheDay() {
    var now = new Date();
    var localDateMs = Date.UTC(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    var dayNumber = Math.floor(localDateMs / MS_PER_DAY);
    var index = ((dayNumber % ANIME.length) + ANIME.length) % ANIME.length;
    var base = ANIME[index];
    return animeRegistry[base.id] || base;
  }

  function renderHero() {
    var item = getPickOfTheDay();
    var primaryService =
      item.services && item.services.length > 0
        ? item.services[0]
        : SERVICES[0];
    var watchHref = watchUrl(item.title, primaryService);
    var saved = isInWatchlist(item.id);
    var posterHtml = item.imageUrl
      ? '<img class="hero-poster" src="' +
        esc(item.imageUrl) +
        '" alt="' +
        esc(item.title) +
        ' poster" referrerpolicy="no-referrer" onload="this.classList.add(\'is-loaded\')" onerror="this.remove()" />'
      : "";

    els.heroSlot.innerHTML =
      '<article class="hero-card">' +
      '<div class="hero-swatch" style="background-color:' +
      esc(item.swatch) +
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
      '<p class="pick-label" id="pick-heading">Pick of the day</p>' +
      '<h1 class="hero-title">' +
      esc(item.title) +
      "</h1>" +
      '<p class="hero-meta">' +
      esc(item.year) +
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
      "</div>" +
      "</div>" +
      "</article>";

    markAlreadyLoadedImages(els.heroSlot);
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

  /* Active dataset helpers */
  function getActiveSourceList() {
    if (state.webSearchTerm) {
      return searchCache[state.webSearchTerm.toLowerCase()] || [];
    }
    return collectionCache[state.collection] || [];
  }

  function collectGenres(list) {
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

  function syncCollectionButtons() {
    var btns = document.querySelectorAll("[data-collection]");
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute("data-collection");
      var isSelected = !state.webSearchTerm && key === state.collection;
      btns[i].setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
  }

  function getFilteredAnime() {
    var list = getActiveSourceList();
    var q = state.webSearchTerm ? "" : state.query.trim().toLowerCase();
    var selectedGenre = state.genre;

    var filtered = list.filter(function (item) {
      if (selectedGenre !== "All" && item.genres.indexOf(selectedGenre) === -1) {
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

  function buildCardHtml(item, trackingEntry) {
    var posterHtml = item.imageUrl
      ? '<img class="card-poster" src="' +
        esc(item.imageUrl) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add(\'is-loaded\')" onerror="this.remove()" />'
      : "";

    var trackingHtml = "";
    if (trackingEntry) {
      var statusLabel = WATCH_STATUS_LABELS[trackingEntry.watchStatus] || "Plan to watch";
      var epText =
        item.episodes && item.episodes > 0
          ? trackingEntry.episodesWatched + " / " + item.episodes + " ep"
          : trackingEntry.episodesWatched + " ep watched";
      var ratingText =
        trackingEntry.userRating > 0 ? "Rated " + trackingEntry.userRating + "/10" : "";
      trackingHtml =
        '<span class="card-tracking-meta">' +
        '<span class="card-tracking-accent">' +
        esc(statusLabel) +
        "</span>" +
        "<span>" +
        esc(epText) +
        (ratingText ? " &middot; " + esc(ratingText) : "") +
        "</span>" +
        "</span>";
    }

    return (
      '<button type="button" class="anime-card" data-open="' +
      esc(item.id) +
      '">' +
      '<span class="card-swatch" style="background-color:' +
      esc(item.swatch) +
      '">' +
      posterHtml +
      '<span class="card-swatch-year">' +
      esc(item.year) +
      "</span>" +
      '<span class="card-swatch-title" aria-hidden="true">' +
      esc(item.title) +
      "</span>" +
      "</span>" +
      '<span class="card-body">' +
      '<span class="card-top-meta">' +
      "<span>" +
      esc(item.year) +
      " &middot; " +
      esc(formatEpisodes(item.episodes)) +
      "</span>" +
      '<span class="card-score">' +
      esc(formatScore(item.score)) +
      "</span>" +
      "</span>" +
      '<span class="card-title">' +
      esc(item.title) +
      "</span>" +
      '<span class="card-submeta">' +
      esc(item.studio) +
      " &middot; " +
      esc(item.status) +
      "</span>" +
      trackingHtml +
      '<span class="card-synopsis">' +
      esc(item.synopsis) +
      "</span>" +
      '<span class="card-services">' +
      esc(item.services.join(" \u00b7 ")) +
      "</span>" +
      "</span>" +
      "</button>"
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

    if (state.webSearchTerm) {
      els.statusBanner.innerHTML =
        "<span>Web search results for &ldquo;" +
        esc(state.webSearchTerm) +
        "&rdquo; from MyAnimeList</span>" +
        '<div class="status-banner-actions">' +
        '<button type="button" class="btn-secondary btn-compact" data-action="clear-web-search">Back to collection</button>' +
        "</div>";
      els.statusBanner.hidden = false;
      return;
    }

    els.statusBanner.hidden = true;
    els.statusBanner.innerHTML = "";
  }

  function renderDiscoverCatalog() {
    syncCollectionButtons();

    if (state.webSearchTerm) {
      els.catalogHeading.textContent = "Web search";
      els.sourceCaption.textContent =
        "Live results collected from MyAnimeList";
    } else {
      var meta = COLLECTION_META[state.collection] || COLLECTION_META.curated;
      els.catalogHeading.textContent = meta.heading;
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

    var countText =
      items.length === sourceList.length
        ? items.length + (items.length === 1 ? " title" : " titles")
        : "Showing " + items.length + " of " + sourceList.length + " titles";
    els.resultCount.textContent = countText;

    if (items.length === 0) {
      els.animeGrid.innerHTML = "";
      els.animeGrid.hidden = true;
      els.emptyState.hidden = false;
      if (els.loadMoreWrap) {
        els.loadMoreWrap.hidden = true;
      }

      var hasLocalQuery = !state.webSearchTerm && state.query.trim().length > 0;
      els.emptyWebSearch.hidden = !hasLocalQuery;
      if (hasLocalQuery) {
        els.emptyTitle.textContent = "No matches in this collection";
        els.emptyCopy.textContent =
          'No titles matched "' +
          state.query.trim() +
          '" here. Search the full MyAnimeList web database instead.';
      } else {
        els.emptyTitle.textContent = "No matching titles";
        els.emptyCopy.textContent =
          "Try a different search term or switch back to all genres.";
      }
      return;
    }

    els.emptyState.hidden = true;
    els.animeGrid.hidden = false;

    var html = "";
    for (var i = 0; i < items.length; i++) {
      html += buildCardHtml(items[i], null);
    }
    els.animeGrid.innerHTML = html;
    markAlreadyLoadedImages(els.animeGrid);

    if (els.loadMoreWrap && els.loadMoreBtn) {
      var activeMeta = state.webSearchTerm
        ? searchMeta[state.webSearchTerm.toLowerCase()]
        : collectionMeta[state.collection];
      var canLoadMore =
        Boolean(activeMeta && activeMeta.hasNext) &&
        state.genre === "All" &&
        (!state.query.trim() || Boolean(state.webSearchTerm));
      els.loadMoreWrap.hidden = !canLoadMore;
      els.loadMoreBtn.disabled = state.loadingMore;
      els.loadMoreBtn.textContent = state.loadingMore
        ? "Loading more titles..."
        : "Load more titles";
    }
  }

  /* Daily feed rendering */
  function buildFeedThumbHtml(anime) {
    var imgHtml = anime.imageUrl
      ? '<img class="feed-thumb-img" src="' +
        esc(anime.imageUrl) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add(\'is-loaded\')" onerror="this.remove()" />'
      : "";
    return (
      '<button type="button" class="feed-thumb" data-open="' +
      esc(anime.id) +
      '" style="background-color:' +
      esc(anime.swatch) +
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
    if (media.trailer && media.trailer.site === "youtube" && media.trailer.id) {
      trailerUrl =
        "https://www.youtube.com/watch?v=" + encodeURIComponent(media.trailer.id);
    }

    var score =
      typeof media.averageScore === "number" && media.averageScore > 0
        ? media.averageScore / 10
        : existing
          ? existing.score
          : null;

    var normalized = {
      id: id,
      malId: malId,
      title: existing ? existing.title : title,
      year: media.seasonYear || (existing ? existing.year : new Date().getFullYear()),
      type: media.format || (existing ? existing.type : "TV"),
      episodes: media.episodes != null ? media.episodes : existing ? existing.episodes : null,
      status: media.status === "RELEASING" ? "Ongoing" : existing ? existing.status : "Ongoing",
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
        : "Currently airing weekly. Open details for streaming links, synopsis, and artwork.",
      services: services,
      streamingLinks: streamingLinks,
      trailerUrl: trailerUrl || (existing ? existing.trailerUrl || "" : ""),
      malUrl:
        (existing ? existing.malUrl || "" : "") ||
        (malId ? "https://myanimelist.net/anime/" + malId : safeHttpUrl(media.siteUrl))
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
    for (var i = 0; i < list.length; i++) {
      if (list[i].airingAtMs > nowMs) {
        nextItem = list[i];
        break;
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
        esc(anime.imageUrl) +
        '" alt="' +
        esc(anime.title) +
        ' poster" referrerpolicy="no-referrer" onload="this.classList.add(\'is-loaded\')" onerror="this.remove()" />'
      : "";

    els.nextAiringSlot.innerHTML =
      '<article class="next-airing-card">' +
      '<div class="next-airing-media" style="background-color:' +
      esc(anime.swatch) +
      '">' +
      posterHtml +
      '<p class="next-airing-fallback" aria-hidden="true">' +
      esc(anime.title) +
      "</p>" +
      "</div>" +
      '<div class="next-airing-body">' +
      '<p class="next-airing-label" id="next-airing-heading">Next episode countdown</p>' +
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

  function renderLiveFeed() {
    renderTimezoneLabel();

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
    var list = airingSchedule || [];
    var filtered = list.filter(function (entry) {
      if (state.scheduleDay === "all") {
        return true;
      }
      return getLocalDayKey(entry.airingAtMs) === state.scheduleDay;
    });

    if (filtered.length === 0) {
      els.liveFeedList.innerHTML =
        '<li class="feed-item">' +
        '<span class="feed-date">Schedule</span>' +
        '<div class="feed-content"><p class="feed-text">No scheduled episodes for this day. Select All days or refresh the schedule.</p></div>' +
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

      var dayKey = getLocalDayKey(entry.airingAtMs);
      var dayLabel = formatScheduleDayLabel(dayKey);
      var clockLabel = formatLocalClock(entry.airingAtMs);
      var countdown = formatCompactCountdown(entry.airingAtMs, nowMs);
      var summary =
        anime.synopsis.length > 165
          ? anime.synopsis.slice(0, 162).trim() + "..."
          : anime.synopsis;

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
        '<span class="feed-meta">' +
        esc(anime.studio) +
        " &middot; Score " +
        esc(formatScore(anime.score)) +
        "</span>" +
        "</div>" +
        '<p class="feed-text">' +
        esc(summary) +
        "</p>" +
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
      "query ($start: Int, $end: Int) { Page(page: 1, perPage: 30) { airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) { id episode airingAt media { id idMal isAdult title { english romaji } coverImage { extraLarge large } bannerImage averageScore episodes format status seasonYear genres description(asHtml: false) siteUrl studios(isMain: true) { nodes { name } } externalLinks { site url type } trailer { id site } } } } }";

    fetch(ANILIST_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        query: query,
        variables: { start: startSec, end: endSec }
      })
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("AniList HTTP " + response.status);
        }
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

  function renderWatchlistGrid() {
    var filtered = watchlist.filter(function (entry) {
      return state.watchlistStatus === "all" || entry.watchStatus === state.watchlistStatus;
    });

    if (watchlist.length === 0) {
      els.watchlistGrid.innerHTML = "";
      els.watchlistGrid.hidden = true;
      els.watchlistEmpty.hidden = false;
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
      if (els.watchlistEmptyTitle) {
        els.watchlistEmptyTitle.textContent = "No titles in this status";
      }
      if (els.watchlistEmptyCopy) {
        els.watchlistEmptyCopy.textContent =
          "Switch back to All saved or update a title's watch status from its details dialog.";
      }
      return;
    }

    els.watchlistEmpty.hidden = true;
    els.watchlistGrid.hidden = false;

    var html = "";
    for (var i = 0; i < filtered.length; i++) {
      var entry = filtered[i];
      var item = animeRegistry[entry.id] || entry;
      html += buildCardHtml(item, entry);
    }
    els.watchlistGrid.innerHTML = html;
    markAlreadyLoadedImages(els.watchlistGrid);
  }

  function renderWatchlist() {
    syncWatchlistBadge();
    renderAccountBanner();
    renderWatchlistNotice();
    renderWatchlistStatusFilters();
    renderWatchlistGrid();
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
        esc(item.bannerImage) +
        '" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.remove()" />' +
        "</div>"
      : "";

    var posterHtml = activePoster
      ? '<img class="dialog-poster" id="dialog-main-poster" src="' +
        esc(activePoster) +
        '" alt="' +
        esc(item.title) +
        ' poster" referrerpolicy="no-referrer" onerror="this.remove()" />'
      : "";

    var extraActionsHtml = "";
    if (activePoster) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" id="dialog-full-poster-link" href="' +
        esc(activePoster) +
        '" target="_blank" rel="noopener noreferrer">Full poster</a>';
    }
    if (item.trailerUrl) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" href="' +
        esc(item.trailerUrl) +
        '" target="_blank" rel="noopener noreferrer">Watch trailer</a>';
    }
    if (item.malUrl) {
      extraActionsHtml +=
        '<a class="btn-secondary btn-compact" href="' +
        esc(item.malUrl) +
        '" target="_blank" rel="noopener noreferrer">MyAnimeList</a>';
    }

    var galleryHtml = "";
    if (posters.length > 1) {
      var thumbsHtml = "";
      for (var p = 0; p < posters.length; p++) {
        var isCurrent = posters[p] === activePoster;
        thumbsHtml +=
          '<button type="button" class="artwork-thumb-btn" data-poster="' +
          esc(posters[p]) +
          '" aria-pressed="' +
          (isCurrent ? "true" : "false") +
          '" aria-label="Show artwork ' +
          (p + 1) +
          '">' +
          '<img class="artwork-thumb-img" src="' +
          esc(posters[p]) +
          '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.remove()" />' +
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

      trackerHtml =
        '<section class="dialog-section">' +
        '<h3 class="dialog-section-title">Your progress</h3>' +
        '<div class="tracker-panel" data-tracker-root="' +
        esc(item.id) +
        '">' +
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

    els.dialogContent.innerHTML =
      bannerHtml +
      '<div class="dialog-header" style="background-color:' +
      esc(item.swatch) +
      '">' +
      '<div class="dialog-header-lead">' +
      posterHtml +
      '<div class="dialog-header-copy">' +
      '<p class="dialog-meta">' +
      esc(item.year) +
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
      extraActionsHtml +
      "</div>" +
      trackerHtml +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">About</h3>' +
      '<p class="dialog-copy">' +
      esc(item.synopsis) +
      "</p>" +
      "</section>" +
      '<section class="dialog-section">' +
      '<h3 class="dialog-section-title">Why watch</h3>' +
      '<p class="dialog-copy">' +
      esc(item.why) +
      "</p>" +
      "</section>" +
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

  function openDialog(animeId, triggerEl) {
    var item = animeRegistry[animeId];
    if (!item) {
      return;
    }

    state.lastTrigger = triggerEl || document.activeElement;
    state.activeDialogId = item.id;
    state.activePosterUrl = item.imageUrl || "";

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

    var closeBtn = els.dialogContent.querySelector("[data-close-dialog]");
    if (closeBtn) {
      closeBtn.focus();
    }

    hydrateDialogDetails(item);
  }

  function closeDialog() {
    state.activeDialogId = null;
    state.activePosterUrl = "";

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
  }

  /* Tabs & URL hash routing */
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
    if (window.location.hash === "#feed") {
      setTab("feed", false);
    } else if (window.location.hash === "#watchlist") {
      setTab("watchlist", false);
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
    if (state.webSearchTerm && state.query.trim() === "") {
      state.webSearchTerm = "";
      state.error = "";
      renderGenreChips();
    }
    if (!state.webSearchTerm) {
      renderDiscoverCatalog();
    }
  });

  els.searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    runWebSearch(els.searchInput.value, false);
  });

  if (els.sortSelect) {
    els.sortSelect.addEventListener("change", function (event) {
      state.sort = event.target.value || "default";
      renderDiscoverCatalog();
    });
  }

  if (els.loadMoreBtn) {
    els.loadMoreBtn.addEventListener("click", function () {
      if (state.loadingMore) {
        return;
      }
      if (state.webSearchTerm) {
        runWebSearch(state.webSearchTerm, true);
      } else {
        loadCollectionFromWeb(state.collection, false, true);
      }
    });
  }

  els.emptyWebSearch.addEventListener("click", function () {
    runWebSearch(state.query, false);
  });

  els.resetFilters.addEventListener("click", function () {
    state.query = "";
    state.genre = "All";
    state.sort = "default";
    state.webSearchTerm = "";
    state.error = "";
    els.searchInput.value = "";
    if (els.sortSelect) {
      els.sortSelect.value = "default";
    }
    renderGenreChips();
    renderDiscoverCatalog();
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
        renderDiscoverCatalog();
      }
      return;
    }

    var collectionBtn = event.target.closest("[data-collection]");
    if (collectionBtn) {
      var nextCollection = collectionBtn.getAttribute("data-collection");
      if (nextCollection) {
        if (state.webSearchTerm) {
          state.webSearchTerm = "";
          state.query = "";
          els.searchInput.value = "";
        }
        state.collection = nextCollection;
        state.genre = "All";
        state.error = "";
        if (state.user && window.AniPickCloud) {
          window.AniPickCloud.updateDefaultCollection(nextCollection).catch(handleCloudError);
        }
        renderGenreChips();
        loadCollectionFromWeb(nextCollection, false, false);
      }
      return;
    }

    var actionBtn = event.target.closest("[data-action]");
    if (actionBtn) {
      var action = actionBtn.getAttribute("data-action");
      if (action === "clear-web-search") {
        state.webSearchTerm = "";
        state.query = "";
        state.genre = "All";
        state.error = "";
        els.searchInput.value = "";
        renderGenreChips();
        renderDiscoverCatalog();
      } else if (action === "back-curated") {
        state.collection = "curated";
        state.webSearchTerm = "";
        state.genre = "All";
        state.error = "";
        renderGenreChips();
        renderDiscoverCatalog();
      } else if (action === "retry-web") {
        if (state.webSearchTerm) {
          delete searchCache[state.webSearchTerm.toLowerCase()];
          delete searchMeta[state.webSearchTerm.toLowerCase()];
          runWebSearch(state.webSearchTerm, false);
        } else {
          loadCollectionFromWeb(state.collection, true, false);
        }
      } else if (action === "dismiss-cloud-notice") {
        state.cloudNotice = "";
        renderWatchlistNotice();
      }
      return;
    }

    var closeTrigger = event.target.closest("[data-close-dialog]");
    if (closeTrigger) {
      closeDialog();
    }
  });

  /* Backdrop click & Escape handling for dialog */
  els.dialog.addEventListener("click", function (event) {
    if (event.target === els.dialog) {
      closeDialog();
    }
  });

  els.dialog.addEventListener("close", function () {
    state.activeDialogId = null;
    state.activePosterUrl = "";
    if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
      state.lastTrigger.focus();
      state.lastTrigger = null;
    }
  });

  els.dialogBackdrop.addEventListener("click", closeDialog);

  document.addEventListener("keydown", function (event) {
    if (
      !supportsNativeDialog &&
      event.key === "Escape" &&
      els.dialog.hasAttribute("open")
    ) {
      closeDialog();
    }
  });

  window.addEventListener("anipick:cloud-ready", bindCloudBridge);

  /* Initial render */
  loadArtworkCache();
  applyArtworkAcrossRegistry();
  watchlist = loadWatchlist();
  syncThemeButton();
  renderAuthHeader();
  renderHero();
  renderGenreChips();
  renderDiscoverCatalog();
  renderEditorialFeed();
  renderLiveFeed();
  renderWatchlist();
  syncTabFromHash();
  bindCloudBridge();

  /* Batch-fetch official high-res posters and banner artwork for all 36 curated titles in 1 request */
  batchHydrateArtworkFromAniList(ANIME, function () {
    renderHero();
    if (state.collection === "curated" && !state.webSearchTerm) {
      renderDiscoverCatalog();
    }
    renderEditorialFeed();
    if (state.tab === "feed") {
      renderLiveFeed();
    }
    renderWatchlist();
    if (state.activeDialogId && isDialogOpen()) {
      renderDialogBody(animeRegistry[state.activeDialogId]);
    }
  });

  window.requestAnimationFrame(function () {
    els.root.classList.add("theme-ready");
  });
})();

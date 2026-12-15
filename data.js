/*
 * Web-collected catalog and seasonal feed data for AniPick.
 * Serves as the instant editorial catalog and offline fallback alongside live web queries.
 */

const SERVICES = [
  "Crunchyroll",
  "Netflix",
  "Hulu",
  "HIDIVE",
  "Amazon Prime Video"
];

const ANIME = [
  {
    id: "frieren-beyond-journeys-end",
    malId: 52991,
    title: "Frieren: Beyond Journey's End",
    year: 2023,
    type: "TV",
    episodes: 28,
    status: "Finished",
    score: 9.3,
    studio: "Madhouse",
    genres: ["Adventure", "Drama", "Fantasy"],
    swatch: "#24463C",
    synopsis:
      "After a ten-year quest to defeat the Demon King concludes, elven mage Frieren outlives her human companions and retraces their route across the northern lands to understand the fleeting lives she once took for granted.",
    why:
      "Most fantasy stories end when the villain falls; Frieren begins with the quiet decades that follow. Its patient pacing, expressive character animation, and warm reflection on memory keep it near the top of all-time rankings.",
    services: ["Crunchyroll", "Netflix"],
    updated: "2026-12-14",
    updateNote: "Continues to anchor top all-time rankings alongside its 2026 sequel continuation."
  },
  {
    id: "the-apothecary-diaries",
    malId: 54492,
    title: "The Apothecary Diaries",
    year: 2023,
    type: "TV",
    episodes: 24,
    status: "Ongoing",
    score: 8.9,
    studio: "OLM",
    genres: ["Drama", "Historical", "Mystery"],
    swatch: "#6E2E3A",
    synopsis:
      "Kidnapped and sold into service at the imperial rear palace, sharp-tongued herbalist Maomao uses her obsession with poisons and medicine to unravel court conspiracies and quiet tragedies behind palace walls.",
    why:
      "Maomao is one of the sharpest protagonists in recent anime. Episodic medical mysteries interlock into sweeping palace intrigue, giving the series effortless charm across multiple seasons.",
    services: ["Crunchyroll", "Netflix"],
    updated: "2026-12-14",
    updateNote: "Season 3 simulcasts on Crunchyroll as one of Fall 2026's highest-rated returns."
  },
  {
    id: "solo-leveling",
    malId: 52299,
    title: "Solo Leveling",
    year: 2024,
    type: "TV",
    episodes: 25,
    status: "Ongoing",
    score: 8.7,
    studio: "A-1 Pictures",
    genres: ["Action", "Adventure", "Fantasy"],
    swatch: "#1F3054",
    synopsis:
      "In a world where dimensional gates connect humanity to monster-filled dungeons, notoriously weak hunter Sung Jinwoo survives a deadly double dungeon and awakens a mysterious system that lets him level up without limit.",
    why:
      "A-1 Pictures turns a breakout webtoon phenomenon into kinetic event television. Escalating dungeon choreography, crisp sound design, and relentless momentum make it a modern action benchmark.",
    services: ["Crunchyroll"],
    updated: "2026-12-13",
    updateNote: "Includes both the opening cour and the acclaimed sequel arcs on Crunchyroll."
  },
  {
    id: "dandadan",
    malId: 57334,
    title: "Dandadan",
    year: 2024,
    type: "TV",
    episodes: 24,
    status: "Ongoing",
    score: 8.6,
    studio: "Science SARU",
    genres: ["Action", "Comedy", "Sci-Fi", "Supernatural"],
    swatch: "#7A2632",
    synopsis:
      "High schoolers Momo, who believes in ghosts, and Okarun, who believes in aliens, dare each other to prove the other wrong—only to discover both exist and get tangled in supernatural chaos together.",
    why:
      "Science SARU pours daring color palettes and rubbery, inventive animation into every frame. Beneath the frantic genre-mashing comedy sits a genuinely sweet teenage friendship.",
    services: ["Crunchyroll", "Netflix", "Hulu"],
    updated: "2026-12-12",
    updateNote: "Multi-cour adaptation streaming simultaneously across Crunchyroll and Netflix."
  },
  {
    id: "sakamoto-days",
    malId: 58939,
    title: "Sakamoto Days",
    year: 2025,
    type: "TV",
    episodes: 22,
    status: "Ongoing",
    score: 8.2,
    studio: "TMS Entertainment",
    genres: ["Action", "Comedy"],
    swatch: "#364A2B",
    synopsis:
      "Once the underworld's most feared hitman, Taro Sakamoto retired for love, gained a comfortable dad bod, and now runs a neighborhood convenience store while fending off assassins without breaking his vow never to kill again.",
    why:
      "Few action comedies juggle domestic warmth and inventive convenience-store fight choreography this smoothly. Every everyday aisle object becomes a prop in deadpan slapstick battles.",
    services: ["Netflix"],
    updated: "2026-12-11",
    updateNote: "Streaming worldwide on Netflix with full dual-cour availability."
  },
  {
    id: "delicious-in-dungeon",
    malId: 52701,
    title: "Delicious in Dungeon",
    year: 2024,
    type: "TV",
    episodes: 24,
    status: "Ongoing",
    score: 8.6,
    studio: "Trigger",
    genres: ["Adventure", "Comedy", "Fantasy"],
    swatch: "#5D4029",
    synopsis:
      "Broke and racing to rescue his sister from a red dragon's stomach, knight Laios convinces his party to survive their descent into a vast underground labyrinth by cooking the dungeon's own monsters.",
    why:
      "What starts as a playful fantasy cooking show steadily reveals an intricate ecological world and sharp character dynamics. Trigger brings tactile joy to every simmering pot while building toward genuinely tense stakes.",
    services: ["Netflix"],
    updated: "2026-12-10",
    updateNote: "Status remains Ongoing ahead of the second season continuation."
  },
  {
    id: "march-comes-in-like-a-lion",
    malId: 31646,
    title: "March Comes in Like a Lion",
    year: 2016,
    type: "TV",
    episodes: 44,
    status: "Finished",
    score: 8.9,
    studio: "Shaft",
    genres: ["Drama", "Slice of Life"],
    swatch: "#2A3F5F",
    synopsis:
      "Seventeen-year-old professional shogi player Rei Kiriyama lives alone in downtown Tokyo, weighed down by grief and isolation until the lively Kawamoto sisters pull him back into the warmth of shared meals and family life.",
    why:
      "You never need to know the rules of shogi to feel the weight of every match. Shaft pairs painterly visual metaphors with extraordinary empathy, balancing heavy portraits of depression against genuinely earned moments of tenderness.",
    services: ["Crunchyroll", "Netflix"],
    updated: "2026-12-09",
    updateNote: "Both seasons verified streaming on Crunchyroll and Netflix."
  },
  {
    id: "mob-psycho-100",
    malId: 32182,
    title: "Mob Psycho 100",
    year: 2016,
    type: "TV",
    episodes: 37,
    status: "Finished",
    score: 8.8,
    studio: "Bones",
    genres: ["Action", "Comedy", "Supernatural"],
    swatch: "#4B2E63",
    synopsis:
      "Shigeo Kageyama, nicknamed Mob, possesses immense psychic abilities yet wants nothing more than to improve himself the ordinary way while working part-time for his smooth-talking con-artist mentor, Reigen.",
    why:
      "Behind the wild, hand-drawn sakuga and deadpan humor is a remarkably sincere coming-of-age story about self-worth and emotional honesty. Its complete three-season run sticks the landing without a wasted arc.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-08",
    updateNote: "Complete three-season, 37-episode adaptation."
  },
  {
    id: "odd-taxi",
    malId: 46102,
    title: "Odd Taxi",
    year: 2021,
    type: "TV",
    episodes: 13,
    status: "Finished",
    score: 8.7,
    studio: "OLM / P.I.C.S.",
    genres: ["Drama", "Mystery", "Thriller"],
    swatch: "#7C4A15",
    synopsis:
      "Odokawa, an eccentric forty-one-year-old walrus taxi driver in Tokyo, ferries a quirky roster of passengers whose seemingly unrelated conversations gradually entangle him in the disappearance of a local high school girl.",
    why:
      "Beneath its charming anthropomorphic cast sits one of the tightest neo-noir scripts in modern anime. Every throwaway line in the backseat pays off by the finale, making it an ideal weekend binge for mystery fans.",
    services: ["Crunchyroll"],
    updated: "2026-12-06",
    updateNote: "Recommended single-cour neo-noir mystery."
  },
  {
    id: "ping-pong-the-animation",
    malId: 22135,
    title: "Ping Pong the Animation",
    year: 2014,
    type: "TV",
    episodes: 11,
    status: "Finished",
    score: 8.6,
    studio: "Tatsunoko Production",
    genres: ["Drama", "Sports"],
    swatch: "#7E2B2B",
    synopsis:
      "Childhood friends Peco and Smile share a gift for table tennis, yet approach competition from opposite ends of ambition as an inter-high tournament forces five distinct rivals to confront why they play.",
    why:
      "Masaaki Yuasa's sketchy, kinetic linework turns table tennis rallies into pure psychological cinema. In just eleven episodes, it gives every competitor a memorable arc and redefines what a sports series can say about talent.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-04",
    updateNote: "Compact eleven-episode sports drama essential."
  },
  {
    id: "pluto",
    malId: 35737,
    title: "Pluto",
    year: 2023,
    type: "TV",
    episodes: 8,
    status: "Finished",
    score: 8.5,
    studio: "Studio M2",
    genres: ["Mystery", "Sci-Fi", "Thriller"],
    swatch: "#2D3640",
    synopsis:
      "Europol detective Gesicht, an advanced android himself, investigates a string of murders targeting the world's seven most powerful robots and the human advocates who wrote international robot-rights law.",
    why:
      "Adapted from Naoki Urasawa's reimagining of Astro Boy, Pluto plays like an eight-part prestige sci-fi film series. Each hour-long episode digs into grief, war, and what empathy means when machines begin to dream.",
    services: ["Netflix"],
    updated: "2026-12-02",
    updateNote: "Eight hour-long episodes available to stream in full on Netflix."
  },
  {
    id: "a-place-further-than-the-universe",
    malId: 35839,
    title: "A Place Further than the Universe",
    year: 2018,
    type: "TV",
    episodes: 13,
    status: "Finished",
    score: 8.5,
    studio: "Madhouse",
    genres: ["Adventure", "Drama", "Slice of Life"],
    swatch: "#1D4B63",
    synopsis:
      "Four high school girls with very different reasons for wanting to shake up their lives pool their determination to join a civilian expedition bound for Antarctica.",
    why:
      "Few shows capture the exhilarating terror of taking your first real leap quite like this original series. Its crisp direction, soaring soundtrack, and earned emotional catharsis leave a lasting impression long after the final episode.",
    services: ["Crunchyroll", "HIDIVE", "Amazon Prime Video"],
    updated: "2026-11-28",
    updateNote: "Essential single-season original adventure."
  }
];

const FEED = [
  {
    date: "2026-12-14",
    animeId: "the-apothecary-diaries",
    text: "Fall 2026 spotlight: The Apothecary Diaries Season 3 continues its weekly Crunchyroll simulcast, keeping Maomao's imperial court mysteries near the top of seasonal charts."
  },
  {
    date: "2026-12-14",
    animeId: "frieren-beyond-journeys-end",
    text: "Winter and year-end pick: Madhouse's Frieren holds its place among the highest-rated anime ever aired, with new sequel segments keeping longtime fans talking."
  },
  {
    date: "2026-12-13",
    animeId: "solo-leveling",
    text: "Action standby: Solo Leveling's sequel arcs from A-1 Pictures remain one of the most-watched action runs on Crunchyroll."
  },
  {
    date: "2026-12-12",
    animeId: "dandadan",
    text: "Science SARU's Dandadan remains a standout for viewers looking for inventive animation, supernatural comedy, and fast pacing across Crunchyroll and Netflix."
  },
  {
    date: "2026-12-11",
    animeId: "sakamoto-days",
    text: "Added Sakamoto Days from TMS Entertainment to the catalog—ideal if you want crisp martial-arts slapstick on Netflix."
  },
  {
    date: "2026-12-09",
    animeId: "march-comes-in-like-a-lion",
    text: "Quiet winter rewatch: both seasons of March Comes in Like a Lion remain available across Crunchyroll and Netflix."
  },
  {
    date: "2026-12-06",
    animeId: "odd-taxi",
    text: "Weekend binge pick: thirteen episodes of sharp Tokyo noir where every conversation matters."
  },
  {
    date: "2026-12-02",
    animeId: "pluto",
    text: "Sci-fi highlight: Pluto's eight feature-length episodes deliver a complete, atmospheric detective drama on Netflix."
  }
];

/* Fallback weekly broadcast times (dayOfWeek: 0=Sun..6=Sat, hour/minute in UTC) used if live web schedule is unreachable */
const SCHEDULE_FALLBACK = [
  {
    animeId: "the-apothecary-diaries",
    episode: 11,
    dayOfWeek: 5,
    hourUtc: 14,
    minuteUtc: 0,
    service: "Crunchyroll"
  },
  {
    animeId: "solo-leveling",
    episode: 10,
    dayOfWeek: 6,
    hourUtc: 15,
    minuteUtc: 30,
    service: "Crunchyroll"
  },
  {
    animeId: "dandadan",
    episode: 12,
    dayOfWeek: 4,
    hourUtc: 15,
    minuteUtc: 26,
    service: "Crunchyroll"
  },
  {
    animeId: "sakamoto-days",
    episode: 9,
    dayOfWeek: 6,
    hourUtc: 14,
    minuteUtc: 0,
    service: "Netflix"
  },
  {
    animeId: "delicious-in-dungeon",
    episode: 8,
    dayOfWeek: 4,
    hourUtc: 13,
    minuteUtc: 30,
    service: "Netflix"
  },
  {
    animeId: "frieren-beyond-journeys-end",
    episode: 14,
    dayOfWeek: 5,
    hourUtc: 14,
    minuteUtc: 0,
    service: "Crunchyroll"
  }
];

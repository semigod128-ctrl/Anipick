/*
 * Web-collected catalog and seasonal feed data for AniPick.
 * Expanded 36-title editorial library spanning modern hits, acclaimed classics, and animated films.
 * Serves as the instant editorial catalog and offline fallback alongside live web queries.
 */

const SERVICES = [
  "Crunchyroll",
  "Netflix",
  "Hulu",
  "HIDIVE",
  "Amazon Prime Video",
  "Max"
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
    updateNote: "Continues to anchor top all-time rankings alongside its sequel continuation."
  },
  {
    id: "fullmetal-alchemist-brotherhood",
    malId: 5114,
    title: "Fullmetal Alchemist: Brotherhood",
    year: 2009,
    type: "TV",
    episodes: 64,
    status: "Finished",
    score: 9.1,
    studio: "Bones",
    genres: ["Action", "Adventure", "Drama", "Fantasy"],
    swatch: "#6B2424",
    synopsis:
      "After a forbidden alchemical ritual costs Edward Elric his arm and leg and binds his younger brother Alphonse's soul to a suit of armor, the brothers search for the Philosopher's Stone and uncover a conspiracy spanning their entire nation.",
    why:
      "Rarely does a long-form fantasy epic pace every mystery, ensemble character, and thematic payoff with this much precision. Bones delivers a complete 64-episode adventure with an unforgettable finale.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-14",
    updateNote: "Enduring consensus benchmark for complete fantasy-adventure storytelling."
  },
  {
    id: "steins-gate",
    malId: 9253,
    title: "Steins;Gate",
    year: 2011,
    type: "TV",
    episodes: 24,
    status: "Finished",
    score: 9.1,
    studio: "White Fox",
    genres: ["Drama", "Sci-Fi", "Thriller"],
    swatch: "#293949",
    synopsis:
      "Self-proclaimed mad scientist Rintaro Okabe and his Akihabara labmates accidentally turn a microwave into a device that sends text messages into the past, triggering shifting worldlines and a desperate race against tragedy.",
    why:
      "Its unhurried opening half builds an affectionate found family in sweltering summer Akihabara so that when the time-travel thriller snaps shut in the second half, every consequence hits like a freight train.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-14",
    updateNote: "Essential sci-fi thriller verified across Crunchyroll and Hulu."
  },
  {
    id: "hunter-x-hunter-2011",
    malId: 11061,
    title: "Hunter x Hunter (2011)",
    year: 2011,
    type: "TV",
    episodes: 148,
    status: "Finished",
    score: 9.0,
    studio: "Madhouse",
    genres: ["Action", "Adventure", "Fantasy"],
    swatch: "#234A33",
    synopsis:
      "Twelve-year-old Gon Freecss sets out to pass the grueling Hunter Exam and find his estranged father, forging an inseparable bond with former assassin Killua across continents of treasure hunters, Nen masters, and deadly threats.",
    why:
      "Hunter x Hunter constantly reinvents its tone—from tournament adventure to heist noir to devastating philosophical tragedy—backed by one of the smartest power systems ever written.",
    services: ["Crunchyroll", "Netflix", "Hulu"],
    updated: "2026-12-13",
    updateNote: "All 148 episodes streaming across major platforms."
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
    updateNote: "Continues as one of the highest-rated returning mystery dramas."
  },
  {
    id: "monster",
    malId: 19,
    title: "Monster",
    year: 2004,
    type: "TV",
    episodes: 74,
    status: "Finished",
    score: 8.9,
    studio: "Madhouse",
    genres: ["Drama", "Mystery", "Thriller"],
    swatch: "#2B313B",
    synopsis:
      "Brilliant neurosurgeon Dr. Kenzo Tenma risks his career in 1980s Germany to save a young boy's life over a politician's—only to discover years later that the boy grew into a chilling, charismatic serial killer.",
    why:
      "Naoki Urasawa's slow-burn European thriller treats every minor character with novelistic empathy. It plays like prestige live-action crime television with a deeply haunting moral core.",
    services: ["Netflix"],
    updated: "2026-12-12",
    updateNote: "Complete 74-episode psychological thriller available on Netflix."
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
    id: "vinland-saga",
    malId: 37521,
    title: "Vinland Saga",
    year: 2019,
    type: "TV",
    episodes: 48,
    status: "Finished",
    score: 8.8,
    studio: "Wit Studio / MAPPA",
    genres: ["Action", "Adventure", "Drama", "Historical"],
    swatch: "#3D4C38",
    synopsis:
      "Raised on tales of a distant western paradise called Vinland, young Thorfinn grows up consumed by vengeance in eleventh-century Viking wars before a brutal turning point forces him to ask what it truly means to be a warrior.",
    why:
      "Its first season is a visceral historical war epic; its second is one of the most moving meditations on atonement and nonviolence in modern television.",
    services: ["Crunchyroll", "Netflix", "Amazon Prime Video"],
    updated: "2026-12-13",
    updateNote: "Both complete 24-episode seasons streaming worldwide."
  },
  {
    id: "bocchi-the-rock",
    malId: 47917,
    title: "Bocchi the Rock!",
    year: 2022,
    type: "TV",
    episodes: 12,
    status: "Finished",
    score: 8.8,
    studio: "CloverWorks",
    genres: ["Comedy", "Music", "Slice of Life"],
    swatch: "#7C3057",
    synopsis:
      "Painfully anxious guitarist Hitori Gotoh practices alone in her closet dreaming of band fame until a chance sidewalk encounter pulls her into Shimokitazawa live-house outfit Kessoku Band.",
    why:
      "CloverWorks turns social anxiety into mixed-media visual comedy—claymation, live-action cuts, glitching sprites—while grounding the show in legitimately great indie-rock concert scenes.",
    services: ["Crunchyroll"],
    updated: "2026-12-12",
    updateNote: "Twelve-episode music comedy essential on Crunchyroll."
  },
  {
    id: "cowboy-bebop",
    malId: 1,
    title: "Cowboy Bebop",
    year: 1998,
    type: "TV",
    episodes: 26,
    status: "Finished",
    score: 8.8,
    studio: "Sunrise",
    genres: ["Action", "Adventure", "Sci-Fi"],
    swatch: "#5A3825",
    synopsis:
      "In 2071, ragtag bounty hunters Spike Spiegel, Jet Black, Faye Valentine, and hacker Ed drift across the solar system aboard the ship Bebop, chasing payouts while outrunning the ghosts of their pasts.",
    why:
      "Shinichiro Watanabe's jazz-soaked space western remains effortlessly cool nearly three decades on. Yoko Kanno's soundtrack and razor-sharp episodic filmmaking make every session feel timeless.",
    services: ["Crunchyroll", "Hulu", "Netflix"],
    updated: "2026-12-11",
    updateNote: "Timeless 26-session sci-fi noir classic."
  },
  {
    id: "attack-on-titan",
    malId: 16498,
    title: "Attack on Titan",
    year: 2013,
    type: "TV",
    episodes: 89,
    status: "Finished",
    score: 8.8,
    studio: "Wit Studio / MAPPA",
    genres: ["Action", "Drama", "Mystery", "Thriller"],
    swatch: "#4F3228",
    synopsis:
      "Behind towering concentric walls built to keep man-eating Titans at bay, Eren Yeager watches his hometown fall and joins the Survey Corps to uncover the buried history of humanity's cage.",
    why:
      "What opens as a relentless survival thriller steadily expands into a sweeping political and tragic war drama whose foreshadowing rewards every rewatch.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-12",
    updateNote: "Complete four-season run including finale specials."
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
    id: "spirited-away",
    malId: 199,
    title: "Spirited Away",
    year: 2001,
    type: "Movie",
    episodes: 1,
    status: "Finished",
    score: 8.8,
    studio: "Studio Ghibli",
    genres: ["Adventure", "Fantasy", "Supernatural"],
    swatch: "#7A2D28",
    synopsis:
      "Ten-year-old Chihiro wanders with her parents into an abandoned amusement park that awakens at dusk as a bustling spirit bathhouse, forcing her to work for witch Yubaba to save her transformed family.",
    why:
      "Hayao Miyazaki's Academy Award-winning masterpiece brims with tactile hand-drawn craft, unforgettable creatures, and a quiet, luminous portrait of growing brave in an unfamiliar world.",
    services: ["Max", "Netflix"],
    updated: "2026-12-10",
    updateNote: "Featured animated film selection from Studio Ghibli."
  },
  {
    id: "your-name",
    malId: 32281,
    title: "Your Name.",
    year: 2016,
    type: "Movie",
    episodes: 1,
    status: "Finished",
    score: 8.8,
    studio: "CoMix Wave Films",
    genres: ["Drama", "Romance", "Supernatural"],
    swatch: "#26466D",
    synopsis:
      "Mitsuha, a teenager longing to leave her quiet mountain town, and Taki, a busy Tokyo high schooler, begin inexplicably swapping bodies in their dreams until a sudden silence drives Taki to search for her in person.",
    why:
      "Makoto Shinkai pairs breathtaking twilight skies and RADWIMPS's soaring score with an inventive romantic mystery that earns every emotional crescendo.",
    services: ["Crunchyroll", "Amazon Prime Video"],
    updated: "2026-12-10",
    updateNote: "Essential modern anime feature film."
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
    updateNote: "Includes both the opening cour and acclaimed sequel arcs on Crunchyroll."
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
    id: "code-geass",
    malId: 1575,
    title: "Code Geass: Lelouch of the Rebellion",
    year: 2006,
    type: "TV",
    episodes: 50,
    status: "Finished",
    score: 8.7,
    studio: "Sunrise",
    genres: ["Action", "Drama", "Mecha", "Sci-Fi"],
    swatch: "#3E234E",
    synopsis:
      "Exiled Britannian prince Lelouch lamperouge gains the Geass—a power of absolute obedience—and adopts the masked identity of Zero to lead a high-stakes rebellion against his father's empire.",
    why:
      "Operatic, audacious, and relentlessly entertaining, Code Geass mixes chess-match political strategy with mecha battles and delivers one of anime's most celebrated endings.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-09",
    updateNote: "Includes both seasons of Lelouch's complete rebellion."
  },
  {
    id: "violet-evergarden",
    malId: 33352,
    title: "Violet Evergarden",
    year: 2018,
    type: "TV",
    episodes: 13,
    status: "Finished",
    score: 8.7,
    studio: "Kyoto Animation",
    genres: ["Drama", "Fantasy", "Slice of Life"],
    swatch: "#294D5C",
    synopsis:
      "After years spent as a child soldier, Violet begins a new life as an Auto Memory Doll ghostwriting letters for others, searching for the meaning behind the final words her commanding officer spoke to her.",
    why:
      "Kyoto Animation treats every frame like a watercolor painting. Each client's letter becomes a self-contained short story about love, grief, and healing.",
    services: ["Netflix"],
    updated: "2026-12-08",
    updateNote: "Complete 13-episode series streaming on Netflix."
  },
  {
    id: "mushishi",
    malId: 457,
    title: "Mushishi",
    year: 2005,
    type: "TV",
    episodes: 26,
    status: "Finished",
    score: 8.7,
    studio: "Artland",
    genres: ["Adventure", "Mystery", "Slice of Life", "Supernatural"],
    swatch: "#2F4B43",
    synopsis:
      "Wandering scholar Ginko travels through misty rural mountains studying Mushi—ethereal, primordial lifeforms unseen by most people—and helping villagers live in balance when their paths cross.",
    why:
      "No other anime feels quite as meditative and atmospheric. Mushishi unfolds like a quiet book of Japanese folktales best savored one twilight episode at a time.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-07",
    updateNote: "Atmospheric episodic supernatural classic."
  },
  {
    id: "fruits-basket-2019",
    malId: 38680,
    title: "Fruits Basket (2019)",
    year: 2019,
    type: "TV",
    episodes: 63,
    status: "Finished",
    score: 8.7,
    studio: "TMS Entertainment",
    genres: ["Drama", "Romance", "Supernatural"],
    swatch: "#6E3A47",
    synopsis:
      "Kindhearted orphan Tohru Honda ends up living with members of the enigmatic Sohma family, discovering they are bound by an ancient curse that transforms them into animals of the Chinese zodiac when embraced.",
    why:
      "This complete three-season adaptation transforms a beloved shojo premise into a deeply compassionate family drama about breaking cycles of trauma.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-08",
    updateNote: "Complete 63-episode adaptation from start to finish."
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
    id: "haikyuu",
    malId: 20583,
    title: "Haikyu!!",
    year: 2014,
    type: "TV",
    episodes: 85,
    status: "Finished",
    score: 8.6,
    studio: "Production I.G",
    genres: ["Comedy", "Drama", "Sports"],
    swatch: "#8A4519",
    synopsis:
      "Determined despite his short stature, high-flying spiker Shoyo Hinata joins Karasuno High's volleyball club alongside his intense middle-school rival, prodigy setter Tobio Kageyama.",
    why:
      "Few shows generate pure adrenaline and warmth like Haikyu!!. Production I.G turns every rally into a character study where even opposing teams win your sympathy.",
    services: ["Crunchyroll", "Netflix"],
    updated: "2026-12-10",
    updateNote: "Four-season volleyball powerhouse on Crunchyroll."
  },
  {
    id: "kaguya-sama-love-is-war",
    malId: 37999,
    title: "Kaguya-sama: Love Is War",
    year: 2019,
    type: "TV",
    episodes: 37,
    status: "Finished",
    score: 8.6,
    studio: "A-1 Pictures",
    genres: ["Comedy", "Romance"],
    swatch: "#742230",
    synopsis:
      "Student council president Miyuki Shirogane and vice president Kaguya Shinomiya are hopelessly in love with each other, yet far too proud to confess—turning everyday school life into elaborate psychological warfare.",
    why:
      "Razor-sharp comedic timing, theatrical visual gags, and an unexpectedly heartfelt emotional payoff elevate this into one of the finest romantic comedies in anime.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-09",
    updateNote: "All three seasons available on Crunchyroll."
  },
  {
    id: "cyberpunk-edgerunners",
    malId: 42310,
    title: "Cyberpunk: Edgerunners",
    year: 2022,
    type: "ONA",
    episodes: 10,
    status: "Finished",
    score: 8.6,
    studio: "Trigger",
    genres: ["Action", "Drama", "Sci-Fi"],
    swatch: "#5A2444",
    synopsis:
      "In the corporate-ruled sprawl of Night City, street kid David Martinez installs a military-grade cybernetic implant and falls in with a crew of outlaw mercenaries known as edgerunners.",
    why:
      "Studio Trigger channels neon-drenched speed and visceral tragedy into ten lean, unforgettable episodes that stand completely on their own.",
    services: ["Netflix"],
    updated: "2026-12-07",
    updateNote: "Complete ten-episode standalone sci-fi series on Netflix."
  },
  {
    id: "death-note",
    malId: 1535,
    title: "Death Note",
    year: 2006,
    type: "TV",
    episodes: 37,
    status: "Finished",
    score: 8.6,
    studio: "Madhouse",
    genres: ["Mystery", "Supernatural", "Thriller"],
    swatch: "#26282E",
    synopsis:
      "Top student Light Yagami discovers a supernatural notebook that kills anyone whose name is written inside, sparking a worldwide cat-and-mouse duel with an eccentric genius detective known only as L.",
    why:
      "Even decades later, the intellectual standoff between Light and L remains the gold standard for suspenseful, binge-worthy psychological thrillers.",
    services: ["Netflix", "Hulu", "Crunchyroll"],
    updated: "2026-12-05",
    updateNote: "Iconic 37-episode thriller available across streaming services."
  },
  {
    id: "jujutsu-kaisen",
    malId: 40748,
    title: "Jujutsu Kaisen",
    year: 2020,
    type: "TV",
    episodes: 47,
    status: "Ongoing",
    score: 8.6,
    studio: "MAPPA",
    genres: ["Action", "Fantasy", "Supernatural"],
    swatch: "#1F3448",
    synopsis:
      "After swallowing a cursed talisman to save his friends, Yuji Itadori becomes the vessel for the King of Curses and enrolls at Tokyo Jujutsu High to hunt malevolent spirits alongside sorcerers.",
    why:
      "MAPPA's fluid martial-arts choreography and razor-sharp Shibuya Incident direction set a modern benchmark for dark supernatural action.",
    services: ["Crunchyroll", "Netflix"],
    updated: "2026-12-13",
    updateNote: "Seasons 1 and 2 available ahead of the Culling Game arc."
  },
  {
    id: "made-in-abyss",
    malId: 34599,
    title: "Made in Abyss",
    year: 2017,
    type: "TV",
    episodes: 25,
    status: "Ongoing",
    score: 8.6,
    studio: "Kinema Citrus",
    genres: ["Adventure", "Drama", "Fantasy", "Mystery"],
    swatch: "#25494A",
    synopsis:
      "Orphaned cave raider Riko and amnesiac humanoid robot Reg descend into the Abyss, a colossal, uncharted chasm filled with ancient relics, wondrous ecosystems, and a lethal curse that strikes anyone who tries to ascend.",
    why:
      "Kevin Penkin's transcendent score and storybook background art heighten the awe and peril of descending into one of anime's most imaginative worlds.",
    services: ["HIDIVE", "Amazon Prime Video"],
    updated: "2026-12-06",
    updateNote: "Two television seasons plus feature bridge film."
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
  },
  {
    id: "spy-x-family",
    malId: 50265,
    title: "Spy x Family",
    year: 2022,
    type: "TV",
    episodes: 37,
    status: "Ongoing",
    score: 8.5,
    studio: "Wit Studio / CloverWorks",
    genres: ["Action", "Comedy", "Slice of Life"],
    swatch: "#284B47",
    synopsis:
      "To preserve a fragile Cold War peace, master spy Twilight constructs a fake family—unaware that his gentle new wife is a deadly assassin and their adopted daughter Anya can read both of their minds.",
    why:
      "Effortlessly charming comfort television that blends crisp espionage comedy with genuine found-family warmth across every mission and school day.",
    services: ["Crunchyroll", "Hulu", "Netflix"],
    updated: "2026-12-11",
    updateNote: "Multiple seasons streaming on Crunchyroll and Hulu."
  },
  {
    id: "chainsaw-man",
    malId: 44511,
    title: "Chainsaw Man",
    year: 2022,
    type: "TV",
    episodes: 12,
    status: "Ongoing",
    score: 8.5,
    studio: "MAPPA",
    genres: ["Action", "Fantasy", "Supernatural"],
    swatch: "#6E2620",
    synopsis:
      "Crushed by debt and working as a devil hunter alongside his chainsaw-dog companion Pochita, destitute teenager Denji fuses with Pochita after a betrayal and is recruited into Public Safety's elite devil-hunting division.",
    why:
      "Shot with gritty cinema-verite framing, twelve unique ending themes, and raw dark humor, Chainsaw Man feels unlike any conventional shonen adaptation.",
    services: ["Crunchyroll", "Hulu"],
    updated: "2026-12-09",
    updateNote: "Opening season streaming on Crunchyroll and Hulu."
  },
  {
    id: "summer-time-rendering",
    malId: 47194,
    title: "Summer Time Rendering",
    year: 2022,
    type: "TV",
    episodes: 25,
    status: "Finished",
    score: 8.5,
    studio: "OLM",
    genres: ["Mystery", "Supernatural", "Thriller"],
    swatch: "#1F4B5C",
    synopsis:
      "Returning to his sunlit island hometown for his childhood friend's funeral, Shinpei Ajiro discovers rumors of deadly doppelgangers called Shadows and becomes trapped in a tightening time loop.",
    why:
      "A relentlessly clever 25-episode mystery-action puzzle where both heroes and villains adapt across every loop, building to a clean, satisfying conclusion.",
    services: ["Hulu"],
    updated: "2026-12-06",
    updateNote: "Complete 25-episode supernatural island thriller."
  },
  {
    id: "neon-genesis-evangelion",
    malId: 30,
    title: "Neon Genesis Evangelion",
    year: 1995,
    type: "TV",
    episodes: 26,
    status: "Finished",
    score: 8.4,
    studio: "Gainax",
    genres: ["Action", "Drama", "Mecha", "Sci-Fi"],
    swatch: "#3C2854",
    synopsis:
      "Summoned to Tokyo-3 by his estranged father, fourteen-year-old Shinji Ikari is thrust into piloting a towering biomechanical Evangelion unit to defend humanity against enigmatic beings called Angels.",
    why:
      "Hideaki Anno's landmark series permanently reshaped animation by turning giant-robot spectacle inward into an unflinching portrait of loneliness and human connection.",
    services: ["Netflix"],
    updated: "2026-12-04",
    updateNote: "Complete 26-episode landmark series on Netflix."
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
  }
];

const CURATED_SEASON_DETAILS = {
  "frieren-beyond-journeys-end": {
    season: "Fall",
    aired: "Sep 29, 2023 to Mar 22, 2024",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 52991, title: "Frieren: Beyond Journey's End", relation: "Season 1", format: "TV", season: "Fall", year: 2023, episodes: 28, status: "Finished" },
      { malId: 59978, title: "Frieren: Beyond Journey's End Season 2", relation: "Sequel", format: "TV", season: "Winter", year: 2026, episodes: null, status: "Upcoming" }
    ]
  },
  "fullmetal-alchemist-brotherhood": {
    season: "Spring",
    aired: "Apr 5, 2009 to Jul 4, 2010",
    duration: "24 min per ep",
    source: "Manga"
  },
  "steins-gate": {
    season: "Spring",
    aired: "Apr 6, 2011 to Sep 14, 2011",
    duration: "24 min per ep",
    source: "Visual novel",
    seasons: [
      { malId: 9253, title: "Steins;Gate", relation: "Main series", format: "TV", season: "Spring", year: 2011, episodes: 24, status: "Finished" },
      { malId: 11577, title: "Steins;Gate: The Movie - Load Region of Deja Vu", relation: "Sequel", format: "Movie", season: "", year: 2013, episodes: 1, status: "Finished" },
      { malId: 30484, title: "Steins;Gate 0", relation: "Alternative", format: "TV", season: "Spring", year: 2018, episodes: 23, status: "Finished" }
    ]
  },
  "hunter-x-hunter-2011": {
    season: "Fall",
    aired: "Oct 2, 2011 to Sep 24, 2014",
    duration: "23 min per ep",
    source: "Manga"
  },
  "the-apothecary-diaries": {
    season: "Fall",
    aired: "Oct 22, 2023 to Mar 24, 2024",
    duration: "23 min per ep",
    source: "Light novel",
    seasons: [
      { malId: 54492, title: "The Apothecary Diaries", relation: "Season 1", format: "TV", season: "Fall", year: 2023, episodes: 24, status: "Finished" },
      { malId: 58514, title: "The Apothecary Diaries Season 2", relation: "Sequel", format: "TV", season: "Winter", year: 2025, episodes: 24, status: "Finished" }
    ]
  },
  "monster": {
    season: "Spring",
    aired: "Apr 7, 2004 to Sep 28, 2005",
    duration: "24 min per ep",
    source: "Manga"
  },
  "march-comes-in-like-a-lion": {
    season: "Fall",
    aired: "Oct 8, 2016 to Mar 18, 2017",
    duration: "25 min per ep",
    source: "Manga",
    seasons: [
      { malId: 31646, title: "March Comes in Like a Lion", relation: "Season 1", format: "TV", season: "Fall", year: 2016, episodes: 22, status: "Finished" },
      { malId: 35180, title: "March Comes in Like a Lion 2nd Season", relation: "Sequel", format: "TV", season: "Fall", year: 2017, episodes: 22, status: "Finished" }
    ]
  },
  "vinland-saga": {
    season: "Summer",
    aired: "Jul 8, 2019 to Dec 30, 2019",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 37521, title: "Vinland Saga", relation: "Season 1", format: "TV", season: "Summer", year: 2019, episodes: 24, status: "Finished" },
      { malId: 49387, title: "Vinland Saga Season 2", relation: "Sequel", format: "TV", season: "Winter", year: 2023, episodes: 24, status: "Finished" }
    ]
  },
  "bocchi-the-rock": {
    season: "Fall",
    aired: "Oct 9, 2022 to Dec 25, 2022",
    duration: "23 min per ep",
    source: "4-koma manga"
  },
  "cowboy-bebop": {
    season: "Spring",
    aired: "Apr 3, 1998 to Apr 24, 1999",
    duration: "24 min per ep",
    source: "Original",
    seasons: [
      { malId: 1, title: "Cowboy Bebop", relation: "Main series", format: "TV", season: "Spring", year: 1998, episodes: 26, status: "Finished" },
      { malId: 5, title: "Cowboy Bebop: The Movie", relation: "Side story", format: "Movie", season: "", year: 2001, episodes: 1, status: "Finished" }
    ]
  },
  "attack-on-titan": {
    season: "Spring",
    aired: "Apr 7, 2013 to Sep 29, 2013",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 16498, title: "Attack on Titan", relation: "Season 1", format: "TV", season: "Spring", year: 2013, episodes: 25, status: "Finished" },
      { malId: 25777, title: "Attack on Titan Season 2", relation: "Sequel", format: "TV", season: "Spring", year: 2017, episodes: 12, status: "Finished" },
      { malId: 35760, title: "Attack on Titan Season 3", relation: "Sequel", format: "TV", season: "Summer", year: 2018, episodes: 12, status: "Finished" },
      { malId: 38524, title: "Attack on Titan Season 3 Part 2", relation: "Sequel", format: "TV", season: "Spring", year: 2019, episodes: 10, status: "Finished" },
      { malId: 40028, title: "Attack on Titan: The Final Season", relation: "Sequel", format: "TV", season: "Winter", year: 2021, episodes: 16, status: "Finished" },
      { malId: 48583, title: "Attack on Titan: The Final Season Part 2", relation: "Sequel", format: "TV", season: "Winter", year: 2022, episodes: 12, status: "Finished" },
      { malId: 51535, title: "Attack on Titan: The Final Chapters", relation: "Sequel", format: "Special", season: "Spring", year: 2023, episodes: 2, status: "Finished" }
    ]
  },
  "mob-psycho-100": {
    season: "Summer",
    aired: "Jul 11, 2016 to Sep 27, 2016",
    duration: "24 min per ep",
    source: "Web manga",
    seasons: [
      { malId: 32182, title: "Mob Psycho 100", relation: "Season 1", format: "TV", season: "Summer", year: 2016, episodes: 12, status: "Finished" },
      { malId: 37510, title: "Mob Psycho 100 II", relation: "Sequel", format: "TV", season: "Winter", year: 2019, episodes: 13, status: "Finished" },
      { malId: 50172, title: "Mob Psycho 100 III", relation: "Sequel", format: "TV", season: "Fall", year: 2022, episodes: 12, status: "Finished" }
    ]
  },
  "spirited-away": {
    aired: "Jul 20, 2001",
    duration: "2 hr 4 min",
    source: "Original"
  },
  "your-name": {
    aired: "Aug 26, 2016",
    duration: "1 hr 46 min",
    source: "Original"
  },
  "solo-leveling": {
    season: "Winter",
    aired: "Jan 7, 2024 to Mar 31, 2024",
    duration: "23 min per ep",
    source: "Web manga",
    seasons: [
      { malId: 52299, title: "Solo Leveling", relation: "Season 1", format: "TV", season: "Winter", year: 2024, episodes: 12, status: "Finished" },
      { malId: 58567, title: "Solo Leveling Season 2: Arise from the Shadow", relation: "Sequel", format: "TV", season: "Winter", year: 2025, episodes: 13, status: "Finished" }
    ]
  },
  "odd-taxi": {
    season: "Spring",
    aired: "Apr 6, 2021 to Jun 29, 2021",
    duration: "23 min per ep",
    source: "Original",
    seasons: [
      { malId: 46102, title: "Odd Taxi", relation: "Main series", format: "TV", season: "Spring", year: 2021, episodes: 13, status: "Finished" },
      { malId: 50681, title: "Odd Taxi: In the Woods", relation: "Summary", format: "Movie", season: "", year: 2022, episodes: 1, status: "Finished" }
    ]
  },
  "code-geass": {
    season: "Fall",
    aired: "Oct 6, 2006 to Jul 29, 2007",
    duration: "24 min per ep",
    source: "Original",
    seasons: [
      { malId: 1575, title: "Code Geass: Lelouch of the Rebellion", relation: "Season 1", format: "TV", season: "Fall", year: 2006, episodes: 25, status: "Finished" },
      { malId: 2904, title: "Code Geass: Lelouch of the Rebellion R2", relation: "Sequel", format: "TV", season: "Spring", year: 2008, episodes: 25, status: "Finished" }
    ]
  },
  "violet-evergarden": {
    season: "Winter",
    aired: "Jan 11, 2018 to Apr 5, 2018",
    duration: "24 min per ep",
    source: "Light novel",
    seasons: [
      { malId: 33352, title: "Violet Evergarden", relation: "Main series", format: "TV", season: "Winter", year: 2018, episodes: 13, status: "Finished" },
      { malId: 39741, title: "Violet Evergarden: Eternity and the Auto Memory Doll", relation: "Side story", format: "Movie", season: "", year: 2019, episodes: 1, status: "Finished" },
      { malId: 37987, title: "Violet Evergarden: The Movie", relation: "Sequel", format: "Movie", season: "", year: 2020, episodes: 1, status: "Finished" }
    ]
  },
  "mushishi": {
    season: "Fall",
    aired: "Oct 23, 2005 to Jun 19, 2006",
    duration: "25 min per ep",
    source: "Manga",
    seasons: [
      { malId: 457, title: "Mushishi", relation: "Season 1", format: "TV", season: "Fall", year: 2005, episodes: 26, status: "Finished" },
      { malId: 21939, title: "Mushishi Zoku Shou", relation: "Sequel", format: "TV", season: "Spring", year: 2014, episodes: 10, status: "Finished" },
      { malId: 24701, title: "Mushishi Zoku Shou 2nd Season", relation: "Sequel", format: "TV", season: "Fall", year: 2014, episodes: 10, status: "Finished" }
    ]
  },
  "fruits-basket-2019": {
    season: "Spring",
    aired: "Apr 6, 2019 to Sep 21, 2019",
    duration: "23 min per ep",
    source: "Manga",
    seasons: [
      { malId: 38680, title: "Fruits Basket (2019)", relation: "Season 1", format: "TV", season: "Spring", year: 2019, episodes: 25, status: "Finished" },
      { malId: 40417, title: "Fruits Basket 2nd Season", relation: "Sequel", format: "TV", season: "Spring", year: 2020, episodes: 25, status: "Finished" },
      { malId: 42938, title: "Fruits Basket: The Final", relation: "Sequel", format: "TV", season: "Spring", year: 2021, episodes: 13, status: "Finished" }
    ]
  },
  "dandadan": {
    season: "Fall",
    aired: "Oct 4, 2024 to Dec 20, 2024",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 57334, title: "Dandadan", relation: "Season 1", format: "TV", season: "Fall", year: 2024, episodes: 12, status: "Finished" },
      { malId: 60543, title: "Dandadan Season 2", relation: "Sequel", format: "TV", season: "Summer", year: 2025, episodes: 12, status: "Finished" }
    ]
  },
  "delicious-in-dungeon": {
    season: "Winter",
    aired: "Jan 4, 2024 to Jun 13, 2024",
    duration: "25 min per ep",
    source: "Manga",
    seasons: [
      { malId: 52701, title: "Delicious in Dungeon", relation: "Season 1", format: "TV", season: "Winter", year: 2024, episodes: 24, status: "Finished" },
      { malId: 59062, title: "Delicious in Dungeon Season 2", relation: "Sequel", format: "TV", season: "", year: null, episodes: null, status: "Upcoming" }
    ]
  },
  "ping-pong-the-animation": {
    season: "Spring",
    aired: "Apr 11, 2014 to Jun 20, 2014",
    duration: "23 min per ep",
    source: "Manga"
  },
  "haikyuu": {
    season: "Spring",
    aired: "Apr 6, 2014 to Sep 21, 2014",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 20583, title: "Haikyu!!", relation: "Season 1", format: "TV", season: "Spring", year: 2014, episodes: 25, status: "Finished" },
      { malId: 28891, title: "Haikyu!! Second Season", relation: "Sequel", format: "TV", season: "Fall", year: 2015, episodes: 25, status: "Finished" },
      { malId: 32935, title: "Haikyu!! Karasuno vs. Shiratorizawa", relation: "Sequel", format: "TV", season: "Fall", year: 2016, episodes: 10, status: "Finished" },
      { malId: 38883, title: "Haikyu!! To the Top", relation: "Sequel", format: "TV", season: "Winter", year: 2020, episodes: 13, status: "Finished" },
      { malId: 40776, title: "Haikyu!! To the Top Part 2", relation: "Sequel", format: "TV", season: "Fall", year: 2020, episodes: 12, status: "Finished" }
    ]
  },
  "kaguya-sama-love-is-war": {
    season: "Winter",
    aired: "Jan 12, 2019 to Mar 30, 2019",
    duration: "25 min per ep",
    source: "Manga",
    seasons: [
      { malId: 37999, title: "Kaguya-sama: Love Is War", relation: "Season 1", format: "TV", season: "Winter", year: 2019, episodes: 12, status: "Finished" },
      { malId: 40591, title: "Kaguya-sama: Love Is War?", relation: "Sequel", format: "TV", season: "Spring", year: 2020, episodes: 12, status: "Finished" },
      { malId: 43608, title: "Kaguya-sama: Love Is War -Ultra Romantic-", relation: "Sequel", format: "TV", season: "Spring", year: 2022, episodes: 13, status: "Finished" },
      { malId: 52198, title: "Kaguya-sama: The First Kiss That Never Ends", relation: "Sequel", format: "Movie", season: "", year: 2022, episodes: 1, status: "Finished" }
    ]
  },
  "cyberpunk-edgerunners": {
    aired: "Sep 13, 2022",
    duration: "25 min per ep",
    source: "Game"
  },
  "death-note": {
    season: "Fall",
    aired: "Oct 4, 2006 to Jun 27, 2007",
    duration: "23 min per ep",
    source: "Manga"
  },
  "jujutsu-kaisen": {
    season: "Fall",
    aired: "Oct 3, 2020 to Mar 27, 2021",
    duration: "23 min per ep",
    source: "Manga",
    seasons: [
      { malId: 40748, title: "Jujutsu Kaisen", relation: "Season 1", format: "TV", season: "Fall", year: 2020, episodes: 24, status: "Finished" },
      { malId: 48561, title: "Jujutsu Kaisen 0", relation: "Prequel", format: "Movie", season: "", year: 2021, episodes: 1, status: "Finished" },
      { malId: 51009, title: "Jujutsu Kaisen Season 2", relation: "Sequel", format: "TV", season: "Summer", year: 2023, episodes: 23, status: "Finished" },
      { malId: 57658, title: "Jujutsu Kaisen: The Culling Game", relation: "Sequel", format: "TV", season: "", year: 2026, episodes: null, status: "Upcoming" }
    ]
  },
  "made-in-abyss": {
    season: "Summer",
    aired: "Jul 7, 2017 to Sep 29, 2017",
    duration: "25 min per ep",
    source: "Web manga",
    seasons: [
      { malId: 34599, title: "Made in Abyss", relation: "Season 1", format: "TV", season: "Summer", year: 2017, episodes: 13, status: "Finished" },
      { malId: 36862, title: "Made in Abyss: Dawn of the Deep Soul", relation: "Sequel", format: "Movie", season: "", year: 2020, episodes: 1, status: "Finished" },
      { malId: 41084, title: "Made in Abyss: The Golden City of the Scorching Sun", relation: "Sequel", format: "TV", season: "Summer", year: 2022, episodes: 12, status: "Finished" }
    ]
  },
  "pluto": {
    aired: "Oct 26, 2023",
    duration: "60 min per ep",
    source: "Manga"
  },
  "a-place-further-than-the-universe": {
    season: "Winter",
    aired: "Jan 2, 2018 to Mar 27, 2018",
    duration: "23 min per ep",
    source: "Original"
  },
  "spy-x-family": {
    season: "Spring",
    aired: "Apr 9, 2022 to Jun 25, 2022",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 50265, title: "Spy x Family", relation: "Season 1 Part 1", format: "TV", season: "Spring", year: 2022, episodes: 12, status: "Finished" },
      { malId: 50602, title: "Spy x Family Part 2", relation: "Season 1 Part 2", format: "TV", season: "Fall", year: 2022, episodes: 13, status: "Finished" },
      { malId: 53887, title: "Spy x Family Season 2", relation: "Sequel", format: "TV", season: "Fall", year: 2023, episodes: 12, status: "Finished" },
      { malId: 53888, title: "Spy x Family Code: White", relation: "Side story", format: "Movie", season: "", year: 2023, episodes: 1, status: "Finished" }
    ]
  },
  "chainsaw-man": {
    season: "Fall",
    aired: "Oct 12, 2022 to Dec 28, 2022",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 44511, title: "Chainsaw Man", relation: "Season 1", format: "TV", season: "Fall", year: 2022, episodes: 12, status: "Finished" },
      { malId: 57555, title: "Chainsaw Man - The Movie: Reze Arc", relation: "Sequel", format: "Movie", season: "", year: 2025, episodes: 1, status: "Finished" }
    ]
  },
  "summer-time-rendering": {
    season: "Spring",
    aired: "Apr 15, 2022 to Sep 30, 2022",
    duration: "24 min per ep",
    source: "Manga"
  },
  "neon-genesis-evangelion": {
    season: "Fall",
    aired: "Oct 4, 1995 to Mar 27, 1996",
    duration: "24 min per ep",
    source: "Original",
    seasons: [
      { malId: 30, title: "Neon Genesis Evangelion", relation: "Main series", format: "TV", season: "Fall", year: 1995, episodes: 26, status: "Finished" },
      { malId: 32, title: "The End of Evangelion", relation: "Sequel", format: "Movie", season: "", year: 1997, episodes: 1, status: "Finished" }
    ]
  },
  "sakamoto-days": {
    season: "Winter",
    aired: "Jan 11, 2025 to Mar 22, 2025",
    duration: "24 min per ep",
    source: "Manga",
    seasons: [
      { malId: 58939, title: "Sakamoto Days", relation: "Part 1", format: "TV", season: "Winter", year: 2025, episodes: 11, status: "Finished" },
      { malId: 61322, title: "Sakamoto Days Part 2", relation: "Sequel", format: "TV", season: "Summer", year: 2025, episodes: 11, status: "Finished" }
    ]
  }
};

const FEED = [
  {
    date: "2026-12-15",
    animeId: "fullmetal-alchemist-brotherhood",
    text: "Library expansion: Added 24 acclaimed series and animated films including Fullmetal Alchemist: Brotherhood, Steins;Gate, Vinland Saga, Bocchi the Rock!, Spirited Away, and Cowboy Bebop."
  },
  {
    date: "2026-12-14",
    animeId: "the-apothecary-diaries",
    text: "Fall spotlight: The Apothecary Diaries continues its weekly Crunchyroll simulcast, keeping Maomao's imperial court mysteries near the top of seasonal charts."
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
    date: "2026-12-10",
    animeId: "bocchi-the-rock",
    text: "Weekend comedy pick: Bocchi the Rock! packs inventive mixed-media comedy and live-house guitar sets into twelve tight episodes."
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
  },
  {
    animeId: "spy-x-family",
    episode: 7,
    dayOfWeek: 6,
    hourUtc: 14,
    minuteUtc: 30,
    service: "Crunchyroll"
  },
  {
    animeId: "jujutsu-kaisen",
    episode: 15,
    dayOfWeek: 4,
    hourUtc: 15,
    minuteUtc: 0,
    service: "Crunchyroll"
  }
];

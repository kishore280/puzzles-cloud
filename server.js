'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const INDEX_PATH = path.join(__dirname, 'public', 'index.html');
const indexHtml = fs.readFileSync(INDEX_PATH, 'utf8');

const UA = 'puzzles-cloud-game/1.0 (https://puzzles.cloud.run)';
const MAX_PLAYERS = 8;
const AVATARS = ['🦊', '🐯', '🦁', '🐘', '🦏', '🦛', '🐼', '🐸', '🦉', '🐙', '🦄', '🐲', '🐧', '🐬'];
const PLAYER_COLORS = [
  { name: 'teal', bg: '#e3f5ef', border: '#177e63', ink: '#0d5441' },
  { name: 'indigo', bg: '#eaedff', border: '#3548c7', ink: '#212e8f' },
  { name: 'amber', bg: '#fff3d6', border: '#c27b0a', ink: '#734700' },
  { name: 'plum', bg: '#f4eafa', border: '#8745b5', ink: '#57277a' },
  { name: 'coral', bg: '#fdebe6', border: '#cf4826', ink: '#852911' },
  { name: 'sky', bg: '#e6f4fe', border: '#0f74a8', ink: '#0b4b6d' },
  { name: 'rose', bg: '#fde8f0', border: '#be2f6d', ink: '#7c1a45' },
  { name: 'olive', bg: '#eff5df', border: '#5e7f1c', ink: '#3b520f' },
];

// --- Live Song Groups (Deezer primary, iTunes fallback) ---
const SINGER_GROUPS = {
  tamil_songs: {
    label: 'Tamil & South Songs',
    emoji: '🎧',
    country: 'IN',
    artists: [
      'Anirudh Ravichander',
      'A.R. Rahman',
      'Yuvan Shankar Raja',
      'Harris Jayaraj',
      'Santhosh Narayanan',
      'G.V. Prakash Kumar',
      'Ilaiyaraaja',
      'D. Imman',
      'Devi Sri Prasad',
      'Thaman S',
    ],
  },
  hindi_songs: {
    label: 'Hindi & Bollywood Songs',
    emoji: '🎤',
    country: 'IN',
    artists: [
      'Arijit Singh',
      'Pritam',
      'Shreya Ghoshal',
      'Atif Aslam',
      'Sonu Nigam',
      'Amit Trivedi',
      'Jubin Nautiyal',
      'Vishal-Shekhar',
      'Shankar-Ehsaan-Loy',
    ],
  },
  global_songs: {
    label: 'Global Songs',
    emoji: '🌍',
    country: 'US',
    artists: [
      'Taylor Swift',
      'The Weeknd',
      'Ed Sheeran',
      'Drake',
      'Ariana Grande',
      'Dua Lipa',
      'Billie Eilish',
      'Bruno Mars',
      'Coldplay',
      'Kendrick Lamar',
    ],
  },
};

// --- Live Movie Groups (Wikidata SPARQL + wbsearchentities) ---
const MOVIE_GROUPS = {
  tamil_actors: {
    label: 'Tamil Actors',
    emoji: '🎬',
    prop: 'P161',
    people: [
      { name: 'Rajinikanth', qid: 'Q60068' },
      { name: 'Vijay', qid: 'Q528496' },
      { name: 'Ajith Kumar', qid: 'Q339896' },
      { name: 'Kamal Haasan', qid: 'Q381477' },
      { name: 'Dhanush', qid: 'Q331050' },
      { name: 'Suriya', qid: null },
      { name: 'Vikram', qid: null },
      { name: 'Karthi', qid: null },
      { name: 'Sivakarthikeyan', qid: null },
      { name: 'Vijay Sethupathi', qid: null },
    ],
  },
  tamil_directors: {
    label: 'Tamil Directors',
    emoji: '🎥',
    prop: 'P57',
    people: [
      { name: 'Mani Ratnam', qid: 'Q174648' },
      { name: 'Vetrimaaran', qid: 'Q7923771' },
      { name: 'Lokesh Kanagaraj', qid: 'Q63150092' },
      { name: 'S. Shankar', qid: null },
      { name: 'Pa. Ranjith', qid: null },
      { name: 'Gautham Vasudev Menon', qid: null },
      { name: 'Karthik Subbaraj', qid: null },
      { name: 'A.R. Murugadoss', qid: null },
      { name: 'Atlee', qid: null },
    ],
  },
  telugu_malayalam: {
    label: 'Telugu & Malayalam',
    emoji: '🌴',
    prop: 'P161',
    people: [
      { name: 'Allu Arjun', qid: null },
      { name: 'Prabhas', qid: null },
      { name: 'Mahesh Babu', qid: null },
      { name: 'NTR Jr.', qid: null },
      { name: 'Ram Charan', qid: null },
      { name: 'Mohanlal', qid: null },
      { name: 'Mammootty', qid: null },
      { name: 'Fahadh Faasil', qid: null },
      { name: 'Dulquer Salmaan', qid: null },
      { name: 'Nani', qid: null },
    ],
  },
  bollywood_stars: {
    label: 'Bollywood Stars',
    emoji: '🇮🇳',
    prop: 'P161',
    people: [
      { name: 'Shah Rukh Khan', qid: 'Q9535' },
      { name: 'Aamir Khan', qid: null },
      { name: 'Salman Khan', qid: null },
      { name: 'Hrithik Roshan', qid: null },
      { name: 'Ranbir Kapoor', qid: null },
      { name: 'Akshay Kumar', qid: null },
      { name: 'Ranveer Singh', qid: null },
      { name: 'Ajay Devgn', qid: null },
    ],
  },
};

// --- Feature flags (override via Cloud Run env vars without editing code) ---
const FLAGS = {
  songVideoPreview: process.env.SONG_VIDEO_PREVIEW !== 'false',
  cheeseDeck: process.env.ENABLE_CHEESE_DECK === 'true',
};

// --- 100% Live Science & Medical Decks (Wikidata SPARQL + PokéAPI) ---
const ALL_SCIENCE_DECKS = [
  { key: 'muscle_or_dino', label: 'Muscle or Dinosaur?', prompt: 'Pick the REAL muscles (dodge the dinosaurs!)' },
  { key: 'drug_or_pokemon', label: 'Medicine or Pokémon?', prompt: 'Pick the REAL medicines (dodge the Pokémon!)' },
  { key: 'bone_or_dino', label: 'Bone or Dinosaur?', prompt: 'Pick the REAL bones (dodge the dinosaurs!)' },
  { key: 'cheese_or_bread', label: 'Cheese or Bread?', prompt: 'Pick the REAL cheeses (dodge the breads!)' },
];
const SCIENCE_DECKS = FLAGS.cheeseDeck
  ? ALL_SCIENCE_DECKS
  : ALL_SCIENCE_DECKS.filter((d) => d.key !== 'cheese_or_bread');

const scienceCache = new Map(); // key -> { ts, items: [{ text, note, normKey }] }
const inFlight = new Map(); // singleflight: key -> Promise
const circuitBreakers = new Map(); // host -> { failures, openUntil, halfOpen }

function logEvent(level, event, meta = {}) {
  try {
    console.log(JSON.stringify({ severity: level, event, ts: new Date().toISOString(), ...meta }));
  } catch {}
}

function getBreaker(host) {
  let b = circuitBreakers.get(host);
  if (!b) { b = { failures: 0, openUntil: 0, halfOpen: false }; circuitBreakers.set(host, b); }
  return b;
}

async function fetchWithResilience(url, options = {}, { timeoutMs = 8500, retries = 2, baseDelayMs = 240 } = {}) {
  let host = 'unknown';
  try { host = new URL(url).host; } catch {}
  const breaker = getBreaker(host);
  if (breaker.openUntil > Date.now()) {
    throw new Error(`Circuit open for ${host}`);
  }
  if (breaker.openUntil > 0 && breaker.openUntil <= Date.now()) {
    breaker.halfOpen = true;
  }

  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) {
        if (breaker.failures > 0 || breaker.openUntil > 0) {
          breaker.failures = 0; breaker.openUntil = 0; breaker.halfOpen = false;
        }
        return res;
      }
      const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
      if (!retryable || attempt === retries) {
        if (retryable) {
          breaker.failures += 1;
          if (breaker.failures >= 4 || breaker.halfOpen) {
            breaker.openUntil = Date.now() + 25000;
            breaker.halfOpen = false;
            logEvent('WARNING', 'circuit_open', { host, status: res.status, failures: breaker.failures });
          }
        }
        return res;
      }
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
      if (attempt === retries) {
        breaker.failures += 1;
        if (breaker.failures >= 4 || breaker.halfOpen) {
          breaker.openUntil = Date.now() + 25000;
          breaker.halfOpen = false;
          logEvent('WARNING', 'circuit_open', { host, err: e.message, failures: breaker.failures });
        }
        throw lastErr;
      }
    }
    // Exponential backoff with full jitter (Google SRE Book)
    const delay = Math.round(Math.random() * baseDelayMs * (2 ** attempt));
    await new Promise((r) => setTimeout(r, delay));
  }
  throw lastErr;
}

function singleflight(key, fn) {
  const existing = inFlight.get(key);
  if (existing) return existing;
  const p = Promise.resolve()
    .then(fn)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

async function fetchWikidataTerms(cacheKey, sparql, cleaner) {
  const cached = scienceCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.items;

  return singleflight(`wd:${cacheKey}`, async () => {
    const again = scienceCache.get(cacheKey);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.items;

    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    try {
      const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 8500, retries: 2 });
      if (!res.ok) throw new Error(`Science dataset failed (${res.status})`);
      const data = await res.json();

      const seen = new Set();
      const items = [];
      for (const b of data.results?.bindings || []) {
        const raw = String(b.l?.value || '').trim();
        if (!raw || /^Q\d+$/.test(raw)) continue;
        const desc = String(b.d?.value || '').trim().slice(0, 56);
        const cleaned = cleaner(raw);
        if (!cleaned || cleaned.length < 3 || cleaned.length > 34) continue;
        const nk = normalizeKey(cleaned);
        if (!nk || seen.has(nk)) continue;
        seen.add(nk);
        items.push({ text: cleaned, note: desc, normKey: nk });
      }
      if (items.length > 0) {
        scienceCache.set(cacheKey, { ts: Date.now(), items });
        return items;
      }
      if (cached) return cached.items; // stale-if-error
      return items;
    } catch (e) {
      if (cached && cached.items?.length) return cached.items; // graceful degradation
      throw e;
    }
  });
}

async function fetchLivePokemon() {
  const cached = scienceCache.get('pokemon');
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.items;

  return singleflight('pokeapi:pokemon', async () => {
    try {
      const offset = crypto.randomInt(0, 700);
      const res = await fetchWithResilience(`https://pokeapi.co/api/v2/pokemon?limit=120&offset=${offset}`, {}, { timeoutMs: 6500, retries: 2 });
      if (!res.ok) throw new Error(`Pokémon lookup failed (${res.status})`);
      const data = await res.json();
      const items = (data.results || [])
        .map((p) => {
          const name = String(p.name || '').split('-')[0];
          if (!name || name.length < 3) return null;
          const pretty = name.charAt(0).toUpperCase() + name.slice(1);
          return { text: pretty, note: 'Pokémon (via PokéAPI)', normKey: normalizeKey(pretty) };
        })
        .filter(Boolean);
      if (items.length > 0) scienceCache.set('pokemon', { ts: Date.now(), items });
      return items.length > 0 ? items : (cached?.items || []);
    } catch (e) {
      if (cached && cached.items?.length) return cached.items;
      throw e;
    }
  });
}

function titleCase(s) {
  return String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function buildLiveSciencePack({ deckKey, usedKeys = new Set() }) {
  const chosen = SCIENCE_DECKS.find((d) => d.key === deckKey) || SCIENCE_DECKS[crypto.randomInt(0, SCIENCE_DECKS.length)];

  const dinoQuery = `SELECT DISTINCT ?l ?d WHERE {
    ?item wdt:P31 wd:Q23038290; rdfs:label ?l.
    FILTER(LANG(?l)="en" && CONTAINS(LCASE(?l), "saurus") && STRLEN(?l)<24)
    OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
  } LIMIT 120`;
  const cleanDino = (s) => titleCase(s.split(/\s+/)[0]);

  let rightRaw = [];
  let wrongRaw = [];

  if (chosen.key === 'muscle_or_dino') {
    // Use Terminologia Anatomica (P1323) A04.* IDs so ONLY real named human skeletal muscles appear
    const muscleQuery = `SELECT DISTINCT ?l ?d WHERE {
      ?item wdt:P1323 ?ta; rdfs:label ?l.
      FILTER(STRSTARTS(?ta, "A04.") && LANG(?l)="en" && CONTAINS(LCASE(?l), "muscle"))
      FILTER(!CONTAINS(LCASE(?l), " of ") && !CONTAINS(LCASE(?l), "anatomical") && !CONTAINS(LCASE(?l), "tissue") && !CONTAINS(LCASE(?l), "group") && !CONTAINS(LCASE(?l), "layer") && !CONTAINS(LCASE(?l), "part") && !CONTAINS(LCASE(?l), "compartment") && !CONTAINS(LCASE(?l), "septum") && !CONTAINS(LCASE(?l), "fascia") && !CONTAINS(LCASE(?l), "dilator"))
      OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
    } LIMIT 120`;
    const cleanMuscle = (s) => {
      const c = titleCase(s.replace(/\b(muscles?|musculus)\b/gi, '').replace(/\s+/g, ' ').trim());
      if (c.length < 5 || c.split(' ').length > 2) return '';
      return c;
    };
    [rightRaw, wrongRaw] = await Promise.all([
      fetchWikidataTerms('muscles_ta98', muscleQuery, cleanMuscle),
      fetchWikidataTerms('dinos', dinoQuery, cleanDino),
    ]);
    rightRaw = rightRaw.map((x) => ({ ...x, note: x.note ? `Muscle · ${x.note}` : 'Real human muscle' }));
    wrongRaw = wrongRaw.map((x) => ({ ...x, note: x.note ? `Dinosaur · ${x.note}` : 'Real dinosaur' }));
  } else if (chosen.key === 'drug_or_pokemon') {
    const drugQuery = `SELECT DISTINCT ?l ?d WHERE {
      ?item wdt:P31 wd:Q12140; rdfs:label ?l.
      FILTER(LANG(?l)="en" && STRLEN(?l)<20 && !CONTAINS(LCASE(?l)," ") && !CONTAINS(LCASE(?l),"drug") && !CONTAINS(LCASE(?l),"antibiotic"))
      OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
    } LIMIT 140`;
    const cleanDrug = (s) => titleCase(s.trim());
    [rightRaw, wrongRaw] = await Promise.all([
      fetchWikidataTerms('drugs', drugQuery, cleanDrug),
      fetchLivePokemon(),
    ]);
    rightRaw = rightRaw.map((x) => ({ ...x, note: x.note ? `Medicine · ${x.note}` : 'Real medicine' }));
  } else if (chosen.key === 'cheese_or_bread') {
    const cheeseQuery = `SELECT DISTINCT ?l ?d WHERE {
      ?item wdt:P31 wd:Q10943; rdfs:label ?l.
      FILTER(LANG(?l)="en" && STRLEN(?l)>=5 && STRLEN(?l)<=16 && !CONTAINS(LCASE(?l),"cheese") && !CONTAINS(LCASE(?l),"pdo") && !CONTAINS(LCASE(?l),"pat") && !CONTAINS(LCASE(?l)," "))
      OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
    } LIMIT 100`;
    const breadQuery = `SELECT DISTINCT ?l ?d WHERE {
      ?item wdt:P31 wd:Q7802; rdfs:label ?l.
      FILTER(LANG(?l)="en" && STRLEN(?l)>=5 && STRLEN(?l)<=16 && !CONTAINS(LCASE(?l),"bread") && !CONTAINS(LCASE(?l)," "))
      OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
    } LIMIT 120`;
    const skipBread = /^(festival|castellano|plain|toast|crown|round|sweet|white|brown|black|gold|ring|roll|loaf|bun|flat|soft|hard|cake|pie|tart|rusk|papad|naan|roti|dosa|idli|chapati|paratha|poori|bhatura|chama|sarna|bread)$/i;
    const cleanBread = (s) => {
      const t = titleCase(s.trim());
      return skipBread.test(t) ? '' : t;
    };
    [rightRaw, wrongRaw] = await Promise.all([
      fetchWikidataTerms('cheeses', cheeseQuery, (s) => titleCase(s.trim())),
      fetchWikidataTerms('breads_v2', breadQuery, cleanBread),
    ]);
    rightRaw = rightRaw.map((x) => ({ ...x, note: x.note ? `Cheese · ${x.note}` : 'Real cheese' }));
    wrongRaw = wrongRaw.map((x) => ({ ...x, note: x.note ? `Bread · ${x.note}` : 'Real bread' }));
  } else {
    // Use Terminologia Anatomica (P1323) A02.* IDs for real human bones
    const boneQuery = `SELECT DISTINCT ?l ?d WHERE {
      ?item wdt:P1323 ?ta; rdfs:label ?l.
      FILTER(STRSTARTS(?ta, "A02.") && LANG(?l)="en")
      FILTER(CONTAINS(LCASE(?l), "bone") || !CONTAINS(LCASE(?l), " "))
      FILTER(!CONTAINS(LCASE(?l), " of ") && !CONTAINS(LCASE(?l), "anatomical") && !CONTAINS(LCASE(?l), "tissue") && !CONTAINS(LCASE(?l), "skeleton") && !CONTAINS(LCASE(?l), "system") && !CONTAINS(LCASE(?l), "joint") && !CONTAINS(LCASE(?l), "ligament") && !CONTAINS(LCASE(?l), "cartilage") && !CONTAINS(LCASE(?l), "canal") && !CONTAINS(LCASE(?l), "groove") && !CONTAINS(LCASE(?l), "foramen") && !CONTAINS(LCASE(?l), "fossa") && !CONTAINS(LCASE(?l), "process") && !CONTAINS(LCASE(?l), "line") && !CONTAINS(LCASE(?l), "surface") && !CONTAINS(LCASE(?l), "border") && !CONTAINS(LCASE(?l), "angle") && !CONTAINS(LCASE(?l), "arch") && !CONTAINS(LCASE(?l), "crest") && !CONTAINS(LCASE(?l), "notch") && !CONTAINS(LCASE(?l), "sinus") && !CONTAINS(LCASE(?l), "body"))
      OPTIONAL { ?item schema:description ?d. FILTER(LANG(?d)="en") }
    } LIMIT 140`;
    const cleanBone = (s) => {
      const c = titleCase(s.replace(/\bbones?\b/gi, '').replace(/\s+/g, ' ').trim());
      if (c.length < 4 || c.split(' ').length > 2) return '';
      return c;
    };
    [rightRaw, wrongRaw] = await Promise.all([
      fetchWikidataTerms('bones_ta98', boneQuery, cleanBone),
      fetchWikidataTerms('dinos', dinoQuery, cleanDino),
    ]);
    rightRaw = rightRaw.map((x) => ({ ...x, note: x.note ? `Bone · ${x.note}` : 'Real human bone' }));
    wrongRaw = wrongRaw.map((x) => ({ ...x, note: x.note ? `Dinosaur · ${x.note}` : 'Real dinosaur' }));
  }

  const freshRight = rightRaw.filter((x) => !usedKeys.has(x.normKey));
  const freshWrong = wrongRaw.filter((x) => !usedKeys.has(x.normKey));
  const pickedRight = shuffle(freshRight.length >= 12 ? freshRight : rightRaw).slice(0, 12);
  const rightSet = new Set(pickedRight.map((x) => x.normKey));
  const wrongPool = (freshWrong.length >= 6 ? freshWrong : wrongRaw).filter((x) => !rightSet.has(x.normKey));
  const pickedWrong = shuffle(wrongPool).slice(0, 6);

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error('Could not load enough live entries right now. Try again!');
  }

  return {
    id: `science:${chosen.key}`,
    category: 'science',
    groupKey: 'science',
    subjectName: chosen.key,
    emoji: '🧬',
    title: chosen.label,
    prompt: chosen.prompt,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

// --- 100% Live Chennai Cafes & Hangouts by Neighborhood (Geofabrik Postpass SQL over OpenStreetMap, free & no API key) ---
const CHENNAI_AREAS = [
  { key: 'anna_nagar', name: 'Anna Nagar', lat: 13.0850, lon: 80.2101 },
  { key: 'nungambakkam', name: 'Nungambakkam', lat: 13.0569, lon: 80.2425 },
  { key: 't_nagar', name: 'T. Nagar', lat: 13.0418, lon: 80.2341 },
  { key: 'alwarpet', name: 'Alwarpet', lat: 13.0335, lon: 80.2500 },
  { key: 'mylapore', name: 'Mylapore', lat: 13.0368, lon: 80.2676 },
  { key: 'adyar_besant_nagar', name: 'Adyar & Besant Nagar', lat: 13.0008, lon: 80.2615 },
  { key: 'guindy', name: 'Guindy', lat: 13.0067, lon: 80.2206 },
  { key: 'velachery', name: 'Velachery', lat: 12.9815, lon: 80.2180 },
];

const CAFE_DECKS = CHENNAI_AREAS.map((a) => ({
  key: a.key,
  label: a.name,
  prompt: `Pick spots in ${a.name} (dodge other Chennai areas!)`,
}));

const cafeCache = new Map();

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function cleanCafeName(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (s.length < 3 || s.length > 36) return null;
  // Filter generic labels and huge multi-branch chains so area-vs-area rounds stay fair & unambiguous
  if (/^(cafe coffee day|cafe caffee day|ccd|starbucks|aavin|aavin parlour|aavin booth|tea shop|coffee shop|tea time|tea boy|cafeteria|coffee|chai|bakery|hot chips|recreation centre|fnf smoke shop|adyar ananda bhavan|a2b|sri krishna sweets|madras coffee house|chai kings|barista|hot breads|subway|dominos|kfc|mcdonalds|grand sweets|sangeetha|saravana bhavan|kumbakonam degree coffee)$/i.test(s)) return null;
  if (/(adyar ananda bhavan|sri krishna sweets|madras coffee house|chai kings|cafe coffee day|aavin|hot breads|grand sweets)/i.test(s)) return null;
  if (/^[0-9\W]+$/.test(s)) return null;
  return s;
}

async function fetchPostpassCafes(cityKey, bbox) {
  const cached = cafeCache.get(cityKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.items;

  return singleflight(`postpass:${cityKey}`, async () => {
    const again = cafeCache.get(cityKey);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.items;

    const [minLon, minLat, maxLon, maxLat] = bbox;
    const sql = `SELECT tags->>'name' AS name, geom FROM postpass_point WHERE tags ? 'name' AND (tags->>'amenity'='cafe' OR tags->>'shop' IN ('bakery','coffee','tea','confectionery') OR tags->>'cuisine' ~* '(coffee|cafe|tea|bakery|dessert)' OR (tags->>'amenity' IN ('restaurant','fast_food','ice_cream') AND tags->>'name' ~* '(cafe|coffee|brew|roast|chai|bistro|tea|bake|cake|dessert|waffle|shake|lounge|house)')) AND ST_Within(geom, ST_MakeEnvelope(${minLon},${minLat},${maxLon},${maxLat},4326)) LIMIT 1200`;
    try {
      const res = await fetchWithResilience(
        'https://postpass.geofabrik.de/api/0.2/interpreter',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
          body: 'data=' + encodeURIComponent(sql),
        },
        { timeoutMs: 11000, retries: 2 }
      );
      if (!res.ok) throw new Error(`Cafe lookup failed (${res.status})`);
      const data = await res.json();

      // First pass: count how many distinct areas each name shows up in (drop multi-branch names)
      const nameAreas = new Map();
      const rawList = [];
      for (const f of data.features || []) {
        const name = cleanCafeName(f.properties?.name);
        if (!name || !f.geometry?.coordinates) continue;
        const nk = normalizeKey(name);
        if (!nk) continue;
        const [lon, lat] = f.geometry.coordinates;
        if (cityKey === 'chennai') {
          let best = null;
          let bestD = 999;
          for (const a of CHENNAI_AREAS) {
            const d = haversineKm(lat, lon, a.lat, a.lon);
            if (d < bestD) { bestD = d; best = a; }
          }
          if (!best || bestD > 2.8) continue;
          if (!nameAreas.has(nk)) nameAreas.set(nk, new Set());
          nameAreas.get(nk).add(best.key);
          rawList.push({ text: name, area: best.name, areaKey: best.key, lat, lon, km: bestD, normKey: nk });
        } else {
          rawList.push({ text: name, area: 'Bengaluru', areaKey: 'blr', lat, lon, km: 0, normKey: nk });
        }
      }

      const seen = new Set();
      const items = [];
      for (const x of rawList) {
        if (cityKey === 'chennai' && (nameAreas.get(x.normKey)?.size || 0) > 1) continue; // skip multi-neighborhood chains
        if (seen.has(x.normKey)) continue;
        seen.add(x.normKey);
        items.push({
          ...x,
          note: cityKey === 'chennai' ? `${x.area} (${x.km.toFixed(1)}km)` : 'Bengaluru cafe',
        });
      }
      if (items.length > 0) {
        cafeCache.set(cityKey, { ts: Date.now(), items });
        return items;
      }
      return cached?.items || items;
    } catch (e) {
      if (cached?.items?.length) {
        logEvent('WARNING', 'stale_cache_served', { cache: 'cafe', key: cityKey, err: e.message });
        return cached.items;
      }
      throw e;
    }
  });
}

async function buildLiveCafePack({ deckKey, usedKeys = new Set() }) {
  const chosen = CAFE_DECKS.find((d) => d.key === deckKey) || CAFE_DECKS[crypto.randomInt(0, CAFE_DECKS.length)];
  const chennai = await fetchPostpassCafes('chennai', [80.14, 12.88, 80.29, 13.14]);
  let rightRaw = [];
  let wrongRaw = [];

  if (chosen.key === 'chennai_vs_blr') {
    const blr = await fetchPostpassCafes('bengaluru', [77.52, 12.88, 77.72, 13.06]);
    rightRaw = chennai;
    const chKeys = new Set(chennai.map((x) => x.normKey));
    wrongRaw = blr.filter((x) => !chKeys.has(x.normKey));
  } else {
    const targetArea = CHENNAI_AREAS.find((a) => a.key === chosen.key) || CHENNAI_AREAS[0];
    // Safe: all unique spots within 2.5km (or up to 3.2km if a quieter area needs 12)
    let near = chennai
      .filter((x) => haversineKm(x.lat, x.lon, targetArea.lat, targetArea.lon) <= 2.5)
      .sort((a, b) => haversineKm(a.lat, a.lon, targetArea.lat, targetArea.lon) - haversineKm(b.lat, b.lon, targetArea.lat, targetArea.lon));
    if (near.length < 12) {
      near = chennai
        .filter((x) => haversineKm(x.lat, x.lon, targetArea.lat, targetArea.lon) <= 3.2)
        .sort((a, b) => haversineKm(a.lat, a.lon, targetArea.lat, targetArea.lon) - haversineKm(b.lat, b.lon, targetArea.lat, targetArea.lon));
    }
    rightRaw = near
      .slice(0, 28)
      .map((x) => ({ ...x, note: `${targetArea.name} (${haversineKm(x.lat, x.lon, targetArea.lat, targetArea.lon).toFixed(1)}km)` }));
    // Bombs: spots unambiguously in OTHER Chennai neighborhoods (>= 4.0km away!)
    wrongRaw = chennai
      .filter((x) => x.areaKey !== targetArea.key && haversineKm(x.lat, x.lon, targetArea.lat, targetArea.lon) >= 4.0)
      .map((x) => ({ ...x, note: `${x.area} (not ${targetArea.name})` }));
  }

  const freshRight = rightRaw.filter((x) => !usedKeys.has(x.normKey));
  const pickedRight = shuffle(freshRight.length >= 12 ? freshRight : rightRaw).slice(0, 12);
  const rightSet = new Set(pickedRight.map((x) => x.normKey));
  const wrongPool = wrongRaw.filter((x) => !rightSet.has(x.normKey));
  const freshWrong = wrongPool.filter((x) => !usedKeys.has(x.normKey));
  const pickedWrong = shuffle(freshWrong.length >= 6 ? freshWrong : wrongPool).slice(0, 6);

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error(`Not enough unique live spots for ${chosen.label} right now. Try another area!`);
  }

  return {
    id: `cafes:${chosen.key}`,
    category: 'cafes',
    groupKey: 'cafes',
    subjectName: chosen.key,
    emoji: '☕',
    title: chosen.key === 'chennai_vs_blr' ? 'Chennai or Bengaluru?' : `Cafes in ${chosen.label}`,
    prompt: chosen.prompt,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

// --- 100% Live Indian & South Indian Celebrity Relationships (Wikidata SPARQL) ---
const CELEB_DECKS = [
  { key: 'south_couples', label: 'South Cinema Couples', prompt: 'Pick the REAL married/former couples (dodge the swapped fakes!)' },
  { key: 'indian_couples', label: 'Indian Cinema Couples', prompt: 'Pick the REAL Bollywood & Indian cinema couples (dodge the fakes!)' },
  { key: 'cinema_family', label: 'Parents & Kids in Cinema', prompt: 'Pick the REAL parent & child pairs (dodge the swapped fakes!)' },
];

const celebCache = new Map();

function shortCelebName(name) {
  return String(name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
}

async function fetchWikidataPairs(deckKey) {
  const cached = celebCache.get(deckKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.pairs;

  return singleflight(`celeb:${deckKey}`, async () => {
    const again = celebCache.get(deckKey);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.pairs;

    let sparql;
    if (deckKey === 'south_couples') {
      sparql = `SELECT DISTINCT ?aLabel ?bLabel ?end WHERE {
      ?a wdt:P27 wd:Q668; wdt:P106 wd:Q33999; wdt:P1412 ?lang; p:P26 ?st.
      VALUES ?lang { wd:Q5885 wd:Q8097 wd:Q36236 wd:Q33673 }
      ?st ps:P26 ?b.
      ?b wdt:P106 wd:Q33999.
      OPTIONAL { ?st pq:P582 ?end. }
      FILTER(STR(?a) < STR(?b))
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 120`;
    } else if (deckKey === 'indian_couples') {
      sparql = `SELECT DISTINCT ?aLabel ?bLabel ?end WHERE {
      ?a wdt:P27 wd:Q668; wdt:P106 wd:Q33999; p:P26 ?st.
      ?st ps:P26 ?b.
      ?b wdt:P106 wd:Q33999.
      OPTIONAL { ?st pq:P582 ?end. }
      FILTER(STR(?a) < STR(?b))
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 160`;
    } else {
      sparql = `SELECT DISTINCT ?aLabel ?bLabel WHERE {
      ?a wdt:P27 wd:Q668; wdt:P106 wd:Q33999.
      { ?a wdt:P22 ?b. } UNION { ?a wdt:P25 ?b. }
      ?b wdt:P106 wd:Q33999.
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 140`;
    }

    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    try {
      const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 9000, retries: 2 });
      if (!res.ok) throw new Error(`Wikidata relationships failed (${res.status})`);
      const data = await res.json();

      const seen = new Set();
      const pairs = [];
      for (const b of data.results?.bindings || []) {
        const a = shortCelebName(b.aLabel?.value);
        const c = shortCelebName(b.bLabel?.value);
        if (!a || !c || /^Q\d+$/.test(a) || /^Q\d+$/.test(c)) continue;
        if (a.length < 3 || c.length < 3 || a.length > 26 || c.length > 26) continue;
        if (normalizeKey(a) === normalizeKey(c)) continue;
        const key = [normalizeKey(a), normalizeKey(c)].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const ended = Boolean(b.end?.value);
        const note =
          deckKey === 'cinema_family'
            ? `Parent & child`
            : ended
            ? `Former / past couple`
            : `Real couple`;
        pairs.push({ a, b: c, text: `${a} & ${c}`, note, normKey: key });
      }
      if (pairs.length > 0) {
        celebCache.set(deckKey, { ts: Date.now(), pairs });
        return pairs;
      }
      return cached?.pairs || pairs;
    } catch (e) {
      if (cached?.pairs?.length) {
        logEvent('WARNING', 'stale_cache_served', { cache: 'celeb', key: deckKey, err: e.message });
        return cached.pairs;
      }
      throw e;
    }
  });
}

async function buildLiveCelebPack({ deckKey, usedKeys = new Set() }) {
  const chosen = CELEB_DECKS.find((d) => d.key === deckKey) || CELEB_DECKS[crypto.randomInt(0, CELEB_DECKS.length)];
  const allPairs = await fetchWikidataPairs(chosen.key);
  if (allPairs.length < 18) throw new Error('Could not load enough live celebrity pairs right now. Try again!');

  const fresh = allPairs.filter((p) => !usedKeys.has(p.normKey));
  const pickedRight = shuffle(fresh.length >= 12 ? fresh : allPairs).slice(0, 12);

  // Build 6 hilarious fake swapped pairs (ensuring none match ANY real pair in allPairs!)
  const realKeySet = new Set(allPairs.map((p) => p.normKey));
  const decoyPool = shuffle(allPairs.filter((p) => !pickedRight.some((r) => r.normKey === p.normKey)));
  const sources = decoyPool.length >= 12 ? decoyPool : shuffle(allPairs);
  const wrongPairs = [];
  const usedWrongKeys = new Set();

  for (let i = 0; i + 1 < sources.length && wrongPairs.length < 6; i += 2) {
    const p1 = sources[i];
    const p2 = sources[i + 1];
    const fakeKey = [normalizeKey(p1.a), normalizeKey(p2.b)].sort().join('|');
    if (normalizeKey(p1.a) === normalizeKey(p2.b) || realKeySet.has(fakeKey) || usedWrongKeys.has(fakeKey)) continue;
    // Also skip if text would be overly long for a tile
    const fakeText = `${p1.a} & ${p2.b}`;
    if (fakeText.length > 48) continue;
    usedWrongKeys.add(fakeKey);
    wrongPairs.push({
      text: fakeText,
      note: `Fake! (${p1.a} ↔ ${p1.b})`,
      normKey: fakeKey,
    });
  }

  if (pickedRight.length < 12 || wrongPairs.length < 6) {
    throw new Error('Could not build enough celebrity trap pairs right now. Try again!');
  }

  return {
    id: `celebs:${chosen.key}`,
    category: 'celebs',
    groupKey: 'celebs',
    subjectName: chosen.key,
    emoji: '💫',
    title: chosen.label,
    prompt: chosen.prompt,
    correct: pickedRight.map((p) => ({ text: p.text, note: p.note, normKey: p.normKey })),
    wrong: wrongPairs,
  };
}

// --- 100% Live 2026 IPL Squads (Wikipedia 2026 <Team> season pages) ---
const IPL_TEAMS = [
  { key: 'CSK', label: 'CSK (Chennai)', wiki: '2026 Chennai Super Kings season', qid: 'Q1292535' },
  { key: 'MI', label: 'MI (Mumbai)', wiki: '2026 Mumbai Indians season', qid: 'Q1195237' },
  { key: 'RCB', label: 'RCB (Bengaluru)', wiki: '2026 Royal Challengers Bengaluru season', qid: 'Q1156897' },
  { key: 'KKR', label: 'KKR (Kolkata)', wiki: '2026 Kolkata Knight Riders season', qid: 'Q1156894' },
  { key: 'SRH', label: 'SRH (Hyderabad)', wiki: '2026 Sunrisers Hyderabad season', qid: 'Q1518836' },
  { key: 'RR', label: 'RR (Rajasthan)', wiki: '2026 Rajasthan Royals season', qid: 'Q1209990' },
];
const iplCache = new Map();

async function fetchIplPlayers(team) {
  const cached = iplCache.get(team.key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.players;

  return singleflight(`ipl:${team.key}`, async () => {
    const again = iplCache.get(team.key);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.players;

    const seen = new Set();
    const players = [];
    const addPlayer = (rawName) => {
      const name = String(rawName || '').replace(/\s*\(.*?\)\s*/g, '').trim();
      if (!name || name.length < 4 || name.length > 28 || !/\s/.test(name)) return;
      if (/^(flagicon|File:|Image:|Category:|Left-arm|Right-arm|Right-handed|Left-handed|Batsman|Batter|Bowler|All-rounder|Wicket-keeper|Captain|Vice-captain|Retained|Auction|Traded|\d{4}|₹|India|Australia|England|South Africa|New Zealand|West Indies|Sri Lanka|Afghanistan|Bangladesh|Zimbabwe|Nepal|Ireland)/i.test(name)) return;
      if (/^(Chennai|Mumbai|Royal|Kolkata|Sunrisers|Rajasthan|Gujarat|Punjab|Delhi|Lucknow|Indian|Tamil|Karnataka)/i.test(name)) return;
      const nk = normalizeKey(name);
      if (!nk || seen.has(nk)) return;
      seen.add(nk);
      players.push({ text: name, note: `${team.key} (IPL 2026)`, normKey: nk });
    };

    // Primary: exact 2026 squad from Wikipedia
    try {
      const u = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(team.wiki)}&prop=revisions&rvprop=content&format=json&rvslots=main`;
      const r = await fetchWithResilience(u, { headers: { 'User-Agent': UA } }, { timeoutMs: 9000, retries: 2 });
      if (r.ok) {
        const d = await r.json();
        const page = Object.values(d.query?.pages || {})[0];
        const wt = page?.revisions?.[0]?.slots?.main?.['*'] || '';
        const secIdx = wt.search(/==\s*Squad\s*==/i);
        if (secIdx !== -1) {
          const slice = wt.slice(secIdx, secIdx + 14000);
          const endIdx = slice.slice(10).search(/\n==[^=]/);
          const squadText = endIdx > 0 ? slice.slice(0, endIdx + 10) : slice;
          for (const line of squadText.split('\n')) {
            const m = line.match(/\|\s*(?:data-sort-value="[^"]*"\s*\|\s*)?\[\[([^|\]]+?)(?:\|([^\]]+?))?\]\]/);
            if (m) addPlayer(m[2] || m[1]);
          }
        }
      }
    } catch (e) {
      logEvent('WARNING', 'ipl_wiki_failed', { team: team.key, err: e.message });
    }

    // Fallback only if Wikipedia returned fewer than 12 players: active Wikidata roster (no end date, start >= 2023)
    if (players.length < 12) {
      try {
        const sparql = `SELECT DISTINCT ?pLabel WHERE {
          ?p p:P54 ?st.
          ?st ps:P54 wd:${team.qid}.
          FILTER NOT EXISTS { ?st pq:P582 ?end. }
          OPTIONAL { ?st pq:P580 ?start. }
          FILTER(!BOUND(?start) || YEAR(?start) >= 2023)
          SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
        } LIMIT 60`;
        const res = await fetchWithResilience(
          `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
          { headers: { 'User-Agent': UA } },
          { timeoutMs: 9000, retries: 2 }
        );
        if (res.ok) {
          const data = await res.json();
          for (const b of data.results?.bindings || []) {
            const n = b.pLabel?.value;
            if (n && !/^Q\d+$/.test(n)) addPlayer(n);
          }
        }
      } catch (e) {
        logEvent('WARNING', 'ipl_wikidata_failed', { team: team.key, err: e.message });
      }
    }

    if (players.length > 0) {
      iplCache.set(team.key, { ts: Date.now(), players });
      return players;
    }
    if (cached?.players?.length) {
      logEvent('WARNING', 'stale_cache_served', { cache: 'ipl', key: team.key });
      return cached.players;
    }
    return players;
  });
}

async function buildLiveIplPack({ teamKey, usedKeys = new Set() }) {
  const target = IPL_TEAMS.find((t) => t.key === teamKey) || IPL_TEAMS[crypto.randomInt(0, IPL_TEAMS.length)];
  const targetPlayers = await fetchIplPlayers(target);
  if (targetPlayers.length < 12) throw new Error(`Not enough 2026 players found for ${target.key}. Try again!`);

  const targetKeySet = new Set(targetPlayers.map((p) => p.normKey));
  const rivals = shuffle(IPL_TEAMS.filter((t) => t.key !== target.key)).slice(0, 3);
  const wrongCandidates = [];
  const wrongSeen = new Set();

  await Promise.all(
    rivals.map(async (r) => {
      try {
        const list = await fetchIplPlayers(r);
        for (const p of shuffle(list).slice(0, 24)) {
          if (targetKeySet.has(p.normKey) || wrongSeen.has(p.normKey)) continue;
          wrongSeen.add(p.normKey);
          wrongCandidates.push({ text: p.text, note: `${r.key} 2026 (not ${target.key})`, normKey: p.normKey });
        }
      } catch {}
    })
  );

  const freshRight = targetPlayers.filter((p) => !usedKeys.has(p.normKey));
  const pickedRight = shuffle(freshRight.length >= 12 ? freshRight : targetPlayers).slice(0, 12);
  const freshWrong = wrongCandidates.filter((p) => !usedKeys.has(p.normKey));
  const pickedWrong = shuffle(freshWrong.length >= 6 ? freshWrong : wrongCandidates).slice(0, 6);

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error('Could not gather enough 2026 IPL players right now. Try again!');
  }

  return {
    id: `ipl:${target.key}`,
    category: 'ipl',
    groupKey: 'ipl',
    subjectName: target.key,
    emoji: '🏏',
    title: `IPL 2026: ${target.label}`,
    prompt: `Pick ${target.label} players in IPL 2026 (dodge rivals!)`,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

// --- 100% Live Chennai Metro Stations by Line (Wikidata SPARQL Q1639576) ---
const METRO_LINES = [
  { key: 'blue_line', label: 'Blue Line', match: 'Blue Line' },
  { key: 'green_line', label: 'Green Line', match: 'Green Line' },
  { key: 'yellow_line', label: 'Yellow Line (Phase 2)', match: 'Yellow Line' },
];
const metroCache = new Map();

async function fetchChennaiMetroByLine() {
  const cached = metroCache.get('all');
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.lines;

  return singleflight('metro:all', async () => {
    const again = metroCache.get('all');
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.lines;

    const sparql = `SELECT DISTINCT ?stLabel ?lineLabel ?coord WHERE {
      ?st wdt:P16 wd:Q1639576; wdt:P81 ?line.
      OPTIONAL { ?st wdt:P625 ?coord. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 300`;
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    try {
      const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 9000, retries: 2 });
      if (!res.ok) throw new Error(`Metro lookup failed (${res.status})`);
      const data = await res.json();

      const stationLines = new Map(); // normKey -> { text, lines: Set, lat, lon }
      for (const b of data.results?.bindings || []) {
        const rawSt = String(b.stLabel?.value || '').replace(/\s*metro\s*station$/i, '').trim();
        const rawLine = String(b.lineLabel?.value || '').replace(/\s*\(Chennai Metro\)$/i, '').trim();
        if (!rawSt || !rawLine || /^Q\d+$/.test(rawSt) || /^Q\d+$/.test(rawLine)) continue;
        const nk = normalizeKey(rawSt);
        if (!nk) continue;
        let lat = null;
        let lon = null;
        const m = String(b.coord?.value || '').match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
        if (m) { lon = Number(m[1]); lat = Number(m[2]); }
        if (!stationLines.has(nk)) stationLines.set(nk, { text: rawSt, lines: new Set(), normKey: nk, lat, lon });
        const entry = stationLines.get(nk);
        entry.lines.add(rawLine);
        if (entry.lat === null && lat !== null) { entry.lat = lat; entry.lon = lon; }
      }

      // Only keep single-line (non-interchange) stations so every Blue vs Green vs Yellow card is unambiguous!
      const lines = {};
      for (const st of stationLines.values()) {
        if (st.lines.size !== 1) continue;
        const lineName = Array.from(st.lines)[0];
        if (!lines[lineName]) lines[lineName] = [];
        lines[lineName].push({ text: st.text, line: lineName, normKey: st.normKey, lat: st.lat, lon: st.lon, pos: null });
      }

      // Compute normalized position (0.08..0.92) along each line's principal geographic axis
      for (const list of Object.values(lines)) {
        const withCoords = list.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon));
        if (withCoords.length >= 2) {
          const lats = withCoords.map((s) => s.lat);
          const lons = withCoords.map((s) => s.lon);
          const latSpan = Math.max(...lats) - Math.min(...lats);
          const lonSpan = Math.max(...lons) - Math.min(...lons);
          const useLat = latSpan >= lonSpan;
          const minV = useLat ? Math.min(...lats) : Math.min(...lons);
          const maxV = useLat ? Math.max(...lats) : Math.max(...lons);
          const span = Math.max(0.0001, maxV - minV);
          for (const s of withCoords) {
            const v = useLat ? s.lat : s.lon;
            s.pos = Number((0.08 + ((v - minV) / span) * 0.84).toFixed(3));
          }
        }
      }

      if (Object.keys(lines).length > 0) {
        metroCache.set('all', { ts: Date.now(), lines });
        return lines;
      }
      return cached?.lines || lines;
    } catch (e) {
      if (cached?.lines && Object.keys(cached.lines).length > 0) {
        logEvent('WARNING', 'stale_cache_served', { cache: 'metro', key: 'all', err: e.message });
        return cached.lines;
      }
      throw e;
    }
  });
}

async function buildLiveMetroPack({ lineKey, usedKeys = new Set() }) {
  const chosen = METRO_LINES.find((l) => l.key === lineKey) || METRO_LINES[crypto.randomInt(0, METRO_LINES.length)];
  const allLines = await fetchChennaiMetroByLine();
  const rightRaw = (allLines[chosen.match] || []).map((s) => ({ ...s, note: `${chosen.match}` }));
  const wrongRaw = Object.entries(allLines)
    .filter(([ln]) => ln !== chosen.match)
    .flatMap(([ln, list]) => list.map((s) => ({ ...s, note: `${ln} (not ${chosen.match})` })));

  const freshRight = rightRaw.filter((s) => !usedKeys.has(s.normKey));
  const pickedRight = shuffle(freshRight.length >= 12 ? freshRight : rightRaw).slice(0, 12);
  const freshWrong = wrongRaw.filter((s) => !usedKeys.has(s.normKey));
  const pickedWrong = shuffle(freshWrong.length >= 6 ? freshWrong : wrongRaw).slice(0, 6);

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error(`Not enough unique stations for ${chosen.label} right now. Try another line!`);
  }

  return {
    id: `metro:${chosen.key}`,
    category: 'metro',
    groupKey: 'metro',
    subjectName: chosen.key,
    emoji: '🚇',
    title: `Chennai Metro: ${chosen.label}`,
    prompt: `Pick stations on the ${chosen.label} (dodge other lines!)`,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

// --- Live TheCocktailDB: Cocktail or Mocktail? ---
const DRINK_DECKS = [
  {
    key: 'cocktail_or_mocktail',
    label: 'Cocktail or Mocktail?',
    prompt: 'Pick the REAL alcoholic cocktails (dodge the mocktails!)',
    targetType: 'Alcoholic',
    trapType: 'Non_Alcoholic',
    safeNote: 'Cocktail (Alcoholic)',
    trapNote: 'Mocktail (Non-Alcoholic)',
  },
  {
    key: 'mocktail_or_cocktail',
    label: 'Mocktail or Cocktail?',
    prompt: 'Pick the REAL non-alcoholic mocktails (dodge the cocktails!)',
    targetType: 'Non_Alcoholic',
    trapType: 'Alcoholic',
    safeNote: 'Mocktail (Non-Alcoholic)',
    trapNote: 'Cocktail (Alcoholic)',
  },
];
const drinkListCache = new Map();
const drinkThumbCache = new Map();

async function fetchDrinksByType(type) {
  const cached = drinkListCache.get(type);
  if (cached && Date.now() < cached.exp) return cached.data;

  const url = `https://www.thecocktaildb.com/api/json/v1/1/filter.php?a=${encodeURIComponent(type)}`;
  const r = await fetchWithResilience(url, {}, { timeoutMs: 9000, retries: 2 });
  if (!r.ok) throw new Error(`TheCocktailDB HTTP ${r.status}`);
  const d = await r.json();
  const seen = new Set();
  const drinks = [];
  for (const item of d?.drinks || []) {
    const name = cleanText(item?.strDrink || '', 54);
    const thumb = typeof item?.strDrinkThumb === 'string' && /^https:\/\//i.test(item.strDrinkThumb)
      ? `${item.strDrinkThumb}/preview`
      : null;
    if (!name || name.length < 3) continue;
    if (/\b(cocktail|mocktail|alcohol|non[- ]?alcoholic)\b/i.test(name)) continue;
    const nk = normalizeKey(name);
    if (!nk || seen.has(nk)) continue;
    seen.add(nk);
    if (thumb) drinkThumbCache.set(nk, thumb);
    drinks.push({ text: name, normKey: nk, thumb });
  }
  if (drinks.length < 18) throw new Error(`Not enough ${type} drinks returned right now.`);
  drinkListCache.set(type, { data: drinks, exp: Date.now() + CACHE_TTL_MS });
  return drinks;
}

async function fetchDrinkThumb(name) {
  const nk = normalizeKey(name);
  if (drinkThumbCache.has(nk)) return drinkThumbCache.get(nk);
  try {
    const url = `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(name)}`;
    const r = await fetchWithResilience(url, {}, { timeoutMs: 6000, retries: 1 });
    if (r.ok) {
      const d = await r.json();
      const first = (d?.drinks || [])[0];
      if (first?.strDrinkThumb && /^https:\/\//i.test(first.strDrinkThumb)) {
        const thumb = `${first.strDrinkThumb}/preview`;
        drinkThumbCache.set(nk, thumb);
        return thumb;
      }
    }
  } catch {}
  return null;
}

async function buildLiveDrinksPack({ deckKey, usedKeys = new Set() }) {
  const chosen = DRINK_DECKS.find((d) => d.key === deckKey) || DRINK_DECKS[crypto.randomInt(0, DRINK_DECKS.length)];
  const [safePool, trapPool] = await Promise.all([
    fetchDrinksByType(chosen.targetType),
    fetchDrinksByType(chosen.trapType),
  ]);

  const trapKeys = new Set(trapPool.map((x) => x.normKey));
  const cleanSafe = safePool.filter((x) => !trapKeys.has(x.normKey));
  const freshSafe = cleanSafe.filter((x) => !usedKeys.has(x.normKey));
  const pickedRight = shuffle(freshSafe.length >= 12 ? freshSafe : cleanSafe)
    .slice(0, 12)
    .map((x) => ({ text: x.text, normKey: x.normKey, note: chosen.safeNote }));

  const pickedRightKeys = new Set(pickedRight.map((x) => x.normKey));
  const cleanTrap = trapPool.filter((x) => !pickedRightKeys.has(x.normKey));
  const freshTrap = cleanTrap.filter((x) => !usedKeys.has(x.normKey));
  const pickedWrong = shuffle(freshTrap.length >= 6 ? freshTrap : cleanTrap)
    .slice(0, 6)
    .map((x) => ({ text: x.text, normKey: x.normKey, note: chosen.trapNote }));

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error('Could not gather enough drinks right now. Try again!');
  }

  return {
    id: `drinks:${chosen.key}`,
    category: 'drinks',
    groupKey: 'drinks',
    subjectName: chosen.key,
    emoji: '🍹',
    title: chosen.label,
    prompt: chosen.prompt,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

// --- Live Wikidata: Dead or Alive? (Famous Actors & Icons) ---
const ALIVE_DECKS = [
  {
    key: 'indian_alive',
    label: 'Indian Legends',
    prompt: 'Pick the stars who are STILL ALIVE (dodge the deceased!)',
    countryClause: '?p wdt:P27 wd:Q668 .',
    minBirth: 1928,
    maxBirthAlive: 1968,
    maxBirthDead: 1988,
    minDeath: 2010,
    minLinksAlive: 14,
    minLinksDead: 12,
  },
  {
    key: 'global_alive',
    label: 'Global Icons',
    prompt: 'Pick the global icons who are STILL ALIVE (dodge the deceased!)',
    countryClause: 'VALUES ?occ { wd:Q33999 wd:Q177220 } ?p wdt:P106 ?occ .',
    minBirth: 1928,
    maxBirthAlive: 1965,
    maxBirthDead: 1985,
    minDeath: 2012,
    minLinksAlive: 75,
    minLinksDead: 55,
  },
];
const alivePoolCache = new Map();

async function fetchAlivePool(deck, isDead) {
  const cacheKey = `${deck.key}:${isDead ? 'dead' : 'alive'}`;
  const cached = alivePoolCache.get(cacheKey);
  if (cached && Date.now() < cached.exp) return cached.data;

  const isGlobal = deck.key === 'global_alive';
  const baseWhere = isGlobal
    ? `?p wdt:P31 wd:Q5 . ${deck.countryClause} ?p wdt:P569 ?birth ; wikibase:sitelinks ?sitelinks .`
    : `?p wdt:P31 wd:Q5 ; wdt:P106 wd:Q33999 . ${deck.countryClause} ?p wdt:P569 ?birth ; wikibase:sitelinks ?sitelinks .`;

  const sparql = isDead
    ? `SELECT ?p ?pLabel ?birthYear ?deathYear ?sitelinks WHERE {
        ${baseWhere}
        ?p wdt:P570 ?death .
        FILTER(YEAR(?birth) >= ${deck.minBirth} && YEAR(?birth) <= ${deck.maxBirthDead} && YEAR(?death) >= ${deck.minDeath} && ?sitelinks >= ${deck.minLinksDead})
        BIND(YEAR(?birth) AS ?birthYear)
        BIND(YEAR(?death) AS ?deathYear)
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } ORDER BY DESC(?sitelinks) LIMIT 90`
    : `SELECT ?p ?pLabel ?birthYear ?sitelinks WHERE {
        ${baseWhere}
        FILTER(YEAR(?birth) >= ${deck.minBirth} && YEAR(?birth) <= ${deck.maxBirthAlive} && ?sitelinks >= ${deck.minLinksAlive})
        FILTER NOT EXISTS { ?p wdt:P570 ?death }
        BIND(YEAR(?birth) AS ?birthYear)
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } ORDER BY DESC(?sitelinks) LIMIT 90`;

  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
  const r = await fetchWithResilience(url, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
  }, { timeoutMs: 12000, retries: 2 });
  if (!r.ok) throw new Error(`Wikidata alive/dead HTTP ${r.status}`);
  const d = await r.json();
  const seen = new Set();
  const items = [];
  for (const b of d?.results?.bindings || []) {
    const rawName = cleanText(b.pLabel?.value || '', 52);
    if (!rawName || /^Q\d+$/.test(rawName) || rawName.length < 3) continue;
    const nk = normalizeKey(rawName);
    if (!nk || seen.has(nk)) continue;
    seen.add(nk);
    const by = b.birthYear?.value || '';
    const dy = b.deathYear?.value || '';
    items.push({
      text: rawName,
      normKey: nk,
      note: isDead
        ? `Passed away${by && dy ? ` (${by}–${dy})` : dy ? ` (${dy})` : ''}`
        : `Alive${by ? ` (b. ${by})` : ''}`,
    });
  }
  if (items.length < 12) throw new Error(`Not enough ${deck.label} entries found right now.`);
  alivePoolCache.set(cacheKey, { data: items, exp: Date.now() + CACHE_TTL_MS });
  return items;
}

async function buildLiveAlivePack({ deckKey, usedKeys = new Set() }) {
  const chosen = ALIVE_DECKS.find((d) => d.key === deckKey) || ALIVE_DECKS[crypto.randomInt(0, ALIVE_DECKS.length)];
  const [alivePool, deadPool] = await Promise.all([
    fetchAlivePool(chosen, false),
    fetchAlivePool(chosen, true),
  ]);

  const deadKeys = new Set(deadPool.map((x) => x.normKey));
  const cleanAlive = alivePool.filter((x) => !deadKeys.has(x.normKey));
  const freshAlive = cleanAlive.filter((x) => !usedKeys.has(x.normKey));
  const pickedRight = shuffle(freshAlive.length >= 12 ? freshAlive : cleanAlive).slice(0, 12);

  const rightKeys = new Set(pickedRight.map((x) => x.normKey));
  const cleanDead = deadPool.filter((x) => !rightKeys.has(x.normKey));
  const freshDead = cleanDead.filter((x) => !usedKeys.has(x.normKey));
  const pickedWrong = shuffle(freshDead.length >= 6 ? freshDead : cleanDead).slice(0, 6);

  if (pickedRight.length < 12 || pickedWrong.length < 6) {
    throw new Error('Could not gather enough celebrities right now. Try again!');
  }

  return {
    id: `alive:${chosen.key}`,
    category: 'alive',
    groupKey: 'alive',
    subjectName: chosen.key,
    emoji: '⏳',
    title: `Dead or Alive: ${chosen.label}`,
    prompt: chosen.prompt,
    correct: pickedRight,
    wrong: pickedWrong,
  };
}

const songCache = new Map();
const movieCache = new Map();
const qidCache = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const rooms = new Map();
const sseClients = new Map();
const ROOM_TTL_MS = 3 * 60 * 60 * 1000;

// --- Built-in lightweight analytics (/api/stats) + optional GA4 / Cloudflare Web Analytics ---
const GA_MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/i.test(process.env.GA_MEASUREMENT_ID || '') ? process.env.GA_MEASUREMENT_ID : '';
const CF_ANALYTICS_TOKEN = /^[a-f0-9]{24,48}$/i.test(process.env.CF_ANALYTICS_TOKEN || '') ? process.env.CF_ANALYTICS_TOKEN : '';
const STATS = {
  startedAt: Date.now(),
  pageViews: 0,
  roomsCreated: 0,
  roundsDealt: 0,
  categoryCounts: Object.create(null),
  deckCounts: Object.create(null),
};
let statsDirty = false;
let statsLoaded = false;
let statsInFlight = false;
let statsBase = {
  startedAt: Date.now(),
  pageViews: 0,
  roomsCreated: 0,
  roundsDealt: 0,
  categoryCounts: Object.create(null),
  deckCounts: Object.create(null),
};
function recordDeckPlay(pack, isNewRoom = false) {
  if (isNewRoom) STATS.roomsCreated += 1;
  STATS.roundsDealt += 1;
  const cat = String(pack?.category || 'unknown');
  const deck = String(pack?.id || cat);
  STATS.categoryCounts[cat] = (STATS.categoryCounts[cat] || 0) + 1;
  STATS.deckCounts[deck] = (STATS.deckCounts[deck] || 0) + 1;
  statsDirty = true;
}
function getMergedStats() {
  const mergeMap = (a, b) => {
    const out = Object.create(null);
    for (const [k, v] of Object.entries(a || {})) out[k] = (out[k] || 0) + Number(v || 0);
    for (const [k, v] of Object.entries(b || {})) out[k] = (out[k] || 0) + Number(v || 0);
    return out;
  };
  return {
    startedAt: Math.min(statsBase.startedAt || STATS.startedAt, STATS.startedAt),
    pageViews: (statsBase.pageViews || 0) + STATS.pageViews,
    roomsCreated: (statsBase.roomsCreated || 0) + STATS.roomsCreated,
    roundsDealt: (statsBase.roundsDealt || 0) + STATS.roundsDealt,
    categoryCounts: mergeMap(statsBase.categoryCounts, STATS.categoryCounts),
    deckCounts: mergeMap(statsBase.deckCounts, STATS.deckCounts),
  };
}
function getStatsSnapshot() {
  let liveConnections = 0;
  for (const set of sseClients.values()) liveConnections += set.size;
  let activePlayersInRooms = 0;
  for (const r of rooms.values()) activePlayersInRooms += (r.players || []).filter(Boolean).length;
  const m = getMergedStats();
  const sortObj = (obj, limit = 10) => Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => ({ key, count }));
  return {
    startedAt: new Date(m.startedAt).toISOString(),
    uptimeMinutes: Math.max(0, Math.round((Date.now() - STATS.startedAt) / 60000)),
    persisted: statsLoaded,
    activeRooms: rooms.size,
    activePlayersInRooms,
    liveConnections,
    pageViews: m.pageViews,
    roomsCreated: m.roomsCreated,
    roundsDealt: m.roundsDealt,
    topCategories: sortObj(m.categoryCounts, 12),
    topDecks: sortObj(m.deckCounts, 12),
    analyticsConfigured: {
      ga4: Boolean(GA_MEASUREMENT_ID),
      cloudflare: Boolean(CF_ANALYTICS_TOKEN),
    },
  };
}
async function loadGlobalStats() {
  if (statsLoaded) return;
  try {
    const tok = await getFsToken();
    if (!tok) return;
    const url = `https://firestore.googleapis.com/v1/projects/${FS_PROJECT}/databases/${FS_DB}/documents/stats/global`;
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${tok}` },
      signal: AbortSignal.timeout(4500),
    });
    if (r.status === 404) {
      statsLoaded = true;
      return;
    }
    if (!r.ok) return;
    const doc = await r.json();
    const raw = doc?.fields?.payload?.stringValue;
    if (raw) {
      const parsed = JSON.parse(raw);
      statsBase = {
        startedAt: Number(parsed.startedAt) || STATS.startedAt,
        pageViews: Number(parsed.pageViews) || 0,
        roomsCreated: Number(parsed.roomsCreated) || 0,
        roundsDealt: Number(parsed.roundsDealt) || 0,
        categoryCounts: parsed.categoryCounts && typeof parsed.categoryCounts === 'object' ? parsed.categoryCounts : Object.create(null),
        deckCounts: parsed.deckCounts && typeof parsed.deckCounts === 'object' ? parsed.deckCounts : Object.create(null),
      };
    }
    statsLoaded = true;
  } catch (e) {
    logEvent('WARNING', 'stats_load_error', { err: e.message });
  }
}
async function flushGlobalStats(force = false) {
  if (statsInFlight || (!statsDirty && !force)) return;
  statsInFlight = true;
  try {
    if (!statsLoaded) await loadGlobalStats();
    const tok = await getFsToken();
    if (!tok) return;
    const merged = getMergedStats();
    const url = `https://firestore.googleapis.com/v1/projects/${FS_PROJECT}/databases/${FS_DB}/documents/stats/global`;
    const r = await fetch(url, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          payload: { stringValue: JSON.stringify(merged) },
          updatedAtMs: { integerValue: String(Date.now()) },
        },
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (r.ok) {
      // Promote merged totals into base and reset deltas so repeated flushes stay idempotent
      statsBase = merged;
      STATS.pageViews = 0;
      STATS.roomsCreated = 0;
      STATS.roundsDealt = 0;
      STATS.categoryCounts = Object.create(null);
      STATS.deckCounts = Object.create(null);
      statsDirty = false;
    } else {
      logEvent('WARNING', 'stats_flush_failed', { status: r.status });
    }
  } catch (e) {
    logEvent('WARNING', 'stats_flush_error', { err: e.message });
  } finally {
    statsInFlight = false;
  }
}

// --- Zero-dependency Firestore persistence (no-cost Starter Tier DB: puzzles-cloud-db) ---
const FS_PROJECT = process.env.GCP_PROJECT || 'chrome-girder-73x0l';
const FS_DB = process.env.FIRESTORE_DB || 'puzzles-cloud-db';
const FS_BASE = `https://firestore.googleapis.com/v1/projects/${FS_PROJECT}/databases/${FS_DB}/documents/rooms`;
let fsTokenCache = { token: null, exp: 0 };

async function getFsToken() {
  if (!process.env.K_SERVICE) return null; // skip metadata lookup locally
  if (fsTokenCache.token && Date.now() < fsTokenCache.exp) return fsTokenCache.token;
  try {
    const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
      headers: { 'Metadata-Flavor': 'Google' },
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d.access_token) return null;
    fsTokenCache = { token: d.access_token, exp: Date.now() + Math.max(60, (d.expires_in || 300) - 60) * 1000 };
    return d.access_token;
  } catch {
    return null;
  }
}

function serializeRoomForStorage(room) {
  return {
    code: room.code,
    version: room.version || 1,
    pack: room.pack,
    localMode: Boolean(room.localMode),
    turnTimerSeconds: room.turnTimerSeconds || 0,
    turnDeadline: room.turnDeadline || null,
    status: room.status,
    turn: room.turn || 0,
    firstTurn: room.firstTurn || 0,
    winners: room.winners || [],
    lastEliminated: room.lastEliminated ?? null,
    fatalOptionId: room.fatalOptionId ?? null,
    lastPick: room.lastPick || null,
    round: room.round || 1,
    players: room.players.map((p) => ({
      name: p.name,
      avatar: p.avatar,
      token: p.token,
      isBot: Boolean(p.isBot),
      wins: p.wins || 0,
      streak: p.streak || 0,
      safePicks: p.safePicks || 0,
      alive: p.alive !== false,
      connected: p.connected !== false,
    })),
    options: room.options,
    usedKeys: Array.from(room.usedKeys || []).slice(-160),
    recentSubjects: room.recentSubjects || [],
    lastEvent: room.lastEvent || '',
    lastReaction: room.lastReaction || null,
    updatedAt: room.updatedAt || Date.now(),
  };
}

const fsWriteQueues = new Map(); // code -> { inFlight: boolean, pending: object|null }

async function flushRoomWrite(code) {
  const q = fsWriteQueues.get(code);
  if (!q || q.inFlight || !q.pending) return;
  q.inFlight = true;
  const snapshot = q.pending;
  q.pending = null;
  try {
    const tok = await getFsToken();
    if (!tok) return;
    const body = {
      fields: {
        payload: { stringValue: JSON.stringify(snapshot) },
        updatedAtMs: { integerValue: String(snapshot.updatedAt || Date.now()) },
      },
    };
    const r = await fetch(`${FS_BASE}/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) logEvent('WARNING', 'firestore_write_failed', { code, status: r.status });
  } catch (e) {
    logEvent('WARNING', 'firestore_write_error', { code, err: e.message });
  } finally {
    q.inFlight = false;
    if (q.pending) flushRoomWrite(code);
    else fsWriteQueues.delete(code);
  }
}

function persistRoom(room) {
  if (!room || !room.code) return;
  const code = room.code;
  const snapshot = serializeRoomForStorage(room);
  let q = fsWriteQueues.get(code);
  if (!q) { q = { inFlight: false, pending: null }; fsWriteQueues.set(code, q); }
  // Coalesce: keep only the latest version snapshot while an earlier write is in flight
  if (!q.pending || (snapshot.version || 0) >= (q.pending.version || 0)) {
    q.pending = snapshot;
  }
  flushRoomWrite(code);
}

function deleteRoomFromFirestore(code) {
  fsWriteQueues.delete(code);
  getFsToken().then((tok) => {
    if (!tok) return;
    fetch(`${FS_BASE}/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tok}` },
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});
  }).catch(() => {});
}

async function getRoomAsync(code) {
  const cached = rooms.get(code);
  if (cached) return cached;
  const tok = await getFsToken();
  if (!tok) return null;
  try {
    const r = await fetch(`${FS_BASE}/${encodeURIComponent(code)}`, {
      headers: { Authorization: `Bearer ${tok}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return null;
    const doc = await r.json();
    const raw = doc.fields?.payload?.stringValue;
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || Date.now() - (data.updatedAt || 0) > ROOM_TTL_MS) return null;
    const restored = {
      ...data,
      transitioning: false,
      transitionLabel: null,
      timeoutHandle: null,
      botHandle: null,
      usedKeys: new Set(Array.isArray(data.usedKeys) ? data.usedKeys : []),
    };
    rooms.set(code, restored);
    if (restored.status === 'playing') {
      // Restore active turn/bot timer cleanly after a restart
      scheduleTurnTimeout(restored);
    }
    return restored;
  } catch (e) {
    logEvent('WARNING', 'firestore_read_error', { code, err: e.message });
    return null;
  }
}

const imageCache = new Map(); // key -> { ts, urls }
const IMAGE_TTL_MS = 24 * 60 * 60 * 1000;

function isGoodThumb(url) {
  if (!url || typeof url !== 'string' || !/^https:\/\//i.test(url)) return false;
  if (/\.svg(\?|$)|logo|flag_of|map_of|blank|disambig|question_mark|no_image|placeholder|commons-logo|wiki\.png|red_pencil/i.test(url)) return false;
  return true;
}

async function fetchPokemonArt(name) {
  const slug = String(name || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
  if (!slug) return null;
  try {
    const res = await fetchWithResilience(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(slug)}`, {}, { timeoutMs: 4000, retries: 1 });
    if (!res.ok) return null;
    const d = await res.json();
    const art = d?.sprites?.other?.['official-artwork']?.front_default || d?.sprites?.front_default || null;
    return isGoodThumb(art) ? art : null;
  } catch (e) {
    logEvent('WARNING', 'pokemon_art_failed', { name: slug, err: e.message });
    return null;
  }
}

async function fetchWikiSummaryThumb(title) {
  if (!title) return null;
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, '_'));
  try {
    const res = await fetchWithResilience(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      { headers: { 'User-Agent': UA } },
      { timeoutMs: 3800, retries: 0 }
    );
    if (!res.ok) return null;
    const d = await res.json();
    if (d.type === 'disambiguation') return null;
    const src = d?.thumbnail?.source || d?.originalimage?.source || null;
    return isGoodThumb(src) ? src : null;
  } catch {
    return null;
  }
}

async function fetchWikiSearchThumb(query) {
  if (!query) return null;
  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json`;
  try {
    const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 4200, retries: 1 });
    if (!res.ok) return null;
    const d = await res.json();
    const pages = Object.values(d?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const p of pages) {
      const src = p?.thumbnail?.source;
      if (isGoodThumb(src)) return src;
    }
    return null;
  } catch (e) {
    logEvent('WARNING', 'wiki_thumb_search_failed', { query, err: e.message });
    return null;
  }
}

async function fetchSingleWikiThumb(rawQuery, cat, hint) {
  const q = String(rawQuery || '').trim();
  if (!q) return null;
  if (cat === 'science' && /pok[eé]mon/i.test(hint || '')) {
    const poke = await fetchPokemonArt(q);
    if (poke) return poke;
  }
  if (cat === 'movie' || cat === 'movies') {
    const yearMatch = String(hint || '').match(/\b(19|20)\d{2}\b/);
    const searchQ = yearMatch ? `${q} ${yearMatch[0]} film` : `${q} film`;
    return (await fetchWikiSearchThumb(searchQ)) || (await fetchWikiSummaryThumb(q));
  }
  if (cat === 'metro') {
    return (await fetchWikiSearchThumb(`${q} metro station Chennai`)) || (await fetchWikiSummaryThumb(q));
  }
  if (cat === 'drinks') {
    const thumb = await fetchDrinkThumb(q);
    if (thumb) return thumb;
    return (await fetchWikiSearchThumb(`${q} drink cocktail`)) || (await fetchWikiSummaryThumb(q));
  }
  if (cat === 'ipl') {
    return (await fetchWikiSearchThumb(`${q} cricketer`)) || (await fetchWikiSummaryThumb(q));
  }
  if (cat === 'celebs' || cat === 'alive') {
    return (await fetchWikiSearchThumb(`${q} actor`)) || (await fetchWikiSummaryThumb(q));
  }
  return (await fetchWikiSummaryThumb(q)) || (await fetchWikiSearchThumb(q));
}

async function fetchMovieMedia(title, hint = '') {
  const cleanTitle = String(title || '').trim();
  const titleNorm = normalizeKey(cleanTitle);
  const yearMatch = String(hint || '').match(/\b(19|20)\d{2}\b/);
  const year = yearMatch ? yearMatch[0] : '';

  const matchTrack = (trackTitle, albumTitle) => {
    const tNorm = normalizeKey(trackTitle || '');
    const aNorm = normalizeKey(albumTitle || '');
    if (!titleNorm || titleNorm.length < 2) return false;
    return aNorm.includes(titleNorm) || tNorm.includes(titleNorm);
  };

  // Prefer tracks whose title hints at theme/BGM/title/OST when multiple match
  const scoreTrack = (trackTitle, albumTitle) => {
    let s = 0;
    const combined = `${trackTitle || ''} ${albumTitle || ''}`.toLowerCase();
    if (/original motion picture|soundtrack|\bost\b|from\s+"/i.test(combined)) s += 4;
    if (/theme|bgm|title track|main theme|score|bloody sweet|hukum|badass/i.test(trackTitle || '')) s += 3;
    if (normalizeKey(albumTitle || '').startsWith(titleNorm)) s += 2;
    return s;
  };

  let bestPoster = null;
  let bestPreview = null;
  let bestScore = -1;

  // 1) Deezer primary
  const dzQueries = [
    `${cleanTitle} ${year} soundtrack`.trim(),
    `${cleanTitle} bgm`.trim(),
  ];
  for (const q of dzQueries) {
    if (bestPreview && bestScore >= 4) break;
    try {
      const res = await fetchWithResilience(
        `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=10`,
        {},
        { timeoutMs: 4200, retries: 1 }
      );
      if (!res.ok) continue;
      const d = await res.json();
      for (const item of d.data || []) {
        const tt = item.title_short || item.title || '';
        const at = item.album?.title || '';
        if (!matchTrack(tt, at)) continue;
        const preview = typeof item.preview === 'string' && item.preview.startsWith('http') ? item.preview : null;
        const poster = item.album?.cover_big || item.album?.cover_medium || null;
        const sc = scoreTrack(tt, at) + (preview ? 2 : 0) + (poster ? 1 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          if (poster) bestPoster = poster;
          if (preview) bestPreview = preview;
        }
      }
    } catch (e) {
      logEvent('WARNING', 'movie_deezer_failed', { title: cleanTitle, err: e.message });
    }
  }

  // 2) iTunes fallback (great for Tamil/Indian OSTs missing on Deezer)
  if (!bestPreview || !bestPoster) {
    try {
      const itQ = `${cleanTitle} ${year} soundtrack`.trim();
      const res = await fetchWithResilience(
        `https://itunes.apple.com/search?term=${encodeURIComponent(itQ)}&entity=song&limit=10&country=IN`,
        {},
        { timeoutMs: 4200, retries: 1 }
      );
      if (res.ok) {
        const d = await res.json();
        for (const item of d.results || []) {
          const tt = item.trackName || '';
          const at = item.collectionName || '';
          if (!matchTrack(tt, at)) continue;
          const preview = typeof item.previewUrl === 'string' && item.previewUrl.startsWith('http') ? item.previewUrl : null;
          const poster = typeof item.artworkUrl100 === 'string'
            ? item.artworkUrl100.replace('100x100bb', '600x600bb')
            : null;
          const sc = scoreTrack(tt, at) + (preview ? 2 : 0) + (poster ? 1 : 0);
          if (sc > bestScore) {
            bestScore = sc;
            if (poster && !bestPoster) bestPoster = poster;
            if (preview && !bestPreview) bestPreview = preview;
          }
        }
      }
    } catch (e) {
      logEvent('WARNING', 'movie_itunes_failed', { title: cleanTitle, err: e.message });
    }
  }

  return { poster: isGoodThumb(bestPoster) ? bestPoster : null, preview: bestPreview };
}

async function resolveTileImages(q, cat = '', hint = '') {
  const norm = `${cat}|${hint.slice(0, 24).toLowerCase()}|${q.toLowerCase().trim()}`;
  const cached = imageCache.get(norm);
  if (cached && Date.now() - cached.ts < IMAGE_TTL_MS) {
    return { urls: cached.urls || [], preview: cached.preview || null };
  }

  return singleflight(`img:${norm}`, async () => {
    const again = imageCache.get(norm);
    if (again && Date.now() - again.ts < IMAGE_TTL_MS) {
      return { urls: again.urls || [], preview: again.preview || null };
    }

    let urls = [];
    let preview = null;
    if (cat === 'movie' || cat === 'movies') {
      const [media, wikiImg] = await Promise.all([
        fetchMovieMedia(q, hint),
        fetchSingleWikiThumb(q, 'movies', hint),
      ]);
      const chosen = media.poster || wikiImg;
      if (chosen) urls = [chosen];
      preview = media.preview || null;
    } else if (cat === 'celebs' && q.includes(' & ')) {
      const [a, b] = q.split(' & ').map((s) => s.trim());
      const [ia, ib] = await Promise.all([
        fetchSingleWikiThumb(a, 'celebs', ''),
        fetchSingleWikiThumb(b, 'celebs', ''),
      ]);
      urls = [ia, ib].filter(Boolean);
    } else {
      const one = await fetchSingleWikiThumb(q, cat, hint);
      if (one) urls = [one];
    }
    imageCache.set(norm, { ts: Date.now(), urls, preview });
    return { urls, preview };
  });
}

const videoCache = new Map(); // key -> { ts, videoUrl, title, thumb }

async function fetchMusicVideoPreview(trackTitle, artistHint = '') {
  if (!FLAGS.songVideoPreview) return { videoUrl: null, title: null, thumb: null, disabled: true };
  const qClean = String(trackTitle || '').trim();
  const aClean = String(artistHint || '').trim();
  if (!qClean) return { videoUrl: null, title: null, thumb: null };

  const norm = `${qClean.toLowerCase()}|${aClean.toLowerCase()}`;
  const cached = videoCache.get(norm);
  if (cached && Date.now() - cached.ts < IMAGE_TTL_MS) {
    return { videoUrl: cached.videoUrl, title: cached.title, thumb: cached.thumb };
  }

  return singleflight(`vid:${norm}`, async () => {
    const again = videoCache.get(norm);
    if (again && Date.now() - again.ts < IMAGE_TTL_MS) {
      return { videoUrl: again.videoUrl, title: again.title, thumb: again.thumb };
    }

    const tNorm = normalizeKey(qClean);
    const searchTerm = [qClean, aClean].filter(Boolean).join(' ');
    let out = { videoUrl: null, title: null, thumb: null };

    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&entity=musicVideo&limit=6&country=IN`;
      const res = await fetchWithResilience(url, {}, { timeoutMs: 4800, retries: 1 });
      if (res.ok) {
        const d = await res.json();
        const hits = (d.results || []).filter((x) => typeof x.previewUrl === 'string' && /^https:\/\//i.test(x.previewUrl));
        const exact = hits.find((x) => normalizeKey(x.trackName || '') === tNorm)
          || hits.find((x) => {
            const hn = normalizeKey(x.trackName || '');
            return tNorm.length >= 3 && (hn.includes(tNorm) || tNorm.includes(hn));
          });
        if (exact) {
          out = {
            videoUrl: exact.previewUrl,
            title: cleanText(exact.trackName || qClean, 52),
            thumb: typeof exact.artworkUrl100 === 'string' ? exact.artworkUrl100.replace('100x100bb', '600x600bb') : null,
          };
        }
      }
    } catch (e) {
      logEvent('WARNING', 'itunes_video_failed', { term: searchTerm, err: e.message });
    }

    videoCache.set(norm, { ts: Date.now(), ...out });
    return out;
  });
}

function pruneMemory() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      if (room.timeoutHandle) clearTimeout(room.timeoutHandle);
      if (room.botHandle) clearTimeout(room.botHandle);
      rooms.delete(code);
      deleteRoomFromFirestore(code);
      const set = sseClients.get(code);
      if (set) {
        for (const res of set) { try { res.end(); } catch {} }
        sseClients.delete(code);
      }
    }
  }
  const caches = [songCache, movieCache, scienceCache, cafeCache, celebCache, iplCache, metroCache];
  for (const c of caches) {
    for (const [k, v] of c.entries()) {
      if (now - v.ts > CACHE_TTL_MS * 4) c.delete(k); // keep stale entries up to 24h for stale-if-error
    }
  }
  for (const [k, v] of imageCache.entries()) {
    if (now - v.ts > IMAGE_TTL_MS) imageCache.delete(k);
  }
  for (const [k, v] of videoCache.entries()) {
    if (now - v.ts > IMAGE_TTL_MS) videoCache.delete(k);
  }
  if (imageCache.size > 1200) {
    const keys = Array.from(imageCache.keys()).slice(0, 300);
    for (const k of keys) imageCache.delete(k);
  }
  if (qidCache.size > 500) qidCache.clear();
}
setInterval(pruneMemory, 15 * 60 * 1000).unref();

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[crypto.randomInt(0, chars.length)];
  return rooms.has(out) ? makeCode() : out;
}

function makeToken() {
  return crypto.randomBytes(16).toString('hex');
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cleanText(val, maxLen = 60) {
  return String(val || '').trim().slice(0, maxLen);
}

function sanitizeAvatar(val, fallbackIdx = 0) {
  return AVATARS.includes(val) ? val : AVATARS[fallbackIdx % AVATARS.length];
}

function normalizeKey(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanTrackTitle(title) {
  return String(title || '')
    .replace(/\s*\(from\s+["']?[^)"']+["']?\)/gi, '')
    .replace(/\s*\[from\s+["']?[^\]"']+["']?\]/gi, '')
    .replace(/\s*-\s*(from|original|single|version|remix|instrumental|karaoke|lofi|slowed).*$/i, '')
    .replace(/\s*\((feat|ft|with|remix|instrumental|karaoke|acoustic|live|slowed|reverb|extended|radio|unplugged)[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function artistMatches(artistName, targetQuery) {
  const hay = normalizeKey(artistName);
  const tokens = String(targetQuery || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'feat'].includes(t));
  if (tokens.length === 0) return hay.includes(normalizeKey(targetQuery));
  return tokens.some((t) => hay.includes(t));
}

// --- Live Songs: Deezer primary, iTunes fallback ---
async function fetchArtistSongs(artistName, country = 'IN') {
  const key = `${country}:${artistName.toLowerCase()}`;
  const cached = songCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.songs;

  return singleflight(`songs:${key}`, async () => {
    const again = songCache.get(key);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.songs;

    const seen = new Set();
    const songs = [];

    function addSong(rawTitle, rawArtist, rawAlbum, rawPreview) {
      if (!rawTitle || !rawArtist) return;
      if (!artistMatches(rawArtist, artistName)) return;
      if (/\b(karaoke|instrumental|tribute|ringtone|dialogue|teaser|bgm)\b/i.test(rawTitle)) return;
      const cleanTitle = cleanTrackTitle(rawTitle);
      if (cleanTitle.length < 2 || cleanTitle.length > 52) return;
      const nk = normalizeKey(cleanTitle);
      if (!nk || seen.has(nk)) return;
      seen.add(nk);
      const album = cleanTrackTitle(rawAlbum || '').slice(0, 40);
      const preview = typeof rawPreview === 'string' && rawPreview.startsWith('http') ? rawPreview : null;
      songs.push({ text: cleanTitle, note: album || rawArtist.slice(0, 40), artist: rawArtist, preview, normKey: nk });
    }

    try {
      const dzUrl = `https://api.deezer.com/search?q=artist:${encodeURIComponent('"' + artistName + '"')}&limit=80`;
      const dzRes = await fetchWithResilience(dzUrl, {}, { timeoutMs: 6500, retries: 2 });
      if (dzRes.ok) {
        const dzData = await dzRes.json();
        for (const item of dzData.data || []) addSong(item.title_short || item.title, item.artist?.name, item.album?.title, item.preview);
      }
    } catch (e) {
      logEvent('WARNING', 'deezer_artist_failed', { artist: artistName, err: e.message });
    }

    if (songs.length < 10) {
      try {
        const dzUrl2 = `https://api.deezer.com/search?q=${encodeURIComponent(artistName)}&limit=80`;
        const dzRes2 = await fetchWithResilience(dzUrl2, {}, { timeoutMs: 6500, retries: 2 });
        if (dzRes2.ok) {
          const dzData2 = await dzRes2.json();
          for (const item of dzData2.data || []) addSong(item.title_short || item.title, item.artist?.name, item.album?.title, item.preview);
        }
      } catch (e) {
        logEvent('WARNING', 'deezer_search_failed', { artist: artistName, err: e.message });
      }
    }

    if (songs.length < 7) {
      try {
        const itUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=song&limit=80&country=${encodeURIComponent(country)}`;
        const itRes = await fetchWithResilience(itUrl, {}, { timeoutMs: 6500, retries: 2 });
        if (itRes.ok) {
          const itData = await itRes.json();
          for (const item of itData.results || []) addSong(item.trackName, item.artistName, item.collectionName, item.previewUrl);
        }
      } catch (e) {
        logEvent('WARNING', 'itunes_search_failed', { artist: artistName, err: e.message });
      }
    }

    if (songs.length > 0) {
      songCache.set(key, { ts: Date.now(), songs });
      return songs;
    }
    if (cached?.songs?.length) {
      logEvent('WARNING', 'stale_cache_served', { cache: 'song', key });
      return cached.songs;
    }
    return songs;
  });
}

// --- Live Movies: Wikidata SPARQL + wbsearchentities ---
async function resolveQid(name, knownQid = null) {
  if (knownQid) return knownQid;
  const lk = name.toLowerCase().trim();
  if (qidCache.has(lk)) return qidCache.get(lk);

  return singleflight(`qid:${lk}`, async () => {
    if (qidCache.has(lk)) return qidCache.get(lk);

    const searchTerms = [name];
    if (lk === 'suriya') searchTerms.unshift('Suriya actor');
    if (lk === 'vikram') searchTerms.unshift('Vikram Tamil actor');
    if (lk === 'karthi') searchTerms.unshift('Karthi actor');
    if (lk === 'ntr jr.' || lk === 'jr ntr') searchTerms.unshift('N. T. Rama Rao Jr.');
    if (lk === 's. shankar') searchTerms.unshift('S. Shankar director');

    for (const term of searchTerms) {
      const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(term)}&language=en&format=json&limit=5`;
      try {
        const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 5500, retries: 2 });
        if (!res.ok) continue;
        const data = await res.json();
        const hits = data.search || [];
        const best =
          hits.find((h) => /indian|tamil|telugu|malayalam|hindi|bollywood/i.test(h.description || '') && /actor|actress|director|filmmaker/i.test(h.description || '')) ||
          hits.find((h) => /actor|actress|director|filmmaker/i.test(h.description || '')) ||
          null;
        if (best && best.id) {
          qidCache.set(lk, best.id);
          return best.id;
        }
      } catch (e) {
        logEvent('WARNING', 'qid_resolve_failed', { term, err: e.message });
      }
    }
    return null;
  });
}

async function fetchPersonMovies(name, knownQid = null, prop = 'P161') {
  const cacheKey = `${prop}:${name.toLowerCase()}`;
  const cached = movieCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.movies;

  return singleflight(`movies:${cacheKey}`, async () => {
    const again = movieCache.get(cacheKey);
    if (again && Date.now() - again.ts < CACHE_TTL_MS) return again.movies;

    try {
      const qid = await resolveQid(name, knownQid);
      if (!qid) throw new Error(`Could not find "${name}" in the movie database.`);

      const sparql = `SELECT DISTINCT ?film ?filmLabel ?year WHERE {
        ?film wdt:P31 wd:Q11424; wdt:${prop} wd:${qid}.
        OPTIONAL { ?film wdt:P577 ?date. BIND(YEAR(?date) AS ?year) }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } ORDER BY DESC(?year) LIMIT 80`;

      const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
      const res = await fetchWithResilience(url, { headers: { 'User-Agent': UA } }, { timeoutMs: 8000, retries: 2 });
      if (!res.ok) throw new Error(`Movie lookup failed (${res.status})`);
      const data = await res.json();

      const seen = new Set();
      const movies = [];
      for (const b of data.results?.bindings || []) {
        const title = String(b.filmLabel?.value || '').trim();
        if (!title || /^Q\d+$/.test(title)) continue;
        if (title.length < 2 || title.length > 48) continue;
        if (/^(thalapathy|ak|sk|suriya|dhanush|vijay|ajith|kamal|kh|t|ssmb|ntr|rc|aa)\s*\d+$/i.test(title)) continue;
        const nk = normalizeKey(title);
        if (!nk || seen.has(nk)) continue;
        seen.add(nk);
        const year = b.year?.value ? String(b.year.value) : '';
        movies.push({ text: title, note: year ? `${year}` : 'Film', normKey: nk });
      }
      if (movies.length > 0) {
        movieCache.set(cacheKey, { ts: Date.now(), movies });
        return movies;
      }
      return cached?.movies || movies;
    } catch (e) {
      if (cached?.movies?.length) {
        logEvent('WARNING', 'stale_cache_served', { cache: 'movie', key: cacheKey, err: e.message });
        return cached.movies;
      }
      throw e;
    }
  });
}

async function buildLiveMoviePack({ groupKey, personName, usedKeys = new Set(), recentSubjects = [] }) {
  const gKey = MOVIE_GROUPS[groupKey] ? groupKey : 'tamil_actors';
  const group = MOVIE_GROUPS[gKey];

  let targetName = cleanText(personName, 48);
  let targetQid = null;

  if (!targetName || targetName === '__random__') {
    const excluded = new Set(recentSubjects.map((s) => s.toLowerCase()));
    const pool = group.people.filter((p) => !excluded.has(p.name.toLowerCase()));
    const list = pool.length ? pool : group.people;
    const chosen = list[crypto.randomInt(0, list.length)];
    targetName = chosen.name;
    targetQid = chosen.qid;
  } else {
    const known = group.people.find((p) => p.name.toLowerCase() === targetName.toLowerCase());
    if (known) targetQid = known.qid;
  }

  const targetMovies = await fetchPersonMovies(targetName, targetQid, group.prop);
  if (targetMovies.length < 12) throw new Error(`Not enough movies found for "${targetName}". Try another star!`);

  const fresh = targetMovies.filter((m) => !usedKeys.has(m.normKey));
  const topPool = (fresh.length >= 16 ? fresh : targetMovies).slice(0, 38);
  const pickedRight = shuffle(topPool).slice(0, 12);
  const rightKeys = new Set(pickedRight.map((m) => m.normKey));
  const allTargetKeys = new Set(targetMovies.map((m) => m.normKey));

  const rivals = shuffle(group.people.filter((p) => p.name.toLowerCase() !== targetName.toLowerCase())).slice(0, 4);
  const wrongCandidates = [];
  const wrongSeen = new Set([...rightKeys, ...allTargetKeys]);

  await Promise.all(
    rivals.map(async (r) => {
      try {
        const list = await fetchPersonMovies(r.name, r.qid, group.prop);
        for (const m of shuffle(list.slice(0, 28)).slice(0, 8)) {
          if (wrongSeen.has(m.normKey)) continue;
          wrongSeen.add(m.normKey);
          wrongCandidates.push({
            text: m.text,
            note: group.prop === 'P57' ? `Dir. ${r.name}` : `${r.name}${m.note && m.note !== 'Film' ? ' (' + m.note + ')' : ''}`,
            normKey: m.normKey,
          });
        }
      } catch {}
    })
  );

  if (wrongCandidates.length < 6) throw new Error('Could not gather enough decoy movies right now. Try again!');
  const freshWrong = wrongCandidates.filter((m) => !usedKeys.has(m.normKey));
  const pickedWrong = shuffle(freshWrong.length >= 6 ? freshWrong : wrongCandidates).slice(0, 6);
  const isDir = group.prop === 'P57';
  return {
    id: `movie:${gKey}:${targetName}`,
    category: 'movie',
    groupKey: gKey,
    subjectName: targetName,
    emoji: group.emoji,
    title: isDir ? `Directed by ${targetName}` : `Movies of ${targetName}`,
    prompt: isDir ? `Pick a movie directed by ${targetName}` : `Pick a movie starring ${targetName}`,
    correct: pickedRight.map((m) => ({ text: m.text, note: m.note, normKey: m.normKey })),
    wrong: pickedWrong,
  };
}

async function buildLiveSingerPack({ groupKey, artistName, usedKeys = new Set(), recentSubjects = [] }) {
  const gKey = SINGER_GROUPS[groupKey] ? groupKey : 'tamil_songs';
  const group = SINGER_GROUPS[gKey];

  let chosenArtist = cleanText(artistName, 48);
  if (!chosenArtist || chosenArtist === '__random__') {
    const excluded = new Set(recentSubjects.map((s) => s.toLowerCase()));
    const pool = group.artists.filter((a) => !excluded.has(a.toLowerCase()));
    const list = pool.length ? pool : group.artists;
    chosenArtist = list[crypto.randomInt(0, list.length)];
  }

  let targetSongs = await fetchArtistSongs(chosenArtist, group.country);
  if (targetSongs.length < 12 && group.country !== 'US') {
    const more = await fetchArtistSongs(chosenArtist, 'US');
    const seen = new Set(targetSongs.map((s) => s.normKey));
    for (const s of more) if (!seen.has(s.normKey)) { seen.add(s.normKey); targetSongs.push(s); }
  }
  if (targetSongs.length < 12) throw new Error(`Not enough songs found for "${chosenArtist}". Try another singer!`);

  const fresh = targetSongs.filter((s) => !usedKeys.has(s.normKey));
  const pickedRight = shuffle(fresh.length >= 12 ? fresh : targetSongs).slice(0, 12);
  const rightKeys = new Set(pickedRight.map((s) => s.normKey));

  const rivals = shuffle(
    group.artists.filter((a) => !artistMatches(a, chosenArtist) && a.toLowerCase() !== chosenArtist.toLowerCase())
  ).slice(0, 4);

  const wrongCandidates = [];
  const wrongSeen = new Set(rightKeys);

  await Promise.all(
    rivals.map(async (rival) => {
      try {
        const list = await fetchArtistSongs(rival, group.country);
        for (const s of shuffle(list).slice(0, 14)) {
          if (artistMatches(s.artist, chosenArtist)) continue;
          if (wrongSeen.has(s.normKey)) continue;
          wrongSeen.add(s.normKey);
          wrongCandidates.push({ text: s.text, note: `By ${rival}`, preview: s.preview || null, normKey: s.normKey });
        }
      } catch {}
    })
  );

  if (wrongCandidates.length < 6) throw new Error('Could not gather enough decoy songs right now. Try again!');
  const freshWrong = wrongCandidates.filter((s) => !usedKeys.has(s.normKey));
  const pickedWrong = shuffle(freshWrong.length >= 6 ? freshWrong : wrongCandidates).slice(0, 6);
  return {
    id: `song:${gKey}:${chosenArtist}`,
    category: 'song',
    groupKey: gKey,
    subjectName: chosenArtist,
    emoji: group.emoji,
    title: `Songs by ${chosenArtist}`,
    prompt: `Pick a song by ${chosenArtist}`,
    correct: pickedRight.map((s) => ({ text: s.text, note: s.note, preview: s.preview || null, normKey: s.normKey })),
    wrong: pickedWrong,
  };
}

function buildCustomPack(custom) {
  const title = cleanText(custom.title, 48) || 'Custom Challenge';
  const prompt = cleanText(custom.prompt, 80) || `Pick a right answer for ${title}`;
  const correctList = (Array.isArray(custom.correct) ? custom.correct : []).map((s) => cleanText(s, 56)).filter(Boolean);
  const wrongList = (Array.isArray(custom.wrong) ? custom.wrong : []).map((s) => cleanText(s, 56)).filter(Boolean);
  if (correctList.length < 7 || wrongList.length < 5) {
    throw new Error('Custom game needs at least 7 right answers and 5 wrong traps (up to 12 safe + 6 bombs).');
  }
  return {
    id: 'custom',
    category: 'custom',
    groupKey: 'custom',
    subjectName: null,
    emoji: '✨',
    title,
    prompt,
    correct: correctList.slice(0, 12).map((text) => ({ text, note: 'Safe!' })),
    wrong: wrongList.slice(0, 6).map((text) => ({ text, note: 'Bomb!' })),
  };
}

function buildOptionsFromPack(pack) {
  const raw = [
    ...pack.correct.slice(0, 12).map((item) => ({
      text: cleanText(item.text, 56),
      note: cleanText(item.note || '', 80),
      preview: item.preview || null,
      pos: typeof item.pos === 'number' ? item.pos : null,
      normKey: item.normKey || normalizeKey(item.text),
      correct: true,
    })),
    ...pack.wrong.slice(0, 6).map((item) => ({
      text: cleanText(item.text, 56),
      note: cleanText(item.note || 'Bomb!', 80),
      preview: item.preview || null,
      pos: typeof item.pos === 'number' ? item.pos : null,
      normKey: item.normKey || normalizeKey(item.text),
      correct: false,
    })),
  ];
  return shuffle(raw).map((item, idx) => ({ ...item, id: idx, pickedBy: null }));
}

function getAliveSlots(room) {
  return room.players.map((p, i) => (p && p.alive ? i : -1)).filter((i) => i !== -1);
}

function nextAliveSlot(room, currentSlot) {
  const len = room.players.length;
  for (let step = 1; step <= len; step++) {
    const idx = (currentSlot + step) % len;
    if (room.players[idx] && room.players[idx].alive) return idx;
  }
  return currentSlot;
}

function bumpVersion(room) {
  room.version = (room.version || 0) + 1;
  room.updatedAt = Date.now();
  persistRoom(room);
}

function performBotMove(room) {
  if (room.botHandle) { clearTimeout(room.botHandle); room.botHandle = null; }
  if (room.status !== 'playing') return { ok: true, skipped: true };
  const active = room.players[room.turn];
  if (!active || !active.isBot || !active.alive) return { ok: true, skipped: true };
  const unpicked = room.options.filter((o) => o.pickedBy === null);
  if (!unpicked.length) return { ok: true, skipped: true };
  const safePool = unpicked.filter((o) => o.correct);
  const bombPool = unpicked.filter((o) => !o.correct);
  // Bot always plays safe when a safe card exists so the human has to outlast it (no random bot self-KO)
  let pickOpt;
  if (safePool.length > 0) {
    pickOpt = safePool[crypto.randomInt(0, safePool.length)];
  } else if (bombPool.length > 0) {
    pickOpt = bombPool[crypto.randomInt(0, bombPool.length)];
  } else {
    pickOpt = unpicked[crypto.randomInt(0, unpicked.length)];
  }
  return applyPick(room, room.turn, pickOpt.id);
}

function scheduleBotMove(room) {
  if (room.botHandle) { clearTimeout(room.botHandle); room.botHandle = null; }
  if (room.status !== 'playing') return;
  const active = room.players[room.turn];
  if (!active || !active.isBot || !active.alive) return;

  const scheduledRound = room.round;
  const scheduledTurn = room.turn;
  const delayMs = 3000 + crypto.randomInt(0, 400);
  room.botHandle = setTimeout(() => {
    room.botHandle = null;
    if (room.status !== 'playing' || room.round !== scheduledRound || room.turn !== scheduledTurn) return;
    performBotMove(room);
  }, delayMs);
}

function applyPick(room, slot, optionId) {
  const option = room.options.find((o) => o.id === Number(optionId));
  if (!option || option.pickedBy !== null) return { error: 'Already picked.' };
  option.pickedBy = slot;
  const picker = room.players[slot];
  room.lastPick = { optionId: option.id, slot, result: option.correct ? 'right' : 'wrong', text: option.text, ts: Date.now() };

  if (!option.correct) {
    room.fatalOptionId = option.id;
    handleElimination(room, slot, `picked "${option.text}" — TRAP`);
  } else {
    picker.safePicks = (picker.safePicks || 0) + 1;
    const remaining = room.options.filter((o) => o.correct && o.pickedBy === null).length;
    if (remaining === 0) {
      room.status = 'finished';
      room.turnDeadline = null;
      if (room.timeoutHandle) { clearTimeout(room.timeoutHandle); room.timeoutHandle = null; }
      if (room.botHandle) { clearTimeout(room.botHandle); room.botHandle = null; }
      const survivors = getAliveSlots(room);
      room.winners = survivors;
      room.players.forEach((p, idx) => {
        if (survivors.includes(idx)) { p.wins += 1; p.streak = (p.streak || 0) + 1; }
        else { p.streak = 0; }
      });
      const winLines = [
        'All safe cards cleared! Absolute legends survived!',
        'Board wiped clean! Zero panic, pure aura.',
        'Survivors actually knew their stuff — respect!',
      ];
      room.lastEvent = winLines[crypto.randomInt(0, winLines.length)];
    } else {
      room.turn = nextAliveSlot(room, slot);
      const nextP = room.players[room.turn];
      const safeLines = [
        `${picker.avatar} ${picker.name} nailed "${option.text}" — too easy! Don't choke, ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} picked "${option.text}" — lucky guess? Prove it, ${nextP.avatar} ${nextP.name}!`,
        `${picker.avatar} ${picker.name} played "${option.text}" — big brain energy! Over to ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} survived "${option.text}"! Next victim: ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} calmly tapped "${option.text}" — no sweat! Your move, ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} flexed with "${option.text}"! Beat that, ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} dodged disaster on "${option.text}" — vibes intact! Go ${nextP.avatar} ${nextP.name}.`,
        `${picker.avatar} ${picker.name} cooked with "${option.text}"! Keep the streak alive, ${nextP.avatar} ${nextP.name}.`,
      ];
      room.lastEvent = safeLines[crypto.randomInt(0, safeLines.length)];
      scheduleTurnTimeout(room);
    }
    bumpVersion(room);
  }
  broadcast(room.code);
  return { ok: true };
}

function scheduleTurnTimeout(room) {
  if (room.timeoutHandle) { clearTimeout(room.timeoutHandle); room.timeoutHandle = null; }
  if (room.botHandle) { clearTimeout(room.botHandle); room.botHandle = null; }
  if (room.status !== 'playing' || !room.turnTimerSeconds) {
    room.turnDeadline = null;
    if (room.status === 'playing') scheduleBotMove(room);
    return;
  }
  const deadline = Date.now() + room.turnTimerSeconds * 1000;
  const scheduledRound = room.round;
  const scheduledTurn = room.turn;
  room.turnDeadline = deadline;
  room.timeoutHandle = setTimeout(() => {
    // Guard against stale timers firing after a pick, rematch, or round change
    if (
      room.status !== 'playing' ||
      room.round !== scheduledRound ||
      room.turn !== scheduledTurn ||
      room.turnDeadline !== deadline
    ) {
      return;
    }
    handleElimination(room, room.turn, 'ran out of time');
    broadcast(room.code);
  }, room.turnTimerSeconds * 1000 + 250);
  scheduleBotMove(room);
}

function roastElimination(player, reasonText) {
  if (/ran out of time/i.test(reasonText)) {
    const tLines = [
      `${player.avatar} ${player.name} froze like a statue`,
      `${player.avatar} ${player.name} overthought themselves right out`,
      `${player.avatar} ${player.name} fell asleep at the wheel`,
      `${player.avatar} ${player.name} — wifi or panic? Either way, OUT`,
    ];
    return tLines[crypto.randomInt(0, tLines.length)];
  }
  const bLines = [
    `${player.avatar} ${player.name} walked straight into a trap (${reasonText})`,
    `${player.avatar} ${player.name} cooked themselves — ${reasonText}`,
    `RIP ${player.avatar} ${player.name} — ${reasonText}`,
    `${player.avatar} ${player.name} looked so confident too... ${reasonText}`,
    `Ouch! ${player.avatar} ${player.name} blew it — ${reasonText}`,
  ];
  return bLines[crypto.randomInt(0, bLines.length)];
}

function handleElimination(room, slot, reasonText) {
  const player = room.players[slot];
  if (!player || !player.alive) return;
  player.alive = false;
  room.lastEliminated = slot;

  const roast = roastElimination(player, reasonText);
  const alive = getAliveSlots(room);
  if (alive.length <= 1) {
    room.status = 'finished';
    room.turnDeadline = null;
    if (room.timeoutHandle) { clearTimeout(room.timeoutHandle); room.timeoutHandle = null; }
    if (room.botHandle) { clearTimeout(room.botHandle); room.botHandle = null; }
    if (alive.length === 1) {
      const winnerSlot = alive[0];
      room.winners = [winnerSlot];
      room.players.forEach((p, idx) => {
        if (idx === winnerSlot) {
          p.wins += 1;
          p.streak = (p.streak || 0) + 1;
        } else {
          p.streak = 0;
        }
      });
      const wp = room.players[winnerSlot];
      const wTags = ['takes the crown!', 'wins with ice in their veins!', 'stayed unbothered and won!', 'owns this table!'];
      room.lastEvent = `${roast}! ${wp.avatar} ${wp.name} ${wTags[crypto.randomInt(0, wTags.length)]}`;
    } else {
      room.winners = [];
      room.players.forEach((p) => { p.streak = 0; });
      room.lastEvent = 'Round over!';
    }
  } else {
    room.turn = nextAliveSlot(room, slot);
    const nextP = room.players[room.turn];
    room.lastEvent = `${roast}! No pressure, ${nextP.avatar} ${nextP.name}.`;
    scheduleTurnTimeout(room);
  }
  bumpVersion(room);
}

function serializeRoom(room) {
  const isWaiting = room.status === 'waiting';
  const revealAll = room.status === 'finished';
  return {
    code: room.code,
    version: room.version || 1,
    serverNow: Date.now(),
    transitioning: Boolean(room.transitioning),
    transitionLabel: room.transitionLabel || null,
    category: room.pack.category,
    groupKey: room.pack.groupKey,
    subjectName: isWaiting ? null : room.pack.subjectName,
    emoji: room.pack.emoji || '🎉',
    // Hide the exact prompt & options while waiting so nobody gets a sneak peek!
    title: isWaiting ? `${room.pack.emoji} Round ready` : room.pack.title,
    prompt: isWaiting ? null : room.pack.prompt,
    localMode: Boolean(room.localMode),
    maxPlayers: MAX_PLAYERS,
    turnTimerSeconds: room.turnTimerSeconds || 0,
    turnDeadline: isWaiting ? null : room.turnDeadline,
    status: room.status,
    turn: room.turn,
    winners: room.winners || [],
    lastEliminated: room.lastEliminated,
    fatalOptionId: revealAll ? (room.fatalOptionId ?? null) : null,
    lastPick: room.lastPick || null,
    safeRemaining: isWaiting ? room.options.filter((o) => o.correct).length : room.options.filter((o) => o.correct && o.pickedBy === null).length,
    trapCount: room.options.filter((o) => !o.correct).length,
    round: room.round,
    players: room.players.map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      wins: p.wins,
      streak: p.streak || 0,
      safePicks: p.safePicks || 0,
      alive: p.alive,
      isBot: Boolean(p.isBot),
      connected: p.isBot ? true : p.connected !== false,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
    })),
    options: isWaiting
      ? []
      : room.options.map((o) =>
          o.pickedBy !== null || revealAll
            ? { id: o.id, text: o.text, pickedBy: o.pickedBy, result: o.correct ? 'right' : 'wrong', note: o.note, preview: o.preview || null, pos: typeof o.pos === 'number' ? o.pos : null }
            : { id: o.id, text: o.text, pickedBy: null, result: null }
        ),
    lastEvent: room.lastEvent,
    lastReaction: room.lastReaction || null,
  };
}

function broadcast(code) {
  const room = rooms.get(code);
  const clients = sseClients.get(code);
  if (!room || !clients) return;
  const snapshot = serializeRoom(room);
  const payload = `id: ${snapshot.version}\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of clients) {
    try { res.write(payload); } catch { clients.delete(res); }
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 32 * 1024) { reject(new Error('Body too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function recordUsed(room, options) {
  for (const o of options) if (o.normKey) room.usedKeys.add(o.normKey);
  if (room.pack.subjectName) {
    room.recentSubjects.push(room.pack.subjectName);
    if (room.recentSubjects.length > 8) room.recentSubjects.shift();
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/healthz') return sendJson(res, 200, { status: 'ok', app: 'puzzles' });

  if (pathname === '/api/image' && req.method === 'GET') {
    const q = cleanText(url.searchParams.get('q') || '', 80);
    const cat = cleanText(url.searchParams.get('cat') || '', 24).toLowerCase();
    const hint = cleanText(url.searchParams.get('hint') || '', 60);
    if (!q || q.length < 2) return sendJson(res, 200, { urls: [], preview: null });
    try {
      const media = await resolveTileImages(q, cat, hint);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      });
      return res.end(JSON.stringify({ urls: media.urls || [], preview: media.preview || null }));
    } catch {
      return sendJson(res, 200, { urls: [], preview: null });
    }
  }

  if (pathname === '/api/video' && req.method === 'GET') {
    if (!FLAGS.songVideoPreview) return sendJson(res, 200, { videoUrl: null, disabled: true });
    const q = cleanText(url.searchParams.get('q') || '', 80);
    const artist = cleanText(url.searchParams.get('artist') || '', 60);
    if (!q || q.length < 2) return sendJson(res, 200, { videoUrl: null });
    try {
      const vid = await fetchMusicVideoPreview(q, artist);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      });
      return res.end(JSON.stringify(vid));
    } catch {
      return sendJson(res, 200, { videoUrl: null });
    }
  }

  if (pathname === '/api/stats' && req.method === 'GET') {
    if (!statsLoaded) await loadGlobalStats();
    return sendJson(res, 200, getStatsSnapshot());
  }

  if (pathname === '/api/catalog' && req.method === 'GET') {
    return sendJson(res, 200, {
      flags: FLAGS,
      avatars: AVATARS,
      maxPlayers: MAX_PLAYERS,
      movies: Object.entries(MOVIE_GROUPS).map(([key, g]) => ({
        key, label: g.label, emoji: g.emoji, people: g.people.map((p) => p.name),
      })),
      songs: Object.entries(SINGER_GROUPS).map(([key, g]) => ({
        key, label: g.label, emoji: g.emoji, artists: g.artists,
      })),
      science: SCIENCE_DECKS.map((d) => ({ key: d.key, label: d.label, prompt: d.prompt })),
      cafes: CAFE_DECKS.map((d) => ({ key: d.key, label: d.label, prompt: d.prompt })),
      celebs: CELEB_DECKS.map((d) => ({ key: d.key, label: d.label, prompt: d.prompt })),
      ipl: IPL_TEAMS.map((t) => ({ key: t.key, label: t.label })),
      metro: METRO_LINES.map((l) => ({ key: l.key, label: l.label })),
      drinks: DRINK_DECKS.map((d) => ({ key: d.key, label: d.label, prompt: d.prompt })),
      alive: ALIVE_DECKS.map((d) => ({ key: d.key, label: d.label, prompt: d.prompt })),
    });
  }

  if (pathname === '/api/rooms' && req.method === 'POST') {
    let body;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const playerName = cleanText(body.playerName, 20) || 'Player 1';
    const hostAvatar = sanitizeAvatar(body.avatar, 0);
    const localMode = Boolean(body.localMode);
    const vsBot = Boolean(body.vsBot);
    const instantStart = localMode || vsBot;
    const turnTimerSeconds = [0, 15, 20, 30].includes(Number(body.turnTimerSeconds)) ? Number(body.turnTimerSeconds) : 20;

    let pack;
    try {
      if (body.category === 'custom') {
        pack = buildCustomPack(body.custom || {});
      } else if (body.category === 'alive') {
        pack = await buildLiveAlivePack({
          deckKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'drinks') {
        pack = await buildLiveDrinksPack({
          deckKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'ipl') {
        pack = await buildLiveIplPack({
          teamKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'metro') {
        pack = await buildLiveMetroPack({
          lineKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'celebs') {
        pack = await buildLiveCelebPack({
          deckKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'cafes') {
        pack = await buildLiveCafePack({
          deckKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'science') {
        pack = await buildLiveSciencePack({
          deckKey: body.subject === '__random__' ? null : body.subject,
        });
      } else if (body.category === 'movie') {
        pack = await buildLiveMoviePack({
          groupKey: body.groupKey,
          personName: body.subject === '__random__' ? '__random__' : body.subject,
        });
      } else {
        pack = await buildLiveSingerPack({
          groupKey: body.groupKey,
          artistName: body.subject === '__random__' ? '__random__' : body.subject,
        });
      }
    } catch (e) {
      return sendJson(res, 400, { error: e.message || 'Could not load live round right now.' });
    }

    const code = makeCode();
    const token = makeToken();
    const options = buildOptionsFromPack(pack);

    let players = [{ name: playerName, avatar: hostAvatar, token, wins: 0, streak: 0, safePicks: 0, alive: true, connected: true }];
    if (localMode) {
      const p2Name = cleanText(body.player2Name, 20) || 'Player 2';
      const p2Avatar = sanitizeAvatar(body.player2Avatar, 1);
      players.push({ name: p2Name, avatar: p2Avatar === hostAvatar ? AVATARS[1] : p2Avatar, token, wins: 0, streak: 0, safePicks: 0, alive: true, connected: true });
    } else if (vsBot) {
      const botAvatar = AVATARS.find((a) => a !== hostAvatar) || '🐘';
      players.push({ name: 'Kavi Bot', avatar: botAvatar, token: 'bot-' + makeToken(), isBot: true, wins: 0, streak: 0, safePicks: 0, alive: true, connected: true });
    }

    const room = {
      code,
      version: 1,
      transitioning: false,
      transitionLabel: null,
      pack,
      localMode,
      turnTimerSeconds,
      turnDeadline: null,
      timeoutHandle: null,
      botHandle: null,
      status: instantStart ? 'playing' : 'waiting',
      turn: 0,
      firstTurn: 0,
      winners: [],
      lastEliminated: null,
      fatalOptionId: null,
      lastPick: null,
      round: 1,
      players,
      options,
      usedKeys: new Set(),
      recentSubjects: [],
      lastEvent: localMode
        ? `Pass & Play! ${players[0].avatar} ${players[0].name} goes first.`
        : vsBot
        ? `Solo vs ${players[1].name}! ${players[0].name} goes first.`
        : `${hostAvatar} ${playerName} opened the table! Waiting for friends (up to 5)...`,
      lastReaction: null,
      updatedAt: Date.now(),
    };
    recordUsed(room, options);
    recordDeckPlay(pack, true);
    if (instantStart) scheduleTurnTimeout(room);
    rooms.set(code, room);
    persistRoom(room);
    return sendJson(res, 201, { code, slot: 0, playerToken: token, localMode, vsBot, room: serializeRoom(room) });
  }

  const roomMatch = pathname.match(/^\/api\/rooms\/([A-Z]{4,6})(?:\/(join|add-bot|bot-move|timeout|start|pick|rematch|react|leave|events))?$/i);
  if (roomMatch) {
    const code = roomMatch[1].toUpperCase();
    const action = roomMatch[2] || '';
    const room = await getRoomAsync(code);
    if (!room) return sendJson(res, 404, { error: 'Room not found or expired.' });

    if (action === 'bot-move' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (room.status !== 'playing') return sendJson(res, 200, { ok: true, room: serializeRoom(room) });
      if (body.expectedRound !== undefined && Number(body.expectedRound) !== room.round) {
        return sendJson(res, 200, { ok: true, stale: true, room: serializeRoom(room) });
      }
      if (body.expectedTurn !== undefined && Number(body.expectedTurn) !== room.turn) {
        return sendJson(res, 200, { ok: true, stale: true, room: serializeRoom(room) });
      }
      performBotMove(room);
      return sendJson(res, 200, { ok: true, room: serializeRoom(room) });
    }

    if (action === 'timeout' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (room.status !== 'playing' || !room.turnTimerSeconds || !room.turnDeadline) {
        return sendJson(res, 200, { ok: true, ignored: true, room: serializeRoom(room) });
      }
      if (body.expectedRound !== undefined && Number(body.expectedRound) !== room.round) {
        return sendJson(res, 200, { ok: true, stale: true, room: serializeRoom(room) });
      }
      if (body.expectedTurn !== undefined && Number(body.expectedTurn) !== room.turn) {
        return sendJson(res, 200, { ok: true, stale: true, room: serializeRoom(room) });
      }
      if (Date.now() < room.turnDeadline) {
        return sendJson(res, 200, { ok: true, early: true, remainingMs: room.turnDeadline - Date.now(), room: serializeRoom(room) });
      }
      if (room.timeoutHandle) { clearTimeout(room.timeoutHandle); room.timeoutHandle = null; }
      handleElimination(room, room.turn, 'ran out of time');
      broadcast(code);
      logEvent('INFO', 'turn_timeout_triggered', { code, round: room.round, turn: room.turn });
      return sendJson(res, 200, { ok: true, timedOut: true, room: serializeRoom(room) });
    }

    if (action === '' && req.method === 'GET') {
      const token = url.searchParams.get('token') || '';
      const mySlot = token ? room.players.findIndex((p) => p && p.token === token) : -1;
      return sendJson(res, 200, { room: serializeRoom(room), validSession: mySlot !== -1, mySlot });
    }

    if (action === 'events' && req.method === 'GET') {
      const token = url.searchParams.get('token') || '';
      const slot = token ? room.players.findIndex((p) => p && p.token === token) : -1;
      res._playerSlot = slot;

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      if (typeof res.flushHeaders === 'function') res.flushHeaders();
      let set = sseClients.get(code);
      if (!set) { set = new Set(); sseClients.set(code, set); }
      set.add(res);

      if (slot !== -1 && !room.localMode) {
        const p = room.players[slot];
        if (p._disconnectTimer) { clearTimeout(p._disconnectTimer); p._disconnectTimer = null; }
        const wasOffline = p.connected === false;
        p.connected = true;
        if (wasOffline) {
          room.lastEvent = `${p.avatar} ${p.name} reconnected.`;
          bumpVersion(room);
          broadcast(code);
        }
      }

      const rawLastId = req.headers['last-event-id'] || url.searchParams.get('lastEventId') || '';
      const lastSeenVersion = rawLastId !== '' ? Number.parseInt(String(rawLastId), 10) : NaN;
      const snapshot = serializeRoom(room);
      if (Number.isFinite(lastSeenVersion) && lastSeenVersion === snapshot.version) {
        res.write(`retry: 1500\n\nevent: hb\ndata: 1\n\n`);
      } else {
        res.write(`retry: 1500\n\nid: ${snapshot.version}\ndata: ${JSON.stringify(snapshot)}\n\n`);
      }
      const ping = setInterval(() => { try { res.write('event: hb\ndata: 1\n\n'); } catch {} }, 10000);
      req.on('close', () => {
        clearInterval(ping);
        const s = sseClients.get(code);
        if (s) s.delete(res);
        if (slot !== -1 && !room.localMode && room.players[slot] && !room.players[slot].isBot) {
          const stillOpen = s && Array.from(s).some((c) => c._playerSlot === slot);
          if (!stillOpen) {
            const p = room.players[slot];
            if (p._disconnectTimer) clearTimeout(p._disconnectTimer);
            p._disconnectTimer = setTimeout(() => {
              p._disconnectTimer = null;
              const liveSet = sseClients.get(code);
              const reconnected = liveSet && Array.from(liveSet).some((c) => c._playerSlot === slot);
              if (!reconnected && rooms.has(code)) {
                p.connected = false;
                room.lastEvent = `${p.avatar} ${p.name} left the table.`;
                bumpVersion(room);
                broadcast(code);
              }
            }, 3000);
          }
        }
      });
      return;
    }

    if (action === 'join' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (room.status !== 'waiting') return sendJson(res, 409, { error: 'This game has already started.' });
      if (room.players.length >= MAX_PLAYERS) return sendJson(res, 409, { error: `Room is full (max ${MAX_PLAYERS} players).` });
      const playerName = cleanText(body.playerName, 20) || `Player ${room.players.length + 1}`;
      const avatar = sanitizeAvatar(body.avatar, room.players.length);
      const token = makeToken();
      const slot = room.players.length;
      room.players.push({ name: playerName, avatar, token, wins: 0, streak: 0, safePicks: 0, alive: true, connected: true });
      room.lastEvent = `${avatar} ${playerName} joined the table! (${room.players.length}/${MAX_PLAYERS})`;
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { code, slot, playerToken: token, room: serializeRoom(room) });
    }

    if (action === 'add-bot' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (!room.players[0] || room.players[0].token !== body.playerToken) {
        return sendJson(res, 403, { error: 'Only the host can add a bot.' });
      }
      if (room.status !== 'waiting') return sendJson(res, 409, { error: 'Game already started.' });
      if (room.players.length >= MAX_PLAYERS) return sendJson(res, 409, { error: `Room is full (max ${MAX_PLAYERS} players).` });
      const botNames = ['Kavi Bot', 'Anbu Bot', 'Meera Bot', 'Karthik Bot'];
      const usedAvatars = new Set(room.players.map((p) => p.avatar));
      const botAvatar = AVATARS.find((a) => !usedAvatars.has(a)) || '🐘';
      const botCount = room.players.filter((p) => p.isBot).length;
      const botName = botNames[botCount % botNames.length];
      room.players.push({ name: botName, avatar: botAvatar, token: 'bot-' + makeToken(), isBot: true, wins: 0, streak: 0, safePicks: 0, alive: true, connected: true });
      room.lastEvent = `${botName} joined the table! (${room.players.length}/${MAX_PLAYERS})`;
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { room: serializeRoom(room) });
    }

    if (action === 'leave' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      const slot = room.players.findIndex((p) => p && p.token === body.playerToken);
      if (slot === -1) return sendJson(res, 200, { ok: true });
      const p = room.players[slot];
      if (p._disconnectTimer) { clearTimeout(p._disconnectTimer); p._disconnectTimer = null; }
      if (room.status === 'waiting' && slot > 0) {
        room.players.splice(slot, 1);
        room.lastEvent = `${p.avatar} ${p.name} left the lobby.`;
      } else {
        p.connected = false;
        room.lastEvent = `${p.avatar} ${p.name} left the table.`;
      }
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'start' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (!room.players[0] || room.players[0].token !== body.playerToken) {
        return sendJson(res, 403, { error: 'Only the host can start the game.' });
      }
      // Idempotent guard if host double-clicks Start
      if (room.status === 'playing') return sendJson(res, 200, { alreadyStarted: true, room: serializeRoom(room) });
      if (room.status !== 'waiting') return sendJson(res, 400, { error: 'Game already started.' });
      if (room.players.length < 2) {
        return sendJson(res, 400, { error: 'Need at least 2 players to start!' });
      }
      room.status = 'playing';
      room.turn = 0;
      room.firstTurn = 0;
      room.fatalOptionId = null;
      room.lastPick = null;
      room.players.forEach((p) => { p.alive = true; p.safePicks = 0; });
      const first = room.players[room.turn];
      room.lastEvent = `Game on! ${first.avatar} ${first.name} goes first.`;
      scheduleTurnTimeout(room);
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { room: serializeRoom(room) });
    }

    if (action === 'pick' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      if (room.status !== 'playing') return sendJson(res, 400, { error: 'Round is not active.' });
      if (body.expectedRound !== undefined && Number(body.expectedRound) !== room.round) {
        return sendJson(res, 200, { stale: true, room: serializeRoom(room) });
      }
      if (body.expectedTurn !== undefined && Number(body.expectedTurn) !== room.turn) {
        return sendJson(res, 400, { error: 'Turn already moved on!', room: serializeRoom(room) });
      }
      let slot;
      if (room.localMode) {
        if (!room.players[0] || room.players[0].token !== body.playerToken) {
          return sendJson(res, 403, { error: 'Not seated at this table.' });
        }
        slot = room.turn;
      } else {
        slot = room.players.findIndex((p) => p && p.token === body.playerToken);
        if (slot === -1) return sendJson(res, 403, { error: 'Not seated at this table.' });
        if (!room.players[slot].alive) return sendJson(res, 400, { error: 'You are out this round!' });
        if (slot !== room.turn) return sendJson(res, 400, { error: 'Wait for your turn!' });
      }
      const resPick = applyPick(room, slot, body.optionId);
      if (resPick.error) return sendJson(res, 400, { error: resPick.error, room: serializeRoom(room) });
      return sendJson(res, 200, { room: serializeRoom(room) });
    }

    if (action === 'react' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      const allowed = ['😂', '🔥', '😱', '👏', '💀', '💣', 'LOL', 'LMAO', 'HAHA', 'SUS', 'RIP', 'MASS', 'AYYO', 'BRO', 'GG'];
      const emoji = allowed.includes(body.emoji) ? body.emoji : null;
      if (!emoji) return sendJson(res, 400, { error: 'Invalid reaction.' });
      const slot = room.players.findIndex((p) => p && p.token === body.playerToken);
      if (slot === -1) return sendJson(res, 403, { error: 'Not seated at this table.' });
      const clientId = typeof body.clientId === 'string' && /^[a-z0-9_-]{6,40}$/i.test(body.clientId)
        ? body.clientId
        : (Date.now() + '-' + crypto.randomInt(1000, 9999));
      room.lastReaction = { id: clientId, emoji, from: room.players[slot].name, avatar: room.players[slot].avatar };
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'rematch' && req.method === 'POST') {
      let body;
      try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
      const slot = room.players.findIndex((p) => p && p.token === body.playerToken);
      if (slot === -1) return sendJson(res, 403, { error: 'Not seated at this table.' });
      if (room.players.length < 2) return sendJson(res, 400, { error: 'Need at least 2 players.' });

      // Atomic idempotency guard: if two players click Next at the same time (or stale click),
      // only the FIRST request deals the next round; the second sees the live transition/state.
      if (room.transitioning) {
        return sendJson(res, 200, { alreadyStarting: true, room: serializeRoom(room) });
      }
      if (body.expectedRound !== undefined && Number(body.expectedRound) !== room.round) {
        return sendJson(res, 200, { alreadyStarting: true, room: serializeRoom(room) });
      }
      if (room.status !== 'finished') {
        return sendJson(res, 200, { alreadyStarting: true, room: serializeRoom(room) });
      }

      const mode = body.mode || 'next';
      const targetCat = body.category && ['movie', 'song', 'science', 'cafes', 'celebs', 'ipl', 'metro', 'drinks', 'alive'].includes(body.category) ? body.category : room.pack.category;
      const targetGroup = body.groupKey || (targetCat === room.pack.category ? room.pack.groupKey : null);
      const caller = room.players[slot];

      room.transitioning = true;
      room.transitionLabel = `${caller.avatar} ${caller.name} is dealing round ${room.round + 1}...`;
      bumpVersion(room);
      broadcast(code);

      let nextPack;
      try {
        if (targetCat === 'alive') {
          const nextDeck = mode === 'same' && room.pack.category === 'alive' ? room.pack.subjectName : null;
          nextPack = await buildLiveAlivePack({ deckKey: nextDeck, usedKeys: room.usedKeys });
        } else if (targetCat === 'drinks') {
          const nextDeck = mode === 'same' && room.pack.category === 'drinks' ? room.pack.subjectName : null;
          nextPack = await buildLiveDrinksPack({ deckKey: nextDeck, usedKeys: room.usedKeys });
        } else if (targetCat === 'ipl') {
          const nextTeam = mode === 'same' && room.pack.category === 'ipl' ? room.pack.subjectName : null;
          nextPack = await buildLiveIplPack({ teamKey: nextTeam, usedKeys: room.usedKeys });
        } else if (targetCat === 'metro') {
          const nextLine = mode === 'same' && room.pack.category === 'metro' ? room.pack.subjectName : null;
          nextPack = await buildLiveMetroPack({ lineKey: nextLine, usedKeys: room.usedKeys });
        } else if (targetCat === 'celebs') {
          const nextDeck = mode === 'same' && room.pack.category === 'celebs' ? room.pack.subjectName : null;
          nextPack = await buildLiveCelebPack({ deckKey: nextDeck, usedKeys: room.usedKeys });
        } else if (targetCat === 'cafes') {
          const nextDeck = mode === 'same' && room.pack.category === 'cafes' ? room.pack.subjectName : null;
          nextPack = await buildLiveCafePack({ deckKey: nextDeck, usedKeys: room.usedKeys });
        } else if (targetCat === 'science') {
          const nextDeck = mode === 'same' && room.pack.category === 'science' ? room.pack.subjectName : null;
          nextPack = await buildLiveSciencePack({ deckKey: nextDeck, usedKeys: room.usedKeys });
        } else if (mode === 'same' && targetCat === room.pack.category && room.pack.subjectName) {
          nextPack = targetCat === 'movie'
            ? await buildLiveMoviePack({ groupKey: targetGroup || room.pack.groupKey, personName: room.pack.subjectName, usedKeys: room.usedKeys, recentSubjects: room.recentSubjects })
            : await buildLiveSingerPack({ groupKey: targetGroup || room.pack.groupKey, artistName: room.pack.subjectName, usedKeys: room.usedKeys, recentSubjects: room.recentSubjects });
        } else if (targetCat === 'movie') {
          nextPack = await buildLiveMoviePack({ groupKey: targetGroup || 'tamil_actors', personName: '__random__', usedKeys: room.usedKeys, recentSubjects: room.recentSubjects });
        } else {
          nextPack = await buildLiveSingerPack({ groupKey: targetGroup || 'tamil_songs', artistName: '__random__', usedKeys: room.usedKeys, recentSubjects: room.recentSubjects });
        }
      } catch (e) {
        room.transitioning = false;
        room.transitionLabel = null;
        bumpVersion(room);
        broadcast(code);
        return sendJson(res, 400, { error: e.message || 'Could not load next round.' });
      }

      room.pack = nextPack;
      recordDeckPlay(nextPack, false);
      room.transitioning = false;
      room.transitionLabel = null;
      room.firstTurn = (room.firstTurn + 1) % room.players.length;
      room.turn = room.firstTurn;
      room.status = 'playing';
      room.winners = [];
      room.lastEliminated = null;
      room.fatalOptionId = null;
      room.lastPick = null;
      room.round += 1;
      room.players.forEach((p) => { p.alive = true; p.safePicks = 0; });
      room.options = buildOptionsFromPack(room.pack);
      recordUsed(room, room.options);
      const first = room.players[room.turn];
      room.lastEvent = `Round ${room.round}: ${room.pack.title}! ${first.avatar} ${first.name} starts.`;
      scheduleTurnTimeout(room);
      bumpVersion(room);
      broadcast(code);
      return sendJson(res, 200, { room: serializeRoom(room) });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  if (pathname.startsWith('/avatars/') && req.method === 'GET') {
    const file = path.basename(pathname);
    if (/^[a-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(file)) {
      const fullPath = path.join(__dirname, 'public', 'avatars', file);
      if (fs.existsSync(fullPath)) {
        const ext = path.extname(file).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=604800' });
        fs.createReadStream(fullPath).pipe(res);
        return;
      }
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Avatar not found.');
    return;
  }

  if (pathname === '/' || pathname === '/index.html') {
    STATS.pageViews += 1;
    statsDirty = true;
    let html = indexHtml;
    if (GA_MEASUREMENT_ID || CF_ANALYTICS_TOKEN) {
      const tags = [];
      if (GA_MEASUREMENT_ID) {
        tags.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>`);
        tags.push(`<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');</script>`);
      }
      if (CF_ANALYTICS_TOKEN) {
        tags.push(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${CF_ANALYTICS_TOKEN}"}'></script>`);
      }
      html = html.replace('</head>', `${tags.join('\n')}\n</head>`);
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(html);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Table not found.');
});

setInterval(() => { flushGlobalStats(); }, 60 * 1000).unref();
const gracefulFlush = () => {
  flushGlobalStats().finally(() => process.exit(0));
};
process.once('SIGTERM', gracefulFlush);
process.once('SIGINT', gracefulFlush);

server.listen(PORT, HOST, () => {
  console.log(`puzzles table party (up to 8 players) ready at http://localhost:${PORT}`);
  loadGlobalStats().catch(() => {});
});

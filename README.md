# puzzles.cloud.run

Multiplayer **Category Rush** trivia elimination game (`18` cards per round: `12` safe + `6` traps, up to `5` players, 1-life elimination) powered by **100% live datasets**, live photo flashes, and **30s song/movie BGM previews**.

- **Live App:** https://puzzles.cloud.run
- **Repo:** https://github.com/kishore280/puzzles-cloud
- **Stack:** Zero-dependency Node.js (`>=20`, deployed on `nodejs24`) + vanilla HTML/CSS/JS + Google Cloud Run + free-tier Firestore (`puzzles-cloud-db`).

---

## Project Layout

```text
puzzles-app/
├── server.js          # HTTP API, SSE real-time stream, live dataset builders, Firestore sync, /api/image
├── public/
│   └── index.html     # Complete single-file UI (CSS + HTML + client JS)
├── package.json       # Node scripts / metadata
└── README.md          # This guide
```

---

## Live Datasets (Zero Hardcoded Question Lists)

Every deck fetches live data at runtime with `singleflight`, circuit breaker, retry/backoff, and stale-if-error caching (`24h` stale window) in `server.js`:

| Category | Source | Notes |
| --- | --- | --- |
| **Movies** | Wikidata SPARQL + Deezer/iTunes | Tamil actors/directors, Telugu/Malayalam, Bollywood, plus free-text search. Post-pick flashes poster + plays 30s OST/BGM preview. |
| **Songs** | Deezer (primary) + iTunes (fallback) | Tamil, Hindi, Global + free-text search. Preview URLs are **hidden pre-pick** (anti-cheat) and play 30s with fade-in/out post-pick. |
| **Science & Fun** | Wikidata SPARQL + PokéAPI | `muscle_or_dino` (TA98 `A04.*`), `bone_or_dino` (TA98 `A02.*`), `drug_or_pokemon`, `cheese_or_bread`. |
| **Chennai Cafes** | Geofabrik Postpass SQL (OSM) | 8 Chennai neighborhoods; traps are ≥ 4 km away; multi-branch chains excluded. |
| **Celeb Pairs** | Wikidata SPARQL | 12 real pairs vs 6 swapped fake pairs. Post-pick flashes **50/50 split actor photos**. |
| **IPL 2026** | Wikipedia `2026 <Team> season` | 2026 squads only (`CSK`, `MI`, `RCB`, `KKR`, `SRH`, `RR`), Wikidata fallback. |
| **Chennai Metro** | Wikidata (`Q1639576`) | Blue, Green, and Yellow lines (interchange stations excluded). |
| **Custom Deck** | User input | 7–12 safe + 5–6 traps. |

---

## Key Architecture & Gotchas (Read Before Editing!)

1. **Cloud Run CPU throttling:** Request-based CPU throttling pauses background `setTimeout` after an HTTP response ends. Both bot turns (`POST /api/rooms/:code/bot-move`, 3s human-like delay) and turn expirations (`POST /api/rooms/:code/timeout`) are **client-triggered idempotent endpoints** guarded by `expectedRound`, `expectedTurn`, and `turnDeadline`.
2. **Firestore persistence:** Rooms survive Cloud Run redeploys via `puzzles-cloud-db` (configured with `GCP_PROJECT` and `FIRESTORE_DB` env vars). Writes are coalesced per room via `fsWriteQueues` so older room versions never overwrite newer ones. On Google Cloud Starter Tier, Firestore requires a **named** DB with `--edition=enterprise --free-tier-limited`.
3. **Reserved path:** Google Cloud's frontend reserves `/healthz` (returns a Google 404). Test **`/api/catalog`** instead for health checks.
4. **Anti-cheat:** Never send song `preview` URLs or unpicked card answers before a card is picked or the round finishes.
5. **Editing `public/index.html` safely:** Never make parallel edits to `public/index.html` (it's a single large file). Always patch sequentially and verify all `getElementById(...)` references exist.
6. **Bot behavior:** `performBotMove` in `server.js` always selects a safe card when one is available (never self-eliminates randomly) and pauses **3 seconds** so it feels human.
7. **Live photo & BGM endpoint:** `GET /api/image?q=<text>&cat=<category>&hint=<note>` returns `{ urls: string[], preview: string|null }` cached in `imageCache` (`24h` TTL) with `Cache-Control: public, max-age=86400`.

---

## Local Development

```bash
# Run locally (in-memory mode works without Firestore credentials)
node server.js
# Open http://localhost:8080
```

Environment variables (optional locally, required on Cloud Run for persistence):

- `PORT` (default `8080`)
- `GCP_PROJECT` (Cloud Run: `chrome-girder-73x0l`)
- `FIRESTORE_DB` (Cloud Run: `puzzles-cloud-db`)

---

## Pre-Deploy Verification (Always Run This!)

```bash
# 1. Server syntax check
node --check server.js

# 2. Inline <script> syntax + verify every getElementById() exists in HTML
node -e "
const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach((s, i) => { new Function(s); console.log('script['+i+'] syntax OK'); });
const ids = new Set([...html.matchAll(/id=\"([^\"]+)\"/g)].map(m => m[1]));
const refs = [...new Set([...html.matchAll(/getElementById\(['\"]([^'\"]+)['\"]\)/g)].map(m => m[1]))];
const missing = refs.filter(r => !ids.has(r));
console.log('DOM IDs checked:', refs.length, 'missing:', missing.length ? missing : 'NONE');
if (missing.length) process.exit(1);
"
```

---

## Deploy to Google Cloud Run

```bash
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy puzzles-cloud \
  --project=chrome-girder-73x0l \
  --source . \
  --no-build \
  --base-image=nodejs24 \
  --run-upload \
  --region=asia-east1 \
  --allow-unauthenticated \
  --labels=managed-by=antigravity \
  --set-env-vars="GCP_PROJECT=chrome-girder-73x0l,FIRESTORE_DB=puzzles-cloud-db" \
  --max=1 \
  --no-cpu-boost \
  --quiet
```

> **Note for Starter Tier:** Keep `--max=1 --no-cpu-boost` and never run `gcloud services enable`.

---

## Post-Deploy Smoke Test

```bash
# Check catalog & live image/movie BGM endpoint
curl -s https://puzzles.cloud.run/api/catalog | jq 'keys'
curl -s "https://puzzles.cloud.run/api/image?cat=movies&q=Jailer&hint=2023" | jq .
curl -s "https://puzzles.cloud.run/api/image?cat=celebs&q=Suriya%20%26%20Jyothika" | jq .
```

You can also run a quick room lifecycle check against `https://puzzles.cloud.run`:
- `POST /api/rooms` (`201`, `18` options)
- `POST /api/rooms/:code/start` (`200`, `status: "playing"`)
- `POST /api/rooms/:code/timeout` before deadline returns `{ early: true }`
- `POST /api/rooms/:code/leave` (`200`)

---

## Git Workflow

```bash
git status
git add server.js public/index.html README.md
git commit -m "Describe your change clearly"
git push origin main
```

---

## For Future AI Agents

When modifying this repo:
1. Read this `README.md` and run `git log -n 5 --oneline` first.
2. Keep **all decks 100% live** (no hardcoded question lists).
3. Wrap any new external API call with `fetchWithResilience` + `singleflight` + stale-if-error + `logEvent('WARNING', ...)`.
4. Never send parallel edit calls to `public/index.html` or `server.js`.
5. Run the **Pre-Deploy Verification** script before every deploy and **Post-Deploy Smoke Test** after every deploy.
6. Commit cleanly to `main` and push to `origin`.

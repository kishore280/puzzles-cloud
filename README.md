# puzzles.cloud.run

Multiplayer Category Rush / Trivia Elimination game for 2 to 5 players (plus Pass & Play on one phone).

Live at **https://puzzles.cloud.run**

## Features
- **18 cards, 6 traps** — last player standing wins the round.
- **100% live datasets** (zero hardcoded question lists):
  - **Movies** (Wikidata SPARQL): Tamil Actors, Tamil Directors, Telugu & Malayalam, Bollywood Stars, plus free-text search.
  - **Songs** (Deezer primary, iTunes fallback): Tamil & South, Hindi & Bollywood, Global, plus free-text search and **smooth fade-in/out audio previews** when a song is picked.
  - **Science & Med** (Wikidata SPARQL + PokéAPI): Muscle or Dinosaur, Medicine or Pokémon, Bone or Dinosaur.
  - **Custom Deck**: Paste your own 7–12 safe answers and 5–6 bombs.
- **Multiplayer sync & polish**:
  - Up to 5 players with selectable avatars (including 🐘) and distinct per-player colors on both seats and picked cards.
  - Server-synced 20s turn clock with skew correction and smooth progress bar.
  - Versioned SSE updates, atomic rematch lock (safe when both players press Next at once), and instant leave/disconnect detection.
  - Fatal mistake spotlight on end-of-round reveal, plus full answers/reasons for all unpicked cards.
  - Quick Deck Switcher right after a round so your group stays in the same room.
  - Tactile button physics, optimistic click feedback, haptics, sound effects, and live emoji reactions.

## Run locally
```bash
node server.js
# Open http://localhost:8080
```
No external npm dependencies required — pure Node.js.

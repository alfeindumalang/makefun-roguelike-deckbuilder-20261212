# makefun-roguelike-deckbuilder-20261212

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alfeindumalang/makefun-roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alfeindumalang/makefun-roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Rimba Kartu — an original roguelike deckbuilder set in a Nusantara jungle. Lead the Pendekar Rimba across a branching room map (battles, elites, rest fires, events, a shop, and the Naga Rimba boss), build a deck of 16 original cards, and fight turn-based battles where every enemy shows its intent. Energy, draw and discard piles, gold, relics, card upgrades and seeded runs included — open http://localhost:8080 to play.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no downloaded assets: every sprite is drawn with canvas shapes and every sound is a WebAudio oscillator tone.

## How to play

- **Map:** click a glowing room to enter it — battle, elite, rest (heal or upgrade a card), event (pick one of two choices), shop (buy cards, remove one for 75 gold), boss
- **Combat:** click a card to play it on the selected enemy (click an enemy to change target) · number keys 1-9 play hand cards · Space or E ends the turn · M mutes sound
- **Energy:** 3 per turn, 5 cards drawn per turn · draw and discard piles are clickable to inspect them · click "Deck" in the top bar to view your whole deck
- **Enemies show their intent:** SERANG (damage), BLOK, KUAT (strength), RACUN / LEMAH / RENTAN (debuffs) — plan your blocks around it
- **Win:** defeat the Naga Rimba at the end of the map — **Lose:** your HP hits 0
- **After a fight:** pick 1 of 3 reward cards (elites also grant a relic) · rest sites heal 30% or upgrade a card · seeded runs: `?seed=N` fixes the map, draws and enemy rolls

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `serve.ts` — tiny static server for local play
- `game/index.html` — the page: one canvas, one module script, no external requests
- `game/src/config.js` — tuning numbers, palette, playfield size
- `game/src/random.js` — seeded RNG (mulberry32) and shuffle helpers
- `game/src/cards.js` — all 16 card definitions, starter deck, upgrades
- `game/src/enemies.js` — enemy definitions and intent patterns
- `game/src/map.js` — branching room map generation and encounters
- `game/src/state.js` — the run: hero, deck, gold, relics, events, shop
- `game/src/combat.js` — the turn-based combat engine (energy, draw, statuses)
- `game/src/flow.js` — run flow: entering rooms, rewards, rest, events, shop
- `game/src/autopilot.js` — greedy card player (drives screenshots and play-tests)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|reward|end`)
- `game/src/render.js` — canvas drawing for every screen
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/main.js` — boot, game loop, click and key handling
- `shots.json` — the four screenshot scenes and their seeds
- `screenshots/` — 1-map, 2-combat, 3-reward, 4-victory: real renders of the game in a browser

---

<sub>Entered on [make.fun](https://make.fun/?ref=41dv6w2c&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>

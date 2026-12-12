# Lantern Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gemarizkyu/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gemarizkyu/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Carry a lantern through three procedurally grown labyrinths — the Moss Steps,
the Drowned Arcade, and the Moonless Deep. Each depth hides three Moon Shards;
gather them all to unseal the Moon Gate, whose beacon marks the way out from
the very first step. The map inks itself in as you explore, the ledger counts
your time, steps, gems, and score against par, and mint-green wisps hunt you
by corridor distance — their touch snuffs a heart and sends you back to the
entrance.

![Mid-run in the Moss Steps](screenshots/2-play.jpg)

## How to play

- **Arrows / WASD** — walk the corridors (smooth, cell to cell)
- **Click a corridor** — path-walk there along the shortest route
- **P** pause · **R** restart the depth · **M** sound on/off · **H** help
- Collect gems for score, beat par for a time bonus, keep your three hearts lit

Every run grows a fresh labyrinth from a seed (`?seed=N` regrows the same one).
The game is plain static files with no network requests and no dependencies:
all art is drawn on a canvas and every sound is synthesised with WebAudio.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.
`main.ts` (Node 22+) hands the entry in: it copies `game/` and `screenshots/`
to the output directory and writes the judge's `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`.

## What's inside

- `game/src/maze.js` — backtracker generation with braided loops, BFS wayfinding
- `game/src/world.js` — keeper, wisps, shards, gate, clock, and step counter
- `game/src/render.js` — canvas art, lantern light, ledger panel, inked minimap
- `game/src/audio.js` — synthesised pad, chimes, and wisp warnings (no files)
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|play|deep|end`)

MIT licensed. Original idea, art, sounds, and names.

<sub>Entered on [make.fun](https://make.fun/r/yyra59b6)</sub>

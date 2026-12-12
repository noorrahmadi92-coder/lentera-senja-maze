# Lentera Senja — Labirin Bambu

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/noorrahmadi92-coder/lentera-senja-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/noorrahmadi92-coder/lentera-senja-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty **Make the best maze game**:
https://make.fun/bounty/best-maze-game-20261212-1200

New to make.fun? Join with my referral link: https://make.fun/r/ch0mnr4w

![Lentera Senja gameplay](screenshots/1-cover-lentera-senja.jpg)

## The game

You are the lantern keeper crossing a bamboo grove at dusk. The golden
**Dawn Gate** (Gerbang Fajar) is chained shut: gather **3 sun shards** hidden
in far dead ends to open it, while your lantern oil burns down and — from
level 3 — shadow sentries patrol the grove. Every run is timed and step-counted,
the map fills in as you walk, and wrong turns cost time and oil.

- 5 procedural levels (recursive backtracker + braided loops), growing from
  15×11 to 31×21, with a fresh-maze button and per-level seeds
- Fog of war: explored paths stay lit on the ground and on the minimap
- Lantern oil drains over time (sprinting drains it faster); oil flasks refill
  it, and an empty lantern narrows your vision instead of ending the run
- Shadow sentries patrol and chase; caught means back to the start, +15 seconds
- Star rating against par time, synthesized WebAudio sound, fireflies,
  footprint trails — no external assets, no network requests

## How to play

| Input | Action |
| --- | --- |
| `W A S D` / arrow keys | Walk |
| Click a cell | Auto-walk there (A* pathfinding); click again to cancel |
| `Shift` | Sprint (drains oil faster) |
| `R` | Restart level |
| `M` | Mute |

Tip: `game/index.html?demo=1&t=22&level=3` runs the built-in demo autopilot,
which plays the game by itself — that is how the screenshots were taken.

## Run it

Static files, no build step. Serve the `game/` folder with any static server:

```sh
python3 -m http.server --directory game
# open http://localhost:8000
```

For the make.fun hand-in, `main.ts` copies `game/` and `screenshots/` to the
output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page and HUD chrome
- `game/src/main.js` — game loop, input, rules, demo autopilot
- `game/src/maze-generator.js` — procedural maze, shard/oil/sentry placement
- `game/src/pathfinding.js` — A* for click-to-walk, sentries and the demo
- `game/src/player-controller.js` — smooth cell-to-cell movement
- `game/src/sentry-ai.js` — patrol and chase behaviour
- `game/src/renderer.js` — canvas painting: bamboo walls, fog, lantern glow
- `game/src/minimap.js` — the map that fills as you go
- `game/src/hud.js` — timer, steps, oil bar, toasts, win card
- `game/src/audio-synth.js` — WebAudio sound effects, no audio files
- `game/src/levels.js` — the five groves: size, sentries, oil, par
- `vendor/makefun-game.ts` — make.fun's dossier library (kit file)
- `screenshots/` — four renders of the game; the first is the cover

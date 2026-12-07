# soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/terravexa/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/terravexa/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Strikers League** — an original arcade soccer game: twelve fictional clubs with their own squads, exhibition matches, an 8-team knockout tournament, penalty shootouts and penalty practice. Played on a full pitch with weather (sun, rain, wind), player stamina, tactics (formations and mentality), a living crowd, commentary, and synthesised WebAudio sound — no external assets, no network requests.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` from any static server.

## Controls

- **Move** — WASD or Arrow keys (your controlled player wears a yellow ring)
- **Sprint** — hold Shift (drains stamina; rest to recover)
- **Pass** — X or K
- **Shoot** — hold SPACE to charge, release to strike; aim up/down with W/S
- **Switch player** — Tab (auto-switches to the nearest player when defending)
- **Pause** — P · **Mute** — M

## Modes

- **Exhibition** — one match against a rival club, with difficulty, half length, mentality and a fresh weather draw.
- **Tournament** — 8 clubs, single elimination: quarter-final, semi-final, final. Draws go to golden-goal extra time, then penalties.
- **Penalty Shootout** — best of five from the spot; aim with the mouse or arrows, hold SPACE for power, and dive as keeper with ← →.
- **Penalty Practice** — five kicks against the keeper to beat your best.

## How it is built

- `game/` — the playable game as static files (plain ES modules, no libraries, no build step)
- `game/src/config.js` — clubs, squads, formations, weather, difficulties
- `game/src/match.js` — the match engine: clock, goals, restarts, extra time, penalties
- `game/src/ai.js` — team AI: positioning, pressing, passing, shooting
- `game/src/physics.js` — ball and player physics, tackling, posts
- `game/src/render.js` — pitch, players, HUD, menus, effects
- `game/src/main.js` — screens, game loop and shot mode
- `game/src/audio.js` — synthesised sound effects (WebAudio)
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 3–4 real renders of the game

---

<sub>Entered on [make.fun](https://make.fun/?ref=njdtc32d&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

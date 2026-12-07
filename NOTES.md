# Pocket Strikers League — build notes

Entry for make.fun bounty `best-soccer-game-20261207-1600` ("Make the best soccer game", $100, 50 paid places, blind rounds, entries close 2026-12-08T16:00Z). Built in one session started after the 16:00Z opening (thinking_in_window gate).

## What it is

An original 2D arcade soccer game (no libraries, plain ES modules, no network requests, no external assets). All clubs, players and names are invented.

- **Modes**: Exhibition (1 match), Tournament (8 clubs, single elimination, golden-goal extra time, penalties), Penalty Shootout (best of 5), Penalty Practice (5 kicks).
- **Depth**: 12 clubs with distinct ratings/formations/styles, each with an 11-player squad (pace/shot/pass/stamina per player); 4 formations; 3 difficulties; 3 mentalities; half lengths 60/90/120s; weather (Sunny/Rain/Windy/Overcast) that changes ball physics; stamina system (sprint drains, rest recovers); goalkeeper saves; woodwork; throw-ins, corners, goal kicks; golden goal; shootouts; commentary feed; possession bar; local records (champions + results in localStorage); synthesised WebAudio (kick, whistle, cheer, goal jingle, crowd bed).
- **Controls**: WASD/arrows move, Shift sprint, X pass, hold SPACE to charge a shot (aim up/down), Tab switch, P pause, M mute. Mouse aims penalties and clicks menus.

## Files

- `game/src/config.js` — clubs, squads, formations, weather, difficulties
- `game/src/match.js` — match engine + penalty shootout
- `game/src/ai.js` — team AI + shared shoot/pass actions
- `game/src/physics.js` — ball/player physics, tackling, posts
- `game/src/render.js` — pitch, players, HUD, menus, effects
- `game/src/main.js` — screens, loop, shot mode
- `game/src/audio.js`, `input.js`, `random.js`, `storage.js`, `tournament.js`, `shots.js`
- `main.ts` — hand-in program (own code; copies game/ + screenshots/, writes dossier.json)
- `screenshots/` — 4 real headless-Chrome renders (1280×800 JPEG, 59–91 KB each)

## Test results

- Node headless sim (autopilot, seeded): 5 exhibition matches finished (scores 2-0, 0-0, 1-1, 0-0, 0-1; shots 6–16 per side; saves 4–15 per side) — balanced after fixing a trap-order bias that favoured team 0 and a too-strong penalty keeper. Determinism: same seed twice → identical score and step count. Knockout draws reach extra time/penalties; shootouts complete with realistic tallies (incl. sudden death). Tournament bracket advances QF → SF → Final correctly.
- Playwright headless Chrome: 4 screenshot scenes render; live click-through (title → modes → teams → options → kick-off) works; movement, sprint, pass and charged shot executed in a live match; pause/resume works; **0 console errors, 0 external requests** (65 requests, all localhost).
- `main.ts` run twice: dossier.json byte-identical (sha256 ff113465…), 537,206 B (< 1.5 MiB). game/ 17 files / 98 KB; no `http(s)://` references in game/.

## Repo

- https://github.com/terravexa/soccer-game-01 (public, created 2026-12-07 after opening; About + topics set per requirements template; README carries the 3 live make.fun badges + referral code njdtc32d).
- Local commit only — NOT pushed (parent pushes). No bundle/kit-check/submit done here (parent's steps).

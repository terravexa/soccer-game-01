# Pocket Strikers League v2 — build notes

Re-entry for make.fun bounty `best-soccer-game-20261207-1600` ("Make the best soccer game", $100, 50 paid places, blind rounds, entries close 2026-12-08T16:00Z). v1 "Pocket Strikers League" (entry 01a25233-9a4f-77dc-9aff-aa0421d94482) scored a 70.3% judge win rate, rank 284 of 9,305 in blind round 1 — outside the paid zone (top 50). v2 is built as a substantial content-depth expansion under Von's standing re-entry order (Force_Last: v2 replaces v1's standing, so it must be genuinely better).

## What v2 adds over v1

- **Career / Manager mode (new)**: a 20-club league, 19-round single round-robin with a live table, fixtures, gate receipts and prize money. Play each fixture live or simulate it; the other nine fixtures of the round are simulated from club ratings. Season-end awards (champion, Golden Boot, prize money), then a transfer window and the next season.
- **Player development (new)**: after every match players earn XP from goals, assists and results; at 100 XP a stat grows. At season end the young (≤23) grow and the old (≥32) fade; ages are tracked per player.
- **Transfers (new)**: an 8-player market each window (priced by overall rating and age), buy with club funds, sell your own players at 80% of value (squad stays ≥14).
- **20 clubs (was 12)**: 8 new clubs (Maple Town, Volcano Athletic, Juniper FC, Stormhaven United, Copperfield Rovers, Lakeside Athletic, Meadowlark FC, Granite City), each with its own stadium (name + capacity) shown on the scoreboard with live attendance.
- **16-player squads (was 11)**: 11 starters + 5 substitutes with ages (17–35). **Substitutions (new)**: pause with P, press 1–5 to bring on a sub for the most tired starter, max 3 per match.
- **Fouls and free kicks (new)**: mistimed tackles can be fouls — free kick from the spot, taken by the nearest player, with an on-screen prompt.
- **Corner routines (new)**: near post / far post / short, picked in Match Setup; the taker delivers a lofted cross to the chosen zone.
- **2 new formations (6 total)**: 3-4-3 and 4-2-3-1.
- **2 new weathers (6 total)**: Snow (slows the ball, falling flakes) and Fog (a veil thickening toward the far end).
- **Richer commentary (new module)**: varied goal/save/miss/tackle/foul/sub/corner lines, a pre-match preview naming the dangermen, half-time and full-time summaries, stadium and weather lines.
- **Per-player stats (new)**: goals, assists, shots and passes tracked per player; scorers list shows assists; the result screen names a Man of the Match.
- **Kept from v1, no regressions**: exhibition, 8-team tournament, penalty shootout, penalty practice, weather physics, stamina, keeper saves, woodwork, throw-ins/corners/goal-kicks, golden goal, commentary feed, possession bar, records, synthesised WebAudio.

## Files

- `game/src/config.js` — clubs, squads, stadiums, formations, weather, corner routines
- `game/src/career.js` — career league: fixtures, table, development, transfers
- `game/src/commentary.js` — varied, context-aware match commentary
- `game/src/match.js` — match engine: clock, goals, fouls, free kicks, corners, subs, extra time, penalties
- `game/src/ai.js` — team AI: positioning, pressing, passing, shooting
- `game/src/physics.js` — ball and player physics, tackling, posts
- `game/src/render.js` — pitch, players, HUD, menus, career screens, effects
- `game/src/main.js` — screens, game loop and shot mode
- `game/src/audio.js`, `input.js`, `random.js`, `storage.js`, `tournament.js`, `shots.js`
- `main.ts` — hand-in program (own code; copies game/ + screenshots/, writes dossier.json)
- `screenshots/` — 4 real headless-Chrome renders (1280×800 JPEG): menu, career hub, live match, goal

## Test results

- Node headless sim (autopilot, seeded): 5 exhibition matches finished (0-1, 0-0, 0-0, 1-0, 0-0; shots 3–17 per side; saves 3–17 per side); 33 fouls across the 5 matches. Determinism: same seed twice → identical score and step count. Substitutions work (incl. max-3 enforcement). Corner delivery reaches a teammate in the chosen zone. Free kick awarded and play resumes. Shootout completes (11 kicks, sudden death). Tournament QF → SF advances. Full career season simulated (19 rounds): every club P=19, table sorted, champion + Golden Boot awarded, 8-player market built, buy/sell work, next season resets cleanly; career season is deterministic across runs. Career squads (developed ratings) load into a live match and finish.
- Playwright headless Chrome: 4 screenshot scenes render; live click-through title → modes → career → club → hub → play fixture works; pause → substitute via key 1 works; exhibition options (incl. corner-routine cycle) → kick-off → movement, pass, charged shot work; full career loop in the browser (19× SIMULATE → season-end → transfer window → buy + sell → start next season) works; **0 console errors, 0 external requests** throughout.
- `main.ts` run twice: dossier.json byte-identical (sha256 e0d03e985d72a9bf5022d93052cf41fd621dbfa90276e7e6cb3dddea79b6be27), 608,254 B (< 1.5 MiB). game/ 15 files / 140 KB; no `http(s)://` references in game/; no symlinks.
- Test bug found and fixed during the run: the browser test built shot URLs with a doubled `shot=` prefix, which staged the title screen for every shot; the game itself was correct (verified by a direct probe). Screenshots were regenerated after the fix and visually checked.

## Repo

- https://github.com/terravexa/soccer-game-01 (public; About + topics set per requirements template; README carries the 3 live make.fun badges + referral code njdtc32d).
- Local commit only — NOT pushed (parent pushes). No bundle/kit-check/submit done here (parent's steps). No local grade exists for this bounty (server grades every entry).

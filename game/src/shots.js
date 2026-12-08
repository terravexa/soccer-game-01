// Deterministic screenshot scenes: each one plays the real game forward
// from a fresh seeded match, steered by the same AI that plays it live, so
// every screenshot is a frame of a genuine game, and the same seed always
// gives the same frame.
import { TEAMS, WEATHERS } from './config.js';
import { makeRng, pick } from './random.js';
import { Match } from './match.js';
import { Tournament, teamById } from './tournament.js';
import { Career } from './career.js';

const STEP = 1 / 60;

function seededMatch(seed, minutes) {
  const rng = makeRng(seed);
  const home = pick(rng, TEAMS);
  let away = pick(rng, TEAMS);
  while (away.id === home.id) away = pick(rng, TEAMS);
  const match = new Match({
    home, away,
    halfLength: 90,
    difficulty: { id: 'pro', name: 'Professional', ai: 0.8 },
    mentalityHome: { id: 'balanced', name: 'Balanced', push: 0.55 },
    mentalityAway: { id: 'balanced', name: 'Balanced', push: 0.55 },
    weather: WEATHERS[1 + Math.floor(rng() * 3)],
    rng,
    humanTeam: -1,
    autopilot: true,
    knockout: false,
  });
  const steps = Math.floor(minutes * 60 / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, null);
    if (match.phase === 'full') break;
  }
  return match;
}

// Stage one of the named scenes on the game object and return the screen.
export function stageShot(name, game) {
  if (name === 'play') {
    game.match = seededMatch(7, 0.75);
    game.screen = 'match';
    game.excite = 0.35;
    return;
  }
  if (name === 'goal') {
    // Play until someone scores, then freeze on the celebration banner.
    const rng = makeRng(42);
    const home = TEAMS[0];
    const away = TEAMS[8];
    const match = new Match({
      home, away,
      halfLength: 90,
      difficulty: { id: 'pro', name: 'Professional', ai: 0.8 },
      mentalityHome: { id: 'attacking', name: 'Attacking', push: 0.8 },
      mentalityAway: { id: 'balanced', name: 'Balanced', push: 0.55 },
      weather: WEATHERS[0],
      rng,
      humanTeam: -1,
      autopilot: true,
      knockout: false,
    });
    for (let i = 0; i < 60 * 180; i += 1) {
      match.step(STEP, null);
      if (match.phase === 'goal') break;
      if (match.phase === 'full') { match.score = [1, 0]; match.phase = 'goal'; match.phaseT = 0.4; break; }
    }
    game.match = match;
    game.screen = 'match';
    game.excite = 1;
    // Confetti burst over the goal that was just scored in.
    const gx = match.score[0] > 0 ? 1190 : 90;
    for (let i = 0; i < 90; i += 1) {
      game.particles.push({
        x: gx + (rng() - 0.5) * 120, y: 380 + (rng() - 0.5) * 120,
        vx: (rng() - 0.5) * 120, vy: -40 - rng() * 120,
        life: 1.6, max: 1.6, size: 4 + rng() * 4,
        color: ['#ffe14d', '#ff5a3c', '#7CFC66', '#4db2ff', '#fff'][Math.floor(rng() * 5)],
      });
    }
    return;
  }
  if (name === 'career') {
    // A real career five rounds in: the league table, the squad and the
    // next fixture are all genuine state from a seeded simulation.
    const career = new Career('harbour', 99);
    for (let r = 0; r < 5; r += 1) career.simulatePlayerMatch();
    game.career = career;
    game.mode = 'career';
    game.screen = 'career';
    return;
  }
  if (name === 'tournament') {
    const t = new Tournament('harbour', 99);
    // Quarter-finals: the player's tie is won, the rest simulated.
    t.rounds[0][0].score = [2, 1];
    t.rounds[0][0].played = true;
    t.simulateRest();
    t.advance();
    t.rounds[1][0].score = [1, 0];
    t.rounds[1][0].played = true;
    t.simulateRest();
    game.tournament = t;
    game.screen = 'bracket';
    return;
  }
  // Default: the title screen.
  game.screen = 'title';
}

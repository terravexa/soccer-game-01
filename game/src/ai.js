// Team AI: positioning, pressing, passing and shooting decisions, plus the
// shared shoot/pass actions the human player uses too.
import { PITCH, GOAL, FORMATIONS, PLAYER_R } from './config.js';
import { clamp, dist, angleTo, range } from './random.js';
import { goalMouthY, dribble } from './physics.js';

// Shoot toward the opponent goal. power 0..1; aimY picks the target height
// inside the mouth; error grows when the shooter is tired or weak.
export function shootBall(match, shooter, power, aimY, rng) {
  const ball = match.ball;
  const dir = shooter.team === 0 ? 1 : -1;
  const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const { top, bottom } = goalMouthY();
  const targetY = aimY !== undefined ? aimY : (top + bottom) / 2 + (rng() - 0.5) * (GOAL.w - 30);
  const err = (100 - shooter.shot) * 0.35 + (100 - shooter.stamina) * 0.25;
  const ty = clamp(targetY + (rng() - 0.5) * err * 2, top - 40, bottom + 40);
  const d = dist(shooter.x, shooter.y, gx, ty);
  const speed = 520 + power * 520;
  ball.owner = null;
  ball.vx = ((gx - shooter.x) / d) * speed;
  ball.vy = ((ty - shooter.y) / d) * speed;
  ball.z = 0;
  ball.vz = 40 + power * 160 + rng() * 40; // shots stay low enough to count
  ball.loose = 0.4;
  ball.lastTouch = shooter.team;
  match.stats[shooter.team].shots += 1;
  match.stat(shooter.name, shooter.team, 'shots');
  return { speed, targetY: ty };
}

// Pass to a teammate: the ball travels low and arrives at their feet.
export function passBall(match, passer, target, power) {
  const ball = match.ball;
  const d = dist(passer.x, passer.y, target.x, target.y);
  const speed = Math.min(620, Math.max(300, d * 2.1)) * (power || 1);
  ball.owner = null;
  ball.vx = ((target.x - passer.x) / d) * speed;
  ball.vy = ((target.y - passer.y) / d) * speed;
  ball.z = 0;
  ball.vz = 0;
  ball.loose = 0.25;
  ball.lastTouch = passer.team;
  ball.lastPasser = passer;
  match.stats[passer.team].passes += 1;
  match.stat(passer.name, passer.team, 'passes');
  return true;
}

// Pick the best pass target: forward progress, openness and distance.
export function bestPassTarget(match, passer) {
  const dir = passer.team === 0 ? 1 : -1;
  let best = null;
  let bestScore = -1e9;
  for (const mate of match.players) {
    if (mate.team !== passer.team || mate === passer || mate.idx >= 11) continue;
    const forward = (mate.x - passer.x) * dir;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d < 30 || d > 560) continue;
    let nearestFoe = 1e9;
    for (const foe of match.players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
    }
    const score = forward * 1.4 + Math.min(nearestFoe, 220) * 0.8 - d * 0.55;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// Where a player should stand when their team does not have the ball, or
// when they are off the ball: formation spot, shifted toward the ball and
// pushed up or back by the team's mentality.
export function formationSpot(match, p) {
  const form = FORMATIONS[match.teams[p.team].formation];
  const spot = form[p.idx - 1] || [0.5, 0.5];
  const dir = p.team === 0 ? 1 : -1;
  const push = match.mentalities[p.team].push;
  const ballX = (match.ball.x - PITCH.x) / PITCH.w; // 0..1
  // Base spot in each team's own orientation, then every player drifts
  // toward the ball's side; mentality pushes the line up or back.
  const base = dir === 1 ? spot[0] : 1 - spot[0];
  const sx = clamp(base + (ballX - 0.5) * 0.30 + (push - 0.5) * 0.22 * dir, 0.08, 0.92);
  const sy = clamp(spot[1] + (match.ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h * 0.34, 0.08, 0.92);
  return {
    x: PITCH.x + sx * PITCH.w,
    y: PITCH.y + sy * PITCH.h,
  };
}

function goalkeeperSpot(match, p) {
  const dir = p.team === 0 ? 1 : -1;
  const gx = dir === 1 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const { top, bottom } = goalMouthY();
  const y = clamp(match.ball.y, top - 46, bottom + 46);
  return { x: gx, y };
}

// One AI tick for a single outfield player.
function aiOutfield(match, p, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  const myBall = carrier && carrier.team === p.team;
  const dir = p.team === 0 ? 1 : -1;
  const diff = match.difficulty.ai;
  const rng = match.rng;

  if (carrier === p) {
    // I have the ball: drive at goal, pass under pressure, shoot in range.
    const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const goalD = dist(p.x, p.y, gx, PITCH.y + PITCH.h / 2);
    let nearestFoe = 1e9;
    let foe = null;
    for (const f of match.players) {
      if (f.team === p.team) continue;
      const d = dist(p.x, p.y, f.x, f.y);
      if (d < nearestFoe) { nearestFoe = d; foe = f; }
    }
    const shootRange = 300 * diff + p.shot * 0.6;
    if (goalD < shootRange && rng() < dt * (0.45 + diff * 0.45)) {
      shootBall(match, p, 0.55 + rng() * 0.45, undefined, rng);
      return;
    }
    if (nearestFoe < 70 && rng() < dt * 1.6) {
      const target = bestPassTarget(match, p);
      if (target) { passBall(match, p, target); return; }
    }
    // Dribble toward goal with a little weave to beat the press.
    const weave = Math.sin(match.time * 2.2 + p.idx) * 60;
    const tx = gx + dir * -30;
    const ty = clamp(PITCH.y + PITCH.h / 2 + weave, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    match.movePlayer(p, tx, ty, dt, nearestFoe < 120);
    return;
  }

  if (myBall) {
    // Teammate has it: get open, ahead of the ball.
    const spot = formationSpot(match, p);
    const ahead = clamp(spot.x + dir * 70, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    match.movePlayer(p, ahead, spot.y, dt, false);
    return;
  }

  if (!carrier) {
    // Loose ball: the closest two of my team chase it.
    const d = dist(p.x, p.y, ball.x, ball.y);
    const mates = match.players.filter((q) => q.team === p.team && q.idx !== 0 && q.idx < 11);
    const sorted = mates.slice().sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (sorted[0] === p || sorted[1] === p) {
      match.movePlayer(p, ball.x, ball.y, dt, d > 160);
    } else {
      const spot = formationSpot(match, p);
      match.movePlayer(p, spot.x, spot.y, dt, false);
    }
    return;
  }

  // Opponent has it: nearest presses, the rest hold shape.
  const d = dist(p.x, p.y, carrier.x, carrier.y);
  const mates = match.players.filter((q) => q.team === p.team && q.idx !== 0 && q.idx < 11);
  const sorted = mates.slice().sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  if (sorted[0] === p || (sorted[1] === p && d < 260)) {
    match.movePlayer(p, carrier.x, carrier.y, dt, true);
  } else {
    const spot = formationSpot(match, p);
    // Drop between the ball and our goal.
    const gx = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const bx = spot.x * 0.6 + carrier.x * 0.25 + gx * 0.15;
    match.movePlayer(p, bx, spot.y, dt, false);
  }
}

// Drive every AI-controlled player for one tick. The human's controlled
// player is skipped unless the match runs on autopilot (screenshots).
export function updateAI(match, dt) {
  for (const p of match.players) {
    if (p.idx >= 11) continue; // the bench watches from the touchline
    if (p === match.controlled && !match.autopilot) continue;
    if (p.idx === 0) {
      const spot = goalkeeperSpot(match, p);
      // The keeper rushes a slow loose ball near the box.
      const ball = match.ball;
      const nearBox = !ball.owner && Math.abs(ball.x - spot.x) < 220 && Math.abs(ball.y - spot.y) < 170;
      if (nearBox && Math.hypot(ball.vx, ball.vy) < 300) match.movePlayer(p, ball.x, ball.y, dt, true);
      else match.movePlayer(p, spot.x, spot.y, dt, false);
      continue;
    }
    aiOutfield(match, p, dt);
  }
}

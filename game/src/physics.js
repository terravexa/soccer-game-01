// Ball and player physics: movement, dribbling, tackling, posts and bounces.
// The pitch is a rectangle; goals sit on the left and right edges.
import { PITCH, GOAL, BALL_R, PLAYER_R } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, loose: 0 };
}

export function makePlayer(team, idx, def) {
  return {
    team, idx, name: def.name, number: def.number, pos: def.pos,
    pace: def.pace, shot: def.shot, pass: def.pass, staminaStat: def.stamina,
    age: def.age ?? 24, onPitch: idx < 11,
    x: 0, y: 0, vx: 0, vy: 0, stamina: 100, targetX: 0, targetY: 0,
    face: team === 0 ? 0 : Math.PI, slide: 0, flash: 0,
  };
}

// Speed in px/s for a player, scaled by pace, stamina and sprinting.
export function playerSpeed(p, sprinting) {
  const base = 118 + p.pace * 0.85;
  const tired = 0.72 + 0.28 * (p.stamina / 100);
  return base * tired * (sprinting ? 1.32 : 1);
}

export function goalMouthY() {
  return { top: PITCH.y + PITCH.h / 2 - GOAL.w / 2, bottom: PITCH.y + PITCH.h / 2 + GOAL.w / 2 };
}

// Move a player toward (tx, ty) at its speed; returns distance left.
export function moveToward(p, tx, ty, dt, sprinting) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) { p.vx = 0; p.vy = 0; return d; }
  const sp = playerSpeed(p, sprinting);
  const step = Math.min(d, sp * dt);
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.face = Math.atan2(dy, dx);
  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 14);
  else p.stamina = Math.min(100, p.stamina + dt * 5);
  return d - step;
}

export function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
  p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
}

// Keep players out of the goal nets (they may not walk through the goal).
export function clampOutOfGoal(p) {
  const { top, bottom } = goalMouthY();
  const cy = PITCH.y + PITCH.h / 2;
  if (p.y > top - 6 && p.y < bottom + 6) {
    if (p.x < PITCH.x + 10 && p.x > PITCH.x - GOAL.depth) p.x = PITCH.x + 10;
    if (p.x > PITCH.x + PITCH.w - 10 && p.x < PITCH.x + PITCH.w + GOAL.depth) p.x = PITCH.x + PITCH.w - 10;
  }
}

// Ball physics: friction from the weather, gravity for lifted balls, wind drift.
export function stepBall(ball, weather, dt) {
  if (ball.owner) return;
  ball.vx *= Math.pow(weather.friction, dt * 60);
  ball.vy *= Math.pow(weather.friction, dt * 60);
  ball.vx += weather.wind * dt * 0.12;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 900 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; ball.vx *= 0.7; ball.vy *= 0.7; }
  }
  ball.loose = Math.max(0, ball.loose - dt);
}

// Bounce off the posts and crossbar; returns 'post' when a post is hit.
export function bouncePosts(ball) {
  const { top, bottom } = goalMouthY();
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const gy of [top, bottom]) {
      const d = dist(ball.x, ball.y, gx, gy);
      if (d < BALL_R + 5 && ball.z < 46) {
        const nx = (ball.x - gx) / (d || 1);
        const ny = (ball.y - gy) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.75; ball.vy *= 0.75;
          ball.x = gx + nx * (BALL_R + 6);
          ball.y = gy + ny * (BALL_R + 6);
          return 'post';
        }
      }
    }
  }
  return null;
}

// Is the ball over the goal line inside the mouth and under the bar?
export function checkGoal(ball) {
  const { top, bottom } = goalMouthY();
  if (ball.y < top + 4 || ball.y > bottom - 4) return -1;
  if (ball.z > 42) return -1;
  if (ball.x < PITCH.x - 6) return 1; // left goal: team 1 scores (team 0 attacks right)
  if (ball.x > PITCH.x + PITCH.w + 6) return 0; // right goal: team 0 scores
  return -1;
}

// A player traps a loose ball when close and the ball is slow and low.
export function tryTrap(ball, p) {
  if (ball.owner || ball.z > 26) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) return false;
  if (dist(ball.x, ball.y, p.x, p.y) < PLAYER_R + BALL_R + 6) {
    ball.owner = p;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.lastTouch = p.team;
    return true;
  }
  return false;
}

// Dribble: the ball rides just ahead of its owner.
export function dribble(ball, p) {
  const bx = p.x + Math.cos(p.face) * (PLAYER_R + 6);
  const by = p.y + Math.sin(p.face) * (PLAYER_R + 6);
  ball.x = bx;
  ball.y = by;
  ball.z = 0;
}

// Tackle: a defender next to the carrier wins the ball with a chance that
// grows with the defender's pace and the carrier's fatigue. The chance is
// per second, scaled by dt, so the duel lasts a few seconds.
export function tryTackle(ball, carrier, tackler, rng, dt) {
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > PLAYER_R * 2 + 8) return false;
  const chance = 0.16 + (tackler.pace - carrier.pace) * 0.004 + (100 - carrier.stamina) * 0.002;
  if (rng() < chance * dt * 2.4) {
    ball.owner = tackler;
    ball.lastTouch = tackler.team;
    tackler.slide = 0.35;
    return true;
  }
  return false;
}

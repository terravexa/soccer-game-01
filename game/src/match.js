// Match engine: kickoff, clock, goals, restarts, extra time and penalties.
// Team 0 attacks the right-hand goal all match; team 1 attacks the left.
import { PITCH, GOAL, SQUADS, FORMATIONS, PLAYER_R, BALL_R } from './config.js';
import { clamp, dist, makeRng, pick } from './random.js';
import {
  makeBall, makePlayer, moveToward, clampToPitch, clampOutOfGoal,
  stepBall, bouncePosts, checkGoal, tryTrap, tryTackle, dribble, goalMouthY,
} from './physics.js';
import { updateAI, shootBall, passBall, bestPassTarget, formationSpot } from './ai.js';

export const PHASES = { PLAY: 'play', GOAL: 'goal', RESTART: 'restart', HALF: 'half', FULL: 'full', PENALTIES: 'penalties' };

export class Match {
  constructor(opts) {
    this.teams = [opts.home, opts.away];
    this.halfLength = opts.halfLength || 90;
    this.difficulty = opts.difficulty;
    this.mentalities = [opts.mentalityHome, opts.mentalityAway];
    this.weather = opts.weather;
    this.rng = opts.rng || makeRng((Math.random() * 1e9) | 0);
    this.humanTeam = opts.humanTeam ?? 0;
    this.autopilot = !!opts.autopilot;
    this.knockout = !!opts.knockout;
    this.onEvent = opts.onEvent || (() => {});
    this.time = 0; // seconds of play elapsed
    this.half = 1;
    this.extraTime = false;
    this.score = [0, 0];
    this.phase = PHASES.PLAY;
    this.phaseT = 0;
    this.scorers = [[], []];
    this.stats = [{ shots: 0, passes: 0, poss: 0 }, { shots: 0, passes: 0, poss: 0 }];
    this.events = [];
    this.shotPower = 0;
    this.shotCharging = false;
    this.shootout = null;
    this.winner = -1;
    this.players = [];
    for (let t = 0; t < 2; t += 1) {
      const squad = SQUADS[this.teams[t].id];
      for (let i = 0; i < 11; i += 1) this.players.push(makePlayer(t, i, squad[i]));
    }
    this.ball = makeBall();
    this.controlled = null;
    this.kickoff(0);
    this.log(`Kick-off! ${this.teams[0].name} vs ${this.teams[1].name} — ${this.weather.name}.`);
  }

  minute() {
    const base = this.extraTime ? 90 : (this.half - 1) * 45;
    const span = this.extraTime ? 30 : 45;
    const len = this.extraTime ? 30 : this.halfLength;
    return Math.min(90 + (this.extraTime ? 30 : 0), base + Math.floor((this.time / len) * span) + 1);
  }

  clockText() {
    const m = this.minute();
    const suffix = this.extraTime ? ' ET' : '';
    return `${m}'${suffix}`;
  }

  log(text) {
    this.events.unshift({ minute: this.minute(), text });
    if (this.events.length > 8) this.events.length = 8;
    this.onEvent(text);
  }

  placeFormation(kickoffTeam) {
    for (const p of this.players) {
      const dir = p.team === 0 ? 1 : -1;
      const form = FORMATIONS[this.teams[p.team].formation];
      let sx;
      let sy;
      if (p.idx === 0) {
        sx = 0.045;
        sy = 0.5;
      } else {
        const spot = form[p.idx - 1];
        sx = spot[0];
        sy = spot[1];
      }
      if (dir === -1) sx = 1 - sx;
      p.x = PITCH.x + sx * PITCH.w;
      p.y = PITCH.y + sy * PITCH.h;
      p.vx = 0; p.vy = 0;
      p.face = dir === 1 ? 0 : Math.PI;
    }
    // Kickoff: two forwards by the centre spot.
    const fw = this.players.filter((p) => p.team === kickoffTeam && p.idx >= 9);
    fw[0].x = PITCH.x + PITCH.w / 2 - 24;
    fw[0].y = PITCH.y + PITCH.h / 2;
    if (fw[1]) { fw[1].x = PITCH.x + PITCH.w / 2 + 24; fw[1].y = PITCH.y + PITCH.h / 2 + 26; }
    this.ball.x = PITCH.x + PITCH.w / 2;
    this.ball.y = PITCH.y + PITCH.h / 2;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.owner = fw[0];
    this.ball.lastTouch = kickoffTeam;
    this.controlled = this.humanTeam === kickoffTeam ? fw[0] : this.nearestToBall(this.humanTeam);
  }

  kickoff(team) {
    this.placeFormation(team);
    this.phase = PHASES.PLAY;
    this.phaseT = 0;
  }

  nearestToBall(team) {
    let best = null;
    let bd = 1e9;
    for (const p of this.players) {
      if (p.team !== team || p.idx === 0) continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  movePlayer(p, tx, ty, dt, sprint) {
    moveToward(p, tx, ty, dt, sprint);
    clampToPitch(p);
    clampOutOfGoal(p);
    if (p.flash > 0) p.flash -= dt;
    if (p.slide > 0) p.slide -= dt;
  }

  // Human input for one tick. Returns nothing; reads input.moveVector etc.
  humanControl(input, dt) {
    if (this.autopilot || this.humanTeam < 0 || !this.controlled) return;
    const p = this.controlled;
    const mv = input.moveVector();
    const sprint = input.down('ShiftLeft') || input.down('ShiftRight');
    if (mv.x !== 0 || mv.y !== 0) {
      p.face = Math.atan2(mv.y, mv.x);
      this.movePlayer(p, p.x + mv.x * 60, p.y + mv.y * 60, dt, sprint);
    } else {
      p.stamina = Math.min(100, p.stamina + dt * 6);
      p.vx = 0; p.vy = 0;
    }
    // Auto-switch when defending or the ball is loose.
    const carrier = this.ball.owner;
    if ((!carrier || carrier.team !== this.humanTeam) && input.hit('Tab')) {
      this.controlled = this.nearestToBall(this.humanTeam);
    }
    if (!carrier) {
      const near = this.nearestToBall(this.humanTeam);
      if (near && near !== this.controlled && dist(near.x, near.y, this.ball.x, this.ball.y) < dist(p.x, p.y, this.ball.x, this.ball.y) - 90) {
        this.controlled = near;
      }
    }
    // Shoot: hold Space to charge, release to strike. Aim up/down with W/S.
    if (this.ball.owner === p) {
      if (input.down('Space')) {
        this.shotCharging = true;
        this.shotPower = Math.min(1, this.shotPower + dt * 1.4);
      } else if (this.shotCharging) {
        this.shotCharging = false;
        const { top, bottom } = goalMouthY();
        const mid = (top + bottom) / 2;
        let aim = mid + (this.rng() - 0.5) * 40;
        if (mv.y < 0) aim = top + 26;
        if (mv.y > 0) aim = bottom - 26;
        shootBall(this, p, 0.25 + this.shotPower * 0.75, aim, this.rng);
        this.onEvent('shoot');
        this.shotPower = 0;
      }
      if (input.hit('KeyX') || input.hit('KeyK')) {
        const target = bestPassTarget(this, p);
        if (target) { passBall(this, p, target); this.onEvent('pass'); }
      }
    }
  }

  // One fixed step of the match.
  step(dt, input) {
    if (this.phase === PHASES.PENALTIES) {
      if (this.shootout) this.shootout.step(dt, input);
      return;
    }
    if (this.phase === PHASES.FULL) return;
    if (this.phase === PHASES.HALF) {
      this.phaseT += dt;
      if (this.phaseT > 2.5) {
        this.half = 2;
        this.kickoff(1);
        this.log('Second half underway.');
      }
      return;
    }
    if (this.phase === PHASES.GOAL || this.phase === PHASES.RESTART) {
      this.phaseT += dt;
      if (this.phaseT > (this.phase === PHASES.GOAL ? 2.6 : 0.9)) {
        if (this.phase === PHASES.GOAL) {
          // Golden goal: a goal in extra time ends the match at once.
          if (this.extraTime) { this.finish(1 - this.conceded); return; }
          this.kickoff(this.conceded);
        } else this.phase = PHASES.PLAY;
      }
      // Let the ball settle during celebrations.
      stepBall(this.ball, this.weather, dt);
      return;
    }

    this.time += dt;
    if (this.ball.owner) this.stats[this.ball.owner.team].poss += dt;
    else this.stats[this.ball.lastTouch ?? 0].poss += dt * 0.5;

    this.humanControl(input, dt);
    updateAI(this, dt);

    // Dribbling and trapping.
    const ball = this.ball;
    if (ball.owner) {
      dribble(ball, ball.owner);
      // Opponents try to win it back.
      for (const foe of this.players) {
        if (foe.team === ball.owner.team) continue;
        if (tryTackle(ball, ball.owner, foe, this.rng, dt)) {
          if (this.time - (this.lastTackleLog || -99) > 4) {
            this.log(`${foe.name} wins it back for ${this.teams[foe.team].name}.`);
            this.lastTackleLog = this.time;
          }
          if (foe.team === this.humanTeam) this.controlled = foe;
          break;
        }
      }
    } else {
      stepBall(ball, this.weather, dt);
      const hit = bouncePosts(ball);
      if (hit === 'post') { this.log('Off the woodwork!'); this.onEvent('post'); }
      // Goalkeeper save: a fast ball heading for the goal is parried when
      // the keeper gets a glove to it.
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 300 && ball.z < 40) {
        for (const gk of this.players.filter((p) => p.idx === 0)) {
          const goalX = gk.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
          const toward = gk.team === 0 ? ball.vx < -40 : ball.vx > 40;
          if (!toward) continue;
          const tHit = (goalX - ball.x) / (ball.vx || 1);
          if (tHit < 0 || tHit > 0.6) continue;
          const yAt = ball.y + ball.vy * tHit;
          const cy = PITCH.y + PITCH.h / 2;
          if (Math.abs(yAt - cy) > GOAL.w / 2 + 40) continue;
          if (dist(ball.x, ball.y, gk.x, gk.y) < 58) {
            const saveCh = 0.58 + (gk.pace - 70) * 0.002;
            if (this.rng() < saveCh) {
              ball.vx = -ball.vx * 0.42 + (this.rng() - 0.5) * 120;
              ball.vy = (this.rng() - 0.5) * 420;
              ball.vz = 130;
              ball.loose = 0.5;
              ball.lastTouch = gk.team;
              this.stats[gk.team].saves = (this.stats[gk.team].saves || 0) + 1;
              this.log(`Saved! ${gk.name} parries it away.`);
              this.onEvent('save');
              break;
            }
          }
        }
      }
      // Loose ball: the nearest player in range traps it (nearest first,
      // so neither team wins every 50/50 by array order).
      let trapper = null;
      let trapD = 1e9;
      for (const p of this.players) {
        if (ball.z > 26) break;
        const d = dist(ball.x, ball.y, p.x, p.y);
        if (d < PLAYER_R + BALL_R + 6 && d < trapD) { trapD = d; trapper = p; }
      }
      if (trapper && tryTrap(ball, trapper)) {
        if (trapper.team === this.humanTeam && !this.autopilot) this.controlled = trapper;
      }
    }

    // Goals.
    const scored = checkGoal(ball);
    if (scored >= 0) {
      const scorerTeam = scored;
      const scorer = ball.lastTouch === scorerTeam
        ? this.players.find((p) => p.team === scorerTeam && p.idx >= 9) || this.nearestToBall(scorerTeam)
        : this.nearestToBall(scorerTeam);
      this.score[scorerTeam] += 1;
      this.scorers[scorerTeam].push({ name: scorer ? scorer.name : 'Unknown', minute: this.minute() });
      this.conceded = 1 - scorerTeam;
      this.phase = PHASES.GOAL;
      this.phaseT = 0;
      this.log(`GOAL! ${this.teams[scorerTeam].name} ${this.score[0]}-${this.score[1]} — ${scorer ? scorer.name : ''} (${this.minute()}')`);
      this.onEvent('goal');
      return;
    }

    // Out of bounds.
    if (!ball.owner) {
      const outTop = ball.y < PITCH.y - 4;
      const outBottom = ball.y > PITCH.y + PITCH.h + 4;
      const outLeft = ball.x < PITCH.x - 4;
      const outRight = ball.x > PITCH.x + PITCH.w + 4;
      if (outTop || outBottom || outLeft || outRight) {
        this.restart(ball, outTop, outBottom, outLeft, outRight);
      }
    }

    // Clock: half time, full time, extra time, penalties.
    const halfEnd = this.extraTime ? 30 : this.halfLength;
    if (this.time >= halfEnd) {
      if (!this.extraTime && this.half === 1) {
        this.phase = PHASES.HALF;
        this.phaseT = 0;
        this.time = 0;
        this.log(`Half-time: ${this.teams[0].short} ${this.score[0]}-${this.score[1]} ${this.teams[1].short}.`);
        this.onEvent('whistle');
      } else if (!this.extraTime && this.half === 2) {
        this.endRegulation();
      } else if (this.extraTime) {
        this.endExtraTime();
      }
    }
  }

  restart(ball, outTop, outBottom, outLeft, outRight) {
    const attacking = ball.lastTouch ?? 0;
    const defending = 1 - attacking;
    let taker;
    if (outTop || outBottom) {
      // Throw-in for the team that did not touch it last.
      const team = defending;
      ball.x = clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      ball.y = outTop ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
      taker = this.players.filter((p) => p.team === team).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
      this.log(`Throw-in, ${this.teams[team].name}.`);
    } else if ((outLeft && attacking === 1) || (outRight && attacking === 0)) {
      // Attacker put it behind: goal kick.
      const team = defending;
      taker = this.players.find((p) => p.team === team && p.idx === 0);
      ball.x = team === 0 ? PITCH.x + 90 : PITCH.x + PITCH.w - 90;
      ball.y = PITCH.y + PITCH.h / 2;
      this.log(`Goal kick, ${this.teams[team].name}.`);
    } else {
      // Defender put it behind: corner.
      const team = attacking;
      const cx = outLeft ? PITCH.x + 24 : PITCH.x + PITCH.w - 24;
      const cy = ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 24 : PITCH.y + PITCH.h - 24;
      ball.x = cx; ball.y = cy;
      taker = this.players.filter((p) => p.team === team && p.idx >= 5).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
      this.log(`Corner for ${this.teams[team].name}!`);
    }
    taker.x = ball.x;
    taker.y = ball.y;
    ball.owner = taker;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    if (taker.team === this.humanTeam && !this.autopilot) this.controlled = taker;
    this.phase = PHASES.RESTART;
    this.phaseT = 0;
  }

  endRegulation() {
    if (this.score[0] !== this.score[1]) {
      this.finish(this.score[0] > this.score[1] ? 0 : 1);
    } else if (this.knockout) {
      this.extraTime = true;
      this.time = 0;
      this.kickoff(0);
      this.log('Level after 90 minutes — golden-goal extra time!');
      this.onEvent('whistle');
    } else {
      this.finish(-1); // draw
    }
  }

  endExtraTime() {
    if (this.score[0] !== this.score[1]) {
      this.finish(this.score[0] > this.score[1] ? 0 : 1);
    } else {
      this.startShootout();
    }
  }

  // A goal in extra time ends it at once (golden goal).
  finish(winner) {
    this.winner = winner;
    this.phase = PHASES.FULL;
    if (winner >= 0) this.log(`Full-time: ${this.teams[winner].name} win ${this.score[0]}-${this.score[1]}!`);
    else this.log(`Full-time: honours even, ${this.score[0]}-${this.score[1]}.`);
    this.onEvent('fulltime');
  }

  startShootout() {
    this.phase = PHASES.PENALTIES;
    this.shootout = new PenaltyShootout(this);
    this.log('Nothing separates them — penalties!');
    this.onEvent('whistle');
  }
}

// Penalty shootout: 5 kicks each, then sudden death. The human aims with
// the mouse (or arrow keys) and holds Space for power; as keeper they pick
// a dive side with Left/Right before the AI kicks.
export class PenaltyShootout {
  constructor(match) {
    this.match = match;
    this.kicks = []; // {team, scored}
    this.round = 0;
    this.turn = 0; // team taking the current kick
    this.state = 'aim'; // aim | flight | result
    this.stateT = 0;
    this.aim = { x: 0.5, y: 0.55 };
    this.power = 0;
    this.charging = false;
    this.kicker = null;
    this.keeper = null;
    this.outcome = null;
    this.ballFrom = { x: 0, y: 0 };
    this.ballTo = { x: 0, y: 0 };
    this.gkTo = { x: 0, y: 0 };
    this.diveSide = 0;
    this.setupKick();
  }

  get done() {
    return this.state === 'done';
  }

  get winner() {
    const s0 = this.kicks.filter((k) => k.team === 0 && k.scored).length;
    const s1 = this.kicks.filter((k) => k.team === 1 && k.scored).length;
    if (this.kicks.length >= 10) {
      if (s0 !== s1) return s0 > s1 ? 0 : 1;
    }
    // Early decision inside the first five rounds.
    const r0 = this.kicks.filter((k) => k.team === 0).length;
    const r1 = this.kicks.filter((k) => k.team === 1).length;
    if (r0 >= 3 && r1 >= 3) {
      const rem0 = 5 - r0;
      const rem1 = 5 - r1;
      if (s0 > s1 + rem1) return 0;
      if (s1 > s0 + rem0) return 1;
    }
    return -1;
  }

  setupKick() {
    const m = this.match;
    const team = this.turn;
    const squad = SQUADS[m.teams[team].id];
    const order = [9, 10, 6, 7, 5, 8, 4, 3, 2, 1, 0];
    const kickNo = this.kicks.filter((k) => k.team === team).length;
    const idx = order[Math.min(kickNo, 10)];
    this.kicker = m.players.find((p) => p.team === team && p.idx === idx);
    this.keeper = m.players.find((p) => p.team === 1 - team && p.idx === 0);
    // Place kicker at the spot, keeper on the line, everyone else watches.
    const dir = team === 0 ? 1 : -1;
    const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const spotX = gx - dir * 190;
    this.kicker.x = spotX;
    this.kicker.y = PITCH.y + PITCH.h / 2;
    this.kicker.face = dir === 1 ? 0 : Math.PI;
    this.keeper.x = gx + (dir === 1 ? -30 : 30);
    this.keeper.y = PITCH.y + PITCH.h / 2;
    m.ball.x = spotX + dir * 22;
    m.ball.y = PITCH.y + PITCH.h / 2;
    m.ball.vx = 0; m.ball.vy = 0; m.ball.z = 0; m.ball.vz = 0;
    m.ball.owner = null;
    this.aim = { x: 0.5, y: 0.55 };
    this.power = 0;
    this.charging = false;
    this.diveSide = 0;
    this.state = 'aim';
    this.stateT = 0;
    this.humanKicking = team === m.humanTeam && !m.autopilot;
    this.humanKeeping = !this.humanKicking && m.humanTeam === 1 - team && !m.autopilot;
  }

  aiAim(rng) {
    // AI picks a corner; better shooters pick tighter corners.
    const side = rng() < 0.5 ? 0.08 : 0.92;
    return { x: side + (rng() - 0.5) * 0.1, y: 0.25 + rng() * 0.45 };
  }

  takeKick(aim, power, diveSide) {
    const m = this.match;
    const rng = m.rng;
    const { top, bottom } = goalMouthY();
    const dir = this.turn === 0 ? 1 : -1;
    const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    // Over-hit power sends it over the bar or wide.
    const miss = power > 0.92 ? rng() < 0.45 : power > 0.8 ? rng() < 0.12 : false;
    const tx = gx + (dir === 1 ? -6 : 6);
    let ty = top + aim.y * GOAL.w;
    if (miss) ty = aim.y < 0.5 ? top - 30 - rng() * 40 : bottom + 30 + rng() * 40;
    const err = (100 - this.kicker.shot) * 0.5;
    ty += (rng() - 0.5) * err;
    this.ballFrom = { x: m.ball.x, y: m.ball.y };
    this.ballTo = { x: tx, y: clamp(ty, top - 70, bottom + 70) };
    // Keeper dive: human picks a side, AI guesses with difficulty skill.
    let gkTarget;
    if (this.humanKeeping) {
      gkTarget = top + (diveSide < 0 ? 0.12 : diveSide > 0 ? 0.88 : 0.5) * GOAL.w;
    } else {
      const read = rng() < 0.08 + m.difficulty.ai * 0.12;
      const guess = read ? aim.y + (rng() - 0.5) * 0.5 : rng();
      gkTarget = top + clamp(guess, 0.06, 0.94) * GOAL.w;
    }
    this.gkTo = { x: this.keeper.x, y: gkTarget };
    const saved = !miss && Math.abs(gkTarget - this.ballTo.y) < 40 && this.ballTo.y > top - 10 && this.ballTo.y < bottom + 10;
    this.outcome = { scored: !miss && !saved, saved, missed: miss };
    this.state = 'flight';
    this.stateT = 0;
    m.stats[this.turn].shots += 1;
  }

  step(dt, input) {
    const m = this.match;
    this.stateT += dt;
    if (this.state === 'aim') {
      if (this.humanKicking) {
        // Mouse aims inside the goal; arrows nudge; Space charges power.
        const { top, bottom } = goalMouthY();
        const dir = this.turn === 0 ? 1 : -1;
        const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
        const mx = clamp((input.mouse.x - (gx - 120)) / 120, 0, 1);
        const my = clamp((input.mouse.y - top) / GOAL.w, 0, 1);
        if (input.mouse.down || input.mouse.clicked) this.aim = { x: mx, y: my };
        if (input.down('ArrowLeft')) this.aim.x = clamp(this.aim.x - dt * 0.6, 0, 1);
        if (input.down('ArrowRight')) this.aim.x = clamp(this.aim.x + dt * 0.6, 0, 1);
        if (input.down('ArrowUp')) this.aim.y = clamp(this.aim.y - dt * 0.8, 0, 1);
        if (input.down('ArrowDown')) this.aim.y = clamp(this.aim.y + dt * 0.8, 0, 1);
        if (input.down('Space')) {
          this.charging = true;
          this.power = Math.min(1, this.power + dt * 1.5);
        } else if (this.charging) {
          this.charging = false;
          this.takeKick(this.aim, 0.3 + this.power * 0.7, 0);
          m.onEvent('shoot');
        }
      } else if (this.humanKeeping) {
        if (input.hit('ArrowLeft') || input.hit('KeyA')) this.diveSide = -1;
        if (input.hit('ArrowRight') || input.hit('KeyD')) this.diveSide = 1;
        if (input.hit('Space') || input.mouse.clicked) {
          const aim = this.aiAim(m.rng);
          this.takeKick(aim, 0.55 + m.rng() * 0.35, this.diveSide);
          m.onEvent('shoot');
        }
      } else {
        // All-AI kick: short pause, then strike.
        if (this.stateT > 0.9) {
          const aim = this.aiAim(m.rng);
          this.takeKick(aim, 0.55 + m.rng() * 0.35, 0);
          m.onEvent('shoot');
        }
      }
      return;
    }
    if (this.state === 'flight') {
      const t = Math.min(1, this.stateT / 0.55);
      const m2 = this.match;
      m2.ball.x = this.ballFrom.x + (this.ballTo.x - this.ballFrom.x) * t;
      m2.ball.y = this.ballFrom.y + (this.ballTo.y - this.ballFrom.y) * t;
      m2.ball.z = Math.sin(t * Math.PI) * 26;
      this.keeper.x = this.keeper.x + (this.gkTo.x - this.keeper.x) * 0.25;
      this.keeper.y = this.keeper.y + (this.gkTo.y - this.keeper.y) * 0.25;
      if (this.stateT >= 0.55) {
        this.state = 'result';
        this.stateT = 0;
        this.kicks.push({ team: this.turn, scored: this.outcome.scored });
        const kickerName = this.kicker.name;
        if (this.outcome.scored) {
          m2.log(`Penalty SCORED — ${kickerName} (${this.turn === 0 ? m2.teams[0].short : m2.teams[1].short}).`);
          m2.onEvent('goal');
        } else if (this.outcome.saved) {
          m2.log(`SAVED! ${this.keeper.name} denies ${kickerName}.`);
          m2.onEvent('groan');
        } else {
          m2.log(`OFF TARGET! ${kickerName} blazes it over.`);
          m2.onEvent('groan');
        }
      }
      return;
    }
    if (this.state === 'result') {
      if (this.stateT > 1.4) {
        const w = this.winner;
        if (w >= 0) {
          this.state = 'done';
          this.match.finish(w);
          return;
        }
        this.turn = 1 - this.turn;
        if (this.turn === 0) this.round += 1;
        this.setupKick();
      }
    }
  }
}

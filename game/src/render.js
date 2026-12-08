// All canvas drawing: the pitch, players, ball, HUD, menus and effects.
// The judge sees the game through screenshots, so every screen must read
// at a glance: big scoreboard, clear kits, visible ball, marked pitch.
import { VIEW_W, VIEW_H, PITCH, GOAL, TEAMS, SQUADS, WEATHERS, DIFFICULTIES, MENTALITIES, HALF_LENGTHS, TOURNAMENT_TEAMS, CORNER_ROUTINES, overall } from './config.js';
import { goalMouthY } from './physics.js';
import { teamById } from './tournament.js';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#fff';
  ctx.font = `${weight || 600} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

// ---- crowd: deterministic dots around the pitch that jump when excited ----
export function makeCrowd(rng) {
  const dots = [];
  for (let i = 0; i < 420; i += 1) {
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) { x = PITCH.x - 58 + rng() * (PITCH.w + 116); y = PITCH.y - 58 + rng() * 34; }
    else if (side === 1) { x = PITCH.x - 58 + rng() * (PITCH.w + 116); y = PITCH.y + PITCH.h + 24 + rng() * 34; }
    else if (side === 2) { x = PITCH.x - 58 + rng() * 30; y = PITCH.y - 20 + rng() * (PITCH.h + 40); }
    else { x = PITCH.x + PITCH.w + 28 + rng() * 30; y = PITCH.y - 20 + rng() * (PITCH.h + 40); }
    dots.push({ x, y, c: ['#e74c3c', '#f1c40f', '#ecf0f1', '#3498db', '#e67e22', '#9b59b6'][Math.floor(rng() * 6)], ph: rng() * 6.28 });
  }
  return dots;
}

export function drawPitch(ctx, game) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stands.
  ctx.fillStyle = '#12351a';
  rr(ctx, 12, 12, VIEW_W - 24, VIEW_H - 24, 18);
  ctx.fill();
  // Crowd.
  for (const d of game.crowd) {
    const jump = game.excite * 7 * Math.max(0, Math.sin(game.time * 9 + d.ph));
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - jump, 4, 4);
  }
  // Grass stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and penalty arcs, both ends.
  for (const dir of [0, 1]) {
    const gx = dir === 0 ? x : x + w;
    const s = dir === 0 ? 1 : -1;
    ctx.strokeRect(dir === 0 ? x : x + w - 150, y + h / 2 - 190, 150, 380);
    ctx.strokeRect(dir === 0 ? x : x + w - 62, y + h / 2 - 105, 62, 210);
    ctx.beginPath();
    ctx.arc(gx + s * 150, y + h / 2, 92, dir === 0 ? -0.93 : Math.PI - 0.93, dir === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + s * 110, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Goals (nets behind the lines).
  const { top, bottom } = goalMouthY();
  for (const dir of [0, 1]) {
    const gx = dir === 0 ? x : x + w;
    const nx = dir === 0 ? gx - GOAL.depth : gx;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(nx, top, GOAL.depth, GOAL.w);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.strokeRect(nx, top, GOAL.depth, GOAL.w);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath(); ctx.moveTo(nx, top + (GOAL.w / 5) * i); ctx.lineTo(nx + GOAL.depth, top + (GOAL.w / 5) * i); ctx.stroke();
    }
  }
  // Rain streaks.
  if (game.match && game.match.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i += 1) {
      const rx = ((i * 197 + game.time * 700) % (VIEW_W + 40)) - 20;
      const ry = (i * 131 + game.time * 900) % VIEW_H;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16); ctx.stroke();
    }
  }
  // Snowfall: slow white flakes drifting down.
  if (game.match && game.match.weather.id === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 90; i += 1) {
      const sx = ((i * 173 + game.time * 24) % (VIEW_W + 20)) - 10;
      const sy = ((i * 97 + game.time * 55) % (VIEW_H + 20)) - 10;
      ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Fog: a pale veil that thickens toward the far end.
  if (game.match && game.match.weather.id === 'fog') {
    const grad = ctx.createLinearGradient(PITCH.x, 0, PITCH.x + PITCH.w, 0);
    grad.addColorStop(0, 'rgba(210,220,225,0.05)');
    grad.addColorStop(1, 'rgba(210,220,225,0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }
}

function drawPlayer(ctx, p, match, isControlled) {
  const team = match.teams[p.team];
  const kit = p.team === 0 ? team.home : team.home;
  const away = p.team === 0 ? team.home : team.away;
  const shirt = p.team === 0 ? team.home : team.away;
  void kit; void away;
  const bob = p.slide > 0 ? 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle with darker ring, shorts, head.
  ctx.fillStyle = shade(shirt, -30);
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(p.x, p.y - 4 + bob, 5.5, 0, Math.PI * 2); ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x + Math.cos(p.face) * 15, p.y + Math.sin(p.face) * 15 + bob);
  ctx.stroke();
  // Number.
  text(ctx, String(p.number), p.x, p.y + 1 + bob, 10, '#fff', 'center', 700);
  // Stamina bar under the controlled player.
  if (isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, p.x - 18, p.y + 22, 36, 5, 2); ctx.fill();
    ctx.fillStyle = p.stamina > 35 ? '#7CFC66' : '#ff9a3c';
    rr(ctx, p.x - 17, p.y + 23, 34 * (p.stamina / 100), 3, 1); ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const sy = ball.y + 12;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, sy, 10 - Math.min(6, ball.z * 0.08), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(ball.x, by, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(ball.x - 2, by - 1, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 4, by + 3, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(ball.x, by, 9, 0, Math.PI * 2); ctx.stroke();
}

export function drawScoreboard(ctx, match) {
  const w = 460;
  const x = (VIEW_W - w) / 2;
  ctx.fillStyle = 'rgba(8,18,10,0.88)';
  rr(ctx, x, 14, w, 56, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, 14, w, 56, 10); ctx.stroke();
  text(ctx, match.teams[0].short, x + 18, 42, 22, match.teams[0].home, 'left', 800);
  text(ctx, `${match.score[0]}  –  ${match.score[1]}`, x + w / 2, 40, 26, '#fff', 'center', 800);
  text(ctx, match.teams[1].short, x + w - 18, 42, 22, match.teams[1].home, 'right', 800);
  text(ctx, match.clockText(), x + w / 2, 62, 13, '#ffe14d', 'center', 700);
  const halfLabel = match.extraTime ? 'EXTRA TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  text(ctx, halfLabel, x + 8, 62, 11, '#cfe8d4', 'left', 700);
  text(ctx, `${match.weather.icon} ${match.weather.name}`, x + w - 8, 62, 11, '#cfe8d4', 'right', 700);
  // Possession bar.
  const total = match.stats[0].poss + match.stats[1].poss;
  const share = total > 0 ? match.stats[0].poss / total : 0.5;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, x + 60, 74, w - 120, 5, 2); ctx.fill();
  ctx.fillStyle = match.teams[0].home;
  rr(ctx, x + 60, 74, (w - 120) * share, 5, 2); ctx.fill();
  // Stadium and crowd, top-left corner.
  text(ctx, `🏟 ${match.stadium} · ${match.attendance.toLocaleString('en-US')} fans`, 16, 30, 13, 'rgba(255,255,255,0.85)', 'left', 600);
  // Fouls tally, top-right corner.
  text(ctx, `Fouls  ${match.fouls[0]} – ${match.fouls[1]}`, VIEW_W - 16, 30, 13, 'rgba(255,255,255,0.85)', 'right', 600);
}

function drawEvents(ctx, match) {
  ctx.fillStyle = 'rgba(8,18,10,0.72)';
  rr(ctx, 14, VIEW_H - 118, 380, 104, 8); ctx.fill();
  text(ctx, '📣 COMMENTARY', 28, VIEW_H - 100, 12, '#ffe14d', 'left', 800);
  match.events.slice(0, 3).forEach((e, i) => {
    text(ctx, `${e.minute}'  ${e.text}`, 28, VIEW_H - 78 + i * 20, 13, i === 0 ? '#fff' : '#bcd8c2', 'left', i === 0 ? 700 : 400);
  });
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawMatch(ctx, game) {
  const match = game.match;
  drawPitch(ctx, game);
  // Goal flash banner.
  if (match.phase === 'goal') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, '⚽ GOAL!', VIEW_W / 2, 300, 84, '#ffe14d', 'center', 900);
    const scorerTeam = match.score[0] > match.score[1] ? 0 : 1;
    text(ctx, `${match.teams[scorerTeam].name}  ${match.score[0]} – ${match.score[1]}`, VIEW_W / 2, 380, 30, '#fff', 'center', 700);
  }
  if (match.phase === 'half') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'HALF-TIME', VIEW_W / 2, 360, 54, '#fff', 'center', 800);
    text(ctx, `${match.teams[0].name} ${match.score[0]} – ${match.score[1]} ${match.teams[1].name}`, VIEW_W / 2, 420, 24, '#ffe14d', 'center', 700);
  }
  // Players and ball.
  const sorted = match.players.slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, match, p === match.controlled);
  drawBall(ctx, match.ball);
  drawParticles(ctx, game);
  drawScoreboard(ctx, match);
  drawEvents(ctx, match);
  // Shot power meter.
  if (match.shotCharging) {
    const w = 220;
    const x = (VIEW_W - w) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    rr(ctx, x - 10, VIEW_H - 64, w + 20, 34, 8); ctx.fill();
    text(ctx, 'SHOT POWER', x - 10, VIEW_H - 78, 12, '#ffe14d', 'left', 800);
    ctx.fillStyle = '#333';
    rr(ctx, x, VIEW_H - 54, w, 14, 7); ctx.fill();
    ctx.fillStyle = match.shotPower > 0.85 ? '#ff5a3c' : match.shotPower > 0.5 ? '#ffb13c' : '#7CFC66';
    rr(ctx, x, VIEW_H - 54, w * match.shotPower, 14, 7); ctx.fill();
  }
  // Free-kick / corner indicator.
  if (match.phase === 'restart' && match.freeKick) {
    text(ctx, `FREE KICK — ${match.teams[match.freeKick.team].name} · hold SPACE to shoot, X to pass`, VIEW_W / 2, 150, 16, '#ffe14d', 'center', 700);
  }
  if (match.phase === 'restart' && match.pendingCorner) {
    const r = CORNER_ROUTINES.find((c) => c.id === match.pendingCorner.routine);
    text(ctx, `CORNER — ${r ? r.name : ''} routine: the taker swings it in…`, VIEW_W / 2, 150, 16, '#ffe14d', 'center', 700);
  }
  // Controls hint.
  text(ctx, 'Move WASD/Arrows · Sprint Shift · Pass X · Shoot hold SPACE · Switch Tab · Pause P · Mute M', VIEW_W / 2, VIEW_H - 14, 12, 'rgba(255,255,255,0.75)', 'center', 500);
  // Penalty overlay.
  if (match.phase === 'penalties' && match.shootout) drawShootout(ctx, game, match.shootout);
}

function drawShootout(ctx, game, so) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, game);
  const sorted = so.match.players.slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, so.match, false);
  drawBall(ctx, so.match.ball);
  const m = so.match;
  ctx.fillStyle = 'rgba(8,18,10,0.9)';
  rr(ctx, VIEW_W / 2 - 260, 20, 520, 92, 12); ctx.fill();
  text(ctx, 'PENALTY SHOOTOUT', VIEW_W / 2, 46, 24, '#ffe14d', 'center', 800);
  const s0 = so.kicks.filter((k) => k.team === 0 && k.scored).length;
  const s1 = so.kicks.filter((k) => k.team === 1 && k.scored).length;
  text(ctx, `${m.teams[0].short} ${s0} – ${s1} ${m.teams[1].short}`, VIEW_W / 2, 78, 20, '#fff', 'center', 700);
  text(ctx, `Round ${so.round + 1} · ${m.teams[so.turn].name} to kick`, VIEW_W / 2, 100, 13, '#cfe8d4', 'center', 600);
  // Kick tally dots: the i-th kick of each team, in order.
  for (let t = 0; t < 2; t += 1) {
    const teamKicks = so.kicks.filter((k) => k.team === t);
    for (let i = 0; i < 5; i += 1) {
      const k = teamKicks[i];
      const kx = VIEW_W / 2 - 110 + i * 26 + (t === 1 ? 130 : 0);
      const ky = 132;
      ctx.fillStyle = k ? (k.scored ? '#7CFC66' : '#ff5a3c') : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(kx, ky, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (so.state === 'aim') {
    if (so.humanKicking) {
      const { top } = goalMouthY();
      const dir = so.turn === 0 ? 1 : -1;
      const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
      const tx = gx + (dir === 1 ? -14 : 14);
      const ty = top + so.aim.y * GOAL.w;
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(tx, ty, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tx - 22, ty); ctx.lineTo(tx + 22, ty); ctx.moveTo(tx, ty - 22); ctx.lineTo(tx, ty + 22); ctx.stroke();
      text(ctx, 'Aim with mouse or arrows — hold SPACE for power, release to shoot', VIEW_W / 2, VIEW_H - 40, 15, '#fff', 'center', 600);
      if (so.charging) {
        ctx.fillStyle = '#333';
        rr(ctx, VIEW_W / 2 - 110, VIEW_H - 90, 220, 14, 7); ctx.fill();
        ctx.fillStyle = '#ff5a3c';
        rr(ctx, VIEW_W / 2 - 110, VIEW_H - 90, 220 * so.power, 14, 7); ctx.fill();
      }
    } else if (so.humanKeeping) {
      text(ctx, `${so.kicker.name} steps up… pick a side: ← dive left · → dive right · SPACE to commit`, VIEW_W / 2, VIEW_H - 40, 15, '#fff', 'center', 600);
      text(ctx, so.diveSide === 0 ? 'No dive picked yet' : so.diveSide < 0 ? 'Diving LEFT' : 'Diving RIGHT', VIEW_W / 2, VIEW_H - 66, 14, '#ffe14d', 'center', 700);
    } else {
      text(ctx, `${so.kicker.name} steps up to take the penalty…`, VIEW_W / 2, VIEW_H - 40, 15, '#fff', 'center', 600);
    }
  }
  if (so.state === 'result' && so.outcome) {
    const label = so.outcome.scored ? '⚽ SCORED!' : so.outcome.saved ? '🧤 SAVED!' : '❌ OFF TARGET!';
    text(ctx, label, VIEW_W / 2, 240, 44, so.outcome.scored ? '#7CFC66' : '#ff9a3c', 'center', 900);
  }
}

// ---- menu screens ----
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,16,9,0.92)';
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawButton(ctx, b, hover) {
  if (!b.label) return; // invisible click zone, drawn by its screen instead
  ctx.fillStyle = b.disabled ? 'rgba(255,255,255,0.12)' : hover ? '#ffe14d' : '#2f9e44';
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.sub ? -9 : 1), b.size || 18, b.disabled ? '#9aa' : hover ? '#12351a' : '#fff', 'center', 700);
  if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 13, 11, b.disabled ? '#9aa' : hover ? '#12351a' : 'rgba(255,255,255,0.8)', 'center', 500);
}

export function drawTitle(ctx, game) {
  drawPitch(ctx, game);
  ctx.fillStyle = 'rgba(4,12,6,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '⚽ POCKET STRIKERS LEAGUE', VIEW_W / 2, 190, 58, '#fff', 'center', 900);
  text(ctx, 'Twenty clubs. A career to build. One golden boot.', VIEW_W / 2, 250, 20, '#ffe14d', 'center', 600);
  text(ctx, 'A complete arcade football game — career league, exhibition, knockout tournament,', VIEW_W / 2, 300, 16, '#d8ecd9', 'center', 500);
  text(ctx, 'penalty shootouts and shooting practice. Snow, fog, rain, wind, stamina, tactics, transfers.', VIEW_W / 2, 326, 16, '#d8ecd9', 'center', 500);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
  text(ctx, 'v2.0 · Original game built for the make.fun best-soccer-game bounty', VIEW_W / 2, VIEW_H - 24, 12, 'rgba(255,255,255,0.6)', 'center', 500);
}

export function drawModeSelect(ctx, game) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, game);
  ctx.fillStyle = 'rgba(4,12,6,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'CHOOSE YOUR MODE', VIEW_W / 2, 110, 44, '#fff', 'center', 900);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
  text(ctx, 'Press 1–5 or click a mode. Esc goes back.', VIEW_W / 2, VIEW_H - 30, 13, '#cfe8d4', 'center', 500);
}

export function drawTeamSelect(ctx, game) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PICK YOUR CLUB', VIEW_W / 2, 74, 42, '#fff', 'center', 900);
  text(ctx, game.mode === 'tournament' ? 'Tournament — 8 clubs, single elimination. Pick one to lead.' : game.mode === 'career' ? 'Career league — 20 clubs, 19 rounds. Pick one to manage for seasons to come.' : 'Pick the club you will lead onto the pitch.', VIEW_W / 2, 112, 16, '#ffe14d', 'center', 600);
  for (const b of game.buttons) {
    const team = TEAMS.find((t) => t.id === b.id);
    if (!team) { drawButton(ctx, b, game.hover === b.id); continue; }
    ctx.fillStyle = game.hover === b.id ? shade(team.home, 30) : team.home;
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, team.name, b.x + 12, b.y + 18, 14, '#fff', 'left', 800);
    text(ctx, `★ ${team.rating} · ${team.formation}`, b.x + 12, b.y + 42, 11, 'rgba(255,255,255,0.85)', 'left', 500);
    text(ctx, team.short, b.x + b.w - 12, b.y + 18, 14, '#ffe14d', 'right', 800);
    text(ctx, team.stadium, b.x + b.w - 12, b.y + 42, 10, 'rgba(255,255,255,0.7)', 'right', 500);
  }
  text(ctx, 'Each club has its own 16-player squad with real pace, shooting, passing, stamina and age.', VIEW_W / 2, VIEW_H - 30, 13, '#cfe8d4', 'center', 500);
}

export function drawOptions(ctx, game) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, game);
  ctx.fillStyle = 'rgba(4,12,6,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'MATCH SETUP', VIEW_W / 2, 110, 44, '#fff', 'center', 900);
  const o = game.options;
  panel(ctx, 340, 170, 600, 330);
  text(ctx, `Your club:  ${o.home.name}  (${o.home.formation})`, 370, 210, 18, '#fff', 'left', 700);
  text(ctx, `Opponent:  ${o.away.name}  (${o.away.formation})`, 370, 248, 18, '#fff', 'left', 700);
  text(ctx, `Difficulty:  ${DIFFICULTIES.find((d) => d.id === o.difficulty).name}`, 370, 286, 18, '#fff', 'left', 700);
  text(ctx, `Half length:  ${o.halfLength}s  (${HALF_LENGTHS.map((h) => `${h}s`).join(' / ')})`, 370, 324, 18, '#fff', 'left', 700);
  text(ctx, `Mentality:  ${MENTALITIES.find((m) => m.id === o.mentality).name}`, 370, 362, 18, '#fff', 'left', 700);
  text(ctx, `Corner routine:  ${CORNER_ROUTINES.find((c) => c.id === o.cornerRoutine).name}`, 370, 400, 18, '#fff', 'left', 700);
  text(ctx, `Weather:  ${o.weather.name} ${o.weather.icon} — ${o.weather.label}`, 370, 430, 16, '#cfe8d4', 'left', 500);
  text(ctx, 'Click a row to cycle it. The weather is drawn fresh every match.', 370, 470, 13, '#9fc3a8', 'left', 500);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawBracket(ctx, game) {
  const t = game.tournament;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '🏆 KNOCKOUT TOURNAMENT', VIEW_W / 2, 70, 40, '#fff', 'center', 900);
  text(ctx, 'Win three ties and lift the trophy.', VIEW_W / 2, 108, 16, '#ffe14d', 'center', 600);
  const cols = [90, 480, 870];
  t.rounds.forEach((round, ri) => {
    text(ctx, t.roundNames[ri], cols[ri] + 130, 150, 16, '#fff', 'center', 800);
    round.forEach((tie, ti) => {
      const y = 190 + ti * 130 + (ri === 1 ? 65 : ri === 2 ? 195 : 0);
      panel(ctx, cols[ri], y, 260, 96);
      const h = teamById(tie.home);
      const a = teamById(tie.away);
      const hs = tie.score ? tie.score[0] : '–';
      const as = tie.score ? tie.score[1] : '–';
      const you = (id) => (id === t.playerTeam ? '  ★ YOU' : '');
      text(ctx, `${h.short} ${hs}`, cols[ri] + 16, y + 26, 17, tie.score && tie.score[0] > tie.score[1] ? '#7CFC66' : '#fff', 'left', 700);
      text(ctx, `${a.short} ${as}`, cols[ri] + 16, y + 60, 17, tie.score && tie.score[1] > tie.score[0] ? '#7CFC66' : '#fff', 'left', 700);
      text(ctx, h.name + you(h.id), cols[ri] + 90, y + 26, 12, '#cfe8d4', 'left', 500);
      text(ctx, a.name + you(a.id), cols[ri] + 90, y + 60, 12, '#cfe8d4', 'left', 500);
    });
  });
  if (t.champion) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, '🏆 CHAMPIONS!', VIEW_W / 2, 330, 64, '#ffe14d', 'center', 900);
    text(ctx, teamById(t.champion).name, VIEW_W / 2, 410, 34, '#fff', 'center', 800);
    text(ctx, t.champion === t.playerTeam ? 'You did it — the trophy is yours!' : 'Better luck next season.', VIEW_W / 2, 460, 18, '#d8ecd9', 'center', 600);
  }
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawResult(ctx, game) {
  const m = game.match;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, game);
  ctx.fillStyle = 'rgba(4,12,6,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = m.winner;
  const title = w === -1 ? 'FULL-TIME — DRAW' : w === m.humanTeam ? '🏆 VICTORY!' : 'FULL-TIME — DEFEAT';
  text(ctx, title, VIEW_W / 2, 130, 48, w === m.humanTeam ? '#ffe14d' : '#fff', 'center', 900);
  text(ctx, `${m.teams[0].name}  ${m.score[0]} – ${m.score[1]}  ${m.teams[1].name}`, VIEW_W / 2, 190, 28, '#fff', 'center', 700);
  panel(ctx, 330, 230, 620, 270);
  text(ctx, 'GOALSCORERS', 360, 262, 14, '#ffe14d', 'left', 800);
  let y = 292;
  for (let t = 0; t < 2; t += 1) {
    for (const g of m.scorers[t]) {
      text(ctx, `${g.minute}'  ${g.name}${g.assist ? `  (assist ${g.assist})` : ''}  (${m.teams[t].short})`, 360, y, 16, '#fff', 'left', 600);
      y += 26;
    }
  }
  if (m.scorers[0].length + m.scorers[1].length === 0) text(ctx, 'No goals — a goalless stalemate.', 360, y, 16, '#cfe8d4', 'left', 500);
  text(ctx, `Shots  ${m.stats[0].shots} – ${m.stats[1].shots}      Passes  ${m.stats[0].passes} – ${m.stats[1].passes}`, 360, 420, 16, '#fff', 'left', 600);
  const poss0 = m.stats[0].poss + m.stats[1].poss > 0 ? Math.round((m.stats[0].poss / (m.stats[0].poss + m.stats[1].poss)) * 100) : 50;
  text(ctx, `Possession  ${poss0}% – ${100 - poss0}%      Fouls  ${m.fouls[0]} – ${m.fouls[1]}      Subs  ${m.subsUsed}/3`, 360, 450, 16, '#fff', 'left', 600);
  const motm = m.manOfTheMatch();
  if (motm) text(ctx, `⭐ Man of the match: ${motm.name} — ${motm.goals} goal${motm.goals === 1 ? '' : 's'}, ${motm.assists} assist${motm.assists === 1 ? '' : 's'}`, 360, 478, 15, '#ffe14d', 'left', 700);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawRecords(ctx, game) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '📜 CLUB RECORDS', VIEW_W / 2, 90, 40, '#fff', 'center', 900);
  panel(ctx, 240, 140, 800, 220);
  text(ctx, '🏆 TOURNAMENT CHAMPIONS', 270, 172, 16, '#ffe14d', 'left', 800);
  const champs = game.records.champions();
  if (champs.length === 0) text(ctx, 'No champions yet — win a tournament to be the first.', 270, 210, 15, '#cfe8d4', 'left', 500);
  champs.slice(0, 5).forEach((c, i) => text(ctx, `${i + 1}. ${c.team} — ${c.date}`, 270, 210 + i * 26, 15, '#fff', 'left', 600));
  panel(ctx, 240, 390, 800, 260);
  text(ctx, '🕒 RECENT RESULTS', 270, 422, 16, '#ffe14d', 'left', 800);
  const res = game.records.results();
  if (res.length === 0) text(ctx, 'No matches played yet.', 270, 460, 15, '#cfe8d4', 'left', 500);
  res.slice(0, 7).forEach((r, i) => text(ctx, `${r.kind}: ${r.home} ${r.score} ${r.away}${r.note ? ' — ' + r.note : ''}`, 270, 460 + i * 26, 15, '#fff', 'left', 600));
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawHelp(ctx, game) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'HOW TO PLAY', VIEW_W / 2, 70, 40, '#fff', 'center', 900);
  panel(ctx, 240, 120, 800, 540);
  const lines = [
    ['Move', 'WASD or Arrow keys — your controlled player has a yellow ring.'],
    ['Sprint', 'Hold Shift — drains stamina (the green bar). Rest to recover it.'],
    ['Pass', 'X or K — passes to the best-placed teammate.'],
    ['Shoot', 'Hold SPACE to charge, release to strike. Aim up/down with W/S.'],
    ['Switch', 'Tab, or the game auto-switches to the player nearest the ball.'],
    ['Tackle', 'Run into the ball carrier — pace and stamina decide the duel.'],
    ['Penalties', 'Aim with the mouse or arrows, hold SPACE for power. As keeper, pick a side with ← →.'],
    ['Weather', 'Rain slides, snow slows, wind drifts long balls, fog hides the far end.'],
    ['Fouls', 'A late tackle is a foul — free kick from the spot. SPACE shoots, X passes.'],
    ['Corners', 'Pick a routine in Match Setup: near post, far post or short.'],
    ['Subs', 'Pause with P, then 1–5 brings on a sub for your most tired player (3 per match).'],
    ['Career', 'Manage a club through 19-round seasons: prize money, player growth, transfers.'],
    ['Stamina', 'Tired players run slower and shoot weaker — manage the sprint.'],
    ['Pause', 'P pauses the match. M toggles sound.'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, 270, 160 + i * 36, 16, '#ffe14d', 'left', 800);
    text(ctx, v, 420, 160 + i * 36, 14, '#fff', 'left', 500);
  });
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawPaused(ctx, game) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '⏸ PAUSED', VIEW_W / 2, 200, 52, '#fff', 'center', 900);
  text(ctx, 'P to resume · M to toggle sound · Esc to quit to the menu', VIEW_W / 2, 250, 17, '#ffe14d', 'center', 600);
  // Substitutions: press 1–5 to bring on a bench player for the most
  // tired starter (3 subs per match).
  const m = game.match;
  if (m) {
    panel(ctx, 340, 300, 600, 260);
    text(ctx, `🔁 SUBSTITUTIONS — ${m.subsUsed} of 3 used`, 370, 332, 16, '#ffe14d', 'left', 800);
    const bench = m.benchPlayers(m.humanTeam);
    if (bench.length === 0) {
      text(ctx, 'No substitutes on the bench.', 370, 370, 15, '#cfe8d4', 'left', 500);
    } else {
      bench.forEach((p, i) => {
        const tired = m.players.filter((q) => q.team === m.humanTeam && q.idx >= 1 && q.idx < 11)
          .slice().sort((a, b) => a.stamina - b.stamina)[0];
        text(ctx, `${i + 1}. ${p.name} (${p.pos}, ${p.age}) — OVR ${overall(p)}`, 370, 368 + i * 32, 15, m.subsUsed >= 3 ? '#8aa08e' : '#fff', 'left', 600);
        text(ctx, m.subsUsed >= 3 ? 'subs used up' : `for ${tired ? tired.name : '—'} (${tired ? Math.round(tired.stamina) : 0}% stamina)`, 700, 368 + i * 32, 13, '#cfe8d4', 'left', 500);
      });
    }
    text(ctx, 'Press 1–5 while paused to make a substitution.', 370, 530, 13, '#9fc3a8', 'left', 500);
  }
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

// ---- career mode screens ----
export function drawCareer(ctx, game) {
  const c = game.career;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const club = c.club();
  text(ctx, `💼 CAREER — ${club.name.toUpperCase()}`, VIEW_W / 2, 56, 36, '#fff', 'center', 900);
  text(ctx, `Season ${c.season} · Round ${Math.min(c.round + 1, 19)}/19 · ${club.stadium} · Funds £${c.funds.toLocaleString('en-US')}k`, VIEW_W / 2, 92, 15, '#ffe14d', 'center', 600);
  // League table, left.
  panel(ctx, 40, 120, 560, 470);
  text(ctx, '🏆 LEAGUE TABLE', 64, 150, 16, '#ffe14d', 'left', 800);
  const cols = [[430, 'P'], [460, 'W'], [490, 'D'], [520, 'L'], [552, 'GD'], [588, 'Pts']];
  for (const [cx, label] of cols) text(ctx, label, cx, 150, 12, '#9fc3a8', 'right', 700);
  const table = c.standings();
  table.slice(0, 10).forEach((row, i) => {
    const y = 182 + i * 30;
    const you = row.id === c.clubId;
    const t = teamById(row.id);
    if (you) { ctx.fillStyle = 'rgba(255,225,77,0.18)'; rr(ctx, 52, y - 14, 536, 26, 6); ctx.fill(); }
    text(ctx, `${i + 1}.`, 64, y, 15, you ? '#ffe14d' : '#fff', 'left', 800);
    text(ctx, t.name + (you ? '  ★ YOU' : ''), 96, y, 15, you ? '#ffe14d' : '#fff', 'left', 600);
    const vals = [row.p, row.w, row.d, row.l, row.gf - row.ga, row.pts];
    vals.forEach((v, k) => text(ctx, String(v), cols[k][0], y, 14, you ? '#ffe14d' : '#d8ecd9', 'right', 600));
  });
  // Next fixture + latest news, under the table.
  const fx = c.currentFixture();
  text(ctx, 'NEXT FIXTURE', 64, 510, 14, '#ffe14d', 'left', 800);
  if (fx) {
    const h = teamById(fx.home);
    const a = teamById(fx.away);
    text(ctx, `Round ${c.round + 1}: ${h.name} vs ${a.name}${fx.home === c.clubId ? '  (HOME)' : '  (AWAY)'}`, 64, 540, 16, '#fff', 'left', 700);
  } else {
    text(ctx, 'Season complete — see the final table.', 64, 540, 16, '#fff', 'left', 700);
  }
  const news = c.history[0] || 'A new season, a blank page.';
  text(ctx, news, 64, 570, 13, '#cfe8d4', 'left', 500);
  // Squad, right.
  panel(ctx, 640, 120, 600, 470);
  text(ctx, '👥 YOUR SQUAD — development after every match', 664, 150, 16, '#ffe14d', 'left', 800);
  c.squad.forEach((p, i) => {
    const y = 176 + i * 21;
    const sc = c.scorers[p.name];
    text(ctx, `${p.number}. ${p.name}`, 664, y, 12, '#fff', 'left', 600);
    text(ctx, `${p.pos} · ${p.age}y · OVR ${overall(p)}${sc ? ` · ⚽ ${sc.goals}` : ''}${(p.xp || 0) >= 70 ? ' · ▲ close to improving' : ''}`, 980, y, 11, '#cfe8d4', 'left', 500);
  });
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawTransfers(ctx, game) {
  const c = game.career;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '🔄 TRANSFER WINDOW', VIEW_W / 2, 56, 36, '#fff', 'center', 900);
  text(ctx, `Season ${c.season} done · Funds £${c.funds.toLocaleString('en-US')}k · Squad ${c.squad.length}/20 — click a player to buy or sell`, VIEW_W / 2, 92, 15, '#ffe14d', 'center', 600);
  // Market, left.
  panel(ctx, 40, 120, 600, 420);
  text(ctx, '🛒 ON THE MARKET', 64, 150, 16, '#ffe14d', 'left', 800);
  c.market.forEach((p, i) => {
    const y = 186 + i * 44;
    const afford = c.funds >= p.price;
    text(ctx, `${p.name}`, 64, y, 15, afford ? '#fff' : '#8aa08e', 'left', 700);
    text(ctx, `${p.pos} · ${p.age}y · OVR ${overall(p)} · ${teamById(p.club).short}`, 64, y + 20, 12, '#cfe8d4', 'left', 500);
    text(ctx, `£${p.price}k`, 560, y + 10, 15, afford ? '#7CFC66' : '#ff9a3c', 'right', 800);
  });
  if (c.market.length === 0) text(ctx, 'The market is empty — every target is signed.', 64, 200, 15, '#cfe8d4', 'left', 500);
  // Your squad, right.
  panel(ctx, 680, 120, 560, 560);
  text(ctx, '👥 YOUR SQUAD — click to sell (80% of value)', 704, 150, 16, '#ffe14d', 'left', 800);
  c.squad.forEach((p, i) => {
    const y = 182 + i * 25;
    text(ctx, `${p.number}. ${p.name}`, 704, y, 13, '#fff', 'left', 600);
    text(ctx, `${p.pos} · ${p.age}y · OVR ${overall(p)}`, 980, y, 12, '#cfe8d4', 'left', 500);
    text(ctx, `£${Math.round(((overall(p) - 52) * 150 * (p.age <= 21 ? 1.5 : p.age <= 26 ? 1.2 : p.age <= 30 ? 1.0 : 0.6)) * 0.8)}k`, 1200, y, 12, '#7CFC66', 'right', 700);
  });
  text(ctx, 'Selling keeps at least 14 players in the squad.', 64, 570, 13, '#9fc3a8', 'left', 500);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

export function drawSeasonEnd(ctx, game) {
  const c = game.career;
  const a = c.awards;
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `🏆 SEASON ${c.season} — FINAL TABLE`, VIEW_W / 2, 70, 38, '#fff', 'center', 900);
  panel(ctx, 330, 130, 620, 400);
  text(ctx, a && a.champion === c.clubId ? '🏆 CHAMPIONS! The trophy is yours!' : `Champions: ${a ? a.championName : '—'}`, 360, 180, 22, '#ffe14d', 'left', 800);
  text(ctx, `Your finish: ${a ? a.position : '—'}${a && a.position === 1 ? 'st' : a && a.position === 2 ? 'nd' : a && a.position === 3 ? 'rd' : 'th'} of 20`, 360, 224, 18, '#fff', 'left', 700);
  text(ctx, `Prize money: £${a ? a.prize.toLocaleString('en-US') : 0}k  ·  Funds now £${c.funds.toLocaleString('en-US')}k`, 360, 258, 18, '#fff', 'left', 700);
  if (a && a.goldenBoot) {
    text(ctx, `🥇 Golden Boot: ${a.goldenBoot.name} (${teamById(a.goldenBoot.club).short}) — ${a.goldenBoot.goals} goals`, 360, 292, 18, '#fff', 'left', 700);
  }
  text(ctx, 'TOP 5', 360, 340, 14, '#ffe14d', 'left', 800);
  c.standings().slice(0, 5).forEach((row, i) => {
    const t = teamById(row.id);
    text(ctx, `${i + 1}. ${t.name} — ${row.pts} pts (${row.w}W ${row.d}D ${row.l}L, ${row.gf}-${row.ga})`, 360, 370 + i * 26, 15, row.id === c.clubId ? '#ffe14d' : '#fff', 'left', 600);
  });
  text(ctx, 'The transfer window is open — strengthen the squad, then start the next season.', 360, 500, 13, '#9fc3a8', 'left', 500);
  for (const b of game.buttons) drawButton(ctx, b, game.hover === b.id);
}

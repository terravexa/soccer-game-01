// Pocket Strikers League — bootstrap, screens, game loop and shot mode.
// Screens: title → modes → teams → options → match → result, plus the
// tournament bracket, records, help and penalty practice.
import { VIEW_W, VIEW_H, TEAMS, WEATHERS, DIFFICULTIES, MENTALITIES, HALF_LENGTHS } from './config.js';
import { makeRng, pick } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match, PHASES } from './match.js';
import { Tournament, teamById } from './tournament.js';
import { Records } from './storage.js';
import { makeCrowd, drawMatch, drawTitle, drawModeSelect, drawTeamSelect, drawOptions, drawBracket, drawResult, drawRecords, drawHelp, drawPaused } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sounds = new SoundBank();
if (!Records.settings().sound) sounds.enabled = false;

const game = {
  screen: 'title',
  mode: null, // exhibition | tournament | penalties | training
  match: null,
  tournament: null,
  options: {
    home: TEAMS[0], away: TEAMS[1],
    difficulty: Records.settings().difficulty || 'pro',
    halfLength: Records.settings().halfLength || 90,
    mentality: 'balanced',
    weather: WEATHERS[0],
  },
  buttons: [],
  hover: null,
  particles: [],
  crowd: makeCrowd(makeRng(20261207)),
  excite: 0.15,
  time: 0,
  paused: false,
  records: Records,
  training: null, // {scored, taken} while in penalty practice
  status: document.getElementById('status'),
};

function setStatus(s) {
  if (game.status) game.status.textContent = s;
}

function btn(id, x, y, w, h, label, sub, size) {
  return { id, x, y, w, h, label, sub: sub || '', size: size || 18 };
}

function centreButtons(list) {
  // list: [{id,label,sub}] → vertical stack centred on the canvas.
  return list.map((b, i) => btn(b.id, VIEW_W / 2 - 210, 400 + i * 66, 420, 52, b.label, b.sub));
}

function buildButtons() {
  const o = game.options;
  switch (game.screen) {
    case 'title':
      game.buttons = [
        btn('play', VIEW_W / 2 - 210, 400, 420, 54, '▶  PLAY', 'Exhibition, tournament, penalties, practice'),
        btn('records', VIEW_W / 2 - 210, 470, 420, 54, '📜  CLUB RECORDS', 'Champions, results and hall of fame'),
        btn('help', VIEW_W / 2 - 210, 540, 420, 54, '❓  HOW TO PLAY', 'Controls, stamina, weather and tactics'),
      ];
      break;
    case 'modes':
      game.buttons = [
        btn('exhibition', VIEW_W / 2 - 260, 180, 520, 64, '⚽  EXHIBITION', 'One match, your club against a rival'),
        btn('tournament', VIEW_W / 2 - 260, 260, 520, 64, '🏆  TOURNAMENT', '8 clubs, single elimination — lift the trophy'),
        btn('penalties', VIEW_W / 2 - 260, 340, 520, 64, '🎯  PENALTY SHOOTOUT', 'Best of five from the spot'),
        btn('training', VIEW_W / 2 - 260, 420, 520, 64, '🥅  PENALTY PRACTICE', 'Five kicks against the keeper — beat your best'),
        btn('back', VIEW_W / 2 - 260, 520, 520, 52, '←  BACK', ''),
      ];
      break;
    case 'teams': {
      const list = game.mode === 'tournament' ? TOURNAMENT_TEAMS.map((id) => TEAMS.find((t) => t.id === id)) : TEAMS;
      game.buttons = list.map((t, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        return btn(t.id, 90 + col * 560, 150 + row * 92, 530, 76, t.name, '');
      });
      game.buttons.push(btn('back', VIEW_W / 2 - 130, VIEW_H - 90, 260, 48, '←  BACK', ''));
      break;
    }
    case 'options':
      game.buttons = [
        btn('cycle-opponent', 340, 228, 600, 40, '', ''),
        btn('cycle-difficulty', 340, 266, 600, 40, '', ''),
        btn('cycle-half', 340, 304, 600, 40, '', ''),
        btn('cycle-mentality', 340, 342, 600, 40, '', ''),
        btn('kickoff', VIEW_W / 2 - 210, 500, 420, 56, '⚽  KICK OFF', `${o.home.name} vs ${o.away.name}`),
        btn('back', VIEW_W / 2 - 210, 570, 420, 48, '←  BACK', ''),
      ];
      break;
    case 'bracket':
      game.buttons = game.tournament && game.tournament.champion
        ? [btn('menu', VIEW_W / 2 - 160, 520, 320, 54, '🏠  MAIN MENU', '')]
        : [btn('play-tie', VIEW_W / 2 - 210, 640, 420, 56, '⚽  PLAY NEXT TIE', ''), btn('menu', VIEW_W / 2 - 210, 706, 420, 48, '🏠  MAIN MENU', '')];
      break;
    case 'result':
      game.buttons = [
        btn('rematch', VIEW_W / 2 - 210, 520, 420, 54, '🔁  REMATCH', 'Same teams, fresh legs'),
        btn('menu', VIEW_W / 2 - 210, 590, 420, 54, '🏠  MAIN MENU', ''),
      ];
      break;
    case 'records':
      game.buttons = [btn('menu', VIEW_W / 2 - 160, 690, 320, 52, '←  BACK', '')];
      break;
    case 'help':
      game.buttons = [btn('menu', VIEW_W / 2 - 160, 660, 320, 52, '←  BACK', '')];
      break;
    default:
      game.buttons = [];
  }
}

function go(screen) {
  game.screen = screen;
  game.paused = false;
  buildButtons();
  sounds.click();
}

function randomOpponent(homeId) {
  let t = pick(makeRng((Math.random() * 1e9) | 0), TEAMS);
  while (t.id === homeId) t = pick(makeRng((Math.random() * 1e9) | 0), TEAMS);
  return t;
}

function startExhibition() {
  const o = game.options;
  o.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  game.match = new Match({
    home: o.home, away: o.away,
    halfLength: o.halfLength,
    difficulty: DIFFICULTIES.find((d) => d.id === o.difficulty),
    mentalityHome: MENTALITIES.find((m) => m.id === o.mentality),
    mentalityAway: pick(makeRng((Math.random() * 1e9) | 0), MENTALITIES),
    weather: o.weather,
    humanTeam: 0,
    knockout: false,
    onEvent: onMatchEvent,
  });
  game.training = null;
  go('match');
  sounds.startCrowd();
  setStatus(`Match started: ${o.home.name} versus ${o.away.name}.`);
}

function startShootoutMatch(kind) {
  const o = game.options;
  o.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  game.match = new Match({
    home: o.home, away: o.away,
    halfLength: 60,
    difficulty: DIFFICULTIES.find((d) => d.id === o.difficulty),
    mentalityHome: MENTALITIES.find((m) => m.id === 'balanced'),
    mentalityAway: MENTALITIES.find((m) => m.id === 'balanced'),
    weather: o.weather,
    humanTeam: 0,
    knockout: true,
    onEvent: onMatchEvent,
  });
  game.training = kind === 'training' ? { scored: 0, taken: 0 } : null;
  game.match.startShootout();
  go('match');
  sounds.startCrowd();
  setStatus('Penalty shootout. Aim with the mouse, hold Space for power.');
}

function startTournamentTie() {
  const t = game.tournament;
  const tie = t.currentTie();
  if (!tie) return;
  const home = teamById(tie.home);
  const away = teamById(tie.away);
  const humanHome = tie.home === t.playerTeam;
  game.options.home = humanHome ? home : away;
  game.options.away = humanHome ? away : home;
  game.options.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  game.match = new Match({
    home, away,
    halfLength: game.options.halfLength,
    difficulty: DIFFICULTIES.find((d) => d.id === game.options.difficulty),
    mentalityHome: MENTALITIES.find((m) => m.id === game.options.mentality),
    mentalityAway: pick(makeRng((Math.random() * 1e9) | 0), MENTALITIES),
    weather: game.options.weather,
    humanTeam: humanHome ? 0 : 1,
    knockout: true,
    onEvent: onMatchEvent,
  });
  game.training = null;
  go('match');
  sounds.startCrowd();
  setStatus(`Tournament ${t.roundNames[t.round]}: ${home.name} versus ${away.name}.`);
}

function confetti(x, y, n) {
  for (let i = 0; i < n; i += 1) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 160, y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 160,
      life: 1.8, max: 1.8, size: 3 + Math.random() * 5,
      color: ['#ffe14d', '#ff5a3c', '#7CFC66', '#4db2ff', '#fff'][Math.floor(Math.random() * 5)],
    });
  }
}

function onMatchEvent(kind) {
  const m = game.match;
  if (!m) return;
  if (kind === 'goal') {
    sounds.cheer(true);
    game.excite = 1;
    const gx = m.score[0] > m.score[1] ? 1180 : 100;
    confetti(gx, 400, 110);
  } else if (kind === 'shoot') {
    sounds.kick(0.7);
  } else if (kind === 'pass') {
    sounds.pass();
  } else if (kind === 'post') {
    sounds.noise(0.15, 0.2, 2000);
    game.excite = Math.min(1, game.excite + 0.4);
  } else if (kind === 'save') {
    sounds.noise(0.2, 0.16, 1500);
    game.excite = Math.min(1, game.excite + 0.3);
  } else if (kind === 'whistle') {
    sounds.whistle(false);
  } else if (kind === 'fulltime') {
    sounds.whistle(true);
    sounds.stopCrowd();
  } else if (kind === 'groan') {
    sounds.groan();
  }
}

function finishMatch() {
  const m = game.match;
  if (!m || game.screen !== 'match') return;
  // A shootout's tally is the score line on the result screen.
  if (m.shootout) {
    const s0 = m.shootout.kicks.filter((k) => k.team === 0 && k.scored).length;
    const s1 = m.shootout.kicks.filter((k) => k.team === 1 && k.scored).length;
    m.score = [s0, s1];
    if (game.training) {
      game.training.scored = m.shootout.kicks.filter((k) => k.team === 0 && k.scored).length;
      game.training.taken = m.shootout.kicks.filter((k) => k.team === 0).length;
    }
  }
  const label = game.mode === 'tournament' ? 'Tournament' : game.mode === 'penalties' ? 'Shootout' : 'Exhibition';
  Records.addResult(label, m.teams[0].name, m.teams[1].name, `${m.score[0]}-${m.score[1]}`, m.winner === m.humanTeam ? 'You won' : m.winner === -1 ? 'Draw' : 'You lost');
  if (game.mode === 'tournament' && game.tournament) {
    const t = game.tournament;
    const tie = t.currentTie();
    if (tie) {
      let score = m.score.slice();
      if (m.shootout) {
        const s0 = m.shootout.kicks.filter((k) => k.team === 0 && k.scored).length;
        const s1 = m.shootout.kicks.filter((k) => k.team === 1 && k.scored).length;
        score = [s0, s1];
      }
      // A shootout winner takes the tie even on a level score line.
      if (score[0] === score[1] && m.winner >= 0) score[m.winner] += 1;
      t.playTie(tie, score);
      t.simulateRest();
      const res = t.advance();
      if (res === 'champion') {
        Records.addChampion(teamById(t.champion).name);
        go('bracket');
        return;
      }
      go('bracket');
      return;
    }
  }
  if (game.training) {
    setStatus(`Penalty practice finished: ${game.training.scored} of 5 scored.`);
  }
  go('result');
}

function clickButton(id) {
  const o = game.options;
  switch (id) {
    case 'play': go('modes'); break;
    case 'records': go('records'); break;
    case 'help': go('help'); break;
    case 'menu': go('title'); break;
    case 'back':
      if (game.screen === 'modes') go('title');
      else if (game.screen === 'teams') go('modes');
      else if (game.screen === 'options') go('teams');
      break;
    case 'exhibition': game.mode = 'exhibition'; go('teams'); break;
    case 'tournament': game.mode = 'tournament'; go('teams'); break;
    case 'penalties': game.mode = 'penalties'; go('teams'); break;
    case 'training': game.mode = 'training'; go('teams'); break;
    case 'cycle-opponent': o.away = randomOpponent(o.home.id); buildButtons(); break;
    case 'cycle-difficulty': {
      const i = DIFFICULTIES.findIndex((d) => d.id === o.difficulty);
      o.difficulty = DIFFICULTIES[(i + 1) % DIFFICULTIES.length].id;
      Records.saveSettings({ difficulty: o.difficulty });
      buildButtons();
      break;
    }
    case 'cycle-half': {
      const i = HALF_LENGTHS.indexOf(o.halfLength);
      o.halfLength = HALF_LENGTHS[(i + 1) % HALF_LENGTHS.length];
      Records.saveSettings({ halfLength: o.halfLength });
      buildButtons();
      break;
    }
    case 'cycle-mentality': {
      const i = MENTALITIES.findIndex((m) => m.id === o.mentality);
      o.mentality = MENTALITIES[(i + 1) % MENTALITIES.length].id;
      buildButtons();
      break;
    }
    case 'kickoff': startExhibition(); break;
    case 'play-tie': startTournamentTie(); break;
    case 'rematch':
      if (game.mode === 'tournament') go('bracket');
      else if (game.mode === 'penalties' || game.mode === 'training') startShootoutMatch(game.mode);
      else startExhibition();
      break;
    default:
      if (game.screen === 'teams') {
        const team = TEAMS.find((t) => t.id === id);
        if (team) {
          o.home = team;
          o.away = randomOpponent(team.id);
          if (game.mode === 'tournament') {
            game.tournament = new Tournament(team.id, (Math.random() * 1e9) | 0);
            go('bracket');
          } else if (game.mode === 'penalties' || game.mode === 'training') {
            startShootoutMatch(game.mode);
          } else {
            go('options');
          }
        }
      }
  }
}

function handleClick() {
  if (!input.mouse.clicked) return;
  const mx = input.mouse.x;
  const my = input.mouse.y;
  for (const b of game.buttons) {
    // Empty-label buttons are invisible click zones over option rows.
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      sounds.resume();
      clickButton(b.id);
      return;
    }
  }
}

function handleKeys() {
  if (input.hit('KeyM')) {
    const on = sounds.toggle();
    Records.saveSettings({ sound: on });
  }
  if (game.screen === 'match') {
    if (input.hit('KeyP')) { game.paused = !game.paused; buildButtons(); }
    if (input.hit('Escape')) { sounds.stopCrowd(); go('title'); }
    return;
  }
  if (input.hit('Escape')) {
    if (game.screen === 'modes') go('title');
    else if (game.screen === 'teams') go('modes');
    else if (game.screen === 'options') go('teams');
    else if (game.screen === 'records' || game.screen === 'help') go('title');
    else if (game.screen === 'bracket') go('title');
    else if (game.screen === 'result') go('title');
  }
  if (game.screen === 'title' && input.hit('Enter')) go('modes');
  if (game.screen === 'modes') {
    if (input.hit('Digit1')) clickButton('exhibition');
    if (input.hit('Digit2')) clickButton('tournament');
    if (input.hit('Digit3')) clickButton('penalties');
    if (input.hit('Digit4')) clickButton('training');
  }
}

function update(dt) {
  game.time += dt;
  game.excite = Math.max(0.12, game.excite - dt * 0.25);
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const pt = game.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
    if (pt.life <= 0) game.particles.splice(i, 1);
  }
  // Hover tracking.
  game.hover = null;
  for (const b of game.buttons) {
    if (input.mouse.x >= b.x && input.mouse.x <= b.x + b.w && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h) game.hover = b.id;
  }
  handleClick();
  handleKeys();
  if (game.screen === 'match' && game.match && !game.paused) {
    const m = game.match;
    m.step(dt, input);
    if ((m.phase === PHASES.FULL || (m.phase === PHASES.PENALTIES && m.shootout && m.shootout.done)) && !m._finished) {
      m._finished = true;
      // Only finish this match, never a newer one started meanwhile.
      setTimeout(() => { if (game.match === m) finishMatch(); }, 900);
    }
  }
  input.endFrame();
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  switch (game.screen) {
    case 'title': drawTitle(ctx, game); break;
    case 'modes': drawModeSelect(ctx, game); break;
    case 'teams': drawTeamSelect(ctx, game); break;
    case 'options': drawOptions(ctx, game); break;
    case 'bracket': drawBracket(ctx, game); break;
    case 'match': drawMatch(ctx, game); if (game.paused) drawPaused(ctx, game); break;
    case 'result': drawResult(ctx, game); break;
    case 'records': drawRecords(ctx, game); break;
    case 'help': drawHelp(ctx, game); break;
    default: drawTitle(ctx, game);
  }
}

// ---- boot ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || 1);
  stageShot(shot, game);
  buildButtons();
  render();
  window.__shotReady = true;
  document.title = `Pocket Strikers League — ${shot}`;
} else {
  buildButtons();
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setStatus('Pocket Strikers League loaded. Choose Play to start.');
}

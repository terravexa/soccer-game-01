// Pocket Strikers League v2 — bootstrap, screens, game loop and shot mode.
// Screens: title → modes → teams → options → match → result, plus the
// tournament bracket, records, help, penalty practice and the career
// league (hub, transfers, season-end).
import { VIEW_W, VIEW_H, TEAMS, WEATHERS, DIFFICULTIES, MENTALITIES, HALF_LENGTHS, CORNER_ROUTINES, TOURNAMENT_TEAMS } from './config.js';
import { makeRng, pick } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match, PHASES } from './match.js';
import { Tournament, teamById } from './tournament.js';
import { Career } from './career.js';
import { Records, CareerStore } from './storage.js';
import { makeCrowd, drawMatch, drawTitle, drawModeSelect, drawTeamSelect, drawOptions, drawBracket, drawResult, drawRecords, drawHelp, drawPaused, drawCareer, drawTransfers, drawSeasonEnd } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sounds = new SoundBank();
if (!Records.settings().sound) sounds.enabled = false;

const game = {
  screen: 'title',
  mode: null, // exhibition | career | tournament | penalties | training
  match: null,
  tournament: null,
  career: null,
  options: {
    home: TEAMS[0], away: TEAMS[1],
    difficulty: Records.settings().difficulty || 'pro',
    halfLength: Records.settings().halfLength || 90,
    mentality: 'balanced',
    cornerRoutine: 'far',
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
        btn('play', VIEW_W / 2 - 210, 400, 420, 54, '▶  PLAY', 'Exhibition, career, tournament, penalties, practice'),
        btn('records', VIEW_W / 2 - 210, 470, 420, 54, '📜  CLUB RECORDS', 'Champions, results and hall of fame'),
        btn('help', VIEW_W / 2 - 210, 540, 420, 54, '❓  HOW TO PLAY', 'Controls, stamina, weather and tactics'),
      ];
      break;
    case 'modes':
      game.buttons = [
        btn('exhibition', VIEW_W / 2 - 260, 180, 520, 64, '⚽  EXHIBITION', 'One match, your club against a rival'),
        btn('career', VIEW_W / 2 - 260, 260, 520, 64, '💼  CAREER', 'Manage a club through 19-round league seasons'),
        btn('tournament', VIEW_W / 2 - 260, 340, 520, 64, '🏆  TOURNAMENT', '8 clubs, single elimination — lift the trophy'),
        btn('penalties', VIEW_W / 2 - 260, 420, 520, 64, '🎯  PENALTY SHOOTOUT', 'Best of five from the spot'),
        btn('training', VIEW_W / 2 - 260, 500, 520, 64, '🥅  PENALTY PRACTICE', 'Five kicks against the keeper — beat your best'),
        btn('back', VIEW_W / 2 - 260, 580, 520, 52, '←  BACK', ''),
      ];
      break;
    case 'teams': {
      const list = game.mode === 'tournament' ? TOURNAMENT_TEAMS.map((id) => TEAMS.find((t) => t.id === id)) : TEAMS;
      if (list.length > 8) {
        // Twenty clubs: a 4-column grid.
        game.buttons = list.map((t, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          return btn(t.id, 40 + col * 310, 150 + row * 76, 280, 64, t.name, '');
        });
      } else {
        game.buttons = list.map((t, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          return btn(t.id, 90 + col * 560, 150 + row * 92, 530, 76, t.name, '');
        });
      }
      game.buttons.push(btn('back', VIEW_W / 2 - 130, VIEW_H - 90, 260, 48, '←  BACK', ''));
      break;
    }
    case 'options':
      game.buttons = [
        btn('cycle-opponent', 340, 228, 600, 40, '', ''),
        btn('cycle-difficulty', 340, 266, 600, 40, '', ''),
        btn('cycle-half', 340, 304, 600, 40, '', ''),
        btn('cycle-mentality', 340, 342, 600, 40, '', ''),
        btn('cycle-corner', 340, 380, 600, 40, '', ''),
        btn('kickoff', VIEW_W / 2 - 210, 520, 420, 56, '⚽  KICK OFF', `${o.home.name} vs ${o.away.name}`),
        btn('back', VIEW_W / 2 - 210, 590, 420, 48, '←  BACK', ''),
      ];
      break;
    case 'bracket':
      game.buttons = game.tournament && game.tournament.champion
        ? [btn('menu', VIEW_W / 2 - 160, 520, 320, 54, '🏠  MAIN MENU', '')]
        : [btn('play-tie', VIEW_W / 2 - 210, 640, 420, 56, '⚽  PLAY NEXT TIE', ''), btn('menu', VIEW_W / 2 - 210, 706, 420, 48, '🏠  MAIN MENU', '')];
      break;
    case 'career': {
      const c = game.career;
      const buttons = [];
      if (c && c.phase === 'season' && c.currentFixture()) {
        buttons.push(btn('play-fixture', 340, 640, 280, 54, '⚽  PLAY FIXTURE', ''));
        buttons.push(btn('sim-fixture', 660, 640, 280, 54, '⏩  SIMULATE', ''));
      }
      buttons.push(btn('menu', VIEW_W / 2 - 130, 720, 260, 46, '←  BACK', ''));
      game.buttons = buttons;
      break;
    }
    case 'transfers': {
      const c = game.career;
      const buttons = [];
      if (c) {
        c.market.forEach((p, i) => buttons.push(btn(`buy-${i}`, 40, 176 + i * 44, 600, 40, '', '')));
        c.squad.forEach((p, i) => buttons.push(btn(`sell-${i}`, 680, 170 + i * 25, 560, 24, '', '')));
      }
      buttons.push(btn('start-season', VIEW_W / 2 - 210, 730, 420, 52, '▶  START NEXT SEASON', ''));
      game.buttons = buttons;
      break;
    }
    case 'season-end':
      game.buttons = [
        btn('to-transfers', VIEW_W / 2 - 210, 600, 420, 56, '🔄  TRANSFER WINDOW', 'Buy and sell, then start the next season'),
        btn('menu', VIEW_W / 2 - 210, 670, 420, 48, '🏠  MAIN MENU', ''),
      ];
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
      game.buttons = [btn('menu', VIEW_W / 2 - 160, 690, 320, 52, '←  BACK', '')];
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

function matchOpts(extra) {
  const o = game.options;
  return {
    halfLength: o.halfLength,
    difficulty: DIFFICULTIES.find((d) => d.id === o.difficulty),
    weather: o.weather,
    cornerRoutine: o.cornerRoutine,
    onEvent: onMatchEvent,
    ...extra,
  };
}

function startExhibition() {
  const o = game.options;
  o.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  game.match = new Match(matchOpts({
    home: o.home, away: o.away,
    mentalityHome: MENTALITIES.find((m) => m.id === o.mentality),
    mentalityAway: pick(makeRng((Math.random() * 1e9) | 0), MENTALITIES),
    humanTeam: 0,
    knockout: false,
  }));
  game.training = null;
  go('match');
  sounds.startCrowd();
  setStatus(`Match started: ${o.home.name} versus ${o.away.name}.`);
}

function startShootoutMatch(kind) {
  const o = game.options;
  o.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  game.match = new Match(matchOpts({
    home: o.home, away: o.away,
    halfLength: 60,
    mentalityHome: MENTALITIES.find((m) => m.id === 'balanced'),
    mentalityAway: MENTALITIES.find((m) => m.id === 'balanced'),
    humanTeam: 0,
    knockout: true,
  }));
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
  game.match = new Match(matchOpts({
    home, away,
    mentalityHome: MENTALITIES.find((m) => m.id === game.options.mentality),
    mentalityAway: pick(makeRng((Math.random() * 1e9) | 0), MENTALITIES),
    humanTeam: humanHome ? 0 : 1,
    knockout: true,
  }));
  game.training = null;
  go('match');
  sounds.startCrowd();
  setStatus(`Tournament ${t.roundNames[t.round]}: ${home.name} versus ${away.name}.`);
}

function startCareerFixture() {
  const c = game.career;
  const fx = c && c.currentFixture();
  if (!fx) return;
  const home = teamById(fx.home);
  const away = teamById(fx.away);
  const humanHome = fx.home === c.clubId;
  game.options.home = humanHome ? home : away;
  game.options.away = humanHome ? away : home;
  game.options.weather = pick(makeRng((Math.random() * 1e9) | 0), WEATHERS);
  const squads = {};
  squads[c.clubId] = c.squad;
  game.match = new Match(matchOpts({
    home, away,
    mentalityHome: MENTALITIES.find((m) => m.id === game.options.mentality),
    mentalityAway: pick(makeRng((Math.random() * 1e9) | 0), MENTALITIES),
    humanTeam: humanHome ? 0 : 1,
    knockout: false,
    squads,
  }));
  game.training = null;
  go('match');
  sounds.startCrowd();
  setStatus(`Career round ${c.round + 1}: ${home.name} versus ${away.name}.`);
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
  const label = game.mode === 'tournament' ? 'Tournament' : game.mode === 'penalties' ? 'Shootout' : game.mode === 'career' ? 'Career' : 'Exhibition';
  Records.addResult(label, m.teams[0].name, m.teams[1].name, `${m.score[0]}-${m.score[1]}`, m.winner === m.humanTeam ? 'You won' : m.winner === -1 ? 'Draw' : 'You lost');
  if (game.mode === 'career' && game.career) {
    const c = game.career;
    const fx = c.currentFixture();
    if (fx) {
      c.applyMatchResult(fx, m.score, m.pstats);
      c.simulateRound();
      CareerStore.save(c);
    }
    if (c.phase === 'season-end') go('season-end');
    else go('career');
    return;
  }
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
    case 'career': game.mode = 'career'; go('teams'); break;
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
    case 'cycle-corner': {
      const i = CORNER_ROUTINES.findIndex((c) => c.id === o.cornerRoutine);
      o.cornerRoutine = CORNER_ROUTINES[(i + 1) % CORNER_ROUTINES.length].id;
      buildButtons();
      break;
    }
    case 'kickoff': startExhibition(); break;
    case 'play-tie': startTournamentTie(); break;
    case 'play-fixture': startCareerFixture(); break;
    case 'sim-fixture': {
      const c = game.career;
      if (c) {
        c.simulatePlayerMatch();
        CareerStore.save(c);
        if (c.phase === 'season-end') go('season-end');
        else go('career');
      }
      break;
    }
    case 'to-transfers': go('transfers'); break;
    case 'start-season': {
      const c = game.career;
      if (c) {
        c.nextSeason();
        CareerStore.save(c);
        go('career');
      }
      break;
    }
    case 'rematch':
      if (game.mode === 'tournament') go('bracket');
      else if (game.mode === 'career') go('career');
      else if (game.mode === 'penalties' || game.mode === 'training') startShootoutMatch(game.mode);
      else startExhibition();
      break;
    default:
      if (id.startsWith('buy-') && game.career) {
        game.career.buyPlayer(Number(id.slice(4)));
        CareerStore.save(game.career);
        buildButtons();
        break;
      }
      if (id.startsWith('sell-') && game.career) {
        game.career.sellPlayer(Number(id.slice(5)));
        CareerStore.save(game.career);
        buildButtons();
        break;
      }
      if (game.screen === 'teams') {
        const team = TEAMS.find((t) => t.id === id);
        if (team) {
          o.home = team;
          o.away = randomOpponent(team.id);
          if (game.mode === 'tournament') {
            game.tournament = new Tournament(team.id, (Math.random() * 1e9) | 0);
            go('bracket');
          } else if (game.mode === 'career') {
            game.career = new Career(team.id, (Math.random() * 1e9) | 0);
            CareerStore.save(game.career);
            go('career');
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
    if (game.paused && game.match) {
      for (let i = 0; i < 5; i += 1) {
        if (input.hit(`Digit${i + 1}`)) game.match.substitute(i);
      }
    }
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
    else if (game.screen === 'career') go('title');
    else if (game.screen === 'transfers') go('season-end');
    else if (game.screen === 'season-end') go('title');
  }
  if (game.screen === 'title' && input.hit('Enter')) go('modes');
  if (game.screen === 'modes') {
    if (input.hit('Digit1')) clickButton('exhibition');
    if (input.hit('Digit2')) clickButton('career');
    if (input.hit('Digit3')) clickButton('tournament');
    if (input.hit('Digit4')) clickButton('penalties');
    if (input.hit('Digit5')) clickButton('training');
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
    case 'career': drawCareer(ctx, game); break;
    case 'transfers': drawTransfers(ctx, game); break;
    case 'season-end': drawSeasonEnd(ctx, game); break;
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

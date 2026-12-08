// Career / Manager mode: a 20-club league season with a table, fixtures,
// player development, prize money and a transfer window between seasons.
// One season is a single round-robin (19 rounds); the player plays their
// club's fixture live each round (or simulates it) while the rest of the
// round is simulated from club ratings.
import { TEAMS, SQUADS, LEAGUE_CLUBS, overall } from './config.js';
import { makeRng } from './random.js';
import { simScore, teamById } from './tournament.js';

export const ROUNDS = 19;
export const START_FUNDS = 4500; // £k — the club's transfer kitty
export const MAX_SQUAD = 20;

// Standard circle-method round-robin: 19 rounds, 10 matches each.
export function buildFixtures(clubIds) {
  const ids = clubIds.slice();
  const rounds = [];
  const fixed = ids[0];
  const rest = ids.slice(1);
  for (let r = 0; r < ids.length - 1; r += 1) {
    const round = [];
    const order = [fixed, ...rest];
    for (let i = 0; i < order.length / 2; i += 1) {
      const a = order[i];
      const b = order[order.length - 1 - i];
      // Alternate home/away by round so no club is always at home.
      round.push(r % 2 === 0 ? { home: a, away: b, score: null, played: false } : { home: b, away: a, score: null, played: false });
    }
    rounds.push(round);
    rest.unshift(rest.pop());
  }
  return rounds;
}

// Split a simulated scoreline into individual goalscorers, weighted so
// forwards score most, midfielders sometimes, defenders rarely.
export function pickScorers(rng, clubId, goals) {
  const squad = SQUADS[clubId];
  const names = [];
  for (let g = 0; g < goals; g += 1) {
    const weights = squad.map((p) => {
      if (p.pos === 'FW') return p.shot * 3;
      if (p.pos === 'MF') return p.shot * 1.4;
      if (p.pos === 'DF') return p.shot * 0.4;
      return 2;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let u = rng() * total;
    let idx = 0;
    while (u > weights[idx]) { u -= weights[idx]; idx += 1; }
    names.push(squad[idx].name);
  }
  return names;
}

function priceOf(p) {
  const ovr = overall(p);
  const ageFactor = p.age <= 21 ? 1.5 : p.age <= 26 ? 1.2 : p.age <= 30 ? 1.0 : 0.6;
  return Math.max(150, Math.round((ovr - 52) * 150 * ageFactor));
}

export class Career {
  constructor(clubId, seed) {
    this.clubId = clubId;
    this.seed = seed || 20261208;
    this.rng = makeRng(this.seed);
    this.season = 1;
    this.round = 0; // next round to play (0-based)
    this.phase = 'season'; // season | season-end | transfers
    this.table = {};
    for (const id of LEAGUE_CLUBS) this.table[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    this.fixtures = buildFixtures(LEAGUE_CLUBS);
    this.squad = SQUADS[clubId].map((p) => ({ ...p, xp: 0, form: 3 }));
    this.funds = START_FUNDS;
    this.scorers = {}; // name -> { club, goals }
    this.history = [];
    this.awards = null;
    this.market = [];
    this.developments = [];
  }

  toJSON() {
    const { rng, ...rest } = this;
    return rest;
  }

  static revive(data) {
    const c = new Career(data.clubId, data.seed);
    Object.assign(c, data);
    c.rng = makeRng(c.seed + c.season * 1000 + c.round * 7);
    return c;
  }

  club() {
    return teamById(this.clubId);
  }

  currentFixture() {
    if (this.round >= ROUNDS) return null;
    return this.fixtures[this.round].find((m) => m.home === this.clubId || m.away === this.clubId) || null;
  }

  standings() {
    return LEAGUE_CLUBS.map((id) => ({ id, ...this.table[id] }))
      .sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || teamById(a.id).name.localeCompare(teamById(b.id).name));
  }

  position() {
    return this.standings().findIndex((r) => r.id === this.clubId) + 1;
  }

  // Record one finished fixture. pstats maps player name -> {goals, assists}.
  applyMatchResult(fixture, score, pstats) {
    fixture.score = score.slice();
    fixture.played = true;
    const [hg, ag] = score;
    const home = this.table[fixture.home];
    const away = this.table[fixture.away];
    home.p += 1; away.p += 1;
    home.gf += hg; home.ga += ag;
    away.gf += ag; away.ga += hg;
    if (hg > ag) { home.w += 1; away.l += 1; home.pts += 3; }
    else if (ag > hg) { away.w += 1; home.l += 1; away.pts += 3; }
    else { home.d += 1; away.d += 1; home.pts += 1; away.pts += 1; }
    // Goalscorers and assists.
    if (pstats) {
      for (const [name, st] of Object.entries(pstats)) {
        if (!st.goals && !st.assists) continue;
        const club = st.team === 0 ? fixture.home : fixture.away;
        if (st.goals) {
          if (!this.scorers[name]) this.scorers[name] = { club, goals: 0 };
          this.scorers[name].goals += st.goals;
        }
      }
    }
    // Player development for the manager's own squad.
    const myScore = fixture.home === this.clubId ? hg : ag;
    const oppScore = fixture.home === this.clubId ? ag : hg;
    const result = myScore > oppScore ? 'win' : myScore === oppScore ? 'draw' : 'loss';
    this.developments = [];
    for (const p of this.squad) {
      const st = (pstats && pstats[p.name]) || { goals: 0, assists: 0 };
      let xp = 3 + (st.goals || 0) * 25 + (st.assists || 0) * 12 + (result === 'win' ? 8 : result === 'draw' ? 4 : 0);
      p.xp = (p.xp || 0) + xp;
      if (p.xp >= 100) {
        p.xp -= 100;
        const stats = ['pace', 'shot', 'pass', 'stamina'];
        const stat = stats[Math.floor(this.rng() * stats.length)];
        p[stat] = Math.min(99, p[stat] + 1 + (this.rng() < 0.3 ? 1 : 0));
        p.form = Math.min(5, (p.form || 3) + 1);
        this.developments.push(`${p.name} improves ${stat} to ${p[stat]}!`);
      }
    }
    // Gate receipts: result bonus plus a slice of the crowd.
    const stadium = teamById(fixture.home);
    const gate = 30 + (result === 'win' ? 90 : result === 'draw' ? 40 : 10) + Math.round(stadium.capacity / 1000);
    this.funds += gate;
    this.history.unshift(`${teamById(fixture.home).short} ${hg}-${ag} ${teamById(fixture.away).short}`);
    this.history = this.history.slice(0, 12);
    // Advance the round once every fixture in it is played.
    if (this.fixtures[this.round].every((m) => m.played)) {
      this.round += 1;
      if (this.round >= ROUNDS) this.endSeason();
    }
  }

  // Simulate every unplayed fixture in the current round except the
  // player's own (already played live or simulated separately).
  simulateRound() {
    if (this.round >= ROUNDS) return;
    for (const m of this.fixtures[this.round]) {
      if (m.played) continue;
      if (m.home === this.clubId || m.away === this.clubId) continue;
      const score = simScore(teamById(m.home), teamById(m.away), this.rng);
      const pstats = {};
      for (const [club, goals] of [[m.home, score[0]], [m.away, score[1]]]) {
        for (const name of pickScorers(this.rng, club, goals)) {
          if (!pstats[name]) pstats[name] = { goals: 0, assists: 0, team: club === m.home ? 0 : 1 };
          pstats[name].goals += 1;
        }
      }
      this.applyMatchResult(m, score, pstats);
    }
  }

  // Fast-sim the player's own fixture (the "Simulate" button).
  simulatePlayerMatch() {
    const fixture = this.currentFixture();
    if (!fixture) return null;
    const score = simScore(teamById(fixture.home), teamById(fixture.away), this.rng);
    const pstats = {};
    for (const [club, goals, team] of [[fixture.home, score[0], 0], [fixture.away, score[1], 1]]) {
      for (const name of pickScorers(this.rng, club, goals)) {
        if (!pstats[name]) pstats[name] = { goals: 0, assists: 0, team };
        pstats[name].goals += 1;
      }
    }
    this.applyMatchResult(fixture, score, pstats);
    this.simulateRound();
    return { fixture, score };
  }

  endSeason() {
    const table = this.standings();
    const champion = table[0];
    const pos = this.position();
    const boot = Object.entries(this.scorers)
      .map(([name, s]) => ({ name, ...s }))
      .sort((a, b) => b.goals - a.goals)[0] || null;
    const prize = champion.id === this.clubId ? 2500 : pos === 2 ? 1200 : pos === 3 ? 700 : (21 - pos) * 60;
    this.funds += prize;
    this.awards = {
      champion: champion.id,
      championName: teamById(champion.id).name,
      position: pos,
      prize,
      goldenBoot: boot,
    };
    this.history.unshift(`Season ${this.season} ends: ${teamById(champion.id).name} are champions. You finish ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}.`);
    // Age the squad: the young grow, the old fade.
    for (const p of this.squad) {
      p.age += 1;
      const stats = ['pace', 'shot', 'pass', 'stamina'];
      const stat = stats[Math.floor(this.rng() * stats.length)];
      if (p.age <= 23 && this.rng() < 0.6) {
        p[stat] = Math.min(99, p[stat] + 1);
        this.developments.push(`${p.name} (age ${p.age}) grows ${stat} to ${p[stat]}.`);
      } else if (p.age >= 32 && this.rng() < 0.5) {
        p[stat] = Math.max(45, p[stat] - 1);
        this.developments.push(`${p.name} (age ${p.age}) loses a yard: ${stat} ${p[stat]}.`);
      }
    }
    this.buildMarket();
    this.phase = 'season-end';
  }

  buildMarket() {
    const market = [];
    const others = LEAGUE_CLUBS.filter((id) => id !== this.clubId);
    for (let i = 0; i < 8; i += 1) {
      const club = others[Math.floor(this.rng() * others.length)];
      const squad = SQUADS[club];
      const p = squad[1 + Math.floor(this.rng() * (squad.length - 1))];
      market.push({
        name: p.name, pos: p.pos, age: p.age,
        pace: p.pace, shot: p.shot, pass: p.pass, stamina: p.stamina,
        club, price: priceOf(p),
      });
    }
    this.market = market;
  }

  buyPlayer(i) {
    const m = this.market[i];
    if (!m || this.funds < m.price || this.squad.length >= MAX_SQUAD) return false;
    this.funds -= m.price;
    this.squad.push({ ...m, number: this.squad.length + 1, xp: 0, form: 3 });
    this.market.splice(i, 1);
    this.history.unshift(`Signed ${m.name} (${m.pos}, ${m.age}) from ${teamById(m.club).name} for £${m.price}k.`);
    return true;
  }

  sellPlayer(i) {
    if (this.squad.length <= 14) return false;
    const p = this.squad[i];
    if (!p) return false;
    const value = Math.round(priceOf(p) * 0.8);
    this.funds += value;
    this.squad.splice(i, 1);
    this.history.unshift(`Sold ${p.name} for £${value}k.`);
    return true;
  }

  nextSeason() {
    this.season += 1;
    this.round = 0;
    this.phase = 'season';
    this.table = {};
    for (const id of LEAGUE_CLUBS) this.table[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    this.fixtures = buildFixtures(LEAGUE_CLUBS);
    this.scorers = {};
    this.awards = null;
    this.market = [];
    this.developments = [];
    this.history.unshift(`Season ${this.season} begins.`);
  }
}

export { TEAMS };

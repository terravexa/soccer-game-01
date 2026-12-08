// Knockout tournament: 8 clubs, quarter-finals, semi-finals and a final.
// The player's club plays its ties live; the other ties are simulated from
// the clubs' ratings with a seeded random score.
import { TEAMS, TOURNAMENT_TEAMS } from './config.js';
import { makeRng } from './random.js';

export function teamById(id) {
  return TEAMS.find((t) => t.id === id);
}

export function simScore(a, b, rng) {
  // Poisson-ish goals from ratings, with a home-ish edge for the better side.
  const la = Math.max(0.2, (a.rating - 68) / 14);
  const lb = Math.max(0.2, (b.rating - 68) / 14);
  const goals = (lam) => {
    let g = 0;
    let p = Math.exp(-lam);
    let acc = p;
    const u = rng();
    while (u > acc && g < 7) { g += 1; p *= lam / g; acc += p; }
    return g;
  };
  return [goals(la), goals(lb)];
}

export class Tournament {
  constructor(playerTeamId, seed) {
    this.playerTeam = playerTeamId;
    this.rng = makeRng(seed || 20261207);
    this.roundNames = ['Quarter-final', 'Semi-final', 'Final'];
    this.rounds = [[], [], []];
    const ids = TOURNAMENT_TEAMS.slice();
    for (let i = 0; i < 4; i += 1) {
      this.rounds[0].push({ home: ids[i * 2], away: ids[i * 2 + 1], score: null, played: false });
    }
    this.round = 0;
    this.champion = null;
  }

  currentTie() {
    return this.rounds[this.round].find((t) => t.home === this.playerTeam || t.away === this.playerTeam) || null;
  }

  playTie(tie, score) {
    tie.score = score;
    tie.played = true;
  }

  // Simulate every unplayed tie in the current round that does not involve
  // the player, then advance (or crown the champion).
  simulateRest() {
    for (const tie of this.rounds[this.round]) {
      if (tie.played) continue;
      if (tie.home === this.playerTeam || tie.away === this.playerTeam) continue;
      const a = teamById(tie.home);
      const b = teamById(tie.away);
      let s = simScore(a, b, this.rng);
      if (s[0] === s[1]) s = this.rng() < 0.5 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]; // no draws in a knockout
      tie.score = s;
      tie.played = true;
    }
  }

  winnersOf(round) {
    return this.rounds[round].map((t) => (!t.score ? t.home : t.score[0] > t.score[1] ? t.home : t.away));
  }

  advance() {
    const winners = this.winnersOf(this.round);
    if (this.round === 2) {
      this.champion = winners[0];
      return 'champion';
    }
    const next = [];
    for (let i = 0; i < winners.length; i += 2) {
      next.push({ home: winners[i], away: winners[i + 1], score: null, played: false });
    }
    this.round += 1;
    this.rounds[this.round] = next;
    return 'next';
  }

  // Is the player's next tie ready to play live?
  ready() {
    const tie = this.currentTie();
    return tie && !tie.played;
  }
}

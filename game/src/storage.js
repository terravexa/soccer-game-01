// Local records kept in localStorage: champions, top scorers, best results
// and settings. Everything is best-effort — a missing store is not an error.
const KEY = 'pocket-strikers-league-v2';
const CAREER_KEY = 'pocket-strikers-league-v2-career';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { champions: [], results: [], settings: { sound: true, difficulty: 'pro', halfLength: 90 } };
    return JSON.parse(raw);
  } catch {
    return { champions: [], results: [], settings: { sound: true, difficulty: 'pro', halfLength: 90 } };
  }
}

function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage is a bonus */ }
}

export const Records = {
  data: load(),

  settings() { return this.data.settings; },
  saveSettings(s) { this.data.settings = { ...this.data.settings, ...s }; save(this.data); },

  addChampion(teamName, date) {
    this.data.champions.unshift({ team: teamName, date: date || new Date().toISOString().slice(0, 10) });
    this.data.champions = this.data.champions.slice(0, 8);
    save(this.data);
  },

  addResult(kind, home, away, score, note) {
    this.data.results.unshift({ kind, home, away, score, note: note || '', at: Date.now() });
    this.data.results = this.data.results.slice(0, 12);
    save(this.data);
  },

  champions() { return this.data.champions; },
  results() { return this.data.results; },
};

// Career mode persistence: the whole career state as one JSON blob.
export const CareerStore = {
  save(career) {
    try { localStorage.setItem(CAREER_KEY, JSON.stringify(career)); } catch { /* storage is a bonus */ }
  },

  load() {
    try {
      const raw = localStorage.getItem(CAREER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  clear() {
    try { localStorage.removeItem(CAREER_KEY); } catch { /* ignore */ }
  },
};

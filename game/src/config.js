// Pocket Strikers League — configuration, teams, players and constants.
// All teams, players and names are original inventions for this game.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// Logical pitch size (the play area inside the canvas, with room for crowd).
export const PITCH = { x: 90, y: 110, w: 1100, h: 580 };
export const GOAL = { w: 150, depth: 34 };
export const BALL_R = 9;
export const PLAYER_R = 14;

// Match lengths in seconds per half (menu choice).
export const HALF_LENGTHS = [60, 90, 120];

// Weather affects the ball: rain slides further, wind pushes it sideways.
export const WEATHERS = [
  { id: 'sunny', name: 'Sunny', icon: '☀', friction: 0.985, wind: 0, label: 'Clear skies, perfect football weather.' },
  { id: 'rain', name: 'Rain', icon: '🌧', friction: 0.995, wind: 0, label: 'Wet pitch — the ball slides further, tackles skid.' },
  { id: 'wind', name: 'Windy', icon: '💨', friction: 0.982, wind: 26, label: 'Strong crosswind — long balls drift.' },
  { id: 'cloud', name: 'Overcast', icon: '☁', friction: 0.984, wind: 8, label: 'Grey skies, a steady breeze.' },
];

// Formations: relative spots (0..1 across the pitch, from own goal to attack).
// Each entry: [x, y] for the 10 outfield players; goalkeeper is separate.
export const FORMATIONS = {
  '4-4-2': [[0.16, 0.20], [0.16, 0.40], [0.16, 0.60], [0.16, 0.80], [0.36, 0.18], [0.36, 0.40], [0.36, 0.60], [0.36, 0.82], [0.62, 0.35], [0.62, 0.65]],
  '4-3-3': [[0.16, 0.20], [0.16, 0.40], [0.16, 0.60], [0.16, 0.80], [0.38, 0.30], [0.38, 0.50], [0.38, 0.70], [0.66, 0.18], [0.68, 0.50], [0.66, 0.82]],
  '3-5-2': [[0.16, 0.28], [0.16, 0.50], [0.16, 0.72], [0.38, 0.12], [0.38, 0.34], [0.38, 0.50], [0.38, 0.66], [0.38, 0.88], [0.64, 0.35], [0.64, 0.65]],
  '5-3-2': [[0.14, 0.12], [0.14, 0.32], [0.14, 0.50], [0.14, 0.68], [0.14, 0.88], [0.40, 0.30], [0.40, 0.50], [0.40, 0.70], [0.66, 0.35], [0.66, 0.65]],
};

export const POSITIONS = ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW'];

// Twelve original clubs. rating 1..100 drives speed, shot power and AI quality.
function team(id, name, short, home, away, rating, formation, style) {
  return { id, name, short, home, away, rating, formation, style };
}
export const TEAMS = [
  team('harbour', 'Harbour City FC', 'HAR', '#1e6fd9', '#f4f6f8', 88, '4-3-3', 'Total football: quick passing, high press.'),
  team('ember', 'Ember Rovers', 'EMB', '#d9381e', '#ffd23f', 85, '4-4-2', 'Direct and fiery, loves a long ball.'),
  team('pine', 'Pinewood United', 'PIN', '#1f7a3d', '#ffffff', 82, '4-4-2', 'Solid at the back, deadly on the counter.'),
  team('cobalt', 'Cobalt Athletic', 'COB', '#243a8a', '#9fd0ff', 84, '3-5-2', 'Wing-backs fly, midfield overloads.'),
  team('sand', 'Sandcastle Town', 'SAN', '#e0a458', '#274156', 76, '5-3-2', 'Parks the bus, then strikes.'),
  team('falcon', 'Falcon City', 'FAL', '#7a2d8b', '#f2e6ff', 80, '4-3-3', 'Young, fast, fearless wingers.'),
  team('marina', 'Marina Stars', 'MAR', '#0e8a8a', '#ffe9a8', 78, '4-4-2', 'Patient build-up from the back.'),
  team('iron', 'Ironworks FC', 'IRO', '#4a4a4a', '#ff5a3c', 74, '5-3-2', 'Gritty, physical, set-piece specialists.'),
  team('aurora', 'Aurora Borealis', 'AUR', '#3fb6c9', '#123a5c', 86, '4-3-3', 'Silky technicians from the far north.'),
  team('cinder', 'Cinder Hill', 'CIN', '#8a2f2f', '#f5d76e', 72, '4-4-2', 'Underdogs with a big heart.'),
  team('tide', 'Tidepool Rovers', 'TID', '#2f6fb2', '#bfe8ff', 79, '3-5-2', 'Flows around you, then floods forward.'),
  team(' summit', 'Summit Peaks', 'SUM', '#5c7a3a', '#eef3d8', 81, '4-3-3', 'High-altitude stamina, late winners.'),
].map((t) => ({ ...t, id: t.id.trim() }));

// Original player names, one squad per club: 11 players with pace/shot/pass/stamina.
const FIRST = ['Arlo', 'Bram', 'Cato', 'Dario', 'Elif', 'Finn', 'Gus', 'Hugo', 'Ivo', 'Jasper', 'Kian', 'Leo', 'Milo', 'Nico', 'Omar', 'Pavel', 'Quinn', 'Ravi', 'Stefan', 'Tomas', 'Umar', 'Viktor', 'Wesley', 'Yusuf', 'Zeke', 'Anders', 'Bruno', 'Cesar', 'Dante', 'Emil', 'Felix', 'Goran', 'Henrik', 'Ivan', 'Jonas', 'Kasper', 'Lars', 'Mateo', 'Nikolai', 'Oscar', 'Petr', 'Ruben', 'Soren', 'Tobias', 'Vince', 'Willem', 'Xander', 'Yannick', 'Zoran'];
const LAST = ['Kovac', 'Lindqvist', 'Marino', 'Novak', 'Okafor', 'Petrov', 'Quist', 'Rahman', 'Silva', 'Tanaka', 'Ueda', 'Varga', 'Wright', 'Yilmaz', 'Zielinski', 'Andersen', 'Berg', 'Costa', 'Diaz', 'Eriksen', 'Fischer', 'Garcia', 'Haugen', 'Iversen', 'Jansen', 'Keller', 'Larsen', 'Moreau', 'Nilsen', 'Olsen', 'Popov', 'Rossi', 'Sorensen', 'Thomsen', 'Vidal', 'Weber'];

function buildSquad(teamObj, seedBase) {
  let s = seedBase;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const used = new Set();
  const players = [];
  for (let i = 0; i < 11; i += 1) {
    let name;
    do {
      name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
    } while (used.has(name));
    used.add(name);
    const base = teamObj.rating + (i === 0 ? 2 : 0);
    const jitter = () => Math.max(45, Math.min(99, Math.round(base + (rnd() - 0.5) * 22)));
    players.push({
      name,
      number: i + 1,
      pos: POSITIONS[i],
      pace: jitter(),
      shot: i >= 9 ? jitter() + 4 : jitter(),
      pass: i >= 5 && i <= 8 ? jitter() + 3 : jitter(),
      stamina: jitter(),
    });
  }
  return players;
}

export const SQUADS = {};
TEAMS.forEach((t, i) => { SQUADS[t.id] = buildSquad(t, 1234 + i * 777); });

// Tournament: 8 clubs, single-elimination bracket.
export const TOURNAMENT_TEAMS = ['harbour', 'aurora', 'ember', 'cobalt', 'pine', 'summit', 'falcon', 'tide'];

export const DIFFICULTIES = [
  { id: 'amateur', name: 'Amateur', ai: 0.55, label: 'A gentle kickabout.' },
  { id: 'pro', name: 'Professional', ai: 0.8, label: 'A real contest.' },
  { id: 'legend', name: 'Legend', ai: 1.05, label: 'Only for the brave.' },
];

export const MENTALITIES = [
  { id: 'defensive', name: 'Defensive', push: 0.35, label: 'Sit deep, hit on the break.' },
  { id: 'balanced', name: 'Balanced', push: 0.55, label: 'Even shape, pick the moments.' },
  { id: 'attacking', name: 'Attacking', push: 0.8, label: 'Everyone forward, chase goals.' },
];

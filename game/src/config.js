// Pocket Strikers League v2 — configuration, teams, players and constants.
// All teams, players, stadiums and names are original inventions.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// Logical pitch size (the play area inside the canvas, with room for crowd).
export const PITCH = { x: 90, y: 110, w: 1100, h: 580 };
export const GOAL = { w: 150, depth: 34 };
export const BALL_R = 9;
export const PLAYER_R = 14;

// Match lengths in seconds per half (menu choice).
export const HALF_LENGTHS = [60, 90, 120];

// Weather affects the ball: rain slides further, wind pushes it sideways,
// snow slows everything down, fog hides the far end.
export const WEATHERS = [
  { id: 'sunny', name: 'Sunny', icon: '☀', friction: 0.985, wind: 0, label: 'Clear skies, perfect football weather.' },
  { id: 'rain', name: 'Rain', icon: '🌧', friction: 0.995, wind: 0, label: 'Wet pitch — the ball slides further, tackles skid.' },
  { id: 'wind', name: 'Windy', icon: '💨', friction: 0.982, wind: 26, label: 'Strong crosswind — long balls drift.' },
  { id: 'cloud', name: 'Overcast', icon: '☁', friction: 0.984, wind: 8, label: 'Grey skies, a steady breeze.' },
  { id: 'snow', name: 'Snow', icon: '❄', friction: 0.978, wind: 6, label: 'Snow slows the ball — every touch is heavy.' },
  { id: 'fog', name: 'Fog', icon: '🌫', friction: 0.986, wind: 0, label: 'Thick fog — the far end is barely visible.' },
];

// Formations: relative spots (0..1 across the pitch, from own goal to attack).
// Each entry: [x, y] for the 10 outfield players; goalkeeper is separate.
export const FORMATIONS = {
  '4-4-2': [[0.16, 0.20], [0.16, 0.40], [0.16, 0.60], [0.16, 0.80], [0.36, 0.18], [0.36, 0.40], [0.36, 0.60], [0.36, 0.82], [0.62, 0.35], [0.62, 0.65]],
  '4-3-3': [[0.16, 0.20], [0.16, 0.40], [0.16, 0.60], [0.16, 0.80], [0.38, 0.30], [0.38, 0.50], [0.38, 0.70], [0.66, 0.18], [0.68, 0.50], [0.66, 0.82]],
  '3-5-2': [[0.16, 0.28], [0.16, 0.50], [0.16, 0.72], [0.38, 0.12], [0.38, 0.34], [0.38, 0.50], [0.38, 0.66], [0.38, 0.88], [0.64, 0.35], [0.64, 0.65]],
  '5-3-2': [[0.14, 0.12], [0.14, 0.32], [0.14, 0.50], [0.14, 0.68], [0.14, 0.88], [0.40, 0.30], [0.40, 0.50], [0.40, 0.70], [0.66, 0.35], [0.66, 0.65]],
  '3-4-3': [[0.16, 0.28], [0.16, 0.50], [0.16, 0.72], [0.36, 0.14], [0.36, 0.38], [0.36, 0.62], [0.36, 0.86], [0.62, 0.20], [0.66, 0.50], [0.62, 0.80]],
  '4-2-3-1': [[0.16, 0.20], [0.16, 0.40], [0.16, 0.60], [0.16, 0.80], [0.38, 0.35], [0.38, 0.65], [0.62, 0.18], [0.62, 0.50], [0.62, 0.82], [0.70, 0.50]],
};

export const POSITIONS = ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW'];
// Bench slots: a defender, two midfielders, a forward and a reserve keeper.
export const SUB_POSITIONS = ['DF', 'MF', 'MF', 'FW', 'GK'];
export const SQUAD_SIZE = 16;
export const MAX_SUBS = 3;

// Corner routines: where the taker delivers the ball.
export const CORNER_ROUTINES = [
  { id: 'near', name: 'Near post', label: 'Whipped to the near post.' },
  { id: 'far', name: 'Far post', label: 'Floated to the far post.' },
  { id: 'short', name: 'Short corner', label: 'Played short, then crossed low.' },
];

// Twenty original clubs. rating 1..100 drives speed, shot power and AI quality.
function team(id, name, short, home, away, rating, formation, style, stadium, capacity) {
  return { id, name, short, home, away, rating, formation, style, stadium, capacity };
}
export const TEAMS = [
  team('harbour', 'Harbour City FC', 'HAR', '#1e6fd9', '#f4f6f8', 88, '4-3-3', 'Total football: quick passing, high press.', 'Harbourfront Stadium', 28400),
  team('ember', 'Ember Rovers', 'EMB', '#d9381e', '#ffd23f', 85, '4-4-2', 'Direct and fiery, loves a long ball.', 'Ember Park', 24700),
  team('pine', 'Pinewood United', 'PIN', '#1f7a3d', '#ffffff', 82, '4-4-2', 'Solid at the back, deadly on the counter.', 'Pinewood Ground', 18900),
  team('cobalt', 'Cobalt Athletic', 'COB', '#243a8a', '#9fd0ff', 84, '3-5-2', 'Wing-backs fly, midfield overloads.', 'Cobalt Dome', 31200),
  team('sand', 'Sandcastle Town', 'SAN', '#e0a458', '#274156', 76, '5-3-2', 'Parks the bus, then strikes.', 'Castle Sands', 12600),
  team('falcon', 'Falcon City', 'FAL', '#7a2d8b', '#f2e6ff', 80, '4-3-3', 'Young, fast, fearless wingers.', 'Falcon Nest', 21300),
  team('marina', 'Marina Stars', 'MAR', '#0e8a8a', '#ffe9a8', 78, '4-4-2', 'Patient build-up from the back.', 'Marina Bay Arena', 27800),
  team('iron', 'Ironworks FC', 'IRO', '#4a4a4a', '#ff5a3c', 74, '5-3-2', 'Gritty, physical, set-piece specialists.', 'Ironworks Yard', 16400),
  team('aurora', 'Aurora Borealis', 'AUR', '#3fb6c9', '#123a5c', 86, '4-3-3', 'Silky technicians from the far north.', 'Northern Lights Arena', 29500),
  team('cinder', 'Cinder Hill', 'CIN', '#8a2f2f', '#f5d76e', 72, '4-4-2', 'Underdogs with a big heart.', 'Cinder Hill Park', 11200),
  team('tide', 'Tidepool Rovers', 'TID', '#2f6fb2', '#bfe8ff', 79, '3-5-2', 'Flows around you, then floods forward.', 'Tidepool Ground', 14700),
  team('summit', 'Summit Peaks', 'SUM', '#5c7a3a', '#eef3d8', 81, '4-3-3', 'High-altitude stamina, late winners.', 'Summit Arena', 23100),
  team('maple', 'Maple Town FC', 'MAP', '#b3541e', '#f7e8d0', 77, '4-4-2', 'Patient, possession-first football.', 'The Grove', 18400),
  team('volcano', 'Volcano Athletic', 'VOL', '#c22e2e', '#ffd23f', 83, '3-4-3', 'All-out attack from the first whistle.', 'Crater Park', 22100),
  team('juniper', 'Juniper FC', 'JUN', '#2e7d6b', '#ffffff', 75, '4-2-3-1', 'Compact, organised, hard to break down.', 'Juniper Field', 12800),
  team('storm', 'Stormhaven United', 'STO', '#3a5a7a', '#e8f1ff', 81, '4-3-3', 'Fast wings, crosses from everywhere.', 'The Haven', 26900),
  team('copper', 'Copperfield Rovers', 'COP', '#a06a2c', '#ffe9a8', 73, '5-3-2', 'Gritty and direct.', 'Copperworks', 15300),
  team('lakeside', 'Lakeside Athletic', 'LAK', '#2f6fb2', '#bfe8ff', 79, '4-2-3-1', 'Technical midfield, patient build-up.', 'Lakeside Arena', 24600),
  team('meadow', 'Meadowlark FC', 'MEA', '#7a9a3a', '#f5f0d0', 71, '4-4-2', 'Energetic underdogs.', 'The Meadow', 9800),
  team('granite', 'Granite City', 'GRA', '#5a5a6e', '#ffd23f', 80, '3-5-2', 'Rock-solid at the back.', 'The Quarry', 31200),
].map((t) => ({ ...t, id: t.id.trim() }));

// Original player names, one squad per club: 11 starters + 5 substitutes,
// each with pace/shot/pass/stamina and an age (17-35) for career growth.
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
  for (let i = 0; i < SQUAD_SIZE; i += 1) {
    let name;
    do {
      name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
    } while (used.has(name));
    used.add(name);
    const pos = i < 11 ? POSITIONS[i] : SUB_POSITIONS[i - 11];
    const base = teamObj.rating + (i === 0 ? 2 : 0) - (i >= 11 ? 4 : 0);
    const jitter = () => Math.max(45, Math.min(99, Math.round(base + (rnd() - 0.5) * 22)));
    // Ages: keepers oldest, forwards youngest, bench youngest of all.
    let age;
    if (pos === 'GK') age = 24 + Math.floor(rnd() * 11);
    else if (pos === 'DF') age = 20 + Math.floor(rnd() * 13);
    else if (pos === 'MF') age = 19 + Math.floor(rnd() * 13);
    else age = 18 + Math.floor(rnd() * 13);
    if (i >= 11) age = Math.min(age, 17 + Math.floor(rnd() * 8));
    players.push({
      name,
      number: i + 1,
      pos,
      pace: jitter(),
      shot: i >= 9 ? jitter() + 4 : jitter(),
      pass: i >= 5 && i <= 8 ? jitter() + 3 : jitter(),
      stamina: jitter(),
      age,
    });
  }
  return players;
}

export const SQUADS = {};
TEAMS.forEach((t, i) => { SQUADS[t.id] = buildSquad(t, 1234 + i * 777); });

// Overall rating of one player: the mean of the four attributes.
export function overall(p) {
  return Math.round((p.pace + p.shot + p.pass + p.stamina) / 4);
}

// Tournament: 8 clubs, single-elimination bracket.
export const TOURNAMENT_TEAMS = ['harbour', 'aurora', 'ember', 'cobalt', 'pine', 'summit', 'falcon', 'tide'];

// Career league: all twenty clubs, single round-robin (19 rounds).
export const LEAGUE_CLUBS = TEAMS.map((t) => t.id);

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

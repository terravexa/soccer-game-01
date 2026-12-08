// Rich match commentary: varied, context-aware lines for goals, saves,
// misses, fouls, substitutions and the match story, picked with the
// match's own seeded random so replays stay deterministic.
import { pick } from './random.js';

// Pick one line from a pool with the match rng.
export function line(rng, pool) {
  return pool[Math.floor(rng() * pool.length)];
}

export function goalLine(rng, scorer, team, minute, score) {
  const s = `${score[0]}-${score[1]}`;
  return pick(rng, [
    `GOAL! ${scorer} finds the net for ${team} (${minute}') — ${s}!`,
    `GOAL! ${scorer} smashes it home! ${team} lead ${s}.`,
    `GOAL! A beauty from ${scorer} — ${team} ${s} (${minute}').`,
    `GOAL! ${scorer} rises highest and buries it. ${team} ${s}!`,
    `GOAL! The crowd erupts as ${scorer} scores for ${team} — ${s}.`,
    `GOAL! ${scorer} curls it into the corner. ${team} ${s} (${minute}').`,
  ]);
}

export function saveLine(rng, keeper) {
  return pick(rng, [
    `Saved! ${keeper} parries it away.`,
    `What a stop! ${keeper} gets a strong hand to it.`,
    `${keeper} reads it perfectly — saved!`,
    `Denied! ${keeper} dives full stretch to keep it out.`,
  ]);
}

export function missLine(rng, kicker) {
  return pick(rng, [
    `OFF TARGET! ${kicker} blazes it over.`,
    `${kicker} drags it wide — a let-off!`,
    `Just over the bar from ${kicker}!`,
    `${kicker} snatches at it — inches wide.`,
  ]);
}

export function postLine(rng) {
  return pick(rng, [
    'Off the woodwork!',
    'Clang! It comes back off the post!',
    'The frame saves the keeper — off the upright!',
  ]);
}

export function tackleLine(rng, foe, team) {
  return pick(rng, [
    `${foe} wins it back for ${team}.`,
    `${foe} nicks it away — ${team} have it.`,
    `A crunching challenge from ${foe}! ${team} recover.`,
  ]);
}

export function foulLine(rng, tackler, fouled, team) {
  return pick(rng, [
    `Foul! ${tackler} goes through ${fouled} — free kick to ${team}.`,
    `The referee blows! ${tackler} caught ${fouled} late. Free kick, ${team}.`,
    `A clumsy challenge from ${tackler} on ${fouled}. Free kick for ${team}.`,
  ]);
}

export function subLine(rng, incoming, outgoing, team) {
  return pick(rng, [
    `Substitution for ${team}: ${incoming} replaces ${outgoing}.`,
    `${team} make a change — ${incoming} on for the tired ${outgoing}.`,
    `Fresh legs for ${team}: ${incoming} comes on, ${outgoing} makes way.`,
  ]);
}

export function cornerLine(rng, team, routine) {
  const where = routine === 'near' ? 'near post' : routine === 'far' ? 'far post' : 'the edge of the box';
  return pick(rng, [
    `Corner for ${team}! Delivered to the ${where}.`,
    `${team} win a corner — swung in towards the ${where}.`,
  ]);
}

export function weatherLine(rng, weather) {
  if (weather.id === 'snow') return pick(rng, ['Snow is falling over the pitch — every touch is heavy.', 'A white blanket covers the touchlines tonight.']);
  if (weather.id === 'fog') return pick(rng, ['Fog hangs over the far end — the keeper can barely see the halfway line.', 'Thick fog tonight; the far goal is a ghost.']);
  if (weather.id === 'rain') return pick(rng, ['Rain is lashing down — the ball will skid on this surface.', 'A wet night under the lights.']);
  if (weather.id === 'wind') return pick(rng, ['A strong wind swirls across the pitch — long balls will drift.', 'The flags are snapping in the wind.']);
  return pick(rng, ['A perfect night for football under the lights.', 'Clear skies over the stadium tonight.']);
}

// Pre-match preview: names the dangermen so the match has a story.
export function previewLine(rng, home, away, homeStar, awayStar) {
  return pick(rng, [
    `Kick-off! ${home.name} vs ${away.name} — watch ${homeStar} and ${awayStar} tonight.`,
    `Kick-off! ${home.name} host ${away.name}. All eyes on ${homeStar} against ${awayStar}.`,
    `Kick-off! ${home.name} vs ${away.name} — ${homeStar} leads the line for the hosts.`,
  ]);
}

export function halfTimeLine(rng, match) {
  const [a, b] = match.score;
  const total = match.stats[0].poss + match.stats[1].poss;
  const poss = total > 0 ? Math.round((match.stats[0].poss / total) * 100) : 50;
  if (a === b) {
    return pick(rng, [
      `Half-time: level at ${a}-${b}. Possession ${poss}%-${100 - poss}%. Everything to play for.`,
      `Half-time: ${a}-${b}, and neither side has blinked yet.`,
    ]);
  }
  const leader = a > b ? match.teams[0].name : match.teams[1].name;
  return pick(rng, [
    `Half-time: ${leader} lead ${a}-${b} and hold ${a > b ? poss : 100 - poss}% of the ball.`,
    `Half-time: ${a}-${b} to ${leader}. The second half promises more.`,
  ]);
}

export function fullTimeLine(rng, match) {
  const [a, b] = match.score;
  const w = match.winner;
  if (w === -1) return `Full-time: honours even, ${a}-${b}.`;
  const name = match.teams[w].name;
  return pick(rng, [
    `Full-time: ${name} win ${a}-${b}!`,
    `Full-time: ${name} take it ${a}-${b} — a famous win!`,
    `The whistle goes: ${name} win ${a}-${b}.`,
  ]);
}

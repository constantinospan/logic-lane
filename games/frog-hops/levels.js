// Frog Hops' ladder (D14, D32): what each level asks for. The generator builds puzzles to these rules and the unit tests
// check every puzzle stays inside them (D12).
//
// Three bands of 10 levels (Easy 1, Medium 11, Hard 21): small hops of 1 up to 10, then one big jump up to 10, then one
// big jump up to 20. In each band the missing landing comes first, then the hop, then the start. Each part starts
// forward (adding), then back (taking away), then both mixed.

/** @typedef {'landing' | 'hop' | 'start'} Missing  Which part of `start ± hop = landing` she finds. */
/** @typedef {'+' | '-'} Dir  Forward (adding) or back (taking away). */
/** @typedef {'hops' | 'jump'} Look  hops: one small arc per 1, to count. jump: one big arc. */

/**
 * @typedef {object} Rules
 * @property {Look} look
 * @property {10 | 20} top  The number line goes from 0 to this, and every number in the sum stays inside it.
 * @property {Missing} missing
 * @property {Dir[]} dirs  The directions a puzzle can take.
 * @property {[number, number]} hop  How far the frog hops: [min, max].
 * @property {boolean} over10  The bigger of the start and the landing is 11 or more (the up-to-20 band).
 */

const F = /** @type {Dir[]} */ (['+']);
const B = /** @type {Dir[]} */ (['-']);
const FB = /** @type {Dir[]} */ (['+', '-']);

/**
 * One band of 10 levels: landing (4 levels), hop (3), start (3).
 * @param {Look} look
 * @param {10 | 20} top
 * @param {[number, number]} warmUp  The hop range of the band's first level.
 * @param {[number, number]} hop  The hop range of the rest of the band.
 * @returns {Rules[]}
 */
function band(look, top, warmUp, hop) {
  const over10 = top === 20;
  /** @type {[Missing, Dir[], [number, number]][]} */
  const rows = [
    ['landing', F, warmUp], ['landing', F, hop], ['landing', B, hop], ['landing', FB, hop],
    ['hop', F, hop], ['hop', B, hop], ['hop', FB, hop],
    ['start', F, hop], ['start', B, hop], ['start', FB, hop],
  ];
  return rows.map(([missing, dirs, range]) => ({ look, top, missing, dirs, hop: range, over10 }));
}

/**
 * The ladder, index 0 = level 1. Each band is 10 levels: the landing (4 levels: forward with small hops, forward,
 * back, both), the hop (3: forward, back, both), then the start (3: forward, back, both).
 *
 * | Levels | Look                | Numbers                     | Hop  | First level's hop |
 * |--------|---------------------|-----------------------------|------|-------------------|
 * | 1–10   | small hops of 1     | 0 to 10                     | 1–5  | 1–3               |
 * | 11–20  | one big jump        | 0 to 10                     | 2–9  | 2–5               |
 * | 21–30  | one big jump        | 0 to 20, one of them 11+    | 3–12 | 3–6               |
 *
 * @type {Rules[]}
 */
export const LEVELS = [
  ...band('hops', 10, [1, 3], [1, 5]),
  ...band('jump', 10, [2, 5], [2, 9]),
  ...band('jump', 20, [3, 6], [3, 12]),
];

/**
 * The rules for a level. Above the top level, puzzles keep level 30's rules (endless, D14).
 * @param {number} level
 * @returns {Rules}
 */
export function rulesFor(level) {
  const i = Math.min(Math.max(1, Math.floor(level)), LEVELS.length) - 1;
  return LEVELS[i];
}

/**
 * What 🔊 reads, and what the puzzle asks.
 * @param {Missing} missing
 * @param {Look} look
 * @returns {string}
 */
export function ask(missing, look) {
  switch (missing) {
    case 'landing': return 'Where does the frog land?';
    case 'hop': return look === 'hops' ? 'How many hops?' : 'How far does the frog jump?';
    case 'start': return 'Where did the frog start?';
  }
}

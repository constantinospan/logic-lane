// Shape Sorter's ladder (D14, D33): how many bins and things each level has. The generator builds puzzles to these rules
// and the unit tests check every puzzle stays inside them (D12).

import { NAMES } from './things.js';

/** @typedef {import('./things.js').Names} Names */
/** @typedef {import('./things.js').Shape} Shape */

/**
 * @typedef {object} Rules
 * @property {number} bins  How many shape bins (2 to 5).
 * @property {number} things  How many things to sort.
 * @property {number} lookalikes  How many of them are look-alikes (orange, candle, brick…).
 * @property {boolean} more  Things past the first one of each shape may come in.
 * @property {Names} names
 */

/** The most things one bin gets in a puzzle. */
export const MAX_PER_BIN = 2;

/** The first level with real names (sphere, cylinder, cuboid), where Hard starts. */
export const REAL_FROM = 21;

/** @type {[number, number, number][]} [bins, things, look-alikes] for levels 1 to 30. */
const ROWS = [
  [2, 2, 0], [2, 2, 0], [2, 3, 0], [2, 3, 0],
  [3, 3, 0], [3, 3, 0], [3, 4, 0], [3, 4, 0],
  [4, 4, 0], [4, 4, 0], [4, 5, 0], [4, 5, 0],
  [5, 5, 0], [5, 5, 0], [5, 6, 0], [5, 6, 0], [5, 6, 0], [5, 7, 0], [5, 7, 0], [5, 7, 0],
  [5, 6, 0], [5, 6, 0], [5, 7, 0], [5, 7, 1], [5, 8, 1], [5, 8, 1], [5, 8, 2], [5, 8, 2], [5, 8, 3], [5, 8, 3],
];

/**
 * The ladder, index 0 = level 1. Bins grow first, then things, then look-alikes come in.
 *
 * | Levels | Bins | Things | Look-alikes | Names  |
 * |--------|------|--------|-------------|--------|
 * | 1–2    | 2    | 2      | 0           | simple (first things only) |
 * | 3–4    | 2    | 3      | 0           | simple |
 * | 5–8    | 3    | 3, 4   | 0           | simple |
 * | 9–12   | 4    | 4, 5   | 0           | simple |
 * | 13–20  | 5    | 5 to 7 | 0           | simple |
 * | 21–23  | 5    | 6, 7   | 0           | real   |
 * | 24–30  | 5    | 7, 8   | 1 to 3      | real   |
 *
 * @type {Rules[]}
 */
export const LEVELS = ROWS.map(([bins, things, lookalikes], i) => ({
  bins, things, lookalikes, more: i + 1 >= 3, names: i + 1 >= REAL_FROM ? 'real' : 'simple',
}));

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
 * What 🔊 reads: the bins' names, in the order they are on screen ("Ball or box?").
 * @param {Shape[]} bins
 * @param {Names} names
 * @returns {string}
 */
export function ask(bins, names) {
  const words = bins.map((s) => NAMES[names][s]);
  const last = words.pop();
  const text = words.length ? `${words.join(', ')} or ${last}?` : `${last}?`;
  return text[0].toUpperCase() + text.slice(1);
}

/** What 🔊 reads before the bins are drawn, and what it says first once they are. */
export const START = 'Put each one in its shape.';

/**
 * What 🔊 reads on a puzzle: what to do, then the bins' names ("Put each one in its shape. Ball or box?").
 * @param {Shape[]} bins
 * @param {Names} names
 * @returns {string}
 */
export function spoken(bins, names) {
  return `${START} ${ask(bins, names)}`;
}

// Shape Sorter's puzzles (D12, D33): the answer first (which bins, and how many things go in each), then the things
// that fill them, inside the level's rules. Then the solver reads the finished puzzle back and must find one bin for
// every thing, with every bin used.

import { MAX_PER_BIN, rulesFor } from './levels.js';
import { SHAPES, THINGS } from './things.js';
import { solve } from './solve.js';

/** @typedef {import('./things.js').Shape} Shape */
/** @typedef {import('./things.js').Names} Names */

/**
 * One puzzle: plain JSON, so it can be saved.
 * @typedef {object} Puzzle
 * @property {Names} names
 * @property {Shape[]} bins  The bins, left to right.
 * @property {string[]} things  Thing ids, in the order they are shown.
 */

/**
 * Build a puzzle for a level.
 * @param {number} level
 * @param {import('../../js/core/rng.js').Rng} rng
 * @returns {{ puzzle: Puzzle, homes: number[] }}
 */
export function generate(level, rng) {
  const rules = rulesFor(level);
  const bins = rng.shuffle(SHAPES).slice(0, rules.bins);

  // How many things each bin gets: one each, then the rest, never more than MAX_PER_BIN.
  const counts = bins.map(() => 1);
  for (let left = rules.things - rules.bins; left > 0; left--) {
    const open = counts.flatMap((c, b) => (c < MAX_PER_BIN ? [b] : []));
    counts[rng.pick(open)]++;
  }

  // The look-alikes first, each in a bin with room for it, then the usual things for the rest.
  /** @type {string[][]} */
  const chosen = bins.map(() => []);
  const lookalikes = rng.shuffle(THINGS.filter((t) => t.tier === 'lookalike' && bins.includes(t.shape)));
  let wanted = rules.lookalikes;
  for (const t of lookalikes) {
    if (wanted === 0) break;
    const b = bins.indexOf(t.shape);
    if (chosen[b].length >= counts[b]) continue;
    chosen[b].push(t.id);
    wanted--;
  }
  bins.forEach((shape, b) => {
    const usual = THINGS.filter((t) => t.shape === shape && (t.tier === 'easy' || (rules.more && t.tier === 'more')));
    for (const t of rng.shuffle(usual).slice(0, counts[b] - chosen[b].length)) chosen[b].push(t.id);
  });

  /** @type {Puzzle} */
  const puzzle = { names: rules.names, bins, things: rng.shuffle(chosen.flat()) };
  const { ok, homes } = solve(puzzle);
  if (!ok || wanted > 0 || puzzle.things.length !== rules.things) {
    throw new Error(`shape-sorter: a puzzle that doesn't read back (level ${level})`); // never: the tests prove it
  }
  return { puzzle, homes };
}

// Make 10's puzzles (D12, D30): the answer is picked first, then the frame and the sum are built around it, then the
// solver reads the finished puzzle back from what's on screen and must find that one answer.

import { BOXES, FRAME, rulesFor } from './levels.js';
import { solve } from './solve.js';

/** @typedef {import('./levels.js').Form} Form */
/** @typedef {import('./levels.js').Show} Show */

/**
 * One puzzle: plain JSON, so it can be saved.
 * @typedef {object} Puzzle
 * @property {number} total  The number to make (10, or 5 to 9).
 * @property {number} given  The number she's given (the counters, and `a` in the sum).
 * @property {number} answer  How many more make the total.
 * @property {Show} show
 * @property {Form} form
 * @property {boolean[]} cells  One per space the frame uses (`total` of them): true has a counter.
 * @property {number[] | null} choices  The answer boxes, or null for the pad.
 */

/**
 * Build a puzzle for a level.
 * @param {number} level
 * @param {import('../../js/core/rng.js').Rng} rng
 * @returns {{ puzzle: Puzzle }}
 */
export function generate(level, rng) {
  const rules = rulesFor(level);
  const total = rng.pick(rules.totals);
  // The answer first: how many more she needs.
  const answer = rng.int(rules.missing[0], Math.min(rules.missing[1], total - 1));
  const given = total - answer;

  // The frame: counters in reading order (top row first), or anywhere.
  const order = Array.from({ length: total }, (_, i) => i);
  const filled = new Set((rules.scatter ? rng.shuffle(order) : order).slice(0, given));
  const cells = order.map((i) => filled.has(i));

  const form = rng.pick(rules.forms);

  /** @type {number[] | null} */
  let choices = null;
  if (rules.boxes) {
    // Near the answer, so counting is what tells them apart. Never 0, never more than the frame.
    const near = [answer - 2, answer - 1, answer + 1, answer + 2].filter((n) => n >= 1 && n <= FRAME);
    choices = rng.shuffle([answer, ...rng.shuffle(near).slice(0, BOXES - 1)]);
  }

  /** @type {Puzzle} */
  const puzzle = { total, given, answer, show: rules.show, form, cells, choices };
  const read = solve(puzzle);
  if (read.answer !== answer || (choices && read.matches.length !== 1)) {
    throw new Error(`make-ten: a puzzle that doesn't read back (level ${level})`); // never: the tests prove it
  }
  return { puzzle };
}

// Frog Hops' puzzles (D12, D32): the answer is picked first, then a start, hop and landing that give it, inside the
// level's rules. Then the solver reads the finished puzzle back from what's on screen and must find that one answer.

import { rulesFor } from './levels.js';
import { solve } from './solve.js';

/** @typedef {import('./levels.js').Look} Look */
/** @typedef {import('./levels.js').Dir} Dir */
/** @typedef {import('./levels.js').Missing} Missing */

/**
 * One puzzle: plain JSON, so it can be saved. `start ± hop = landing`.
 * @typedef {object} Puzzle
 * @property {Look} look
 * @property {10 | 20} top  The number line goes from 0 to this.
 * @property {Dir} dir
 * @property {number} start  Where the frog starts.
 * @property {number} hop  How far it hops.
 * @property {number} landing  Where it lands.
 * @property {Missing} missing
 * @property {number} answer  The missing number.
 */

/**
 * Every start, hop and landing the rules allow for one direction.
 * @param {import('./levels.js').Rules} rules
 * @param {Dir} dir
 * @returns {{ start: number, hop: number, landing: number }[]}
 */
export function allowed(rules, dir) {
  const out = [];
  for (let hop = rules.hop[0]; hop <= rules.hop[1]; hop++) {
    for (let start = 0; start <= rules.top; start++) {
      const landing = dir === '+' ? start + hop : start - hop;
      if (landing < 0 || landing > rules.top) continue;
      if (rules.over10 && Math.max(start, landing) < 11) continue;
      out.push({ start, hop, landing });
    }
  }
  return out;
}

/**
 * Build a puzzle for a level.
 * @param {number} level
 * @param {import('../../js/core/rng.js').Rng} rng
 * @returns {{ puzzle: Puzzle }}
 */
export function generate(level, rng) {
  const rules = rulesFor(level);
  const dir = rng.pick(rules.dirs);
  const sums = allowed(rules, dir);
  // The answer first: every answer these rules can give is as likely as the others.
  const answers = [...new Set(sums.map((s) => s[rules.missing]))].sort((a, b) => a - b);
  const answer = rng.pick(answers);
  // Then a sum around it.
  const { start, hop, landing } = rng.pick(sums.filter((s) => s[rules.missing] === answer));

  /** @type {Puzzle} */
  const puzzle = { look: rules.look, top: rules.top, dir, start, hop, landing, missing: rules.missing, answer };
  if (solve(puzzle).answer !== answer) {
    throw new Error(`frog-hops: a puzzle that doesn't read back (level ${level})`); // never: the tests prove it
  }
  return { puzzle };
}

// Seesaw (D31): a seesaw with 3 pegs each side, held level by props until she taps Go. "Which way will it tip?",
// then "Make it level" with blocks, then mystery bags she weighs. Our own physics: weight × distance.

import { generate } from './generate.js';
import { ASK, rulesFor } from './levels.js';
import { mountView } from './view.js';

/**
 * What 🔊 reads at a level. Levels with both kinds of puzzle start with the guess words; the puzzle on screen says its
 * own straight away.
 * @param {number} level
 * @returns {string}
 */
function instruction(level) {
  const rules = rulesFor(level);
  if (rules.bag) return ASK.bag;
  return rules.kinds.includes('guess') ? ASK.guess : ASK.level;
}

/** @type {import('../../js/core/games.js').Game} */
const seesaw = {
  id: 'seesaw',
  title: 'Seesaw',
  icon: '⚖️',
  version: 1,
  ladder: { levels: 30, puzzlesPerLevel: 3, starts: { easy: 1, medium: 11, hard: 21 } },
  instruction,
  createPuzzle: (level, rng) => generate(level, rng).puzzle,
  mount: (el, puzzle, api) => mountView(el, puzzle, api),
};

export default seesaw;

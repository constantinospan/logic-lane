// Frog Hops (D32): a frog hops along a number line, and she finds the missing start, hop or landing of
// `start + hop = landing` (forward) or `start − hop = landing` (back). Small hops of 1 to count first, then one big
// jump, then numbers up to 20. She answers on our own 0 to 20 pad.

import { generate } from './generate.js';
import { ask, rulesFor } from './levels.js';
import { mountView } from './view.js';

/** @type {import('../../js/core/games.js').Game} */
const frogHops = {
  id: 'frog-hops',
  title: 'Frog Hops',
  icon: '🐸',
  version: 1,
  ladder: { levels: 30, puzzlesPerLevel: 1, starts: { easy: 1, medium: 11, hard: 21 } },
  instruction: (level) => {
    const { missing, look } = rulesFor(level);
    return ask(missing, look);
  },
  createPuzzle: (level, rng) => generate(level, rng).puzzle,
  mount: (el, puzzle, api) => mountView(el, puzzle, api),
};

export default frogHops;

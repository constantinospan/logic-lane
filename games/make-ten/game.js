// Make 10 (D30): how many more make 10? A ten-frame with some counters, then the sum, then the number only, then
// 10 = 3 + _, and at the top making 5 to 9. She answers with big boxes on the first levels, then a 0 to 10 pad.

import { generate } from './generate.js';
import { ask, rulesFor } from './levels.js';
import { mountView } from './view.js';

/** @type {import('../../js/core/games.js').Game} */
const makeTen = {
  id: 'make-ten',
  title: 'Make 10',
  icon: '🔟',
  version: 1,
  ladder: { levels: 30, puzzlesPerLevel: 3, starts: { easy: 1, medium: 11, hard: 21 } },
  // Levels with one total say it. Make 5 to 9 levels say "more"; the puzzle on screen then says its own total.
  instruction: (level) => {
    const { totals } = rulesFor(level);
    return totals.length === 1 ? ask(totals[0]) : 'How many more? Tap it.';
  },
  createPuzzle: (level, rng) => generate(level, rng).puzzle,
  mount: (el, puzzle, api) => mountView(el, puzzle, api),
};

export default makeTen;

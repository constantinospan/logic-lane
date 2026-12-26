// Shape Sorter (D33): put each everyday thing into the bin with its 3D shape: ball, tube, box, cone or cube (sphere,
// cylinder, cuboid, cone and cube from level 21). Drag it onto a bin, or tap it and then the bin.

import { generate } from './generate.js';
import { START } from './levels.js';
import { mountView } from './view.js';

/** @type {import('../../js/core/games.js').Game} */
const shapeSorter = {
  id: 'shape-sorter',
  title: 'Shape Sorter',
  icon: '📦',
  version: 1,
  ladder: { levels: 30, puzzlesPerLevel: 1, starts: { easy: 1, medium: 11, hard: 21 } },
  instruction: () => START,
  createPuzzle: (level, rng) => generate(level, rng).puzzle,
  mount: (el, puzzle, api) => mountView(el, puzzle, api),
};

export default shapeSorter;

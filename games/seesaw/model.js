// Seesaw's physics (D31): our own few lines, no engine. Each side pushes down with weight × distance from the middle
// (the plank is balanced on its middle, so its own weight cancels out). The side that pushes more goes down until its
// end touches the ground; equal pushes stay level. This is the real rule for a seesaw, so it never teaches her
// something false.

/** @typedef {'left' | 'level' | 'right'} Tip */

/**
 * One thing she can see: a block (weight = its dots) or a mystery bag.
 * @typedef {object} Piece
 * @property {number} w  Weight: dots on a block, or the bag's hidden weight.
 * @property {boolean} bag  A mystery bag.
 * @property {boolean} fixed  Fixed on the seesaw (a pin): she can't move it.
 * @property {number} at  Where it starts: a peg (-3 to -1 on the left, 1 to 3 on the right), or 0 for the tray.
 */

/**
 * One puzzle: plain JSON, so it can be saved.
 * @typedef {object} Puzzle
 * @property {import('./levels.js').Kind} kind
 * @property {Piece[]} pieces  Fixed pieces first, then the tray.
 * @property {Tip | null} answer  "Which way?" puzzles: what really happens. Null on "make it level".
 */

/** @type {Tip[]} */
export const TIPS = ['left', 'level', 'right'];

/**
 * What the seesaw does with these pieces at these spots.
 * @param {readonly Piece[]} pieces
 * @param {readonly number[]} [spots]  Where each piece is now (default: where it starts). 0 = in the tray.
 * @returns {Tip}
 */
export function tipOf(pieces, spots) {
  let push = 0; // left is negative
  pieces.forEach((p, i) => {
    push += p.w * (spots ? spots[i] : p.at);
  });
  return push < 0 ? 'left' : push > 0 ? 'right' : 'level';
}

/**
 * What a child who only counts the weight on each side would say (distance ignored).
 * @param {readonly Piece[]} pieces
 * @returns {Tip}
 */
export function tipByWeight(pieces) {
  let push = 0;
  for (const p of pieces) push += p.w * Math.sign(p.at);
  return push < 0 ? 'left' : push > 0 ? 'right' : 'level';
}

/**
 * A short description for screen readers, built from the puzzle's own numbers. Bags don't say their weight.
 * @param {readonly Piece[]} pieces
 * @param {readonly number[]} spots
 * @param {boolean} [reveal]  Say the bag's weight (once it's weighed).
 * @returns {string}
 */
export function describe(pieces, spots, reveal = false) {
  /** @param {number} sign */
  const side = (sign) => {
    /** @type {string[]} */
    const parts = [];
    for (const d of [1, 2, 3]) {
      const here = pieces.filter((_, i) => spots[i] === sign * d);
      if (!here.length) continue;
      const things = here.map((p) => (p.bag ? (reveal ? `a bag of ${p.w}` : 'a bag') : `${p.w} dot${p.w > 1 ? 's' : ''}`));
      parts.push(`${things.join(' and ')} on peg ${d}`);
    }
    return parts.length ? parts.join(', ') : 'nothing';
  };
  return `Seesaw. Left: ${side(-1)}. Right: ${side(1)}.`;
}

// Seesaw's solver (D12): reads a puzzle from what's on screen, without trusting how it was made. "Which way?" puzzles:
// it works out how the seesaw tips. "Make it level": it tries every way to put the tray blocks on the pegs (each one on
// any of the 6 pegs or left in the tray; a few thousand ways at most) and lists the ones that balance.

import { tipOf } from './model.js';

/** @typedef {import('./model.js').Piece} Piece */
/** @typedef {import('./model.js').Puzzle} Puzzle */

/** Every spot a block can be: the tray, then the pegs. */
export const SPOTS = [0, -3, -2, -1, 1, 2, 3];

/**
 * Every way to place the movable pieces that makes the seesaw level.
 * @param {readonly Piece[]} pieces
 * @param {{ limit?: number, only?: (spots: number[]) => boolean }} [options]  Stop after `limit` answers; keep only
 *   answers that pass `only`.
 * @returns {number[][]}  Each answer: a spot for every piece (fixed pieces keep theirs).
 */
export function solutions(pieces, { limit = Infinity, only } = {}) {
  const movable = pieces.flatMap((p, i) => (p.fixed ? [] : [i]));
  const spots = pieces.map((p) => (p.fixed ? p.at : 0));
  /** @type {number[][]} */
  const found = [];
  /** @param {number} k */
  const walk = (k) => {
    if (found.length >= limit) return;
    if (k === movable.length) {
      if (tipOf(pieces, spots) === 'level' && (!only || only(spots))) found.push(spots.slice());
      return;
    }
    for (const s of SPOTS) {
      spots[movable[k]] = s;
      walk(k + 1);
    }
    spots[movable[k]] = 0;
  };
  walk(0);
  return found;
}

/**
 * What the screen says about a puzzle.
 * @param {Puzzle} p
 * @returns {{ tip: import('./model.js').Tip, solvable: boolean }}  `tip`: what happens if she presses Go now.
 */
export function solve(p) {
  const tip = tipOf(p.pieces);
  const solvable = p.kind === 'guess' ? true : solutions(p.pieces, { limit: 1 }).length > 0;
  return { tip, solvable };
}

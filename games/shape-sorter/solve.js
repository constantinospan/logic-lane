// Shape Sorter's solver (D12): reads a puzzle from what's on screen (the bins and the things), without trusting how it
// was made. Every thing must have exactly one bin of its shape, and every bin must get at least one thing, so each bin
// choice matters.

import { thingOf } from './things.js';

/** @typedef {import('./generate.js').Puzzle} Puzzle */

/**
 * @param {Pick<Puzzle, 'bins' | 'things'>} p
 * @returns {{ ok: boolean, homes: number[] }}  `homes[i]`: the bin thing `i` goes in, or -1 if none or several fit.
 */
export function solve(p) {
  const fits = p.things.map((id) => {
    const shape = thingOf(id)?.shape;
    return p.bins.flatMap((s, b) => (s === shape ? [b] : []));
  });
  const homes = fits.map((f) => (f.length === 1 ? f[0] : -1));
  const ok = p.things.length > 0
    && homes.every((h) => h >= 0)
    && p.bins.every((_, b) => homes.includes(b))
    && new Set(p.things).size === p.things.length
    && new Set(p.bins).size === p.bins.length;
  return { ok, homes };
}

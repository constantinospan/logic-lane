// Frog Hops' solver (D12): reads a puzzle from what's on screen, without trusting how it was made. It tries every
// number on the pad in the `?` of the sum and keeps the ones that make the sum true with every number on the line
// (0 to the line's top). It also checks the drawing (the arcs) shows the same hop as the sum.

/** @typedef {import('./generate.js').Puzzle} Puzzle */

/** The biggest number on the pad. */
export const PAD_MAX = 20;

/**
 * The puzzle's three numbers, with `n` in the missing place.
 * @param {Pick<Puzzle, 'start' | 'hop' | 'landing' | 'missing'>} p
 * @param {number} n
 * @returns {{ start: number, hop: number, landing: number }}
 */
export function fill(p, n) {
  return {
    start: p.missing === 'start' ? n : p.start,
    hop: p.missing === 'hop' ? n : p.hop,
    landing: p.missing === 'landing' ? n : p.landing,
  };
}

/**
 * The arcs drawn over the line, as [from, to] pairs: one per 1 for small hops, one for a big jump.
 * @param {Pick<Puzzle, 'look' | 'dir' | 'start' | 'hop'>} p
 * @returns {[number, number][]}
 */
export function arcs(p) {
  const step = p.dir === '+' ? 1 : -1;
  if (p.look === 'jump') return [[p.start, p.start + step * p.hop]];
  return Array.from({ length: p.hop }, (_, i) => [p.start + step * i, p.start + step * (i + 1)]);
}

/**
 * @param {Pick<Puzzle, 'look' | 'top' | 'dir' | 'start' | 'hop' | 'landing' | 'missing'>} p
 * @returns {{ answer: number | undefined, answers: number[] }}  `answers`: every pad number that fits.
 */
export function solve(p) {
  /** @type {number[]} */
  const answers = [];
  for (let n = 0; n <= PAD_MAX; n++) {
    const { start, hop, landing } = fill(p, n);
    const onLine = [start, landing].every((x) => x >= 0 && x <= p.top);
    const adds = p.dir === '+' ? start + hop === landing : start - hop === landing;
    if (onLine && hop >= 1 && adds) answers.push(n);
  }
  // The drawing must show the same thing: arcs that join up, from the start to the landing, one per 1 for small hops.
  const drawn = arcs(p);
  const joined = drawn.every(([, to], i) => i === drawn.length - 1 || drawn[i + 1][0] === to);
  const agrees = drawn.length > 0 && joined && drawn[0][0] === p.start && drawn[drawn.length - 1][1] === p.landing
    && (p.look === 'jump' || drawn.every(([from, to]) => Math.abs(to - from) === 1));
  const answer = agrees && answers.length === 1 ? answers[0] : undefined;
  return { answer, answers };
}

/**
 * The sum as she sees it, left to right: numbers, the sign, `=`, and `null` for the missing number.
 * @param {Pick<Puzzle, 'dir' | 'start' | 'hop' | 'landing' | 'missing'>} p
 * @returns {(number | string | null)[]}
 */
export function sumParts(p) {
  /** @param {'start' | 'hop' | 'landing'} part */
  const n = (part) => (p.missing === part ? null : p[part]);
  return [n('start'), p.dir === '+' ? '+' : '−', n('hop'), '=', n('landing')];
}

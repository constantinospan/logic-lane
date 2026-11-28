// Make 10's solver (D12): reads a puzzle from what's on screen, without trusting how it was made. With dots, it counts
// the empty spaces. With a sum, it takes the given number away from the total. When both are on screen they must agree.

/** @typedef {import('./generate.js').Puzzle} Puzzle */

/**
 * @param {Pick<Puzzle, 'show' | 'cells' | 'total' | 'given' | 'choices'>} p
 * @returns {{ answer: number | undefined, matches: number[] }}  `matches`: the answer boxes that hold the answer.
 */
export function solve(p) {
  /** @type {number[]} */
  const reads = [];
  if (p.show !== 'sum') reads.push(p.cells.filter((c) => !c).length);
  if (p.show !== 'dots') reads.push(p.total - p.given);
  const answer = reads.length && reads.every((r) => r === reads[0]) && reads[0] >= 0 ? reads[0] : undefined;
  const matches = (p.choices ?? []).flatMap((c, i) => (answer !== undefined && c === answer ? [i] : []));
  return { answer, matches };
}

/**
 * The sum as she sees it, left to right: numbers, signs, and `null` for the missing number.
 * @param {Pick<Puzzle, 'form' | 'total' | 'given'>} p
 * @returns {(number | string | null)[]}
 */
export function sumParts(p) {
  const { total: T, given: a } = p;
  switch (p.form) {
    case 'a+_=T': return [a, '+', null, '=', T];
    case '_+a=T': return [null, '+', a, '=', T];
    case 'T=a+_': return [T, '=', a, '+', null];
    case 'T=_+a': return [T, '=', null, '+', a];
  }
}

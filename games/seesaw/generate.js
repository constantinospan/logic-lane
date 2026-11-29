// Seesaw's puzzles (D12, D31). "Which way?": the answer (left, level or right) is picked first, then blocks are put
// on until the seesaw really does that. "Make it level": a balanced seesaw is built first (the fixed blocks and the
// generator's own answer), then the answer's blocks go into the tray with any spares. Bags: the answer's blocks are
// placed first and the bag gets the weight that balances them. The solver then reads every puzzle back.

import { BAG_WEIGHTS, DISTANCES, rulesFor } from './levels.js';
import { TIPS, tipByWeight, tipOf } from './model.js';
import { solutions, solve } from './solve.js';

/** @typedef {import('./model.js').Piece} Piece */
/** @typedef {import('./model.js').Puzzle} Puzzle */
/** @typedef {import('./levels.js').Rules} Rules */
/** @typedef {import('../../js/core/rng.js').Rng} Rng */

/** How many layouts to try before using a fixed one (never seen in tests). */
export const TRIES = 500;

/** @param {number} w @param {number} at @param {Partial<Piece>} [extra] @returns {Piece} */
const piece = (w, at, extra) => ({ w, bag: false, fixed: true, at, ...extra });

/** Used only if every try fails, so endless play never breaks. @type {Record<'guess' | 'level' | 'bag', Puzzle>} */
export const FALLBACK = {
  guess: { kind: 'guess', pieces: [piece(1, -3), piece(1, 1)], answer: 'left' },
  level: { kind: 'level', pieces: [piece(1, -2), piece(1, 0, { fixed: false })], answer: null },
  bag: {
    kind: 'level',
    pieces: [piece(2, -1, { bag: true }), piece(1, 0, { fixed: false }), piece(2, 0, { fixed: false }),
      piece(3, 0, { fixed: false })],
    answer: null,
  },
};

/** @param {Rng} rng @returns {number} -1 (left) or 1 (right) */
const side = (rng) => rng.pick([-1, 1]);

/**
 * Left side first, then right, each from the middle out, so the order on screen is the same every time.
 * @param {Piece} a @param {Piece} b
 */
const byPlace = (a, b) => a.at - b.at || a.w - b.w;

/**
 * A "which way?" puzzle, or null to try again.
 * @param {Rules} rules
 * @param {import('./model.js').Tip} answer
 * @param {boolean | null} trick  Must counting dots give the wrong answer (true), the right one (false), or either?
 * @param {Rng} rng
 * @returns {Puzzle | null}
 */
function makeGuess(rules, answer, trick, rng) {
  const g = /** @type {import('./levels.js').GuessRules} */ (rules.guess);
  const distance = g.sameDistance ? rng.pick(g.distances) : 0;
  /** @type {Piece[]} */
  const pieces = [];
  for (const sign of [-1, 1]) {
    const n = rng.int(g.perSide[0], g.perSide[1]);
    for (let k = 0; k < n; k++) pieces.push(piece(rng.pick(rules.weights), sign * (distance || rng.pick(g.distances))));
  }
  if (tipOf(pieces) !== answer) return null;
  if (trick !== null && (tipByWeight(pieces) !== answer) !== trick) return null;
  return { kind: 'guess', pieces: pieces.sort(byPlace), answer };
}

/**
 * The tray: the answer's blocks and the spares, mixed up.
 * @param {number[]} weights
 * @param {Rng} rng
 * @returns {Piece[]}
 */
const tray = (weights, rng) => rng.shuffle(weights).map((w) => piece(w, 0, { fixed: false }));

/**
 * Does the answer use the distances the way the rules say?
 * @param {import('./levels.js').Answer} style
 * @param {Piece[]} fixed
 * @param {Piece[]} placed  The answer's blocks, at their pegs.
 */
function answerFits(style, fixed, placed) {
  if (style === 'any') return true;
  const theirs = (/** @type {Piece} */ b) => fixed.filter((f) => Math.sign(f.at) === -Math.sign(b.at))
    .map((f) => Math.abs(f.at));
  if (style === 'mirror') return placed.every((b) => theirs(b).includes(Math.abs(b.at)));
  return placed.some((b) => !theirs(b).includes(Math.abs(b.at))); // apart
}

/**
 * A "make it level" puzzle with blocks only, or null to try again.
 * @param {Rules} rules
 * @param {Rng} rng
 * @returns {{ puzzle: Puzzle, solution: number[] } | null}
 */
function makeLevel(rules, rng) {
  const L = /** @type {import('./levels.js').LevelRules} */ (rules.level);
  const nFixed = rng.int(L.fixed[0], L.fixed[1]);
  const first = side(rng);
  const fixed = Array.from({ length: nFixed }, (_, k) =>
    piece(rng.pick(L.fixedWeights ?? rules.weights), (L.bothSides && k % 2 ? -first : first) * rng.pick(L.distances)));
  const nPlace = rng.int(L.place[0], L.place[1]);
  const placed = Array.from({ length: nPlace }, () => piece(rng.pick(rules.weights), side(rng) * rng.pick(DISTANCES)));
  if (tipOf([...fixed, ...placed]) !== 'level' || tipOf(fixed) === 'level') return null;
  if (!answerFits(L.answer, fixed, placed)) return null;
  const spares = Array.from({ length: L.spares }, () => rng.pick(rules.weights));
  return build(fixed.sort(byPlace), placed, spares, rng);
}

/**
 * A puzzle with a mystery bag, or null to try again.
 * @param {Rules} rules
 * @param {Rng} rng
 * @returns {{ puzzle: Puzzle, solution: number[] } | null}
 */
function makeBag(rules, rng) {
  const B = /** @type {import('./levels.js').BagRules} */ (rules.bag);
  const bagAt = side(rng) * rng.pick(B.distances);
  const extra = Array.from({ length: B.extra }, () => piece(rng.pick(rules.weights), side(rng) * rng.pick(DISTANCES)));

  // The answer's blocks first: from the fixed tray (some of them), or new ones.
  /** @type {Piece[]} */
  let placed;
  /** @type {number[]} */
  let spares = [];
  if (B.tray) {
    const used = rng.shuffle(B.tray).slice(0, rng.int(1, B.tray.length));
    placed = used.map((w) => piece(w, B.answer === 'mirror' ? -bagAt : side(rng) * rng.pick(DISTANCES)));
    const rest = B.tray.slice();
    for (const w of used) rest.splice(rest.indexOf(w), 1);
    spares = rest;
  } else {
    placed = Array.from({ length: rng.int(B.place[0], B.place[1]) },
      () => piece(rng.pick(rules.weights), side(rng) * rng.pick(DISTANCES)));
    spares = Array.from({ length: B.spares }, () => rng.pick(rules.weights));
  }

  // Then the bag: just heavy enough to balance them.
  let push = 0;
  for (const b of [...extra, ...placed]) push += b.w * b.at;
  const w = -push / bagAt;
  if (!Number.isInteger(w) || w < BAG_WEIGHTS[0] || w > BAG_WEIGHTS[1]) return null;
  const bag = piece(w, bagAt, { bag: true });
  if (tipOf([bag, ...extra]) === 'level') return null;
  if (B.answer === 'mirror' && !answerFits('mirror', [bag], placed)) return null;

  const made = build([bag, ...extra.sort(byPlace)], placed, spares, rng);
  // "Apart": blocks at the bag's own distance, on the other side, can't do it. She needs distance to weigh it.
  if (B.answer === 'apart' && solutions(made.puzzle.pieces, { limit: 1, only: (spots) =>
    spots.every((s, i) => made.puzzle.pieces[i].fixed || s === 0 || s === -bagAt) }).length) return null;
  return made;
}

/**
 * The finished puzzle: fixed pieces, then the tray (the answer's blocks and the spares, mixed up).
 * @param {Piece[]} fixed
 * @param {Piece[]} placed
 * @param {number[]} spares
 * @param {Rng} rng
 * @returns {{ puzzle: Puzzle, solution: number[] }}
 */
function build(fixed, placed, spares, rng) {
  const order = rng.shuffle([...placed.map((b) => ({ w: b.w, at: b.at })), ...spares.map((w) => ({ w, at: 0 }))]);
  const pieces = [...fixed, ...order.map((t) => piece(t.w, 0, { fixed: false }))];
  const solution = [...fixed.map((f) => f.at), ...order.map((t) => t.at)];
  return { puzzle: { kind: 'level', pieces, answer: null }, solution };
}

/**
 * Build a puzzle for a level.
 * @param {number} lvl
 * @param {Rng} rng
 * @returns {{ puzzle: Puzzle, solution: number[] | null, tries: number, fallback: boolean }}
 */
export function generate(lvl, rng) {
  const rules = rulesFor(lvl);
  const kind = rng.pick(rules.kinds);
  if (kind === 'guess') {
    const answer = rng.pick(TIPS);
    const trick = rules.guess?.tricky ? rng.next() < 0.5 : null;
    for (let tries = 1; tries <= TRIES; tries++) {
      const puzzle = makeGuess(rules, answer, trick, rng);
      if (puzzle && readsBack(puzzle, null)) {
        return { puzzle, solution: null, tries, fallback: false };
      }
    }
    return { puzzle: structuredClone(FALLBACK.guess), solution: null, tries: TRIES, fallback: true };
  }
  for (let tries = 1; tries <= TRIES; tries++) {
    const made = rules.bag ? makeBag(rules, rng) : makeLevel(rules, rng);
    if (made && readsBack(made.puzzle, made.solution)) {
      return { ...made, tries, fallback: false };
    }
  }
  const puzzle = structuredClone(rules.bag ? FALLBACK.bag : FALLBACK.level);
  return { puzzle, solution: null, tries: TRIES, fallback: true };
}

/**
 * The solver reads the finished puzzle back. A puzzle that doesn't is never shown: the generator tries again (the
 * tests prove it never happens, but endless play must never break).
 * @param {Puzzle} puzzle
 * @param {number[] | null} solution
 * @returns {boolean}
 */
export function readsBack(puzzle, solution) {
  const read = solve(puzzle);
  return puzzle.kind === 'guess'
    ? read.tip === puzzle.answer
    : read.solvable && read.tip !== 'level' && Boolean(solution) && tipOf(puzzle.pieces, solution ?? []) === 'level';
}

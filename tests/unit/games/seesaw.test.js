// Seesaw: every puzzle at every level reads back and stays inside its level's rules (D12, D14, D20, D31). The checks
// here work the physics out on their own; they don't trust the game's model or the generator.
import { describe, expect, it } from 'vitest';
import seesaw from '../../../games/seesaw/game.js';
import { FALLBACK, TRIES, generate, readsBack } from '../../../games/seesaw/generate.js';
import { ASK, LEVELS, rulesFor } from '../../../games/seesaw/levels.js';
import { TIPS, describe as words, tipByWeight, tipOf } from '../../../games/seesaw/model.js';
import { SPOTS, solutions, solve } from '../../../games/seesaw/solve.js';
import { HINT, hintFor, pegNear, restore } from '../../../games/seesaw/view.js';
import { ANGLE, CX, HALF, LIFT, PEG, layout } from '../../../games/seesaw/draw.js';
import { createRng } from '../../../js/core/rng.js';

/** @typedef {import('../../../games/seesaw/model.js').Piece} Piece */
/** @typedef {import('../../../games/seesaw/model.js').Puzzle} Puzzle */

const SEEDS = 200;

/** @param {number} w @param {number} at @param {Partial<Piece>} [extra] @returns {Piece} */
const piece = (w, at, extra) => ({ w, bag: false, fixed: true, at, ...extra });

/**
 * The test's own physics: which side pushes harder (weight × distance), worked out from scratch.
 * @param {Piece[]} pieces @param {number[]} [spots]
 */
function truth(pieces, spots) {
  let left = 0;
  let right = 0;
  pieces.forEach((p, i) => {
    const at = spots ? spots[i] : p.at;
    if (at < 0) left += p.w * -at;
    if (at > 0) right += p.w * at;
  });
  return left > right ? 'left' : right > left ? 'right' : 'level';
}

/** @param {number} level @param {number} s */
const at = (level, s) => generate(level, createRng(`t${s}`, level));

/** @param {number[]} list */
const sorted = (list) => list.slice().sort((a, b) => a - b);

describe('seesaw ladder', () => {
  it('has 30 levels in the order D31 gives', () => {
    expect(LEVELS).toHaveLength(30);
    expect(seesaw.ladder).toEqual({ levels: 30, puzzlesPerLevel: 3, starts: { easy: 1, medium: 11, hard: 21 } });
    LEVELS.forEach((r, i) => {
      const level = i + 1;
      if (level <= 4) expect(r.kinds).toEqual(['guess']);
      else if (level <= 8) expect(r.kinds).toEqual(['level']);
      else if (level <= 20) expect(r.kinds).toEqual(['guess', 'level']); // both kinds, half each
      else expect(r.kinds).toEqual(['level']);
      expect(r.weights).toEqual(level <= 8 ? [1] : [1, 2, 3]); // plain blocks, then heavier ones
      expect(Boolean(r.bag)).toBe(level >= 21);
      if (r.guess) {
        expect(r.guess.sameDistance).toBe(level >= 9 && level <= 12); // the dots decide
        expect(r.guess.tricky).toBe(level >= 13);
        expect(r.guess.perSide).toEqual(level <= 12 ? [1, 1] : [1, 2]);
      }
      if (r.level) {
        expect(r.level.spares).toBe(level <= 12 ? 0 : level <= 16 ? 1 : 2); // spares from 13
        // Copy the block first, then one each side already, then the dots decide, then distance matters.
        expect(r.level.answer).toBe(level <= 6 ? 'mirror' : level <= 8 ? 'any' : level <= 12 ? 'mirror' : 'apart');
        expect(r.level.fixed).toEqual(level <= 6 ? [1, 1] : level <= 8 ? [2, 2] : level <= 12 ? [1, 1] : [1, 2]);
        expect(r.level.fixedWeights).toEqual(level >= 9 && level <= 12 ? [2, 3] : null);
        if (level >= 13) expect(r.level.answer).toBe('apart'); // distance matters
      }
    });
    expect(LEVELS.slice(0, 2).every((r) => r.guess?.distances.join() === '1,3')).toBe(true);
  });

  it('weighs the bag at the same distance first, then anywhere, then far out, then next to a block', () => {
    const bags = LEVELS.slice(20).map((r) => r.bag);
    expect(bags.map((b) => b?.answer)).toEqual(['mirror', 'mirror', 'mirror', 'any', 'any', 'apart', 'apart', 'apart',
      'any', 'any']);
    expect(bags.slice(0, 5).every((b) => b?.tray?.join() === '1,2,3')).toBe(true);
    expect(bags.slice(5, 8).every((b) => b?.distances.join() === '2,3')).toBe(true);
    expect(bags.map((b) => b?.extra)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
  });

  it('keeps level 30 rules above the top (endless) and clamps odd input', () => {
    expect(rulesFor(31)).toBe(LEVELS[29]);
    expect(rulesFor(500)).toBe(LEVELS[29]);
    expect(rulesFor(0)).toBe(LEVELS[0]);
  });

  it('says what to do in a few short words', () => {
    expect(seesaw.instruction(1)).toBe('Which way will it tip?');
    expect(seesaw.instruction(5)).toBe('Make it level.');
    expect(seesaw.instruction(21)).toBe('How heavy is the bag?');
    for (const text of [...Object.values(ASK), ...Object.values(HINT)]) {
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(6);
    }
  });
});

describe('seesaw physics', () => {
  it('tips to the side that pushes harder: weight × distance', () => {
    expect(tipOf([piece(1, -3), piece(1, 1)])).toBe('left'); // further out pushes harder
    expect(tipOf([piece(1, -1), piece(1, 1)])).toBe('level');
    expect(tipOf([piece(2, -1), piece(1, 2)])).toBe('level'); // 2 near the middle balance 1 twice as far
    expect(tipOf([piece(3, -1), piece(1, 2)])).toBe('left');
    expect(tipOf([piece(1, -1), piece(1, 3), piece(5, 0)])).toBe('right'); // the tray doesn't count
    expect(tipOf([piece(1, -1), piece(1, 1)], [-1, 2])).toBe('right');
  });

  it('agrees with the test\'s own physics on every small seesaw', () => {
    for (const a of SPOTS) for (const b of SPOTS) for (const c of SPOTS) {
      const pieces = [piece(1, a), piece(2, b), piece(3, c)];
      expect(tipOf(pieces)).toBe(truth(pieces));
    }
  });

  it('knows what counting dots alone would say', () => {
    expect(tipByWeight([piece(2, -1), piece(1, 3)])).toBe('left'); // more dots on the left, but it tips right
    expect(tipByWeight([piece(1, -1), piece(1, 3)])).toBe('level');
  });

  it('turns until an end touches the ground', () => {
    expect(Math.sin((ANGLE * Math.PI) / 180) * HALF).toBeCloseTo(LIFT, 6);
  });

  it('describes the seesaw for screen readers, and keeps the bag\'s weight secret until it\'s weighed', () => {
    const pieces = [piece(4, -2, { bag: true }), piece(2, 2), piece(1, 0, { fixed: false })];
    expect(words(pieces, [-2, 2, 2])).toBe('Seesaw. Left: a bag on peg 2. Right: 2 dots and 1 dot on peg 2.');
    expect(words(pieces, [-2, 2, 0], true)).toBe('Seesaw. Left: a bag of 4 on peg 2. Right: 2 dots on peg 2.');
    expect(words([], [])).toBe('Seesaw. Left: nothing. Right: nothing.');
  });
});

describe('seesaw solver', () => {
  it('finds every way to balance with the tray blocks', () => {
    const pieces = [piece(2, -1), piece(1, 0, { fixed: false })];
    expect(solutions(pieces)).toEqual([[-1, 2]]);
    const two = [piece(2, -2), piece(1, 0, { fixed: false }), piece(1, 0, { fixed: false })];
    // 1 on peg 1 and 1 on peg 3, either way round, or both on peg 2.
    expect(solutions(two).map((s) => s.join())).toEqual(['-2,1,3', '-2,2,2', '-2,3,1']);
    expect(solutions(two, { limit: 1 })).toHaveLength(1);
    expect(solutions(two, { only: (s) => s[1] === s[2] })).toEqual([[-2, 2, 2]]);
  });

  it('reads a puzzle: what Go does now, and whether it can be made level', () => {
    expect(solve({ kind: 'guess', pieces: [piece(1, -3), piece(1, 1)], answer: 'left' })).toEqual({ tip: 'left',
      solvable: true });
    expect(solve({ kind: 'level', pieces: [piece(3, -3), piece(1, 0, { fixed: false })], answer: null }))
      .toEqual({ tip: 'left', solvable: false });
  });

  it('has fallback puzzles that work too', () => {
    expect(solve(FALLBACK.guess).tip).toBe(FALLBACK.guess.answer);
    for (const p of [FALLBACK.level, FALLBACK.bag]) {
      expect(solve(p)).toEqual({ tip: 'left', solvable: true });
    }
    expect(TRIES).toBeGreaterThanOrEqual(100);
  });

  it('never shows a puzzle that doesn\'t read back (the generator tries again instead of crashing)', () => {
    const guess = { kind: /** @type {const} */ ('guess'), pieces: [piece(1, -3), piece(1, 1)], answer: /** @type {const} */ ('left') };
    expect(readsBack(guess, null)).toBe(true);
    expect(readsBack({ ...guess, answer: 'right' }, null)).toBe(false);
    const level = FALLBACK.level;
    expect(readsBack(level, [-2, 2])).toBe(true);
    expect(readsBack(level, [-2, 1])).toBe(false); // its answer doesn't balance
    expect(readsBack(level, null)).toBe(false);
    expect(readsBack({ ...level, pieces: [piece(1, -2), piece(1, 2)] }, [-2, 2])).toBe(false); // starts level
  });
});

describe('seesaw puzzles at every level', () => {
  for (let level = 1; level <= LEVELS.length + 1; level++) {
    const rules = rulesFor(level);
    it(`level ${level}: reads back, inside the level's rules`, () => {
      /** @type {Record<string, number>} */
      const count = { guess: 0, level: 0, left: 0, right: 0, steady: 0, fooled: 0 };
      for (let s = 0; s < SEEDS; s++) {
        const { puzzle: p, solution, fallback } = at(level, s);
        const where = `level ${level}, seed t${s}`;
        expect(fallback, where).toBe(false);
        expect(JSON.parse(JSON.stringify(p)), where).toEqual(p); // plain JSON, so it saves
        expect(rules.kinds, where).toContain(p.kind);
        count[p.kind]++;
        const fixed = p.pieces.filter((q) => q.fixed);
        const tray = p.pieces.filter((q) => !q.fixed);
        const blocks = p.pieces.filter((q) => !q.bag);
        for (const q of fixed) expect(q.at, where).not.toBe(0);
        for (const q of tray) expect(q.at, where).toBe(0);
        for (const q of blocks) expect(rules.weights, where).toContain(q.w);
        expect(p.pieces.slice(0, fixed.length).every((q) => q.fixed), where).toBe(true); // fixed first, then the tray

        if (p.kind === 'guess') {
          const g = /** @type {import('../../../games/seesaw/levels.js').GuessRules} */ (rules.guess);
          expect(tray, where).toHaveLength(0);
          expect(p.answer, where).toBe(truth(p.pieces));
          for (const sign of [-1, 1]) {
            const n = p.pieces.filter((q) => Math.sign(q.at) === sign).length;
            expect(n >= g.perSide[0] && n <= g.perSide[1], where).toBe(true);
          }
          for (const q of p.pieces) expect(g.distances, where).toContain(Math.abs(q.at));
          if (g.sameDistance) expect(new Set(p.pieces.map((q) => Math.abs(q.at))).size, where).toBe(1);
          count[p.answer === 'level' ? 'steady' : /** @type {string} */ (p.answer)]++;
          if (tipByWeight(p.pieces) !== p.answer) count.fooled++;
          continue;
        }

        // "Make it level": not level yet, and the solver finds a way.
        expect(p.answer, where).toBeNull();
        expect(truth(p.pieces), where).not.toBe('level');
        expect(solutions(p.pieces, { limit: 1 }).length, where).toBe(1);
        // The generator's own answer really balances (the test's physics), with every fixed piece left alone.
        const sol = /** @type {number[]} */ (solution);
        expect(truth(p.pieces, sol), where).toBe('level');
        p.pieces.forEach((q, i) => {
          if (q.fixed) expect(sol[i], where).toBe(q.at);
        });
        const placed = p.pieces.flatMap((q, i) => (!q.fixed && sol[i] !== 0 ? [{ ...q, at: sol[i] }] : []));
        expect(placed.length, where).toBeGreaterThanOrEqual(1);
        /** Distances of the fixed pieces on the other side from a block. @param {Piece} b */
        const theirs = (b) => fixed.filter((f) => Math.sign(f.at) === -Math.sign(b.at)).map((f) => Math.abs(f.at));

        if (rules.bag) {
          const B = rules.bag;
          const bags = fixed.filter((q) => q.bag);
          expect(bags, where).toHaveLength(1);
          const bag = bags[0];
          expect(bag.w >= 1 && bag.w <= 6, where).toBe(true);
          expect(B.distances, where).toContain(Math.abs(bag.at));
          expect(fixed.length - 1, where).toBe(B.extra);
          if (B.tray) expect(sorted(tray.map((q) => q.w)), where).toEqual(B.tray);
          else expect(tray.length >= B.place[0] && tray.length <= B.place[1] + B.spares, where).toBe(true);
          if (B.answer === 'mirror') expect(placed.every((b) => b.at === -bag.at), where).toBe(true);
          if (B.answer === 'apart') {
            // Blocks at the bag's own distance can't do it: she needs distance to weigh it.
            const copies = solutions(p.pieces, { only: (spots) => spots.every((v, i) => p.pieces[i].fixed || v === 0
              || v === -bag.at) });
            expect(copies, where).toEqual([]);
          }
          continue;
        }

        const L = /** @type {import('../../../games/seesaw/levels.js').LevelRules} */ (rules.level);
        expect(fixed.length >= L.fixed[0] && fixed.length <= L.fixed[1], where).toBe(true);
        for (const q of fixed) {
          expect(L.distances, where).toContain(Math.abs(q.at));
          if (L.fixedWeights) expect(L.fixedWeights, where).toContain(q.w);
        }
        const sides = new Set(fixed.map((q) => Math.sign(q.at)));
        expect(sides.size, where).toBe(L.bothSides && fixed.length === 2 ? 2 : 1);
        expect(placed.length >= L.place[0] && placed.length <= L.place[1], where).toBe(true);
        expect(tray, where).toHaveLength(placed.length + L.spares);
        if (L.answer === 'mirror') expect(placed.every((b) => theirs(b).includes(Math.abs(b.at))), where).toBe(true);
        if (L.answer === 'apart') expect(placed.some((b) => !theirs(b).includes(Math.abs(b.at))), where).toBe(true);
      }

      if (rules.kinds.length === 2) {
        // About half of each kind.
        expect(count.guess / SEEDS).toBeGreaterThan(0.3);
        expect(count.level / SEEDS).toBeGreaterThan(0.3);
      }
      if (count.guess) {
        // All three answers come up, "level" too from level 1 (the owner's answer to the idea check).
        for (const k of ['left', 'right', 'steady']) expect(count[k] / count.guess, k).toBeGreaterThan(0.2);
        if (rules.guess?.tricky) {
          expect(count.fooled, 'some fool a child who only counts dots').toBeGreaterThan(0);
        } else if (!rules.guess?.sameDistance) {
          expect(count.fooled, 'equal blocks on different pegs: counting dots says level, distance tips it').toBeGreaterThan(0);
        } else {
          expect(count.fooled, 'same distance: the dots decide').toBe(0);
        }
      }
    });
  }

  it('on levels 13 to 20, about half the "which way?" puzzles fool a child who only counts dots', () => {
    let guesses = 0;
    let fooled = 0;
    for (let level = 13; level <= 20; level++) {
      for (let s = 0; s < SEEDS; s++) {
        const p = at(level, s).puzzle;
        if (p.kind !== 'guess') continue;
        guesses++;
        if (tipByWeight(p.pieces) !== p.answer) fooled++;
      }
    }
    // Left to chance it's about a third; the generator makes it half.
    expect(fooled / guesses).toBeGreaterThan(0.43);
    expect(fooled / guesses).toBeLessThan(0.57);
  });

  it('gives different puzzles for different seeds, and the same for the same seed', () => {
    for (const level of [1, 9, 17, 21, 29]) {
      const seen = new Set(Array.from({ length: 20 }, (_, s) => JSON.stringify(at(level, s).puzzle)));
      expect(seen.size).toBeGreaterThan(3);
      expect(at(level, 7)).toEqual(at(level, 7));
    }
  });

  it('never needs more than a few thousand tries to check a puzzle (fast enough for a phone)', () => {
    for (let level = 1; level <= 30; level++) {
      for (let s = 0; s < 20; s++) {
        expect(at(level, s).puzzle.pieces.filter((q) => !q.fixed).length).toBeLessThanOrEqual(4); // 7^4 = 2401 ways
      }
    }
  });
});

describe('seesaw screen helpers', () => {
  it('snaps to the nearest peg, never the middle', () => {
    expect(pegNear(CX - 3 * PEG)).toBe(-3);
    expect(pegNear(CX - 10 * PEG)).toBe(-3);
    expect(pegNear(CX - 1.4 * PEG)).toBe(-1);
    expect(pegNear(CX - 1.6 * PEG)).toBe(-2);
    expect(pegNear(CX - 1)).toBe(-1);
    expect(pegNear(CX)).toBe(1);
    expect(pegNear(CX + 2.2 * PEG)).toBe(2);
    expect(pegNear(CX + 99 * PEG)).toBe(3);
  });

  it('says which way it went, never "heavier" (far out pushes harder without being heavier)', () => {
    expect(hintFor('level')).toBe('It stays level. Try again.');
    expect(hintFor('left')).toBe('Left side goes down. Try again.'); // names the side: no arrow needed to make sense
    expect(hintFor('right')).toBe('Right side goes down. Try again.');
    for (const text of Object.values(HINT)) expect(text).not.toMatch(/heav/i);
  });

  it('restores a saved game, and drops anything that doesn\'t fit the puzzle', () => {
    /** @type {Puzzle} */
    const p = { kind: 'level', pieces: [piece(2, -1), piece(1, 0, { fixed: false }), piece(1, 0, { fixed: false })],
      answer: null };
    expect(restore(p, null)).toEqual({ spots: [-1, 0, 0], order: [], tried: [] });
    expect(restore(p, { spots: [-1, 2, 2], order: [2, 1] })).toEqual({ spots: [-1, 2, 2], order: [2, 1], tried: [] });
    expect(restore(p, { spots: [-1, 2, 0], order: [2, 2, 9] })).toEqual({ spots: [-1, 2, 0], order: [1], tried: [] });
    expect(restore(p, { spots: [-2, 2, 0] }).spots).toEqual([-1, 0, 0]); // a fixed block can't move
    expect(restore(p, { spots: [-1, 7, 0] }).spots).toEqual([-1, 0, 0]); // no such peg
    expect(restore(p, { spots: [-1, 2] }).spots).toEqual([-1, 0, 0]);
    expect(restore(p, 'junk').spots).toEqual([-1, 0, 0]);

    /** @type {Puzzle} */
    const g = { kind: 'guess', pieces: [piece(1, -3), piece(1, 1)], answer: 'left' };
    expect(restore(g, { tried: ['right', 'left', 'right', 'up', 'level'] }).tried).toEqual(['right', 'level']);
    expect(restore(p, { tried: ['right'] }).tried).toEqual([]);
  });

  it('leaves room above the tallest stack, so a high end never leaves the picture', () => {
    const p = generate(30, createRng('room', 30)).puzzle;
    const at30 = layout(p.pieces);
    /** @param {Piece} q */
    const h = (q) => (q.bag ? 96 : q.w * 64);
    const movable = p.pieces.filter((q) => !q.fixed).reduce((sum, q) => sum + h(q), 0);
    const tallest = Math.max(...[-3, -2, -1, 1, 2, 3].map((d) =>
      p.pieces.filter((q) => q.fixed && q.at === d).reduce((sum, q) => sum + h(q), movable)));
    // Every block she could stack on one peg, plus how far the end peg rises when it tips.
    expect(at30.top).toBeGreaterThanOrEqual(tallest + 3 * PEG * Math.sin((ANGLE * Math.PI) / 180));
    expect(TIPS).toEqual(['left', 'level', 'right']);
  });
});

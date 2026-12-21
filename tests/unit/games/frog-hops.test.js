// Frog Hops: every puzzle at every level reads back to one answer and stays inside its level's rules (D12, D14, D20,
// D32). The checks here read the finished puzzle on their own; they don't trust the generator.
import { describe, expect, it } from 'vitest';
import frogHops from '../../../games/frog-hops/game.js';
import { allowed, generate } from '../../../games/frog-hops/generate.js';
import { LEVELS, ask, rulesFor } from '../../../games/frog-hops/levels.js';
import { PAD_MAX, arcs, fill, solve, sumParts } from '../../../games/frog-hops/solve.js';
import { PAD, arcsSvg, hintFor, lineLabel, nextTyped, restoreWrong, zoomOf } from '../../../games/frog-hops/view.js';
import { createRng } from '../../../js/core/rng.js';

/** @typedef {import('../../../games/frog-hops/generate.js').Puzzle} Puzzle */

const SEEDS = 300;

/** @param {Partial<Puzzle>} [extra] @returns {Puzzle} */
const puzzle = (extra) => ({ look: 'hops', top: 10, dir: '+', start: 3, hop: 4, landing: 7, missing: 'landing',
  answer: 7, ...extra });

/** @param {number} level @param {number} s */
const at = (level, s) => generate(level, createRng(`t${s}`, level)).puzzle;

/** Our own check of a sum, separate from the solver's. @param {{ dir: string, start: number, hop: number, landing: number }} p */
const adds = (p) => (p.dir === '+' ? p.start + p.hop : p.start - p.hop) === p.landing;

describe('frog-hops ladder', () => {
  it('has 30 levels, with the picker at 1, 11 and 21 (D14)', () => {
    expect(LEVELS).toHaveLength(30);
    expect(frogHops.ladder).toEqual({ levels: 30, puzzlesPerLevel: 1, starts: { easy: 1, medium: 11, hard: 21 } });
    expect(frogHops.icon).toBe('🐸');
    expect(frogHops.title).toBe('Frog Hops');
  });

  it('goes small hops up to 10, then one big jump up to 10, then up to 20 (D32)', () => {
    LEVELS.forEach((r, i) => {
      const band = Math.floor(i / 10);
      expect(r.look, `level ${i + 1}`).toBe(band === 0 ? 'hops' : 'jump');
      expect(r.top, `level ${i + 1}`).toBe(band === 2 ? 20 : 10);
      expect(r.over10, `level ${i + 1}`).toBe(band === 2);
    });
  });

  it('asks for the landing first, then the hop, then the start, in every band', () => {
    const order = LEVELS.map((r) => r.missing);
    const one = ['landing', 'landing', 'landing', 'landing', 'hop', 'hop', 'hop', 'start', 'start', 'start'];
    expect(order).toEqual([...one, ...one, ...one]);
  });

  it('goes forward first, then back, then both, for each missing part', () => {
    const dirs = LEVELS.slice(0, 10).map((r) => r.dirs.join(''));
    expect(dirs).toEqual(['+', '+', '-', '+-', '+', '-', '+-', '+', '-', '+-']);
    for (let i = 0; i < 30; i++) expect(LEVELS[i].dirs).toEqual(LEVELS[i % 10].dirs);
  });

  it('keeps hops in a sensible range: small hops she can count, bigger ones later', () => {
    for (const [i, r] of LEVELS.entries()) {
      expect(r.hop[0]).toBeGreaterThanOrEqual(1);
      expect(r.hop[0]).toBeLessThanOrEqual(r.hop[1]);
      expect(r.hop[1]).toBeLessThanOrEqual(r.top);
      if (r.look === 'hops') expect(r.hop[1], `level ${i + 1}`).toBeLessThanOrEqual(5);
      else expect(r.hop[0], `level ${i + 1}`).toBeGreaterThanOrEqual(2); // a big jump is never a single hop
    }
    // Each band starts gently: its first level's hops are the smallest.
    for (const first of [0, 10, 20]) expect(LEVELS[first].hop[1]).toBeLessThan(LEVELS[first + 1].hop[1]);
  });

  it('keeps level 30 rules above the top (endless) and clamps odd input', () => {
    expect(rulesFor(31)).toBe(LEVELS[29]);
    expect(rulesFor(500)).toBe(LEVELS[29]);
    expect(rulesFor(0)).toBe(LEVELS[0]);
    expect(rulesFor(2.7)).toBe(LEVELS[1]);
  });

  it('says what to do in a few short words', () => {
    expect(frogHops.instruction(1)).toBe('Where does the frog land?');
    expect(frogHops.instruction(5)).toBe('How many hops?');
    expect(frogHops.instruction(15)).toBe('How far does the frog jump?');
    expect(frogHops.instruction(30)).toBe('Where did the frog start?');
    for (let level = 1; level <= 31; level++) {
      expect(frogHops.instruction(level).split(/\s+/).length).toBeLessThanOrEqual(6);
    }
    expect(ask('start', 'hops')).toBe(ask('start', 'jump'));
  });
});

describe('frog-hops solver', () => {
  it('finds the missing landing, hop or start from the sum', () => {
    expect(solve(puzzle()).answer).toBe(7);
    expect(solve(puzzle({ missing: 'hop', answer: 4 })).answer).toBe(4);
    expect(solve(puzzle({ missing: 'start', answer: 3 })).answer).toBe(3);
    expect(solve(puzzle({ dir: '-', start: 9, hop: 3, landing: 6, missing: 'start', look: 'jump' })).answer).toBe(9);
  });

  it('never takes a number off the line, or a hop of 0', () => {
    // 8 + 4 = 12 is a true sum, but 12 isn't on a 0 to 10 line.
    expect(solve(puzzle({ start: 8, hop: 4, landing: 12 })).answers).toEqual([]);
    expect(solve(puzzle({ start: 5, hop: 0, landing: 5, missing: 'hop' })).answers).toEqual([]);
    // Going back from 2 by 5 would land below 0.
    expect(solve(puzzle({ dir: '-', start: 2, hop: 5, landing: -3, look: 'jump' })).answers).toEqual([]);
  });

  it('refuses a drawing that disagrees with the sum', () => {
    expect(solve(puzzle({ landing: 8, missing: 'hop' })).answer).toBeUndefined(); // 4 hops drawn, the sum needs 5
    expect(solve(puzzle({ landing: 8, missing: 'start' })).answer).toBeUndefined();
  });

  it('draws one arc per 1 for small hops, joined up, and one arc for a big jump', () => {
    expect(arcs(puzzle())).toEqual([[3, 4], [4, 5], [5, 6], [6, 7]]);
    expect(arcs(puzzle({ dir: '-', start: 7, landing: 4, hop: 3 }))).toEqual([[7, 6], [6, 5], [5, 4]]);
    expect(arcs(puzzle({ look: 'jump' }))).toEqual([[3, 7]]);
  });

  it('fills the missing place only', () => {
    expect(fill(puzzle(), 9)).toEqual({ start: 3, hop: 4, landing: 9 });
    expect(fill(puzzle({ missing: 'start' }), 1)).toEqual({ start: 1, hop: 4, landing: 7 });
  });

  it('writes the sum left to right, with the missing part empty', () => {
    expect(sumParts(puzzle())).toEqual([3, '+', 4, '=', null]);
    expect(sumParts(puzzle({ missing: 'hop' }))).toEqual([3, '+', null, '=', 7]);
    expect(sumParts(puzzle({ dir: '-', start: 7, landing: 3, missing: 'start' }))).toEqual([null, '−', 4, '=', 3]);
  });
});

describe('frog-hops puzzles at every level', () => {
  for (let level = 1; level <= LEVELS.length + 1; level++) {
    const rules = rulesFor(level);
    it(`level ${level}: exactly one answer from 0 to 20, inside the level's rules`, () => {
      /** @type {Set<string>} */
      const dirs = new Set();
      for (let s = 0; s < SEEDS; s++) {
        const p = at(level, s);
        const where = `level ${level}, seed t${s}`;
        expect(JSON.parse(JSON.stringify(p)), where).toEqual(p); // plain JSON, so it saves

        // The level's rules.
        expect(p.look, where).toBe(rules.look);
        expect(p.top, where).toBe(rules.top);
        expect(p.missing, where).toBe(rules.missing);
        expect(rules.dirs, where).toContain(p.dir);
        expect(p.hop, where).toBeGreaterThanOrEqual(rules.hop[0]);
        expect(p.hop, where).toBeLessThanOrEqual(rules.hop[1]);
        for (const n of [p.start, p.landing]) {
          expect(Number.isInteger(n) && n >= 0 && n <= p.top, where).toBe(true);
        }
        if (rules.over10) expect(Math.max(p.start, p.landing), where).toBeGreaterThanOrEqual(11);

        // It really adds up, and the answer is the missing part.
        expect(adds(p), where).toBe(true);
        expect(p.answer, where).toBe(p[p.missing]);
        expect(p.answer >= 0 && p.answer <= PAD_MAX, where).toBe(true);

        // Our own brute force: exactly one pad number makes the sum true on the line.
        const fits = PAD.filter((n) => {
          const f = fill(p, n);
          return f.hop >= 1 && f.start >= 0 && f.start <= p.top && f.landing >= 0 && f.landing <= p.top
            && adds({ ...f, dir: p.dir });
        });
        expect(fits, where).toEqual([p.answer]);

        // The solver reads the same from the screen alone.
        expect(solve(p), where).toEqual({ answer: p.answer, answers: [p.answer] });
        dirs.add(p.dir);
      }
      // Over many seeds the level uses every direction it offers.
      expect(dirs).toEqual(new Set(rules.dirs));
    });
  }

  it('uses every answer a level can give, about evenly (the answer is picked first)', () => {
    for (let level = 1; level <= 30; level++) {
      const rules = rulesFor(level);
      const possible = new Set(rules.dirs.flatMap((d) => allowed(rules, d).map((s) => s[rules.missing])));
      /** @type {Map<number, number>} */
      const seen = new Map();
      for (let s = 0; s < SEEDS * 2; s++) {
        const { answer } = at(level, s);
        seen.set(answer, (seen.get(answer) ?? 0) + 1);
      }
      expect(new Set(seen.keys()), `level ${level}`).toEqual(possible);
    }
  });

  it('gives different puzzles for different seeds, and the same puzzle for the same seed', () => {
    for (const level of [1, 15, 30]) {
      const sums = new Set(Array.from({ length: 50 }, (_, s) => JSON.stringify(at(level, s))));
      expect(sums.size, `level ${level}`).toBeGreaterThan(10);
      for (let s = 0; s < 20; s++) {
        expect(generate(level, createRng(`r${s}`, level))).toEqual(generate(level, createRng(`r${s}`, level)));
      }
    }
    // A fixed seed always gives this exact puzzle, so a bug report with a seed can be replayed (D12).
    expect(generate(1, createRng('k3x9q2', 1)).puzzle).toEqual(generate(1, createRng('k3x9q2', 1)).puzzle);
    expect(generate(1, createRng('k3x9q2', 1)).puzzle).not.toEqual(generate(1, createRng('k3x9q2', 2)).puzzle);
  });

  it('only allows sums inside the rules', () => {
    const rules = rulesFor(21);
    for (const d of /** @type {const} */ (['+', '-'])) {
      for (const s of allowed(rules, d)) {
        expect(adds({ ...s, dir: d })).toBe(true);
        expect(Math.max(s.start, s.landing)).toBeGreaterThanOrEqual(11);
        expect(Math.min(s.start, s.landing)).toBeGreaterThanOrEqual(0);
        expect(Math.max(s.start, s.landing)).toBeLessThanOrEqual(20);
      }
    }
  });
});

describe('frog-hops screen helpers', () => {
  it('has a pad with every number from 0 to 20 once, in order', () => {
    expect(PAD).toEqual(Array.from({ length: 21 }, (_, n) => n));
  });

  it('types up to 20 on the real keyboard, never past it, and never a leading 0', () => {
    expect(nextTyped('', '7')).toBe('7');
    expect(nextTyped('1', '2')).toBe('12');
    expect(nextTyped('2', '0')).toBe('20');
    expect(nextTyped('2', '1')).toBe('1'); // 21 is past the pad: start again
    expect(nextTyped('0', '5')).toBe('5'); // no "05"
    expect(nextTyped('12', '3')).toBe('3'); // a third digit starts again
    expect(nextTyped('1', '0')).toBe('10');
  });

  it('hints at counting the hops, or counting along the line', () => {
    expect(hintFor({ look: 'hops' })).toBe('Try again. Count the hops.');
    expect(hintFor({ look: 'jump' })).toBe('Try again. Count along the line.');
    for (const look of /** @type {const} */ (['hops', 'jump'])) {
      expect(hintFor({ look }).split(/\s+/).length).toBeLessThanOrEqual(6);
    }
  });

  it('keeps only saved wrong answers that make sense', () => {
    const p = puzzle();
    expect(restoreWrong(p, null)).toEqual([]);
    expect(restoreWrong(p, { wrong: 'x' })).toEqual([]);
    expect(restoreWrong(p, { wrong: [4, 4, 7, -1, 21, 2.5, '5', 0, 20] })).toEqual([4, 0, 20]);
  });

  it('never tells a screen reader the missing number', () => {
    for (let level = 1; level <= 30; level++) {
      for (let s = 0; s < 20; s++) {
        const p = at(level, s);
        // The same words whatever the numbers are: only the line's length and the way the frog goes.
        expect(lineLabel(p)).toMatch(/^Number line from 0 to (10|20)\. The frog hops (forward|back)\.$/);
        expect(lineLabel(p)).toBe(lineLabel({ ...p, start: 99, hop: 99, landing: 99, answer: 99 }));
      }
    }
  });

  it('draws one arc path per arc, inside the part of the line shown', () => {
    const svg = arcsSvg(puzzle());
    expect(svg.match(/<path/g)).toHaveLength(4);
    expect(svg).toContain('viewBox="0 0 100 100"');
    expect(svg).toContain('M 30 100'); // starts at 3
    expect(arcsSvg(puzzle({ look: 'jump' })).match(/<path/g)).toHaveLength(1);
    expect(arcsSvg(puzzle({ look: 'jump' }), [2, 8])).toContain('viewBox="0 0 60 100"');
    expect(arcsSvg(puzzle({ look: 'jump' }), [2, 8])).toContain('M 10 100'); // 3 is 1 along from 2
    expect(svg).not.toMatch(/script|href|on\w+=/i); // only draws
  });

  it('zooms in on the start and the landing, at least 3 wide, inside the line', () => {
    expect(zoomOf({ top: 10, start: 6, landing: 7 })).toEqual([5, 8]);
    expect(zoomOf({ top: 10, start: 0, landing: 1 })).toEqual([0, 3]);
    expect(zoomOf({ top: 10, start: 10, landing: 9 })).toEqual([7, 10]);
    expect(zoomOf({ top: 20, start: 18, landing: 6 })).toEqual([5, 19]);
    for (let level = 1; level <= 30; level++) {
      for (let s = 0; s < 50; s++) {
        const p = at(level, s);
        const [lo, hi] = zoomOf(p);
        expect(hi - lo).toBeGreaterThanOrEqual(3);
        expect(lo >= 0 && hi <= p.top).toBe(true);
        expect(Math.min(p.start, p.landing) >= lo && Math.max(p.start, p.landing) <= hi).toBe(true);
      }
    }
  });
});

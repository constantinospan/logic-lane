// Make 10: every puzzle at every level reads back to one answer and stays inside its level's rules (D12, D14, D20,
// D30). The checks here read the finished puzzle on their own; they don't trust the generator.
import { describe, expect, it } from 'vitest';
import makeTen from '../../../games/make-ten/game.js';
import { generate } from '../../../games/make-ten/generate.js';
import { BOXES, FRAME, LEVELS, ask, rulesFor } from '../../../games/make-ten/levels.js';
import { solve, sumParts } from '../../../games/make-ten/solve.js';
import { PAD, frameSvg, hintFor, restoreWrong } from '../../../games/make-ten/view.js';
import { createRng } from '../../../js/core/rng.js';

/** @typedef {import('../../../games/make-ten/generate.js').Puzzle} Puzzle */

const SEEDS = 300;

/** @param {Partial<Puzzle>} [extra] @returns {Puzzle} */
const puzzle = (extra) => ({ total: 10, given: 7, answer: 3, show: 'dots-sum', form: 'a+_=T',
  cells: [...Array(7).fill(true), false, false, false], choices: null, ...extra });

/** @param {number} level @param {number} s */
const at = (level, s) => generate(level, createRng(`t${s}`, level)).puzzle;

describe('make-ten ladder', () => {
  it('has 30 levels in the plan order (D30)', () => {
    expect(LEVELS).toHaveLength(30);
    expect(makeTen.ladder).toEqual({ levels: 30, puzzlesPerLevel: 3, starts: { easy: 1, medium: 11, hard: 21 } });
    LEVELS.forEach((r, i) => {
      const level = i + 1;
      const step = Math.floor(i / 6); // 6 levels per step
      expect(r.show).toBe(/** @type {const} */ (['dots', 'dots-sum', 'sum', 'sum', level <= 28 ? 'dots-sum' : 'sum'])[step]);
      expect(r.boxes).toBe(level <= 3); // the first dots-only levels, then the pad
      if (level <= 24) expect(r.totals).toEqual([10]);
      else for (const t of r.totals) expect(t >= 5 && t <= 9).toBe(true); // make 5 to make 9, one frame
      if (level >= 19 && level <= 21) for (const f of r.forms) expect(f.startsWith('T=')).toBe(true); // 10 = 3 + _
      if (level >= 22 && level <= 24) expect(r.forms).toEqual(['a+_=T', '_+a=T', 'T=a+_', 'T=_+a']); // then every form, mixed
      if (step < 3) for (const f of r.forms) expect(f.endsWith('=T')).toBe(true);
      if (r.show === 'sum') expect(r.scatter).toBe(false); // nothing to scatter
      expect(r.missing[0]).toBeGreaterThanOrEqual(1);
      expect(r.missing[0]).toBeLessThanOrEqual(r.missing[1]);
    });
  });

  it('scatters the counters on the levels D30 names, and adds forms in its order', () => {
    expect(LEVELS.flatMap((r, i) => (r.scatter ? [i + 1] : []))).toEqual([6, 9, 11, 12, 26, 28]);
    const forms = LEVELS.map((r) => r.forms.join(' '));
    expect(forms.slice(6, 9)).toEqual(Array(3).fill('a+_=T')); // 6 + ? = 10
    expect(forms.slice(9, 12)).toEqual(Array(3).fill('a+_=T _+a=T')); // then ? + 6 = 10 too
    expect(forms.slice(12, 15)).toEqual(Array(3).fill('a+_=T'));
    expect(forms[15]).toBe('_+a=T');
    expect(forms.slice(18, 20)).toEqual(Array(2).fill('T=a+_')); // 10 = 6 + ?
    expect(forms[20]).toBe('T=a+_ T=_+a');
    expect(LEVELS.slice(24, 26).map((r) => r.totals)).toEqual([[5], [5]]);
    expect(LEVELS.slice(26, 28).map((r) => r.totals)).toEqual([[6, 7, 8, 9], [6, 7, 8, 9]]);
    expect(LEVELS.slice(28).map((r) => r.totals)).toEqual([[5, 6, 7, 8, 9], [5, 6, 7, 8, 9]]);
  });

  it('gets no easier as she climbs within a step: the most she may need never drops', () => {
    for (let i = 1; i < 24; i++) {
      if (i % 6 === 0) continue; // a new step starts gently again
      expect(LEVELS[i].missing[1]).toBeGreaterThanOrEqual(LEVELS[i - 1].missing[1]);
    }
  });

  it('keeps level 30 rules above the top (endless) and clamps odd input', () => {
    expect(rulesFor(31)).toBe(LEVELS[29]);
    expect(rulesFor(500)).toBe(LEVELS[29]);
    expect(rulesFor(0)).toBe(LEVELS[0]);
  });

  it('says what to do in a few short words', () => {
    expect(makeTen.instruction(1)).toBe('How many more make 10?');
    expect(makeTen.instruction(24)).toBe('How many more make 10?');
    expect(makeTen.instruction(25)).toBe('How many more make 5?');
    expect(makeTen.instruction(30)).toBe('How many more?');
    for (let level = 1; level <= 31; level++) {
      expect(makeTen.instruction(level).split(/\s+/).length).toBeLessThanOrEqual(6);
    }
  });
});

describe('make-ten solver', () => {
  it('counts the empty spaces when it sees dots, and takes away when it sees a sum', () => {
    expect(solve(puzzle({ show: 'dots', given: 99 })).answer).toBe(3); // the sum isn't on screen
    expect(solve(puzzle({ show: 'sum', cells: [] })).answer).toBe(3); // the frame isn't on screen
    expect(solve(puzzle()).answer).toBe(3);
  });

  it('refuses a frame and a sum that disagree', () => {
    expect(solve(puzzle({ given: 6 })).answer).toBeUndefined();
    expect(solve(puzzle({ show: 'sum', given: 12 })).answer).toBeUndefined();
  });

  it('finds the one box that holds the answer, and spots two', () => {
    expect(solve(puzzle({ choices: [2, 3, 4] })).matches).toEqual([1]);
    expect(solve(puzzle({ choices: [3, 3, 4] })).matches).toEqual([0, 1]);
    expect(solve(puzzle({ choices: [1, 2, 4] })).matches).toEqual([]);
  });

  it('writes every form left to right', () => {
    const p = { total: 10, given: 7 };
    expect(sumParts({ ...p, form: 'a+_=T' })).toEqual([7, '+', null, '=', 10]);
    expect(sumParts({ ...p, form: '_+a=T' })).toEqual([null, '+', 7, '=', 10]);
    expect(sumParts({ ...p, form: 'T=a+_' })).toEqual([10, '=', 7, '+', null]);
    expect(sumParts({ ...p, form: 'T=_+a' })).toEqual([10, '=', null, '+', 7]);
  });
});

describe('make-ten puzzles at every level', () => {
  for (let level = 1; level <= LEVELS.length + 1; level++) {
    const rules = rulesFor(level);
    it(`level ${level}: one answer, inside the level's rules`, () => {
      /** @type {Set<string>} */
      const forms = new Set();
      /** @type {Set<number>} */
      const totals = new Set();
      let scattered = 0;
      for (let s = 0; s < SEEDS; s++) {
        const p = at(level, s);
        const where = `level ${level}, seed t${s}`;
        expect(JSON.parse(JSON.stringify(p)), where).toEqual(p); // plain JSON, so it saves

        // The numbers: the level's total, and it really adds up.
        expect(rules.totals, where).toContain(p.total);
        expect(p.given + p.answer, where).toBe(p.total);
        expect(p.answer, where).toBeGreaterThanOrEqual(rules.missing[0]);
        expect(p.answer, where).toBeLessThanOrEqual(Math.min(rules.missing[1], p.total - 1));
        expect(p.given, where).toBeGreaterThanOrEqual(1);
        expect(p.show, where).toBe(rules.show);
        expect(rules.forms, where).toContain(p.form);

        // The frame: one space per unit of the total, at most 10, with `given` counters.
        expect(p.cells, where).toHaveLength(p.total);
        expect(p.total, where).toBeLessThanOrEqual(FRAME);
        expect(p.cells.filter(Boolean), where).toHaveLength(p.given);
        const inOrder = p.cells.every((c, i) => c === i < p.given);
        if (!rules.scatter) expect(inOrder, where).toBe(true);
        else if (!inOrder) scattered++;

        // The solver reads it from the screen alone, and finds the answer (and one box with it).
        const read = solve(p);
        expect(read.answer, where).toBe(p.answer);
        if (rules.boxes) {
          expect(p.choices, where).toHaveLength(BOXES);
          expect(new Set(p.choices).size, where).toBe(BOXES);
          expect(read.matches, where).toHaveLength(1);
          for (const c of p.choices ?? []) {
            expect(c >= 1 && c <= FRAME, where).toBe(true);
            expect(Math.abs(c - p.answer), where).toBeLessThanOrEqual(2); // close, so she has to count
          }
        } else {
          expect(p.choices, where).toBeNull();
        }
        forms.add(p.form);
        totals.add(p.total);
      }
      // Over many seeds the level uses all it offers.
      expect(forms).toEqual(new Set(rules.forms));
      expect(totals).toEqual(new Set(rules.totals));
      if (rules.scatter) expect(scattered).toBeGreaterThan(SEEDS / 2);
    });
  }

  it('uses every answer a level allows, over many seeds', () => {
    for (let level = 1; level <= 30; level++) {
      const rules = rulesFor(level);
      const seen = new Set(Array.from({ length: SEEDS }, (_, s) => at(level, s).answer));
      const most = Math.min(rules.missing[1], Math.max(...rules.totals) - 1);
      for (let n = rules.missing[0]; n <= most; n++) expect(seen.has(n), `level ${level}, answer ${n}`).toBe(true);
    }
  });

  it('puts the right box in every place', () => {
    const places = new Set(Array.from({ length: SEEDS }, (_, s) => {
      const p = at(1, s);
      return p.choices?.indexOf(p.answer);
    }));
    expect(places).toEqual(new Set([0, 1, 2]));
  });
});

describe('make-ten screen helpers', () => {
  it('hints at counting when the frame is there, and asks again when it is not', () => {
    expect(hintFor(puzzle({ show: 'dots' }))).toBe('Count the empty spaces.');
    expect(hintFor(puzzle())).toBe('Count the empty spaces.');
    expect(hintFor(puzzle({ show: 'sum' }))).toBe('Try again. How many more make 10?');
    expect(hintFor(puzzle({ show: 'sum', total: 7, given: 4 }))).toBe('Try again. How many more make 7?');
    expect(ask(6)).toBe('How many more make 6?');
  });

  it('keeps only saved wrong answers that make sense', () => {
    const p = puzzle();
    expect(restoreWrong(p, null)).toEqual([]);
    expect(restoreWrong(p, { wrong: 'x' })).toEqual([]);
    expect(restoreWrong(p, { wrong: [4, 4, 3, -1, 11, 2.5, '5', 0, 10] })).toEqual([4, 0, 10]);
    // With boxes, only numbers that are on a box.
    expect(restoreWrong(puzzle({ choices: [2, 3, 4] }), { wrong: [5, 2, 4] })).toEqual([2, 4]);
  });

  it('draws one space per unit of the total, and a counter in each filled one', () => {
    const svg = frameSvg(puzzle({ total: 7, given: 4, cells: [true, false, true, true, false, false, true] }));
    expect(svg.match(/<rect/g)).toHaveLength(7);
    expect(svg.match(/<circle/g)).toHaveLength(4);
    expect(svg).toContain('viewBox="0 0 520 220"');
    // Make 5: one row, so no empty band under it.
    expect(frameSvg(puzzle({ total: 5, given: 2, cells: [true, true, false, false, false] })))
      .toContain('viewBox="0 0 520 120"');
  });

  it('has a pad with every number from 0 to 10 once, 1 to 10 in order', () => {
    expect(PAD).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]);
  });
});

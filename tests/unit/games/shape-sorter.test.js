// Shape Sorter: every puzzle at every level has one right bin for every thing, uses every bin, and stays inside its
// level's rules (D12, D14, D20, D33). The checks here use their own list of what shape each thing is; they don't trust
// the game's list.
import { describe, expect, it } from 'vitest';
import shapeSorter from '../../../games/shape-sorter/game.js';
import { generate } from '../../../games/shape-sorter/generate.js';
import { LEVELS, MAX_PER_BIN, REAL_FROM, START, ask, rulesFor, spoken } from '../../../games/shape-sorter/levels.js';
import { NAMES, SHAPES, THINGS, thingOf } from '../../../games/shape-sorter/things.js';
import { solve } from '../../../games/shape-sorter/solve.js';
import { DRAWN, shapeSvg, thingSvg } from '../../../games/shape-sorter/draw.js';
import { PICK_FIRST, hintFor, restore } from '../../../games/shape-sorter/view.js';
import { createRng } from '../../../js/core/rng.js';

/** @typedef {import('../../../games/shape-sorter/generate.js').Puzzle} Puzzle */

const SEEDS = 300;

/** Our own copy of the truth: what shape each thing really is. */
const TRUE_SHAPE = {
  'beach-ball': 'sphere', 'tennis-ball': 'sphere', globe: 'sphere', orange: 'sphere',
  tin: 'cylinder', drum: 'cylinder', battery: 'cylinder', candle: 'cylinder', 'toilet-roll': 'cylinder',
  'cereal-box': 'cuboid', book: 'cuboid', parcel: 'cuboid', brick: 'cuboid',
  'ice-cream-cone': 'cone', 'traffic-cone': 'cone', 'party-hat': 'cone',
  dice: 'cube', 'toy-block': 'cube', 'ice-cube': 'cube',
};

/** The look-alikes the owner listed, plus the toilet roll. */
const LOOKALIKES = ['orange', 'candle', 'toilet-roll', 'brick', 'party-hat', 'ice-cube'];

/** The first thing of each shape (levels 1 and 2 have only these). */
const FIRSTS = ['beach-ball', 'tin', 'cereal-box', 'ice-cream-cone', 'dice'];

/** @param {number} level @param {number} s */
const at = (level, s) => generate(level, createRng(`t${s}`, level));

/** @param {string} text */
const words = (text) => text.split(/\s+/).length;

describe('shape-sorter things', () => {
  it('has the five shapes, with simple names before level 21 and real names from it', () => {
    expect(SHAPES).toEqual(['sphere', 'cylinder', 'cuboid', 'cone', 'cube']);
    expect(Object.values(NAMES.simple)).toEqual(['ball', 'tube', 'box', 'cone', 'cube']);
    expect(Object.values(NAMES.real)).toEqual(['sphere', 'cylinder', 'cuboid', 'cone', 'cube']);
  });

  it('gives every thing the shape it really is (checked against our own list), and no thing twice', () => {
    expect(Object.fromEntries(THINGS.map((t) => [t.id, t.shape]))).toEqual(TRUE_SHAPE);
    expect(new Set(THINGS.map((t) => t.id)).size).toBe(THINGS.length);
    for (const t of THINGS) expect(thingOf(t.id)).toBe(t);
    expect(thingOf('egg')).toBeUndefined();
  });

  it('never uses a plain shape as a thing (no giveaways: an ice cream cone, not a cone)', () => {
    for (const t of THINGS) {
      for (const name of [...Object.values(NAMES.simple), ...Object.values(NAMES.real)]) {
        expect(t.name, t.id).not.toBe(name);
      }
    }
  });

  it('has one first thing per shape, enough of each for two per bin, and the look-alikes kept apart', () => {
    expect(THINGS.filter((t) => t.tier === 'easy').map((t) => t.id)).toEqual(FIRSTS);
    expect(THINGS.filter((t) => t.tier === 'lookalike').map((t) => t.id).sort()).toEqual([...LOOKALIKES].sort());
    for (const shape of SHAPES) {
      const usual = THINGS.filter((t) => t.shape === shape && t.tier !== 'lookalike');
      expect(usual.length, shape).toBeGreaterThanOrEqual(MAX_PER_BIN);
    }
  });

  it('never draws a thing the same as a bin (the ice cube is clear ice, not the cube bin)', () => {
    const bins = SHAPES.map((sh) => shapeSvg(sh));
    for (const t of THINGS) expect(bins, t.id).not.toContain(thingSvg(t.id));
    expect(thingSvg('ice-cube')).not.toContain('#a9d6e5'); // not the bins' blue
  });

  it('draws every thing and every shape as our own SVG, with no text or outside images', () => {
    expect([...DRAWN].sort()).toEqual(THINGS.map((t) => t.id).sort());
    for (const svg of [...THINGS.map((t) => thingSvg(t.id)), ...SHAPES.map((s) => shapeSvg(s))]) {
      expect(svg).toMatch(/^<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">.+<\/svg>$/);
      expect(svg).not.toMatch(/<text|<image|href|url\(|NaN|undefined/);
    }
  });
});

describe('shape-sorter ladder', () => {
  it('has 30 levels, with the picker at 1, 11 and 21 (D14)', () => {
    expect(LEVELS).toHaveLength(30);
    expect(shapeSorter.ladder).toEqual({ levels: 30, puzzlesPerLevel: 1, starts: { easy: 1, medium: 11, hard: 21 } });
    expect(shapeSorter.title).toBe('Shape Sorter');
    expect(shapeSorter.icon).toBe('📦');
  });

  it('starts at 2 things and 2 bins, has 5 things and 4 bins at 12, and 8 things and 5 bins at 30', () => {
    expect(rulesFor(1)).toMatchObject({ bins: 2, things: 2, lookalikes: 0 });
    expect(rulesFor(12)).toMatchObject({ bins: 4, things: 5, lookalikes: 0 });
    expect(rulesFor(30)).toMatchObject({ bins: 5, things: 8 });
    expect(rulesFor(30).lookalikes).toBeGreaterThan(0);
  });

  it('never takes bins away, adds things only gently, and brings look-alikes in at the top levels only', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].bins, `level ${i + 1}`).toBeGreaterThanOrEqual(LEVELS[i - 1].bins);
      expect(LEVELS[i].lookalikes, `level ${i + 1}`).toBeGreaterThanOrEqual(LEVELS[i - 1].lookalikes);
      expect(Math.abs(LEVELS[i].things - LEVELS[i - 1].things), `level ${i + 1}`).toBeLessThanOrEqual(1);
    }
    LEVELS.forEach((r, i) => {
      const where = `level ${i + 1}`;
      expect(r.bins, where).toBeGreaterThanOrEqual(2);
      expect(r.bins, where).toBeLessThanOrEqual(5);
      expect(r.things, where).toBeGreaterThanOrEqual(r.bins); // every bin gets one
      expect(r.things, where).toBeLessThanOrEqual(Math.min(8, r.bins * MAX_PER_BIN));
      expect(r.lookalikes, where).toBeLessThanOrEqual(r.things);
      if (i + 1 < 24) expect(r.lookalikes, where).toBe(0);
      expect(r.names, where).toBe(i + 1 >= REAL_FROM ? 'real' : 'simple');
      expect(r.more, where).toBe(i + 1 >= 3);
    });
    expect(REAL_FROM).toBe(21); // where Hard starts
    expect(LEVELS.findIndex((r) => r.bins === 5) + 1).toBeLessThanOrEqual(14); // bins grow to 5 first
  });

  it('keeps level 30 rules above the top (endless) and clamps odd input', () => {
    expect(rulesFor(31)).toBe(LEVELS[29]);
    expect(rulesFor(500)).toBe(LEVELS[29]);
    expect(rulesFor(0)).toBe(LEVELS[0]);
    expect(rulesFor(2.7)).toBe(LEVELS[1]);
  });

  it('reads the bins by name in a few short words', () => {
    expect(ask(['sphere', 'cuboid'], 'simple')).toBe('Ball or box?');
    expect(ask(['cone'], 'simple')).toBe('Cone?');
    expect(ask(['sphere', 'cylinder', 'cuboid', 'cone', 'cube'], 'simple')).toBe('Ball, tube, box, cone or cube?');
    expect(ask(['cube', 'cylinder', 'sphere', 'cuboid', 'cone'], 'real')).toBe('Cube, cylinder, sphere, cuboid or cone?');
    expect(words(ask(SHAPES, 'real'))).toBeLessThanOrEqual(6);
    // 🔊 says what to do first, then the names.
    expect(spoken(['sphere', 'cuboid'], 'simple')).toBe('Put each one in its shape. Ball or box?');
    for (let level = 1; level <= 31; level++) {
      expect(shapeSorter.instruction(level)).toBe(START);
      expect(words(shapeSorter.instruction(level))).toBeLessThanOrEqual(6);
    }
  });
});

describe('shape-sorter solver', () => {
  it('finds the one bin for each thing', () => {
    const p = { bins: /** @type {Puzzle['bins']} */ (['cube', 'sphere']), things: ['orange', 'dice', 'globe'] };
    expect(solve(p)).toEqual({ ok: true, homes: [1, 0, 1] });
  });

  it('refuses a thing with no bin, a bin with no thing, the same bin twice, the same thing twice, or nothing', () => {
    /** @param {string[]} bins @param {string[]} things */
    const ok = (bins, things) => solve({ bins: /** @type {Puzzle['bins']} */ (bins), things }).ok;
    expect(ok(['cube', 'sphere'], ['dice'])).toBe(false); // the ball bin gets nothing
    expect(ok(['cube'], ['dice', 'tin'])).toBe(false); // nowhere for the tin
    expect(ok(['cube', 'cube'], ['dice', 'toy-block'])).toBe(false); // two cube bins: two right answers
    expect(ok(['cube', 'sphere'], ['dice', 'dice', 'orange'])).toBe(false);
    expect(ok(['cube'], ['egg'])).toBe(false);
    expect(ok(['cube'], [])).toBe(false);
    expect(solve({ bins: ['cube'], things: ['tin'] }).homes).toEqual([-1]);
  });
});

describe('shape-sorter puzzles at every level', () => {
  for (let level = 1; level <= 31; level++) {
    it(`level ${level}: one right bin for every thing, every bin used, inside the level's rules`, () => {
      const rules = rulesFor(level);
      const seen = new Set();
      for (let s = 0; s < SEEDS; s++) {
        const { puzzle: p, homes } = at(level, s);
        const where = `level ${level}, seed t${s}`;
        expect(Object.keys(p).sort(), where).toEqual(['bins', 'names', 'things']);
        expect(p.names, where).toBe(level >= 21 ? 'real' : 'simple');
        expect(p.bins, where).toHaveLength(rules.bins);
        expect(new Set(p.bins).size, where).toBe(p.bins.length);
        expect(p.things, where).toHaveLength(rules.things);
        expect(new Set(p.things).size, where).toBe(p.things.length);
        // Our own check: each thing's true shape is in exactly one bin, and that's the generator's answer.
        p.things.forEach((id, i) => {
          const shape = /** @type {Record<string, string>} */ (TRUE_SHAPE)[id];
          expect(p.bins.filter((b) => b === shape), `${where}, ${id}`).toHaveLength(1);
          expect(p.bins[homes[i]], `${where}, ${id}`).toBe(shape);
        });
        const perBin = p.bins.map((b) => p.things.filter((id) => /** @type {Record<string, string>} */ (TRUE_SHAPE)[id] === b).length);
        for (const c of perBin) {
          expect(c, where).toBeGreaterThanOrEqual(1);
          expect(c, where).toBeLessThanOrEqual(MAX_PER_BIN);
        }
        expect(p.things.filter((id) => LOOKALIKES.includes(id)).length, where).toBe(rules.lookalikes);
        if (!rules.more) for (const id of p.things) expect(FIRSTS, where).toContain(id);
        expect(solve(p).ok, where).toBe(true);
        expect(words(ask(p.bins, p.names)), where).toBeLessThanOrEqual(6);
        seen.add(JSON.stringify(p));
      }
      expect(seen.size).toBeGreaterThan(level <= 2 ? 5 : 50); // plenty of different puzzles
    });
  }

  it('uses every shape as a bin, and every thing allowed at a level, over many seeds', () => {
    for (const level of [1, 5, 13, 30]) {
      const bins = new Set();
      const things = new Set();
      for (let s = 0; s < SEEDS; s++) {
        const { puzzle } = at(level, s);
        puzzle.bins.forEach((b) => bins.add(b));
        puzzle.things.forEach((t) => things.add(t));
      }
      expect(bins.size, `level ${level}`).toBe(5);
      const allowed = level <= 2 ? FIRSTS : level < 24 ? THINGS.filter((t) => t.tier !== 'lookalike').map((t) => t.id)
        : THINGS.map((t) => t.id);
      expect([...things].sort(), `level ${level}`).toEqual([...allowed].sort());
    }
  });

  it('gives the same puzzle for the same seed, and different ones for different seeds', () => {
    for (const level of [1, 12, 30]) {
      expect(generate(level, createRng('same01', level))).toEqual(generate(level, createRng('same01', level)));
    }
    expect(generate(30, createRng('aaaaaa', 30)).puzzle).not.toEqual(generate(30, createRng('bbbbbb', 30)).puzzle);
  });
});

describe('shape-sorter screen helpers', () => {
  it('hints kindly at the right shape in a few words, never naming the bin', () => {
    for (const shape of SHAPES) {
      const hint = hintFor(shape);
      expect(hint).toMatch(/^Try again\. /);
      expect(words(hint), hint).toBeLessThanOrEqual(6);
      for (const name of new Set([...Object.values(NAMES.simple), ...Object.values(NAMES.real)])) {
        expect(hint.toLowerCase(), hint).not.toContain(name);
      }
    }
    expect(new Set(SHAPES.map(hintFor)).size).toBe(5);
    expect(words(PICK_FIRST)).toBeLessThanOrEqual(6);
  });

  it('keeps only saved progress that makes sense for this puzzle', () => {
    /** @type {Puzzle} */
    const p = { names: 'simple', bins: ['cube', 'sphere'], things: ['orange', 'dice', 'globe'] }; // homes 1, 0, 1
    expect(restore(p, null)).toEqual({ sorted: [], wrong: [], hint: null });
    expect(restore(p, 'junk')).toEqual({ sorted: [], wrong: [], hint: null });
    expect(restore(p, { sorted: [0, 0, 2, 7, -1, 1.5, '1'], wrong: [[1, 1], [1, 1], [1, 0], [0, 0], [9, 0], [2, 5], 'x', [1]],
      hint: 1 })).toEqual({ sorted: [0, 2], wrong: [[1, 1], [0, 0]], hint: 1 });
    // A hint for a thing that's already sorted is dropped.
    expect(restore(p, { sorted: [1], hint: 1 }).hint).toBeNull();
    expect(restore(p, { hint: 'x' }).hint).toBeNull();
  });
});

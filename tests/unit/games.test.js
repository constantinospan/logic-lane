// Contract tests that run for EVERY registered game. Each game also gets its own tests/unit/games/<id>.test.js
// proving its puzzles are solvable and within each level's difficulty rules.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMING_SOON, GAMES, assertValidGame } from '../../js/core/games.js';
import { assertValidLadder } from '../../js/core/ladder.js';
import { createRng, newSeed } from '../../js/core/rng.js';

const SEEDS_PER_LEVEL = 20;

describe('game registry', () => {
  it('checks a game ladder when there is one, and accepts a game without', () => {
    const base = GAMES[0];
    expect(() => assertValidGame({ ...base, ladder: undefined })).not.toThrow();
    expect(() => assertValidGame({ ...base, ladder: { levels: 3, puzzlesPerLevel: 1, starts: { easy: 2, medium: 1, hard: 3 } } }))
      .toThrow(/increase/);
  });

  it('has unique ids that do not clash with coming-soon tiles', () => {
    const ids = [...GAMES.map((g) => g.id), ...COMING_SOON.map((g) => g.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe.each(GAMES.map((g) => [g.id, g]))('game %s', (_id, game) => {
  afterEach(() => vi.restoreAllMocks());
  /** Top level: a game without a ladder is one endless puzzle at level 1. */
  const top = game.ladder?.levels ?? 1;

  it('has the required fields', () => {
    expect(game.id).toMatch(/^[a-z0-9-]+$/);
    expect(game.title.length).toBeGreaterThan(0);
    expect(game.icon.length).toBeGreaterThan(0);
    expect(Number.isInteger(game.version)).toBe(true);
  });

  it('moves up a level after every solved puzzle (D14: 1 puzzle per level)', () => {
    if (game.ladder) expect(game.ladder.puzzlesPerLevel).toBe(1);
  });

  it('has a valid ladder, or none (D29)', () => {
    expect(() => assertValidGame(game)).not.toThrow();
    if (game.ladder) expect(() => assertValidLadder(game.ladder)).not.toThrow();
  });

  it('has a short instruction at every level', () => {
    for (let level = 1; level <= top; level++) {
      const text = game.instruction(level);
      expect(text.trim().length).toBeGreaterThan(0);
    }
  });

  it('builds the same puzzle from the same seed and level, without Math.random', () => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('createPuzzle must use the rng it is given, not Math.random (D12)');
    });
    for (let level = 1; level <= top; level++) {
      for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
        const seed = `s${level}x${i}`;
        const a = game.createPuzzle(level, createRng(seed, level));
        const b = game.createPuzzle(level, createRng(seed, level));
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      }
    }
  });

  it('accepts random seeds at the top level (endless play)', () => {
    for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
      expect(() => game.createPuzzle(top, createRng(newSeed(), top))).not.toThrow();
    }
  });
});

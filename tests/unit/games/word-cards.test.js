// Word Cards (D29): the word list, the pictures file, and the deck. The heavy checks live here (D20); the browser tests
// cover play, flip, the timer and the layout.
import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { WORDS, pictureId } from '../../../games/word-cards/words.js';
import { TIMERS, createDeck, orderFor, restoreState } from '../../../games/word-cards/deck.js';
import wordCards from '../../../games/word-cards/game.js';
import { createRng } from '../../../js/core/rng.js';
import { toSymbol } from '../../../tools/word-cards/pictures.mjs';

const SVG = fs.readFileSync(new URL('../../../games/word-cards/pictures.svg', import.meta.url), 'utf8');

// Editing the word list changes the deck for a saved seed, so it must come with a version bump (D12). When you change
// WORDS, bump `version` in games/word-cards/game.js and put both new values here.
const PINNED = { version: 1, words: '8cc31de8f6ef' };

/** @param {string} s */
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);

describe('Word Cards words', () => {
  it('has a big pool: 500 or more words (owner, 2026-11-28)', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(500);
  });

  it('never repeats a word or a picture', () => {
    const words = WORDS.map(([w]) => w.toLowerCase());
    expect(new Set(words).size).toBe(words.length);
    const pics = WORDS.map(([, e]) => e);
    expect(new Set(pics).size).toBe(pics.length);
    const ids = WORDS.map(([w]) => pictureId(w));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses short, simple words: letters, spaces and hyphens, a capital first letter', () => {
    for (const [word] of WORDS) {
      expect(word, word).toMatch(/^[A-Z][a-z]*(?:[ -][a-z]+)*$|^T-shirt$|^T-rex$/);
      expect(word.length, word).toBeLessThanOrEqual(16);
    }
  });

  it('keeps out words that are not for a 5-year-old', () => {
    const banned = /\b(gun|pistol|knife|sword|dagger|bomb|beer|wine|cocktail|cigarette|smoking|drug|pill|syringe|needle|skull|coffin|grave|devil|blood|church|mosque|temple|cross|flag|money|casino|kiss|bikini|underwear)\b/i;
    const cutlery = 'Knife and fork'; // the table kind, the only knife allowed
    expect(WORDS.map(([w]) => w).filter((w) => w !== cutlery && banned.test(w))).toEqual([]);
  });

  it('pins the word list to the game version, so a change can never reshuffle an old save', () => {
    expect({ version: wordCards.version, words: hash(JSON.stringify(WORDS)) }).toEqual(PINNED);
  });
});

describe('Word Cards pictures.svg', () => {
  const symbols = [...SVG.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]);

  it('has exactly one picture for every word, and nothing else', () => {
    expect(symbols.sort()).toEqual(WORDS.map(([w]) => pictureId(w)).sort());
  });

  it('only draws: no scripts, links, outside addresses or embedded pages', () => {
    expect(SVG).not.toMatch(/<script|<foreignObject|<iframe|<image|<a[\s>]|<style|@import/i);
    expect(SVG).not.toMatch(/\son[a-z]+\s*=/i);
    expect(SVG).not.toMatch(/(?:xlink:)?href\s*=\s*"(?!#)/);
    expect(SVG).not.toMatch(/url\((?!#)/);
    expect(SVG.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '')).not.toMatch(/https?:|\/\//);
  });

  it('has unique ids, and every reference points to one of them', () => {
    const ids = [...SVG.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    const refs = [...SVG.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map((m) => m[1] ?? m[2]);
    const known = new Set(ids);
    expect(refs.filter((r) => !known.has(r))).toEqual([]);
  });

  it('credits Twemoji (CC BY 4.0) in plain text', () => {
    expect(SVG).toMatch(/<!-- Pictures: Twemoji, by Twitter, Inc and other contributors .*CC BY 4\.0/);
  });

  it('stays small enough to download once and keep offline (under 1.5 MB)', () => {
    expect(SVG.length).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe('the picture tool', () => {
  it('renames ids inside a picture so pictures in one file never clash', () => {
    const out = toSymbol(
      '<svg viewBox="0 0 36 36"><defs><clipPath id="a"><path d="M0 0"/></clipPath></defs>' +
      '<g clip-path="url(#a)"><path d="M1 1"/></g></svg>', 'dog');
    expect(out).toBe('<symbol id="dog" viewBox="0 0 36 36"><defs><clipPath id="dog--a"><path d="M0 0"/>' +
      '</clipPath></defs><g clip-path="url(#dog--a)"><path d="M1 1"/></g></symbol>');
  });

  it('refuses anything that is not drawing', () => {
    const wrap = (/** @type {string} */ body) => `<svg viewBox="0 0 36 36">${body}</svg>`;
    expect(() => toSymbol(wrap('<script>x()</script>'), 'a')).toThrow(/script/);
    expect(() => toSymbol(wrap('<path onclick="x()"/>'), 'a')).toThrow(/event/);
    expect(() => toSymbol(wrap('<use href="other.svg#x"/>'), 'a')).toThrow(/use/);
    expect(() => toSymbol(wrap('<g><path fill="url(http://x)"/></g>'), 'a')).toThrow(/outside/);
    expect(() => toSymbol(wrap('<path xlink:href="http://x"/>'), 'a')).toThrow(/link/);
    expect(() => toSymbol('<svg><path/></svg>', 'a')).toThrow(/viewBox/);
    expect(() => toSymbol('<p>hi</p>', 'a')).toThrow(/single <svg>/);
  });
});

describe('Word Cards deck', () => {
  const all = WORDS.map((_, i) => i);

  it('shuffles the whole list: every word once, no repeats (100 seeds, 4 rounds each)', () => {
    for (let s = 0; s < 100; s++) {
      const deck = createDeck(createRng(`seed${s}`, 1));
      for (let round = 0; round < 4; round++) {
        expect([...orderFor(deck, round)].sort((a, b) => a - b)).toEqual(all);
      }
    }
  });

  it('gives the same cards for the same seed, every time, in every round (D12)', () => {
    const a = createDeck(createRng('k3x9q2', 1));
    const b = createDeck(createRng('k3x9q2', 1));
    expect(b).toEqual(a);
    expect(orderFor(b, 3)).toEqual(orderFor(a, 3));
  });

  it('starts differently for different seeds, and each Play again reshuffles', () => {
    const firsts = new Set();
    for (let s = 0; s < 50; s++) firsts.add(createDeck(createRng(`x${s}`, 1)).order.slice(0, 5).join());
    expect(firsts.size).toBe(50);
    const deck = createDeck(createRng('k3x9q2', 1));
    const rounds = [0, 1, 2, 3].map((r) => orderFor(deck, r).slice(0, 10).join());
    expect(new Set(rounds).size).toBe(4);
  });

  it('restores a good save, and treats anything odd as a fresh start', () => {
    expect(restoreState({ timer: 60, i: 12, round: 2 })).toEqual({ timer: 60, i: 12, round: 2 });
    expect(restoreState({ timer: 0, i: 99999, round: 0 })).toEqual({ timer: 0, i: WORDS.length, round: 0 });
    expect(restoreState({ timer: 30, i: -1, round: 1.5 })).toEqual({ timer: 30, i: 0, round: 0 });
    expect(restoreState({ timer: 45, i: 1, round: 0 })).toBeNull();
    expect(restoreState(null)).toBeNull();
    expect(restoreState('x')).toBeNull();
    expect(TIMERS).toEqual([0, 30, 60, 90]);
  });
});

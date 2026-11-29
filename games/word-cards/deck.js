// The Word Cards deck (D29): the whole word list, shuffled from the seed. No repeats within a game; "Play again"
// shuffles again from the same seed, so a saved game always comes back as the same cards in the same order (D12).

import { createRng } from '../../js/core/rng.js';
import { WORDS } from './words.js';

/**
 * @typedef {object} Deck
 * @property {number[]} order  The first shuffle: indexes into WORDS.
 * @property {string} salt  Seeds the shuffles for "Play again" (round 1, 2, …).
 */

/**
 * @typedef {object} CardState
 * @property {0 | 30 | 60 | 90} timer  Seconds per card, 0 for no timer.
 * @property {number} i  Which card in this round (0-based). WORDS.length means "All done".
 * @property {number} round  0 for the first shuffle, then one more for each "Play again".
 */

export const TIMERS = /** @type {const} */ ([0, 30, 60, 90]);

/** @returns {number[]} 0 … WORDS.length - 1 */
function allIndexes() {
  return WORDS.map((_, i) => i);
}

/**
 * @param {import('../../js/core/rng.js').Rng} rng
 * @returns {Deck}
 */
export function createDeck(rng) {
  const order = rng.shuffle(allIndexes());
  const salt = Array.from({ length: 6 }, () => rng.int(0, 35).toString(36)).join('');
  return { order, salt };
}

/**
 * The card order for one round.
 * @param {Deck} deck
 * @param {number} round
 * @returns {number[]}
 */
export function orderFor(deck, round) {
  return round === 0 ? deck.order : createRng(deck.salt, round).shuffle(allIndexes());
}

/**
 * A saved state, checked: anything odd (an old or broken save) falls back to a fresh start, so she never gets stuck.
 * null means "not started yet": show the timer choice.
 * @param {unknown} saved
 * @returns {CardState | null}
 */
export function restoreState(saved) {
  const s = /** @type {Partial<CardState> | null} */ (saved);
  if (!s || typeof s !== 'object') return null;
  const timer = TIMERS.find((t) => t === s.timer);
  if (timer === undefined) return null;
  const i = Number.isInteger(s.i) && /** @type {number} */ (s.i) >= 0 ? Math.min(/** @type {number} */ (s.i), WORDS.length) : 0;
  const round = Number.isInteger(s.round) && /** @type {number} */ (s.round) >= 0 ? /** @type {number} */ (s.round) : 0;
  return { timer, i, round };
}

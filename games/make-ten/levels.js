// Make 10's ladder (D14, D30): what each level asks for. The generator builds puzzles to these rules and the unit tests
// check every puzzle stays inside them (D12).
//
// The plan's order (docs/PLAN.md, "Game ideas"), about 6 levels each: dots only, dots plus the sum, the number only,
// the 10 = 3 + _ form, then making 5 to 9 on the same ten-frame.

/**
 * How the sum is written. `_` is the missing number, `a` the one she's given, `T` the total.
 * @typedef {'a+_=T' | '_+a=T' | 'T=a+_' | 'T=_+a'} Form
 */

/** @typedef {'dots' | 'dots-sum' | 'sum'} Show  dots: the ten-frame only. sum: the sum only. dots-sum: both. */

/**
 * @typedef {object} Rules
 * @property {Show} show
 * @property {number[]} totals  The total to make, picked per puzzle (10, or 5 to 9 at the top).
 * @property {[number, number]} missing  How many more she needs: [min, max] (never more than total - 1).
 * @property {boolean} scatter  The counters sit anywhere in the frame, not filled in order (only with dots).
 * @property {Form[]} forms  How the sum can be written (only with a sum).
 * @property {boolean} boxes  3 big answer boxes instead of the 0 to 10 pad (the first dots-only levels).
 */

/** The forms, as they appear on the ladder. */
const ADD = /** @type {Form[]} */ (['a+_=T']);
const ADD_BOTH = /** @type {Form[]} */ (['a+_=T', '_+a=T']);
const LEFT = /** @type {Form[]} */ (['T=a+_']);
const LEFT_BOTH = /** @type {Form[]} */ (['T=a+_', 'T=_+a']);
const ALL = /** @type {Form[]} */ (['a+_=T', '_+a=T', 'T=a+_', 'T=_+a']);
const TEN = [10];
const FIVE = [5];
const SIX_TO_NINE = [6, 7, 8, 9];
const FIVE_TO_NINE = [5, 6, 7, 8, 9];

/** @type {Rules[]} index 0 = level 1 */
export const LEVELS = [
  // Dots only: how many empty spaces? Answer boxes first, then the pad.
  { show: 'dots', totals: TEN, missing: [1, 3], scatter: false, forms: ADD, boxes: true },
  { show: 'dots', totals: TEN, missing: [1, 4], scatter: false, forms: ADD, boxes: true },
  { show: 'dots', totals: TEN, missing: [1, 5], scatter: false, forms: ADD, boxes: true },
  { show: 'dots', totals: TEN, missing: [1, 5], scatter: false, forms: ADD, boxes: false },
  { show: 'dots', totals: TEN, missing: [1, 9], scatter: false, forms: ADD, boxes: false },
  { show: 'dots', totals: TEN, missing: [1, 9], scatter: true, forms: ADD, boxes: false },
  // Dots plus the sum.
  { show: 'dots-sum', totals: TEN, missing: [1, 5], scatter: false, forms: ADD, boxes: false },
  { show: 'dots-sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD, boxes: false },
  { show: 'dots-sum', totals: TEN, missing: [1, 9], scatter: true, forms: ADD, boxes: false },
  { show: 'dots-sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD_BOTH, boxes: false },
  { show: 'dots-sum', totals: TEN, missing: [1, 9], scatter: true, forms: ADD_BOTH, boxes: false },
  { show: 'dots-sum', totals: TEN, missing: [1, 9], scatter: true, forms: ADD_BOTH, boxes: false },
  // The number only.
  { show: 'sum', totals: TEN, missing: [1, 5], scatter: false, forms: ADD, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ['_+a=T'], boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD_BOTH, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ADD_BOTH, boxes: false },
  // 10 = 3 + _
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: LEFT, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: LEFT, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: LEFT_BOTH, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ALL, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ALL, boxes: false },
  { show: 'sum', totals: TEN, missing: [1, 9], scatter: false, forms: ALL, boxes: false },
  // Make 5 to make 9, on the same ten-frame: dots and the sum first, then the number only.
  { show: 'dots-sum', totals: FIVE, missing: [1, 4], scatter: false, forms: ADD, boxes: false },
  { show: 'dots-sum', totals: FIVE, missing: [1, 4], scatter: true, forms: ADD_BOTH, boxes: false },
  { show: 'dots-sum', totals: SIX_TO_NINE, missing: [1, 8], scatter: false, forms: ADD, boxes: false },
  { show: 'dots-sum', totals: SIX_TO_NINE, missing: [1, 8], scatter: true, forms: ALL, boxes: false },
  { show: 'sum', totals: FIVE_TO_NINE, missing: [1, 8], scatter: false, forms: ALL, boxes: false },
  { show: 'sum', totals: FIVE_TO_NINE, missing: [1, 8], scatter: false, forms: ALL, boxes: false },
];

/** Answer boxes on the levels that have them. */
export const BOXES = 3;

/** Spaces in the ten-frame: 2 rows of 5. */
export const FRAME = 10;

/**
 * The rules for a level. Above the top level, puzzles keep level 30's rules (endless, D14).
 * @param {number} level
 * @returns {Rules}
 */
export function rulesFor(level) {
  const i = Math.min(Math.max(1, Math.floor(level)), LEVELS.length) - 1;
  return LEVELS[i];
}

/**
 * What 🔊 reads, and the question on screen.
 * @param {number} total
 * @returns {string}
 */
export function ask(total) {
  return `How many more make ${total}?`;
}

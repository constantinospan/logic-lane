// Seesaw's ladder (D14, D31): what each level asks for. The generator builds puzzles to these rules and the unit tests
// check every puzzle stays inside them (D12).
//
// 1–4: which way will it tip? One plain block each side. 5–8: make it level with one block. 9–12: heavier blocks at
// the same distance. 13–20: weight and distance together, with spare blocks. 21–30: mystery bags she weighs.

/** @typedef {'guess' | 'level'} Kind  guess: "Which way will it tip?". level: "Make it level." */

/**
 * How the generator places the blocks of its own answer on "make it level" puzzles.
 * - mirror: at the same distance as the blocks they balance, so counting the dots is enough.
 * - apart: at least one at another distance, so distance matters.
 * - any: anywhere.
 * @typedef {'mirror' | 'apart' | 'any'} Answer
 */

/**
 * @typedef {object} GuessRules  "Which way?" puzzles: every block is already on the seesaw.
 * @property {[number, number]} perSide  Blocks on each side: [min, max].
 * @property {number[]} distances  Pegs the blocks may sit on (1 is next to the middle, 3 the end).
 * @property {boolean} sameDistance  Every block sits at the same distance, so only the weights decide.
 * @property {boolean} tricky  About half the puzzles fool a child who only counts dots: the side with more dots
 *   isn't the one that goes down (or the dots are equal and it still tips).
 */

/**
 * @typedef {object} LevelRules  "Make it level" puzzles: some blocks are fixed, she drags the others from the tray.
 * @property {[number, number]} fixed  Fixed blocks on the seesaw: [min, max] (not counting a bag).
 * @property {boolean} bothSides  With 2 fixed blocks, one sits on each side (otherwise they're all on one side).
 * @property {[number, number]} place  Blocks in the generator's own answer: [min, max].
 * @property {number} spares  Extra blocks in the tray that the answer doesn't use.
 * @property {number[]} distances  Pegs fixed blocks may sit on.
 * @property {number[] | null} fixedWeights  Weights of the fixed blocks, or null for any of the level's weights.
 * @property {Answer} answer
 */

/**
 * @typedef {object} BagRules  A mystery bag, fixed on the seesaw, with a new weight every puzzle.
 * @property {number[]} distances  Pegs the bag may sit on.
 * @property {number} extra  Fixed blocks next to the bag (on either side).
 * @property {number[] | null} tray  The tray is always these blocks, or null for the answer's blocks plus spares.
 * @property {Answer} answer
 * @property {[number, number]} place  Blocks in the generator's own answer, when the tray is built from it.
 * @property {number} spares  Extra blocks when the tray is built from the answer.
 */

/**
 * @typedef {object} Rules
 * @property {Kind[]} kinds  One is picked per puzzle.
 * @property {number[]} weights  Block weights that can appear (dots per block).
 * @property {GuessRules | null} guess
 * @property {LevelRules | null} level
 * @property {BagRules | null} bag  Bag levels are always "make it level".
 */

/** Bag weights: 1 to 6, new every puzzle. */
export const BAG_WEIGHTS = /** @type {const} */ ([1, 6]);

/** The pegs on each side, from the middle out. */
export const DISTANCES = [1, 2, 3];

const ONE = [1];
const ALL = [1, 2, 3];

/** @param {number[]} distances @returns {GuessRules} */
const oneEach = (distances) => ({ perSide: [1, 1], distances, sameDistance: false, tricky: false });

/** @param {Partial<LevelRules>} r @returns {LevelRules} */
const level = (r) => ({ fixed: [1, 1], bothSides: false, place: [1, 1], spares: 0, distances: ALL,
  fixedWeights: null, answer: 'any', ...r });

/** @param {Partial<BagRules>} r @returns {BagRules} */
const bag = (r) => ({ distances: ALL, extra: 0, tray: null, answer: 'any', place: [1, 2], spares: 1, ...r });

/** @type {Rules[]} */
const HEAVY = [
  {
    kinds: ['guess', 'level'], weights: ALL,
    guess: { perSide: [1, 1], distances: ALL, sameDistance: true, tricky: false },
    level: level({ answer: 'mirror', place: [1, 2], fixedWeights: [2, 3] }),
    bag: null,
  },
];

/** @param {[number, number]} perSide @param {number} spares @returns {Rules} */
const both = (perSide, spares) => ({
  kinds: ['guess', 'level'], weights: ALL,
  guess: { perSide, distances: ALL, sameDistance: false, tricky: true },
  level: level({ fixed: [1, 2], bothSides: true, place: [1, 2], spares, answer: 'apart' }),
  bag: null,
});

/** @param {BagRules} b @returns {Rules} */
const bagLevel = (b) => ({ kinds: ['level'], weights: ALL, guess: null, level: null, bag: b });

/** @type {Rules[]} index 0 = level 1 */
export const LEVELS = [
  // Which way? One plain block each side. First the end or next to the middle, then any peg.
  ...Array(2).fill({ kinds: ['guess'], weights: ONE, guess: oneEach([1, 3]), level: null, bag: null }),
  ...Array(2).fill({ kinds: ['guess'], weights: ONE, guess: oneEach(ALL), level: null, bag: null }),
  // Make it level with one block: first one block to copy, then one each side already.
  ...Array(2).fill({ kinds: ['level'], weights: ONE, guess: null, level: level({ answer: 'mirror' }), bag: null }),
  ...Array(2).fill({ kinds: ['level'], weights: ONE, guess: null, level: level({ fixed: [2, 2], bothSides: true }),
    bag: null }),
  // Heavier blocks, at the same distance: the dots decide.
  ...Array(4).fill(HEAVY[0]),
  // Weight and distance together, with spare blocks in the tray.
  ...Array(4).fill(both([1, 2], 1)),
  ...Array(4).fill(both([1, 2], 2)),
  // Mystery bags: weigh it with blocks at the same distance first, then anywhere.
  ...Array(3).fill(bagLevel(bag({ tray: ALL, answer: 'mirror', spares: 0 }))),
  ...Array(2).fill(bagLevel(bag({ tray: ALL, answer: 'any', spares: 0 }))),
  // A bag far out, weighed with blocks at another distance. Then a bag with a block next to it.
  ...Array(3).fill(bagLevel(bag({ distances: [2, 3], answer: 'apart' }))),
  ...Array(2).fill(bagLevel(bag({ extra: 1 }))),
];

/**
 * The rules for a level. Above the top level, puzzles keep level 30's rules (endless, D14).
 * @param {number} lvl
 * @returns {Rules}
 */
export function rulesFor(lvl) {
  const i = Math.min(Math.max(1, Math.floor(lvl)), LEVELS.length) - 1;
  return LEVELS[i];
}

/** What 🔊 reads for each kind of puzzle. */
export const ASK = {
  guess: 'Which way will it tip?',
  level: 'Make it level.',
  bag: 'How heavy is the bag?',
};

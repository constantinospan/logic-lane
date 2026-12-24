// Shape Sorter's shapes and everyday things (D33). Every thing has exactly one shape, and it's really that shape (no egg
// as a ball, no tent or pyramid). The unit tests check this list against their own copy.

/** @typedef {'sphere' | 'cylinder' | 'cuboid' | 'cone' | 'cube'} Shape */
/** @typedef {'simple' | 'real'} Names  Simple names (ball, tube, box) before level 21, real ones (sphere…) from 21. */
/**
 * easy: the first one of each shape. more: the rest, from level 3. lookalike: trickier ones, only at the top levels.
 * @typedef {'easy' | 'more' | 'lookalike'} Tier
 */

/**
 * @typedef {object} Thing
 * @property {string} id
 * @property {string} name  What a screen reader says. Never shown or spoken to her.
 * @property {Shape} shape
 * @property {Tier} tier
 */

/** @type {Shape[]} */
export const SHAPES = ['sphere', 'cylinder', 'cuboid', 'cone', 'cube'];

/** What each bin is called, in simple and real names. @type {Record<Names, Record<Shape, string>>} */
export const NAMES = {
  simple: { sphere: 'ball', cylinder: 'tube', cuboid: 'box', cone: 'cone', cube: 'cube' },
  real: { sphere: 'sphere', cylinder: 'cylinder', cuboid: 'cuboid', cone: 'cone', cube: 'cube' },
};

/** @type {Thing[]} */
export const THINGS = [
  { id: 'beach-ball', name: 'beach ball', shape: 'sphere', tier: 'easy' },
  { id: 'tennis-ball', name: 'tennis ball', shape: 'sphere', tier: 'more' },
  { id: 'globe', name: 'globe', shape: 'sphere', tier: 'more' },
  { id: 'orange', name: 'orange', shape: 'sphere', tier: 'lookalike' },

  { id: 'tin', name: 'tin', shape: 'cylinder', tier: 'easy' },
  { id: 'drum', name: 'drum', shape: 'cylinder', tier: 'more' },
  { id: 'battery', name: 'battery', shape: 'cylinder', tier: 'more' },
  { id: 'candle', name: 'candle', shape: 'cylinder', tier: 'lookalike' },
  { id: 'toilet-roll', name: 'toilet roll', shape: 'cylinder', tier: 'lookalike' },

  { id: 'cereal-box', name: 'cereal box', shape: 'cuboid', tier: 'easy' },
  { id: 'book', name: 'book', shape: 'cuboid', tier: 'more' },
  { id: 'parcel', name: 'parcel', shape: 'cuboid', tier: 'more' },
  { id: 'brick', name: 'brick', shape: 'cuboid', tier: 'lookalike' },

  { id: 'ice-cream-cone', name: 'ice cream cone', shape: 'cone', tier: 'easy' },
  { id: 'traffic-cone', name: 'traffic cone', shape: 'cone', tier: 'more' },
  { id: 'party-hat', name: 'party hat', shape: 'cone', tier: 'lookalike' },

  { id: 'dice', name: 'dice', shape: 'cube', tier: 'easy' },
  { id: 'toy-block', name: 'toy block', shape: 'cube', tier: 'more' },
  { id: 'ice-cube', name: 'ice cube', shape: 'cube', tier: 'lookalike' },
];

/** @type {Map<string, Thing>} */
const BY_ID = new Map(THINGS.map((t) => [t.id, t]));

/**
 * @param {string} id
 * @returns {Thing | undefined}
 */
export function thingOf(id) {
  return BY_ID.get(id);
}

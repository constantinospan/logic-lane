// Seesaw's pictures, drawn as SVG (no image files). Every string here is fixed or built from the puzzle's own numbers,
// never from text a person typed. Sizes are in the drawing's own units; CSS scales the whole picture to the screen.

/** @typedef {import('./model.js').Piece} Piece */
/** @typedef {import('./model.js').Tip} Tip */

export const W = 760; // drawing width
export const CX = W / 2; // the middle, over the triangle
export const PEG = 110; // from one peg to the next
export const HALF = 360; // half the plank
export const THICK = 24; // the plank
export const LIFT = 90; // the triangle's height: how far an end drops when it tips
export const BW = 84; // block width
export const UNIT = 64; // block height per dot
export const BAG = 96; // the bag's width and height (the same for every weight, so its size gives nothing away)
const GROUND = 18;
const ROOM = 100; // above the tallest stack: the high end rises about this much when it tips

/** How far the plank turns when one end touches the ground, in degrees. */
export const ANGLE = (Math.asin(LIFT / HALF) * 180) / Math.PI;

const INK = '#1f2933';
const LINE = `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`;
const BLOCK = '#56b4e9'; // Okabe–Ito sky blue: blocks she can move
const PINNED = '#e69f00'; // Okabe–Ito orange: fixed blocks (with a pin, so it isn't colour alone)
const WOOD = '#c48a4f';
const SACK = '#e8cf9a';

/** @param {Piece} p */
export const heightOf = (p) => (p.bag ? BAG : p.w * UNIT);

/** @param {number} d  A peg, -3 to 3 (not 0). */
export const pegX = (d) => CX + d * PEG;

/**
 * Where everything sits, for a puzzle whose pieces could all end up on one peg.
 * @param {readonly Piece[]} pieces
 */
export function layout(pieces) {
  let tallest = 0;
  const movable = pieces.filter((p) => !p.fixed).reduce((sum, p) => sum + heightOf(p), 0);
  for (const d of [-3, -2, -1, 1, 2, 3]) {
    const fixedHere = pieces.filter((p) => p.fixed && p.at === d).reduce((sum, p) => sum + heightOf(p), 0);
    tallest = Math.max(tallest, fixedHere + movable);
  }
  const top = tallest + ROOM; // the plank's top edge
  const ground = top + THICK + LIFT;
  return { top, ground, height: ground + GROUND };
}

/**
 * One block: a stack of `w` squares stuck together, one dot each, so 2 dots look like 2 blocks. Fixed blocks are
 * orange with a pin on top.
 * @param {number} w
 * @param {boolean} fixed
 * @param {number} x  Left edge.
 * @param {number} y  Top edge.
 * @returns {string}
 */
export function blockSvg(w, fixed, x, y) {
  const parts = [];
  parts.push(`<rect x="${x}" y="${y}" width="${BW}" height="${w * UNIT}" rx="10" fill="${fixed ? PINNED : BLOCK}" ${LINE}/>`);
  for (let k = 0; k < w; k++) {
    const cy = y + k * UNIT + UNIT / 2;
    if (k > 0) parts.push(`<path d="M${x + 4} ${y + k * UNIT} H${x + BW - 4}" ${LINE} stroke-width="3"/>`);
    parts.push(`<circle cx="${x + BW / 2}" cy="${cy}" r="11" fill="${INK}"/>`);
  }
  if (fixed) {
    // A pin pushed into the top: it stays where it is.
    parts.push(`<path d="M${x + BW / 2} ${y - 2} V${y + 14}" ${LINE} stroke-width="4"/>`,
      `<circle cx="${x + BW / 2}" cy="${y - 10}" r="10" fill="#d1495b" ${LINE} stroke-width="4"/>`);
  }
  return parts.join('');
}

/**
 * The mystery bag: a sack with a big "?" (or its weight, once it's weighed).
 * @param {number} x  Left edge.
 * @param {number} y  Top edge.
 * @param {number | null} weight  Shown once it's weighed; null shows "?".
 * @returns {string}
 */
export function bagSvg(x, y, weight) {
  const r = x + BAG;
  const b = y + BAG;
  const sack = `M${x + 30} ${y + 22} C${x + 6} ${y + 40} ${x} ${b - 26} ${x + 8} ${b - 8} Q${x + BAG / 2} ${b + 4} ${r - 8} ${b - 8}`
    + ` C${r} ${b - 26} ${r - 6} ${y + 40} ${r - 30} ${y + 22} Z`;
  return `<path d="${sack}" fill="${SACK}" ${LINE}/>`
    + `<path d="M${x + 30} ${y + 22} L${x + 22} ${y + 4} H${r - 22} L${r - 30} ${y + 22}" fill="${SACK}" ${LINE}/>`
    + `<path d="M${x + 28} ${y + 22} H${r - 28}" ${LINE} stroke-width="7"/>`
    + `<text x="${x + BAG / 2}" y="${b - 20}" text-anchor="middle" font-size="50" font-weight="800" fill="${INK}"`
    + ` font-family="system-ui, sans-serif">${weight === null ? '?' : weight}</text>`;
}

/**
 * A piece standing with its bottom at `bottom`, centred on `cx`.
 * @param {Piece} p
 * @param {number} cx
 * @param {number} bottom
 * @param {boolean} reveal  Show the bag's weight.
 * @param {boolean} [pins]  Draw fixed blocks with their pin (not on "which way?", where nothing moves).
 */
export function pieceSvg(p, cx, bottom, reveal, pins = true) {
  const h = heightOf(p);
  return p.bag ? bagSvg(cx - BAG / 2, bottom - h, reveal ? p.w : null)
    : blockSvg(p.w, p.fixed && pins, cx - BW / 2, bottom - h);
}

/**
 * A piece on its own, for the tray and while it's dragged.
 * @param {Piece} p
 * @returns {string}
 */
export function pieceAlone(p) {
  const h = heightOf(p);
  const pad = 14; // room for the outline and a pin
  return `<svg viewBox="${-pad / 2} ${-pad} ${(p.bag ? BAG : BW) + pad} ${h + pad * 1.5}" aria-hidden="true"`
    + ` focusable="false">${pieceSvg(p, (p.bag ? BAG : BW) / 2, h, false)}</svg>`;
}

/**
 * The parts of the seesaw that never change in a puzzle: the triangle, the ground, the props and the arrow that shows
 * which side went down. The plank and what's on it are drawn into `.ss-beam` by `beamSvg`.
 * @param {ReturnType<typeof layout>} at
 * @returns {string}
 */
export function frameSvg(at) {
  const apex = at.top + THICK;
  const props = [-1, 1].map((s) => {
    const x = CX + s * (HALF - 30) - 22;
    return `<g class="ss-prop ss-prop-${s < 0 ? 'left' : 'right'}"><rect x="${x}" y="${apex}" width="44"`
      + ` height="${LIFT}" rx="4" fill="#8d99a6" ${LINE}/></g>`;
  });
  // The arrow over the side that went down, high up where nothing ever is.
  const arrows = [-1, 1].map((s) => {
    const x = CX + s * (HALF - 40);
    return `<path class="ss-arrow ss-arrow-${s < 0 ? 'left' : 'right'}" d="M${x - 14} 10 H${x + 14} V44 H${x + 30}`
      + ` L${x} 78 L${x - 30} 44 H${x - 14} Z" fill="#d1495b" ${LINE}/>`;
  });
  return `<rect x="0" y="${at.ground}" width="${W}" height="${at.height - at.ground}" fill="#7cc36b"/>`
    + `<path d="M0 ${at.ground} H${W}" ${LINE}/>`
    + `<path d="M${CX} ${apex} L${CX + 62} ${at.ground} H${CX - 62} Z" fill="#52606d" ${LINE}/>`
    + props.join('') + arrows.join('');
}

/**
 * The plank and everything on it.
 * @param {ReturnType<typeof layout>} at
 * @param {readonly Piece[]} pieces
 * @param {readonly number[]} spots
 * @param {readonly number[]} order  Movable pieces in the order she put them on (later ones stack on top).
 * @param {boolean} reveal
 * @param {boolean} pins
 * @returns {string}
 */
export function beamSvg(at, pieces, spots, order, reveal, pins) {
  const parts = [];
  // Where a dragged block would land: one column per peg, shown while she drags.
  for (const d of [-3, -2, -1, 1, 2, 3]) {
    parts.push(`<rect class="ss-slot" data-d="${d}" x="${pegX(d) - PEG / 2 + 4}" y="0" width="${PEG - 8}"`
      + ` height="${at.top}" rx="16"/>`);
  }
  parts.push(`<rect x="${CX - HALF}" y="${at.top}" width="${HALF * 2}" height="${THICK}" rx="8" fill="${WOOD}" ${LINE}/>`);
  for (const d of [-3, -2, -1, 1, 2, 3]) {
    parts.push(`<circle cx="${pegX(d)}" cy="${at.top + THICK / 2}" r="6" fill="${INK}"/>`);
  }
  const stacking = [...pieces.flatMap((p, i) => (p.fixed ? [i] : [])), ...order];
  /** @type {Map<number, number>} */
  const heights = new Map();
  for (const i of stacking) {
    const d = spots[i];
    if (!d) continue;
    const below = heights.get(d) ?? 0;
    const p = pieces[i];
    const cls = p.fixed ? 'ss-piece ss-fixed' : 'ss-piece ss-movable';
    parts.push(`<g class="${cls}" data-i="${i}">${pieceSvg(p, pegX(d), at.top - below, reveal, pins)}</g>`);
    heights.set(d, below + heightOf(p));
  }
  return parts.join('');
}

/**
 * A small seesaw for the guess buttons, tipped the way the button says.
 * @param {Tip} tip
 * @returns {string}
 */
export function tipIcon(tip) {
  const turn = tip === 'left' ? -18 : tip === 'right' ? 18 : 0;
  return `<svg viewBox="0 0 100 64" aria-hidden="true" focusable="false">`
    + `<path d="M50 34 L66 60 H34 Z" fill="#52606d" ${LINE} stroke-width="4"/>`
    + `<g transform="rotate(${turn} 50 34)"><rect x="6" y="26" width="88" height="10" rx="4" fill="${WOOD}" ${LINE}`
    + ` stroke-width="4"/></g></svg>`;
}

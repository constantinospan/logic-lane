// Shape Sorter's pictures, drawn as SVG in a 100 × 100 box (no image files, no emoji). Every string here is fixed or
// built from our own numbers, never from text a person typed. Solid things get a light top and a dark side, so their
// shape reads as 3D.

/** @typedef {import('./things.js').Shape} Shape */

const INK = '#1f2933';
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const LIGHT = 'fill="#ffffff" fill-opacity="0.4"';
const DARK = `fill="${INK}" fill-opacity="0.22"`;

/** @param {number} n */
const r = (n) => Math.round(n * 10) / 10;

/**
 * A ball shape: the colour, what's drawn on it, then the shading and the outline.
 * @param {number} cx @param {number} cy @param {number} rad @param {string} fill @param {string} [art]
 */
function sphere(cx, cy, rad, fill, art = '') {
  return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}"/>${art}`
    + `<path d="M${cx + rad} ${cy} A${rad} ${rad} 0 0 1 ${cx - rad} ${cy} A${rad} ${r(rad * 0.7)} 0 0 0 ${cx + rad} ${cy} Z" ${DARK}/>`
    + `<ellipse cx="${r(cx - rad * 0.38)}" cy="${r(cy - rad * 0.42)}" rx="${r(rad * 0.3)}" ry="${r(rad * 0.2)}" ${LIGHT}/>`
    + `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" ${LINE}/>`;
}

/**
 * An upright tube shape: its body from the top ellipse (centre `cx, top`) down `h`.
 * @param {{ cx: number, top: number, rx: number, ry: number, h: number }} g
 * @param {string} body  The side's colour.
 * @param {string} lid  The top's colour.
 * @param {string} [art]  Drawn on the side, under the shading.
 * @param {string} [onTop]  Drawn on the top.
 */
function cylinder({ cx, top, rx, ry, h }, body, lid, art = '', onTop = '') {
  const [x1, x2, bottom] = [cx - rx, cx + rx, top + h];
  const sx = r(cx + rx * 0.45);
  const sy = r(ry * Math.sqrt(1 - 0.45 * 0.45));
  return `<path d="M${x1} ${top} V${bottom} A${rx} ${ry} 0 0 0 ${x2} ${bottom} V${top} Z" fill="${body}"/>${art}`
    + `<path d="M${sx} ${r(top + sy)} V${r(bottom + sy)} A${rx} ${ry} 0 0 0 ${x2} ${bottom} V${top} A${rx} ${ry} 0 0 1 ${sx} ${r(top + sy)} Z" ${DARK}/>`
    + `<path d="M${x1} ${top} V${bottom} A${rx} ${ry} 0 0 0 ${x2} ${bottom} V${top}" fill="none" ${LINE}/>`
    + `<ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="${ry}" fill="${lid}"/>`
    + `<ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="${ry}" ${LIGHT}/>${onTop}`
    + `<ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="${ry}" fill="none" ${LINE}/>`;
}

/**
 * A box shape: the front `w × h` at (x, y), going back `d`. `art` gets helpers that find points on each face.
 * @param {{ x: number, y: number, w: number, h: number, d: number }} g
 * @param {string} fill
 * @param {(at: { front: (u: number, t: number) => string, top: (u: number, v: number) => string,
 *   side: (v: number, t: number) => string }) => string} [art]
 */
function cuboid({ x, y, w, h, d }, fill, art) {
  const dx = r(d * 0.55);
  const dy = r(d * 0.42);
  const front = `M${x} ${y} h${w} v${h} h${-w} Z`;
  const top = `M${x} ${y} l${dx} ${-dy} h${w} l${-dx} ${dy} Z`;
  const side = `M${x + w} ${y} l${dx} ${-dy} v${h} l${-dx} ${dy} Z`;
  const at = {
    front: (/** @type {number} */ u, /** @type {number} */ t) => `${r(x + u * w)} ${r(y + t * h)}`,
    top: (/** @type {number} */ u, /** @type {number} */ v) => `${r(x + u * w + v * dx)} ${r(y - v * dy)}`,
    side: (/** @type {number} */ v, /** @type {number} */ t) => `${r(x + w + v * dx)} ${r(y - v * dy + t * h)}`,
  };
  return `<path d="${front} ${top} ${side}" fill="${fill}"/>`
    + `<path d="${top}" ${LIGHT}/><path d="${side}" ${DARK}/>${art ? art(at) : ''}`
    + `<path d="${front} ${top} ${side}" fill="none" ${LINE}/>`;
}

/**
 * A cone shape, point up: the point at (cx, tip), the round base around (cx, base).
 * @param {number} cx @param {number} tip @param {number} base @param {number} rx @param {number} ry
 * @param {string} fill @param {string} [art]
 */
function cone(cx, tip, base, rx, ry, fill, art = '') {
  const shape = `M${cx} ${tip} L${cx + rx} ${base} A${rx} ${ry} 0 0 1 ${cx - rx} ${base} Z`;
  return `<path d="${shape}" fill="${fill}"/>${art}`
    + `<path d="M${cx} ${tip} L${cx + rx} ${base} A${rx} ${ry} 0 0 1 ${cx} ${base + ry} Z" ${DARK}/>`
    + `<path d="${shape}" fill="none" ${LINE}/>`;
}

/**
 * A stripe round a cone, between heights y1 and y2 (point up at `tip`, base at `base`).
 * @param {number} cx @param {number} tip @param {number} base @param {number} rx @param {number} ry
 * @param {number} y1 @param {number} y2 @param {string} fill
 */
function coneBand(cx, tip, base, rx, ry, y1, y2, fill) {
  const k = (/** @type {number} */ y) => (y - tip) / (base - tip);
  const [a, b] = [r(rx * k(y1)), r(rx * k(y2))];
  const [ay, by] = [r(ry * k(y1)), r(ry * k(y2))];
  return `<path d="M${r(cx - a)} ${y1} A${a} ${ay} 0 0 0 ${r(cx + a)} ${y1} L${r(cx + b)} ${y2} `
    + `A${b} ${by} 0 0 1 ${r(cx - b)} ${y2} Z" fill="${fill}"/>`;
}

/** @param {string} points @param {string} fill @param {number} [size] */
const dot = (points, fill, size = 3.8) => {
  const [x, y] = points.split(' ');
  return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
};

/** Cube geometry shared by the dice, the toy block and the ice cube. */
const CUBE = { x: 22, y: 42, w: 40, h: 40, d: 40 };

/** Each thing's drawing. @type {Record<string, string>} */
const ART = {
  'beach-ball': sphere(50, 52, 36, '#ffffff',
    `<path d="M50 16 A36 36 0 0 0 50 88 C30 70 30 34 50 16 Z" fill="#ef476f"/>`
    + `<path d="M50 16 A36 36 0 0 1 50 88 C70 70 70 34 50 16 Z" fill="#118ab2"/>`
    + `<path d="M50 16 C30 34 30 70 50 88 M50 16 C70 34 70 70 50 88" fill="none" stroke="${INK}" stroke-width="2"/>`),
  'tennis-ball': sphere(50, 52, 34, '#d4e157',
    '<path d="M22 32 C42 42 42 62 22 72 M78 32 C58 42 58 62 78 72" fill="none" stroke="#ffffff" stroke-width="5"'
    + ' stroke-linecap="round"/>'),
  globe: sphere(50, 52, 36, '#118ab2',
    '<path d="M30 32 C38 24 52 28 50 38 C48 46 38 44 36 54 C34 62 24 58 22 50 C20 42 24 36 30 32 Z'
    + ' M58 58 C66 52 78 56 76 66 C74 74 62 80 57 72 C53 66 54 62 58 58 Z'
    + ' M60 24 C66 21 74 26 69 32 C64 35 57 30 60 24 Z" fill="#06d6a0"/>'),
  orange: sphere(50, 55, 33, '#f4a32a',
    '<circle cx="40" cy="62" r="1.6" fill="#c46a12"/><circle cx="58" cy="48" r="1.6" fill="#c46a12"/>'
    + '<circle cx="62" cy="68" r="1.6" fill="#c46a12"/><circle cx="46" cy="44" r="1.6" fill="#c46a12"/>')
    + `<path d="M50 23 V15" fill="none" ${LINE}/>`
    + `<path d="M51 18 C57 8 69 9 73 13 C67 21 57 22 51 18 Z" fill="#2a9d8f" ${LINE}/>`,

  tin: cylinder({ cx: 50, top: 24, rx: 28, ry: 9, h: 56 }, '#c0c7cf', '#dde2e7',
    '<path d="M22 40 A28 9 0 0 0 78 40 V66 A28 9 0 0 1 22 66 Z" fill="#ef476f"/>'
    + '<path d="M22 40 A28 9 0 0 0 78 40 M22 66 A28 9 0 0 0 78 66" fill="none" stroke="#1f2933" stroke-width="2"/>',
    `<ellipse cx="50" cy="24" rx="22" ry="6.5" fill="none" stroke="${INK}" stroke-width="2"/>`),
  drum: cylinder({ cx: 50, top: 38, rx: 34, ry: 10, h: 40 }, '#ef476f', '#fdf6ec',
    '<path d="M16 46 L24 72 L32 50 L40 76 L50 52 L60 76 L68 50 L76 72 L84 46" fill="none" stroke="#fdf6ec"'
    + ' stroke-width="3" stroke-linejoin="round"/>')
    + `<path d="M40 36 L24 10 M60 36 L76 10" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
    + '<path d="M40 36 L24 10 M60 36 L76 10" fill="none" stroke="#e0a458" stroke-width="3.5" stroke-linecap="round"/>',
  battery: cylinder({ cx: 50, top: 24, rx: 17, ry: 5.5, h: 64 }, '#3d5a80', '#f4a32a',
    '<path d="M33 24 V42 A17 5.5 0 0 0 67 42 V24 Z" fill="#f4a32a"/>'
    + '<path d="M33 42 A17 5.5 0 0 0 67 42" fill="none" stroke="#1f2933" stroke-width="2"/>'
    + '<path d="M50 30 V40 M45 35 H55" fill="none" stroke="#1f2933" stroke-width="3" stroke-linecap="round"/>',
    cylinder({ cx: 50, top: 16, rx: 7, ry: 2.5, h: 8 }, '#c0c7cf', '#dde2e7')),
  candle: cylinder({ cx: 50, top: 38, rx: 15, ry: 5, h: 50 }, '#f7b7c8', '#fbd3de')
    + `<path d="M50 38 V28" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`
    + '<path d="M50 9 C57 17 58 25 50 29 C42 25 43 17 50 9 Z" fill="#ffd166" stroke="#f4772a" stroke-width="2.5"'
    + ' stroke-linejoin="round"/>',
  'toilet-roll': cylinder({ cx: 50, top: 30, rx: 28, ry: 10, h: 46 }, '#ffffff', '#ffffff', '',
    `<ellipse cx="50" cy="30" rx="10" ry="3.6" fill="#c8945a" stroke="${INK}" stroke-width="2"/>`),

  'cereal-box': cuboid({ x: 24, y: 32, w: 40, h: 58, d: 22 }, '#ffd166', (at) =>
    `<path d="M${at.front(0, 0)} L${at.front(1, 0)} L${at.front(1, 0.2)} L${at.front(0, 0.2)} Z" fill="#ef476f"/>`
    + '<circle cx="38" cy="61" r="3" fill="#f4772a"/><circle cx="45" cy="58" r="3" fill="#f4772a"/>'
    + '<circle cx="51" cy="62" r="3" fill="#f4772a"/>'
    + `<path d="M30 64 H58 Q56 80 44 80 Q32 80 30 64 Z" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`),
  book: cuboid({ x: 14, y: 60, w: 52, h: 14, d: 48 }, '#fdf6ec', (at) =>
    `<path d="M${at.top(0, 0)} L${at.top(0, 1)} L${at.top(1, 1)} L${at.top(1, 0)} Z" fill="#118ab2"/>`
    + `<path d="M${at.top(0.2, 0.35)} L${at.top(0.2, 0.65)} L${at.top(0.8, 0.65)} L${at.top(0.8, 0.35)} Z"`
    + ' fill="#ffd166"/>'
    + `<path d="M${at.front(0.02, 0.35)} H${r(14 + 52 * 0.98)} M${at.front(0.02, 0.68)} H${r(14 + 52 * 0.98)}"`
    + ' fill="none" stroke="#9aa5b1" stroke-width="1.5"/>'),
  parcel: cuboid({ x: 16, y: 46, w: 52, h: 34, d: 34 }, '#c8945a', (at) =>
    `<path d="M${at.front(0.42, 0)} L${at.front(0.58, 0)} L${at.front(0.58, 1)} L${at.front(0.42, 1)} Z" fill="#f1dcae"/>`
    + `<path d="M${at.top(0.42, 0)} L${at.top(0.42, 1)} L${at.top(0.58, 1)} L${at.top(0.58, 0)} Z" fill="#f1dcae"/>`),
  brick: cuboid({ x: 14, y: 54, w: 60, h: 22, d: 30 }, '#c0553a', (at) =>
    dot(at.front(0.2, 0.5), '#9c3f28', 1.6) + dot(at.front(0.55, 0.3), '#9c3f28', 1.6)
    + dot(at.front(0.8, 0.7), '#9c3f28', 1.6) + dot(at.top(0.35, 0.5), '#9c3f28', 1.6)),

  'ice-cream-cone': (() => {
    // Point down, filled to the brim: still a cone (no scoop, which would be a ball on top).
    const [cx, top, tip, rx] = [50, 28, 92, 24];
    /** A point on the left or right edge, part `t` of the way down. @param {number} side @param {number} t */
    const edge = (side, t) => `${r(cx + side * rx * (1 - t))} ${r(top + t * (tip - top))}`;
    const lines = [0.1, 0.35, 0.6].map((t) => `M${edge(-1, t)} L${edge(1, t + 0.3)} M${edge(1, t)} L${edge(-1, t + 0.3)}`);
    return `<path d="M${cx - rx} ${top} L${cx} ${tip} L${cx + rx} ${top} Z" fill="#e0a458"/>`
      + `<path d="${lines.join(' ')}" fill="none" stroke="#a0662c" stroke-width="2"/>`
      + `<path d="M${cx} ${tip} L${cx + rx} ${top} L${cx + rx * 0.4} ${top + 7} Z" ${DARK}/>`
      + `<path d="M${cx - rx} ${top} L${cx} ${tip} L${cx + rx} ${top}" fill="none" ${LINE}/>`
      + `<ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="7" fill="#fbd3de" ${LINE}/>`;
  })(),
  'traffic-cone': cone(50, 12, 84, 30, 8, '#f4772a',
    coneBand(50, 12, 84, 30, 8, 34, 44, '#ffffff') + coneBand(50, 12, 84, 30, 8, 58, 68, '#ffffff')),
  // No pompom on top: a ball there would make it two shapes (as with the ice cream cone's scoop).
  'party-hat': cone(50, 14, 84, 27, 8, '#9b5de5',
    '<circle cx="44" cy="52" r="3.5" fill="#ffd166"/><circle cx="56" cy="64" r="3.5" fill="#ffd166"/>'
    + '<circle cx="40" cy="74" r="3.5" fill="#ffd166"/><circle cx="51" cy="36" r="3" fill="#ffd166"/>'
    + '<circle cx="62" cy="78" r="3.5" fill="#ffd166"/>'),

  dice: cuboid(CUBE, '#ffffff', (at) =>
    [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]].map(([u, t]) => dot(at.front(u, t), INK)).join('')
    + dot(at.top(0.5, 0.5), INK, 3.4)
    + dot(at.side(0.3, 0.3), INK, 3) + dot(at.side(0.7, 0.7), INK, 3)),
  'toy-block': cuboid(CUBE, '#06d6a0', () =>
    '<path d="M33 74 L42 50 L51 74 M36.5 66 H47.5" fill="none" stroke="#ffffff" stroke-width="5"'
    + ' stroke-linecap="round" stroke-linejoin="round"/>'),
  // Clear ice, seen from the other side (top and side to the left), with soft corners, bubbles, a crack and a drip,
  // so it never looks like the cube bin. Still a cube: the front is square and the depth matches.
  'ice-cube': (() => {
    const ICE = 'stroke="#46667f" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
    const top = 'M38 42 L20 28 L58 28 L76 42 Z';
    const side = 'M38 42 L20 28 L20 66 L38 80 Z';
    const front = 'M38 42 H76 V80 H38 Z';
    return `<path d="${side}" fill="#cddbe4"/>`
      + `<path d="${top}" fill="#e9f1f5"/>`
      + `<path d="${front}" fill="#ffffff" fill-opacity="0.7"/>`
      + '<path d="M44 50 V62 M49 48 V52" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>'
      + '<circle cx="62" cy="58" r="2.4" fill="none" stroke="#8fb0c6" stroke-width="1.5"/>'
      + '<circle cx="54" cy="70" r="1.8" fill="none" stroke="#8fb0c6" stroke-width="1.5"/>'
      + '<circle cx="28" cy="52" r="1.8" fill="none" stroke="#8fb0c6" stroke-width="1.5"/>'
      + '<path d="M70 48 L65 55 L70 60" fill="none" stroke="#8fb0c6" stroke-width="1.5" stroke-linecap="round"/>'
      + `<path d="${front} ${top} ${side}" fill="none" ${ICE}/>`
      + `<path d="M60 84 C63 89 63 93 60 93 C57 93 57 89 60 84 Z" fill="#eef6fa" ${ICE.replace('3.5"', '2"')}/>`;
  })(),
};

/** The bins' plain shapes, all one colour, so the colour of a thing is never a clue. */
const BIN_PAINT = '#a9d6e5';

/** @type {Record<Shape, string>} */
const SHAPE_ART = {
  sphere: sphere(50, 50, 36, BIN_PAINT),
  cylinder: cylinder({ cx: 50, top: 24, rx: 26, ry: 9, h: 54 }, BIN_PAINT, BIN_PAINT),
  cuboid: cuboid({ x: 12, y: 46, w: 58, h: 34, d: 36 }, BIN_PAINT),
  cone: cone(50, 12, 80, 32, 9, BIN_PAINT),
  cube: cuboid(CUBE, BIN_PAINT),
};

/** @param {string} inner */
const svg = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${inner}</svg>`;

/**
 * A thing's picture.
 * @param {string} id
 * @returns {string}
 */
export function thingSvg(id) {
  return svg(ART[id] ?? '');
}

/**
 * A bin's plain shape.
 * @param {Shape} shape
 * @returns {string}
 */
export function shapeSvg(shape) {
  return svg(SHAPE_ART[shape]);
}

/** Every thing that has a drawing (the tests check each thing has one). */
export const DRAWN = Object.keys(ART);

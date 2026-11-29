// Builds games/word-cards/pictures.svg from a Twemoji download (D29). Dev tool, never shipped. The shipped file is
// the committed output (D8: no build step at deploy).
// Usage: node tools/word-cards/pictures.mjs <twemoji>/assets/svg
// Twemoji graphics: CC BY 4.0, by Twitter, Inc and other contributors (jdecked/twemoji fork).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORDS, pictureId } from '../../games/word-cards/words.js';
import { twemojiFile } from './twemoji.mjs';

export const CREDIT =
  'Pictures: Twemoji, by Twitter, Inc and other contributors (jdecked/twemoji v17.0.3). ' +
  'Licensed under CC BY 4.0. Combined into one file, with ids renamed, for Logic Lane Word Cards.';

/** Only drawing, nothing that runs or loads anything. */
const ALLOWED_TAGS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line',
  'defs', 'clipPath', 'mask', 'linearGradient', 'radialGradient', 'stop']);

/**
 * One Twemoji file as a <symbol>, with its own ids prefixed so 500+ symbols in one file can't clash.
 * @param {string} svg  The Twemoji file's text.
 * @param {string} id  The symbol id.
 * @returns {string}
 */
export function toSymbol(svg, id) {
  const root = svg.match(/^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/);
  if (!root) throw new Error(`${id}: not a single <svg> element`);
  const viewBox = root[1].match(/viewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error(`${id}: no viewBox`);
  let body = root[2];
  for (const [, tag] of body.matchAll(/<\/?([a-zA-Z]+)/g)) {
    if (!ALLOWED_TAGS.has(tag)) throw new Error(`${id}: unexpected <${tag}>`);
  }
  if (/\son[a-z]+\s*=/i.test(body)) throw new Error(`${id}: event attribute`);
  if (/(?:xlink:)?href\s*=\s*"(?!#)/.test(body)) throw new Error(`${id}: link to another file`);
  if (/<!|<\?|url\((?!#)/.test(body)) throw new Error(`${id}: comment, entity or outside url`);
  const own = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const old of own) {
    const fresh = `${id}--${old}`;
    body = body
      .replaceAll(`id="${old}"`, `id="${fresh}"`)
      .replaceAll(`url(#${old})`, `url(#${fresh})`)
      .replaceAll(`href="#${old}"`, `href="#${fresh}"`);
  }
  return `<symbol id="${id}" viewBox="${viewBox}">${body}</symbol>`;
}

/**
 * @param {string} twemojiDir
 * @returns {string} The whole pictures.svg.
 */
export function buildPictures(twemojiDir) {
  const symbols = WORDS.map(([word, emoji]) => {
    const file = twemojiFile(emoji, twemojiDir);
    if (!file) throw new Error(`No Twemoji picture for ${word} (${emoji})`);
    return toSymbol(fs.readFileSync(file, 'utf8'), pictureId(word));
  });
  return [
    '<svg xmlns="http://www.w3.org/2000/svg">',
    `<!-- ${CREDIT} -->`,
    ...symbols,
    '</svg>',
    '',
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2];
  if (!dir) throw new Error('Usage: node tools/word-cards/pictures.mjs <twemoji>/assets/svg');
  const out = fileURLToPath(new URL('../../games/word-cards/pictures.svg', import.meta.url));
  fs.writeFileSync(out, buildPictures(dir));
  console.log(`${WORDS.length} pictures, ${fs.statSync(out).size} bytes`);
}

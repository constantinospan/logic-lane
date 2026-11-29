// Writes a picture sheet: every Word Cards word next to its picture, for checking by eye (D29). Dev tool, never
// shipped. The page is self-contained (the pictures are inlined), loads nothing, and links nowhere.
// Usage: node tools/word-cards/sheet.mjs <out.html> [first] [count]

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WORDS, pictureId } from '../../games/word-cards/words.js';

const [out, first = '0', count = String(WORDS.length)] = process.argv.slice(2);
if (!out) throw new Error('Usage: node tools/word-cards/sheet.mjs <out.html> [first] [count]');

const sprite = fs.readFileSync(fileURLToPath(new URL('../../games/word-cards/pictures.svg', import.meta.url)), 'utf8')
  .replace('<svg ', '<svg style="display:none" ');
/** @param {string} s */
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const start = Number(first);
const cards = WORDS.slice(start, start + Number(count)).map(([word], i) =>
  `<figure><span class="n">${start + i + 1}</span><svg viewBox="0 0 36 36"><use href="#${pictureId(word)}"/></svg>` +
  `<figcaption>${esc(word)}</figcaption></figure>`);

fs.writeFileSync(out, `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Word Cards: picture sheet</title>
<style>
  body { font: 16px system-ui, sans-serif; margin: 16px; background: #fff; color: #222; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
  figure { margin: 0; padding: 8px; border: 1px solid #ddd; border-radius: 8px; text-align: center; position: relative; }
  figure svg { width: 72px; height: 72px; }
  figcaption { font-weight: 600; margin-top: 4px; }
  .n { position: absolute; top: 4px; left: 6px; font-size: 11px; color: #888; }
</style>
<h1>Word Cards: ${WORDS.length} words</h1>
${sprite}
<main>${cards.join('\n')}</main>
</html>
`);

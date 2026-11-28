// Shared by the Word Cards picture tools: which Twemoji file draws an emoji.
import fs from 'node:fs';
import path from 'node:path';

/**
 * Twemoji names its files by code points in hex, joined by "-", usually without the FE0F variation selector.
 * @param {string} emoji
 * @param {string} dir  Twemoji's assets/svg folder.
 * @returns {string | null} The file path, or null if Twemoji has no picture for it.
 */
export function twemojiFile(emoji, dir) {
  const points = [...emoji].map((c) => /** @type {number} */ (c.codePointAt(0)).toString(16));
  for (const name of [points.filter((p) => p !== 'fe0f').join('-'), points.join('-')]) {
    const file = path.join(dir, `${name}.svg`);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

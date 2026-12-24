// Shape Sorter in a real browser: drag and tap-then-tap, a wrong bin and its hint, resume, solving, and that everything
// fits the screen. The heavy checks (every level, every thing's shape) are unit tests (D20).
import { expect, readSave, test } from './fixtures.js';
import { generate } from '../../games/shape-sorter/generate.js';
import { spoken } from '../../games/shape-sorter/levels.js';
import { PICK_FIRST, hintFor } from '../../games/shape-sorter/view.js';
import { createRng } from '../../js/core/rng.js';
import shapeSorter from '../../games/shape-sorter/game.js';

// Every test here is tagged @game:shape-sorter, so CI can leave it out when a PR only changes another game (D20).
test.describe('Shape Sorter', { tag: '@game:shape-sorter' }, () => {

  test.use({ reducedMotion: 'reduce' }); // short celebration delay

  const SEED = 'e2etst';
  let opened = 0;

  /** The puzzle the app will show for this seed and level (the same generator, run here). @param {number} level */
  const puzzleAt = (level, seed = SEED) => generate(level, createRng(seed, level));

  /**
   * Open Shape Sorter on a fixed puzzle. The save is written before the app loads (it reads it once, and resumes it
   * straight away), not with evaluate and a reload, which would keep the puzzle already on screen.
   * @param {import('@playwright/test').Page} page
   * @param {number} level
   * @param {unknown} [state]
   * @param {string} [seed]
   */
  async function open(page, level, state = null, seed = SEED) {
    // Only once per open: a later reload must keep what she did since.
    const once = `logic-lane:test-open:${++opened}`;
    await page.addInitScript(([lvl, sd, version, st, key]) => {
      if (sessionStorage.getItem(String(key))) return;
      sessionStorage.setItem(String(key), '1');
      localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'shape-sorter', gameVersion: version,
        level: lvl, n: 0, seed: sd, state: st, active: true, savedAt: Date.now() }));
    }, /** @type {[number, string, number, unknown, string]} */ ([level, seed, shapeSorter.version, state, once]));
    await page.goto('./');
    await expect(page.locator('.level-label')).toHaveText(`Level ${level}`); // really this level on screen
    await expect(page.locator('.sh')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ gameId: 'shape-sorter', level, seed });
    return puzzleAt(level, seed);
  }

  /** @param {import('@playwright/test').Page} page */
  const lastSpoken = async (page) => {
    await page.getByRole('button', { name: 'Read it to me' }).click();
    return page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__spoken).at(-1));
  };

  /** @param {import('@playwright/test').Page} page @param {number} i */
  const thing = (page, i) => page.locator(`.sh-thing[data-i="${i}"]`);
  /** @param {import('@playwright/test').Page} page @param {number} b */
  const bin = (page, b) => page.locator(`.sh-bin[data-b="${b}"]`);

  /** A wrong bin for thing `i`. @param {number[]} homes @param {number} i */
  const wrongBin = (homes, i) => (homes[i] === 0 ? 1 : 0);

  /**
   * Drag with the mouse (the app treats mouse and touch the same: pointer events).
   * @param {import('@playwright/test').Page} page
   * @param {import('@playwright/test').Locator} from
   * @param {{ x: number, y: number }} to
   */
  async function dragTo(page, from, to) {
    const a = await from.boundingBox();
    if (!a) throw new Error('nothing to drag');
    const [x, y] = [a.x + a.width / 2, a.y + a.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y + 12, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  }

  /** The middle of a bin. @param {import('@playwright/test').Locator} target */
  const middle = async (target) => {
    const b = await target.boundingBox();
    if (!b) throw new Error('no bin');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  test('home has the Shape Sorter tile, and it opens the picker; 🔊 reads the bins', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Shape Sorter' }).click();
    await expect(page).toHaveURL(/#\/game\/shape-sorter$/);
    await page.locator('.choice-easy').click();
    await expect(page.locator('.sh-thing')).toHaveCount(2);
    await expect(page.locator('.sh-bin')).toHaveCount(2);
    const save = await readSave(page);
    expect(save).toMatchObject({ gameId: 'shape-sorter', level: 1 });
    const { puzzle } = puzzleAt(1, save.seed);
    expect(await lastSpoken(page)).toBe(spoken(puzzle.bins, 'simple')); // "Put each one in its shape. Ball or box?"
  });

  test('tap a thing, then its bin: it goes in and stays shown in the bin', async ({ page }) => {
    const { puzzle: p, homes } = await open(page, 3);
    await thing(page, 0).click();
    await expect(thing(page, 0)).toHaveAttribute('aria-pressed', 'true');
    await thing(page, 0).click(); // a second tap puts it down
    await expect(thing(page, 0)).toHaveAttribute('aria-pressed', 'false');
    await thing(page, 1).click();
    await thing(page, 0).click(); // another tap swaps which one is picked
    await expect(thing(page, 1)).toHaveAttribute('aria-pressed', 'false');
    await bin(page, homes[0]).click();
    await expect(thing(page, 0)).toBeHidden();
    await expect(bin(page, homes[0]).locator(`.sh-in-thing[data-id="${p.things[0]}"]`)).toBeVisible();
    await expect(page.locator('.sh-hint')).toHaveText('');
    expect(await readSave(page)).toMatchObject({ level: 3, n: 0, state: { sorted: [0], wrong: [], hint: null } });
  });

  test('drag a thing onto its bin: it goes in; let go away from the bins and it goes back', async ({ page }) => {
    const { puzzle: p, homes } = await open(page, 5);
    await dragTo(page, thing(page, 1), { x: 5, y: 5 }); // nowhere near a bin
    await expect(thing(page, 1)).toBeVisible();
    await expect(page.locator('.sh-ghost')).toHaveCount(0);
    expect(await readSave(page)).toMatchObject({ state: null }); // nothing happened
    await dragTo(page, thing(page, 1), await middle(bin(page, homes[1])));
    await expect(thing(page, 1)).toBeHidden();
    await expect(bin(page, homes[1]).locator(`.sh-in-thing[data-id="${p.things[1]}"]`)).toBeVisible();
    await expect(page.locator('.sh-ghost')).toHaveCount(0);
    await expect(thing(page, 1)).toHaveAttribute('aria-pressed', 'false'); // a drag isn't also a tap
    expect(await readSave(page)).toMatchObject({ state: { sorted: [1] } });
  });

  test('a wrong bin: a gentle hint, the thing goes back, 🔊 still reads the bins, and a reload keeps it all',
    async ({ page }) => {
      const { puzzle: p, homes } = await open(page, 9);
      const hint = page.locator('.sh-hint');
      await expect(hint).toHaveText('');
      // First sort one, so the reload has something to keep.
      await thing(page, 0).click();
      await bin(page, homes[0]).click();
      const wrong = wrongBin(homes, 1);
      await dragTo(page, thing(page, 1), await middle(bin(page, wrong)));
      await expect(page.locator('.celebrate')).toHaveCount(0);
      await expect(thing(page, 1)).toBeVisible();
      await expect(page.locator('.sh-ghost')).toHaveCount(0);
      await expect(bin(page, wrong).locator(`.sh-in-thing[data-id="${p.things[1]}"]`)).toHaveCount(0);
      await expect(hint).toHaveText(hintFor(p.bins[homes[1]]));
      expect(await lastSpoken(page)).toBe(spoken(p.bins, 'simple')); // the hint is on screen only
      expect(await readSave(page)).toMatchObject({ state: { sorted: [0], wrong: [[1, wrong]], hint: 1 } });

      await page.reload();
      await expect(page.locator('.sh')).toBeVisible();
      await expect(thing(page, 0)).toBeHidden();
      await expect(bin(page, homes[0]).locator('.sh-in-thing')).toHaveCount(1);
      await expect(hint).toHaveText(hintFor(p.bins[homes[1]]));
      expect(await lastSpoken(page)).toBe(spoken(p.bins, 'simple'));
      // The same wrong bin again is counted once, and the right one still works.
      await thing(page, 1).click();
      await bin(page, wrong).click();
      expect(await readSave(page)).toMatchObject({ state: { wrong: [[1, wrong]] } });
      await thing(page, 1).click();
      await bin(page, homes[1]).click();
      await expect(hint).toHaveText('');
    });

  test('tapping a bin with nothing picked says what to do', async ({ page }) => {
    await open(page, 1);
    await bin(page, 0).click();
    await expect(page.locator('.sh-hint')).toHaveText(PICK_FIRST);
    expect(await readSave(page)).toMatchObject({ state: null });
  });

  test('"Tap a picture first." replaces a mistake\'s hint, and a reload shows the same', async ({ page }) => {
    const { homes } = await open(page, 4);
    await thing(page, 0).click();
    await bin(page, wrongBin(homes, 0)).click();
    await expect(page.locator('.sh-hint')).not.toHaveText('');
    expect(await readSave(page)).toMatchObject({ state: { hint: 0 } });
    await bin(page, 0).click(); // nothing picked
    await expect(page.locator('.sh-hint')).toHaveText(PICK_FIRST);
    expect(await readSave(page)).toMatchObject({ state: { hint: null } });
    await page.reload();
    await expect(page.locator('.sh')).toBeVisible();
    await expect(page.locator('.sh-hint')).toHaveText('');
  });

  test('grabbing a thing again while it flies back: it stays lifted for the whole new drag', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const { homes } = await open(page, 6);
    await dragTo(page, thing(page, 0), await middle(bin(page, wrongBin(homes, 0))));
    // Straight away (well within the 250 ms fly-back), grab it again and hold it mid-drag.
    const a = await thing(page, 0).boundingBox();
    if (!a) throw new Error('no thing');
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 30, a.y + a.height / 2 + 40, { steps: 3 });
    await page.waitForTimeout(400); // past when the old fly-back would have landed
    await expect(thing(page, 0)).toHaveClass(/sh-lifted/);
    await expect(page.locator('.sh-ghost')).toHaveCount(1);
    const home = await middle(bin(page, homes[0]));
    await page.mouse.move(home.x, home.y, { steps: 4 });
    await page.mouse.up();
    await expect(thing(page, 0)).toBeHidden();
    await expect(page.locator('.sh-ghost')).toHaveCount(0);
  });

  // A real touch drag (touch pointers, not the mouse), so `touch-action: none` on the things stays: without it the
  // browser takes the touch for scrolling and cancels the drag. Chromium only (the phone project): Playwright can only
  // send touch moves through Chromium's DevTools protocol.
  test('a real touch drag puts a thing in its bin', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'touch moves need Chromium (the phone project)');
    const { puzzle: p, homes } = await open(page, 7);
    const a = await thing(page, 2).boundingBox();
    if (!a) throw new Error('no thing');
    const to = await middle(bin(page, homes[2]));
    const cdp = await page.context().newCDPSession(page);
    await page.evaluate(() => {
      /** @type {any} */ (window).__types = [];
      document.addEventListener('pointerdown', (e) => /** @type {any} */ (window).__types.push(e.pointerType));
      document.addEventListener('pointercancel', () => /** @type {any} */ (window).__types.push('cancel'));
    });
    /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {number} x @param {number} y */
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent',
      { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const [x0, y0] = [a.x + a.width / 2, a.y + a.height / 2];
    await touch('touchStart', x0, y0);
    for (let k = 1; k <= 10; k++) await touch('touchMove', x0 + ((to.x - x0) * k) / 10, y0 + ((to.y - y0) * k) / 10);
    await touch('touchEnd', to.x, to.y);
    await expect(thing(page, 2)).toBeHidden();
    await expect(bin(page, homes[2]).locator(`.sh-in-thing[data-id="${p.things[2]}"]`)).toBeVisible();
    expect(await page.evaluate(() => /** @type {any} */ (window).__types)).toEqual(['touch']); // and never cancelled
    expect(await readSave(page)).toMatchObject({ state: { sorted: [2] } });
  });

  test('a reload restores the things already sorted, from a saved game', async ({ page }) => {
    const { homes } = puzzleAt(30);
    const { puzzle: p } = await open(page, 30, { sorted: [2, 5], wrong: [], hint: null });
    expect(p.names).toBe('real');
    for (const i of [2, 5]) await expect(thing(page, i)).toBeHidden();
    await expect(page.locator('.sh-in-thing')).toHaveCount(2);
    for (const i of [2, 5]) await expect(bin(page, homes[i]).locator(`.sh-in-thing[data-id="${p.things[i]}"]`)).toBeVisible();
    await expect(page.locator('.sh-thing:visible')).toHaveCount(6);
    expect(await lastSpoken(page)).toBe(spoken(p.bins, 'real')); // real names at the top levels
  });

  test('sorting every thing celebrates and moves on to the next level', async ({ page }) => {
    const { puzzle: p, homes } = await open(page, 29);
    for (let i = 0; i < p.things.length; i++) {
      if (i % 2) await dragTo(page, thing(page, i), await middle(bin(page, homes[i])));
      else {
        await thing(page, i).click();
        await bin(page, homes[i]).click();
      }
    }
    await expect(page.locator('.celebrate')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level: 30, n: 0, state: null }); // 1 puzzle per level (D14)
  });

  test('with normal motion: a wrong bin wiggles and the thing flies back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const { homes } = await open(page, 2);
    const wrong = wrongBin(homes, 0);
    await thing(page, 0).click();
    await bin(page, wrong).click();
    await expect(bin(page, wrong)).toHaveClass(/wiggle/);
    await dragTo(page, thing(page, 1), await middle(bin(page, wrongBin(homes, 1))));
    await expect(page.locator('.sh-ghost')).toHaveCount(0); // back in its place
    await expect(thing(page, 1)).not.toHaveClass(/sh-lifted/);
    await thing(page, 0).click();
    await bin(page, homes[0]).click();
    await expect(page.locator('.sh-pop')).toHaveCount(1);
    await thing(page, 1).click();
    await bin(page, homes[1]).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('leaving mid-drag leaves nothing stuck on screen', async ({ page }) => {
    await open(page, 12);
    const a = await thing(page, 0).boundingBox();
    if (!a) throw new Error('no thing');
    await page.mouse.move(a.x + 20, a.y + 20);
    await page.mouse.down();
    await page.mouse.move(a.x + 60, a.y + 80, { steps: 4 });
    await expect(page.locator('.sh-ghost')).toHaveCount(1);
    await page.getByRole('button', { name: 'Home' }).dispatchEvent('click');
    await expect(page.locator('.home-title')).toBeVisible();
    await expect(page.locator('.sh-ghost')).toHaveCount(0);
    await page.mouse.up();
  });

  // Real screens, browser bars included: phones upright and sideways, iPad both ways, desktop.
  const SCREENS = /** @type {[number, number][]} */ ([[360, 640], [390, 844], [412, 915], [640, 360], [667, 375],
    [740, 360], [844, 390], [1024, 600], [1180, 740], [820, 1180], [768, 1024], [1280, 800]]);

  for (const mistake of [false, true]) {
    test(`fits every screen size with no scrolling${mistake ? ', with a hint on screen' : ''}: things and bins 64 px`
      + ' or more, spaced, all on screen', async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
      for (const [w, h] of SCREENS) {
        await page.setViewportSize({ width: w, height: h });
        for (const level of [1, 12, 20, 30]) {
          const { homes } = puzzleAt(level);
          // The longest hint, on the bin-sorted thing's own shape.
          const state = mistake ? { sorted: [1], wrong: [[0, wrongBin(homes, 0)]], hint: 0 } : null;
          await open(page, level, state);
          const m = await page.evaluate(() => {
            const box = (/** @type {Element} */ e) => e.getBoundingClientRect();
            const targets = [...document.querySelectorAll('.sh-thing, .sh-bin')].map(box);
            const all = [...targets, box(/** @type {Element} */ (document.querySelector('.sh-hint')))];
            // The smallest gap between two targets side by side or one above the other.
            let gap = 99;
            for (const a of targets) {
              for (const b of targets) {
                if (a === b) continue;
                const across = Math.max(b.left - a.right, a.left - b.right);
                const down = Math.max(b.top - a.bottom, a.top - b.bottom);
                gap = Math.min(gap, Math.max(across, down));
              }
            }
            return {
              scrollW: document.documentElement.scrollWidth,
              scrollH: document.documentElement.scrollHeight,
              left: Math.min(...all.map((b) => b.left)),
              right: Math.max(...all.map((b) => b.right)),
              top: Math.min(...all.map((b) => b.top)),
              bottom: Math.max(...all.map((b) => b.bottom)),
              smallest: Math.min(...targets.flatMap((b) => [b.width, b.height])),
              gap,
            };
          });
          const where = `${w}x${h}, level ${level}`;
          expect(m.scrollW, where).toBeLessThanOrEqual(w);
          expect(m.scrollH, where).toBeLessThanOrEqual(h);
          expect(m.left, where).toBeGreaterThanOrEqual(0);
          expect(m.right, where).toBeLessThanOrEqual(w);
          expect(m.top, where).toBeGreaterThanOrEqual(0);
          expect(m.bottom, where).toBeLessThanOrEqual(h);
          expect(m.smallest, where).toBeGreaterThanOrEqual(64);
          expect(m.gap, where).toBeGreaterThanOrEqual(8);
        }
      }
    });
  }

  for (const level of [1, 12, 30]) {
    test(`fits the screen at level ${level}, with no scrolling`, async ({ page }) => {
      await open(page, level);
      const m = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        w: innerWidth,
        scrollH: document.documentElement.scrollHeight,
        h: innerHeight,
      }));
      expect(m.scrollW).toBeLessThanOrEqual(m.w);
      expect(m.scrollH).toBeLessThanOrEqual(m.h);
    });
  }
});

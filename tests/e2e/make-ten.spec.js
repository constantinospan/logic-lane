// Make 10 in a real browser: play to the end with boxes, the pad and the keyboard, a mistake and its hint, resume, and
// that everything fits the screen. The heavy checks (every level, difficulty rules) are unit tests (D20).
import { expect, readSave, test } from './fixtures.js';
import { generate } from '../../games/make-ten/generate.js';
import { hintFor } from '../../games/make-ten/view.js';
import { createRng } from '../../js/core/rng.js';
import makeTen from '../../games/make-ten/game.js';

// Every test here is tagged @game:make-ten, so CI can leave it out when a PR only changes another game (D20).
test.describe('Make 10', { tag: '@game:make-ten' }, () => {

  test.use({ reducedMotion: 'reduce' }); // short celebration delay

  const SEED = 'e2etst';

  /** The puzzle the app will show for this seed and level (the same generator, run here). @param {number} level */
  const puzzleAt = (level) => generate(level, createRng(SEED, level)).puzzle;

  /**
   * Open Make 10 on a fixed puzzle, through a saved game, like a resume.
   * @param {import('@playwright/test').Page} page
   * @param {number} level
   * @param {unknown} [state]
   */
  async function open(page, level, state = null) {
    await page.goto('./');
    await page.evaluate(
      ([lvl, seed, version, st]) => {
        const save = { gameId: 'make-ten', gameVersion: version, level: lvl, n: 0, seed, state: st, active: true,
          savedAt: Date.now() };
        localStorage.setItem('logic-lane:resume', JSON.stringify(save));
      },
      /** @type {[number, string, number, unknown]} */ ([level, SEED, makeTen.version, state]),
    );
    await page.goto('./#/play/make-ten');
    await expect(page.locator('.mt')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level, seed: SEED });
    return puzzleAt(level);
  }

  /** @param {import('@playwright/test').Page} page */
  const lastSpoken = async (page) => {
    await page.getByRole('button', { name: 'Read it to me' }).click();
    return page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__spoken).at(-1));
  };

  /** A pad key or an answer box. @param {import('@playwright/test').Page} page @param {number} n */
  const key = (page, n) => page.locator(`.mt-key[data-n="${n}"], .mt-choice[data-n="${n}"]`);

  /** A wrong number for this puzzle (on a box, when it has boxes). @param {{ answer: number, choices: number[] | null }} p */
  const wrongFor = (p) => (p.choices ?? [0, 1, 2]).find((n) => n !== p.answer) ?? 0;

  test('home has the Make 10 tile, and it opens the picker', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Make 10' }).click();
    await expect(page).toHaveURL(/#\/game\/make-ten$/);
    await page.locator('.choice-easy').click();
    await expect(page.locator('.mt-frame')).toBeVisible();
    expect(await lastSpoken(page)).toBe('How many more make 10?');
    expect(await readSave(page)).toMatchObject({ gameId: 'make-ten', level: 1 });
  });

  test('the first levels show the frame and 3 boxes; the right box fills the frame and celebrates', async ({ page }) => {
    const p = await open(page, 1);
    await expect(page.locator('.mt-choice')).toHaveCount(3);
    await expect(page.locator('.mt-key')).toHaveCount(0);
    await expect(page.locator('.mt-cell')).toHaveCount(10);
    await expect(page.locator('.mt-dot')).toHaveCount(p.given);
    await key(page, p.answer).click();
    await expect(page.locator('.mt-slot')).toHaveText(String(p.answer));
    await expect(page.locator('.mt-dot')).toHaveCount(10); // the empty spaces filled up
    await expect(page.locator('.mt-new')).toHaveCount(p.answer);
    await expect(page.locator('.celebrate')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level: 1, n: 1, state: null });
  });

  test('later levels show the 0 to 10 pad instead', async ({ page }) => {
    const p = await open(page, 4);
    await expect(page.locator('.mt-choice')).toHaveCount(0);
    await expect(page.locator('.mt-key')).toHaveCount(11);
    for (let n = 0; n <= 10; n++) await expect(key(page, n)).toHaveText(String(n));
    await key(page, p.answer).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a wrong number shows, clears, gets a gentle hint, and survives a reload', async ({ page }) => {
    const p = await open(page, 5);
    const wrong = wrongFor(p);
    const hint = page.locator('.mt-hint');
    await expect(hint).toHaveText('');
    await key(page, wrong).click();
    await expect(page.locator('.celebrate')).toHaveCount(0);
    await expect(page.locator('.mt-slot')).toHaveText(String(wrong));
    await expect(page.locator('.mt-slot')).toHaveText('?'); // then it clears, ready for another go
    await expect(hint).toHaveText('Count the empty spaces.');
    expect(await lastSpoken(page)).toBe('Count the empty spaces.');
    await expect(key(page, wrong)).toHaveClass(/mt-tried/);
    expect(await readSave(page)).toMatchObject({ level: 5, n: 0, state: { wrong: [wrong] } });

    await page.reload();
    await expect(key(page, wrong)).toHaveClass(/mt-tried/);
    await expect(hint).toHaveText(hintFor(p));
    // A tried number can still be tapped (no dead end), and the right one still works.
    await key(page, wrong).click();
    expect(await readSave(page)).toMatchObject({ state: { wrong: [wrong] } }); // counted once
    await key(page, p.answer).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a wrong box on the first levels fades and hints too', async ({ page }) => {
    const p = await open(page, 2);
    const wrong = wrongFor(p);
    await key(page, wrong).click();
    await expect(key(page, wrong)).toHaveClass(/mt-tried/);
    await expect(page.locator('.mt-hint')).toHaveText('Count the empty spaces.');
    await key(page, p.answer).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('number-only levels show the sum, no frame, and ask again after a mistake', async ({ page }) => {
    const p = await open(page, 21);
    await expect(page.locator('.mt-frame')).toHaveCount(0);
    await expect(page.locator('.mt-sum')).toContainText(String(p.given));
    await expect(page.locator('.mt-sum')).toContainText('10');
    await key(page, p.answer === 1 ? 2 : 1).click();
    await expect(page.locator('.mt-hint')).toHaveText('Try again. How many more make 10?');
    await key(page, p.answer).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('make 5 to 9: the frame has only the spaces of the total, and 🔊 says the total', async ({ page }) => {
    const p = await open(page, 27);
    expect(p.total).toBeLessThan(10);
    await expect(page.locator('.mt-cell')).toHaveCount(p.total);
    expect(await lastSpoken(page)).toBe(`How many more make ${p.total}?`);
    await key(page, p.answer).click();
    await expect(page.locator('.mt-dot')).toHaveCount(p.total);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('the keyboard works: digits show, Backspace clears, Enter answers, 1 then 0 is 10', async ({ page }) => {
    const p = await open(page, 14);
    const slot = page.locator('.mt-slot');
    await page.keyboard.press('1');
    await page.keyboard.press('0');
    await expect(slot).toHaveText('10');
    await page.keyboard.press('Backspace');
    await expect(slot).toHaveText('?');
    await page.keyboard.press('Enter'); // nothing typed: nothing happens
    expect(await readSave(page)).toMatchObject({ n: 0, state: null });
    const wrong = p.answer === 1 ? 2 : 1;
    await page.keyboard.press(String(wrong));
    await page.keyboard.press('Enter');
    await expect(page.locator('.mt-hint')).not.toHaveText('');
    expect(await readSave(page)).toMatchObject({ state: { wrong: [wrong] } });
    await page.keyboard.press(String(p.answer));
    await page.keyboard.press('Enter');
    await expect(slot).toHaveText(String(p.answer));
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('the keyboard picks a box on the first levels, and ignores numbers not on a box', async ({ page }) => {
    const p = await open(page, 1);
    const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => !p.choices?.includes(n)) ?? 9;
    await page.keyboard.press(String(missing));
    await page.keyboard.press('Enter');
    await expect(page.locator('.mt-slot')).toHaveText('?');
    expect(await readSave(page)).toMatchObject({ n: 0, state: null }); // not counted as a mistake
    await page.keyboard.press(String(p.answer));
    await page.keyboard.press('Enter');
    await expect(key(page, p.answer)).toHaveClass(/mt-picked/);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a broken save starts the same puzzle clean', async ({ page }) => {
    await open(page, 5, { wrong: ['x', 99, -1] });
    await expect(page.locator('.mt-tried')).toHaveCount(0);
    await expect(page.locator('.mt-hint')).toHaveText('');
  });

  test('a second tap on the right number moves on only once, and later taps do nothing', async ({ page }) => {
    await page.clock.install();
    const p = await open(page, 5);
    await page.clock.pauseAt(Date.now() + 1000); // the solved puzzle stays on screen until the clock moves
    await key(page, p.answer).click();
    // Straight on the buttons, past the "no more taps" style, so the game's own guard is what's tested.
    await key(page, p.answer).evaluate((b) => /** @type {HTMLButtonElement} */ (b).click());
    await key(page, wrongFor(p)).evaluate((b) => /** @type {HTMLButtonElement} */ (b).click());
    await expect(page.locator('.mt-hint')).toHaveText('');
    await page.keyboard.press(String(wrongFor(p))); // and keys do nothing either
    await expect(page.locator('.mt-slot')).toHaveText(String(p.answer));
    await page.keyboard.press('Enter');
    await expect(page.locator('.mt-hint')).toHaveText('');
    await expect(page.locator('.mt-slot')).toHaveText(String(p.answer));
    await page.clock.runFor(300); // past the wait before "solved", not past the celebration
    await expect(page.locator('.celebrate')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level: 5, n: 1, state: null });
  });

  test('leaving just after the right tap never solves a puzzle by mistake, and stops listening to keys',
    async ({ page }) => {
      const p = await open(page, 5);
      await key(page, p.answer).click();
      await page.getByRole('button', { name: 'Home' }).click(); // before the frame has finished filling
      await expect(page.locator('.home-title')).toBeVisible();
      await page.waitForTimeout(500); // longer than the wait before "solved"
      await expect(page.locator('.celebrate')).toHaveCount(0);
      expect(await readSave(page)).toMatchObject({ level: 5, n: 0, active: false }); // the same puzzle, for Continue
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
      expect(await readSave(page)).toMatchObject({ level: 5, n: 0, active: false, state: null }); // keys do nothing
    });

  test('leaving mid-puzzle stops listening to keys', async ({ page }) => {
    await open(page, 14);
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.home-title')).toBeVisible();
    await page.keyboard.press('0'); // never the answer
    await page.keyboard.press('Enter');
    expect(await readSave(page)).toMatchObject({ level: 14, n: 0, state: null }); // the old puzzle heard nothing
  });

  test('fits a sideways phone with no scrolling', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.setViewportSize({ width: 667, height: 375 });
    for (const level of [1, 9, 21]) {
      await open(page, level);
      const m = await page.evaluate(() => {
        const keys = [...document.querySelectorAll('.mt-key, .mt-choice')].map((b) => b.getBoundingClientRect());
        return { scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
          w: innerWidth, h: innerHeight, bottom: Math.max(...keys.map((b) => b.bottom)),
          smallest: Math.min(...keys.flatMap((b) => [b.width, b.height])) };
      });
      expect(m.scrollW, `level ${level}`).toBeLessThanOrEqual(m.w);
      expect(m.scrollH, `level ${level}`).toBeLessThanOrEqual(m.h);
      expect(m.bottom, `level ${level}`).toBeLessThanOrEqual(m.h);
      expect(m.smallest, `level ${level}`).toBeGreaterThanOrEqual(64);
    }
  });

  for (const width of [360, 390]) {
    test(`fits a ${width} px phone: five keys a row, all at least 64 px, spaced`, async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'phone only');
      await page.setViewportSize({ width, height: 740 });
      await open(page, 9);
      const m = await page.evaluate(() => {
        const box = (/** @type {Element} */ e) => e.getBoundingClientRect();
        const keys = [...document.querySelectorAll('.mt-key')].map(box);
        const frame = box(/** @type {Element} */ (document.querySelector('.mt-frame')));
        return {
          scrollW: document.documentElement.scrollWidth,
          scrollH: document.documentElement.scrollHeight,
          w: innerWidth,
          h: innerHeight,
          rows: new Set(keys.map((b) => Math.round(b.top))).size,
          smallest: Math.min(...keys.flatMap((b) => [b.width, b.height])),
          gaps: keys.slice(1, 5).map((b, i) => b.left - keys[i].right),
          frameRight: frame.right,
        };
      });
      expect(m.scrollW).toBeLessThanOrEqual(m.w);
      expect(m.scrollH).toBeLessThanOrEqual(m.h);
      expect(m.rows).toBe(3);
      expect(m.frameRight).toBeLessThanOrEqual(m.w);
      expect(m.smallest).toBeGreaterThanOrEqual(64);
      for (const g of m.gaps) expect(g).toBeGreaterThanOrEqual(8);
    });
  }

  for (const level of [1, 12, 24, 28]) {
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

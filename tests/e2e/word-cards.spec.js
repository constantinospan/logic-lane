// Word Cards in a real browser (D29): start with or without a timer, Next and Previous, turning the card to see the
// picture, the timer running out gently, resume, the end of the deck, the button layout, and pictures offline.
// The heavy checks (every word, every picture, every shuffle) are unit tests (D20).
import { expect, readSave, startDemo, test } from './fixtures.js';
import { createDeck, orderFor } from '../../games/word-cards/deck.js';
import { WORDS } from '../../games/word-cards/words.js';
import { createRng } from '../../js/core/rng.js';
import wordCards from '../../games/word-cards/game.js';

// Every test here is tagged @game:word-cards, so CI can leave it out when a PR only changes another game (D20).
test.describe('Word Cards', { tag: '@game:word-cards' }, () => {
  const SEED = 'words1';
  const deck = createDeck(createRng(SEED, 1));
  /** The word on card i of a round, for SEED. @param {number} i @param {number} [round] */
  const wordAt = (i, round = 0) => WORDS[orderFor(deck, round)[i]][0];

  /**
   * Open Word Cards on a fixed deck, through a saved game, like a resume.
   * @param {import('@playwright/test').Page} page
   * @param {unknown} state  null shows the timer choice.
   */
  async function open(page, state) {
    await page.goto('./');
    await page.evaluate(
      ([seed, version, st]) => {
        const save = { gameId: 'word-cards', gameVersion: version, level: 1, n: 0, seed, state: st, active: true,
          savedAt: Date.now() };
        localStorage.setItem('logic-lane:resume', JSON.stringify(save));
      },
      /** @type {[string, number, unknown]} */ ([SEED, wordCards.version, state]),
    );
    await page.goto('./#/play/word-cards');
    await expect(page.locator(state ? '.wc-play' : '.wc-start')).toBeVisible();
  }

  /** @param {import('@playwright/test').Page} page */
  const lastSpoken = async (page) => {
    await page.getByRole('button', { name: 'Read it to me' }).click();
    return page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__spoken).at(-1));
  };

  /** @param {import('@playwright/test').Page} page */
  const box = async (page, /** @type {string} */ selector) => {
    const b = await page.locator(selector).boundingBox();
    if (!b) throw new Error(`${selector} not visible`);
    return b;
  };

  test('the home tile goes straight to the timer choice: no Easy, Medium or Hard', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await expect(page).toHaveURL(/#\/play\/word-cards$/);
    await expect(page.locator('.wc-start')).toBeVisible();
    await expect(page.locator('.choice-easy')).toHaveCount(0);
    await expect(page.locator('.level')).toBeHidden(); // no levels, so no level indicator
    await expect(page.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
    expect(await lastSpoken(page)).toBe('Pick a timer. Then tap Start.');
    expect(await readSave(page)).toBeNull(); // nothing is saved until Start
    await page.locator('.wc-start').click();
    await expect(page.locator('.wc-word')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ gameId: 'word-cards', level: 1, state: { timer: 0, i: 0, round: 0 } });
  });

  test('just opening Word Cards keeps another game\'s save; only Start replaces it (owner, 2026-11-29)', async ({ page }) => {
    await startDemo(page);
    await page.getByRole('button', { name: 'Home' }).click();
    const demoSave = await readSave(page);
    expect(demoSave).toMatchObject({ gameId: 'demo' });
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await expect(page.locator('.wc-start')).toBeVisible();
    await page.getByRole('button', { name: '60 seconds' }).click();
    await page.reload(); // leaving the page saves nothing either; it comes back to the timer choice
    await expect(page.locator('.wc-start')).toBeVisible();
    await expect(page).toHaveURL(/#\/play\/word-cards$/);
    await page.getByRole('button', { name: 'Home' }).click();
    expect(await readSave(page)).toEqual(demoSave);
    await page.goto('./#/game/demo');
    await expect(page.locator('.choice-continue')).toBeVisible();
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await page.locator('.wc-start').click();
    await expect(page.locator('.wc-word')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ gameId: 'word-cards', state: { timer: 0, i: 0, round: 0 } });
  });

  test('Start with no timer shows the first word, and 🔊 reads it', async ({ page }) => {
    await open(page, null);
    await page.locator('.wc-start').click();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(0));
    await expect(page.locator('.wc-bar')).toBeHidden();
    expect(await lastSpoken(page)).toBe(wordAt(0));
    expect((await readSave(page)).state).toEqual({ timer: 0, i: 0, round: 0 });
  });

  test('Next and Previous move through the deck, and Previous is off on the first card', async ({ page }) => {
    await open(page, { timer: 0, i: 0, round: 0 });
    const prev = page.getByRole('button', { name: 'Previous' });
    const next = page.getByRole('button', { name: 'Next' });
    await expect(prev).toBeDisabled();
    await expect(prev).toHaveText('← Previous');
    // Off, but still easy to read (AI review, PR #76): not faded, and dark enough text.
    await expect(prev).toHaveCSS('opacity', '1');
    await expect(prev).toHaveCSS('color', 'rgb(82, 96, 109)');
    await expect(next).toHaveText('Next →');
    await next.click();
    await next.click();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(2));
    expect(await lastSpoken(page)).toBe(wordAt(2));
    await prev.click(); // tapped Next by accident: go back
    await expect(page.locator('.wc-word')).toHaveText(wordAt(1));
    await expect(prev).toBeEnabled();
    expect((await readSave(page)).state).toEqual({ timer: 0, i: 1, round: 0 });
  });

  test('the picture button turns the card over to a real picture, and back', async ({ page }) => {
    await open(page, { timer: 0, i: 3, round: 0 });
    const word = wordAt(3);
    // Only the face that's turned towards her is drawn. WebKit ignores backface-visibility here and showed the
    // picture, mirrored, over the word (PR #76's tablet screenshot), so the turned-away face is hidden too.
    await expect(page.locator('.wc-front')).toBeVisible();
    await expect(page.locator('.wc-back')).toBeHidden();
    await page.getByRole('button', { name: 'Show the picture' }).click();
    await expect(page.locator('.wc-card')).toHaveClass(/wc-flipped/);
    await expect(page.locator('.wc-back')).toBeVisible();
    await expect(page.locator('.wc-front')).toBeHidden();
    await expect(page.getByRole('img', { name: word })).toBeVisible();
    await expect(page.locator('.wc-word-small')).toHaveText(word);
    // The picture really drew: a <use> that failed to load has no size.
    await expect.poll(() => page.locator('.wc-pic use').evaluate((u) => /** @type {SVGGraphicsElement} */ (u).getBBox().width))
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Show the word' }).click();
    await expect(page.locator('.wc-card')).not.toHaveClass(/wc-flipped/);
    await expect(page.locator('.wc-front')).toBeVisible();
    await expect(page.locator('.wc-back')).toBeHidden();
    // A new card always starts on the word side, at once: no turning back that would show the next card's picture.
    await page.getByRole('button', { name: 'Show the picture' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.wc-card')).not.toHaveClass(/wc-flipped/);
    expect(await page.locator('.wc-inner').evaluate((el) => getComputedStyle(el).transform)).toMatch(/^none$|^matrix\(1, 0, 0, 1, 0, 0\)$/);
    expect(await page.locator('.wc-back').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden'); // at once
    await expect(page.getByRole('button', { name: 'Show the picture' })).toBeVisible();
  });

  test('the timer runs down, says "Time!" and just waits; Next starts it again', async ({ page }) => {
    await page.clock.install();
    await open(page, null);
    await page.getByRole('button', { name: '30 seconds' }).click();
    await expect(page.getByRole('button', { name: '30 seconds' })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.wc-start').click();
    await expect(page.locator('.wc-bar')).toBeVisible();
    await page.clock.runFor(29_000);
    await expect(page.locator('.wc-time-up')).toBeHidden();
    await page.clock.runFor(2_000);
    await expect(page.locator('.wc-time-up')).toBeVisible();
    await expect(page.locator('.wc-time-up')).toHaveText('Time!');
    // Big, bold and dark, so it's noticed (owner, 2026-11-29); still no sound and no animation.
    const look = await page.locator('.wc-time-up').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), color: cs.color, animation: cs.animationName };
    });
    expect(look.size).toBeGreaterThanOrEqual(32);
    expect(look).toMatchObject({ weight: 800, color: 'rgb(31, 41, 51)', animation: 'none' });
    await expect(page.locator('.wc-word')).toHaveText(wordAt(0)); // nothing moves on by itself
    await page.clock.runFor(60_000);
    await expect(page.locator('.wc-word')).toHaveText(wordAt(0));
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.wc-time-up')).toBeHidden();
    await page.clock.runFor(29_000);
    await expect(page.locator('.wc-time-up')).toBeHidden();
    expect((await readSave(page)).state).toEqual({ timer: 30, i: 1, round: 0 });
  });

  test('a reload comes back to the same card, with the same timer', async ({ page }) => {
    await open(page, { timer: 60, i: 7, round: 0 });
    await page.reload();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(7));
    await expect(page.locator('.wc-bar')).toBeVisible();
  });

  test('after 🏠, the game offers Continue or New game', async ({ page }) => {
    await open(page, { timer: 0, i: 5, round: 0 });
    await page.getByRole('button', { name: 'Home' }).click();
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await expect(page).toHaveURL(/#\/game\/word-cards$/);
    await expect(page.locator('.choice')).toHaveCount(2);
    await page.locator('.choice-continue').click();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(5));

    await page.getByRole('button', { name: 'Home' }).click();
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await page.locator('.choice-new').click();
    await expect(page.locator('.wc-start')).toBeVisible(); // a new game: pick the timer again
    const save = await readSave(page);
    expect(save.state).toBeNull();
    expect(save.seed).not.toBe(SEED); // a new shuffle
  });

  test('after the last card: All done, Play again shuffles again, Previous still works', async ({ page }) => {
    await open(page, { timer: 30, i: WORDS.length - 1, round: 0 });
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.wc-done-text')).toHaveText('All done!');
    await expect(page.getByRole('button', { name: 'Next' })).toBeHidden();
    expect(await lastSpoken(page)).toBe('All done! Tap Play again.');
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(WORDS.length - 1));
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.locator('.wc-word')).toHaveText(wordAt(0, 1));
    await expect(page.locator('.wc-bar')).toBeVisible(); // the same timer
    expect((await readSave(page)).state).toEqual({ timer: 30, i: 0, round: 1 });
  });

  test('every button is big enough to tap', async ({ page }) => {
    await open(page, null);
    for (const b of await page.locator('.wc-setup button').all()) {
      const r = await b.boundingBox();
      expect(r?.width).toBeGreaterThanOrEqual(64);
      expect(r?.height).toBeGreaterThanOrEqual(64);
    }
    await page.locator('.wc-start').click();
    await page.getByRole('button', { name: 'Next' }).click();
    for (const b of await page.locator('.wc-play button:visible').all()) {
      const r = await b.boundingBox();
      expect(r?.width).toBeGreaterThanOrEqual(64);
      expect(r?.height).toBeGreaterThanOrEqual(64);
    }
  });

  test('buttons sit where the owner asked, for this screen', async ({ page }, testInfo) => {
    await open(page, { timer: 0, i: 1, round: 0 });
    const card = await box(page, '.wc-card');
    const prev = await box(page, '.wc-prev');
    const next = await box(page, '.wc-next');
    if (testInfo.project.name === 'desktop') {
      // Both under the card, Previous on the left, Next on the right, with a big gap between them.
      expect(prev.y).toBeGreaterThanOrEqual(card.y + card.height);
      expect(next.y).toBeGreaterThanOrEqual(card.y + card.height);
      expect(prev.x + prev.width + 120).toBeLessThanOrEqual(next.x);
    } else {
      // Phone and tablet held upright: Previous above the card, Next below it.
      expect(prev.y + prev.height).toBeLessThanOrEqual(card.y);
      expect(next.y).toBeGreaterThanOrEqual(card.y + card.height);
    }
    // Everything fits on the screen without scrolling.
    const view = page.viewportSize();
    expect(next.y + next.height).toBeLessThanOrEqual(view?.height ?? 0);
  });

  test('held sideways, both buttons go under the card and everything still fits', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'desktop is already wide');
    const view = page.viewportSize() ?? { width: 0, height: 0 };
    await page.setViewportSize({ width: view.height, height: view.width });
    await open(page, { timer: 30, i: 1, round: 0 });
    const card = await box(page, '.wc-card');
    const prev = await box(page, '.wc-prev');
    const next = await box(page, '.wc-next');
    expect(prev.y).toBeGreaterThanOrEqual(card.y + card.height);
    expect(prev.x + prev.width + 120).toBeLessThanOrEqual(next.x);
    expect(next.y + next.height).toBeLessThanOrEqual(view.width);
    expect(card.height).toBeGreaterThanOrEqual(150);
  });

  test('a small phone held sideways still fits both buttons', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone only');
    await page.setViewportSize({ width: 667, height: 375 });
    await open(page, { timer: 0, i: 1, round: 0 });
    const card = await box(page, '.wc-card');
    const prev = await box(page, '.wc-prev');
    const next = await box(page, '.wc-next');
    expect(prev.y).toBeGreaterThanOrEqual(card.y + card.height);
    expect(prev.x + prev.width + 120).toBeLessThanOrEqual(next.x);
    expect(next.y + next.height).toBeLessThanOrEqual(375);
  });

  test('a small phone held sideways still fits a big "Time!", clear of the word and 🖼️', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone only');
    await page.clock.install();
    await page.setViewportSize({ width: 667, height: 375 });
    await open(page, { timer: 30, i: 1, round: 0 });
    await page.clock.runFor(31_000);
    await expect(page.locator('.wc-time-up')).toBeVisible();
    const card = await box(page, '.wc-card');
    const time = await box(page, '.wc-time-up');
    const word = await box(page, '.wc-word');
    const flip = await box(page, '.wc-flip');
    /** @param {{x: number, y: number, width: number, height: number}} a @param {typeof a} b */
    const apart = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
    expect(apart(time, word)).toBe(true);
    expect(apart(time, flip)).toBe(true);
    expect(time.y + time.height).toBeLessThanOrEqual(card.y + card.height);
    const size = await page.locator('.wc-time-up').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(26);
  });

  test('the smallest phones keep every timer choice 64 px wide', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone only');
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, null);
    for (const b of await page.locator('.wc-timer-choice').all()) {
      expect((await b.boundingBox())?.width).toBeGreaterThanOrEqual(64);
    }
  });

  test('leaving before Start offers nothing to continue: the tile goes back to the timer choice', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await expect(page.locator('.wc-start')).toBeVisible();
    await page.getByRole('button', { name: 'Home' }).click();
    await page.locator('.tile', { hasText: 'Word Cards' }).click();
    await expect(page.locator('.wc-start')).toBeVisible();
    await expect(page).toHaveURL(/#\/play\/word-cards$/);
  });

  test('pictures work offline, from the installed app', async ({ page, context }) => {
    await page.goto('./');
    await page.waitForFunction(async () => {
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    // The pictures are in the app's own offline copy, not just fetched from the server.
    expect(await page.evaluate(async () => Boolean(await caches.match('./games/word-cards/pictures.svg')))).toBe(true);
    await context.setOffline(true);
    await open(page, { timer: 0, i: 0, round: 0 });
    await page.getByRole('button', { name: 'Show the picture' }).click();
    await expect.poll(() => page.locator('.wc-pic use').evaluate((u) => /** @type {SVGGraphicsElement} */ (u).getBBox().width))
      .toBeGreaterThan(0);
    await context.setOffline(false);
  });
});

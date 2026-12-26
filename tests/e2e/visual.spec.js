// Visual snapshots: every screen at phone, tablet and desktop size, compared with saved pictures (D8).
// Catches layout and styling changes the other tests can't see (overlaps, wrong colours, cut-off text).
//
// Runs only with VISUAL=1, which CI and the @claude builder set. Both use the same Linux machine (ubuntu-24.04) and
// fonts, so the saved pictures match. On other machines (a Mac, claude.ai/code) fonts differ and every picture
// would fail, so the tests skip there. Pictures change only for an intended visual change: see docs/TESTING.md.
import { expect, hold, readSave, startDemo, tapRightChoice, test } from './fixtures.js';
import { generate } from '../../games/pattern-train/generate.js';
import { generate as generateMakeTen } from '../../games/make-ten/generate.js';
import { generate as generateSeesaw } from '../../games/seesaw/generate.js';
import { generate as generateFrogHops } from '../../games/frog-hops/generate.js';
import { generate as generateShapeSorter } from '../../games/shape-sorter/generate.js';
import { createRng } from '../../js/core/rng.js';
import wordCards from '../../games/word-cards/game.js';

// On GitHub every run must include them: a workflow that forgot VISUAL=1 fails here instead of skipping quietly.
if (process.env.GITHUB_ACTIONS && !process.env.VISUAL) throw new Error('Set VISUAL=1 in the workflow (docs/TESTING.md).');

test.skip(!process.env.VISUAL, 'Visual snapshots run only with VISUAL=1 (CI and the @claude builder). See docs/TESTING.md.');

// No service worker, except in the update-banner test: in WebKit on Linux a stray "⬆️ New!" banner once showed up
// in an unrelated picture. The service worker has its own tests (pwa.spec.js, edges.spec.js).
test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ context }) => {
  // Same cheer every time: the celebration picks it with Math.random.
  await context.addInitScript(() => {
    Math.random = () => 0.42;
  });
});

/**
 * Open a game on a fixed puzzle (seed and level), through a saved game, like a resume.
 * @param {import('@playwright/test').Page} page
 * @param {number} level
 * @param {{ id: string, version: number, ready: string }} game  `ready`: a selector that shows the puzzle is drawn.
 * @param {unknown} [state]  Progress saved inside the puzzle (null: a fresh puzzle).
 */
async function openPuzzle(page, level = 1, game = { id: 'demo', version: 1, ready: '.demo-choice' }, state = null) {
  await page.goto('./');
  await page.evaluate(([lvl, id, version, st]) => {
    const save = { gameId: id, gameVersion: version, level: lvl, n: 0, seed: 'visual', state: st, active: true,
      savedAt: Date.now() };
    localStorage.setItem('logic-lane:resume', JSON.stringify(save));
  }, /** @type {[number, string, number, unknown]} */ ([level, game.id, game.version, state]));
  await page.goto(`./#/play/${game.id}`);
  await expect(page.locator(game.ready).first()).toBeVisible();
  expect(await readSave(page)).toMatchObject({ gameId: game.id, level, seed: 'visual' }); // really the fixed puzzle
}

/** @param {import('@playwright/test').Page} page @param {string} name */
async function snap(page, name) {
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
}

test('home', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.home-title')).toBeVisible();
  await snap(page, 'home');
});

test('picker', async ({ page }) => {
  await page.goto('./#/game/demo');
  await expect(page.locator('.choice-easy')).toBeVisible();
  await snap(page, 'picker');
});

test('picker with Continue', async ({ page }) => {
  await startDemo(page);
  await page.getByRole('button', { name: 'Home' }).click();
  await page.goto('./#/game/demo');
  await expect(page.locator('.choice-continue')).toBeVisible();
  await snap(page, 'picker-continue');
});

test('play', async ({ page }) => {
  await openPuzzle(page);
  await snap(page, 'play');
});

test('play at the top level', async ({ page }) => {
  await openPuzzle(page, 30);
  await snap(page, 'play-top');
});

// Arrow Path: one picture per kind of level (D22).
const ARROW_PATH = { id: 'arrow-path', version: 1, ready: '.ap-grid' };
for (const [name, level] of /** @type {[string, number][]} */ ([['board', 4], ['moves', 11], ['loops', 14],
  ['debug', 21]])) {
  test(`arrow path ${name}`, { tag: '@game:arrow-path' }, async ({ page }) => {
    await openPuzzle(page, level, ARROW_PATH);
    await snap(page, `arrow-path-${name}`);
  });
}

test('arrow path after a wrong walk', { tag: '@game:arrow-path' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // short steps, and no wiggle mid-picture
  await openPuzzle(page, 21, ARROW_PATH); // the list starts wrong, so Go fails straight away
  await page.getByRole('button', { name: 'Go' }).click();
  await expect(page.locator('.ap-busy')).toHaveCount(0);
  await expect(page.locator('.ap-hint')).not.toHaveText('');
  await snap(page, 'arrow-path-mistake'); // the hint line, the lit trail and the marked step
});

// Pattern Train: one picture per step of the ladder (D28), and one after a mistake.
const PATTERN_TRAIN = { id: 'pattern-train', version: 1, ready: '.pt-train' };
for (const [name, level] of /** @type {[string, number][]} */ ([['colour', 1], ['size', 5], ['turn', 9], ['abc', 15],
  ['middle', 17], ['solids', 21], ['two', 29]])) {
  test(`pattern train ${name}`, { tag: '@game:pattern-train' }, async ({ page }) => {
    await openPuzzle(page, level, PATTERN_TRAIN);
    await snap(page, `pattern-train-${name}`);
  });
}

test('pattern train after a mistake', { tag: '@game:pattern-train' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no wiggle mid-picture
  await openPuzzle(page, 13, PATTERN_TRAIN);
  const p = generate(13, createRng('visual', 13)).puzzle;
  await page.locator(`.pt-choice[data-i="${p.answer === 0 ? 1 : 0}"]`).click(); // a wrong one
  await expect(page.locator('.pt-tried')).toHaveCount(1);
  await expect(page.locator('.pt-hint')).not.toHaveText('');
  await snap(page, 'pattern-train-mistake');
});

// Make 10: one picture per step of the ladder (D30), and one after a mistake.
const MAKE_TEN = { id: 'make-ten', version: 1, ready: '.mt' };
for (const [name, level] of /** @type {[string, number][]} */ ([['boxes', 1], ['dots', 5], ['dots-sum', 9],
  ['sum', 14], ['left', 21], ['make-n', 27]])) {
  test(`make ten ${name}`, { tag: '@game:make-ten' }, async ({ page }) => {
    await openPuzzle(page, level, MAKE_TEN);
    await snap(page, `make-ten-${name}`);
  });
}

test('make ten after a mistake', { tag: '@game:make-ten' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no wiggle mid-picture
  await openPuzzle(page, 5, MAKE_TEN);
  const p = generateMakeTen(5, createRng('visual', 5)).puzzle;
  await page.locator(`.mt-key[data-n="${p.answer === 1 ? 2 : 1}"]`).click(); // a wrong one
  await expect(page.locator('.mt-tried')).toHaveCount(1);
  await expect(page.locator('.mt-hint')).not.toHaveText('');
  await expect(page.locator('.mt-slot')).toHaveText('?'); // the wrong number has cleared
  await snap(page, 'make-ten-mistake');
});

// Seesaw: a picture for each kind of puzzle on the ladder (D31), blocks on the seesaw, and one after a mistake.
const SEESAW = { id: 'seesaw', version: 1, ready: '.ss-stage' };
for (const [name, level] of /** @type {[string, number][]} */ ([['guess', 1], ['copy', 5], ['heavy', 10],
  ['bag', 21], ['bag-block', 29]])) {
  test(`seesaw ${name}`, { tag: '@game:seesaw' }, async ({ page }) => {
    await openPuzzle(page, level, SEESAW);
    await snap(page, `seesaw-${name}`);
  });
}

test('seesaw with blocks on it', { tag: '@game:seesaw' }, async ({ page }) => {
  // Level 13's answer, put on by hand: blocks stack on their pegs.
  const { solution } = generateSeesaw(13, createRng('visual', 13));
  if (!solution) throw new Error('level 13 for this seed is a "make it level" puzzle');
  const order = solution.flatMap((d, i) => (d === 0 ? [] : [i])).filter((i) => i >= 2);
  await openPuzzle(page, 13, SEESAW, { spots: solution, order, tried: [] });
  await expect(page.locator('.ss-movable').first()).toBeVisible();
  await snap(page, 'seesaw-placed');
});

test('seesaw after a mistake', { tag: '@game:seesaw' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no tipping mid-picture
  await openPuzzle(page, 1, SEESAW);
  const p = generateSeesaw(1, createRng('visual', 1)).puzzle;
  await page.locator(`.ss-guess[data-tip="${p.answer === 'left' ? 'right' : 'left'}"]`).click(); // a wrong one
  await page.getByRole('button', { name: 'Go!' }).click();
  await expect(page.locator('.ss-tried')).toHaveCount(1);
  await expect(page.locator('.ss-hint')).not.toHaveText('');
  await expect(page.locator('.ss')).not.toHaveClass(/ss-free/); // the props are back
  await snap(page, 'seesaw-mistake');
});

// Frog Hops: small hops, a missing start, a big jump, numbers up to 20 (D32), and one after a mistake.
const FROG_HOPS = { id: 'frog-hops', version: 1, ready: '.fh' };
for (const [name, level] of /** @type {[string, number][]} */ ([['hops', 1], ['hops-start', 8], ['jump', 15],
  ['twenty', 28]])) {
  test(`frog hops ${name}`, { tag: '@game:frog-hops' }, async ({ page }) => {
    await openPuzzle(page, level, FROG_HOPS);
    await snap(page, `frog-hops-${name}`);
  });
}

test('frog hops after a mistake', { tag: '@game:frog-hops' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no wiggle mid-picture
  await openPuzzle(page, 5, FROG_HOPS);
  const p = generateFrogHops(5, createRng('visual', 5)).puzzle;
  await page.locator(`.fh-key[data-n="${p.answer === 1 ? 2 : 1}"]`).click(); // a wrong one
  await expect(page.locator('.fh-tried')).toHaveCount(1);
  await expect(page.locator('.fh-hint')).not.toHaveText('');
  await expect(page.locator('.fh-slot')).toHaveText('?'); // the wrong number has cleared
  await snap(page, 'frog-hops-mistake');
});

// Shape Sorter: 2 bins, 4 bins, 8 things with look-alikes and real names (D33), one half sorted, one after a mistake.
const SHAPE_SORTER = { id: 'shape-sorter', version: 1, ready: '.sh' };
for (const [name, level] of /** @type {[string, number][]} */ ([['two', 1], ['four', 12], ['top', 30]])) {
  test(`shape sorter ${name}`, { tag: '@game:shape-sorter' }, async ({ page }) => {
    await openPuzzle(page, level, SHAPE_SORTER);
    await snap(page, `shape-sorter-${name}`);
  });
}

test('shape sorter half sorted', { tag: '@game:shape-sorter' }, async ({ page }) => {
  await openPuzzle(page, 30, SHAPE_SORTER, { sorted: [0, 3, 5, 6], wrong: [], hint: null });
  await expect(page.locator('.sh-in-thing')).toHaveCount(4);
  await snap(page, 'shape-sorter-sorted');
});

test('shape sorter after a mistake', { tag: '@game:shape-sorter' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no wiggle mid-picture
  await openPuzzle(page, 20, SHAPE_SORTER);
  const { homes } = generateShapeSorter(20, createRng('visual', 20));
  await page.locator('.sh-thing[data-i="0"]').click();
  await page.locator(`.sh-bin[data-b="${homes[0] === 0 ? 1 : 0}"]`).click(); // a wrong one
  await expect(page.locator('.sh-hint')).not.toHaveText('');
  await expect(page.locator('.sh-thing[data-i="0"]')).toHaveAttribute('aria-pressed', 'false');
  await snap(page, 'shape-sorter-mistake');
});

// Word Cards (D29): the timer choice, a card, its picture side, the end of the deck, and Continue / New game.
// No timer in these pictures: a running bar would never match from run to run.
/**
 * @param {import('@playwright/test').Page} page
 * @param {unknown} state
 */
async function openWordCards(page, state) {
  await page.goto('./');
  await page.evaluate(([st, version]) => {
    const save = { gameId: 'word-cards', gameVersion: version, level: 1, n: 0, seed: 'visual', state: st, active: true,
      savedAt: Date.now() };
    localStorage.setItem('logic-lane:resume', JSON.stringify(save));
  }, /** @type {[unknown, number]} */ ([state, wordCards.version]));
  await page.goto('./#/play/word-cards');
  await expect(page.locator(state ? '.wc-play' : '.wc-start')).toBeVisible();
}

test('word cards timer choice', { tag: '@game:word-cards' }, async ({ page }) => {
  await openWordCards(page, null);
  await snap(page, 'word-cards-setup');
});

test('word cards card', { tag: '@game:word-cards' }, async ({ page }) => {
  await openWordCards(page, { timer: 0, i: 1, round: 0 });
  await snap(page, 'word-cards-card');
});

test('word cards picture side', { tag: '@game:word-cards' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no turning mid-picture
  await openWordCards(page, { timer: 0, i: 1, round: 0 });
  await page.getByRole('button', { name: 'Show the picture' }).click();
  await expect.poll(() => page.locator('.wc-pic use').evaluate((u) => /** @type {SVGGraphicsElement} */ (u).getBBox().width))
    .toBeGreaterThan(0);
  await snap(page, 'word-cards-picture');
});

test('word cards time up', { tag: '@game:word-cards' }, async ({ page }) => {
  await page.clock.install();
  await openWordCards(page, { timer: 30, i: 1, round: 0 });
  await page.clock.runFor(31_000);
  await expect(page.locator('.wc-time-up')).toBeVisible();
  // The bar's slide is a CSS transition on real time, not the fake clock: show it where it ends, empty.
  await page.locator('.wc-bar-fill').evaluate((el) => {
    /** @type {HTMLElement} */ (el).style.transition = 'none';
    /** @type {HTMLElement} */ (el).style.transform = 'scaleX(0)';
  });
  await snap(page, 'word-cards-time-up');
});

test('word cards all done', { tag: '@game:word-cards' }, async ({ page }) => {
  await openWordCards(page, { timer: 0, i: 100000, round: 0 });
  await expect(page.locator('.wc-done')).toBeVisible();
  await snap(page, 'word-cards-done');
});

test('word cards continue or new game', { tag: '@game:word-cards' }, async ({ page }) => {
  await openWordCards(page, { timer: 0, i: 1, round: 0 });
  await page.getByRole('button', { name: 'Home' }).click();
  await page.goto('./#/game/word-cards');
  await expect(page.locator('.choice-new')).toBeVisible();
  await snap(page, 'word-cards-continue');
});

test('celebration', async ({ page }) => {
  await page.clock.install();
  await openPuzzle(page);
  await page.clock.pauseAt(Date.now() + 1000); // the celebration stays up while the picture is taken
  await tapRightChoice(page);
  await expect(page.locator('.celebrate')).toBeVisible();
  await snap(page, 'celebration');
  await expect(page.locator('.celebrate')).toBeVisible();
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' });

  test('update banner', async ({ page, context, baseURL }) => {
    await page.goto('./');
    await page.waitForFunction(async () => {
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    await context.addCookies([{ name: 'test-sw-version', value: 'visual-next', url: String(baseURL) }]);
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
    await expect(page.locator('.update-banner')).toBeVisible({ timeout: 10_000 });
    await snap(page, 'update-banner');
  });
});

test('reset screen', async ({ page }) => {
  await page.goto('./');
  await hold(page, '.home-title', 3300);
  await expect(page.locator('.reset-button')).toBeVisible();
  await snap(page, 'reset');
});

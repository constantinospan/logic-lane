// Seesaw in a real browser: guess which way, drag blocks to make it level, weigh a bag, a mistake and its hint, resume,
// and that everything fits the screen. The heavy checks (every level, the physics, difficulty rules) are unit tests
// (D20).
import { expect, readSave, test } from './fixtures.js';
import { generate } from '../../games/seesaw/generate.js';
import { layout, pegX } from '../../games/seesaw/draw.js';
import { HINT, hintFor } from '../../games/seesaw/view.js';
import { solutions } from '../../games/seesaw/solve.js';
import { createRng } from '../../js/core/rng.js';
import seesaw from '../../games/seesaw/game.js';

/** @typedef {import('../../games/seesaw/model.js').Puzzle} Puzzle */

// Every test here is tagged @game:seesaw, so CI can leave it out when a PR only changes another game (D20).
test.describe('Seesaw', { tag: '@game:seesaw' }, () => {

  test.use({ reducedMotion: 'reduce' }); // short waits: no tipping animation

  const SEED = 'e2etst';

  /**
   * The first seed from SEED0, SEED1… whose puzzle at this level is of the kind asked for.
   * @param {number} level
   * @param {'guess' | 'level'} kind
   */
  function seedFor(level, kind) {
    for (let k = 0; k < 50; k++) {
      const seed = `${SEED.slice(0, 5)}${k}`;
      if (generate(level, createRng(seed, level)).puzzle.kind === kind) return seed;
    }
    throw new Error(`no ${kind} puzzle at level ${level}`);
  }

  /**
   * Open Seesaw on a fixed puzzle, through a saved game, like a resume.
   * @param {import('@playwright/test').Page} page
   * @param {number} level
   * @param {{ kind?: 'guess' | 'level', state?: unknown }} [options]
   * @returns {Promise<{ p: Puzzle, solution: number[] | null }>}
   */
  async function open(page, level, { kind, state = null } = {}) {
    const seed = kind ? seedFor(level, kind) : SEED;
    await page.goto('./');
    await page.evaluate(
      ([lvl, sd, version, st]) => {
        const save = { gameId: 'seesaw', gameVersion: version, level: lvl, n: 0, seed: sd, state: st, active: true,
          savedAt: Date.now() };
        localStorage.setItem('logic-lane:resume', JSON.stringify(save));
      },
      /** @type {[number, string, number, unknown]} */ ([level, seed, seesaw.version, state]),
    );
    await page.goto('./#/play/seesaw');
    await expect(page.locator('.ss')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level, seed });
    const made = generate(level, createRng(seed, level));
    return { p: made.puzzle, solution: made.solution };
  }

  /** @param {import('@playwright/test').Page} page */
  const lastSpoken = async (page) => {
    await page.getByRole('button', { name: 'Read it to me' }).click();
    return page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__spoken).at(-1));
  };

  /**
   * Where on the screen a block let go would land on peg `d`: a little above the plank, over the peg.
   * @param {import('@playwright/test').Page} page
   * @param {Puzzle} p
   * @param {number} d
   */
  const overPeg = (page, p, d) => page.evaluate(([x, y]) => {
    const m = /** @type {SVGGElement} */ (document.querySelector('.ss-beam')).getScreenCTM();
    if (!m) throw new Error('no seesaw');
    const pt = new DOMPoint(x, y).matrixTransform(m);
    return { x: pt.x, y: pt.y };
  }, [pegX(d), layout(p.pieces).top - 40]);

  /**
   * Drag with the mouse (pointer events: the app treats touch the same way) from the middle of `from` to a point.
   * @param {import('@playwright/test').Page} page
   * @param {import('@playwright/test').Locator} from
   * @param {{ x: number, y: number }} to
   */
  async function drag(page, from, to) {
    const box = await from.boundingBox();
    if (!box) throw new Error('nothing to drag');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 20, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  }

  /** A block in the tray. @param {import('@playwright/test').Page} page @param {number} i */
  const inTray = (page, i) => page.locator(`.ss-tray-block[data-i="${i}"]`);
  /** A block on the seesaw. @param {import('@playwright/test').Page} page @param {number} i */
  const onPlank = (page, i) => page.locator(`.ss-piece[data-i="${i}"]`);

  test('home has the Seesaw tile, and Easy starts with "which way?"', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Seesaw' }).click();
    await expect(page).toHaveURL(/#\/game\/seesaw$/);
    await page.locator('.choice-easy').click();
    await expect(page.locator('.ss-guess')).toHaveCount(3);
    expect(await lastSpoken(page)).toBe('Which way will it tip?');
    expect(await readSave(page)).toMatchObject({ gameId: 'seesaw', level: 1 });
  });

  test('a right guess: Go waits for a guess, then the seesaw tips and it celebrates', async ({ page }) => {
    const { p } = await open(page, 1);
    expect(p.kind).toBe('guess');
    const go = page.getByRole('button', { name: 'Go!' });
    await expect(go).toBeDisabled();
    await expect(page.locator('.ss-tray-block')).toHaveCount(0);
    await page.locator(`.ss-guess[data-tip="${p.answer}"]`).click();
    await expect(page.locator(`.ss-guess[data-tip="${p.answer}"]`)).toHaveAttribute('aria-pressed', 'true');
    await go.click();
    await expect(page.locator('.ss')).toHaveAttribute('data-tip', String(p.answer));
    await expect(page.locator('.ss-hint')).toHaveText('Yes!');
    await expect(page.locator('.celebrate')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level: 1, n: 1, state: null });
  });

  test('a wrong guess shows what really happens, a gentle hint, and survives a reload', async ({ page }) => {
    const { p } = await open(page, 3);
    const wrong = p.answer === 'left' ? 'right' : 'left';
    await page.locator(`.ss-guess[data-tip="${wrong}"]`).click();
    await page.getByRole('button', { name: 'Go!' }).click();
    // It does what a real seesaw does, not what she guessed.
    await expect(page.locator('.ss-hint')).toHaveText(hintFor(/** @type {any} */ (p.answer)));
    expect(await lastSpoken(page)).toBe(hintFor(/** @type {any} */ (p.answer)));
    await expect(page.locator('.celebrate')).toHaveCount(0);
    // Then the props come back and she can try again; the tried guess is marked, but still there.
    await expect(page.locator('.ss')).not.toHaveClass(/ss-free/);
    await expect(page.locator(`.ss-guess[data-tip="${wrong}"]`)).toHaveClass(/ss-tried/);
    await expect(page.getByRole('button', { name: 'Go!' })).toBeDisabled();
    expect(await readSave(page)).toMatchObject({ level: 3, n: 0, state: { tried: [wrong] } });

    await page.reload();
    await expect(page.locator(`.ss-guess[data-tip="${wrong}"]`)).toHaveClass(/ss-tried/);
    await expect(page.locator('.ss-hint')).toHaveText(hintFor(/** @type {any} */ (p.answer)));
    await page.locator(`.ss-guess[data-tip="${p.answer}"]`).click();
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('"level" can be the answer from level 1 (the owner\'s choice, 1a)', async ({ page }) => {
    let seed = '';
    for (let k = 0; k < 50 && !seed; k++) {
      if (generate(1, createRng(`lvl${k}`, 1)).puzzle.answer === 'level') seed = `lvl${k}`;
    }
    await page.goto('./');
    await page.evaluate(([sd, version]) => localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'seesaw',
      gameVersion: version, level: 1, n: 0, seed: sd, state: null, active: true, savedAt: Date.now() })),
    /** @type {[string, number]} */ ([seed, seesaw.version]));
    await page.goto('./#/play/seesaw');
    await page.locator('.ss-guess[data-tip="left"]').click();
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.ss-hint')).toHaveText(HINT.level); // it stayed level
    await expect(page.locator('.ss')).toHaveAttribute('data-tip', 'level');
    await page.locator('.ss-guess[data-tip="level"]').click();
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('make it level: drag a block onto a peg, it stays there after a reload, then Go celebrates', async ({ page }) => {
    const { p, solution } = await open(page, 5);
    const sol = /** @type {number[]} */ (solution);
    const i = p.pieces.findIndex((q) => !q.fixed);
    expect(await lastSpoken(page)).toBe('Make it level.');
    await expect(page.locator('.ss-fixed')).toHaveCount(1);
    await drag(page, inTray(page, i), await overPeg(page, p, sol[i]));
    await expect(inTray(page, i)).toHaveCount(0);
    await expect(onPlank(page, i)).toHaveCount(1);
    expect(await readSave(page)).toMatchObject({ state: { spots: sol, order: [i] } });

    await page.reload();
    await expect(onPlank(page, i)).toHaveCount(1);
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.ss-hint')).toHaveText('Level!');
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a seesaw that tips: the hint, the blocks stay; then drag one back and fix it', async ({ page }) => {
    const { p, solution } = await open(page, 5);
    const sol = /** @type {number[]} */ (solution);
    const i = p.pieces.findIndex((q) => !q.fixed);
    const fixedAt = p.pieces[0].at;
    // Put it on the same side as the fixed block: that side goes down.
    await drag(page, inTray(page, i), await overPeg(page, p, fixedAt));
    await page.getByRole('button', { name: 'Go!' }).click();
    const side = fixedAt < 0 ? 'left' : 'right';
    await expect(page.locator('.ss')).toHaveAttribute('data-tip', side);
    await expect(page.locator('.ss-hint')).toHaveText(hintFor(side));
    expect(await lastSpoken(page)).toBe(hintFor(side));
    // The props come back and her block is still where she put it.
    await expect(page.locator('.ss')).not.toHaveClass(/ss-free/);
    await expect(onPlank(page, i)).toHaveCount(1);
    await expect(page.locator('.celebrate')).toHaveCount(0);

    // Drag it off the seesaw, onto the tray: back in the tray.
    const tray = await page.locator('.ss-tray').boundingBox();
    if (!tray) throw new Error('no tray');
    await drag(page, onPlank(page, i), { x: tray.x + tray.width / 2, y: tray.y + tray.height / 2 });
    await expect(inTray(page, i)).toHaveCount(1);
    expect(await readSave(page)).toMatchObject({ state: { order: [] } });

    // A tap (no drag) shows her what to do.
    await inTray(page, i).click();
    await expect(page.locator('.ss-hint')).toHaveText(HINT.drag);

    await drag(page, inTray(page, i), await overPeg(page, p, sol[i]));
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('with normal motion: the props slide away, it tips, the arrow shows, then the props come back',
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const { p } = await open(page, 1);
      const wrong = p.answer === 'right' ? 'left' : 'right';
      await page.locator(`.ss-guess[data-tip="${wrong}"]`).click();
      await page.getByRole('button', { name: 'Go!' }).click();
      await expect(page.locator('.ss-guess').first()).toHaveCSS('pointer-events', 'none'); // no taps while it moves
      await expect(page.locator('.ss-prop-left')).toHaveCSS('opacity', '0');
      if (p.answer !== 'level') await expect(page.locator(`.ss-arrow-${p.answer}`)).toHaveCSS('opacity', '1');
      await expect(page.locator(`.ss-arrow-${wrong}`)).toHaveCSS('opacity', '0'); // never the side she guessed
      await expect(page.locator('.ss-hint')).toHaveText(hintFor(/** @type {any} */ (p.answer)));
      await expect(page.locator('.ss')).not.toHaveClass(/ss-free/, { timeout: 5000 });
      await expect(page.locator('.ss-prop-left')).toHaveCSS('opacity', '1');
      await page.locator(`.ss-guess[data-tip="${p.answer}"]`).click();
      await page.getByRole('button', { name: 'Go!' }).click();
      await expect(page.locator('.celebrate')).toBeVisible({ timeout: 5000 });
    });

  test('Go pressed while another finger still holds a block: the block goes back, and the seesaw shows the truth',
    async ({ page }) => {
      const { p, solution } = await open(page, 5);
      const sol = /** @type {number[]} */ (solution);
      const i = p.pieces.findIndex((q) => !q.fixed);
      const box = await inTray(page, i).boundingBox();
      if (!box) throw new Error('no block');
      const target = await overPeg(page, p, sol[i]);
      // Finger 1 picks the block up and holds it over the right peg (pointer events, as a touch screen sends them).
      await page.evaluate(([x, y, tx, ty]) => {
        const el = /** @type {Element} */ (document.querySelector('.ss-tray-block'));
        const opts = { pointerId: 7, isPrimary: true, bubbles: true, cancelable: true, button: 0 };
        el.dispatchEvent(new PointerEvent('pointerdown', { ...opts, clientX: x, clientY: y }));
        document.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: tx, clientY: ty }));
      }, [box.x + box.width / 2, box.y + box.height / 2, target.x, target.y]);
      await expect(page.locator('.ss-ghost')).toHaveCount(1);
      // Finger 2 taps Go. Then finger 1 lets go over the peg.
      await page.getByRole('button', { name: 'Go!' }).click();
      await page.evaluate(([tx, ty]) => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7,
        bubbles: true, clientX: tx, clientY: ty })), [target.x, target.y]);
      await expect(page.locator('.ss-ghost')).toHaveCount(0);
      const side = p.pieces[0].at < 0 ? 'left' : 'right';
      await expect(page.locator('.ss-hint')).toHaveText(hintFor(side)); // it tipped: only the fixed block was on it
      await expect(inTray(page, i)).toHaveCount(1); // and the block is still in the tray, as the seesaw shows
      await expect(page.locator('.ss-stage')).toHaveAttribute('aria-label', /Left: (nothing|1 dot on peg \d)\. Right: (nothing|1 dot on peg \d)\./);
      expect(await readSave(page)).toMatchObject({ state: null });
    });

  test('a lost "finger up" never leaves blocks stuck: the next touch starts a new drag', async ({ page }) => {
    const { p, solution } = await open(page, 5);
    const sol = /** @type {number[]} */ (solution);
    const i = p.pieces.findIndex((q) => !q.fixed);
    const box = await inTray(page, i).boundingBox();
    if (!box) throw new Error('no block');
    await page.evaluate(([x, y]) => {
      const el = /** @type {Element} */ (document.querySelector('.ss-tray-block'));
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, isPrimary: true, bubbles: true, cancelable: true,
        button: 0, clientX: x, clientY: y }));
      // ...and its pointerup never arrives.
    }, [box.x + box.width / 2, box.y + box.height / 2]);
    await drag(page, inTray(page, i), await overPeg(page, p, sol[i])); // a new pointer (the mouse) takes over
    await expect(onPlank(page, i)).toHaveCount(1);
  });

  test('a mystery bag: balance it with blocks and it says what it weighs', async ({ page }) => {
    const { p } = await open(page, 22);
    const bag = p.pieces.find((q) => q.bag);
    if (!bag) throw new Error('no bag');
    expect(await lastSpoken(page)).toBe('How heavy is the bag?');
    await expect(page.locator('.ss-stage')).toHaveAttribute('aria-label', /a bag on peg/);
    await expect(page.locator('.ss-stage')).not.toHaveAttribute('aria-label', /bag of/); // its weight is a secret
    // The fewest blocks that balance it (any balance wins; this keeps the test short).
    const [sol] = solutions(p.pieces).sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length);
    for (const [i, d] of sol.entries()) {
      if (p.pieces[i].fixed || d === 0) continue;
      await drag(page, inTray(page, i), await overPeg(page, p, d));
      await expect(onPlank(page, i)).toHaveCount(1);
    }
    await page.getByRole('button', { name: 'Go!' }).click();
    await expect(page.locator('.ss-hint')).toHaveText(`The bag weighs ${bag.w}!`);
    expect(await lastSpoken(page)).toBe(`The bag weighs ${bag.w}!`);
    await expect(page.locator('.ss-stage')).toHaveAttribute('aria-label', new RegExp(`a bag of ${bag.w}`));
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a drop away from the seesaw, or a tap on a fixed block, moves nothing', async ({ page }) => {
    const { p } = await open(page, 9, { kind: 'level' });
    const i = p.pieces.findIndex((q) => !q.fixed);
    const size = page.viewportSize();
    if (!size) throw new Error('no viewport');
    await drag(page, inTray(page, i), { x: size.width - 4, y: size.height - 4 }); // the far corner, off the seesaw
    await expect(inTray(page, i)).toHaveCount(1);
    await drag(page, page.locator('.ss-fixed').first(), await overPeg(page, p, 3));
    await expect(page.locator('.ss-fixed')).toHaveCount(p.pieces.filter((q) => q.fixed).length);
    expect(await readSave(page)).toMatchObject({ state: null }); // nothing saved: nothing changed
  });

  const SCREENS = /** @type {[number, number][]} */ ([[360, 560], [375, 553], [360, 640], [390, 740], [640, 300],
    [568, 320], [740, 360], [1024, 600], [1180, 740], [820, 1180]]);
  test('fits every screen size with no scrolling: buttons and tray blocks 64 px or more', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
    for (const [w, h] of SCREENS) {
      await page.setViewportSize({ width: w, height: h });
      for (const level of [1, 17, 29]) { // guess buttons, the biggest tray, a bag with a block
        await page.addInitScript(([lvl, seed, version]) => {
          localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'seesaw', gameVersion: version,
            level: lvl, n: 0, seed, state: null, active: true, savedAt: Date.now() }));
        }, /** @type {[number, string, number]} */ ([level, level === 17 ? seedFor(17, 'level') : SEED,
          seesaw.version]));
        await page.goto('./');
        await expect(page.locator('.level-label')).toHaveText(`Level ${level}`);
        const m = await page.evaluate(() => {
          const box = (/** @type {Element} */ e) => e.getBoundingClientRect();
          const taps = [...document.querySelectorAll('.ss-guess, .ss-tray-block, .ss-go')].map(box);
          const all = [...taps, box(/** @type {Element} */ (document.querySelector('.ss-stage')))];
          return {
            scrollW: document.documentElement.scrollWidth,
            scrollH: document.documentElement.scrollHeight,
            right: Math.max(...all.map((b) => b.right)),
            bottom: Math.max(...all.map((b) => b.bottom)),
            smallest: Math.min(...taps.flatMap((b) => [b.width, b.height])),
            stage: box(/** @type {Element} */ (document.querySelector('.ss-stage'))).height,
          };
        });
        const where = `${w}x${h}, level ${level}`;
        expect(m.scrollW, where).toBeLessThanOrEqual(w);
        expect(m.scrollH, where).toBeLessThanOrEqual(h);
        expect(m.right, where).toBeLessThanOrEqual(w);
        expect(m.bottom, where).toBeLessThanOrEqual(h);
        expect(m.smallest, where).toBeGreaterThanOrEqual(64);
        expect(m.stage, where).toBeGreaterThanOrEqual(h < 400 ? 120 : 150);
      }
    }
  });

  for (const level of [1, 17, 29]) {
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

// Frog Hops in a real browser: play with the pad and the keyboard, a mistake and its hint, resume, the frog's hops,
// and that everything fits the screen. The heavy checks (every level, difficulty rules) are unit tests (D20).
import { expect, readSave, test } from './fixtures.js';
import { generate } from '../../games/frog-hops/generate.js';
import { hintFor, zoomOf } from '../../games/frog-hops/view.js';
import { createRng } from '../../js/core/rng.js';
import frogHops from '../../games/frog-hops/game.js';

// Every test here is tagged @game:frog-hops, so CI can leave it out when a PR only changes another game (D20).
test.describe('Frog Hops', { tag: '@game:frog-hops' }, () => {

  test.use({ reducedMotion: 'reduce' }); // short celebration delay

  const SEED = 'e2etst';

  /** The puzzle the app will show for this seed and level (the same generator, run here). @param {number} level */
  const puzzleAt = (level) => generate(level, createRng(SEED, level)).puzzle;

  /**
   * Open Frog Hops on a fixed puzzle, through a saved game, like a resume.
   * @param {import('@playwright/test').Page} page
   * @param {number} level
   * @param {unknown} [state]
   */
  async function open(page, level, state = null) {
    await page.goto('./');
    await page.evaluate(
      ([lvl, seed, version, st]) => {
        const save = { gameId: 'frog-hops', gameVersion: version, level: lvl, n: 0, seed, state: st, active: true,
          savedAt: Date.now() };
        localStorage.setItem('logic-lane:resume', JSON.stringify(save));
      },
      /** @type {[number, string, number, unknown]} */ ([level, SEED, frogHops.version, state]),
    );
    await page.goto('./#/play/frog-hops');
    await expect(page.locator('.fh')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level, seed: SEED });
    return puzzleAt(level);
  }

  /** @param {import('@playwright/test').Page} page */
  const lastSpoken = async (page) => {
    await page.getByRole('button', { name: 'Read it to me' }).click();
    return page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).__spoken).at(-1));
  };

  /** @param {import('@playwright/test').Page} page @param {number} n */
  const key = (page, n) => page.locator(`.fh-key[data-n="${n}"]`);

  /** A wrong number for this puzzle. @param {{ answer: number }} p @param {number} [k] */
  const wrongFor = (p, k = 0) => [0, 1, 2].filter((n) => n !== p.answer)[k];

  /** The whole line, as shown on upright screens. @param {import('@playwright/test').Page} page */
  const whole = (page) => page.locator('.fh-whole');

  test('home has the Frog Hops tile, and it opens the picker', async ({ page }) => {
    await page.goto('./');
    await page.locator('.tile', { hasText: 'Frog Hops' }).click();
    await expect(page).toHaveURL(/#\/game\/frog-hops$/);
    await page.locator('.choice-easy').click();
    await expect(page.locator('.fh-line')).toBeVisible();
    expect(await lastSpoken(page)).toBe('Where does the frog land?');
    expect(await readSave(page)).toMatchObject({ gameId: 'frog-hops', level: 1 });
  });

  test('small hops: one arc per hop, the pad 0 to 20; the right number fills the line and celebrates',
    async ({ page }) => {
      const p = await open(page, 1);
      await expect(whole(page).locator('.fh-arcs path')).toHaveCount(p.hop);
      await expect(whole(page).locator('.fh-tick')).toHaveCount(11);
      await expect(page.locator('.fh-key')).toHaveCount(21);
      for (let n = 0; n <= 20; n++) await expect(key(page, n)).toHaveText(String(n));
      await expect(page.locator('.fh-sum')).toHaveText(`${p.start}+${p.hop}=?`);
      await expect(whole(page).locator('.fh-label-landing')).toHaveText('?');
      // A screen reader hears the line, not the answer.
      await expect(page.locator('.fh-line')).toHaveAttribute('aria-label', 'Number line from 0 to 10. The frog hops forward.');
      await key(page, p.answer).click();
      await expect(page.locator('.fh-slot')).toHaveText(String(p.answer));
      await expect(whole(page).locator('.fh-label-landing')).toHaveText(String(p.answer));
      await expect(whole(page).locator('.fh-found')).toHaveCount(1);
      await expect(page.locator('.celebrate')).toBeVisible();
      expect(await readSave(page)).toMatchObject({ level: 2, n: 0, state: null }); // 1 puzzle per level (D14)
    });

  test('a wrong number shows, clears, gets a gentle hint, and survives a reload', async ({ page }) => {
    const p = await open(page, 5);
    const wrong = wrongFor(p);
    const hint = page.locator('.fh-hint');
    await expect(hint).toHaveText('');
    expect(await lastSpoken(page)).toBe('How many hops?');
    await key(page, wrong).click();
    await expect(page.locator('.celebrate')).toHaveCount(0);
    await expect(page.locator('.fh-slot')).toHaveText(String(wrong));
    await expect(page.locator('.fh-slot')).toHaveText('?'); // then it clears, ready for another go
    await expect(hint).toHaveText('Try again. Count the hops.');
    expect(await lastSpoken(page)).toBe('How many hops?'); // 🔊 still reads the question; the hint is on screen
    await expect(key(page, wrong)).toHaveClass(/fh-tried/);
    expect(await readSave(page)).toMatchObject({ level: 5, n: 0, state: { wrong: [wrong] } });

    await page.reload();
    await expect(key(page, wrong)).toHaveClass(/fh-tried/);
    await expect(hint).toHaveText(hintFor(p));
    expect(await lastSpoken(page)).toBe('How many hops?'); // after a reload too
    // A tried number can still be tapped (no dead end), and the right one still works.
    await key(page, wrong).click();
    expect(await readSave(page)).toMatchObject({ state: { wrong: [wrong] } }); // counted once
    await key(page, p.answer).click();
    await expect(page.locator('.celebrate')).toBeVisible();
    expect(await readSave(page)).toMatchObject({ level: 6, n: 0, state: null });
  });

  test('a big jump: one arc with "?" on it; the answer fills it with its sign', async ({ page }) => {
    const p = await open(page, 17);
    expect(p.look).toBe('jump');
    expect(p.missing).toBe('hop');
    await expect(whole(page).locator('.fh-arcs path')).toHaveCount(1);
    await expect(whole(page).locator('.fh-hop-label')).toHaveText('?');
    expect(await lastSpoken(page)).toBe('How far does the frog jump?');
    await key(page, p.answer === 1 ? 2 : 1).click();
    await expect(page.locator('.fh-hint')).toHaveText('Try again. Count along the line.');
    await key(page, p.answer).click();
    await expect(whole(page).locator('.fh-hop-label')).toHaveText(`${p.dir === '+' ? '+' : '−'}${p.answer}`);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('up to 20, missing start: the frog starts at the "?" and ends on the landing', async ({ page }) => {
    const p = await open(page, 30);
    expect(p.missing).toBe('start');
    await expect(whole(page).locator('.fh-tick')).toHaveCount(21);
    await expect(whole(page).locator('.fh-label-start')).toHaveText('?');
    await expect(whole(page).locator('.fh-label-landing')).toHaveText(String(p.landing));
    const frogAt = () => whole(page).locator('.fh-frog').evaluate((f) => Number(f.style.getPropertyValue('--x')));
    expect(await frogAt()).toBeCloseTo((p.start / 20) * 100, 5);
    await key(page, p.answer).click();
    await expect.poll(frogAt).toBeCloseTo((p.landing / 20) * 100, 5);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('the keyboard works: digits show, Backspace clears, Enter answers, up to 20', async ({ page }) => {
    const p = await open(page, 24);
    const slot = page.locator('.fh-slot');
    await page.keyboard.press('2');
    await page.keyboard.press('0');
    await expect(slot).toHaveText('20');
    await page.keyboard.press('1'); // past 20: starts again
    await expect(slot).toHaveText('1');
    await page.keyboard.press('2');
    await expect(slot).toHaveText('12');
    await page.keyboard.press('Backspace');
    await expect(slot).toHaveText('?');
    await page.keyboard.press('Enter'); // nothing typed: nothing happens
    expect(await readSave(page)).toMatchObject({ n: 0, state: null });
    const wrong = p.answer === 1 ? 2 : 1;
    await page.keyboard.press(String(wrong));
    await page.keyboard.press('Enter');
    await expect(page.locator('.fh-hint')).not.toHaveText('');
    expect(await readSave(page)).toMatchObject({ state: { wrong: [wrong] } });
    for (const d of String(p.answer)) await page.keyboard.press(d);
    await page.keyboard.press('Enter');
    await expect(slot).toHaveText(String(p.answer));
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('with normal motion: the frog hops each small hop, then it celebrates', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const p = await open(page, 2);
    await key(page, wrongFor(p)).click();
    await expect(page.locator('.fh-slot')).toHaveClass(/wiggle/);
    await key(page, p.answer).click();
    await expect(whole(page).locator('.fh-frog-face')).toHaveClass(/fh-jumping/);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('a second tap on the right number moves on only once, and later taps and keys do nothing',
    async ({ page }) => {
      await page.clock.install();
      const p = await open(page, 5);
      await page.clock.pauseAt(Date.now() + 1000); // the solved puzzle stays on screen until the clock moves
      await key(page, p.answer).click();
      // Straight on the buttons, past the "no more taps" style, so the game's own guard is what's tested.
      await key(page, p.answer).evaluate((b) => /** @type {HTMLButtonElement} */ (b).click());
      await key(page, wrongFor(p)).evaluate((b) => /** @type {HTMLButtonElement} */ (b).click());
      await page.keyboard.press(String(wrongFor(p)));
      await page.keyboard.press('Enter');
      await expect(page.locator('.fh-hint')).toHaveText('');
      await expect(page.locator('.fh-slot')).toHaveText(String(p.answer));
      await page.clock.runFor(300); // past the wait before "solved", not past the celebration
      await expect(page.locator('.celebrate')).toBeVisible();
      expect(await readSave(page)).toMatchObject({ level: 6, n: 0, state: null });
    });

  test('leaving mid-puzzle stops listening to keys', async ({ page }) => {
    const p = await open(page, 14);
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.home-title')).toBeVisible();
    for (const d of String(p.answer)) await page.keyboard.press(d);
    await page.keyboard.press('Enter');
    expect(await readSave(page)).toMatchObject({ level: 14, n: 0, state: null }); // the old puzzle heard nothing
  });

  // Real screens, browser bars included: phones upright and sideways, iPad both ways, desktop.
  const SCREENS = /** @type {[number, number][]} */ ([[360, 640], [390, 740], [390, 844], [412, 915], [640, 360],
    [667, 375], [740, 360], [844, 390], [915, 412], [1024, 600], [1180, 740], [820, 1180], [768, 1024]]);

  /**
   * For a level, the seed (of a few hundred) whose sum is widest on screen, e.g. `? + 12 = 20`.
   * @param {number} level
   */
  const widestSeed = (level) => {
    let best = { seed: 'fit0', width: -1 };
    for (let i = 0; i < 300; i++) {
      const seed = `fit${i}`;
      const p = generate(level, createRng(seed, level)).puzzle;
      const width = String(p.start).length + String(p.hop).length + String(p.landing).length
        - String(p.answer).length;
      if (width > best.width) best = { seed, width };
    }
    return best.seed;
  };

  for (const mistake of [false, true]) {
    test(`fits every screen size with no scrolling${mistake ? ', with a hint on screen' : ''}: keys 64 px or more,`
      + ' the sum and the line on screen, labels apart', async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
      for (const [w, h] of SCREENS) {
        await page.setViewportSize({ width: w, height: h });
        // Small hops, a big jump to 10, two-digit sums up to 20 (the widest of each level's sums).
        for (const level of [1, 17, 21, 30]) {
          const seed = widestSeed(level);
          const p = generate(level, createRng(seed, level)).puzzle;
          const state = mistake ? { wrong: [p.answer === 1 ? 2 : 1] } : null;
          // The save is written before the app loads (the app reads it once, and resumes it straight away).
          await page.addInitScript(([lvl, sd, version, st]) => {
            localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'frog-hops', gameVersion: version,
              level: lvl, n: 0, seed: sd, state: st, active: true, savedAt: Date.now() }));
          }, /** @type {[number, string, number, unknown]} */ ([level, seed, frogHops.version, state]));
          await page.goto('./');
          await expect(page.locator('.level-label')).toHaveText(`Level ${level}`); // really this level on screen
          await expect(page.locator('.fh')).toBeVisible();
          if (mistake) await expect(page.locator('.fh-hint')).toHaveText(hintFor(p));
          const m = await page.evaluate(() => {
            const box = (/** @type {Element} */ e) => e.getBoundingClientRect();
            const keys = [...document.querySelectorAll('.fh-key')].map(box);
            const shown = [...document.querySelectorAll('.fh-track')].filter((t) => box(t).width > 0);
            const marks = [...(shown[0]?.querySelectorAll('.fh-label, .fh-frog, .fh-tick, .fh-hop-label') ?? [])].map(box);
            const sum = [...document.querySelectorAll('.fh-sum > *')].map(box);
            const labels = [...(shown[0]?.querySelectorAll('.fh-label') ?? [])].map(box).sort((a, b) => a.left - b.left);
            const all = [...keys, ...marks, ...sum, box(/** @type {Element} */ (document.querySelector('.fh-board'))),
              box(/** @type {Element} */ (document.querySelector('.fh-hint')))];
            return {
              scrollW: document.documentElement.scrollWidth,
              scrollH: document.documentElement.scrollHeight,
              left: Math.min(...all.map((b) => b.left)),
              right: Math.max(...all.map((b) => b.right)),
              bottom: Math.max(...all.map((b) => b.bottom)),
              smallest: Math.min(...keys.flatMap((b) => [b.width, b.height])),
              tracks: shown.length,
              labelGap: labels.length === 2 ? labels[1].left - labels[0].right : 99,
            };
          });
          const where = `${w}x${h}, level ${level}, seed ${seed}`;
          expect(m.scrollW, where).toBeLessThanOrEqual(w);
          expect(m.scrollH, where).toBeLessThanOrEqual(h);
          expect(m.left, where).toBeGreaterThanOrEqual(0);
          expect(m.right, where).toBeLessThanOrEqual(w);
          expect(m.bottom, where).toBeLessThanOrEqual(h);
          expect(m.smallest, where).toBeGreaterThanOrEqual(64);
          expect(m.tracks, where).toBe(1); // one line drawn: the whole one, or the closer look
          expect(m.labelGap, where).toBeGreaterThanOrEqual(3); // the start and landing labels never touch
        }
      }
    });
  }

  test('small hops of 1: the start and landing labels never touch, upright or sideways', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
    let seed = '';
    for (let i = 0; !seed; i++) {
      const p = generate(1, createRng(`one${i}`, 1)).puzzle;
      if (p.hop === 1 && p.start === 0) seed = `one${i}`; // 0 + 1 = ?, the two labels side by side
    }
    for (const [w, h] of /** @type {[number, number][]} */ ([[390, 844], [360, 640], [640, 360], [740, 360]])) {
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript(([sd, version]) => {
        localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'frog-hops', gameVersion: version,
          level: 1, n: 0, seed: sd, state: null, active: true, savedAt: Date.now() }));
      }, /** @type {[string, number]} */ ([seed, frogHops.version]));
      await page.goto('./');
      await expect(page.locator('.fh')).toBeVisible();
      const gap = await page.evaluate(() => {
        const shown = [...document.querySelectorAll('.fh-track')].filter((t) => t.getBoundingClientRect().width > 0);
        const [a, b] = [...shown[0].querySelectorAll('.fh-label')].map((e) => e.getBoundingClientRect())
          .sort((x, y) => x.left - y.left);
        return b.left - a.right;
      });
      expect(gap, `${w}x${h}`).toBeGreaterThanOrEqual(3);
    }
  });

  test('small hops on a phone: the frog stands beside its number and hides none of the hops', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
    /** One hop of 1, forward or back, on level 4 (both ways). @param {'+' | '-'} dir */
    const seedFor = (dir) => {
      for (let i = 0; ; i++) {
        const p = generate(4, createRng(`hop${i}`, 4)).puzzle;
        if (p.hop === 1 && p.dir === dir) return `hop${i}`;
      }
    };
    for (const dir of /** @type {('+' | '-')[]} */ (['+', '-'])) {
      const seed = seedFor(dir);
      for (const [w, h] of /** @type {[number, number][]} */ ([[360, 640], [390, 844], [412, 915], [640, 360]])) {
        await page.setViewportSize({ width: w, height: h });
        // The save is written before the app loads (it reads it once, and resumes it straight away).
        await page.addInitScript(([sd, version]) => {
          localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'frog-hops', gameVersion: version,
            level: 4, n: 0, seed: sd, state: null, active: true, savedAt: Date.now() }));
        }, /** @type {[string, number]} */ ([seed, frogHops.version]));
        await page.goto('./');
        await expect(page.locator('.level-label')).toHaveText('Level 4');
        await expect(page.locator('.fh')).toBeVisible();
        expect(await page.locator('.fh').getAttribute('class'), `${dir} at ${w}x${h}`).toContain(dir === '+' ? 'fh-forward' : 'fh-back');
        // How much of the hop's width the frog covers, in px.
        const covered = await page.evaluate(() => {
          const shown = [...document.querySelectorAll('.fh-track')].filter((t) => t.getBoundingClientRect().width > 0);
          const frog = /** @type {Element} */ (shown[0].querySelector('.fh-frog')).getBoundingClientRect();
          const arc = /** @type {Element} */ (shown[0].querySelector('.fh-arcs path')).getBoundingClientRect();
          return Math.max(0, Math.min(frog.right, arc.right) - Math.max(frog.left, arc.left));
        });
        expect(covered, `${dir} at ${w}x${h}`).toBeLessThanOrEqual(6); // the 🐸 is a little wider on Linux than on a Mac
      }
    }
  });

  test('small hops on a phone: beside 0, or beside the top hopping back, the frog stays on screen', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only: sizes are set by hand');
    /** A small-hop puzzle whose frog starts at the end of the line, on the side it stands. @param {'+' | '-'} dir */
    const seedFor = (dir) => {
      for (const level of [1, 2, 3, 4]) {
        for (let i = 0; i < 2000; i++) {
          const p = generate(level, createRng(`edge${i}`, level)).puzzle;
          if (p.dir === dir && p.start === (dir === '+' ? 0 : p.top)) return { level, seed: `edge${i}` };
        }
      }
      throw new Error(`no puzzle starting at the end, ${dir}`);
    };
    for (const dir of /** @type {('+' | '-')[]} */ (['+', '-'])) {
      const { level, seed } = seedFor(dir);
      for (const [w, h] of /** @type {[number, number][]} */ ([[360, 640], [390, 844], [412, 915], [640, 360], [740, 360]])) {
        await page.setViewportSize({ width: w, height: h });
        // The save is written before the app loads (it reads it once, and resumes it straight away).
        await page.addInitScript(([lvl, sd, version]) => {
          localStorage.setItem('logic-lane:resume', JSON.stringify({ gameId: 'frog-hops', gameVersion: version,
            level: lvl, n: 0, seed: sd, state: null, active: true, savedAt: Date.now() }));
        }, /** @type {[number, string, number]} */ ([level, seed, frogHops.version]));
        await page.goto('./');
        await expect(page.locator('.level-label')).toHaveText(`Level ${level}`);
        await expect(page.locator('.fh')).toBeVisible();
        expect(await page.locator('.fh').getAttribute('class'), `${dir} at ${w}x${h}`).toContain(dir === '+' ? 'fh-forward' : 'fh-back');
        const m = await page.evaluate(() => {
          const shown = [...document.querySelectorAll('.fh-track')].filter((t) => t.getBoundingClientRect().width > 0);
          const frog = /** @type {Element} */ (shown[0].querySelector('.fh-frog')).getBoundingClientRect();
          return { left: frog.left, right: frog.right, scrollW: document.documentElement.scrollWidth };
        });
        const where = `${dir} level ${level} seed ${seed} at ${w}x${h}`;
        // 4 px to spare: the 🐸 is a little wider on Linux than on a Mac.
        expect(m.left, where).toBeGreaterThanOrEqual(4);
        expect(m.right, where).toBeLessThanOrEqual(w - 4);
        expect(m.scrollW, where).toBeLessThanOrEqual(w);
      }
    }
  });

  test('an upright phone: 1 to 20 in rows of 5, 0 under the middle, keys spaced', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page, 9);
    const m = await page.evaluate(() => {
      const keys = [...document.querySelectorAll('.fh-key')].map((e) => e.getBoundingClientRect());
      return {
        rows: new Set(keys.map((b) => Math.round(b.top))).size,
        gaps: keys.slice(2, 6).map((b, i) => b.left - keys[i + 1].right), // 1 to 5
        zeroUnderThree: Math.abs(keys[0].left - keys[3].left) < 1 && keys[0].top > keys[20].bottom,
      };
    });
    expect(m.rows).toBe(5);
    expect(m.zeroUnderThree).toBe(true);
    for (const g of m.gaps) expect(g).toBeGreaterThanOrEqual(8);
  });

  test('a sideways phone: the pad in 3 rows of 7 beside a closer look at the line', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.setViewportSize({ width: 740, height: 360 });
    const p = await open(page, 1);
    const rows = await page.locator('.fh-key').evaluateAll((keys) =>
      new Set(keys.map((k) => Math.round(k.getBoundingClientRect().top))).size);
    expect(rows).toBe(3);
    await expect(page.locator('.fh-whole')).toBeHidden();
    await expect(page.locator('.fh-zoom')).toBeVisible();
    const [lo, hi] = zoomOf(p);
    await expect(page.locator('.fh-zoom .fh-tick')).toHaveCount(hi - lo + 1);
    await expect(page.locator('.fh-zoom .fh-arcs path')).toHaveCount(p.hop);
    await key(page, p.answer).click();
    await expect(page.locator('.fh-zoom .fh-label-landing')).toHaveText(String(p.answer));
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  for (const level of [1, 17, 30]) {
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

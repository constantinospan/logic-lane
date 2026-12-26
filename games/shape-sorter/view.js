// Shape Sorter's screen: the things to sort on top, the shape bins under them. She drags a thing onto a bin, or taps
// the thing and then the bin. The right bin keeps it (a small copy shows in the bin, and its place in the row stays
// empty). A wrong bin wiggles, the thing goes back, and a gentle hint shows on screen. 🔊 keeps reading what to do and
// the bins' names.

import { ask, spoken } from './levels.js';
import { thingOf } from './things.js';
import { shapeSvg, thingSvg } from './draw.js';
import { solve } from './solve.js';

/** @typedef {import('./generate.js').Puzzle} Puzzle */
/** @typedef {import('./things.js').Shape} Shape */

/**
 * Progress saved inside one puzzle (D7).
 * @typedef {object} Progress
 * @property {number[]} sorted  Things already in their bin, in the order she sorted them.
 * @property {[number, number][]} wrong  Wrong tries: [thing, bin], each once.
 * @property {number | null} hint  The thing whose hint is on screen, or null.
 */

/** How far a finger moves before a press becomes a drag (px). */
const DRAG_PX = 8;

/** How long a thing takes to fly back after a wrong drop (ms). */
const BACK_MS = 250;

/** @type {Record<Shape, string>} */
const CLUES = {
  sphere: "It's round all over.",
  cylinder: 'Round, with flat ends.',
  cuboid: 'It has long sides.',
  cone: 'It has a point.',
  cube: 'All sides match.',
};

/**
 * The hint after a wrong bin: what the thing's own shape is like.
 * @param {Shape} shape
 * @returns {string}
 */
export function hintFor(shape) {
  return `Try again. ${CLUES[shape]}`;
}

/** The hint when she taps a bin with nothing picked. */
export const PICK_FIRST = 'Tap a picture first.';

/**
 * Restore saved progress, keeping only what still makes sense for this puzzle.
 * @param {Puzzle} p
 * @param {unknown} saved
 * @returns {Progress}
 */
export function restore(p, saved) {
  const s = /** @type {{ sorted?: unknown, wrong?: unknown, hint?: unknown } | null} */ (saved);
  const { homes } = solve(p);
  const isThing = (/** @type {unknown} */ i) => Number.isInteger(i) && Number(i) >= 0 && Number(i) < p.things.length;
  /** @type {number[]} */
  const sorted = [];
  for (const i of Array.isArray(s?.sorted) ? s.sorted : []) {
    if (isThing(i) && !sorted.includes(i)) sorted.push(i);
  }
  /** @type {[number, number][]} */
  const wrong = [];
  for (const pair of Array.isArray(s?.wrong) ? s.wrong : []) {
    if (!Array.isArray(pair) || pair.length !== 2) continue;
    const [i, b] = pair;
    if (!isThing(i) || !Number.isInteger(b) || b < 0 || b >= p.bins.length || b === homes[i]) continue;
    if (wrong.some(([wi, wb]) => wi === i && wb === b)) continue;
    wrong.push([i, b]);
  }
  const hint = isThing(s?.hint) && !sorted.includes(Number(s?.hint)) ? Number(s?.hint) : null;
  return { sorted, wrong, hint };
}

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} className
 * @returns {HTMLElementTagNameMap[K]}
 */
function make(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  if (el instanceof HTMLButtonElement) el.type = 'button';
  return el;
}

/** @param {Element} el */
function wiggle(el) {
  el.classList.remove('wiggle');
  void (/** @type {HTMLElement} */ (el).offsetWidth); // restart the animation
  el.classList.add('wiggle');
}

/**
 * Draw the puzzle into `el`.
 * @param {HTMLElement} el
 * @param {Puzzle} p
 * @param {import('../../js/core/games.js').PlayApi} api
 * @returns {import('../../js/core/games.js').Mounted}
 */
export function mountView(el, p, api) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const { homes } = solve(p);
  const progress = restore(p, api.state);
  /** @type {number[]} */
  const timers = [];
  /** @type {number | null} */
  let picked = null;
  let done = false;

  el.replaceChildren();
  const wrap = make('div', 'sh');
  // How many fit in a row: everything in one row on wide screens; on narrow ones, two even rows of things and bins.
  const n = p.things.length;
  wrap.style.setProperty('--sh-n', String(n));
  wrap.style.setProperty('--sh-n-narrow', String(n <= 4 ? n : Math.ceil(n / 2)));
  wrap.style.setProperty('--sh-b', String(p.bins.length));
  wrap.style.setProperty('--sh-b-narrow', String(p.bins.length <= 3 ? p.bins.length : Math.ceil(p.bins.length / 2)));

  // What went wrong, in big simple words. Its space is kept while it's empty, so nothing jumps.
  const hintLine = make('p', 'sh-hint');
  hintLine.setAttribute('aria-live', 'polite');

  const row = make('div', 'sh-things');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Things to sort');
  const things = p.things.map((id, i) => {
    const b = make('button', 'sh-thing');
    b.dataset.i = String(i);
    b.dataset.id = id;
    b.setAttribute('aria-label', thingOf(id)?.name ?? id);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = thingSvg(id);
    row.append(b);
    return b;
  });

  const binRow = make('div', 'sh-bins');
  binRow.setAttribute('role', 'group');
  binRow.setAttribute('aria-label', 'Shapes');
  const bins = p.bins.map((shape, b) => {
    const bin = make('button', 'sh-bin');
    bin.dataset.b = String(b);
    bin.dataset.shape = shape;
    bin.setAttribute('aria-label', ask([shape], p.names).replace('?', ''));
    const pic = make('span', 'sh-bin-shape');
    pic.innerHTML = shapeSvg(shape);
    const inside = make('span', 'sh-in');
    bin.append(pic, inside);
    binRow.append(bin);
    return { bin, inside };
  });

  /** @param {number} i @param {boolean} [pop] */
  const putIn = (i, pop = false) => {
    things[i].classList.add('sh-gone');
    things[i].disabled = true;
    const small = make('span', pop && !reduced ? 'sh-in-thing sh-pop' : 'sh-in-thing');
    small.dataset.id = p.things[i];
    small.innerHTML = thingSvg(p.things[i]);
    bins[homes[i]].inside.append(small);
  };

  const showHint = () => {
    hintLine.textContent = progress.hint === null ? '' : hintFor(p.bins[homes[progress.hint]]);
  };

  const save = () => api.saveState({ sorted: progress.sorted.slice(), wrong: progress.wrong.map((w) => [...w]),
    hint: progress.hint });

  /** @param {number | null} i */
  const pick = (i) => {
    picked = i;
    things.forEach((t, k) => {
      t.classList.toggle('sh-picked', k === i);
      t.setAttribute('aria-pressed', String(k === i));
    });
    wrap.classList.toggle('sh-picking', i !== null);
  };

  /**
   * Put thing `i` in bin `b`. Returns true if it was the right bin.
   * @param {number} i
   * @param {number} b
   */
  const drop = (i, b) => {
    if (done || progress.sorted.includes(i)) return false;
    pick(null);
    if (homes[i] === b) {
      progress.sorted.push(i);
      progress.hint = null;
      putIn(i, true);
      showHint();
      if (progress.sorted.length === p.things.length) {
        done = true;
        wrap.classList.add('sh-done');
        save();
        timers.push(window.setTimeout(() => api.solved(), reduced ? 250 : 700));
        return true;
      }
      save();
      return true;
    }
    if (!progress.wrong.some(([wi, wb]) => wi === i && wb === b)) progress.wrong.push([i, b]);
    progress.hint = i;
    showHint(); // on screen only: 🔊 keeps reading what to do and the bins' names (as in Frog Hops, D32)
    save();
    if (!reduced) wiggle(bins[b].bin);
    return false;
  };

  /**
   * A thing flying back to its place after a wrong drop: its copy, and the timer that lands it.
   * @type {{ i: number, ghost: HTMLElement, timer: number } | null}
   */
  let flying = null;

  /** Land a thing that's still flying back straight away (she's grabbed or tapped again). */
  const landNow = () => {
    if (!flying) return;
    clearTimeout(flying.timer);
    flying.ghost.remove();
    things[flying.i].classList.remove('sh-lifted');
    flying = null;
  };

  // ---------- Tapping ----------
  /** The thing last dragged, and when that drag ended, so a click that follows it isn't also a tap. */
  let dragged = { i: -1, at: -Infinity };

  /** @param {number} i */
  const tapThing = (i) => {
    if (done || progress.sorted.includes(i) || (dragged.i === i && performance.now() - dragged.at < 400)) return;
    landNow();
    pick(picked === i ? null : i);
  };

  /** @param {number} b */
  const tapBin = (b) => {
    if (done) return;
    if (picked === null) {
      // This replaces a mistake's hint, so the saved hint goes too: a reload shows what was on screen.
      if (progress.hint !== null) {
        progress.hint = null;
        save();
      }
      hintLine.textContent = PICK_FIRST;
      return;
    }
    const i = picked;
    if (!drop(i, b) && !reduced) wiggle(things[i]);
  };

  things.forEach((t, i) => t.addEventListener('click', () => tapThing(i)));
  bins.forEach(({ bin }, b) => bin.addEventListener('click', () => tapBin(b)));

  // ---------- Dragging ----------
  /** @type {{ i: number, id: number, x0: number, y0: number, ghost: HTMLElement | null } | null} */
  let drag = null;

  /**
   * The bin under a point, with a little to spare round each one, or -1.
   * @param {number} x @param {number} y
   */
  const binAt = (x, y) => {
    let best = -1;
    let bestD = Infinity;
    bins.forEach(({ bin }, b) => {
      const box = bin.getBoundingClientRect();
      const dx = Math.max(box.left - x, 0, x - box.right);
      const dy = Math.max(box.top - y, 0, y - box.bottom);
      const d = Math.hypot(dx, dy);
      if (d <= 12 && d < bestD) [best, bestD] = [b, d];
    });
    return best;
  };

  /** @param {number} b */
  const target = (b) => bins.forEach(({ bin }, k) => bin.classList.toggle('sh-target', k === b));

  /** @param {PointerEvent} e */
  const placeGhost = (e) => {
    if (!drag?.ghost) return;
    const g = drag.ghost;
    // Just above the finger, so she can see it.
    g.style.left = `${e.clientX - g.offsetWidth / 2}px`;
    g.style.top = `${e.clientY - g.offsetHeight * 0.8}px`;
  };

  /** The thing flies back to its place, then shows there again. @param {HTMLElement} ghost @param {number} i */
  const flyBack = (ghost, i) => {
    const home = things[i].getBoundingClientRect();
    if (reduced) {
      ghost.remove();
      things[i].classList.remove('sh-lifted');
      return;
    }
    ghost.classList.add('sh-ghost-back');
    ghost.style.left = `${home.left}px`;
    ghost.style.top = `${home.top}px`;
    const timer = window.setTimeout(() => {
      flying = null;
      ghost.remove();
      things[i].classList.remove('sh-lifted');
      wiggle(things[i]);
    }, BACK_MS);
    timers.push(timer);
    flying = { i, ghost, timer };
  };

  /** @param {PointerEvent} e */
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < DRAG_PX) return;
    if (!drag.ghost) {
      const ghost = make('div', 'sh-ghost');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.innerHTML = thingSvg(p.things[drag.i]);
      ghost.style.width = `${things[drag.i].offsetWidth}px`;
      ghost.style.height = `${things[drag.i].offsetHeight}px`;
      document.body.append(ghost);
      drag.ghost = ghost;
      things[drag.i].classList.add('sh-lifted');
      pick(null);
    }
    e.preventDefault();
    placeGhost(e);
    target(binAt(e.clientX, e.clientY));
  };

  /** Stop dragging. @param {boolean} [keepGhost] */
  const endDrag = (keepGhost = false) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    target(-1);
    if (d.ghost) dragged = { i: d.i, at: performance.now() };
    if (d.ghost && !keepGhost) {
      d.ghost.remove();
      things[d.i].classList.remove('sh-lifted');
    }
  };

  /** @param {PointerEvent} e */
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, ghost } = drag;
    if (!ghost) {
      drag = null; // a tap: the click that follows picks it
      return;
    }
    const b = binAt(e.clientX, e.clientY);
    endDrag(true);
    if (b >= 0 && drop(i, b)) {
      ghost.remove();
      things[i].classList.remove('sh-lifted');
      return;
    }
    flyBack(ghost, i); // a wrong bin, or not on a bin
  };

  const onCancel = () => endDrag();

  /** @param {PointerEvent} e */
  const onDown = (e) => {
    if (done || e.button > 0) return;
    // One thing at a time: a new touch replaces any drag still going (it goes back), so a lost finger-up never leaves
    // a thing stuck to the screen. One still flying back lands first.
    endDrag();
    landNow();
    const source = e.target instanceof Element ? e.target.closest('.sh-thing') : null;
    if (!(source instanceof HTMLElement) || !row.contains(source)) return;
    const i = Number(source.dataset.i);
    if (progress.sorted.includes(i)) return;
    drag = { i, id: e.pointerId, x0: e.clientX, y0: e.clientY, ghost: null };
    try {
      source.setPointerCapture(e.pointerId);
    } catch {
      // a pointer that's already gone: the move and up listeners on the document still see it
    }
  };

  row.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);

  for (const i of progress.sorted) putIn(i);
  showHint(); // after a reload, the same hint as before
  api.setInstruction(spoken(p.bins, p.names));

  wrap.append(hintLine, row, binRow);
  el.append(wrap);

  // A save that already had everything sorted (it never should): finish it.
  if (progress.sorted.length === p.things.length) {
    done = true;
    timers.push(window.setTimeout(() => api.solved(), 250));
  }

  return {
    destroy() {
      if (drag?.ghost) drag.ghost.remove();
      drag = null;
      landNow();
      document.querySelectorAll('.sh-ghost').forEach((g) => g.remove());
      row.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      for (const t of timers) clearTimeout(t);
      el.replaceChildren();
    },
  };
}

// Seesaw's screen (D31): the seesaw on its props, then the guess buttons or the tray of blocks, then Go. Go takes the
// props away and the seesaw does what a real one would. A right answer celebrates. A wrong one shows what really
// happens, a gentle hint, then the props come back and nothing she did is lost.
//
// Blocks are dragged with pointer events (touch and mouse share one path). Let go anywhere over the seesaw and the
// block snaps to the nearest peg; let go anywhere else and it goes back to the tray.

import { ASK } from './levels.js';
import { TIPS, describe, tipOf } from './model.js';
import { SPOTS } from './solve.js';
import { ANGLE, BW, CX, PEG, THICK, W, beamSvg, frameSvg, layout, pieceAlone, tipIcon } from './draw.js';

/** @typedef {import('./model.js').Puzzle} Puzzle */
/** @typedef {import('./model.js').Tip} Tip */

/** The hints. "Goes down", not "heavier": a block far out pushes harder without being heavier. They name the side,
 * so they still make sense once the seesaw is level again (and after a reload). */
export const HINT = {
  left: 'Left side goes down. Try again.',
  right: 'Right side goes down. Try again.',
  level: 'It stays level. Try again.',
  drag: 'Drag it up to the seesaw.',
};

/** The guess buttons: a word under each picture, and what a screen reader says. */
export const GUESS = /** @type {Record<Tip, { word: string, label: string }>} */ ({
  left: { word: 'Left', label: 'Tips left' },
  level: { word: 'Level', label: 'Stays level' },
  right: { word: 'Right', label: 'Tips right' },
});

/** How long the props take to go and the seesaw to tip (CSS: 0.3 s + 0.8 s), and how long it stays tipped after a
 * wrong answer (ms). */
const TIP_MS = 1200;
const SHOW_MS = 1700;

/**
 * The hint after the seesaw did something she didn't want.
 * @param {Tip} tip  What it really did.
 * @returns {string}
 */
export function hintFor(tip) {
  return HINT[tip];
}

/**
 * The peg nearest to a point on the drawing (never the middle, where there's no peg).
 * @param {number} x  In the drawing's units.
 * @returns {number}  -3 to -1 or 1 to 3.
 */
export function pegNear(x) {
  const d = Math.round((x - CX) / PEG);
  if (d === 0) return x < CX ? -1 : 1;
  return Math.max(-3, Math.min(3, d));
}

/**
 * The saved state, checked against the puzzle. Anything that doesn't fit is dropped, never trusted.
 * @param {Puzzle} p
 * @param {unknown} saved
 * @returns {{ spots: number[], order: number[], tried: Tip[] }}
 */
export function restore(p, saved) {
  const s = /** @type {{ spots?: unknown, order?: unknown, tried?: unknown } | null} */ (saved);
  const spots = p.pieces.map((q) => (q.fixed ? q.at : 0));
  if (Array.isArray(s?.spots) && s.spots.length === p.pieces.length) {
    const ok = s.spots.every((v, i) => (p.pieces[i].fixed ? v === p.pieces[i].at : SPOTS.includes(v)));
    if (ok) s.spots.forEach((v, i) => { spots[i] = v; });
  }
  const placed = spots.flatMap((v, i) => (!p.pieces[i].fixed && v !== 0 ? [i] : []));
  /** @type {number[]} */
  let order = [];
  if (Array.isArray(s?.order)) order = s.order.filter((i, k, all) => placed.includes(i) && all.indexOf(i) === k);
  for (const i of placed) if (!order.includes(i)) order.push(i);
  /** @type {Tip[]} */
  const tried = [];
  if (p.kind === 'guess' && Array.isArray(s?.tried)) {
    for (const t of s.tried) if (TIPS.includes(t) && t !== p.answer && !tried.includes(t)) tried.push(t);
  }
  return { spots, order, tried };
}

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElementTagNameMap[K]}
 */
function make(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (el instanceof HTMLButtonElement) el.type = 'button';
  if (text !== undefined) el.textContent = text;
  return el;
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
  /** @type {number[]} */
  const timers = [];
  /** @param {() => void} fn @param {number} ms */
  const later = (fn, ms) => timers.push(window.setTimeout(fn, ms));

  const at = layout(p.pieces);
  const { spots, order, tried } = restore(p, api.state);
  const bag = p.pieces.find((q) => q.bag);
  const ask = p.kind === 'guess' ? ASK.guess : bag ? ASK.bag : ASK.level;
  /** @type {'ready' | 'moving' | 'done'} */
  let phase = 'ready';
  /** @type {Tip | null} */
  let picked = null;

  el.replaceChildren();
  const wrap = make('div', `ss ss-kind-${p.kind}`);
  wrap.style.setProperty('--ss-angle', `${ANGLE.toFixed(2)}deg`);

  // What happened, in big simple words. Its space is kept while it's empty, so nothing jumps.
  const hintLine = make('p', 'ss-hint');
  hintLine.setAttribute('aria-live', 'polite');
  /** @param {string} text */
  const say = (text) => {
    hintLine.textContent = text;
    api.setInstruction(text);
  };

  const stage = make('div', 'ss-stage');
  stage.setAttribute('role', 'img');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${at.height}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = `${frameSvg(at)}<g class="ss-beam" style="transform-origin: ${CX}px ${at.top + THICK}px"></g>`;
  const beam = /** @type {SVGGElement} */ (svg.querySelector('.ss-beam'));
  stage.append(svg);

  const drawBeam = () => {
    const reveal = phase === 'done' && Boolean(bag);
    beam.innerHTML = beamSvg(at, p.pieces, spots, order, reveal, p.kind === 'level');
    stage.setAttribute('aria-label', describe(p.pieces, spots, reveal));
  };

  const go = make('button', 'big-button ss-go', 'Go!');
  const save = () => api.saveState({ spots: spots.slice(), order: order.slice(), tried: tried.slice() });

  // ---------- "Which way?": three guess buttons ----------
  /** @type {Map<Tip, HTMLButtonElement>} */
  const guesses = new Map();
  const controls = make('div', p.kind === 'guess' ? 'ss-guesses' : 'ss-tray');
  controls.setAttribute('role', 'group');
  const updateGuesses = () => {
    for (const [tip, b] of guesses) {
      b.setAttribute('aria-pressed', String(tip === picked));
      b.classList.toggle('ss-tried', tried.includes(tip));
    }
    go.disabled = p.kind === 'guess' && picked === null;
  };
  if (p.kind === 'guess') {
    controls.setAttribute('aria-label', 'Which way?');
    for (const tip of TIPS) {
      const b = make('button', `big-button ss-guess ss-guess-${tip}`);
      b.dataset.tip = tip;
      b.setAttribute('aria-label', GUESS[tip].label);
      b.innerHTML = `${tipIcon(tip)}<span>${GUESS[tip].word}</span>`;
      b.addEventListener('click', () => {
        if (phase !== 'ready') return;
        picked = tip;
        updateGuesses();
      });
      guesses.set(tip, b);
      controls.append(b);
    }
  } else {
    controls.setAttribute('aria-label', 'Blocks');
  }

  // ---------- "Make it level": the tray ----------
  const drawTray = () => {
    if (p.kind === 'guess') return;
    controls.replaceChildren();
    p.pieces.forEach((q, i) => {
      if (q.fixed || spots[i] !== 0) return;
      const b = make('button', `big-button ss-tray-block ss-w${q.w}`);
      b.dataset.i = String(i);
      b.setAttribute('aria-label', `Block with ${q.w} dot${q.w > 1 ? 's' : ''}`);
      b.innerHTML = pieceAlone(q);
      controls.append(b);
    });
  };

  /** @param {number} i @param {number} d */
  const move = (i, d) => {
    spots[i] = d;
    const k = order.indexOf(i);
    if (k >= 0) order.splice(k, 1);
    if (d) order.push(i);
    drawBeam();
    drawTray();
    save();
  };

  // ---------- Dragging ----------
  /** @type {{ i: number, id: number, x0: number, y0: number, moved: boolean, fromTray: boolean,
   *   ghost: HTMLElement | null, source: Element } | null} */
  let drag = null;

  /**
   * Where a block let go here would land: a peg, or 0 (the tray).
   * @param {PointerEvent} e
   */
  const dropAt = (e) => {
    const m = beam.getScreenCTM();
    if (!m) return 0;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const over = pt.x > -PEG / 2 && pt.x < W + PEG / 2 && pt.y > -PEG && pt.y < at.top + THICK + PEG / 2;
    return over ? pegNear(pt.x) : 0;
  };

  /** @param {number} d */
  const showTarget = (d) => {
    for (const slot of svg.querySelectorAll('.ss-slot')) {
      slot.classList.toggle('ss-target', Number(/** @type {SVGElement} */ (slot).dataset.d) === d);
    }
  };

  const endDrag = () => {
    if (!drag) return;
    drag.ghost?.remove();
    drag.source.classList.remove('ss-lifted');
    showTarget(0);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    drag = null;
  };

  /** @param {PointerEvent} e */
  const placeGhost = (e) => {
    if (!drag?.ghost) return;
    const g = drag.ghost;
    // Just above the finger, so she can see it.
    g.style.left = `${e.clientX - g.offsetWidth / 2}px`;
    g.style.top = `${e.clientY - g.offsetHeight * 0.85}px`;
  };

  /** @param {PointerEvent} e */
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
    if (!drag.moved) {
      drag.moved = true;
      const ghost = make('div', 'ss-ghost');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.innerHTML = pieceAlone(p.pieces[drag.i]);
      // The size it will be on the seesaw.
      const scale = svg.getScreenCTM()?.a ?? 1;
      ghost.style.width = `${(BW + 14) * scale}px`;
      document.body.append(ghost);
      drag.ghost = ghost;
      drag.source.classList.add('ss-lifted');
    }
    e.preventDefault();
    placeGhost(e);
    showTarget(dropAt(e));
  };

  /** @param {PointerEvent} e */
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, moved, fromTray } = drag;
    const d = moved ? dropAt(e) : null;
    endDrag();
    if (phase !== 'ready') return; // Go was pressed mid-drag: the seesaw shows what was on it then
    if (d === null) {
      if (fromTray) say(HINT.drag); // a tap: show her what to do
      return;
    }
    if (d !== spots[i]) move(i, d);
  };

  const onCancel = () => endDrag();

  /** @param {PointerEvent} e */
  const onDown = (e) => {
    if (phase !== 'ready' || p.kind === 'guess' || e.button > 0) return;
    // One block at a time: a new touch replaces any drag still going (its block goes back where it was). So a drag
    // whose finger-up got lost never leaves the blocks stuck.
    endDrag();
    const source = /** @type {Element | null} */ (e.target instanceof Element ? e.target.closest('[data-i]') : null);
    if (!source || !wrap.contains(source)) return;
    const i = Number(/** @type {HTMLElement} */ (source).dataset.i);
    if (!p.pieces[i] || p.pieces[i].fixed) return;
    e.preventDefault();
    drag = { i, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false,
      fromTray: source.classList.contains('ss-tray-block'), ghost: null, source };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
  };
  wrap.addEventListener('pointerdown', onDown);

  // ---------- Go ----------
  const release = () => {
    if (phase !== 'ready' || (p.kind === 'guess' && !picked)) return;
    phase = 'moving';
    go.disabled = true;
    endDrag(); // a block still held by another finger goes back where it was: what's on the seesaw is what tips
    const tip = tipOf(p.pieces, spots);
    wrap.dataset.tip = tip;
    wrap.classList.add('ss-free');
    later(() => {
      const right = p.kind === 'guess' ? tip === picked : tip === 'level';
      if (right) {
        phase = 'done';
        wrap.classList.add('ss-done');
        if (bag) {
          drawBeam(); // the bag shows its weight
          say(`The bag weighs ${bag.w}!`);
        } else {
          hintLine.textContent = p.kind === 'guess' ? 'Yes!' : 'Level!';
        }
        const sparkle = make('span', 'ss-sparkle', '✨');
        sparkle.setAttribute('aria-hidden', 'true');
        stage.append(sparkle);
        later(() => api.solved(), reduced ? 250 : bag ? 1800 : 1100);
        return;
      }
      if (picked && !tried.includes(picked)) {
        tried.push(picked);
        save();
      }
      say(hintFor(tip));
      // Then the props come back, and she tries again. Her blocks stay where they are.
      later(() => {
        wrap.classList.remove('ss-free');
        delete wrap.dataset.tip;
        phase = 'ready';
        picked = null;
        updateGuesses();
      }, reduced ? 300 : SHOW_MS);
    }, reduced ? 50 : TIP_MS);
  };
  go.addEventListener('click', release);

  drawBeam();
  drawTray();
  updateGuesses();
  if (tried.length && p.answer) say(hintFor(p.answer)); // after a reload, the same hint as before
  else api.setInstruction(ask);

  wrap.append(hintLine, stage, controls, go);
  el.append(wrap);

  return {
    destroy() {
      endDrag();
      wrap.removeEventListener('pointerdown', onDown);
      for (const t of timers) clearTimeout(t);
      el.replaceChildren();
    },
  };
}

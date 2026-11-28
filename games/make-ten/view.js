// Make 10's screen: the ten-frame and/or the sum, then the answer boxes or the 0 to 10 pad. A right answer fills the
// empty spaces and the missing number; a wrong one shows in the slot, wiggles, clears, and gives a gentle hint.
// On desktop the real keyboard works too: type the number, press Enter. Backspace clears.

import { ask } from './levels.js';
import { sumParts } from './solve.js';

/** @typedef {import('./generate.js').Puzzle} Puzzle */

/** The pad's keys in order: like the frame, 1 to 5 over 6 to 10, then 0 (the CSS grid places it). */
export const PAD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0];

/** How long a wrong number stays in the slot before it clears (ms). */
const WRONG_SHOWS = 900;

/**
 * The hint after a wrong answer: count the spaces when they're on screen, otherwise ask again.
 * @param {Puzzle} p
 * @returns {string}
 */
export function hintFor(p) {
  return p.show === 'sum' ? `Try again. ${ask(p.total)}` : 'Count the empty spaces.';
}

/**
 * Restore the saved wrong answers, keeping only ones that still make sense for this puzzle.
 * @param {Puzzle} p
 * @param {unknown} saved
 * @returns {number[]}
 */
export function restoreWrong(p, saved) {
  const list = /** @type {{ wrong?: unknown } | null} */ (saved)?.wrong;
  if (!Array.isArray(list)) return [];
  /** @type {number[]} */
  const out = [];
  for (const n of list) {
    if (!Number.isInteger(n) || n < 0 || n > 10 || n === p.answer || out.includes(n)) continue;
    if (p.choices && !p.choices.includes(n)) continue;
    out.push(n);
  }
  return out;
}

/**
 * The ten-frame as SVG: 2 rows of 5, only the spaces this total uses. A fixed string built from the puzzle's own
 * values.
 * @param {Puzzle} p
 * @returns {string}
 */
export function frameSvg(p) {
  const cells = p.cells.map((has, i) => {
    const x = 10 + (i % 5) * 100;
    const y = 10 + Math.floor(i / 5) * 100;
    const dot = has ? `<circle class="mt-dot" cx="${x + 50}" cy="${y + 50}" r="36"/>` : '';
    return `<g class="mt-cell" data-i="${i}"><rect x="${x}" y="${y}" width="100" height="100"/>${dot}</g>`;
  });
  const height = p.total <= 5 ? 120 : 220; // make 5: one row
  return `<svg viewBox="0 0 520 ${height}" aria-hidden="true" focusable="false">${cells.join('')}</svg>`;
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
  /** @type {number | undefined} */
  let clearing;
  let done = false;
  let typed = '';
  const wrong = restoreWrong(p, api.state);

  el.replaceChildren();
  const wrap = make('div', `mt mt-show-${p.show}${p.choices ? ' mt-has-boxes' : ''}`);

  // What went wrong, in big simple words. Its space is kept while it's empty, so nothing jumps.
  const hintLine = make('p', 'mt-hint');
  hintLine.setAttribute('aria-live', 'polite');
  const showHint = () => {
    const hint = hintFor(p);
    hintLine.textContent = hint;
    api.setInstruction(hint);
  };

  const board = make('div', 'mt-board');

  /** @type {HTMLElement | null} */
  let frame = null;
  if (p.show !== 'sum') {
    frame = make('div', p.total <= 5 ? 'mt-frame mt-one-row' : 'mt-frame');
    frame.setAttribute('role', 'img');
    // Only the dots: how many are empty is the answer, so a screen reader doesn't say it first.
    frame.setAttribute('aria-label', `Ten-frame: ${p.given} dots`);
    frame.innerHTML = frameSvg(p);
    board.append(frame);
  }

  // The sum, or on dots-only levels just the box the answer goes in.
  const sum = make('div', 'mt-sum');
  const slot = make('span', 'mt-slot', '?');
  if (p.show === 'dots') {
    sum.append(slot);
  } else {
    for (const part of sumParts(p)) {
      if (part === null) sum.append(slot);
      else sum.append(make('span', typeof part === 'number' ? 'mt-num' : 'mt-sign', String(part)));
    }
  }
  board.append(sum);

  /** @param {string} text @param {string} [state] */
  const showInSlot = (text, state) => {
    slot.textContent = text;
    slot.className = 'mt-slot';
    if (!state) return;
    void slot.offsetWidth; // restart the wiggle when a second wrong number comes quickly
    slot.className = `mt-slot ${state}`;
  };

  /** @type {Map<number, HTMLButtonElement>} */
  const buttons = new Map();
  const answers = make('div', p.choices ? 'mt-choices' : 'mt-pad');
  answers.setAttribute('role', 'group');
  answers.setAttribute('aria-label', p.choices ? 'Choices' : 'Numbers');

  /** @param {number} n */
  const answer = (n) => {
    if (done) return;
    typed = '';
    clearTimeout(clearing);
    const button = buttons.get(n);
    if (n === p.answer) {
      done = true;
      showInSlot(String(n), 'mt-right');
      button?.classList.add('mt-picked');
      wrap.classList.add('mt-done');
      hintLine.textContent = '';
      // The empty spaces fill up with counters of another colour.
      for (const g of frame?.querySelectorAll('.mt-cell') ?? []) {
        if (g.querySelector('.mt-dot')) continue;
        const r = /** @type {SVGRectElement} */ (g.querySelector('rect'));
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('class', 'mt-dot mt-new');
        dot.setAttribute('cx', String(Number(r.getAttribute('x')) + 50));
        dot.setAttribute('cy', String(Number(r.getAttribute('y')) + 50));
        dot.setAttribute('r', '36');
        g.append(dot);
      }
      frame?.setAttribute('aria-label', `Ten-frame: ${p.total} dots, full`);
      timers.push(window.setTimeout(() => api.solved(), reduced ? 250 : 1100));
      return;
    }
    if (!wrong.includes(n)) wrong.push(n);
    api.saveState({ wrong: wrong.slice() });
    button?.classList.add('mt-tried');
    if (button && !reduced) {
      button.classList.remove('wiggle');
      void button.offsetWidth; // restart the animation
      button.classList.add('wiggle');
    }
    showInSlot(String(n), reduced ? 'mt-wrong' : 'mt-wrong wiggle');
    clearing = window.setTimeout(() => showInSlot('?'), WRONG_SHOWS);
    timers.push(clearing);
    showHint();
  };

  /** @param {number} n */
  const addButton = (n) => {
    const button = make('button', `big-button ${p.choices ? 'mt-choice' : 'mt-key'}`, String(n));
    button.dataset.n = String(n);
    if (wrong.includes(n)) button.classList.add('mt-tried');
    button.addEventListener('click', () => answer(n));
    buttons.set(n, button);
    return button;
  };

  if (p.choices) {
    for (const n of p.choices) answers.append(addButton(n));
  } else {
    for (const n of PAD) answers.append(addButton(n));
  }

  // The real keyboard: digits show in the slot, Enter answers, Backspace clears.
  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (done || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      // "1" then "0" is 10. Anything else starts again with the new digit (no "05").
      typed = typed && typed !== '0' && Number(typed + e.key) <= 10 ? typed + e.key : e.key;
      clearTimeout(clearing);
      showInSlot(typed, 'mt-typing');
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (!typed) return;
      e.preventDefault();
      typed = '';
      showInSlot('?');
    } else if (e.key === 'Enter' && typed) {
      e.preventDefault(); // not also a click on a focused button
      const n = Number(typed);
      if (p.choices && !p.choices.includes(n)) {
        typed = '';
        showInSlot('?'); // not one of the boxes: try a box
        return;
      }
      answer(n);
    }
  };
  document.addEventListener('keydown', onKey);

  if (wrong.length) showHint(); // after a reload, the same hint as before
  else api.setInstruction(ask(p.total)); // the puzzle's own total

  wrap.append(hintLine, board, answers);
  el.append(wrap);

  return {
    destroy() {
      document.removeEventListener('keydown', onKey);
      for (const t of timers) clearTimeout(t);
      el.replaceChildren();
    },
  };
}

// Frog Hops' screen: the number line with the frog and its hops, the sum under it with a `?`, then the 0 to 20 pad.
// A right answer fills the `?`, and the frog hops along its arcs to the landing. A wrong one shows in the slot,
// wiggles, clears, and gives a gentle hint. On desktop the real keyboard works too: type the number, press Enter.
// Backspace clears.

import { ask } from './levels.js';
import { PAD_MAX, arcs, sumParts } from './solve.js';

/** @typedef {import('./generate.js').Puzzle} Puzzle */

/** The pad's keys, 0 to 20. The CSS places them: 0 to 20 in rows of 7, or 1 to 20 in rows of 5 with 0 under them. */
export const PAD = Array.from({ length: PAD_MAX + 1 }, (_, n) => n);

/** How long a wrong number stays in the slot before it clears (ms). */
const WRONG_SHOWS = 900;

/** How long each small hop, and the big jump, take when she gets it right (ms). */
const HOP_MS = 380;
const JUMP_MS = 800;

/**
 * The hint after a wrong answer: count the hops when there are small ones, otherwise count along the line.
 * @param {Pick<Puzzle, 'look'>} p
 * @returns {string}
 */
export function hintFor(p) {
  return p.look === 'hops' ? 'Try again. Count the hops.' : 'Try again. Count along the line.';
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
    if (!Number.isInteger(n) || n < 0 || n > PAD_MAX || n === p.answer || out.includes(n)) continue;
    out.push(n);
  }
  return out;
}

/**
 * The part of the line a narrow sideways screen shows: the start and the landing with 1 to spare each side (inside 0 to
 * the top), and at least 3 apart, so small hops never squash together. Wider screens show the whole line.
 * @param {Pick<Puzzle, 'top' | 'start' | 'landing'>} p
 * @returns {[number, number]}
 */
export function zoomOf(p) {
  let lo = Math.max(0, Math.min(p.start, p.landing) - 1);
  let hi = Math.min(p.top, Math.max(p.start, p.landing) + 1);
  while (hi - lo < 3) {
    if (lo > 0) lo--;
    if (hi - lo < 3 && hi < p.top) hi++;
  }
  return [lo, hi];
}

/**
 * The arcs as SVG paths, in a box `(hi - lo) * 10` wide and 100 tall that stretches over the line from `lo` to `hi`.
 * Small hops are low arcs, the big jump is a tall one. A fixed string built from the puzzle's own numbers.
 * @param {Puzzle} p
 * @param {[number, number]} [range]  The part of the line shown (the whole line by default).
 * @returns {string}
 */
export function arcsSvg(p, [lo, hi] = [0, p.top]) {
  const peak = p.look === 'hops' ? 25 : 8; // how high each arc goes (0 is the top of the box)
  const paths = arcs(p).map(([from, to]) => {
    const [x1, x2] = [(from - lo) * 10, (to - lo) * 10];
    // A quadratic curve peaks halfway to its control point, so the control point sits twice as high.
    return `<path d="M ${x1} 100 Q ${(x1 + x2) / 2} ${2 * peak - 100} ${x2} 100"/>`;
  });
  return `<svg class="fh-arcs" viewBox="0 0 ${(hi - lo) * 10} 100" preserveAspectRatio="none" aria-hidden="true"`
    + ` focusable="false">${paths.join('')}</svg>`;
}

/**
 * What a screen reader hears for the line: never the missing number.
 * @param {Puzzle} p
 * @returns {string}
 */
export function lineLabel(p) {
  const way = p.dir === '+' ? 'forward' : 'back';
  return `Number line from 0 to ${p.top}. The frog hops ${way}.`;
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
 * One drawing of the line from `lo` to `hi`: ticks for every number (a longer one every 5), labels only for the numbers
 * she's given, the arcs and the frog.
 * @param {Puzzle} p
 * @param {[number, number]} range
 * @param {string} className
 */
function drawTrack(p, range, className) {
  const [lo, hi] = range;
  /** @param {HTMLElement} el @param {number} n */
  const at = (el, n) => el.style.setProperty('--x', String(((n - lo) / (hi - lo)) * 100));
  const track = make('div', `fh-track ${className}`);
  track.innerHTML = arcsSvg(p, range);
  track.append(make('div', 'fh-axis'));
  for (let n = lo; n <= hi; n++) {
    const tick = make('span', n % 5 === 0 ? 'fh-tick fh-tick-5' : 'fh-tick');
    at(tick, n);
    track.append(tick);
  }
  /** @param {'start' | 'landing'} part */
  const label = (part) => {
    const known = p.missing !== part;
    const tag = make('span', `fh-label fh-label-${part}${known ? '' : ' fh-unknown'}`, known ? String(p[part]) : '?');
    at(tag, p[part]);
    track.append(tag);
    return tag;
  };
  const labels = { start: label('start'), landing: label('landing'), hop: /** @type {HTMLElement | null} */ (null) };
  if (p.look === 'jump') {
    const missing = p.missing === 'hop';
    labels.hop = make('span', `fh-hop-label${missing ? ' fh-unknown' : ''}`, missing ? '?' : signed(p, p.hop));
    at(labels.hop, (p.start + p.landing) / 2);
    track.append(labels.hop);
  }
  const frog = make('span', 'fh-frog');
  const face = make('span', 'fh-frog-face', '🐸');
  frog.append(face);
  at(frog, p.start);
  track.append(frog);
  return { track, labels, frog, face, at };
}

/**
 * A hop with its sign, as on the big jump: "+4" or "−4".
 * @param {Pick<Puzzle, 'dir'>} p
 * @param {number} n
 * @returns {string}
 */
function signed(p, n) {
  return `${p.dir === '+' ? '+' : '−'}${n}`;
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
  const wrap = make('div', `fh fh-${p.look} fh-top-${p.top} fh-${p.dir === '+' ? 'forward' : 'back'}`);

  // What went wrong, in big simple words. Its space is kept while it's empty, so nothing jumps.
  const hintLine = make('p', 'fh-hint');
  hintLine.setAttribute('aria-live', 'polite');
  // The hint shows on screen only: 🔊 keeps reading the question, so she can hear it again after a mistake.
  const showHint = () => {
    hintLine.textContent = hintFor(p);
  };

  const board = make('div', 'fh-board');

  // The number line: the whole line, and a closer look for narrow sideways screens (the CSS shows one of them).
  const line = make('div', 'fh-line');
  line.setAttribute('role', 'img');
  line.setAttribute('aria-label', lineLabel(p));
  const tracks = [drawTrack(p, [0, p.top], 'fh-whole'), drawTrack(p, zoomOf(p), 'fh-zoom')];
  line.append(...tracks.map((t) => t.track));
  board.append(line);

  // The sum, with the slot where the answer goes.
  const sum = make('div', 'fh-sum');
  const slot = make('span', 'fh-slot', '?');
  for (const part of sumParts(p)) {
    if (part === null) sum.append(slot);
    else sum.append(make('span', typeof part === 'number' ? 'fh-num' : 'fh-sign', String(part)));
  }
  board.append(sum);

  /** @param {string} text @param {string} [state] */
  const showInSlot = (text, state) => {
    slot.textContent = text;
    slot.className = 'fh-slot';
    if (!state) return;
    void slot.offsetWidth; // restart the wiggle when a second wrong number comes quickly
    slot.className = `fh-slot ${state}`;
  };

  // The frog hops along its arcs, one at a time, then the puzzle is solved.
  const hopAlong = () => {
    const steps = arcs(p);
    const each = reduced ? 0 : p.look === 'hops' ? HOP_MS : JUMP_MS;
    steps.forEach(([, to], i) => {
      timers.push(window.setTimeout(() => {
        for (const t of tracks) {
          t.frog.style.setProperty('--fh-hop-ms', `${each}ms`);
          t.at(t.frog, to);
          if (reduced) continue;
          t.face.classList.remove('fh-jumping');
          void t.face.offsetWidth; // restart the hop
          t.face.classList.add('fh-jumping');
        }
      }, i * each));
    });
    timers.push(window.setTimeout(() => api.solved(), reduced ? 250 : steps.length * each + 500));
  };

  /** @type {Map<number, HTMLButtonElement>} */
  const buttons = new Map();
  const pad = make('div', 'fh-pad');
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Numbers');

  /** @param {number} n */
  const answer = (n) => {
    if (done) return;
    typed = '';
    clearTimeout(clearing);
    const button = buttons.get(n);
    if (n === p.answer) {
      done = true;
      showInSlot(String(n), 'fh-right');
      button?.classList.add('fh-picked');
      wrap.classList.add('fh-done');
      hintLine.textContent = '';
      // The `?` on the line becomes the number too.
      for (const t of tracks) {
        const filled = t.labels[p.missing];
        if (!filled) continue;
        filled.textContent = p.missing === 'hop' ? signed(p, n) : String(n);
        filled.classList.remove('fh-unknown');
        filled.classList.add('fh-found');
      }
      hopAlong();
      return;
    }
    if (!wrong.includes(n)) wrong.push(n);
    api.saveState({ wrong: wrong.slice() });
    button?.classList.add('fh-tried');
    if (button && !reduced) {
      button.classList.remove('wiggle');
      void button.offsetWidth; // restart the animation
      button.classList.add('wiggle');
    }
    showInSlot(String(n), reduced ? 'fh-wrong' : 'fh-wrong wiggle');
    clearing = window.setTimeout(() => showInSlot('?'), WRONG_SHOWS);
    timers.push(clearing);
    showHint();
  };

  for (const n of PAD) {
    const button = make('button', 'big-button fh-key', String(n));
    button.dataset.n = String(n);
    if (wrong.includes(n)) button.classList.add('fh-tried');
    button.addEventListener('click', () => answer(n));
    buttons.set(n, button);
    pad.append(button);
  }

  // The real keyboard: digits show in the slot, Enter answers, Backspace clears.
  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (done || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      typed = nextTyped(typed, e.key);
      clearTimeout(clearing);
      showInSlot(typed, 'fh-typing');
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (!typed) return;
      e.preventDefault();
      typed = '';
      showInSlot('?');
    } else if (e.key === 'Enter' && typed) {
      e.preventDefault(); // not also a click on a focused button
      answer(Number(typed));
    }
  };
  document.addEventListener('keydown', onKey);

  if (wrong.length) showHint(); // after a reload, the same hint as before
  api.setInstruction(ask(p.missing, p.look));

  wrap.append(hintLine, board, pad);
  el.append(wrap);

  return {
    destroy() {
      document.removeEventListener('keydown', onKey);
      for (const t of timers) clearTimeout(t);
      el.replaceChildren();
    },
  };
}

/**
 * What the slot shows after another digit is typed: "1" then "2" is 12, and "2" then "0" is 20. Anything past 20,
 * or after a 0, starts again with the new digit (no "05", no "25").
 * @param {string} typed
 * @param {string} digit
 * @returns {string}
 */
export function nextTyped(typed, digit) {
  return typed && typed !== '0' && Number(typed + digit) <= PAD_MAX ? typed + digit : digit;
}

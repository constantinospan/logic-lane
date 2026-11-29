// Word Cards' screen (D29). First the timer choice and Start; then one card at a time: the word, a button that turns
// the card over to show its picture, and ← Previous / Next →. No scores, no cheer. An optional timer bar runs down
// on each card and then just waits.

import { WORDS, pictureId } from './words.js';
import { TIMERS, orderFor, restoreState } from './deck.js';

/** @typedef {import('./deck.js').Deck} Deck */
/** @typedef {import('./deck.js').CardState} CardState */

export const SAY = {
  setup: 'Pick a timer. Then tap Start.',
  done: 'All done! Tap Play again.',
};

const PICTURES = new URL('./pictures.svg', import.meta.url).href;
const SVG_NS = 'http://www.w3.org/2000/svg';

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
  if (text !== undefined) el.textContent = text;
  if (el instanceof HTMLButtonElement) el.type = 'button';
  return el;
}

/**
 * Draw Word Cards into `el`.
 * @param {HTMLElement} el
 * @param {Deck} deck
 * @param {import('../../js/core/games.js').PlayApi} api
 * @returns {import('../../js/core/games.js').Mounted}
 */
export function mountView(el, deck, api) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  /** @type {number | undefined} */
  let timeUpTimer;
  const root = make('div', 'wc');
  el.replaceChildren(root);

  const saved = restoreState(api.state);
  if (saved) showCards(saved);
  else showSetup();

  function showSetup() {
    api.setInstruction(SAY.setup);
    /** @type {CardState['timer']} */
    let timer = 0;
    const title = make('h2', 'wc-setup-title', '⏱️ Timer');
    const group = make('div', 'wc-timers');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Timer');
    const buttons = TIMERS.map((t) => {
      const b = make('button', 'wc-timer-choice', t === 0 ? 'Off' : String(t));
      if (t !== 0) b.setAttribute('aria-label', `${t} seconds`);
      b.addEventListener('click', () => {
        timer = t;
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === b));
      });
      b.setAttribute('aria-pressed', String(t === timer));
      return b;
    });
    group.append(...buttons);
    const start = make('button', 'big-button wc-start');
    start.append(make('span', 'choice-icon', '▶️'), make('span', '', 'Start'));
    start.addEventListener('click', () => showCards({ timer, i: 0, round: 0 }));
    const box = make('div', 'wc-setup');
    box.append(title, group, start);
    root.replaceChildren(box);
  }

  /** @param {CardState} first */
  function showCards(first) {
    let state = first;
    let order = orderFor(deck, state.round);

    const prev = make('button', 'wc-nav wc-prev', '← Previous');
    prev.setAttribute('aria-label', 'Previous');
    const next = make('button', 'wc-nav wc-next', 'Next →');
    next.setAttribute('aria-label', 'Next');

    const card = make('div', 'wc-card');
    const inner = make('div', 'wc-inner');
    const front = make('div', 'wc-face wc-front');
    const word = make('span', 'wc-word');
    front.append(word);
    const back = make('div', 'wc-face wc-back');
    const pic = document.createElementNS(SVG_NS, 'svg');
    pic.setAttribute('class', 'wc-pic');
    pic.setAttribute('viewBox', '0 0 36 36');
    pic.setAttribute('role', 'img');
    const use = document.createElementNS(SVG_NS, 'use');
    pic.append(use);
    const smallWord = make('span', 'wc-word-small');
    back.append(pic, smallWord);
    inner.append(front, back);
    const flip = make('button', 'icon-button wc-flip');
    const bar = make('div', 'wc-bar');
    const barFill = make('div', 'wc-bar-fill');
    bar.append(barFill);
    bar.hidden = state.timer === 0;
    const timeUp = make('span', 'wc-time-up', 'Time!');
    card.append(bar, inner, flip, timeUp);

    const done = make('div', 'wc-done');
    const doneText = make('p', 'wc-done-text', 'All done!');
    const again = make('button', 'big-button wc-again');
    again.append(make('span', 'choice-icon', '🔀'), make('span', '', 'Play again'));
    done.append(doneText, again);

    const play = make('div', 'wc-play');
    play.append(prev, card, done, next);
    root.replaceChildren(play);

    /**
     * @param {boolean} on
     * @param {boolean} [instant]  Turn without the animation, so a new card's picture never shows while it turns back.
     */
    const setFlipped = (on, instant = false) => {
      if (instant && card.classList.contains('wc-flipped') !== on) {
        card.classList.add('wc-no-motion');
        card.classList.toggle('wc-flipped', on);
        void card.offsetWidth;
        card.classList.toggle('wc-no-motion', reduced);
      }
      card.classList.toggle('wc-flipped', on);
      flip.textContent = on ? '🔤' : '🖼️';
      flip.setAttribute('aria-label', on ? 'Show the word' : 'Show the picture');
      front.setAttribute('aria-hidden', String(on));
      back.setAttribute('aria-hidden', String(!on));
    };

    const startTimer = () => {
      clearTimeout(timeUpTimer);
      card.classList.remove('wc-time-is-up');
      if (state.timer === 0) return;
      // Restart the bar: jump back to full with no animation, then run down over the timer's length.
      barFill.style.transition = 'none';
      barFill.style.transform = 'scaleX(1)';
      void barFill.offsetWidth;
      barFill.style.transition = reduced
        ? `transform ${state.timer}s steps(${state.timer})`
        : `transform ${state.timer}s linear`;
      barFill.style.transform = 'scaleX(0)';
      timeUpTimer = window.setTimeout(() => card.classList.add('wc-time-is-up'), state.timer * 1000);
    };

    const render = () => {
      const atEnd = state.i >= order.length;
      card.hidden = atEnd;
      done.hidden = !atEnd;
      next.hidden = atEnd;
      prev.disabled = state.i === 0;
      setFlipped(false, true);
      if (atEnd) {
        clearTimeout(timeUpTimer);
        api.setInstruction(SAY.done);
        return;
      }
      const [text] = WORDS[order[state.i]];
      word.textContent = text;
      smallWord.textContent = text;
      pic.setAttribute('aria-label', text);
      use.setAttribute('href', `${PICTURES}#${pictureId(text)}`);
      api.setInstruction(text);
      startTimer();
    };

    /** @param {CardState} to */
    const go = (to) => {
      state = to;
      api.saveState(state);
      render();
    };

    prev.addEventListener('click', () => {
      if (state.i > 0) go({ ...state, i: state.i - 1 });
    });
    next.addEventListener('click', () => {
      if (state.i < order.length) go({ ...state, i: state.i + 1 });
    });
    flip.addEventListener('click', () => setFlipped(!card.classList.contains('wc-flipped')));
    again.addEventListener('click', () => {
      order = orderFor(deck, state.round + 1);
      go({ ...state, i: 0, round: state.round + 1 });
    });

    card.classList.toggle('wc-no-motion', reduced);
    api.saveState(state);
    render();
  }

  return {
    destroy() {
      clearTimeout(timeUpTimer);
    },
  };
}

// Runs a game: rebuilds the puzzle from the saved seed, mounts it, saves progress, celebrates, moves on.

import { h } from './dom.js';
import { createTopBar } from './topbar.js';
import { celebrate } from './celebrate.js';
import { createRng, newSeed } from '../core/rng.js';
import { nextPosition } from '../core/ladder.js';
import { stopSpeaking } from '../core/speech.js';

/**
 * @param {HTMLElement} root
 * @param {import('../core/games.js').Game} game
 * @param {import('../core/storage.js').ResumeRecord} startRecord  A fresh save for this game.
 * @param {import('../core/storage.js').Store} store
 * @param {{ saveOnceStarted?: boolean }} [options]  saveOnceStarted: save nothing until the game first calls
 *   saveState, so opening a game without levels keeps another game's save until she really starts (owner, 2026-11-29).
 * @returns {() => void} cleanup
 */
export function renderPlay(root, game, startRecord, store, options = {}) {
  let record = { ...startRecord, active: true };
  let started = !options.saveOnceStarted;
  /** @type {import('../core/games.js').Mounted | null} */
  let mounted = null;
  /** @type {(() => void) | null} */
  let cancelCelebration = null;

  const bar = createTopBar({
    onHome: () => {
      if (started) store.save({ ...record, active: false }); // keep it for "Continue", but don't auto-resume on startup
      location.hash = '#/';
    },
  });
  const area = h('main', { className: 'screen play' });
  root.replaceChildren(bar.el, area);

  const save = () => {
    if (started) store.save(record);
  };

  const showPuzzle = () => {
    mounted?.destroy();
    const puzzle = game.createPuzzle(record.level, createRng(record.seed, record.level));
    const ladder = game.ladder;
    bar.setLevel(
      ladder
        ? { level: record.level, n: record.n % ladder.puzzlesPerLevel, perLevel: ladder.puzzlesPerLevel, seed: record.seed }
        : null, // no levels (D29): no level indicator
    );
    bar.setInstruction(game.instruction(record.level));
    let solvedOnce = false;
    mounted = game.mount(area, puzzle, {
      state: record.state,
      saveState: (state) => {
        if (solvedOnce) return; // record already points at the next puzzle
        started = true;
        record = { ...record, state };
        save();
      },
      setInstruction: (text) => bar.setInstruction(text),
      solved: () => {
        if (solvedOnce) return;
        solvedOnce = true;
        // Save the next puzzle first, so a refresh during the celebration doesn't replay this one.
        const position = ladder ? nextPosition(ladder, record) : { level: 1, n: record.n + 1 };
        record = { ...record, ...position, seed: newSeed(), state: null };
        save();
        cancelCelebration = celebrate(root, () => {
          cancelCelebration = null;
          showPuzzle();
        });
      },
    });
    save();
  };

  // Save when the app is hidden or closed, so the 3-hour window counts from the last time she played.
  const onHide = () => {
    if (document.visibilityState === 'hidden') save();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', save);

  showPuzzle();

  return () => {
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', save);
    cancelCelebration?.();
    mounted?.destroy();
    bar.destroy();
    stopSpeaking();
  };
}

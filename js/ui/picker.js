// Difficulty picker, shown before every game (D14). If there's a fresh save for this game, a big
// "Continue" button comes first. A game without levels (D29) skips it, or shows Continue and New game.

import { h } from './dom.js';
import { createTopBar } from './topbar.js';
import { startLevel } from '../core/ladder.js';
import { newSeed } from '../core/rng.js';
import { versionOf } from '../core/games.js';

/** @type {{ id: import('../core/ladder.js').Difficulty, icon: string, word: string }[]} */
const CHOICES = [
  { id: 'easy', icon: '🐣', word: 'Easy' },
  { id: 'medium', icon: '🐥', word: 'Medium' },
  { id: 'hard', icon: '🦅', word: 'Hard' },
];

/**
 * @param {HTMLElement} root
 * @param {import('../core/games.js').Game} game
 * @param {import('../core/storage.js').Store} store
 * @returns {() => void} cleanup
 */
export function renderPicker(root, game, store) {
  const ladder = game.ladder;
  const saved = store.load(versionOf);
  // A game without levels that never got past its own start screen (state still null) has nothing to continue.
  const resumable = saved !== null && saved.gameId === game.id && (Boolean(ladder) || saved.state !== null);

  /** @param {number} level */
  const begin = (level) => {
    store.save({ gameId: game.id, gameVersion: game.version, level, n: 0, seed: newSeed(), state: null, active: true });
  };

  // A game without levels (D29) has nothing to pick: straight in, unless there's a game to continue. Like starting
  // any game, this replaces another game's save (D7: one resume slot).
  if (!ladder && !resumable) {
    begin(1);
    location.replace(`#/play/${game.id}`);
    return () => {};
  }

  const bar = createTopBar({ onHome: () => (location.hash = '#/') });
  bar.setLevel(null);
  bar.setInstruction(ladder ? 'Pick easy, medium or hard.' : 'Continue, or start a new game.');

  const buttons = h('div', { className: 'choices' });

  if (saved && resumable) {
    const resume = h('button', { className: 'big-button choice choice-continue' }, [
      h('span', { className: 'choice-icon', text: '▶️' }),
      h('span', { text: 'Continue' }),
    ]);
    resume.addEventListener('click', () => {
      store.save({ ...saved, active: true });
      location.hash = `#/play/${game.id}`;
    });
    buttons.append(resume);
  }

  const choices = ladder
    ? CHOICES.map((c) => ({ ...c, level: startLevel(ladder, c.id) }))
    : [{ id: 'new', icon: '🔀', word: 'New game', level: 1 }];
  for (const choice of choices) {
    const button = h('button', { className: `big-button choice choice-${choice.id}` }, [
      h('span', { className: 'choice-icon', text: choice.icon }),
      h('span', { text: choice.word }),
    ]);
    button.addEventListener('click', () => {
      begin(choice.level);
      location.hash = `#/play/${game.id}`;
    });
    buttons.append(button);
  }

  const heading = h('h1', { className: 'picker-title' }, [
    h('span', { className: 'picker-icon', text: game.icon }),
    h('span', { text: game.title }),
  ]);

  root.replaceChildren(bar.el, h('main', { className: 'screen picker' }, [heading, buttons]));
  return () => bar.destroy();
}

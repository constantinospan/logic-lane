// Word Cards (D13, D29): one player reads the word on the card and describes it, the others guess. No forbidden words,
// no scores. A button turns the card over to show a picture, for words that are hard to describe. One shuffled deck
// of the whole word list, no levels (an exception to D12's solver and D14's ladder).

import { createDeck } from './deck.js';
import { SAY, mountView } from './view.js';

/** @type {import('../../js/core/games.js').Game} */
const wordCards = {
  id: 'word-cards',
  title: 'Word Cards',
  icon: '🃏',
  version: 1,
  instruction: () => SAY.setup,
  createPuzzle: (_level, rng) => createDeck(rng),
  mount: (el, deck, api) => mountView(el, deck, api),
};

export default wordCards;

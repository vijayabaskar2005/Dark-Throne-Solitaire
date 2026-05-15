/**
 * deal.js — Deals the initial tableau from a shuffled deck.
 * Saves a deep copy of the deck so Restart can replay the same shuffle.
 */

import { gameState } from "./state.js";

export function dealCards(deck) {
  // Save a copy for Restart (same puzzle, fresh attempt)
  gameState.savedDeck = deck.map(c => ({ ...c }));

  // All cards start in stock; pop from the end to fill columns
  gameState.stock = [...deck];

  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = gameState.stock.pop();
      card.faceUp = (row === col); // only top card of each column starts face-up
      gameState.tableau[col].push(card);
    }
  }
}

/** Re-deal using the saved deck (for Restart button). */
export function redealSavedDeck() {
  if (gameState.savedDeck.length === 0) return false;
  // Deep-copy saved deck to avoid mutating it
  const deck = gameState.savedDeck.map(c => ({ ...c, faceUp: false }));
  dealCards(deck);
  return true;
}

/**
 * deck.js — Deck creation and shuffling.
 * Pure data, no DOM, no state side-effects.
 */

const SUITS  = ["♠", "♥", "♦", "♣"];
const VALUES = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];

/** Numeric rank map: A=1 … K=13 */
export const VALUE_RANK = {};
VALUES.forEach((v, i) => { VALUE_RANK[v] = i + 1; });

/**
 * Create a full 52-card deck.
 * Each card: { id, suit, value, color, faceUp }
 */
export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({
        id:     `${value}${suit}`,
        suit,
        value,
        faceUp: false,
        color:  (suit === "♥" || suit === "♦") ? "red" : "black"
      });
    }
  }
  return deck;
}

/** Fisher-Yates shuffle — mutates deck in-place. */
export function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

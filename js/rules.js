/**
 * rules.js — Pure game-rule validators + hint finder.
 * Zero DOM, zero state mutation. All functions are pure.
 */

import { VALUE_RANK } from "./deck.js";

// ─── Move validators ──────────────────────────────────────────────────────────

/**
 * Can `card` be placed on `targetCard` in the tableau?
 *  - Opposite color
 *  - Descending rank by exactly 1
 *  - King can go on empty column (targetCard = null)
 */
export function isValidTableauMove(card, targetCard) {
  if (!targetCard) return card.value === "K";
  return (
    card.color !== targetCard.color &&
    VALUE_RANK[card.value] === VALUE_RANK[targetCard.value] - 1
  );
}

/**
 * Can `card` be placed on `foundationPile`?
 *  - Empty pile accepts only Aces
 *  - Same suit, rank exactly one higher than current top
 */
export function isValidFoundationMove(card, foundationPile) {
  if (foundationPile.length === 0) return card.value === "A";
  const top = foundationPile[foundationPile.length - 1];
  return (
    card.suit === top.suit &&
    VALUE_RANK[card.value] === VALUE_RANK[top.value] + 1
  );
}

/**
 * Is a sequence of cards a valid moveable stack?
 * (Alternating colors, descending ranks.)
 */
export function isValidStack(cards) {
  for (let i = 1; i < cards.length; i++) {
    if (!isValidTableauMove(cards[i], cards[i - 1])) return false;
  }
  return true;
}

// ─── Hint finder ──────────────────────────────────────────────────────────────

/**
 * Find the best hint: a card that can legally move somewhere useful.
 *
 * Priority:
 *  1. Waste top → foundation
 *  2. Tableau top → foundation
 *  3. Waste top → tableau
 *  4. Tableau face-up card (or stack) → another tableau column
 *
 * Returns { cardId, message } or null if no move found.
 */
export function findHint(gameState) {
  const { waste, tableau, foundation } = gameState;

  // 1. Waste → foundation
  if (waste.length > 0) {
    const top = waste[waste.length - 1];
    for (const pile of foundation) {
      if (isValidFoundationMove(top, pile)) {
        return { cardId: top.id, message: `Move ${top.value}${top.suit} to Foundation` };
      }
    }
  }

  // 2. Tableau top → foundation
  for (const col of tableau) {
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    if (!top.faceUp) continue;
    for (const pile of foundation) {
      if (isValidFoundationMove(top, pile)) {
        return { cardId: top.id, message: `Move ${top.value}${top.suit} to Foundation` };
      }
    }
  }

  // 3. Waste → tableau
  if (waste.length > 0) {
    const top = waste[waste.length - 1];
    for (let ci = 0; ci < tableau.length; ci++) {
      const col = tableau[ci];
      const target = col.length ? col[col.length - 1] : null;
      if (isValidTableauMove(top, target)) {
        return { cardId: top.id, message: `Move ${top.value}${top.suit} to Column ${ci + 1}` };
      }
    }
  }

  // 4. Tableau stack → tableau
  for (let si = 0; si < tableau.length; si++) {
    const srcCol = tableau[si];
    // Find the first face-up card in the column (potential stack start)
    const firstFaceUp = srcCol.findIndex(c => c.faceUp);
    if (firstFaceUp === -1) continue;

    for (let ci = 0; ci < tableau.length; ci++) {
      if (ci === si) continue;
      const destCol = tableau[ci];
      const target  = destCol.length ? destCol[destCol.length - 1] : null;
      const movingCard = srcCol[firstFaceUp];

      // Don't suggest moving a King to an already-empty column (pointless)
      if (!target && movingCard.value === "K" && firstFaceUp === 0 && srcCol.length === 1) continue;

      if (isValidTableauMove(movingCard, target)) {
        return {
          cardId:  movingCard.id,
          message: `Move ${movingCard.value}${movingCard.suit} to Column ${ci + 1}`
        };
      }
    }
  }

  return null; // no hint found
}

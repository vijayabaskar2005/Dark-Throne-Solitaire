/**
 * action.js — Game actions (controller layer).
 * Validates moves → mutates state → triggers re-render → plays sounds.
 *
 * New in this version:
 *  - Streak bonus (consecutive foundation moves)
 *  - Hint system (showHint / clearHint)
 *  - Pause/resume
 *  - Restart (re-deal same shuffle)
 *  - Sound integration via window.__vrSound
 */

import { gameState, pushUndo, popUndo, resetState } from "./state.js";
import { isValidTableauMove, isValidFoundationMove, findHint } from "./rules.js";
import { renderAll, renderHUD, showWinScreen, flashHint, clearHintHighlight } from "./render.js";
import { createDeck, shuffleDeck } from "./deck.js";
import { dealCards, redealSavedDeck } from "./deal.js";

// ─── Score constants ──────────────────────────────────────────────────────────
const SCORE = {
  WASTE_TO_TABLEAU:      5,
  WASTE_TO_FOUNDATION:  10,
  TAB_TO_FOUNDATION:    10,
  FLIP_CARD:             5,
  UNDO_PENALTY:        -15,
  STREAK_2:             10,   // bonus when 2nd consecutive foundation move
  STREAK_3:             20,   // 3rd+
};

// ─── Sound helper (safe — may not be ready on first call) ────────────────────
function snd(name) {
  const s = window.__vrSound;
  if (s) s.play(name);
}

// ─── Timer ────────────────────────────────────────────────────────────────────
function ensureTimerStarted() {
  if (gameState.gameStarted || gameState.paused) return;
  gameState.gameStarted = true;
  gameState.timerInterval = setInterval(() => {
    if (!gameState.paused) {
      gameState.timerSeconds++;
      renderHUD();
    }
  }, 1000);
}

// ─── Stock click ──────────────────────────────────────────────────────────────
export function handleStockClick() {
  clearHintHighlight();
  ensureTimerStarted();
  pushUndo();

  if (gameState.stock.length === 0) {
    // Recycle waste → stock
    if (gameState.waste.length === 0) return;
    gameState.stock = gameState.waste.slice().reverse().map(c => ({ ...c, faceUp: false }));
    gameState.waste = [];
    snd("shuffle");
  } else {
    const card = gameState.stock.pop();
    card.faceUp = true;
    gameState.waste.push(card);
    snd("deal");
  }

  gameState.moves++;
  gameState.lastMoveWasFoundation = false;
  gameState.streak = 0;
  renderAll();
}

// ─── Drag source registration ─────────────────────────────────────────────────
export function startDrag(sourceType, sourceIndex, cardIndex) {
  clearHintHighlight();
  const drag = gameState.drag;
  drag.sourceType  = sourceType;
  drag.sourceIndex = sourceIndex;
  drag.cardIndex   = cardIndex;

  if (sourceType === "tableau") {
    drag.cards = gameState.tableau[sourceIndex].slice(cardIndex);
  } else if (sourceType === "waste") {
    drag.cards = [gameState.waste[gameState.waste.length - 1]];
  } else if (sourceType === "foundation") {
    const pile = gameState.foundation[sourceIndex];
    drag.cards = [pile[pile.length - 1]];
  }
}

// ─── Drop on tableau ──────────────────────────────────────────────────────────
export function handleTableauDrop(targetColIndex) {
  const { sourceType, sourceIndex, cardIndex, cards } = gameState.drag;
  if (!cards || cards.length === 0) return;

  const targetCol    = gameState.tableau[targetColIndex];
  const targetTopCard= targetCol.length ? targetCol[targetCol.length - 1] : null;

  if (!isValidTableauMove(cards[0], targetTopCard)) {
    snd("error");
    return;
  }

  ensureTimerStarted();
  pushUndo();

  let bonus = 0;
  _removeFromSource(sourceType, sourceIndex, cardIndex, cards.length, (b) => { bonus += b; });

  // Append cards to target
  for (const c of cards) targetCol.push(c);

  bonus += (sourceType === "waste") ? SCORE.WASTE_TO_TABLEAU : 0;
  gameState.score  = Math.max(0, gameState.score + bonus);
  gameState.moves++;
  gameState.lastMoveWasFoundation = false;
  gameState.streak = 0;

  snd("move");
  clearDrag();
  renderAll();
}

// ─── Drop on foundation ───────────────────────────────────────────────────────
export function handleFoundationDrop(foundationIndex) {
  const { sourceType, sourceIndex, cardIndex, cards } = gameState.drag;
  if (!cards || cards.length !== 1) return;

  const card = cards[0];
  const pile = gameState.foundation[foundationIndex];

  if (!isValidFoundationMove(card, pile)) {
    snd("error");
    return;
  }

  ensureTimerStarted();
  pushUndo();

  let bonus = 0;
  _removeFromSource(sourceType, sourceIndex, cardIndex, 1, (b) => { bonus += b; });

  // Foundation scoring
  bonus += (sourceType === "waste") ? SCORE.WASTE_TO_FOUNDATION : SCORE.TAB_TO_FOUNDATION;

  // Streak bonus
  if (gameState.lastMoveWasFoundation) {
    gameState.streak++;
    bonus += gameState.streak >= 2 ? (gameState.streak >= 3 ? SCORE.STREAK_3 : SCORE.STREAK_2) : 0;
  } else {
    gameState.streak = 1;
  }
  gameState.lastMoveWasFoundation = true;

  pile.push(card);
  gameState.score = Math.max(0, gameState.score + bonus);
  gameState.moves++;

  snd("foundation");
  clearDrag();
  checkWin();
  renderAll();
}

// ─── Double-click → auto-move to foundation ───────────────────────────────────
export function autoMoveToFoundation(sourceType, sourceIndex, cardIndex) {
  let card;
  if (sourceType === "tableau") {
    const col = gameState.tableau[sourceIndex];
    if (cardIndex !== col.length - 1) return;
    card = col[cardIndex];
  } else if (sourceType === "waste") {
    card = gameState.waste[gameState.waste.length - 1];
  } else {
    return;
  }
  if (!card || !card.faceUp) return;

  for (let i = 0; i < 4; i++) {
    if (isValidFoundationMove(card, gameState.foundation[i])) {
      gameState.drag = { sourceType, sourceIndex, cardIndex, cards: [card] };
      handleFoundationDrop(i);
      return;
    }
  }
  snd("error");
}

// ─── Hint ─────────────────────────────────────────────────────────────────────
export function showHint() {
  const hint = findHint(gameState);
  if (!hint) {
    flashHint("No moves found — try drawing from stock");
    snd("error");
    return;
  }
  gameState.hintCardId = hint.cardId;
  flashHint(hint.message);
  renderAll(); // causes the hinted card to get the .hint class
}

// ─── Undo ─────────────────────────────────────────────────────────────────────
export function undoMove() {
  if (!popUndo()) {
    snd("error");
    return;
  }
  gameState.score = Math.max(0, gameState.score + SCORE.UNDO_PENALTY);
  gameState.undoCount++;
  snd("undo");
  clearHintHighlight();
  renderAll();
}

// ─── Pause / Resume ───────────────────────────────────────────────────────────
export function togglePause() {
  gameState.paused = !gameState.paused;
  const table = document.getElementById("game-table");
  if (table) table.classList.toggle("game-paused", gameState.paused);
}

// ─── Win detection ────────────────────────────────────────────────────────────
function checkWin() {
  const won = gameState.foundation.every(pile => pile.length === 13);
  if (!won || gameState.gameWon) return;
  gameState.gameWon = true;
  if (gameState.timerInterval) clearInterval(gameState.timerInterval);
  // Speed bonus: up to 1400 points for finishing under ~12 minutes
  const speedBonus = Math.max(0, Math.floor((700 - gameState.timerSeconds) * 2));
  gameState.score += speedBonus;
  snd("win");
  setTimeout(() => showWinScreen(speedBonus), 600);
}

// ─── New game / Restart ───────────────────────────────────────────────────────
export function newGame() {
  resetState(false);
  const deck = createDeck();
  shuffleDeck(deck);
  snd("shuffle");
  dealCards(deck);
  renderAll();
}

export function restartGame() {
  // Re-deal the exact same shuffle (saved in state.savedDeck)
  const saved = gameState.savedDeck.slice();
  resetState(true); // keepDeck=true preserves savedDeck
  gameState.savedDeck = saved;
  redealSavedDeck();
  snd("shuffle");
  renderAll();
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Remove cards from their source pile and award flip bonus if applicable.
 * Calls `awardCb(bonus)` with the flip bonus earned.
 */
function _removeFromSource(sourceType, sourceIndex, cardIndex, count, awardCb) {
  if (sourceType === "tableau") {
    gameState.tableau[sourceIndex].splice(cardIndex, count);
    const srcCol = gameState.tableau[sourceIndex];
    if (srcCol.length && !srcCol[srcCol.length - 1].faceUp) {
      srcCol[srcCol.length - 1].faceUp   = true;
      srcCol[srcCol.length - 1]._newFlip = true;
      awardCb(SCORE.FLIP_CARD);
      snd("flip");
    }
  } else if (sourceType === "waste") {
    gameState.waste.pop();
    awardCb(0);
  } else if (sourceType === "foundation") {
    gameState.foundation[sourceIndex].pop();
    awardCb(0);
  }
}

function clearDrag() {
  gameState.drag = { sourceType: null, sourceIndex: null, cardIndex: null, cards: [] };
}

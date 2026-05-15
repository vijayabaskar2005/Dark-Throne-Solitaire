/**
 * state.js — Central game state
 * Single source of truth. All modules import this; none duplicate state.
 *
 * Added in this version:
 *  - streak / lastMoveWasFoundation  (for streak bonus scoring)
 *  - hint system state
 *  - paused flag
 *  - undoCount (displayed in HUD)
 *  - savedDeck (for Restart — same shuffle, fresh layout)
 */

export const gameState = {
  // ── Card piles ────────────────────────────────────────────────
  stock:     [],
  waste:     [],
  tableau:   [[], [], [], [], [], [], []],
  foundation:[[], [], [], []],

  // ── Game tracking ─────────────────────────────────────────────
  score:        0,
  moves:        0,
  timerSeconds: 0,
  timerInterval:null,
  gameStarted:  false,
  gameWon:      false,
  paused:       false,

  // ── Streak / bonus ────────────────────────────────────────────
  streak:                  0,   // consecutive foundation moves
  lastMoveWasFoundation:   false,

  // ── Undo ──────────────────────────────────────────────────────
  undoStack: [],   // max 50 snapshots
  undoCount: 0,    // total undos used this game (shown in HUD)

  // ── Drag-and-drop ─────────────────────────────────────────────
  drag: {
    sourceType:  null,  // "tableau" | "waste" | "foundation"
    sourceIndex: null,
    cardIndex:   null,
    cards:       []
  },

  // ── Hint ──────────────────────────────────────────────────────
  hintCardId: null,  // id of the card being highlighted as a hint

  // ── Restart support ───────────────────────────────────────────
  savedDeck: []      // original shuffled deck saved at deal time
};

// ─── Undo snapshot ────────────────────────────────────────────────────────────
export function pushUndo() {
  const snap = {
    stock:      gameState.stock.map(c => ({ ...c })),
    waste:      gameState.waste.map(c => ({ ...c })),
    tableau:    gameState.tableau.map(col => col.map(c => ({ ...c }))),
    foundation: gameState.foundation.map(pile => pile.map(c => ({ ...c }))),
    score:      gameState.score,
    moves:      gameState.moves,
    streak:     gameState.streak,
    lastMoveWasFoundation: gameState.lastMoveWasFoundation
  };
  gameState.undoStack.push(snap);
  if (gameState.undoStack.length > 50) gameState.undoStack.shift();
}

export function popUndo() {
  if (gameState.undoStack.length === 0) return false;
  const snap = gameState.undoStack.pop();
  gameState.stock      = snap.stock;
  gameState.waste      = snap.waste;
  gameState.tableau    = snap.tableau;
  gameState.foundation = snap.foundation;
  gameState.score      = snap.score;
  gameState.moves      = snap.moves;
  gameState.streak     = snap.streak;
  gameState.lastMoveWasFoundation = snap.lastMoveWasFoundation;
  return true;
}

// ─── Full reset ───────────────────────────────────────────────────────────────
export function resetState(keepDeck = false) {
  if (gameState.timerInterval) clearInterval(gameState.timerInterval);
  gameState.stock       = [];
  gameState.waste       = [];
  gameState.tableau     = [[], [], [], [], [], [], []];
  gameState.foundation  = [[], [], [], []];
  gameState.score       = 0;
  gameState.moves       = 0;
  gameState.timerSeconds= 0;
  gameState.timerInterval = null;
  gameState.gameStarted = false;
  gameState.gameWon     = false;
  gameState.paused      = false;
  gameState.streak      = 0;
  gameState.lastMoveWasFoundation = false;
  gameState.undoStack   = [];
  gameState.undoCount   = 0;
  gameState.drag        = { sourceType: null, sourceIndex: null, cardIndex: null, cards: [] };
  gameState.hintCardId  = null;
  if (!keepDeck) gameState.savedDeck = [];
}

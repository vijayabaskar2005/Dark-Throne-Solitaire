/**
 * render.js — DOM rendering layer.
 * Reads gameState, writes DOM. Never mutates state.
 *
 * Premium additions:
 *  - Hint highlighting (.card-hint pulse class)
 *  - Richer card HTML (center pip cluster for number cards)
 *  - Foundation cards glow when a pile is complete
 *  - Toast notifications for hint messages
 *  - Win modal with speed bonus display
 */

import { gameState } from "./state.js";
import {
  startDrag,
  handleTableauDrop,
  handleFoundationDrop,
  autoMoveToFoundation,
  handleStockClick
} from "./action.js";

// ─── Constants ────────────────────────────────────────────────────────────────
const FOUNDATION_SUITS = ["♠", "♥", "♦", "♣"];
const FACE_CARD_LABELS = { J: "J", Q: "Q", K: "K" }; // distinguish picture cards

// ─── Utilities ────────────────────────────────────────────────────────────────
function formatTime(s) {
  return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}

// ─── HUD ──────────────────────────────────────────────────────────────────────
export function renderHUD() {
  document.getElementById("score").textContent     = gameState.score.toLocaleString();
  document.getElementById("moves").textContent     = gameState.moves;
  document.getElementById("timer").textContent     = formatTime(gameState.timerSeconds);
  const undoEl = document.getElementById("undos-left");
  if (undoEl) undoEl.textContent = gameState.undoStack.length;
}

// ─── Card element factory ─────────────────────────────────────────────────────
/**
 * Build a single card DOM element.
 * @param {Object} card
 * @param {string} sourceType  "tableau" | "waste" | "foundation"
 * @param {number} sourceIndex
 * @param {number} cardIndex
 */
function createCardEl(card, sourceType, sourceIndex, cardIndex) {
  const el = document.createElement("div");
  el.classList.add("card");
  el.dataset.cardId = card.id;

  // ── Face-down ──
  if (!card.faceUp) {
    el.classList.add("card-back");
    el.setAttribute("aria-label", "Face-down card");
    return el;
  }

  // ── Face-up ──
  el.classList.add("card-face", `card-${card.color}`);
  el.setAttribute("aria-label", `${card.value} of ${card.suit}`);
  el.draggable = true;

  // Flip animation on newly revealed cards
  if (card._newFlip) {
    el.classList.add("card-flip");
    card._newFlip = false;
  }

  // Hint highlight
  if (gameState.hintCardId === card.id) {
    el.classList.add("card-hint");
  }

  // Face-card label (J/Q/K get a center label instead of pip cluster)
  const isFaceCard = card.value in FACE_CARD_LABELS;

  el.innerHTML = `
    <div class="card-tl">
      <span class="card-val">${card.value}</span>
      <span class="card-suit-sm">${card.suit}</span>
    </div>
    <div class="card-center-area">
      ${isFaceCard
        ? `<span class="card-face-label">${card.value}</span>`
        : `<span class="card-suit-lg">${card.suit}</span>`
      }
    </div>
    <div class="card-br">
      <span class="card-val">${card.value}</span>
      <span class="card-suit-sm">${card.suit}</span>
    </div>
  `;

  // ── Drag events ──
  el.addEventListener("dragstart", (e) => {
    e.stopPropagation();
    requestAnimationFrame(() => el.classList.add("dragging"));
    // Invisible ghost so we control all visual feedback
    const ghost = document.createElement("div");
    ghost.style.cssText = "position:fixed;top:-200px;opacity:0;";
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => ghost.remove(), 0);
    startDrag(sourceType, sourceIndex, cardIndex);
  });

  el.addEventListener("dragend", () => {
    el.classList.remove("dragging");
  });

  // ── Drop target (cards already in tableau can be dropped onto) ──
  el.addEventListener("dragover", (e) => e.preventDefault());
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (sourceType === "tableau" || sourceType === "waste" || sourceType === "foundation") {
      handleTableauDrop(parseInt(el.closest(".column")?.dataset.index ?? sourceIndex));
    }
  });

  // ── Double-click → auto-move to foundation ──
  el.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    autoMoveToFoundation(sourceType, sourceIndex, cardIndex);
  });

  return el;
}

// ─── Tableau ──────────────────────────────────────────────────────────────────
export function renderTableau() {
  document.querySelectorAll(".tableau .column").forEach((colDiv, colIdx) => {
    colDiv.innerHTML = "";

    // Column drop zone
    _makeDropZone(colDiv, () => handleTableauDrop(colIdx));

    const cards = gameState.tableau[colIdx];

    if (cards.length === 0) {
      const empty = document.createElement("div");
      empty.classList.add("col-empty");
      colDiv.appendChild(empty);
    }

    cards.forEach((card, cardIdx) => {
      const el = createCardEl(card, "tableau", colIdx, cardIdx);
      el.style.position = "absolute";
      el.style.top      = computeOffset(cards, cardIdx) + "px";
      el.style.left     = "0";
      el.style.zIndex   = cardIdx + 1;
      colDiv.appendChild(el);
    });

    // Grow column height to fit all stacked cards
    colDiv.style.minHeight = Math.max(140, computeOffset(cards, cards.length - 1) + 140) + "px";
  });
}

/** Running offset sum for mixed face-up / face-down stacks. */
function computeOffset(cards, index) {
  let top = 0;
  for (let i = 0; i < index; i++) {
    top += cards[i].faceUp ? 30 : 20;
  }
  return top;
}

// ─── Stock & Waste ────────────────────────────────────────────────────────────
export function renderStockWaste() {
  const stockDiv = document.getElementById("stock");
  const wasteDiv = document.getElementById("waste");
  stockDiv.innerHTML = "";
  wasteDiv.innerHTML = "";

  // Stock
  if (gameState.stock.length > 0) {
    const back = document.createElement("div");
    back.classList.add("card", "card-back", "stock-top");
    const badge = document.createElement("span");
    badge.classList.add("stock-badge");
    badge.textContent = gameState.stock.length;
    back.appendChild(badge);
    stockDiv.appendChild(back);
  } else {
    const empty = document.createElement("div");
    empty.classList.add("pile-empty");
    empty.innerHTML = `<span class="recycle-sym" title="Click to recycle">↺</span>`;
    stockDiv.appendChild(empty);
  }

  // Waste — fan up to 3 cards
  const w = gameState.waste;
  const show = Math.min(3, w.length);
  for (let i = w.length - show; i < w.length; i++) {
    const isTop = i === w.length - 1;
    const el    = createCardEl(w[i], "waste", 0, i);
    el.style.position = "absolute";
    el.style.left     = `${(w.length - 1 - i) * -22}px`;
    el.style.zIndex   = i;
    if (!isTop) {
      el.draggable = false;
      el.style.pointerEvents = "none";
    }
    wasteDiv.appendChild(el);
  }
}

// ─── Foundation ───────────────────────────────────────────────────────────────
export function renderFoundation() {
  document.querySelectorAll(".foundation-pile").forEach((pileDiv, idx) => {
    pileDiv.innerHTML = "";
    _makeDropZone(pileDiv, () => handleFoundationDrop(idx));

    const pile = gameState.foundation[idx];

    if (pile.length === 0) {
      const ph = document.createElement("div");
      ph.classList.add("pile-empty");
      ph.innerHTML = `<span class="suit-ph">${FOUNDATION_SUITS[idx]}</span>`;
      pileDiv.appendChild(ph);
    } else {
      const top = pile[pile.length - 1];
      const el  = createCardEl(top, "foundation", idx, pile.length - 1);
      // Complete pile glow
      if (pile.length === 13) el.classList.add("card-complete");
      pileDiv.appendChild(el);
    }
  });
}

// ─── Full render ──────────────────────────────────────────────────────────────
export function renderAll() {
  renderTableau();
  renderStockWaste();
  renderFoundation();
  renderHUD();
}

// ─── Hint helpers ─────────────────────────────────────────────────────────────
let _hintToastTimer = null;

export function flashHint(message) {
  const toast = document.getElementById("hint-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden", "toast-hide");
  toast.classList.add("toast-show");
  clearTimeout(_hintToastTimer);
  _hintToastTimer = setTimeout(() => {
    toast.classList.add("toast-hide");
    setTimeout(() => {
      toast.classList.add("hidden");
      toast.classList.remove("toast-show", "toast-hide");
    }, 400);
  }, 2800);
}

export function clearHintHighlight() {
  gameState.hintCardId = null;
  document.querySelectorAll(".card-hint").forEach(el => el.classList.remove("card-hint"));
}

// ─── Win screen ───────────────────────────────────────────────────────────────
export function showWinScreen(speedBonus = 0) {
  document.getElementById("win-score").textContent = gameState.score.toLocaleString();
  document.getElementById("win-moves").textContent = gameState.moves;
  document.getElementById("win-time").textContent  = formatTime(gameState.timerSeconds);

  const bonusRow = document.getElementById("win-bonus-row");
  const bonusVal = document.getElementById("win-bonus");
  if (speedBonus > 0) {
    bonusRow.style.display = "flex";
    bonusVal.textContent   = `+${speedBonus.toLocaleString()}`;
  } else {
    bonusRow.style.display = "none";
  }

  document.getElementById("win-overlay").classList.remove("hidden");
  _launchConfetti();
}

function _launchConfetti() {
  const container = document.getElementById("confetti-container");
  container.innerHTML = "";
  const suits  = ["♠","♥","♦","♣","★","◆"];
  const colors = ["#f0cb70","#e74c3c","#3498db","#2ecc71","#e67e22","#d4a855","#ffffff"];
  for (let i = 0; i < 80; i++) {
    const el = document.createElement("div");
    el.classList.add("confetti-piece");
    el.textContent = suits[Math.floor(Math.random() * suits.length)];
    el.style.cssText = `
      left: ${Math.random() * 100}vw;
      animation-delay: ${Math.random() * 3}s;
      animation-duration: ${2.5 + Math.random() * 3}s;
      color: ${colors[Math.floor(Math.random() * colors.length)]};
      font-size: ${14 + Math.random() * 22}px;
      transform: rotate(${Math.random() * 360}deg);
    `;
    container.appendChild(el);
  }
}

// ─── Internal drop-zone helper ────────────────────────────────────────────────
function _makeDropZone(el, onDrop) {
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    el.dataset.dragover = "true";
  });
  el.addEventListener("dragleave", (e) => {
    // Only clear if actually leaving the element (not just a child)
    if (!el.contains(e.relatedTarget)) {
      el.dataset.dragover = "false";
    }
  });
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.dataset.dragover = "false";
    onDrop();
  });
}

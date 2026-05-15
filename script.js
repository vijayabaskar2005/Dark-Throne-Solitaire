/**
 * script.js — Entry point.
 * Bootstraps the game, wires all UI controls, sets up keyboard shortcuts.
 */

import { createDeck, shuffleDeck } from "./js/deck.js";
import { dealCards }               from "./js/deal.js";
import { renderAll }               from "./js/render.js";
import {
  handleStockClick,
  undoMove,
  newGame,
  restartGame,
  showHint,
  togglePause
} from "./js/action.js";

document.addEventListener("DOMContentLoaded", () => {

  // ── Initial deal ────────────────────────────────────────────────────────
  const deck = createDeck();
  shuffleDeck(deck);
  dealCards(deck);
  renderAll();

  // ── Stock pile click ────────────────────────────────────────────────────
  document.getElementById("stock")
    .addEventListener("click", handleStockClick);

  // ── Control buttons ─────────────────────────────────────────────────────
  document.getElementById("btn-new-game")  .addEventListener("click", newGame);
  document.getElementById("btn-restart")   .addEventListener("click", restartGame);
  document.getElementById("btn-undo")      .addEventListener("click", undoMove);
  document.getElementById("btn-hint")      .addEventListener("click", showHint);

  // ── Win overlay ─────────────────────────────────────────────────────────
  document.getElementById("btn-play-again").addEventListener("click", () => {
    document.getElementById("win-overlay").classList.add("hidden");
    document.getElementById("confetti-container").innerHTML = "";
    newGame();
  });

  // ── Keyboard shortcuts ──────────────────────────────────────────────────
  document.addEventListener("keydown", (e) => {
    // Ignore if typing in an input
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    if ((e.ctrlKey || e.metaKey) && e.key === "z") {
      e.preventDefault();
      undoMove();
    } else if (e.key === "n" || e.key === "N") {
      newGame();
    } else if (e.key === "h" || e.key === "H") {
      showHint();
    } else if (e.key === "r" || e.key === "R") {
      restartGame();
    } else if (e.key === " ") {
      e.preventDefault();
      handleStockClick();
    }
  });

  // ── Stock keyboard activation (Space/Enter while focused) ────────────────
  document.getElementById("stock").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleStockClick(); }
  });
});

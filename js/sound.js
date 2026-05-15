/**
 * sound.js — Lightweight Web Audio API sound engine.
 * Generates all sounds procedurally — no audio files needed.
 * Exported as a singleton SoundEngine.
 *
 * Sounds:
 *   play("deal")      — soft card placement thud
 *   play("flip")      — quick card flip snap
 *   play("move")      — satisfying card slide click
 *   play("foundation")— bright chime (card placed on foundation)
 *   play("win")       — ascending fanfare chord
 *   play("error")     — short low buzz (invalid move)
 *   play("undo")      — short reverse swoosh
 */

class SoundEngine {
  constructor() {
    this._ctx = null;
    this._enabled = true;
  }

  /** Lazy-init AudioContext on first use (browser policy: needs user gesture). */
  _getCtx() {
    if (!this._ctx) {
      try {
        this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this._enabled = false;
      }
    }
    if (this._ctx.state === "suspended") this._ctx.resume();
    return this._ctx;
  }

  /** Master toggle */
  setEnabled(val) { this._enabled = val; }
  isEnabled()     { return this._enabled; }

  // ─── Core tone builder ───────────────────────────────────────────────────

  /**
   * Play a shaped tone burst.
   * @param {number}   freq      Base frequency in Hz
   * @param {number}   duration  Seconds
   * @param {string}   type      OscillatorType
   * @param {number}   gain      Peak gain (0–1)
   * @param {string}   curve     "pluck" | "pad" | "click"
   * @param {number}   delay     Start delay in seconds
   */
  _tone(freq, duration, type = "sine", gain = 0.18, curve = "pluck", delay = 0) {
    if (!this._enabled) return;
    const ctx = this._getCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const now = ctx.currentTime + delay;

    osc.type      = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0, now);

    if (curve === "pluck") {
      env.gain.linearRampToValueAtTime(gain, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);
    } else if (curve === "pad") {
      env.gain.linearRampToValueAtTime(gain, now + 0.05);
      env.gain.setValueAtTime(gain, now + duration - 0.05);
      env.gain.linearRampToValueAtTime(0, now + duration);
    } else if (curve === "click") {
      env.gain.linearRampToValueAtTime(gain, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  // ─── Named sounds ────────────────────────────────────────────────────────

  play(name) {
    if (!this._enabled) return;
    switch (name) {
      case "deal":
        this._tone(180, 0.12, "triangle", 0.15, "pluck");
        break;

      case "flip":
        this._tone(320, 0.08, "sawtooth", 0.08, "pluck");
        this._tone(280, 0.08, "sawtooth", 0.06, "pluck", 0.03);
        break;

      case "move":
        this._tone(260, 0.10, "triangle", 0.14, "click");
        break;

      case "foundation":
        // Bright ascending two-note chime
        this._tone(660, 0.18, "sine", 0.18, "pluck");
        this._tone(990, 0.22, "sine", 0.15, "pluck", 0.1);
        break;

      case "win":
        // Short ascending fanfare: C E G C
        [523, 659, 784, 1047].forEach((f, i) => {
          this._tone(f, 0.5, "sine", 0.2, "pad", i * 0.18);
        });
        break;

      case "error":
        this._tone(120, 0.15, "sawtooth", 0.12, "pluck");
        break;

      case "undo":
        this._tone(440, 0.08, "triangle", 0.12, "pluck");
        this._tone(330, 0.08, "triangle", 0.10, "pluck", 0.07);
        break;

      case "shuffle":
        for (let i = 0; i < 8; i++) {
          this._tone(200 + i * 20, 0.06, "triangle", 0.08, "click", i * 0.04);
        }
        break;
    }
  }
}

export const sound = new SoundEngine();
// Make it globally accessible so action.js can import it without circular deps
window.__vrSound = sound;

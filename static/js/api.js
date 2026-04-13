/**
 * api.js — All HTTP calls to the Python Flask backend
 *
 * Responsibilities:
 *  - Wrap every /api/cube/* endpoint in a clean async function
 *  - Handle errors uniformly
 *  - Expose: CubeAPI.init(), .move(), .scramble(), .getState(), .isSolved()
 */

const CubeAPI = (() => {

  const BASE = "/api/cube";

  async function post(url, body = {}) {
    const res = await fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async function get(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  // ── Public API ───────────────────────────────────────────────────────

  /** Initialize (or reset) cube of given size. Returns full state. */
  async function init(size = 3) {
    return post(`${BASE}/init`, { size });
  }

  /** Get the current cube state. */
  async function getState() {
    return get(`${BASE}/state`);
  }

  /**
   * Apply a move.
   * @param {string} axis      - 'x', 'y', or 'z'
   * @param {number} layer     - 0 to N-1
   * @param {number} direction - 1 (CW) or -1 (CCW)
   * Returns updated state.
   */
  async function move(axis, layer, direction) {
    return post(`${BASE}/move`, { axis, layer, direction });
  }

  /** Scramble the cube. Returns updated state. */
  async function scramble() {
    return post(`${BASE}/scramble`);
  }

  /** Check if cube is solved. Returns { solved, moves }. */
  async function isSolved() {
    return get(`${BASE}/is_solved`);
  }

  /** Return inverse move sequence to solve the cube. Returns { moves }. */
  async function solve() {
    return get(`${BASE}/solve`);
  }

  return { init, getState, move, scramble, isSolved, solve };
})();

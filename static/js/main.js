/**
 * main.js — App Entry Point
 *
 * Wires together: Renderer + Controls + CubeAPI + DOM UI
 *
 * Flow:
 *  1. Page loads → initApp()
 *  2. Fetch initial cube state from Python backend
 *  3. Build 3D scene from state
 *  4. Attach UI button listeners
 *  5. Each user action → API call → animate → update UI
 */

let currentSize   = 3;
let isAnimating   = false;
let moveQueue     = [];   // queued moves while animating

// ── DOM refs ──────────────────────────────────────────────────────────
const canvas       = document.getElementById("cube-canvas");
const wrap         = document.getElementById("canvas-wrap");
const moveLog      = document.getElementById("move-log");
const moveCountEl  = document.getElementById("move-count");
const solvedBanner = document.getElementById("solved-banner");
const historyList  = document.getElementById("history-list");
const guideSeqWrap = document.getElementById("guide-seq-wrap");
const solveSeqList = document.getElementById("solve-seq-list");

// ── Bootstrap ─────────────────────────────────────────────────────────
async function initApp() {
  Renderer.init(canvas, wrap);

  const state = await CubeAPI.init(3);
  applyState(state);
  buildMoveButtons(state.size);

  // Size buttons
  document.getElementById("size-btns").addEventListener("click", e => {
    const btn = e.target.closest(".size-btn");
    if (!btn) return;
    const size = parseInt(btn.dataset.size);
    handleSetSize(size);
  });

  // Action buttons
  document.getElementById("btn-scramble").addEventListener("click", handleScramble);
  document.getElementById("btn-reset").addEventListener("click", handleReset);
  document.getElementById("btn-solve").addEventListener("click", handleSolve);
  document.getElementById("btn-clear-hist").addEventListener("click", clearHistory);

  // Camera/keyboard controls
  Controls.init(canvas, handleControlEvent);
}

// ── State application ─────────────────────────────────────────────────
function applyState(state) {
  Renderer.buildCubeFromState(state);
  moveCountEl.textContent = `Moves: ${state.move_count}`;
  setSolvedBanner(state.solved);
}

function setSolvedBanner(solved) {
  solvedBanner.classList.toggle("hidden", !solved);
}

// ── Set cube size ─────────────────────────────────────────────────────
async function handleSetSize(size) {
  if (size === currentSize) return;
  currentSize = size;
  moveQueue   = [];
  isAnimating = false;

  // Update size button active state
  document.querySelectorAll(".size-btn").forEach(b => {
    b.classList.toggle("active", parseInt(b.dataset.size) === size);
  });

  const state = await CubeAPI.init(size);
  applyState(state);
  buildMoveButtons(size);
  clearHistory();
  clearSolveGuide();
  setLog(`Cube reset to ${size}×${size}`);
}

// ── Scramble ──────────────────────────────────────────────────────────
async function handleScramble() {
  setLog("Scrambling...");
  moveQueue   = [];
  isAnimating = false;

  const state = await CubeAPI.scramble();
  applyState(state);
  clearHistory();
  clearSolveGuide();
  setLog("Scrambled! Can you solve it?");
}

// ── Solve ─────────────────────────────────────────────────────────────
async function handleSolve() {
  moveQueue   = [];
  isAnimating = false;

  const data = await CubeAPI.solve();
  if (data.moves.length === 0) {
    setLog("Already solved!");
    return;
  }

  clearSolveGuide();
  const total = data.moves.length;
  setLog(`Solving — ${total} steps`);
  buildSolveGuide(data.moves);
  data.moves.forEach((m, i) => {
    moveQueue.push({
      axis:       m.axis,
      layer:      m.layer,
      direction:  m.direction,
      label:      moveNotation(m.axis, m.layer, m.direction, currentSize),
      solveStep:  i + 1,
      solveTotal: total,
    });
  });
  processQueue();
}

// ── Reset ─────────────────────────────────────────────────────────────
async function handleReset() {
  moveQueue   = [];
  isAnimating = false;

  const state = await CubeAPI.init(currentSize);
  applyState(state);
  buildMoveButtons(currentSize);
  clearHistory();
  clearSolveGuide();
  setLog("Reset to solved state");
}

// ── Move notation helper ──────────────────────────────────────────────
const FACE_LABEL = {
  y: { last: ["U", "Up"],    0: ["D", "Down"]  },
  x: { last: ["R", "Right"], 0: ["L", "Left"]  },
  z: { last: ["F", "Front"], 0: ["B", "Back"]  },
};

function moveNotation(axis, layer, direction, n) {
  const key    = layer === n - 1 ? "last" : layer;
  const entry  = FACE_LABEL[axis]?.[key] ?? [`${axis.toUpperCase()}${layer}`, `Layer ${layer}`];
  const letter = entry[0];
  const name   = entry[1];
  const prime  = direction > 0 ? "" : "′";
  const arrow  = direction > 0 ? "↻" : "↺";
  return `${letter}${prime}  ${arrow} ${name}`;
}

// ── Apply a move (with animation queue) ──────────────────────────────
function handleMove(axis, layer, direction, label) {
  moveQueue.push({ axis, layer, direction, label });
  processQueue();
}

// Pause between solve steps so the user can see each result
const SOLVE_STEP_PAUSE_MS = 420;

function processQueue() {
  if (isAnimating || moveQueue.length === 0) return;
  const { axis, layer, direction, label, solveStep, solveTotal } = moveQueue.shift();
  isAnimating = true;

  // Show what's about to happen before the animation plays
  if (solveStep !== undefined) {
    setLog(`Step ${solveStep} / ${solveTotal} — ${label}`);
    advanceSolveGuide(solveStep);
  }

  CubeAPI.move(axis, layer, direction).then(newState => {
    Renderer.animateSlice(axis, layer, direction, newState, () => {
      moveCountEl.textContent = `Moves: ${newState.move_count}`;
      setSolvedBanner(newState.solved);
      addHistoryEntry(axis, layer, direction, solveStep !== undefined);

      if (newState.solved) {
        // Mark final solve step as done
        solveSeqList.querySelector(".ss-active")?.classList.replace("ss-active", "ss-done");
        setLog(`Solved in ${solveTotal ?? newState.move_count} steps!`);
      } else if (solveStep === undefined) {
        setLog(`Move: ${label || axis.toUpperCase() + layer}`);
      }

      isAnimating = false;
      const pause = solveStep !== undefined ? SOLVE_STEP_PAUSE_MS : 0;
      setTimeout(processQueue, pause);
    });
  }).catch(err => {
    console.error("Move error:", err);
    isAnimating = false;
  });
}

// ── Keyboard / control events ─────────────────────────────────────────
function handleControlEvent(type, axis, layer, direction, label) {
  if (type === "scramble") { handleScramble(); return; }
  if (type === "reset")    { handleReset();    return; }
  if (type === "move") {
    const resolvedLayer = layer === "last" ? currentSize - 1 : layer;
    handleMove(axis, resolvedLayer, direction, label);
  }
}

// ── Build move buttons ────────────────────────────────────────────────
function buildMoveButtons(n) {
  const container = document.getElementById("move-btns");
  container.innerHTML = "";

  // Face label lookup: axis → layer → name
  const faceLabels = {
    y: { [n - 1]: "U", 0: "D" },
    x: { [n - 1]: "R", 0: "L" },
    z: { [n - 1]: "F", 0: "B" }
  };

  // Order: Y face moves, X face moves, Z face moves
  ["y", "x", "z"].forEach(axis => {
    for (let i = 0; i < n; i++) {
      const base = (faceLabels[axis][i]) || `${axis.toUpperCase()}${i}`;

      // Normal (CW)
      const btn = document.createElement("button");
      btn.className  = "move-btn";
      btn.textContent = base;
      btn.title = `Rotate layer ${i} along ${axis}-axis clockwise`;
      btn.addEventListener("click", () => handleMove(axis, i, 1, base));
      container.appendChild(btn);

      // Prime / CCW
      const btnP = document.createElement("button");
      btnP.className  = "move-btn prime";
      btnP.textContent = base + "′";
      btnP.title = `Rotate layer ${i} along ${axis}-axis counter-clockwise`;
      btnP.addEventListener("click", () => handleMove(axis, i, -1, base + "'"));
      container.appendChild(btnP);
    }
  });
}

// ── Move History Panel ────────────────────────────────────────────────
let historyCount = 0;

function addHistoryEntry(axis, layer, direction, isSolve) {
  historyCount++;
  const key   = layer === currentSize - 1 ? "last" : layer;
  const entry = FACE_LABEL[axis]?.[key] ?? [`${axis.toUpperCase()}${layer}`, `Layer ${layer}`];
  const prime = direction > 0 ? "" : "′";
  const arrow = direction > 0 ? "↻" : "↺";
  const short = `${entry[0]}${prime}`;
  const desc  = `${arrow} ${entry[1]}`;

  // Remove highlight from previous active entry
  historyList.querySelector(".h-active")?.classList.remove("h-active");

  const li = document.createElement("li");
  li.className = `h-entry ${isSolve ? "h-solve" : "h-manual"} h-active`;
  li.innerHTML =
    `<span class="h-num">${historyCount}</span>` +
    `<div class="h-info">` +
      `<span class="h-short">${short}</span>` +
      `<span class="h-desc">${desc}</span>` +
    `</div>`;
  historyList.appendChild(li);
  li.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function clearHistory() {
  historyCount = 0;
  historyList.innerHTML = "";
}

// ── Solve Guide Panel ─────────────────────────────────────────────────
function buildSolveGuide(moves) {
  solveSeqList.innerHTML = "";
  moves.forEach((m, i) => {
    const key   = m.layer === currentSize - 1 ? "last" : m.layer;
    const entry = FACE_LABEL[m.axis]?.[key] ?? [`${m.axis.toUpperCase()}${m.layer}`, `Layer ${m.layer}`];
    const prime = m.direction > 0 ? "" : "′";
    const arrow = m.direction > 0 ? "↻" : "↺";
    const li = document.createElement("li");
    li.className   = "ss-entry";
    li.dataset.step = i + 1;
    li.innerHTML =
      `<span class="ss-num">${i + 1}</span>` +
      `<span class="ss-short">${entry[0]}${prime}</span>` +
      `<span class="ss-arrow">${arrow}</span>`;
    solveSeqList.appendChild(li);
  });
  guideSeqWrap.classList.remove("hidden");
}

function advanceSolveGuide(step) {
  solveSeqList.querySelector(".ss-active")?.classList.replace("ss-active", "ss-done");
  const current = solveSeqList.querySelector(`[data-step="${step}"]`);
  if (current) {
    current.classList.add("ss-active");
    current.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function clearSolveGuide() {
  guideSeqWrap.classList.add("hidden");
  solveSeqList.innerHTML = "";
}

// ── Utility ───────────────────────────────────────────────────────────
function setLog(msg) {
  moveLog.textContent = msg;
}

// ── Start ─────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", initApp);

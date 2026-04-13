/**
 * controls.js — Camera Orbit, Zoom & Keyboard Controls
 *
 * Responsibilities:
 *  - Mouse/touch drag → orbit camera around cube
 *  - Scroll wheel → zoom
 *  - Keyboard shortcuts → trigger moves
 *  - Expose: initControls(canvas, onKeyMove)
 */

const Controls = (() => {

  // Spherical coordinates for orbit
  const spherical = { theta: 0.6, phi: 1.0, r: 7.5 };
  let orbitActive = false;
  let lastMouse   = { x: 0, y: 0 };

  function updateCamera(camera) {
    camera.position.set(
      spherical.r * Math.sin(spherical.phi) * Math.sin(spherical.theta),
      spherical.r * Math.cos(spherical.phi),
      spherical.r * Math.sin(spherical.phi) * Math.cos(spherical.theta)
    );
    camera.lookAt(0, 0, 0);
  }

  function init(canvas, onKeyMove) {
    const camera = Renderer.getCamera();
    updateCamera(camera);

    // ── Mouse orbit ──────────────────────────────────────
    canvas.addEventListener("mousedown", e => {
      orbitActive = true;
      lastMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener("mousemove", e => {
      if (!orbitActive) return;
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      spherical.theta -= dx * 0.009;
      spherical.phi    = Math.max(0.15, Math.min(Math.PI - 0.15, spherical.phi + dy * 0.009));
      lastMouse = { x: e.clientX, y: e.clientY };
      updateCamera(camera);
    });
    window.addEventListener("mouseup",   () => { orbitActive = false; });

    // ── Scroll zoom ──────────────────────────────────────
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      spherical.r = Math.max(3.5, Math.min(16, spherical.r + e.deltaY * 0.012));
      updateCamera(camera);
    }, { passive: false });

    // ── Touch orbit ──────────────────────────────────────
    canvas.addEventListener("touchstart", e => {
      if (e.touches.length === 1) {
        orbitActive = true;
        lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && orbitActive) {
        const dx = e.touches[0].clientX - lastMouse.x;
        const dy = e.touches[0].clientY - lastMouse.y;
        spherical.theta -= dx * 0.01;
        spherical.phi    = Math.max(0.15, Math.min(Math.PI - 0.15, spherical.phi + dy * 0.01));
        lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        updateCamera(camera);
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { orbitActive = false; });

    // ── Keyboard shortcuts ────────────────────────────────
    // Standard Rubik's notation (lowercase = CW, uppercase = CCW)
    const keyMoves = {
      "u": { axis: "y", layer: "last",  dir:  1 },
      "U": { axis: "y", layer: "last",  dir: -1 },
      "d": { axis: "y", layer: 0,       dir: -1 },
      "D": { axis: "y", layer: 0,       dir:  1 },
      "f": { axis: "z", layer: "last",  dir:  1 },
      "F": { axis: "z", layer: "last",  dir: -1 },
      "b": { axis: "z", layer: 0,       dir: -1 },
      "B": { axis: "z", layer: 0,       dir:  1 },
      "r": { axis: "x", layer: "last",  dir:  1 },
      "R": { axis: "x", layer: "last",  dir: -1 },
      "l": { axis: "x", layer: 0,       dir: -1 },
      "L": { axis: "x", layer: 0,       dir:  1 },
    };

    document.addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      if (e.key === "s" || e.key === "S") { onKeyMove("scramble"); return; }
      if (e.key === "Escape")              { onKeyMove("reset");    return; }

      const m = keyMoves[e.key];
      if (m) onKeyMove("move", m.axis, m.layer, m.dir, e.key);
    });
  }

  return { init };
})();

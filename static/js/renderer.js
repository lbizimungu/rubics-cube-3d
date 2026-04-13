/**
 * renderer.js — Three.js Scene & Cube Rendering
 *
 * Responsibilities:
 *  - Set up scene, camera, lights, renderer
 *  - Build 3D cubelets from server state data
 *  - Animate slice rotations smoothly
 *  - Expose: initRenderer(), buildCubeFromState(), animateSlice()
 */

const Renderer = (() => {
  let scene, camera, renderer;

  // ── Init Three.js scene ──────────────────────────────────────────────
  function init(canvas, wrapEl) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08090f);

    const W = wrapEl.clientWidth;
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(3.8, 3.4, 5.2);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(W, W);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 0.55);
    sun.position.set(6, 10, 6);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x4060ff, 0.2);
    fill.position.set(-6, -4, -6);
    scene.add(fill);

    // Handle window resize
    window.addEventListener("resize", () => {
      const W2 = wrapEl.clientWidth;
      renderer.setSize(W2, W2);
    });

    startRenderLoop();
  }

  function startRenderLoop() {
    function tick() {
      requestAnimationFrame(tick);
      renderer.render(scene, camera);
    }
    tick();
  }

  // ── Face label sprites ───────────────────────────────────────────────
  let axisLabels = [];

  function createTextSprite(text, hexColor) {
    const canvas = document.createElement("canvas");
    canvas.width  = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    // Background circle
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fill();

    // Letter
    ctx.font         = "bold 68px Arial";
    ctx.fillStyle    = "#" + hexColor.toString(16).padStart(6, "0");
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 66);

    const texture = new THREE.CanvasTexture(canvas);
    const mat     = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite  = new THREE.Sprite(mat);
    sprite.scale.set(0.75, 0.75, 0.75);
    return sprite;
  }

  function buildAxisLabels(n, state) {
    axisLabels.forEach(s => scene.remove(s));
    axisLabels = [];

    const gap    = 1.05;
    const offset = (n - 1) / 2;
    const extent = offset * gap + 1.25;   // just past the outermost face

    // For odd cubes: exact center sticker. For even cubes: inner-center corner.
    const mid = Math.floor((n - 1) / 2);

    function centerColor(x, y, z, faceIdx) {
      const c = state.cubelets.find(c => c.x === x && c.y === y && c.z === z);
      return c ? c.colors[faceIdx] : 0xffffff;
    }

    const labels = [
      { text: "U", color: centerColor(mid, n-1, mid, 2), pos: [  0,  extent,  0      ] },
      { text: "D", color: centerColor(mid, 0,   mid, 3), pos: [  0, -extent,  0      ] },
      { text: "F", color: centerColor(mid, mid, n-1, 4), pos: [  0,  0,       extent ] },
      { text: "B", color: centerColor(mid, mid, 0,   5), pos: [  0,  0,      -extent ] },
      { text: "R", color: centerColor(n-1, mid, mid, 0), pos: [  extent,  0,  0      ] },
      { text: "L", color: centerColor(0,   mid, mid, 1), pos: [ -extent,  0,  0      ] },
    ];

    labels.forEach(({ text, color, pos }) => {
      const sprite = createTextSprite(text, color);
      sprite.position.set(...pos);
      scene.add(sprite);
      axisLabels.push(sprite);
    });
  }

  // ── Build cubelets from server state ────────────────────────────────
  let meshes = [];   // { mesh, serverX, serverY, serverZ }

  function buildCubeFromState(state) {
    // Clear old meshes
    meshes.forEach(m => scene.remove(m.mesh));
    meshes = [];

    const n = state.size;
    const gap = 1.05;
    const offset = (n - 1) / 2;

    state.cubelets.forEach(cubelet => {
      const geo  = new THREE.BoxGeometry(0.94, 0.94, 0.94);
      const mats = cubelet.colors.map(hex =>
        new THREE.MeshLambertMaterial({ color: hex })
      );
      const mesh = new THREE.Mesh(geo, mats);
      mesh.position.set(
        (cubelet.x - offset) * gap,
        (cubelet.y - offset) * gap,
        (cubelet.z - offset) * gap
      );
      scene.add(mesh);
      meshes.push({ mesh, sx: cubelet.x, sy: cubelet.y, sz: cubelet.z });
    });

    buildAxisLabels(n, state);
  }

  // ── Animate a slice rotation, then apply new state ───────────────────
  function animateSlice(axis, layer, direction, newState, onDone) {
    // Gather meshes in this slice
    const axisMap = { x: "sx", y: "sy", z: "sz" };
    const sliceMeshes = meshes.filter(m => m[axisMap[axis]] === layer);

    // Create pivot
    const pivot = new THREE.Object3D();
    scene.add(pivot);
    sliceMeshes.forEach(m => {
      pivot.add(m.mesh);
      m.mesh.position.sub(pivot.position);
    });

    const totalAngle = direction * Math.PI / 2;
    const axis3 = new THREE.Vector3(
      axis === "x" ? 1 : 0,
      axis === "y" ? 1 : 0,
      axis === "z" ? 1 : 0
    );

    let progress = 0;
    const speed  = 0.075;

    function step() {
      const delta = Math.min(speed, Math.abs(totalAngle) - progress);
      pivot.rotateOnAxis(axis3, direction > 0 ? delta : -delta);
      progress += delta;

      if (progress >= Math.abs(totalAngle) - 0.001) {
        // Snap: detach from pivot, re-attach to scene
        sliceMeshes.forEach(m => {
          m.mesh.applyMatrix4(pivot.matrix);
          scene.add(m.mesh);
        });
        scene.remove(pivot);

        // Rebuild from authoritative server state
        buildCubeFromState(newState);
        if (onDone) onDone();
      } else {
        requestAnimationFrame(step);
      }
    }
    step();
  }

  // ── Camera access (for orbit controls) ──────────────────────────────
  function getCamera()   { return camera; }
  function getRenderer() { return renderer; }

  return { init, buildCubeFromState, animateSlice, getCamera, getRenderer };
})();

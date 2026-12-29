import * as THREE from 'three';
import { QUALITY, detectQuality, createEngine } from './engine.js';
import { createSpaceScene } from './space-scene.js';

const canvas = document.getElementById('space');
const loaderScreen = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const qualityButton = document.getElementById('quality');
const MODES = ['auto', 'low', 'balanced', 'high'];

function readMode() {
  try {
    const saved = localStorage.getItem('saturn-quality');
    return MODES.includes(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

function start() {
  let mode = readMode();
  let level = mode === 'auto' ? detectQuality() : mode;

  const { renderer, scene, camera } = createEngine(canvas, level);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (url, done, total) => {
    loaderText.textContent = `Preparing the expedition… ${Math.round(done / total * 100)}%`;
  };
  manager.onLoad = () => { loaderScreen.hidden = true; };
  setTimeout(() => { loaderScreen.hidden = true; }, 10000);

  const space = createSpaceScene(scene, manager, () => {
    document.querySelector('.hud span').textContent =
      'An Earth texture did not load. Refresh to retry.';
  });

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio, QUALITY[level].pixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    space.setQuality(QUALITY[level], pixelRatio);
    space.layout(camera.aspect);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const label = () => {
    const name = mode === 'auto' ? `Auto (${level})` : mode;
    qualityButton.textContent = `Quality: ${name}`;
  };
  qualityButton.addEventListener('click', () => {
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    level = mode === 'auto' ? detectQuality() : mode;
    try { localStorage.setItem('saturn-quality', mode); } catch { /* storage blocked */ }
    resize();
    label();
  });
  label();

  // Smooth drag-to-look camera
  const target = { yaw: 0, pitch: 0 };
  let pointer = null;
  let lastTap = 0;

  canvas.addEventListener('pointerdown', e => {
    if (pointer) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (e.timeStamp - lastTap < 300) target.yaw = target.pitch = 0;
    lastTap = e.timeStamp;
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    target.yaw = THREE.MathUtils.clamp(target.yaw + (e.clientX - pointer.x) * 0.003, -1.2, 1.2);
    target.pitch = THREE.MathUtils.clamp(target.pitch + (e.clientY - pointer.y) * 0.003, -0.7, 0.7);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  const release = e => {
    if (pointer && e.pointerId === pointer.id) pointer = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    window.showError('The 3D view was interrupted. Tap Try again.');
  });

  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1;
  let previous = 0;
  let frames = 0;
  let elapsed = 0;

  renderer.setAnimationLoop(now => {
    const time = now / 1000;
    const delta = previous ? Math.min(time - previous, 0.05) : 0;
    previous = time;

    const ease = 1 - Math.exp(-8 * delta);
    camera.rotation.y += (target.yaw - camera.rotation.y) * ease;
    camera.rotation.x += (target.pitch - camera.rotation.x) * ease;

    space.update(delta, time, motion);
    renderer.render(scene, camera);

    // In Auto mode, step down one level if the frame rate stays low
    if (mode === 'auto' && loaderScreen.hidden) {
      frames++;
      elapsed += delta;
      if (elapsed > 4) {
        if (frames / elapsed < 40 && level !== 'low') {
          level = level === 'high' ? 'balanced' : 'low';
          resize();
          label();
        }
        frames = 0;
        elapsed = 0;
      }
    }
  });

  window.appStarted = true;
}

try {
  start();
} catch (error) {
  console.error(error);
  window.showError('3D could not start on this browser. Please try the latest Chrome.');
}

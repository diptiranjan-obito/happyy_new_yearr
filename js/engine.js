import * as THREE from 'three';

export const QUALITY = {
  low:      { pixelRatio: 1,   stars: 1200, dust: 0 },
  balanced: { pixelRatio: 1.5, stars: 2500, dust: 80 },
  high:     { pixelRatio: 2,   stars: 4500, dust: 180 }
};

export function detectQuality() {
  const memory = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (memory <= 3 || cores <= 4) return 'low';
  if (memory >= 8 && cores >= 8) return 'high';
  return 'balanced';
}

export function createEngine(canvas, level) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: level !== 'low',
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x070a1c);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
  camera.rotation.order = 'YXZ';

  return { renderer, scene, camera };
}

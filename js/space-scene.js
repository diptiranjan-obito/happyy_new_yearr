import * as THREE from 'three';

const TEXTURES = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r188/examples/textures/planets/';

function createPoints(count, minRadius, maxRadius, minSize, maxSize, opacity) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const palette = [0xfff8e8, 0xfff8e8, 0xd9ccff, 0xffdc9e].map(c => new THREE.Color(c));
  const point = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    point.randomDirection().multiplyScalar(THREE.MathUtils.randFloat(minRadius, maxRadius));
    point.toArray(positions, i * 3);
    palette[i % palette.length].toArray(colors, i * 3);
    sizes[i] = THREE.MathUtils.randFloat(minSize, maxSize);
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.75 + 0.25 * sin(uTime * 1.5 + aPhase);
        gl_PointSize = aSize * uPixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = smoothstep(0.5, 0.1, d) * vTwinkle * uOpacity;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  return new THREE.Points(geometry, material);
}

function createAtmosphere(radius) {
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float edge = clamp(-dot(normalize(vNormal), normalize(vView)) / 0.45, 0.0, 1.0);
        gl_FragColor = vec4(0.45, 0.62, 1.0, edge * edge * 0.9);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 48, 32), material);
}

export function createSpaceScene(scene, manager, onTextureError) {
  const loader = new THREE.TextureLoader(manager);
  const radius = 1.9;
  const earth = new THREE.Group();
  earth.rotation.z = 0.4;

  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshLambertMaterial({ color: 0x2b5c9e })
  );
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.012, 48, 32),
    new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false })
  );
  clouds.visible = false;

  const load = (file, apply) => loader.load(
    TEXTURES + file,
    texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      apply(texture);
    },
    undefined,
    onTextureError
  );

  load('earth_atmos_2048.jpg', texture => {
    surface.material.map = texture;
    surface.material.color.set(0xffffff);
    surface.material.needsUpdate = true;
  });
  load('earth_clouds_1024.png', texture => {
    clouds.material.map = texture;
    clouds.material.needsUpdate = true;
    clouds.visible = true;
  });

  earth.add(surface, clouds, createAtmosphere(radius));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
  sun.position.set(-5, 3, 4);

  const stars = createPoints(4500, 90, 140, 1.2, 3.2, 1);
  const dust = createPoints(180, 4, 14, 1, 2.5, 0.4);

  scene.add(earth, sun, new THREE.AmbientLight(0x6d63a8, 0.5), stars, dust);

  return {
    setQuality(settings, pixelRatio) {
      stars.geometry.setDrawRange(0, settings.stars);
      dust.geometry.setDrawRange(0, settings.dust);
      stars.material.uniforms.uPixelRatio.value = pixelRatio;
      dust.material.uniforms.uPixelRatio.value = pixelRatio;
    },
    layout(aspect) {
      const halfWidth = 12 * Math.tan(THREE.MathUtils.degToRad(27.5)) * aspect;
      if (aspect < 1) {
        earth.position.set(0, -1.2, -12);
        earth.scale.setScalar(Math.min(1, (halfWidth * 0.75) / radius));
      } else {
        earth.position.set(Math.min(4, halfWidth * 0.4), -0.5, -12);
        earth.scale.setScalar(1);
      }
    },
    update(delta, time, motion) {
      surface.rotation.y += delta * 0.04 * motion;
      clouds.rotation.y += delta * 0.055 * motion;
      dust.rotation.y += delta * 0.012 * motion;
      stars.material.uniforms.uTime.value = time * motion;
      dust.material.uniforms.uTime.value = time * motion;
    }
  };
}

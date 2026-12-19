/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared Three.js PBR & Speed Visual Effects module.
 * Designed via Codex + DeepSeek collaboration and integrated for Three.js r180:
 * 1. Procedural IBL environment (PMREMGenerator + RoomEnvironment) for crisp metallic/clearcoat reflections.
 * 2. Procedural CanvasTexture bump & roughness maps for asphalt and offroad dirt tracks.
 * 3. Zero-allocation camera-attached 3D SpeedLines / boost wind-streaks.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface DisposableHandle {
  dispose(): void;
}

/**
 * Generates a RoomEnvironment PMREM once per WebGLRenderer lifetime and binds it to `scene.environment`.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  intensity = 0.75
): DisposableHandle {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const renderTarget = pmrem.fromScene(roomEnv, 0.04);

  scene.environment = renderTarget.texture;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = intensity;
  }

  return {
    dispose() {
      if (scene.environment === renderTarget.texture) {
        scene.environment = null;
      }
      renderTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    },
  };
}

export type RoadSurfaceKind = 'asphalt' | 'dirt';

export interface RoadSurfaceMaps extends DisposableHandle {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedurally creates tileable bump & roughness CanvasTextures for asphalt or offroad dirt.
 * Uses zero external image files and supports anisotropic filtering.
 */
export function createProceduralRoadMaps(
  kind: RoadSurfaceKind,
  maxAnisotropy = 4
): RoadSurfaceMaps {
  const size = 256;
  const rand = mulberry32(kind === 'asphalt' ? 0xa5f017 : 0xd17701);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (bCtx && rCtx) {
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bd = bImg.data;
    const rd = rImg.data;

    const baseRough = kind === 'asphalt' ? 198 : 228;
    const roughAmp = kind === 'asphalt' ? 34 : 24;
    const bumpAmp = kind === 'asphalt' ? 42 : 70;

    for (let i = 0; i < bd.length; i += 4) {
      const n = rand() * 2 - 1;
      const bVal = Math.max(0, Math.min(255, Math.round(128 + n * bumpAmp)));
      const rVal = Math.max(120, Math.min(255, Math.round(baseRough - n * roughAmp)));

      bd[i] = bd[i + 1] = bd[i + 2] = bVal;
      bd[i + 3] = 255;

      rd[i] = rd[i + 1] = rd[i + 2] = rVal;
      rd[i + 3] = 255;
    }

    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Subtle aggregate pebbles / grit speckles for tactile road detail
    const pebbles = kind === 'asphalt' ? 520 : 850;
    for (let i = 0; i < pebbles; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const radius = kind === 'asphalt' ? 0.6 + rand() * 1.1 : 1.0 + rand() * 2.4;
      const shade = Math.round(70 + rand() * 150);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.beginPath();
      bCtx.arc(x, y, radius, 0, Math.PI * 2);
      bCtx.fill();

      // Occasional smoother tire-worn sheen patches on asphalt
      if (kind === 'asphalt' && i % 8 === 0) {
        rCtx.fillStyle = 'rgba(145,145,145,0.22)';
        rCtx.beginPath();
        rCtx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  const configureTex = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 180);
    tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    tex.needsUpdate = true;
    return tex;
  };

  const bumpMap = configureTex(bumpCanvas);
  const roughnessMap = configureTex(roughCanvas);

  return {
    bumpMap,
    roughnessMap,
    dispose() {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Camera-attached 3D peripheral speed-lines / electric boost streaks.
 * All buffers are preallocated once; zero GC allocations per frame.
 */
export class SpeedLinesEffect implements DisposableHandle {
  private readonly group = new THREE.Group();
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.LineBasicMaterial;
  private readonly lines: THREE.LineSegments;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly dirsX: Float32Array;
  private readonly dirsY: Float32Array;
  private readonly radii: Float32Array;
  private readonly lengths: Float32Array;
  private readonly offsets: Float32Array;
  private readonly count: number;
  private readonly baseColor = new THREE.Color(0xe0f2fe);
  private readonly boostColor = new THREE.Color(0x38bdf8);
  private phase = 0;

  constructor(camera: THREE.Camera, count = 84) {
    this.count = count;
    this.dirsX = new Float32Array(count);
    this.dirsY = new Float32Array(count);
    this.radii = new Float32Array(count);
    this.lengths = new Float32Array(count);
    this.offsets = new Float32Array(count);

    const rand = mulberry32(0x5eed11e);
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      // Keep central screen unobstructed; place streaks around peripheral vision
      const radius = 2.1 + Math.sqrt(rand()) * 3.4;
      this.dirsX[i] = Math.cos(angle);
      this.dirsY[i] = Math.sin(angle);
      this.radii[i] = radius;
      this.lengths[i] = 1.0 + rand() * 2.4;
      this.offsets[i] = rand();
    }

    const positions = new Float32Array(count * 6);
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', this.posAttr);

    this.mat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.lines = new THREE.LineSegments(this.geo, this.mat);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 950;
    this.lines.visible = false;

    this.group.add(this.lines);
    camera.add(this.group);
  }

  update(dt: number, speedRatio: number, boostRatio: number): void {
    const clampedSpeed = THREE.MathUtils.clamp(speedRatio, 0, 1.35);
    const clampedBoost = THREE.MathUtils.clamp(boostRatio, 0, 1);

    // Smoothstep fade-in above 50% speed or when boosting
    const rawT = Math.max((clampedSpeed - 0.5) / 0.5, clampedBoost * 0.85);
    const t = THREE.MathUtils.clamp(rawT, 0, 1);
    const fade = t * t * (3 - 2 * t);

    if (fade <= 0.005) {
      this.lines.visible = false;
      this.mat.opacity = 0;
      return;
    }

    this.lines.visible = true;
    this.mat.opacity = fade * (0.28 + 0.42 * clampedBoost);
    this.mat.color.copy(this.baseColor).lerp(this.boostColor, clampedBoost);

    // Advance scroll phase smoothly
    this.phase = (this.phase + dt * (2.6 + clampedSpeed * 5.2 + clampedBoost * 3.0)) % 1000;

    const arr = this.posAttr.array as Float32Array;
    const zNear = -1.2;
    const zFar = -13.5;
    const zSpan = zFar - zNear;
    const stretch = 0.85 + clampedSpeed * 0.75 + clampedBoost * 0.9;

    for (let i = 0; i < this.count; i++) {
      const progress = (this.offsets[i] + this.phase) % 1;
      // Move from far (-13.5) toward near (-1.2) so streaks rush past the player
      const zHead = zFar - progress * zSpan;
      const zTail = zHead - this.lengths[i] * stretch;
      const r = this.radii[i];
      const x = this.dirsX[i] * r;
      const y = this.dirsY[i] * r;

      const idx = i * 6;
      arr[idx] = x;
      arr[idx + 1] = y;
      arr[idx + 2] = zHead;
      arr[idx + 3] = x;
      arr[idx + 4] = y;
      arr[idx + 5] = zTail;
    }

    this.posAttr.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ─── Golden-Hour Sky Dome (Single Draw Call, No EffectComposer) ──────────────

export const GOLDEN_HOUR_HORIZON_HEX = 0xf0b882;

export interface SkyDomeHandle extends DisposableHandle {
  readonly object: THREE.Mesh;
  update(cameraPos: THREE.Vector3): void;
}

/**
 * Single-draw-call Golden-Hour atmospheric Sky Dome with glowing sun disc & Mie halo.
 * Fog is disabled on the dome and the horizon color matches `GOLDEN_HOUR_HORIZON_HEX`.
 */
export function createGoldenHourSkyDome(sunDir: THREE.Vector3): SkyDomeHandle {
  const horizonColor = new THREE.Color(GOLDEN_HOUR_HORIZON_HEX);
  const midSkyColor = new THREE.Color(0x5fa4dc);
  const zenithColor = new THREE.Color(0x1b3f7a);
  const sunColor = new THREE.Color(0xfff1cc);

  const geo = new THREE.SphereGeometry(1800, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uHorizon: { value: horizonColor },
      uMidSky: { value: midSkyColor },
      uZenith: { value: zenithColor },
      uSunColor: { value: sunColor },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uSunDir;
      uniform vec3 uHorizon;
      uniform vec3 uMidSky;
      uniform vec3 uZenith;
      uniform vec3 uSunColor;

      void main() {
        vec3 d = normalize(vDir);
        float y = clamp(d.y, 0.0, 1.0);

        // Smooth atmospheric elevation gradient: warm golden horizon -> clear azure -> deep cobalt zenith
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.32, y));
        col = mix(col, uZenith, smoothstep(0.28, 0.92, y));

        // Warm horizon band glow near the sun azimuth
        float sunCos = max(dot(d, uSunDir), 0.0);
        float horizonBand = exp(-y * 7.5);
        col += vec3(0.32, 0.16, 0.04) * horizonBand * (0.35 + 0.65 * pow(sunCos, 3.0));

        // Crisp sun disc + soft Mie scattering halo (fake bloom, zero extra render pass)
        float sunDisc = smoothstep(0.9991, 0.99965, sunCos);
        float sunHalo = pow(sunCos, 42.0) * 0.55 + pow(sunCos, 9.0) * 0.22;
        col += uSunColor * (sunDisc * 2.4 + sunHalo);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  return {
    object: mesh,
    update(cameraPos: THREE.Vector3) {
      mesh.position.copy(cameraPos);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ─── Shared Radial Glow Texture & Fake Glow Sprite Helper ────────────────────

/**
 * Creates an instance-owned 128x128 radial falloff CanvasTexture for additive Fake Glow sprites.
 * Caller owns disposal once during renderer teardown.
 */
export function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.20)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createFakeGlowSprite(
  glowTex: THREE.Texture,
  colorHex: number,
  scale: number,
  opacity = 0.8
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: glowTex,
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

// ─── Dual-Pool Rear-Wheel Dust & Electric Boost Trail (60 FPS Zero-Alloc) ────

interface ParticlePool {
  readonly max: number;
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  readonly col: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly geo: THREE.BufferGeometry;
  readonly mat: THREE.PointsMaterial;
  readonly points: THREE.Points;
  cursor: number;
}

function createParticlePool(
  max: number,
  map: THREE.Texture,
  size: number,
  blending: THREE.Blending,
  opacity: number
): ParticlePool {
  const pos = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const maxLife = new Float32Array(max);

  // Park inactive particles far below the world
  for (let i = 0; i < max; i++) {
    pos[i * 3 + 1] = -9999;
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(col, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);

  const mat = new THREE.PointsMaterial({
    size,
    map,
    transparent: true,
    opacity,
    vertexColors: true,
    blending,
    depthTest: true,
    depthWrite: false,
    sizeAttenuation: true,
    toneMapped: blending !== THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = blending === THREE.AdditiveBlending ? 12 : 10;

  return { max, pos, vel, col, life, maxLife, geo, mat, points, cursor: 0 };
}

/**
 * Dual-blend rear-wheel trail:
 * - Dust/road-spray pool (NormalBlending) for grounded sunlit dust puffs
 * - Electric boost spark pool (AdditiveBlending) for vivid cyan motor-boost energy
 */
export class WheelTrailFX implements DisposableHandle {
  readonly group = new THREE.Group();
  private readonly dust: ParticlePool;
  private readonly sparks: ParticlePool;
  private dustAcc = 0;
  private sparkAcc = 0;

  constructor(glowTex: THREE.Texture) {
    this.dust = createParticlePool(84, glowTex, 0.52, THREE.NormalBlending, 0.55);
    this.sparks = createParticlePool(64, glowTex, 0.34, THREE.AdditiveBlending, 0.92);
    this.group.add(this.dust.points, this.sparks.points);
  }

  private spawn(
    pool: ParticlePool,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    ttl: number
  ): void {
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.max;
    const o = i * 3;
    pool.pos[o] = x;
    pool.pos[o + 1] = y;
    pool.pos[o + 2] = z;
    pool.vel[o] = vx;
    pool.vel[o + 1] = vy;
    pool.vel[o + 2] = vz;
    pool.col[o] = r;
    pool.col[o + 1] = g;
    pool.col[o + 2] = b;
    pool.life[i] = ttl;
    pool.maxLife[i] = ttl;
  }

  private stepPool(pool: ParticlePool, dt: number, gravity: number, drag: number, fadeR: number, fadeG: number, fadeB: number): void {
    const pos = pool.pos;
    const vel = pool.vel;
    const col = pool.col;
    const life = pool.life;
    const maxLife = pool.maxLife;
    const damp = Math.exp(-drag * dt);

    for (let i = 0; i < pool.max; i++) {
      const rem = life[i];
      if (rem <= 0) continue;
      const next = rem - dt;
      life[i] = next;
      const o = i * 3;
      if (next <= 0) {
        pos[o + 1] = -9999;
        col[o] = 0;
        col[o + 1] = 0;
        col[o + 2] = 0;
        continue;
      }
      vel[o] *= damp;
      vel[o + 1] = (vel[o + 1] + gravity * dt) * damp;
      vel[o + 2] *= damp;

      pos[o] += vel[o] * dt;
      pos[o + 1] += vel[o + 1] * dt;
      pos[o + 2] += vel[o + 2] * dt;

      const k = next / maxLife[i];
      col[o] = fadeR * k;
      col[o + 1] = fadeG * k;
      col[o + 2] = fadeB * k;
    }

    (pool.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (pool.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  update(
    dt: number,
    emitPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
    speed01: number,
    isBoosting: boolean,
    isOffroad: boolean
  ): void {
    const clampedDt = Math.min(dt, 0.05);

    // 1. Spawn rear-wheel dust / road spray when moving briskly
    if (speed01 > 0.28) {
      const rate = isOffroad ? 26 + speed01 * 42 : 10 + speed01 * 22;
      this.dustAcc += rate * clampedDt;
      const dR = isOffroad ? 0.78 : 0.72;
      const dG = isOffroad ? 0.56 : 0.68;
      const dB = isOffroad ? 0.36 : 0.62;

      while (this.dustAcc >= 1) {
        this.dustAcc -= 1;
        const jx = (Math.random() - 0.5) * 0.22;
        const jz = (Math.random() - 0.5) * 0.22;
        const backSpeed = 1.6 + speed01 * 3.4;
        this.spawn(
          this.dust,
          emitPos.x + jx,
          emitPos.y + 0.06,
          emitPos.z + jz,
          -forwardDir.x * backSpeed + (Math.random() - 0.5) * 0.9,
          0.55 + Math.random() * 0.9,
          -forwardDir.z * backSpeed + (Math.random() - 0.5) * 0.9,
          dR,
          dG,
          dB,
          isOffroad ? 0.55 + Math.random() * 0.3 : 0.35 + Math.random() * 0.2
        );
      }
    }

    // 2. Spawn vivid electric-cyan boost sparks when motor boost is active
    if (isBoosting && speed01 > 0.12) {
      this.sparkAcc += (32 + speed01 * 45) * clampedDt;
      while (this.sparkAcc >= 1) {
        this.sparkAcc -= 1;
        const jx = (Math.random() - 0.5) * 0.18;
        const jy = 0.08 + Math.random() * 0.24;
        const jz = (Math.random() - 0.5) * 0.18;
        const backSpeed = 3.2 + speed01 * 6.0;
        this.spawn(
          this.sparks,
          emitPos.x + jx,
          emitPos.y + jy,
          emitPos.z + jz,
          -forwardDir.x * backSpeed + (Math.random() - 0.5) * 1.4,
          0.4 + Math.random() * 1.2,
          -forwardDir.z * backSpeed + (Math.random() - 0.5) * 1.4,
          0.22,
          0.92,
          1.0,
          0.28 + Math.random() * 0.22
        );
      }
    }

    const dFadeR = isOffroad ? 0.78 : 0.72;
    const dFadeG = isOffroad ? 0.56 : 0.68;
    const dFadeB = isOffroad ? 0.36 : 0.62;
    this.stepPool(this.dust, clampedDt, 0.35, 2.2, dFadeR, dFadeG, dFadeB);
    this.stepPool(this.sparks, clampedDt, -1.8, 1.8, 0.25, 0.92, 1.0);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.dust.geo.dispose();
    this.dust.mat.dispose();
    this.sparks.geo.dispose();
    this.sparks.mat.dispose();
  }
}


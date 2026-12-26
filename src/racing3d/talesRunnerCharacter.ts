/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared TalesRunner Classic Anime 3D character helpers for Gaming Kwanjai.
 * Designed with DeepSeek V4 Pro & audited by ChatGPT/Codex (gpt-6.3-astra):
 * - 3-step cel/toon DataTexture gradient ramp (single owner per renderer/viewer)
 * - Thin #1e293b BackSide ink outlines on closed character meshes only (castShadow = false)
 * - Sculpted anime jawline head geometry
 * - 3D-thickness articulated flowing runner scarf & translucent glowing mini energy wings
 */

import * as THREE from 'three';

/**
 * Creates a crisp 3-step anime cel-shading gradient map (NearestFilter, no mipmaps).
 * Caller owns disposal once during renderer/viewer teardown.
 */
export function createAnimeToonGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([155, 218, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Attaches a thin cel-shaded ink outline shell to a closed character mesh.
 * Never casts or receives shadows; never applied to realistic e-bike or world geometry.
 */
export function addAnimeOutline(
  mesh: THREE.Mesh,
  scale = 1.032,
  color = 0x1e293b
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.name = '__anime_outline';
  mesh.add(outline);
  return outline;
}

/**
 * Sculpted TalesRunner-style anime head geometry:
 * Softly tapered cute jawline (y < -0.06*r/0.205) with gentle rounded cheeks.
 */
export function createAnimeHeadGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 24, 20);
  const pos = geo.attributes.position;
  const s = radius / 0.205;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    if (y < -0.055 * s) {
      const t = Math.min(1, (-y - 0.055 * s) / (0.145 * s));
      pos.setXYZ(i, x * (1 - 0.24 * t), y, z + 0.036 * s * t * t);
    } else if (y > -0.055 * s && y < 0.04 * s) {
      const cheek = Math.exp(
        -((x * x) / (0.026 * s * s) + ((z - 0.05 * s) * (z - 0.05 * s)) / (0.042 * s * s))
      );
      pos.setXYZ(i, x * (1 + 0.09 * cheek), y, z * (1 + 0.05 * cheek));
    }
  }

  geo.computeVertexNormals();
  return geo;
}

export interface ScarfHandle {
  group: THREE.Group;
  update(elapsedSec: number, speed01: number, steerYaw: number): void;
}

/**
 * Builds a TalesRunner signature flowing runner scarf (neck wrap + 2 articulated 3-segment tails
 * with real 3D thickness so BackSide outlines never z-fight).
 */
export function buildTalesRunnerScarf(
  colorHex: number,
  gradientMap: THREE.DataTexture,
  scale = 1.0
): ScarfHandle {
  const group = new THREE.Group();
  const scarfMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap });
  const stripeMat = new THREE.MeshToonMaterial({ color: 0xfef08a, gradientMap });

  // Snug neck wrap ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.125 * scale, 0.036 * scale, 10, 20),
    scarfMat
  );
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.castShadow = true;
  addAnimeOutline(collar, 1.045);
  group.add(collar);

  const buildTail = (sideSign: number, lengthMul: number) => {
    const segs: THREE.Group[] = [];
    let parent: THREE.Object3D = group;
    const segLen = 0.115 * scale * lengthMul;

    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      if (i === 0) {
        pivot.position.set(sideSign * 0.05 * scale, -0.01 * scale, -0.11 * scale);
      } else {
        pivot.position.set(0, 0, -segLen);
      }

      const w = (0.068 - i * 0.008) * scale;
      const h = 0.022 * scale; // Real 3D thickness prevents BackSide coplanar flicker
      const segMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, segLen),
        i === 2 ? stripeMat : scarfMat
      );
      segMesh.position.set(0, 0, -segLen * 0.5);
      segMesh.castShadow = true;
      addAnimeOutline(segMesh, 1.06);
      pivot.add(segMesh);

      parent.add(pivot);
      segs.push(pivot);
      parent = pivot;
    }
    return segs;
  };

  const tailL = buildTail(1, 1.05);
  const tailR = buildTail(-1, 0.92);

  return {
    group,
    update(elapsedSec: number, speed01: number, steerYaw: number) {
      const clampedSpd = THREE.MathUtils.clamp(speed01, 0, 1.3);
      const clampedSteer = THREE.MathUtils.clamp(steerYaw, -0.45, 0.45);
      const freq = 5.5 + clampedSpd * 9.5;
      const amp = 0.09 + clampedSpd * 0.24;

      // Base droop when idle -> lifts horizontally behind rider as speed increases
      const basePitch = THREE.MathUtils.lerp(-0.62, 0.12, Math.min(1, clampedSpd * 1.15));

      tailL.forEach((seg, idx) => {
        const wave = Math.sin(elapsedSec * freq - idx * 1.15);
        seg.rotation.x = (idx === 0 ? basePitch : 0) + wave * amp * (0.6 + idx * 0.35);
        seg.rotation.y =
          (idx === 0 ? 0.14 - clampedSteer * 0.45 : -clampedSteer * 0.18) +
          Math.cos(elapsedSec * freq * 0.7 - idx) * amp * 0.45;
      });

      tailR.forEach((seg, idx) => {
        const wave = Math.sin(elapsedSec * freq - idx * 1.15 + 0.9);
        seg.rotation.x = (idx === 0 ? basePitch - 0.08 : 0) + wave * amp * (0.6 + idx * 0.35);
        seg.rotation.y =
          (idx === 0 ? -0.14 - clampedSteer * 0.45 : -clampedSteer * 0.18) +
          Math.cos(elapsedSec * freq * 0.7 - idx + 0.9) * amp * 0.45;
      });
    },
  };
}

export interface EnergyWingsHandle {
  group: THREE.Group;
  update(elapsedSec: number, speed01: number): void;
}

/**
 * Builds translucent glowing miniature TalesRunner crystal/fairy energy wings
 * flanking the rider's mini backpack (transparent, depthWrite: false, depthTest: true).
 */
export function buildMiniEnergyWings(accentHex: number, scale = 1.0): EnergyWingsHandle {
  const group = new THREE.Group();

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.11 * scale, 0.14 * scale, 0.24 * scale, 0.16 * scale);
  wingShape.quadraticCurveTo(0.20 * scale, 0.04 * scale, 0.14 * scale, -0.02 * scale);
  wingShape.quadraticCurveTo(0.08 * scale, -0.06 * scale, 0, -0.03 * scale);
  wingShape.closePath();

  const wingGeo = new THREE.ShapeGeometry(wingShape);
  const wingMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(0.075 * scale, 0.03 * scale, -0.03 * scale);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWingPivot.add(leftWing);
  group.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(-0.075 * scale, 0.03 * scale, -0.03 * scale);
  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.scale.x = -1;
  rightWingPivot.add(rightWing);
  group.add(rightWingPivot);

  return {
    group,
    update(elapsedSec: number, speed01: number) {
      const spd = THREE.MathUtils.clamp(speed01, 0, 1.3);
      const flap = Math.sin(elapsedSec * (4.5 + spd * 8.0)) * (0.14 + spd * 0.18);
      leftWingPivot.rotation.y = -0.38 - flap;
      rightWingPivot.rotation.y = 0.38 + flap;
      wingMat.opacity = 0.58 + 0.22 * (0.5 + 0.5 * Math.sin(elapsedSec * 5.0));
    },
  };
}

// ─── TalesRunner V2 Reference Palette & Outfit Builders (~5.5-head slender) ──

export const TALESRUNNER_V2_PALETTE = {
  male: {
    beanie: 0xfafafa,
    hairDark: 0x1c2833,
    hairHighlight: 0x2e4053,
    skin: 0xfad7a1,
    shirt: 0xf4f6f7,
    yoke: 0x17202a,
    overalls: 0x212f3d,
    jeans: 0x2c3e50,
    buckle: 0xbfc9ca,
    sneaker: 0x99a3a4,
    watch: 0x34495e,
  },
  female: {
    hairBase: 0x5d4037,
    hairHighlight: 0x8d6e63,
    bow: 0x111111,
    skin: 0xfdebd0,
    irisTop: 0x0097a7,
    irisBottom: 0x00bcd4,
    lash: 0x111111,
    topYellow: 0xf1c40f,
    sleeveStripe: 0x212f3d,
    pinafore: 0x1b2631,
    buckle: 0xbfc9ca,
    sockPink: 0xf4c2d7,
    shoeBrown: 0x4e342e,
  },
} as const;

/**
 * Male white beanie + dark-blue swept layered hair bangs.
 * Parent to headGroup (local head radius = 0.205 * scale).
 */
export function buildMaleBeanieAndHair(
  gradientMap: THREE.DataTexture,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();
  const beanieMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.male.beanie, gradientMap });
  const hairMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.male.hairDark, gradientMap });
  const hairHiMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.male.hairHighlight, gradientMap });

  // White knitted beanie dome
  const beanieDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.222 * scale, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    beanieMat
  );
  beanieDome.position.set(0, 0.04 * scale, -0.01 * scale);
  beanieDome.rotation.x = -0.18;
  beanieDome.castShadow = true;
  addAnimeOutline(beanieDome, 1.028);
  group.add(beanieDome);

  // Ribbed white beanie cuff rim
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.208 * scale, 0.028 * scale, 8, 24),
    beanieMat
  );
  cuff.rotation.x = Math.PI / 2 - 0.18;
  cuff.position.set(0, 0.085 * scale, -0.005 * scale);
  addAnimeOutline(cuff, 1.03);
  group.add(cuff);

  // Dark-blue layered swept bangs framing forehead
  for (let i = 0; i < 5; i++) {
    const bang = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022 * scale, 0.095 * scale, 6, 8),
      i === 1 || i === 3 ? hairHiMat : hairMat
    );
    const xOff = (-0.095 + i * 0.046) * scale;
    bang.position.set(xOff, (0.085 - Math.abs(i - 2) * 0.01) * scale, (0.175 + (1 - Math.abs(i - 2) * 0.25) * 0.022) * scale);
    bang.rotation.z = -0.36;
    bang.rotation.x = 0.12;
    group.add(bang);
  }

  // Side locks near ears
  [-1, 1].forEach((side) => {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.026 * scale, 0.11 * scale, 6, 8), hairMat);
    lock.position.set(side * 0.18 * scale, 0.0 * scale, 0.04 * scale);
    lock.rotation.z = side * 0.18;
    group.add(lock);
  });

  return group;
}

/**
 * Female brown wavy shoulder-length layered hair + black top ribbon bow.
 * Parent to headGroup (local head radius = 0.205 * scale).
 */
export function buildFemaleWavyHairAndBow(
  gradientMap: THREE.DataTexture,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();
  const hairMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.female.hairBase, gradientMap });
  const hairHiMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.female.hairHighlight, gradientMap });
  const bowMat = new THREE.MeshToonMaterial({ color: TALESRUNNER_V2_PALETTE.female.bow, gradientMap });

  // Crown hair cap
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.218 * scale, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  cap.position.set(0, 0.018 * scale, -0.015 * scale);
  cap.castShadow = true;
  addAnimeOutline(cap, 1.028);
  group.add(cap);

  // Soft parted wavy front bangs
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1;
    const bang = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.024 * scale, 0.088 * scale, 6, 8),
      i === 1 || i === 2 ? hairHiMat : hairMat
    );
    bang.position.set(side * (0.042 + (i % 2) * 0.052) * scale, 0.082 * scale, 0.172 * scale);
    bang.rotation.z = side * 0.34;
    group.add(bang);
  }

  // Wavy shoulder-length back/side layers
  [-1, 1].forEach((side) => {
    for (let s = 0; s < 3; s++) {
      const wave = new THREE.Mesh(
        new THREE.CapsuleGeometry((0.042 - s * 0.005) * scale, 0.11 * scale, 6, 8),
        s === 1 ? hairHiMat : hairMat
      );
      wave.position.set(
        side * (0.165 + s * 0.012) * scale,
        (-0.02 - s * 0.075) * scale,
        (-0.04 - s * 0.03) * scale
      );
      wave.rotation.z = side * (s % 2 === 0 ? -0.18 : 0.22);
      wave.castShadow = true;
      group.add(wave);
    }
  });

  // Top black ribbon bow (solid 3D loops, thin outline omitted to prevent z-fighting)
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0.01 * scale, 0.225 * scale, 0.055 * scale);
  bowGroup.rotation.x = -0.22;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022 * scale, 8, 8), bowMat);
  bowGroup.add(knot);
  [-1, 1].forEach((side) => {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.082 * scale, 0.036 * scale, 0.026 * scale), bowMat);
    loop.position.set(side * 0.05 * scale, 0.01 * scale, 0);
    loop.rotation.z = side * 0.38;
    bowGroup.add(loop);
  });
  group.add(bowGroup);

  return group;
}

/**
 * Overall straps & silver buckles overlay (parent to torsoGroup; thin outline omitted for clean edges).
 */
export function buildOverallStrapsAndBuckles(
  strapHex: number,
  buckleHex: number,
  gradientMap: THREE.DataTexture,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();
  const strapMat = new THREE.MeshToonMaterial({ color: strapHex, gradientMap });
  const buckleMat = new THREE.MeshStandardMaterial({ color: buckleHex, metalness: 0.78, roughness: 0.28 });

  [-1, 1].forEach((side) => {
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.034 * scale, 0.26 * scale, 0.23 * scale),
      strapMat
    );
    strap.position.set(side * 0.095 * scale, 0.255 * scale, 0.0);
    group.add(strap);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.042 * scale, 0.028 * scale, 0.02 * scale),
      buckleMat
    );
    buckle.position.set(side * 0.095 * scale, 0.20 * scale, 0.122 * scale);
    group.add(buckle);
  });

  return group;
}

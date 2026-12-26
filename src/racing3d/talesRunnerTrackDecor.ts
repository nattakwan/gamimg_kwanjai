/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TalesRunner Fairytale Forest Track Decor (Scene 13: flat_sprint & endurance_route)
 * Adds storybook fairytale charm while preserving 60 FPS mobile performance:
 * 1. Fairytale warm-cream stepping-stone & emerald grass road texture (flat_sprint)
 * 2. Giant Twisted Vine / Beanstalk Arches spanning overhead with lime leaf clusters
 * 3. Dual-Tone Stylized Conical Trees (Deep Emerald + Autumn Gold/Orange)
 * 4. Trackside Yellow/Orange Wildflowers & Glossy Orange Pumpkins
 * 5. Tilted Wooden Storybook Picture-Frame Billboards
 * 6. Floating Golden/Pastel Sparkle Particles (<= 96 points, zero per-frame allocations)
 */

import * as THREE from 'three';

export interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface TalesRunnerDecorHandle {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedurally creates a bright TalesRunner-style fairytale stepping-stone path
 * embedded in lush emerald grass for `flat_sprint`.
 */
export function createFairytaleSteppingStoneTexture(
  repeatY = 48,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const rand = seededRand(0x7a1e5f01);

    // 1. Lush emerald grass base
    const grassGrad = ctx.createLinearGradient(0, 0, size, 0);
    grassGrad.addColorStop(0, '#16A34A');
    grassGrad.addColorStop(0.18, '#22C55E');
    grassGrad.addColorStop(0.5, '#4ADE80');
    grassGrad.addColorStop(0.82, '#22C55E');
    grassGrad.addColorStop(1, '#16A34A');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle grass blades & clover dapple
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 6 + rand() * 10;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(22, 163, 74, 0.45)' : 'rgba(134, 239, 172, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y - len);
      ctx.stroke();
    }

    // 2. Soft sandy-cream path bed under stepping stones (center 22%..78%)
    const bedGrad = ctx.createLinearGradient(size * 0.18, 0, size * 0.82, 0);
    bedGrad.addColorStop(0, 'rgba(245, 242, 200, 0.0)');
    bedGrad.addColorStop(0.12, 'rgba(245, 242, 200, 0.55)');
    bedGrad.addColorStop(0.5, 'rgba(255, 251, 224, 0.72)');
    bedGrad.addColorStop(0.88, 'rgba(245, 242, 200, 0.55)');
    bedGrad.addColorStop(1, 'rgba(245, 242, 200, 0.0)');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(size * 0.18, 0, size * 0.64, size);

    // 3. Large warm-cream oval stepping stones down the center corridor
    const stoneRows = 4;
    const rowH = size / stoneRows;
    for (let r = 0; r < stoneRows; r++) {
      const cy = (r + 0.5) * rowH;
      const offsetX = (r % 2 === 0 ? -1 : 1) * 18;
      const cx = size * 0.5 + offsetX;
      const rx = 104 + (rand() - 0.5) * 16;
      const ry = 44 + (rand() - 0.5) * 8;

      // Soft moss/earth rim shadow
      ctx.fillStyle = 'rgba(120, 98, 56, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 3, cy + 5, rx + 5, ry + 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main warm-cream stone
      const stoneGrad = ctx.createRadialGradient(cx - 18, cy - 10, 8, cx, cy, rx);
      stoneGrad.addColorStop(0, '#FFFBE0');
      stoneGrad.addColorStop(0.7, '#F5F2C8');
      stoneGrad.addColorStop(1, '#E5DDA5');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Subtle bevel highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Companion side pebbles
      const sideX = cx + (r % 2 === 0 ? 118 : -118);
      ctx.fillStyle = '#F3EDC0';
      ctx.beginPath();
      ctx.ellipse(sideX, cy + 12, 28, 18, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Tiny yellow & white fairytale daisies along grass borders
    for (let i = 0; i < 42; i++) {
      const isLeft = i % 2 === 0;
      const fx = isLeft ? 14 + rand() * 76 : size - 14 - rand() * 76;
      const fy = rand() * size;
      ctx.fillStyle = rand() > 0.45 ? '#FDE047' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(fx, fy, 3 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createStorybookBillboardTexture(variant: number): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Pastel sky backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (variant % 2 === 0) {
      bg.addColorStop(0, '#93C5FD');
      bg.addColorStop(0.55, '#F9A8D4');
      bg.addColorStop(1, '#FDE68A');
    } else {
      bg.addColorStop(0, '#C084FC');
      bg.addColorStop(0.55, '#F472B6');
      bg.addColorStop(1, '#BBF7D0');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rainbow arc
    const colors = ['#F43F5E', '#F97316', '#FACC15', '#22C55E', '#38BDF8'];
    colors.forEach((c, idx) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.88, 92 - idx * 8, Math.PI, 0);
      ctx.stroke();
    });

    // Rolling fairytale hills
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(w * 0.3, h * 0.96, 110, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(w * 0.75, h * 0.98, 115, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden fairytale star emblem
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant % 2 === 0 ? '★' : '⚡', w * 0.5, h * 0.44);

    // Caption ribbon
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(26, h - 42, w - 52, 26);
    ctx.fillStyle = '#7C2D12';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(variant % 2 === 0 ? 'KWANJAI FAIRY TRAIL' : 'ECO POWER FOREST', w * 0.5, h - 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the TalesRunner Fairytale Forest scenery group for `flat_sprint` & `endurance_route`.
 */
export function buildTalesRunnerTrackDecor(
  sampleAt: (distance: number) => TrackSample,
  trackLength: number,
  roadHalfWidth: number
): TalesRunnerDecorHandle {
  const group = new THREE.Group();
  const rand = seededRand(0x5011a421);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // ── Shared Materials ───────────────────────────────────────────────────────
  const vineMainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c8a1e, roughness: 0.72 }));
  const vineAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7cb518, roughness: 0.65 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.58, side: THREE.DoubleSide }));

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  const emeraldDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.78 }));
  const emeraldBrightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f6b3b, roughness: 0.74 }));
  const autumnOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 }));
  const autumnGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.70 }));

  const pumpkinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.36, metalness: 0.05 }));
  const pumpkinStemMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 }));
  const flowerYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, emissive: 0x713f12, emissiveIntensity: 0.15 }));
  const flowerOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.6, emissive: 0x7c2d12, emissiveIntensity: 0.15 }));

  const woodFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 }));
  const boardTex0 = createStorybookBillboardTexture(0);
  const boardTex1 = createStorybookBillboardTexture(1);
  textures.push(boardTex0, boardTex1);
  const boardArtMat0 = trackMat(new THREE.MeshStandardMaterial({ map: boardTex0, roughness: 0.55 }));
  const boardArtMat1 = trackMat(new THREE.MeshStandardMaterial({ map: boardTex1, roughness: 0.55 }));

  // ── Shared Geometries ──────────────────────────────────────────────────────
  const leafGeo = trackGeo(new THREE.SphereGeometry(0.68, 7, 5));
  leafGeo.scale(1.6, 0.32, 0.85);

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 1.9, 7));
  const coneBotGeo = trackGeo(new THREE.ConeGeometry(1.75, 2.8, 7));
  const coneMidGeo = trackGeo(new THREE.ConeGeometry(1.32, 2.3, 7));
  const coneTopGeo = trackGeo(new THREE.ConeGeometry(0.86, 1.8, 7));

  const pumpkinBodyGeo = trackGeo(new THREE.SphereGeometry(0.42, 10, 8));
  pumpkinBodyGeo.scale(1.18, 0.84, 1.18);
  const pumpkinStemGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.24, 6));

  const flowerHeadGeo = trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 6));
  const frameBackGeo = trackGeo(new THREE.BoxGeometry(3.4, 2.5, 0.18));
  const frameArtGeo = trackGeo(new THREE.PlaneGeometry(3.0, 2.15));

  // ── 1. Giant Twisted Vine / Beanstalk Arches ───────────────────────────────
  const archSpan = roadHalfWidth + 3.4;
  for (let d = 55; d < trackLength - 40; d += 95) {
    const s = sampleAt(d);
    const apexH = 8.6 + rand() * 1.2;
    const tiltFwd = (rand() - 0.5) * 2.2;

    const pts: THREE.Vector3[] = [];
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps; // 0..1 across road
      const side = (t * 2 - 1) * archSpan;
      const archY = Math.sin(t * Math.PI) * apexH;
      const twistFwd = Math.sin(t * Math.PI * 2) * 1.1 + Math.sin(t * Math.PI) * tiltFwd;
      const p = s.pos
        .clone()
        .addScaledVector(s.normal, side)
        .addScaledVector(s.tangent, twistFwd);
      p.y = s.pos.y - 0.4 + archY;
      pts.push(p);
    }

    const mainCurve = new THREE.CatmullRomCurve3(pts);
    const mainTubeGeo = trackGeo(new THREE.TubeGeometry(mainCurve, 22, 0.46, 7, false));
    const mainVine = new THREE.Mesh(mainTubeGeo, vineMainMat);
    mainVine.castShadow = true;
    group.add(mainVine);

    // Secondary accent vine spiraling lightly around the main beanstalk
    const accentPts = pts.map((pt, idx) => {
      const angle = idx * 1.25;
      return pt.clone().add(new THREE.Vector3(Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, 0));
    });
    const accentCurve = new THREE.CatmullRomCurve3(accentPts);
    const accentTubeGeo = trackGeo(new THREE.TubeGeometry(accentCurve, 18, 0.2, 6, false));
    group.add(new THREE.Mesh(accentTubeGeo, vineAccentMat));

    // Stylized lime leaf clusters along the arch
    for (let l = 1; l <= 7; l++) {
      const lt = l / 8;
      const lp = mainCurve.getPoint(lt);
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.copy(lp);
      leaf.position.y += 0.25;
      leaf.rotation.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.6);
      group.add(leaf);
    }
  }

  // ── 2. Dual-Tone Stylized Conical Fairytale Trees ──────────────────────────
  for (let d = 16; d < trackLength - 12; d += 22) {
    const s = sampleAt(d);
    for (const side of [-1, 1]) {
      const distOut = roadHalfWidth + 5.4 + rand() * 8.2;
      const isAutumn = rand() > 0.55;
      const scale = 0.85 + rand() * 0.65;

      const treePos = s.pos.clone().addScaledVector(s.normal, side * distOut);
      const tree = new THREE.Group();
      tree.position.set(treePos.x, Math.max(0, treePos.y - 0.2), treePos.z);
      tree.scale.setScalar(scale);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.95;
      tree.add(trunk);

      const matBot = isAutumn ? autumnOrangeMat : emeraldDarkMat;
      const matMid = isAutumn ? autumnGoldMat : emeraldBrightMat;

      const c1 = new THREE.Mesh(coneBotGeo, matBot);
      c1.position.y = 2.7;
      tree.add(c1);

      const c2 = new THREE.Mesh(coneMidGeo, matMid);
      c2.position.y = 4.3;
      tree.add(c2);

      const c3 = new THREE.Mesh(coneTopGeo, matBot);
      c3.position.y = 5.65;
      tree.add(c3);

      group.add(tree);
    }
  }

  // ── 3. Trackside Wildflowers & Glossy Orange Pumpkins ──────────────────────
  for (let d = 12; d < trackLength - 10; d += 18) {
    const s = sampleAt(d);
    for (const side of [-1, 1]) {
      const distOut = roadHalfWidth + 2.3 + rand() * 1.9;
      const basePos = s.pos.clone().addScaledVector(s.normal, side * distOut);

      // Glossy orange pumpkin every other cluster
      if (rand() > 0.35) {
        const pScale = 0.85 + rand() * 0.55;
        const pGroup = new THREE.Group();
        pGroup.position.set(basePos.x, basePos.y + 0.32 * pScale, basePos.z);
        pGroup.scale.setScalar(pScale);

        const body = new THREE.Mesh(pumpkinBodyGeo, pumpkinMat);
        pGroup.add(body);
        const stem = new THREE.Mesh(pumpkinStemGeo, pumpkinStemMat);
        stem.position.y = 0.38;
        stem.rotation.z = 0.18;
        pGroup.add(stem);
        group.add(pGroup);
      }

      // 3-flower cluster beside it
      for (let f = 0; f < 3; f++) {
        const fx = basePos.x + (rand() - 0.5) * 1.5;
        const fz = basePos.z + (rand() - 0.5) * 1.5;
        const flower = new THREE.Mesh(
          flowerHeadGeo,
          f % 2 === 0 ? flowerYellowMat : flowerOrangeMat
        );
        flower.position.set(fx, basePos.y + 0.28 + rand() * 0.16, fz);
        group.add(flower);
      }
    }
  }

  // ── 4. Tilted Wooden Storybook Picture-Frame Billboards ────────────────────
  let boardIdx = 0;
  for (let d = 75; d < trackLength - 55; d += 130) {
    const s = sampleAt(d);
    const side = boardIdx % 2 === 0 ? -1 : 1;
    const distOut = roadHalfWidth + 3.9;
    const bPos = s.pos.clone().addScaledVector(s.normal, side * distOut);

    const board = new THREE.Group();
    board.position.set(bPos.x, bPos.y, bPos.z);
    // Face approaching cyclists with a charming fairytale tilt
    const lookTarget = s.pos.clone().addScaledVector(s.tangent, -18);
    board.lookAt(lookTarget.x, bPos.y, lookTarget.z);
    board.rotation.z = side * 0.06;

    const postL = new THREE.Mesh(postGeo, woodFrameMat);
    postL.position.set(-1.25, 1.5, 0);
    board.add(postL);

    const postR = new THREE.Mesh(postGeo, woodFrameMat);
    postR.position.set(1.25, 1.5, 0);
    board.add(postR);

    const frame = new THREE.Mesh(frameBackGeo, woodFrameMat);
    frame.position.set(0, 3.05, 0);
    board.add(frame);

    const art = new THREE.Mesh(frameArtGeo, boardIdx % 2 === 0 ? boardArtMat0 : boardArtMat1);
    art.position.set(0, 3.05, 0.11);
    board.add(art);

    group.add(board);
    boardIdx++;
  }

  // ── 5. Floating Golden/Pastel Sparkle Particles (<= 96 points) ─────────────
  const sparkleCount = 96;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  const sparkleColors = new Float32Array(sparkleCount * 3);
  const palette = [
    new THREE.Color('#FEF08A'), // Golden
    new THREE.Color('#F9A8D4'), // Cotton-Candy Pink
    new THREE.Color('#C084FC'), // Pastel Lavender
    new THREE.Color('#93C5FD'), // Sky Blue
  ];

  for (let i = 0; i < sparkleCount; i++) {
    const d = (i / sparkleCount) * trackLength;
    const s = sampleAt(d);
    const lateral = (rand() * 2 - 1) * (roadHalfWidth + 4.5);
    const p = s.pos.clone().addScaledVector(s.normal, lateral);
    sparklePositions[i * 3] = p.x;
    sparklePositions[i * 3 + 1] = s.pos.y + 1.8 + rand() * 5.8;
    sparklePositions[i * 3 + 2] = p.z;

    const c = palette[i % palette.length];
    sparkleColors[i * 3] = c.r;
    sparkleColors[i * 3 + 1] = c.g;
    sparkleColors[i * 3 + 2] = c.b;
  }

  const sparkleGeo = trackGeo(new THREE.BufferGeometry());
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  sparkleGeo.setAttribute('color', new THREE.BufferAttribute(sparkleColors, 3));

  const sparkleMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  group.add(sparkles);

  return {
    group,
    update(elapsedSec: number) {
      // Zero-allocation gentle fairytale float & shimmer
      sparkles.position.y = Math.sin(elapsedSec * 1.4) * 0.45;
      sparkleMat.opacity = 0.68 + Math.sin(elapsedSec * 2.6) * 0.22;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

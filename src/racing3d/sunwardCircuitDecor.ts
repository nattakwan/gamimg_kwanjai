/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sunward Golden-Hour Circuit 3D Decor & Interactive Track Triggers (Scene 13: endurance_route)
 * Inspired by "Sunward Circuit" — 60 FPS mobile-friendly with shared geometries/materials:
 * 1. Overhead Pennant Bunting (orange/white/gold triangular flags strung across the road)
 * 2. Ornate Golden Sector Arches with glowing sun emblem at 25% / 50% / 75% lap markers
 * 3. Drifting Striped Hot Air Balloons in the golden-hour sky
 * 4. Interactive Glowing Yellow Chevron Road Boost Pads
 * 5. Interactive Floating Golden Energy Rings (charge battery + surge when ridden through)
 */

import * as THREE from 'three';

export interface SunwardTrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface SunwardTriggerResult {
  hitBoostPad: boolean;
  hitEnergyRing: boolean;
}

export interface SunwardCircuitHandle {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  checkTriggers: (distance: number, lateralX: number, elapsedSec: number) => SunwardTriggerResult;
  dispose: () => void;
}

interface TriggerZone {
  distance: number;
  lateralX: number;
  halfWidth: number;
  halfLength: number;
  cooldownUntil: number;
  mesh?: THREE.Object3D;
}

function createBoostPadTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, 0, w, h);

    // Side neon rails
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(4, 0, 6, h);
    ctx.fillRect(w - 10, 0, 6, h);

    // 3 glowing yellow-gold forward chevrons
    for (let i = 0; i < 3; i++) {
      const y = 52 + i * 74;
      ctx.strokeStyle = i === 0 ? '#FEF08A' : '#FACC15';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(24, y + 30);
      ctx.lineTo(w * 0.5, y - 16);
      ctx.lineTo(w - 24, y + 30);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHotAirBalloonTexture(stripeHex: string): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeHex : '#FFFBEB';
      ctx.fillRect(i * sw, 0, sw, h);
    }
    // Golden equatorial band
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, h * 0.44, w, h * 0.14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the Sunward Golden-Hour Circuit scenery & interactive triggers for `endurance_route`.
 */
export function buildSunwardCircuitDecor(
  sampleAt: (distance: number) => SunwardTrackSample,
  trackLength: number,
  roadHalfWidth: number
): SunwardCircuitHandle {
  const group = new THREE.Group();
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
  const creamArchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.45, metalness: 0.15 }));
  const goldTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.72, emissive: 0x78350f, emissiveIntensity: 0.25 }));
  const sunEmblemMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.5 }));
  const cableMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x475569 }));
  const pennantMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55, side: THREE.DoubleSide })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.55, side: THREE.DoubleSide })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, side: THREE.DoubleSide })),
  ];

  const boostTex = createBoostPadTexture();
  textures.push(boostTex);
  const boostPadMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: boostTex,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );

  const energyRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.8,
    })
  );

  const basketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
  const balloonColors = ['#F97316', '#38BDF8', '#EC4899'];
  const balloonMats = balloonColors.map((hex) => {
    const tex = createHotAirBalloonTexture(hex);
    textures.push(tex);
    return trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 }));
  });

  // ── Shared Geometries ──────────────────────────────────────────────────────
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 7));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.22, 8, 6));
  const pennantGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.68, 3));
  pennantGeo.rotateX(Math.PI); // point downward

  const archPillarGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.55, 8.2, 10));
  const sunCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 1));
  const sunHaloGeo = trackGeo(new THREE.TorusGeometry(1.45, 0.14, 8, 24));

  const boostPadGeo = trackGeo(new THREE.PlaneGeometry(2.4, 5.2));
  boostPadGeo.rotateX(-Math.PI / 2);

  const energyRingGeo = trackGeo(new THREE.TorusGeometry(1.35, 0.13, 10, 24));

  const balloonEnvGeo = trackGeo(new THREE.SphereGeometry(5.2, 14, 12));
  balloonEnvGeo.scale(1.0, 1.22, 1.0);
  const balloonBasketGeo = trackGeo(new THREE.BoxGeometry(1.8, 1.5, 1.8));

  // ── 1. Overhead Pennant Bunting (every ~85m) ───────────────────────────────
  const poleOffset = roadHalfWidth + 1.6;
  for (let d = 35; d < trackLength - 35; d += 85) {
    const s = sampleAt(d);
    const leftP = s.pos.clone().addScaledVector(s.normal, -poleOffset);
    const rightP = s.pos.clone().addScaledVector(s.normal, poleOffset);

    for (const p of [leftP, rightP]) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(p.x, p.y + 3.1, p.z);
      group.add(pole);

      const finial = new THREE.Mesh(finialGeo, goldTrimMat);
      finial.position.set(p.x, p.y + 6.3, p.z);
      group.add(finial);
    }

    // Sagging catenary cable + 11 triangular pennants
    const p0 = new THREE.Vector3(leftP.x, leftP.y + 5.9, leftP.z);
    const pMid = new THREE.Vector3(s.pos.x, s.pos.y + 5.15, s.pos.z);
    const p1 = new THREE.Vector3(rightP.x, rightP.y + 5.9, rightP.z);
    const curve = new THREE.QuadraticBezierCurve3(p0, pMid, p1);
    const cableGeo = trackGeo(new THREE.TubeGeometry(curve, 14, 0.035, 5, false));
    group.add(new THREE.Mesh(cableGeo, cableMat));

    const flags = 11;
    for (let f = 1; f <= flags; f++) {
      const t = f / (flags + 1);
      const fp = curve.getPoint(t);
      const flag = new THREE.Mesh(pennantGeo, pennantMats[f % pennantMats.length]);
      flag.position.set(fp.x, fp.y - 0.34, fp.z);
      flag.lookAt(fp.x + s.tangent.x, fp.y - 0.34, fp.z + s.tangent.z);
      group.add(flag);
    }
  }

  // ── 2. Ornate Golden Sector Arches (25%, 50%, 75%) ─────────────────────────
  const archOffset = roadHalfWidth + 2.2;
  const sunEmblems: THREE.Object3D[] = [];
  for (const frac of [0.25, 0.5, 0.75]) {
    const s = sampleAt(trackLength * frac);
    const leftA = s.pos.clone().addScaledVector(s.normal, -archOffset);
    const rightA = s.pos.clone().addScaledVector(s.normal, archOffset);

    for (const p of [leftA, rightA]) {
      const pillar = new THREE.Mesh(archPillarGeo, creamArchMat);
      pillar.position.set(p.x, p.y + 4.1, p.z);
      pillar.castShadow = true;
      group.add(pillar);
    }

    const archPts = [
      new THREE.Vector3(leftA.x, leftA.y + 7.8, leftA.z),
      new THREE.Vector3(s.pos.x, s.pos.y + 10.6, s.pos.z),
      new THREE.Vector3(rightA.x, rightA.y + 7.8, rightA.z),
    ];
    const archCurve = new THREE.QuadraticBezierCurve3(archPts[0], archPts[1], archPts[2]);
    const archBeamGeo = trackGeo(new THREE.TubeGeometry(archCurve, 20, 0.45, 8, false));
    group.add(new THREE.Mesh(archBeamGeo, creamArchMat));

    const archTrimGeo = trackGeo(new THREE.TubeGeometry(archCurve, 20, 0.52, 6, false));
    const trim = new THREE.Mesh(archTrimGeo, goldTrimMat);
    trim.position.y = -0.18;
    group.add(trim);

    // Glowing Sun Emblem at apex
    const emblem = new THREE.Group();
    emblem.position.set(s.pos.x, s.pos.y + 10.7, s.pos.z);
    emblem.lookAt(s.pos.x - s.tangent.x, s.pos.y + 10.7, s.pos.z - s.tangent.z);
    emblem.add(new THREE.Mesh(sunCoreGeo, sunEmblemMat));
    emblem.add(new THREE.Mesh(sunHaloGeo, goldTrimMat));
    group.add(emblem);
    sunEmblems.push(emblem);
  }

  // ── 3. Drifting Striped Hot Air Balloons (7 balloons) ──────────────────────
  const balloons: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  for (let i = 0; i < 7; i++) {
    const s = sampleAt(((i + 0.5) / 7) * trackLength);
    const side = i % 2 === 0 ? -1 : 1;
    const distOut = roadHalfWidth + 32 + (i % 3) * 16;
    const bPos = s.pos.clone().addScaledVector(s.normal, side * distOut);
    const baseY = s.pos.y + 26 + (i % 3) * 9;

    const bGroup = new THREE.Group();
    bGroup.position.set(bPos.x, baseY, bPos.z);

    const env = new THREE.Mesh(balloonEnvGeo, balloonMats[i % balloonMats.length]);
    bGroup.add(env);

    const basket = new THREE.Mesh(balloonBasketGeo, basketMat);
    basket.position.y = -8.2;
    bGroup.add(basket);

    group.add(bGroup);
    balloons.push({ group: bGroup, baseY, phase: i * 1.1 });
  }

  // ── 4. Interactive Road Boost Pads & 5. Golden Energy Rings ────────────────
  const boostPads: TriggerZone[] = [];
  const energyRings: TriggerZone[] = [];
  const ringMeshes: THREE.Mesh[] = [];

  const padLanes = [-1.6, 0, 1.6];
  let padIdx = 0;
  for (let d = 90; d < trackLength - 60; d += 140) {
    const lane = padLanes[padIdx % padLanes.length];
    const s = sampleAt(d);
    const pos = s.pos.clone().addScaledVector(s.normal, lane);

    const pad = new THREE.Mesh(boostPadGeo, boostPadMat);
    pad.position.set(pos.x, pos.y + 0.045, pos.z);
    pad.lookAt(pos.x + s.tangent.x, pos.y + 0.045, pos.z + s.tangent.z);
    group.add(pad);

    boostPads.push({
      distance: d,
      lateralX: lane,
      halfWidth: 1.55,
      halfLength: 3.0,
      cooldownUntil: 0,
      mesh: pad,
    });
    padIdx++;
  }

  let ringIdx = 0;
  for (let d = 155; d < trackLength - 60; d += 165) {
    const lane = padLanes[(ringIdx + 1) % padLanes.length];
    const s = sampleAt(d);
    const pos = s.pos.clone().addScaledVector(s.normal, lane);

    const ring = new THREE.Mesh(energyRingGeo, energyRingMat);
    ring.position.set(pos.x, pos.y + 1.65, pos.z);
    ring.lookAt(pos.x + s.tangent.x, pos.y + 1.65, pos.z + s.tangent.z);
    group.add(ring);
    ringMeshes.push(ring);

    energyRings.push({
      distance: d,
      lateralX: lane,
      halfWidth: 1.65,
      halfLength: 2.6,
      cooldownUntil: 0,
      mesh: ring,
    });
    ringIdx++;
  }

  return {
    group,
    update(elapsedSec: number) {
      for (let i = 0; i < balloons.length; i++) {
        const b = balloons[i];
        b.group.position.y = b.baseY + Math.sin(elapsedSec * 0.45 + b.phase) * 2.4;
        b.group.rotation.y = elapsedSec * 0.12 + b.phase;
      }
      for (let i = 0; i < sunEmblems.length; i++) {
        sunEmblems[i].rotation.z = elapsedSec * 0.55;
      }
      for (let i = 0; i < ringMeshes.length; i++) {
        ringMeshes[i].rotation.z = elapsedSec * 1.8 + i;
      }
    },
    checkTriggers(distance: number, lateralX: number, elapsedSec: number): SunwardTriggerResult {
      const lapDist = ((distance % trackLength) + trackLength) % trackLength;
      let hitBoostPad = false;
      let hitEnergyRing = false;

      for (let i = 0; i < boostPads.length; i++) {
        const z = boostPads[i];
        if (elapsedSec < z.cooldownUntil) continue;
        if (Math.abs(lapDist - z.distance) <= z.halfLength && Math.abs(lateralX - z.lateralX) <= z.halfWidth) {
          z.cooldownUntil = elapsedSec + 3.0;
          hitBoostPad = true;
          break;
        }
      }

      for (let i = 0; i < energyRings.length; i++) {
        const z = energyRings[i];
        if (elapsedSec < z.cooldownUntil) continue;
        if (Math.abs(lapDist - z.distance) <= z.halfLength && Math.abs(lateralX - z.lateralX) <= z.halfWidth) {
          z.cooldownUntil = elapsedSec + 4.0;
          hitEnergyRing = true;
          break;
        }
      }

      return { hitBoostPad, hitEnergyRing };
    },
    dispose() {
      group.removeFromParent();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

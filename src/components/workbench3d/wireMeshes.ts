/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Curved 3D Tubular Jumper Wires & Batched InstancedMesh Yellow Current Dashes
 * for the Electronics-101 Isometric Workbench.
 */

import * as THREE from 'three';
import { CircuitWire } from '../../types/game';
import { WorkbenchWireSolution } from '../../engine/workbenchTypes';
import { addToonOutline } from './componentMeshes';

const CURRENT_DASH_HEX = 0xffd84d;
const SHORT_WIRE_HEX = 0xe04f3e;
const MAX_CURRENT_DASHES = 220;

export interface BuiltWireVisual {
  wireId: string;
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  arcLength: number;
  baseColor: THREE.Color;
}

/**
 * Builds a clean elevated isometric jumper cable curve arching smoothly between two 3D terminal posts.
 */
export function build3DWireCurve(
  a: THREE.Vector3,
  b: THREE.Vector3,
  laneIndex = 0
): THREE.CatmullRomCurve3 {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const span = Math.hypot(dx, dz);
  const archHeight = THREE.MathUtils.clamp(0.24 + span * 0.08 + (laneIndex % 3) * 0.05, 0.24, 0.56);

  // Subtle perpendicular offset so parallel jumper cables don't overlap identically
  const nx = span > 0.01 ? -dz / span : 0;
  const nz = span > 0.01 ? dx / span : 0;
  const sideShift = ((laneIndex % 3) - 1) * 0.045;

  const p0 = new THREE.Vector3(a.x, a.y + 0.14, a.z);
  const p1 = new THREE.Vector3(
    a.x + dx * 0.25 + nx * sideShift,
    Math.max(a.y, b.y) + archHeight,
    a.z + dz * 0.25 + nz * sideShift
  );
  const p2 = new THREE.Vector3(
    a.x + dx * 0.75 + nx * sideShift,
    Math.max(a.y, b.y) + archHeight,
    a.z + dz * 0.75 + nz * sideShift
  );
  const p3 = new THREE.Vector3(b.x, b.y + 0.14, b.z);

  return new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'catmullrom', 0.45);
}

export function createWireVisual(
  wire: CircuitWire,
  startWorld: THREE.Vector3,
  endWorld: THREE.Vector3,
  laneIndex: number
): BuiltWireVisual {
  const group = new THREE.Group();
  const curve = build3DWireCurve(startWorld, endWorld, laneIndex);
  const arcLength = Math.max(0.2, curve.getLength());

  const baseColor = new THREE.Color(wire.color || '#2E9E5B');
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.036, 10, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.45,
    metalness: 0.08,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  tubeMesh.castShadow = true;
  addToonOutline(tubeMesh, 1.22);
  group.add(tubeMesh);

  // Thicker invisible raycast tube so users can hover/click a wire to remove it easily
  const hitGeo = new THREE.TubeGeometry(curve, 18, 0.105, 8, false);
  const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.userData = {
    hitKind: 'wire',
    wireId: wire.id,
  };
  group.add(hitMesh);

  return {
    wireId: wire.id,
    group,
    tubeMesh,
    hitMesh,
    curve,
    arcLength,
    baseColor,
  };
}

export function disposeWireVisual(w: BuiltWireVisual): void {
  w.group.removeFromParent();
  w.tubeMesh.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material?.dispose();
    }
  });
  w.hitMesh.geometry.dispose();
  (w.hitMesh.material as THREE.Material).dispose();
}

/**
 * Single batched InstancedMesh animating rounded golden-yellow current dashes (`#FFD84D`)
 * along every energized 3D jumper wire with speed & density proportional to branch current.
 */
export class CurrentDashesSystem {
  readonly mesh: THREE.InstancedMesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly ptScratch = new THREE.Vector3();
  private readonly tanScratch = new THREE.Vector3();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly quatScratch = new THREE.Quaternion();

  constructor() {
    // Capsule-like elongated rounded dash oriented along +Y
    this.geo = new THREE.CapsuleGeometry(0.044, 0.075, 6, 10);
    this.mat = new THREE.MeshBasicMaterial({
      color: CURRENT_DASH_HEX,
      toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_CURRENT_DASHES);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hideAllFrom(0);
  }

  private hideAllFrom(startIdx: number): void {
    for (let i = startIdx; i < MAX_CURRENT_DASHES; i++) {
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(
    wires: BuiltWireVisual[],
    wireSolutions: Record<string, WorkbenchWireSolution>,
    elapsedSec: number,
    showCurrent: boolean
  ): void {
    if (!showCurrent) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;

    let instanceIdx = 0;

    for (const w of wires) {
      const sol = wireSolutions[w.wireId];
      const tubeMat = w.tubeMesh.material as THREE.MeshStandardMaterial;

      // Tint short-circuit path bright red-orange pulse
      if (sol?.isShortPath) {
        tubeMat.color.setHex(SHORT_WIRE_HEX);
        tubeMat.emissive.setHex(0x7f1d1d);
        tubeMat.emissiveIntensity = 0.5 + 0.35 * Math.sin(elapsedSec * 10);
      } else {
        tubeMat.color.copy(w.baseColor);
        tubeMat.emissiveIntensity = 0;
      }

      if (!sol || sol.direction === 0 || sol.absCurrentAmps < 0.002) {
        continue;
      }

      const absI = sol.absCurrentAmps;
      // More current -> denser & faster yellow dashes (Electronics 101 behavior)
      const densityPerMeter = 2.0 + Math.min(4.8, absI * 1.1);
      const dashCount = Math.min(
        18,
        Math.max(3, Math.round(w.arcLength * densityPerMeter))
      );
      const spacing = w.arcLength / dashCount;
      const speedMps = 0.45 + Math.min(3.4, Math.sqrt(absI) * 1.15);
      const offsetDist = (elapsedSec * speedMps) % w.arcLength;

      for (let k = 0; k < dashCount && instanceIdx < MAX_CURRENT_DASHES; k++) {
        let dist =
          sol.direction > 0
            ? (offsetDist + k * spacing) % w.arcLength
            : (w.arcLength - ((offsetDist + k * spacing) % w.arcLength)) % w.arcLength;
        if (dist < 0) dist += w.arcLength;

        const t = THREE.MathUtils.clamp(dist / w.arcLength, 0.02, 0.98);
        w.curve.getPointAt(t, this.ptScratch);
        w.curve.getTangentAt(t, this.tanScratch).normalize();

        // Lift slightly above wire centerline so dashes pop crisply on top of the tube
        this.ptScratch.y += 0.018;
        this.dummy.position.copy(this.ptScratch);
        this.quatScratch.setFromUnitVectors(this.upAxis, this.tanScratch);
        this.dummy.quaternion.copy(this.quatScratch);

        const pulseScale = sol.isShortPath ? 1.25 : 1.0;
        this.dummy.scale.set(pulseScale, pulseScale, pulseScale);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(instanceIdx++, this.dummy.matrix);
      }
    }

    this.hideAllFrom(instanceIdx);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}

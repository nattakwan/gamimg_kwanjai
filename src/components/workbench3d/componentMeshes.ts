/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Procedural Cel-Shaded / Toon-Outlined 3D Components for the Electronics-101 Workbench.
 * Includes AA cells, multi-cell battery packs, wooden-base knife switches,
 * clear-glass filament bulbs, busbar load blocks, and DC motor e-bike wheel dyno.
 */

import * as THREE from 'three';
import { WorkbenchPartSpec, WorkbenchPartTelemetry } from '../../engine/workbenchTypes';

const INK_HEX = 0x1b2438;
const TEAL_HEX = 0x1a9e8f;
const HEAT_HEX = 0xe04f3e;
const BULB_GLOW_HEX = 0xffd84d;

export function addToonOutline(
  mesh: THREE.Mesh,
  thickness = 1.055,
  color = INK_HEX
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  outline.name = '__toon_outline';
  mesh.add(outline);
  return outline;
}

export function createBenchGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

export interface PartVisualRig {
  partId: string;
  spec: WorkbenchPartSpec;
  root: THREE.Group;
  selectionRing: THREE.Group;
  thermalHalo: THREE.Mesh;
  terminalPosts: Map<string, { postMesh: THREE.Mesh; ringMesh: THREE.Mesh; hitProxy: THREE.Mesh }>;
  partHitProxy: THREE.Mesh;
  labelAnchorLocal: THREE.Vector3;
  readoutAnchorLocal: THREE.Vector3;
  // Animated sub-parts
  cellBodyPivot?: THREE.Group;
  switchBladePivot?: THREE.Group;
  bulbFilamentMat?: THREE.MeshStandardMaterial;
  bulbGlassMat?: THREE.MeshStandardMaterial;
  bulbHaloSprite?: THREE.Sprite;
  motorWheelPivot?: THREE.Group;
  updateVisual(dt: number, part: WorkbenchPartSpec, telemetry: WorkbenchPartTelemetry | undefined, isSelected: boolean, activeTerminalId: string | null, hoveredTerminalId: string | null): void;
}

function buildTerminalPost(
  terminalId: string,
  partId: string,
  polarity: 'positive' | 'negative' | 'neutral',
  localOffset: [number, number, number]
): { group: THREE.Group; postMesh: THREE.Mesh; ringMesh: THREE.Mesh; hitProxy: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(localOffset[0], localOffset[1], localOffset[2]);

  // Brass base collar + screw post
  const collarMat = new THREE.MeshStandardMaterial({
    color:
      polarity === 'positive'
        ? 0xe8523f
        : polarity === 'negative'
        ? 0x2563eb
        : 0xd97706,
    roughness: 0.38,
    metalness: 0.45,
  });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.06, 16), collarMat);
  collar.position.y = 0.03;
  collar.castShadow = true;
  addToonOutline(collar, 1.07);
  group.add(collar);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.78,
  });
  const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.16, 14), brassMat);
  postMesh.position.y = 0.11;
  postMesh.castShadow = true;
  addToonOutline(postMesh, 1.08);
  group.add(postMesh);

  // Interactive highlight ring around terminal base
  const ringGeo = new THREE.RingGeometry(0.13, 0.185, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: TEAL_HEX,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.0,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.015;
  group.add(ringMesh);

  // Enlarged invisible raycast hit-proxy for effortless clicking/wiring
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.12;
  hitProxy.userData = {
    hitKind: 'terminal',
    terminalId,
    partId,
  };
  group.add(hitProxy);

  return { group, postMesh, ringMesh, hitProxy };
}

function createBatteryLabelTexture(labelText: string, isPack = false): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  if (ctx) {
    // Lime green Electronics-101 battery sleeve with amber band
    ctx.fillStyle = isPack ? '#22c55e' : '#7ed348';
    ctx.fillRect(0, 0, 256, 128);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(190, 0, 32, 128);
    ctx.fillStyle = '#1b2438';
    ctx.fillRect(222, 0, 34, 128);

    // Bold voltage text
    ctx.save();
    ctx.fillStyle = '#1b2438';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 105, 66);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

export function buildWorkbenchPartRig(
  spec: WorkbenchPartSpec,
  glowTex: THREE.Texture
): PartVisualRig {
  const root = new THREE.Group();
  root.position.set(spec.position[0], spec.position[1], spec.position[2]);
  root.rotation.y = spec.rotationY ?? 0;

  // 1. Concentric Teal Floor Selection Halo (Electronics 101 signature)
  const selectionRing = new THREE.Group();
  const innerSel = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.79, 40),
    new THREE.MeshBasicMaterial({ color: TEAL_HEX, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  const outerSel = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 0.90, 40),
    new THREE.MeshBasicMaterial({ color: TEAL_HEX, side: THREE.DoubleSide, transparent: true, opacity: 0.38 })
  );
  innerSel.rotation.x = -Math.PI / 2;
  outerSel.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.008;
  selectionRing.add(innerSel, outerSel);
  selectionRing.visible = false;
  root.add(selectionRing);

  // 2. Radial Red-Orange Thermal Short-Circuit Floor Halo
  const thermalMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: HEAT_HEX,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const thermalHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.1), thermalMat);
  thermalHalo.rotation.x = -Math.PI / 2;
  thermalHalo.position.y = 0.006;
  thermalHalo.visible = false;
  root.add(thermalHalo);

  // 3. Build Part-Specific Cel-Shaded 3D Geometry
  let cellBodyPivot: THREE.Group | undefined;
  let switchBladePivot: THREE.Group | undefined;
  let bulbFilamentMat: THREE.MeshStandardMaterial | undefined;
  let bulbGlassMat: THREE.MeshStandardMaterial | undefined;
  let bulbHaloSprite: THREE.Sprite | undefined;
  let motorWheelPivot: THREE.Group | undefined;

  let hitBoxSize: [number, number, number] = [1.4, 0.7, 0.9];
  let labelAnchorLocal = new THREE.Vector3(0, 0.72, 0);
  let readoutAnchorLocal = new THREE.Vector3(0, 1.02, 0);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6d3e, roughness: 0.78, metalness: 0.05 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.55, metalness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.25, metalness: 0.82 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.75 });

  if (spec.kind === 'battery_cell' || spec.kind === 'battery_pack') {
    const isPack = spec.kind === 'battery_pack';
    hitBoxSize = isPack ? [1.7, 0.85, 1.15] : [1.55, 0.72, 0.85];
    labelAnchorLocal = new THREE.Vector3(0, isPack ? 0.78 : 0.66, 0);
    readoutAnchorLocal = new THREE.Vector3(0, isPack ? 1.08 : 0.95, 0);

    // Subtle dark cradle tray
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(isPack ? 1.48 : 1.36, 0.10, isPack ? 0.92 : 0.62),
      darkSlateMat
    );
    tray.position.y = 0.05;
    tray.castShadow = true;
    tray.receiveShadow = true;
    addToonOutline(tray, 1.04);
    root.add(tray);

    cellBodyPivot = new THREE.Group();
    cellBodyPivot.position.y = 0.34;
    root.add(cellBodyPivot);

    const vLabel = `${(spec.emfVolts ?? 1.5).toFixed(1)} V`;
    const bodyTex = createBatteryLabelTexture(vLabel, isPack);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: bodyTex,
      roughness: 0.42,
      metalness: 0.12,
    });

    const zOffsets = isPack ? [-0.20, 0.20] : [0];
    for (const zOff of zOffsets) {
      const cylGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.02, 24);
      cylGeo.rotateZ(-Math.PI / 2);
      const cyl = new THREE.Mesh(cylGeo, bodyMat);
      cyl.position.z = zOff;
      cyl.castShadow = true;
      addToonOutline(cyl, 1.055);
      cellBodyPivot.add(cyl);

      // Positive brass nub (+X end when not reversed)
      const nubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16);
      nubGeo.rotateZ(-Math.PI / 2);
      const nub = new THREE.Mesh(nubGeo, copperMat);
      nub.position.set(0.54, 0, zOff);
      addToonOutline(nub, 1.08);
      cellBodyPivot.add(nub);

      // Negative steel end cap (-X end)
      const capGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20);
      capGeo.rotateZ(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, steelMat);
      cap.position.set(-0.52, 0, zOff);
      cellBodyPivot.add(cap);
    }
  } else if (spec.kind === 'knife_switch') {
    hitBoxSize = [1.35, 0.65, 0.72];
    labelAnchorLocal = new THREE.Vector3(0, 0.64, 0);
    readoutAnchorLocal = new THREE.Vector3(0, 0.92, 0);

    // Classic wooden base block
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.56), woodMat);
    base.position.y = 0.07;
    base.castShadow = true;
    base.receiveShadow = true;
    addToonOutline(base, 1.045);
    root.add(base);

    // Pivot hinge bracket (-X) & catch clip (+X)
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, 0.14), copperMat);
    hinge.position.set(-0.32, 0.22, 0);
    addToonOutline(hinge, 1.07);
    root.add(hinge);

    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, 0.16), copperMat);
    clip.position.set(0.30, 0.22, 0);
    addToonOutline(clip, 1.07);
    root.add(clip);

    // Pivoting knife blade + blue insulated handle
    switchBladePivot = new THREE.Group();
    switchBladePivot.position.set(-0.32, 0.26, 0);
    root.add(switchBladePivot);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.065), copperMat);
    blade.position.set(0.34, 0, 0);
    blade.castShadow = true;
    addToonOutline(blade, 1.08);
    switchBladePivot.add(blade);

    const handleMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14).rotateZ(Math.PI / 2),
      handleMat
    );
    handle.position.set(0.76, 0.01, 0);
    handle.castShadow = true;
    addToonOutline(handle, 1.08);
    switchBladePivot.add(handle);
  } else if (spec.kind === 'light_bulb' || spec.kind === 'busbar_load') {
    const isBusbar = spec.kind === 'busbar_load';
    hitBoxSize = [1.25, 1.15, 0.92];
    labelAnchorLocal = new THREE.Vector3(0, 1.05, 0);
    readoutAnchorLocal = new THREE.Vector3(0, 1.34, 0);

    // Wooden socket block
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(isBusbar ? 1.28 : 1.06, 0.16, 0.74),
      isBusbar ? darkSlateMat : woodMat
    );
    base.position.y = 0.08;
    base.castShadow = true;
    base.receiveShadow = true;
    addToonOutline(base, 1.045);
    root.add(base);

    // Threaded Edison screw socket
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.24, 20), steelMat);
    socket.position.y = 0.27;
    socket.castShadow = true;
    addToonOutline(socket, 1.06);
    root.add(socket);

    // Internal glowing tungsten filament arch
    bulbFilamentMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      emissive: 0xffb703,
      emissiveIntensity: 0,
      roughness: 0.3,
    });
    const filament = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.018, 8, 18, Math.PI),
      bulbFilamentMat
    );
    filament.position.y = 0.56;
    root.add(filament);

    // Clear / warm-glowing glass globe
    bulbGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: BULB_GLOW_HEX,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.48,
      roughness: 0.12,
      metalness: 0.05,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 20), bulbGlassMat);
    globe.position.y = 0.64;
    addToonOutline(globe, 1.045);
    root.add(globe);

    // Soft radial golden bloom halo sprite
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: BULB_GLOW_HEX,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    bulbHaloSprite = new THREE.Sprite(haloMat);
    bulbHaloSprite.position.y = 0.64;
    bulbHaloSprite.scale.set(1.5, 1.5, 1);
    root.add(bulbHaloSprite);
  } else if (spec.kind === 'dc_motor') {
    hitBoxSize = [1.65, 1.25, 1.15];
    labelAnchorLocal = new THREE.Vector3(0, 1.12, 0);
    readoutAnchorLocal = new THREE.Vector3(0, 1.42, 0);

    // Dyno bench base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.96), woodMat);
    base.position.y = 0.07;
    base.castShadow = true;
    base.receiveShadow = true;
    addToonOutline(base, 1.04);
    root.add(base);

    // Brushed alloy DC motor housing cylinder
    const statorGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.64, 24);
    statorGeo.rotateZ(Math.PI / 2);
    const stator = new THREE.Mesh(statorGeo, darkSlateMat);
    stator.position.set(-0.18, 0.44, 0);
    stator.castShadow = true;
    addToonOutline(stator, 1.055);
    root.add(stator);

    // Copper accent band
    const bandGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.14, 24);
    bandGeo.rotateZ(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, copperMat);
    band.position.set(-0.05, 0.44, 0);
    root.add(band);

    // Spinning rotor shaft + miniature 6-spoke e-bike drive wheel
    motorWheelPivot = new THREE.Group();
    motorWheelPivot.position.set(0.36, 0.48, 0);
    root.add(motorWheelPivot);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.48, 12).rotateZ(Math.PI / 2),
      steelMat
    );
    shaft.position.x = -0.14;
    motorWheelPivot.add(shaft);

    // Rubber tire torus (YZ plane)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.065, 12, 28).rotateY(Math.PI / 2),
      tireMat
    );
    tire.castShadow = true;
    addToonOutline(tire, 1.04);
    motorWheelPivot.add(tire);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.29, 0.025, 10, 24).rotateY(Math.PI / 2),
      steelMat
    );
    motorWheelPivot.add(rim);

    // 6 spokes + 1 bright teal reference spoke so RPM direction & speed are clearly visible!
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const spokeMat =
        s === 0
          ? new THREE.MeshStandardMaterial({ color: TEAL_HEX, roughness: 0.3 })
          : steelMat;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8), spokeMat);
      spoke.rotation.x = ang;
      motorWheelPivot.add(spoke);
    }
  }

  // 4. Build Terminal Binding Posts
  const terminalPosts = new Map<
    string,
    { postMesh: THREE.Mesh; ringMesh: THREE.Mesh; hitProxy: THREE.Mesh }
  >();
  for (const t of spec.terminals) {
    const built = buildTerminalPost(t.id, spec.id, t.polarity, t.localOffset);
    root.add(built.group);
    terminalPosts.set(t.id, {
      postMesh: built.postMesh,
      ringMesh: built.ringMesh,
      hitProxy: built.hitProxy,
    });
  }

  // 5. Enlarged invisible part hit-proxy (for selecting part / toggling switch blade)
  const partHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(hitBoxSize[0], hitBoxSize[1], hitBoxSize[2]),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  partHitProxy.position.y = hitBoxSize[1] * 0.5;
  partHitProxy.userData = {
    hitKind: 'part',
    partId: spec.id,
    partKind: spec.kind,
  };
  root.add(partHitProxy);

  let currentSwitchAngle = spec.isClosed === false ? 0.72 : 0;
  let currentCellYaw = spec.isReversed ? Math.PI : 0;

  return {
    partId: spec.id,
    spec,
    root,
    selectionRing,
    thermalHalo,
    terminalPosts,
    partHitProxy,
    labelAnchorLocal,
    readoutAnchorLocal,
    cellBodyPivot,
    switchBladePivot,
    bulbFilamentMat,
    bulbGlassMat,
    bulbHaloSprite,
    motorWheelPivot,
    updateVisual(
      dt,
      latestPart,
      telemetry,
      isSelected,
      activeTerminalId,
      hoveredTerminalId
    ) {
      this.spec = latestPart;
      selectionRing.visible = isSelected;

      // Thermal short-circuit / overload floor halo
      const heat = telemetry?.thermalRatio ?? 0;
      if (heat > 0.05) {
        thermalHalo.visible = true;
        const pulse = 0.85 + 0.15 * Math.sin(performance.now() * 0.009);
        (thermalHalo.material as THREE.MeshBasicMaterial).opacity =
          Math.min(0.88, heat * 0.85) * pulse;
      } else {
        thermalHalo.visible = false;
      }

      // Smooth battery polarity flip
      if (cellBodyPivot) {
        const targetYaw = latestPart.isReversed ? Math.PI : 0;
        currentCellYaw += (targetYaw - currentCellYaw) * Math.min(1, dt * 14);
        cellBodyPivot.rotation.y = currentCellYaw;
      }

      // Smooth knife switch blade lift/drop
      if (switchBladePivot) {
        const targetAngle = latestPart.isClosed === false ? 0.72 : 0.0;
        currentSwitchAngle += (targetAngle - currentSwitchAngle) * Math.min(1, dt * 16);
        switchBladePivot.rotation.z = currentSwitchAngle;
      }

      // Proportional bulb filament & glass glow
      if (bulbFilamentMat && bulbGlassMat && bulbHaloSprite) {
        const b = telemetry?.brightness ?? 0;
        bulbFilamentMat.emissiveIntensity = b > 0.01 ? 0.8 + b * 2.8 : 0;
        bulbGlassMat.emissiveIntensity = b > 0.01 ? 0.35 + b * 1.15 : 0;
        bulbGlassMat.opacity = b > 0.01 ? Math.min(0.88, 0.48 + b * 0.32) : 0.44;
        const haloMat = bulbHaloSprite.material as THREE.SpriteMaterial;
        haloMat.opacity = b > 0.01 ? Math.min(0.95, 0.25 + b * 0.58) : 0;
        const s = 1.15 + Math.min(1.4, b) * 0.85;
        bulbHaloSprite.scale.set(s, s, 1);
      }

      // Proportional DC motor wheel rotation
      if (motorWheelPivot) {
        const rpm = telemetry?.rpm ?? 0;
        if (Math.abs(rpm) > 1) {
          // Visual angular speed scaled cleanly so spokes stay readable up to 2500 RPM
          const radPerSec = (rpm / 60) * Math.PI * 2 * 0.22;
          motorWheelPivot.rotation.x += radPerSec * dt;
        }
      }

      // Terminal highlight rings
      terminalPosts.forEach((tp, tid) => {
        const mat = tp.ringMesh.material as THREE.MeshBasicMaterial;
        if (tid === activeTerminalId) {
          mat.color.setHex(0xf59e0b);
          mat.opacity = 0.95;
        } else if (tid === hoveredTerminalId) {
          mat.color.setHex(TEAL_HEX);
          mat.opacity = 0.85;
        } else if (activeTerminalId !== null) {
          mat.color.setHex(TEAL_HEX);
          mat.opacity = 0.32;
        } else {
          mat.opacity = 0;
        }
      });
    },
  };
}

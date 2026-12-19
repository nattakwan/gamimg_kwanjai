/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * WorkbenchCanvas — Unified Three.js Orthographic Isometric 3D Circuit Workbench
 * inspired by https://electronics-101-six.vercel.app/.
 */

import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from 'react';
import * as THREE from 'three';
import { CircuitWire } from '../../types/game';
import { WorkbenchPartSpec, WorkbenchSolution } from '../../engine/workbenchTypes';
import {
  buildWorkbenchPartRig,
  createBenchGlowTexture,
  PartVisualRig,
} from './componentMeshes';
import {
  build3DWireCurve,
  BuiltWireVisual,
  createWireVisual,
  CurrentDashesSystem,
  disposeWireVisual,
} from './wireMeshes';
import { WorkbenchViewSettings } from './CameraToolbar';

export interface WorkbenchCameraHandle {
  rotateLeft(): void;
  rotateRight(): void;
  zoomIn(): void;
  zoomOut(): void;
  resetView(): void;
  topView(): void;
}

interface WorkbenchCanvasProps {
  parts: WorkbenchPartSpec[];
  wires: CircuitWire[];
  solution: WorkbenchSolution;
  selectedPartId: string | null;
  activeTerminalId: string | null;
  viewSettings: WorkbenchViewSettings;
  onSelectPart: (partId: string) => void;
  onToggleSwitchPart: (partId: string) => void;
  onTerminalClick: (terminalId: string) => void;
  onRemoveWire: (wireId: string) => void;
}

export const WorkbenchCanvas = forwardRef<WorkbenchCameraHandle, WorkbenchCanvasProps>(
  (
    {
      parts,
      wires,
      solution,
      selectedPartId,
      activeTerminalId,
      viewSettings,
      onSelectPart,
      onToggleSwitchPart,
      onTerminalClick,
      onRemoveWire,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
    const readoutElsRef = useRef<Record<string, HTMLDivElement | null>>({});
    const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);

    // Keep latest props in refs so the 60 FPS WebGL loop reads fresh data without tearing down the WebGL context
    const partsRef = useRef(parts);
    partsRef.current = parts;
    const solutionRef = useRef(solution);
    solutionRef.current = solution;
    const selectedPartIdRef = useRef(selectedPartId);
    selectedPartIdRef.current = selectedPartId;
    const activeTerminalIdRef = useRef(activeTerminalId);
    activeTerminalIdRef.current = activeTerminalId;
    const hoveredTerminalIdRef = useRef<string | null>(null);
    const viewSettingsRef = useRef(viewSettings);
    viewSettingsRef.current = viewSettings;

    const callbacksRef = useRef({
      onSelectPart,
      onToggleSwitchPart,
      onTerminalClick,
      onRemoveWire,
    });
    callbacksRef.current = {
      onSelectPart,
      onToggleSwitchPart,
      onTerminalClick,
      onRemoveWire,
    };

    // Camera state stored in mutable ref for smooth spring interpolation
    const camCtrlRef = useRef({
      targetAzimuth: Math.PI / 4,
      azimuth: Math.PI / 4,
      targetElevation: 0.64, // ~36.6° true isometric tilt
      elevation: 0.64,
      targetZoom: 1.08,
      zoom: 1.08,
      panX: 0,
      panZ: 0,
      targetPanX: 0,
      targetPanZ: 0,
    });

    useImperativeHandle(ref, () => ({
      rotateLeft() {
        camCtrlRef.current.targetAzimuth -= Math.PI / 4;
      },
      rotateRight() {
        camCtrlRef.current.targetAzimuth += Math.PI / 4;
      },
      zoomIn() {
        camCtrlRef.current.targetZoom = Math.min(2.2, camCtrlRef.current.targetZoom * 1.18);
      },
      zoomOut() {
        camCtrlRef.current.targetZoom = Math.max(0.62, camCtrlRef.current.targetZoom / 1.18);
      },
      resetView() {
        camCtrlRef.current.targetAzimuth = Math.PI / 4;
        camCtrlRef.current.targetElevation = 0.64;
        camCtrlRef.current.targetZoom = 1.08;
        camCtrlRef.current.targetPanX = 0;
        camCtrlRef.current.targetPanZ = 0;
      },
      topView() {
        camCtrlRef.current.targetElevation = 1.48; // Overhead top-down schematic angle
        camCtrlRef.current.targetAzimuth = 0;
      },
    }));

    // Structural signature of parts (rebuild 3D part rigs only when part IDs/kinds/positions change)
    const partsStructureKey = parts
      .map(
        (p) =>
          `${p.id}:${p.kind}:${p.emfVolts ?? 0}:${p.position.join(',')}:${p.terminals
            .map((t) => t.id)
            .join('|')}`
      )
      .join(';');

    const sceneCtxRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.OrthographicCamera;
      renderer: THREE.WebGLRenderer;
      glowTex: THREE.CanvasTexture;
      partRigs: Map<string, PartVisualRig>;
      wireVisuals: BuiltWireVisual[];
      dashes: CurrentDashesSystem;
      gridHelper: THREE.GridHelper;
      previewLine: THREE.Line;
      terminalWorldPos: Map<string, THREE.Vector3>;
      frustumSize: number;
    } | null>(null);

    // 1. Mount WebGL Renderer & Base Isometric Workbench Scene Once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      const aspect = w / h;
      const frustumSize = 5.4;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf5efe2); // Warm Electronics-101 parchment cream

      const camera = new THREE.OrthographicCamera(
        (-frustumSize * aspect) / 2,
        (frustumSize * aspect) / 2,
        frustumSize / 2,
        -frustumSize / 2,
        0.1,
        80
      );

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Warm technical textbook daylight
      const ambient = new THREE.AmbientLight(0xfffaf0, 1.35);
      scene.add(ambient);

      const hemi = new THREE.HemisphereLight(0xffffff, 0xe7dec8, 0.55);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff8e7, 1.55);
      keyLight.position.set(5.5, 9.5, 6.0);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      const d = 5.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.bias = -0.0008;
      scene.add(keyLight);

      // Soft shadow-receiving bench plane
      const shadowFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(32, 32),
        new THREE.ShadowMaterial({ opacity: 0.14 })
      );
      shadowFloor.rotation.x = -Math.PI / 2;
      shadowFloor.position.y = 0.001;
      shadowFloor.receiveShadow = true;
      scene.add(shadowFloor);

      // Faint isometric floor grid
      const gridHelper = new THREE.GridHelper(22, 44, 0xd8ceba, 0xe5ddcc);
      gridHelper.position.y = 0.002;
      scene.add(gridHelper);

      const glowTex = createBenchGlowTexture();
      const dashes = new CurrentDashesSystem();
      scene.add(dashes.mesh);

      // Interactive rubber-band 3D wire preview line while connecting terminals
      const previewGeo = new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 24 }, () => new THREE.Vector3())
      );
      const previewMat = new THREE.LineDashedMaterial({
        color: 0x1a9e8f,
        dashSize: 0.14,
        gapSize: 0.08,
      });
      const previewLine = new THREE.Line(previewGeo, previewMat);
      previewLine.visible = false;
      previewLine.frustumCulled = false;
      scene.add(previewLine);

      const ctx = {
        scene,
        camera,
        renderer,
        glowTex,
        partRigs: new Map<string, PartVisualRig>(),
        wireVisuals: [] as BuiltWireVisual[],
        dashes,
        gridHelper,
        previewLine,
        terminalWorldPos: new Map<string, THREE.Vector3>(),
        frustumSize,
      };
      sceneCtxRef.current = ctx;

      // Pointer & Raycasting setup
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const benchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);
      const planeHitScratch = new THREE.Vector3();

      let isPanning = false;
      let pointerDownX = 0;
      let pointerDownY = 0;
      let movedDist = 0;

      const collectHitTargets = (): THREE.Object3D[] => {
        const list: THREE.Object3D[] = [];
        ctx.partRigs.forEach((rig) => {
          rig.terminalPosts.forEach((tp) => list.push(tp.hitProxy));
          list.push(rig.partHitProxy);
        });
        for (const wv of ctx.wireVisuals) {
          list.push(wv.hitMesh);
        }
        return list;
      };

      const updatePointerNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        movedDist = 0;
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(collectHitTargets(), false);
        if (hits.length === 0 || e.button === 1 || e.button === 2) {
          isPanning = true;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const dx = e.clientX - pointerDownX;
        const dy = e.clientY - pointerDownY;
        if (isPanning && e.buttons > 0) {
          movedDist += Math.hypot(dx, dy);
          pointerDownX = e.clientX;
          pointerDownY = e.clientY;
          const panScale = 0.008 / camCtrlRef.current.zoom;
          const az = camCtrlRef.current.azimuth;
          const cosA = Math.cos(az);
          const sinA = Math.sin(az);
          camCtrlRef.current.targetPanX -= (dx * cosA + dy * sinA) * panScale;
          camCtrlRef.current.targetPanZ -= (-dx * sinA + dy * cosA) * panScale;
          return;
        }

        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(collectHitTargets(), false);

        const termHit = hits.find((h) => h.object.userData?.hitKind === 'terminal');
        const wireHit = !termHit
          ? hits.find((h) => h.object.userData?.hitKind === 'wire')
          : undefined;

        hoveredTerminalIdRef.current = termHit
          ? (termHit.object.userData.terminalId as string)
          : null;
        setHoveredWireId(wireHit ? (wireHit.object.userData.wireId as string) : null);

        if (termHit || wireHit || hits.length > 0) {
          renderer.domElement.style.cursor = 'pointer';
        } else {
          renderer.domElement.style.cursor = isPanning ? 'grabbing' : 'grab';
        }

        // Update live rubber-band 3D wire preview when a start terminal is active
        const activeTid = activeTerminalIdRef.current;
        if (activeTid && ctx.terminalWorldPos.has(activeTid)) {
          const startPos = ctx.terminalWorldPos.get(activeTid)!;
          let endPos: THREE.Vector3 | null = null;
          if (termHit) {
            const targetTid = termHit.object.userData.terminalId as string;
            endPos = ctx.terminalWorldPos.get(targetTid) || null;
          }
          if (!endPos && raycaster.ray.intersectPlane(benchPlane, planeHitScratch)) {
            endPos = planeHitScratch;
          }
          if (endPos) {
            const previewCurve = build3DWireCurve(startPos, endPos, 1);
            const pts = previewCurve.getPoints(23);
            previewLine.geometry.setFromPoints(pts);
            previewLine.computeLineDistances();
            previewLine.visible = true;
          }
        } else {
          previewLine.visible = false;
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const wasClick = movedDist < 6;
        isPanning = false;
        if (!wasClick) return;

        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(collectHitTargets(), false);

        // Priority 1: Terminal post click (start or finish wiring)
        const termHit = hits.find((h) => h.object.userData?.hitKind === 'terminal');
        if (termHit) {
          const tid = termHit.object.userData.terminalId as string;
          const pid = termHit.object.userData.partId as string;
          callbacksRef.current.onSelectPart(pid);
          callbacksRef.current.onTerminalClick(tid);
          return;
        }

        // Priority 2: Wire click (disconnect wire when not mid-wiring)
        if (!activeTerminalIdRef.current) {
          const wireHit = hits.find((h) => h.object.userData?.hitKind === 'wire');
          if (wireHit) {
            callbacksRef.current.onRemoveWire(wireHit.object.userData.wireId as string);
            return;
          }
        }

        // Priority 3: Component body click (select component, and toggle if knife switch!)
        const partHit = hits.find((h) => h.object.userData?.hitKind === 'part');
        if (partHit) {
          const pid = partHit.object.userData.partId as string;
          const pkind = partHit.object.userData.partKind as string;
          callbacksRef.current.onSelectPart(pid);
          if (pkind === 'knife_switch') {
            callbacksRef.current.onToggleSwitchPart(pid);
          }
          return;
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        camCtrlRef.current.targetZoom = THREE.MathUtils.clamp(
          camCtrlRef.current.targetZoom * factor,
          0.62,
          2.2
        );
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        ) {
          return;
        }
        const k = e.key.toLowerCase();
        if (k === 'q') camCtrlRef.current.targetAzimuth -= Math.PI / 4;
        else if (k === 'e') camCtrlRef.current.targetAzimuth += Math.PI / 4;
        else if (k === 'r') {
          camCtrlRef.current.targetAzimuth = Math.PI / 4;
          camCtrlRef.current.targetElevation = 0.64;
          camCtrlRef.current.targetZoom = 1.08;
          camCtrlRef.current.targetPanX = 0;
          camCtrlRef.current.targetPanZ = 0;
        } else if (k === 't') {
          camCtrlRef.current.targetElevation =
            camCtrlRef.current.targetElevation > 1.2 ? 0.64 : 1.48;
          if (camCtrlRef.current.targetElevation > 1.2) {
            camCtrlRef.current.targetAzimuth = 0;
          } else {
            camCtrlRef.current.targetAzimuth = Math.PI / 4;
          }
        } else if (k === '+' || k === '=') {
          camCtrlRef.current.targetZoom = Math.min(2.2, camCtrlRef.current.targetZoom * 1.15);
        } else if (k === '-' || k === '_') {
          camCtrlRef.current.targetZoom = Math.max(0.62, camCtrlRef.current.targetZoom / 1.15);
        } else if (k === 'w') camCtrlRef.current.targetPanZ -= 0.35;
        else if (k === 's') camCtrlRef.current.targetPanZ += 0.35;
        else if (k === 'a') camCtrlRef.current.targetPanX -= 0.35;
        else if (k === 'd') camCtrlRef.current.targetPanX += 0.35;
      };

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('keydown', onKeyDown);

      // ResizeObserver
      const ro = new ResizeObserver(() => {
        if (!container) return;
        const nw = container.clientWidth || 800;
        const nh = container.clientHeight || 560;
        const asp = nw / nh;
        camera.left = (-frustumSize * asp) / 2;
        camera.right = (frustumSize * asp) / 2;
        camera.top = frustumSize / 2;
        camera.bottom = -frustumSize / 2;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      });
      ro.observe(container);

      // 60 FPS Render & Ref-Projection Loop
      let animId = 0;
      const clock = new THREE.Clock();
      const projScratch = new THREE.Vector3();

      const animate = () => {
        animId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;

        const vs = viewSettingsRef.current;
        gridHelper.visible = vs.showGrid;
        if (!activeTerminalIdRef.current) {
          previewLine.visible = false;
        }

        // Optional slow idle turntable
        if (vs.turntable && !isPanning) {
          camCtrlRef.current.targetAzimuth += dt * 0.22;
        }

        // Smooth camera interpolation
        const cc = camCtrlRef.current;
        const lerpK = Math.min(1, dt * 10);
        cc.azimuth += (cc.targetAzimuth - cc.azimuth) * lerpK;
        cc.elevation += (cc.targetElevation - cc.elevation) * lerpK;
        cc.zoom += (cc.targetZoom - cc.zoom) * lerpK;
        cc.panX += (cc.targetPanX - cc.panX) * lerpK;
        cc.panZ += (cc.targetPanZ - cc.panZ) * lerpK;

        const dist = 14;
        const horiz = dist * Math.cos(cc.elevation);
        camera.position.set(
          cc.panX + horiz * Math.sin(cc.azimuth),
          dist * Math.sin(cc.elevation),
          cc.panZ + horiz * Math.cos(cc.azimuth)
        );
        camera.lookAt(cc.panX, 0.2, cc.panZ);
        if (Math.abs(camera.zoom - cc.zoom) > 0.001) {
          camera.zoom = cc.zoom;
          camera.updateProjectionMatrix();
        }

        // Update 3D component rigs
        const latestParts = partsRef.current;
        const latestSol = solutionRef.current;
        for (const p of latestParts) {
          const rig = ctx.partRigs.get(p.id);
          if (!rig) continue;
          rig.updateVisual(
            dt,
            p,
            latestSol.partTelemetry[p.id],
            selectedPartIdRef.current === p.id,
            activeTerminalIdRef.current,
            hoveredTerminalIdRef.current
          );
        }

        // Update InstancedMesh yellow current dashes
        dashes.update(ctx.wireVisuals, latestSol.wireSolutions, elapsed, vs.showCurrent);

        renderer.render(scene, camera);

        // Project floating callout & readout pills directly to DOM via refs (zero React re-renders)
        const cw = container.clientWidth || 800;
        const ch = container.clientHeight || 560;

        for (const p of latestParts) {
          const rig = ctx.partRigs.get(p.id);
          const labelEl = labelElsRef.current[p.id];
          const readoutEl = readoutElsRef.current[p.id];
          if (!rig) continue;

          if (labelEl) {
            if (!vs.showCallouts) {
              labelEl.style.display = 'none';
            } else {
              projScratch.copy(rig.labelAnchorLocal);
              rig.root.localToWorld(projScratch);
              projScratch.project(camera);
              const sx = (projScratch.x * 0.5 + 0.5) * cw;
              const sy = (-projScratch.y * 0.5 + 0.5) * ch;
              labelEl.style.display = 'block';
              labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            }
          }

          if (readoutEl) {
            const telem = latestSol.partTelemetry[p.id];
            const showBadge =
              vs.showCallouts &&
              telem &&
              (p.kind === 'light_bulb' ||
                p.kind === 'busbar_load' ||
                p.kind === 'dc_motor' ||
                telem.thermalRatio > 0.35);

            if (!showBadge) {
              readoutEl.style.display = 'none';
            } else {
              projScratch.copy(rig.readoutAnchorLocal);
              rig.root.localToWorld(projScratch);
              projScratch.project(camera);
              const sx = (projScratch.x * 0.5 + 0.5) * cw;
              const sy = (-projScratch.y * 0.5 + 0.5) * ch;
              readoutEl.style.display = 'block';
              readoutEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
              if (readoutEl.textContent !== telem.readoutPill) {
                readoutEl.textContent = telem.readoutPill;
              }
            }
          }
        }
      };
      animate();

      return () => {
        cancelAnimationFrame(animId);
        ro.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('wheel', onWheel);
        window.removeEventListener('keydown', onKeyDown);

        for (const wv of ctx.wireVisuals) disposeWireVisual(wv);
        ctx.wireVisuals = [];
        dashes.dispose();
        previewGeo.dispose();
        previewMat.dispose();
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material?.dispose();
          } else if (obj instanceof THREE.Sprite) {
            obj.material?.dispose();
          }
        });
        glowTex.dispose();
        renderer.dispose();
        sceneCtxRef.current = null;
      };
    }, []);

    // 2. Rebuild 3D Part Rigs whenever the bench part topology changes
    useEffect(() => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      ctx.partRigs.forEach((rig) => {
        rig.root.removeFromParent();
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material?.dispose();
          } else if (obj instanceof THREE.Sprite) {
            obj.material?.dispose();
          }
        });
      });
      ctx.partRigs.clear();
      ctx.terminalWorldPos.clear();

      for (const p of parts) {
        const rig = buildWorkbenchPartRig(p, ctx.glowTex);
        ctx.scene.add(rig.root);
        rig.root.updateMatrixWorld(true);
        ctx.partRigs.set(p.id, rig);

        for (const t of p.terminals) {
          const worldV = new THREE.Vector3(
            t.localOffset[0],
            t.localOffset[1],
            t.localOffset[2]
          );
          rig.root.localToWorld(worldV);
          ctx.terminalWorldPos.set(t.id, worldV);
        }
      }
    }, [partsStructureKey]);

    // 3. Rebuild Curved 3D Jumper Wires whenever `wires` or part layout changes
    useEffect(() => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      for (const wv of ctx.wireVisuals) {
        disposeWireVisual(wv);
      }
      ctx.wireVisuals = [];

      wires.forEach((w, idx) => {
        const a = ctx.terminalWorldPos.get(w.fromTerminalId);
        const b = ctx.terminalWorldPos.get(w.toTerminalId);
        if (!a || !b) return;
        const built = createWireVisual(w, a, b, idx);
        ctx.scene.add(built.group);
        ctx.wireVisuals.push(built);
      });
    }, [wires, partsStructureKey]);

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#F5EFE2] select-none">
        {/* Decorative Electronics-101 PCB Trace Frame Accents */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
           aria-hidden="true"
        >
          <path
            d="M 16 64 L 16 20 L 44 20 L 60 36 L 190 36"
            fill="none"
            stroke="#C7BCA6"
            strokeWidth="1.5"
          />
          <circle cx="194" cy="36" r="3.5" fill="none" stroke="#C7BCA6" strokeWidth="1.5" />
          <path
            d="M 28 96 L 28 168 L 46 186 L 46 250"
            fill="none"
            stroke="#C7BCA6"
            strokeWidth="1.2"
          />
          <circle cx="46" cy="254" r="3" fill="#C7BCA6" />
        </svg>

        {/* Three.js Orthographic Isometric Mount */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Active Wiring Guidance Banner */}
        {activeTerminalId && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-[#1A9E8F] text-white text-xs font-bold shadow-lg animate-pulse">
            กำลังลากสายไฟจากขั้ว {activeTerminalId} — คลิกอีกขั้วเพื่อเชื่อมต่อ (คลิกขั้วเดิมเพื่อยกเลิก)
          </div>
        )}

        {hoveredWireId && !activeTerminalId && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#1B2438]/90 text-[#FFD84D] text-[11px] font-bold shadow-md">
            คลิกที่สายไฟเส้นนี้เพื่อถอดสายออก
          </div>
        )}

        {/* Ref-Driven Projected Callout & Readout Pills */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {parts.map((p) => {
            const telem = solution.partTelemetry[p.id];
            const isDanger = (telem?.thermalRatio ?? 0) > 0.45 || telem?.isOvervoltage;
            return (
              <React.Fragment key={p.id}>
                <button
                  type="button"
                  ref={(el) => {
                    labelElsRef.current[p.id] = el;
                  }}
                  onClick={() => {
                    onSelectPart(p.id);
                    if (p.kind === 'knife_switch') onToggleSwitchPart(p.id);
                  }}
                  style={{ display: 'none', left: 0, top: 0 }}
                  className={`pointer-events-auto absolute px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase shadow-sm border transition-colors cursor-pointer ${
                    selectedPartId === p.id
                      ? 'bg-[#1A9E8F] text-white border-[#137A6E]'
                      : 'bg-white/95 text-[#1B2438] border-[#D8D0C0] hover:border-[#1A9E8F]'
                  }`}
                >
                  {p.calloutLabel}
                </button>

                <div
                  ref={(el) => {
                    readoutElsRef.current[p.id] = el;
                  }}
                  style={{ display: 'none', left: 0, top: 0 }}
                  className={`pointer-events-none absolute px-2.5 py-0.5 rounded-full text-[11px] font-mono font-extrabold shadow-md ${
                    isDanger
                      ? 'bg-[#E04F3E] text-white animate-pulse'
                      : 'bg-[#1B2438] text-[#FAF7F0]'
                  }`}
                >
                  {telem?.readoutPill ?? 'off'}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }
);

WorkbenchCanvas.displayName = 'WorkbenchCanvas';

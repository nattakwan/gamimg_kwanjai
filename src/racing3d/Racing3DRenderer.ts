/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Racing3DRenderer — Full Three.js 3D race scene engine for Battery Quest.
 * Features:
 * 1. Robust elevated highway roadbed with 3D concrete deck thickness (no z-fighting or gaps).
 * 2. Continuous 3D guardrail ribbons with reflector posts (inspired by mountain highway racing).
 * 3. Seamless closed-loop track math with centripetal Catmull-Rom splines.
 * 4. Procedural Stylized Cyclists faithfully matching the Character Creator
 *    (Tech Prodigy Kwanjai with side-braid & lightning hoodie, Prof. Watt with wild hair & goggles,
 *     Alis with spiky hair & bracers, and AI opponents).
 * 5. Two-Bone Inverse Kinematics (IK) pedaling animation locking feet to rotating pedals.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadEmber, loadKwanjai, loadAlis, loadBigbo } from './emberRider';
import { CharacterState } from '../types/game';
import { getStageBatteryItems, BatteryPickupConfig } from './batteryPickupsConfig';
import {
  createStudioEnvironment,
  createProceduralRoadMaps,
  SpeedLinesEffect,
  DisposableHandle,
  RoadSurfaceMaps,
  TerrainMaps,
  createAtmosphericSkyDome,
  createProceduralTerrainMaps,
  createTireTreadTexture,
  createConcreteBumpTexture,
  createRuggedMountainMesh,
  createRadialGlowTexture,
  createFakeGlowSprite,
  WheelTrailFX,
  SkyDomeHandle,
} from './graphicsEnhancements';
import {
  createFairytaleSteppingStoneTexture,
  buildTalesRunnerTrackDecor,
  TalesRunnerDecorHandle,
} from './talesRunnerTrackDecor';
import {
  buildSunwardCircuitDecor,
  SunwardCircuitHandle,
  SunwardTriggerResult,
} from './sunwardCircuitDecor';
import {
  createAnimeToonGradientMap,
  addAnimeOutline,
  createAnimeHeadGeometry,
  TALESRUNNER_V2_PALETTE,
  buildMaleBeanieAndHair,
  buildFemaleWavyHairAndBow,
  buildOverallStrapsAndBuckles,
} from './talesRunnerCharacter';

export interface BatteryPickupVisual {
  id: string;
  config: BatteryPickupConfig;
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  aura: THREE.Mesh;
  groundGlow: THREE.Mesh;
  glowSprite: THREE.Sprite;
  basePos: THREE.Vector3;
  surfaceUp: THREE.Vector3;
  phase: number;
  collected: boolean;
  collectT: number;
}

// ─── Track Geometry Constants ───────────────────────────────────────────────

const ROAD_HALF_WIDTH = 4.6;      // 9.2 m wide asphalt track (~11m with kerbs/shoulders — comfortable 4-bike overtaking)
const KERB_WIDTH = 0.6;           // Red/white kerbs
const SHOULDER_WIDTH = 0.9;       // Outer shoulder
const DECK_LIFT = 0.85;           // Elevates roadbed above terrain (eliminates clipping & horizon gaps)
const DECK_THICKNESS = 0.50;      // 3D concrete slab thickness
const RAIL_HEIGHT = 0.85;         // Guardrail height above deck
const RAIL_BASE = 0.25;           // Guardrail lower ribbon bound
const RAIL_OFFSET = 0.15;         // Guardrail lateral offset on shoulder
const TRACK_SAMPLES = 800;        // Arc-length samples for continuous smooth curves
const FOG_NEAR = 120;
const FOG_FAR = 650;              // Visible distance for highway horizon

// Camera Constants (DeepSeek V4 Pro Optical Flow Tuned)
const BIKE_SCALE = 1.20;             // Heroic +20% bike & rider scale for crisp smartphone readability
const CAM_DIST = 3.55;               // Tighter chase distance so bike stays bold at top speed
const CAM_HEIGHT = 1.75;             // Slightly higher to frame scaled 1.20x rider & road ahead
const CAM_LOOKAHEAD = 9.0;           // Looking down the trail for readable approach motion
const CAM_LOOK_UP = 0.72;            // Balanced aim for 1.20x bike + clear upcoming corners
const BASE_FOV = 60;                 // Focused arcade perspective (prevents fish-eye shrinking)
const MAX_FOV_KICK = 6;              // Subtle speed expansion up to 66° (+2° boost = 68° max)
const TOP_SPEED = 12.5;           // m/s (~45 km/h)

function hexColor(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// ─── Track Control Points ───────────────────────────────────────────────────

function getTrackPoints(trackId: string): THREE.Vector3[] {
  // DeepSeek V4 Pro: Exact Arc-Length Calibrated Track Points
  // Ensures 3D path length matches the physics game distance 1:1 across all circuits
  if (trackId === 'offroad_downhill') {
    // MX Offroad Downhill Trail (Target 800.0m) - Scale XZ: 0.85351
    // Starts high atop mountain ridge (Y: 65m) -> drops into steep rock descent (-22%) -> jump ramp (+8%) -> canyon -> finish
    const s = 0.85351;
    return [
      new THREE.Vector3(0 * s, 65, 0 * s),             // 0m (Ridge Peak starting line, Y: 65)
      new THREE.Vector3(35 * s, 62, -50 * s),          // 65m (Ridge roll-in, Y: 62)
      new THREE.Vector3(75 * s, 49, -110 * s),         // 145m (Entering steep gully -20%, Y: 49)
      new THREE.Vector3(55 * s, 33, -185 * s),         // 230m (Steep rocky hairpin switchback -22%, Y: 33)
      new THREE.Vector3(-10 * s, 24, -250 * s),        // 310m (Ridge edge trail, Y: 24)
      new THREE.Vector3(-60 * s, 20, -320 * s),        // 390m (Jump lip ramp +8% kicker, Y: 20)
      new THREE.Vector3(-95 * s, 13, -400 * s),        // 480m (Smooth air landing run-out, Y: 13)
      new THREE.Vector3(-110 * s, 8, -490 * s),        // 580m (Winding canyon S-bend, Y: 8)
      new THREE.Vector3(-75 * s, 4.5, -580 * s),       // 670m (Canyon exit, Y: 4.5)
      new THREE.Vector3(-20 * s, 2.0, -670 * s),       // 730m (High speed dirt sprint, Y: 2.0)
      new THREE.Vector3(35 * s, 0.5, -740 * s),        // 770m (Final straight, Y: 0.5)
      new THREE.Vector3(70 * s, 0.0, -800 * s),        // 800m (Finish arena at base of mountain, Y: 0)
    ];
  }
  if (trackId === 'hill_climb') {
    // Undulating uphill highway with realistic slope physics (Target 600.0m) - Scale XZ: 0.98476
    // Climb (+14%) -> Downhill Valley (-9%) -> Second Mountain Climb to Summit (+16%)
    const s = 0.98476;
    return [
      new THREE.Vector3(0 * s, 0, 0 * s),             // 0m (Y: 0m)
      new THREE.Vector3(30 * s, 2.5, -40 * s),        // 50m (Y: 2.5m)
      new THREE.Vector3(75 * s, 7.5, -75 * s),        // 110m (Y: 7.5m) - base of mountain
      new THREE.Vector3(95 * s, 16.0, -130 * s),      // 175m (Y: 16m) - steep climb (+14%)
      new THREE.Vector3(60 * s, 26.0, -180 * s),      // 240m (Y: 26m) - near first peak
      new THREE.Vector3(15 * s, 29.5, -205 * s),      // 275m (Y: 29.5m) - crest
      new THREE.Vector3(-35 * s, 23.5, -225 * s),     // 325m (Y: 23.5m) - downhill descent (-9%)
      new THREE.Vector3(-80 * s, 20.0, -210 * s),     // 365m (Y: 20m) - valley bottom
      new THREE.Vector3(-115 * s, 28.5, -165 * s),    // 425m (Y: 28.5m) - second mountain climb (+15%)
      new THREE.Vector3(-125 * s, 38.5, -115 * s),    // 485m (Y: 38.5m) - steep switchback (+16%)
      new THREE.Vector3(-95 * s, 43.5, -65 * s),      // 545m (Y: 43.5m) - summit
      new THREE.Vector3(-55 * s, 42.0, -30 * s),      // 600m (Y: 42m) - mountain top finish line
    ];
  }
  if (trackId === 'endurance_route') {
    // Rolling hills figure-8 circuit (Target 400.0m per lap, 1,200m 3 laps) - Scale XZ: 0.70338
    const s = 0.70338;
    return [
      new THREE.Vector3(0 * s, 0, 0 * s),
      new THREE.Vector3(50 * s, 2, -40 * s),
      new THREE.Vector3(100 * s, 4, -20 * s),
      new THREE.Vector3(135 * s, 2, -60 * s),
      new THREE.Vector3(105 * s, 5, -110 * s),
      new THREE.Vector3(50 * s, 7, -130 * s),
      new THREE.Vector3(0 * s, 4, -100 * s),
      new THREE.Vector3(-50 * s, 2, -70 * s),
      new THREE.Vector3(-80 * s, 0, -30 * s),
      new THREE.Vector3(-50 * s, 1, 10 * s),
    ];
  }
  // flat_sprint — smooth highway oval with gentle 3D elevation camber (Target 400.0m) - Scale XZ: 0.67591
  const s = 0.67591;
  return [
    new THREE.Vector3(0 * s, 0, 0 * s),
    new THREE.Vector3(45 * s, 0.3, -5 * s),
    new THREE.Vector3(95 * s, 0.7, -10 * s),
    new THREE.Vector3(145 * s, 1.1, -25 * s),
    new THREE.Vector3(180 * s, 1.4, -60 * s),
    new THREE.Vector3(175 * s, 1.6, -105 * s),
    new THREE.Vector3(135 * s, 1.3, -135 * s),
    new THREE.Vector3(85 * s, 0.9, -145 * s),
    new THREE.Vector3(30 * s, 0.5, -135 * s),
    new THREE.Vector3(-20 * s, 0.2, -105 * s),
    new THREE.Vector3(-45 * s, 0.1, -65 * s),
    new THREE.Vector3(-25 * s, 0.0, -25 * s),
  ];
}

// ─── Symplectic Spring-Damper Bike Suspension Solver (DeepSeek V4 Pro + Codex) ──

function stepBikeSuspension(
  z: number,
  dz: number,
  terrain: number,
  prevTerrain: number,
  dt: number,
  roughnessGain: number
): [number, number, number] {
  const h = Math.min(Math.max(dt, 0.001), 1 / 60);
  const k = 155.0; // Spring stiffness (N/m)
  const c = 19.5;  // Damping coefficient (N·s/m)
  const m = 1.0;   // Normalized sprung mass
  const zMax = 0.068; // Max travel (68mm)

  const alpha = Math.min(1.0, h * 14.0);
  const filteredTerrain = (1 - alpha) * prevTerrain + alpha * terrain;
  const terrainVel = (filteredTerrain - prevTerrain) / h;

  const ratio = z / zMax;
  const stopK = k * (1.0 + 18.0 * Math.max(0.0, Math.min(1.0, ratio - 0.72)));
  const springForce = stopK * z;
  const damperForce = c * (dz + roughnessGain * terrainVel);

  const accel = -(springForce + damperForce) / m;
  let newDz = dz + accel * h;
  let newZ = z + newDz * h;

  if (newZ > zMax) {
    newZ = zMax;
    newDz = Math.min(0.0, newDz);
  } else if (newZ < -0.012) {
    newZ = -0.012;
    newDz = Math.max(0.0, newDz);
  }

  return [newZ, newDz, filteredTerrain];
}

// ─── Cyclist Parts & IK Interface ──────────────────────────────────────────

interface CyclistParts {
  fitRiggedBike: (model: THREE.Group) => void;
  wheelRadius: number;
  mountEmber: (asset: Awaited<ReturnType<typeof loadEmber>>) => () => void;
  group: THREE.Group;
  rollPivot: THREE.Group;
  steerPivot: THREE.Group;
  forkSuspensionGroup: THREE.Group;
  suspZ: number;
  suspDz: number;
  suspPrevTerrain: number;
  suspPitch: number;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  body: THREE.Mesh;
  head: THREE.Mesh;
  helmet?: THREE.Mesh;
  leftUpperArm: THREE.Mesh;
  leftForeArm: THREE.Mesh;
  leftElbow: THREE.Mesh;
  rightUpperArm: THREE.Mesh;
  rightForeArm: THREE.Mesh;
  rightElbow: THREE.Mesh;
  leftUpperLeg: THREE.Mesh;
  leftLowerLeg: THREE.Mesh;
  rightUpperLeg: THREE.Mesh;
  rightLowerLeg: THREE.Mesh;
  leftKneeJoint: THREE.Mesh;
  rightKneeJoint: THREE.Mesh;
  leftShoe: THREE.Object3D;
  rightShoe: THREE.Object3D;
  leftPedalPivot: THREE.Group;
  rightPedalPivot: THREE.Group;
  crankGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  frame: THREE.Group;
  motorGlow: THREE.PointLight;
  motorBoostGlow: THREE.Sprite;
  batteryLed: THREE.Mesh;
  nameSprite: THREE.Sprite;
  brakeParticles: THREE.Points;
  updateKinematics: (
    crankAngle: number,
    speedMps: number,
    dt: number,
    slopePercent?: number,
    isBraking?: boolean
  ) => void;
  updateLegIK: (crankAngle: number) => void;
  currentLean: number;
  currentSteer: number;
  prevX: number;
}

// ─── Two-Bone Inverse Kinematics Helper ─────────────────────────────────────

function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  L1: number,
  L2: number,
  pole: THREE.Vector3
): THREE.Vector3 {
  const delta = new THREE.Vector3().subVectors(target, root);
  let d = delta.length();
  const minReach = Math.abs(L1 - L2) + 0.001;
  const maxReach = L1 + L2 - 0.001;
  d = THREE.MathUtils.clamp(d, minReach, maxReach);

  const u = delta.clone().normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  const n = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  if (n.lengthSq() < 0.0001) {
    n.set(0, 0, 1).cross(u).normalize();
  }

  return root.clone().add(u.multiplyScalar(a)).add(n.multiplyScalar(h));
}

// Helper to orient and scale a cylinder between two 3D points
function alignSegmentBetween(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, nominalLen = 1) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.set(1, len / nominalLen, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
}

// ─── Procedural Cyclist Builder (Matching Character Creator) ───────────────

function createCyclist(
  name: string,
  jerseyColor: string,
  bikeColor: string,
  isPlayer: boolean,
  glowTex: THREE.Texture,
  tireTreadTex: THREE.Texture,
  toonGradientMap: THREE.DataTexture,
  char?: CharacterState
): CyclistParts {
  const group = new THREE.Group();
  const rollPivot = new THREE.Group();
  group.add(rollPivot);

  // Deduce character archetype
  const isGirl = char ? (char.gender === 'cadet_girl' || char.bodyType === 'girl') : false;
  const isProfessor = char ? (char.jacketStyle === 'tweed_professor' || char.archetype === 'professor') : false;
  const isTechGirl = char ? (isGirl && (char.jacketStyle === 'tech_hoodie' || char.archetype === 'tech_girl')) : false;

  const hasGoggles = char ? (char.hasGoggles || isProfessor || char.faceStyle === 7) : false;
  const hasGlasses = char ? (char.hasGlasses || isProfessor || char.faceStyle === 5) : false;
  const hasMustache = char ? (!isGirl && (char.hasMustache || isProfessor || char.faceStyle === 5)) : false;

  // TalesRunner V2 (~5.5-head slender) Reference Toon Materials (bike stays PBR)
  const skinMat = new THREE.MeshToonMaterial({
    color: isGirl ? TALESRUNNER_V2_PALETTE.female.skin : TALESRUNNER_V2_PALETTE.male.skin,
    gradientMap: toonGradientMap,
  });

  const hairHex = isGirl ? '#5D4037' : '#1C2833';
  const hairMat = new THREE.MeshToonMaterial({
    color: hexColor(hairHex),
    gradientMap: toonGradientMap,
  });

  const jerseyMat = new THREE.MeshToonMaterial({
    color: isGirl ? TALESRUNNER_V2_PALETTE.female.topYellow : TALESRUNNER_V2_PALETTE.male.shirt,
    gradientMap: toonGradientMap,
  });

  const bikeMat = new THREE.MeshPhysicalMaterial({
    color: hexColor(bikeColor),
    metalness: 0.35,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: isTechGirl ? 0x0f172a : 0x1a1a2e,
    roughness: 0.78,
    metalness: 0.1,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    metalness: 0.92,
    roughness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.88,
    roughness: 0.22,
  });

  // ── 1. Bicycle Frame & Components ──
  // Ground-contact shadow ellipse directly under both tires (roadY + 0.014, never sinks or floats)
  const contactShadowGeo = new THREE.CircleGeometry(1, 24);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x050814,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.scale.set(0.26, 0.88, 1);
  contactShadow.position.set(0, -0.014, 0.03);
  group.add(contactShadow);

  const frameGroup = new THREE.Group();

  const createTube = (from: THREE.Vector3, to: THREE.Vector3, mat: THREE.Material, radius = 0.028) => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return mesh;
  };

  const bbCenter = new THREE.Vector3(0, 0.35, 0.05);        // bottom bracket
  const seatTop = new THREE.Vector3(0, 0.88, -0.22);        // seat tube top
  const headTop = new THREE.Vector3(0, 0.94, 0.48);        // head tube top
  const rearAxle = new THREE.Vector3(0, 0.34, -0.52);      // rear wheel center
  const frontAxle = new THREE.Vector3(0, 0.34, 0.58);      // front wheel center

  frameGroup.add(createTube(seatTop, headTop, bikeMat, 0.028));
  frameGroup.add(createTube(headTop, bbCenter, bikeMat, 0.032));
  frameGroup.add(createTube(bbCenter, seatTop, bikeMat, 0.028));
  frameGroup.add(createTube(bbCenter, rearAxle, bikeMat, 0.022));
  frameGroup.add(createTube(seatTop, rearAxle, bikeMat, 0.020));

  // Saddle
  const seatGeo = new THREE.BoxGeometry(0.13, 0.035, 0.24);
  const seatMesh = new THREE.Mesh(seatGeo, darkMat);
  seatMesh.position.copy(seatTop).add(new THREE.Vector3(0, 0.03, -0.02));
  frameGroup.add(seatMesh);

  // High-Tech Battery Pack on Down Tube
  const battGeo = new THREE.BoxGeometry(0.09, 0.07, 0.24);
  const battMesh = new THREE.Mesh(
    battGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      metalness: 0.28,
      roughness: 0.26,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    })
  );
  const battPos = new THREE.Vector3().addVectors(headTop, bbCenter).multiplyScalar(0.5);
  battMesh.position.copy(battPos);
  battMesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3().subVectors(bbCenter, headTop).normalize()
  );
  frameGroup.add(battMesh);

  // Battery LED
  const batteryLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  batteryLed.position.copy(battPos).add(new THREE.Vector3(0, 0.05, 0));
  frameGroup.add(batteryLed);

  rollPivot.add(frameGroup);

  // ── 1.1 Steer Assembly (Fork, Drop Handlebars, Front Wheel) ──
  // Steer pivot rotates around the head tube axis (leaning back by ~10 deg rake)
  const steerPivot = new THREE.Group();
  steerPivot.position.copy(headTop);
  rollPivot.add(steerPivot);

  // Steer collar / head tube sleeve
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.12, 10), bikeMat);
  collar.position.set(0, -0.02, 0);
  steerPivot.add(collar);

  // Front wheel axle in steerPivot local space
  const frontAxleLocal = new THREE.Vector3().subVectors(frontAxle, headTop);

  // Fork crown
  const forkCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 8), chromeMat);
  forkCrown.rotation.z = Math.PI / 2;
  forkCrown.position.set(0, -0.06, 0);
  steerPivot.add(forkCrown);

  // Upper stanchions (fixed to fork crown)
  [-0.035, 0.035].forEach((sideX) => {
    const stanchion = createTube(
      new THREE.Vector3(sideX, -0.06, 0),
      new THREE.Vector3(sideX, frontAxleLocal.y * 0.55, frontAxleLocal.z * 0.55),
      chromeMat,
      0.016
    );
    steerPivot.add(stanchion);
  });

  // Telescopic Suspension Slider Group (Compresses dynamically on downhill bumps & braking)
  const forkSuspensionGroup = new THREE.Group();
  steerPivot.add(forkSuspensionGroup);

  // Lower fork sliders (Anodized MTB suspension look)
  [-0.035, 0.035].forEach((sideX) => {
    const slider = createTube(
      new THREE.Vector3(sideX, frontAxleLocal.y * 0.50, frontAxleLocal.z * 0.50),
      new THREE.Vector3(sideX, frontAxleLocal.y, frontAxleLocal.z),
      isTechGirl ? goldMat : darkMat,
      0.022
    );
    forkSuspensionGroup.add(slider);
  });

  // Drop Handlebars (Road / Racing style) in steerPivot local space
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 0.04, 0.04);
  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), chromeMat);
  crossBar.rotation.z = Math.PI / 2;
  barGroup.add(crossBar);

  [-1, 1].forEach((side) => {
    const dropGeo = new THREE.TorusGeometry(0.08, 0.014, 6, 12, Math.PI * 0.7);
    const drop = new THREE.Mesh(dropGeo, darkMat);
    drop.position.set(side * 0.20, -0.04, 0.02);
    drop.rotation.y = side * Math.PI / 2;
    barGroup.add(drop);
  });

  // Handlebar gloves / hands (Anatomical Left = +X, Right = -X)
  const handGloveL = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 12, 10),
    isTechGirl ? darkMat : skinMat
  );
  handGloveL.position.set(0.19, -0.01, 0.04);
  handGloveL.castShadow = true;
  barGroup.add(handGloveL);

  const handGloveR = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 12, 10),
    isTechGirl ? darkMat : skinMat
  );
  handGloveR.position.set(-0.19, -0.01, 0.04);
  handGloveR.castShadow = true;
  barGroup.add(handGloveR);

  steerPivot.add(barGroup);

  // ── 2. Realistic PBR Racing Wheels (Treaded Rubber Tires, Aero Rims, Disc Brakes & Hub Motor) ──
  const tirePbrMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.86,
    metalness: 0.05,
    bumpMap: tireTreadTex,
    bumpScale: 0.014,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.55,
    roughness: 0.28,
  });
  const hubMotorMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.82,
    roughness: 0.3,
  });

  const createWheel = (center: THREE.Vector3, isRear: boolean) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.copy(center);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 12, 32), tirePbrMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.308, 0.015, 10, 32), chromeMat);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);

    // 18 Stainless Spokes
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.29, 4), chromeMat);
      spoke.position.set(0, Math.cos(angle) * 0.145, Math.sin(angle) * 0.145);
      spoke.rotation.x = angle;
      wheelGroup.add(spoke);
    }

    // Ventilated Stainless Disc Brake Rotor (left side x = -0.036)
    const rotor = new THREE.Mesh(new THREE.RingGeometry(0.048, 0.092, 24), rotorMat);
    rotor.rotation.y = Math.PI / 2;
    rotor.position.set(-0.036, 0, 0);
    wheelGroup.add(rotor);

    // Hub or Finned Brushless Rear Hub Motor
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(isRear ? 0.068 : 0.026, isRear ? 0.068 : 0.026, 0.072, 16),
      isRear ? hubMotorMat : chromeMat
    );
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);

    if (isRear) {
      // Rear Cassette Sprocket (right side x = +0.048)
      const cassette = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.014, 16), chromeMat);
      cassette.rotation.z = Math.PI / 2;
      cassette.position.set(0.048, 0, 0);
      wheelGroup.add(cassette);
    }

    return wheelGroup;
  };

  const rearWheel = createWheel(rearAxle, true);
  rollPivot.add(rearWheel);

  // Anodized Red Hydraulic Disc Brake Calipers (fixed to frame/fork)
  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.055, 0.055), caliperMat);
  rearCaliper.position.set(-0.036, rearAxle.y + 0.078, rearAxle.z + 0.045);
  frameGroup.add(rearCaliper);

  // Realistic Right-Side Drivetrain: 44T Alloy Chainring + Upper & Lower Chain Runs
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.008, 24), chromeMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.set(0.048, bbCenter.y, bbCenter.z);
  frameGroup.add(chainring);

  const chainMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.35 });
  frameGroup.add(
    createTube(
      new THREE.Vector3(0.048, bbCenter.y + 0.075, bbCenter.z),
      new THREE.Vector3(0.048, rearAxle.y + 0.035, rearAxle.z),
      chainMat,
      0.006
    )
  );
  frameGroup.add(
    createTube(
      new THREE.Vector3(0.048, bbCenter.y - 0.075, bbCenter.z),
      new THREE.Vector3(0.048, rearAxle.y - 0.035, rearAxle.z),
      chainMat,
      0.006
    )
  );

  // Front wheel is placed in frontWheelPivot under forkSuspensionGroup so it turns with steering and compresses
  const frontWheelPivot = new THREE.Group();
  frontWheelPivot.position.copy(frontAxleLocal);
  forkSuspensionGroup.add(frontWheelPivot);

  const frontWheel = createWheel(new THREE.Vector3(0, 0, 0), false);
  frontWheelPivot.add(frontWheel);

  const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.052, 0.05), caliperMat);
  frontCaliper.position.set(-0.036, frontAxleLocal.y + 0.06, frontAxleLocal.z - 0.065);
  forkSuspensionGroup.add(frontCaliper);

  // ── 3. Crank & Pedals (Wide Q-Factor ±0.18m clearing GLB e-bike frame; Locked to Leg IK) ──
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bbCenter);

  const PEDAL_Q = 0.18;
  const crankSpindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, PEDAL_Q * 2, 10).rotateZ(Math.PI / 2),
    chromeMat
  );
  crankGroup.add(crankSpindle);

  const crankArmGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.17, 8);
  const pedalGeo = new THREE.BoxGeometry(0.095, 0.018, 0.065);

  const leftPedalPivot = new THREE.Group();
  const leftCrank = new THREE.Mesh(crankArmGeo, chromeMat);
  leftCrank.position.set(PEDAL_Q, 0.085, 0);
  leftPedalPivot.add(leftCrank);
  const leftPedal = new THREE.Mesh(pedalGeo, darkMat);
  leftPedal.position.set(PEDAL_Q, 0.17, 0);
  leftPedal.castShadow = true;
  leftPedalPivot.add(leftPedal);
  crankGroup.add(leftPedalPivot);

  const rightPedalPivot = new THREE.Group();
  const rightCrank = new THREE.Mesh(crankArmGeo, chromeMat);
  rightCrank.position.set(-PEDAL_Q, -0.085, 0);
  rightPedalPivot.add(rightCrank);
  const rightPedal = new THREE.Mesh(pedalGeo, darkMat);
  rightPedal.position.set(-PEDAL_Q, -0.17, 0);
  rightPedal.castShadow = true;
  rightPedalPivot.add(rightPedal);
  crankGroup.add(rightPedalPivot);

  rollPivot.add(crankGroup);

  // ── 4. Stylized Rider Body (DeepSeek R1 Organic Kinematics) ──
  const pelvisBasePos = new THREE.Vector3(0, 0.88, -0.18);
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.copy(pelvisBasePos);
  rollPivot.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    jerseyMat
  );
  pelvisMesh.scale.set(1.1, 0.65, 0.85);
  pelvisMesh.castShadow = true;
  addAnimeOutline(pelvisMesh, 1.032);
  pelvisGroup.add(pelvisMesh);

  // Anatomical Hip markers on pelvisGroup (Left = +X, Right = -X — verified by ChatGPT gpt-6.3-astra)
  const hipL = new THREE.Object3D();
  hipL.position.set(0.13, -0.02, 0);
  pelvisGroup.add(hipL);

  const hipR = new THREE.Object3D();
  hipR.position.set(-0.13, -0.02, 0);
  pelvisGroup.add(hipR);

  // Torso (Cute Rounded Pixar/Nintendo Hoodie Capsule leaning forward at ~44 deg)
  const torsoBaseLean = THREE.MathUtils.degToRad(44);
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0.02);
  torsoGroup.rotation.set(torsoBaseLean, 0, 0, 'YXZ');
  pelvisGroup.add(torsoGroup);

  const torsoGeo = new THREE.CapsuleGeometry(0.148, 0.21, 12, 20);
  const body = new THREE.Mesh(torsoGeo, jerseyMat);
  body.scale.set(1.06, 1.0, 0.86);
  body.position.set(0, 0.22, 0);
  body.castShadow = true;
  addAnimeOutline(body, 1.032);
  torsoGroup.add(body);

  // Puffy Cute Hoodie Collar Ring around neck
  const hoodCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.132, 0.036, 10, 20),
    jerseyMat
  );
  hoodCollar.rotation.x = Math.PI / 2 + 0.15;
  hoodCollar.position.set(0, 0.39, -0.01);
  hoodCollar.castShadow = true;
  addAnimeOutline(hoodCollar, 1.035);
  torsoGroup.add(hoodCollar);

  // Clean V2 Overall Straps & Buckles (no scarf or wings by default to match reference image)
  const overallOverlay = buildOverallStrapsAndBuckles(
    isGirl ? TALESRUNNER_V2_PALETTE.female.pinafore : TALESRUNNER_V2_PALETTE.male.overalls,
    TALESRUNNER_V2_PALETTE.male.buckle,
    toonGradientMap,
    1.0
  );
  torsoGroup.add(overallOverlay);

  // Cute Miniature Energy Backpack (keeps bike battery visual cue)
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 0.23, -0.145);
  const packShell = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.082, 0.10, 8, 14),
    new THREE.MeshToonMaterial({
      color: isGirl ? TALESRUNNER_V2_PALETTE.female.pinafore : TALESRUNNER_V2_PALETTE.male.overalls,
      gradientMap: toonGradientMap,
    })
  );
  packShell.scale.set(1.12, 1.0, 0.56);
  packShell.castShadow = true;
  addAnimeOutline(packShell, 1.035);
  backpackGroup.add(packShell);

  const packLedStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.02, 0.016),
    new THREE.MeshBasicMaterial({ color: isPlayer ? 0x34d399 : 0xfacc15 })
  );
  packLedStrip.position.set(0, 0.03, -0.05);
  backpackGroup.add(packLedStrip);
  torsoGroup.add(backpackGroup);

  // Stylized Outfit Features on Torso
  if (isTechGirl) {
    // Yellow Lightning Bolt Badge on Chest
    const boltGeo = new THREE.BufferGeometry();
    const boltVerts = new Float32Array([
      -0.01, 0.32, 0.105,
       0.04, 0.32, 0.105,
      -0.02, 0.24, 0.105,
      -0.02, 0.24, 0.105,
       0.03, 0.24, 0.105,
      -0.01, 0.15, 0.105,
    ]);
    boltGeo.setAttribute('position', new THREE.BufferAttribute(boltVerts, 3));
    const boltMesh = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
    torsoGroup.add(boltMesh);

  } else if (isProfessor) {
    // Yellow inner sweater + Tweed coat lapels
    const sweater = new THREE.Mesh(
      new THREE.PlaneGeometry(0.10, 0.32),
      new THREE.MeshPhongMaterial({ color: 0xfacc15 })
    );
    sweater.position.set(0, 0.22, 0.102);
    torsoGroup.add(sweater);

    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.055, 0.01),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    badge.position.set(0.09, 0.28, 0.108);
    torsoGroup.add(badge);

  } else if (!isPlayer) {
    // Racer Number on back (like in reference image)
    const numCanvas = document.createElement('canvas');
    numCanvas.width = 128;
    numCanvas.height = 128;
    const nctx = numCanvas.getContext('2d')!;
    nctx.fillStyle = '#ffffff';
    nctx.fillRect(10, 10, 108, 108);
    nctx.fillStyle = '#000000';
    nctx.font = 'bold 50px sans-serif';
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    nctx.fillText(name.slice(0, 2).toUpperCase() || '85', 64, 64);

    const numTex = new THREE.CanvasTexture(numCanvas);
    const numPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.18),
      new THREE.MeshBasicMaterial({ map: numTex, side: THREE.DoubleSide })
    );
    numPatch.position.set(0, 0.26, -0.105);
    numPatch.rotation.y = Math.PI;
    torsoGroup.add(numPatch);
  }

  // Anatomical Shoulder markers for dynamic 2-bone arm IK (Left = +X, Right = -X)
  const shoulderL = new THREE.Object3D();
  shoulderL.position.set(0.16, 0.38, 0);
  torsoGroup.add(shoulderL);

  const shoulderR = new THREE.Object3D();
  shoulderR.position.set(-0.16, 0.38, 0);
  torsoGroup.add(shoulderR);

  // ── 5. Cute Pixar/Nintendo 1.35x Chubby-Cheek Head & Expressive Face ──
  const neckOffset = new THREE.Vector3(0, 0.48, 0.03);
  const headGroup = new THREE.Group();
  headGroup.position.copy(neckOffset);
  headGroup.rotation.set(-torsoBaseLean * 0.52, 0, 0, 'YXZ');
  torsoGroup.add(headGroup);

  // Sculpted TalesRunner V2 (~5.5-head slender) head
  const headGeo = createAnimeHeadGeometry(0.185);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  addAnimeOutline(head, 1.028);
  headGroup.add(head);

  // Attach V2 Reference Hair & Headwear (Female: wavy brown hair + black bow, Male: white beanie + dark-blue swept hair)
  const v2Headwear = isGirl
    ? buildFemaleWavyHairAndBow(toonGradientMap, 0.92)
    : buildMaleBeanieAndHair(toonGradientMap, 0.92);
  headGroup.add(v2Headwear);

  // Cute Rounded Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), skinMat);
    ear.scale.set(0.55, 1.0, 0.85);
    ear.position.set(side * 0.195, -0.01, -0.01);
    headGroup.add(ear);
  });

  // Warm Rosy Cheek Blush Ovals (visible even from 3/4 rear corner-glance!)
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xff85a1,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  [-1, 1].forEach((side) => {
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.044, 16), blushMat);
    blush.scale.set(1.25, 0.82, 1);
    blush.position.set(side * 0.135, -0.032, 0.145);
    blush.rotation.y = side * 0.68;
    headGroup.add(blush);
  });

  // Big Glossy Expressive Cartoon Eyes with Dual Specular Catchlights
  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.072, 0.025, 0.175);
    eyeGroup.rotation.y = side * 0.18;

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.040, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    sclera.scale.set(1.0, 1.25, 0.42);
    eyeGroup.add(sclera);

    // Curved dark anime upper eyelash arc
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.006, 6, 12, Math.PI * 0.85),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    lash.position.set(0, 0.012, 0.017);
    lash.rotation.z = Math.PI * 0.075;
    eyeGroup.add(lash);

    const irisColor = isTechGirl ? 0x16a34a : isProfessor ? 0x0284c7 : 0x451a03;
    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 14),
      new THREE.MeshBasicMaterial({ color: irisColor })
    );
    iris.position.set(0, 0, 0.018);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.CircleGeometry(0.016, 12),
      new THREE.MeshBasicMaterial({ color: 0x09090b })
    );
    pupil.position.set(0, 0, 0.020);
    eyeGroup.add(pupil);

    const hi1 = new THREE.Mesh(
      new THREE.CircleGeometry(0.008, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    hi1.position.set(side * 0.006 + 0.005, 0.009, 0.022);
    eyeGroup.add(hi1);

    const hi2 = new THREE.Mesh(
      new THREE.CircleGeometry(0.004, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    hi2.position.set(-side * 0.006, -0.007, 0.022);
    eyeGroup.add(hi2);

    headGroup.add(eyeGroup);
  });

  // Soft Curved Eyebrows
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.008, 0.036, 4, 8),
      new THREE.MeshBasicMaterial({ color: isProfessor ? 0xffffff : hairHex })
    );
    brow.rotation.z = Math.PI / 2 + side * -0.14;
    brow.position.set(side * 0.074, 0.088, 0.188);
    headGroup.add(brow);
  });

  // Cute Rounded Button Nose & Happy Cartoon Smile
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinMat);
  nose.scale.set(1.1, 0.88, 0.9);
  nose.position.set(0, -0.015, 0.205);
  headGroup.add(nose);

  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.007, 6, 14, Math.PI * 0.78),
    new THREE.MeshBasicMaterial({ color: 0xbe123c })
  );
  mouth.position.set(0, -0.068, 0.182);
  mouth.rotation.x = 0.22;
  mouth.rotation.z = Math.PI * 1.11;
  headGroup.add(mouth);

  // ── Hair Style & Wind-Reactive Hair Motion Pivot ──
  const hairStyle = char?.hairStyle || (isProfessor ? 'wild_scientist' : isGirl ? 'side_braid' : 'spiky');
  const hairMotionPivot = new THREE.Group();
  headGroup.add(hairMotionPivot);

  if (hairStyle === 'side_braid' || isTechGirl) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.222, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    cap.position.set(0, 0.015, -0.02);
    cap.castShadow = true;
    headGroup.add(cap);

    // Soft swept front bangs
    for (let b = 0; b < 4; b++) {
      const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.08, 6, 8), hairMat);
      bang.position.set(-0.08 + b * 0.048, 0.07 - b * 0.012, 0.165 + (1.5 - Math.abs(b - 1.5)) * 0.02);
      bang.rotation.z = -0.35;
      headGroup.add(bang);
    }

    // Wind-fluttering volumetric side braid
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.048 - s * 0.004, 10, 10), hairMat);
      seg.scale.set(1.15, 1.35, 0.92);
      seg.position.set(0.155 + Math.sin(s * 0.6) * 0.018, -0.04 - s * 0.062, -0.08 - s * 0.028);
      seg.rotation.z = s % 2 === 0 ? 0.28 : -0.28;
      hairMotionPivot.add(seg);
    }
  } else if (hairStyle === 'wild_scientist' || isProfessor) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.222, 18, 16), hairMat);
    headGroup.add(cap);

    [
      [-0.20, 0.02, 0.01], [0.20, 0.02, 0.01],
      [-0.21, -0.04, -0.06], [0.21, -0.04, -0.06],
      [0, 0.10, -0.20], [-0.10, 0.19, -0.05], [0.10, 0.19, -0.05]
    ].forEach(([px, py, pz]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), hairMat);
      puff.position.set(px, py, pz);
      hairMotionPivot.add(puff);
    });
  } else if (hairStyle === 'ponytail') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.222, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    headGroup.add(cap);

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 8, 12), hairMat);
    tail.position.set(0, 0.05, -0.24);
    tail.rotation.x = 0.85;
    hairMotionPivot.add(tail);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.222, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    headGroup.add(cap);

    for (let t = 0; t < 6; t++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.13, 8), hairMat);
      const xOff = ((t - 2.5) / 2.5) * 0.13;
      spike.position.set(xOff, 0.16, 0.06 - Math.abs(xOff) * 0.06);
      spike.rotation.x = -0.4;
      spike.rotation.z = -xOff * 1.4;
      hairMotionPivot.add(spike);
    }
  }

  // Forehead Twin Electric Goggles (glowing cyan lenses)
  if (hasGoggles) {
    const goggleGroup = new THREE.Group();
    goggleGroup.position.set(0, 0.10, 0.11);
    goggleGroup.rotation.x = -0.25;

    [-1, 1].forEach((gSide) => {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.030, 0.04, 12),
        new THREE.MeshPhongMaterial({ color: 0x334155, shininess: 80 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(gSide * 0.046, 0, 0.02);
      goggleGroup.add(barrel);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.025, 12),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.8,
        })
      );
      lens.position.set(gSide * 0.046, 0, 0.041);
      goggleGroup.add(lens);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.02), darkMat);
    bridge.position.set(0, 0, 0.02);
    goggleGroup.add(bridge);

    headGroup.add(goggleGroup);
  }

  // Round Glasses & Walrus Mustache (Professor)
  if (hasGlasses) {
    [-1, 1].forEach((gSide) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.004, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      rim.position.set(gSide * 0.055, 0.02, 0.145);
      headGroup.add(rim);
    });
  }

  if (hasMustache) {
    [-1, 1].forEach((mSide) => {
      const stache = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.08, 8),
        new THREE.MeshPhongMaterial({ color: 0xf1f5f9 })
      );
      stache.position.set(mSide * 0.032, -0.038, 0.145);
      stache.rotation.z = mSide * (-Math.PI / 2 + 0.3);
      headGroup.add(stache);
    });
  }

  // ── 6. Articulated Arms with Two-Bone IK (Elbow Flexion & Dynamic Reach) ──
  const upperArmGeo = new THREE.CylinderGeometry(0.034, 0.028, 1, 8);
  const foreArmGeo = new THREE.CylinderGeometry(0.028, 0.024, 1, 8);
  const elbowGeo = new THREE.SphereGeometry(0.032, 8, 8);

  const leftUpperArm = new THREE.Mesh(upperArmGeo, jerseyMat);
  addAnimeOutline(leftUpperArm, 1.04);
  const leftForeArm = new THREE.Mesh(foreArmGeo, jerseyMat);
  addAnimeOutline(leftForeArm, 1.04);
  const leftElbow = new THREE.Mesh(elbowGeo, jerseyMat);
  rollPivot.add(leftUpperArm);
  rollPivot.add(leftForeArm);
  rollPivot.add(leftElbow);

  const rightUpperArm = new THREE.Mesh(upperArmGeo, jerseyMat);
  addAnimeOutline(rightUpperArm, 1.04);
  const rightForeArm = new THREE.Mesh(foreArmGeo, jerseyMat);
  addAnimeOutline(rightForeArm, 1.04);
  const rightElbow = new THREE.Mesh(elbowGeo, jerseyMat);
  rollPivot.add(rightUpperArm);
  rollPivot.add(rightForeArm);
  rollPivot.add(rightElbow);

  // ── 7. TalesRunner Anime Legs & Chunky Sneakers with Verified Two-Bone IK ──
  const thighLen = 0.40;
  const calfLen = 0.40;

  const thighMat = new THREE.MeshToonMaterial({
    color: isTechGirl ? 0x334155 : isProfessor ? 0x78716c : 0x2563eb,
    gradientMap: toonGradientMap,
  });
  const calfMat = new THREE.MeshToonMaterial({
    color: isTechGirl ? 0x475569 : isProfessor ? 0x57534e : 0x1d4ed8,
    gradientMap: toonGradientMap,
  });
  const sneakerUpperMat = new THREE.MeshToonMaterial({
    color: isTechGirl ? 0x0ea5e9 : isProfessor ? 0xd97706 : 0xef4444,
    gradientMap: toonGradientMap,
  });
  const sneakerSoleMat = new THREE.MeshToonMaterial({
    color: 0xf8fafc,
    gradientMap: toonGradientMap,
  });

  const upperLegGeo = new THREE.CylinderGeometry(0.058, 0.046, 1, 12);
  const lowerLegGeo = new THREE.CylinderGeometry(0.046, 0.036, 1, 12);
  const kneeGeo = new THREE.SphereGeometry(0.047, 12, 10);

  const createChunkySneaker = () => {
    const shoeGroup = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.032, 0.19), sneakerSoleMat);
    sole.position.set(0, 0.016, 0.025);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.046, 0.085, 8, 12).rotateX(Math.PI / 2),
      sneakerUpperMat
    );
    upper.scale.set(1.05, 0.85, 1.0);
    upper.position.set(0, 0.052, 0.02);
    upper.castShadow = true;
    addAnimeOutline(upper, 1.04);
    shoeGroup.add(upper);

    const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.025), sneakerSoleMat);
    heelTab.position.set(0, 0.058, -0.068);
    shoeGroup.add(heelTab);

    return shoeGroup;
  };

  const leftUpperLeg = new THREE.Mesh(upperLegGeo, thighMat);
  leftUpperLeg.castShadow = true;
  addAnimeOutline(leftUpperLeg, 1.036);
  const leftLowerLeg = new THREE.Mesh(lowerLegGeo, calfMat);
  leftLowerLeg.castShadow = true;
  addAnimeOutline(leftLowerLeg, 1.036);
  const leftKneeJoint = new THREE.Mesh(kneeGeo, thighMat);
  leftKneeJoint.castShadow = true;
  const leftShoe = createChunkySneaker();
  rollPivot.add(leftUpperLeg);
  rollPivot.add(leftLowerLeg);
  rollPivot.add(leftKneeJoint);
  rollPivot.add(leftShoe);

  const rightUpperLeg = new THREE.Mesh(upperLegGeo, thighMat);
  rightUpperLeg.castShadow = true;
  addAnimeOutline(rightUpperLeg, 1.036);
  const rightLowerLeg = new THREE.Mesh(lowerLegGeo, calfMat);
  rightLowerLeg.castShadow = true;
  addAnimeOutline(rightLowerLeg, 1.036);
  const rightKneeJoint = new THREE.Mesh(kneeGeo, thighMat);
  rightKneeJoint.castShadow = true;
  const rightShoe = createChunkySneaker();
  rollPivot.add(rightUpperLeg);
  rollPivot.add(rightLowerLeg);
  rollPivot.add(rightKneeJoint);
  rollPivot.add(rightShoe);

  // Reusable scratch vectors for 60 FPS zero-GC kinematics
  const _sL = new THREE.Vector3();
  const _sR = new THREE.Vector3();
  const _hL = new THREE.Vector3();
  const _hR = new THREE.Vector3();
  const _hipL = new THREE.Vector3();
  const _hipR = new THREE.Vector3();
  const _poleArmL = new THREE.Vector3();
  const _poleArmR = new THREE.Vector3();
  const _pedalL = new THREE.Vector3();
  const _pedalR = new THREE.Vector3();
  // Outward-biased knee poles (+X Left, -X Right) verified by ChatGPT gpt-6.3-astra
  const _poleKneeL = new THREE.Vector3(0.26, -0.15, 1.0).normalize();
  const _poleKneeR = new THREE.Vector3(-0.26, -0.15, 1.0).normalize();

  let animTime = 0;

  // DeepSeek V4 Pro Full Organic Cyclist Kinematics, Weight Shift & Two-Bone IK Update
  let bikeRig: { front: THREE.Object3D; rear: THREE.Object3D; crank: THREE.Object3D } | undefined;
  let hasGlbRider = false;
  function alignBikeRider() {
    if (!bikeRig) return;
    pelvisBasePos.set(0, 1.032, -0.303);
    handGloveL.position.set(.273, hasGlbRider ? .033 : 0, hasGlbRider ? -.043 : 0);
    handGloveR.position.set(-.273, handGloveL.position.y, handGloveL.position.z);
  }
  const updateKinematics = (
    crankAngle: number,
    speedMps: number,
    dt: number,
    slopePercent: number = 0,
    isBraking: boolean = false
  ) => {
    if (bikeRig) {
      bikeRig.front.rotation.x = frontWheel.rotation.x;
      bikeRig.rear.rotation.x = rearWheel.rotation.x;
      bikeRig.crank.rotation.x = crankAngle - Math.PI / 2;
    }
    animTime += dt;
    const activity = THREE.MathUtils.clamp(speedMps / 3.0, 0.0, 1.0);
    const s = Math.sin(crankAngle);
    const c = Math.cos(crankAngle);
    const down = 0.5 - 0.5 * Math.cos(2 * crankAngle);

    // Dynamic Weight Shift (MX Offroad Master inspired):
    // On Downhill (slope < 0): rider shifts weight back (Lean Back) over rear wheel to prevent over-the-bars!
    // On Steep Uphill (slope > 0): rider shifts weight forward to keep front wheel planted
    const slopeFactor = THREE.MathUtils.clamp(slopePercent / 20.0, -1.0, 1.0);
    const weightShiftZ = slopeFactor < 0
      ? -slopeFactor * 0.09   // Shifting hips back up to +9cm on -20% descent
      : -slopeFactor * 0.04;  // Shifting forward up to -4cm on +20% climb
    const weightShiftY = slopeFactor < 0 ? -0.024 * Math.abs(slopeFactor) : 0.008 * slopeFactor;

    // 1. Pelvis Dynamic Sway & Heave
    const pelvicHeave = -0.016 * down * activity + weightShiftY;
    const pelvicSway = 0.008 * s * activity;
    const pelvicRoll = -0.035 * s * activity;
    const pelvicYaw = -0.022 * c * activity;
    const pelvicPitch = 0.008 * down * activity + (slopeFactor < 0 ? 0.12 * -slopeFactor : -0.06 * slopeFactor);

    pelvisGroup.position.copy(pelvisBasePos);
    pelvisGroup.position.y += pelvicHeave;
    pelvisGroup.position.x += pelvicSway;
    pelvisGroup.position.z += weightShiftZ;
    pelvisGroup.rotation.set(pelvicPitch, pelvicYaw, pelvicRoll, 'YXZ');

    // 2. Torso Dynamic Effort Bobbing, Counter-Roll & Lateral Sway
    const torsoCounterPitch = slopeFactor < 0 ? -0.26 * Math.abs(slopeFactor) : 0.14 * slopeFactor;
    const torsoPitch = torsoBaseLean + 0.038 * down * activity + torsoCounterPitch;
    const torsoRoll = -pelvicRoll * 0.65 + 0.012 * s * activity;
    const torsoYaw = -pelvicYaw * 0.35 + 0.015 * s * activity;
    const torsoLateral = 0.006 * s * activity;

    torsoGroup.position.set(torsoLateral, 0.06, 0.02);
    torsoGroup.rotation.set(torsoPitch, torsoYaw, torsoRoll, 'YXZ');

    // 3. Keep front wheel planted flush on road (chassis suspension handled by Spring-Damper on rollPivot)
    forkSuspensionGroup.position.set(0, 0, 0);

    // 4. Head & Neck Gaze Stabilization + Cute Corner-Apex Side-Glance & Wind-Flutter Hair
    const totalPitch = pelvicPitch + (torsoPitch - torsoBaseLean);
    const totalYaw = pelvicYaw + torsoYaw;
    const totalRoll = pelvicRoll + torsoRoll;

    const steerGlance = THREE.MathUtils.clamp(steerPivot.rotation.y * 1.15, -0.34, 0.34);
    const playfulPeek = Math.sin(crankAngle * 0.16) * 0.12 * activity;
    const neckPitch = -torsoBaseLean * 0.52 - totalPitch * 0.80 + 0.018 * Math.sin(2 * crankAngle) * activity;
    const neckYaw = -totalYaw * 0.75 + steerGlance + playfulPeek;
    const neckRoll = -totalRoll * 0.72 + steerGlance * 0.18;

    headGroup.rotation.set(neckPitch, neckYaw, neckRoll, 'YXZ');

    // Wind-reactive hair / braid bounce proportional to speed & cadence
    const windSpeed01 = THREE.MathUtils.clamp(speedMps / TOP_SPEED, 0, 1.3);
    hairMotionPivot.rotation.x = 0.16 * windSpeed01 + Math.sin(crankAngle * 2.0) * 0.08 * windSpeed01;
    hairMotionPivot.rotation.z = Math.sin(crankAngle * 1.5) * 0.07 * windSpeed01 - steerGlance * 0.25;

    // Refresh full hierarchy transforms (including ancestors) before reading IK anchors
    group.updateWorldMatrix(true, true);

    // 4. Arms IK (Dynamic Shoulders -> Steering Handlebars, Left = +X, Right = -X)
    shoulderL.getWorldPosition(_sL);
    shoulderR.getWorldPosition(_sR);
    handGloveL.getWorldPosition(_hL);
    handGloveR.getWorldPosition(_hR);

    rollPivot.worldToLocal(_sL);
    rollPivot.worldToLocal(_sR);
    rollPivot.worldToLocal(_hL);
    rollPivot.worldToLocal(_hR);

    const armL1 = 0.27;
    const armL2 = 0.25;
    _poleArmL.copy(_sL).add(new THREE.Vector3(0.40, -0.15, -0.10));
    _poleArmR.copy(_sR).add(new THREE.Vector3(-0.40, -0.15, -0.10));

    const elbowL = solveTwoBoneIK(_sL, _hL, armL1, armL2, _poleArmL);
    const elbowR = solveTwoBoneIK(_sR, _hR, armL1, armL2, _poleArmR);

    alignSegmentBetween(leftUpperArm, _sL, elbowL, 1);
    leftElbow.position.copy(elbowL);
    alignSegmentBetween(leftForeArm, elbowL, _hL, 1);

    alignSegmentBetween(rightUpperArm, _sR, elbowR, 1);
    rightElbow.position.copy(elbowR);
    alignSegmentBetween(rightForeArm, elbowR, _hR, 1);

    // 5. Legs IK (Dynamic Hips -> Actual Rotating Pedal World Positions, zero phase drift!)
    hipL.getWorldPosition(_hipL);
    hipR.getWorldPosition(_hipR);
    leftPedal.getWorldPosition(_pedalL);
    rightPedal.getWorldPosition(_pedalR);

    rollPivot.worldToLocal(_hipL);
    rollPivot.worldToLocal(_hipR);
    rollPivot.worldToLocal(_pedalL);
    rollPivot.worldToLocal(_pedalR);

    const leftKnee = solveTwoBoneIK(_hipL, _pedalL, thighLen, calfLen, _poleKneeL);
    const rightKnee = solveTwoBoneIK(_hipR, _pedalR, thighLen, calfLen, _poleKneeR);

    alignSegmentBetween(leftUpperLeg, _hipL, leftKnee, 1);
    leftKneeJoint.position.copy(leftKnee);
    alignSegmentBetween(leftLowerLeg, leftKnee, _pedalL, 1);
    leftShoe.position.copy(_pedalL);
    leftShoe.rotation.x = Math.cos(crankAngle) * 0.18;

    alignSegmentBetween(rightUpperLeg, _hipR, rightKnee, 1);
    rightKneeJoint.position.copy(rightKnee);
    alignSegmentBetween(rightLowerLeg, rightKnee, _pedalR, 1);
    rightShoe.position.copy(_pedalR);
    rightShoe.rotation.x = -Math.cos(crankAngle) * 0.18;
  };

  // Backward compatibility alias
  const updateLegIK = (crankAngle: number) => {
    updateKinematics(crankAngle, 5.0, 0.016);
  };

  // Initial pose initialization
  updateKinematics(0, 0, 0.016);

  // ── 8. Motor Glow, Bike Lights (Fake Glow Sprites), Particles & Name Badge ──
  const motorGlow = new THREE.PointLight(0x38bdf8, 0, 3);
  motorGlow.position.copy(rearAxle).add(new THREE.Vector3(0, 0.1, 0));
  rollPivot.add(motorGlow);

  // Additive Fake Glow Sprites (0 extra render passes)
  const headlightGlow = createFakeGlowSprite(glowTex, 0xfff3c4, 0.52, 0.58);
  headlightGlow.position.set(0, -0.02, 0.16);
  steerPivot.add(headlightGlow);

  const taillightGlow = createFakeGlowSprite(glowTex, 0xff3b30, 0.42, 0.72);
  taillightGlow.position.copy(seatTop).add(new THREE.Vector3(0, -0.02, -0.17));
  frameGroup.add(taillightGlow);

  const motorBoostGlow = createFakeGlowSprite(glowTex, 0x38bdf8, 0.92, 0);
  motorBoostGlow.position.copy(rearAxle).add(new THREE.Vector3(0, 0.05, 0));
  motorBoostGlow.visible = false;
  rollPivot.add(motorBoostGlow);

  // Name badge sprite (stays directly on root group so it stays upright above rider)
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isPlayer ? 'rgba(2, 132, 199, 0.85)' : 'rgba(15, 23, 42, 0.75)';
  ctx.roundRect(4, 4, 248, 56, 12);
  ctx.fill();
  ctx.strokeStyle = isPlayer ? '#38bdf8' : '#94a3b8';
  ctx.lineWidth = 3;
  ctx.roundRect(4, 4, 248, 56, 12);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 32);

  const spriteTex = new THREE.CanvasTexture(canvas);
  const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, depthTest: false });
  const nameSprite = new THREE.Sprite(spriteMat);
  nameSprite.position.set(0, 1.95, 0.2);
  nameSprite.scale.set(1.5, 0.38, 1);
  group.add(nameSprite);

  // Brake sparks particles
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(30 * 3);
  for (let i = 0; i < 30 * 3; i += 3) {
    sparkPos[i] = rearAxle.x + (Math.random() - 0.5) * 0.15;
    sparkPos[i + 1] = rearAxle.y + (Math.random() - 0.5) * 0.15;
    sparkPos[i + 2] = rearAxle.z - Math.random() * 0.5;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const brakeParticles = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: 0xf59e0b, size: 0.05, transparent: true, opacity: 0 })
  );
  rollPivot.add(brakeParticles);

  return {
    wheelRadius: .34,
    fitRiggedBike(model) {
      const front = model.getObjectByName('Front_Wheel');
      const rear = model.getObjectByName('Rear_Wheel');
      const crank = model.getObjectByName('Crankset');
      if (!front || !rear || !crank) throw Error('Bicycle wheel or crank pivot missing');
      bikeRig = { front, rear, crank };
      this.wheelRadius = .365;
      model.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      frameGroup.children.forEach(o => { o.visible = false; });
      frameGroup.add(model);
      steerPivot.visible = rearWheel.visible = crankGroup.visible = false;
      // Keep the hidden pedal targets in the IK hierarchy, aligned with the GLB.
      crankGroup.position.copy(crank.position);
      leftPedal.position.set(.173, .157, 0);
      rightPedal.position.set(-.173, -.157, 0);
      barGroup.children.forEach(o => { o.visible = o === handGloveL || o === handGloveR; });
      rollPivot.add(barGroup);
      barGroup.position.set(0, 1.107, .408);
      alignBikeRider();
    },
    mountEmber(asset) {
      const limbs = {
        Arm_L: leftUpperArm, Arm_R: rightUpperArm,
        Forearm_L: leftForeArm, Forearm_R: rightForeArm,
        Thigh_L: leftUpperLeg, Thigh_R: rightUpperLeg,
        Shin_L: leftLowerLeg, Shin_R: rightLowerLeg,
      };
      const hands = [handGloveL, handGloveR];
      const originalPositions = hands.map(hand => hand.position.clone());
      const unmount = asset.mount({
        Head: headGroup, Spine: torsoGroup, Hips: pelvisGroup,
        Foot_L: leftShoe, Foot_R: rightShoe,
      }, { ...limbs, Hand_L: handGloveL, Hand_R: handGloveR }, [
        pelvisMesh, leftElbow, rightElbow,
        ...torsoGroup.children.filter(o => o !== headGroup && o !== shoulderL && o !== shoulderR),
        ...headGroup.children, ...leftShoe.children, ...rightShoe.children,
        ...Object.values(limbs).flatMap(o => o.children),
      ]);
      // IK targets the wrist, while the fingers wrap around the bar axis.
      hands.forEach((hand, i) => hand.position.set(i ? -0.151 : 0.151, 0.033, -0.043));
      // Seat top is at 0.9275 m. Ember's shorts extend 0.076 m below the hips.
      const previousHeight = pelvisBasePos.y;
      pelvisBasePos.y = 0.998;
      hasGlbRider = true;
      alignBikeRider();
      return () => {
        pelvisBasePos.y = previousHeight;
        hasGlbRider = false;
        unmount();
        hands.forEach((hand, i) => hand.position.copy(originalPositions[i]));
        alignBikeRider();
      };
    },
    group,
    rollPivot,
    steerPivot,
    forkSuspensionGroup,
    suspZ: 0,
    suspDz: 0,
    suspPrevTerrain: 0,
    suspPitch: 0,
    pelvisGroup,
    torsoGroup,
    headGroup,
    body,
    head,
    leftUpperArm,
    leftForeArm,
    leftElbow,
    rightUpperArm,
    rightForeArm,
    rightElbow,
    leftUpperLeg,
    leftLowerLeg,
    rightUpperLeg,
    rightLowerLeg,
    leftKneeJoint,
    rightKneeJoint,
    leftShoe,
    rightShoe,
    leftPedalPivot,
    rightPedalPivot,
    crankGroup,
    frontWheel,
    rearWheel,
    frame: frameGroup,
    motorGlow,
    motorBoostGlow,
    batteryLed,
    nameSprite,
    brakeParticles,
    updateKinematics,
    updateLegIK,
    currentLean: 0,
    currentSteer: 0,
    prevX: 0,
  };
}

// ─── Main Renderer Class ────────────────────────────────────────────────────

export interface RacerUpdate {
  id: string;
  name: string;
  z: number;
  x: number;
  speedMps: number;
  isPedaling: boolean;
  isMotorActive: boolean;
  isBraking: boolean;
  batteryPct: number;
  color: string;
  isPlayer: boolean;
  jerseyColor: string;
  bikeColor: string;
  character?: CharacterState;
  slopePercent?: number;
  isRegenActive?: boolean;
}

export class Racing3DRenderer {
  private container: HTMLDivElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private cyclists: Map<string, CyclistParts> = new Map();
  private ember?: Awaited<ReturnType<typeof loadEmber>>;
  private kwanjai?: Awaited<ReturnType<typeof loadKwanjai>>;
  private alis?: Awaited<ReturnType<typeof loadAlis>>;
  private bigbo?: Awaited<ReturnType<typeof loadBigbo>>;
  private restoreRacers: Map<string, () => void> = new Map();

  async setRacerGlb(racerId: string, variant: 'ember' | 'kwanjai' | 'alis' | 'bigbo' | null) {
    const racer = this.cyclists.get(racerId);
    if (!racer) return;
    let asset: Awaited<ReturnType<typeof loadEmber>> | undefined;
    if (variant === 'ember') {
      if (!this.ember) {
        const loaded = await loadEmber();
        if (this.cyclists.get(racerId) !== racer) { loaded.dispose(); return; }
        this.ember = loaded;
      }
      asset = this.ember;
    } else if (variant === 'kwanjai') {
      if (!this.kwanjai) {
        const loaded = await loadKwanjai();
        if (this.cyclists.get(racerId) !== racer) { loaded.dispose(); return; }
        this.kwanjai = loaded;
      }
      asset = this.kwanjai;
    } else if (variant === 'alis') {
      if (!this.alis) {
        const loaded = await loadAlis();
        if (this.cyclists.get(racerId) !== racer) { loaded.dispose(); return; }
        this.alis = loaded;
      }
      asset = this.alis;
    } else if (variant === 'bigbo') {
      if (!this.bigbo) {
        const loaded = await loadBigbo();
        if (this.cyclists.get(racerId) !== racer) { loaded.dispose(); return; }
        this.bigbo = loaded;
      }
      asset = this.bigbo;
    }
    this.restoreRacers.get(racerId)?.();
    if (asset) {
      this.restoreRacers.set(racerId, racer.mountEmber(asset));
    } else {
      this.restoreRacers.delete(racerId);
    }
  }

  async setGlbRider(variant: 'ember' | 'kwanjai' | 'alis' | 'bigbo' | null) {
    return this.setRacerGlb('player', variant);
  }

  async setEmber(enabled: boolean) {
    return this.setGlbRider(enabled ? 'ember' : null);
  }
  private envGroup: THREE.Group = new THREE.Group();
  private batteryPickups: Map<string, BatteryPickupVisual> = new Map();
  private batteryPickupsGroup: THREE.Group = new THREE.Group();

  // Track
  private trackCurve!: THREE.CatmullRomCurve3;
  private trackArcLength: number = 0;
  private gameTrackLength: number;
  private trackId: string;
  private isClosedTrack: boolean;
  private laps: number;

  // Pre-sampled track frames
  private sampledPositions: THREE.Vector3[] = [];
  private sampledTangents: THREE.Vector3[] = [];
  private sampledNormals: THREE.Vector3[] = [];
  private sampledCurvatures: number[] = [];

  // Chase camera smoothing & dynamics (Spring-Arm, Horizon Banking & Apex Lead)
  private smoothCamPos = new THREE.Vector3(0, 5, 12);
  private smoothCamTarget = new THREE.Vector3(0, 2, 0);
  private smoothCamLateral: number = 0;
  private smoothCamRoll: number = 0;
  private smoothFov: number = BASE_FOV;

  // Time & animations
  private elapsedTime = 0;
  private resizeObserver: ResizeObserver;
  private currentWidth = 0;
  private currentHeight = 0;

  // 3D Starting Traffic Lights
  private startLights: {
    redMat: THREE.MeshBasicMaterial;
    amberMat: THREE.MeshBasicMaterial;
    greenMat: THREE.MeshBasicMaterial;
    redGlow: THREE.Sprite;
    amberGlow: THREE.Sprite;
    greenGlow: THREE.Sprite;
  } | null = null;

  // Collision impact visual effects
  private cameraShake: number = 0;
  private collisionShockwave: THREE.Mesh | null = null;
  private shockwaveLife: number = 0;

  // PBR IBL, Dynamic Sun Shadow & 60 FPS Biome Sky / Speed FX
  private sunLight: THREE.DirectionalLight | null = null;
  private readonly sunOffset = new THREE.Vector3(66, 86, -50);
  private envHandle: DisposableHandle | null = null;
  private roadMaps: RoadSurfaceMaps | null = null;
  private fairytaleRoadTex: THREE.CanvasTexture | null = null;
  private talesRunnerDecor: TalesRunnerDecorHandle | null = null;
  private sunwardDecor: SunwardCircuitHandle | null = null;
  private rearViewEnabled = false;
  private terrainMaps: TerrainMaps | null = null;
  private tireTreadTex: THREE.CanvasTexture;
  private concreteBumpTex: THREE.CanvasTexture;
  private toonGradientMap: THREE.DataTexture;
  private speedLines: SpeedLinesEffect | null = null;
  private glowTex: THREE.CanvasTexture;
  private skyDome: SkyDomeHandle | null = null;
  private wheelTrail: WheelTrailFX | null = null;
  private readonly trailEmitScratch = new THREE.Vector3();
  private smoothBoostRatio: number = 0;

  // Sky, stadium blimp & drifting clouds
  private clouds: THREE.Group[] = [];
  private spectators: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private stadiumBlimp: THREE.Group | null = null;
  private trackCenterX: number = 0;
  private trackCenterZ: number = 0;
  private trackSpanX: number = 100;
  private trackSpanZ: number = 100;

  constructor(
    container: HTMLDivElement,
    trackId: string,
    gameTrackLength: number,
    laps: number = 1,
    private playerBike: import('../types/game').BikeModelId = 'lumen'
  ) {
    this.container = container;
    this.gameTrackLength = gameTrackLength;
    this.trackId = trackId;
    this.laps = laps;
    this.isClosedTrack = trackId !== 'hill_climb' && trackId !== 'offroad_downhill';


    // ── 1. Scene & Track-Biome Realistic Natural Atmosphere ──
    this.scene = new THREE.Scene();
    this.skyDome = createAtmosphericSkyDome(trackId);
    const biomePalette = this.skyDome.palette;
    this.sunOffset.set(...biomePalette.sunOffset);
    this.scene.background = new THREE.Color(biomePalette.horizonHex);
    this.scene.fog = new THREE.Fog(biomePalette.horizonHex, 240, 1550);

    // Shared instance-owned procedural PBR, Toon & Glow textures (disposed once in dispose())
    this.glowTex = createRadialGlowTexture();
    this.tireTreadTex = createTireTreadTexture();
    this.concreteBumpTex = createConcreteBumpTexture();
    this.toonGradientMap = createAnimeToonGradientMap();
    this.scene.add(this.skyDome.object);
    this.wheelTrail = new WheelTrailFX(this.glowTex);
    this.scene.add(this.wheelTrail.group);

    // ── 2. Camera ──
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    this.currentWidth = w;
    this.currentHeight = h;
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, w / h, 0.1, 2500);
    this.camera.position.set(0, 5, 12);
    this.scene.add(this.camera);

    // ── 3. WebGL Renderer ──
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // ── 3.5 Procedural Studio IBL Environment & Speed Lines ──
    this.envHandle = createStudioEnvironment(this.renderer, this.scene, 0.72);
    this.speedLines = new SpeedLinesEffect(this.camera, 84);

    // ── 4. Lights ──
    this.setupLighting();

    // ── 5. Track with 3D Deck & Continuous Guardrails ──
    this.buildTrack(trackId);

    // ── 6. Battery Energy Pickups ──
    this.scene.add(this.batteryPickupsGroup);
    this.buildBatteryPickups(trackId);

    // ── 7. Collision Impact Visual Decal (Reusable, zero-recompile) ──
    const shockwaveGeo = new THREE.RingGeometry(0.3, 0.85, 24);
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.collisionShockwave = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    this.collisionShockwave.rotation.x = Math.PI / 2;
    this.collisionShockwave.position.set(0, -9999, 0);
    this.scene.add(this.collisionShockwave);

    // ── 8. Environment & Scenery ──
    this.buildEnvironment(trackId);
    if (trackId === 'flat_sprint') {
      this.talesRunnerDecor = buildTalesRunnerTrackDecor(
        (d) => {
          const s = this.getTrackPosition(d, 0);
          return { pos: s.position, tangent: s.tangent, normal: s.normal };
        },
        this.gameTrackLength,
        ROAD_HALF_WIDTH
      );
      this.scene.add(this.talesRunnerDecor.group);
    } else if (trackId === 'endurance_route') {
      const lapLen = this.gameTrackLength / Math.max(1, this.laps);
      this.sunwardDecor = buildSunwardCircuitDecor(
        (d) => {
          const s = this.getTrackPosition(d, 0);
          return { pos: s.position, tangent: s.tangent, normal: s.normal };
        },
        lapLen,
        ROAD_HALF_WIDTH
      );
      this.scene.add(this.sunwardDecor.group);
    }

    // ── 9. Resize Observer ──
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  // ─── Lighting Setup ────────────────────────────────────────────────────────

  private setupLighting() {
    const pal = this.skyDome?.palette;
    const ambient = new THREE.AmbientLight(pal ? pal.ambientHex : 0xeef6ff, 0.42);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(
      pal ? pal.hemiSkyHex : 0xd9eeff,
      pal ? pal.hemiGroundHex : 0x294d2c,
      0.64
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      pal ? pal.sunLightHex : 0xfff8eb,
      pal ? pal.sunIntensity : 1.82
    );
    sun.position.copy(this.sunOffset);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    const shadowD = 36;
    sun.shadow.camera.left = -shadowD;
    sun.shadow.camera.right = shadowD;
    sun.shadow.camera.top = shadowD;
    sun.shadow.camera.bottom = -shadowD;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;
  }

  // ─── Track Builder (Elevated 3D Highway) ───────────────────────────────────

  private buildTrack(trackId: string) {
    const points = getTrackPoints(trackId);
    this.trackCurve = new THREE.CatmullRomCurve3(points, this.isClosedTrack, 'centripetal', 0.5);
    this.trackArcLength = this.trackCurve.getLength();

    // Pre-sample frames with DECK_LIFT
    this.sampledPositions = [];
    this.sampledTangents = [];
    this.sampledNormals = [];

    const up = new THREE.Vector3(0, 1, 0);
    const fallbackRef = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const u = i / TRACK_SAMPLES;
      const pos = this.trackCurve.getPointAt(u);
      pos.y += DECK_LIFT; // Elevate road deck above terrain to eliminate clipping

      const tan = this.trackCurve.getTangentAt(u).normalize();
      
      // DeepSeek V4 Pro: Lateral Right Vector R = normalize(Tangent x UP)
      // Intrinsically oriented to rider's true right-hand side across all angles and track loops.
      // Left button steers Left, Right button steers Right consistently on every track.
      let normal: THREE.Vector3;
      if (Math.abs(tan.dot(up)) > 0.999) {
        normal = new THREE.Vector3().crossVectors(fallbackRef, up).normalize();
      } else {
        normal = new THREE.Vector3().crossVectors(tan, up).normalize();
      }

      this.sampledPositions.push(pos);
      this.sampledTangents.push(tan);
      this.sampledNormals.push(normal);
    }

    // Precalculate signed curvature at each station for realistic bike leaning physics
    this.sampledCurvatures = [];
    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(TRACK_SAMPLES, i + 1);
      const t0 = this.sampledTangents[i0];
      const t1 = this.sampledTangents[i1];
      const p0 = this.sampledPositions[i0];
      const p1 = this.sampledPositions[i1];
      const ds = Math.max(0.01, p0.distanceTo(p1));
      // Signed curvature in horizontal plane: cross(t0, t1).y
      const signedKappa = (t0.z * t1.x - t0.x * t1.z) / ds;
      this.sampledCurvatures.push(signedKappa);
    }

    // 1. Build Elevated Road Deck with 3D Thickness
    this.buildRoadMesh();

    // 2. Build Continuous Guardrails with Reflector Posts
    this.buildContinuousGuardrails();

    // 3. Build Viaduct Bridge Piers (concrete pillars supporting elevated spans)
    this.buildViaductPiers();

    // 4. Build Continuous Sloping Earth Embankment Skirt (connecting road deck to ground)
    this.buildEmbankmentSkirt();

    // 5. Build Start Gantry & Finish Line
    this.buildStartGantry();
    this.buildFinishLine();
  }

  // ─── 3D Road Deck Geometry ────────────────────────────────────────────────

  private buildRoadMesh() {
    const numSeg = TRACK_SAMPLES;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const uvs: number[] = [];

    // Helper to generate quad strips between two 3D point chains with correct counter-clockwise winding
    const addStrip = (
      leftChain: THREE.Vector3[],
      rightChain: THREE.Vector3[],
      colorFn: (i: number) => [number, number, number]
    ) => {
      const baseIdx = positions.length / 3;
      const count = leftChain.length;

      for (let i = 0; i < count; i++) {
        const l = leftChain[i];
        const r = rightChain[i];
        positions.push(l.x, l.y, l.z);
        positions.push(r.x, r.y, r.z);

        const [cr, cg, cb] = colorFn(i);
        colors.push(cr, cg, cb, cr, cg, cb);

        const v = (i / numSeg) * 40;
        uvs.push(0, v, 1, v);

        if (i < numSeg) {
          const nextI = i + 1;
          const a0 = baseIdx + i * 2;
          const b0 = baseIdx + i * 2 + 1;
          const a1 = baseIdx + nextI * 2;
          const b1 = baseIdx + nextI * 2 + 1;

          // Counter-clockwise upward-facing triangles
          indices.push(a0, b0, a1);
          indices.push(b0, b1, a1);
        }
      }
    };

    // Calculate road contours along spline
    const asphaltLeft: THREE.Vector3[] = [];
    const asphaltRight: THREE.Vector3[] = [];
    const kerbLeftOuter: THREE.Vector3[] = [];
    const kerbRightOuter: THREE.Vector3[] = [];
    const shoulderLeftOuter: THREE.Vector3[] = [];
    const shoulderRightOuter: THREE.Vector3[] = [];
    const deckBottomLeft: THREE.Vector3[] = [];
    const deckBottomRight: THREE.Vector3[] = [];

    const totalWidth = ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH;

    for (let i = 0; i <= numSeg; i++) {
      const pos = this.sampledPositions[i];
      const norm = this.sampledNormals[i];

      // Top surface contours
      asphaltLeft.push(pos.clone().addScaledVector(norm, -ROAD_HALF_WIDTH));
      asphaltRight.push(pos.clone().addScaledVector(norm, ROAD_HALF_WIDTH));

      kerbLeftOuter.push(pos.clone().addScaledVector(norm, -(ROAD_HALF_WIDTH + KERB_WIDTH)));
      kerbRightOuter.push(pos.clone().addScaledVector(norm, (ROAD_HALF_WIDTH + KERB_WIDTH)));

      const sL = pos.clone().addScaledVector(norm, -totalWidth);
      const sR = pos.clone().addScaledVector(norm, totalWidth);
      shoulderLeftOuter.push(sL);
      shoulderRightOuter.push(sR);

      // Deck bottom contours (lowered by DECK_THICKNESS)
      deckBottomLeft.push(sL.clone().add(new THREE.Vector3(0, -DECK_THICKNESS, 0)));
      deckBottomRight.push(sR.clone().add(new THREE.Vector3(0, -DECK_THICKNESS, 0)));
    }

    const isOffroad = this.trackId === 'offroad_downhill';

    // 1. Surface Strip (Asphalt Highway or Offroad Mountain Dirt Trail)
    addStrip(asphaltLeft, asphaltRight, (i) => {
      if (isOffroad) {
        const isAlt = Math.floor(i / 5) % 2 === 0;
        return isAlt ? [0.38, 0.26, 0.16] : [0.32, 0.22, 0.13]; // Warm mountain dirt/gravel trail
      }
      const isAlt = Math.floor(i / 6) % 2 === 0;
      const c = isAlt ? 0.16 : 0.13;
      return [c, c, c + 0.015];
    });

    // 2. Left Kerb (Red/White or Weathered Mountain Stone)
    addStrip(kerbLeftOuter, asphaltLeft, (i) => {
      if (isOffroad) {
        const isStone = Math.floor(i / 4) % 2 === 0;
        return isStone ? [0.45, 0.40, 0.35] : [0.30, 0.26, 0.22];
      }
      const isRed = Math.floor(i / 6) % 2 === 0;
      return isRed ? [0.95, 0.15, 0.15] : [0.95, 0.95, 0.95];
    });

    // 3. Right Kerb (Red/White or Weathered Mountain Stone)
    addStrip(asphaltRight, kerbRightOuter, (i) => {
      if (isOffroad) {
        const isStone = Math.floor(i / 4) % 2 === 0;
        return isStone ? [0.45, 0.40, 0.35] : [0.30, 0.26, 0.22];
      }
      const isRed = Math.floor(i / 6) % 2 === 0;
      return isRed ? [0.95, 0.15, 0.15] : [0.95, 0.95, 0.95];
    });

    // 4. Outer Shoulders
    addStrip(shoulderLeftOuter, kerbLeftOuter, () =>
      isOffroad ? [0.24, 0.18, 0.12] : [0.22, 0.22, 0.24]
    );
    addStrip(kerbRightOuter, shoulderRightOuter, () =>
      isOffroad ? [0.24, 0.18, 0.12] : [0.22, 0.22, 0.24]
    );

    // 5. Concrete Side Walls (descending to deck underside)
    addStrip(deckBottomLeft, shoulderLeftOuter, () => [0.35, 0.35, 0.38]);
    addStrip(shoulderRightOuter, deckBottomRight, () => [0.35, 0.35, 0.38]);

    // 6. Deck Underside
    addStrip(deckBottomRight, deckBottomLeft, () => [0.18, 0.18, 0.20]);

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    this.roadMaps?.dispose();
    this.roadMaps = createProceduralRoadMaps(
      isOffroad ? 'dirt' : 'asphalt',
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.fairytaleRoadTex?.dispose();
    this.fairytaleRoadTex = null;
    const isFairytaleRoad = this.trackId === 'flat_sprint';
    if (isFairytaleRoad) {
      this.fairytaleRoadTex = createFairytaleSteppingStoneTexture(
        Math.max(24, Math.round(this.gameTrackLength / 8)),
        this.renderer.capabilities.getMaxAnisotropy()
      );
    }

    const roadMat = new THREE.MeshStandardMaterial({
      vertexColors: !isFairytaleRoad,
      map: isFairytaleRoad ? this.fairytaleRoadTex : null,
      bumpMap: this.roadMaps.bumpMap,
      bumpScale: isOffroad ? 0.06 : 0.025,
      roughnessMap: this.roadMaps.roughnessMap,
      roughness: isOffroad ? 0.94 : isFairytaleRoad ? 0.86 : 0.82,
      metalness: isOffroad || isFairytaleRoad ? 0.02 : 0.08,
      side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Road Lane Markings & Optical Flow Features
    this.buildLaneMarkings();
  }

  // ─── High-Contrast Road Lane Markings (DeepSeek Optical Flow) ─────────────

  private buildLaneMarkings() {
    const isOffroad = this.trackId === 'offroad_downhill';
    if (isOffroad) {
      this.buildOffroadTracksAndDashes();
    } else {
      this.buildPavedMarkings();
    }
  }

  private buildPavedMarkings() {
    // 1. Bright Golden-Yellow Dashed Center Line (3 samples dash / 3 samples gap ~ 3m/3m)
    // High contrast optical flow at 40+ km/h
    const dashPositions: number[] = [];
    const dashIndices: number[] = [];
    let dVertIdx = 0;
    const hw = 0.09; // 0.18m wide stripe

    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const isDash = Math.floor(i / 3) % 2 === 0;
      if (!isDash) continue;

      const nextI = (i + 1) >= TRACK_SAMPLES ? (this.isClosedTrack ? 0 : TRACK_SAMPLES) : (i + 1);
      if (nextI >= this.sampledPositions.length) continue;

      const pos1 = this.sampledPositions[i];
      const pos2 = this.sampledPositions[nextI];
      const normal1 = this.sampledNormals[i];
      const normal2 = this.sampledNormals[nextI];

      dashPositions.push(
        pos1.x + normal1.x * hw, pos1.y + 0.035, pos1.z + normal1.z * hw,
        pos1.x - normal1.x * hw, pos1.y + 0.035, pos1.z - normal1.z * hw,
        pos2.x + normal2.x * hw, pos2.y + 0.035, pos2.z + normal2.z * hw,
        pos2.x - normal2.x * hw, pos2.y + 0.035, pos2.z - normal2.z * hw
      );
      dashIndices.push(
        dVertIdx, dVertIdx + 1, dVertIdx + 2,
        dVertIdx + 1, dVertIdx + 3, dVertIdx + 2
      );
      dVertIdx += 4;
    }

    const dashGeo = new THREE.BufferGeometry();
    dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPositions, 3));
    dashGeo.setIndex(dashIndices);
    dashGeo.computeVertexNormals();
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.scene.add(new THREE.Mesh(dashGeo, dashMat));

    // 2. Continuous Solid White Outer Lane Lines along both edges of asphalt deck
    const edgePositions: number[] = [];
    const edgeIndices: number[] = [];
    let eVertIdx = 0;
    const edgeLineWidth = 0.08;
    const edgeOffset = ROAD_HALF_WIDTH - 0.15; // Placed right along asphalt edge inside kerbs

    [-1, 1].forEach((side) => {
      for (let i = 0; i < TRACK_SAMPLES; i++) {
        const nextI = (i + 1) >= TRACK_SAMPLES ? (this.isClosedTrack ? 0 : TRACK_SAMPLES) : (i + 1);
        if (nextI >= this.sampledPositions.length) continue;

        const pos1 = this.sampledPositions[i];
        const pos2 = this.sampledPositions[nextI];
        const norm1 = this.sampledNormals[i];
        const norm2 = this.sampledNormals[nextI];

        const center1 = pos1.clone().addScaledVector(norm1, side * edgeOffset);
        const center2 = pos2.clone().addScaledVector(norm2, side * edgeOffset);

        edgePositions.push(
          center1.x + norm1.x * edgeLineWidth, center1.y + 0.03, center1.z + norm1.z * edgeLineWidth,
          center1.x - norm1.x * edgeLineWidth, center1.y + 0.03, center1.z - norm1.z * edgeLineWidth,
          center2.x + norm2.x * edgeLineWidth, center2.y + 0.03, center2.z + norm2.z * edgeLineWidth,
          center2.x - norm2.x * edgeLineWidth, center2.y + 0.03, center2.z - norm2.z * edgeLineWidth
        );
        edgeIndices.push(
          eVertIdx, eVertIdx + 1, eVertIdx + 2,
          eVertIdx + 1, eVertIdx + 3, eVertIdx + 2
        );
        eVertIdx += 4;
      }
    });

    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
    edgeGeo.setIndex(edgeIndices);
    edgeGeo.computeVertexNormals();
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -1.5,
    });
    this.scene.add(new THREE.Mesh(edgeGeo, edgeMat));
  }

  private buildOffroadTracksAndDashes() {
    // 1. Dual Compacted Dirt Tire Grooves (creates prominent visual stream of texture)
    const groovePositions: number[] = [];
    const grooveIndices: number[] = [];
    let gVertIdx = 0;
    const grooveWidth = 0.28;

    [-1.1, 1.1].forEach((wheelOffset) => {
      for (let i = 0; i < TRACK_SAMPLES; i++) {
        const nextI = (i + 1) >= TRACK_SAMPLES ? (this.isClosedTrack ? 0 : TRACK_SAMPLES) : (i + 1);
        if (nextI >= this.sampledPositions.length) continue;

        const pos1 = this.sampledPositions[i];
        const pos2 = this.sampledPositions[nextI];
        const norm1 = this.sampledNormals[i];
        const norm2 = this.sampledNormals[nextI];

        const center1 = pos1.clone().addScaledVector(norm1, wheelOffset);
        const center2 = pos2.clone().addScaledVector(norm2, wheelOffset);

        groovePositions.push(
          center1.x + norm1.x * grooveWidth, center1.y + 0.025, center1.z + norm1.z * grooveWidth,
          center1.x - norm1.x * grooveWidth, center1.y + 0.025, center1.z - norm1.z * grooveWidth,
          center2.x + norm2.x * grooveWidth, center2.y + 0.025, center2.z + norm2.z * grooveWidth,
          center2.x - norm2.x * grooveWidth, center2.y + 0.025, center2.z - norm2.z * grooveWidth
        );
        grooveIndices.push(
          gVertIdx, gVertIdx + 1, gVertIdx + 2,
          gVertIdx + 1, gVertIdx + 3, gVertIdx + 2
        );
        gVertIdx += 4;
      }
    });

    const grooveGeo = new THREE.BufferGeometry();
    grooveGeo.setAttribute('position', new THREE.Float32BufferAttribute(groovePositions, 3));
    grooveGeo.setIndex(grooveIndices);
    grooveGeo.computeVertexNormals();
    const grooveMat = new THREE.MeshPhongMaterial({
      color: 0x22130a, // Dark compacted damp canyon dirt
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -1.5,
    });
    this.scene.add(new THREE.Mesh(grooveGeo, grooveMat));

    // 2. Offroad Trail Center Limestone / Chalk Navigation Markers (every 3m)
    const markerPositions: number[] = [];
    const markerIndices: number[] = [];
    let mVertIdx = 0;
    const mw = 0.10;

    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const isMark = Math.floor(i / 3) % 2 === 0;
      if (!isMark) continue;

      const nextI = (i + 1) >= TRACK_SAMPLES ? (this.isClosedTrack ? 0 : TRACK_SAMPLES) : (i + 1);
      if (nextI >= this.sampledPositions.length) continue;

      const pos1 = this.sampledPositions[i];
      const pos2 = this.sampledPositions[nextI];
      const norm1 = this.sampledNormals[i];
      const norm2 = this.sampledNormals[nextI];

      markerPositions.push(
        pos1.x + norm1.x * mw, pos1.y + 0.03, pos1.z + norm1.z * mw,
        pos1.x - norm1.x * mw, pos1.y + 0.03, pos1.z - norm1.z * mw,
        pos2.x + norm2.x * mw, pos2.y + 0.03, pos2.z + norm2.z * mw,
        pos2.x - norm2.x * mw, pos2.y + 0.03, pos2.z - norm2.z * mw
      );
      markerIndices.push(
        mVertIdx, mVertIdx + 1, mVertIdx + 2,
        mVertIdx + 1, mVertIdx + 3, mVertIdx + 2
      );
      mVertIdx += 4;
    }

    const markerGeo = new THREE.BufferGeometry();
    markerGeo.setAttribute('position', new THREE.Float32BufferAttribute(markerPositions, 3));
    markerGeo.setIndex(markerIndices);
    markerGeo.computeVertexNormals();
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xecd9c6, // Weathered limestone trail marking
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.scene.add(new THREE.Mesh(markerGeo, markerMat));
  }

  // ─── Continuous 3D Guardrails with Reflector Posts ────────────────────────

  private buildContinuousGuardrails() {
    const numSeg = TRACK_SAMPLES;
    const totalOffset = ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH - RAIL_OFFSET;

    const railPositions: number[] = [];
    const railIndices: number[] = [];

    // Helper to generate ribbon for left (-1) or right (+1)
    const addRailRibbon = (sideSign: number) => {
      const baseIdx = railPositions.length / 3;

      for (let i = 0; i <= numSeg; i++) {
        const pos = this.sampledPositions[i];
        const norm = this.sampledNormals[i];

        const railCenter = pos.clone().addScaledVector(norm, sideSign * totalOffset);
        const top = railCenter.clone().add(new THREE.Vector3(0, RAIL_HEIGHT, 0));
        const bot = railCenter.clone().add(new THREE.Vector3(0, RAIL_BASE, 0));

        railPositions.push(top.x, top.y, top.z);
        railPositions.push(bot.x, bot.y, bot.z);

        if (i < numSeg) {
          const nextI = i + 1;
          const a0 = baseIdx + i * 2;
          const b0 = baseIdx + i * 2 + 1;
          const a1 = baseIdx + nextI * 2;
          const b1 = baseIdx + nextI * 2 + 1;

          railIndices.push(a0, a1, b0);
          railIndices.push(b0, a1, b1);
        }
      }
    };

    addRailRibbon(-1); // Left continuous rail
    addRailRibbon(1);  // Right continuous rail

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
    railGeo.setIndex(railIndices);
    railGeo.computeVertexNormals();

    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      metalness: 0.78,
      roughness: 0.30,
      side: THREE.DoubleSide,
    });
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    this.scene.add(railMesh);

    // Vertical Support Posts & Safety Reflectors (Every 6 meters)
    const postGeo = new THREE.BoxGeometry(0.08, RAIL_HEIGHT + 0.1, 0.08);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.72,
      roughness: 0.42,
    });
    const reflGeo = new THREE.BoxGeometry(0.09, 0.10, 0.04);
    const reflRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const reflWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const postStep = Math.max(2, Math.floor(TRACK_SAMPLES / (this.trackArcLength / 6)));

    [-1, 1].forEach((sideSign) => {
      for (let i = 0; i < TRACK_SAMPLES; i += postStep) {
        const pos = this.sampledPositions[i];
        const norm = this.sampledNormals[i];

        const postPos = pos.clone().addScaledVector(norm, sideSign * totalOffset);
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.copy(postPos).add(new THREE.Vector3(0, (RAIL_HEIGHT + 0.1) / 2 - 0.05, 0));
        post.castShadow = true;
        this.scene.add(post);

        // Reflector marker on post facing the road
        const refl = new THREE.Mesh(reflGeo, sideSign === -1 ? reflWhiteMat : reflRedMat);
        refl.position.copy(postPos).add(new THREE.Vector3(0, RAIL_HEIGHT * 0.75, 0));
        refl.position.addScaledVector(norm, sideSign * -0.04);
        this.scene.add(refl);
      }
    });
  }

  // ─── Concrete Viaduct Bridge Piers (Grounding Elevated Road Spans) ───────

  private buildViaductPiers() {
    const pierGroup = new THREE.Group();
    pierGroup.name = 'viaductPiers';

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.88,
      metalness: 0.04,
      bumpMap: this.concreteBumpTex,
      bumpScale: 0.03,
    });
    const darkConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.92,
      metalness: 0.04,
      bumpMap: this.concreteBumpTex,
      bumpScale: 0.04,
    });

    const pierStep = Math.max(3, Math.round(TRACK_SAMPLES / (this.trackArcLength / 18)));
    const minClearance = 1.35; // Deck clearance threshold where piers are placed
    const pillarSpacing = 4.2;
    const pillarRadius = 0.55;
    const capWidth = (ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH) * 2 - 0.4;
    const capHeight = 0.85;
    const capDepth = 1.8;

    for (let i = 0; i < TRACK_SAMPLES; i += pierStep) {
      const pos = this.sampledPositions[i];
      const tangent = this.sampledTangents[i];
      const normal = this.sampledNormals[i];

      const deckUndersideY = pos.y - DECK_THICKNESS;
      if (deckUndersideY < minClearance) continue;

      // 1. Concrete Cap Beam (directly supporting underside of road deck)
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(capWidth, capHeight, capDepth),
        concreteMat
      );
      const capCenterY = deckUndersideY - capHeight * 0.5;
      cap.position.set(pos.x, capCenterY, pos.z);
      cap.lookAt(pos.x + tangent.x, capCenterY, pos.z + tangent.z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      pierGroup.add(cap);

      // 2. Twin Concrete Pillars (extending down from cap to ground level Y = 0)
      const pillarTopY = capCenterY - capHeight * 0.5;
      const pillarBottomY = 0;
      const pillarHeight = Math.max(0.2, pillarTopY - pillarBottomY);

      [-1, 1].forEach((side) => {
        const pillarOffset = side * pillarSpacing;
        const pillarPos = pos.clone().addScaledVector(normal, pillarOffset);

        // Cylindrical Reinforced Concrete Pillar Column
        const pillarGeo = new THREE.CylinderGeometry(pillarRadius, pillarRadius * 1.1, pillarHeight, 14);
        const pillar = new THREE.Mesh(pillarGeo, concreteMat);
        pillar.position.set(pillarPos.x, pillarBottomY + pillarHeight * 0.5, pillarPos.z);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        pierGroup.add(pillar);

        // Concrete Footing Pedestal Base Block
        const footingGeo = new THREE.BoxGeometry(1.6, 0.45, 1.6);
        const footing = new THREE.Mesh(footingGeo, darkConcreteMat);
        footing.position.set(pillarPos.x, 0.225, pillarPos.z);
        footing.receiveShadow = true;
        pierGroup.add(footing);
      });
    }

    this.scene.add(pierGroup);
  }

  // ─── Continuous Sloping Earth Embankment Skirt ─────────────────────────────

  private buildEmbankmentSkirt() {
    const numSeg = TRACK_SAMPLES;
    const totalWidth = ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    [-1, 1].forEach((sideSign) => {
      const baseIdx = positions.length / 3;

      for (let i = 0; i <= numSeg; i++) {
        const pos = this.sampledPositions[i];
        const norm = this.sampledNormals[i];

        const outward = norm.clone().multiplyScalar(sideSign);
        const edge = pos.clone().addScaledVector(outward, totalWidth);
        const edgeY = edge.y - DECK_THICKNESS;
        const h = Math.max(0, edgeY);

        // Realistic outward slope run: h * 1.35 + 0.5 creates a stable ~36 deg highway embankment
        const run = h > 0.05 ? h * 1.35 + 0.5 : 0.0;
        const toe = edge.clone().addScaledVector(outward, run);
        toe.y = 0.0;

        positions.push(edge.x, edgeY, edge.z);
        positions.push(toe.x, 0.0, toe.z);

        // Vertex coloring: top edge transitions between rock/retaining earth, bottom toe blends into lush ground (#22542a)
        const isHigh = h > 2.0;
        const topColor = isHigh ? [0.38, 0.40, 0.36] : [0.22, 0.40, 0.24];
        const botColor = [0.13, 0.33, 0.16]; // exact hex #22542a of ground plane

        colors.push(topColor[0], topColor[1], topColor[2]);
        colors.push(botColor[0], botColor[1], botColor[2]);

        if (i < numSeg) {
          const nextI = i + 1;
          const a0 = baseIdx + i * 2;
          const b0 = baseIdx + i * 2 + 1;
          const a1 = baseIdx + nextI * 2;
          const b1 = baseIdx + nextI * 2 + 1;

          if (sideSign === 1) {
            indices.push(a0, b0, a1);
            indices.push(b0, b1, a1);
          } else {
            indices.push(a0, a1, b0);
            indices.push(b0, a1, b1);
          }
        }
      }
    });

    const embGeo = new THREE.BufferGeometry();
    embGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    embGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    embGeo.setIndex(indices);
    embGeo.computeVertexNormals();

    const embMat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      shininess: 12,
      side: THREE.DoubleSide,
    });
    const embMesh = new THREE.Mesh(embGeo, embMat);
    embMesh.receiveShadow = true;
    this.scene.add(embMesh);
  }

  // ─── Crisp Mathematically-Aligned Road Checkered Timing Line ───────────────

  private createCheckeredLineMesh(sampleIdx: number): THREE.Mesh {
    const pos = this.sampledPositions[sampleIdx];
    const normal = this.sampledNormals[sampleIdx];
    const tangent = this.sampledTangents[sampleIdx];
    const surfaceUp = new THREE.Vector3().crossVectors(normal, tangent).normalize();

    const roadWidth = ROAD_HALF_WIDTH * 2;
    const depthMeters = 1.4;

    // High-resolution crisp canvas texture with 16 cols x 4 rows
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const cols = 16;
    const rows = 4;
    const cw = canvas.width / cols;
    const rh = canvas.height / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isWhite = (c + r) % 2 === 0;
        ctx.fillStyle = isWhite ? '#ffffff' : '#0f172a';
        ctx.fillRect(c * cw, r * rh, cw, rh);
      }
    }

    // Gold finish timing borders on leading & trailing edges
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, canvas.width, 8);
    ctx.fillRect(0, canvas.height - 8, canvas.width, 8);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;

    // DeepSeek V4 Pro: PlaneGeometry(width, height)
    // Local +X = width (along normal across road)
    // Local +Y = height (along tangent along road length)
    // Local +Z = normal to plane (along surfaceUp out of road)
    // Normal x Tangent = surfaceUp (right-handed, det = +1)
    const geo = new THREE.PlaneGeometry(roadWidth, depthMeters);
    const rotMat = new THREE.Matrix4().makeBasis(normal, tangent, surfaceUp);

    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.quaternion.setFromRotationMatrix(rotMat);
    mesh.position.copy(pos).addScaledVector(surfaceUp, 0.025);
    return mesh;
  }

  // ─── Finish Line & Gantries ────────────────────────────────────────────────

  private buildFinishLine() {
    // If point-to-point track (Hill Climb, MX Offroad Downhill), erect 3D Finish Line & Arch at summit/arena
    // (For closed circuit tracks, start gantry already acts as official start/finish timing gate)
    if (!this.isClosedTrack) {
      const finishCheckeredMesh = this.createCheckeredLineMesh(TRACK_SAMPLES);
      this.scene.add(finishCheckeredMesh);
      this.buildFinishGantry();
    }
  }

  private buildFinishGantry() {
    const finishIdx = TRACK_SAMPLES;
    const pos = this.sampledPositions[finishIdx];
    const normal = this.sampledNormals[finishIdx];
    const tangent = this.sampledTangents[finishIdx];

    const spanW = (ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH) * 2;
    const gantry = new THREE.Group();

    const pillarMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 80 });
    const beamMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 60 });
    const accentMat = new THREE.MeshPhongMaterial({ color: 0x10b981, shininess: 90 });

    // Twin structural pylon uprights on both shoulders
    [-1, 1].forEach((side) => {
      const pylonPos = pos.clone().addScaledVector(normal, side * (spanW / 2 + 0.6));
      
      // Concrete foundation block
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), pillarMat);
      foot.position.set(pylonPos.x, pos.y + 0.4, pylonPos.z);
      gantry.add(foot);

      // Steel truss pillar
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 8.8, 12), pillarMat);
      pillar.position.set(pylonPos.x, pos.y + 4.8, pylonPos.z);
      gantry.add(pillar);

      // Accent ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 8, 16), accentMat);
      ring.position.set(pylonPos.x, pos.y + 8.4, pylonPos.z);
      ring.rotation.x = Math.PI / 2;
      gantry.add(ring);

      // Checkered finish flag waving at top of pylon
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), accentMat);
      flagPole.position.set(pylonPos.x, pos.y + 10.2, pylonPos.z);
      gantry.add(flagPole);

      const flagCanvas = document.createElement('canvas');
      flagCanvas.width = 128;
      flagCanvas.height = 80;
      const fctx = flagCanvas.getContext('2d')!;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 8; c++) {
          fctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
          fctx.fillRect(c * 16, r * 16, 16, 16);
        }
      }
      const flagTex = new THREE.CanvasTexture(flagCanvas);
      const flagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.9),
        new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })
      );
      flagMesh.position.set(pylonPos.x + side * 0.7, pos.y + 10.5, pylonPos.z);
      flagMesh.rotation.y = side > 0 ? 0.3 : -0.3;
      gantry.add(flagMesh);
    });

    // Overhead heavy crossbeam aligned with road normal
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW + 2.4, 1.4, 1.4), beamMat);
    beam.position.copy(pos);
    beam.position.y += 8.6;
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), normal.clone());
    gantry.add(beam);

    // Glowing FINISH Banner (facing approaching riders coming from -tangent)
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 128;
    const bctx = bannerCanvas.getContext('2d')!;

    // Background gradient
    const grad = bctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.5, '#064e3b');
    grad.addColorStop(1, '#090d16');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 512, 128);

    // Checkered border on top & bottom
    for (let c = 0; c < 32; c++) {
      bctx.fillStyle = c % 2 === 0 ? '#ffffff' : '#0f172a';
      bctx.fillRect(c * 16, 0, 16, 12);
      bctx.fillRect(c * 16, 116, 16, 12);
    }

    // Glowing border & header text
    bctx.strokeStyle = '#10b981';
    bctx.lineWidth = 4;
    bctx.strokeRect(4, 14, 504, 100);

    bctx.fillStyle = '#facc15';
    bctx.font = '900 20px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('⚡ BATTERY QUEST GRAND PRIX ⚡', 256, 38);

    bctx.fillStyle = '#34d399';
    bctx.font = '900 56px sans-serif';
    bctx.fillText('🏁 FINISH 🏁', 256, 92);

    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    const bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spanW * 0.70, 2.4),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
    );
    bannerMesh.position.copy(pos);
    bannerMesh.position.y += 8.6;
    bannerMesh.position.addScaledVector(tangent, -0.75); // Slightly upstream facing incoming riders
    bannerMesh.lookAt(bannerMesh.position.clone().sub(tangent));
    gantry.add(bannerMesh);

    // Overhead floodlight on finish line
    const finishLight = new THREE.PointLight(0x34d399, 1.8, 25);
    finishLight.position.copy(pos);
    finishLight.position.y += 8.0;
    gantry.add(finishLight);

    this.scene.add(gantry);
  }

  private buildStartGantry() {
    // Starting arch positioned right at start station (sample index 2 ~= 3.0m)
    // Riders start lined up behind the arch (z = 0 to -2m) and blast right through the arch on GO!
    const gantryIdx = Math.min(2, TRACK_SAMPLES);
    const pos = this.sampledPositions[gantryIdx];
    const normal = this.sampledNormals[gantryIdx];
    const tangent = this.sampledTangents[gantryIdx];

    const spanW = (ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH) * 2;
    const gantry = new THREE.Group();

    const pillarMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 80 });
    const beamMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 60 });
    const goldMat = new THREE.MeshPhongMaterial({ color: 0xf59e0b, shininess: 90 });

    // Twin structural pylon uprights (5.4m height to frame camera view perfectly)
    [-1, 1].forEach((side) => {
      const pylonPos = pos.clone().addScaledVector(normal, side * (spanW / 2 + 0.4));

      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.4), pillarMat);
      foot.position.set(pylonPos.x, pos.y + 0.3, pylonPos.z);
      gantry.add(foot);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 5.4, 12), pillarMat);
      pillar.position.set(pylonPos.x, pos.y + 2.7, pylonPos.z);
      gantry.add(pillar);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 8, 16), goldMat);
      ring.position.set(pylonPos.x, pos.y + 5.1, pylonPos.z);
      ring.rotation.x = Math.PI / 2;
      gantry.add(ring);
    });

    // Overhead heavy crossbeam at y = pos.y + 5.2
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW + 2.0, 0.9, 0.9), beamMat);
    beam.position.copy(pos);
    beam.position.y += 5.2;
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), normal.clone());
    gantry.add(beam);

    // Glowing Banner facing approaching riders / starting grid
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 128;
    const bctx = bannerCanvas.getContext('2d')!;

    const grad = bctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.5, '#78350f');
    grad.addColorStop(1, '#090d16');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 512, 128);

    // Checkered border
    for (let c = 0; c < 32; c++) {
      bctx.fillStyle = c % 2 === 0 ? '#ffffff' : '#0f172a';
      bctx.fillRect(c * 16, 0, 16, 12);
      bctx.fillRect(c * 16, 116, 16, 12);
    }

    bctx.strokeStyle = '#f59e0b';
    bctx.lineWidth = 4;
    bctx.strokeRect(4, 14, 504, 100);

    bctx.fillStyle = '#38bdf8';
    bctx.font = '900 18px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('⚡ BATTERY QUEST GRAND PRIX ⚡', 256, 36);

    bctx.fillStyle = '#facc15';
    bctx.font = '900 46px sans-serif';
    bctx.fillText(this.isClosedTrack ? '🏁 START / FINISH 🏁' : '⚡ START ⚡', 256, 88);

    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    const bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spanW * 0.65, 1.8),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
    );
    bannerMesh.position.copy(pos);
    bannerMesh.position.y += 5.2;
    bannerMesh.position.addScaledVector(tangent, -0.5);
    bannerMesh.lookAt(bannerMesh.position.clone().sub(tangent));
    gantry.add(bannerMesh);

    // ─── 3D Starting Traffic Light Cluster (ไฟจราจรแสดงสัญญาณให้ออกตัว) ───
    const lightBoxGroup = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(2.2, 0.75, 0.45);
    const boxMat = new THREE.MeshPhongMaterial({ color: 0x050508, shininess: 40 });
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    lightBoxGroup.add(boxMesh);

    // Suspension cables connecting box to crossbeam
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    [-0.75, 0.75].forEach((cx) => {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), cableMat);
      cable.position.set(cx, 0.8, 0);
      lightBoxGroup.add(cable);
    });

    // 3 Lamps: Red (Left), Amber (Center), Green (Right)
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1111 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0x221100 });
    const greenMat = new THREE.MeshBasicMaterial({ color: 0x002211 });

    const lampGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16);
    lampGeo.rotateX(Math.PI / 2);

    const redMesh = new THREE.Mesh(lampGeo, redMat);
    redMesh.position.set(-0.65, 0, 0.20);
    lightBoxGroup.add(redMesh);

    const amberMesh = new THREE.Mesh(lampGeo, amberMat);
    amberMesh.position.set(0, 0, 0.20);
    lightBoxGroup.add(amberMesh);

    const greenMesh = new THREE.Mesh(lampGeo, greenMat);
    greenMesh.position.set(0.65, 0, 0.20);
    lightBoxGroup.add(greenMesh);

    // Fake Glow Halos slightly offset in front of each traffic lamp
    const redGlow = createFakeGlowSprite(this.glowTex, 0xff2a2a, 1.25, 0.9);
    redGlow.position.set(-0.65, 0, 0.29);
    lightBoxGroup.add(redGlow);

    const amberGlow = createFakeGlowSprite(this.glowTex, 0xffaa00, 1.25, 0.9);
    amberGlow.position.set(0, 0, 0.29);
    amberGlow.visible = false;
    lightBoxGroup.add(amberGlow);

    const greenGlow = createFakeGlowSprite(this.glowTex, 0x10b981, 1.35, 0.95);
    greenGlow.position.set(0.65, 0, 0.29);
    greenGlow.visible = false;
    lightBoxGroup.add(greenGlow);

    // Visor hoods
    const visorMat = new THREE.MeshPhongMaterial({ color: 0x090d16 });
    [-0.65, 0, 0.65].forEach((lx) => {
      const visor = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 16, Math.PI), visorMat);
      visor.position.set(lx, 0.04, 0.22);
      visor.rotation.z = Math.PI;
      lightBoxGroup.add(visor);
    });

    // Position light box in the 3D scene facing incoming riders
    lightBoxGroup.position.copy(pos);
    lightBoxGroup.position.y += 3.8;
    lightBoxGroup.position.addScaledVector(tangent, -0.55);
    lightBoxGroup.lookAt(lightBoxGroup.position.clone().sub(tangent));
    gantry.add(lightBoxGroup);

    this.startLights = { redMat, amberMat, greenMat, redGlow, amberGlow, greenGlow };

    // Crisp, perfectly aligned Checkerboard starting line on road deck right under the arch
    const startCheckeredMesh = this.createCheckeredLineMesh(gantryIdx);
    gantry.add(startCheckeredMesh);

    this.scene.add(gantry);
  }

  // ─── 3D Starting Traffic Lights Countdown Control ─────────────────────────

  public setStartCountdown(stage: 3 | 2 | 1 | 'go' | 'off') {
    if (!this.startLights) return;
    if (stage === 3) {
      this.startLights.redMat.color.setHex(0xff1111);
      this.startLights.amberMat.color.setHex(0x221100);
      this.startLights.greenMat.color.setHex(0x002211);
      this.startLights.redGlow.visible = true;
      this.startLights.amberGlow.visible = false;
      this.startLights.greenGlow.visible = false;
    } else if (stage === 2) {
      this.startLights.redMat.color.setHex(0xff1111);
      this.startLights.amberMat.color.setHex(0xffaa00);
      this.startLights.greenMat.color.setHex(0x002211);
      this.startLights.redGlow.visible = true;
      this.startLights.amberGlow.visible = true;
      this.startLights.greenGlow.visible = false;
    } else if (stage === 1) {
      this.startLights.redMat.color.setHex(0x330000);
      this.startLights.amberMat.color.setHex(0xffaa00);
      this.startLights.greenMat.color.setHex(0x002211);
      this.startLights.redGlow.visible = false;
      this.startLights.amberGlow.visible = true;
      this.startLights.greenGlow.visible = false;
    } else if (stage === 'go') {
      this.startLights.redMat.color.setHex(0x330000);
      this.startLights.amberMat.color.setHex(0x221100);
      this.startLights.greenMat.color.setHex(0x10b981);
      this.startLights.redGlow.visible = false;
      this.startLights.amberGlow.visible = false;
      this.startLights.greenGlow.visible = true;
    } else if (stage === 'off') {
      this.startLights.redMat.color.setHex(0x330000);
      this.startLights.amberMat.color.setHex(0x221100);
      this.startLights.greenMat.color.setHex(0x002211);
      this.startLights.redGlow.visible = false;
      this.startLights.amberGlow.visible = false;
      this.startLights.greenGlow.visible = false;
    }
  }

  // ─── Racer Collision Impulse & Impact Effect (DeepSeek V4 Pro) ────────────

  public setRearView(enabled: boolean) {
    this.rearViewEnabled = enabled;
  }

  public checkSunwardTriggers(distance: number, lateralX: number): SunwardTriggerResult {
    if (!this.sunwardDecor) return { hitBoostPad: false, hitEnergyRing: false };
    return this.sunwardDecor.checkTriggers(distance, lateralX, this.elapsedTime);
  }

  public triggerCollisionEffect(z: number, x: number) {
    this.cameraShake = 0.45;
    if (this.collisionShockwave) {
      const { position, normal, tangent } = this.getTrackPosition(z, x);
      const surfaceUp = new THREE.Vector3().crossVectors(normal, tangent).normalize();
      this.collisionShockwave.position.copy(position).addScaledVector(surfaceUp, 0.15);
      this.collisionShockwave.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), surfaceUp);
      this.shockwaveLife = 1.0;
    }
  }

  // ─── Battery Energy Pickups (DeepSeek V4 Pro Procedural 3D Assets) ─────────

  private buildBatteryPickups(trackId: string) {
    this.batteryPickupsGroup.clear();
    this.batteryPickups.clear();

    const items = getStageBatteryItems(trackId);
    for (const item of items) {
      const { position, tangent, normal } = this.getTrackPosition(item.z, item.x);
      const surfaceUp = new THREE.Vector3().crossVectors(normal, tangent).normalize();
      // Elevate slightly above road deck (0.75m)
      const basePos = position.clone().addScaledVector(surfaceUp, 0.75);

      const group = new THREE.Group();
      group.position.copy(basePos);

      // Core: 21700 lithium battery cell (horizontal cylinder, emerald glow)
      const coreGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.36, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x052e16,
        emissive: 0x10b981,
        emissiveIntensity: 2.2,
        metalness: 0.85,
        roughness: 0.25,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.rotation.z = Math.PI / 2;
      group.add(core);

      // Brass terminal caps (positive & negative terminals)
      const capGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16);
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.9,
        roughness: 0.2,
        emissive: 0xd97706,
        emissiveIntensity: 0.5,
      });
      const capL = new THREE.Mesh(capGeo, capMat);
      capL.rotation.z = Math.PI / 2;
      capL.position.x = -0.20;
      const capR = capL.clone();
      capR.position.x = 0.20;
      group.add(capL, capR);

      // Pulsing energy torus ring (cyan)
      const ringGeo = new THREE.TorusGeometry(0.32, 0.03, 12, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);

      // Soft glow aura (sphere with additive blending)
      const auraGeo = new THREE.SphereGeometry(0.50, 12, 12);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const aura = new THREE.Mesh(auraGeo, auraMat);
      group.add(aura);

      // Soft ground illumination glow disc (replaces PointLight to eliminate WebGL shader recompiles and frame drops)
      const glowGeo = new THREE.CircleGeometry(0.70, 16);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const groundGlow = new THREE.Mesh(glowGeo, glowMat);
      groundGlow.rotation.x = Math.PI / 2;
      groundGlow.position.y = -0.73;
      group.add(groundGlow);

      // Additive Fake Glow Halo Sprite (zero post-processing cost)
      const glowSprite = createFakeGlowSprite(this.glowTex, 0x34d399, 1.45, 0.65);
      group.add(glowSprite);

      this.batteryPickupsGroup.add(group);

      this.batteryPickups.set(item.id, {
        id: item.id,
        config: item,
        group,
        core,
        ring,
        aura,
        groundGlow,
        glowSprite,
        basePos,
        surfaceUp,
        phase: Math.random() * Math.PI * 2,
        collected: false,
        collectT: 0,
      });
    }
  }

  public collectPickup(id: string) {
    const visual = this.batteryPickups.get(id);
    if (visual && !visual.collected) {
      visual.collected = true;
      visual.collectT = 0;
    }
  }

  public resetPickups() {
    this.batteryPickups.forEach((visual) => {
      visual.collected = false;
      visual.collectT = 0;
      visual.group.position.copy(visual.basePos);
      visual.group.scale.set(1, 1, 1);
      (visual.ring.material as THREE.MeshBasicMaterial).opacity = 0.88;
      (visual.aura.material as THREE.MeshBasicMaterial).opacity = 0.16;
      (visual.groundGlow.material as THREE.MeshBasicMaterial).opacity = 0.35;
      (visual.core.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
    });
  }

  // ─── Environment & Mountain Background ────────────────────────────────────

  private buildEnvironment(trackId: string) {
    const isOffroad = trackId === 'offroad_downhill';

    // 1. Terrain Ground Plane centered on track bounds
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of this.sampledPositions) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;
    const spanX = Math.max(80, (maxX - minX) * 0.5);
    const spanZ = Math.max(80, (maxZ - minZ) * 0.5);

    this.trackCenterX = centerX;
    this.trackCenterZ = centerZ;
    this.trackSpanX = spanX;
    this.trackSpanZ = spanZ;

    const groundGeo = new THREE.PlaneGeometry(4000, 4000);
    this.terrainMaps?.dispose();
    this.terrainMaps = createProceduralTerrainMaps(
      isOffroad,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.terrainMaps.map,
      bumpMap: this.terrainMaps.bumpMap,
      bumpScale: isOffroad ? 0.14 : 0.08,
      roughnessMap: this.terrainMaps.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(centerX, -0.05, centerZ);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 2. Scenic Mountain Horizon (Gentle rolling mountain silhouettes placed >= 480m away)
    this.addMountainRange();

    // 3. Roadside Vegetation (Pine & palm trees planted safely beside shoulders)
    this.addRoadsideVegetation();

    // 4. Stadium Grandstands & Cheering Spectator Bleachers (อัฒจันทร์ผู้ชมการแข่งขัน)
    this.addStadiumGrandstands();

    // 5. Puffy 3D Sky Clouds (ก้อนเมฆลอยฟ้า)
    this.addSkyClouds();

    // 6. Floating Goodyear-style Stadium Airship Blimp (เรือเหาะลอยฟ้า)
    this.addStadiumBlimp();

    this.scene.add(this.envGroup);
  }

  private addMountainRange() {
    const isOffroad = this.trackId === 'offroad_downhill';

    // 24 Layered Seamless Ridge-Noise Realistic Mountains (Near foothills + towering distant peaks)
    const numMountains = 24;
    for (let i = 0; i < numMountains; i++) {
      const angle = (i / numMountains) * Math.PI * 2 + (i % 3) * 0.05;
      const isBackLayer = i % 2 === 1;
      const baseDistX = this.trackSpanX + (isBackLayer ? 720 : 460) + (i % 4) * 75;
      const baseDistZ = this.trackSpanZ + (isBackLayer ? 720 : 460) + ((i * 3) % 4) * 75;
      const mx = this.trackCenterX + Math.cos(angle) * baseDistX;
      const mz = this.trackCenterZ + Math.sin(angle) * baseDistZ;
      const radius = (isBackLayer ? 230 : 155) + ((i * 19) % 85);
      const height = (isBackLayer ? 240 : 135) + ((i * 23) % 105);

      const mtn = createRuggedMountainMesh(radius, height, 1000 + i * 97, isOffroad);
      mtn.position.set(mx, height * 0.45 - 6, mz);
      this.envGroup.add(mtn);
    }
  }

  private addRoadsideVegetation() {
    const isOffroad = this.trackId === 'offroad_downhill';
    const totalWidth = ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH;

    // 1. Batched InstancedMesh Multi-Tier Realistic Conifers (Zero per-tree draw call bloat!)
    const pineCount = isOffroad ? 70 : 170;
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4e3629, roughness: 0.94, metalness: 0.02 });
    const pineLowMat = new THREE.MeshStandardMaterial({
      color: isOffroad ? 0x4d5e36 : 0x1b4d2e,
      roughness: 0.88,
      metalness: 0.02,
    });
    const pineMidMat = new THREE.MeshStandardMaterial({
      color: isOffroad ? 0x5c6e3f : 0x22633a,
      roughness: 0.86,
      metalness: 0.02,
    });
    const pineTopMat = new THREE.MeshStandardMaterial({
      color: isOffroad ? 0x6b7f49 : 0x2c7a47,
      roughness: 0.84,
      metalness: 0.02,
    });

    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 2.6, 7), barkMat, pineCount);
    const tier1Mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 3.2, 9), pineLowMat, pineCount);
    const tier2Mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.65, 2.8, 9), pineMidMat, pineCount);
    const tier3Mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 2.3, 9), pineTopMat, pineCount);
    trunkMesh.castShadow = true;
    tier1Mesh.castShadow = true;
    tier2Mesh.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < pineCount; i++) {
      const sampleIdx = Math.floor(((i * 19 + 5) % TRACK_SAMPLES));
      const pos = this.sampledPositions[sampleIdx];
      const norm = this.sampledNormals[sampleIdx];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = totalWidth + 5.5 + ((i * 11) % 34);
      const scale = 0.78 + ((i * 13) % 10) * 0.075;
      const tx = pos.x + norm.x * side * dist;
      const tz = pos.z + norm.z * side * dist;
      const yaw = (i * 2.39996) % (Math.PI * 2);

      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(scale);

      dummy.position.set(tx, 1.25 * scale, tz);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.0 * scale, tz);
      dummy.updateMatrix();
      tier1Mesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 4.7 * scale, tz);
      dummy.updateMatrix();
      tier2Mesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 6.2 * scale, tz);
      dummy.updateMatrix();
      tier3Mesh.setMatrixAt(i, dummy.matrix);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    tier1Mesh.instanceMatrix.needsUpdate = true;
    tier2Mesh.instanceMatrix.needsUpdate = true;
    tier3Mesh.instanceMatrix.needsUpdate = true;
    this.envGroup.add(trunkMesh, tier1Mesh, tier2Mesh, tier3Mesh);

    // 2. Batched InstancedMesh Natural Granite / Canyon Sandstone Roadside Boulders
    const rockCount = isOffroad ? 130 : 75;
    const rockMat = new THREE.MeshStandardMaterial({
      color: isOffroad ? 0x9a5b38 : 0x6b7280,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.0, 0), rockMat, rockCount);
    rockMesh.receiveShadow = true;
    for (let i = 0; i < rockCount; i++) {
      const sampleIdx = Math.floor((i * 23 + 11) % TRACK_SAMPLES);
      const pos = this.sampledPositions[sampleIdx];
      const norm = this.sampledNormals[sampleIdx];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = totalWidth + 3.2 + ((i * 7) % 22);
      const sx = 0.65 + ((i * 5) % 9) * 0.22;
      const sy = 0.45 + ((i * 3) % 7) * 0.16;
      const sz = 0.65 + ((i * 7) % 8) * 0.20;
      dummy.position.set(
        pos.x + norm.x * side * dist,
        sy * 0.35,
        pos.z + norm.z * side * dist
      );
      dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
    this.envGroup.add(rockMesh);
  }

  // ─── Stadium Grandstands & Spectator Seating (อัฒจันทร์ผู้เข้าชมการแข่งขัน) ────

  private addStadiumGrandstands() {
    const grandstandGroup = new THREE.Group();

    // Bleacher Materials (PBR Concrete & Architectural Steel)
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.88,
      metalness: 0.04,
      bumpMap: this.concreteBumpTex,
      bumpScale: 0.025,
    });
    const seatColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xf8fafc, 0x06b6d4];
    const seatMaterials = seatColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.08 })
    );
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.65 });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.62, metalness: 0.02 });

    // Sponsor Banners (Canvas Textures)
    const createBannerTexture = (brand: string, sub: string, bgColor: string, txtColor: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, 512, 128);

      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 512; i += 28) {
        ctx.fillRect(i, 0, 14, 128);
      }

      ctx.fillStyle = '#ffffff';
      for (let c = 0; c < 32; c++) {
        ctx.fillRect(c * 16, 0, 8, 8);
        ctx.fillRect(c * 16 + 8, 120, 8, 8);
      }

      ctx.fillStyle = txtColor;
      ctx.font = '900 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brand, 256, 56);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 16px sans-serif';
      ctx.fillText(sub, 256, 102);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    };

    const banners = [
      createBannerTexture('PIRELLI', 'OFFICIAL MOTORSPORTS TYRE', '#dc2626', '#fef08a'),
      createBannerTexture('GOODYEAR', 'HIGH PERFORMANCE RACING', '#1e3a8a', '#facc15'),
      createBannerTexture('MONSTER', 'UNLEASH THE BEAST ⚡', '#090d16', '#22c55e'),
      createBannerTexture('KWANJAI POWER', 'BATTERY QUEST CHAMPIONSHIP', '#047857', '#a7f3d0'),
      createBannerTexture('BATTERY QUEST GP', 'POWER RACING ACADEMY', '#4338ca', '#fde047'),
    ];

    // Shared spectator box & sphere geometries
    const bodyGeo = new THREE.BoxGeometry(0.38, 0.46, 0.34);
    const headGeo = new THREE.SphereGeometry(0.13, 8, 8);
    const capGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.05, 8);

    // DeepSeek V4 Pro: Rock-solid right-handed basis with perfect track clearance
    // side = 1 (Right): Local +Z = normal (away from track), Local +X = tangent (along track), Local +Y = surfaceUp
    // side = -1 (Left): Local +Z = -normal (away from track), Local +X = -tangent, Local +Y = surfaceUp
    // In both cases, local -Z points TOWARDS the race track!
    const buildGrandstandSegment = (stationZ: number, side: number, length: number = 20) => {
      const { position, normal, tangent } = this.getTrackPosition(stationZ, 0);
      const surfaceUp = new THREE.Vector3().crossVectors(normal, tangent).normalize();

      // Safe clearance: 8.2m from center (3.8m outside the road shoulder)
      const lateralDist = side * (ROAD_HALF_WIDTH + KERB_WIDTH + SHOULDER_WIDTH + 3.8);
      const basePos = position.clone().addScaledVector(normal, lateralDist);

      const stand = new THREE.Group();
      stand.position.copy(basePos);

      const xVec = side === 1 ? tangent.clone() : tangent.clone().negate();
      const yVec = surfaceUp.clone();
      const zVec = side === 1 ? normal.clone() : normal.clone().negate();
      const rotMat = new THREE.Matrix4().makeBasis(xVec, yVec, zVec);
      stand.quaternion.setFromRotationMatrix(rotMat);

      const numTiers = 4;
      const tierDepth = 1.1;
      const tierHeight = 0.55;
      const standWidth = length;
      const sharedArmGeo = new THREE.CylinderGeometry(0.036, 0.032, 0.28, 6);

      // 1. Concrete Stepped Tiers (Ascending along +Z and +Y)
      for (let t = 0; t < numTiers; t++) {
        const stepH = (t + 1) * tierHeight;
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(standWidth, stepH, tierDepth),
          concreteMat
        );
        step.position.set(0, stepH * 0.5, t * tierDepth + tierDepth * 0.5);
        stand.add(step);

        // Cheering Spectators on this tier (12 per tier, facing -Z toward road)
        const spectatorsInTier = 12;
        for (let s = 0; s < spectatorsInTier; s++) {
          const seatMat = seatMaterials[(t * 3 + s) % seatMaterials.length];
          const specGroup = new THREE.Group();

          const body = new THREE.Mesh(bodyGeo, seatMat);
          body.position.y = 0.23;
          specGroup.add(body);

          const head = new THREE.Mesh(headGeo, skinMat);
          head.position.y = 0.55;
          specGroup.add(head);

          const cap = new THREE.Mesh(capGeo, seatMat);
          cap.position.y = 0.66;
          specGroup.add(cap);

          // Cheering raised arms (shared geometry for mobile GPU efficiency)
          const leftArm = new THREE.Mesh(sharedArmGeo, seatMat);
          leftArm.position.set(-0.17, 0.44, 0.02);
          leftArm.rotation.z = 0.42;
          specGroup.add(leftArm);

          const rightArm = new THREE.Mesh(sharedArmGeo, seatMat);
          rightArm.position.set(0.17, 0.44, 0.02);
          rightArm.rotation.z = -0.42;
          specGroup.add(rightArm);

          // Rotate 180 deg so spectators face -Z (towards the race track)
          specGroup.rotation.y = Math.PI;

          const sx = -standWidth * 0.42 + (s / Math.max(1, spectatorsInTier - 1)) * (standWidth * 0.84);
          const baseY = (t + 1) * tierHeight;
          specGroup.position.set(sx, baseY, t * tierDepth + tierDepth * 0.5);
          stand.add(specGroup);
          this.spectators.push({
            group: specGroup,
            baseY,
            phase: stationZ * 0.35 + t * 0.7 + s * 0.45,
          });
        }
      }

      // 2. Modern Curved Tensioned White Stadium Canopy Roof (Architectural Upgrade)
      const totalDepth = numTiers * tierDepth;
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.42,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      const canopyRadius = totalDepth * 0.78;
      const canopyGeo = new THREE.CylinderGeometry(
        canopyRadius,
        canopyRadius,
        standWidth + 1.2,
        14,
        1,
        true,
        -Math.PI * 0.32,
        Math.PI * 0.64
      );
      canopyGeo.rotateZ(Math.PI / 2);
      const roofMesh = new THREE.Mesh(canopyGeo, canopyMat);
      roofMesh.position.set(0, numTiers * tierHeight + 0.6, totalDepth * 0.48);
      stand.add(roofMesh);

      // Glowing stadium accent LED trim along front canopy edge
      const ledTrim = new THREE.Mesh(
        new THREE.BoxGeometry(standWidth + 1.2, 0.12, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      ledTrim.position.set(0, numTiers * tierHeight + 2.55, -0.35);
      stand.add(ledTrim);

      // Clean white angled steel truss pillars at the back
      const whiteSteelMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.45,
      });
      [-standWidth * 0.45, -standWidth * 0.15, standWidth * 0.15, standWidth * 0.45].forEach((px) => {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.15, numTiers * tierHeight + 2.85, 8),
          whiteSteelMat
        );
        pillar.position.set(px, (numTiers * tierHeight + 2.85) * 0.5, totalDepth + 0.15);
        stand.add(pillar);
      });

      // 3. Trackside Sponsor Billboard facing road at Z = 0
      const bannerTex = banners[Math.floor(Math.random() * banners.length)];
      const bannerMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(standWidth, 1.3),
        new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
      );
      bannerMesh.position.set(0, 0.75, 0);
      bannerMesh.rotation.y = Math.PI; // Face -Z towards track
      stand.add(bannerMesh);

      // 4. Stadium Floodlight Tower at back center
      const floodTower = new THREE.Group();
      const mastHeight = numTiers * tierHeight + 7.5;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, mastHeight, 8), trussMat);
      mast.position.y = mastHeight * 0.5;
      floodTower.add(mast);

      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.5), roofMat);
      lampHead.position.set(0, mastHeight, 0);
      lampHead.rotation.x = 0.22; // Angled down towards track (-Z)
      floodTower.add(lampHead);

      floodTower.position.set(0, 0, totalDepth + 0.9);
      stand.add(floodTower);

      grandstandGroup.add(stand);
    };

    // User Requirement: ONLY at Start Straight (ออกตัว) and Finish (เข้าเส้นชัยนิดนึง)
    // 1. Start straight grandstands (Left & Right, safe from any curve)
    buildGrandstandSegment(16, -1, 20);
    buildGrandstandSegment(16, 1, 20);

    // 2. Finish straight grandstands
    if (!this.isClosedTrack) {
      // Point-to-point finish summit arena (Hill Climb, MX Offroad Downhill)
      const finishZ = Math.max(25, this.gameTrackLength - 16);
      buildGrandstandSegment(finishZ, -1, 18);
      buildGrandstandSegment(finishZ, 1, 18);
    } else {
      // Closed circuit approach straight
      const approachZ = this.gameTrackLength - 18;
      if (approachZ > 45) {
        buildGrandstandSegment(approachZ, -1, 18);
        buildGrandstandSegment(approachZ, 1, 18);
      }
    }

    this.envGroup.add(grandstandGroup);
  }

  // ─── 3D Puffy Sky Clouds (ก้อนเมฆ 3 มิติลอยฟ้า) ───────────────────────────────

  private addSkyClouds() {
    // Crisp sunlit warm-white fluffy clouds (high contrast against deep green/slate mountains)
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf8,
      emissive: 0xeef6ff,
      emissiveIntensity: 0.52,
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0.96,
    });

    const numClouds = 28;
    for (let i = 0; i < numClouds; i++) {
      const cloud = new THREE.Group();
      const numPuffs = 6 + (i % 4);
      for (let p = 0; p < numPuffs; p++) {
        const radius = 18 + ((p * 7 + i * 5) % 18);
        const puffGeo = new THREE.SphereGeometry(radius, 12, 10);
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.scale.set(1.25, 0.72, 1.0);
        puff.position.set(
          (p - numPuffs * 0.5) * (radius * 0.75),
          ((p % 3) - 1) * 4.0,
          (((p * 2) % 3) - 1) * (radius * 0.5)
        );
        cloud.add(puff);
      }

      // Distribute clouds across the racing arena
      const angle = (i / numClouds) * Math.PI * 2;
      const dist = 140 + (i % 6) * 75;
      const cx = this.trackCenterX + Math.cos(angle) * (this.trackSpanX + dist);
      const cz = this.trackCenterZ + Math.sin(angle) * (this.trackSpanZ + dist);
      const cy = 90 + (i % 5) * 24;

      cloud.position.set(cx, cy, cz);
      this.clouds.push(cloud);
      this.envGroup.add(cloud);
    }
  }

  // ─── Floating Goodyear-style Stadium Airship Blimp (เรือเหาะลอยฟ้า) ───────────

  private addStadiumBlimp() {
    const blimpGroup = new THREE.Group();

    // Hull (Pristine White aerodynamic zeppelin shape with bold Goodyear livery)
    const hullMat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      shininess: 95,
      specular: 0x99ccff,
    });
    const bellyMat = new THREE.MeshPhongMaterial({ color: 0x1e3a8a, shininess: 85 }); // Goodyear Deep Navy Blue
    const finMat = new THREE.MeshPhongMaterial({ color: 0xfacc15, shininess: 90, side: THREE.DoubleSide }); // Racing Yellow

    // Main Upper Hull
    const hullGeo = new THREE.SphereGeometry(10.0, 24, 16);
    hullGeo.scale(1.0, 1.0, 3.4);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    blimpGroup.add(hull);

    // Deep Navy Blue bottom belly shell
    const bellyGeo = new THREE.SphereGeometry(10.05, 24, 16, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54);
    bellyGeo.scale(1.0, 1.0, 3.4);
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    blimpGroup.add(belly);

    // 4 Tail Fins in Cross (+) Layout
    const finGeo = new THREE.BoxGeometry(0.25, 6.0, 6.5);

    // Top & Bottom Fins
    const topFin = new THREE.Mesh(finGeo, finMat);
    topFin.position.set(0, 9.2, -22);
    blimpGroup.add(topFin);
    const btmFin = new THREE.Mesh(finGeo, finMat);
    btmFin.position.set(0, -9.2, -22);
    blimpGroup.add(btmFin);

    // Left & Right Fins
    const horizFinGeo = new THREE.BoxGeometry(6.0, 0.25, 6.5);
    const leftFin = new THREE.Mesh(horizFinGeo, finMat);
    leftFin.position.set(9.2, 0, -22);
    blimpGroup.add(leftFin);
    const rightFin = new THREE.Mesh(horizFinGeo, finMat);
    rightFin.position.set(-9.2, 0, -22);
    blimpGroup.add(rightFin);

    // Passenger / Pilot Gondola underneath
    const gondolaMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 80 });
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 11.0), gondolaMat);
    gondola.position.set(0, -10.5, 1.0);
    blimpGroup.add(gondola);

    // Glowing Cabin Windows
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const winGeo = new THREE.BoxGeometry(3.05, 0.8, 9.0);
    const cabinWin = new THREE.Mesh(winGeo, windowMat);
    cabinWin.position.set(0, -10.3, 1.0);
    blimpGroup.add(cabinWin);

    // Glowing electronic sponsor board on side of hull (like GOODYEAR in reference photo)
    const boardCvs = document.createElement('canvas');
    boardCvs.width = 512;
    boardCvs.height = 128;
    const bctx = boardCvs.getContext('2d')!;
    bctx.fillStyle = '#1e3a8a';
    bctx.fillRect(0, 0, 512, 128);
    bctx.lineWidth = 6;
    bctx.strokeStyle = '#facc15';
    bctx.strokeRect(4, 4, 504, 120);
    bctx.fillStyle = '#facc15';
    bctx.font = '900 46px sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('⚡ GOODYEAR RACING ⚡', 256, 64);
    const boardTex = new THREE.CanvasTexture(boardCvs);

    [-1, 1].forEach((side) => {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 5.8),
        new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })
      );
      banner.position.set(side * 10.1, 0, 0);
      banner.rotation.y = (side * Math.PI) / 2;
      blimpGroup.add(banner);
    });

    // Hover altitude and initial position centered over track
    blimpGroup.position.set(this.trackCenterX + 60, 95, this.trackCenterZ - 40);
    this.stadiumBlimp = blimpGroup;
    this.envGroup.add(blimpGroup);
  }

  // ─── Cyclist Management ───────────────────────────────────────────────────

  addRacer(
    id: string,
    name: string,
    jerseyColor: string,
    bikeColor: string,
    isPlayer: boolean,
    character?: CharacterState
  ) {
    if (this.cyclists.has(id)) return;

    const cyclist = createCyclist(name, jerseyColor, bikeColor, isPlayer, this.glowTex, this.tireTreadTex, this.toonGradientMap, character);

    // If custom 3D model is loaded, equip on every racer entering the track
    if (isPlayer) {
      new GLTFLoader().loadAsync('/models/' + this.playerBike + '.glb').then(({scene}) => {
        if (this.cyclists.get(id) === cyclist) cyclist.fitRiggedBike(scene);
      }).catch(error => {
        if (this.cyclists.get(id) !== cyclist) return;
        console.warn('Selected bicycle unavailable', error);
      });
    }

    this.scene.add(cyclist.group);
    this.cyclists.set(id, cyclist);
  }

  removeRacer(id: string) {
    const cyclist = this.cyclists.get(id);
    if (cyclist) {
      this.scene.remove(cyclist.group);
      this.cyclists.delete(id);
    }
  }

  // ─── Position Mapping: Game Distance → 3D Road Position ───────────────────

  private getTrackPosition(gameZ: number, lateralX: number): {
    position: THREE.Vector3;
    tangent: THREE.Vector3;
    normal: THREE.Vector3;
  } {
    const lapLen = this.gameTrackLength / this.laps;
    let u: number;

    if (this.isClosedTrack) {
      if (gameZ >= this.gameTrackLength) {
        u = 0.999;
      } else {
        u = Math.min(0.999, Math.max(0, (gameZ % lapLen) / lapLen));
      }
    } else {
      u = Math.min(1, Math.max(0, gameZ / this.gameTrackLength));
    }

    const floatIdx = u * TRACK_SAMPLES;
    const idx0 = Math.min(Math.floor(floatIdx), TRACK_SAMPLES - 1);
    const idx1 = (idx0 + 1) % (TRACK_SAMPLES + 1);
    const frac = floatIdx - idx0;

    const pos = this.sampledPositions[idx0].clone().lerp(this.sampledPositions[idx1], frac);
    const tangent = this.sampledTangents[idx0].clone().lerp(this.sampledTangents[idx1], frac).normalize();
    const normal = this.sampledNormals[idx0].clone().lerp(this.sampledNormals[idx1], frac).normalize();

    // Map lateralX (-1 to +1) within road bounds
    const lateralOffset = lateralX * (ROAD_HALF_WIDTH - 0.7);
    pos.addScaledVector(normal, lateralOffset);

    return { position: pos, tangent, normal };
  }

  // ─── Per-Frame Update (Driven by Game Loop) ────────────────────────────────

  update(racers: RacerUpdate[], dt: number) {
    this.elapsedTime += dt;

    let playerPos: THREE.Vector3 | null = null;
    let playerTangent: THREE.Vector3 | null = null;
    let playerNormal: THREE.Vector3 | null = null;

    for (const racer of racers) {
      if (!this.cyclists.has(racer.id)) {
        this.addRacer(
          racer.id,
          racer.name,
          racer.jerseyColor,
          racer.bikeColor,
          racer.isPlayer,
          racer.character
        );
      }

      const cyclist = this.cyclists.get(racer.id)!;
      const { position, tangent, normal } = this.getTrackPosition(racer.z, racer.x);

      // Heroic 1.20x scale + exact wheel-to-road grounding (+0.028 * BIKE_SCALE = +0.0336m => 0.000m clearance)
      cyclist.group.scale.setScalar(BIKE_SCALE);
      cyclist.group.position.copy(position);
      cyclist.group.position.y += 0.028 * BIKE_SCALE;

      // Step Spring-Damper Suspension & Terrain Roughness Vibration (DeepSeek V4 Pro + Codex)
      const isOffroadTrack = this.trackId === 'offroad_downhill';
      const isHillTrack = this.trackId === 'hill_climb';
      const roughAmp = isOffroadTrack ? 0.052 : isHillTrack ? 0.020 : 0.008;
      const speedFactor = THREE.MathUtils.clamp(racer.speedMps / 10.0, 0, 1.35);
      const terrainWave =
        (Math.sin(racer.z * 1.85) * 0.65 +
          Math.sin(racer.z * 4.7 + 1.3) * 0.35 +
          (isOffroadTrack ? Math.sin(racer.z * 9.2) * 0.25 : 0)) *
        roughAmp *
        speedFactor;
      const brakeLoad = racer.isBraking && racer.speedMps > 1.0 ? 0.026 : 0.0;
      const [nextZ, nextDz, nextTerrain] = stepBikeSuspension(
        cyclist.suspZ,
        cyclist.suspDz,
        terrainWave + brakeLoad,
        cyclist.suspPrevTerrain,
        dt,
        isOffroadTrack ? 0.85 : 0.45
      );
      cyclist.suspZ = nextZ;
      cyclist.suspDz = nextDz;
      cyclist.suspPrevTerrain = nextTerrain;

      // Apply downward sprung compression & counteract on wheel hubs so tires stay planted flush on roadY
      cyclist.rollPivot.position.y = -cyclist.suspZ;
      cyclist.rearWheel.position.y = 0.34 + cyclist.suspZ;
      cyclist.forkSuspensionGroup.position.y = cyclist.suspZ;
      const targetPitch =
        (racer.isBraking && racer.speedMps > 1.0 ? 0.045 : 0) -
        (racer.isPedaling && racer.speedMps > 1.5 ? 0.022 : 0) +
        cyclist.suspDz * 0.08;
      cyclist.suspPitch += (targetPitch - cyclist.suspPitch) * (1 - Math.exp(-12.0 * dt));
      cyclist.rollPivot.rotation.x = THREE.MathUtils.clamp(cyclist.suspPitch, -0.06, 0.07);

      // Orient smoothly forward along road tangent (rock-solid orientation, never flips or inverts)
      const lookTarget = position.clone().add(tangent);
      cyclist.group.lookAt(lookTarget);

      // Dynamic lean & banking physics (Centripetal Curve Lean + Steering Lean)
      const lapLen = this.gameTrackLength / this.laps;
      const trackFrac = this.isClosedTrack
        ? ((racer.z % lapLen) / lapLen)
        : Math.min(1, Math.max(0, racer.z / this.gameTrackLength));
      const sampleIdx = Math.min(
        TRACK_SAMPLES,
        Math.max(0, Math.floor(trackFrac * TRACK_SAMPLES))
      );
      const kappaLat = this.sampledCurvatures[sampleIdx] || 0;

      // 1. DeepSeek R1 Kinematic Steering Angle (Fork, Drop Handlebars, Front Wheel)
      const dx = (racer.x - cyclist.prevX) / Math.max(dt, 0.001);
      cyclist.prevX = racer.x;

      const v = Math.max(0.4, racer.speedMps);
      const wheelbase = 1.10;
      const kinematicSteer = Math.atan(wheelbase * kappaLat);
      // In local bike coords (+Z forward, +X left, -X right):
      // Moving right (dx > 0) steers handlebars toward -X (negative rotation angle)
      const lateralSteer = -0.55 * Math.atan2(dx, Math.max(2.0, v));
      const maxSteer = THREE.MathUtils.degToRad(24);
      const targetSteer = THREE.MathUtils.clamp(kinematicSteer + lateralSteer, -maxSteer, maxSteer);

      // Smooth exponential damping for realistic handlebar steering inertia
      const steerAlpha = 1 - Math.exp(-14.0 * dt);
      cyclist.currentSteer += (targetSteer - cyclist.currentSteer) * steerAlpha;

      // Rotate steerPivot along head tube axis (leaning back ~10 deg rake)
      const steerAxis = new THREE.Vector3(0, 0.985, -0.174).normalize();
      cyclist.steerPivot.quaternion.setFromAxisAngle(steerAxis, cyclist.currentSteer);

      // 2. Dynamic Centripetal + Lateral Banking Lean
      // In local bike coords, rollPivot.rotation.z > 0 leans toward -X (right lean)
      const centripetalLean = -Math.atan((v * v * kappaLat) / 9.81);
      const steeringLean = 0.12 * THREE.MathUtils.clamp(dx, -2.5, 2.5);
      const maxLean = THREE.MathUtils.degToRad(24);
      const targetLean = THREE.MathUtils.clamp(centripetalLean + steeringLean, -maxLean, maxLean);

      const leanAlpha = 1 - Math.exp(-8.0 * dt);
      cyclist.currentLean += (targetLean - cyclist.currentLean) * leanAlpha;

      // 3. DeepSeek V4 Pro Rolling Kinematics: Pedaling crank cadence linked to ground speed
      // omega_c = v / (i_g * r_w) with i_g = 2.85 gear ratio, r_w = 0.34m wheel radius
      if (racer.isPedaling && racer.speedMps > 0.4) {
        const crankCadence = racer.speedMps / (2.85 * cyclist.wheelRadius);
        cyclist.crankGroup.rotation.x += crankCadence * dt;
      }

      // 4. Pure Rolling without slip: wheel angular velocity omega_w = v / r_w
      const wheelSpeed = racer.speedMps / cyclist.wheelRadius;
      cyclist.frontWheel.rotation.x += wheelSpeed * dt;
      cyclist.rearWheel.rotation.x += wheelSpeed * dt;

      // 5. DeepSeek V4 Pro Full Organic Cyclist Kinematics & Weight Shift (Pelvis, Torso, Gaze, Arms, Legs)
      const crankAngle = cyclist.crankGroup.rotation.x;
      cyclist.updateKinematics(
        crankAngle,
        racer.speedMps,
        dt,
        racer.slopePercent || 0,
        racer.isBraking || false
      );

      // 6. DeepSeek V4 Pro Realistic Bicycle Frame Sway & Rocking Kinematics
      // In real-world cycling, alternate downward foot strokes rock the bike frame laterally.
      // Dynamic frame rocking couples roll (Z), micro-yaw (Y), and lateral sway (X) in sync with crank cadence:
      let pedalingIntensity = 0;
      if (v > 0.4 && !racer.isBraking) {
        const baseEffort = racer.isPedaling ? 1.0 : (v > 2.0 ? 0.30 : 0.0);
        const speedFactor = THREE.MathUtils.clamp(v / 7.0, 0.45, 1.25);
        const slopeBoost = (racer.slopePercent || 0) > 4 ? 1.35 : 1.0;
        pedalingIntensity = baseEffort * speedFactor * slopeBoost;
      }

      // Roll rocking: alternating left-right lean (+/- 2.8 degrees)
      const bikeRollRock = 0.048 * Math.sin(crankAngle) * pedalingIntensity;
      // Handlebar & frame yaw oscillation (+/- 1.1 degrees)
      const bikeYawWobble = 0.020 * Math.cos(crankAngle) * pedalingIntensity;
      // Lateral wheel contact translation (+/- 2.6 cm)
      const bikeLateralSway = 0.026 * Math.sin(crankAngle) * pedalingIntensity;

      cyclist.rollPivot.rotation.z = cyclist.currentLean + bikeRollRock;
      cyclist.rollPivot.rotation.y = bikeYawWobble;
      cyclist.rollPivot.position.x = bikeLateralSway;

      // Motor glow effect & Regenerative energy pulse (KERS) + Fake Glow Sprite
      const boostSpriteMat = cyclist.motorBoostGlow.material as THREE.SpriteMaterial;
      if (racer.isRegenActive) {
        const pulse = Math.sin(this.elapsedTime * 16) * 0.5 + 0.5;
        cyclist.motorGlow.intensity = 2.8 + pulse * 0.8;
        cyclist.motorGlow.color.setHex(0x10b981); // Emerald green for KERS regeneration
        cyclist.motorBoostGlow.visible = true;
        boostSpriteMat.color.setHex(0x10b981);
        boostSpriteMat.opacity = 0.55 + pulse * 0.3;
        cyclist.motorBoostGlow.scale.setScalar(0.85 + pulse * 0.25);
      } else if (racer.isMotorActive && racer.batteryPct > 1) {
        const pulse = Math.sin(this.elapsedTime * 12) * 0.5 + 0.5;
        cyclist.motorGlow.intensity = 2.2 + pulse * 0.6;
        cyclist.motorGlow.color.setHex(0x38bdf8); // Cyan for motor boost
        cyclist.motorBoostGlow.visible = true;
        boostSpriteMat.color.setHex(0x38bdf8);
        boostSpriteMat.opacity = 0.6 + pulse * 0.32;
        cyclist.motorBoostGlow.scale.setScalar(0.95 + pulse * 0.28);
      } else {
        cyclist.motorGlow.intensity = 0;
        cyclist.motorBoostGlow.visible = false;
        boostSpriteMat.opacity = 0;
      }

      // Battery LED indicator
      const ledMat = cyclist.batteryLed.material as THREE.MeshBasicMaterial;
      if (racer.batteryPct > 50) {
        ledMat.color.setHex(0x34d399);
      } else if (racer.batteryPct > 20) {
        ledMat.color.setHex(0xfbbf24);
      } else {
        ledMat.color.setHex(0xef4444);
      }
      ledMat.visible = racer.isMotorActive;

      // Brake particles
      const sparkMat = cyclist.brakeParticles.material as THREE.PointsMaterial;
      if (racer.isBraking && racer.speedMps > 1) {
        sparkMat.opacity = 0.8;
      } else {
        sparkMat.opacity = 0;
      }

      if (racer.isPlayer) {
        playerPos = position;
        playerTangent = tangent;
        playerNormal = normal;
      }
    }

    // Animate cheering stadium spectators wave (zero-allocation, 60 FPS mobile-safe)
    for (let i = 0; i < this.spectators.length; i++) {
      const sp = this.spectators[i];
      const wave = Math.max(0, Math.sin(this.elapsedTime * 4.6 + sp.phase));
      sp.group.position.y = sp.baseY + wave * 0.14;
    }

    // ── Animate Battery Energy Pickups ──
    this.batteryPickups.forEach((v) => {
      if (v.collected) {
        if (v.collectT < 1.0) {
          v.collectT += dt / 0.35;
          const k = Math.min(v.collectT, 1.0);
          const scale = (1.0 + k * 1.8) * (1.0 - k);
          v.group.scale.setScalar(Math.max(0.001, scale));
          (v.ring.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - k);
          (v.aura.material as THREE.MeshBasicMaterial).opacity = 0.16 * (1 - k);
          (v.groundGlow.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - k);
          (v.glowSprite.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - k);
          (v.core.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2 * (1 - k);
          if (k >= 1.0) {
            v.group.position.y = -9999;
          }
        }
        return;
      }

      // Continuous rotation along vertical axis
      v.group.rotation.y += dt * 2.2;

      // Vertical floating bobbing along road normal
      const bob = Math.sin(this.elapsedTime * 2.5 + v.phase) * 0.14;
      v.group.position.copy(v.basePos).addScaledVector(v.surfaceUp, bob);

      // Energy ring breathing & pulse
      const ringPulse = 0.88 + Math.sin(this.elapsedTime * 4.2 + v.phase) * 0.14;
      v.ring.scale.setScalar(ringPulse);
      (v.ring.material as THREE.MeshBasicMaterial).opacity = 0.65 + ringPulse * 0.23;

      // Soft aura breathing + additive Fake Glow Halo pulse
      const auraPulse = 0.14 + Math.sin(this.elapsedTime * 3.0 + v.phase) * 0.05;
      (v.aura.material as THREE.MeshBasicMaterial).opacity = auraPulse;
      (v.glowSprite.material as THREE.SpriteMaterial).opacity = 0.52 + Math.sin(this.elapsedTime * 3.8 + v.phase) * 0.18;
    });

    // ── Smooth Spring-Arm Chase Camera Follow with Horizon Banking & Apex Anticipation (DeepSeek V4 Pro) ──
    if (playerPos && playerTangent && playerNormal) {
      const lastPlayer = racers.find((r) => r.isPlayer);
      const playerCyclist = lastPlayer ? this.cyclists.get(lastPlayer.id) : null;
      const playerSpeed = lastPlayer?.speedMps || 0;
      const isBoosting = !!(lastPlayer?.isMotorActive && lastPlayer.batteryPct > 1);

      // Re-orthogonalize track vectors (fixes curvature drift and slope tilting)
      const forward = playerTangent.clone().normalize();
      const lateralRight = playerNormal.clone().normalize();
      // Upward vector normal to the road deck (Right x Forward = Up)
      const surfaceUp = new THREE.Vector3().crossVectors(lateralRight, forward).normalize();

      // Normalized speed 0..1
      const speed01 = THREE.MathUtils.clamp(playerSpeed / TOP_SPEED, 0, 1);

      // 1. Independent lateral smoothing (prevents rigid snapping when turning left/right)
      const targetLateral = lastPlayer ? lastPlayer.x : 0;
      const lateralAlpha = 1 - Math.exp(-3.5 * dt);
      this.smoothCamLateral += (targetLateral - this.smoothCamLateral) * lateralAlpha;

      // 2. Base camera offset: closely behind (-forward) or Rear View (+forward)
      const camForwardSign = this.rearViewEnabled ? 1 : -1;
      const targetCamPos = playerPos.clone()
        .addScaledVector(forward, camForwardSign * (this.rearViewEnabled ? CAM_DIST * 0.92 : CAM_DIST))
        .addScaledVector(surfaceUp, CAM_HEIGHT)
        .addScaledVector(lateralRight, this.smoothCamLateral * 0.90);

      // 3. Apex look-ahead: looks further down the trail (+forward) or backward in Rear View
      const lapLen = this.gameTrackLength / this.laps;
      const trackFrac = this.isClosedTrack
        ? (((lastPlayer?.z || 0) % lapLen) / lapLen)
        : Math.min(1, Math.max(0, (lastPlayer?.z || 0) / this.gameTrackLength));
      const sampleIdx = Math.min(
        TRACK_SAMPLES,
        Math.max(0, Math.floor(trackFrac * TRACK_SAMPLES))
      );
      const kappaLat = this.sampledCurvatures[sampleIdx] || 0;
      const apexOffset = this.rearViewEnabled ? 0 : THREE.MathUtils.clamp(kappaLat * 16.0, -2.0, 2.0);

      const targetLookAt = playerPos.clone()
        .addScaledVector(forward, this.rearViewEnabled ? -CAM_LOOKAHEAD * 0.65 : CAM_LOOKAHEAD)
        .addScaledVector(surfaceUp, CAM_LOOK_UP)
        .addScaledVector(lateralRight, apexOffset + this.smoothCamLateral * 0.35);

      // 4. Frame-rate independent exponential smoothing (snappy & solid)
      const posAlpha = 1 - Math.exp(-9.0 * dt);
      const lookAlpha = 1 - Math.exp(-12.0 * dt);
      this.smoothCamPos.lerp(targetCamPos, posAlpha);
      this.smoothCamTarget.lerp(targetLookAt, lookAlpha);

      this.camera.position.copy(this.smoothCamPos);

      // 5. Subtle smooth terrain-coupled camera micro-shake + collision impact impulse
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const suspShake =
        !prefersReducedMotion && playerCyclist
          ? THREE.MathUtils.clamp(playerCyclist.suspDz * 0.022, -0.018, 0.018)
          : 0;
      const highSpeedShake = prefersReducedMotion ? 0 : 0.008 * speed01 * speed01;
      let totalShakeX = Math.sin(this.elapsedTime * 27.0) * highSpeedShake;
      let totalShakeY = Math.cos(this.elapsedTime * 33.0) * highSpeedShake + suspShake;

      if (this.cameraShake > 0.005) {
        totalShakeX += (Math.random() - 0.5) * this.cameraShake * 0.45;
        totalShakeY += (Math.random() - 0.5) * this.cameraShake * 0.45;
        this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
      }
      this.camera.position.x += totalShakeX;
      this.camera.position.y += totalShakeY;

      // 6. Dutch roll / horizon banking: camera tilts with bicycle bank angle + curve banking on Sunward Circuit
      const curveBank = this.trackId === 'endurance_route' && !this.rearViewEnabled
        ? THREE.MathUtils.clamp(-kappaLat * 0.45 * speed01, -0.078, 0.078)
        : 0;
      const targetCamRoll = (playerCyclist?.currentLean || 0) * 0.20 + curveBank;
      const rollAlpha = 1 - Math.exp(-4.5 * dt);
      this.smoothCamRoll += (targetCamRoll - this.smoothCamRoll) * rollAlpha;

      const viewDir = new THREE.Vector3().subVectors(this.smoothCamTarget, this.smoothCamPos).normalize();
      if (viewDir.lengthSq() > 0.001) {
        const camUp = surfaceUp.clone().applyAxisAngle(viewDir, this.smoothCamRoll);
        this.camera.up.copy(camUp.normalize());
      }
      this.camera.lookAt(this.smoothCamTarget);

      // 7. Dynamic FOV kick: subtle 60° -> 66° (+2° boost = 68° max) so bike stays large & readable at top speed
      const targetFov = BASE_FOV + (MAX_FOV_KICK * (speed01 * speed01)) + (isBoosting ? 2 : 0);
      const fovAlpha = 1 - Math.exp(-4.0 * dt);
      this.smoothFov += (targetFov - this.smoothFov) * fovAlpha;
      if (Math.abs(this.camera.fov - this.smoothFov) > 0.05) {
        this.camera.fov = this.smoothFov;
        this.camera.updateProjectionMatrix();
      }

      // 8. Dynamic Sun Shadow Follow (tight 72m frustum snapped to shadow texels for razor-sharp shadows)
      if (this.sunLight) {
        const texelSize = (36 * 2) / 2048;
        const snapX = Math.round(playerPos.x / texelSize) * texelSize;
        const snapY = Math.round(playerPos.y / texelSize) * texelSize;
        const snapZ = Math.round(playerPos.z / texelSize) * texelSize;
        this.sunLight.target.position.set(snapX, snapY, snapZ);
        this.sunLight.position.set(
          snapX + this.sunOffset.x,
          snapY + this.sunOffset.y,
          snapZ + this.sunOffset.z
        );
        this.sunLight.target.updateMatrixWorld();
      }

      // 9. Peripheral 3D Speed Lines & Electric Boost Streaks
      const targetBoost = isBoosting ? 1 : 0;
      const boostAlpha = 1 - Math.exp(-6.0 * dt);
      this.smoothBoostRatio += (targetBoost - this.smoothBoostRatio) * boostAlpha;
      this.speedLines?.update(dt, speed01, this.smoothBoostRatio);

      // 10. Pooled Rear-Wheel Dust & Electric Boost Sparks (zero per-frame allocs)
      if (this.wheelTrail) {
        this.trailEmitScratch
          .copy(playerPos)
          .addScaledVector(lateralRight, targetLateral)
          .addScaledVector(forward, -0.58);
        this.wheelTrail.update(
          dt,
          this.trailEmitScratch,
          forward,
          speed01,
          isBoosting,
          this.trackId === 'offroad_downhill'
        );
      }
    }

    // ── Update Collision Shockwave ──
    if (this.collisionShockwave && this.shockwaveLife > 0) {
      this.shockwaveLife = Math.max(0, this.shockwaveLife - dt * 3.5);
      const k = 1.0 - this.shockwaveLife;
      const s = 0.35 + k * 2.8;
      this.collisionShockwave.scale.set(s, s, s);
      (this.collisionShockwave.material as THREE.MeshBasicMaterial).opacity = this.shockwaveLife * 0.85;
      if (this.shockwaveLife <= 0) {
        this.collisionShockwave.position.y = -9999;
      }
    }

    // ── Animate Sky Clouds & Floating Stadium Blimp ──
    for (const c of this.clouds) {
      c.position.x += dt * 2.2;
      const maxX = this.trackCenterX + this.trackSpanX + 380;
      const minX = this.trackCenterX - this.trackSpanX - 380;
      if (c.position.x > maxX) c.position.x = minX;
    }

    if (this.stadiumBlimp) {
      const blimpT = this.elapsedTime * 0.05;
      const orbitR_X = Math.max(85, this.trackSpanX * 0.55);
      const orbitR_Z = Math.max(85, this.trackSpanZ * 0.55);
      this.stadiumBlimp.position.x = this.trackCenterX + Math.cos(blimpT) * orbitR_X;
      this.stadiumBlimp.position.z = this.trackCenterZ + Math.sin(blimpT) * orbitR_Z;
      this.stadiumBlimp.position.y = 85 + Math.sin(this.elapsedTime * 0.18) * 4.0;
      this.stadiumBlimp.rotation.y = -blimpT + Math.PI / 2;
    }

    // Keep Golden-Hour Sky Dome centered on camera right before rendering
    this.skyDome?.update(this.camera.position);
    this.talesRunnerDecor?.update(this.elapsedTime);
    this.sunwardDecor?.update(this.elapsedTime);

    // Render Scene
    this.renderer.render(this.scene, this.camera);
  }

  // ─── Window Resize & Cleanup ──────────────────────────────────────────────

  private handleResize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    // Guard against non-dimension changes: prevents costly WebGL framebuffer reallocation and frame stutter
    if (Math.abs(this.currentWidth - w) < 2 && Math.abs(this.currentHeight - h) < 2) return;
    this.currentWidth = w;
    this.currentHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose() {
    this.restoreRacers.forEach((fn) => fn());
    this.restoreRacers.clear();
    this.ember?.dispose();
    this.kwanjai?.dispose();
    this.alis?.dispose();
    this.bigbo?.dispose();
    this.resizeObserver?.disconnect();
    this.speedLines?.dispose();
    this.speedLines = null;
    this.skyDome?.dispose();
    this.skyDome = null;
    this.wheelTrail?.dispose();
    this.wheelTrail = null;
    this.roadMaps?.dispose();
    this.roadMaps = null;
    this.fairytaleRoadTex?.dispose();
    this.fairytaleRoadTex = null;
    this.talesRunnerDecor?.dispose();
    this.talesRunnerDecor = null;
    this.sunwardDecor?.dispose();
    this.sunwardDecor = null;
    this.terrainMaps?.dispose();
    this.terrainMaps = null;
    this.envHandle?.dispose();
    this.envHandle = null;
    this.cyclists.clear();
    this.batteryPickups.clear();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material?.dispose();
      }
    });
    // Dispose shared procedural textures once (single owner)
    this.glowTex.dispose();
    this.tireTreadTex.dispose();
    this.concreteBumpTex.dispose();
    this.toonGradientMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}

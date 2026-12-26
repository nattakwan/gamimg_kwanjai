/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { getGlbCharacterId } from '../character/emberStanding';
import { getTrackBotProfiles } from '../../engine/trackBotProfiles';
import {
  FIXED_PHYSICS_DT,
  getTrackSlopePercent as computeTrackSlopePercent,
  stepEbikePhysics,
  type EbikeDynamicState,
} from '../../engine/ebikePhysics';
import {
  Zap,
  Gauge,
  BatteryCharging,
  Flag,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Trophy,
  Mountain,
  Milestone,
  Pause,
  Play,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  AlertTriangle,
  Scale,
  ShieldAlert,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  enterRacingFullscreen,
  exitRacingFullscreen,
  isFullscreenActive,
} from '../../utils/fullscreen';
import { useViewportOrientation } from '../../hooks/useViewportOrientation';
import { useGameState } from '../../context/GameStateContext';
import { AvatarRenderer } from '../common/AvatarRenderer';
import { Racing3DRenderer, RacerUpdate } from '../../racing3d/Racing3DRenderer';
import { getStageBatteryItems, BatteryPickupConfig } from '../../racing3d/batteryPickupsConfig';

// Cached singleton AudioContext to prevent GC pauses and thread stalls
let sharedAudioCtx: AudioContext | null = null;
function getSharedAudioContext(): AudioContext | null {
  try {
    if (!sharedAudioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        sharedAudioCtx = new AudioContextClass();
      }
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

// Web Audio sound generator for racing immersion
const playRacingTone = (
  type: 'pedal' | 'motor_hum' | 'brake' | 'boost' | 'rank_change' | 'finish' | 'regen' | 'pickup' | 'countdown' | 'go' | 'collision',
  freq: number = 440,
  duration: number = 0.12
) => {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'countdown') {
      // Crisp race start countdown beep (440 Hz)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    } else if (type === 'go') {
      // Energetic race launch tone (880 Hz fanfare)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1150, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.40);
    } else if (type === 'collision') {
      // Heavy crunch impact tone
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.22);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    } else if (type === 'motor_hum') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    } else if (type === 'brake') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    } else if (type === 'regen') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(840, ctx.currentTime + duration);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    } else if (type === 'boost') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + duration);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    } else if (type === 'finish') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    } else if (type === 'rank_change') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    } else if (type === 'pickup') {
      // Crystal energy pickup chime (ascending D5 -> A5)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880.0, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    } else {
      // pedal click
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (type === 'finish' ? 0.7 : duration));
  } catch {
    // Ignore audio errors in restricted browser states
  }
};

interface AIRiderState {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  z: number; // distance along track in meters
  x: number; // lateral offset (-1 left to +1 right)
  speedMps: number;
  batteryRemainingMah: number;
  totalCapacityMah: number;
  internalResistance: number;
  stamina: number; // 0 - 100
  targetLaneX: number;
  strategy: 'sprint_burst' | 'steady_pacing' | 'hill_power';
  isFinished: boolean;
  finishTimeSeconds: number | null;
}

export const RacingScreen: React.FC = () => {
  const { state, goToScene, updateRaceData, completeMission, updateCharacter } = useGameState();
  const viewport = useViewportOrientation();
  const [forceTouchOverlay, setForceTouchOverlay] = useState(false);
  const showTouchControls = viewport.isTouchDevice || forceTouchOverlay;
  // Keep the running simulation stable when changing appearance during a pause.
  const raceCharacter = useRef(state.character).current;

  // Track setup determined in RacePrepScreen
  const trackId = state.raceData?.selectedTrackId || 'flat_sprint';
  const isHillClimb = trackId === 'hill_climb';
  const isEndurance = trackId === 'endurance_route';
  const isOffroadDownhill = trackId === 'offroad_downhill';

  const totalTrackLength =
    state.raceData?.trackDistanceMeters ||
    (trackId === 'hill_climb'
      ? 600
      : trackId === 'endurance_route'
      ? 1200
      : trackId === 'offroad_downhill'
      ? 800
      : 400);

  const trackName =
    state.raceData?.trackName ||
    (trackId === 'hill_climb'
      ? 'ฮิลล์ ไคลมบ์ (Hill Climb - 600m)'
      : trackId === 'endurance_route'
      ? 'เอนดูรานซ์ รูท (Endurance Route - 1,200m)'
      : trackId === 'offroad_downhill'
      ? 'เอ็มเอ็กซ์ ออฟโรด ดาวน์ฮิลล์ (MX Downhill - 800m)'
      : 'แฟลต สปรินต์ (Flat Sprint - 400m)');

  const totalLaps = isEndurance ? 3 : 1;
  const lapLength = totalTrackLength / totalLaps;

  // Real saved battery pack & motor specs from GameState
  const nominalPackV = state.batteryPack.nominalVoltage || state.batteryPack.totalVoltage || 12.0;
  const totalCapacityMah = state.batteryPack.nominalCapacityMah || state.batteryPack.totalCapacityMah || 4000;
  // DeepSeek V4 Pro Balance: Starting battery charge fixed at 50% across all race stages
  const initialBatteryMah = Math.round(totalCapacityMah * 0.50);
  const internalResistance =
    state.batteryPack.internalResistance || (state.batteryPack.parallelCount === 2 ? 0.15 : 0.30);
  const bikeColor = state.bike?.frameColor || state.bikeSetup?.frameColor || '#0284c7';

  // Chosen Motor Rating (6V, 12V, 24V)
  const chosenMotorVoltage =
    state.bikeSetup?.motorVoltageRating || state.bikeSetup?.motorRatedVoltage || 12;
  const motorName = state.bikeSetup?.motorName || `มอเตอร์ ${chosenMotorVoltage}V`;

  // Battery Energy Pickups Setup
  const stagePickupsConfig = useRef(getStageBatteryItems(trackId));
  const totalPickupsAvailable = stagePickupsConfig.current.length;
  const [itemsCollectedCount, setItemsCollectedCount] = useState<number>(0);
  const [pickupToast, setPickupToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showPickupToast = useCallback((text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setPickupToast({ id: Date.now(), text });
    toastTimerRef.current = setTimeout(() => {
      setPickupToast(null);
    }, 1800);
  }, []);

  // Start traffic light countdown state (3, 2, 1, 'GO!', null)
  const [countdownDisplay, setCountdownDisplay] = useState<3 | 2 | 1 | 'GO!' | null>(3);
  const [collisionToast, setCollisionToast] = useState<string | null>(null);
  const collisionToastTimerRef = useRef<number | null>(null);

  const showCollisionToast = useCallback((msg: string) => {
    setCollisionToast(msg);
    if (collisionToastTimerRef.current) clearTimeout(collisionToastTimerRef.current);
    collisionToastTimerRef.current = window.setTimeout(() => {
      setCollisionToast(null);
    }, 1800);
  }, []);

  // Game flow states
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isRearView, setIsRearView] = useState<boolean>(false);
  const [raceStatusPill, setRaceStatusPill] = useState<'SURGING' | 'DRAFTING' | 'REGEN' | null>(null);
  const [minimapDots, setMinimapDots] = useState<Array<{ id: string; frac: number; color: string; isPlayer?: boolean }>>([]);
  const [ember, setEmber] = useState(false);
  const [loadingRider, setLoadingRider] = useState(false);
  const [riderError, setRiderError] = useState(false);
  const [raceFinished, setRaceFinished] = useState<boolean>(false);
  const [raceTimeSeconds, setRaceTimeSeconds] = useState<number>(0);
  const [playerRank, setPlayerRank] = useState<number>(2);

  // Failure & Tradeoff States
  const [hasBatteryExhausted, setHasBatteryExhausted] = useState<boolean>(false);
  const [isStalledOnHill, setIsStalledOnHill] = useState<boolean>(false);
  const [downhillSavedWh, setDownhillSavedWh] = useState<number>(0);

  // Controls input state (touch and keyboard)
  const [isPedaling, setIsPedaling] = useState<boolean>(false);
  const [isSprinting, setIsSprinting] = useState<boolean>(false);
  const [isBraking, setIsBraking] = useState<boolean>(false);
  const [isSteeringLeft, setIsSteeringLeft] = useState<boolean>(false);
  const [isSteeringRight, setIsSteeringRight] = useState<boolean>(false);
  const [isMotorAssistActive, setIsMotorAssistActive] = useState<boolean>(false);

  // Player physics state
  const [playerZ, setPlayerZ] = useState<number>(0); // distance in meters
  const [playerX, setPlayerX] = useState<number>(0); // lateral offset (-1 to +1)
  const [playerSpeedMps, setPlayerSpeedMps] = useState<number>(0); // m/s
  const [batteryRemainingMah, setBatteryRemainingMah] = useState<number>(initialBatteryMah);
  const [topSpeedKmhRecorded, setTopSpeedKmhRecorded] = useState<number>(0);
  const [playerFinishTime, setPlayerFinishTime] = useState<number | null>(null);

  // Electrical HUD states
  const [loadedVoltageV, setLoadedVoltageV] = useState<number>(nominalPackV);
  const [motorCurrentA, setMotorCurrentA] = useState<number>(0);
  const [motorPowerW, setMotorPowerW] = useState<number>(0);
  const [humanPowerW, setHumanPowerW] = useState<number>(0);
  const [pedalCadenceRpm, setPedalCadenceRpm] = useState<number>(0);

  // Regenerative Braking (KERS) States
  const [totalRegeneratedMah, setTotalRegeneratedMah] = useState<number>(0);
  const [regenCurrentA, setRegenCurrentA] = useState<number>(0);
  const [regenPowerW, setRegenPowerW] = useState<number>(0);
  const [isRegenActive, setIsRegenActive] = useState<boolean>(false);

  // 3 AI Opponents (Starting with 50% battery capacity, placed on starting grid)
  const [aiRiders, setAiRiders] = useState<AIRiderState[]>([
    {
      id: 'racer_tina',
      name: 'เทอร์โบ ทีน่า (Turbo Tina)',
      shortName: 'ทีน่า',
      icon: '🚀',
      color: '#a855f7',
      z: -1.2,
      x: -0.6,
      speedMps: 0,
      batteryRemainingMah: 2000,
      totalCapacityMah: 4000,
      internalResistance: 0.15,
      stamina: 100,
      targetLaneX: -0.6,
      strategy: 'steady_pacing',
      isFinished: false,
      finishTimeSeconds: null,
    },
    {
      id: 'racer_sam',
      name: 'สปีดี้ แซม (Speedy Sam)',
      shortName: 'แซม',
      icon: '⚡',
      color: '#ef4444',
      z: -1.2,
      x: 0.5,
      speedMps: 0,
      batteryRemainingMah: 1000,
      totalCapacityMah: 2000,
      internalResistance: 0.30,
      stamina: 100,
      targetLaneX: 0.5,
      strategy: 'sprint_burst',
      isFinished: false,
      finishTimeSeconds: null,
    },
    {
      id: 'racer_captain',
      name: 'กัปตัน บิ๊กบล็อก (Captain Big-Block)',
      shortName: 'บิ๊กบล็อก',
      icon: '🛡️',
      color: '#f59e0b',
      z: -2.2,
      x: 0.85,
      speedMps: 0,
      batteryRemainingMah: 3000,
      totalCapacityMah: 6000,
      internalResistance: 0.12,
      stamina: 100,
      targetLaneX: 0.85,
      strategy: 'hill_power',
      isFinished: false,
      finishTimeSeconds: null,
    },
  ]);

  const container3dRef = useRef<HTMLDivElement | null>(null);
  const renderer3dRef = useRef<Racing3DRenderer | null>(null);
  const boostVignetteRef = useRef<HTMLDivElement | null>(null);
  const prevRankRef = useRef<number>(playerRank);

  // Authoritative simulation state stored in ref: never triggers React effect teardowns or dt crushing
  const simRef = useRef({
    playerZ: 0,
    playerX: 0,
    playerSpeedMps: 0,
    batteryRemainingMah: initialBatteryMah,
    pickups: getStageBatteryItems(trackId).map((item) => ({ ...item, collected: false })),
    itemsCollectedCount: 0,
    batteryEnergyRecoveredMah: 0,
    raceTimeSeconds: 0,
    topSpeedKmhRecorded: 0,
    playerFinishTime: null as number | null,
    raceFinished: false,
    isPaused: false,
    isStalledOnHill: false,
    hasBatteryExhausted: false,
    downhillSavedWh: 0,
    totalRegeneratedMah: 0,
    humanPowerW: 0,
    pedalCadenceRpm: 0,
    loadedVoltageV: nominalPackV,
    motorCurrentA: 0,
    motorPowerW: 0,
    regenCurrentA: 0,
    regenPowerW: 0,
    isRegenActive: false,
    playerDriveSeconds: 0,
    physicsAccumSec: 0,
    isPedaling: false,
    isSprinting: false,
    isBraking: false,
    isSteeringLeft: false,
    isSteeringRight: false,
    isMotorAssistActive: false,
    playerRank: 2,
    countdownValue: 3 as 3 | 2 | 1 | 'GO!' | null,
    countdownTimer: 0,
    isCountdownActive: true,
    lastCollisionTime: 0,
    aiRiders: [
      {
        id: 'racer_tina',
        name: 'เทอร์โบ ทีน่า (Turbo Tina)',
        shortName: 'ทีน่า',
        icon: '🚀',
        color: '#a855f7',
        z: -1.2,
        x: -0.6,
        speedMps: 0,
        batteryRemainingMah: 2000,
        totalCapacityMah: 4000,
        internalResistance: 0.15,
        stamina: 100,
        targetLaneX: -0.6,
        strategy: 'steady_pacing' as const,
        driveSeconds: 0,
        isFinished: false,
        finishTimeSeconds: null as number | null,
      },
      {
        id: 'racer_sam',
        name: 'สปีดี้ แซม (Speedy Sam)',
        shortName: 'แซม',
        icon: '⚡',
        color: '#ef4444',
        z: -1.2,
        x: 0.5,
        speedMps: 0,
        batteryRemainingMah: 1000,
        totalCapacityMah: 2000,
        internalResistance: 0.30,
        stamina: 100,
        targetLaneX: 0.5,
        strategy: 'sprint_burst' as const,
        driveSeconds: 0,
        isFinished: false,
        finishTimeSeconds: null as number | null,
      },
      {
        id: 'racer_captain',
        name: 'กัปตัน บิ๊กบล็อก (Captain Big-Block)',
        shortName: 'บิ๊กบล็อก',
        icon: '🛡️',
        color: '#f59e0b',
        z: -2.2,
        x: 0.85,
        speedMps: 0,
        batteryRemainingMah: 3000,
        totalCapacityMah: 6000,
        internalResistance: 0.12,
        stamina: 100,
        targetLaneX: 0.85,
        strategy: 'hill_power' as const,
        driveSeconds: 0,
        isFinished: false,
        finishTimeSeconds: null as number | null,
      },
    ],
  });

  // Track slope computation delegated to single-source-of-truth ebikePhysics.ts
  const getTrackSlopePercent = useCallback(
    (z: number) => computeTrackSlopePercent(trackId, z),
    [trackId]
  );

  // Mobile Touch Pedal Button: drives forward + sprints with one thumb
  const handlePedalStart = useCallback(() => {
    simRef.current.isPedaling = true;
    simRef.current.isSprinting = true;
    setIsPedaling(true);
    setIsSprinting(true);
    playRacingTone('pedal');
  }, []);

  const handlePedalEnd = useCallback(() => {
    simRef.current.isPedaling = false;
    simRef.current.isSprinting = false;
    setIsPedaling(false);
    setIsSprinting(false);
  }, []);

  const handleBrakeStart = useCallback(() => {
    simRef.current.isBraking = true;
    setIsBraking(true);
    playRacingTone(simRef.current.isRegenActive ? 'regen' : 'brake');
  }, []);

  const handleBrakeEnd = useCallback(() => {
    simRef.current.isBraking = false;
    setIsBraking(false);
  }, []);

  const handleSteerLeftStart = useCallback(() => {
    simRef.current.isSteeringLeft = true;
    setIsSteeringLeft(true);
  }, []);

  const handleSteerLeftEnd = useCallback(() => {
    simRef.current.isSteeringLeft = false;
    setIsSteeringLeft(false);
  }, []);

  const handleSteerRightStart = useCallback(() => {
    simRef.current.isSteeringRight = true;
    setIsSteeringRight(true);
  }, []);

  const handleSteerRightEnd = useCallback(() => {
    simRef.current.isSteeringRight = false;
    setIsSteeringRight(false);
  }, []);

  const handleToggleMotor = useCallback(() => {
    if (simRef.current.batteryRemainingMah <= 5) return;
    const next = !simRef.current.isMotorAssistActive;
    simRef.current.isMotorAssistActive = next;
    setIsMotorAssistActive(next);
    if (next) playRacingTone('boost');
  }, []);

  const handleTogglePause = useCallback(() => {
    const next = !simRef.current.isPaused;
    simRef.current.isPaused = next;
    setIsPaused(next);
  }, []);

  const handleToggleRearView = useCallback(() => {
    setIsRearView((prev) => {
      const next = !prev;
      renderer3dRef.current?.setRearView(next);
      return next;
    });
  }, []);

  const handleRestartRace = useCallback(() => {
    const sim = simRef.current;
    sim.playerZ = 0;
    sim.playerX = 0;
    sim.playerSpeedMps = 0;
    sim.playerDriveSeconds = 0;
    sim.physicsAccumSec = 0;
    sim.isMotorAssistActive = false;
    sim.isPedaling = false;
    sim.isSprinting = false;
    sim.isBraking = false;
    sim.raceTimeSeconds = 0;
    const initialBatt = Math.round(totalCapacityMah * 0.50);
    sim.batteryRemainingMah = initialBatt;
    sim.topSpeedKmhRecorded = 0;
    sim.playerFinishTime = null;
    sim.raceFinished = false;
    sim.isPaused = false;
    sim.isStalledOnHill = false;
    sim.hasBatteryExhausted = false;
    sim.downhillSavedWh = 0;
    sim.totalRegeneratedMah = 0;
    sim.playerRank = 2;
    sim.countdownTimer = 0;
    sim.isCountdownActive = true;
    sim.countdownValue = 3;
    sim.lastCollisionTime = 0;
    setCountdownDisplay(3);
    renderer3dRef.current?.setStartCountdown(3);
    playRacingTone('countdown');

    sim.pickups = getStageBatteryItems(trackId).map((item) => ({ ...item, collected: false }));
    sim.itemsCollectedCount = 0;
    sim.batteryEnergyRecoveredMah = 0;
    renderer3dRef.current?.resetPickups();
    const restartBots = getTrackBotProfiles(trackId, getGlbCharacterId(state.character) ?? 'kwanjai');
    sim.aiRiders = sim.aiRiders.map((ai, idx) => {
      const bSpec = restartBots[idx] ?? restartBots[0];
      return {
        ...ai,
        z: idx === 0 ? -1.2 : idx === 1 ? -1.2 : -2.2,
        x: ai.targetLaneX,
        speedMps: 0,
        driveSeconds: 0,
        isFinished: false,
        finishTimeSeconds: null,
        totalCapacityMah: bSpec.totalCapacityMah,
        internalResistance: bSpec.internalResistanceOhm,
        batteryRemainingMah: Math.round(bSpec.totalCapacityMah * 0.50),
      };
    });
    setPlayerZ(0);
    setPlayerSpeedMps(0);
    setRaceTimeSeconds(0);
    setBatteryRemainingMah(initialBatt);
    setItemsCollectedCount(0);
    setPlayerRank(2);
    setIsMotorAssistActive(false);
    setIsPedaling(false);
    setIsSprinting(false);
    setIsBraking(false);
    setIsPaused(false);
    setRaceFinished(false);
    setIsStalledOnHill(false);
    setHasBatteryExhausted(false);
  }, [totalCapacityMah, trackId, state.character]);

  // Thai/English-Safe Keyboard Controls via physical `e.code` (Codex Lead Spec)
  // W/ArrowUp = Forward Drive, S/ArrowDown = Brake/KERS, A/ArrowLeft = Left, D/ArrowRight = Right,
  // E = Toggle Motor Assist, Space = Standing Sprint Boost
  useEffect(() => {
    const heldCodes = new Set<string>();
    const syncHeldFlags = () => {
      const s = simRef.current;
      const drive = heldCodes.has('KeyW') || heldCodes.has('ArrowUp');
      const sprint = heldCodes.has('Space');
      const brake = heldCodes.has('KeyS') || heldCodes.has('ArrowDown');
      const left = heldCodes.has('KeyA') || heldCodes.has('ArrowLeft');
      const right = heldCodes.has('KeyD') || heldCodes.has('ArrowRight');
      s.isPedaling = drive;
      s.isSprinting = sprint;
      s.isBraking = brake;
      s.isSteeringLeft = left;
      s.isSteeringRight = right;
      setIsPedaling(drive);
      setIsSprinting(sprint);
      setIsBraking(brake);
      setIsSteeringLeft(left);
      setIsSteeringRight(right);
    };

    const clearHeldInputs = () => {
      heldCodes.clear();
      syncHeldFlags();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) handleTogglePause();
        return;
      }
      if (simRef.current.isPaused || simRef.current.raceFinished) return;

      if (
        e.code === 'KeyW' ||
        e.code === 'ArrowUp' ||
        e.code === 'Space' ||
        e.code === 'KeyS' ||
        e.code === 'ArrowDown' ||
        e.code === 'KeyA' ||
        e.code === 'ArrowLeft' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        heldCodes.add(e.code);
        syncHeldFlags();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) {
          handleToggleMotor();
        }
      } else if (e.code === 'KeyV' || e.code === 'KeyC') {
        e.preventDefault();
        if (!e.repeat) {
          handleToggleRearView();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (heldCodes.delete(e.code)) {
        syncHeldFlags();
      }
    };

    const handleVisibility = () => {
      if (document.hidden) clearHeldInputs();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [handleTogglePause, handleToggleMotor]);

  // ----------------- AUTHORITATIVE GAME & RENDER LOOP (DeepSeek V4 Pro) -----------------
  // Single requestAnimationFrame loop: integrates physics + AI at 60 FPS, updates 3D scene directly,
  // and throttles React HUD state pushes to 20 Hz (50ms). Never remounts or resets dt during race!
  useEffect(() => {
    if (!container3dRef.current) return;
    const renderer = new Racing3DRenderer(
      container3dRef.current,
      trackId,
      totalTrackLength,
      totalLaps,
      state.bikeSetup?.modelId ?? state.bike?.modelId ?? 'lumen'
    );
    renderer3dRef.current = renderer;
    setEmber(false);
    setLoadingRider(false);
    setRiderError(false);
    let applyAllGlbRacers = true;

    let animId: number;
    let lastTick = performance.now();
    let lastHud = performance.now();

    const gameLoop = (now: number) => {
      let dt = (now - lastTick) / 1000;
      lastTick = now;

      // DeepSeek clamp: never simulate more than 50ms in one step (guards against tab-switch & GC pauses)
      if (dt > 0.05) dt = 0.05;
      if (dt < 0.001) dt = 0.001;

      const sim = simRef.current;

      if (!sim.isPaused && !sim.raceFinished) {
        // ─── 0. Starting Traffic Light Countdown Sequence (3, 2, 1, GO!) ───
        if (sim.isCountdownActive) {
          sim.countdownTimer += dt;
          if (sim.countdownTimer < 1.0) {
            if (sim.countdownValue !== 3) {
              sim.countdownValue = 3;
              setCountdownDisplay(3);
              renderer.setStartCountdown(3);
              playRacingTone('countdown');
            }
          } else if (sim.countdownTimer < 2.0) {
            if (sim.countdownValue !== 2) {
              sim.countdownValue = 2;
              setCountdownDisplay(2);
              renderer.setStartCountdown(2);
              playRacingTone('countdown');
            }
          } else if (sim.countdownTimer < 3.0) {
            if (sim.countdownValue !== 1) {
              sim.countdownValue = 1;
              setCountdownDisplay(1);
              renderer.setStartCountdown(1);
              playRacingTone('countdown');
            }
          } else {
            if (sim.countdownValue !== 'GO!') {
              sim.countdownValue = 'GO!';
              setCountdownDisplay('GO!');
              renderer.setStartCountdown('go');
              playRacingTone('go');
              sim.isCountdownActive = false;
            }
          }
          // Hold speeds at 0 during starting countdown
          sim.playerSpeedMps = 0;
          sim.playerZ = 0;
        } else {
          if (sim.countdownTimer < 4.5) {
            sim.countdownTimer += dt;
            if (sim.countdownTimer >= 4.5 && sim.countdownValue !== null) {
              sim.countdownValue = null;
              setCountdownDisplay(null);
            }
          }
        }

        // ----------------- UNIFIED 120 Hz NEWTONIAN PHYSICS (Codex Lead Spec) -----------------
        const trackBots = getTrackBotProfiles(trackId, getGlbCharacterId(state.character));
        // Sync AI names, preview faces, and battery capacities to real 4 GLB characters
        sim.aiRiders.forEach((ai, aiIdx) => {
          const botSpec = trackBots[aiIdx] ?? trackBots[0];
          ai.name = botSpec.name;
          ai.shortName = botSpec.name.split(' ')[0];
          ai.icon = botSpec.preview;
          ai.color = botSpec.bikeColor;
        });
        const ratedMotorV = (chosenMotorVoltage === 6 || chosenMotorVoltage === 24 ? chosenMotorVoltage : 12) as 6 | 12 | 24;
        const voltageMatchRatio = Math.min(1.0, nominalPackV / ratedMotorV);

        if (!sim.isCountdownActive) {
          sim.physicsAccumSec += dt;
          // Cap substeps per frame to prevent spiral of death on background tab resume
          let substeps = 0;
          const playerDyn: EbikeDynamicState = {
            z: sim.playerZ,
            speedMps: sim.playerSpeedMps,
            batteryRemainingMah: sim.batteryRemainingMah,
            driveSeconds: sim.playerDriveSeconds,
            totalRegeneratedMah: sim.totalRegeneratedMah,
            downhillSavedWh: sim.downhillSavedWh,
            hasBatteryExhausted: sim.hasBatteryExhausted,
          };

          while (sim.physicsAccumSec >= FIXED_PHYSICS_DT && substeps < 8) {
            sim.physicsAccumSec -= FIXED_PHYSICS_DT;
            substeps += 1;
            sim.raceTimeSeconds += FIXED_PHYSICS_DT;

            // 1. Step Player via unified Newtonian & electromechanical solver
            const tel = stepEbikePhysics(
              playerDyn,
              {
                motorRatedVoltage: ratedMotorV,
                nominalPackV,
                totalCapacityMah,
                internalResistanceOhm: internalResistance,
              },
              {
                drive: sim.isPedaling,
                sprint: sim.isSprinting,
                brake: sim.isBraking,
                motorEnabled: sim.isMotorAssistActive,
                throttle: 1.0,
              },
              trackId,
              FIXED_PHYSICS_DT
            );

            sim.humanPowerW = tel.humanPowerW;
            sim.motorPowerW = tel.motorMechPowerW;
            sim.motorCurrentA = tel.motorCurrentA;
            sim.loadedVoltageV = tel.loadedVoltageV;
            sim.regenPowerW = tel.regenPowerW;
            sim.regenCurrentA = tel.regenCurrentA;
            sim.isRegenActive = tel.isRegenActive;

            // 2. Step All 3 AI Opponents via the EXACT SAME Newtonian solver
            for (let aiIdx = 0; aiIdx < sim.aiRiders.length; aiIdx++) {
              const ai = sim.aiRiders[aiIdx];
              if (ai.isFinished) continue;
              const botSpec = trackBots[aiIdx] ?? trackBots[0];

              // Reaction delay at starting gate
              if (sim.raceTimeSeconds < botSpec.reactionDelaySec) {
                ai.speedMps = 0;
                continue;
              }

              const aiDyn: EbikeDynamicState = {
                z: ai.z,
                speedMps: ai.speedMps,
                batteryRemainingMah: ai.batteryRemainingMah,
                driveSeconds: ai.driveSeconds ?? 0,
                totalRegeneratedMah: 0,
                downhillSavedWh: 0,
                hasBatteryExhausted: ai.batteryRemainingMah <= 0,
              };

              stepEbikePhysics(
                aiDyn,
                {
                  motorRatedVoltage: botSpec.motorRatedVoltage,
                  nominalPackV: botSpec.nominalPackV,
                  totalCapacityMah: botSpec.totalCapacityMah,
                  internalResistanceOhm: botSpec.internalResistanceOhm,
                },
                {
                  drive: true,
                  sprint: botSpec.useSprint,
                  brake: false,
                  motorEnabled: true,
                  throttle: botSpec.throttle,
                },
                trackId,
                FIXED_PHYSICS_DT
              );

              ai.z = aiDyn.z;
              ai.speedMps = aiDyn.speedMps;
              ai.batteryRemainingMah = aiDyn.batteryRemainingMah;
              ai.driveSeconds = aiDyn.driveSeconds;
              ai.totalCapacityMah = botSpec.totalCapacityMah;

              if (ai.z >= totalTrackLength) {
                ai.z = totalTrackLength;
                ai.isFinished = true;
                ai.finishTimeSeconds = ai.finishTimeSeconds ?? sim.raceTimeSeconds;
              }
            }
          }

          sim.playerZ = playerDyn.z;
          sim.playerSpeedMps = playerDyn.speedMps;
          sim.batteryRemainingMah = playerDyn.batteryRemainingMah;
          sim.playerDriveSeconds = playerDyn.driveSeconds;
          sim.totalRegeneratedMah = playerDyn.totalRegeneratedMah;
          sim.downhillSavedWh = playerDyn.downhillSavedWh;
          sim.hasBatteryExhausted = playerDyn.hasBatteryExhausted;

          if (sim.isMotorAssistActive && sim.batteryRemainingMah <= 1) {
            sim.isMotorAssistActive = false;
            setIsMotorAssistActive(false);
          }
        } else {
          // Sync AI battery capacities to active track profiles while waiting at starting gate
          sim.aiRiders.forEach((ai, aiIdx) => {
            const botSpec = trackBots[aiIdx] ?? trackBots[0];
            ai.totalCapacityMah = botSpec.totalCapacityMah;
            ai.batteryRemainingMah = Math.round(botSpec.totalCapacityMah * 0.50);
            ai.speedMps = 0;
          });
          sim.humanPowerW = 0;
          sim.motorPowerW = 0;
          sim.motorCurrentA = 0;
          sim.regenPowerW = 0;
          sim.regenCurrentA = 0;
          sim.isRegenActive = false;
        }

        const currentSlope = getTrackSlopePercent(sim.playerZ);
        sim.pedalCadenceRpm =
          sim.isPedaling && sim.isSprinting
            ? Math.round(85 + sim.playerSpeedMps * 4.0)
            : sim.isPedaling
            ? Math.round(62 + sim.playerSpeedMps * 3.0)
            : 0;

        const speedKmh = sim.playerSpeedMps * 3.6;
        sim.topSpeedKmhRecorded = Math.max(sim.topSpeedKmhRecorded, Math.round(speedKmh));

        // Stall detection on steep uphill
        if (
          isHillClimb &&
          !sim.isCountdownActive &&
          currentSlope >= 10 &&
          sim.playerSpeedMps <= 0.35 &&
          sim.playerZ > 50 &&
          !sim.isStalledOnHill
        ) {
          if (sim.batteryRemainingMah <= 2 || voltageMatchRatio < 0.6) {
            sim.isStalledOnHill = true;
            playRacingTone('brake');
          }
        }

        // Finish line check for player
        if (sim.playerZ >= totalTrackLength) {
          sim.playerZ = totalTrackLength;
          if (!sim.raceFinished) {
            sim.playerFinishTime = sim.raceTimeSeconds;
            sim.raceFinished = true;
            setRaceFinished(true);
            setPlayerFinishTime(sim.raceTimeSeconds);
            playRacingTone('finish');
          }
        }

        // Update Steering (Lateral Position X: -1.0 to +1.0)
        let lateralVelocity = 0;
        if (sim.isSteeringLeft) lateralVelocity -= 2.1;
        if (sim.isSteeringRight) lateralVelocity += 2.1;
        sim.playerX = Math.max(-1.0, Math.min(1.0, sim.playerX + lateralVelocity * dt));

        // Update AI gentle lane sway
        if (!sim.isCountdownActive) {
          for (const ai of sim.aiRiders) {
            if (ai.isFinished) continue;
            const laneSway = Math.sin(now * 0.002 + ai.z * 0.05) * 0.15;
            ai.x = Math.max(-0.9, Math.min(0.9, ai.targetLaneX + laneSway));
          }
        }

        // Battery Energy Pickups Collision
        for (const item of sim.pickups) {
          if (item.collected) continue;
          const dz = Math.abs(sim.playerZ - item.z);
          const dx = Math.abs(sim.playerX - item.x);
          if (dz <= 2.5 && dx <= 0.40) {
            item.collected = true;
            sim.itemsCollectedCount += 1;
            const addedMah = Math.round(totalCapacityMah * item.valuePct);
            sim.batteryRemainingMah = Math.min(totalCapacityMah, sim.batteryRemainingMah + addedMah);
            sim.batteryEnergyRecoveredMah += addedMah;
            renderer3dRef.current?.collectPickup(item.id);
            playRacingTone('pickup');
            const pctText = Math.round(item.valuePct * 100);
            showPickupToast(`+${pctText}% แบตเตอรี่ (+${addedMah} mAh)`);
          }
        }

        // 8.05 Universal Motorsport Minimap & Contextual Status Pill (All 4 Tracks)
        if (!sim.isCountdownActive) {
          const isClosedLoop = trackId === 'flat_sprint' || trackId === 'endurance_route';
          const mapFrac = (zVal: number) =>
            isClosedLoop
              ? (((zVal % lapLength) + lapLength) % lapLength) / lapLength
              : Math.max(0, Math.min(1, zVal / totalTrackLength));

          const dots: Array<{ id: string; frac: number; color: string; isPlayer?: boolean }> = [
            { id: 'player', frac: mapFrac(sim.playerZ), color: '#34d399', isPlayer: true },
            ...sim.aiRiders.map((ai) => ({
              id: ai.id,
              frac: mapFrac(ai.z),
              color: ai.color || '#f59e0b',
            })),
          ];
          setMinimapDots(dots);

          const isDrafting = sim.aiRiders.some(
            (ai) => ai.z > sim.playerZ + 1.2 && ai.z < sim.playerZ + 10.5 && Math.abs(ai.x - sim.playerX) < 0.35
          );
          if (sim.isSprinting || (sim.isMotorAssistActive && sim.playerSpeedMps > 9.5)) {
            setRaceStatusPill('SURGING');
          } else if (sim.isBraking && sim.playerSpeedMps > 2.0) {
            setRaceStatusPill('REGEN');
          } else if (isDrafting) {
            setRaceStatusPill('DRAFTING');
          } else {
            setRaceStatusPill(null);
          }
        }

        // 8.1 Racer Collision Physics & Speed Reduction (DeepSeek V4 Pro)
        if (!sim.isCountdownActive) {
          const COLLISION_DZ = 1.6; // longitudinal contact tolerance
          const COLLISION_DX = 0.22; // normalized lateral road units (~0.70m handlebars)
          for (const ai of sim.aiRiders) {
            if (ai.isFinished) continue;
            const dz = Math.abs(sim.playerZ - ai.z);
            const dx = Math.abs(sim.playerX - ai.x);

            if (dz < COLLISION_DZ && dx < COLLISION_DX) {
              const nowMs = performance.now();
              if (nowMs - sim.lastCollisionTime > 400) {
                sim.lastCollisionTime = nowMs;

                // Physical speed reduction penalty (-28%)
                const speedPenalty = Math.max(2.4, sim.playerSpeedMps * 0.28);
                sim.playerSpeedMps = Math.max(0, sim.playerSpeedMps - speedPenalty);
                ai.speedMps = Math.max(0, ai.speedMps - speedPenalty * 0.65);

                // Elastic lateral repulsion (push apart so bikes don't stick or clip)
                const push = sim.playerX < ai.x ? -0.15 : 0.15;
                sim.playerX = Math.max(-0.92, Math.min(0.92, sim.playerX + push));
                ai.x = Math.max(-0.92, Math.min(0.92, ai.x - push));

                playRacingTone('collision');
                renderer3dRef.current?.triggerCollisionEffect(sim.playerZ, (sim.playerX + ai.x) / 2);
                showCollisionToast(`💥 ชนกับ ${ai.shortName}! ความเร็วลดลง -${Math.round(speedPenalty * 3.6)} กม./ชม.`);
              }
            }
          }
        }

        // Compute Live Ranking
        let rank = 1;
        sim.aiRiders.forEach((ai) => {
          if (ai.isFinished && !sim.playerFinishTime) {
            rank++;
          } else if (ai.isFinished && sim.playerFinishTime) {
            if (ai.finishTimeSeconds! < sim.playerFinishTime) rank++;
          } else if (ai.z > sim.playerZ) {
            rank++;
          }
        });

        if (rank !== prevRankRef.current) {
          if (rank < prevRankRef.current) {
            playRacingTone('rank_change', 650);
          } else {
            playRacingTone('rank_change', 320);
          }
          prevRankRef.current = rank;
        }
        sim.playerRank = rank;
      }

      // ─── Direct Synchronous 3D Rendering Update (No React delay) ───
      if (renderer3dRef.current) {
        const playerBattPct = Math.round((sim.batteryRemainingMah / totalCapacityMah) * 100);
        const racerUpdates: RacerUpdate[] = [
          {
            id: 'player',
            name: `${state.character.name} (คุณ)`,
            z: sim.playerZ,
            x: sim.playerX,
            speedMps: sim.playerSpeedMps,
            isPedaling: sim.isPedaling,
            isMotorActive: sim.isMotorAssistActive && sim.batteryRemainingMah > 5 && !sim.isBraking,
            isBraking: sim.isBraking,
            batteryPct: playerBattPct,
            color: bikeColor,
            isPlayer: true,
            jerseyColor: state.character.outfitColor || '#0284c7',
            bikeColor: bikeColor,
            character: state.character,
            slopePercent: getTrackSlopePercent(sim.playerZ),
            isRegenActive: sim.isRegenActive,
          },
          ...sim.aiRiders.map((ai) => ({
            id: ai.id,
            name: ai.name,
            z: ai.z,
            x: ai.x,
            speedMps: ai.speedMps,
            isPedaling: ai.speedMps > 0.5,
            isMotorActive: ai.batteryRemainingMah > 20,
            isBraking: false,
            slopePercent: getTrackSlopePercent(ai.z),
            isRegenActive: false,
            batteryPct: Math.round((ai.batteryRemainingMah / ai.totalCapacityMah) * 100),
            color: ai.color,
            isPlayer: false,
            jerseyColor: ai.color,
            bikeColor: ai.color,
            character: (ai.id === 'racer_sam' || ai.id === 'ai_speedy') ? {
              name: 'Speedy Sam',
              gender: 'cadet_boy' as const,
              bodyType: 'boy' as const,
              hairStyle: 'spiky' as const,
              hairColor: '#ea580c',
              skinTone: '#fed7aa',
              jacketStyle: 'speed_jumpsuit' as const,
              outfitColor: '#ea580c',
              suitColor: '#ea580c',
              avatarId: 'cadet_boy',
              trousersStyle: 'sleek_racer' as const,
              gogglesStyle: 'cyber_visor' as const,
              helmetStyle: 'speedster' as const,
              title: 'Speed Specialist',
            } : (ai.id === 'racer_tina' || ai.id === 'ai_tina') ? {
              name: 'Turbo Tina',
              gender: 'cadet_girl' as const,
              bodyType: 'girl' as const,
              hairStyle: 'ponytail' as const,
              hairColor: '#ec4899',
              skinTone: '#ffedd5',
              jacketStyle: 'speed_jumpsuit' as const,
              outfitColor: '#a855f7',
              suitColor: '#a855f7',
              avatarId: 'cadet_girl',
              trousersStyle: 'sleek_racer' as const,
              gogglesStyle: 'none' as const,
              helmetStyle: 'aerodynamic' as const,
              title: 'Aero Specialist',
            } : {
              name: 'Captain Big-Block',
              gender: 'cadet_boy' as const,
              bodyType: 'boy' as const,
              hairStyle: 'short_crop' as const,
              hairColor: '#78350f',
              skinTone: '#d97706',
              faceStyle: 3,
              jacketStyle: 'cyber_armor' as const,
              outfitColor: '#eab308',
              suitColor: '#eab308',
              avatarId: 'cadet_boy',
              trousersStyle: 'cargo_tech' as const,
              gogglesStyle: 'twin_tech' as const,
              helmetStyle: 'cyber' as const,
              title: 'Torque Monster',
            },
          })),
        ];
        renderer3dRef.current.update(racerUpdates, dt);
        if (applyAllGlbRacers) {
          applyAllGlbRacers = false;
          const ALL_GLB: Array<'kwanjai' | 'bigbo' | 'alis' | 'ember'> = ['kwanjai', 'bigbo', 'alis', 'ember'];
          const playerVariant = getGlbCharacterId(state.character) ?? 'kwanjai';
          const botVariants = ALL_GLB.filter((v) => v !== playerVariant);
          renderer.setRacerGlb('player', playerVariant).catch(() => {});
          sim.aiRiders.forEach((ai, idx) => {
            const v = botVariants[idx];
            if (v) renderer.setRacerGlb(ai.id, v).catch(() => {});
          });
        }

        // Zero-React-rerender Boost & High-Speed Edge Vignette (pure CSS opacity update)
        if (boostVignetteRef.current) {
          const speedRatio = Math.min(1, sim.playerSpeedMps / 12.5);
          const boostingNow = sim.motorPowerW > 5 && sim.batteryRemainingMah > 0;
          const speedEdge = Math.max(0, (speedRatio - 0.55) / 0.45) * 0.45;
          const boostEdge = boostingNow ? 0.55 : 0;
          const targetOpacity = Math.min(0.88, speedEdge + boostEdge);
          boostVignetteRef.current.style.opacity = targetOpacity.toFixed(3);
        }
      }

      // ─── Throttled React HUD State Push (~15 Hz / 66ms) ───
      if (now - lastHud >= 66) {
        lastHud = now;
        setPlayerZ(sim.playerZ);
        setPlayerSpeedMps(sim.playerSpeedMps);
        setRaceTimeSeconds(Number(sim.raceTimeSeconds.toFixed(1)));
        setBatteryRemainingMah(sim.batteryRemainingMah);
        setPlayerRank(sim.playerRank);
        setHumanPowerW(sim.humanPowerW);
        setPedalCadenceRpm(sim.pedalCadenceRpm);
        setMotorPowerW(sim.motorPowerW);
        setMotorCurrentA(sim.motorCurrentA);
        setLoadedVoltageV(sim.loadedVoltageV);
        setRegenCurrentA(sim.regenCurrentA);
        setRegenPowerW(sim.regenPowerW);
        setIsRegenActive(sim.isRegenActive);
        setIsStalledOnHill(sim.isStalledOnHill);
        setHasBatteryExhausted(sim.hasBatteryExhausted);
        setItemsCollectedCount(sim.itemsCollectedCount);
      }

      animId = requestAnimationFrame(gameLoop);
    };

    animId = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      renderer3dRef.current = null;
    };
  }, [trackId, totalTrackLength, totalLaps, nominalPackV, chosenMotorVoltage, totalCapacityMah, internalResistance, isHillClimb, getTrackSlopePercent, bikeColor, raceCharacter]);

  // Complete and transition to Race Results with real 4-racer finish order
  const handleProceedToResults = () => {
    const sim = simRef.current;
    const finalPlayerTime = Number((sim.playerFinishTime || sim.raceTimeSeconds || 1).toFixed(1));
    const avgSpeed = Math.round((totalTrackLength / Math.max(1, finalPlayerTime)) * 3.6);
    const energyUsed = Math.round(totalCapacityMah - sim.batteryRemainingMah);
    const remainingEnergy = Math.max(0, Math.round(sim.batteryRemainingMah));
    const remainingPct = Math.round((remainingEnergy / totalCapacityMah) * 100);

    // Build list of all 4 racers with actual finish timestamps
    const rawCompetitors = [
      {
        id: 'player',
        name: `${state.character.name} (คุณ)`,
        isPlayer: true,
        avatarIcon: '⚡',
        color: bikeColor,
        bikeDesc: state.batteryPack.name || `แบตเตอรี่ ${nominalPackV.toFixed(1)}V (${totalCapacityMah}mAh)`,
        finishTimeSeconds: finalPlayerTime,
        averageSpeedKmh: avgSpeed,
        topSpeedKmh: sim.topSpeedKmhRecorded,
      },
      ...sim.aiRiders.map((ai, aiIdx) => {
        const trackBotsForFinish = getTrackBotProfiles(trackId, getGlbCharacterId(state.character));
        const botSpec = trackBotsForFinish[aiIdx] ?? trackBotsForFinish[0];
        let aiTime = ai.finishTimeSeconds;
        if (!aiTime) {
          // If race stopped right when player finished, extrapolate remaining distance with ai speed
          const distRemaining = Math.max(0, totalTrackLength - ai.z);
          const timeRemaining = ai.speedMps > 1 ? distRemaining / ai.speedMps : 4;
          aiTime = Number((sim.raceTimeSeconds + timeRemaining).toFixed(1));
        } else {
          aiTime = Number(aiTime.toFixed(1));
        }

        const aiAvgSpeed = Math.round((totalTrackLength / Math.max(1, aiTime)) * 3.6);
        return {
          id: ai.id,
          name: botSpec.name,
          isPlayer: false,
          avatarIcon: botSpec.preview,
          color: botSpec.bikeColor,
          bikeDesc: `${botSpec.batterySpecLabel} • ${botSpec.motorRatingLabel}`,
          finishTimeSeconds: aiTime,
          averageSpeedKmh: aiAvgSpeed,
          topSpeedKmh: Math.round(aiAvgSpeed * 1.15),
        };
      }),
    ];

    // Sort strictly by finish time ascending
    rawCompetitors.sort((a, b) => a.finishTimeSeconds - b.finishTimeSeconds);

    const leaderTime = rawCompetitors[0].finishTimeSeconds;
    const finalCompetitorResults = rawCompetitors.map((c, idx) => ({
      ...c,
      rank: idx + 1,
      gapSeconds: Number((c.finishTimeSeconds - leaderTime).toFixed(1)),
    }));

    const playerEntry = finalCompetitorResults.find((c) => c.isPlayer);
    const finalRank = sim.isStalledOnHill ? 4 : (playerEntry ? playerEntry.rank : sim.playerRank);

    // Documented Scoring Rule out of 30:
    // 1. Rank Points (Max 12): 1st = 12, 2nd = 9, 3rd = 6, 4th = 3
    const rankPoints = finalRank === 1 ? 12 : finalRank === 2 ? 9 : finalRank === 3 ? 6 : 3;
    // 2. Speed / Pacing Points (Max 10): >= 30 km/h: 10, >= 26: 8, >= 22: 6, < 22: 4
    const speedPoints = avgSpeed >= 30 ? 10 : avgSpeed >= 26 ? 8 : avgSpeed >= 22 ? 6 : 4;
    // 3. Battery Efficiency Points (Max 8): remaining > 25%: 8, > 10%: 6, > 0%: 4, 0%: 2
    const batteryPoints = remainingPct > 25 ? 8 : remainingPct > 10 ? 6 : remainingPct > 0 ? 4 : 2;
    const totalScore30 = sim.isStalledOnHill ? 8 : (rankPoints + speedPoints + batteryPoints);

    const prevBestScore = state.raceData?.bestRaceScore || 0;
    const newBestScore = Math.max(prevBestScore, totalScore30);

    const voltageMatchRatio = Number((Math.min(1.0, nominalPackV / chosenMotorVoltage)).toFixed(2));

    updateRaceData({
      rank: finalRank,
      totalTimeSeconds: finalPlayerTime,
      topSpeedKmh: sim.topSpeedKmhRecorded,
      averageSpeedKmh: avgSpeed,
      energyUsedMah: energyUsed,
      remainingEnergyMah: remainingEnergy,
      batteryPercentageRemaining: remainingPct,
      selectedTrackId: trackId,
      trackName,
      trackDistanceMeters: totalTrackLength,
      competitorResults: finalCompetitorResults,
      raceScoreOutOf30: totalScore30,
      bestRaceScore: newBestScore,
      scoringBreakdown: {
        rankPoints: sim.isStalledOnHill ? 3 : rankPoints,
        speedPacingPoints: sim.isStalledOnHill ? 3 : speedPoints,
        batteryEfficiencyPoints: sim.isStalledOnHill ? 2 : batteryPoints,
        totalPoints: totalScore30,
      },
      // Vocational Physics & Battery Tradeoff Reflections
      batteryExhaustedMidway: sim.hasBatteryExhausted || remainingEnergy <= 5,
      stalledOnHill: sim.isStalledOnHill,
      motorVoltageMatchRatio: voltageMatchRatio,
      maxSlopeEncountered: isOffroadDownhill ? 22 : 16,
      downhillEnergySavedWh: Math.round(sim.downhillSavedWh * 10) / 10,
      regeneratedEnergyMah: Math.round(sim.totalRegeneratedMah * 10) / 10,
      maxRegenPowerW: Math.round(nominalPackV * 4.8),
      chosenMotorVoltage,
      chosenPackVoltage: nominalPackV,
      batteryPickupsCollected: sim.itemsCollectedCount,
      totalPickupsAvailable: sim.pickups.length,
      pickupEnergyRecoveredMah: sim.batteryEnergyRecoveredMah,
    });

    const earnedStars = finalRank === 1 ? 3 : finalRank === 2 ? 2 : 1;
    const missionScore = Math.round((totalScore30 / 30) * 1000);
    completeMission('mission_6', earnedStars, missionScore);

    goToScene('race_results');
  };

  const currentSpeedKmh = Math.round(playerSpeedMps * 3.6);
  const batteryPct = Math.round((batteryRemainingMah / totalCapacityMah) * 100);
  const trackProgressPct = Math.min(100, Math.round((playerZ / totalTrackLength) * 100));
  const currentSlope = getTrackSlopePercent(playerZ);
  const currentLap = Math.min(totalLaps, Math.floor(playerZ / lapLength) + 1);

  return (
    <div className="relative h-dvh-screen w-full bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white flex flex-col font-sans select-none overflow-hidden touch-canvas">
      {/* Top Telemetry HUD */}
      <div className="bg-slate-900/95 border-b border-indigo-500/40 backdrop-blur-md px-2.5 md:px-5 py-1.5 sm:py-2 safe-top safe-x racing-landscape-hud flex flex-wrap items-center justify-between gap-1.5 md:gap-4 sticky top-0 z-40 shadow-xl">
        {/* Left: Rank & Lap / Slope */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Pause / Resume Button */}
          <button
            onClick={handleTogglePause}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 flex items-center justify-center transition shadow-md"
            title={isPaused ? 'เล่นต่อ' : 'หยุดชั่วคราว'}
          >
            {isPaused ? <Play className="w-5 h-5 text-emerald-400 fill-current" /> : <Pause className="w-5 h-5 text-amber-400" />}
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            onClick={() => {
              if (isFullscreenActive()) {
                void exitRacingFullscreen();
              } else {
                void enterRacingFullscreen();
              }
            }}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 flex items-center justify-center transition shadow-md text-cyan-300"
            title="สลับโหมดเต็มหน้าจอ (Fullscreen)"
          >
            {isFullscreenActive() ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Live Position Rank */}
          <div
            className={`px-3 py-1 rounded-xl font-black font-mono flex items-center gap-1.5 shadow-lg ${
              playerRank === 1
                ? 'bg-amber-400 text-slate-950 shadow-amber-400/40'
                : playerRank === 2
                ? 'bg-slate-200 text-slate-950'
                : playerRank === 3
                ? 'bg-amber-700 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span className="text-base md:text-lg">#{playerRank}</span>
          </div>

          {/* Time & Lap */}
          <div className="hidden sm:flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-mono">เวลาแข่งขัน</span>
            <span className="text-sm font-mono font-bold text-emerald-400">{raceTimeSeconds.toFixed(1)} วิ</span>
          </div>

          {isEndurance && (
            <div className="bg-purple-950/70 border border-purple-500/40 px-2.5 py-1 rounded-lg text-purple-300 text-xs font-mono font-bold flex items-center gap-1">
              <Milestone className="w-3.5 h-3.5" />
              <span>รอบ {currentLap}/{totalLaps}</span>
            </div>
          )}

          {(isHillClimb || isOffroadDownhill) && (
            <div
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1 border ${
                currentSlope > 0
                  ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                  : currentSlope < 0
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 animate-pulse shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>
                {currentSlope > 0
                  ? `ขึ้นเขา: +${currentSlope}%`
                  : currentSlope < 0
                  ? `ลงเขาชัน: ${currentSlope}% (KERS ชาร์จไฟกลับ!)`
                  : 'ทางราบ'}
              </span>
            </div>
          )}
        </div>

        {/* Center: Distance Progress Bar */}
        <div className="flex-1 max-w-xs md:max-w-md hidden sm:flex flex-col gap-1">
          <div className="flex justify-between text-[11px] font-mono text-slate-400">
            <span>{Math.round(playerZ)} ม.</span>
            <span className="text-amber-300 font-bold">{trackName.split('(')[0]}</span>
            <span>{totalTrackLength} ม.</span>
          </div>
          <div className="h-2.5 bg-slate-950 rounded-full border border-slate-800 overflow-hidden relative">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 transition-all duration-100"
              style={{ width: `${trackProgressPct}%` }}
            />
          </div>
        </div>

        {/* Right: Speedometer & Battery */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Speedometer */}
          <div className="bg-slate-950 px-3 py-1 rounded-xl border border-cyan-500/50 flex items-center gap-1.5 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <span className="text-xl md:text-2xl font-black font-mono text-cyan-300">{currentSpeedKmh}</span>
            <span className="text-[10px] text-slate-400 font-normal">กม./ชม.</span>
          </div>

          {/* Battery State */}
          <div className="bg-slate-950 px-3 py-1 rounded-xl border border-slate-800 flex items-center gap-1.5">
            <BatteryCharging
              className={`w-4 h-4 ${batteryPct < 20 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}
            />
            <div className="flex flex-col">
              <span className="text-xs font-mono font-bold text-emerald-400">{batteryPct}%</span>
              <span className="text-[9px] font-mono text-slate-400 hidden md:inline">
                {Math.round(batteryRemainingMah)} mAh
              </span>
            </div>
          </div>

          {/* Battery Pickups Collected Counter */}
          <div className="bg-slate-950 px-2.5 py-1 rounded-xl border border-emerald-500/50 flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
            <span className="text-sm">🔋</span>
            <div className="flex flex-col">
              <span className="text-xs font-mono font-bold text-emerald-300">
                {itemsCollectedCount}/{totalPickupsAvailable}
              </span>
              <span className="text-[8px] font-mono text-emerald-400/80 leading-none">เก็บไอเทม</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2.5D Race Track View */}
      <div className="relative flex-1 w-full overflow-hidden bg-slate-950 flex flex-col justify-end">
        <div ref={container3dRef} className="w-full h-full block absolute inset-0 cursor-crosshair overflow-hidden" />

        {/* Zero-GPU-pass Boost & High-Speed Edge Vignette (ref-driven, 60 FPS safe) */}
        <div
          ref={boostVignetteRef}
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-75"
          style={{
            opacity: 0,
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(14,165,233,0.22) 82%, rgba(56,189,248,0.42) 100%)',
          }}
        />

        {/* Motor OFF Prompt Banner (Codex Spec: prevents racing with motor accidentally left OFF) */}
        {countdownDisplay === null && !isMotorAssistActive && batteryRemainingMah > 5 && !isPaused && !raceFinished && (
          <div className="absolute top-3 inset-x-0 z-30 pointer-events-none flex justify-center px-3">
            <button
              onClick={handleToggleMotor}
              className="pointer-events-auto flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/95 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-[0_0_20px_rgba(251,191,36,0.65)] border-2 border-white animate-pulse cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-slate-950" />
              <span>
                {showTouchControls
                  ? 'มอเตอร์ยังปิดอยู่! แตะที่นี่ หรือปุ่ม [⚡ มอเตอร์] เพื่อเปิดพลังไฟฟ้า'
                  : 'มอเตอร์ยังปิดอยู่! กดปุ่ม [E] เพื่อเปิดพลังมอเตอร์ไฟฟ้า'}
              </span>
            </button>
          </div>
        )}

        {/* Universal Motorsport Minimap, Status Pill & Rear-View HUD (All 4 Tracks) */}
        {!raceFinished && (() => {
          const isClosedLoop = trackId === 'flat_sprint' || trackId === 'endurance_route';
          const mapLabel =
            trackId === 'endurance_route'
              ? 'SUNWARD CIRCUIT'
              : trackId === 'flat_sprint'
              ? 'FLAT SPRINT'
              : trackId === 'hill_climb'
              ? 'HILL CLIMB'
              : 'MX DOWNHILL';
          return (
            <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5 pointer-events-auto">
              <div className="bg-slate-950/75 backdrop-blur-md border border-amber-400/50 rounded-2xl p-2 shadow-[0_0_20px_rgba(245,158,11,0.22)] flex flex-col items-center">
                <svg width="76" height="76" viewBox="0 0 76 76" className="overflow-visible">
                  {isClosedLoop ? (
                    <>
                      <circle cx="38" cy="38" r="29" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="6" />
                      <circle cx="38" cy="38" r="29" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 4" />
                      <line x1="38" y1="5" x2="38" y2="13" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                    </>
                  ) : (
                    <>
                      <circle cx="38" cy="38" r="33" fill="rgba(15,23,42,0.5)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                      <path
                        d="M 16 60 C 22 42, 54 36, 60 16"
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 16 60 C 22 42, 54 36, 60 16"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="1.8"
                        strokeDasharray="4 3"
                        strokeLinecap="round"
                      />
                      <circle cx="16" cy="60" r="3" fill="#38bdf8" />
                      <circle cx="60" cy="16" r="3" fill="#f43f5e" />
                    </>
                  )}
                  {minimapDots.map((dot) => {
                    let cx: number;
                    let cy: number;
                    if (isClosedLoop) {
                      const angle = dot.frac * Math.PI * 2 - Math.PI / 2;
                      cx = 38 + Math.cos(angle) * 29;
                      cy = 38 + Math.sin(angle) * 29;
                    } else {
                      // Cubic Bezier evaluation matching M 16 60 C 22 42, 54 36, 60 16
                      const t = dot.frac;
                      const u = 1 - t;
                      cx = u * u * u * 16 + 3 * u * u * t * 22 + 3 * u * t * t * 54 + t * t * t * 60;
                      cy = u * u * u * 60 + 3 * u * u * t * 42 + 3 * u * t * t * 36 + t * t * t * 16;
                    }
                    return (
                      <circle
                        key={dot.id}
                        cx={cx}
                        cy={cy}
                        r={dot.isPlayer ? 4.8 : 3.2}
                        fill={dot.color}
                        stroke="#ffffff"
                        strokeWidth={dot.isPlayer ? 1.5 : 0.8}
                      />
                    );
                  })}
                </svg>
                <div className="text-[9px] font-black tracking-wider text-amber-300 mt-0.5">{mapLabel}</div>
              </div>

              <button
                onClick={handleToggleRearView}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                  isRearView
                    ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                    : 'bg-slate-950/80 text-slate-200 border-slate-600 hover:border-amber-400'
                }`}
              >
                📷 {isRearView ? 'มุมมองหลัง' : 'มองหลัง [V]'}
              </button>

              {(isRearView || raceStatusPill) && (
                <div className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide bg-amber-500/90 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.55)]">
                  {isRearView
                    ? '📷 REAR VIEW'
                    : raceStatusPill === 'SURGING'
                    ? '⚡ SURGING'
                    : raceStatusPill === 'DRAFTING'
                    ? '💨 DRAFTING'
                    : '🔋 REGEN'}
                </div>
              )}
            </div>
          );
        })()}

        {/* Floating Battery Pickup Toast */}
        {pickupToast && (
          <div className="absolute top-4 right-4 z-30 pointer-events-none animate-bounce flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-900/90 border border-emerald-400/80 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.5)] backdrop-blur-md transition-all">
            <span className="text-xl">🔋</span>
            <div className="flex flex-col text-left">
              <span className="font-bold text-xs tracking-wide text-white">{pickupToast.text}</span>
              <span className="text-[10px] text-emerald-400 font-mono">ชาร์จพลังงานสำเร็จ!</span>
            </div>
          </div>
        )}

        {/* Collision Impact Toast */}
        {collisionToast && (
          <div className="absolute top-16 right-4 z-30 pointer-events-none animate-in fade-in slide-in-from-top-2 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-rose-950/90 border border-rose-500/80 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.5)] backdrop-blur-md transition-all">
            <span className="text-xl animate-bounce">💥</span>
            <div className="flex flex-col text-left">
              <span className="font-bold text-xs tracking-wide text-white">{collisionToast}</span>
              <span className="text-[10px] text-rose-400 font-mono">สูญเสียความเร็วจากการชน!</span>
            </div>
          </div>
        )}

        {/* Broadcast Race Start Traffic Light Countdown Overlay */}
        {countdownDisplay !== null && (
          <div className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center bg-slate-950/35 backdrop-blur-[2px] transition-all">
            {/* Overhead 3D-styled Traffic Light Gantry Box in UI */}
            <div className="flex items-center gap-4 px-6 py-3.5 rounded-3xl bg-slate-900/90 border-2 border-slate-700 shadow-[0_10px_35px_rgba(0,0,0,0.8)] mb-4 animate-in zoom-in-95 duration-200">
              {/* Red Light Bulb */}
              <div
                className={`w-10 h-10 rounded-full border-2 transition-all duration-150 flex items-center justify-center ${
                  countdownDisplay === 3 || countdownDisplay === 2
                    ? 'bg-rose-500 border-rose-300 shadow-[0_0_25px_#f43f5e]'
                    : 'bg-rose-950/50 border-rose-900/40 opacity-40'
                }`}
              >
                <div className="w-3 h-3 rounded-full bg-white/40" />
              </div>

              {/* Amber Light Bulb */}
              <div
                className={`w-10 h-10 rounded-full border-2 transition-all duration-150 flex items-center justify-center ${
                  countdownDisplay === 2 || countdownDisplay === 1
                    ? 'bg-amber-400 border-amber-200 shadow-[0_0_25px_#f59e0b]'
                    : 'bg-amber-950/50 border-amber-900/40 opacity-40'
                }`}
              >
                <div className="w-3 h-3 rounded-full bg-white/40" />
              </div>

              {/* Green Light Bulb */}
              <div
                className={`w-10 h-10 rounded-full border-2 transition-all duration-150 flex items-center justify-center ${
                  countdownDisplay === 'GO!'
                    ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_30px_#10b981]'
                    : 'bg-emerald-950/50 border-emerald-900/40 opacity-40'
                }`}
              >
                <div className="w-3 h-3 rounded-full bg-white/40" />
              </div>
            </div>

            {/* Huge Dynamic Countdown Counter */}
            <div className="text-center animate-in zoom-in-75 duration-150">
              <span
                className={`text-6xl md:text-8xl font-black font-mono tracking-tight drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)] ${
                  countdownDisplay === 'GO!'
                    ? 'text-emerald-400 animate-bounce'
                    : countdownDisplay === 1
                    ? 'text-amber-400'
                    : countdownDisplay === 2
                    ? 'text-amber-300'
                    : 'text-rose-500'
                }`}
              >
                {countdownDisplay}
              </span>
              <p className="text-sm md:text-base font-bold text-white/90 uppercase tracking-widest mt-2 drop-shadow-md">
                {countdownDisplay === 'GO!'
                  ? '⚡ ออกตัวเลย! ปั่นให้สุดกำลัง! ⚡'
                  : countdownDisplay === 1
                  ? 'ระวัง... เตรียมพร้อมปล่อยตัว!'
                  : countdownDisplay === 2
                  ? 'เร่งรอบมอเตอร์และวางเท้าบนบันได'
                  : 'พร้อมประจำจุดออกตัว'}
              </p>
            </div>
          </div>
        )}

        {/* Electrical & Motor Status Ribbon (Bottom Bar — Floating touch buttons sit cleanly above it) */}
        <div className="relative z-20 px-4 py-1.5 bg-slate-900/80 backdrop-blur-md border-t border-indigo-500/30 flex flex-wrap items-center justify-between gap-2 text-xs font-mono safe-bottom safe-x">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-slate-300">
              <span className="text-slate-400">แรงปั่น (Human):</span>
              <strong className="text-emerald-400">{humanPowerW} W</strong> ({pedalCadenceRpm} RPM)
            </span>

            <span className="flex items-center gap-1 text-slate-300">
              <span className="text-slate-400">มอเตอร์ (Motor):</span>
              <strong className={isMotorAssistActive && batteryRemainingMah > 5 ? 'text-cyan-400' : 'text-slate-500'}>
                {motorPowerW} W ({motorCurrentA} A @ {loadedVoltageV} V)
              </strong>
            </span>

            {isRegenActive && (
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 animate-pulse font-bold shadow-[0_0_12px_rgba(16,185,129,0.35)]">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                <span>KERS ชาร์จกลับ:</span>
                <strong className="text-emerald-300">+{regenPowerW} W (+{regenCurrentA} A)</strong>
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-400 hidden sm:inline">
            💡 กดค้างเพื่อปั่น (Pedal) + กดปุ่มไฟฟ้าช่วยปั่น (Motor) หรือกดเบรกหน่วงชาร์จไฟกลับ (KERS Regen)
          </div>
        </div>

        {/* Floating Translucent Touch Controls Overlay (Positioned cleanly above the status ribbon) */}
        {showTouchControls ? (
          <div className="absolute bottom-10 sm:bottom-11 inset-x-0 z-30 pointer-events-none safe-bottom safe-x px-3 pb-2 sm:px-5 sm:pb-3 flex items-end justify-between gap-2 touch-canvas">
            {/* Bottom-Left: Translucent Steering Pad */}
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
              <button
                onMouseDown={handleSteerLeftStart}
                onMouseUp={handleSteerLeftEnd}
                onMouseLeave={handleSteerLeftEnd}
                onTouchStart={(e) => {
                  e.preventDefault();
                  handleSteerLeftStart();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handleSteerLeftEnd();
                }}
                onTouchCancel={handleSteerLeftEnd}
                aria-label="เลี้ยวซ้าย"
                className={`${
                  viewport.isCompactLandscape ? 'w-14 h-14' : 'w-16 h-16 sm:w-18 sm:h-18'
                } rounded-full backdrop-blur-md font-black flex flex-col items-center justify-center transition active:scale-90 border-2 shadow-lg ${
                  isSteeringLeft
                    ? 'bg-cyan-400/90 text-slate-950 border-white shadow-cyan-400/50 scale-95'
                    : 'bg-slate-900/55 hover:bg-slate-800/70 text-white border-white/25'
                }`}
              >
                <ChevronLeft className="w-7 h-7" />
              </button>

              <button
                onMouseDown={handleSteerRightStart}
                onMouseUp={handleSteerRightEnd}
                onMouseLeave={handleSteerRightEnd}
                onTouchStart={(e) => {
                  e.preventDefault();
                  handleSteerRightStart();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handleSteerRightEnd();
                }}
                onTouchCancel={handleSteerRightEnd}
                aria-label="เลี้ยวขวา"
                className={`${
                  viewport.isCompactLandscape ? 'w-14 h-14' : 'w-16 h-16 sm:w-18 sm:h-18'
                } rounded-full backdrop-blur-md font-black flex flex-col items-center justify-center transition active:scale-90 border-2 shadow-lg ${
                  isSteeringRight
                    ? 'bg-cyan-400/90 text-slate-950 border-white shadow-cyan-400/50 scale-95'
                    : 'bg-slate-900/55 hover:bg-slate-800/70 text-white border-white/25'
                }`}
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </div>

            {/* Bottom-Right: Translucent Action Cluster (Brake/Regen, Motor, Sprint) */}
            <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5">
              {/* Brake / KERS Regen */}
              <button
                onMouseDown={handleBrakeStart}
                onMouseUp={handleBrakeEnd}
                onMouseLeave={handleBrakeEnd}
                onTouchStart={(e) => {
                  e.preventDefault();
                  handleBrakeStart();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handleBrakeEnd();
                }}
                onTouchCancel={handleBrakeEnd}
                aria-label="เบรก / ชาร์จไฟ Regen"
                className={`${
                  viewport.isCompactLandscape ? 'w-13 h-13' : 'w-14 h-14 sm:w-16 sm:h-16'
                } rounded-full backdrop-blur-md font-black text-[10px] flex flex-col items-center justify-center transition active:scale-90 border-2 shadow-lg ${
                  isBraking
                    ? isRegenActive
                      ? 'bg-emerald-400/90 text-slate-950 border-white shadow-emerald-400/50'
                      : 'bg-rose-500/90 text-white border-white shadow-rose-500/50'
                    : isRegenActive
                    ? 'bg-emerald-900/65 text-emerald-200 border-emerald-400/70 animate-pulse'
                    : 'bg-slate-900/55 text-rose-200 border-rose-400/40'
                }`}
              >
                <span className="text-base leading-none">{isRegenActive ? '⚡' : '🛑'}</span>
                <span className="mt-0.5 leading-none">{isRegenActive ? 'REGEN' : 'เบรก'}</span>
              </button>

              {/* Motor Assist Toggle */}
              <button
                onClick={handleToggleMotor}
                disabled={batteryRemainingMah <= 5}
                aria-label="เปิด/ปิดมอเตอร์ไฟฟ้า"
                className={`${
                  viewport.isCompactLandscape ? 'w-14 h-14' : 'w-16 h-16 sm:w-17 sm:h-17'
                } rounded-full backdrop-blur-md font-black text-[10px] flex flex-col items-center justify-center transition active:scale-90 border-2 shadow-lg cursor-pointer ${
                  isMotorAssistActive
                    ? 'bg-cyan-400/90 text-slate-950 border-white ring-2 ring-cyan-300/60 shadow-cyan-400/50'
                    : batteryRemainingMah > 5
                    ? 'bg-teal-600/70 hover:bg-teal-500/80 text-white border-cyan-300/50'
                    : 'bg-slate-900/50 text-slate-500 border-slate-700/60 cursor-not-allowed'
                }`}
              >
                <Zap className="w-5 h-5 fill-current" />
                <span className="leading-none mt-0.5">{isMotorAssistActive ? 'ON' : 'มอเตอร์'}</span>
              </button>

              {/* Hold to Pedal / Sprint (Primary Thumb Button) */}
              <button
                onMouseDown={handlePedalStart}
                onMouseUp={handlePedalEnd}
                onMouseLeave={handlePedalEnd}
                onTouchStart={(e) => {
                  e.preventDefault();
                  handlePedalStart();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handlePedalEnd();
                }}
                onTouchCancel={handlePedalEnd}
                onClick={() => {
                  handlePedalStart();
                  setTimeout(handlePedalEnd, 400);
                }}
                aria-label="กดค้างปั่นสปรินต์"
                className={`${
                  viewport.isCompactLandscape ? 'w-16 h-16' : 'w-18 h-18 sm:w-20 sm:h-20'
                } rounded-full backdrop-blur-md font-black text-[10px] flex flex-col items-center justify-center transition active:scale-90 border-2 shadow-xl cursor-pointer ${
                  isPedaling
                    ? 'bg-amber-400/95 text-slate-950 border-white ring-4 ring-amber-300/60 shadow-amber-400/60 scale-95'
                    : 'bg-gradient-to-br from-amber-500/85 to-orange-500/85 text-slate-950 border-amber-200/70 shadow-amber-500/40'
                }`}
              >
                <span className="text-xl leading-none">🚴‍♂️</span>
                <span className="mt-0.5 leading-none">{isPedaling ? 'BOOST!' : 'สปรินต์'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Desktop Clean Keyboard Hint Pill (Auto-detected Desktop Mode) */
          <div className="absolute bottom-11 inset-x-0 z-30 pointer-events-none flex justify-center px-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-[11px] text-slate-200 shadow-lg">
              <span className="text-emerald-300 font-bold">🖥 โหมดคอมพิวเตอร์</span>
              <span className="opacity-40">|</span>
              <span className={isPedaling ? 'text-amber-300 font-bold' : ''}>W / ▲ เดินหน้า</span>
              <span className="opacity-40">•</span>
              <span className={isSprinting ? 'text-amber-300 font-bold' : ''}>Space สปรินต์</span>
              <span className="opacity-40">•</span>
              <span className={isMotorAssistActive ? 'text-cyan-300 font-bold' : 'text-amber-300 font-bold'}>
                E มอเตอร์ ({isMotorAssistActive ? 'ON' : 'OFF'})
              </span>
              <span className="opacity-40">•</span>
              <span>A D / ◀ ▶ เลี้ยว</span>
              <span className="opacity-40">•</span>
              <span className={isBraking ? 'text-rose-300 font-bold' : ''}>S / ▼ เบรก(KERS)</span>
              <button
                onClick={() => setForceTouchOverlay(true)}
                className="ml-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-cyan-300 font-bold transition cursor-pointer"
              >
                ปุ่มทัช
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pause Menu Modal */}
      {isPaused && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border-2 border-indigo-500/40 rounded-3xl max-w-sm w-full p-6 shadow-2xl flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-400">
              <Pause className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-xl font-black text-white">หยุดการแข่งขันชั่วคราว (PAUSED)</h2>
              <p className="text-xs text-slate-300 mt-1">
                สนาม: {trackName} | อันดับปัจจุบัน: #{playerRank}
              </p>
            </div>

            <div className="w-full flex flex-col gap-2 pt-2">
              <button
                onClick={() => {
                  simRef.current.isPaused = false;
                  setIsPaused(false);
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>เล่นการแข่งขันต่อ (Resume)</span>
              </button>

              <button
                onClick={handleRestartRace}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4 text-cyan-400" />
                <span>เริ่มแข่งใหม่ตั้งแต่ต้น (Restart)</span>
              </button>

              <button
                onClick={() => goToScene('race_prep')}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-slate-700 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>กลับจุดปล่อยตัว (Back to Prep)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Race Finished Overlay Modal */}
      {raceFinished && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-gradient-to-b from-slate-900 to-indigo-950 border-2 border-emerald-400 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl text-center flex flex-col items-center gap-5">
            <div
              className={`w-20 h-20 rounded-3xl flex items-center justify-center shadow-xl border-2 ${
                playerRank === 1
                  ? 'bg-amber-500/20 border-amber-400 text-amber-400 shadow-amber-500/30'
                  : playerRank === 2
                  ? 'bg-slate-300/20 border-slate-300 text-slate-300'
                  : 'bg-amber-700/20 border-amber-600 text-amber-600'
              }`}
            >
              <Trophy className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-black uppercase tracking-wider text-amber-400 bg-amber-500/20 px-3 py-1 rounded-full">
                🏁 เข้าเส้นชัยอย่างเป็นทางการ!
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-white mt-2">
                คุณเข้าเส้นชัยเป็นอันดับที่ #{playerRank}!
              </h2>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                เวลาเข้าเส้นชัย: <strong>{(playerFinishTime || raceTimeSeconds).toFixed(1)} วินาที</strong> | ความเร็วสูงสุด:{' '}
                <strong>{topSpeedKmhRecorded} กม./ชม.</strong>
              </p>
            </div>

            {/* Quick Stat Highlights */}
            <div className="grid grid-cols-4 gap-2 w-full text-xs font-mono">
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                <span className="text-[9px] text-slate-400 block font-sans">พลังงานที่ใช้</span>
                <span className="text-amber-400 font-bold text-xs">
                  {Math.round(totalCapacityMah - batteryRemainingMah)} mAh
                </span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                <span className="text-[9px] text-slate-400 block font-sans">ความเร็วเฉลี่ย</span>
                <span className="text-cyan-400 font-bold text-xs">
                  {Math.round((totalTrackLength / (playerFinishTime || raceTimeSeconds)) * 3.6)} กม./ชม.
                </span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-emerald-500/40">
                <span className="text-[9px] text-slate-400 block font-sans">ไอเทมแบต</span>
                <span className="text-emerald-300 font-bold text-xs">
                  {itemsCollectedCount}/{totalPickupsAvailable}
                </span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                <span className="text-[9px] text-slate-400 block font-sans">ดาวรางวัล</span>
                <span className="text-emerald-400 font-bold text-xs">
                  {playerRank === 1 ? '⭐⭐⭐' : playerRank === 2 ? '⭐⭐' : '⭐'}
                </span>
              </div>
            </div>

            <button
              onClick={handleProceedToResults}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition"
            >
              <span>ดูสรุปผลการแข่งขันและตารางอันดับ</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Stalled on Hill / Depleted Battery Modal */}
      {isStalledOnHill && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-gradient-to-b from-slate-900 to-rose-950 border-2 border-rose-500 rounded-3xl max-w-md w-full p-6 shadow-2xl text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-400 bg-rose-500/20 px-3 py-1 rounded-full">
                ⚠️ การแข่งขันสิ้นสุด: รถติดค้างบนเนิน (STALLED ON HILL)
              </span>
              <h2 className="text-xl md:text-2xl font-black text-white mt-2">
                {hasBatteryExhausted ? 'แบตเตอรี่หมดกลางทาง!' : 'แรงดันตกพิกัด แรงบิดไม่พอ!'}
              </h2>
              <p className="text-xs text-rose-200 mt-2 leading-relaxed">
                {hasBatteryExhausted
                  ? `พลังงานแบตเตอรี่หมดลงที่ระยะ ${Math.round(playerZ)} เมตร บนเนินชัน ${currentSlope}% แรงปั่นคนอย่างเดียว (~60N) ไม่สามารถต้านทานแรงโน้มถ่วง F = mg*sin(θ) (~120N) ได้!`
                  : `แรงดันแบตเตอรี่ ${nominalPackV}V ต่ำกว่าพิกัดมอเตอร์ ${chosenMotorVoltage}V ทำให้สูญเสียกำลังขับและติดค้างบนเนินชัน`}
              </p>
            </div>

            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-[11px] text-left w-full space-y-1.5 text-slate-300">
              <span className="font-bold text-amber-300 block">💡 บทเรียนทางวิศวกรรมไฟฟ้า:</span>
              <p className="text-[10px] leading-relaxed">
                ภายใต้โควตา 8 ก้อน หากเลือกมอเตอร์กำลังสูง 24V (800W) แต่ต่อแบบ 8S 1P ความจุจะเหลือเพียง 2,000 mAh หากไม่ปล่อยไหลลงเขา (Coasting) แบตเตอรี่จะหมดก่อนถึงยอดเขา!
              </p>
            </div>

            <button
              onClick={handleProceedToResults}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-slate-950 font-black text-xs md:text-sm shadow-xl active:scale-95 transition flex items-center justify-center gap-2"
            >
              <span>ดูผลวิเคราะห์และสะท้อนคิด (Reflection)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Single-source-of-truth per-track AI bot specs & physics configurations.
 * Driven through the EXACT SAME `stepEbikePhysics()` solver as the player (Codex Lead Architecture):
 * - Bots use real motor/battery combinations (`6V Eco`, `12V Sport`, `24V Monster`)
 * - Reaction delays (`0.35s / 0.55s / 0.75s`) and throttle efficiencies (`0.78–0.88`)
 *   ensure players who pick a track-appropriate battery + enable Motor (`KeyE`) WIN #1,
 *   while mismatched setups (e.g., 6V on +16% hill, or 24V 8S1P draining out on 1,200m endurance) lose!
 */

import type { GlbCharacterId } from '../components/character/emberStanding';
import type { MotorVoltageRating } from '../types/game';

export interface TrackBotProfile {
  readonly glbId: GlbCharacterId;
  readonly name: string;
  readonly preview: string;
  readonly bikeColor: string;
  readonly tierLabelTh: string;
  readonly batterySpecLabel: string;
  readonly motorRatingLabel: string;
  readonly topSpeedKmh: number;
  // Unified Newtonian physics parameters for `stepEbikePhysics`
  readonly motorRatedVoltage: MotorVoltageRating;
  readonly nominalPackV: number;
  readonly totalCapacityMah: number;
  readonly internalResistanceOhm: number;
  readonly reactionDelaySec: number;
  readonly throttle: number;
  readonly useSprint: boolean;
}

const CHARACTER_META: Record<
  GlbCharacterId,
  { name: string; preview: string; bikeColor: string }
> = {
  kwanjai: {
    name: 'น้องขวัญใจ (Kwanjai)',
    preview: '/models/kwanjai-preview.png',
    bikeColor: '#38bdf8',
  },
  bigbo: {
    name: 'บิ๊กโบ (Bigbo)',
    preview: '/models/bigbo-preview.png',
    bikeColor: '#ef4444',
  },
  alis: {
    name: 'อลิส (Alis)',
    preview: '/models/alis-preview.png',
    bikeColor: '#f472b6',
  },
  ember: {
    name: 'เอ็มเบอร์ (Ember)',
    preview: '/models/ember-preview.png',
    bikeColor: '#f97316',
  },
};

type TierSpec = Omit<TrackBotProfile, 'glbId' | 'name' | 'preview' | 'bikeColor'>;

const TRACK_TIER_SPECS: Record<string, [TierSpec, TierSpec, TierSpec]> = {
  flat_sprint: [
    {
      tierLabelTh: 'Pro Rival',
      batterySpecLabel: '24.0V 2000mAh (8S 1P)',
      motorRatingLabel: '24V 800W Monster',
      topSpeedKmh: 42.0,
      motorRatedVoltage: 24,
      nominalPackV: 24.0,
      totalCapacityMah: 2000,
      internalResistanceOhm: 0.35,
      reactionDelaySec: 0.50,
      throttle: 0.73,
      useSprint: false,
    },
    {
      tierLabelTh: 'Sport Rival',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 38.5,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.55,
      throttle: 0.84,
      useSprint: false,
    },
    {
      // 6V Eco rocket launch off the line (demonstrates small-motor low inertia!)
      tierLabelTh: 'Quick-Start Eco',
      batterySpecLabel: '6.0V 8000mAh (2S 4P)',
      motorRatingLabel: '6V 200W Eco (ออกตัวไว)',
      topSpeedKmh: 34.0,
      motorRatedVoltage: 6,
      nominalPackV: 6.0,
      totalCapacityMah: 8000,
      internalResistanceOhm: 0.08,
      reactionDelaySec: 0.20,
      throttle: 0.95,
      useSprint: true,
    },
  ],

  hill_climb: [
    {
      tierLabelTh: 'Pro Climber',
      batterySpecLabel: '24.0V 2000mAh (8S 1P)',
      motorRatingLabel: '24V 800W Monster',
      topSpeedKmh: 34.0,
      motorRatedVoltage: 24,
      nominalPackV: 24.0,
      totalCapacityMah: 2000,
      internalResistanceOhm: 0.35,
      reactionDelaySec: 0.45,
      throttle: 0.80,
      useSprint: false,
    },
    {
      tierLabelTh: 'Sport Climber',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 30.0,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.55,
      throttle: 0.88,
      useSprint: false,
    },
    {
      tierLabelTh: 'Rookie Climber',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 28.0,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.75,
      throttle: 0.76,
      useSprint: false,
    },
  ],

  endurance_route: [
    {
      tierLabelTh: 'Endurance Pro',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 39.0,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.55,
      throttle: 0.84,
      useSprint: true,
    },
    {
      tierLabelTh: 'Eco Marathon',
      batterySpecLabel: '6.0V 8000mAh (2S 4P)',
      motorRatingLabel: '6V 200W Eco',
      topSpeedKmh: 35.0,
      motorRatedVoltage: 6,
      nominalPackV: 6.0,
      totalCapacityMah: 8000,
      internalResistanceOhm: 0.08,
      reactionDelaySec: 0.35,
      throttle: 0.96,
      useSprint: true,
    },
    {
      // Over-aggressive 24V 8S1P sprinter who drains battery before finish!
      tierLabelTh: 'Hot-Head Sprinter',
      batterySpecLabel: '24.0V 2000mAh (8S 1P)',
      motorRatingLabel: '24V 800W (ระวังแบตหมด!)',
      topSpeedKmh: 44.0,
      motorRatedVoltage: 24,
      nominalPackV: 24.0,
      totalCapacityMah: 2000,
      internalResistanceOhm: 0.35,
      reactionDelaySec: 0.50,
      throttle: 0.94,
      useSprint: false,
    },
  ],

  offroad_downhill: [
    {
      tierLabelTh: 'Trail Pro',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 41.0,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.45,
      throttle: 0.82,
      useSprint: false,
    },
    {
      tierLabelTh: 'Trail Sport',
      batterySpecLabel: '12.0V 4000mAh (4S 2P)',
      motorRatingLabel: '12V 450W Sport',
      topSpeedKmh: 39.0,
      motorRatedVoltage: 12,
      nominalPackV: 12.0,
      totalCapacityMah: 4000,
      internalResistanceOhm: 0.15,
      reactionDelaySec: 0.65,
      throttle: 0.76,
      useSprint: false,
    },
    {
      tierLabelTh: 'Agile Eco',
      batterySpecLabel: '6.0V 8000mAh (2S 4P)',
      motorRatingLabel: '6V 200W Eco',
      topSpeedKmh: 36.5,
      motorRatedVoltage: 6,
      nominalPackV: 6.0,
      totalCapacityMah: 8000,
      internalResistanceOhm: 0.08,
      reactionDelaySec: 0.35,
      throttle: 0.90,
      useSprint: false,
    },
  ],
};

const ALL_GLB_IDS: readonly GlbCharacterId[] = ['kwanjai', 'bigbo', 'alis', 'ember'];

export function getTrackBotProfiles(
  trackId: string,
  playerGlb: GlbCharacterId
): TrackBotProfile[] {
  const tiers = TRACK_TIER_SPECS[trackId] ?? TRACK_TIER_SPECS.flat_sprint;
  const botIds = ALL_GLB_IDS.filter((id) => id !== playerGlb);
  return botIds.map((glbId, idx) => ({
    glbId,
    ...CHARACTER_META[glbId],
    ...tiers[idx],
  }));
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Single-source-of-truth per-track AI bot specs & physics profiles.
 * Calibrated directly against RacingScreen.tsx player physics:
 * - Player 24V + Motor + Sprint ≈ 1,040W (cruises to #1)
 * - Player 24V + Motor (no sprint) ≈ 910W (wins #1 cleanly)
 * - Player 12V + Motor + Sprint ≈ 650–700W (podium fight #2–#3, upgrades to 24V for #1)
 * - Player Wrong Battery / Undervoltage / Dead Battery ≈ 115–300W (loses #4 -> learns why!)
 */

import type { GlbCharacterId } from '../components/character/emberStanding';

export interface TrackBotProfile {
  readonly glbId: GlbCharacterId;
  readonly name: string;
  readonly preview: string;
  readonly bikeColor: string;
  readonly tierLabelTh: string;
  readonly batterySpecLabel: string;
  readonly motorRatingLabel: string;
  readonly topSpeedKmh: number;
  readonly flatWatts: number;
  readonly climbWatts: number;
  readonly flatCapN: number;
  readonly climbCapN: number;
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

interface TierSpec {
  tierLabelTh: string;
  batterySpecLabel: string;
  motorRatingLabel: string;
  topSpeedKmh: number;
  flatWatts: number;
  climbWatts: number;
  flatCapN: number;
  climbCapN: number;
}

const TRACK_TIER_SPECS: Record<string, [TierSpec, TierSpec, TierSpec]> = {
  flat_sprint: [
    {
      tierLabelTh: 'Pro Rival',
      batterySpecLabel: '24.0V 2000mAh (2S1P Sprint)',
      motorRatingLabel: '24V 650W',
      topSpeedKmh: 35.5,
      flatWatts: 760,
      climbWatts: 760,
      flatCapN: 130,
      climbCapN: 156,
    },
    {
      tierLabelTh: 'Sport Rival',
      batterySpecLabel: '12.0V 4000mAh (Sport)',
      motorRatingLabel: '12V 500W',
      topSpeedKmh: 33.5,
      flatWatts: 700,
      climbWatts: 700,
      flatCapN: 122,
      climbCapN: 146,
    },
    {
      tierLabelTh: 'Rookie Rival',
      batterySpecLabel: '12.0V 2000mAh (Light)',
      motorRatingLabel: '12V 400W',
      topSpeedKmh: 31.5,
      flatWatts: 640,
      climbWatts: 640,
      flatCapN: 114,
      climbCapN: 136,
    },
  ],
  hill_climb: [
    {
      tierLabelTh: 'Pro Rival',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 650W High-Torque',
      topSpeedKmh: 28.5,
      flatWatts: 680,
      climbWatts: 860,
      flatCapN: 124,
      climbCapN: 168,
    },
    {
      tierLabelTh: 'Sport Rival',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 600W',
      topSpeedKmh: 27.0,
      flatWatts: 630,
      climbWatts: 800,
      flatCapN: 116,
      climbCapN: 156,
    },
    {
      tierLabelTh: 'Rookie Rival',
      batterySpecLabel: '12.0V 4000mAh (Sport)',
      motorRatingLabel: '12V 450W',
      topSpeedKmh: 25.5,
      flatWatts: 580,
      climbWatts: 740,
      flatCapN: 108,
      climbCapN: 146,
    },
  ],
  endurance_route: [
    {
      tierLabelTh: 'Pro Rival',
      batterySpecLabel: '24.0V 6000mAh (Endurance)',
      motorRatingLabel: '24V 600W Eco-Pro',
      topSpeedKmh: 33.0,
      flatWatts: 730,
      climbWatts: 730,
      flatCapN: 126,
      climbCapN: 154,
    },
    {
      tierLabelTh: 'Sport Rival',
      batterySpecLabel: '12.0V 6000mAh (Long-Range)',
      motorRatingLabel: '12V 500W Eco',
      topSpeedKmh: 31.5,
      flatWatts: 680,
      climbWatts: 680,
      flatCapN: 118,
      climbCapN: 144,
    },
    {
      tierLabelTh: 'Rookie Rival',
      batterySpecLabel: '12.0V 4000mAh (Touring)',
      motorRatingLabel: '12V 400W',
      topSpeedKmh: 29.5,
      flatWatts: 620,
      climbWatts: 620,
      flatCapN: 110,
      climbCapN: 136,
    },
  ],
  offroad_downhill: [
    {
      tierLabelTh: 'Pro Rival',
      batterySpecLabel: '24.0V 3000mAh (KERS Trail)',
      motorRatingLabel: '24V 650W Trail',
      topSpeedKmh: 34.0,
      flatWatts: 660,
      climbWatts: 840,
      flatCapN: 122,
      climbCapN: 162,
    },
    {
      tierLabelTh: 'Sport Rival',
      batterySpecLabel: '12.0V 4000mAh (KERS)',
      motorRatingLabel: '12V 500W Trail',
      topSpeedKmh: 32.5,
      flatWatts: 615,
      climbWatts: 780,
      flatCapN: 114,
      climbCapN: 152,
    },
    {
      tierLabelTh: 'Rookie Rival',
      batterySpecLabel: '12.0V 4000mAh (KERS)',
      motorRatingLabel: '12V 450W Trail',
      topSpeedKmh: 30.5,
      flatWatts: 570,
      climbWatts: 720,
      flatCapN: 106,
      climbCapN: 142,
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

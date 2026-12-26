/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Single-source-of-truth per-track AI bot specs & physics profiles.
 * Calibrated by DeepSeek V4 Pro & audited by ChatGPT/Codex (gpt-6.3-astra)
 * so RacePrepScreen display and RacingScreen physics are 100% synchronized.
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
      tierLabelTh: 'Elite ~102%',
      batterySpecLabel: '24.0V 2000mAh (2S1P Sprint)',
      motorRatingLabel: '24V 750W',
      topSpeedKmh: 42.5,
      flatWatts: 1080,
      climbWatts: 1080,
      flatCapN: 175,
      climbCapN: 210,
    },
    {
      tierLabelTh: 'Strong ~98%',
      batterySpecLabel: '24.0V 2000mAh (2S1P Sprint)',
      motorRatingLabel: '24V 700W',
      topSpeedKmh: 41.0,
      flatWatts: 1020,
      climbWatts: 1020,
      flatCapN: 165,
      climbCapN: 200,
    },
    {
      tierLabelTh: 'Solid ~94%',
      batterySpecLabel: '12.0V 4000mAh (Sport)',
      motorRatingLabel: '12V 550W',
      topSpeedKmh: 38.5,
      flatWatts: 960,
      climbWatts: 960,
      flatCapN: 155,
      climbCapN: 190,
    },
  ],
  hill_climb: [
    {
      tierLabelTh: 'Elite ~102%',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 750W High-Torque',
      topSpeedKmh: 34.0,
      flatWatts: 920,
      climbWatts: 1220,
      flatCapN: 162,
      climbCapN: 230,
    },
    {
      tierLabelTh: 'Strong ~98%',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 700W High-Torque',
      topSpeedKmh: 32.5,
      flatWatts: 880,
      climbWatts: 1160,
      flatCapN: 156,
      climbCapN: 218,
    },
    {
      tierLabelTh: 'Solid ~94%',
      batterySpecLabel: '24.0V 2000mAh (2S1P)',
      motorRatingLabel: '24V 650W',
      topSpeedKmh: 30.5,
      flatWatts: 840,
      climbWatts: 1090,
      flatCapN: 148,
      climbCapN: 205,
    },
  ],
  endurance_route: [
    {
      tierLabelTh: 'Elite ~102%',
      batterySpecLabel: '24.0V 6000mAh (Endurance)',
      motorRatingLabel: '24V 700W Eco-Pro',
      topSpeedKmh: 38.0,
      flatWatts: 1040,
      climbWatts: 1040,
      flatCapN: 168,
      climbCapN: 208,
    },
    {
      tierLabelTh: 'Strong ~98%',
      batterySpecLabel: '24.0V 6000mAh (Endurance)',
      motorRatingLabel: '24V 650W Eco-Pro',
      topSpeedKmh: 36.5,
      flatWatts: 990,
      climbWatts: 990,
      flatCapN: 160,
      climbCapN: 198,
    },
    {
      tierLabelTh: 'Solid ~94%',
      batterySpecLabel: '12.0V 6000mAh (Long-Range)',
      motorRatingLabel: '12V 500W',
      topSpeedKmh: 34.5,
      flatWatts: 940,
      climbWatts: 940,
      flatCapN: 152,
      climbCapN: 188,
    },
  ],
  offroad_downhill: [
    {
      tierLabelTh: 'Elite ~102%',
      batterySpecLabel: '24.0V 3000mAh (KERS Trail)',
      motorRatingLabel: '24V 750W Trail',
      topSpeedKmh: 40.0,
      flatWatts: 900,
      climbWatts: 1180,
      flatCapN: 160,
      climbCapN: 222,
    },
    {
      tierLabelTh: 'Strong ~98%',
      batterySpecLabel: '24.0V 3000mAh (KERS Trail)',
      motorRatingLabel: '24V 700W Trail',
      topSpeedKmh: 38.5,
      flatWatts: 865,
      climbWatts: 1120,
      flatCapN: 154,
      climbCapN: 212,
    },
    {
      tierLabelTh: 'Solid ~94%',
      batterySpecLabel: '12.0V 4000mAh (KERS)',
      motorRatingLabel: '12V 550W Trail',
      topSpeedKmh: 36.0,
      flatWatts: 820,
      climbWatts: 1050,
      flatCapN: 146,
      climbCapN: 200,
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

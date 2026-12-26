/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Single-source-of-truth per-track AI bot specs & physics profiles.
 * Balanced for fun, winnable pedagogical racing:
 * - Elite (~93%): exciting photo-finish win when player picks the right battery + sprints
 * - Strong (~88%): competitive mid-pack rival
 * - Solid (~83%): still beats a player who picks the WRONG battery for the track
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
      tierLabelTh: 'Elite ~93%',
      batterySpecLabel: '24.0V 2000mAh (2S1P Sprint)',
      motorRatingLabel: '24V 750W',
      topSpeedKmh: 38.5,
      flatWatts: 940,
      climbWatts: 940,
      flatCapN: 154,
      climbCapN: 184,
    },
    {
      tierLabelTh: 'Strong ~88%',
      batterySpecLabel: '24.0V 2000mAh (2S1P Sprint)',
      motorRatingLabel: '24V 700W',
      topSpeedKmh: 36.8,
      flatWatts: 880,
      climbWatts: 880,
      flatCapN: 144,
      climbCapN: 174,
    },
    {
      tierLabelTh: 'Solid ~83%',
      batterySpecLabel: '12.0V 4000mAh (Sport)',
      motorRatingLabel: '12V 550W',
      topSpeedKmh: 34.5,
      flatWatts: 820,
      climbWatts: 820,
      flatCapN: 134,
      climbCapN: 164,
    },
  ],
  hill_climb: [
    {
      tierLabelTh: 'Elite ~93%',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 750W High-Torque',
      topSpeedKmh: 31.0,
      flatWatts: 810,
      climbWatts: 1060,
      flatCapN: 142,
      climbCapN: 200,
    },
    {
      tierLabelTh: 'Strong ~88%',
      batterySpecLabel: '24.0V 4000mAh (2S2P Climb)',
      motorRatingLabel: '24V 700W High-Torque',
      topSpeedKmh: 29.5,
      flatWatts: 765,
      climbWatts: 995,
      flatCapN: 135,
      climbCapN: 188,
    },
    {
      tierLabelTh: 'Solid ~83%',
      batterySpecLabel: '24.0V 2000mAh (2S1P)',
      motorRatingLabel: '24V 650W',
      topSpeedKmh: 27.8,
      flatWatts: 720,
      climbWatts: 930,
      flatCapN: 128,
      climbCapN: 176,
    },
  ],
  endurance_route: [
    {
      tierLabelTh: 'Elite ~93%',
      batterySpecLabel: '24.0V 6000mAh (Endurance)',
      motorRatingLabel: '24V 700W Eco-Pro',
      topSpeedKmh: 35.0,
      flatWatts: 905,
      climbWatts: 905,
      flatCapN: 148,
      climbCapN: 182,
    },
    {
      tierLabelTh: 'Strong ~88%',
      batterySpecLabel: '24.0V 6000mAh (Endurance)',
      motorRatingLabel: '24V 650W Eco-Pro',
      topSpeedKmh: 33.5,
      flatWatts: 855,
      climbWatts: 855,
      flatCapN: 140,
      climbCapN: 172,
    },
    {
      tierLabelTh: 'Solid ~83%',
      batterySpecLabel: '12.0V 6000mAh (Long-Range)',
      motorRatingLabel: '12V 500W',
      topSpeedKmh: 31.5,
      flatWatts: 800,
      climbWatts: 800,
      flatCapN: 132,
      climbCapN: 162,
    },
  ],
  offroad_downhill: [
    {
      tierLabelTh: 'Elite ~93%',
      batterySpecLabel: '24.0V 3000mAh (KERS Trail)',
      motorRatingLabel: '24V 750W Trail',
      topSpeedKmh: 36.5,
      flatWatts: 790,
      climbWatts: 1030,
      flatCapN: 140,
      climbCapN: 194,
    },
    {
      tierLabelTh: 'Strong ~88%',
      batterySpecLabel: '24.0V 3000mAh (KERS Trail)',
      motorRatingLabel: '24V 700W Trail',
      topSpeedKmh: 35.0,
      flatWatts: 750,
      climbWatts: 970,
      flatCapN: 134,
      climbCapN: 184,
    },
    {
      tierLabelTh: 'Solid ~83%',
      batterySpecLabel: '12.0V 4000mAh (KERS)',
      motorRatingLabel: '12V 550W Trail',
      topSpeedKmh: 33.0,
      flatWatts: 705,
      climbWatts: 905,
      flatCapN: 126,
      climbCapN: 172,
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

import type { BotTransformMode } from './customization';
import type { PartId } from './engine';

export type PartSoundFamily =
  | 'mechanical_actuator'
  | 'propulsion_actuator'
  | 'electronic_logic';

export type PartPlacementSoundId =
  | 'axle_clank_spin'
  | 'heavy_iron_clank'
  | 'pneumatic_jet_lock'
  | 'turbine_spool_ignite'
  | 'optical_capacitor_hum'
  | 'electromagnetic_coil_hum';

export interface PartPlacementSoundProfile {
  part: PartId;
  soundId: PartPlacementSoundId;
  family: PartSoundFamily;
  label: string;
  /** Primary oscillator base frequency (Hz) for distinctive tonal identity */
  baseFreqHz: number;
  /** Secondary harmonic/sweep target frequency (Hz) */
  accentFreqHz: number;
  /** Delay (ms) before playing the part-specific installation follow-up foley */
  followUpDelayMs: number;
  /** Acoustic descriptor tags for testability & UI/telemetry consistency */
  characteristics: readonly string[];
}

export const PART_PLACEMENT_SOUND_PROFILES: Record<PartId, PartPlacementSoundProfile> = {
  wheels: {
    part: 'wheels',
    soundId: 'axle_clank_spin',
    family: 'mechanical_actuator',
    label: 'Axle Clank & Bearing Spin',
    baseFreqHz: 215,
    accentFreqHz: 540,
    followUpDelayMs: 90,
    characteristics: ['mechanical_clank', 'bearing_whirr', 'rubber_thump']
  },
  treads: {
    part: 'treads',
    soundId: 'heavy_iron_clank',
    family: 'mechanical_actuator',
    label: 'Heavy Track Iron Clank',
    baseFreqHz: 118,
    accentFreqHz: 265,
    followUpDelayMs: 105,
    characteristics: ['heavy_iron_clank', 'hydraulic_ratchet', 'weighted_thud']
  },
  thrusters: {
    part: 'thrusters',
    soundId: 'pneumatic_jet_lock',
    family: 'propulsion_actuator',
    label: 'Pneumatic Valve & Nozzle Latch',
    baseFreqHz: 310,
    accentFreqHz: 680,
    followUpDelayMs: 115,
    characteristics: ['pneumatic_hiss', 'metallic_latch', 'propellant_prime']
  },
  booster: {
    part: 'booster',
    soundId: 'turbine_spool_ignite',
    family: 'propulsion_actuator',
    label: 'Turbo Spool & Afterburner Lock',
    baseFreqHz: 420,
    accentFreqHz: 1140,
    followUpDelayMs: 120,
    characteristics: ['turbine_spool', 'wing_latch', 'plasma_whoosh']
  },
  laser: {
    part: 'laser',
    soundId: 'optical_capacitor_hum',
    family: 'electronic_logic',
    label: 'Optical Capacitor Hum & Focus Chime',
    baseFreqHz: 528,
    accentFreqHz: 1056,
    followUpDelayMs: 110,
    characteristics: ['electronic_hum', 'optical_chime', 'logic_lock']
  },
  magnet: {
    part: 'magnet',
    soundId: 'electromagnetic_coil_hum',
    family: 'electronic_logic',
    label: 'Electromagnetic Coil Resonance',
    baseFreqHz: 164,
    accentFreqHz: 492,
    followUpDelayMs: 115,
    characteristics: ['electronic_hum', 'inductive_shimmer', 'magnetic_thump']
  }
};

export function getPartPlacementSoundProfile(part: PartId): PartPlacementSoundProfile {
  return PART_PLACEMENT_SOUND_PROFILES[part];
}

/** Shared duration matching `MODE_TRANSITION_DURATION` in `robotRig.ts` (0.62s) for exact audio-visual sync */
export const BOT_MODE_TRANSITION_DURATION_MS = 620;
export const BOT_MODE_TRANSITION_DURATION_SEC = BOT_MODE_TRANSITION_DURATION_MS / 1000;

export type BotTransformTransitionKey =
  | 'drive_to_flight'
  | 'flight_to_work'
  | 'work_to_drive'
  | 'flight_to_drive'
  | 'drive_to_work'
  | 'work_to_flight'
  | 'to_drive'
  | 'to_flight'
  | 'to_work'
  | 'to_standard';

export interface BotTransformSoundProfile {
  key: BotTransformTransitionKey;
  fromMode: BotTransformMode | null;
  toMode: BotTransformMode;
  soundId: string;
  label: string;
  /** Total choreographed sound envelope duration (ms), aligned to 3D mode morph duration */
  durationMs: number;
  /** Cue offsets (ms) aligned to crouch/retract -> mid-morph spin -> final lock-in */
  stageOffsetsMs: readonly [number, number, number];
  /** Primary onset frequency (Hz) */
  baseFreqHz: number;
  /** Mid-morph sweep frequency (Hz) */
  midFreqHz: number;
  /** Lock-in harmonic frequency (Hz) */
  accentFreqHz: number;
  characteristics: readonly string[];
}

export const BOT_TRANSFORM_SOUND_PROFILES: Record<
  BotTransformTransitionKey,
  BotTransformSoundProfile
> = {
  drive_to_flight: {
    key: 'drive_to_flight',
    fromMode: 'drive',
    toMode: 'flight',
    soundId: 'transform_drive_to_flight',
    label: 'Wheel Tuck & Aero Wing Ignition',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 140, 350],
    baseFreqHz: 240,
    midFreqHz: 560,
    accentFreqHz: 1180,
    characteristics: ['wheel_retract', 'wing_unfold_latch', 'turbine_spool', 'plasma_wing_ignition']
  },
  flight_to_work: {
    key: 'flight_to_work',
    fromMode: 'flight',
    toMode: 'work',
    soundId: 'transform_flight_to_work',
    label: 'Thruster Cut & Precision Clamp Lock',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 165, 385],
    baseFreqHz: 780,
    midFreqHz: 340,
    accentFreqHz: 988,
    characteristics: ['thruster_powerdown', 'wing_stow', 'stabilizer_thud', 'clamp_lock_chime']
  },
  work_to_drive: {
    key: 'work_to_drive',
    fromMode: 'work',
    toMode: 'drive',
    soundId: 'transform_work_to_drive',
    label: 'Clamp Stow & Rover Axle Drop',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 175, 360],
    baseFreqHz: 520,
    midFreqHz: 165,
    accentFreqHz: 587.33,
    characteristics: ['clamp_retract', 'suspension_drop', 'axle_ratchet', 'drivetrain_prime']
  },
  flight_to_drive: {
    key: 'flight_to_drive',
    fromMode: 'flight',
    toMode: 'drive',
    soundId: 'transform_flight_to_drive',
    label: 'Wing Fold & Rover Touchdown',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 170, 365],
    baseFreqHz: 720,
    midFreqHz: 196,
    accentFreqHz: 523.25,
    characteristics: ['wing_fold', 'landing_suspension', 'wheel_deploy', 'drive_ready']
  },
  drive_to_work: {
    key: 'drive_to_work',
    fromMode: 'drive',
    toMode: 'work',
    soundId: 'transform_drive_to_work',
    label: 'Axle Brake & Builder Arm Deploy',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 155, 375],
    baseFreqHz: 260,
    midFreqHz: 480,
    accentFreqHz: 1046.5,
    characteristics: ['brake_lock', 'servo_extension', 'clamp_snap', 'builder_chime']
  },
  work_to_flight: {
    key: 'work_to_flight',
    fromMode: 'work',
    toMode: 'flight',
    soundId: 'transform_work_to_flight',
    label: 'Tool Stow & Plasma Wing Launch',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 145, 350],
    baseFreqHz: 392,
    midFreqHz: 620,
    accentFreqHz: 1244.5,
    characteristics: ['tool_retract', 'pack_ignite', 'wing_flare', 'lift_chime']
  },
  to_drive: {
    key: 'to_drive',
    fromMode: null,
    toMode: 'drive',
    soundId: 'transform_to_drive',
    label: 'Rover Wheel Deploy',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 160, 355],
    baseFreqHz: 210,
    midFreqHz: 340,
    accentFreqHz: 587.33,
    characteristics: ['servo_morph', 'wheel_deploy', 'drive_cadence']
  },
  to_flight: {
    key: 'to_flight',
    fromMode: null,
    toMode: 'flight',
    soundId: 'transform_to_flight',
    label: 'Aero Energy Wing Deploy',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 140, 345],
    baseFreqHz: 360,
    midFreqHz: 660,
    accentFreqHz: 1174.66,
    characteristics: ['servo_morph', 'plasma_whoosh', 'wing_ignition']
  },
  to_work: {
    key: 'to_work',
    fromMode: null,
    toMode: 'work',
    soundId: 'transform_to_work',
    label: 'Builder Clamp Deploy',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 155, 370],
    baseFreqHz: 440,
    midFreqHz: 620,
    accentFreqHz: 1046.5,
    characteristics: ['servo_morph', 'clamp_latch', 'calibration_chime']
  },
  to_standard: {
    key: 'to_standard',
    fromMode: null,
    toMode: 'standard',
    soundId: 'transform_to_standard',
    label: 'Explorer Stance Retract',
    durationMs: BOT_MODE_TRANSITION_DURATION_MS,
    stageOffsetsMs: [0, 160, 360],
    baseFreqHz: 523.25,
    midFreqHz: 392,
    accentFreqHz: 329.63,
    characteristics: ['servo_morph', 'armor_settle', 'standby_chime']
  }
};

export function resolveTransformTransitionKey(
  fromMode: BotTransformMode | null | undefined,
  toMode: BotTransformMode
): BotTransformTransitionKey {
  if (fromMode === 'drive' && toMode === 'flight') return 'drive_to_flight';
  if (fromMode === 'flight' && toMode === 'work') return 'flight_to_work';
  if (fromMode === 'work' && toMode === 'drive') return 'work_to_drive';
  if (fromMode === 'flight' && toMode === 'drive') return 'flight_to_drive';
  if (fromMode === 'drive' && toMode === 'work') return 'drive_to_work';
  if (fromMode === 'work' && toMode === 'flight') return 'work_to_flight';
  if (toMode === 'drive') return 'to_drive';
  if (toMode === 'flight') return 'to_flight';
  if (toMode === 'work') return 'to_work';
  return 'to_standard';
}

export function getTransformTransitionSoundProfile(
  fromMode: BotTransformMode | null | undefined,
  toMode: BotTransformMode
): BotTransformSoundProfile {
  return BOT_TRANSFORM_SOUND_PROFILES[resolveTransformTransitionKey(fromMode, toMode)];
}

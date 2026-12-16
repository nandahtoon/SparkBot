import type { BotThemeId, PartId } from './engine';
import type { BotCharacterId } from './customization';

export type RobotTouchZone =
  | 'head'
  | 'body'
  | 'wheels'
  | 'treads'
  | 'thrusters'
  | 'booster'
  | 'laser'
  | 'magnet';

export type RobotVoiceMood =
  | 'happy'
  | 'excited'
  | 'playful'
  | 'proud'
  | 'surprised'
  | 'determined'
  | 'nervous'
  | 'sleepy'
  | 'encourage';

export type RobotMoodCue =
  | RobotVoiceMood
  | 'sad'
  | 'confused'
  | 'curious'
  | 'celebrate'
  | 'boost'
  | 'build'
  | 'neutral';

export type VowelShape = 'oo' | 'aa' | 'ee' | 'oh' | 'uh';

export type WallEPhraseId =
  | 'giggle'
  | 'greeting'
  | 'curious'
  | 'excited'
  | 'proud'
  | 'paint'
  | 'sad'
  | 'celebrate'
  | 'surprised'
  | 'determined'
  | 'nervous'
  | 'sleepy'
  | 'gentleRetry'
  | 'idleHum'
  | 'countdown';

export type RobotEmoteKind =
  | 'hearts'
  | 'notes'
  | 'part'
  | 'paint'
  | 'stars'
  | 'celebrate'
  | 'curious'
  | 'surprised'
  | 'determined'
  | 'sleepy'
  | 'encourage';

export interface CharacterVocalProfile {
  id: BotCharacterId | 'drone';
  pitchScale: number;
  formantScale: number;
  vibratoRateScale: number;
  vibratoDepthScale: number;
  sparkleGain: number;
  warmthCutoffHz: number;
  voiceKeywords: readonly string[];
  ttsRateOffset: number;
  ttsPitchOffset: number;
}

export const CHARACTER_VOCAL_PROFILES: Record<BotCharacterId, CharacterVocalProfile> = {
  sparkbot: {
    id: 'sparkbot',
    pitchScale: 1.0,
    formantScale: 1.0,
    vibratoRateScale: 1.0,
    vibratoDepthScale: 1.0,
    sparkleGain: 0.2,
    warmthCutoffHz: 4400,
    voiceKeywords: ['ana', 'maisie', 'emma', 'ava', 'samantha', 'aria', 'google us english', 'natural'],
    ttsRateOffset: 0,
    ttsPitchOffset: 0
  },
  sprout: {
    id: 'sprout',
    pitchScale: 1.12,
    formantScale: 1.08,
    vibratoRateScale: 1.14,
    vibratoDepthScale: 1.05,
    sparkleGain: 0.25,
    warmthCutoffHz: 4800,
    voiceKeywords: ['ana', 'maisie', 'jenny', 'aria', 'libby', 'samantha', 'natural'],
    ttsRateOffset: 0.02,
    ttsPitchOffset: 0.03
  },
  nova: {
    id: 'nova',
    pitchScale: 1.2,
    formantScale: 1.15,
    vibratoRateScale: 0.92,
    vibratoDepthScale: 1.12,
    sparkleGain: 0.34,
    warmthCutoffHz: 5200,
    voiceKeywords: ['zoe', 'ava', 'serena', 'sonia', 'aria', 'google uk english female', 'natural'],
    ttsRateOffset: 0,
    ttsPitchOffset: 0.04
  },
  robobuddy: {
    id: 'robobuddy',
    pitchScale: 1.05,
    formantScale: 0.94,
    vibratoRateScale: 0.88,
    vibratoDepthScale: 0.92,
    sparkleGain: 0.16,
    warmthCutoffHz: 3950,
    voiceKeywords: ['guy', 'ryan', 'daniel', 'matthew', 'google us english', 'natural'],
    ttsRateOffset: -0.01,
    ttsPitchOffset: -0.02
  },
  learnbot: {
    id: 'learnbot',
    pitchScale: 1.16,
    formantScale: 1.06,
    vibratoRateScale: 1.08,
    vibratoDepthScale: 1.05,
    sparkleGain: 0.3,
    warmthCutoffHz: 5000,
    voiceKeywords: ['jenny', 'emma', 'samantha', 'karen', 'aria', 'natural'],
    ttsRateOffset: 0.01,
    ttsPitchOffset: 0.02
  },
  sparkpure: {
    id: 'sparkpure',
    pitchScale: 1.04,
    formantScale: 1.03,
    vibratoRateScale: 1.04,
    vibratoDepthScale: 0.98,
    sparkleGain: 0.28,
    warmthCutoffHz: 4650,
    voiceKeywords: ['samantha', 'aria', 'ava', 'ana', 'natural'],
    ttsRateOffset: 0.01,
    ttsPitchOffset: 0.01
  },
  sparkhero: {
    id: 'sparkhero',
    pitchScale: 1.1,
    formantScale: 0.97,
    vibratoRateScale: 1.1,
    vibratoDepthScale: 1.08,
    sparkleGain: 0.32,
    warmthCutoffHz: 4950,
    voiceKeywords: ['ryan', 'daniel', 'guy', 'samantha', 'google us english', 'natural'],
    ttsRateOffset: 0.01,
    ttsPitchOffset: 0.02
  }
};

export const DRONE_VOCAL_PROFILE: CharacterVocalProfile = {
  id: 'drone',
  pitchScale: 1.46,
  formantScale: 1.26,
  vibratoRateScale: 1.24,
  vibratoDepthScale: 0.85,
  sparkleGain: 0.36,
  warmthCutoffHz: 5600,
  voiceKeywords: ['ana', 'aria', 'jenny', 'natural'],
  ttsRateOffset: 0.02,
  ttsPitchOffset: 0.04
};

export function getCharacterVocalProfile(charId?: BotCharacterId | null): CharacterVocalProfile {
  if (charId && charId in CHARACTER_VOCAL_PROFILES) {
    return CHARACTER_VOCAL_PROFILES[charId];
  }
  return CHARACTER_VOCAL_PROFILES.sparkbot;
}

export interface FormantPair {
  f1: number;
  f2: number;
  q1: number;
  q2: number;
}

/**
 * Warm Pixar/WALL-E mechanical vocal-tract formant resonances (F1, F2).
 * Morphing smoothly between vowel formants gives cute "oo-waa", "ee-oh",
 * "whee!", and "ta-da!" vocal expression without any human voice recording.
 */
export const VOWEL_FORMANTS: Record<VowelShape, FormantPair> = {
  oo: { f1: 350, f2: 860, q1: 3.4, q2: 4.2 },
  oh: { f1: 490, f2: 980, q1: 3.2, q2: 4.0 },
  uh: { f1: 560, f2: 1220, q1: 3.0, q2: 3.8 },
  aa: { f1: 720, f2: 1320, q1: 3.1, q2: 4.1 },
  ee: { f1: 340, f2: 2220, q1: 3.6, q2: 4.8 }
};

export interface WallESyllable {
  delay: number;
  dur: number;
  fStart: number;
  fMid: number;
  fEnd: number;
  vowelFrom: VowelShape;
  vowelTo: VowelShape;
  vibratoHz: number;
  vibratoDepth: number;
  sparkle?: boolean;
  servoClick?: boolean;
  breathy?: number;
}

export interface RobotSpeechEvent {
  phrase: WallEPhraseId;
  variant: number;
  emote: RobotEmoteKind;
  mood: RobotMoodCue;
  zone?: RobotTouchZone;
  partId?: PartId;
  accentColor?: string;
  pitchScale: number;
  syllables: number;
  ariaLabel: string;
}

const THEME_ACCENT_HEX: Record<BotThemeId, string> = {
  amber: '#fbbf24',
  cobalt: '#38bdf8',
  emerald: '#34d399'
};

const PHRASE_TEMPLATES: Record<WallEPhraseId, WallESyllable[][]> = {
  // Classic adorable WALL-E greetings: "Waa-ee!", "Oo-wah!", "Uh-waa-ee!"
  greeting: [
    [
      {
        delay: 0,
        dur: 0.16,
        fStart: 270,
        fMid: 345,
        fEnd: 310,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 6.2,
        vibratoDepth: 0.016,
        servoClick: true,
        breathy: 0.24
      },
      {
        delay: 0.18,
        dur: 0.22,
        fStart: 420,
        fMid: 590,
        fEnd: 650,
        vowelFrom: 'uh',
        vowelTo: 'ee',
        vibratoHz: 7.4,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.18
      }
    ],
    [
      {
        delay: 0,
        dur: 0.12,
        fStart: 320,
        fMid: 410,
        fEnd: 375,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 6.5,
        vibratoDepth: 0.015,
        servoClick: true,
        breathy: 0.2
      },
      {
        delay: 0.14,
        dur: 0.21,
        fStart: 465,
        fMid: 640,
        fEnd: 715,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.8,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.16
      }
    ],
    [
      {
        delay: 0,
        dur: 0.09,
        fStart: 350,
        fMid: 430,
        fEnd: 390,
        vowelFrom: 'uh',
        vowelTo: 'oo',
        vibratoHz: 6.0,
        vibratoDepth: 0.012,
        servoClick: true,
        breathy: 0.18
      },
      {
        delay: 0.105,
        dur: 0.11,
        fStart: 440,
        fMid: 540,
        fEnd: 510,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 6.8,
        vibratoDepth: 0.016,
        breathy: 0.18
      },
      {
        delay: 0.23,
        dur: 0.18,
        fStart: 560,
        fMid: 685,
        fEnd: 740,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.5,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.14
      }
    ]
  ],

  // Playful head-tickle giggles: "Hee-hee-hoo-wee!"
  giggle: [
    [
      {
        delay: 0,
        dur: 0.075,
        fStart: 470,
        fMid: 580,
        fEnd: 520,
        vowelFrom: 'ee',
        vowelTo: 'uh',
        vibratoHz: 8.5,
        vibratoDepth: 0.018,
        servoClick: true,
        breathy: 0.22
      },
      {
        delay: 0.088,
        dur: 0.075,
        fStart: 540,
        fMid: 660,
        fEnd: 600,
        vowelFrom: 'ee',
        vowelTo: 'oh',
        vibratoHz: 9.0,
        vibratoDepth: 0.02,
        breathy: 0.2
      },
      {
        delay: 0.176,
        dur: 0.085,
        fStart: 620,
        fMid: 740,
        fEnd: 675,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 8.8,
        vibratoDepth: 0.018,
        breathy: 0.18
      },
      {
        delay: 0.275,
        dur: 0.16,
        fStart: 660,
        fMid: 810,
        fEnd: 880,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 8.2,
        vibratoDepth: 0.022,
        sparkle: true,
        breathy: 0.15
      }
    ],
    [
      {
        delay: 0,
        dur: 0.105,
        fStart: 410,
        fMid: 620,
        fEnd: 560,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 8.2,
        vibratoDepth: 0.02,
        servoClick: true,
        breathy: 0.22
      },
      {
        delay: 0.12,
        dur: 0.08,
        fStart: 580,
        fMid: 690,
        fEnd: 635,
        vowelFrom: 'ee',
        vowelTo: 'aa',
        vibratoHz: 9.2,
        vibratoDepth: 0.018,
        breathy: 0.18
      },
      {
        delay: 0.215,
        dur: 0.15,
        fStart: 650,
        fMid: 790,
        fEnd: 850,
        vowelFrom: 'oh',
        vowelTo: 'ee',
        vibratoHz: 8.0,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.15
      }
    ]
  ],

  // Thrilled part reactions: "Wooo-ah! Whee-oop!"
  excited: [
    [
      {
        delay: 0,
        dur: 0.165,
        fStart: 310,
        fMid: 520,
        fEnd: 640,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 7.4,
        vibratoDepth: 0.02,
        servoClick: true,
        breathy: 0.22
      },
      {
        delay: 0.18,
        dur: 0.095,
        fStart: 660,
        fMid: 780,
        fEnd: 710,
        vowelFrom: 'ee',
        vowelTo: 'oh',
        vibratoHz: 7.8,
        vibratoDepth: 0.016,
        sparkle: true,
        breathy: 0.16
      },
      {
        delay: 0.285,
        dur: 0.16,
        fStart: 620,
        fMid: 810,
        fEnd: 910,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 8.0,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.15
      }
    ],
    [
      {
        delay: 0,
        dur: 0.11,
        fStart: 420,
        fMid: 580,
        fEnd: 540,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.2,
        vibratoDepth: 0.018,
        servoClick: true,
        breathy: 0.2
      },
      {
        delay: 0.125,
        dur: 0.11,
        fStart: 560,
        fMid: 710,
        fEnd: 665,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.8,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.18
      },
      {
        delay: 0.25,
        dur: 0.17,
        fStart: 690,
        fMid: 860,
        fEnd: 930,
        vowelFrom: 'oh',
        vowelTo: 'ee',
        vibratoHz: 8.4,
        vibratoDepth: 0.022,
        sparkle: true,
        breathy: 0.14
      }
    ]
  ],

  // Triumphant install / profile switch: "Ta-daaa! Oo-ee!"
  proud: [
    [
      {
        delay: 0,
        dur: 0.095,
        fStart: 392,
        fMid: 466,
        fEnd: 440,
        vowelFrom: 'uh',
        vowelTo: 'aa',
        vibratoHz: 6.4,
        vibratoDepth: 0.014,
        servoClick: true,
        breathy: 0.2
      },
      {
        delay: 0.11,
        dur: 0.24,
        fStart: 523.25,
        fMid: 659.25,
        fEnd: 783.99,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.2,
        vibratoDepth: 0.022,
        sparkle: true,
        breathy: 0.18
      },
      {
        delay: 0.365,
        dur: 0.15,
        fStart: 698.46,
        fMid: 820,
        fEnd: 880,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.5,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.14
      }
    ],
    [
      {
        delay: 0,
        dur: 0.12,
        fStart: 360,
        fMid: 480,
        fEnd: 450,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 6.6,
        vibratoDepth: 0.016,
        servoClick: true,
        breathy: 0.2
      },
      {
        delay: 0.135,
        dur: 0.13,
        fStart: 523.25,
        fMid: 640,
        fEnd: 620,
        vowelFrom: 'oh',
        vowelTo: 'aa',
        vibratoHz: 7.0,
        vibratoDepth: 0.018,
        breathy: 0.16
      },
      {
        delay: 0.28,
        dur: 0.21,
        fStart: 659.25,
        fMid: 783.99,
        fEnd: 880,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.6,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.14
      }
    ]
  ],

  // Shimmering Paint Booth delight: "Ooh-laa-ee!"
  paint: [
    [
      {
        delay: 0,
        dur: 0.11,
        fStart: 440,
        fMid: 523.25,
        fEnd: 493.88,
        vowelFrom: 'oo',
        vowelTo: 'oh',
        vibratoHz: 7.0,
        vibratoDepth: 0.016,
        servoClick: true,
        breathy: 0.22
      },
      {
        delay: 0.125,
        dur: 0.12,
        fStart: 587.33,
        fMid: 659.25,
        fEnd: 640,
        vowelFrom: 'aa',
        vowelTo: 'oh',
        vibratoHz: 7.4,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.18
      },
      {
        delay: 0.26,
        dur: 0.18,
        fStart: 659.25,
        fMid: 783.99,
        fEnd: 880,
        vowelFrom: 'oh',
        vowelTo: 'ee',
        vibratoHz: 7.8,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.15
      }
    ],
    [
      {
        delay: 0,
        dur: 0.13,
        fStart: 523.25,
        fMid: 659.25,
        fEnd: 610,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.6,
        vibratoDepth: 0.018,
        servoClick: true,
        sparkle: true,
        breathy: 0.2
      },
      {
        delay: 0.145,
        dur: 0.17,
        fStart: 640,
        fMid: 783.99,
        fEnd: 840,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 8.0,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.16
      }
    ]
  ],

  // Iconic WALL-E curious head-tilt: "Hmm-bwee?"
  curious: [
    [
      {
        delay: 0,
        dur: 0.13,
        fStart: 320,
        fMid: 295,
        fEnd: 335,
        vowelFrom: 'oh',
        vowelTo: 'uh',
        vibratoHz: 5.5,
        vibratoDepth: 0.016,
        servoClick: true,
        breathy: 0.24
      },
      {
        delay: 0.15,
        dur: 0.2,
        fStart: 360,
        fMid: 470,
        fEnd: 640,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 6.8,
        vibratoDepth: 0.02,
        breathy: 0.2
      }
    ],
    [
      {
        delay: 0,
        dur: 0.18,
        fStart: 340,
        fMid: 410,
        fEnd: 575,
        vowelFrom: 'oo',
        vowelTo: 'oh',
        vibratoHz: 6.4,
        vibratoDepth: 0.022,
        servoClick: true,
        breathy: 0.22
      }
    ]
  ],

  // Tender sympathetic sigh: "Awww-ooo..."
  sad: [
    [
      {
        delay: 0,
        dur: 0.21,
        fStart: 430,
        fMid: 375,
        fEnd: 300,
        vowelFrom: 'aa',
        vowelTo: 'oh',
        vibratoHz: 5.2,
        vibratoDepth: 0.018,
        breathy: 0.26
      },
      {
        delay: 0.23,
        dur: 0.27,
        fStart: 295,
        fMid: 250,
        fEnd: 205,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 4.8,
        vibratoDepth: 0.022,
        breathy: 0.28
      }
    ]
  ],

  // Big joyful celebration dance: "Wee-hoo-waa-ee!"
  celebrate: [
    [
      {
        delay: 0,
        dur: 0.1,
        fStart: 480,
        fMid: 587.33,
        fEnd: 540,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.5,
        vibratoDepth: 0.018,
        servoClick: true,
        sparkle: true,
        breathy: 0.18
      },
      {
        delay: 0.115,
        dur: 0.11,
        fStart: 587.33,
        fMid: 698.46,
        fEnd: 659.25,
        vowelFrom: 'oh',
        vowelTo: 'aa',
        vibratoHz: 7.8,
        vibratoDepth: 0.018,
        breathy: 0.18
      },
      {
        delay: 0.24,
        dur: 0.12,
        fStart: 659.25,
        fMid: 783.99,
        fEnd: 740,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 8.0,
        vibratoDepth: 0.02,
        sparkle: true,
        breathy: 0.16
      },
      {
        delay: 0.375,
        dur: 0.22,
        fStart: 783.99,
        fMid: 932.33,
        fEnd: 1046.5,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 8.4,
        vibratoDepth: 0.024,
        sparkle: true,
        breathy: 0.14
      }
    ]
  ],

  // Wide-eyed Pixar surprise: "Wha-oo?!" / "Ooh-wee?!"
  surprised: [
    [
      {
        delay: 0,
        dur: 0.08,
        fStart: 360,
        fMid: 520,
        fEnd: 480,
        vowelFrom: 'uh',
        vowelTo: 'aa',
        vibratoHz: 8.6,
        vibratoDepth: 0.02,
        servoClick: true,
        breathy: 0.24
      },
      {
        delay: 0.095,
        dur: 0.19,
        fStart: 540,
        fMid: 820,
        fEnd: 940,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 9.2,
        vibratoDepth: 0.022,
        sparkle: true,
        breathy: 0.16
      }
    ],
    [
      {
        delay: 0,
        dur: 0.21,
        fStart: 390,
        fMid: 690,
        fEnd: 880,
        vowelFrom: 'oh',
        vowelTo: 'ee',
        vibratoHz: 8.8,
        vibratoDepth: 0.024,
        servoClick: true,
        sparkle: true,
        breathy: 0.2
      }
    ]
  ],

  // Focused mission resolve: "Hmm-mm-yaa!"
  determined: [
    [
      {
        delay: 0,
        dur: 0.11,
        fStart: 280,
        fMid: 310,
        fEnd: 330,
        vowelFrom: 'oh',
        vowelTo: 'uh',
        vibratoHz: 5.4,
        vibratoDepth: 0.012,
        servoClick: true,
        breathy: 0.18
      },
      {
        delay: 0.125,
        dur: 0.12,
        fStart: 370,
        fMid: 450,
        fEnd: 440,
        vowelFrom: 'uh',
        vowelTo: 'aa',
        vibratoHz: 6.0,
        vibratoDepth: 0.014,
        breathy: 0.16
      },
      {
        delay: 0.26,
        dur: 0.18,
        fStart: 493.88,
        fMid: 587.33,
        fEnd: 659.25,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 6.8,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.14
      }
    ],
    [
      {
        delay: 0,
        dur: 0.13,
        fStart: 310,
        fMid: 392,
        fEnd: 380,
        vowelFrom: 'oo',
        vowelTo: 'uh',
        vibratoHz: 5.8,
        vibratoDepth: 0.013,
        servoClick: true,
        breathy: 0.18
      },
      {
        delay: 0.145,
        dur: 0.2,
        fStart: 440,
        fMid: 587.33,
        fEnd: 698.46,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.0,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.14
      }
    ]
  ],

  // Playful nervous wobble near hazards: "Uh-oh-oo..."
  nervous: [
    [
      {
        delay: 0,
        dur: 0.09,
        fStart: 430,
        fMid: 490,
        fEnd: 410,
        vowelFrom: 'uh',
        vowelTo: 'oh',
        vibratoHz: 11.2,
        vibratoDepth: 0.03,
        servoClick: true,
        breathy: 0.26
      },
      {
        delay: 0.105,
        dur: 0.14,
        fStart: 390,
        fMid: 340,
        fEnd: 310,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 11.8,
        vibratoDepth: 0.032,
        breathy: 0.28
      }
    ],
    [
      {
        delay: 0,
        dur: 0.075,
        fStart: 460,
        fMid: 520,
        fEnd: 455,
        vowelFrom: 'ee',
        vowelTo: 'uh',
        vibratoHz: 11.5,
        vibratoDepth: 0.028,
        servoClick: true,
        breathy: 0.24
      },
      {
        delay: 0.09,
        dur: 0.15,
        fStart: 420,
        fMid: 355,
        fEnd: 330,
        vowelFrom: 'uh',
        vowelTo: 'oo',
        vibratoHz: 12.0,
        vibratoDepth: 0.034,
        breathy: 0.26
      }
    ]
  ],

  // Cozy workshop sleepy yawn: "Yaa-wnn... mm-zz"
  sleepy: [
    [
      {
        delay: 0,
        dur: 0.24,
        fStart: 395,
        fMid: 330,
        fEnd: 245,
        vowelFrom: 'aa',
        vowelTo: 'oh',
        vibratoHz: 4.2,
        vibratoDepth: 0.018,
        breathy: 0.34
      },
      {
        delay: 0.27,
        dur: 0.28,
        fStart: 240,
        fMid: 208,
        fEnd: 180,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 3.8,
        vibratoDepth: 0.02,
        breathy: 0.36
      }
    ],
    [
      {
        delay: 0,
        dur: 0.28,
        fStart: 355,
        fMid: 280,
        fEnd: 195,
        vowelFrom: 'oo',
        vowelTo: 'uh',
        vibratoHz: 4.0,
        vibratoDepth: 0.018,
        breathy: 0.35
      }
    ]
  ],

  // Encouraging fail sigh-to-uplift retry: "Aww-mm... oo-up!"
  gentleRetry: [
    [
      {
        delay: 0,
        dur: 0.17,
        fStart: 415,
        fMid: 345,
        fEnd: 310,
        vowelFrom: 'aa',
        vowelTo: 'oh',
        vibratoHz: 5.2,
        vibratoDepth: 0.016,
        breathy: 0.26
      },
      {
        delay: 0.19,
        dur: 0.12,
        fStart: 330,
        fMid: 400,
        fEnd: 440,
        vowelFrom: 'oo',
        vowelTo: 'uh',
        vibratoHz: 6.2,
        vibratoDepth: 0.015,
        breathy: 0.2
      },
      {
        delay: 0.325,
        dur: 0.18,
        fStart: 466,
        fMid: 554,
        fEnd: 587.33,
        vowelFrom: 'uh',
        vowelTo: 'ee',
        vibratoHz: 6.8,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.16
      }
    ],
    [
      {
        delay: 0,
        dur: 0.15,
        fStart: 392,
        fMid: 330,
        fEnd: 315,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 5.0,
        vibratoDepth: 0.016,
        breathy: 0.24
      },
      {
        delay: 0.17,
        dur: 0.2,
        fStart: 392,
        fMid: 493.88,
        fEnd: 523.25,
        vowelFrom: 'oo',
        vowelTo: 'aa',
        vibratoHz: 6.6,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.16
      }
    ]
  ],

  // Soft melodic idle workshop hums
  idleHum: [
    [
      {
        delay: 0,
        dur: 0.18,
        fStart: 293.66,
        fMid: 329.63,
        fEnd: 329.63,
        vowelFrom: 'oo',
        vowelTo: 'oh',
        vibratoHz: 5.2,
        vibratoDepth: 0.012,
        breathy: 0.24
      },
      {
        delay: 0.21,
        dur: 0.18,
        fStart: 329.63,
        fMid: 392,
        fEnd: 392,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 5.4,
        vibratoDepth: 0.014,
        breathy: 0.22
      },
      {
        delay: 0.42,
        dur: 0.24,
        fStart: 392,
        fMid: 349.23,
        fEnd: 329.63,
        vowelFrom: 'oo',
        vowelTo: 'uh',
        vibratoHz: 5.0,
        vibratoDepth: 0.014,
        sparkle: true,
        breathy: 0.24
      }
    ],
    [
      {
        delay: 0,
        dur: 0.19,
        fStart: 329.63,
        fMid: 392,
        fEnd: 440,
        vowelFrom: 'oo',
        vowelTo: 'oh',
        vibratoHz: 5.5,
        vibratoDepth: 0.014,
        breathy: 0.22
      },
      {
        delay: 0.22,
        dur: 0.25,
        fStart: 440,
        fMid: 392,
        fEnd: 349.23,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 5.0,
        vibratoDepth: 0.015,
        sparkle: true,
        breathy: 0.24
      }
    ]
  ],

  // Snappy 3-2-1 mission launch countdown chirps
  countdown: [
    [
      {
        delay: 0,
        dur: 0.085,
        fStart: 440,
        fMid: 493.88,
        fEnd: 480,
        vowelFrom: 'oh',
        vowelTo: 'oo',
        vibratoHz: 6.5,
        vibratoDepth: 0.012,
        servoClick: true,
        breathy: 0.14
      },
      {
        delay: 0.11,
        dur: 0.085,
        fStart: 523.25,
        fMid: 587.33,
        fEnd: 560,
        vowelFrom: 'uh',
        vowelTo: 'aa',
        vibratoHz: 7.0,
        vibratoDepth: 0.014,
        servoClick: true,
        breathy: 0.14
      },
      {
        delay: 0.22,
        dur: 0.15,
        fStart: 659.25,
        fMid: 783.99,
        fEnd: 880,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 7.8,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.12
      }
    ],
    [
      {
        delay: 0,
        dur: 0.075,
        fStart: 523.25,
        fMid: 587.33,
        fEnd: 560,
        vowelFrom: 'oo',
        vowelTo: 'ee',
        vibratoHz: 7.2,
        vibratoDepth: 0.014,
        servoClick: true,
        breathy: 0.14
      },
      {
        delay: 0.095,
        dur: 0.14,
        fStart: 698.46,
        fMid: 880,
        fEnd: 987.77,
        vowelFrom: 'aa',
        vowelTo: 'ee',
        vibratoHz: 8.0,
        vibratoDepth: 0.018,
        sparkle: true,
        breathy: 0.12
      }
    ]
  ]
};

/**
 * Pure composer returning the timed WALL-E vocal syllable sequence
 * scaled safely by character pitch and variant index.
 */
export function composeWallEPhrase(
  phrase: WallEPhraseId,
  pitchScale = 1.0,
  variant = 0
): WallESyllable[] {
  const pool = PHRASE_TEMPLATES[phrase] || PHRASE_TEMPLATES.greeting;
  const idx = Math.abs(Math.floor(variant)) % pool.length;
  const safePitch = Number.isFinite(pitchScale)
    ? Math.max(0.84, Math.min(1.28, pitchScale))
    : 1.0;

  return pool[idx].map((s) => ({
    ...s,
    fStart: Math.round(s.fStart * safePitch * 10) / 10,
    fMid: Math.round(s.fMid * safePitch * 10) / 10,
    fEnd: Math.round(s.fEnd * safePitch * 10) / 10
  }));
}

/**
 * Dedicated rapid micro-trill composer for the Helper Drone companion
 * with a bright high-register personality distinct from ground robots.
 */
export function composeDronePhrase(
  variant = 0,
  mood: 'tap' | 'celebrate' | 'hint' = 'tap'
): WallESyllable[] {
  const basePhrase: WallEPhraseId =
    mood === 'celebrate' ? 'celebrate' : mood === 'hint' ? 'curious' : variant % 2 === 0 ? 'giggle' : 'excited';
  const pool = PHRASE_TEMPLATES[basePhrase] || PHRASE_TEMPLATES.giggle;
  const idx = Math.abs(Math.floor(variant)) % pool.length;
  const pitch = DRONE_VOCAL_PROFILE.pitchScale;

  return pool[idx].slice(0, 3).map((s, sIdx) => ({
    ...s,
    delay: Math.round(s.delay * 0.72 * 1000) / 1000,
    dur: Math.round(Math.max(0.055, s.dur * 0.68) * 1000) / 1000,
    fStart: Math.round(s.fStart * pitch * 10) / 10,
    fMid: Math.round(s.fMid * pitch * 10) / 10,
    fEnd: Math.round(s.fEnd * pitch * 10) / 10,
    vibratoHz: s.vibratoHz * DRONE_VOCAL_PROFILE.vibratoRateScale,
    sparkle: sIdx > 0 || Boolean(s.sparkle)
  }));
}

export interface RobotMoodEmojiInfo {
  emoji: string;
  label: string;
}

/**
 * Maps game-engine mood cues and vocal phrases to distinct robot expression emoji characters.
 */
export function getRobotMoodEmoji(
  mood: RobotMoodCue,
  phrase?: WallEPhraseId,
  emote?: RobotEmoteKind
): RobotMoodEmojiInfo {
  if (mood === 'surprised' || phrase === 'surprised' || emote === 'surprised') {
    return { emoji: '😮', label: 'Surprised robot' };
  }
  if (mood === 'determined' || phrase === 'determined' || emote === 'determined') {
    return { emoji: '😤', label: 'Determined robot' };
  }
  if (mood === 'nervous' || phrase === 'nervous') {
    return { emoji: '😬', label: 'Nervous robot' };
  }
  if (mood === 'sleepy' || phrase === 'sleepy' || emote === 'sleepy') {
    return { emoji: '😴', label: 'Sleepy robot' };
  }
  if (mood === 'encourage' || phrase === 'gentleRetry' || emote === 'encourage') {
    return { emoji: '🤗', label: 'Encouraging robot' };
  }
  if (mood === 'sad' || phrase === 'sad') {
    return { emoji: '😢', label: 'Sad robot' };
  }
  if (mood === 'confused') {
    return { emoji: '🤔', label: 'Confused robot' };
  }
  if (mood === 'curious' || phrase === 'curious' || emote === 'curious') {
    return { emoji: '🧐', label: 'Curious robot' };
  }
  if (mood === 'celebrate' || phrase === 'celebrate' || emote === 'celebrate') {
    return { emoji: '🥳', label: 'Celebrating robot' };
  }
  if (mood === 'boost') {
    return { emoji: '🚀', label: 'Turbo boost robot' };
  }
  if (mood === 'build') {
    return { emoji: '🦾', label: 'Builder robot' };
  }
  if (mood === 'playful') {
    return { emoji: '😜', label: 'Playful robot' };
  }
  if (mood === 'excited') {
    return { emoji: '🤩', label: 'Excited robot' };
  }
  if (mood === 'proud') {
    return { emoji: '😎', label: 'Proud robot' };
  }
  if (phrase === 'greeting' || mood === 'neutral') {
    return { emoji: '🤖', label: 'Friendly robot' };
  }
  return { emoji: '😄', label: 'Happy robot' };
}

/**
 * Pure helper generating 5 normalized equalizer heights (0.3..1.0)
 * for the non-verbal visual voice wave bubble.
 */
export function getEmoteWaveBars(mood: RobotMoodCue, variant = 0): number[] {
  const base: Record<RobotMoodCue, number[]> = {
    playful: [0.55, 0.95, 0.65, 1.0, 0.5],
    excited: [0.65, 0.85, 1.0, 0.9, 0.7],
    proud: [0.45, 0.75, 0.95, 0.85, 0.6],
    happy: [0.5, 0.85, 0.95, 0.75, 0.55],
    celebrate: [0.7, 1.0, 0.8, 1.0, 0.65],
    curious: [0.45, 0.72, 0.42, 0.86, 0.52],
    confused: [0.4, 0.68, 0.35, 0.75, 0.45],
    sad: [0.35, 0.48, 0.38, 0.34, 0.3],
    boost: [0.75, 0.92, 1.0, 0.95, 0.8],
    build: [0.5, 0.8, 0.7, 0.9, 0.6],
    neutral: [0.45, 0.65, 0.75, 0.65, 0.45],
    surprised: [0.55, 1.0, 0.88, 0.96, 0.62],
    determined: [0.6, 0.78, 0.92, 0.84, 0.7],
    nervous: [0.42, 0.68, 0.46, 0.64, 0.38],
    sleepy: [0.32, 0.44, 0.36, 0.32, 0.3],
    encourage: [0.44, 0.62, 0.78, 0.88, 0.68]
  };
  const arr = base[mood] || base.happy;
  const shift = Math.abs(Math.floor(variant)) % arr.length;
  return arr.map((_, i) => arr[(i + shift) % arr.length]);
}

export function pickTouchResponse(zone: RobotTouchZone, counter: number): RobotSpeechEvent {
  const idx = Math.abs(Math.floor(counter));
  if (zone === 'head') {
    return {
      phrase: 'giggle',
      variant: idx,
      emote: 'hearts',
      mood: 'playful',
      zone,
      pitchScale: 1.14,
      syllables: 4,
      ariaLabel: 'Robot giggles happily'
    };
  }
  if (zone === 'body') {
    return {
      phrase: 'greeting',
      variant: idx,
      emote: 'notes',
      mood: 'happy',
      zone,
      pitchScale: 1.02,
      syllables: 3,
      ariaLabel: 'Robot chirps a friendly hello'
    };
  }
  return {
    phrase: 'excited',
    variant: idx,
    emote: 'part',
    mood: 'excited',
    zone,
    partId: zone,
    pitchScale: 1.08,
    syllables: 3,
    ariaLabel: `Robot chirps excitedly about ${zone}`
  };
}

export function pickInstallResponse(part: PartId, installedCount: number): RobotSpeechEvent {
  const idx = Math.abs(Math.floor(installedCount));
  return {
    phrase: 'proud',
    variant: idx,
    emote: 'part',
    mood: 'proud',
    partId: part,
    pitchScale: 1.1,
    syllables: 3,
    ariaLabel: `Robot celebrates installing ${part}`
  };
}

export function pickPaintResponse(theme: BotThemeId, counter: number): RobotSpeechEvent {
  const idx = Math.abs(Math.floor(counter));
  return {
    phrase: 'paint',
    variant: idx,
    emote: 'paint',
    mood: 'happy',
    accentColor: THEME_ACCENT_HEX[theme],
    pitchScale: 1.08,
    syllables: 3,
    ariaLabel: `Robot admires ${theme} paint`
  };
}

export function pickCustomPaintResponse(
  _partLabel: string,
  _decalLabel: string,
  counter: number,
  accentColor?: string
): RobotSpeechEvent {
  const idx = Math.abs(Math.floor(counter));
  return {
    phrase: 'paint',
    variant: idx,
    emote: 'paint',
    mood: 'excited',
    accentColor,
    pitchScale: 1.11,
    syllables: 3,
    ariaLabel: 'Robot chirps joyfully at custom paint'
  };
}

export function pickCharacterSwitchResponse(
  _greeting: string,
  voicePitch = 1.08,
  accentColor?: string
): RobotSpeechEvent {
  return {
    phrase: 'greeting',
    variant: 0,
    emote: 'stars',
    mood: 'proud',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot character chimes hello'
  };
}

export function pickThemeSaveResponse(voicePitch = 1.08, accentColor?: string): RobotSpeechEvent {
  return {
    phrase: 'proud',
    variant: 1,
    emote: 'stars',
    mood: 'proud',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot celebrates saving paint theme'
  };
}

export function pickThemeEquipResponse(voicePitch = 1.08, accentColor?: string): RobotSpeechEvent {
  return {
    phrase: 'paint',
    variant: 0,
    emote: 'paint',
    mood: 'happy',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot celebrates equipping paint theme'
  };
}

export function pickSurprisedResponse(
  voicePitch = 1.06,
  variant = 0,
  accentColor = '#38bdf8'
): RobotSpeechEvent {
  return {
    phrase: 'surprised',
    variant,
    emote: 'surprised',
    mood: 'surprised',
    accentColor,
    pitchScale: voicePitch,
    syllables: 2,
    ariaLabel: 'Robot chirps in playful surprise'
  };
}

export function pickDeterminedResponse(
  voicePitch = 1.0,
  variant = 0,
  accentColor = '#fbbf24'
): RobotSpeechEvent {
  return {
    phrase: 'determined',
    variant,
    emote: 'determined',
    mood: 'determined',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot sounds focused and ready'
  };
}

export function pickGentleRetryResponse(
  voicePitch = 1.0,
  variant = 0,
  accentColor = '#a78bfa'
): RobotSpeechEvent {
  return {
    phrase: 'gentleRetry',
    variant,
    emote: 'encourage',
    mood: 'encourage',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot encourages you to try again'
  };
}

export function pickIdleWorkshopResponse(
  kind: 'hum' | 'sleepy',
  voicePitch = 1.0,
  variant = 0,
  accentColor?: string
): RobotSpeechEvent {
  if (kind === 'sleepy') {
    return {
      phrase: 'sleepy',
      variant,
      emote: 'sleepy',
      mood: 'sleepy',
      accentColor: accentColor || '#818cf8',
      pitchScale: voicePitch,
      syllables: 2,
      ariaLabel: 'Robot lets out a cozy sleepy yawn'
    };
  }
  return {
    phrase: 'idleHum',
    variant,
    emote: 'notes',
    mood: 'playful',
    accentColor: accentColor || '#34d399',
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot hums happily in the workshop'
  };
}

export function pickCountdownResponse(
  voicePitch = 1.04,
  variant = 0,
  accentColor = '#38bdf8'
): RobotSpeechEvent {
  return {
    phrase: 'countdown',
    variant,
    emote: 'stars',
    mood: 'excited',
    accentColor,
    pitchScale: voicePitch,
    syllables: 3,
    ariaLabel: 'Robot chirps launch countdown'
  };
}

export type BotQuickEmoteId = 'celebrate' | 'think' | 'alert' | 'cheer';

export interface BotQuickEmoteDef {
  id: BotQuickEmoteId;
  label: string;
  emoji: string;
  accentColor: string;
  threeMood: 'happy' | 'scan' | 'surprised';
  threeDuration: number;
  spawnBurst: boolean;
}

export const BOT_QUICK_EMOTES: readonly BotQuickEmoteDef[] = [
  {
    id: 'celebrate',
    label: 'Celebrate',
    emoji: '🥳',
    accentColor: '#fbbf24',
    threeMood: 'happy',
    threeDuration: 2.3,
    spawnBurst: true
  },
  {
    id: 'think',
    label: 'Think',
    emoji: '🧐',
    accentColor: '#22d3ee',
    threeMood: 'scan',
    threeDuration: 1.9,
    spawnBurst: false
  },
  {
    id: 'alert',
    label: 'Alert',
    emoji: '😮',
    accentColor: '#38bdf8',
    threeMood: 'surprised',
    threeDuration: 1.7,
    spawnBurst: false
  },
  {
    id: 'cheer',
    label: 'Cheer',
    emoji: '🤗',
    accentColor: '#f472b6',
    threeMood: 'happy',
    threeDuration: 1.8,
    spawnBurst: false
  }
];

export function pickQuickEmoteResponse(
  emoteId: BotQuickEmoteId,
  voicePitch = 1.04,
  variant = 0,
  accentColor?: string
): RobotSpeechEvent {
  const def = BOT_QUICK_EMOTES.find((e) => e.id === emoteId) ?? BOT_QUICK_EMOTES[0];
  const color = accentColor || def.accentColor;
  switch (emoteId) {
    case 'celebrate':
      return {
        phrase: 'celebrate',
        variant,
        emote: 'celebrate',
        mood: 'celebrate',
        accentColor: '#fbbf24',
        pitchScale: voicePitch,
        syllables: 3,
        ariaLabel: 'Robot celebrates with sparks'
      };
    case 'think':
      return {
        phrase: 'curious',
        variant,
        emote: 'curious',
        mood: 'curious',
        accentColor: '#22d3ee',
        pitchScale: voicePitch,
        syllables: 2,
        ariaLabel: 'Robot scans and thinks curiously'
      };
    case 'alert':
      return {
        phrase: 'surprised',
        variant,
        emote: 'surprised',
        mood: 'surprised',
        accentColor: '#38bdf8',
        pitchScale: voicePitch,
        syllables: 2,
        ariaLabel: 'Robot reacts with an alert chirp'
      };
    case 'cheer':
      return {
        phrase: 'giggle',
        variant,
        emote: 'hearts',
        mood: 'playful',
        accentColor: color,
        pitchScale: voicePitch,
        syllables: 3,
        ariaLabel: 'Robot cheers playfully with hearts'
      };
  }
}

import { chapterIntroVoice, missionVoice, tutorialVoice } from './characterGuidance';
import { STORY_CHAPTERS } from './educationStrategy';
import { getLevelById } from './levels';
import type { MissionTutorialStepDef } from './missionTutorial';

export interface OfflineVoiceClipDef {
  id: string;
  text: string;
  style: string;
  file: string;
}

const CHILD_STORYTELLER_BASE =
  'Speak as a real, warm, cheerful 7-year-old child friend guiding another kid through a robot adventure game. Use natural human breath, gentle smile in the voice, clear pronunciation, and easy kid-friendly pacing. Never sound robotic, squeaky, or theatrical.';

const TUTORIAL_VOICE_STEPS: readonly MissionTutorialStepDef[] = [
  {
    id: 'build_budget',
    phase: 'build',
    stepNumber: 1,
    totalSteps: 7,
    title: 'Watch Your Energy Budget',
    body: 'Each robot part uses energy. Keep your total inside the budget bar as you assemble your bot.',
    actionHint: 'Tap Got it to pick your first part, or grab Wheels right away.',
    primarySelector: '[data-testid="dock-energy-meter"]',
    allowManualNext: true
  },
  {
    id: 'build_wheels',
    phase: 'build',
    stepNumber: 2,
    totalSteps: 7,
    title: 'Attach Standard Wheels',
    body: 'Drag Wheels onto a bottom chassis pad—or tap Wheels first, then tap the glowing pad.',
    actionHint: 'Drag or tap Wheels',
    primarySelector: '[data-part="wheels"]',
    allowManualNext: false
  },
  {
    id: 'build_laser',
    phase: 'build',
    stepNumber: 3,
    totalSteps: 7,
    title: 'Add the Front Laser',
    body: 'Select the Laser Emitter and place it on the front-right slot to unlock the exit gate.',
    actionHint: 'Drag or tap Laser Emitter',
    primarySelector: '[data-part="laser"]',
    allowManualNext: false
  },
  {
    id: 'build_next_phase',
    phase: 'build',
    stepNumber: 4,
    totalSteps: 7,
    title: 'Switch to the Code Phase',
    body: 'Your robot has wheels and a front laser! Tap the green arrow to move to the 3D track and program its route.',
    actionHint: 'Tap the green arrow button',
    primarySelector: '#toCodeBtn',
    allowManualNext: false
  },
  {
    id: 'code_add_move',
    phase: 'code',
    stepNumber: 5,
    totalSteps: 7,
    title: 'Add Move Blocks',
    body: 'Tap or drag the blue Move block into your program rail.',
    actionHint: 'Tap or drag Move into the rail',
    primarySelector: '[data-add-cmd="MOVE"]',
    allowManualNext: false
  },
  {
    id: 'code_rail_review',
    phase: 'code',
    stepNumber: 6,
    totalSteps: 7,
    title: 'Inspect Your Program Rail',
    body: 'Commands execute from left to right.',
    actionHint: 'Tap Next when ready to run',
    primarySelector: '[data-drop-zone="ROOT"]',
    allowManualNext: true
  },
  {
    id: 'code_run',
    phase: 'code',
    stepNumber: 7,
    totalSteps: 7,
    title: 'Run Your Robot!',
    body: 'Tap the green Play button to watch your robot drive down the track.',
    actionHint: 'Tap Play to launch Mission 1',
    primarySelector: '#runCodeBtn',
    allowManualNext: false
  }
];

function sanitizeNarrationText(raw: string): string {
  return String(raw || '')
    .replace(/[➔→]/g, ' to ')
    .replace(/×\s*(\d+)/g, ' $1 times')
    .replace(/\b(\d+)\s*\/\s*(\d+)\b/g, '$1 out of $2')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 420);
}

export function buildOfflineVoiceClips(): OfflineVoiceClipDef[] {
  const clips: OfflineVoiceClipDef[] = [];

  // 1. Settings narrator preview line
  clips.push({
    id: 'settings_voice_test',
    text: "Hey friend! I'm SparkBot, ready to build and explore together!",
    style: `${CHILD_STORYTELLER_BASE} Warm, welcoming, upbeat greeting.`,
    file: 'settings_voice_test.wav'
  });

  // 2. Mission 1 guided tutorial steps (7 steps matching GuidedTutorialOverlay IDs)
  for (const step of TUTORIAL_VOICE_STEPS) {
    const id = `tut_${step.id}`;
    clips.push({
      id,
      text: sanitizeNarrationText(tutorialVoice(step)),
      style: `${CHILD_STORYTELLER_BASE} Helpful, encouraging step-by-step coach.`,
      file: `${id}.wav`
    });
  }

  // 3. Story mission briefings (Levels 1-24 matching TopHud mission_voice_<id>)
  for (let levelId = 1; levelId <= 24; levelId++) {
    const level = getLevelById(levelId);
    if (!level) continue;
    const chapter = STORY_CHAPTERS.find((c) => c.levelIds.includes(levelId));
    const intro = chapter && chapter.levelIds[0] === levelId
      ? `${chapterIntroVoice(chapter.title, 'sparkbot')} `
      : '';
    const id = `mission_voice_${levelId}`;
    clips.push({
      id,
      text: sanitizeNarrationText(`${intro}${missionVoice(level, 'sparkbot')}`),
      style: `${CHILD_STORYTELLER_BASE} Curious, excited storyteller introducing a mission.`,
      file: `${id}.wav`
    });
  }

  return clips;
}

export const OFFLINE_VOICE_CLIPS: readonly OfflineVoiceClipDef[] = buildOfflineVoiceClips();

/**
 * Validates that every offline voice clip definition has a unique safe ID,
 * non-empty text within the speech limit, and a safe filename.
 */
export function validateVoiceClipDefs(clips: readonly OfflineVoiceClipDef[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const clip of clips) {
    if (!/^[a-z0-9_]+$/i.test(clip.id)) {
      errors.push(`Invalid clip id: ${clip.id}`);
    }
    if (seen.has(clip.id)) {
      errors.push(`Duplicate clip id: ${clip.id}`);
    }
    seen.add(clip.id);
    if (!clip.text.trim()) {
      errors.push(`Empty text for clip: ${clip.id}`);
    }
    if (clip.text.length > 420) {
      errors.push(`Text too long (${clip.text.length} > 420) for clip: ${clip.id}`);
    }
    if (!/^[a-z0-9_]+\.(wav|mp3|ogg|m4a)$/i.test(clip.file)) {
      errors.push(`Invalid file name for clip ${clip.id}: ${clip.file}`);
    }
  }
  return errors;
}

/**
 * Formats the auto-generated TypeScript registry consumed by readAloud.ts.
 * Keeping it static TS ensures zero 404 fetches when no audio clips are bundled yet.
 */
export function formatVoiceRegistryModule(entries: Record<string, string>): string {
  const sortedKeys = Object.keys(entries).sort();
  if (sortedKeys.length === 0) {
    return [
      '// Auto-generated by scripts/generate-child-voices.ts — do not edit manually.',
      '// Run `npm run voices:generate` (with GEMINI_API_KEY) or drop recorded kid clips',
      '// in public/audio/voice/ and run `npm run voices:sync`.',
      'export const GENERATED_VOICE_CLIPS: Record<string, string> = {};',
      ''
    ].join('\n');
  }

  const lines = sortedKeys.map(
    (key) => `  ${JSON.stringify(key)}: ${JSON.stringify(entries[key])}`
  );
  return [
    '// Auto-generated by scripts/generate-child-voices.ts — do not edit manually.',
    'export const GENERATED_VOICE_CLIPS: Record<string, string> = {',
    lines.join(',\n'),
    '};',
    ''
  ].join('\n');
}

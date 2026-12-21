import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  formatVoiceRegistryModule,
  OFFLINE_VOICE_CLIPS,
  validateVoiceClipDefs,
  type OfflineVoiceClipDef
} from '../src/game/voiceScript';

const VOICE_DIR = path.resolve(process.cwd(), 'public/audio/voice');
const REGISTRY_PATH = path.resolve(process.cwd(), 'src/game/generatedVoiceClips.ts');
const SUPPORTED_EXTS = ['.wav', '.mp3', '.ogg', '.m4a'];

// Use gemini-3.8-flash-tts on v1beta for custom child storyteller Voice Design.
const TTS_MODEL = 'gemini-3.8-flash-tts';
const BASE_VOICE = process.env.SPARKBOT_VOICE_BASE || 'Puck';

function parseArgs(argv: string[]) {
  const syncOnly = argv.includes('--sync-only');
  const skipExisting = argv.includes('--skip-existing');
  const onlyArg = argv.find((a) => a.startsWith('--only='));
  const onlySet = onlyArg
    ? new Set(
        onlyArg
          .slice('--only='.length)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    : null;
  return { syncOnly, skipExisting, onlySet };
}

function scanExistingVoiceClips(): Record<string, string> {
  const entries: Record<string, string> = {};
  if (!fs.existsSync(VOICE_DIR)) return entries;

  const files = fs.readdirSync(VOICE_DIR).sort();
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!SUPPORTED_EXTS.includes(ext)) continue;
    const base = path.basename(file, ext);
    if (!/^[a-z0-9_]+$/i.test(base)) continue;
    // Prefer higher-priority format if duplicates exist (wav/mp3 first)
    if (!entries[base]) {
      entries[base] = `/audio/voice/${file}`;
    }
  }
  return entries;
}

function writeRegistry(entries: Record<string, string>): void {
  const content = formatVoiceRegistryModule(entries);
  fs.writeFileSync(REGISTRY_PATH, content, 'utf8');
  console.log(
    `Updated src/game/generatedVoiceClips.ts with ${Object.keys(entries).length} offline voice clip(s).`
  );
}

async function generateClip(
  audioAi: GoogleGenAI,
  clip: OfflineVoiceClipDef
): Promise<Buffer> {
  const interaction = await audioAi.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: 'text',
        text: clip.text,
        annotations: [
          {
            type: 'speech_metadata',
            style: clip.style
          }
        ]
      }
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-US',
          voice: BASE_VOICE
        }
      ]
    },
    store: false
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No audio data returned for clip "${clip.id}".`);
  }
  // Unary output from gemini-3.8-flash-tts is already a complete WAV file (RIFF, 24kHz mono 16-bit).
  return Buffer.from(audio.data, 'base64');
}

async function main() {
  const { syncOnly, skipExisting, onlySet } = parseArgs(process.argv.slice(2));

  const validationErrors = validateVoiceClipDefs(OFFLINE_VOICE_CLIPS);
  if (validationErrors.length > 0) {
    console.error('Voice script validation failed:\n' + validationErrors.join('\n'));
    process.exit(1);
  }

  fs.mkdirSync(VOICE_DIR, { recursive: true });

  if (syncOnly) {
    writeRegistry(scanExistingVoiceClips());
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'GEMINI_API_KEY is not set.\n' +
        'Add GEMINI_API_KEY in AI Studio Settings > Secrets (or your local .env), then run:\n' +
        '  npm run voices:generate\n' +
        'Or drop recorded child .mp3/.wav clips into public/audio/voice/ and run:\n' +
        '  npm run voices:sync'
    );
    process.exit(1);
  }

  // Audio TTS requires v1beta (@google/genai >= 3.0 defaults to v1).
  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });

  const targets = onlySet
    ? OFFLINE_VOICE_CLIPS.filter((c) => onlySet.has(c.id))
    : [...OFFLINE_VOICE_CLIPS];

  if (targets.length === 0) {
    console.error('No matching voice clips found for --only filter.');
    process.exit(1);
  }

  let generated = 0;
  let skipped = 0;

  for (const clip of targets) {
    const outPath = path.join(VOICE_DIR, clip.file);
    if (skipExisting && fs.existsSync(outPath)) {
      console.log(`SKIP ${clip.id} (already exists)`);
      skipped++;
      continue;
    }

    console.log(`GEN  ${clip.id} -> public/audio/voice/${clip.file}`);
    const wavBuffer = await generateClip(audioAi, clip);
    fs.writeFileSync(outPath, wavBuffer);
    generated++;
  }

  writeRegistry(scanExistingVoiceClips());
  console.log(`Done. Generated: ${generated}, Skipped: ${skipped}.`);
}

main().catch((err) => {
  console.error('Failed to generate child voices:', err instanceof Error ? err.message : err);
  process.exit(1);
});

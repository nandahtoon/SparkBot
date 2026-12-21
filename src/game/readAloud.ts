import { useSyncExternalStore } from 'react';
import {
 characterVoiceStyle,
 segmentExpressiveClauses,
 voiceMoodFor,
 type CharacterVoiceMood
} from './characterVoiceStyle';
import type { BotCharacterId } from './customization';
import { getCharacterVocalProfile } from './robotVoice';
import { GENERATED_VOICE_CLIPS } from './generatedVoiceClips';

export interface ReadAloudState {
  supported: boolean;
  enabled: boolean;
  speaking: boolean;
  activeId: string | null;
  preferredVoiceURI: string | null;
  voiceCount: number;
}

type Listener = () => void;
export interface SpeechStyle { playful?: boolean; mood?:CharacterVoiceMood; characterId?: BotCharacterId; onFinished?: () => void; }

const VOICE_PREF_KEY = 'sparkbot_voice_uri_v1';

function hasSpeechSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.8;
  return Math.max(0, Math.min(1, v));
}

function readStoredVoiceURI(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage?.getItem(VOICE_PREF_KEY);
    return val ? val : null;
  } catch {
    return null;
  }
}

function writeStoredVoiceURI(uri: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (uri) window.localStorage?.setItem(VOICE_PREF_KEY, uri);
    else window.localStorage?.removeItem(VOICE_PREF_KEY);
  } catch {
    // ignore storage errors
  }
}

const ROBOTIC_VOICE_NAMES = [
  'espeak',
  'fred',
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'good news',
  'hysterical',
  'junior',
  'pipe organ',
  'trinoids',
  'whisper',
  'zarvox',
  'superstar',
  'ralph',
  'kathy',
  'princess',
  'bruce',
  'agnes',
  'vicki',
  'robot',
  'compact',
  'microsoft david',
  'microsoft mark',
  'microsoft zira',
  'microsoft george',
  'microsoft hazel'
] as const;

const CHILD_VOICE_NAME_PATTERNS = [
  'microsoft ana',
  'microsoft maisie',
  'child',
  'kid',
  'boy',
  'girl',
  'young'
] as const;

const NATURAL_HUMAN_VOICE_TIERS: readonly (readonly [string, number])[] = [
  ['microsoft ana', 140],
  ['microsoft maisie', 135],
  ['child', 132],
  ['kid', 130],
  ['online (natural)', 112],
  ['natural', 98],
  ['neural', 96],
  ['wavenet', 92],
  ['enhanced', 88],
  ['premium', 86],
  ['studio', 84],
  ['siri', 82],
  ['google us english', 78],
  ['aria', 74],
  ['jenny', 72],
  ['emma', 70],
  ['ava', 70],
  ['mia', 69],
  ['lily', 69],
  ['zoe', 68],
  ['chloe', 67],
  ['sonia', 66],
  ['libby', 66],
  ['grace', 65],
  ['allison', 64],
  ['nicky', 64],
  ['samantha', 62],
  ['karen', 58],
  ['serena', 58],
  ['tessa', 56],
  ['moira', 56],
  ['google uk english female', 56],
  ['ryan', 52],
  ['guy', 52],
  ['matthew', 48]
];

export function isNativeChildVoice(
  voice: Pick<SpeechSynthesisVoice, 'name'> | null | undefined
): boolean {
  const lower = (voice?.name || '').toLowerCase();
  if (!lower) return false;
  return CHILD_VOICE_NAME_PATTERNS.some((needle) => lower.includes(needle));
}

export function getVoiceQualityLabel(
  voice: Pick<SpeechSynthesisVoice, 'name'> | null | undefined
): 'Kid' | 'Natural' | 'Device' {
  if (isNativeChildVoice(voice)) return 'Kid';
  const lower = (voice?.name || '').toLowerCase();
  if (
    lower.includes('natural') ||
    lower.includes('neural') ||
    lower.includes('wavenet') ||
    lower.includes('enhanced') ||
    lower.includes('premium') ||
    lower.includes('studio') ||
    lower.includes('siri') ||
    lower.includes('google')
  ) {
    return 'Natural';
  }
  return 'Device';
}

export function scoreHumanPeerVoice(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService' | 'default'>,
  characterId: BotCharacterId = 'sparkbot'
): number {
  const lower = (voice.name || '').toLowerCase();
  let score = 0;

  if (/^en(-|_|$)/i.test(voice.lang || '')) score += 25;
  if (/^en[-_](us|gb|au|ca)$/i.test(voice.lang || '')) score += 10;

  if (ROBOTIC_VOICE_NAMES.some((bad) => lower.includes(bad))) {
    score -= 1000;
  }

  for (const [needle, bonus] of NATURAL_HUMAN_VOICE_TIERS) {
    if (lower.includes(needle)) {
      score += bonus;
      break;
    }
  }

  const charKeywords = getCharacterVocalProfile(characterId).voiceKeywords;
  const kwIndex = charKeywords.findIndex((needle) => lower.includes(needle));
  if (kwIndex >= 0 && score > -500) {
    score += Math.max(12, 42 - kwIndex * 5);
  }

  // Only treat localService as a tiny tiebreaker so harsh built-in OS synths never outrank natural voices
  if (voice.localService && score > -500) score += 4;
  if (voice.default && score > -500) score += 2;

  return score;
}

export function pickKidFriendlyVoice(
  voices: SpeechSynthesisVoice[],
  characterId: BotCharacterId = 'sparkbot',
  preferredVoiceURI: string | null = null
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  if (preferredVoiceURI) {
    const explicit = voices.find((v) => v.voiceURI === preferredVoiceURI || v.name === preferredVoiceURI);
    if (explicit) return explicit;
  }
  const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
  const pool = english.length > 0 ? english : voices;
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const candidate of pool) {
    const score = scoreHumanPeerVoice(candidate, characterId);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best || pool[0] || null;
}

export function listNaturalHumanVoices(
  voices: SpeechSynthesisVoice[],
  characterId: BotCharacterId = 'sparkbot'
): SpeechSynthesisVoice[] {
  if (!Array.isArray(voices) || voices.length === 0) return [];
  const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
  const pool = english.length > 0 ? english : voices;
  const nonRobotic = pool.filter((v) => scoreHumanPeerVoice(v, characterId) > -500);
  const candidates = nonRobotic.length > 0 ? nonRobotic : pool;
  return [...candidates].sort(
    (a, b) => scoreHumanPeerVoice(b, characterId) - scoreHumanPeerVoice(a, characterId)
  );
}

/**
 * Normalizes UI symbols and stiff robotic phrasing into warm,
 * spoken child-playmate English before handing text to SpeechSynthesis.
 */
export function formatForNaturalPeerSpeech(rawText: string): string {
  return String(rawText || '')
    .replace(/[➔→]/g, ' to ')
    .replace(/×\s*(\d+)/g, ' $1 times')
    .replace(/\b(\d+)\s*\/\s*(\d+)\b/g, '$1 out of $2')
    .replace(/\+(\d+)/g, '$1')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\bprogram SparkBot to\b/gi, 'help me')
    .replace(/\bso SparkBot can\b/gi, 'so I can')
    .replace(/\bAttach Standard Wheels\b/gi, 'Put on Standard Wheels')
    .replace(/\bEquip Monster Treads\b/gi, 'Put on Monster Treads')
    .replace(/\bUse WAIT at\b/gi, 'Tap wait at')
    .replace(/\bLocate the\b/g, 'Find the')
    .replace(/\blocate the\b/g, 'find the')
    .replace(/\bRepair the\b/g, 'Fix the')
    .replace(/\brepair the\b/g, 'fix the')
    .replace(/\bRetrieve\b/g, 'Grab')
    .replace(/\bCollect all\b/g, 'Grab all')
    .replace(/\breach the station\b/gi, 'make it to the finish')
    .replace(/\bWAIT\b/g, 'wait')
    .replace(/\bJUMP\b/g, 'jump')
    .replace(/\bBOOST\b/g, 'boost')
    .replace(/\bFORWARD\b/g, 'forward')
    .replace(/\bLet us\b/g, "Let's")
    .replace(/\blet us\b/g, "let's")
    .replace(/\bWe are\b/g, "We're")
    .replace(/\bwe are\b/g, "we're")
    .replace(/\bYou are\b/g, "You're")
    .replace(/\byou are\b/g, "you're")
    .replace(/\bI am\b/g, "I'm")
    .replace(/\bdo not\b/g, "don't")
    .replace(/\bDo not\b/g, "Don't")
    .replace(/\bcannot\b/g, "can't")
    .replace(/\bCannot\b/g, "Can't")
    .replace(/\bwill not\b/g, "won't")
    .replace(/\bWill not\b/g, "Won't")
    .replace(/[^\S\r\n]+/g, ' ')
    .trim()
    .slice(0, 420);
}

function clauseToneKind(text: string): 'question' | 'exclaim' | 'statement' {
  const trimmed = text.trim();
  if (trimmed.endsWith('?')) return 'question';
  if (trimmed.endsWith('!')) return 'exclaim';
  return 'statement';
}

/**
 * Combines short adjacent clauses that share the same tonal contour while keeping
 * questions and exclamations separate so Pitch/Rate prosody actually plays.
 */
export function buildFluentUtteranceChunks(
  clauses: Array<{ text: string; rate: number; pitch: number; pauseMs: number }>,
  maxChunkChars = 210
): Array<{ text: string; rate: number; pitch: number; pauseMs: number }> {
  if (clauses.length <= 1) return clauses;
  const merged: Array<{ text: string; rate: number; pitch: number; pauseMs: number }> = [];
  for (const clause of clauses) {
    const prev = merged[merged.length - 1];
    const sameTone = prev && clauseToneKind(prev.text) === clauseToneKind(clause.text);
    if (prev && sameTone && prev.text.length + 1 + clause.text.length <= maxChunkChars) {
      prev.text = `${prev.text} ${clause.text}`;
      prev.pauseMs = Math.min(prev.pauseMs, clause.pauseMs);
    } else {
      merged.push({ ...clause, pauseMs: Math.min(48, clause.pauseMs) });
    }
  }
  return merged;
}

const VOICE_CLIP_MAP = new Map<string, string>();

/**
 * Registers a pre-recorded human/child voice clip URL for a speech ID
 * so offline bundled audio plays instead of Web Speech when available.
 */
export function registerVoiceClip(id: string, url: string): void {
  if (!id || !url) return;
  VOICE_CLIP_MAP.set(id, url);
}

export function getVoiceClipUrl(id: string): string | null {
  return VOICE_CLIP_MAP.get(id) ?? null;
}

/**
 * Bulk-registers a manifest of offline voice clip URLs keyed by speech ID.
 */
export function registerVoiceManifest(manifest: Record<string, string>): number {
  let count = 0;
  for (const [id, url] of Object.entries(manifest)) {
    if (id && url) {
      VOICE_CLIP_MAP.set(id, url);
      count++;
    }
  }
  return count;
}

export function getRegisteredVoiceClipCount(): number {
  return VOICE_CLIP_MAP.size;
}

// Auto-register any offline child voice clips bundled in generatedVoiceClips.ts
registerVoiceManifest(GENERATED_VOICE_CLIPS);

class ReadAloudController {
  private enabled = false;
  private muted = false;
  private voiceVolume = 0.85;
  private characterId: BotCharacterId = 'sparkbot';
  private preferredVoiceURI: string | null = readStoredVoiceURI();
  private speaking = false;
  private utteranceGeneration = 0;
  private activeId: string | null = null;
  private clauseTimer: number | null = null;
  private watchdogTimer: number | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;
  private listeners = new Set<Listener>();
  private snapshot: ReadAloudState;

  constructor() {
    this.snapshot = {
      supported: hasSpeechSupport(),
      enabled: this.enabled,
      speaking: this.speaking,
      activeId: this.activeId,
      preferredVoiceURI: this.preferredVoiceURI,
      voiceCount: 0
    };
    if (hasSpeechSupport()) {
      this.refreshVoices();
    }
  }

  private refreshVoices(): SpeechSynthesisVoice[] {
    if (!hasSpeechSupport()) return [];
    const synth = window.speechSynthesis;
    if (!this.voicesBound) {
      this.voicesBound = true;
      try {
        synth.addEventListener?.('voiceschanged', () => {
          const next = synth.getVoices();
          if (Array.isArray(next) && next.length > 0) {
            this.cachedVoices = next;
            this.emit();
          }
        });
      } catch {
        // ignore voiceschanged registration errors
      }
    }
    const live = synth.getVoices();
    if (Array.isArray(live) && live.length > 0) {
      this.cachedVoices = live;
    }
    return this.cachedVoices;
  }

  private clearTimers(): void {
    if (typeof window === 'undefined') return;
    if (this.clauseTimer !== null) {
      window.clearTimeout(this.clauseTimer);
      this.clauseTimer = null;
    }
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private emit(): void {
    this.snapshot = {
      supported: hasSpeechSupport(),
      enabled: this.enabled,
      speaking: this.speaking,
      activeId: this.activeId,
      preferredVoiceURI: this.preferredVoiceURI,
      voiceCount: this.cachedVoices.length
    };
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener errors
      }
    });
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ReadAloudState => {
    return this.snapshot;
  };

  isSupported(): boolean {
    return hasSpeechSupport();
  }

  getNaturalVoices(): SpeechSynthesisVoice[] {
    return listNaturalHumanVoices(this.refreshVoices(), this.characterId);
  }

  getPreferredVoiceURI(): string | null {
    return this.preferredVoiceURI;
  }

  setPreferredVoiceURI(uri: string | null): void {
    const cleaned = uri && uri !== 'auto' ? uri : null;
    this.preferredVoiceURI = cleaned;
    writeStoredVoiceURI(cleaned);
    this.emit();
  }

  setCharacter(charId: BotCharacterId): void {
    this.characterId = charId;
  }

  setEnabled(next: boolean): void {
    const boolNext = Boolean(next);
    if (this.enabled === boolNext) return;
    this.enabled = boolNext;
    if (!boolNext) {
      this.stop();
    } else {
      this.refreshVoices();
      this.emit();
    }
  }

  applySettings(muted: boolean, voiceVolume: number): void {
    this.muted = Boolean(muted);
    this.voiceVolume = clamp01(voiceVolume);
    if (this.muted || this.voiceVolume <= 0.01) {
      this.stop();
    }
  }

  private stopActiveAudio(): void {
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
        this.activeAudioEl.currentTime = 0;
        this.activeAudioEl.onended = null;
        this.activeAudioEl.onerror = null;
      } catch {
        // ignore audio stop errors
      }
      this.activeAudioEl = null;
    }
  }

  speak(rawText: string, id = 'default', style: SpeechStyle = {}): boolean {
    const cleaned = formatForNaturalPeerSpeech(rawText);

    if (!cleaned || this.muted || this.voiceVolume <= 0.01) {
      return false;
    }

    // Prefer bundled real human/child audio clip when registered for this cue
    const clipUrl = getVoiceClipUrl(id);
    if (clipUrl && typeof Audio !== 'undefined') {
      try {
        const generation = ++this.utteranceGeneration;
        this.clearTimers();
        this.stopActiveAudio();
        if (hasSpeechSupport()) window.speechSynthesis.cancel();

        const audio = new Audio(clipUrl);
        audio.volume = this.voiceVolume;
        this.activeAudioEl = audio;
        this.speaking = true;
        this.activeId = id;
        this.emit();

        const finishClip = (finished: boolean) => {
          if (this.utteranceGeneration === generation && this.activeId === id) {
            this.clearTimers();
            this.stopActiveAudio();
            this.speaking = false;
            this.activeId = null;
            this.emit();
            if (finished && !this.muted) style.onFinished?.();
          }
        };

        audio.onended = () => finishClip(true);
        audio.onerror = () => {
          if (this.utteranceGeneration !== generation) return;
          this.stopActiveAudio();
          this.speakViaWebSpeech(cleaned, id, style, generation);
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (this.utteranceGeneration !== generation) return;
            this.stopActiveAudio();
            this.speakViaWebSpeech(cleaned, id, style, generation);
          });
        }
        return true;
      } catch {
        this.stopActiveAudio();
      }
    }

    if (!hasSpeechSupport()) {
      return false;
    }

    const generation = ++this.utteranceGeneration;
    return this.speakViaWebSpeech(cleaned, id, style, generation);
  }

  private speakViaWebSpeech(
    cleaned: string,
    id: string,
    style: SpeechStyle,
    generation: number
  ): boolean {
    if (!hasSpeechSupport()) return false;

    try {
      const synth = window.speechSynthesis;
      this.clearTimers();
      this.stopActiveAudio();
      synth.cancel();

      const activeChar = style.characterId ?? this.characterId;
      const voices = this.refreshVoices();
      const naturalEnglish = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
      const voicePool = naturalEnglish.length ? naturalEnglish : voices;
      const voice = pickKidFriendlyVoice(voicePool, activeChar, this.preferredVoiceURI);
      const isChildVoice = isNativeChildVoice(voice);
      const resolvedMood = style.mood ?? voiceMoodFor(id);
      const profile = characterVoiceStyle(id, resolvedMood);
      const baseRate = style.playful ? profile.rate : style.playful === false ? 0.96 : profile.rate;
      // Keep native child voices at their natural pitch (1.0) so they never sound chipmunky;
      // only apply a gentle human warmth lift on adult voices to avoid robotic warping.
      const basePitch = isChildVoice
        ? 1.0
        : style.playful
          ? Math.min(1.06, profile.pitch)
          : style.playful === false
            ? 1.02
            : Math.min(1.05, profile.pitch);

      // Speak short/normal lines in one continuous fluent utterance so the browser's
      // prosody engine handles breath pauses, questions, and warm intonation naturally.
      const useSingleUtterance = cleaned.length <= 320;
      const rawClauses =
        !useSingleUtterance && style.playful !== false
          ? segmentExpressiveClauses(cleaned, baseRate, basePitch, activeChar, resolvedMood)
          : [{ text: cleaned, rate: baseRate, pitch: basePitch, pauseMs: 0 }];
      const clauses = buildFluentUtteranceChunks(rawClauses, useSingleUtterance ? 420 : 210);

      this.speaking = true;
      this.activeId = id;
      this.emit();

      const clearIfActive = (finished: boolean) => {
        if (this.utteranceGeneration === generation && this.activeId === id) {
          this.clearTimers();
          this.speaking = false;
          this.activeId = null;
          this.emit();
          if (finished && !this.muted) style.onFinished?.();
        }
      };

      const speakClause = (index: number) => {
        if (this.utteranceGeneration !== generation || this.activeId !== id || this.muted) return;
        const clause = clauses[index];
        if (!clause) {
          clearIfActive(true);
          return;
        }
        const utter = new SpeechSynthesisUtterance(clause.text);
        if (voice) utter.voice = voice;
        utter.lang = voice && /^en(-|_|$)/i.test(voice.lang) ? voice.lang : 'en-US';
        utter.rate = clause.rate;
        utter.pitch = isChildVoice ? 1.0 : Math.min(1.08, clause.pitch);
        utter.volume = this.voiceVolume;

        let settled = false;
        const wordCount = Math.max(1, clause.text.split(/\s+/).length);
        const watchdogMs = Math.max(3600, wordCount * 760);

        const advance = (finishedOk: boolean) => {
          if (settled) return;
          settled = true;
          this.clearTimers();
          if (this.utteranceGeneration !== generation || this.activeId !== id) return;
          if (!finishedOk) {
            clearIfActive(false);
            return;
          }
          if (index + 1 >= clauses.length) {
            clearIfActive(true);
            return;
          }
          if (clause.pauseMs <= 25) {
            speakClause(index + 1);
          } else {
            this.clauseTimer = window.setTimeout(() => speakClause(index + 1), clause.pauseMs);
          }
        };

        this.watchdogTimer = window.setTimeout(() => advance(true), watchdogMs);
        utter.onend = () => advance(true);
        utter.onerror = () => advance(false);
        synth.speak(utter);
      };

      speakClause(0);
      return true;
    } catch {
      this.clearTimers();
      this.speaking = false;
      this.activeId = null;
      this.emit();
      return false;
    }
  }

  stopOwned(id: string): void {
    if(this.activeId===id)this.stop();
  }

  toggleSpeak(rawText: string, id: string, style: SpeechStyle = {}): boolean {
    if (this.speaking && this.activeId === id) {
      this.stop();
      return false;
    }
    return this.speak(rawText, id, style);
  }

  stop(): void {
    this.utteranceGeneration++;
    this.clearTimers();
    this.stopActiveAudio();
    if (hasSpeechSupport()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis cancel issues
      }
    }
    if (this.speaking || this.activeId !== null) {
      this.speaking = false;
      this.activeId = null;
      this.emit();
    }
  }
}

export const SPEECH = new ReadAloudController();

export function useReadAloud(): ReadAloudState {
  return useSyncExternalStore(SPEECH.subscribe, SPEECH.getSnapshot, SPEECH.getSnapshot);
}

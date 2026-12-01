import { useSyncExternalStore } from 'react';
import {
 characterVoiceStyle,
 segmentExpressiveClauses,
 voiceMoodFor,
 type CharacterVoiceMood
} from './characterVoiceStyle';
import type { BotCharacterId } from './customization';
import { getCharacterVocalProfile } from './robotVoice';

export interface ReadAloudState {
  supported: boolean;
  enabled: boolean;
  speaking: boolean;
  activeId: string | null;
}

type Listener = () => void;
export interface SpeechStyle { playful?: boolean; mood?:CharacterVoiceMood; characterId?: BotCharacterId; onFinished?: () => void; }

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

function pickKidFriendlyVoice(
  voices: SpeechSynthesisVoice[],
  characterId: BotCharacterId = 'sparkbot'
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
  const pool = english.length > 0 ? english : voices;
  const charKeywords = getCharacterVocalProfile(characterId).voiceKeywords;
  const fallbackKeywords = ['samantha', 'karen', 'victoria', 'aria', 'jenny', 'natural', 'google us english'];
  const preferredNames = [...charKeywords, ...fallbackKeywords];
  for (const needle of preferredNames) {
    const found = pool.find((v) => v.name.toLowerCase().includes(needle));
    if (found) return found;
  }
  return pool[0] || null;
}

class ReadAloudController {
  private enabled = false;
  private muted = false;
  private voiceVolume = 0.85;
  private characterId: BotCharacterId = 'sparkbot';
  private speaking = false;
  private utteranceGeneration = 0;
  private activeId: string | null = null;
  private clauseTimer: number | null = null;
  private watchdogTimer: number | null = null;
  private listeners = new Set<Listener>();
  private snapshot: ReadAloudState;

  constructor() {
    this.snapshot = {
      supported: hasSpeechSupport(),
      enabled: this.enabled,
      speaking: this.speaking,
      activeId: this.activeId
    };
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
      activeId: this.activeId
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

  speak(rawText: string, id = 'default', style: SpeechStyle = {}): boolean {
    const cleaned = String(rawText || '')
      .replace(/[➔→]/g, ' to ')
      .replace(/[^\S\r\n]+/g, ' ')
      .trim()
      .slice(0, 420);

    if (!cleaned || this.muted || this.voiceVolume <= 0.01 || !hasSpeechSupport()) {
      return false;
    }

    try {
      const synth = window.speechSynthesis;
      const generation=++this.utteranceGeneration;
      this.clearTimers();
      synth.cancel();

      const activeChar = style.characterId ?? this.characterId;
      const voices=synth.getVoices();
      const localEnglish=voices.filter(v=>v.localService && /^en(-|_|$)/i.test(v.lang));
      const voice = pickKidFriendlyVoice(style.playful && localEnglish.length ? localEnglish : voices, activeChar);
      const resolvedMood = style.mood ?? voiceMoodFor(id);
      const profile = characterVoiceStyle(id, resolvedMood);
      const baseRate = style.playful ? profile.rate : 0.94;
      const basePitch = style.playful ? profile.pitch : 1.05;
      const clauses = style.playful
        ? segmentExpressiveClauses(cleaned, baseRate, basePitch, activeChar, resolvedMood)
        : [{ text: cleaned, rate: baseRate, pitch: basePitch, pauseMs: 0 }];

      this.speaking = true;
      this.activeId = id;
      this.emit();

      const clearIfActive = (finished:boolean) => {
        if (this.utteranceGeneration === generation && this.activeId === id) {
          this.clearTimers();
          this.speaking = false;
          this.activeId = null;
          this.emit();
          if(finished && !this.muted) style.onFinished?.();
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
        if (style.playful) utter.lang = voice && /^en(-|_|$)/i.test(voice.lang) ? voice.lang : 'en-US';
        utter.rate = clause.rate;
        utter.pitch = clause.pitch;
        utter.volume = this.voiceVolume;

        let settled = false;
        const wordCount = Math.max(1, clause.text.split(/\s+/).length);
        const watchdogMs = Math.max(2800, wordCount * 760);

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
          this.clauseTimer = window.setTimeout(() => speakClause(index + 1), clause.pauseMs);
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

import type { BotCharacterId } from './customization';
import { getCharacterVocalProfile } from './robotVoice';

export type CharacterVoiceMood='friendly'|'curious'|'helpful'|'celebrate'|'encourage';
export const CHARACTER_VOICE_STYLES:Record<CharacterVoiceMood,{rate:number;pitch:number}>={
 friendly:{rate:.88,pitch:1.18},curious:{rate:.85,pitch:1.23},helpful:{rate:.82,pitch:1.10},
 celebrate:{rate:.96,pitch:1.28},encourage:{rate:.84,pitch:1.12}
};
export function voiceMoodFor(id:string):CharacterVoiceMood{
 if(id.startsWith('victory'))return 'celebrate';
 if(id.startsWith('hint_')||id.startsWith('build_')||id.startsWith('tut_'))return 'helpful';
 if(id.startsWith('predict_')||id.startsWith('mission_'))return 'curious';
 return 'friendly';
}
export function characterVoiceStyle(id:string,mood?:CharacterVoiceMood){
 return CHARACTER_VOICE_STYLES[mood??voiceMoodFor(id)];
}

export interface ExpressiveSpeechClause {
 text: string;
 rate: number;
 pitch: number;
 pauseMs: number;
}

const clampRate = (v: number) => Math.max(0.76, Math.min(1.06, Math.round(v * 100) / 100));
const clampPitch = (v: number) => Math.max(0.94, Math.min(1.34, Math.round(v * 100) / 100));

/**
 * Splits offline spoken narration into short natural clauses with subtle
 * pitch/rate contours so local SpeechSynthesis sounds expressive rather than flat.
 */
export function segmentExpressiveClauses(
 rawText: string,
 baseRate: number,
 basePitch: number,
 characterId: BotCharacterId = 'sparkbot',
 mood: CharacterVoiceMood = 'friendly'
): ExpressiveSpeechClause[] {
 const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
 if (!clean) return [];

 const profile = getCharacterVocalProfile(characterId);
 const rawParts = clean
  .split(/(?<=[.!?;—])\s+/)
  .map((s) => s.trim())
  .filter(Boolean);

 const parts = rawParts.length > 0 ? rawParts : [clean];
 return parts.map((part, idx) => {
  const isQuestion = part.endsWith('?');
  const isExclaim = part.endsWith('!');
  const isWarmEncourage = mood === 'encourage' || mood === 'helpful';

  let rate = baseRate + profile.ttsRateOffset;
  let pitch = basePitch + profile.ttsPitchOffset;

  if (isQuestion) {
   pitch += 0.05;
   rate -= 0.02;
  } else if (isExclaim) {
   pitch += 0.04;
   rate += 0.03;
  } else if (isWarmEncourage && idx === parts.length - 1) {
   rate -= 0.03;
   pitch += 0.01;
  }

  return {
   text: part,
   rate: clampRate(rate),
   pitch: clampPitch(pitch),
   pauseMs: isQuestion ? 140 : isExclaim ? 110 : 95
  };
 });
}


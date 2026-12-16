import type { BotCharacterId } from './customization';
import { getCharacterVocalProfile } from './robotVoice';

export type CharacterVoiceMood='friendly'|'curious'|'helpful'|'celebrate'|'encourage';
export const CHARACTER_VOICE_STYLES:Record<CharacterVoiceMood,{rate:number;pitch:number}>={
 friendly:{rate:.96,pitch:1.04},curious:{rate:.95,pitch:1.06},helpful:{rate:.93,pitch:1.03},
 celebrate:{rate:.99,pitch:1.09},encourage:{rate:.94,pitch:1.03}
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

const clampRate = (v: number) => Math.max(0.88, Math.min(1.06, Math.round(v * 100) / 100));
const clampPitch = (v: number) => Math.max(0.96, Math.min(1.16, Math.round(v * 100) / 100));

/**
 * Splits spoken narration into natural conversational clauses with subtle
 * human peer inflection and brief breath pauses instead of mechanical gaps.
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
   pitch += 0.03;
   rate -= 0.01;
  } else if (isExclaim) {
   pitch += 0.02;
   rate += 0.02;
  } else if (isWarmEncourage && idx === parts.length - 1) {
   rate -= 0.02;
   pitch += 0.01;
  }

  return {
   text: part,
   rate: clampRate(rate),
   pitch: clampPitch(pitch),
   pauseMs: isQuestion ? 45 : isExclaim ? 25 : 15
  };
 });
}


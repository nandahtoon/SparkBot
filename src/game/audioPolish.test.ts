import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {intensityForWorldMode,renderSoundscape,type Soundscape} from './soundscape';
import {characterVoiceStyle,CHARACTER_VOICE_STYLES,segmentExpressiveClauses} from './characterVoiceStyle';
import {
 CHARACTER_VOCAL_PROFILES,
 composeDronePhrase,
 composeWallEPhrase,
 DRONE_VOCAL_PROFILE,
 getEmoteWaveBars,
 getRobotMoodEmoji,
 pickCountdownResponse,
 pickDeterminedResponse,
 pickGentleRetryResponse,
 pickIdleWorkshopResponse,
 pickSurprisedResponse,
 type WallEPhraseId
} from './robotVoice';
import {chapterIntroVoice,missionVoice,retryVoice,victoryVoice} from './characterGuidance';
import {
 buildFluentUtteranceChunks,
 formatForNaturalPeerSpeech,
 getVoiceClipUrl,
 getVoiceQualityLabel,
 isNativeChildVoice,
 listNaturalHumanVoices,
 pickKidFriendlyVoice,
 registerVoiceClip,
 scoreHumanPeerVoice
} from './readAloud';
import {getLevelById} from './levels';
import {BOT_CHARACTER_ORDER} from './customization';

test('expressive voices have bounded mood-specific rate and pitch',()=>{
 assert.equal(characterVoiceStyle('victory_voice'),CHARACTER_VOICE_STYLES.celebrate);
 assert.equal(characterVoiceStyle('hint_code_1'),CHARACTER_VOICE_STYLES.helpful);
 assert.equal(characterVoiceStyle('predict_21','encourage'),CHARACTER_VOICE_STYLES.encourage);
 for(const p of Object.values(CHARACTER_VOICE_STYLES)){assert.ok(p.rate>=.8&&p.rate<=1);assert.ok(p.pitch>=1&&p.pitch<=1.15);}
});
test('eight original scores and ambient textures are deterministic, finite and loop-safe',()=>{
 const scenes:Soundscape[]=['workshop','canyon','dunes','glade','citadel','energy','ocean','arcade'];
 const signatures=new Set<string>();
 for(const scene of scenes)for(const kind of ['music','ambience'] as const){
  const a=renderSoundscape(scene,kind,8000);
  assert.ok(a.length>=8000*15&&a.length<=8000*30);
  assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.equal(a[0],0);assert.ok(Math.abs(a[a.length-1])<.005);
  const rms=Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length);assert.ok(rms>.0001);
  signatures.add(a.length+':'+rms.toFixed(7));
  assert.deepEqual(a,renderSoundscape(scene,kind,8000));
 }
 assert.equal(signatures.size,16);
});
test('speech priority and scene continuity preserve controls',()=>{
 const a=fs.readFileSync('src/game/audio.ts','utf8'),app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(a,/if\(active\)this.cancelSpeech/);
 assert.match(a,/if\(this.bedDucked\)return/);
 assert.match(a,/cancelScheduledValues\(ctx.currentTime\);gain.gain.setTargetAtTime/);
 assert.match(app,/return \(\)=>document.removeEventListener\('visibilitychange',sync\)/);
 assert.match(app,/SPEECH\.setCharacter\(activeCharacter\)/);
});

test('phase-locked active stems and world intensity mapping are deterministic and bounded',()=>{
 const scenes:Soundscape[]=['workshop','canyon','dunes','glade','citadel','energy','ocean','arcade'];
 for(const scene of scenes){
  const base=renderSoundscape(scene,'music',8000);
  const active=renderSoundscape(scene,'active',8000);
  assert.equal(active.length,base.length);
  assert.ok(active.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.equal(active[0],0);
  assert.ok(Math.abs(active[active.length-1])<.005);
 }
 assert.equal(intensityForWorldMode('BUILD_3D',false),'calm');
 assert.equal(intensityForWorldMode('SIMULATING',false),'active');
 assert.equal(intensityForWorldMode('SIMULATING',true),'calm');
 assert.equal(intensityForWorldMode('VICTORY',false),'celebrate');
});

test('expanded emotional WALL-E phrases, character timbres, and drone chirps stay finite and distinct',()=>{
 const phrases:WallEPhraseId[]=[
  'giggle','greeting','curious','excited','proud','paint','sad','celebrate',
  'surprised','determined','nervous','sleepy','gentleRetry','idleHum','countdown'
 ];
 for(const p of phrases){
  for(let v=0;v<3;v++){
   const syls=composeWallEPhrase(p,1.0,v);
   assert.ok(syls.length>=1);
   for(const s of syls){
    assert.ok(Number.isFinite(s.fStart)&&s.fStart>0);
    assert.ok(Number.isFinite(s.fMid)&&s.fMid>0);
    assert.ok(Number.isFinite(s.fEnd)&&s.fEnd>0);
    assert.ok(s.dur>0&&s.delay>=0);
   }
  }
 }
 const formants=new Set<number>();
 for(const id of BOT_CHARACTER_ORDER){
  const prof=CHARACTER_VOCAL_PROFILES[id];
  assert.ok(prof.pitchScale>=.84&&prof.pitchScale<=1.28);
  assert.ok(prof.warmthCutoffHz>=3000&&prof.warmthCutoffHz<=6500);
  formants.add(prof.formantScale);
 }
 assert.equal(formants.size,BOT_CHARACTER_ORDER.length);
 const droneTap=composeDronePhrase(0,'tap');
 const droneCelebrate=composeDronePhrase(1,'celebrate');
 assert.ok(droneTap.length>=1&&droneCelebrate.length>=1);
 assert.ok(DRONE_VOCAL_PROFILE.pitchScale>1.3);

 assert.equal(getRobotMoodEmoji('surprised').emoji,'😮');
 assert.equal(getRobotMoodEmoji('determined').emoji,'😤');
 assert.equal(getRobotMoodEmoji('nervous').emoji,'😬');
 assert.equal(getRobotMoodEmoji('sleepy').emoji,'😴');
 assert.equal(getRobotMoodEmoji('encourage').emoji,'🤗');
 assert.equal(getEmoteWaveBars('surprised',0).length,5);
 assert.equal(pickSurprisedResponse().phrase,'surprised');
 assert.equal(pickDeterminedResponse().phrase,'determined');
 assert.equal(pickGentleRetryResponse().phrase,'gentleRetry');
 assert.equal(pickIdleWorkshopResponse('hum').phrase,'idleHum');
 assert.equal(pickIdleWorkshopResponse('sleepy').phrase,'sleepy');
 assert.equal(pickCountdownResponse().phrase,'countdown');
});

test('expressive TTS clause segmentation and narrative lines preserve human peer-playmate bounds',()=>{
 const clauses=segmentExpressiveClauses('Great job! Ready for the next mission? Let us roll.',0.95,1.04,'nova','celebrate');
 assert.equal(clauses.length,3);
 assert.ok(clauses[1].pitch>clauses[0].pitch);
 for(const c of clauses){
  assert.ok(c.rate>=.88&&c.rate<=1.06);
  assert.ok(c.pitch>=.96&&c.pitch<=1.16);
 }
 const lvl=getLevelById(1)!;
 assert.ok(missionVoice(lvl,'sprout').includes('Sprout'));
 assert.ok(chapterIntroVoice('Workshop Valley','nova').includes('Nova'));
 assert.ok(retryVoice('Add a jump block.',2,'robobuddy').includes('RoboBuddy'));
 assert.ok(victoryVoice('All crystals collected!',true,'learnbot',3).includes('Three shiny stars!'));
});

test('human peer voice selector rejects robotic voices and formats conversational speech',()=>{
 const fakeVoices=[
  {name:'Fred',lang:'en-US',localService:true,default:true,voiceURI:'Fred'},
  {name:'eSpeak English',lang:'en-US',localService:true,default:false,voiceURI:'espeak'},
  {name:'Microsoft David - English (United States)',lang:'en-US',localService:true,default:false,voiceURI:'david'},
  {name:'Google US English',lang:'en-US',localService:false,default:false,voiceURI:'google-us'},
  {name:'Microsoft Ana Online (Natural) - English (United States)',lang:'en-US',localService:false,default:false,voiceURI:'ana'}
 ] as SpeechSynthesisVoice[];
 const chosen=pickKidFriendlyVoice(fakeVoices,'sparkbot');
 assert.equal(chosen?.name,'Microsoft Ana Online (Natural) - English (United States)');
 assert.ok(scoreHumanPeerVoice(fakeVoices[0],'robobuddy')<0);
 assert.ok(scoreHumanPeerVoice(fakeVoices[3],'robobuddy')>50);

 const buddyChosen=pickKidFriendlyVoice([fakeVoices[0],fakeVoices[3]],'robobuddy');
 assert.equal(buddyChosen?.name,'Google US English');

 const naturalOnly=listNaturalHumanVoices(fakeVoices,'sparkbot');
 assert.equal(naturalOnly.length,2);
 assert.equal(naturalOnly[0].voiceURI,'ana');
 assert.equal(pickKidFriendlyVoice(fakeVoices,'sparkbot','google-us')?.voiceURI,'google-us');

  const naturalText=formatForNaturalPeerSpeech('Let us move ×3 ➔ gate — We are ready! program SparkBot to win. Collect all 2/4 crystals and WAIT!');
  assert.ok(naturalText.includes("Let's"));
  assert.ok(naturalText.includes("We're"));
  assert.ok(naturalText.includes('3 times'));
  assert.ok(naturalText.includes(' to '));
  assert.ok(naturalText.includes('help me win'));
  assert.ok(naturalText.includes('Grab all 2 out of 4'));
  assert.ok(naturalText.includes('and wait!'));

  const exprClauses=segmentExpressiveClauses('Nice job! Ready to explore? Go right ahead.',0.95,1.04,'sparkbot','friendly');
  const chunks=buildFluentUtteranceChunks(exprClauses);
  assert.equal(chunks.length,3);
  assert.ok(chunks[1].pitch>chunks[2].pitch);

  assert.equal(isNativeChildVoice({name:'Microsoft Ana Online (Natural) - English (United States)'}),true);
  assert.equal(isNativeChildVoice({name:'Google US English'}),false);
  assert.equal(getVoiceQualityLabel({name:'Microsoft Ana Online (Natural) - English (United States)'}),'Kid');
  assert.equal(getVoiceQualityLabel({name:'Google US English'}),'Natural');
  assert.equal(getVoiceQualityLabel({name:'Samantha'}),'Device');

  assert.equal(getVoiceClipUrl('missing_clip_id'),null);
  registerVoiceClip('tut_build_budget','/audio/voice/tut_build_budget.mp3');
  assert.equal(getVoiceClipUrl('tut_build_budget'),'/audio/voice/tut_build_budget.mp3');
});


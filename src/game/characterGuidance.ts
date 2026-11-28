import type {LevelDef,PartId} from './types';
import type {MissionTutorialStepDef} from './missionTutorial';
import {getMissionObjectiveLabel,getSurveyStations} from './missionObjectives';
import {BOT_CHARACTERS,type BotCharacterId} from './customization';

function botName(charId?:BotCharacterId):string{
 return charId?BOT_CHARACTERS[charId].name:'SparkBot';
}

export function tutorialVoice(step:MissionTutorialStepDef):string{
 switch(step.id){
 case 'build_budget':return 'Hi, explorer! Let’s build our robot together. Tap Got it to start!';
 case 'build_wheels':return 'I need wheels to roll! '+step.actionHint+'.';
 case 'build_laser':return 'Let’s power up my front laser! '+step.actionHint+'.';
 case 'build_next_phase':return 'All geared up and ready! Tap the green arrow.';
 case 'code_add_move':return 'Time to code! '+step.actionHint+'.';
 case 'code_rail_review':return 'Nice sequence! Check your command blocks. Tap next when ready.';
 case 'code_run':return 'Ready, set, launch! Tap play and watch me roll.';
 default:return step.actionHint;
 }
}

export function missionVoice(level:LevelDef,charId?:BotCharacterId):string{
 const name=botName(charId);
 const stations=getSurveyStations(level);
 const intro=stations
  ?'Look for the glowing clock circles! Stop on each one and tap the clock command. Then roll to the flag! '
  :level.id===23&&level.isBonus&&!level.isDaily&&!level.isSandbox&&!level.isClassCode&&!level.isDebug
   ?'Two timing gates ahead! A cross means stop. An arrow means open. Use clock to wait safely! '
   :level.isDebug
    ?'Bug buster alert! Let us inspect the blocks and fix the bug together! '
    :'';
 const lead=charId?`${name} reporting for duty! `:'Ready, explorer? ';
 return lead+level.name+'! '+intro+(level.brief||getMissionObjectiveLabel(level));
}

export function chapterIntroVoice(chapterTitle:string,charId?:BotCharacterId):string{
 const name=botName(charId);
 return `New zone unlocked! ${chapterTitle}. ${name} is powered up and ready to explore!`;
}

export function buildVoice(part:PartId|null,name?:string,slot?:string,charId?:BotCharacterId):string{
 const hero=botName(charId);
 return part
  ?`Let’s attach ${name||part}! Tap the part, then tap the glowing ${slot||'robot slot'}.`
  :`${hero} is geared up and ready! Tap the green arrow to start coding.`;
}

export function retryVoice(clue:string,consecutiveFails=1,charId?:BotCharacterId):string{
 const hero=botName(charId);
 const opener=consecutiveFails>=2
  ?`${hero} knows you’ve got this! Let’s take it step by step. `
  :'Almost had it! Let’s try one quick tweak. ';
 return opener+clue;
}

export function victoryVoice(message?:string,hasNext=false,charId?:BotCharacterId,stars=3):string{
 const hero=botName(charId);
 const starLine=stars>=3?'Three shiny stars! ':stars===2?'Two bright stars! ':'';
 const core=message||`${hero} and you made a super team!`;
 return 'Woo hoo! '+starLine+core+(hasNext?' Ready for the next mission?':' Awesome engineering!');
}


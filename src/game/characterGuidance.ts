import type {LevelDef,PartId} from './types';
import type {MissionTutorialStepDef} from './missionTutorial';
import {getMissionObjectiveLabel,getSurveyStations} from './missionObjectives';
import {BOT_CHARACTERS,type BotCharacterId} from './customization';

function botName(charId?:BotCharacterId):string{
 return charId?BOT_CHARACTERS[charId].name:'SparkBot';
}

export function tutorialVoice(step:MissionTutorialStepDef):string{
 switch(step.id){
 case 'build_budget':return "Hey friend! Wanna build our bot together? Tap Got it, and let's jump in!";
 case 'build_wheels':return 'Ooh, I need wheels so we can roll! '+step.actionHint+'.';
 case 'build_laser':return "Now let's snap on my front laser! "+step.actionHint+'.';
 case 'build_next_phase':return "Awesome, we're all set! Tap that green arrow so we can code!";
 case 'code_add_move':return "Cool, now let's tell our bot where to go! "+step.actionHint+'.';
 case 'code_rail_review':return "Hey, look at our moves! Check your blocks, and tap next when you're ready.";
 case 'code_run':return "Ready, set, go! Hit play and let's watch it roll!";
 default:return step.actionHint;
 }
}

export function missionVoice(level:LevelDef,charId?:BotCharacterId):string{
 const name=botName(charId);
 const stations=getSurveyStations(level);
 const intro=stations
  ?'See those glowing clock circles? Stop on each one, tap the clock command, then roll right to the flag! '
  :level.id===23&&level.isBonus&&!level.isDaily&&!level.isSandbox&&!level.isClassCode&&!level.isDebug
   ?'Heads up, two timing gates ahead! Cross means wait, arrow means open, so use the clock to slip through! '
   :level.isDebug
    ?"Ooh, a mystery bug! Let's check the blocks and fix it together! "
    :'';
 const lead=charId?`Hey, I'm ${name}! Ready to play `:'Hey friend! Ready to play ';
 return lead+level.name+'? '+intro+(level.brief||getMissionObjectiveLabel(level));
}

export function chapterIntroVoice(chapterTitle:string,charId?:BotCharacterId):string{
 const name=botName(charId);
 return `Whoa, we made it to ${chapterTitle}! ${name}'s right here with you, let's go check it out!`;
}

export function buildVoice(part:PartId|null,name?:string,slot?:string,charId?:BotCharacterId):string{
 const hero=botName(charId);
 return part
  ?`Let's snap on ${name||part}! Tap it, then tap the glowing ${slot||'spot'}.`
  :`Awesome, ${hero}'s all geared up! Tap the green arrow so we can start!`;
}

export function retryVoice(clue:string,consecutiveFails=1,charId?:BotCharacterId):string{
 const hero=botName(charId);
 const opener=consecutiveFails>=2
  ?`Hey, ${hero} knows we've got this! Let's take it slow together. `
  :`Ooh, so close! ${hero} thinks one tiny tweak will do it. `;
 return opener+clue;
}

export function victoryVoice(message?:string,hasNext=false,charId?:BotCharacterId,stars=3):string{
 const hero=botName(charId);
 const starLine=stars>=3?'Three shiny stars! ':stars===2?'Two bright stars! ':'';
 const core=message||`You and ${hero} made such a great team!`;
 return 'Yay, we did it! '+starLine+core+(hasNext?' Wanna go try the next one?':' High five, buddy!');
}


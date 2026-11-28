import {computeChassisInfo,simulateProgram} from './simulator';
import type {ChassisGrid,CodeBlock,LevelDef,SimResult} from './types';

export type DriveAction='MOVE'|'JUMP'|'BOOST'|'WAIT';
export const DIRECT_DRIVE_IDS=[13,14,17,18,21,22,23] as const;
export function supportsDirectDrive(level:LevelDef){
 return level.isBonus===true && DIRECT_DRIVE_IDS.some(id=>id===level.id) &&
  !level.isDaily&&!level.isSandbox&&!level.isClassCode&&!level.isDebug&&!level.isPrototype &&
  (level.objective?.kind==='delivery'||level.objective?.kind==='collect'||level.objective?.kind==='survey');
}
export function availableDriveActions(level:LevelDef,chassis:ChassisGrid):DriveAction[]{
 const info=computeChassisInfo(chassis);
 const actions:DriveAction[]=[];
 if(info.hasDrive)actions.push('MOVE');
 if(info.hasThrusters)actions.push('JUMP');
 if(info.hasBooster)actions.push('BOOST');
 if(level.waitUnlocked)actions.push('WAIT');
 return actions;
}
export interface DriveSession {commands:CodeBlock[];result:SimResult|null;busy:boolean}
export function startDirectDrive():DriveSession{return {commands:[],result:null,busy:false};}
export function canContinueDrive(s:DriveSession){return !s.busy&&s.commands.length<128&&(!s.result||s.result.failCode==='short');}
export function appendDriveAction(level:LevelDef,chassis:ChassisGrid,s:DriveSession,action:DriveAction):DriveSession|null{
 if(!supportsDirectDrive(level)||!canContinueDrive(s)||!availableDriveActions(level,chassis).includes(action))return null;
 const commands=[...s.commands,{id:'drive-'+(s.commands.length+1),type:action}];
 const result=simulateProgram(level,chassis,commands);
 // Re-simulate only for rules; the renderer animates only the new suffix.
 if(result.events.length!==commands.length)return null;
 return {commands,result,busy:true};
}

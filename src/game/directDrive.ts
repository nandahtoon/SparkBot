import {computeChassisInfo,simulateProgram,supportsDirectDrive} from './simulator';
import type {ChassisGrid,CodeBlock,LevelDef,SimResult} from './types';

export type DriveAction='MOVE'|'JUMP'|'BOOST'|'WAIT'|'BACK'|'BACK_JUMP';
export {DIRECT_DRIVE_IDS,supportsDirectDrive} from './simulator';
export function availableDriveActions(level:LevelDef,chassis:ChassisGrid,position=0):DriveAction[]{
 const info=computeChassisInfo(chassis);
 const actions:DriveAction[]=[];
 if(info.hasDrive)actions.push('MOVE');
 if(info.hasThrusters)actions.push('JUMP');
 if(info.hasBooster)actions.push('BOOST');
 if(level.waitUnlocked)actions.push('WAIT');
 if(supportsDirectDrive(level)&&position>=1&&info.hasDrive)actions.push('BACK');
 if(supportsDirectDrive(level)&&position>=2&&info.hasThrusters)actions.push('BACK_JUMP');
 return actions;
}
export interface DriveSession {commands:CodeBlock[];result:SimResult|null;busy:boolean}
export function startDirectDrive():DriveSession{return {commands:[],result:null,busy:false};}
export function canContinueDrive(s:DriveSession){return !s.busy&&s.commands.length<128&&(!s.result||s.result.failCode==='short');}
export function appendDriveAction(level:LevelDef,chassis:ChassisGrid,s:DriveSession,action:DriveAction):DriveSession|null{
 if(!supportsDirectDrive(level)||!canContinueDrive(s)||!availableDriveActions(level,chassis,s.result?.finalPos??0).includes(action))return null;
 const type=action==='BACK'?'MOVE':action==='BACK_JUMP'?'JUMP':action;
 const command:CodeBlock={id:'drive-'+(s.commands.length+1),type,...(action==='BACK'||action==='BACK_JUMP'?{direction:'backward' as const}:{})};
 const commands=[...s.commands,command];
 const result=simulateProgram(level,chassis,commands);
 // Re-simulate only for rules; the renderer animates only the new suffix.
 if(result.events.length!==commands.length)return null;
 return {commands,result,busy:true};
}

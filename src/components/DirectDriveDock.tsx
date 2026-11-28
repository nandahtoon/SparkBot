import React from 'react';
import {ArrowUp,ArrowUpRight,ArrowDown,ArrowDownLeft,Zap,Clock,RotateCcw,Code2} from 'lucide-react';
import {availableDriveActions,canContinueDrive,type DriveAction,type DriveSession} from '../game/directDrive';
import {getCollectionRequirement,getMissionObjectiveLabel,getSurveyProgress,getSurveyStations} from '../game/missionObjectives';
import type {LevelDef,ChassisGrid} from '../game/types';
import {SignalPatternGuide} from './SignalPatternGuide';
const controls=[{action:'MOVE',label:'Move',Icon:ArrowUp},{action:'JUMP',label:'Jump',Icon:ArrowUpRight},{action:'BOOST',label:'Boost',Icon:Zap},{action:'WAIT',label:'Wait',Icon:Clock},{action:'BACK',label:'Back',Icon:ArrowDown},{action:'BACK_JUMP',label:'Back jump',Icon:ArrowDownLeft}] as const;
export function DirectDriveDock({level,chassis,session,onAction,onReset,onExit,onUseCode}:{level:LevelDef;chassis:ChassisGrid;session:DriveSession;onAction:(a:DriveAction)=>void;onReset:()=>void;onExit:()=>void;onUseCode:()=>void}){
 const result=session.result,allowed=availableDriveActions(level,chassis,result?.finalPos??0),ready=canContinueDrive(session);
 const target=getCollectionRequirement(level),stations=getSurveyStations(level);
 const collected=new Set(result?.events.flatMap(e=>e.newCrystals)??[]);
 const position=result?.finalPos??0;
 const message=session.busy?'SparkBot is moving…':result?.status==='win'?'Mission complete!':result&&result.failCode!=='short'?(result.failReason||'Try again from the start.'):'Choose your next move.';
 return <div className="pointer-events-none safe-bottom fixed inset-x-0 bottom-0 z-20 flex justify-center px-2 pb-2">
  <section data-testid="direct-drive-dock" aria-label="Direct robot controls" className="pointer-events-auto w-full max-w-lg rounded-2xl border border-sky-400/70 bg-slate-950/95 p-2 text-slate-100 shadow-2xl">
   <div className="flex items-center justify-between gap-1"><h2 className="text-sm font-black text-sky-200">Drive SparkBot</h2><span className="text-xs font-bold">Tile {result?.finalPos??0}/{level.track.length-1}</span></div>
   <p className="text-xs text-sky-100">{getMissionObjectiveLabel(level,true)}</p>
   <div className="flex flex-wrap gap-x-3 text-xs font-semibold text-emerald-200" aria-live="polite">
    {target!==null&&<span>Crystals {result?.collectedCrystals??0}/{target}</span>}
    {stations&&<span>Observations {getSurveyProgress(level,result?.events??[])}/{stations.length}</span>}
   </div>
   <div className="my-1 flex items-center gap-0.5 overflow-x-auto pb-1" aria-label="Route overview">{level.track.map((tile,i)=><span key={i} title={'Tile '+i+' '+tile.type+(tile.crystal?(collected.has(i)?', collected':', sample waiting'):'')} aria-current={i===position?'location':undefined} className={'flex min-w-6 flex-1 items-center justify-center rounded border text-xs font-bold '+(i===position?'border-sky-300 bg-sky-500 text-slate-950':tile.type==='gap'?'border-slate-700 bg-black text-slate-400':tile.crystal&&!collected.has(i)?'border-amber-400 bg-amber-950 text-amber-200':'border-slate-700 bg-slate-800 text-slate-200')}>{i===position?'🤖':tile.type==='gap'?'×':tile.crystal?(collected.has(i)?'✓':'◆'):i===level.track.length-1?'⚑':'·'}</span>)}</div>
   {level.hazards&&<SignalPatternGuide hazards={level.hazards} tick={result?.finalTick??0}/>}
   <div role="group" aria-label="Movement" className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">{controls.map(({action,label,Icon})=><button key={action} type="button" disabled={!ready||!allowed.includes(action)} onClick={()=>onAction(action)} className="flex min-h-12 flex-col items-center justify-center rounded-xl border border-sky-300 bg-sky-400 px-1 text-xs font-black text-slate-950 disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-400"><Icon className="h-5 w-5" aria-hidden="true"/>{label}</button>)}</div>
   <p className="hidden text-[10px] text-slate-400 sm:block">Keyboard: ↑ Move · ↓ Back · J Jump · K Back jump · B Boost · W Wait</p>
   <p role="status" className="mt-1 min-h-4 text-xs text-amber-100">{message}</p>
   <div className="mt-1 flex flex-wrap gap-1.5"><button type="button" onClick={onReset} disabled={session.busy} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-500 text-xs font-bold disabled:opacity-50"><RotateCcw className="h-4 w-4" aria-hidden="true"/>Restart</button><button type="button" onClick={onExit} disabled={session.busy} className="min-h-11 flex-1 rounded-lg border border-slate-500 text-xs font-bold disabled:opacity-50">Back to code</button><button type="button" onClick={onUseCode} disabled={session.busy||!session.commands.length} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-400 text-xs font-bold disabled:opacity-50"><Code2 className="h-4 w-4" aria-hidden="true"/>Use moves as code</button></div>
  </section>
 </div>;
}

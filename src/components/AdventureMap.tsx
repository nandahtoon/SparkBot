import React,{useState} from 'react';
import { Bot,Check,Lock,Star,Flag,Gem,Play,ArrowRight } from 'lucide-react';
import { buildMainGameSnapshot } from '../game/mainGameFoundation';
import type { AdventureSave } from '../game/adventureMap';
import { getLevelById } from '../game/levels';
import {requiresSpatialExpedition} from '../game/energyExpedition';
import { getMissionObjectiveLabel } from '../game/missionObjectives';
import { getBiomeForLevel } from '../game/biomes';
import { getWorldArchitecture } from '../game/worldArchitecture';
import { CharacterVoiceButton } from './CharacterVoiceButton';

const landmarks=['⚙️','🏜️','💎','🏰','⚡','🌊'];
const positions=[{x:25,y:16},{x:75,y:16},{x:75,y:50},{x:25,y:50},{x:25,y:84},{x:75,y:84}];

export function AdventureMap({save,currentLevelId,onSelectLevel,muted}:{save:AdventureSave;currentLevelId:number;onSelectLevel:(id:number)=>void;muted:boolean}){
 const model=buildMainGameSnapshot(save),chapters=model.chapters;
 const current=model.recommendedMissionId??currentLevelId;
 const initial=chapters.find(c=>c.missions.some(m=>m.id===currentLevelId))??chapters[0];
 const [selected,setSelected]=useState(initial.id);
 const [selectedMission,setSelectedMission]=useState(currentLevelId);
 const chapter=chapters.find(c=>c.id===selected)??initial;
 const mission=chapter.missions.find(m=>m.id===selectedMission)??chapter.missions.find(m=>m.id===current)??chapter.missions.find(m=>m.unlocked&&m.stars===0)??chapter.missions[0];
 const level=getLevelById(mission.id)!;
 const world=getBiomeForLevel(level);
 const completed=model.completedMissions;
 const next=model.chapters.flatMap(c=>c.missions).find(m=>m.id===model.recommendedMissionId);
 const chooseChapter=(id:typeof initial.id)=>{
  const c=chapters.find(ch=>ch.id===id)!;
  setSelected(id);
  setSelectedMission((c.missions.find(m=>m.id===current)??c.missions.find(m=>m.unlocked&&m.stars===0)??c.missions[0]).id);
 };
 return <section data-testid="interactive-world-map" aria-label="Adventure world map" className="space-y-2 rounded-2xl bg-slate-950 p-2">
  <div className="flex items-center justify-between gap-2">
   <div><h3 className="text-sm font-black text-white">Your Journey</h3><p className="text-xs text-sky-200">{completed}/{model.totalMissions} missions complete</p></div>
   <CharacterVoiceButton id="adventure_map_voice" text={next&&completed<model.totalMissions?`Your next mission is ${next.name}. Explore the worlds, then choose a mission.`:'Choose a mission to explore again.'} muted={muted}/>
  </div>
  <div className="h-2 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label="Campaign completion" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={model.totalMissions}><div className="h-full rounded-full bg-emerald-400" style={{width:(completed/model.totalMissions*100)+'%'}}/></div>
  <div data-testid="connected-chapter-journey" aria-label="Six connected chapter destinations" className="relative isolate h-[300px] overflow-hidden rounded-2xl border border-sky-800 bg-gradient-to-br from-sky-950 via-slate-900 to-teal-950 sm:h-[330px]">
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
    <path d="M25 16 H75 V50 H25 V84 H75" fill="none" stroke="#0f172a" strokeWidth="5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    {positions.slice(1).map((p,i)=>{const prev=positions[i];const done=chapters[i].missions.every(m=>m.stars>0);return <path key={i} d={`M${prev.x} ${prev.y} L${p.x} ${p.y}`} stroke={done?'#34d399':'#64748b'} strokeWidth="3" strokeDasharray={done?undefined:'5 5'} vectorEffect="non-scaling-stroke" fill="none"/>;})}
   </svg>
   {chapters.map((ch,i)=>{const p=positions[i],done=ch.missions.filter(m=>m.stars>0).length,here=ch.missions.some(m=>m.id===current);return <button key={ch.id} type="button" onClick={()=>chooseChapter(ch.id)} aria-pressed={ch.id===chapter.id} aria-label={`Chapter ${ch.id}, ${ch.title}, ${done} of ${ch.missions.length} complete${here?', next mission':''}`} className="absolute flex w-[43%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-xl border-2 bg-slate-950/95 px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-white" style={{left:p.x+'%',top:p.y+'%',borderColor:ch.id===chapter.id?ch.accent:done===ch.missions.length?'#34d399':'#475569'}}>
    <span aria-hidden="true" className="text-xl leading-none">{landmarks[i]}</span><span className="text-[10px] font-black text-white">Chapter {ch.id}</span>
    <span className="text-[10px] font-bold leading-tight text-slate-100">{ch.title}</span>
    <span className="flex items-center gap-1 text-[10px] font-black text-sky-200">{here&&<Bot className="h-3 w-3 text-amber-300"/>}{done}/{ch.missions.length}{done===ch.missions.length&&<Check className="h-3 w-3 text-emerald-300"/>}</span>
   </button>;})}
  </div>
  <div className="flex items-center justify-between gap-1"><h4 className="text-sm font-black text-white">{chapter.title}</h4><span className="text-[10px] text-slate-300">Choose a stop</span></div>
  <div className="flex items-center gap-1" aria-label="Chapter mission stops">
   {chapter.missions.map((m,i)=><React.Fragment key={m.id}>{i>0&&<span className="h-0.5 flex-1 bg-slate-600" aria-hidden="true"/>}<button type="button" aria-pressed={mission.id===m.id} aria-label={`Mission ${m.id}: ${m.name}, ${m.unlocked?m.stars+' stars':'locked'}`} onClick={()=>setSelectedMission(m.id)} className={'flex min-h-12 min-w-11 flex-col items-center justify-center rounded-xl border-2 px-1 text-xs font-black '+(mission.id===m.id?'border-sky-300 bg-sky-900 text-white':'border-slate-600 bg-slate-800 text-slate-200')}>
    {!m.unlocked?<Lock className="h-4 w-4"/>:m.stars>0?<Check className="h-4 w-4 text-emerald-300"/>:m.id===current?<Bot className="h-4 w-4 text-amber-300"/>:<Flag className="h-4 w-4"/>}{m.id}
   </button></React.Fragment>)}
  </div>
  <div data-testid="selected-mission-preview" className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-2">
   <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><h4 className="font-black text-white">Level {mission.id} · {mission.name}</h4><p className="text-xs text-sky-200">{world.name} · {getWorldArchitecture(world.id).landmark}</p></div><CharacterVoiceButton id={'journey_goal_'+mission.id} text={level.brief+' '+getMissionObjectiveLabel(level)} muted={muted}/></div>
   <p className="text-xs text-slate-100">{getMissionObjectiveLabel(level)}</p>
   <p className="text-xs text-sky-200">{mission.learning?.goal}</p>
   {requiresSpatialExpedition(level)?<div className="rounded-lg bg-emerald-950 p-2 text-xs font-bold text-emerald-100">🌍 Free exploration · Start directly in the world</div>:<div className="flex gap-0.5 overflow-x-auto" aria-label="Actual mission track preview">{level.track.map((tile,i)=><span key={i} aria-label={`Tile ${i}, ${tile.type}${tile.crystal?', sample':''}`} className={'flex h-7 min-w-5 flex-1 items-center justify-center rounded border text-xs '+(tile.type==='gap'?'border-dashed border-slate-500 bg-black':tile.type==='mud'?'border-amber-700 bg-amber-950':tile.type==='ramp'?'border-violet-500 bg-violet-950':'border-sky-700 bg-sky-950')}>{tile.type==='start'?<Bot className="h-3.5 w-3.5 text-amber-200"/>:tile.type==='gate'?<Flag className="h-3.5 w-3.5 text-emerald-300"/>:tile.crystal?<Gem className="h-3 w-3 text-cyan-200"/>:tile.type==='gap'?'×':tile.type==='ramp'?'↗':tile.type==='mud'?'≈':'·'}</span>)}</div>}
   <div className="flex items-center justify-between gap-2 text-xs text-slate-300"><span>{requiresSpatialExpedition(level)?'3D adventure':(level.track.length-1)+' track intervals'} · {mission.stars}/3 stars</span><span className="flex gap-0.5" aria-hidden="true">{[1,2,3].map(n=><Star key={n} className={'h-3.5 w-3.5 '+(n<=mission.stars?'fill-amber-300 text-amber-300':'text-slate-500')}/>)}</span></div>
   <button type="button" disabled={!mission.unlocked} onClick={()=>{if(mission.unlocked)onSelectLevel(mission.id);}} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-2 font-black text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">{mission.unlocked?<Play className="h-5 w-5 fill-current"/>:<Lock className="h-5 w-5"/>}{!mission.unlocked?'Locked · Complete earlier missions':mission.stars>0?'Replay Mission':'Start Mission'}{mission.unlocked&&<ArrowRight className="h-4 w-4"/>}</button>
  </div>
 </section>;
}

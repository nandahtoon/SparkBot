// Main campaign gate for the existing spatial renderer. No new mission ID or save schema.
import type {LevelDef,SimResult,CodeBlock,ChassisGrid,SaveProfile} from './types';
import {isMissionComplete} from './missionObjectives';
import {PLANET_CORES,type PlanetAdventureMetrics} from './planetAdventure';

export function requiresEnergyExpedition(level:LevelDef):boolean{
 return level.id===17&&level.isBonus===true&&level.objective?.kind==='collect'&&
 !level.isPrototype&&!level.isDebug&&!level.isDaily&&!level.isSandbox&&!level.isClassCode;
}
export function requiresRescueExpedition(level:LevelDef):boolean{
 return level.id===13&&level.isBonus===true&&level.objective?.kind==='delivery'&& !level.isPrototype&&!level.isDebug&&!level.isDaily&&!level.isSandbox&&!level.isClassCode;
}
export function requiresSupplyExpedition(level:LevelDef):boolean{
 return level.id===18&&level.isBonus===true&&level.objective?.kind==='delivery'&&!level.isPrototype&&!level.isDebug&&!level.isDaily&&!level.isSandbox&&!level.isClassCode;
}
export function requiresSpatialExpedition(level:LevelDef){return requiresEnergyExpedition(level)||requiresRescueExpedition(level)||requiresSupplyExpedition(level);}
export interface EnergyExpeditionSession {
 levelId:number;
 route:SimResult|null;
 drivenCommands?:CodeBlock[];
}
export function beginEnergyExpedition(level:LevelDef,route:SimResult,drivenCommands?:CodeBlock[]):EnergyExpeditionSession|null{
 if(!requiresSpatialExpedition(level)||!isMissionComplete(level,route))return null;
 return {levelId:level.id,route,drivenCommands};
}
// Direct entry is a real spatial play session, never a synthetic successful code run.
export function createSpatialEntry(level:LevelDef):EnergyExpeditionSession|null{
 return requiresSpatialExpedition(level)?{levelId:level.id,route:null}:null;
}
export function spatialStarterChassis(level:LevelDef):ChassisGrid{
 return [[null,null,null],[null,null,level.id===17?'laser':'thrusters'],[null,level.id===17?'wheels':'treads',null]];
}
export function awardSpatialClear(prev:SaveProfile,level:LevelDef,session:EnergyExpeditionSession,metrics:PlanetAdventureMetrics):SaveProfile{
 if(session.route!==null||!canFinishEnergyExpedition(level,session,metrics))return prev;
 const old=prev.bonusStars[level.id];
 const alreadyCleared=(typeof old==='number'?old:old?.stars??0)>0;
 return {...prev,bonusStars:{...prev.bonusStars,[level.id]:{stars:3,bonusStar:typeof old==='object'?old.bonusStar:false}},totalBolts:prev.totalBolts+(alreadyCleared?0:50),passes:prev.passes+(alreadyCleared?0:1)};
}
export function canFinishEnergyExpedition(level:LevelDef,session:EnergyExpeditionSession,metrics:PlanetAdventureMetrics):boolean{
 if(!requiresSpatialExpedition(level)||session.levelId!==level.id||(session.route!==null&&!isMissionComplete(level,session.route))||metrics.status!=='won')return false;
 if(requiresRescueExpedition(level))return metrics.rescuePhase==='complete'&&!metrics.supply;
 if(requiresSupplyExpedition(level))return !metrics.rescuePhase&&metrics.supply?.cargo===null&&metrics.supply.delivered.length===2&&metrics.supply.delivered.includes('medicine')&&metrics.supply.delivered.includes('tools');
 return metrics.supply===undefined&&metrics.rescuePhase===undefined&&metrics.gateUnlocked&&metrics.totalCores===PLANET_CORES.length&&metrics.coresCollected===PLANET_CORES.length;
}

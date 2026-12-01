// Main campaign gate for the existing spatial renderer. No new mission ID or save schema.
import type {LevelDef,SimResult,CodeBlock,ChassisGrid,SaveProfile} from './types';
import {isMissionComplete} from './missionObjectives';
import {PLANET_CORES,type PlanetAdventureMetrics} from './planetAdventure';

import { stormComplete } from './stormGuardian';
import { currentComplete } from './spatialCurrent';
import { aquaComplete } from './spatialAqua';
import { allTideSamples } from './spatialTideSurvey';
import { getSpatialMissionKind } from './spatialMissionPolicy';

export const requiresEnergyExpedition = (level: LevelDef) => getSpatialMissionKind(level) === 'energy';
export const requiresRescueExpedition = (level: LevelDef) => getSpatialMissionKind(level) === 'rescue';
export const requiresSupplyExpedition = (level: LevelDef) => getSpatialMissionKind(level) === 'supply';
export const requiresSpatialExpedition = (level: LevelDef) => getSpatialMissionKind(level) !== undefined;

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
 return [[null,null,null],[null,null,(level.id===17||level.id===23)?'laser':'thrusters'],[null,(level.id===17||level.id===23)?'wheels':'treads',null]];
}
export function awardSpatialClear(prev:SaveProfile,level:LevelDef,session:EnergyExpeditionSession,metrics:PlanetAdventureMetrics):SaveProfile{
 if(session.route!==null||!canFinishEnergyExpedition(level,session,metrics))return prev;
 const old=prev.bonusStars[level.id];
 const alreadyCleared=(typeof old==='number'?old:old?.stars??0)>0;
 return {...prev,bonusStars:{...prev.bonusStars,[level.id]:{stars:3,bonusStar:typeof old==='object'?old.bonusStar:false}},totalBolts:prev.totalBolts+(alreadyCleared?0:50),passes:prev.passes+(alreadyCleared?0:1)};
}
export function canFinishEnergyExpedition(level:LevelDef,session:EnergyExpeditionSession,metrics:PlanetAdventureMetrics):boolean{
 if(!requiresSpatialExpedition(level)||session.levelId!==level.id||(session.route!==null&&!isMissionComplete(level,session.route))||metrics.status!=='won')return false;
 if(getSpatialMissionKind(level)==='current')return !metrics.aqua&&!metrics.tide&&!metrics.supply&&!metrics.rescuePhase&&!!metrics.current&&currentComplete(metrics.current);
 if(metrics.current)return false;
 if(getSpatialMissionKind(level)==='aqua')return !metrics.tide&&!metrics.supply&&!metrics.rescuePhase&&!!metrics.aqua&&aquaComplete(metrics.aqua);
 if(metrics.aqua)return false;
 if(getSpatialMissionKind(level)==='tide')return !metrics.supply&&!metrics.rescuePhase&&!!metrics.tide&&allTideSamples(metrics.tide)&&metrics.tide.uploaded;
 if(metrics.tide)return false;
 if(requiresRescueExpedition(level))return metrics.rescuePhase==='complete'&&!metrics.supply;
 if(requiresSupplyExpedition(level))return !metrics.rescuePhase&&metrics.supply?.cargo===null&&metrics.supply.delivered.length===2&&metrics.supply.delivered.includes('medicine')&&metrics.supply.delivered.includes('tools');
 return metrics.supply===undefined&&metrics.rescuePhase===undefined&&metrics.gateUnlocked&&metrics.totalCores===PLANET_CORES.length&&metrics.coresCollected===PLANET_CORES.length&&!!metrics.storm&&stormComplete(metrics.storm);
}

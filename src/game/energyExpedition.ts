// Main campaign gate for the existing spatial renderer. No new mission ID or save schema.
import type {LevelDef,SimResult,CodeBlock} from './types';
import {isMissionComplete} from './missionObjectives';
import {PLANET_CORES,type PlanetAdventureMetrics} from './planetAdventure';

export function requiresEnergyExpedition(level:LevelDef):boolean{
 return level.id===17&&level.isBonus===true&&level.objective?.kind==='collect'&&
 !level.isPrototype&&!level.isDebug&&!level.isDaily&&!level.isSandbox&&!level.isClassCode;
}
export interface EnergyExpeditionSession {
 levelId:number;
 route:SimResult;
 drivenCommands?:CodeBlock[];
}
export function beginEnergyExpedition(level:LevelDef,route:SimResult,drivenCommands?:CodeBlock[]):EnergyExpeditionSession|null{
 if(!requiresEnergyExpedition(level)||!isMissionComplete(level,route))return null;
 return {levelId:level.id,route,drivenCommands};
}
export function canFinishEnergyExpedition(level:LevelDef,session:EnergyExpeditionSession,metrics:PlanetAdventureMetrics):boolean{
 return requiresEnergyExpedition(level)&&session.levelId===level.id&&isMissionComplete(level,session.route)&&
 metrics.status==='won'&&metrics.gateUnlocked&&metrics.totalCores===PLANET_CORES.length&&metrics.coresCollected===PLANET_CORES.length;
}

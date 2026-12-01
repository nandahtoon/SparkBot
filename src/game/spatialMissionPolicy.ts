import type { LevelDef } from './types';

export type SpatialMissionKind = 'rescue' | 'energy' | 'supply' | 'tide' | 'aqua' | 'current';

interface SpatialMissionConfig {
  readonly kind: SpatialMissionKind;
  readonly id: number;
  readonly routeObjective: 'delivery' | 'collect' | 'survey';
  readonly title: string;
  readonly goal: string;
  readonly victory: string;
}

const MISSIONS: readonly SpatialMissionConfig[] = [
  { kind: 'rescue', id: 13, routeObjective: 'delivery', title: 'Level 13 · Robot Rescue', goal: 'Find a tool, repair the relay and bring the lost robot home.', victory: 'Relay repaired and lost robot safely returned home!' },
  { kind: 'energy', id: 17, routeObjective: 'collect', title: 'Level 17 · Energy Expedition', goal: 'Explore the crater, recover five cores, stabilize three guardian pads and reach the exit.', victory: 'All five expedition cores recovered!' },
  { kind: 'supply', id: 18, routeObjective: 'delivery', title: 'Level 18 · Village Supply Run', goal: 'Deliver medicine to the clinic and tools to the workshop.', victory: 'Medicine and tools delivered to both villages!' },
  { kind: 'tide', id: 21, routeObjective: 'collect', title: 'Level 21 · Tide Sampling Bay', goal: 'Scan five reef samples and upload the research at the dock.', victory: 'All five reef samples scanned and research uploaded!' },
  { kind: 'aqua', id: 22, routeObjective: 'survey', title: 'Level 22 · Aqua SparkBot', goal: 'Deploy Aqua Form, observe three stations, collect three samples at different depths and return to the dock.', victory: 'All reef observations and samples uploaded!' },
  {kind:'current',id:23,routeObjective:'delivery',title:'Level 23 · Tidal Current Challenge',goal:'Watch three repeating tide signals, cross each open gate, and deliver supplies to the ocean station.',victory:'All three tide gates crossed and supplies delivered!'}
];

export function isCampaignBonus(level: LevelDef): boolean {
  return level.isBonus === true && !level.isPrototype && !level.isDebug &&
    !level.isDaily && !level.isSandbox && !level.isClassCode;
}

export function getSpatialMission(level: LevelDef): SpatialMissionConfig | undefined {
  if (!isCampaignBonus(level)) return undefined;
  return MISSIONS.find(m => m.id === level.id && m.routeObjective === level.objective?.kind);
}

export function getSpatialMissionKind(level: LevelDef): SpatialMissionKind | undefined {
  return getSpatialMission(level)?.kind;
}

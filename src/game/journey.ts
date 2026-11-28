import { getLevelById } from './levels';
import { getBiomeForLevel } from './biomes';
import type { LevelDef } from './types';
import type { AdventureSave } from './adventureMap';
import { getWorldArchitecture } from './worldArchitecture';
import {
  requiresEnergyExpedition,
  requiresRescueExpedition,
  requiresSpatialExpedition,
  requiresSupplyExpedition
} from './energyExpedition';
import { getMissionObjectiveLabel, getSurveyStations } from './missionObjectives';
import { supportsDirectDrive } from './simulator';
import { getCampaignStars } from './missionCurriculum';
import {
  getUnlockedFactCardsForLevel,
  STEM_FACT_CARDS,
  type StoryChapterId
} from './educationStrategy';

export type SpatialExpeditionKind = 'rescue' | 'crater' | 'supply';
export type ChapterProgressionKind = 'core' | 'mixed' | 'open';

export interface MissionHazardSummary {
  id: string;
  kind: 'laser_gate' | 'patrol_drone';
  tiles: number[];
  period?: number;
}

export interface MissionPreviewMeta {
  spatialKind: SpatialExpeditionKind | null;
  spatialLabel: string | null;
  directDrive: boolean;
  hazards: MissionHazardSummary[];
  surveyStations: number[];
  factCard: { id: string; title: string; unlocked: boolean } | null;
  progressionKind: 'core' | 'open';
  bonusStarEarned: boolean;
  firstClearBolts: number | null;
}

export interface ChapterJourneyMeta {
  shortTitle: string;
  progressionKind: ChapterProgressionKind;
  progressionLabel: string;
  factCardsEarned: number;
  factCardsTotal: number;
  bonusStarsEarned: number;
  bonusStarsTotal: number;
  spatialCount: number;
}

const CHAPTER_SHORT_TITLES: Record<StoryChapterId, string> = {
  1: 'Junkyard',
  2: 'Swamp & Sky',
  3: 'Starport',
  4: 'Citadel',
  5: 'Energy Hub',
  6: 'Ocean Lab'
};

export function getSpatialExpeditionKind(level: LevelDef): SpatialExpeditionKind | null {
  if (requiresRescueExpedition(level)) return 'rescue';
  if (requiresEnergyExpedition(level)) return 'crater';
  if (requiresSupplyExpedition(level)) return 'supply';
  return null;
}

export function getSpatialExpeditionLabel(kind: SpatialExpeditionKind | null): string | null {
  if (kind === 'rescue') return '3D Rescue & Relay';
  if (kind === 'crater') return '3D Crater Hunt';
  if (kind === 'supply') return '3D Supply Run';
  return null;
}

export function getLevelHazardSummaries(level: LevelDef): MissionHazardSummary[] {
  if (!Array.isArray(level.hazards) || level.hazards.length === 0) return [];
  return level.hazards.map((hz) => {
    if (hz.kind === 'laser_gate') {
      return {
        id: hz.id,
        kind: 'laser_gate',
        tiles: [hz.tileIndex],
        period: hz.period
      };
    }
    const minTile = Math.min(hz.minTile, hz.maxTile);
    const maxTile = Math.max(hz.minTile, hz.maxTile);
    const tiles: number[] = [];
    for (let t = minTile; t <= maxTile; t++) tiles.push(t);
    return {
      id: hz.id,
      kind: 'patrol_drone',
      tiles
    };
  });
}

export function getMissionPreviewMeta(level: LevelDef, save?: AdventureSave): MissionPreviewMeta {
  const spatialKind = getSpatialExpeditionKind(level);
  const spatialLabel = getSpatialExpeditionLabel(spatialKind);
  const linkedCard = getUnlockedFactCardsForLevel(level.id)[0] ?? null;
  const unlockedSet = new Set(save?.unlockedFactIds ?? []);
  const bonusRecord = level.isBonus ? save?.bonusStars?.[level.id] : undefined;
  const bonusStarEarned = typeof bonusRecord === 'object' ? Boolean(bonusRecord.bonusStar) : false;
  const cleared = save ? getCampaignStars(save, level) > 0 : false;

  return {
    spatialKind,
    spatialLabel,
    directDrive: supportsDirectDrive(level),
    hazards: getLevelHazardSummaries(level),
    surveyStations: getSurveyStations(level) ?? [],
    factCard: linkedCard
      ? {
          id: linkedCard.id,
          title: linkedCard.title,
          unlocked: unlockedSet.has(linkedCard.id)
        }
      : null,
    progressionKind: level.isBonus ? 'open' : 'core',
    bonusStarEarned,
    firstClearBolts: spatialKind && !cleared ? 50 : null
  };
}

export function getChapterJourneyMeta(
  chapterId: StoryChapterId,
  levelIds: number[],
  save?: AdventureSave
): ChapterJourneyMeta {
  const levels = levelIds.map((id) => getLevelById(id)).filter((l): l is LevelDef => Boolean(l));
  const coreCount = levels.filter((l) => !l.isBonus).length;
  const bonusLevels = levels.filter((l) => Boolean(l.isBonus));
  const progressionKind: ChapterProgressionKind =
    bonusLevels.length === 0 ? 'core' : coreCount === 0 ? 'open' : 'mixed';
  const progressionLabel =
    progressionKind === 'core'
      ? 'Story Core'
      : progressionKind === 'mixed'
        ? 'Core + Open'
        : 'Open Play';

  const unlockedSet = new Set(save?.unlockedFactIds ?? []);
  const chapterCards = STEM_FACT_CARDS.filter((card) =>
    card.triggerLevelIds.some((id) => levelIds.includes(id))
  );
  const factCardsEarned = chapterCards.filter((card) => unlockedSet.has(card.id)).length;

  let bonusStarsEarned = 0;
  for (const lvl of bonusLevels) {
    const rec = save?.bonusStars?.[lvl.id];
    if (typeof rec === 'object' && rec.bonusStar) bonusStarsEarned++;
  }

  return {
    shortTitle: CHAPTER_SHORT_TITLES[chapterId] ?? `Chapter ${chapterId}`,
    progressionKind,
    progressionLabel,
    factCardsEarned,
    factCardsTotal: chapterCards.length,
    bonusStarsEarned,
    bonusStarsTotal: bonusLevels.length,
    spatialCount: levels.filter((l) => requiresSpatialExpedition(l)).length
  };
}

export function getNextCampaignLevel(level:LevelDef|null|undefined):LevelDef|null{
 if(!level||level.isPrototype||level.isDebug||level.isDaily||level.isSandbox||level.isClassCode||!getLevelById(level.id))return null;
 return getLevelById(level.id+1)??null;
}

export function getJourneyPreview(level:LevelDef){
 const next=getNextCampaignLevel(level);
 if(!next)return null;
 const spatialKind=getSpatialExpeditionKind(next);
 return {
  id:next.id,
  name:next.name,
  biome:getBiomeForLevel(next).id,
  world:getBiomeForLevel(next).name,
  landmark:getWorldArchitecture(getBiomeForLevel(next).id).landmark,
  track:next.track.map(tile=>({type:tile.type,crystal:tile.crystal})),
  spatialKind,
  spatialLabel:getSpatialExpeditionLabel(spatialKind),
  directDrive:supportsDirectDrive(next),
  hazards:getLevelHazardSummaries(next),
  surveyStations:getSurveyStations(next)??[],
  objectiveLabel:getMissionObjectiveLabel(next)
 };
}
export type JourneyPreview=NonNullable<ReturnType<typeof getJourneyPreview>>;

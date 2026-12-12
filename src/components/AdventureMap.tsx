import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Check,
  Compass,
  Eye,
  Flag,
  Gem,
  LifeBuoy,
  Lock,
  Navigation,
  Package,
  Play,
  Star,
  Zap
} from 'lucide-react';
import { buildMainGameSnapshot } from '../game/mainGameFoundation';
import type { AdventureSave } from '../game/adventureMap';
import { getLevelById } from '../game/levels';
import { requiresSpatialExpedition } from '../game/energyExpedition';
import { getMissionObjectiveLabel } from '../game/missionObjectives';
import { getBiomeForLevel } from '../game/biomes';
import { getOceanPresentation } from '../game/oceanPresentation';
import { getChapterJourneyMeta, getMissionPreviewMeta, getDestinationLandmark } from '../game/journey';
import { OceanDestinationArt } from './OceanDestinationArt';
import type { StoryChapterId } from '../game/educationStrategy';
import { CharacterVoiceButton } from './CharacterVoiceButton';

const landmarks = ['⚙️', '🏜️', '💎', '🏰', '⚡', '🌊'];
const positions = [
  { x: 25, y: 17 },
  { x: 75, y: 17 },
  { x: 75, y: 50 },
  { x: 25, y: 50 },
  { x: 25, y: 83 },
  { x: 75, y: 83 }
];

export function AdventureMap({
  save,
  currentLevelId,
  onSelectLevel,
  muted
}: {
  save: AdventureSave;
  currentLevelId: number;
  onSelectLevel: (id: number) => void;
  muted: boolean;
}) {
  const model = buildMainGameSnapshot(save);
  const chapters = model.chapters;
  const current = model.recommendedMissionId ?? currentLevelId;
  const initial = chapters.find((c) => c.missions.some((m) => m.id === currentLevelId)) ?? chapters[0];
  const [selected, setSelected] = useState(initial.id);
  const [selectedMission, setSelectedMission] = useState(currentLevelId);

  const chapter = chapters.find((c) => c.id === selected) ?? initial;
  const mission =
    chapter.missions.find((m) => m.id === selectedMission) ??
    chapter.missions.find((m) => m.id === current) ??
    chapter.missions.find((m) => m.unlocked && m.stars === 0) ??
    chapter.missions[0];
  const level = getLevelById(mission.id)!;
  const world = getBiomeForLevel(level);
  const completed = model.completedMissions;
  const next = model.chapters.flatMap((c) => c.missions).find((m) => m.id === model.recommendedMissionId);

  const chapterMeta = getChapterJourneyMeta(
    chapter.id as StoryChapterId,
    chapter.missions.map((m) => m.id),
    save
  );
  const missionMeta = getMissionPreviewMeta(level, save);
  const oceanZone = getOceanPresentation(level)?.zone;
  const oceanSpatial = Boolean(oceanZone && missionMeta.spatialKind);

  const laserTileSet = new Set(
    missionMeta.hazards.filter((h) => h.kind === 'laser_gate').flatMap((h) => h.tiles)
  );
  const droneTileSet = new Set(
    missionMeta.hazards.filter((h) => h.kind === 'patrol_drone').flatMap((h) => h.tiles)
  );
  const surveySet = new Set(missionMeta.surveyStations);
  const laserCount = missionMeta.hazards.filter((h) => h.kind === 'laser_gate').length;
  const droneCount = missionMeta.hazards.filter((h) => h.kind === 'patrol_drone').length;

  const chooseChapter = (id: typeof initial.id) => {
    const c = chapters.find((ch) => ch.id === id)!;
    setSelected(id);
    setSelectedMission(
      (c.missions.find((m) => m.id === current) ??
        c.missions.find((m) => m.unlocked && m.stars === 0) ??
        c.missions[0]).id
    );
  };

  const voiceCueParts = [
    level.brief,
    getMissionObjectiveLabel(level),
    missionMeta.spatialLabel ? `${missionMeta.spatialLabel}, start directly in the 3D world.` : '',
    !oceanSpatial && (laserCount > 0 || droneCount > 0) ? 'Watch for moving hazards along the route.' : '',
    !oceanSpatial && missionMeta.surveyStations.length > 0 ? 'Use WAIT at the marked survey decks.' : ''
  ].filter(Boolean);

  return (
    <section
      data-testid="interactive-world-map"
      aria-label="Adventure world map"
      className="space-y-2.5 rounded-2xl bg-slate-950 p-2.5 sm:p-3"
    >
      {/* Top Progress Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-black tracking-tight text-white">Your Journey</h3>
            <span className="tabular text-xs font-bold text-sky-200">
              {completed}/{model.totalMissions} missions
            </span>
          </div>
          <p className="truncate text-[11px] font-medium text-slate-300">
            Story Core (1–8 · Sequential) · Open Chapters (9–24 · Play Any)
          </p>
        </div>
        <CharacterVoiceButton
          id="adventure_map_voice"
          text={
            next && completed < model.totalMissions
              ? `Your next mission is ${next.name}. Story Core unlocks step by step, and Open Chapters 9 through 24 are ready anytime.`
              : 'All worlds open! Choose any mission to explore or replay.'
          }
          muted={muted}
        />
      </div>

      {/* Campaign Progress Bar */}
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-label="Campaign completion"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={model.totalMissions}
      >
        <div
          className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
          style={{ width: (completed / model.totalMissions) * 100 + '%' }}
        />
      </div>

      {/* Connected 6-Chapter Route */}
      <div
        data-testid="connected-chapter-journey"
        aria-label="Six connected chapter destinations"
        className="relative isolate h-[312px] overflow-hidden rounded-2xl border border-sky-800/80 bg-gradient-to-br from-sky-950 via-slate-900 to-teal-950 sm:h-[336px]"
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M25 17 H75 V50 H25 V83 H75"
            fill="none"
            stroke="#0f172a"
            strokeWidth="5"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {positions.slice(1).map((p, i) => {
            const prev = positions[i];
            const done = chapters[i].missions.every((m) => m.stars > 0);
            return (
              <path
                key={i}
                d={`M${prev.x} ${prev.y} L${p.x} ${p.y}`}
                stroke={done ? '#34d399' : '#64748b'}
                strokeWidth="3"
                strokeDasharray={done ? undefined : '5 5'}
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            );
          })}
        </svg>

        {chapters.map((ch, i) => {
          const p = positions[i];
          const done = ch.missions.filter((m) => m.stars > 0).length;
          const here = ch.missions.some((m) => m.id === current);
          const chMeta = getChapterJourneyMeta(
            ch.id as StoryChapterId,
            ch.missions.map((m) => m.id),
            save
          );
          const isSelected = ch.id === chapter.id;
          const allDone = done === ch.missions.length;

          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => chooseChapter(ch.id)}
              aria-pressed={isSelected}
              aria-label={`Chapter ${ch.id}, ${ch.title}, ${chMeta.progressionLabel}, ${done} of ${ch.missions.length} complete${here ? ', next mission' : ''}`}
              className={`absolute flex w-[42%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-xl border-2 bg-slate-950/95 px-2 py-1.5 text-center transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white sm:w-[40%] ${
                isSelected ? 'shadow-lg shadow-sky-950/70' : ''
              }`}
              style={{
                left: p.x + '%',
                top: p.y + '%',
                borderColor: isSelected ? ch.accent : allDone ? '#34d399' : '#475569'
              }}
            >
              <div className="flex w-full items-center justify-center gap-1">
                <span aria-hidden="true" className="text-base leading-none sm:text-lg">
                  {landmarks[i]}
                </span>
                <span className="truncate text-[11px] font-black text-white">
                  Ch.{ch.id} · {chMeta.shortTitle}
                </span>
              </div>
              <span className="tabular flex items-center gap-1 text-[10px] font-bold text-slate-300">
                <span
                  className={
                    chMeta.progressionKind === 'core' ? 'text-sky-300' : 'text-emerald-300'
                  }
                >
                  {chMeta.progressionLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-black text-sky-100">
                  {here && <Bot className="h-3 w-3 text-amber-300" aria-hidden="true" />}
                  {done}/{ch.missions.length}
                  {allDone && <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Chapter Stop Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-0.5">
        <h4 className="min-w-0 truncate text-sm font-black text-white">{chapter.title}</h4>
        <div className="tabular flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-slate-300">
          <span
            className={
              chapterMeta.progressionKind === 'core' ? 'text-sky-300' : 'text-emerald-300'
            }
          >
            {chapterMeta.progressionLabel}
          </span>
          {chapterMeta.factCardsTotal > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-200">
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                {chapterMeta.factCardsEarned}/{chapterMeta.factCardsTotal} STEM
              </span>
            </>
          )}
          {chapterMeta.bonusStarsTotal > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-200">
                <Award className="h-3 w-3" aria-hidden="true" />
                {chapterMeta.bonusStarsEarned}/{chapterMeta.bonusStarsTotal} Bonus
              </span>
            </>
          )}
        </div>
      </div>

      {/* Mission Stops */}
      <div className="flex items-center gap-1" aria-label="Chapter mission stops">
        {chapter.missions.map((m, i) => {
          const stopLevel = getLevelById(m.id);
          const stopSpatial = stopLevel ? requiresSpatialExpedition(stopLevel) : false;
          return (
            <React.Fragment key={m.id}>
              {i > 0 && <span className="h-0.5 flex-1 bg-slate-700" aria-hidden="true" />}
              <button
                type="button"
                aria-pressed={mission.id === m.id}
                aria-label={`Mission ${m.id}: ${m.name}, ${m.unlocked ? m.stars + ' stars' : 'locked'}${stopSpatial ? ', 3D adventure' : ''}`}
                onClick={() => setSelectedMission(m.id)}
                className={
                  'tabular relative flex min-h-12 min-w-11 flex-col items-center justify-center rounded-xl border-2 px-1 text-xs font-black transition-colors duration-150 ' +
                  (mission.id === m.id
                    ? 'border-sky-300 bg-sky-900 text-white'
                    : 'border-slate-700 bg-slate-800/95 text-slate-200 hover:border-slate-500')
                }
              >
                {stopSpatial && (
                  <Compass
                    className="absolute right-1 top-1 h-2.5 w-2.5 text-emerald-300"
                    aria-hidden="true"
                  />
                )}
                {!m.unlocked ? (
                  <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                ) : m.stars > 0 ? (
                  <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                ) : m.id === current ? (
                  <Bot className="h-4 w-4 text-amber-300" aria-hidden="true" />
                ) : (
                  <Flag className="h-4 w-4 text-sky-200" aria-hidden="true" />
                )}
                {m.id}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Selected Mission Preview */}
      <div
        data-testid="selected-mission-preview"
        className="space-y-2 rounded-xl border border-slate-700/90 bg-slate-900 p-2.5 sm:p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h4 className="truncate font-black text-white">
              Level {mission.id} · {mission.name}
            </h4>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-sky-200">
              <span>{world.name}</span>
              <span aria-hidden="true">·</span>
              <span>{getDestinationLandmark(level)}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  missionMeta.progressionKind === 'core' ? 'text-sky-300' : 'text-emerald-300'
                }
              >
                {missionMeta.progressionKind === 'core' ? 'Story Core' : 'Open Play'}
              </span>
              {missionMeta.spatialLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    {missionMeta.spatialLabel}
                  </span>
                </>
              )}
              {missionMeta.directDrive && !oceanSpatial && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-cyan-200">
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    Direct Drive
                  </span>
                </>
              )}
              {laserCount > 0 && !oceanSpatial && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-rose-300">
                    <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                    {laserCount} Laser {laserCount === 1 ? 'Gate' : 'Gates'}
                  </span>
                </>
              )}
              {droneCount > 0 && !oceanSpatial && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    {droneCount} Patrol {droneCount === 1 ? 'Drone' : 'Drones'}
                  </span>
                </>
              )}
              {missionMeta.surveyStations.length > 0 && !oceanSpatial && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {missionMeta.surveyStations.length} Survey Decks
                  </span>
                </>
              )}
            </p>
          </div>
          <CharacterVoiceButton
            id={'journey_goal_' + mission.id}
            text={voiceCueParts.join(' ')}
            muted={muted}
          />
        </div>

        <p className="text-xs leading-snug text-slate-100">{getMissionObjectiveLabel(level)}</p>

        {oceanZone && <OceanDestinationArt zone={oceanZone} />}
        {requiresSpatialExpedition(level) ? (
          <div
            data-testid="spatial-mission-preview"
            className="flex items-center justify-between gap-2 rounded-lg border border-emerald-700/70 bg-emerald-950/65 px-2.5 py-2 text-xs font-bold text-emerald-100"
          >
            <div className="flex min-w-0 items-center gap-2">
              {missionMeta.spatialKind === 'rescue' ? (
                <LifeBuoy className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              ) : missionMeta.spatialKind === 'supply' ? (
                <Package className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              ) : (
                <Gem className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
              )}
              <span className="min-w-0 break-words leading-snug">
                {missionMeta.spatialLabel} · Explore directly in 3D world
              </span>
            </div>
            <span className="tabular shrink-0 text-amber-300">
              {missionMeta.firstClearBolts ? `+${missionMeta.firstClearBolts} Bolts` : 'Cleared'}
            </span>
          </div>
        ) : (
          <div
            className="flex gap-0.5 overflow-x-auto py-0.5"
            aria-label="Actual mission track preview"
          >
            {level.track.map((tile, i) => {
              const hasLaser = laserTileSet.has(i);
              const hasDrone = droneTileSet.has(i);
              const isSurvey = surveySet.has(i);
              const labelParts = [`Tile ${i}`, tile.type];
              if (tile.crystal) labelParts.push('sample');
              if (hasLaser) labelParts.push('laser gate');
              if (hasDrone) labelParts.push('patrol drone');
              if (isSurvey) labelParts.push('survey deck');

              return (
                <span
                  key={i}
                  aria-label={labelParts.join(', ')}
                  className={
                    'relative flex h-8 min-w-5 flex-1 items-center justify-center rounded border text-xs ' +
                    (tile.type === 'gap'
                      ? 'border-dashed border-slate-500 bg-black'
                      : tile.type === 'mud'
                        ? 'border-amber-700 bg-amber-950'
                        : tile.type === 'ramp'
                          ? 'border-violet-500 bg-violet-950'
                          : 'border-sky-700 bg-sky-950') +
                    (isSurvey ? ' ring-1 ring-cyan-300' : '')
                  }
                >
                  {hasLaser && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0.5 top-0.5 h-1 rounded-full bg-rose-400"
                    />
                  )}
                  {hasDrone && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0.5 bottom-0.5 h-1 rounded-full bg-amber-400"
                    />
                  )}
                  {tile.type === 'start' ? (
                    <Bot className="h-3.5 w-3.5 text-amber-200" />
                  ) : tile.type === 'gate' ? (
                    <Flag className="h-3.5 w-3.5 text-emerald-300" />
                  ) : tile.crystal ? (
                    <Gem className="h-3 w-3 text-cyan-200" />
                  ) : isSurvey ? (
                    <Eye className="h-3 w-3 text-cyan-300" />
                  ) : tile.type === 'gap' ? (
                    '×'
                  ) : tile.type === 'ramp' ? (
                    '↗'
                  ) : tile.type === 'mud' ? (
                    '≈'
                  ) : (
                    '·'
                  )}
                </span>
              );
            })}
          </div>
        )}

        {/* Existing Rewards & Stars Summary (Zero-Pill) */}
        <div className="tabular flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>
              {requiresSpatialExpedition(level)
                ? '3D adventure'
                : `${level.track.length - 1} track steps`}{' '}
              · {mission.stars}/3 stars
            </span>
            {missionMeta.factCard && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    missionMeta.factCard.unlocked ? 'text-emerald-300' : 'text-sky-200'
                  }
                >
                  STEM Card: {missionMeta.factCard.title}
                  {missionMeta.factCard.unlocked ? ' ✓' : ''}
                </span>
              </>
            )}
            {!missionMeta.factCard && typeof save.totalBolts === 'number' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-200">{save.totalBolts} Workshop Bolts</span>
              </>
            )}
          </div>
          <span className="flex items-center gap-0.5" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={
                  'h-3.5 w-3.5 ' +
                  (n <= mission.stars ? 'fill-amber-300 text-amber-300' : 'text-slate-600')
                }
              />
            ))}
            {missionMeta.bonusStarEarned && (
              <Award className="ml-0.5 h-3.5 w-3.5 text-amber-300" />
            )}
          </span>
        </div>

        {/* Primary Launch CTA */}
        <button
          type="button"
          disabled={!mission.unlocked}
          onClick={()=>{if(mission.unlocked)onSelectLevel(mission.id);}}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-3 font-black text-slate-950 transition-transform duration-150 active:scale-[0.99] disabled:bg-slate-800 disabled:text-slate-400"
        >
          {mission.unlocked ? <Play className="h-5 w-5 fill-current" /> : <Lock className="h-5 w-5" />}
          {!mission.unlocked
            ? `Locked · Complete Level ${Math.max(1, mission.id - 1)}`
            : mission.stars > 0
              ? 'Replay Mission'
              : 'Start Mission'}
          {mission.unlocked && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </section>
  );
}

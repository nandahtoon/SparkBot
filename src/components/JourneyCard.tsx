import React from 'react';
import {
  ArrowRight,
  Bot,
  Compass,
  Eye,
  Flag,
  Gem,
  LifeBuoy,
  Lock,
  MapPin,
  Navigation,
  Package,
  Play,
  Zap
} from 'lucide-react';
import type { JourneyPreview } from '../game/journey';
import { getLevelById } from '../game/levels';
import { getOceanPresentation } from '../game/oceanPresentation';
import { OceanDestinationArt } from './OceanDestinationArt';

export function JourneyCard({
  next,
  locked = false,
  onStart
}: {
  next: JourneyPreview;
  locked?: boolean;
  onStart?: () => void;
}) {
  const ocean = next.biome === 'ocean_discovery';
  const oceanZone = getOceanPresentation(getLevelById(next.id))?.zone;
  const oceanSpatial = Boolean(oceanZone && next.spatialKind);
  const laserTileSet = new Set(
    next.hazards.filter((h) => h.kind === 'laser_gate').flatMap((h) => h.tiles)
  );
  const droneTileSet = new Set(
    next.hazards.filter((h) => h.kind === 'patrol_drone').flatMap((h) => h.tiles)
  );
  const surveySet = new Set(next.surveyStations);
  const laserCount = next.hazards.filter((h) => h.kind === 'laser_gate').length;
  const droneCount = next.hazards.filter((h) => h.kind === 'patrol_drone').length;

  return (
    <div
      data-testid="journey-preview"
      className="relative isolate overflow-hidden rounded-2xl border border-sky-600/70 bg-slate-900 p-3 text-left"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-40"
        style={{
          background: ocean
            ? 'linear-gradient(160deg,#164e63,#0e7490,#082f49)'
            : 'linear-gradient(160deg,#172554,#155e75,#111827)'
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs font-bold text-sky-200">
          <MapPin className="h-4 w-4" aria-hidden="true" /> Next · {next.world}
        </span>
        {locked ? (
          <Lock className="h-4 w-4 text-slate-300" aria-hidden="true" />
        ) : (
          <ArrowRight className="h-4 w-4 text-sky-300" aria-hidden="true" />
        )}
      </div>

      <div className="my-1 text-sm font-black text-white">
        {next.id} · {next.name}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-sky-100">
        <span>{next.landmark}</span>
        {next.spatialLabel && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
              <Compass className="h-3 w-3" aria-hidden="true" />
              {next.spatialLabel}
            </span>
          </>
        )}
        {next.directDrive && !oceanSpatial && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-cyan-200">
              <Navigation className="h-3 w-3" aria-hidden="true" />
              Direct Drive
            </span>
          </>
        )}
        {laserCount > 0 && !oceanSpatial && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-rose-300">
              <Zap className="h-3 w-3" aria-hidden="true" />
              {laserCount} Laser
            </span>
          </>
        )}
        {droneCount > 0 && !oceanSpatial && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-amber-300">
              <Bot className="h-3 w-3" aria-hidden="true" />
              {droneCount} Patrol
            </span>
          </>
        )}
        {next.surveyStations.length > 0 && !oceanSpatial && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
              <Eye className="h-3 w-3" aria-hidden="true" />
              {next.surveyStations.length} Survey
            </span>
          </>
        )}
      </div>

      {oceanZone && <div className="mb-2"><OceanDestinationArt zone={oceanZone} /></div>}
      {next.spatialKind ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-700/70 bg-emerald-950/70 px-2.5 py-2 text-xs font-bold text-emerald-100">
          {next.spatialKind === 'rescue' ? (
            <LifeBuoy className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          ) : next.spatialKind === 'supply' ? (
            <Package className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          ) : (
            <Gem className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
          )}
          <span className="min-w-0 break-words leading-snug">{next.objectiveLabel}</span>
        </div>
      ) : (
        <div
          className="flex items-center gap-1 overflow-hidden"
          aria-label="Next mission route preview"
        >
          {next.track.map((tile, i) => {
            const hasLaser = laserTileSet.has(i);
            const hasDrone = droneTileSet.has(i);
            const isSurvey = surveySet.has(i);
            const parts: string[] = [tile.type];
            if (tile.crystal) parts.push('with crystal');
            if (hasLaser) parts.push('laser gate');
            if (hasDrone) parts.push('patrol drone');
            if (isSurvey) parts.push('survey deck');
            return (
              <span
                key={i}
                className={
                  'relative flex h-6 min-w-0 flex-1 items-center justify-center rounded border ' +
                  (tile.type === 'gap'
                    ? 'border-dashed border-slate-400 bg-slate-950/40'
                    : tile.type === 'gate'
                      ? 'border-emerald-300 bg-emerald-900'
                      : 'border-sky-700 bg-sky-950') +
                  (isSurvey ? ' ring-1 ring-cyan-300' : '')
                }
                aria-label={parts.join(' ')}
              >
                {hasLaser && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0.5 top-0.5 h-0.5 rounded-full bg-rose-400"
                  />
                )}
                {hasDrone && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0.5 bottom-0.5 h-0.5 rounded-full bg-amber-400"
                  />
                )}
                {tile.type === 'gate' ? (
                  <Flag className="h-3 w-3 text-emerald-200" />
                ) : tile.crystal ? (
                  <Gem className="h-3 w-3 text-cyan-200" />
                ) : isSurvey ? (
                  <Eye className="h-3 w-3 text-cyan-300" />
                ) : null}
              </span>
            );
          })}
        </div>
      )}

      {onStart && !locked && (
        <button
          type="button"
          onClick={onStart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 font-black text-slate-950 transition-transform duration-150 active:scale-[0.99]"
        >
          <Play className="h-5 w-5 fill-current" /> Next Mission
        </button>
      )}
    </div>
  );
}

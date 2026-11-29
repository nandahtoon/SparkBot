import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Compass,
  Flag,
  Flame,
  Shield,
  SkipForward,
  Sparkles,
  Sun,
  Waves,
  Zap
} from 'lucide-react';
import type { MissionTravel } from '../game/adventureMap';
import type { BiomeId } from '../game/biomes';
import { SFX } from '../game/audio';

function BiomeEmblem({ biome, color }: { biome?: BiomeId; color: string }) {
  const props = { className: 'h-5 w-5', style: { color }, 'aria-hidden': true as const };
  switch (biome) {
    case 'skyport_canyon':
      return <Compass {...props} />;
    case 'solar_dunes':
      return <Sun {...props} />;
    case 'aurora_glade':
      return <Sparkles {...props} />;
    case 'reactor_citadel':
      return <Shield {...props} />;
    case 'energy_valley':
      return <Zap {...props} />;
    case 'ocean_discovery':
      return <Waves {...props} />;
    default:
      return <Flag {...props} />;
  }
}

const SPARK_OFFSETS = ['-6px', '5px', '-2px', '7px'];

export function MissionTravelOverlay({
  travel,
  onFinish
}: {
  travel: MissionTravel;
  onFinish: () => void;
}) {
  const [moving, setMoving] = useState(false);
  const finishedRef = useRef(false);

  const handleDone = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  }, [onFinish]);

  useEffect(() => {
    finishedRef.current = false;
    setMoving(false);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const raf = requestAnimationFrame(() => setMoving(true));
    SFX.travelChime();
    const timer = window.setTimeout(handleDone, reduced ? 400 : 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [handleDone, travel]);

  return (
    <div
      data-testid="mission-travel-overlay"
      onClick={handleDone}
      className="fixed inset-0 z-[65] flex cursor-pointer items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="status"
      aria-label={`Traveling to mission ${travel.toId}: ${travel.toName}`}
    >
      <div
        className="anim-travel-banner w-full max-w-sm rounded-2xl border bg-slate-900/95 px-4 py-3.5 text-white shadow-2xl"
        style={{ borderColor: travel.accent }}
      >
        {/* Top Row: Unboxed Route Context + Skip */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="tabular truncate text-[11px] font-bold text-sky-200">
              Lv.{travel.fromId} · {travel.fromWorld} → Lv.{travel.toId} · {travel.toWorld}
            </div>
            <div className="truncate text-base font-black tracking-tight text-white">
              {travel.toName}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleDone();
            }}
            aria-label="Skip travel animation"
            className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 text-xs font-bold text-slate-200 transition-colors duration-150 hover:border-sky-400 hover:text-white active:scale-95"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Skip</span>
          </button>
        </div>

        {/* Jet-Dash Rail with Spark Trail & Biome Arrival Emblem */}
        <div className="relative mt-3 flex h-12 items-center px-1">
          {/* Origin Marker */}
          <span
            aria-hidden="true"
            className="z-10 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-500 ring-2 ring-slate-800"
          />

          {/* Flight Rail */}
          <div className="relative mx-1.5 h-1.5 flex-1 overflow-visible rounded-full bg-slate-800">
            <div
              className="h-full w-full origin-left rounded-full motion-safe:transition-transform motion-safe:duration-[880ms] motion-safe:ease-out"
              style={{
                background: `linear-gradient(90deg, #38bdf8, ${travel.accent})`,
                transform: moving ? 'scaleX(1)' : 'scaleX(0)'
              }}
            />

            {/* SparkBot Jet Shuttle */}
            <div
              className="pointer-events-none absolute inset-y-0 left-0 flex w-full items-center motion-safe:transition-transform motion-safe:duration-[880ms] motion-safe:ease-out"
              style={{
                transform: moving ? 'translateX(calc(100% - 2.25rem))' : 'translateX(0%)'
              }}
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 bg-slate-950 shadow-lg" style={{ borderColor: travel.accent }}>
                {/* Jet Flame */}
                <Flame
                  aria-hidden="true"
                  className="anim-jet-flame absolute -left-3.5 h-4 w-4 -rotate-90 fill-amber-400 text-orange-400"
                />
                {/* Staggered Trailing Sparks */}
                {SPARK_OFFSETS.map((yOff, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className="anim-travel-spark absolute -left-2 h-1.5 w-1.5 rotate-45 rounded-[1px]"
                    style={
                      {
                        backgroundColor: idx % 2 === 0 ? '#fde047' : travel.accent,
                        animationDelay: `${idx * 90}ms`,
                        '--spark-y': yOff
                      } as React.CSSProperties
                    }
                  />
                ))}
                <Bot className="h-5 w-5 rotate-6 text-cyan-200" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Destination Biome Emblem */}
          <div
            className="anim-biome-beacon z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-slate-950/90 shadow-md"
            style={{
              borderColor: travel.accent,
              boxShadow: `0 0 14px ${travel.accent}44`
            }}
          >
            <BiomeEmblem biome={travel.toBiome} color={travel.accent} />
          </div>
        </div>
      </div>
    </div>
  );
}

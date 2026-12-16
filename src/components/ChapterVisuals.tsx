import React from 'react';
import {
  Activity,
  Bot,
  Bug,
  Compass,
  Eye,
  Flag,
  Gem,
  LifeBuoy,
  Package,
  Shield,
  Sparkles,
  Waves,
  Wrench,
  Zap
} from 'lucide-react';
import type { StoryChapterId } from '../game/educationStrategy';
import type { LevelDef } from '../game/types';
import { requiresSpatialExpedition } from '../game/energyExpedition';
import { getSpatialMissionKind } from '../game/spatialMissionPolicy';
import { BlockIcon, HazardIcon, PartIcon } from './Icons';

export interface ChapterArtMeta {
  id: StoryChapterId;
  shortName: string;
  gradientClass: string;
  badgeClass: string;
  borderClass: string;
  accentHex: string;
}

export const CHAPTER_ART_META: Record<StoryChapterId, ChapterArtMeta> = {
  1: {
    id: 1,
    shortName: 'Junkyard',
    gradientClass: 'from-sky-950 via-slate-900 to-slate-950',
    badgeClass: 'bg-sky-400/20 text-sky-200 border-sky-400/60',
    borderClass: 'border-sky-400/75',
    accentHex: '#38bdf8'
  },
  2: {
    id: 2,
    shortName: 'Swamp & Sky',
    gradientClass: 'from-amber-950 via-stone-900 to-slate-950',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/60',
    borderClass: 'border-amber-400/75',
    accentHex: '#fbbf24'
  },
  3: {
    id: 3,
    shortName: 'Starport',
    gradientClass: 'from-emerald-950 via-teal-950 to-slate-950',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/60',
    borderClass: 'border-emerald-400/75',
    accentHex: '#34d399'
  },
  4: {
    id: 4,
    shortName: 'Citadel',
    gradientClass: 'from-violet-950 via-rose-950/60 to-slate-950',
    badgeClass: 'bg-rose-400/20 text-rose-200 border-rose-400/60',
    borderClass: 'border-rose-400/75',
    accentHex: '#f472b6'
  },
  5: {
    id: 5,
    shortName: 'Energy Hub',
    gradientClass: 'from-teal-950 via-emerald-950 to-slate-950',
    badgeClass: 'bg-teal-400/20 text-teal-200 border-teal-400/60',
    borderClass: 'border-teal-400/75',
    accentHex: '#2dd4bf'
  },
  6: {
    id: 6,
    shortName: 'Ocean Lab',
    gradientClass: 'from-cyan-900 via-sky-950 to-slate-950',
    badgeClass: 'bg-cyan-400/20 text-cyan-100 border-cyan-300/60',
    borderClass: 'border-cyan-300/75',
    accentHex: '#67e8f9'
  }
};

export function ChapterEmblemIcon({
  chapterId,
  className = 'h-4 w-4'
}: {
  chapterId: StoryChapterId;
  className?: string;
}) {
  switch (chapterId) {
    case 1:
      return <Wrench className={className} aria-hidden="true" />;
    case 2:
      return <Sparkles className={className} aria-hidden="true" />;
    case 3:
      return <Eye className={className} aria-hidden="true" />;
    case 4:
      return <Shield className={className} aria-hidden="true" />;
    case 5:
      return <Zap className={className} aria-hidden="true" />;
    case 6:
      return <Waves className={className} aria-hidden="true" />;
  }
}

/**
 * Hand-crafted authentic SVG illustrations depicting ONLY real SparkBot in-game
 * biomes, tracks, hazards, circuit beams, and 3D landmarks (no off-model props).
 */
function ChapterSceneSvg({ chapterId }: { chapterId: StoryChapterId }) {
  switch (chapterId) {
    case 1:
      // Skyport Canyon: dark-blue sky, solar ring gate, track tiles, crystal, SparkBot on wheels + laser
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#13203d" />
              <stop offset="100%" stopColor="#0e192f" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch1Sky)" />
          {/* Background Mesas */}
          <polygon points="10,96 42,46 82,46 112,96" fill="#1e2c4a" />
          <polygon points="154,96 184,38 232,38 268,96" fill="#1e2c4a" />
          {/* Solar Ring Arch & Laser Goal Gate */}
          <path d="M188 74 A26 26 0 1 1 240 74" fill="none" stroke="#38bdf8" strokeWidth="5" strokeOpacity="0.45" />
          <path d="M196 74 A18 18 0 1 1 232 74" fill="none" stroke="#93e5ff" strokeWidth="2.5" />
          {/* Track Tiles + Gap */}
          <rect x="20" y="72" width="54" height="12" rx="3" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="82" y="72" width="44" height="12" rx="3" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="148" y="72" width="96" height="12" rx="3" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.5" />
          {/* Collectible Crystal */}
          <polygon points="168,50 175,60 168,70 161,60" fill="#22d3ee" stroke="#cffafe" strokeWidth="1.4" />
          {/* SparkBot (Yellow Body + Binocular Eyes + Wheels + Front Laser) */}
          <rect x="42" y="48" width="24" height="16" rx="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="45" y="38" width="18" height="10" rx="4" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="50" cy="43" r="2.2" fill="#38bdf8" />
          <circle cx="58" cy="43" r="2.2" fill="#38bdf8" />
          <circle cx="48" cy="67" r="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="60" cy="67" r="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <line x1="68" y1="55" x2="112" y2="55" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="5 3" strokeLinecap="round" />
        </svg>
      );

    case 2:
      // Solar Amber Dunes: warm dusk sky, mud tile, steep pink ramp, solar amber ring, treads SparkBot
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch2Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#271923" />
              <stop offset="100%" stopColor="#1f131b" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch2Sky)" />
          {/* Amber Mesa & Solar Ring */}
          <polygon points="0,96 34,54 96,54 134,96" fill="#3b242c" />
          <circle cx="222" cy="42" r="24" fill="none" stroke="#f59e0b" strokeWidth="4" strokeOpacity="0.4" />
          <circle cx="222" cy="42" r="15" fill="none" stroke="#fbbf24" strokeWidth="2" />
          {/* Track: Mud Tile + Steep Ramp */}
          <rect x="28" y="72" width="76" height="12" rx="3" fill="#78350f" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M40 72 Q52 64 64 72 T88 72" stroke="#fbbf24" strokeWidth="2" fill="none" />
          <polygon points="116,84 196,46 196,84" fill="#be185d" stroke="#f472b6" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Crystal atop Ramp */}
          <polygon points="184,26 190,35 184,44 178,35" fill="#fde047" stroke="#fef9c3" strokeWidth="1.3" />
          {/* SparkBot with Green Monster Treads */}
          <rect x="52" y="48" width="24" height="15" rx="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="55" y="38" width="18" height="10" rx="4" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="60" cy="43" r="2.2" fill="#34d399" />
          <circle cx="68" cy="43" r="2.2" fill="#34d399" />
          <rect x="46" y="62" width="36" height="9" rx="4.5" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
          <path d="M128 66 L158 52" stroke="#f472b6" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 4" />
        </svg>
      );

    case 3:
      // Aurora Crystal Glade: aurora teal sky, crystal spires, IF sensor beam & circuit mirror/cores
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch3Sky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0d2530" />
              <stop offset="100%" stopColor="#091c24" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch3Sky)" />
          {/* Aurora Crystal Mesas */}
          <polygon points="18,96 42,32 66,96" fill="#163845" stroke="#2dd4bf" strokeOpacity="0.45" strokeWidth="1.2" />
          <polygon points="200,96 226,28 254,96" fill="#163845" stroke="#34d399" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Circuit Mirror & Splitter Beam to Cores */}
          <path d="M88 30 H148 V52 H204" stroke="#34d399" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M148 30 V16 H188" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <polygon points="142,24 154,36 142,36" fill="#a78bfa" stroke="#ddd6fe" strokeWidth="1.2" />
          <circle cx="208" cy="52" r="8" fill="#10b981" stroke="#a7f3d0" strokeWidth="2" />
          <circle cx="192" cy="16" r="6.5" fill="#06b6d4" stroke="#cffafe" strokeWidth="1.8" />
          {/* Track & Gap Sensor Scan */}
          <rect x="28" y="72" width="70" height="12" rx="3" fill="#134e4a" stroke="#34d399" strokeWidth="1.5" />
          <rect x="134" y="72" width="110" height="12" rx="3" fill="#134e4a" stroke="#34d399" strokeWidth="1.5" />
          <path d="M86 58 L114 70" stroke="#c084fc" strokeWidth="2.5" strokeDasharray="3 3" />
          {/* SparkBot Scanning Ahead */}
          <rect x="52" y="48" width="24" height="16" rx="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="55" y="38" width="18" height="10" rx="4" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="60" cy="43" r="2.2" fill="#a78bfa" />
          <circle cx="68" cy="43" r="2.2" fill="#a78bfa" />
        </svg>
      );

    case 4:
      // Reactor Citadel: violet sky, timed rose laser gate, patrol drone, 3-shield Overload Sentinel boss
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch4Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1a1230" />
              <stop offset="100%" stopColor="#130d24" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch4Sky)" />
          {/* Citadel Towers */}
          <rect x="22" y="34" width="26" height="62" rx="3" fill="#271b45" stroke="#f472b6" strokeOpacity="0.4" strokeWidth="1.2" />
          <rect x="226" y="28" width="32" height="68" rx="3" fill="#271b45" stroke="#f43f5e" strokeOpacity="0.5" strokeWidth="1.2" />
          {/* Timed Laser Gate */}
          <rect x="96" y="36" width="6" height="36" rx="2" fill="#475569" />
          <rect x="128" y="36" width="6" height="36" rx="2" fill="#475569" />
          <line x1="102" y1="45" x2="128" y2="45" stroke="#fb7185" strokeWidth="3" />
          <line x1="102" y1="57" x2="128" y2="57" stroke="#f59e0b" strokeWidth="3" />
          {/* Hovering Patrol Drone */}
          <circle cx="168" cy="40" r="9" fill="#312e81" stroke="#fbbf24" strokeWidth="2" />
          <circle cx="168" cy="40" r="3" fill="#fb7185" />
          {/* 3 Sentinel Shield Cores */}
          <circle cx="212" cy="30" r="5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="228" cy="22" r="5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="244" cy="30" r="5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          {/* Track */}
          <rect x="28" y="72" width="218" height="12" rx="3" fill="#271b45" stroke="#f472b6" strokeWidth="1.5" />
        </svg>
      );

    case 5:
      // Sunrise Energy Valley: sunlit teal canyon, green terrain, supply crate + crystal cores + solar beacon
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch5Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#23495b" />
              <stop offset="100%" stopColor="#173b38" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch5Sky)" />
          {/* Sun & Sunrise Canyon */}
          <circle cx="232" cy="26" r="14" fill="#fde68a" opacity="0.85" />
          <path d="M0 78 Q72 48 148 68 T280 62 V96 H0 Z" fill="#315f53" />
          {/* Energy Rings & Valley Trail */}
          <path d="M164 74 A22 22 0 1 1 208 74" fill="none" stroke="#fbbf24" strokeWidth="4" strokeOpacity="0.65" />
          <rect x="34" y="72" width="208" height="10" rx="3" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.5" />
          {/* Supply Crate & Collectible Energy Crystals */}
          <rect x="64" y="54" width="18" height="16" rx="3" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <line x1="64" y1="62" x2="82" y2="62" stroke="#78350f" strokeWidth="2" />
          <polygon points="128,46 135,57 128,68 121,57" fill="#22d3ee" stroke="#cffafe" strokeWidth="1.4" />
          <polygon points="186,44 193,55 186,66 179,55" fill="#fde047" stroke="#fef9c3" strokeWidth="1.4" />
        </svg>
      );

    case 6:
    default:
      // Ocean Discovery: sunlit turquoise ocean, floating research walkway, survey diamond & ocean lighthouse beacon
      return (
        <svg viewBox="0 0 280 96" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ch6Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#155e75" />
              <stop offset="100%" stopColor="#083344" />
            </linearGradient>
          </defs>
          <rect width="280" height="96" fill="url(#ch6Sky)" />
          {/* Ocean Waves */}
          <path d="M0 64 Q35 56 70 64 T140 64 T210 64 T280 64 V96 H0 Z" fill="#155e75" />
          <path d="M0 74 Q35 66 70 74 T140 74 T210 74 T280 74" stroke="#67e8f9" strokeOpacity="0.55" strokeWidth="2" fill="none" />
          {/* Floating Research Walkway */}
          <rect x="28" y="64" width="142" height="10" rx="3" fill="#406878" stroke="#67e8f9" strokeWidth="1.4" />
          {/* Survey Station Diamond */}
          <polygon points="88,42 94,50 88,58 82,50" fill="#ffdc77" stroke="#fffbeb" strokeWidth="1.2" />
          <line x1="88" y1="58" x2="88" y2="64" stroke="#d2f5ff" strokeWidth="2" />
          {/* Ocean Beacon Lighthouse (matching OceanDestinationArt) */}
          <rect x="206" y="26" width="18" height="40" rx="2" fill="#fff4df" />
          <path d="M206 38 H224 M206 52 H224" stroke="#ff927d" strokeWidth="5" />
          <rect x="202" y="20" width="26" height="8" rx="1.5" fill="#fbd36b" />
          <polygon points="199,20 215,9 231,20" fill="#176e8e" />
          <circle cx="215" cy="7" r="3" fill="#fde047" />
        </svg>
      );
  }
}

export function ChapterArtBackdrop({
  chapterId,
  className = ''
}: {
  chapterId: StoryChapterId;
  alt?: string;
  className?: string;
}) {
  const art = CHAPTER_ART_META[chapterId] ?? CHAPTER_ART_META[1];
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${art.gradientClass} ${className}`}
      data-chapter-art={chapterId}
    >
      <ChapterSceneSvg chapterId={chapterId} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/20"
      />
    </div>
  );
}

/**
 * Kid-friendly visual badge showing WHAT SparkBot does in each mission using
 * real in-game hardware parts, coding blocks, terrain hazards, or 3D icons
 * instead of dense reading text.
 */
export function MissionVisualIcon({
  level,
  size = 'md'
}: {
  level: LevelDef;
  size?: 'sm' | 'md' | 'lg';
}) {
  const spatialKind = getSpatialMissionKind(level);
  const iconDim = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const subDim = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  const hasMud = level.track.some((t) => t.type === 'mud');
  const hasGap = level.track.some((t) => t.type === 'gap');
  const hasRamp = level.track.some((t) => t.type === 'ramp');
  const hasLaser = Boolean(level.hazards?.some((h) => h.kind === 'laser_gate'));
  const hasDrone = Boolean(level.hazards?.some((h) => h.kind === 'patrol_drone'));

  // Boss level (Level 16)
  if (level.isBoss) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <Shield className={`${iconDim} text-amber-300`} />
        <PartIcon id="laser" className={subDim} />
      </div>
    );
  }

  // 3D Spatial Expeditions (Levels 13, 17, 18, 21, 22, 23)
  if (requiresSpatialExpedition(level) || spatialKind) {
    if (spatialKind === 'rescue') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <LifeBuoy className={`${iconDim} text-emerald-300`} />
          <Bot className={`${subDim} text-amber-300`} />
        </div>
      );
    }
    if (spatialKind === 'supply') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <Package className={`${iconDim} text-amber-300`} />
          <Compass className={`${subDim} text-emerald-300`} />
        </div>
      );
    }
    if (spatialKind === 'tide') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <Waves className={`${iconDim} text-cyan-300`} />
          <Gem className={`${subDim} text-sky-200`} />
        </div>
      );
    }
    if (spatialKind === 'aqua') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <Compass className={`${iconDim} text-cyan-300`} />
          <Eye className={`${subDim} text-emerald-300`} />
        </div>
      );
    }
    if (spatialKind === 'current') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <Activity className={`${iconDim} text-cyan-300`} />
          <Package className={`${subDim} text-amber-300`} />
        </div>
      );
    }
    if (level.objective?.kind === 'collect') {
      return (
        <div className="flex items-center justify-center gap-1" aria-hidden="true">
          <Gem className={`${iconDim} text-cyan-300`} />
          <Compass className={`${subDim} text-emerald-300`} />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <Compass className={`${iconDim} text-emerald-300`} />
      </div>
    );
  }

  // Ocean Debug Finale (Level 24)
  if (level.id === 24 || Boolean(level.starterProgram?.length)) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <Bug className={`${iconDim} text-violet-300`} />
        <Zap className={`${subDim} text-cyan-300`} />
      </div>
    );
  }

  // Chapter 1 (Wheels, Thrusters, Laser)
  if (level.id === 1) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <PartIcon id="wheels" className={iconDim} />
        <PartIcon id="laser" className={subDim} />
      </div>
    );
  }
  if (level.id === 2 || level.id === 3) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <PartIcon id="thrusters" className={iconDim} />
        <HazardIcon cond="GAP" className={subDim} />
      </div>
    );
  }

  // Chapter 2 (Treads, Booster, Loops)
  if (level.id === 4) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <PartIcon id="treads" className={iconDim} />
        <BlockIcon type="LOOP" className={subDim} />
      </div>
    );
  }
  if (level.id === 5 || level.id === 19) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <PartIcon id="booster" className={iconDim} />
        <HazardIcon cond="RAMP" className={subDim} />
      </div>
    );
  }
  if (level.id === 6 || level.id === 7 || level.id === 8) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <BlockIcon type="LOOP" className={iconDim} />
        {hasRamp ? (
          <PartIcon id="booster" className={subDim} />
        ) : (
          <HazardIcon cond="MUD" className={subDim} />
        )}
      </div>
    );
  }

  // Chapter 3 (IF Sensor Levels 9–12)
  if (level.ifUnlocked && !hasLaser && !hasDrone) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <BlockIcon type="IF" className={iconDim} />
        <HazardIcon
          cond={hasRamp ? 'RAMP' : hasMud ? 'MUD' : hasGap ? 'GAP' : 'HAZARD'}
          className={subDim}
        />
      </div>
    );
  }

  // Timing / Laser / Patrol Drone / Function levels (14, 15, 20)
  if (level.functionUnlocked || hasLaser || hasDrone) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        {level.waitUnlocked ? (
          <BlockIcon type="WAIT" className={iconDim} />
        ) : (
          <BlockIcon type="CALL_FUNC" className={iconDim} />
        )}
        {hasLaser ? (
          <HazardIcon cond="HAZARD" className={subDim} />
        ) : (
          <Bot className={`${subDim} text-amber-300`} />
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-1" aria-hidden="true">
      <Flag className={`${iconDim} text-emerald-300`} />
    </div>
  );
}

/** Compact graphic micro-strip of track terrain/collectibles (no words). */
export function MiniTrackDots({ level }: { level: LevelDef }) {
  if (requiresSpatialExpedition(level)) {
    return (
      <div className="flex items-center justify-center gap-1" aria-hidden="true">
        <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-300">
          <Compass className="h-3 w-3" />
          3D
        </span>
        {level.objective?.kind === 'collect' && level.objective.requiredCrystals && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-cyan-200">
            <Gem className="h-2.5 w-2.5" />×{level.objective.requiredCrystals}
          </span>
        )}
      </div>
    );
  }

  const laserTiles = new Set(
    (level.hazards ?? []).filter((h) => h.kind === 'laser_gate').map((h) => h.tileIndex)
  );
  const sampleTiles = level.track.slice(1, 9);

  return (
    <div className="flex items-center justify-center gap-0.5" aria-hidden="true">
      {sampleTiles.map((tile, idx) => {
        const realIndex = idx + 1;
        const isLaser = laserTiles.has(realIndex);
        if (tile.type === 'gate') {
          return <Flag key={idx} className="h-2.5 w-2.5 text-emerald-300" />;
        }
        return (
          <span
            key={idx}
            className={`h-1.5 w-1.5 rounded-full ${
              isLaser
                ? 'bg-rose-400'
                : tile.type === 'gap'
                  ? 'border border-slate-500 bg-transparent'
                  : tile.type === 'mud'
                    ? 'bg-amber-600'
                    : tile.type === 'ramp'
                      ? 'bg-violet-400'
                      : tile.crystal
                        ? 'bg-cyan-300'
                        : 'bg-slate-600'
            }`}
          />
        );
      })}
      {level.track.length > 9 && <Flag className="h-2.5 w-2.5 text-emerald-300" />}
    </div>
  );
}

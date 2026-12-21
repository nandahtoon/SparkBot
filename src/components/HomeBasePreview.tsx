import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Compass,
  Gamepad2,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  Zap
} from 'lucide-react';
import {
  ARCADE_GAMES,
  computeConnectReward,
  createConnectPuzzle,
  EDUCATIONAL_MINI_GAMES,
  getTileConnections,
  rotateConnectTile,
  type ArcadeGameId,
  type ConnectPuzzleState,
  type ConnectTile,
  DIR_BOTTOM,
  DIR_LEFT,
  DIR_RIGHT,
  DIR_TOP
} from '../game/arcadeGames';
import { SFX } from '../game/audio';
import { getBiomeForLevel } from '../game/biomes';
import {
  BOT_CHARACTERS,
  BOT_CHARACTER_ORDER,
  BOT_TRANSFORM_MODES,
  getBotCharacterProfile,
  isSparkEditionCharacter,
  type BotCharacterId,
  type BotTransformMode
} from '../game/customization';
import {
  STEM_FACT_CARDS,
  STORY_CHAPTERS,
  type FactDiagramKey,
  type StemFactCardDef
} from '../game/educationStrategy';
import type { PartId } from '../game/engine';
import { BONUS_LEVELS, LEVELS } from '../game/levels';
import { SPEECH, useReadAloud } from '../game/readAloud';
import { SHOP_CATALOG, type DroneId } from '../game/shopAndQuests';
import { CharacterPortrait } from './CharacterPortrait';
import { BlockIcon, PartIcon } from './Icons';
import { ARCADE_COVER_BG, ArcadeSceneArt, ShopItemArt } from './KidVisualArt';
import { WallBreakerCanvasGame } from './WallBreakerCanvasGame';

export type HomeStationId = 'garage' | 'missions' | 'simulator' | 'gallery';

interface MissionQueueItem {
  id: number;
  name: string;
  subtitle: string;
  chapterLabel: string;
  accentCss: string;
  previewHref?: string;
  previewTag?: string;
}

const GEAR_PARTS: Array<{ id: PartId; label: string; tip: string }> = [
  { id: 'wheels', label: 'Wheels', tip: 'Flat rolling' },
  { id: 'treads', label: 'Treads', tip: 'Mud grip' },
  { id: 'thrusters', label: 'Thrusters', tip: 'Gap leaps' },
  { id: 'booster', label: 'Booster', tip: 'Steep ramps' },
  { id: 'laser', label: 'Laser', tip: 'Optics beams' },
  { id: 'magnet', label: 'Magnet', tip: 'Core magnet' }
];

const PREVIEW_ROUTES: Record<number, { href: string; tag: string }> = {
  1: { href: '/?preview=l1', tag: 'V10 Junkyard Preview' },
  5: { href: '/?preview=l5', tag: 'V10 Tablet Code Preview' },
  22: { href: '/?preview=l22', tag: 'V10 Aqua HUD Preview' },
  25: { href: '/?preview=l25', tag: 'V10 Greenhouse Preview' }
};

const ALL_MISSIONS: MissionQueueItem[] = [
  ...[...LEVELS, ...BONUS_LEVELS].map((lvl) => {
    const biome = getBiomeForLevel(lvl);
    const preview = PREVIEW_ROUTES[lvl.id];
    return {
      id: lvl.id,
      name: lvl.name,
      subtitle: lvl.brief,
      chapterLabel: biome.chapterLabel,
      accentCss: biome.accentCss,
      previewHref: preview?.href,
      previewTag: preview?.tag
    };
  }),
  {
    id: 25,
    name: 'Power Connect',
    subtitle: 'Restore the sunlit Living Planet greenhouse and link every botanical power core.',
    chapterLabel: 'V10 Special',
    accentCss: '#34d399',
    previewHref: PREVIEW_ROUTES[25].href,
    previewTag: PREVIEW_ROUTES[25].tag
  }
];

const V10_FEATURED_MISSIONS = ALL_MISSIONS.filter((m) => Boolean(m.previewHref));

const DRONE_ITEMS = SHOP_CATALOG.filter((item) => item.category === 'drone');

type GalleryFilter = 'all' | 'hardware' | 'code' | 'logic';

function matchesGalleryFilter(card: StemFactCardDef, filter: GalleryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'hardware') {
    return card.pillar === 'chassis' || card.pillar === 'physics' || card.pillar === 'mud';
  }
  if (filter === 'code') {
    return (
      card.pillar === 'loops' ||
      card.pillar === 'sensors' ||
      card.pillar === 'branching' ||
      card.pillar === 'functions' ||
      card.pillar === 'prediction'
    );
  }
  return card.pillar === 'optics' || card.pillar === 'debugging' || card.pillar === 'logic';
}

function renderFactVisual(key: FactDiagramKey): React.ReactNode {
  switch (key) {
    case 'wheels':
      return <PartIcon id="wheels" className="h-10 w-10" />;
    case 'thrusters':
      return <PartIcon id="thrusters" className="h-10 w-10" />;
    case 'treads':
      return <PartIcon id="treads" className="h-10 w-10" />;
    case 'booster':
      return <PartIcon id="booster" className="h-10 w-10" />;
    case 'mirror':
    case 'splitter':
      return <PartIcon id="laser" className="h-10 w-10" />;
    case 'loops':
      return <BlockIcon type="LOOP" className="h-10 w-10" />;
    case 'sensors':
    case 'branching':
      return <BlockIcon type="IF" condition="HAZARD" className="h-9 w-12" />;
    case 'functions':
    case 'boss':
      return <BlockIcon type="CALL_FUNC" className="h-10 w-10" />;
    case 'timing':
      return <BlockIcon type="WAIT" className="h-10 w-10" />;
    case 'debugging':
    case 'logic':
    default:
      return <PartIcon id="magnet" className="h-10 w-10" />;
  }
}

function ConnectPipeTile({
  tile,
  onRotate
}: {
  tile: ConnectTile;
  onRotate: (r: number, c: number) => void;
}) {
  const mask = getTileConnections(tile);
  const stroke = tile.powered ? '#22d3ee' : '#64748b';
  const glow = tile.powered ? '#a5f3fc' : 'transparent';

  return (
    <button
      type="button"
      onClick={() => onRotate(tile.r, tile.c)}
      disabled={tile.locked}
      aria-label={
        tile.kind === 'source'
          ? 'Energy source'
          : tile.kind === 'core'
            ? `Power core ${tile.powered ? 'lit' : 'unlit'}`
            : tile.kind === 'empty'
              ? 'Empty conduit slot'
              : `Rotate conduit row ${tile.r + 1} column ${tile.c + 1}`
      }
      className={`relative flex aspect-square min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border transition-transform active:scale-95 ${
        tile.kind === 'empty'
          ? 'border-white/5 bg-slate-900/40'
          : tile.powered
            ? 'border-cyan-400/60 bg-cyan-950/55 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
            : 'border-white/15 bg-slate-800/80 hover:border-cyan-300/45'
      }`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full p-1.5" aria-hidden="true">
        {tile.kind !== 'empty' && (
          <>
            {(mask & DIR_TOP) !== 0 && (
              <line x1="32" y1="32" x2="32" y2="2" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
            )}
            {(mask & DIR_RIGHT) !== 0 && (
              <line x1="32" y1="32" x2="62" y2="32" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
            )}
            {(mask & DIR_BOTTOM) !== 0 && (
              <line x1="32" y1="32" x2="32" y2="62" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
            )}
            {(mask & DIR_LEFT) !== 0 && (
              <line x1="32" y1="32" x2="2" y2="32" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
            )}
            <circle cx="32" cy="32" r={tile.kind === 'source' || tile.kind === 'core' ? 14 : 6} fill={stroke} />
            {tile.powered && tile.kind !== 'source' && tile.kind !== 'core' && (
              <circle cx="32" cy="32" r="3" fill={glow} />
            )}
            {tile.kind === 'source' && (
              <polygon points="33,22 25,34 32,34 30,43 39,30 32,30" fill="#fef08a" />
            )}
            {tile.kind === 'core' && (
              <circle
                cx="32"
                cy="32"
                r="7"
                fill={tile.powered ? '#ecfdf5' : '#0f172a'}
                stroke={tile.powered ? '#34d399' : '#94a3b8'}
                strokeWidth="2.5"
              />
            )}
          </>
        )}
      </svg>
    </button>
  );
}

export const HomeBasePreview: React.FC = () => {
  const [station, setStation] = useState<HomeStationId>('garage');
  const [muted, setMuted] = useState(() => SFX.muted);
  const [bolts, setBolts] = useState(145);
  const [stars] = useState(24);
  const [activeCharId, setActiveCharId] = useState<BotCharacterId>('sparkbot');
  const [transformMode, setTransformMode] = useState<BotTransformMode>('standard');
  const [equippedDroneId, setEquippedDroneId] = useState<DroneId>('scout_pip');
  const [equippedGear, setEquippedGear] = useState<PartId[]>(['wheels', 'thrusters', 'laser']);
  const [queuedMissionId, setQueuedMissionId] = useState<number>(1);
  const [activeChapterId, setActiveChapterId] = useState<number>(1);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');

  // Inline Training Simulator state
  const [activeSimId, setActiveSimId] = useState<'connect_nodes' | 'break_wall'>('connect_nodes');
  const [connectState, setConnectState] = useState<ConnectPuzzleState>(() => createConnectPuzzle(0));
  const [connectMoves, setConnectMoves] = useState(0);
  const [simRewardNotice, setSimRewardNotice] = useState<string | null>(null);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const speech = useReadAloud();

  const activeChar = BOT_CHARACTERS[activeCharId];
  const charProfile = getBotCharacterProfile(activeCharId);
  const activeDrone = useMemo(
    () => DRONE_ITEMS.find((d) => d.id === equippedDroneId) ?? DRONE_ITEMS[0],
    [equippedDroneId]
  );
  const queuedMission = useMemo(
    () => ALL_MISSIONS.find((m) => m.id === queuedMissionId) ?? ALL_MISSIONS[0],
    [queuedMissionId]
  );

  const chapterMissions = useMemo(() => {
    const ch = STORY_CHAPTERS.find((c) => c.id === activeChapterId) ?? STORY_CHAPTERS[0];
    return ALL_MISSIONS.filter((m) => ch.levelIds.includes(m.id));
  }, [activeChapterId]);

  const visibleFactCards = useMemo(
    () => STEM_FACT_CARDS.filter((card) => matchesGalleryFilter(card, galleryFilter)),
    [galleryFilter]
  );

  const toggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    SFX.setMuted(nextMuted);
    SPEECH.applySettings(nextMuted, SFX.voiceVolume);
    if (!nextMuted) SFX.click();
  };

  const speakPhrase = (text: string, id: string) => {
    if (muted) return;
    SFX.unlock();
    SPEECH.toggleSpeak(text, id, { playful: true, characterId: activeCharId });
  };

  const selectCharacter = (id: BotCharacterId) => {
    if (!muted) SFX.click();
    setActiveCharId(id);
    if (!isSparkEditionCharacter(id)) {
      setTransformMode('standard');
    }
  };

  const toggleGearPart = (id: PartId) => {
    if (!muted) SFX.uiTick();
    setEquippedGear((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleQueueMission = (mission: MissionQueueItem) => {
    if (!muted) SFX.click();
    setQueuedMissionId(mission.id);
    setLaunchNotice(`Queued Level ${mission.id}: ${mission.name}`);
  };

  const handleContinueAdventure = () => {
    if (!muted) SFX.travelChime();
    if (queuedMission.previewHref) {
      window.location.assign(queuedMission.previewHref);
      return;
    }
    window.location.assign('/');
  };

  const handleRotateConnect = (r: number, c: number) => {
    if (connectState.solved) return;
    if (!muted) SFX.uiTick();
    const nextMoves = connectMoves + 1;
    const nextState = rotateConnectTile(connectState, r, c);
    setConnectMoves(nextMoves);
    setConnectState(nextState);
    if (nextState.solved) {
      const bonus = computeConnectReward(1, nextMoves);
      setBolts((b) => b + bonus);
      setSimRewardNotice(`Grid powered in ${nextMoves} taps! +${bonus} Bolts`);
      if (!muted) SFX.predictionCue('correct');
    }
  };

  const loadConnectBoard = (boardIdx: number) => {
    if (!muted) SFX.click();
    setConnectState(createConnectPuzzle(boardIdx));
    setConnectMoves(0);
    setSimRewardNotice(null);
  };

  const handleSelectArcadeCard = (gameId: ArcadeGameId) => {
    if (!muted) SFX.click();
    setSimRewardNotice(null);
    if (gameId === 'break_wall') {
      setActiveSimId('break_wall');
      return;
    }
    if (gameId === 'connect_nodes') {
      setActiveSimId('connect_nodes');
      return;
    }
    const card =
      EDUCATIONAL_MINI_GAMES.find((g) => g.id === gameId) ??
      ARCADE_GAMES.find((g) => g.id === gameId);
    if (card) {
      setSimRewardNotice(`${card.title} opens full-screen from live campaign · Try Power Connect or Wall Breaker right here!`);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-[#081022] text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#0e1a33] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-800/80 px-3 text-sm font-bold text-slate-100 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Main</span>
            </a>
            <div>
              <h1 className="text-base font-black tracking-tight text-white sm:text-lg">
                SparkBot Home Base
              </h1>
              <p className="text-xs font-semibold text-slate-300">
                {bolts} Bolts · {stars} Stars · {activeChar.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speakPhrase(
                  `Welcome to Home Base! ${activeChar.name} is tuned up and Level ${queuedMission.id}, ${queuedMission.name}, is ready.`,
                  'home-brief'
                )
              }
              aria-label="Listen to Home Base status"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-sm font-bold transition-colors ${
                speech.speaking && speech.activeId === 'home-brief'
                  ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100'
                  : 'border-white/15 bg-slate-800/80 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Listen</span>
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-slate-800/80 text-slate-100 hover:bg-slate-700"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {/* Always-Visible Continue Adventure Strip */}
        <section
          aria-label="Continue Adventure"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300/35 bg-[#12203e] p-3 sm:flex-row sm:items-center sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-slate-950"
              style={{ borderColor: activeChar.accentCss }}
            >
              <CharacterPortrait characterId={activeCharId} variant="avatar" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: queuedMission.accentCss }}
                  aria-hidden="true"
                />
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Next Mission · {queuedMission.chapterLabel}
                </span>
              </div>
              <p className="truncate text-base font-black text-white">
                Level {queuedMission.id}: {queuedMission.name}
              </p>
              <p className="truncate text-xs text-slate-300">
                Bot: {activeChar.name} · Drone: {activeDrone.name}
                {launchNotice ? ` · ${launchNotice}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleContinueAdventure}
            className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-base font-black text-slate-950 shadow-md transition-transform hover:bg-amber-300 active:scale-[0.98]"
          >
            <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
            <span>Continue Adventure</span>
          </button>
        </section>

        {/* 4 Station Navigation Tabs */}
        <nav
          role="tablist"
          aria-label="Home Base Stations"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {(
            [
              { id: 'garage', label: 'Robot Garage', Icon: Wrench },
              { id: 'missions', label: 'Mission Center', Icon: Compass },
              { id: 'simulator', label: 'Training Sim', Icon: Gamepad2 },
              { id: 'gallery', label: 'Discovery Gallery', Icon: BookOpen }
            ] as const
          ).map(({ id, label, Icon }) => {
            const selected = station === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  if (!muted) SFX.click();
                  setStation(id);
                }}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-extrabold transition-colors ${
                  selected
                    ? 'border-cyan-300 bg-cyan-500/20 text-white'
                    : 'border-white/10 bg-[#0e1a33] text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Station Panel */}
        <main className="rounded-2xl border border-white/12 bg-[#0d172d] p-3 sm:p-4">
          {/* STATION 1: ROBOT GARAGE */}
          {station === 'garage' && (
            <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
              {/* Featured Bot Showcase */}
              <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#11203f] p-4">
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                  <div
                    className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-[#091225] p-2"
                    style={{ borderColor: activeChar.accentCss }}
                  >
                    <CharacterPortrait characterId={activeCharId} variant="card" />
                  </div>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <p
                      className="text-xs font-extrabold uppercase tracking-wider"
                      style={{ color: activeChar.accentCss }}
                    >
                      {activeChar.title}
                    </p>
                    <h2 className="mt-0.5 text-2xl font-black text-white">{activeChar.name}</h2>
                    <p className="mt-1 text-sm text-slate-300">
                      Signature: <strong className="text-white">{charProfile.signatureLabel}</strong> ·{' '}
                      Companion: <strong className="text-amber-300">{activeDrone.name}</strong>
                    </p>

                    <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <button
                        type="button"
                        onClick={() => speakPhrase(activeChar.greeting, `greet-${activeCharId}`)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-4 text-sm font-extrabold text-cyan-100 hover:bg-cyan-500/30"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>Say Hi</span>
                      </button>

                      {isSparkEditionCharacter(activeCharId) && (
                        <div className="flex gap-1.5">
                          {BOT_TRANSFORM_MODES.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                if (!muted) SFX.uiTick();
                                setTransformMode(m.id);
                              }}
                              className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold ${
                                transformMode === m.id
                                  ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                                  : 'border-white/15 bg-slate-800/70 text-slate-300 hover:text-white'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Robot Selector Grid */}
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Choose Robot ({BOT_CHARACTER_ORDER.length})
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {BOT_CHARACTER_ORDER.map((id) => {
                      const bot = BOT_CHARACTERS[id];
                      const active = id === activeCharId;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => selectCharacter(id)}
                          aria-pressed={active}
                          className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center transition-colors ${
                            active
                              ? 'border-cyan-300 bg-cyan-500/20 text-white'
                              : 'border-white/10 bg-slate-900/70 text-slate-200 hover:border-white/25'
                          }`}
                        >
                          <div
                            className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border bg-slate-950"
                            style={{ borderColor: bot.accentCss }}
                          >
                            <CharacterPortrait characterId={id} variant="avatar" />
                          </div>
                          <span className="text-[11px] font-extrabold leading-tight">{bot.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Right Column: Helper Drones & Workshop Gear */}
              <div className="flex flex-col gap-4">
                <section className="rounded-2xl border border-white/10 bg-[#11203f] p-4">
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Helper Drone Companion
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {DRONE_ITEMS.map((drone) => {
                      const active = drone.id === equippedDroneId;
                      return (
                        <button
                          key={drone.id}
                          type="button"
                          onClick={() => {
                            if (!muted) SFX.click();
                            setEquippedDroneId(drone.id as DroneId);
                          }}
                          aria-pressed={active}
                          className={`flex min-h-[60px] items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                            active
                              ? 'border-amber-300 bg-amber-400/15 text-white'
                              : 'border-white/10 bg-slate-900/70 text-slate-200 hover:border-white/25'
                          }`}
                        >
                          <ShopItemArt item={drone} className="h-10 w-10 shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-black">{drone.name}</p>
                            <p className="truncate text-[11px] text-slate-300">{drone.perkLabel}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-[#11203f] p-4">
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Chassis Gear Loadout ({equippedGear.length}/6 Ready)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {GEAR_PARTS.map((part) => {
                      const active = equippedGear.includes(part.id);
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => toggleGearPart(part.id)}
                          aria-pressed={active}
                          className={`flex min-h-[56px] items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                            active
                              ? 'border-emerald-400/70 bg-emerald-500/15 text-white'
                              : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <PartIcon id={part.id} className="h-8 w-8 shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold">{part.label}</p>
                            <p className="truncate text-[11px] text-slate-300">{part.tip}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* STATION 2: MISSION CENTER */}
          {station === 'missions' && (
            <div className="flex flex-col gap-4">
              {/* Featured Playable V10 Previews */}
              <section className="rounded-2xl border border-cyan-400/30 bg-[#11203f] p-3 sm:p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black uppercase tracking-wider text-cyan-200">
                    V10 Playable Mission Previews
                  </h2>
                  <span className="text-xs font-semibold text-slate-300">
                    Tap Play Preview or Queue for Continue Adventure
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {V10_FEATURED_MISSIONS.map((m) => {
                    const isQueued = m.id === queuedMissionId;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 ${
                          isQueued
                            ? 'border-amber-300 bg-amber-400/10'
                            : 'border-white/10 bg-slate-900/75'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-black uppercase tracking-wide"
                              style={{ color: m.accentCss }}
                            >
                              Level {m.id}
                            </span>
                            <span className="text-[11px] font-bold text-slate-300">
                              {m.chapterLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-black text-white">{m.name}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-300">{m.subtitle}</p>
                        </div>

                        <div className="flex gap-2">
                          <a
                            href={m.previewHref}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-3 text-xs font-black text-slate-950 hover:bg-cyan-300"
                          >
                            <Play className="h-3.5 w-3.5 fill-slate-950" aria-hidden="true" />
                            <span>Open</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleQueueMission(m)}
                            className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-xs font-extrabold ${
                              isQueued
                                ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                                : 'border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            }`}
                          >
                            {isQueued ? 'Queued' : 'Queue'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Compact Chapter Selector */}
              <section className="rounded-2xl border border-white/10 bg-[#11203f] p-3 sm:p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {STORY_CHAPTERS.map((ch) => {
                    const selected = ch.id === activeChapterId;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          if (!muted) SFX.click();
                          setActiveChapterId(ch.id);
                        }}
                        className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                          selected
                            ? 'border-white/40 bg-slate-700 text-white'
                            : 'border-white/10 bg-slate-900/70 text-slate-300 hover:text-white'
                        }`}
                      >
                        Ch. {ch.id}
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {chapterMissions.map((m) => {
                    const isQueued = m.id === queuedMissionId;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                          isQueued
                            ? 'border-amber-300 bg-amber-400/10'
                            : 'border-white/10 bg-slate-900/70'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-black" style={{ color: m.accentCss }}>
                            Level {m.id}
                          </p>
                          <p className="text-sm font-black text-white">{m.name}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-300">{m.subtitle}</p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleQueueMission(m)}
                            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                              isQueued
                                ? 'border-amber-300 bg-amber-400 text-slate-950'
                                : 'border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700'
                            }`}
                          >
                            {isQueued && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                            <span>{isQueued ? 'Selected' : 'Set Next'}</span>
                          </button>
                          {m.previewHref && (
                            <a
                              href={m.previewHref}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3 text-xs font-extrabold text-cyan-100 hover:bg-cyan-500/30"
                            >
                              Preview
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* STATION 3: TRAINING SIMULATOR */}
          {station === 'simulator' && (
            <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
              {/* Left: Live Playable Quick Sim */}
              <section className="rounded-2xl border border-white/10 bg-[#11203f] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black text-white">
                      {activeSimId === 'connect_nodes' ? 'Power Connect Drill' : 'Wall Breaker Drill'}
                    </h2>
                    <p className="text-xs text-slate-300">
                      {activeSimId === 'connect_nodes'
                        ? `Rotate conduits to power ${connectState.poweredCores}/${connectState.totalCores} cores · ${connectMoves} taps`
                        : 'Slide or press A/D to deflect orbs and earn Bolts'}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveSimId('connect_nodes')}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold ${
                        activeSimId === 'connect_nodes'
                          ? 'border-cyan-300 bg-cyan-500/20 text-white'
                          : 'border-white/15 bg-slate-800 text-slate-300'
                      }`}
                    >
                      Power Connect
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSimId('break_wall')}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold ${
                        activeSimId === 'break_wall'
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/15 bg-slate-800 text-slate-300'
                      }`}
                    >
                      Wall Breaker
                    </button>
                  </div>
                </div>

                {simRewardNotice && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-extrabold text-emerald-100">
                    <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                    <span>{simRewardNotice}</span>
                  </div>
                )}

                {activeSimId === 'connect_nodes' ? (
                  <div>
                    <div className="mx-auto grid max-w-[300px] grid-cols-4 gap-2">
                      {connectState.grid.flat().map((tile) => (
                        <ConnectPipeTile
                          key={`${tile.r}-${tile.c}`}
                          tile={tile}
                          onRotate={handleRotateConnect}
                        />
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {[0, 1, 2].map((idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => loadConnectBoard(idx)}
                            className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold ${
                              connectState.puzzleIndex === idx
                                ? 'border-cyan-300 bg-cyan-500/20 text-white'
                                : 'border-white/15 bg-slate-800 text-slate-300 hover:text-white'
                            }`}
                          >
                            Board {idx + 1}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => loadConnectBoard(connectState.puzzleIndex)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <WallBreakerCanvasGame
                    activeCharacter={activeCharId}
                    equippedDroneId={equippedDroneId}
                    onFinish={(_score, earnedBolts, _won, detail) => {
                      setBolts((b) => b + earnedBolts);
                      setSimRewardNotice(`${detail} (+${earnedBolts} Bolts)`);
                    }}
                  />
                )}
              </section>

              {/* Right: All 7 Existing Simulator Cartridges */}
              <section className="rounded-2xl border border-white/10 bg-[#11203f] p-4">
                <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Simulator Cartridges ({EDUCATIONAL_MINI_GAMES.length + ARCADE_GAMES.length})
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[...EDUCATIONAL_MINI_GAMES, ...ARCADE_GAMES].map((game) => {
                    const playableHere = game.id === 'connect_nodes' || game.id === 'break_wall';
                    const isCurrent = game.id === activeSimId;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => handleSelectArcadeCard(game.id)}
                        className={`flex min-h-[96px] flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${
                          isCurrent
                            ? 'border-cyan-300 bg-cyan-500/15'
                            : 'border-white/10 bg-slate-900/75 hover:border-white/25'
                        }`}
                      >
                        <div
                          className="w-full overflow-hidden rounded-lg"
                          style={{ background: ARCADE_COVER_BG[game.id] }}
                        >
                          <ArcadeSceneArt gameId={game.id} className="block h-16 w-full" />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-black text-white">{game.title}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold text-amber-300">
                            <Zap className="h-3 w-3" aria-hidden="true" />
                            {playableHere ? 'Play' : `+${game.baseBolts}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* STATION 4: DISCOVERY GALLERY */}
          {station === 'gallery' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-black text-white">
                    STEM Discovery Gallery ({STEM_FACT_CARDS.length} Cards)
                  </h2>
                  <p className="text-xs text-slate-300">
                    Real science and coding ideas unlocked as you explore levels
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Cards' },
                      { id: 'hardware', label: 'Machines' },
                      { id: 'code', label: 'Code & Loops' },
                      { id: 'logic', label: 'Logic & Optics' }
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!muted) SFX.click();
                        setGalleryFilter(item.id);
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                        galleryFilter === item.id
                          ? 'border-cyan-300 bg-cyan-500/20 text-white'
                          : 'border-white/15 bg-slate-900/75 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleFactCards.map((card) => {
                  const speakingThis =
                    speech.speaking && speech.activeId === `fact-${card.id}`;
                  return (
                    <article
                      key={card.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#11203f] p-3.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-slate-950 p-1.5">
                              {renderFactVisual(card.diagramKey)}
                            </div>
                            <div>
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-cyan-300">
                                {card.unlockedByLabel}
                              </p>
                              <h3 className="text-sm font-black text-white">{card.title}</h3>
                            </div>
                          </div>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                          {card.summary}
                        </p>
                        <div className="mt-2 rounded-xl border border-white/10 bg-slate-900/75 px-2.5 py-2 text-[11px] text-amber-200">
                          <strong className="text-amber-300">Real World: </strong>
                          {card.realWorldExample}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          speakPhrase(
                            `${card.title}. ${card.summary} Real world example: ${card.realWorldExample}`,
                            `fact-${card.id}`
                          )
                        }
                        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                          speakingThis
                            ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100'
                            : 'border-white/15 bg-slate-800/80 text-slate-100 hover:bg-slate-700'
                        }`}
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>{speakingThis ? 'Listening...' : 'Read Card Aloud'}</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

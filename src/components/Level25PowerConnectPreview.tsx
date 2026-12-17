import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Droplets,
  Eye,
  Flower2,
  Grid2x2,
  Layers,
  RotateCcw,
  RotateCw,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import {
  BOT_CHARACTERS,
  BOT_CHARACTER_ORDER,
  type BotCharacterId
} from '../game/engine';
import {
  computeConnectReward,
  createConnectPuzzle,
  DIR_BOTTOM,
  DIR_LEFT,
  DIR_RIGHT,
  DIR_TOP,
  getTileConnections,
  rotateConnectTile,
  type ConnectPuzzleState,
  type ConnectTile
} from '../game/arcadeGames';
import { SFX } from '../game/audio';
import { SPEECH } from '../game/readAloud';
import {
  createGreenhousePreviewScene,
  type GreenhousePreviewController
} from '../three/greenhousePreviewScene';

/**
 * Dual-cue Energy + Water Conduit SVG Tile.
 * Preserves the exact 4x4 bitmask geometry from Power Connect while adding
 * aqua water-flow inner core + leaf/blossom core styling for ages 5–8.
 */
const GreenhousePipeTileSvg: React.FC<{ tile: ConnectTile }> = ({ tile }) => {
  const mask = getTileConnections(tile);
  const outerStroke = tile.powered ? '#22d3ee' : '#64748b';
  const innerStroke = tile.powered ? '#cffafe' : '#94a3b8';

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      {tile.kind !== 'empty' && (
        <>
          <g stroke={outerStroke} strokeWidth={tile.powered ? 14 : 11} strokeLinecap="round">
            {(mask & DIR_TOP) !== 0 && <line x1="32" y1="32" x2="32" y2="4" />}
            {(mask & DIR_RIGHT) !== 0 && <line x1="32" y1="32" x2="60" y2="32" />}
            {(mask & DIR_BOTTOM) !== 0 && <line x1="32" y1="32" x2="32" y2="60" />}
            {(mask & DIR_LEFT) !== 0 && <line x1="32" y1="32" x2="4" y2="32" />}
          </g>
          <g
            stroke={innerStroke}
            strokeWidth={tile.powered ? 5 : 3}
            strokeLinecap="round"
            strokeDasharray={tile.powered ? undefined : '4 5'}
          >
            {(mask & DIR_TOP) !== 0 && <line x1="32" y1="32" x2="32" y2="4" />}
            {(mask & DIR_RIGHT) !== 0 && <line x1="32" y1="32" x2="60" y2="32" />}
            {(mask & DIR_BOTTOM) !== 0 && <line x1="32" y1="32" x2="32" y2="60" />}
            {(mask & DIR_LEFT) !== 0 && <line x1="32" y1="32" x2="4" y2="32" />}
          </g>
        </>
      )}

      {/* Energy + Water Source Hub */}
      {tile.kind === 'source' && (
        <g>
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="12"
            fill="#f59e0b"
            stroke="#fef3c7"
            strokeWidth="2.5"
          />
          <path d="M27 20 L19 33 H25 L23 44 L32 30 H26 Z" fill="#0f172a" />
          <path
            d="M41 22 C41 22 46 29 46 33.5 A5 5 0 0 1 36 33.5 C36 29 41 22 41 22 Z"
            fill="#0284c7"
            stroke="#e0f2fe"
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Greenhouse Blossom Core Node */}
      {tile.kind === 'core' && (
        <g>
          <circle
            cx="32"
            cy="32"
            r="18"
            fill={tile.powered ? '#10b981' : '#1e293b'}
            stroke={tile.powered ? '#a7f3d0' : '#94a3b8'}
            strokeWidth="3"
          />
          {tile.powered ? (
            <g fill="#ecfdf5">
              <circle cx="32" cy="22" r="3.8" />
              <circle cx="42" cy="32" r="3.8" />
              <circle cx="32" cy="42" r="3.8" />
              <circle cx="22" cy="32" r="3.8" />
              <circle cx="32" cy="32" r="4.8" fill="#fde047" />
            </g>
          ) : (
            <circle cx="32" cy="32" r="6" fill="#475569" />
          )}
        </g>
      )}

      {/* Joint Cap */}
      {tile.kind !== 'empty' && tile.kind !== 'source' && tile.kind !== 'core' && (
        <circle
          cx="32"
          cy="32"
          r="7.5"
          fill={tile.powered ? '#cffafe' : '#334155'}
          stroke={tile.powered ? '#22d3ee' : '#94a3b8'}
          strokeWidth="2"
        />
      )}
    </svg>
  );
};

export const Level25PowerConnectPreview: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<GreenhousePreviewController | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const [boardIdx, setBoardIdx] = useState(0);
  const [puzzle, setPuzzle] = useState<ConnectPuzzleState>(() => createConnectPuzzle(0));
  const [moves, setMoves] = useState(0);
  const [boardsCleared, setBoardsCleared] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [restored, setRestored] = useState(false);
  const [showPuzzleOverlay, setShowPuzzleOverlay] = useState(true);
  const [characterId, setCharacterId] = useState<BotCharacterId>('sparkbot');
  const [muted, setMuted] = useState(() => SFX.muted);
  const [webglFallback, setWebglFallback] = useState(false);

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  const boardProgress = useMemo(
    () => (puzzle.totalCores > 0 ? puzzle.poweredCores / puzzle.totalCores : 0),
    [puzzle.poweredCores, puzzle.totalCores]
  );

  // Mount live 3D Sci-Fi Greenhouse & Energy Station preview
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = createGreenhousePreviewScene(
      el,
      {
        boardsCleared,
        boardProgress,
        characterId,
        puzzleOverlayOpen: showPuzzleOverlay && !restored
      },
      () => setWebglFallback(true),
      () => {
        if (!SFX.muted) SFX.travelChime();
      }
    );
    ctrlRef.current = ctrl;
    return () => {
      clearTransitionTimer();
      SPEECH.stop();
      ctrl.dispose();
      ctrlRef.current = null;
    };
    // Mount once on preview entry; incremental state synced via setState below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctrlRef.current?.setState({
      boardsCleared,
      boardProgress,
      characterId,
      puzzleOverlayOpen: showPuzzleOverlay && !restored
    });
  }, [boardsCleared, boardProgress, characterId, restored, showPuzzleOverlay]);

  const handleTapTile = (r: number, c: number) => {
    if (celebrating || restored) return;
    const tile = puzzle.grid[r]?.[c];
    if (!tile || tile.locked) return;

    const prevLit = puzzle.poweredCores;
    const next = rotateConnectTile(puzzle, r, c);
    const nextMoves = moves + 1;
    setPuzzle(next);
    setMoves(nextMoves);
    if (!muted) SFX.mirror();

    const ratio = next.totalCores > 0 ? next.poweredCores / next.totalCores : 0;
    ctrlRef.current?.notifyTileTap(ratio);

    if (next.poweredCores > prevLit && !next.solved) {
      ctrlRef.current?.notifyCoreLit();
    }

    if (next.solved) {
      clearTransitionTimer();
      if (!muted) SFX.laserSolved();
      setCelebrating(true);
      const nextCleared = boardsCleared + 1;
      setBoardsCleared(nextCleared);

      if (boardIdx < 2) {
        ctrlRef.current?.notifyBoardSolved(nextCleared);
        transitionTimerRef.current = window.setTimeout(() => {
          transitionTimerRef.current = null;
          const nextIdx = boardIdx + 1;
          setBoardIdx(nextIdx);
          setPuzzle(createConnectPuzzle(nextIdx));
          setCelebrating(false);
        }, 720);
      } else {
        ctrlRef.current?.notifyFullRestoration();
        if (!muted) SFX.victoryStars(3);
        transitionTimerRef.current = window.setTimeout(() => {
          transitionTimerRef.current = null;
          setCelebrating(false);
          setRestored(true);
          setShowPuzzleOverlay(false);
        }, 900);
      }
    }
  };

  const handleResetAll = () => {
    clearTransitionTimer();
    if (!muted) SFX.uiTick();
    setBoardIdx(0);
    setPuzzle(createConnectPuzzle(0));
    setMoves(0);
    setBoardsCleared(0);
    setCelebrating(false);
    setRestored(false);
    setShowPuzzleOverlay(true);
    ctrlRef.current?.resetEffects();
  };

  const handleCycleCharacter = () => {
    if (!muted) SFX.click();
    const idx = BOT_CHARACTER_ORDER.indexOf(characterId);
    const next = BOT_CHARACTER_ORDER[(idx + 1) % BOT_CHARACTER_ORDER.length];
    setCharacterId(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    SFX.setMuted(next);
    SPEECH.applySettings(next, SFX.voiceVolume);
    if (!next) SFX.uiTick();
  };

  const earnedBolts = useMemo(
    () => (restored ? computeConnectReward(3, moves) : 0),
    [moves, restored]
  );

  const charDef = BOT_CHARACTERS[characterId];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c2726] text-slate-100 select-none">
      {/* 3D Living Planet Greenhouse Viewport */}
      <div
        ref={mountRef}
        data-testid="l25-greenhouse-canvas"
        className="webgl-canvas-mount absolute inset-0 h-full w-full"
      />

      {webglFallback && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-teal-950 to-slate-950 p-6 text-center">
          <p className="max-w-md text-sm font-semibold text-teal-100">
            3D WebGL preview paused on this device; the interactive 4×4 Power Connect puzzle remains active below.
          </p>
        </div>
      )}

      {/* Top Compact Floating HUD (fits 360px+ without overflow, ≥44px/48px touch targets) */}
      <header className="safe-top pointer-events-none relative z-20 flex items-center justify-between gap-1 px-1.5 py-2 sm:gap-2 sm:px-5 sm:py-3">
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <a
            href="/"
            aria-label="Main App"
            className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/55 bg-slate-950/92 px-2 text-xs font-bold text-teal-100 transition-colors hover:border-teal-300 active:scale-95 sm:h-12 sm:min-h-[48px] sm:min-w-[48px] sm:px-3"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Main App</span>
          </a>
          <div className="hidden rounded-xl border border-emerald-400/35 bg-slate-950/90 px-3.5 py-2.5 lg:block">
            <p className="text-xs font-extrabold tracking-wide text-emerald-200 whitespace-nowrap">
              Level 25 · The Living Planet — Power Connect
            </p>
          </div>
        </div>

        {/* Compact Unified Telemetry Strip (zero pill clutter, tabular numerals) */}
        <div
          className="pointer-events-auto flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700/90 bg-slate-950/92 px-2 text-[11px] font-black tabular-nums sm:h-12 sm:gap-3.5 sm:px-3.5 sm:text-sm"
          aria-label="Puzzle progress"
        >
          <span
            aria-label={`Board ${boardIdx + 1} of 3`}
            className="inline-flex items-center gap-1 text-cyan-300"
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-cyan-400 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>{restored ? '3/3' : `${boardIdx + 1}/3`}</span>
          </span>
          <span className="hidden h-4 w-px bg-slate-700 sm:block" aria-hidden="true" />
          <span
            aria-label={`Powered cores ${puzzle.poweredCores} of ${puzzle.totalCores}`}
            className="inline-flex items-center gap-1 text-emerald-300"
          >
            <Zap className="h-3.5 w-3.5 shrink-0 fill-amber-300 text-amber-300 sm:h-4 sm:w-4" aria-hidden="true" />
            <Droplets className="hidden h-4 w-4 shrink-0 text-cyan-300 sm:inline" aria-hidden="true" />
            <span>
              {restored ? `${puzzle.totalCores}/${puzzle.totalCores}` : `${puzzle.poweredCores}/${puzzle.totalCores}`}
            </span>
          </span>
          <span className="hidden h-4 w-px bg-slate-700 sm:block" aria-hidden="true" />
          <span
            aria-label={`Taps ${moves}`}
            className="inline-flex items-center gap-1 text-amber-300"
          >
            <RotateCw className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{moves}</span>
          </span>
        </div>

        {/* Preview Controls (all ≥44x44px on phone, ≥48×48px sm+) */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={handleCycleCharacter}
            aria-label={`Switch character (current ${charDef.name})`}
            className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-400/55 bg-slate-950/92 px-2 text-xs font-bold text-sky-100 hover:border-sky-300 active:scale-95 sm:h-12 sm:min-h-[48px] sm:min-w-[48px] sm:px-2.5"
          >
            <UserCheck className="h-5 w-5 shrink-0 text-sky-300" aria-hidden="true" />
            <span className="hidden md:inline">{charDef.name}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!muted) SFX.uiTick();
              setShowPuzzleOverlay((v) => !v);
            }}
            aria-label={showPuzzleOverlay ? 'Inspect 3D Greenhouse' : 'Show 4x4 Puzzle'}
            className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/60 bg-slate-950/92 px-2 text-xs font-bold text-teal-100 hover:border-teal-300 active:scale-95 sm:h-12 sm:min-h-[48px] sm:min-w-[48px] sm:px-3"
          >
            {showPuzzleOverlay ? (
              <>
                <Eye className="h-5 w-5 shrink-0 text-teal-300" aria-hidden="true" />
                <span className="hidden md:inline">3D Scene</span>
              </>
            ) : (
              <>
                <Grid2x2 className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
                <span className="hidden md:inline">Puzzle</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-600 bg-slate-950/92 text-slate-100 hover:border-sky-400 active:scale-95 sm:h-12 sm:min-h-[48px] sm:min-w-[48px]"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-rose-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            aria-label="Reset Level 25 Preview"
            className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-600 bg-slate-950/92 text-slate-100 hover:border-slate-400 active:scale-95 sm:h-12 sm:min-h-[48px] sm:min-w-[48px]"
          >
            <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Docked 4x4 Power Connect Puzzle (bottom-docked on portrait so 3D diorama stays clear above; right-docked on wide landscape) */}
      {showPuzzleOverlay && !restored && (
        <main className="safe-bottom pointer-events-none relative z-10 flex h-[calc(100%-4.5rem)] flex-col items-center justify-end px-2.5 pb-2.5 sm:px-5 sm:pb-4 min-[768px]:landscape:flex-row min-[768px]:landscape:items-center min-[768px]:landscape:justify-end min-[768px]:landscape:pr-6 lg:pr-10">
          <section
            aria-label="Power Connect Puzzle Console"
            className={`pointer-events-auto flex flex-col items-center gap-2 rounded-2xl border-2 p-2.5 shadow-[0_18px_48px_rgba(2,6,23,0.78)] transition-colors sm:gap-2.5 sm:p-3.5 ${
              celebrating
                ? 'border-emerald-400 bg-emerald-950/94'
                : 'border-cyan-400/50 bg-slate-950/92'
            }`}
          >
            {/* 3-Stage Greenhouse Subsystem Progress */}
            <div
              className="flex w-full items-center justify-between gap-2 px-1 text-[11px] font-bold text-teal-100 sm:text-xs"
              aria-label="Greenhouse restoration stages"
            >
              {[0, 1, 2].map((stage) => {
                const done = boardsCleared > stage;
                const current = boardIdx === stage && !done;
                return (
                  <span key={stage} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${
                        done
                          ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                          : current
                            ? 'border-cyan-300 bg-cyan-500/30 text-cyan-100'
                            : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      {done ? <Check className="h-3 w-3 stroke-[3]" /> : stage + 1}
                    </span>
                    <span className={done ? 'text-emerald-300' : current ? 'text-cyan-200' : 'text-slate-400'}>
                      {stage === 0 ? 'Intake' : stage === 1 ? 'Terraces' : 'Dome Bloom'}
                    </span>
                  </span>
                );
              })}
            </div>

            {/* Tactile 4x4 Square Conduit Grid (All rotatable tiles ≥48–56px+) */}
            <div
              data-testid="l25-power-connect-grid"
              className="grid aspect-square w-[min(82vw,calc(100dvh-292px),340px)] grid-cols-4 grid-rows-4 gap-1.5 sm:w-[min(78vw,calc(100dvh-280px),380px)] sm:gap-2 min-[768px]:landscape:w-[min(42vw,calc(100dvh-210px),392px)]"
            >
              {puzzle.grid.map((row, r) =>
                row.map((tile, c) => {
                  const rotatable = !tile.locked;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={!rotatable}
                      data-connect-cell={`${r}-${c}`}
                      data-powered={tile.powered ? 'true' : 'false'}
                      onClick={() => handleTapTile(r, c)}
                      aria-label={
                        tile.kind === 'source'
                          ? 'Energy and Water Source'
                          : tile.kind === 'core'
                            ? `Greenhouse Core ${tile.powered ? 'Restored' : 'Dormant'}`
                            : tile.kind === 'empty'
                              ? 'Empty Conduit Slot'
                              : `Rotate ${tile.kind} conduit row ${r + 1} column ${c + 1}`
                      }
                      className={`relative flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 transition-transform duration-150 ${
                        tile.kind === 'empty'
                          ? 'border-slate-800/80 bg-slate-900/55'
                          : rotatable
                            ? tile.powered
                              ? 'border-cyan-300/85 bg-cyan-950/75 hover:border-cyan-200 active:scale-95'
                              : 'border-slate-500/90 bg-slate-900/95 hover:border-sky-400 active:scale-95'
                            : 'border-slate-700 bg-slate-950/95'
                      }`}
                    >
                      <GreenhousePipeTileSvg tile={tile} />
                      {rotatable && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full ${
                            tile.powered ? 'bg-cyan-300' : 'bg-sky-400/75'
                          }`}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Zero-Reading Flow Cue */}
            <div
              className="flex w-full items-center justify-center gap-2.5 pt-0.5 text-[11px] font-semibold text-slate-300"
              aria-hidden="true"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-400 text-slate-950">
                <Zap className="h-3.5 w-3.5 fill-slate-950" />
              </span>
              <span className="h-0.5 w-4 rounded bg-cyan-400" />
              <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-cyan-400/70 bg-slate-900 text-cyan-300">
                <RotateCw className="h-3.5 w-3.5" />
              </span>
              <span className="h-0.5 w-4 rounded bg-emerald-400" />
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-500 text-slate-950">
                <Flower2 className="h-3.5 w-3.5" />
              </span>
            </div>
          </section>
        </main>
      )}

      {/* Inspect 3D Mode Dock */}
      {!showPuzzleOverlay && !restored && (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <button
            type="button"
            onClick={() => {
              if (!muted) SFX.uiTick();
              setShowPuzzleOverlay(true);
            }}
            className="pointer-events-auto flex h-12 min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border-2 border-cyan-400/70 bg-slate-950/94 px-5 text-sm font-black text-cyan-100 shadow-2xl hover:border-cyan-300 active:scale-95"
          >
            <Grid2x2 className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <span>Back to Puzzle</span>
          </button>
        </div>
      )}

      {/* Post-Restoration Celebration Dock (leaves center 3D Greenhouse & cheering SparkBot unobstructed) */}
      {restored && (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400/80 bg-slate-950/94 px-4 py-3 shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-black text-emerald-200 sm:text-base">
                  Greenhouse Restored!
                </p>
                <p className="text-xs font-semibold text-slate-300 tabular-nums">
                  3/3 Grids Powered · {moves} Taps · +{earnedBolts} Bolts
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetAll}
              className="flex h-12 min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-500 px-5 text-xs font-black text-slate-950 hover:bg-emerald-400 active:scale-95 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

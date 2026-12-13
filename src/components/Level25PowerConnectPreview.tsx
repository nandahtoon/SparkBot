import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  const outerStroke = tile.powered ? '#22d3ee' : '#475569';
  const innerStroke = tile.powered ? '#a5f3fc' : '#64748b';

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
            x="11"
            y="11"
            width="42"
            height="42"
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
            r="17"
            fill={tile.powered ? '#10b981' : '#1e293b'}
            stroke={tile.powered ? '#a7f3d0' : '#94a3b8'}
            strokeWidth="3"
          />
          {tile.powered ? (
            <g fill="#ecfdf5">
              <circle cx="32" cy="23" r="3.5" />
              <circle cx="41" cy="32" r="3.5" />
              <circle cx="32" cy="41" r="3.5" />
              <circle cx="23" cy="32" r="3.5" />
              <circle cx="32" cy="32" r="4.5" fill="#fde047" />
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
          stroke={tile.powered ? '#22d3ee' : '#64748b'}
          strokeWidth="2"
        />
      )}
    </svg>
  );
};

export const Level25PowerConnectPreview: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<GreenhousePreviewController | null>(null);

  const [boardIdx, setBoardIdx] = useState(0);
  const [puzzle, setPuzzle] = useState<ConnectPuzzleState>(() => createConnectPuzzle(0));
  const [moves, setMoves] = useState(0);
  const [boardsCleared, setBoardsCleared] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [restored, setRestored] = useState(false);
  const [showPuzzleOverlay, setShowPuzzleOverlay] = useState(true);
  const [characterId, setCharacterId] = useState<BotCharacterId>('sparkbot');
  const [webglFallback, setWebglFallback] = useState(false);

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
      () => setWebglFallback(true)
    );
    ctrlRef.current = ctrl;
    return () => {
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
    SFX.mirror();

    const ratio = next.totalCores > 0 ? next.poweredCores / next.totalCores : 0;
    ctrlRef.current?.notifyTileTap(ratio);

    if (next.poweredCores > prevLit && !next.solved) {
      ctrlRef.current?.notifyCoreLit();
    }

    if (next.solved) {
      SFX.laserSolved();
      setCelebrating(true);
      const nextCleared = boardsCleared + 1;
      setBoardsCleared(nextCleared);

      if (boardIdx < 2) {
        ctrlRef.current?.notifyBoardSolved(nextCleared);
        window.setTimeout(() => {
          const nextIdx = boardIdx + 1;
          setBoardIdx(nextIdx);
          setPuzzle(createConnectPuzzle(nextIdx));
          setCelebrating(false);
        }, 720);
      } else {
        ctrlRef.current?.notifyFullRestoration();
        window.setTimeout(() => {
          setCelebrating(false);
          setRestored(true);
          setShowPuzzleOverlay(false);
        }, 900);
      }
    }
  };

  const handleResetAll = () => {
    SFX.uiTick();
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
    SFX.click();
    const idx = BOT_CHARACTER_ORDER.indexOf(characterId);
    const next = BOT_CHARACTER_ORDER[(idx + 1) % BOT_CHARACTER_ORDER.length];
    setCharacterId(next);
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

      {/* Top Compact Floating HUD (≤ 15% height, icon + tabular counters) */}
      <header className="safe-top pointer-events-none relative z-20 flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <a
            href="/"
            className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/50 bg-slate-950/85 px-3 text-xs font-bold text-teal-100 backdrop-blur-md transition-colors hover:border-teal-300"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Main App</span>
          </a>
          <div className="hidden rounded-xl border border-emerald-400/35 bg-slate-950/80 px-3 py-2 backdrop-blur-md md:block">
            <p className="text-xs font-extrabold tracking-wide text-emerald-200">
              Level 25 · The Living Planet — Power Connect
            </p>
          </div>
        </div>

        {/* Tabular Puzzle Telemetry */}
        <div className="pointer-events-auto flex items-center gap-1.5 tabular-nums">
          <span
            aria-label={`Board ${boardIdx + 1} of 3`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/85 px-3 text-sm font-black text-cyan-300 backdrop-blur-md"
          >
            <Layers className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>{restored ? '3/3' : `${boardIdx + 1}/3`}</span>
          </span>
          <span
            aria-label={`Powered cores ${puzzle.poweredCores} of ${puzzle.totalCores}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-950/80 px-3 text-sm font-black text-emerald-300 backdrop-blur-md"
          >
            <Zap className="h-4 w-4 fill-amber-300 text-amber-300" aria-hidden="true" />
            <Droplets className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>
              {restored ? `${puzzle.totalCores}/${puzzle.totalCores}` : `${puzzle.poweredCores}/${puzzle.totalCores}`}
            </span>
          </span>
          <span
            aria-label={`Taps ${moves}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/85 px-3 text-sm font-black text-amber-300 backdrop-blur-md"
          >
            <RotateCw className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>{moves}</span>
          </span>
        </div>

        {/* Preview Inspection Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCycleCharacter}
            aria-label={`Switch character (current ${charDef.name})`}
            className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-400/50 bg-slate-950/85 px-2.5 text-xs font-bold text-sky-100 backdrop-blur-md hover:border-sky-300 active:scale-95"
          >
            <UserCheck className="h-4 w-4 text-sky-300" aria-hidden="true" />
            <span className="hidden sm:inline">{charDef.name}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              SFX.uiTick();
              setShowPuzzleOverlay((v) => !v);
            }}
            aria-label={showPuzzleOverlay ? 'Inspect 3D Greenhouse' : 'Show 4x4 Puzzle'}
            className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/55 bg-slate-950/85 px-3 text-xs font-bold text-teal-100 backdrop-blur-md hover:border-teal-300 active:scale-95"
          >
            {showPuzzleOverlay ? (
              <>
                <Eye className="h-4 w-4 text-teal-300" aria-hidden="true" />
                <span className="hidden sm:inline">3D Scene</span>
              </>
            ) : (
              <>
                <Grid2x2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <span className="hidden sm:inline">Puzzle</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            aria-label="Reset Level 25 Preview"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/85 text-slate-200 backdrop-blur-md hover:border-slate-500 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Center Interactive 4x4 Power Connect Puzzle Overlay */}
      {showPuzzleOverlay && !restored && (
        <main className="pointer-events-none relative z-10 flex h-[calc(100%-5.5rem)] flex-col items-center justify-center gap-2.5 px-3 pb-4">
          {/* 3-Stage Greenhouse Subsystem Dots */}
          <div
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-teal-400/35 bg-slate-950/80 px-3.5 py-1.5 text-xs font-bold text-teal-100 backdrop-blur-md"
            aria-label="Greenhouse restoration stages"
          >
            {[0, 1, 2].map((stage) => {
              const done = boardsCleared > stage;
              const current = boardIdx === stage && !done;
              return (
                <span key={stage} className="inline-flex items-center gap-1.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-black ${
                      done
                        ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                        : current
                          ? 'border-cyan-300 bg-cyan-500/30 text-cyan-100'
                          : 'border-slate-700 bg-slate-900 text-slate-500'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3 stroke-[3]" /> : stage + 1}
                  </span>
                  <span className={done ? 'text-emerald-300' : current ? 'text-cyan-200' : 'text-slate-500'}>
                    {stage === 0 ? 'Intake' : stage === 1 ? 'Terraces' : 'Dome Bloom'}
                  </span>
                </span>
              );
            })}
          </div>

          {/* Tactile 4x4 Square Conduit Grid (Exact Power Connect Rules) */}
          <div
            data-testid="l25-power-connect-grid"
            className={`pointer-events-auto grid aspect-square w-[min(88vw,calc(100dvh-220px),440px)] grid-cols-4 grid-rows-4 gap-2 rounded-2xl border-2 p-3 shadow-[0_18px_48px_rgba(2,6,23,0.72)] backdrop-blur-md transition-colors sm:gap-2.5 sm:p-3.5 ${
              celebrating
                ? 'border-emerald-400 bg-emerald-950/80'
                : 'border-cyan-400/45 bg-slate-950/82'
            }`}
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
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-transform duration-150 ${
                      tile.kind === 'empty'
                        ? 'border-slate-800/75 bg-slate-900/45'
                        : rotatable
                          ? tile.powered
                            ? 'border-cyan-300/80 bg-cyan-950/60 hover:border-cyan-200 active:scale-95'
                            : 'border-slate-600/90 bg-slate-900/90 hover:border-sky-400 active:scale-95'
                          : 'border-slate-700/90 bg-slate-950/90'
                    }`}
                  >
                    <GreenhousePipeTileSvg tile={tile} />
                  </button>
                );
              })
            )}
          </div>

          {/* Zero-Reading Flow Cue */}
          <div
            className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3.5 py-1.5 backdrop-blur-md"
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
        </main>
      )}

      {/* Post-Restoration Celebration Dock (leaves center 3D Greenhouse & cheering SparkBot unobstructed) */}
      {restored && (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/70 bg-slate-950/90 px-4 py-3 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-black text-emerald-200">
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
              className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-500 px-4 text-xs font-black text-slate-950 hover:bg-emerald-400 active:scale-95"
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

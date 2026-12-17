import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Diamond,
  Flag,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  StepForward,
  Trash2,
  Undo2,
  UserCheck,
  Volume2,
  VolumeX,
  Wrench,
  X
} from 'lucide-react';
import {
  BOT_CHARACTERS,
  BOT_CHARACTER_ORDER,
  createEmptyChassis,
  getLevelById,
  simulateProgram,
  type BotCharacterId,
  type CodeBlock
} from '../game/engine';
import { SFX } from '../game/audio';
import { SPEECH } from '../game/readAloud';
import { BlockIcon } from './Icons';
import {
  createLevel1JunkyardPreviewScene,
  type Level1CameraPreset,
  type Level1JunkyardController,
  type Level1Pose
} from '../three/level1JunkyardPreviewScene';

let l1Uid = 10;
function makeMoveBlock(): CodeBlock {
  l1Uid += 1;
  return { id: `l1_move_${l1Uid}`, type: 'MOVE' };
}

const INITIAL_L1_POSE: Level1Pose = {
  tileIndex: 0,
  running: false,
  failed: false,
  won: false,
  equipped: true,
  collectedTiles: []
};

export const Level1FirstSparkPreview: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<Level1JunkyardController | null>(null);
  const timersRef = useRef<number[]>([]);

  const [characterId, setCharacterId] = useState<BotCharacterId>('sparkbot');
  const [cameraPreset, setCameraPreset] = useState<Level1CameraPreset>('overview');
  const [muted, setMuted] = useState(() => SFX.muted);
  const [webglFallback, setWebglFallback] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [highlightGuide, setHighlightGuide] = useState(true);
  const [guideText, setGuideText] = useState<string | null>(null);

  const [program, setProgram] = useState<CodeBlock[]>([]);
  const [history, setHistory] = useState<CodeBlock[][]>([]);
  const [pose, setPose] = useState<Level1Pose>(INITIAL_L1_POSE);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [stepMode, setStepMode] = useState(false);
  const [pendingSim, setPendingSim] = useState<{
    events: ReturnType<typeof simulateProgram>['events'];
    nextIdx: number;
    status: 'win' | 'fail';
  } | null>(null);

  const level1 = useMemo(() => getLevelById(1)!, []);
  const chassis = useMemo(() => {
    const ch = createEmptyChassis();
    if (pose.equipped) {
      ch[2][1] = 'wheels';
      ch[1][2] = 'laser';
    }
    return ch;
  }, [pose.equipped]);

  const previewSim = useMemo(
    () => simulateProgram(level1, chassis, program, []),
    [chassis, level1, program]
  );

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const speakCue = useCallback(
    (id: string, text: string) => {
      setGuideText(text);
      if (!muted) {
        SFX.travelChime();
        SPEECH.speak(text, id, { playful: true, characterId });
      }
    },
    [characterId, muted]
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setWebglFallback(false);

    const ctrl = createLevel1JunkyardPreviewScene(
      el,
      {
        characterId,
        cameraPreset,
        previewReach: previewSim.finalPos,
        highlightRoute: highlightGuide,
        pose
      },
      () => setWebglFallback(true),
      () => {
        if (!SFX.muted) SFX.travelChime();
      }
    );
    ctrlRef.current = ctrl;

    return () => {
      clearTimers();
      SPEECH.stop();
      ctrl.dispose();
      ctrlRef.current = null;
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctrlRef.current?.setState({
      characterId,
      cameraPreset,
      previewReach: previewSim.finalPos,
      highlightRoute: highlightGuide,
      pose
    });
  }, [cameraPreset, characterId, highlightGuide, pose, previewSim.finalPos]);

  const handleToggleEquip = () => {
    if (pose.running) return;
    const nextEq = !pose.equipped;
    if (!muted) SFX.click();
    setPose((p) => ({ ...p, equipped: nextEq, failed: false }));
    if (nextEq) {
      ctrlRef.current?.notifyEquip();
      speakCue('l1_eq', 'Wheels on! Now tap the blue arrow 5 times.');
    }
  };

  const handleAddMove = () => {
    if (pose.running) return;
    if (program.length >= 7) return;
    if (!muted) SFX.click();
    setHistory((h) => [...h.slice(-12), program]);
    setProgram((p) => [...p, makeMoveBlock()]);
    setPose((p) => ({ ...p, failed: false, won: false }));
    ctrlRef.current?.notifyBlockAdded();
  };

  const handleRemoveBlock = (idx: number) => {
    if (pose.running) return;
    if (!muted) SFX.uiTick();
    setHistory((h) => [...h.slice(-12), program]);
    setProgram((p) => p.filter((_, i) => i !== idx));
  };

  const handleUndo = () => {
    if (pose.running || history.length === 0) return;
    if (!muted) SFX.uiTick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setProgram(prev);
  };

  const handleClear = () => {
    if (pose.running) return;
    if (!muted) SFX.uiTick();
    clearTimers();
    setHistory((h) => [...h.slice(-12), program]);
    setProgram([]);
    setPose((p) => ({ ...INITIAL_L1_POSE, equipped: p.equipped }));
    setActiveBlockIdx(null);
    setStepMode(false);
    setPendingSim(null);
    ctrlRef.current?.resetScene();
  };

  const handleStop = useCallback(() => {
    clearTimers();
    SPEECH.stop();
    setPose((p) => ({ ...INITIAL_L1_POSE, equipped: p.equipped }));
    setActiveBlockIdx(null);
    setStepMode(false);
    setPendingSim(null);
    ctrlRef.current?.resetScene();
  }, [clearTimers]);

  const applyEvent = useCallback(
    (
      ev: ReturnType<typeof simulateProgram>['events'][number],
      stepIndex: number,
      prevCollected: number[],
      isFinal: boolean,
      simStatus: 'win' | 'fail'
    ): number[] => {
      const merged = Array.from(new Set([...prevCollected, ...ev.newCrystals]));
      setActiveBlockIdx(stepIndex);

      if (!muted) SFX.step();
      ctrlRef.current?.notifyStepMove(ev.toPos);

      if (ev.newCrystals.length > 0) {
        if (!muted) SFX.crystal();
        ctrlRef.current?.notifyCrystalCollected(ev.newCrystals[0]);
      }

      const failedHere = ev.status !== 'ok' || (isFinal && simStatus === 'fail');
      const wonHere = isFinal && simStatus === 'win';

      setPose((p) => ({
        ...p,
        tileIndex: ev.toPos,
        running: !isFinal,
        failed: failedHere,
        won: wonHere,
        collectedTiles: merged
      }));

      if (failedHere) {
        ctrlRef.current?.notifyFailBump(ev.toPos);
        setHighlightGuide(true);
        if (!pose.equipped) {
          speakCue('l1_need_wheels', 'Tap Wheels first so SparkBot can drive!');
        } else {
          speakCue('l1_need_more', 'Almost there! Count 5 blue arrows to reach the Beacon Gate.');
        }
      } else if (wonHere) {
        if (!muted) SFX.victoryStars(3);
        ctrlRef.current?.notifyVictory();
        speakCue('l1_victory', 'First Spark! SparkBot reached the Salvage Beacon Gate!');
      }

      return merged;
    },
    [muted, pose.equipped, speakCue]
  );

  const handleRun = () => {
    clearTimers();
    if (!pose.equipped) {
      setHighlightGuide(true);
      speakCue('l1_wheels_first', 'Tap Wheels first so SparkBot can roll down the salvage rail!');
      return;
    }
    if (program.length === 0) {
      setHighlightGuide(true);
      speakCue('l1_empty', 'Tap the blue arrow 5 times, then press green Play!');
      return;
    }

    if (!muted) SFX.click();
    setGuideText(null);
    setStepMode(false);
    setPendingSim(null);
    ctrlRef.current?.resetScene();

    const sim = simulateProgram(level1, chassis, program, []);
    setPose((p) => ({ ...INITIAL_L1_POSE, equipped: p.equipped, running: true }));

    let runningCollected: number[] = [];
    sim.events.forEach((ev, idx) => {
      const tid = window.setTimeout(() => {
        const isFinal = idx === sim.events.length - 1;
        runningCollected = applyEvent(ev, idx, runningCollected, isFinal, sim.status);
        if (isFinal) setActiveBlockIdx(null);
      }, 240 + idx * 460);
      timersRef.current.push(tid);
    });
  };

  const handleStep = () => {
    clearTimers();
    if (!pose.equipped) {
      speakCue('l1_step_wheels', 'Tap Wheels first, then tap Step!');
      return;
    }
    if (program.length === 0) {
      setHighlightGuide(true);
      speakCue('l1_step_empty', 'Tap the blue arrow below, then tap Step!');
      return;
    }

    if (!stepMode || !pendingSim) {
      const sim = simulateProgram(level1, chassis, program, []);
      if (sim.events.length === 0) return;
      ctrlRef.current?.resetScene();
      setStepMode(true);
      setPose((p) => ({ ...INITIAL_L1_POSE, equipped: p.equipped, running: true }));
      const isFinal = sim.events.length === 1;
      applyEvent(sim.events[0], 0, [], isFinal, sim.status);
      if (isFinal) {
        setStepMode(false);
        setActiveBlockIdx(null);
      } else {
        setPendingSim({ events: sim.events, nextIdx: 1, status: sim.status });
      }
      return;
    }

    const { events, nextIdx, status } = pendingSim;
    const ev = events[nextIdx];
    if (!ev) return;
    const isFinal = nextIdx === events.length - 1;
    applyEvent(ev, nextIdx, pose.collectedTiles, isFinal, status);
    if (isFinal) {
      setStepMode(false);
      setPendingSim(null);
      setActiveBlockIdx(null);
    } else {
      setPendingSim({ events, nextIdx: nextIdx + 1, status });
    }
  };

  const handleGuideButton = () => {
    const next = !highlightGuide;
    setHighlightGuide(next);
    if (next) {
      speakCue(
        'l1_guide',
        !pose.equipped
          ? 'Step 1: Tap Wheels! Step 2: Count 5 blue arrows to the Beacon Gate!'
          : program.length < 5
            ? `Count ${5 - program.length} more blue arrow${5 - program.length === 1 ? '' : 's'} to reach the Beacon Gate!`
            : 'All 5 arrows ready! Tap green Play!'
      );
    } else {
      setGuideText(null);
      SPEECH.stop();
    }
  };

  const handleReset = () => {
    if (!muted) SFX.uiTick();
    clearTimers();
    SPEECH.stop();
    setGuideText(null);
    setProgram([]);
    setHistory([]);
    setPose(INITIAL_L1_POSE);
    setActiveBlockIdx(null);
    setStepMode(false);
    setPendingSim(null);
    setCameraPreset('overview');
    ctrlRef.current?.resetScene();
  };

  const charDef = BOT_CHARACTERS[characterId];
  const needCount = Math.max(0, 5 - program.length);
  const readyToGo = pose.equipped && program.length >= 5;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Full-Viewport 3D Sci-Fi Junkyard Diorama */}
      <div
        ref={mountRef}
        data-testid="p3-l1-canvas"
        className="webgl-canvas-mount absolute inset-0 h-full w-full"
      />

      {webglFallback && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950 p-6 text-center">
          <p className="max-w-sm text-sm font-bold text-amber-100">
            WebGL preview unavailable; Level 1 visual instruction dock remains interactive.
          </p>
        </div>
      )}

      {/* Clean Minimal Top Bar (Zero Pill Soup, Zero Phone Overflow, ≥44px Touch Targets) */}
      <header className="safe-top pointer-events-none relative z-20 flex items-center justify-between gap-2 px-2.5 py-2 sm:px-4 sm:py-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <a
            href="/"
            aria-label="Main App"
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-950/92 px-3 text-xs font-bold text-slate-100 hover:border-amber-300 active:scale-95"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Main</span>
          </a>

          <div className="flex flex-col leading-tight text-white drop-shadow-[0_2px_4px_rgba(2,6,23,0.92)]">
            <h1 className="text-sm font-black tracking-tight sm:text-base">
              First Spark
            </h1>
            <p className="hidden text-xs font-bold text-amber-200 sm:block tabular-nums">
              {program.length}/5 steps · {pose.collectedTiles.length}/2 crystals
            </p>
          </div>
        </div>

        {/* Utility Action Buttons (every target ≥ 48x48px) */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="p3-l1-cam-btn"
            onClick={() => {
              if (!muted) SFX.uiTick();
              setCameraPreset((prev) => (prev === 'overview' ? 'closeup' : 'overview'));
            }}
            aria-label={cameraPreset === 'overview' ? 'Switch to Close-Up Camera' : 'Switch to Route Overview'}
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/70 bg-slate-950/92 px-3 text-xs font-black text-sky-100 hover:border-sky-300 active:scale-95"
          >
            <Camera className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            <span className="hidden md:inline">
              {cameraPreset === 'overview' ? 'Route View' : 'Bot View'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleGuideButton}
            aria-label="Listen to Visual Guide"
            className={`flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-black active:scale-95 ${
              highlightGuide
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-amber-400/70 bg-slate-950/92 text-amber-200'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!muted) SFX.click();
              const idx = BOT_CHARACTER_ORDER.indexOf(characterId);
              setCharacterId(BOT_CHARACTER_ORDER[(idx + 1) % BOT_CHARACTER_ORDER.length]);
            }}
            aria-label={`Switch character (${charDef.name})`}
            className="hidden h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-950/92 px-3 text-xs font-bold text-slate-100 hover:border-sky-400 active:scale-95 sm:flex"
          >
            <UserCheck className="h-4 w-4 text-sky-300" aria-hidden="true" />
            <span className="hidden lg:inline">{charDef.name}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              SFX.setMuted(next);
              SPEECH.applySettings(next, SFX.voiceVolume);
              if (!next) SFX.uiTick();
            }}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-600 bg-slate-950/92 text-slate-100 hover:border-sky-400 active:scale-95"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-rose-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset Level 1 Preview"
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-600 bg-slate-950/92 text-slate-100 hover:border-slate-400 active:scale-95"
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Spoken Kid Guidance Toast (only when triggered, never overlaps center robot) */}
      {guideText && (
        <div className="pointer-events-none relative z-20 flex justify-center px-3 pt-1">
          <div
            role="status"
            className="pointer-events-auto flex max-w-md items-center gap-2 rounded-xl border-2 border-amber-300 bg-slate-950/94 px-3 py-1.5 text-xs font-bold text-amber-100 shadow-lg"
          >
            <Volume2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{guideText}</span>
            <button
              type="button"
              onClick={() => {
                setGuideText(null);
                SPEECH.stop();
              }}
              aria-label="Dismiss message"
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Picture-First Instruction Dock (Collapsible for clear 3D admiration) */}
      <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2.5 pb-2.5 sm:px-5 sm:pb-4">
        {collapsed ? (
          <div
            data-testid="p3-l1-collapsed-bar"
            className="pointer-events-auto flex items-center gap-2 rounded-2xl border-2 border-amber-400/70 bg-slate-950/94 px-3 py-1.5 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Show Controls"
              className="flex h-12 min-h-[48px] items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 px-3.5 text-xs font-black text-slate-100"
            >
              <ChevronUp className="h-5 w-5 text-amber-300" aria-hidden="true" />
              <span>Controls ({program.length}/5)</span>
            </button>
            <button
              type="button"
              onClick={pose.won ? handleStop : handleRun}
              aria-label={pose.won ? 'Replay' : 'Play'}
              className="flex h-12 min-h-[48px] min-w-[76px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-400 px-4 text-sm font-black text-slate-950"
            >
              {pose.won ? (
                <>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Again</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <section
            data-testid="p3-l1-dock"
            aria-label="Simple Visual Instructions"
            className="pointer-events-auto flex w-full max-w-3xl flex-col gap-2.5 rounded-2xl border-2 border-amber-400/60 bg-slate-950/92 p-3 shadow-[0_18px_46px_rgba(2,6,23,0.85)]"
          >
            {/* Row 1: 3 Big Visual Picture Steps -> 1. Wheels · 2. Tap 5 Blue Arrows · 3. Green Play */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {/* Step 1: Equip Wheels + Laser */}
                <button
                  type="button"
                  data-testid="p3-l1-equip-btn"
                  onClick={handleToggleEquip}
                  aria-label={pose.equipped ? 'Wheels Equipped' : 'Equip Wheels'}
                  className={`flex h-12 min-h-[48px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-black transition-transform active:scale-95 ${
                    pose.equipped
                      ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
                      : 'border-amber-300 bg-amber-400 text-slate-950 ring-2 ring-amber-300/75'
                  }`}
                >
                  {pose.equipped ? (
                    <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Wrench className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{pose.equipped ? 'Wheels Ready' : '1. Add Wheels'}</span>
                </button>

                {/* Step 2: Primary Child Action — Tap Move Forward */}
                <button
                  type="button"
                  data-testid="p3-l1-add-move-btn"
                  onClick={handleAddMove}
                  disabled={pose.running || program.length >= 7}
                  aria-label="Add Move Forward Step"
                  className={`flex h-12 min-h-[48px] min-w-[116px] items-center justify-center gap-2 rounded-xl border-2 px-3.5 text-sm font-black transition-transform active:scale-95 disabled:opacity-45 ${
                    highlightGuide && pose.equipped && needCount > 0
                      ? 'border-sky-300 bg-sky-500 text-slate-950 ring-2 ring-sky-300/80'
                      : 'border-sky-400 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                  }`}
                >
                  <ArrowRight className="h-5 w-5 stroke-[3]" aria-hidden="true" />
                  <span>{needCount > 0 ? `Move (${needCount} left)` : 'Move +1'}</span>
                </button>
              </div>

              {/* Step 3: Step + Big Green Play + Collapse */}
              <div className="flex items-center gap-1.5">
                {pose.running ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop SparkBot"
                    className="flex h-12 min-h-[48px] min-w-[76px] items-center justify-center gap-1.5 rounded-xl border border-rose-400 bg-rose-500/25 px-3.5 text-sm font-black text-rose-100"
                  >
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleStep}
                      aria-label="Step Forward One Tile"
                      className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-xl border border-sky-300/80 bg-sky-400 px-3 text-xs font-black text-slate-950 active:scale-95"
                    >
                      <StepForward className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                      <span className="hidden sm:inline">Step</span>
                    </button>

                    <button
                      type="button"
                      data-testid="p3-l1-run-btn"
                      onClick={pose.won ? handleStop : handleRun}
                      aria-label={pose.won ? 'Play Again' : 'Play Robot Program'}
                      className={`flex h-12 min-h-[48px] min-w-[92px] items-center justify-center gap-1.5 rounded-xl border-2 px-4 text-sm font-black text-slate-950 active:scale-95 ${
                        readyToGo && !pose.won
                          ? 'border-emerald-200 bg-emerald-400 ring-2 ring-emerald-300/80'
                          : 'border-emerald-300 bg-emerald-400'
                      }`}
                    >
                      {pose.won ? (
                        <>
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Again</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                          <span>Play</span>
                        </>
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Hide Controls"
                  className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:border-slate-400 active:scale-95"
                >
                  <ChevronDown className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Row 2: Visual 5-Slot Counting Path (1 → 2 → 3 → 4 → 5 → Beacon Gate) + Undo / Clear */}
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <div className="no-scrollbar flex min-h-[52px] flex-1 items-center gap-1 overflow-x-auto rounded-xl border border-slate-700/90 bg-slate-900/90 px-1.5 py-1.5 sm:gap-1.5 sm:px-2.5">
                {[0, 1, 2, 3, 4].map((slotIdx) => {
                  const blk = program[slotIdx];
                  const isActive = activeBlockIdx === slotIdx;
                  const hasCrystal = slotIdx === 1 || slotIdx === 3;
                  if (blk) {
                    return (
                      <button
                        key={blk.id}
                        type="button"
                        onClick={() => handleRemoveBlock(slotIdx)}
                        aria-label={`Remove step ${slotIdx + 1}`}
                        className={`relative flex h-11 min-h-[44px] flex-1 min-w-[38px] max-w-[56px] shrink-0 items-center justify-center gap-0.5 rounded-xl border-2 px-1 text-xs font-black sm:min-w-[48px] sm:gap-1 sm:px-2 ${
                          isActive
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-sky-400 bg-sky-500/25 text-sky-100 hover:border-rose-400'
                        }`}
                      >
                        <BlockIcon type="MOVE" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span className="tabular-nums">{slotIdx + 1}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={handleAddMove}
                      aria-label={`Empty step slot ${slotIdx + 1}`}
                      className="flex h-11 min-h-[44px] flex-1 min-w-[38px] max-w-[56px] shrink-0 items-center justify-center gap-0.5 rounded-xl border border-dashed border-slate-600 bg-slate-950/60 px-1 text-xs font-bold text-slate-400 hover:border-sky-400 hover:text-sky-200 sm:min-w-[48px] sm:gap-1 sm:px-2"
                    >
                      <span className="tabular-nums">{slotIdx + 1}</span>
                      {hasCrystal && (
                        <Diamond className="h-3 w-3 fill-cyan-300/60 text-cyan-300/60" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}

                {program.slice(5).map((extraBlk, extraIdx) => (
                  <button
                    key={extraBlk.id}
                    type="button"
                    onClick={() => handleRemoveBlock(5 + extraIdx)}
                    aria-label={`Remove extra step ${6 + extraIdx}`}
                    className="flex h-11 min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border-2 border-amber-400/70 bg-amber-500/20 px-1.5 text-xs font-black text-amber-100 sm:min-w-[48px] sm:px-2"
                  >
                    <BlockIcon type="MOVE" className="h-4 w-4" />
                  </button>
                ))}

                {/* Visual Destination Beacon Goal Chip */}
                <span className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-2 text-xs font-black text-emerald-200 sm:px-2.5">
                  <Flag className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  <span className="hidden sm:inline">Gate</span>
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0 || pose.running}
                  aria-label="Undo Step"
                  className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 disabled:opacity-35 sm:h-12 sm:min-h-[48px] sm:min-w-[48px]"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={program.length === 0 || pose.running}
                  aria-label="Clear Steps"
                  className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-rose-300 disabled:opacity-35 sm:h-12 sm:min-h-[48px] sm:min-w-[48px]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Diamond,
  Eye,
  Flag,
  Layers,
  Play,
  Puzzle,
  RotateCcw,
  Sparkles,
  Square,
  StepForward,
  Trash2,
  Undo2,
  UserCheck,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap
} from 'lucide-react';
import {
  BOT_CHARACTERS,
  BOT_CHARACTER_ORDER,
  countBlocks,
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
  createLevel5CodePreviewScene,
  type Level5CodePreviewController,
  type Level5PreviewPose
} from '../three/level5CodePreviewScene';
import {
  createLevel22AquaPreviewScene,
  type Level22AquaHudSnapshot,
  type Level22AquaPreviewController
} from '../three/level22AquaPreviewScene';

export type Priority2View = 'l5' | 'l22';

interface TabletUiUxPreviewProps {
  initialView?: Priority2View;
}

let p2Uid = 100;
function makeCmd(type: 'MOVE' | 'JUMP' | 'BOOST' | 'LOOP'): CodeBlock {
  p2Uid += 1;
  if (type === 'LOOP') {
    return { id: `p2_loop_${p2Uid}`, type: 'LOOP', count: 2, children: [] };
  }
  return { id: `p2_${type.toLowerCase()}_${p2Uid}`, type };
}

const INITIAL_L5_POSE: Level5PreviewPose = {
  tileIndex: 0,
  running: false,
  boosting: false,
  failed: false,
  won: false,
  collectedTiles: []
};

const INITIAL_L22_SNAP: Level22AquaHudSnapshot = {
  active: true,
  uploaded: false,
  complete: false,
  heightIndex: 0,
  currentY: 0,
  targetY: 0,
  observedCount: 0,
  samplesCount: 0,
  targetLabel: 'Shell observatory',
  targetKind: 'observe',
  targetDistance: 12,
  targetAngleRad: -0.7,
  actionLabel: 'Observe',
  actionReady: false,
  surgeReady: true,
  surgeActiveSec: 0,
  surgeCooldownSec: 0
};

export const TabletUiUxPreview: React.FC<TabletUiUxPreviewProps> = ({
  initialView = 'l5'
}) => {
  const [view, setView] = useState<Priority2View>(initialView);
  const [characterId, setCharacterId] = useState<BotCharacterId>('sparkbot');
  const [muted, setMuted] = useState(() => SFX.muted);
  const [webglFallback, setWebglFallback] = useState(false);
  const [guideCueText, setGuideCueText] = useState<string | null>(null);

  // Level 5 state
  const l5MountRef = useRef<HTMLDivElement | null>(null);
  const l5CtrlRef = useRef<Level5CodePreviewController | null>(null);
  const l5TimersRef = useRef<number[]>([]);
  const [l5Program, setL5Program] = useState<CodeBlock[]>([]);
  const [l5History, setL5History] = useState<CodeBlock[][]>([]);
  const [l5ActiveLoopId, setL5ActiveLoopId] = useState<string | null>(null);
  const [l5Collapsed, setL5Collapsed] = useState(false);
  const [l5Pose, setL5Pose] = useState<Level5PreviewPose>(INITIAL_L5_POSE);
  const [l5ActiveBlockId, setL5ActiveBlockId] = useState<string | null>(null);
  const [l5HintOn, setL5HintOn] = useState(false);
  const [l5StepMode, setL5StepMode] = useState(false);
  const [l5PendingSteps, setL5PendingSteps] = useState<{
    events: ReturnType<typeof simulateProgram>['events'];
    nextIdx: number;
    status: 'win' | 'fail';
    failReason: string | null;
  } | null>(null);

  // Level 22 state
  const l22MountRef = useRef<HTMLDivElement | null>(null);
  const l22CtrlRef = useRef<Level22AquaPreviewController | null>(null);
  const [l22Snap, setL22Snap] = useState<Level22AquaHudSnapshot>(INITIAL_L22_SNAP);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false
  });
  const heldDirsRef = useRef({ up: false, down: false, left: false, right: false });

  const level5 = useMemo(() => getLevelById(5)!, []);
  const l5Chassis = useMemo(() => {
    const grid = createEmptyChassis();
    grid[2][1] = 'wheels';
    grid[1][0] = 'booster';
    grid[1][1] = 'thrusters';
    grid[1][2] = 'laser';
    return grid;
  }, []);

  const clearL5Timers = useCallback(() => {
    for (const tid of l5TimersRef.current) window.clearTimeout(tid);
    l5TimersRef.current = [];
  }, []);

  const sayKidGuidance = useCallback(
    (id: string, spoken: string) => {
      setGuideCueText(spoken);
      if (!muted) {
        SFX.travelChime();
        SPEECH.speak(spoken, id, { playful: true, characterId });
      }
    },
    [characterId, muted]
  );

  // Live L5 path simulation for 3D preview dots
  const l5PreviewSim = useMemo(
    () => simulateProgram(level5, l5Chassis, l5Program, []),
    [l5Chassis, level5, l5Program]
  );
  const l5TotalBlocks = useMemo(() => countBlocks(l5Program), [l5Program]);

  const suggestedL5Cmd = useMemo<'LOOP' | 'BOOST' | 'MOVE' | null>(() => {
    if (!l5HintOn) return null;
    const hasLoop = l5Program.some((b) => b.type === 'LOOP');
    if (!hasLoop) return 'LOOP';
    const loopBlk = l5Program.find((b) => b.type === 'LOOP');
    if (loopBlk && (loopBlk.children?.length || 0) === 0) return 'BOOST';
    if (l5PreviewSim.finalPos < level5.track.length - 1) return 'MOVE';
    return null;
  }, [l5HintOn, l5PreviewSim.finalPos, l5Program, level5.track.length]);

  // Mount Level 5 3D Preview when view === 'l5'
  useEffect(() => {
    if (view !== 'l5') return;
    const el = l5MountRef.current;
    if (!el) return;
    setWebglFallback(false);

    const ctrl = createLevel5CodePreviewScene(
      el,
      {
        characterId,
        dockCollapsed: l5Collapsed,
        previewEndTile: l5PreviewSim.finalPos,
        previewBlocked: l5PreviewSim.status === 'fail' && l5Program.length > 0,
        highlightRamps: l5HintOn,
        pose: l5Pose
      },
      () => setWebglFallback(true),
      () => {
        if (!SFX.muted) SFX.travelChime();
      }
    );
    l5CtrlRef.current = ctrl;

    return () => {
      clearL5Timers();
      SPEECH.stop();
      ctrl.dispose();
      l5CtrlRef.current = null;
    };
    // Mount per mode switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    if (view !== 'l5') return;
    l5CtrlRef.current?.setState({
      characterId,
      dockCollapsed: l5Collapsed,
      previewEndTile: l5PreviewSim.finalPos,
      previewBlocked: l5PreviewSim.status === 'fail' && l5Program.length > 0,
      highlightRamps: l5HintOn,
      pose: l5Pose
    });
  }, [characterId, l5Collapsed, l5HintOn, l5Pose, l5PreviewSim, l5Program.length, view]);

  // Mount Level 22 3D Underwater Preview when view === 'l22'
  useEffect(() => {
    if (view !== 'l22') return;
    const el = l22MountRef.current;
    if (!el) return;
    setWebglFallback(false);

    const ctrl = createLevel22AquaPreviewScene(
      el,
      characterId,
      (snap) => setL22Snap(snap),
      () => setWebglFallback(true),
      () => {
        if (!SFX.muted) SFX.travelChime();
      }
    );
    l22CtrlRef.current = ctrl;

    return () => {
      SPEECH.stop();
      ctrl.dispose();
      l22CtrlRef.current = null;
    };
    // Mount per mode switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    if (view === 'l22') {
      l22CtrlRef.current?.setCharacter(characterId);
    }
  }, [characterId, view]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    SFX.setMuted(next);
    SPEECH.applySettings(next, SFX.voiceVolume);
    if (!next) SFX.uiTick();
  };

  const handleCycleCharacter = () => {
    if (!muted) SFX.click();
    const idx = BOT_CHARACTER_ORDER.indexOf(characterId);
    setCharacterId(BOT_CHARACTER_ORDER[(idx + 1) % BOT_CHARACTER_ORDER.length]);
  };

  // Level 5 Handlers
  const pushL5Program = (next: CodeBlock[]) => {
    setL5History((prev) => [...prev.slice(-15), l5Program]);
    setL5Program(next);
  };

  const handleAddL5Block = (type: 'MOVE' | 'JUMP' | 'BOOST' | 'LOOP') => {
    if (l5Pose.running) return;
    if (!muted) SFX.click();
    const blk = makeCmd(type);
    if (type !== 'LOOP' && l5ActiveLoopId && l5Program.some((b) => b.id === l5ActiveLoopId)) {
      pushL5Program(
        l5Program.map((b) =>
          b.id === l5ActiveLoopId ? { ...b, children: [...(b.children || []), blk] } : b
        )
      );
    } else {
      pushL5Program([...l5Program, blk]);
      if (type === 'LOOP') setL5ActiveLoopId(blk.id);
    }
    l5CtrlRef.current?.notifyBlockAdded();
  };

  const handleCycleLoopCount = (loopId: string) => {
    if (l5Pose.running) return;
    if (!muted) SFX.uiTick();
    pushL5Program(
      l5Program.map((b) =>
        b.id === loopId && b.type === 'LOOP'
          ? { ...b, count: (b.count || 2) >= 4 ? 2 : (b.count || 2) + 1 }
          : b
      )
    );
  };

  const handleRemoveL5Block = (id: string) => {
    if (l5Pose.running) return;
    if (!muted) SFX.uiTick();
    const filtered = l5Program
      .filter((b) => b.id !== id)
      .map((b) =>
        b.children ? { ...b, children: b.children.filter((c) => c.id !== id) } : b
      );
    if (l5ActiveLoopId === id) setL5ActiveLoopId(null);
    pushL5Program(filtered);
  };

  const handleUndoL5 = () => {
    if (l5Pose.running || l5History.length === 0) return;
    if (!muted) SFX.uiTick();
    const prev = l5History[l5History.length - 1];
    setL5History((h) => h.slice(0, -1));
    setL5Program(prev);
  };

  const handleClearL5 = () => {
    if (l5Pose.running) return;
    if (!muted) SFX.uiTick();
    setL5History((h) => [...h.slice(-15), l5Program]);
    setL5Program([]);
    setL5ActiveLoopId(null);
    setL5Pose(INITIAL_L5_POSE);
    l5CtrlRef.current?.resetScene();
  };

  const handleStopL5 = useCallback(() => {
    clearL5Timers();
    SPEECH.stop();
    setL5Pose(INITIAL_L5_POSE);
    setL5ActiveBlockId(null);
    setL5StepMode(false);
    setL5PendingSteps(null);
    l5CtrlRef.current?.resetScene();
  }, [clearL5Timers]);

  const applySingleSimEvent = useCallback(
    (
      ev: ReturnType<typeof simulateProgram>['events'][number],
      prevCollected: number[],
      isFinal: boolean,
      simStatus: 'win' | 'fail',
      failReason: string | null
    ): number[] => {
      const merged = Array.from(new Set([...prevCollected, ...ev.newCrystals]));
      setL5ActiveBlockId(ev.blockId);

      if (ev.action === 'BOOST') {
        if (!muted) SFX.boost();
        l5CtrlRef.current?.notifyBoosterBlast(ev.toPos);
      } else if (ev.action === 'JUMP') {
        if (!muted) SFX.jump();
      } else {
        if (!muted) SFX.step();
      }

      if (ev.newCrystals.length > 0) {
        if (!muted) SFX.crystal();
        l5CtrlRef.current?.notifyCrystalCollected(ev.newCrystals[0]);
      }

      const failedHere = ev.status !== 'ok' || (isFinal && simStatus === 'fail');
      const wonHere = isFinal && simStatus === 'win';

      setL5Pose({
        tileIndex: ev.toPos,
        running: !isFinal,
        boosting: ev.action === 'BOOST',
        failed: failedHere,
        won: wonHere,
        collectedTiles: merged
      });

      if (failedHere) {
        l5CtrlRef.current?.notifyFailBump(ev.toPos);
        const gentleMsg =
          failReason && failReason.toLowerCase().includes('boost')
            ? 'Steep pink ramps need Turbo Boost! Put Boost inside a Loop.'
            : 'Almost! Add more Boost steps to reach the glowing gate.';
        sayKidGuidance('l5_retry', gentleMsg);
        setL5Collapsed(false);
        setL5HintOn(true);
      } else if (wonHere) {
        if (!muted) SFX.victoryStars(3);
        l5CtrlRef.current?.notifyVictory();
        sayKidGuidance('l5_win', 'Awesome! SparkBot rocketed up the sky ramps!');
      }

      return merged;
    },
    [muted, sayKidGuidance]
  );

  const handleRunL5 = () => {
    clearL5Timers();
    if (l5Program.length === 0) {
      setL5HintOn(true);
      sayKidGuidance('l5_empty', 'Tap Boost or Loop below, then press green Play!');
      return;
    }
    if (!muted) SFX.click();
    setL5HintOn(false);
    setGuideCueText(null);
    setL5Collapsed(true); // Collapse panel so 3D ramp gameplay fills the tablet screen!
    setL5StepMode(false);
    setL5PendingSteps(null);
    l5CtrlRef.current?.resetScene();

    const sim = simulateProgram(level5, l5Chassis, l5Program, []);
    setL5Pose({ ...INITIAL_L5_POSE, running: true });

    if (sim.events.length === 0) {
      sayKidGuidance('l5_nop', 'Put a Boost block inside your Loop, then tap Play!');
      setL5Collapsed(false);
      setL5Pose({ ...INITIAL_L5_POSE, failed: true });
      return;
    }

    let runningCollected: number[] = [];
    sim.events.forEach((ev, idx) => {
      const tid = window.setTimeout(() => {
        const isFinal = idx === sim.events.length - 1;
        runningCollected = applySingleSimEvent(
          ev,
          runningCollected,
          isFinal,
          sim.status,
          sim.failReason
        );
        if (isFinal) {
          setL5ActiveBlockId(null);
        }
      }, 280 + idx * 540);
      l5TimersRef.current.push(tid);
    });
  };

  const handleStepL5 = () => {
    clearL5Timers();
    if (l5Program.length === 0) {
      setL5HintOn(true);
      sayKidGuidance('l5_step_empty', 'Tap Loop and Boost first, then tap Step!');
      return;
    }
    if (!l5StepMode || !l5PendingSteps) {
      const sim = simulateProgram(level5, l5Chassis, l5Program, []);
      if (sim.events.length === 0) {
        setL5HintOn(true);
        sayKidGuidance('l5_step_empty_loop', 'Put Boost inside your Loop first!');
        return;
      }
      l5CtrlRef.current?.resetScene();
      setL5StepMode(true);
      setL5Pose({ ...INITIAL_L5_POSE, running: true });
      const first = sim.events[0];
      const isFinal = sim.events.length === 1;
      applySingleSimEvent(first, [], isFinal, sim.status, sim.failReason);
      if (isFinal) {
        setL5StepMode(false);
        setL5ActiveBlockId(null);
      } else {
        setL5PendingSteps({
          events: sim.events,
          nextIdx: 1,
          status: sim.status,
          failReason: sim.failReason
        });
      }
      return;
    }

    const { events, nextIdx, status, failReason } = l5PendingSteps;
    const ev = events[nextIdx];
    if (!ev) return;
    const isFinal = nextIdx === events.length - 1;
    applySingleSimEvent(ev, l5Pose.collectedTiles, isFinal, status, failReason);
    if (isFinal) {
      setL5StepMode(false);
      setL5PendingSteps(null);
      setL5ActiveBlockId(null);
    } else {
      setL5PendingSteps({ events, nextIdx: nextIdx + 1, status, failReason });
    }
  };

  const handleL5AudioHint = () => {
    const nextHint = !l5HintOn;
    setL5HintOn(nextHint);
    if (nextHint) {
      sayKidGuidance(
        'l5_hint',
        'Use Loop times 2 with Boost inside, plus Move at the end to reach the green gate!'
      );
    } else {
      setGuideCueText(null);
      SPEECH.stop();
    }
  };

  // Level 22 Handlers (Joystick + D-Pad + Dive / Rise / Fin Surge / Interact)
  const syncDpadToScene = useCallback(() => {
    const d = heldDirsRef.current;
    const forward = (d.up ? 1 : 0) - (d.down ? 1 : 0);
    const strafe = (d.right ? 1 : 0) - (d.left ? 1 : 0);
    l22CtrlRef.current?.setMoveInput(forward, strafe);
  }, []);

  const bindDirButton = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      heldDirsRef.current[dir] = true;
      syncDpadToScene();
    },
    onPointerUp: () => {
      heldDirsRef.current[dir] = false;
      syncDpadToScene();
    },
    onPointerLeave: () => {
      if (heldDirsRef.current[dir]) {
        heldDirsRef.current[dir] = false;
        syncDpadToScene();
      }
    },
    onPointerCancel: () => {
      heldDirsRef.current[dir] = false;
      syncDpadToScene();
    },
    onLostPointerCapture: () => {
      heldDirsRef.current[dir] = false;
      syncDpadToScene();
    }
  });

  const handleJoystickPointer = (clientX: number, clientY: number) => {
    const box = joyRef.current?.getBoundingClientRect();
    if (!box) return;
    const cx = box.left + box.width * 0.5;
    const cy = box.top + box.height * 0.5;
    const maxR = Math.max(24, box.width * 0.34);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy, active: true });
    l22CtrlRef.current?.setMoveInput(-dy / maxR, dx / maxR);
  };

  const handleReleaseJoystick = () => {
    setJoyKnob({ x: 0, y: 0, active: false });
    syncDpadToScene();
  };

  const handleAquaDive = () => {
    if (l22CtrlRef.current?.dive()) {
      if (!muted) SFX.uiTick();
    }
  };
  const handleAquaRise = () => {
    if (l22CtrlRef.current?.rise()) {
      if (!muted) SFX.uiTick();
    }
  };
  const handleAquaFinSurge = () => {
    if (l22CtrlRef.current?.finSurge()) {
      if (!muted) SFX.boost();
    }
  };
  const handleAquaInteract = () => {
    const res = l22CtrlRef.current?.interact();
    if (!res) return;
    if (res.acted) {
      if (res.complete) {
        if (!muted) SFX.victoryStars(3);
        sayKidGuidance('l22_done', 'Reef Survey complete! Great swimming, Explorer!');
      } else {
        if (!muted) SFX.crystal();
        sayKidGuidance('l22_step', `${res.action} complete! Follow the arrow to the next reef beacon.`);
      }
    } else {
      l22CtrlRef.current?.pulseGuideBeacon();
      sayKidGuidance('l22_far', `Swim closer to the ${l22Snap.targetLabel}!`);
    }
  };

  const handleL22AudioGuide = () => {
    l22CtrlRef.current?.pulseGuideBeacon();
    const depthDiff = Math.round((l22Snap.targetY - l22Snap.currentY) * 10) / 10;
    const depthCue =
      depthDiff > 0.6
        ? 'Tap Rise to swim higher.'
        : depthDiff < -0.6
          ? 'Tap Dive to swim deeper.'
          : 'You are at the right depth!';
    sayKidGuidance(
      'l22_guide',
      `Follow the bright beacon ${l22Snap.targetDistance} meters away. ${depthCue}`
    );
  };

  const handleResetActive = () => {
    if (!muted) SFX.uiTick();
    setGuideCueText(null);
    SPEECH.stop();
    if (view === 'l5') {
      clearL5Timers();
      setL5Program([]);
      setL5History([]);
      setL5ActiveLoopId(null);
      setL5Pose(INITIAL_L5_POSE);
      setL5ActiveBlockId(null);
      setL5HintOn(false);
      setL5StepMode(false);
      setL5PendingSteps(null);
      setL5Collapsed(false);
      l5CtrlRef.current?.resetScene();
    } else {
      l22CtrlRef.current?.reset();
    }
  };

  const l22DepthTier = l22Snap.heightIndex;
  const l22TargetTier = l22Snap.targetY >= 4 ? 2 : l22Snap.targetY >= 1.5 ? 1 : 0;
  const compassDeg = Math.round((l22Snap.targetAngleRad * 180) / Math.PI);
  const charDef = BOT_CHARACTERS[characterId];

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Live 3D Canvas Viewport */}
      {view === 'l5' ? (
        <div
          ref={l5MountRef}
          data-testid="p2-l5-canvas"
          className="webgl-canvas-mount absolute inset-0 h-full w-full"
        />
      ) : (
        <div
          ref={l22MountRef}
          data-testid="p2-l22-canvas"
          className="webgl-canvas-mount absolute inset-0 h-full w-full"
        />
      )}

      {webglFallback && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950 p-6 text-center">
          <p className="max-w-sm text-sm font-bold text-cyan-100">
            WebGL preview unavailable in this browser context; tablet UI layout remains active.
          </p>
        </div>
      )}

      {/* Clean Top Bar (zero clutter, zero horizontal overflow on 375px phones, ≥44px touch targets) */}
      <header className="safe-top pointer-events-none relative z-20 flex items-center justify-between gap-1.5 px-2 py-2 sm:px-4 sm:py-3">
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <a
            href="/"
            aria-label="Main App"
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-950/92 px-2.5 text-xs font-bold text-slate-100 hover:border-sky-400 active:scale-95 sm:px-3"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Main</span>
          </a>

          {/* Preview Switcher (Level 5 <-> Level 22) */}
          <div
            role="tablist"
            aria-label="Priority 2 Tablet Preview Switcher"
            className="flex h-[52px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-950/92 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === 'l5'}
              onClick={() => {
                if (!muted) SFX.uiTick();
                setGuideCueText(null);
                setView('l5');
              }}
              className={`flex h-11 min-h-[44px] min-w-[54px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-black transition-colors sm:min-w-[82px] sm:px-2.5 ${
                view === 'l5'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Puzzle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lv.5</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'l22'}
              onClick={() => {
                if (!muted) SFX.uiTick();
                setGuideCueText(null);
                setView('l22');
              }}
              className={`flex h-11 min-h-[44px] min-w-[58px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-black transition-colors sm:min-w-[88px] sm:px-2.5 ${
                view === 'l22'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Waves className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lv.22</span>
            </button>
          </div>
        </div>

        {/* Minimal Mission Status Telemetry (inline on tablet/desktop, sub-pill on <640px) */}
        <div className="pointer-events-auto hidden h-12 shrink-0 items-center gap-3 rounded-xl border border-slate-700/90 bg-slate-950/92 px-3 text-sm font-black tabular-nums sm:flex">
          {view === 'l5' ? (
            <>
              <span className="inline-flex items-center gap-1 text-emerald-300" aria-label={`Blocks ${l5TotalBlocks} of ${level5.parBlocks}`}>
                <Puzzle className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{l5TotalBlocks}/{level5.parBlocks}</span>
              </span>
              <span className="h-4 w-px bg-slate-700" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 text-cyan-300" aria-label={`Crystals ${l5Pose.collectedTiles.length} of 2`}>
                <Diamond className="h-4 w-4 fill-cyan-300 text-cyan-300" aria-hidden="true" />
                <span>{l5Pose.collectedTiles.length}/2</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-cyan-300" aria-label={`Observatories ${l22Snap.observedCount} of 3`}>
                <Eye className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <span>{l22Snap.observedCount}/3</span>
              </span>
              <span className="h-4 w-px bg-slate-700" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 text-pink-300" aria-label={`Samples ${l22Snap.samplesCount} of 3`}>
                <Diamond className="h-4 w-4 fill-pink-300 text-pink-300" aria-hidden="true" />
                <span>{l22Snap.samplesCount}/3</span>
              </span>
            </>
          )}
        </div>

        {/* Right Utility Group (≥48x48px) */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={view === 'l5' ? handleL5AudioHint : handleL22AudioGuide}
            aria-label={view === 'l5' ? 'Listen to Coding Hint' : 'Listen to Reef Guide'}
            className={`flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-black active:scale-95 sm:px-3 ${
              (view === 'l5' && l5HintOn)
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-amber-400/65 bg-slate-950/92 text-amber-200 hover:border-amber-300'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={handleCycleCharacter}
            aria-label={`Switch character (${charDef.name})`}
            className="hidden h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/55 bg-slate-950/92 px-3 text-xs font-bold text-sky-100 hover:border-sky-300 active:scale-95 sm:flex"
          >
            <UserCheck className="h-4 w-4 text-sky-300" aria-hidden="true" />
            <span className="hidden lg:inline">{charDef.name}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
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
            onClick={handleResetActive}
            aria-label="Reset Preview"
            className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-600 bg-slate-950/92 text-slate-100 hover:border-slate-400 active:scale-95"
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Phone-only compact centered Telemetry strip (<640px) */}
      <div className="pointer-events-none relative z-20 flex justify-center px-3 pb-1 sm:hidden">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700/90 bg-slate-950/92 px-3 py-1 text-xs font-black tabular-nums">
          {view === 'l5' ? (
            <>
              <span className="inline-flex items-center gap-1 text-emerald-300" aria-label={`Blocks ${l5TotalBlocks} of ${level5.parBlocks}`}>
                <Puzzle className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>{l5TotalBlocks}/{level5.parBlocks}</span>
              </span>
              <span className="h-3.5 w-px bg-slate-700" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 text-cyan-300" aria-label={`Crystals ${l5Pose.collectedTiles.length} of 2`}>
                <Diamond className="h-3.5 w-3.5 fill-cyan-300 text-cyan-300" aria-hidden="true" />
                <span>{l5Pose.collectedTiles.length}/2</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-cyan-300" aria-label={`Observatories ${l22Snap.observedCount} of 3`}>
                <Eye className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>{l22Snap.observedCount}/3</span>
              </span>
              <span className="h-3.5 w-px bg-slate-700" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 text-pink-300" aria-label={`Samples ${l22Snap.samplesCount} of 3`}>
                <Diamond className="h-3.5 w-3.5 fill-pink-300 text-pink-300" aria-hidden="true" />
                <span>{l22Snap.samplesCount}/3</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Brief Kid Audio/Visual Guidance Banner (auto-dismissable, top-anchored, never covers center 3D) */}
      {guideCueText && (
        <div className="pointer-events-none relative z-20 flex justify-center px-3 pt-1">
          <div
            role="status"
            className="pointer-events-auto flex max-w-md items-center gap-2 rounded-xl border-2 border-amber-300/80 bg-slate-950/94 px-3 py-1 text-xs font-bold text-amber-100 shadow-lg"
          >
            <Volume2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{guideCueText}</span>
            <button
              type="button"
              onClick={() => {
                setGuideCueText(null);
                SPEECH.stop();
              }}
              aria-label="Dismiss guidance"
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          LEVEL 5: COMPACT COLLAPSIBLE CODING PANEL + VISIBLE 3D GAMEPLAY
         ==================================================================== */}
      {view === 'l5' && (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-2.5 pb-2.5 sm:px-5 sm:pb-4">
          {l5Collapsed ? (
            /* Ultra-slim Collapsed Bar (~60px tall -> 85%+ open 3D view!) */
            <div
              data-testid="p2-l5-collapsed-bar"
              className="pointer-events-auto flex items-center gap-2 rounded-2xl border-2 border-cyan-400/55 bg-slate-950/94 px-3 py-1.5 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => {
                  if (!muted) SFX.uiTick();
                  setL5Collapsed(false);
                }}
                aria-label="Expand Coding Panel"
                className="flex h-12 min-h-[48px] items-center gap-2 rounded-xl border border-sky-400/60 bg-slate-900 px-3.5 text-xs font-black text-sky-100 hover:border-sky-300 active:scale-95 sm:text-sm"
              >
                <ChevronUp className="h-5 w-5 text-sky-300" aria-hidden="true" />
                <span>Blocks ({l5TotalBlocks}/{level5.parBlocks})</span>
              </button>

              {l5Pose.running ? (
                <button
                  type="button"
                  onClick={handleStopL5}
                  aria-label="Stop Robot"
                  className="flex h-12 min-h-[48px] min-w-[56px] items-center justify-center gap-1.5 rounded-xl border border-rose-400 bg-rose-500/25 px-3.5 text-xs font-black text-rose-100 active:scale-95"
                >
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleStepL5}
                    aria-label="Step Program"
                    className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-sky-300/80 bg-sky-500 px-3 text-slate-950 active:scale-95"
                  >
                    <StepForward className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={l5Pose.won ? handleStopL5 : handleRunL5}
                    aria-label={l5Pose.won ? 'Replay Mission' : 'Run Robot Program'}
                    className="flex h-12 min-h-[48px] min-w-[68px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-400 px-4 text-sm font-black text-slate-950 active:scale-95"
                  >
                    {l5Pose.won ? (
                      <>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Again</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                        <span>Run</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          ) : (
            /* Expanded Compact 2-Row Tablet Coding Tray */
            <section
              data-testid="p2-l5-code-panel"
              aria-label="Compact Level 5 Coding Panel"
              className="pointer-events-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border-2 border-cyan-400/50 bg-slate-950/92 p-2.5 shadow-[0_16px_42px_rgba(2,6,23,0.82)] sm:p-3"
            >
              {/* Row 1: Kid-Sized Command Blocks + Step / Run + Collapse */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {(
                    [
                      { type: 'MOVE', label: 'Move', tone: 'border-sky-400/75' },
                      { type: 'JUMP', label: 'Jump', tone: 'border-amber-400/75' },
                      { type: 'BOOST', label: 'Boost', tone: 'border-pink-400/80' },
                      { type: 'LOOP', label: 'Loop', tone: 'border-emerald-400/80' }
                    ] as const
                  ).map((cmd) => {
                    const isSuggested = suggestedL5Cmd === cmd.type;
                    return (
                      <button
                        key={cmd.type}
                        type="button"
                        data-p2-cmd={cmd.type}
                        onClick={() => handleAddL5Block(cmd.type)}
                        aria-label={`Add ${cmd.label} block`}
                        className={`flex h-12 min-h-[48px] min-w-[52px] items-center justify-center gap-1.5 rounded-xl border-2 bg-slate-900 px-2.5 text-xs font-black text-slate-100 transition-transform active:scale-95 sm:px-3 ${
                          isSuggested
                            ? 'border-amber-300 ring-2 ring-amber-300/80 bg-amber-500/20'
                            : `${cmd.tone} hover:brightness-110`
                        }`}
                      >
                        <BlockIcon type={cmd.type} className="h-5 w-5 shrink-0" />
                        <span className="hidden sm:inline">{cmd.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {l5Pose.running ? (
                    <button
                      type="button"
                      onClick={handleStopL5}
                      aria-label="Stop Robot"
                      className="flex h-12 min-h-[48px] min-w-[68px] items-center justify-center gap-1.5 rounded-xl border border-rose-400 bg-rose-500/25 px-3.5 text-xs font-black text-rose-100 active:scale-95"
                    >
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleStepL5}
                        aria-label="Step Program"
                        className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-xl border border-sky-300 bg-sky-400 px-3 text-xs font-black text-slate-950 active:scale-95"
                      >
                        <StepForward className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                        <span className="hidden sm:inline">Step</span>
                      </button>

                      <button
                        type="button"
                        data-testid="p2-l5-run-btn"
                        onClick={l5Pose.won ? handleStopL5 : handleRunL5}
                        aria-label={l5Pose.won ? 'Replay Mission' : 'Run Program'}
                        className="flex h-12 min-h-[48px] min-w-[68px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-400 px-4 text-sm font-black text-slate-950 active:scale-95"
                      >
                        {l5Pose.won ? (
                          <>
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            <span>Again</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                            <span>Run</span>
                          </>
                        )}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!muted) SFX.uiTick();
                      setL5Collapsed(true);
                    }}
                    aria-label="Collapse Coding Panel"
                    className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:border-slate-400 active:scale-95"
                  >
                    <ChevronDown className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Row 2: Snapped Block Rail + Outcome Icon + Undo/Clear */}
              <div className="flex items-center justify-between gap-2">
                <div className="no-scrollbar flex min-h-[54px] flex-1 items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-700/90 bg-slate-900/90 px-2.5 py-1.5">
                  {l5Program.length === 0 ? (
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-400">
                      <Zap className="h-4 w-4 text-pink-400" aria-hidden="true" />
                      <span>Tap blocks above to climb the pink ramps</span>
                    </span>
                  ) : (
                    l5Program.map((blk) => {
                      const active = l5ActiveBlockId === blk.id;
                      if (blk.type === 'LOOP') {
                        const focused = l5ActiveLoopId === blk.id;
                        return (
                          <div
                            key={blk.id}
                            className={`flex shrink-0 items-center gap-1.5 rounded-xl border-2 px-2 py-1 ${
                              active
                                ? 'border-amber-300 bg-amber-400/20'
                                : focused
                                  ? 'border-emerald-300 bg-emerald-500/20'
                                  : 'border-emerald-500/70 bg-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleCycleLoopCount(blk.id)}
                              aria-label={`Loop count ${blk.count || 2}`}
                              className="flex h-11 min-h-[44px] min-w-[48px] items-center justify-center gap-1 rounded-lg bg-emerald-400 px-2 text-xs font-black text-slate-950"
                            >
                              <BlockIcon type="LOOP" className="h-4 w-4" />
                              <span>×{blk.count || 2}</span>
                            </button>
                            <div className="flex min-h-[44px] min-w-[48px] items-center gap-1 rounded-lg border border-dashed border-emerald-400/60 bg-slate-950/80 px-1.5">
                              {(blk.children || []).map((ch) => (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => handleRemoveL5Block(ch.id)}
                                  aria-label={`Remove ${ch.type}`}
                                  className={`flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border ${
                                    l5ActiveBlockId === ch.id
                                      ? 'border-amber-300 bg-amber-400/25'
                                      : 'border-pink-400/70 bg-slate-800'
                                  }`}
                                >
                                  <BlockIcon type={ch.type} className="h-4 w-4" />
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  if (!muted) SFX.uiTick();
                                  setL5ActiveLoopId(focused ? null : blk.id);
                                }}
                                aria-pressed={focused}
                                aria-label={
                                  focused
                                    ? 'Finish adding inside loop'
                                    : 'Select loop to add commands inside'
                                }
                                className={`flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2 text-xs font-black transition-colors ${
                                  focused
                                    ? 'bg-emerald-400/25 text-emerald-200'
                                    : 'text-emerald-300 hover:bg-slate-800'
                                }`}
                              >
                                {focused ? 'Done' : '+'}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveL5Block(blk.id)}
                              aria-label="Remove Loop"
                              className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg bg-slate-700 text-slate-200 hover:bg-rose-500"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={blk.id}
                          type="button"
                          onClick={() => handleRemoveL5Block(blk.id)}
                          aria-label={`Remove ${blk.type} block`}
                          className={`flex h-11 min-h-[44px] min-w-[48px] shrink-0 items-center justify-center gap-1 rounded-xl border-2 px-2 ${
                            active
                              ? 'border-amber-300 bg-amber-400/25'
                              : 'border-sky-400/70 bg-slate-800 hover:border-rose-400'
                          }`}
                        >
                          <BlockIcon type={blk.type} className="h-5 w-5" />
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Live Route Outcome Indicator + Undo / Clear */}
                <div className="flex shrink-0 items-center gap-1.5">
                  {l5Program.length > 0 && (
                    <span
                      aria-label={l5PreviewSim.status === 'win' ? 'Route reaches gate' : 'Route incomplete'}
                      className={`hidden h-12 items-center gap-1 rounded-xl border px-2.5 text-xs font-black sm:inline-flex ${
                        l5PreviewSim.status === 'win'
                          ? 'border-emerald-400/70 bg-emerald-500/18 text-emerald-200'
                          : 'border-amber-400/65 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      <Flag className="h-4 w-4" aria-hidden="true" />
                      <span>{l5PreviewSim.status === 'win' ? 'Ready!' : `Tile ${l5PreviewSim.finalPos}/7`}</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleUndoL5}
                    disabled={l5History.length === 0 || l5Pose.running}
                    aria-label="Undo Block"
                    className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 disabled:opacity-35"
                  >
                    <Undo2 className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleClearL5}
                    disabled={l5Program.length === 0 || l5Pose.running}
                    aria-label="Clear Program"
                    className="flex h-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-rose-300 disabled:opacity-35"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ====================================================================
          LEVEL 22: MINIMAL AQUA HUD (LARGE MOVEMENT, DIVE, RISE & FIN SURGE)
         ==================================================================== */}
      {view === 'l22' && (
        <>
          {/* Compact Top-Center Aqua Beacon & 3-Depth Indicator (leaves SparkBot 100% clear) */}
          <div className="pointer-events-none relative z-10 flex justify-center px-3 pt-1">
            <div
              data-testid="p2-l22-waypoint"
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-cyan-400/65 bg-slate-950/90 px-3.5 py-2 shadow-xl"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500/25 text-cyan-200"
                style={{ transform: `rotate(${compassDeg}deg)` }}
                aria-hidden="true"
              >
                <ArrowUp className="h-4 w-4 stroke-[3]" />
              </span>
              <span className="tabular text-sm font-black text-cyan-200">
                {l22Snap.targetDistance}m
              </span>
              <span className="h-5 w-px bg-slate-700" aria-hidden="true" />
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                {l22Snap.targetKind === 'observe' ? (
                  <Eye className="h-4 w-4 text-teal-300" aria-hidden="true" />
                ) : l22Snap.targetKind === 'sample' ? (
                  <Diamond className="h-4 w-4 fill-pink-300 text-pink-300" aria-hidden="true" />
                ) : (
                  <Compass className="h-4 w-4 text-amber-300" aria-hidden="true" />
                )}
                <span>{l22Snap.targetLabel}</span>
              </span>

              {/* Visual 3-Depth Meter (Shallow / Mid / High) */}
              <div
                aria-label={`Depth level ${l22DepthTier + 1} of 3`}
                className="flex items-center gap-1 pl-1"
              >
                <Layers className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                {[0, 1, 2].map((tier) => {
                  const isHere = tier === l22DepthTier;
                  const isTargetTier = tier === l22TargetTier;
                  return (
                    <span
                      key={tier}
                      className={`h-3 w-3 rounded-full border ${
                        isHere
                          ? 'border-cyan-200 bg-cyan-400 shadow-[0_0_8px_#22d3ee]'
                          : isTargetTier
                            ? 'border-amber-300 bg-amber-400/50'
                            : 'border-slate-600 bg-slate-800'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Corner Ergonomic Thumb Clusters — 100% Open Center Screen */}
          <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-3 pb-3 sm:px-6 sm:pb-5">
            {/* Bottom-Left: Large Touch Steering Pad + Directional Arrows */}
            <div className="pointer-events-auto flex items-end gap-2">
              <div
                ref={joyRef}
                data-testid="p2-l22-joystick"
                aria-label="Aqua Swimming Pad"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleJoystickPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (joyKnob.active) handleJoystickPointer(e.clientX, e.clientY);
                }}
                onPointerUp={handleReleaseJoystick}
                onPointerCancel={handleReleaseJoystick}
                className="relative flex h-36 w-36 touch-none items-center justify-center rounded-full border-2 border-cyan-400/75 bg-slate-950/88 shadow-2xl sm:h-40 sm:w-40"
              >
                {/* Cardinal Tap Helpers (all ≥48x48 effective area via D-pad ring) */}
                <button
                  type="button"
                  {...bindDirButton('up')}
                  aria-label="Swim Forward"
                  className="absolute top-1.5 flex h-12 w-12 items-center justify-center rounded-full text-cyan-200 hover:bg-cyan-500/20 active:scale-90"
                >
                  <ArrowUp className="h-6 w-6 stroke-[2.75]" />
                </button>
                <button
                  type="button"
                  {...bindDirButton('down')}
                  aria-label="Swim Back"
                  className="absolute bottom-1.5 flex h-12 w-12 items-center justify-center rounded-full text-cyan-200 hover:bg-cyan-500/20 active:scale-90"
                >
                  <ArrowDown className="h-6 w-6 stroke-[2.75]" />
                </button>
                <button
                  type="button"
                  {...bindDirButton('left')}
                  aria-label="Swim Left"
                  className="absolute left-1.5 flex h-12 w-12 items-center justify-center rounded-full text-cyan-200 hover:bg-cyan-500/20 active:scale-90"
                >
                  <ArrowLeft className="h-6 w-6 stroke-[2.75]" />
                </button>
                <button
                  type="button"
                  {...bindDirButton('right')}
                  aria-label="Swim Right"
                  className="absolute right-1.5 flex h-12 w-12 items-center justify-center rounded-full text-cyan-200 hover:bg-cyan-500/20 active:scale-90"
                >
                  <ArrowRight className="h-6 w-6 stroke-[2.75]" />
                </button>

                {/* Central Thumb Puck */}
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`
                  }}
                  className="pointer-events-none flex h-14 w-14 items-center justify-center rounded-full border-2 border-cyan-200 bg-cyan-400/90 text-slate-950 shadow-lg"
                >
                  <Waves className="h-6 w-6" />
                </span>
              </div>
            </div>

            {/* Bottom-Right: Contextual Target Action + Large Dive / Rise / Fin Surge Cluster */}
            <div className="pointer-events-auto flex flex-col items-end gap-2.5">
              {/* Contextual Action CTA appears cleanly ONLY above right thumb cluster — never blocking SparkBot */}
              {l22Snap.complete ? (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-slate-950/94 px-4 py-2.5 shadow-2xl">
                  <Check className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                  <span className="text-sm font-black text-emerald-200">Reef Complete!</span>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="p2-l22-action-btn"
                  onClick={handleAquaInteract}
                  aria-label={l22Snap.actionLabel}
                  className={`flex h-13 min-h-[52px] min-w-[148px] items-center justify-center gap-2 rounded-2xl border-2 px-4 text-sm font-black shadow-2xl transition-transform active:scale-95 ${
                    l22Snap.actionReady
                      ? 'border-emerald-200 bg-emerald-400 text-slate-950'
                      : 'border-cyan-400/60 bg-slate-950/92 text-cyan-100'
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{l22Snap.actionReady ? l22Snap.actionLabel : `${l22Snap.targetDistance}m`}</span>
                </button>
              )}

              {/* Large Dive / Rise / Fin Surge Thumb Arc (all ≥56x56px to 68x68px!) */}
              <div className="flex items-end gap-2.5">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="p2-l22-rise-btn"
                    onClick={handleAquaRise}
                    disabled={!l22Snap.active || l22Snap.heightIndex === 2}
                    aria-label="Rise Higher"
                    className={`flex h-14 min-h-[56px] w-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-xs font-black shadow-xl active:scale-95 disabled:opacity-40 sm:h-15 sm:w-20 ${
                      l22TargetTier > l22DepthTier
                        ? 'border-amber-300 bg-cyan-500 text-slate-950 ring-2 ring-amber-300/80'
                        : 'border-cyan-300/80 bg-cyan-700 text-white'
                    }`}
                  >
                    <ArrowUp className="h-5 w-5 stroke-[3]" aria-hidden="true" />
                    <span>Rise</span>
                  </button>

                  <button
                    type="button"
                    data-testid="p2-l22-dive-btn"
                    onClick={handleAquaDive}
                    disabled={!l22Snap.active || l22Snap.heightIndex === 0}
                    aria-label="Dive Deeper"
                    className={`flex h-14 min-h-[56px] w-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-xs font-black shadow-xl active:scale-95 disabled:opacity-40 sm:h-15 sm:w-20 ${
                      l22TargetTier < l22DepthTier
                        ? 'border-amber-300 bg-teal-400 text-slate-950 ring-2 ring-amber-300/80'
                        : 'border-teal-300/80 bg-teal-800 text-white'
                    }`}
                  >
                    <ArrowDown className="h-5 w-5 stroke-[3]" aria-hidden="true" />
                    <span>Dive</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="p2-l22-surge-btn"
                  onClick={handleAquaFinSurge}
                  disabled={!l22Snap.surgeReady}
                  aria-label="Fin Surge"
                  className={`flex h-20 min-h-[68px] w-20 flex-col items-center justify-center gap-1 rounded-3xl border-2 text-xs font-black shadow-2xl transition-transform active:scale-95 disabled:opacity-55 sm:h-24 sm:w-24 sm:text-sm ${
                    l22Snap.surgeActiveSec > 0
                      ? 'border-amber-200 bg-amber-400 text-slate-950'
                      : l22Snap.surgeReady
                        ? 'border-cyan-200 bg-gradient-to-b from-cyan-300 to-teal-500 text-slate-950'
                        : 'border-slate-600 bg-slate-900/95 text-slate-300'
                  }`}
                >
                  <Zap className="h-7 w-7 fill-current" aria-hidden="true" />
                  <span>
                    {l22Snap.surgeActiveSec > 0
                      ? 'Surging!'
                      : l22Snap.surgeCooldownSec > 0
                        ? `${Math.ceil(l22Snap.surgeCooldownSec)}s`
                        : 'Fin Surge'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

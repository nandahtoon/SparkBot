import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Paintbrush,
  Palette,
  Plus,
  Smile,
  X,
  Zap
} from 'lucide-react';
import {
  BOT_THEME_ORDER,
  BOT_THEMES,
  canPlacePartInSlot,
  computeChassisInfo,
  PARTS,
  type BotThemeId,
  type ChassisGrid,
  type LevelDef,
  type PartId,
  type TutorialStep
} from '../game/engine';
import { computeBuildEquipmentGuide } from '../game/buildHints';
import { computePartBuildPlan } from '../game/partTooltips';
import type { SlotScreenPoint } from '../three/robotRig';
import {
  createPartPlacementBurst,
  type PlacementUiBurst
} from '../game/partParticles';
import { BuildPartTooltip } from './BuildPartTooltip';
import { CharacterVoiceButton } from './CharacterVoiceButton';
import { buildVoice } from '../game/characterGuidance';
import type { DemoTopic } from './ConceptDemoPopover';
import { PartIcon } from './Icons';
import { WorkshopOrbitStrip, type WorkshopCameraControls } from './WorkshopOrbitStrip';

interface BuildDockProps {
  level: LevelDef;
  chassis: ChassisGrid;
  budget: number;
  slotPoints: SlotScreenPoint[];
  selectedPart: PartId | null;
  botTheme: BotThemeId;
  tutorialStep: TutorialStep | null;
  ghostHelp: boolean;
  camera: WorkshopCameraControls;
  inspectMode: boolean;
  lowGraphics?: boolean;
  installPhase?: 'idle' | 'working' | 'celebrating';
  lastPlacement?: { id: number; part: PartId; r: number; c: number } | null;
  hintBanner?: React.ReactNode;
  suppressInlineGuide?: boolean;
  muted?: boolean;
  onSelectPart: (part: PartId | null) => void;
  onChangeBotTheme: (theme: BotThemeId) => void;
  onHoverSlot: (hover: { r: number; c: number; valid: boolean; part: PartId } | null) => void;
  onPlacePart: (part: PartId, r: number, c: number) => void;
  onRemoveSlot: (r: number, c: number) => void;
  onProceedToCode: () => void;
  onOpenPaintBooth: () => void;
  onToggleInspect: () => void;
  onTalkToBot: () => void;
  onOpenDemo?: (topic: DemoTopic) => void;
  onRequestHint?: () => void;
}

const SWATCH_BG: Record<BotThemeId, string> = {
  amber: 'bg-amber-400',
  cobalt: 'bg-sky-400',
  emerald: 'bg-emerald-400'
};

const PART_ORDER: PartId[] = ['wheels', 'treads', 'thrusters', 'booster', 'laser', 'magnet'];
const SNAP_RADIUS_PX = 80;

export const BuildDock: React.FC<BuildDockProps> = ({
  level,
  chassis,
  budget,
  slotPoints,
  selectedPart,
  botTheme,
  tutorialStep,
  ghostHelp,
  camera,
  inspectMode,
  lowGraphics = false,
  installPhase = 'idle',
  lastPlacement = null,
  hintBanner = null,
  suppressInlineGuide = false,
  muted = false,
  onSelectPart,
  onChangeBotTheme,
  onHoverSlot,
  onPlacePart,
  onRemoveSlot,
  onProceedToCode,
  onOpenPaintBooth,
  onToggleInspect,
  onTalkToBot,
  onOpenDemo,
  onRequestHint
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [showViewTools, setShowViewTools] = useState(false);
  const [showGuide, setShowGuide] = useState(() => !level.isBonus && !level.isDaily && level.id <= 5);
  useEffect(() => {
    setShowGuide(!level.isBonus && !level.isDaily && level.id <= 5);
  }, [level.id, level.isBonus, level.isDaily]);
  const [hoveredPart, setHoveredPart] = useState<{
    part: PartId;
    anchorX: number;
    anchorTop: number;
  } | null>(null);
  const [dragState, setDragState] = useState<{
    part: PartId;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const dragRef = useRef(dragState);
  dragRef.current = dragState;
  const slotPointsRef = useRef(slotPoints);
  slotPointsRef.current = slotPoints;
  const burstTimersRef = useRef<number[]>([]);
  const [placementBursts, setPlacementBursts] = useState<PlacementUiBurst[]>([]);

  useEffect(() => {
    return () => {
      for (const t of burstTimersRef.current) window.clearTimeout(t);
      burstTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!lastPlacement) return;
    const matchedSlot = slotPointsRef.current.find(
      (sp) => sp.r === lastPlacement.r && sp.c === lastPlacement.c && sp.visible
    );
    const originX = matchedSlot ? matchedSlot.x : window.innerWidth * 0.5;
    const originY = matchedSlot ? matchedSlot.y : window.innerHeight * 0.44;
    const burst = createPartPlacementBurst(
      lastPlacement.part,
      originX,
      originY,
      lastPlacement.id,
      lowGraphics
    );
    setPlacementBursts((prev) => [...prev.slice(-4), burst]);
    const timer = window.setTimeout(() => {
      setPlacementBursts((prev) => prev.filter((b) => b.id !== burst.id));
      burstTimersRef.current = burstTimersRef.current.filter((id) => id !== timer);
    }, 950);
    burstTimersRef.current.push(timer);
  }, [lastPlacement, lowGraphics]);

  useEffect(() => {
    if (!hoveredPart) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredPart(null);
      }
    };
    const onResize = () => setHoveredPart(null);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
    };
  }, [hoveredPart]);

  useEffect(() => {
    if (collapsed || dragState?.moved || suppressInlineGuide) {
      setHoveredPart(null);
    }
  }, [collapsed, dragState?.moved, suppressInlineGuide]);

  useEffect(() => {
    if (lastPlacement) {
      setHoveredPart(null);
    }
  }, [lastPlacement]);

  function showPartTooltip(el: HTMLElement, part: PartId) {
    if (dragRef.current?.moved || suppressInlineGuide) return;
    const rect = el.getBoundingClientRect();
    setHoveredPart({
      part,
      anchorX: rect.left + rect.width / 2,
      anchorTop: rect.top
    });
  }

  const info = computeChassisInfo(chassis);
  const guide = computeBuildEquipmentGuide(level, chassis, selectedPart);
  const guideActive = showGuide || ghostHelp;
  const readyForCode = info.hasDrive && info.hasFrontLaser;
  const visibleSlots = slotPoints.filter((sp) => sp.visible);
  const activeTooltip =
    !suppressInlineGuide && !collapsed && !dragState?.moved && hoveredPart
      ? {
          ...hoveredPart,
          plan: computePartBuildPlan(hoveredPart.part, chassis, level)
        }
      : null;

  function findNearestSlot(px: number, py: number): SlotScreenPoint | null {
    let best: SlotScreenPoint | null = null;
    let bestDist = SNAP_RADIUS_PX;
    for (const sp of visibleSlots) {
      const d = Math.hypot(px - sp.x, py - sp.y);
      if (d <= bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }

  function handlePartPointerDown(e: React.PointerEvent, part: PartId) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse') {
      setHoveredPart(null);
    }
    const nextDrag = {
      part,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
    setDragState(nextDrag);
  }

  function handlePartPointerMove(e: React.PointerEvent) {
    const cur = dragRef.current;
    if (!cur) return;
    const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
    const moved = cur.moved || dist > 8;
    setDragState({ ...cur, x: e.clientX, y: e.clientY, moved });

    if (moved) {
      const nearest = findNearestSlot(e.clientX, e.clientY);
      if (nearest) {
        const check = canPlacePartInSlot(chassis, budget, cur.part, nearest.r, nearest.c);
        onHoverSlot({ r: nearest.r, c: nearest.c, valid: check.ok, part: cur.part });
      } else {
        onHoverSlot(null);
      }
    }
  }

  function handlePartPointerUp(e: React.PointerEvent) {
    const cur = dragRef.current;
    if (!cur) return;
    setDragState(null);
    onHoverSlot(null);

    if (cur.moved) {
      const nearest = findNearestSlot(e.clientX, e.clientY);
      if (nearest) {
        onPlacePart(cur.part, nearest.r, nearest.c);
        return;
      }
    }
    // Tap fallback: toggle selection OR auto-place on preferred slot on second tap
    if (selectedPart === cur.part) {
      const pref = PARTS[cur.part].preferredSlot;
      onPlacePart(cur.part, pref[0], pref[1]);
      onSelectPart(null);
    } else {
      onSelectPart(cur.part);
    }
  }

  const activeHovered =
    dragState && dragState.moved ? findNearestSlot(dragState.x, dragState.y) : null;

  return (
    <>
      {/* Projected 3D Chassis Snap Pads over the 3D Robot (hidden during 3D Inspect or active mechanic welding unless dragging) */}
      {((!inspectMode && installPhase !== 'working') || Boolean(dragState?.moved) || Boolean(selectedPart)) && (
        <div
          className={`pointer-events-none fixed inset-0 z-10 overflow-hidden transition-opacity duration-200 ${
            installPhase === 'celebrating' && !dragState?.moved && !selectedPart ? 'opacity-30' : 'opacity-100'
          }`}
        >
          {visibleSlots.map((sp) => {
          const key = `${sp.r},${sp.c}`;
          const isGuideTargetSlot =
            guideActive &&
            Boolean(guide.nextStep) &&
            guide.nextStep!.slotKey === key &&
            (!selectedPart || selectedPart === guide.nextStep!.part);
          const isTarget =
            (ghostHelp &&
              tutorialStep?.targetType === 'slot' &&
              tutorialStep.targetKey === key) ||
            isGuideTargetSlot;
          const isHovered = activeHovered?.r === sp.r && activeHovered?.c === sp.c;
          const check =
            dragState?.part
              ? canPlacePartInSlot(chassis, budget, dragState.part, sp.r, sp.c)
              : selectedPart
                ? canPlacePartInSlot(chassis, budget, selectedPart, sp.r, sp.c)
                : { ok: true };
          const ringStyle = isHovered
            ? check.ok
              ? 'border-emerald-300 bg-emerald-400/35 scale-120 shadow-[0_0_22px_rgba(52,211,153,0.7)]'
              : 'border-rose-400 bg-rose-500/35 scale-110'
            : isTarget
              ? 'border-amber-300 bg-amber-400/20 scale-105 shadow-[0_0_16px_rgba(251,191,36,0.62)] ring-2 ring-amber-300/45'
              : sp.part
                ? 'border-sky-400/80 bg-slate-900/72'
                : selectedPart && check.ok
                  ? 'border-emerald-400/85 bg-emerald-500/18'
                  : 'border-sky-200/30 bg-slate-950/20 opacity-55';

          return (
            <button
              key={key}
              type="button"
              data-slot={key}
              data-guide-target={isGuideTargetSlot ? 'true' : 'false'}
              aria-label={`Chassis Slot ${sp.r},${sp.c}${sp.part ? ` with ${sp.part}` : ''}${isGuideTargetSlot && guide.nextStep ? ` — Recommended for ${guide.nextStep.name}` : ''}`}
              onClick={() => {
                if (selectedPart) {
                  onPlacePart(selectedPart, sp.r, sp.c);
                  onSelectPart(null);
                } else if (isGuideTargetSlot && guide.nextStep && !sp.part) {
                  onPlacePart(guide.nextStep.part, sp.r, sp.c);
                } else if (sp.part) {
                  onRemoveSlot(sp.r, sp.c);
                }
              }}
              style={{
                left: `${sp.x}px`,
                top: `${sp.y}px`,
                transform: 'translate(-50%, -50%)'
              }}
              className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 transition-all duration-150 ${
                isTarget || isHovered || sp.part || (selectedPart && check.ok)
                  ? 'h-10 w-10 sm:h-11 sm:w-11'
                  : 'h-7 w-7 sm:h-8 sm:w-8'
              } ${ringStyle}`}
            >
              {isGuideTargetSlot && guide.nextStep && !sp.part && (
                <span className="pointer-events-none absolute top-full mt-1.5 flex items-center gap-0.5 rounded-xl border-2 border-amber-300 bg-slate-950/95 px-2 py-0.5 text-amber-200 shadow-lg">
                  <ArrowUp className="h-3.5 w-3.5 stroke-[3] text-amber-300" aria-hidden="true" />
                  <PartIcon id={guide.nextStep.part} className="h-4 w-4" />
                </span>
              )}
              {sp.part ? (
                <div className="relative flex items-center justify-center">
                  <PartIcon id={sp.part} className="h-6 w-6 sm:h-7 sm:w-7" />
                  {!selectedPart && (
                    <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow">
                      <X className="h-3 w-3" />
                    </span>
                  )}
                </div>
              ) : (
                <span className={`rounded-full ${isGuideTargetSlot ? 'h-2.5 w-2.5 bg-amber-300' : 'h-1.5 w-1.5 bg-sky-200/80'}`} />
              )}
            </button>
          );
        })}
        </div>
      )}

      {/* Subtle Cute Color-Coded Sparkle & Puff Bursts on Successful Part Placement */}
      {placementBursts.length > 0 && (
        <div
          data-testid="part-placement-particles"
          data-low-graphics={lowGraphics ? 'true' : 'false'}
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
          aria-hidden="true"
        >
          {placementBursts.map((burst) => (
            <div
              key={burst.id}
              data-part-burst={burst.part}
              className="absolute"
              style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
            >
              {/* Soft expanding color-coded snap halo */}
              <span
                className="anim-part-halo absolute left-0 top-0 block h-14 w-14 rounded-full border-2"
                style={{
                  borderColor: burst.palette.primaryCss,
                  boxShadow: `0 0 18px ${burst.palette.ringGlow}`
                }}
              />
              {burst.particles.map((pt) => {
                const vars = {
                  '--dx': `${pt.dx}px`,
                  '--dy': `${pt.dy}px`,
                  '--rot': `${pt.rotationDeg}deg`,
                  animationDelay: `${pt.delayMs}ms`,
                  animationDuration: `${pt.durationMs}ms`
                } as React.CSSProperties;

                if (pt.kind === 'puff') {
                  return (
                    <span
                      key={pt.id}
                      data-particle-kind="puff"
                      className="anim-part-puff absolute left-0 top-0 block rounded-full"
                      style={{
                        ...vars,
                        width: `${pt.size}px`,
                        height: `${pt.size}px`,
                        backgroundColor: pt.color,
                        boxShadow: `0 0 10px ${burst.palette.ringGlow}`
                      }}
                    />
                  );
                }

                if (pt.kind === 'dot') {
                  return (
                    <span
                      key={pt.id}
                      data-particle-kind="dot"
                      className="anim-part-sparkle absolute left-0 top-0 block rounded-full"
                      style={{
                        ...vars,
                        width: `${pt.size}px`,
                        height: `${pt.size}px`,
                        backgroundColor: pt.color,
                        boxShadow: `0 0 8px ${burst.palette.ringGlow}`
                      }}
                    />
                  );
                }

                return (
                  <svg
                    key={pt.id}
                    data-particle-kind="sparkle"
                    viewBox="0 0 24 24"
                    className="anim-part-sparkle absolute left-0 top-0"
                    style={{
                      ...vars,
                      width: `${pt.size}px`,
                      height: `${pt.size}px`,
                      filter: `drop-shadow(0 0 5px ${burst.palette.ringGlow})`
                    }}
                  >
                    <path
                      d="M12 1.5 L14.6 9.4 L22.5 12 L14.6 14.6 L12 22.5 L9.4 14.6 L1.5 12 L9.4 9.4 Z"
                      fill={pt.color}
                    />
                  </svg>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Floating Drag Proxy */}
      {dragState && dragState.moved && (
        <div
          style={{
            left: `${dragState.x}px`,
            top: `${dragState.y}px`,
            transform: 'translate(-50%, -50%)'
          }}
          className="pointer-events-none fixed z-50 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-300 bg-slate-900/95 shadow-2xl"
        >
          <PartIcon id={dragState.part} className="h-11 w-11" />
        </div>
      )}

      {/* Informative Part Hover / Focus Tooltip (viewport-clamped above dock) */}
      {activeTooltip && (
        <BuildPartTooltip
          plan={activeTooltip.plan}
          anchorX={activeTooltip.anchorX}
          anchorTop={activeTooltip.anchorTop}
        />
      )}

      {/* Reorganized Compact Bottom 3D Workshop Part Dock */}
      <div className="pointer-events-none safe-bottom fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-1.5 px-1.5 min-[380px]:px-2 sm:px-3">
        {hintBanner}
        <div
          data-testid="build-dock-panel"
          className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-slate-600/70 bg-slate-900/95 px-2 py-1.5 shadow-2xl backdrop-blur-md min-[380px]:rounded-3xl min-[380px]:px-2.5 min-[380px]:py-2 sm:px-3 sm:py-2"
        >
          {/* Compact Top Dock Bar: Energy, Swatches, Quick Tools, Collapse, Next */}
          <div className="flex items-center justify-between gap-1 min-[380px]:gap-1.5 sm:gap-2">
            <div className="flex min-w-0 items-center gap-1 min-[380px]:gap-1.5 sm:flex-1">
              <div
                data-testid="dock-energy-meter"
                className="flex h-7 shrink-0 items-center gap-0.5 rounded-lg bg-slate-800 px-1.5 text-amber-300 min-[380px]:h-8 min-[380px]:gap-1 min-[380px]:px-2"
              >
                <Zap className="h-3 w-3 fill-amber-400 text-amber-400 min-[380px]:h-3.5 min-[380px]:w-3.5" />
                <span className="tabular text-[11px] font-black min-[380px]:text-xs sm:text-sm">
                  {info.cost}/{budget}
                </span>
                {activeTooltip && activeTooltip.plan.netEnergyDelta !== 0 && (
                  <span
                    data-testid="dock-energy-preview-delta"
                    className={`tabular ml-0.5 rounded px-1 py-0.5 text-[10px] font-black leading-none ${
                      !activeTooltip.plan.canAfford
                        ? 'bg-rose-500/25 text-rose-300'
                        : activeTooltip.plan.netEnergyDelta < 0
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-sky-500/25 text-sky-200'
                    }`}
                  >
                    {activeTooltip.plan.netEnergyDelta > 0
                      ? `+${activeTooltip.plan.netEnergyDelta}`
                      : activeTooltip.plan.netEnergyDelta}
                  </span>
                )}
              </div>
              <div className="relative hidden h-2 flex-1 overflow-hidden rounded-full bg-slate-800 sm:block">
                {activeTooltip && activeTooltip.plan.projectedEnergy > info.cost && (
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full transition-all duration-200 ${
                      !activeTooltip.plan.canAfford
                        ? 'bg-rose-500/60'
                        : activeTooltip.plan.withinParBudget
                          ? 'bg-emerald-400/50'
                          : 'bg-amber-400/55'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((activeTooltip.plan.projectedEnergy / Math.max(1, budget)) * 100))}%`
                    }}
                  />
                )}
                <div
                  className={`relative h-full rounded-full transition-all duration-300 ${
                    info.cost > budget
                      ? 'bg-rose-500'
                      : info.cost > budget * 0.85
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.round((info.cost / Math.max(1, budget)) * 100))}%` }}
                />
              </div>
            </div>

            {/* Compact Workshop Quick Actions */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-expanded={showViewTools}
                onClick={() => setShowViewTools((v) => !v)}
                aria-label="Toggle 3D Camera & Look Tools"
                title="3D Camera & Look Tools"
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 min-[380px]:h-8 min-[380px]:w-8 ${
                  showViewTools || inspectMode || camera.autoSpin
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-sky-400'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>

              <button
                id="openPaintBoothBtn"
                type="button"
                onClick={onOpenPaintBooth}
                aria-label="Open Paint Booth"
                title="Paint Booth"
                className="flex h-7 items-center gap-1 rounded-lg border border-fuchsia-400/70 bg-fuchsia-500/15 px-1.5 text-[11px] font-black text-fuchsia-200 transition-transform hover:bg-fuchsia-500/25 active:scale-95 min-[380px]:h-8 min-[380px]:px-2"
              >
                <Paintbrush className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Paint</span>
              </button>

              {onOpenDemo && (
                <button
                  type="button"
                  data-demo-part={selectedPart || 'wheels'}
                  onClick={() => {
                    setHoveredPart(null);
                    onOpenDemo(selectedPart || guide.nextStep?.part || 'wheels');
                  }}
                  aria-label="Robot Parts Visual Guide"
                  title="Parts Visual Guide"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-400/70 bg-sky-500/15 text-sky-200 transition-colors hover:border-sky-300 hover:bg-sky-500/25 active:scale-95 min-[380px]:h-8 min-[380px]:w-8"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                id="toggleBuildGuideBtn"
                type="button"
                aria-pressed={showGuide}
                onClick={() => {
                  setShowGuide((v) => !v);
                  onRequestHint?.();
                }}
                aria-label={showGuide ? 'Hide Equipment Hint' : 'Show Equipment Hint'}
                title="Build Hint"
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 min-[380px]:h-8 min-[380px]:w-8 ${
                  showGuide
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-amber-300'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={collapsed ? 'Expand Dock' : 'Collapse Dock'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:border-sky-400 min-[380px]:h-8 min-[380px]:w-8"
              >
                {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              <button
                id="toCodeBtn"
                type="button"
                onClick={onProceedToCode}
                disabled={!readyForCode}
                aria-label="Proceed to 3D Coding"
                className={`flex min-h-10 min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border-2 px-2 shadow-md transition-all active:translate-y-0.5 min-[380px]:min-h-11 min-[380px]:min-w-[52px] min-[380px]:gap-1.5 min-[380px]:px-3 sm:min-w-[60px] ${
                  readyForCode
                    ? 'border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 shadow-[0_4px_0_#047857]'
                    : 'border-slate-700 bg-slate-800 text-slate-500 opacity-50'
                }`}
              >
                <span className="hidden text-sm font-black sm:inline">Code</span>
                <ArrowRight className="h-4.5 w-4.5 stroke-[3] min-[380px]:h-5 min-[380px]:w-5" />
              </button>
            </div>
          </div>

          {/* Expandable 3D Camera, Quick Swatches & Fun Bar (Collapsed by default so 3D stage stays clear) */}
          {showViewTools && (
            <div
              id="workshopViewBar"
              role="group"
              aria-label="3D Model View Controls"
              className="no-scrollbar touch-pan-x mt-1.5 flex flex-nowrap items-center justify-between gap-1.5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80 px-1.5 py-1"
            >
              <WorkshopOrbitStrip {...camera} autoSpinButtonId="autoSpinBtn" />

              <div className="flex shrink-0 items-center gap-1.5">
                <div
                  id="botPainterBar"
                  role="group"
                  aria-label="Quick Bot Color Presets"
                  className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/90 px-1.5 py-0.5"
                >
                  <Palette className="h-3 w-3 shrink-0 text-slate-300" aria-hidden="true" />
                  {BOT_THEME_ORDER.map((themeId) => {
                    const theme = BOT_THEMES[themeId];
                    const active = botTheme === themeId;
                    return (
                      <button
                        key={themeId}
                        type="button"
                        data-bot-theme={themeId}
                        data-active={active ? 'true' : 'false'}
                        aria-pressed={active}
                        aria-label={`Paint Robot ${theme.label}`}
                        onClick={() => onChangeBotTheme(themeId)}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-transform active:scale-90 sm:h-5.5 sm:w-5.5 ${SWATCH_BG[themeId]} ${
                          active
                            ? 'scale-105 border-white ring-1 ring-white/60 shadow-sm'
                            : 'border-slate-950/70 opacity-85 hover:opacity-100'
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5 stroke-[3] text-slate-950" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <button
                  id="inspect3DBtn"
                  type="button"
                  aria-pressed={inspectMode}
                  onClick={onToggleInspect}
                  aria-label="Toggle 3D Inspect View"
                  className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10px] font-black transition-transform active:scale-95 sm:h-8 sm:text-[11px] ${
                    inspectMode
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-300'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>{inspectMode ? 'Inspecting' : '3D View'}</span>
                </button>

                <button
                  id="talkToBotBtn"
                  type="button"
                  onClick={onTalkToBot}
                  aria-label="Say Hi to Robot"
                  className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-pink-400/65 bg-pink-500/20 px-2 text-[10px] font-black text-pink-200 transition-transform hover:bg-pink-500/30 active:scale-95 sm:h-8 sm:text-[11px]"
                >
                  <Smile className="h-3 w-3" />
                  <span>Say Hi</span>
                </button>
              </div>
            </div>
          )}

          {/* Visual Icon-First Equipment Guide Strip (Zero Reading Required) */}
          {!collapsed && guideActive && !suppressInlineGuide && (
            <div
              data-testid="build-equipment-hint"
              data-next-part={guide.nextStep?.part || 'ready'}
              className={`mt-1.5 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                guide.allRecommendedEquipped
                  ? 'border-emerald-400/55 bg-emerald-950/35'
                  : 'border-amber-400/45 bg-slate-950/85'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {guide.nextStep ? (
                  <>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/60 bg-amber-400/15">
                      <PartIcon id={guide.nextStep.part} className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <span className="truncate text-xs font-black text-white">
                      {guide.nextStep.name}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                      <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <CharacterVoiceButton id="build_voice" text={buildVoice(guide.nextStep?.part??null,guide.nextStep?.name,guide.nextStep?.slotLabel)} muted={muted} label="Listen to build help"/>
                {guide.nextStep ? (
                  <button
                    type="button"
                    data-hint-step={guide.nextStep.part}
                    aria-label={`Attach ${guide.nextStep.name} to ${guide.nextStep.slotLabel}`}
                    onClick={() => {
                      const step = guide.nextStep!;
                      onPlacePart(step.part, step.targetSlot[0], step.targetSlot[1]);
                      onSelectPart(null);
                    }}
                    className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 px-2.5 text-xs font-black text-slate-950 shadow-[0_3px_0_#b45309] transition-all active:translate-y-0.5"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                    <PartIcon id={guide.nextStep.part} className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onProceedToCode}
                    aria-label="Go to Coding"
                    className="flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 px-3 text-xs font-black text-slate-950 shadow-[0_3px_0_#047857] active:translate-y-0.5"
                  >
                    <ArrowRight className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Hide Build Hint"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Compact Draggable / Tappable Part Tray (all 6 parts fit cleanly on 320px–360px phones with zero clipping) */}
          {!collapsed && (
            <div
              onScroll={() => {
                if (hoveredPart) setHoveredPart(null);
              }}
              className="mt-1.5 grid grid-cols-6 gap-1 pb-0.5 min-[380px]:mt-2 min-[380px]:gap-1.5 min-[380px]:pb-1 sm:flex sm:items-center sm:justify-center sm:gap-2.5"
            >
              {PART_ORDER.map((pid) => {
                const def = PARTS[pid];
                const isSelected = selectedPart === pid;
                const isGuideNext = guideActive && guide.nextStep?.part === pid;
                const isHint =
                  (ghostHelp &&
                    tutorialStep?.targetType === 'part' &&
                    tutorialStep.targetKey === pid) ||
                  isGuideNext;

                return (
                  <div
                    key={pid}
                    className="relative min-w-0 sm:shrink-0"
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') {
                        showPartTooltip(e.currentTarget, pid);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse') {
                        setHoveredPart((prev) => (prev?.part === pid ? null : prev));
                      }
                    }}
                  >
                    <button
                      type="button"
                      data-part={pid}
                      aria-label={`${def.name} (${def.cost})`}
                      aria-describedby={
                        activeTooltip?.part === pid ? `part-tooltip-${pid}` : undefined
                      }
                      onFocus={(e) => {
                        if (e.currentTarget.matches(':focus-visible')) {
                          showPartTooltip(e.currentTarget, pid);
                        }
                      }}
                      onBlur={() =>
                        setHoveredPart((prev) => (prev?.part === pid ? null : prev))
                      }
                      onPointerDown={(e) => handlePartPointerDown(e, pid)}
                      onPointerMove={handlePartPointerMove}
                      onPointerUp={handlePartPointerUp}
                      className={`relative flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-xl border-2 transition-transform active:scale-95 min-[380px]:h-13 min-[380px]:rounded-2xl sm:h-14 sm:w-14 ${
                        isSelected
                          ? 'border-emerald-300 bg-emerald-500/20 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                          : isHint
                            ? 'border-amber-300 bg-amber-400/18 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                            : 'border-slate-700 bg-slate-800/95 hover:border-sky-400'
                      }`}
                    >
                      <PartIcon id={pid} className="h-5.5 w-5.5 min-[380px]:h-6 min-[380px]:w-6 sm:h-7 sm:w-7" />
                      <span className="tabular text-[10px] font-black leading-none text-amber-300 min-[380px]:text-[11px]">
                        {def.cost}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

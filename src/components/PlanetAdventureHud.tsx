import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  CheckCircle2,
  Compass,
  Cross,
  Crosshair,
  DoorOpen,
  Flame,
  Gem,
  HelpCircle,
  Lock,
  LogOut,
  Package,
  Radio,
  Wrench,
  Zap
} from 'lucide-react';
import { PLANET_EQUIPMENT_META, type PlanetAdventureMetrics } from '../game/planetAdventure';
import { PartIcon } from './Icons';
import type { SupplyAction } from '../game/spatialSupply';
import { rescueTarget } from '../game/spatialRescue';
import { formatCompactExpeditionTitle, getAdventureJourney } from '../game/adventureJourney';
import { getCompanionHint } from '../game/companionAssist';
import { STORM_STABILIZERS, STORM_HOLD_SECONDS } from '../game/stormGuardian';
import { computeVirtualDpadVector } from '../game/planetPhysics';
import { canAquaSurge } from '../game/spatialAqua';

interface PlanetAdventureHudProps {
  metrics: PlanetAdventureMetrics;
  companionEquipped?: boolean;
  companionHintRequest?: number;
  campaignTitle?: string;
  directEntry?: boolean;
  onCurrentDeliver?: () => void;
  onAquaInteract?: () => void;
  onAquaDepth?: (dir: -1 | 1) => void;
  onTideInteract?: () => void;
  onSupplyInteract?: (action: SupplyAction) => void;
  onRescueInteract?: () => void;
  onMoveInput: (forward: number, strafe: number) => void;
  onJump: () => void;
  onBoost: () => void;
  onLaser: () => void;
  onExit: () => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const PlanetAdventureHud: React.FC<PlanetAdventureHudProps> = ({
  metrics,
  companionEquipped = false,
  companionHintRequest = 0,
  campaignTitle,
  directEntry = false,
  onCurrentDeliver,
  onAquaInteract,
  onAquaDepth,
  onTideInteract,
  onSupplyInteract,
  onRescueInteract,
  onMoveInput,
  onJump,
  onBoost,
  onLaser,
  onExit
}) => {
  const heldDirsRef = useRef({ up: false, down: false, left: false, right: false });
  const dpadGridRef = useRef<HTMLDivElement | null>(null);
  const dpadSlideRef = useRef<{ id: number; startX: number; startY: number; active: boolean } | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const lastHintRequest = useRef(companionHintRequest);
  useEffect(() => {
    const tapped = lastHintRequest.current !== companionHintRequest;
    lastHintRequest.current = companionHintRequest;
    if (!companionEquipped || metrics.status !== 'playing') setHintOpen(false);
    else if (tapped) setHintOpen(true);
  }, [companionEquipped, companionHintRequest, metrics.status]);
  const companionHint = getCompanionHint(metrics, companionEquipped);

  const syncDpad = () => {
    const d = heldDirsRef.current;
    const forward = (d.up ? 1 : 0) - (d.down ? 1 : 0);
    const strafe = (d.right ? 1 : 0) - (d.left ? 1 : 0);
    onMoveInput(forward, strafe);
  };

  const resetAllDpad = () => {
    heldDirsRef.current = { up: false, down: false, left: false, right: false };
    dpadSlideRef.current = null;
    onMoveInput(0, 0);
  };

  const applySlideInput = (clientX: number, clientY: number) => {
    const el = dpadGridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const vec = computeVirtualDpadVector(clientX - cx, clientY - cy, rect.width * 0.48, 8);
    onMoveInput(vec.forward, vec.strafe);
  };

  const bindDpadContainer = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dpadSlideRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, active: false };
      if (e.target === e.currentTarget) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture issues
        }
        dpadSlideRef.current.active = true;
        applySlideInput(e.clientX, e.clientY);
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const s = dpadSlideRef.current;
      if (!s || s.id !== e.pointerId) return;
      if (!s.active && Math.hypot(e.clientX - s.startX, e.clientY - s.startY) >= 8) {
        s.active = true;
        heldDirsRef.current = { up: false, down: false, left: false, right: false };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture issues
        }
      }
      if (s.active) {
        applySlideInput(e.clientX, e.clientY);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dpadSlideRef.current?.id === e.pointerId) {
        resetAllDpad();
      }
    },
    onPointerCancel: () => resetAllDpad(),
    onLostPointerCapture: () => resetAllDpad()
  };

  const bindDir = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      heldDirsRef.current[dir] = true;
      syncDpad();
    },
    onPointerUp: () => {
      heldDirsRef.current[dir] = false;
      syncDpad();
    },
    onPointerLeave: () => {
      if (!dpadSlideRef.current?.active && heldDirsRef.current[dir]) {
        heldDirsRef.current[dir] = false;
        syncDpad();
      }
    },
    onPointerCancel: () => {
      heldDirsRef.current[dir] = false;
      syncDpad();
    }
  });

  const journey = getAdventureJourney(metrics);
  const caps = metrics.capabilities;
  const compassDeg = Math.round((metrics.objectiveAngleRad * 180) / Math.PI);
  const boostReady = caps.hasBooster && metrics.boostCooldown <= 0.05;
  const laserReady = caps.hasLaser && metrics.laserCooldown <= 0.05;
  const isArcadeCrater =
    !metrics.rescuePhase && !metrics.supply && !metrics.tide && !metrics.aqua && !metrics.current;

  const isPartActive = (part: string): boolean => {
    switch (part) {
      case 'treads':
        return caps.hasTreads;
      case 'thrusters':
        return caps.hasThrusters;
      case 'booster':
        return caps.hasBooster;
      case 'laser':
        return caps.hasLaser;
      case 'magnet':
        return caps.hasMagnet;
      default:
        return caps.hasWheels;
    }
  };

  const rescueStepIndex =
    metrics.rescuePhase === 'tool'
      ? 0
      : metrics.rescuePhase === 'repair'
        ? 1
        : metrics.rescuePhase === 'rescue'
          ? 2
          : 3;

  const splitCompassRowOnMobile = Boolean(campaignTitle) && !isArcadeCrater;
  const compactTitle = formatCompactExpeditionTitle(campaignTitle);

  return (
    <div
      data-testid="planet-adventure-hud"
      className="pointer-events-none safe-bottom fixed inset-0 z-20 flex flex-col justify-between px-1.5 pt-[max(3.2rem,calc(env(safe-area-inset-top)+2.85rem))] min-[380px]:px-2 min-[380px]:pt-[max(3.55rem,calc(env(safe-area-inset-top)+3.1rem))] sm:px-4 sm:pt-15"
    >
      <div className="flex flex-col items-center gap-1">
      {/* Compact Icon-First Top Expedition Bar */}
      {compactTitle.full && (
        <div className="sm:hidden px-2 text-[11px] font-black tracking-wide text-emerald-200 drop-shadow-[0_1px_4px_rgba(2,6,23,0.9)]">
          <span>{compactTitle.short}</span>
        </div>
      )}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        {compactTitle.full && (
          <div className={`${splitCompassRowOnMobile ? 'max-sm:order-1 ' : ''}hidden h-8 items-center gap-1.5 rounded-xl border border-emerald-400/70 bg-slate-950/92 px-2 text-[11px] font-black text-emerald-200 shadow-md sm:flex sm:h-9 sm:px-2.5`}>
            <span className="whitespace-nowrap">
              {`${compactTitle.full}${directEntry?'':' · 2/2'}`}
            </span>
          </div>
        )}

        {isArcadeCrater && (
          <div
            data-testid="planet-cores-counter"
            aria-label={`Energy Cores ${metrics.coresCollected} of ${metrics.totalCores}`}
            className={`flex h-8 items-center gap-1 rounded-xl border px-2 tabular-nums text-xs font-black shadow-md sm:h-9 sm:px-2.5 sm:text-sm ${
              metrics.gateUnlocked
                ? 'border-emerald-300 bg-emerald-950/92 text-emerald-200'
                : 'border-cyan-400/80 bg-slate-900/94 text-cyan-200'
            }`}
          >
            <Gem className="h-3.5 w-3.5 text-cyan-300 sm:h-4 sm:w-4" />
            <span>
              {metrics.coresCollected}/{metrics.totalCores}
            </span>
          </div>
        )}

        {isArcadeCrater && (
          <div
            data-testid="planet-gate-status"
            aria-label={metrics.gateUnlocked ? 'Gate Open' : 'Gate Locked'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 shadow-md sm:h-9 sm:w-9 ${
              metrics.gateUnlocked
                ? 'border-emerald-300 bg-emerald-500/30 text-emerald-200'
                : 'border-slate-600/90 bg-slate-900/94 text-amber-300'
            }`}
          >
            {metrics.gateUnlocked ? (
              <DoorOpen className="h-4 w-4 text-emerald-200" />
            ) : (
              <Lock className="h-4 w-4 text-amber-300" />
            )}
          </div>
        )}

        {metrics.storm && metrics.coresCollected >= metrics.totalCores && !metrics.gateUnlocked && (
          <div data-testid="storm-guardian-status" className="flex h-8 items-center gap-1 rounded-xl border border-violet-400 bg-slate-950/95 px-2 text-[11px] font-bold text-violet-100 sm:h-9">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hold on pad · {metrics.storm.stage}/{STORM_STABILIZERS.length}</span>
            <span className="tabular-nums">{Math.floor(100*metrics.storm.charge/STORM_HOLD_SECONDS)}%</span>
          </div>
        )}
        {metrics.current && (
          <div className={`${splitCompassRowOnMobile ? 'max-sm:order-2 ' : ''}flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400 bg-slate-900/94 px-2 text-xs font-black text-cyan-100 shadow-md sm:h-9 sm:px-2.5`}>
            <span>{metrics.current.crossed.length}/3</span>
            <span className="text-slate-500">·</span>
            <span className={metrics.currentOpen ? 'text-emerald-300' : 'text-amber-300'}>
              {metrics.current.crossed.length === 3
                ? 'Deliver'
                : metrics.currentOpen
                  ? 'GO · ' + Math.ceil(metrics.currentSeconds ?? 0) + 's'
                  : 'WAIT · ' + Math.ceil(metrics.currentSeconds ?? 0) + 's'}
            </span>
          </div>
        )}

        {metrics.aqua && (
          <div
            aria-live="polite"
            className={`${splitCompassRowOnMobile ? 'max-sm:order-2 ' : ''}flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400 bg-slate-900/94 px-2 text-xs font-black text-cyan-100 shadow-md sm:h-9 sm:px-2.5`}
          >
            <span>{metrics.aqua.active ? 'Aqua' : 'Rover'}</span>
            <span className="text-slate-500">·</span>
            <span>{metrics.aqua.recorded.filter((id) => id.startsWith('observe')).length}/3</span>
            <span className="text-slate-500">·</span>
            <span>{metrics.aqua.recorded.filter((id) => id.startsWith('sample')).length}/3</span>
          </div>
        )}

        {metrics.tide && (
          <div
            aria-live="polite"
            className={`${splitCompassRowOnMobile ? 'max-sm:order-2 ' : ''}flex h-8 items-center gap-1 rounded-xl border border-cyan-400 bg-slate-900/94 px-2 text-xs font-black text-cyan-100 shadow-md sm:h-9 sm:px-2.5`}
          >
            <Gem className="h-3.5 w-3.5 text-cyan-300" />
            <span>{metrics.tide.scanned.length}/5</span>
          </div>
        )}

        {metrics.supply && (
          <div
            aria-live="polite"
            className={`${splitCompassRowOnMobile ? 'max-sm:order-2 ' : ''}flex h-8 items-center gap-1.5 rounded-xl border border-sky-400 bg-slate-900/94 px-2 text-xs font-black text-sky-100 shadow-md sm:h-9 sm:px-2.5`}
          >
            <Package className="h-3.5 w-3.5 text-sky-300" />
            <span>{metrics.supply.delivered.length}/2</span>
            {metrics.supply.cargo && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-200">
                {metrics.supply.cargo === 'medicine' ? (
                  <Cross className="h-3 w-3 text-sky-300" />
                ) : (
                  <Wrench className="h-3 w-3 text-amber-300" />
                )}
                <span className="hidden sm:inline">{metrics.supply.cargo}</span>
              </span>
            )}
          </div>
        )}

        {metrics.rescuePhase && (
          <div
            aria-label={`Rescue step ${rescueStepIndex + 1} of 4`}
            className={`${splitCompassRowOnMobile ? 'max-sm:order-2 ' : ''}flex h-8 items-center gap-1 rounded-xl border border-violet-400/80 bg-slate-900/94 px-1.5 shadow-md sm:h-9 sm:px-2`}
          >
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black ${
                  idx < rescueStepIndex
                    ? 'bg-emerald-500/30 text-emerald-300'
                    : idx === rescueStepIndex
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-500'
                }`}
              >
                {idx === 0 ? (
                  <Wrench className="h-3 w-3" />
                ) : idx === 1 ? (
                  <Radio className="h-3 w-3" />
                ) : idx === 2 ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <DoorOpen className="h-3 w-3" />
                )}
              </span>
            ))}
          </div>
        )}

        {splitCompassRowOnMobile && <div className="basis-full sm:hidden max-sm:order-4" aria-hidden="true" />}

        <div
          data-testid="planet-waypoint-compass"
          aria-label={`${metrics.objectiveLabel} ${metrics.objectiveDistance} meters. ${journey.action}. ${journey.completed} of ${journey.total} objectives complete.`}
          title={metrics.objectiveLabel}
          className={`${splitCompassRowOnMobile ? 'max-sm:order-5 ' : ''}flex h-8 items-center gap-1.5 rounded-xl border-2 border-teal-400/80 bg-slate-900/94 px-2 text-xs font-black text-teal-200 shadow-md tabular-nums sm:h-9 sm:px-2.5`}
        >
          <Compass className="h-3.5 w-3.5 text-teal-300 sm:h-4 sm:w-4" />
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/25 text-teal-200"
            style={{ transform: `rotate(${compassDeg}deg)` }}
            aria-hidden="true"
          >
            <ArrowUp className="h-3.5 w-3.5 stroke-[3]" />
          </span>
          <span className="text-teal-300">{metrics.objectiveDistance}m</span>
          <span className="flex min-w-0 items-center gap-1.5 leading-none">
            <span data-testid="planet-journey-action" className="hidden whitespace-nowrap text-[11px] font-bold text-slate-100 sm:inline">{journey.action}</span>
            <span data-testid="planet-journey-progress" className="whitespace-nowrap text-[10px] font-extrabold text-teal-100">{journey.completed}/{journey.total}<span className="hidden max-w-[130px] truncate sm:inline-block align-bottom"> · {metrics.objectiveLabel}</span></span>
          </span>
        </div>

        {companionHint && (
          <button
            type="button"
            data-testid="companion-help-btn"
            aria-label="Ask companion for a hint"
            aria-expanded={hintOpen}
            onClick={() => setHintOpen(open => !open)}
            className={`${splitCompassRowOnMobile ? 'max-sm:order-3 ' : ''}pointer-events-auto flex h-8 min-w-8 items-center justify-center rounded-xl border border-violet-400/80 bg-slate-900/94 px-2 text-xs font-black text-violet-200 shadow-md sm:h-9`}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {isArcadeCrater && (
          <div
            aria-label={`Scrap Bolts ${metrics.boltsCollected}`}
            className="flex h-8 items-center gap-1 rounded-xl border-2 border-amber-400/80 bg-slate-900/94 px-2 tabular-nums text-xs font-black text-amber-300 shadow-md sm:h-9 sm:px-2.5"
          >
            <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-400 sm:h-4 sm:w-4" />
            <span>{metrics.boltsCollected}</span>
          </div>
        )}

        <div
          aria-label={`Time ${formatSec(metrics.elapsedSeconds)}`}
          className="hidden h-9 items-center rounded-xl border border-slate-600 bg-slate-900/94 px-2.5 tabular-nums text-xs font-black text-slate-300 shadow-md sm:flex"
        >
          {formatSec(metrics.elapsedSeconds)}
        </div>

        <button
          type="button"
          data-testid="planet-exit-btn"
          onClick={onExit}
          aria-label={campaignTitle ? 'Switch to coding challenge' : 'Exit to Game Room'}
          className={`${splitCompassRowOnMobile ? 'max-sm:order-3 ' : ''}pointer-events-auto flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-600 bg-slate-900/94 text-rose-300 shadow-md hover:border-rose-400 active:scale-95 sm:h-9 sm:w-9`}
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {hintOpen && companionHint && (
        <div className="pointer-events-none flex justify-center">
          <div data-testid="companion-hint" role="status" className="max-w-[min(18rem,90vw)] rounded-xl border border-violet-400/70 bg-slate-950/95 px-3 py-2 text-center text-xs font-bold text-violet-100 shadow-md">
            <span className="text-violet-300">Helper Drone · </span>{companionHint}
          </div>
        </div>
      )}
      </div>
      {/* Bottom Ergonomic Thumb Controls & Contextual Action Trigger */}
      <div className="flex flex-col gap-1.5 pb-1 sm:gap-2 sm:pb-1.5">
        {/* Compact Equipped Bot Gear Strip (desktop keyboard hints only — hidden on touch screens so kids never see confusing E/F text) */}
        <div className="hidden flex-wrap items-center justify-center gap-1 md:flex">
          {PLANET_EQUIPMENT_META.map((item) => {
            const active = isPartActive(item.part);
            const inUseBog = item.part === 'treads' && active && metrics.inBog;
            return (
              <div
                key={item.part}
                data-planet-gear={item.part}
                data-gear-active={active ? 'true' : 'false'}
                title={
                  active
                    ? `${item.label}: ${item.powerName} (${item.keyHint})`
                    : `${item.label} not equipped in level`
                }
                className={`${active ? 'flex' : 'hidden sm:flex'} items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold shadow transition-all ${
                  active
                    ? inUseBog
                      ? 'border-emerald-300 bg-emerald-950/92 text-emerald-200'
                      : 'border-sky-400/80 bg-slate-900/92 text-slate-100'
                    : 'border-slate-700/70 bg-slate-950/75 text-slate-500 opacity-65'
                }`}
              >
                <PartIcon id={item.part} className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{item.label}</span>
                {active && (
                  <span className="text-[9px] font-black text-emerald-300">{item.keyHint}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Contextual Landmark Action CTA */}
        {metrics.current && (
          <button
            type="button"
            onClick={onCurrentDeliver}
            disabled={!metrics.currentReady}
            className="pointer-events-auto mx-auto flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-cyan-300 px-3 text-sm font-black text-slate-950 shadow-lg active:scale-[0.98] disabled:bg-slate-900/92 disabled:text-slate-400"
          >
            <Package className="h-4 w-4" />
            <span>
              {metrics.currentReady
                ? 'Deliver supplies'
                : metrics.current.crossed.length === 3
                  ? 'Find supply station'
                  : metrics.currentOpen
                    ? 'GO — Cross gate'
                    : 'WAIT — Watch signal'}
            </span>
          </button>
        )}

        {metrics.aqua && (
          <div className="mx-auto flex max-w-sm flex-col gap-1 text-center">
            <div className="flex items-center justify-center gap-1">
              <span className="rounded-lg bg-slate-950/92 px-2 py-0.5 text-[11px] font-bold text-cyan-100">
                {(metrics.aquaHeight ?? 0).toFixed(1)}m / {metrics.aquaTargetHeight ?? 0}m
              </span>
              {metrics.aqua.active && metrics.status === 'playing' && !metrics.aqua.uploaded && (
                <button type="button" data-testid="aqua-surge-btn" onClick={onBoost}
                  disabled={!canAquaSurge(metrics.aqua,metrics.boostCooldown,metrics.boostActiveTimer)}
                  aria-label="Aqua fin surge"
                  className="pointer-events-auto flex min-h-12 items-center gap-1 rounded-xl border border-cyan-300/70 bg-cyan-700 px-2 text-xs font-bold text-white shadow-md active:scale-95 disabled:bg-slate-900/95 disabled:text-slate-400">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {metrics.boostActiveTimer>0?'Surging':metrics.boostCooldown>0?`Recharge ${Math.ceil(metrics.boostCooldown)}s`:'Fin surge'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onAquaInteract}
              disabled={!metrics.aquaReady}
              className="pointer-events-auto flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-cyan-300 px-4 text-sm font-black text-slate-950 shadow-lg active:scale-[0.98] disabled:bg-slate-900/92 disabled:text-slate-400"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{metrics.aquaReady ? metrics.aquaAction : metrics.objectiveLabel}</span>
            </button>
          </div>
        )}

        {metrics.tide && (
          <button
            type="button"
            onClick={onTideInteract}
            disabled={!metrics.tideReady}
            className="pointer-events-auto mx-auto flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-cyan-300 px-3 text-sm font-black text-slate-950 shadow-lg active:scale-[0.98] disabled:bg-slate-900/92 disabled:text-slate-400"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{metrics.tideReady ? metrics.tideAction : metrics.objectiveLabel}</span>
          </button>
        )}

        {metrics.supply && (
          <div className="mx-auto flex max-w-sm flex-wrap justify-center gap-1.5">
            {(metrics.supplyActions ?? []).map((action) => (
              <button
                key={action}
                type="button"
                onClick={() => onSupplyInteract?.(action)}
                className="pointer-events-auto flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-400 px-3 text-sm font-black text-slate-950 shadow-lg active:scale-[0.98]"
              >
                {action === 'medicine' ? (
                  <Cross className="h-4 w-4" />
                ) : action === 'tools' ? (
                  <Wrench className="h-4 w-4" />
                ) : (
                  <Package className="h-4 w-4" />
                )}
                <span>
                  {action === 'medicine'
                    ? 'Load medicine'
                    : action === 'tools'
                      ? 'Load tools'
                      : action === 'unload'
                        ? 'Unload'
                        : 'Deliver cargo'}
                </span>
              </button>
            ))}
          </div>
        )}

        {metrics.rescuePhase && (
          <button
            type="button"
            disabled={!metrics.rescueReady}
            onClick={onRescueInteract}
            className="pointer-events-auto mx-auto flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-3 text-sm font-black text-slate-950 shadow-lg active:scale-[0.98] disabled:bg-slate-900/92 disabled:text-slate-400"
          >
            {metrics.rescuePhase === 'tool' ? (
              <Wrench className="h-4 w-4" />
            ) : metrics.rescuePhase === 'repair' ? (
              <Radio className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>
              {rescueTarget(metrics.rescuePhase).action}
              {metrics.rescueReady ? ' (R)' : ''}
            </span>
          </button>
        )}

        {/* Touch & Action Controls (>= 44px Tactile Hitboxes, zero clipping down to 320px) */}
        <div className="flex items-end justify-between gap-2">
          {/* Directional Pad (3D Ground Steering — tap or slide smoothly) */}
          <div
            ref={dpadGridRef}
            data-testid="planet-dpad"
            {...bindDpadContainer}
            className="pointer-events-auto grid shrink-0 touch-none select-none grid-cols-3 gap-1 min-[380px]:gap-1.5"
          >
            <div />
            <button
              type="button"
              {...bindDir('up')}
              aria-label="Move Forward"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13"
            >
              <ArrowUp className="h-5 w-5 stroke-[2.75] min-[380px]:h-6 min-[380px]:w-6" />
            </button>
            <div />
            <button
              type="button"
              {...bindDir('left')}
              aria-label="Move Left"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13"
            >
              <ArrowLeft className="h-5 w-5 stroke-[2.75] min-[380px]:h-6 min-[380px]:w-6" />
            </button>
            <button
              type="button"
              {...bindDir('down')}
              aria-label="Move Backward"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13"
            >
              <ArrowDown className="h-5 w-5 stroke-[2.75] min-[380px]:h-6 min-[380px]:w-6" />
            </button>
            <button
              type="button"
              {...bindDir('right')}
              aria-label="Move Right"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13"
            >
              <ArrowRight className="h-5 w-5 stroke-[2.75] min-[380px]:h-6 min-[380px]:w-6" />
            </button>
          </div>

          {/* Right-Side Tactile 3D Equipment Ability & Jump Buttons */}
          <div className="pointer-events-auto shrink-0 touch-none select-none">
            {metrics.current ? null : metrics.aqua ? (
              <div className="flex items-end gap-1.5 min-[380px]:gap-2">
                <button
                  type="button"
                  disabled={!metrics.aqua.active || metrics.aqua.heightIndex === 0}
                  onClick={() => onAquaDepth?.(-1)}
                  aria-label="Dive lower"
                  className="flex min-h-11 w-13 flex-col items-center justify-center rounded-2xl border-2 border-cyan-300/70 bg-cyan-700 text-white shadow-lg active:scale-95 disabled:opacity-40 min-[380px]:min-h-12 min-[380px]:w-14"
                >
                  <ArrowDown className="h-4.5 w-4.5 min-[380px]:h-5 min-[380px]:w-5" />
                  <span className="text-[11px] font-bold min-[380px]:text-xs">Dive</span>
                </button>
                <button
                  type="button"
                  disabled={!metrics.aqua.active || metrics.aqua.heightIndex === 2}
                  onClick={() => onAquaDepth?.(1)}
                  aria-label="Swim higher"
                  className="flex min-h-11 w-13 flex-col items-center justify-center rounded-2xl border-2 border-cyan-300/70 bg-cyan-700 text-white shadow-lg active:scale-95 disabled:opacity-40 min-[380px]:min-h-12 min-[380px]:w-14"
                >
                  <ArrowUp className="h-4.5 w-4.5 min-[380px]:h-5 min-[380px]:w-5" />
                  <span className="text-[11px] font-bold min-[380px]:text-xs">Rise</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 items-end gap-1.5 min-[400px]:flex min-[400px]:gap-2">
                <button
                  type="button"
                  data-testid="planet-laser-btn"
                  onClick={onLaser}
                  disabled={!caps.hasLaser}
                  aria-label={caps.hasLaser ? 'Fire Plasma Laser' : 'Laser Locked (Not Equipped)'}
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border-2 shadow-xl transition-all active:translate-y-0.5 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13 ${
                    laserReady
                      ? 'border-cyan-200 bg-gradient-to-b from-cyan-400 to-cyan-600 text-slate-950 shadow-[0_4px_0_#0e7490]'
                      : caps.hasLaser
                        ? 'border-cyan-500/60 bg-slate-900/92 text-cyan-300 opacity-85'
                        : 'cursor-not-allowed border-slate-700 bg-slate-900/75 text-slate-500'
                  }`}
                >
                  <Crosshair className="h-5 w-5 stroke-[2.75]" />
                </button>

                <button
                  type="button"
                  data-testid="planet-boost-btn"
                  onClick={onBoost}
                  disabled={!caps.hasBooster}
                  aria-label={
                    caps.hasBooster ? 'Activate Turbo Booster' : 'Booster Locked (Not Equipped)'
                  }
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border-2 shadow-xl transition-all active:translate-y-0.5 min-[380px]:h-12 min-[380px]:w-12 sm:h-13 sm:w-13 ${
                    boostReady
                      ? 'border-pink-200 bg-gradient-to-b from-pink-400 to-fuchsia-600 text-slate-950 shadow-[0_4px_0_#86198f]'
                      : caps.hasBooster
                        ? 'border-pink-500/60 bg-slate-900/92 text-pink-300 opacity-85'
                        : 'cursor-not-allowed border-slate-700 bg-slate-900/75 text-slate-500'
                  }`}
                >
                  <Flame className="h-5 w-5 stroke-[2.75]" />
                </button>

                <button
                  type="button"
                  data-testid="planet-jump-btn"
                  onClick={onJump}
                  aria-label={caps.hasThrusters ? 'Thruster Jump or Double Jump' : 'Jump'}
                  className="col-span-2 flex h-12 w-full flex-row items-center justify-center gap-1 rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 min-[400px]:h-15 min-[400px]:w-16 min-[400px]:flex-col min-[400px]:gap-0.5"
                >
                  <ArrowUpFromLine className="h-5 w-5 stroke-[3]" />
                  <span className="text-[11px] font-black leading-none min-[400px]:text-[10px]">
                    {caps.hasThrusters ? 'Jump ×2' : 'Jump'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

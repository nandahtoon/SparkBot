import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Crosshair,
  DoorOpen,
  Flame,
  Gem,
  Lock,
  LogOut,
  Zap
} from 'lucide-react';
import { PLANET_EQUIPMENT_META, type PlanetAdventureMetrics } from '../game/planetAdventure';
import { PartIcon } from './Icons';
import type {SupplyAction} from '../game/spatialSupply';
import {rescueTarget} from '../game/spatialRescue';

interface PlanetAdventureHudProps {
  metrics: PlanetAdventureMetrics;
  campaignTitle?: string;
  directEntry?: boolean;
  onCurrentDeliver?:()=>void;
  onAquaInteract?:()=>void;
  onAquaDepth?:(dir:-1|1)=>void;
  onTideInteract?:()=>void;
  onSupplyInteract?:(action:SupplyAction)=>void;
  onRescueInteract?:()=>void;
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
  campaignTitle,
  directEntry=false,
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

  const syncDpad = () => {
    const d = heldDirsRef.current;
    const forward = (d.up ? 1 : 0) - (d.down ? 1 : 0);
    const strafe = (d.right ? 1 : 0) - (d.left ? 1 : 0);
    onMoveInput(forward, strafe);
  };

  const bindDir = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      heldDirsRef.current[dir] = true;
      syncDpad();
    },
    onPointerUp: () => {
      heldDirsRef.current[dir] = false;
      syncDpad();
    },
    onPointerLeave: () => {
      if (heldDirsRef.current[dir]) {
        heldDirsRef.current[dir] = false;
        syncDpad();
      }
    },
    onLostPointerCapture: () => {
      heldDirsRef.current[dir] = false;
      syncDpad();
    },
    onPointerCancel: () => {
      heldDirsRef.current[dir] = false;
      syncDpad();
    }
  });

  const caps = metrics.capabilities;
  const compassDeg = Math.round((metrics.objectiveAngleRad * 180) / Math.PI);
  const boostReady = caps.hasBooster && metrics.boostCooldown <= 0.05;
  const laserReady = caps.hasLaser && metrics.laserCooldown <= 0.05;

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

  return (
    <div
      data-testid="planet-adventure-hud"
      className="pointer-events-none safe-bottom fixed inset-0 z-20 flex flex-col justify-between px-2 pt-[max(4.5rem,calc(env(safe-area-inset-top)+4rem))] sm:px-4 sm:pt-14"
    >
      {/* Top Expedition Stats & Waypoint Compass */}
      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
        {campaignTitle&&<div className="basis-full rounded-xl border border-emerald-300/70 bg-slate-950/95 px-3 py-2 text-center text-xs text-emerald-100"><p className="font-black">{campaignTitle}{directEntry?'':' · 2/2'}</p><p>{metrics.current?(metrics.current.crossed.length===3?'Deliver supplies at the station':'Wait on the safe deck, cross when the gate opens'):metrics.aqua?(!metrics.aqua.active?'Deploy Aqua Form at the research dock':metrics.aqua.recorded.length===6?'Return to dock at seabed height and upload':'Observe three stations and collect three samples'):metrics.tide?(metrics.tide.scanned.length===5?'Return to the research dock and upload':'Explore the reef · scan five samples'):metrics.supply?(metrics.supply.cargo?'Deliver '+metrics.supply.cargo+' to '+metrics.objectiveLabel:'Return to depot and choose cargo'):metrics.rescuePhase?'Find '+metrics.objectiveLabel+' · '+rescueTarget(metrics.rescuePhase).action:metrics.gateUnlocked?'All cores recovered! Travel to the exit.':'Explore freely · recover five energy cores.'}</p></div>}
        {!metrics.rescuePhase&&!metrics.supply&&!metrics.tide&&!metrics.aqua&&!metrics.current&&<div
          data-testid="planet-cores-counter"
          aria-label={`Energy Cores ${metrics.coresCollected} of ${metrics.totalCores}`}
          className={`flex h-8 items-center gap-1 rounded-xl border px-2 tabular-nums text-xs font-black shadow-lg backdrop-blur-sm sm:h-9 sm:px-2.5 sm:text-sm ${
            metrics.gateUnlocked
              ? 'border-emerald-300 bg-emerald-950/90 text-emerald-200'
              : 'border-cyan-400/80 bg-slate-900/90 text-cyan-200'
          }`}
        >
          <Gem className="h-3.5 w-3.5 text-cyan-300 sm:h-4 sm:w-4" />
          <span>
            {metrics.coresCollected}/{metrics.totalCores}
          </span>
        </div>}

        {!metrics.rescuePhase&&!metrics.supply&&!metrics.tide&&!metrics.aqua&&!metrics.current&&<div
          data-testid="planet-gate-status"
          aria-label={metrics.gateUnlocked ? 'Gate Open' : 'Gate Locked'}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 shadow-lg ${
            metrics.gateUnlocked
              ? 'border-emerald-300 bg-emerald-500/30 text-emerald-200'
              : 'border-slate-600/90 bg-slate-900/90 text-amber-300'
          }`}
        >
          {metrics.gateUnlocked ? (
            <DoorOpen className="h-4.5 w-4.5 text-emerald-200" />
          ) : (
            <Lock className="h-4.5 w-4.5 text-amber-300" />
          )}
        </div>}

        {metrics.current&&<div className="rounded-xl border border-cyan-400 bg-slate-900 px-2 py-2 text-xs font-bold text-cyan-100">Gates {metrics.current.crossed.length}/3 · {metrics.current.crossed.length===3?'Deliver':metrics.currentOpen?'GO · '+Math.ceil(metrics.currentSeconds??0)+'s':'WAIT · '+Math.ceil(metrics.currentSeconds??0)+'s'}</div>}
        {metrics.aqua&&<div aria-live="polite" className="rounded-xl border border-cyan-400 bg-slate-900 px-2 py-2 text-xs font-bold text-cyan-100">{metrics.aqua.active?'Aqua Form':'Ground Form'} · {metrics.aqua.recorded.filter(id=>id.startsWith('observe')).length}/3 observations · {metrics.aqua.recorded.filter(id=>id.startsWith('sample')).length}/3 samples</div>}
        {metrics.tide&&<div aria-live="polite" className="rounded-xl border border-cyan-400 bg-slate-900 px-2 py-2 text-xs font-bold text-cyan-100">Samples {metrics.tide.scanned.length}/5</div>}
        {metrics.supply&&<div aria-live="polite" className="rounded-xl border border-sky-400 bg-slate-900 px-2 py-2 text-xs font-bold text-sky-100">Deliveries {metrics.supply.delivered.length}/2 · Cargo: {metrics.supply.cargo??"None"}</div>}
        <div
          data-testid="planet-waypoint-compass"
          className="flex h-9 items-center gap-1.5 rounded-xl border-2 border-teal-400/75 bg-slate-900/95 px-2.5 text-xs font-black text-teal-200 shadow-lg tabular-nums"
        >
          <Compass className="h-4 w-4 text-teal-300" />
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/25 text-teal-200"
            style={{ transform: `rotate(${compassDeg}deg)` }}
            aria-hidden="true"
          >
            <ArrowUp className="h-3.5 w-3.5 stroke-[3]" />
          </span>
          <span className="text-teal-300">{metrics.objectiveDistance}m</span>
        </div>

        {!metrics.rescuePhase&&!metrics.supply&&!metrics.tide&&!metrics.aqua&&!metrics.current&&<div
          aria-label={`Scrap Bolts ${metrics.boltsCollected}`}
          className="flex h-9 items-center gap-1 rounded-xl border-2 border-amber-400/80 bg-slate-900/95 px-2.5 tabular-nums text-xs font-black text-amber-300 shadow-lg"
        >
          <Zap className="h-4 w-4 fill-amber-400 text-amber-400" />
          <span>{metrics.boltsCollected}</span>
        </div>}

        <div
          aria-label={`Time ${formatSec(metrics.elapsedSeconds)}`}
          className="hidden h-9 items-center rounded-xl border border-slate-600 bg-slate-900/95 px-2.5 tabular-nums text-xs font-black text-slate-300 shadow-lg sm:flex"
        >
          {formatSec(metrics.elapsedSeconds)}
        </div>

        <button
          type="button"
          data-testid="planet-exit-btn"
          onClick={onExit}
          aria-label={campaignTitle?"Switch to coding challenge":"Exit to Game Room"}
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-600 bg-slate-900/95 text-rose-300 shadow-lg hover:border-rose-400 active:scale-95"
        >
          <LogOut className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Bottom Controls + Active Mission Equipment Strip */}
      <div className="flex flex-col gap-1.5 pb-1 sm:gap-2 sm:pb-1.5">
        {/* Equipped Bot Gear Status Row */}
        <div className="flex flex-wrap items-center justify-center gap-1">
          {PLANET_EQUIPMENT_META.map((item) => {
            const active = isPartActive(item.part);
            const inUseBog = item.part === 'treads' && active && metrics.inBog;
            return (
              <div
                key={item.part}
                data-planet-gear={item.part}
                data-gear-active={active ? 'true' : 'false'}
                title={active ? `${item.label}: ${item.powerName} (${item.keyHint})` : `${item.label} not equipped in level`}
                className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold shadow transition-all ${
                  active
                    ? inUseBog
                      ? 'border-emerald-300 bg-emerald-950/90 text-emerald-200'
                      : 'border-sky-400/80 bg-slate-900/90 text-slate-100'
                    : 'border-slate-700/70 bg-slate-950/75 text-slate-500 opacity-70'
                }`}
              >
                <PartIcon id={item.part} className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{item.label}</span>
                {active && (
                  <span className="text-[9px] font-black text-emerald-300">
                    {item.keyHint}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {metrics.current&&<button type="button" onClick={onCurrentDeliver} disabled={!metrics.currentReady} className="pointer-events-auto mx-auto min-h-12 w-full max-w-xs rounded-xl bg-cyan-300 px-3 text-sm font-black text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">{metrics.currentReady?'Deliver supplies':metrics.current.crossed.length===3?'Find supply station':metrics.currentOpen?'GO — Cross gate':'WAIT — Watch signal'}</button>}
        {metrics.aqua&&<div className="mx-auto flex max-w-sm flex-col gap-1 text-center"><span className="rounded-lg bg-slate-950/90 px-2 py-1 text-xs text-cyan-100">Height {(metrics.aquaHeight??0).toFixed(1)}m · Target {metrics.aquaTargetHeight??0}m</span><button type="button" onClick={onAquaInteract} disabled={!metrics.aquaReady} className="pointer-events-auto min-h-12 rounded-xl bg-cyan-300 px-3 text-sm font-black text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">{metrics.aquaReady?metrics.aquaAction:'Find '+metrics.objectiveLabel}</button></div>}
        {metrics.tide&&<button type="button" onClick={onTideInteract} disabled={!metrics.tideReady} className="pointer-events-auto mx-auto min-h-12 w-full max-w-xs rounded-xl bg-cyan-300 px-3 text-sm font-black text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">{metrics.tideReady?metrics.tideAction:'Find '+metrics.objectiveLabel}</button>}
        {metrics.supply&&<div className="mx-auto flex max-w-sm flex-wrap justify-center gap-1">{(metrics.supplyActions??[]).map(action=><button key={action} type="button" onClick={()=>onSupplyInteract?.(action)} className="pointer-events-auto min-h-12 flex-1 rounded-xl bg-emerald-400 px-2 text-sm font-black text-slate-950">{action==='medicine'?'Load medicine':action==='tools'?'Load tools':action==='unload'?'Unload':'Deliver cargo'}</button>)}{!metrics.supplyActions?.length&&<span className="rounded-lg bg-slate-950/90 px-2 py-1 text-xs text-slate-100">Follow the compass to {metrics.objectiveLabel}</span>}</div>}
        {metrics.rescuePhase&&<button type="button" disabled={!metrics.rescueReady} onClick={onRescueInteract} className="pointer-events-auto mx-auto min-h-12 w-full max-w-xs rounded-xl bg-emerald-400 px-3 text-sm font-black text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">{rescueTarget(metrics.rescuePhase).action}{metrics.rescueReady?" (R)":" · Move closer"}</button>}
        {/* Touch & Action Controls (>= 48px Commercial Tactile Targets) */}
        <div className="flex items-end justify-between gap-2">
          {/* Directional Pad (3D Planet Ground Steering) */}
          <div className="pointer-events-auto grid shrink-0 grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              {...bindDir('up')}
              aria-label="Move Forward"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90"
            >
              <ArrowUp className="h-6 w-6 stroke-[2.75]" />
            </button>
            <div />
            <button
              type="button"
              {...bindDir('left')}
              aria-label="Move Left"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90"
            >
              <ArrowLeft className="h-6 w-6 stroke-[2.75]" />
            </button>
            <button
              type="button"
              {...bindDir('down')}
              aria-label="Move Backward"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90"
            >
              <ArrowDown className="h-6 w-6 stroke-[2.75]" />
            </button>
            <button
              type="button"
              {...bindDir('right')}
              aria-label="Move Right"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-teal-400/85 bg-slate-900/95 text-teal-200 shadow-lg active:scale-90"
            >
              <ArrowRight className="h-6 w-6 stroke-[2.75]" />
            </button>
          </div>

          {/* Right-Side Tactile 3D Equipment Ability & Jump Buttons */}
          <div className="pointer-events-auto flex shrink-0 items-end gap-2">
            {metrics.current?null:metrics.aqua?<><button type="button" disabled={!metrics.aqua.active||metrics.aqua.heightIndex===0} onClick={()=>onAquaDepth?.(-1)} aria-label="Dive lower" className="flex min-h-12 w-14 flex-col items-center justify-center rounded-xl bg-cyan-700 text-white disabled:opacity-40"><ArrowDown className="h-5 w-5"/><span className="text-xs font-bold">Dive</span></button><button type="button" disabled={!metrics.aqua.active||metrics.aqua.heightIndex===2} onClick={()=>onAquaDepth?.(1)} aria-label="Swim higher" className="flex min-h-12 w-14 flex-col items-center justify-center rounded-xl bg-cyan-700 text-white disabled:opacity-40"><ArrowUp className="h-5 w-5"/><span className="text-xs font-bold">Rise</span></button></>:<>
            <button
              type="button"
              data-testid="planet-laser-btn"
              onClick={onLaser}
              disabled={!caps.hasLaser}
              aria-label={caps.hasLaser ? 'Fire Plasma Laser' : 'Laser Locked (Not Equipped)'}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 shadow-xl transition-all active:translate-y-0.5 ${
                laserReady
                  ? 'border-cyan-200 bg-gradient-to-b from-cyan-400 to-cyan-600 text-slate-950 shadow-[0_4px_0_#0e7490]'
                  : caps.hasLaser
                    ? 'border-cyan-500/60 bg-slate-900/90 text-cyan-300 opacity-85'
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
              aria-label={caps.hasBooster ? 'Activate Turbo Booster' : 'Booster Locked (Not Equipped)'}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 shadow-xl transition-all active:translate-y-0.5 ${
                boostReady
                  ? 'border-pink-200 bg-gradient-to-b from-pink-400 to-fuchsia-600 text-slate-950 shadow-[0_4px_0_#86198f]'
                  : caps.hasBooster
                    ? 'border-pink-500/60 bg-slate-900/90 text-pink-300 opacity-85'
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
              className="flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5"
            >
              <ArrowUp className="h-6 w-6 stroke-[3]" />
              {caps.hasThrusters && (
                <span className="text-[10px] font-black leading-none">×2</span>
              )}
            </button>
            </>}
          </div>
        </div>
      </div>
    </div>
  );
};

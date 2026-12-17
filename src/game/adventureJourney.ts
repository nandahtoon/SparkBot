// SB-M02A: read-only journey guidance. Existing mission state is authoritative.
import type { PlanetAdventureMetrics } from './planetAdventure';
import { STORM_STABILIZERS, stormComplete } from './stormGuardian';
import { AQUA_TARGETS, aquaComplete } from './spatialAqua';
import { CURRENT_GATES, currentComplete } from './spatialCurrent';
import { TIDE_SAMPLES, allTideSamples } from './spatialTideSurvey';

export interface AdventureJourney {
  action: string;
  completed: number;
  total: number;
}

export function formatCompactExpeditionTitle(title?: string): { full: string; short: string } {
  const full = (title ?? '').trim();
  if (!full) return { full: '', short: '' };
  const short = full.replace(/^Level\s+\d+\s*[·:-]\s*/i, '').trim() || full;
  return { full, short };
}

const result = (action: string, completed: number, total: number): AdventureJourney => ({ action, completed, total });
export function getAdventureJourney(m: PlanetAdventureMetrics): AdventureJourney {
  if (m.rescuePhase) {
    const phases = ['tool','repair','rescue','return','complete'] as const;
    const actions = ['Find tool','Repair relay','Help robot','Return home','Rescue complete'];
    const step = phases.indexOf(m.rescuePhase);
    return result(actions[step],step,4);
  }
  if (m.supply) {
    const delivered = (['medicine','tools'] as const).filter(c=>m.supply!.delivered.includes(c)).length;
    const canLoad = m.supplyActions?.some(a=>a==='medicine'||a==='tools');
    return result(delivered===2?'Delivery complete':m.supply.cargo==='medicine'?'Deliver medicine':m.supply.cargo==='tools'?'Deliver tools':canLoad?'Choose cargo':'Find depot',delivered,2);
  }
  if (m.current) {
    let crossed = 0;
    while (crossed<CURRENT_GATES.length && m.current.crossed[crossed]===CURRENT_GATES[crossed].id) crossed++;
    const done = currentComplete(m.current);
    return result(done?'Delivery complete':crossed===CURRENT_GATES.length?'Deliver supplies':m.currentOpen?'Cross gate':'Watch signal',crossed+Number(done),CURRENT_GATES.length+1);
  }
  if (m.aqua) {
    const recorded = AQUA_TARGETS.filter(t=>m.aqua!.recorded.includes(t.id)).length;
    const done = aquaComplete(m.aqua);
    const total = AQUA_TARGETS.length+2;
    if (done) return result('Research complete',total,total);
    if (!m.aqua.active) return result('Deploy Aqua',0,total);
    const depth = m.aquaHeight, target = m.aquaTargetHeight;
    const action = typeof depth==='number' && typeof target==='number' && target-depth>0.45?'Rise to station':typeof depth==='number' && typeof target==='number' && depth-target>0.45?'Dive to station':recorded===AQUA_TARGETS.length?(m.aquaReady?'Upload research':'Return to dock'):m.aquaAction==='Observe'?'Observe reef':m.aquaAction==='Collect sample'?'Collect sample':'Find station';
    return result(action,1+recorded,total);
  }
  if (m.tide) {
    const scanned = TIDE_SAMPLES.filter(t=>m.tide!.scanned.includes(t.id)).length;
    const done = m.tide.uploaded && allTideSamples(m.tide);
    return result(done?'Research complete':scanned===TIDE_SAMPLES.length?'Upload research':'Scan reef',scanned+Number(done),TIDE_SAMPLES.length+1);
  }
  const total = Math.max(0,Math.floor(m.totalCores));
  const collected = Math.min(total,Math.max(0,Math.floor(m.coresCollected)));
  const stabilized = m.storm ? Math.max(0,Math.min(STORM_STABILIZERS.length,m.storm.stage)) : 0;
  const required = m.storm ? STORM_STABILIZERS.length : 0;
  const ready = !m.storm || stormComplete(m.storm);
  const won = m.status==='won' && m.gateUnlocked && collected===total && ready;
  const action = won?'Expedition complete':collected<total?'Recover core':!ready?'Hold on pad':m.gateUnlocked?'Reach exit':'Recover core';
  return result(action,collected+(collected===total?stabilized:0)+Number(won),total+required+1);
}

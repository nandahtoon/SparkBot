// Optional, deterministic companion advice. Never changes movement, mission state or saves.
import type { PlanetAdventureMetrics } from './planetAdventure';
import { AQUA_TARGETS } from './spatialAqua';
import { CURRENT_GATES } from './spatialCurrent';
import { TIDE_SAMPLES } from './spatialTideSurvey';

export function getCompanionHint(m: PlanetAdventureMetrics, equipped: boolean): string | null {
  if (!equipped || m.status !== 'playing') return null;
  if (m.rescuePhase) {
    switch (m.rescuePhase) {
      case 'tool': return m.rescueReady ? 'Pick up the tool.' : 'Find the tool box first.';
      case 'repair': return m.rescueReady ? 'Use the tool to repair the relay.' : 'Follow the compass to the broken relay.';
      case 'rescue': return m.rescueReady ? 'Help the lost robot.' : 'Find the lost robot near the rescue pod.';
      case 'return': return m.rescueReady ? 'Deliver the robot safely.' : 'Bring the robot back to home base.';
      case 'complete': return null;
    }
  }
  if (m.supply) {
    if (m.supply.delivered.includes('medicine') && m.supply.delivered.includes('tools')) return null;
    if (m.supply.cargo) return m.supplyActions?.includes('deliver') ? 'Deliver your cargo here.' : m.supply.cargo === 'medicine' ? 'Take medicine to the west clinic.' : 'Take tools to the east workshop; use a bridge.';
    return m.supplyActions?.some(a => a==='medicine'||a==='tools') ? 'Choose an undelivered cargo.' : 'Return to the supply depot for cargo.';
  }
  if (m.current) {
    if (m.current.delivered) return null;
    if (CURRENT_GATES.every((g,i)=>m.current!.crossed[i]===g.id)) return m.currentReady ? 'Deliver supplies here.' : 'Head to the ocean supply station.';
    return m.currentOpen === true ? 'The gate is open. Cross while the signal says GO.' : 'Watch the tide signal and wait for GO.';
  }
  if (m.aqua) {
    if (m.aqua.uploaded) return null;
    if (!m.aqua.active) return m.aquaReady ? 'Deploy Aqua Form here.' : 'Find the research dock to deploy Aqua Form.';
    if (typeof m.aquaHeight === 'number' && typeof m.aquaTargetHeight === 'number') {
      const delta = m.aquaTargetHeight - m.aquaHeight;
      if (delta > 0.45) return 'Use Rise to reach the station depth.';
      if (delta < -0.45) return 'Use Dive to reach the station depth.';
    }
    if (AQUA_TARGETS.every(t=>m.aqua!.recorded.includes(t.id))) return m.aquaReady ? 'Upload your research.' : 'Return to the research dock.';
    return m.aquaReady ? m.aquaAction === 'Observe' ? 'Observe the reef here.' : 'Collect the sample here.' : 'Follow the compass to the next reef station.';
  }
  if (m.tide) {
    if (m.tide.uploaded) return null;
    if (TIDE_SAMPLES.every(t=>m.tide!.scanned.includes(t.id))) return m.tideReady ? 'Upload your research.' : 'Return to the research dock.';
    return m.tideReady ? 'Scan the reef sample here.' : 'Follow the compass to an unscanned sample.';
  }
  if (m.storm && m.coresCollected>=m.totalCores && !m.gateUnlocked) return 'Follow the active beacon and hold on the stabilizer until charged.';
  if (m.gateUnlocked) return 'Follow the compass to the exit gate.';
  if (m.inBog && !m.capabilities.hasTreads) return 'Find firmer ground to leave the bog.';
  return 'Explore the crater and recover the next energy core.';
}

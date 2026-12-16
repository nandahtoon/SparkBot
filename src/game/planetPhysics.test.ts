import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  depenetratePlanetPosition,
  getPlanetGroundY,
  getPlanetTerracePenetration,
  getPlanetTerrainTilt,
  isPointBlockedInPlanet,
  PLANET_BOLTS,
  PLANET_CORES,
  PLANET_CRYSTAL_BARRIERS,
  PLANET_EXIT_GATE,
  PLANET_FLORA,
  PLANET_GATE_PILLARS,
  PLANET_PLATEAUS,
  PLANET_RAMPS,
  resolvePlanetMove
} from './planetAdventure';
import {
  depenetrateRescuePosition,
  getRescueTerrainTilt,
  RESCUE_PLATFORMS
} from './spatialRescue';
import {
  isPointBlockedInTide,
  resolveTideMove,
  TIDE_DOCK,
  TIDE_SAMPLES
} from './spatialTideSurvey';
import {
  AQUA_COLUMNS,
  AQUA_DOCK,
  AQUA_TARGETS,
  aquaBlocked,
  resolveAquaMove
} from './spatialAqua';
import { STORM_STABILIZERS } from './stormGuardian';

const activeBarriers = PLANET_CRYSTAL_BARRIERS.map((b) => ({ ...b, active: true }));

test('Crater plateaus prevent body/cap wall clipping and slide smoothly', () => {
  const nw = PLANET_PLATEAUS[0]; // maxX = -6.5
  const blocked = resolvePlanetMove(-5.2, -14, -6.4, -14, 0, activeBarriers, 0.62);
  assert.ok(blocked.x >= nw.maxX + 0.71, `Expected wall clearance >= ${nw.maxX + 0.72}, got ${blocked.x}`);

  // Diagonal slide along eastern wall of nw_ridge slides cleanly along Z
  const slid = resolvePlanetMove(-5.7, -14, -6.3, -14.35, 0, activeBarriers, 0.62);
  assert.ok(slid.x >= nw.maxX + 0.71);
  assert.ok(slid.z < -14);
});

test('All four Crater ramps climb cleanly from basin floor onto plateaus while tall ramp sides stay solid', () => {
  for (const r of PLANET_RAMPS) {
    let bx = (r.minX + r.maxX) * 0.5;
    let bz = (r.minZ + r.maxZ) * 0.5;
    if (r.axis === 'z') {
      bz = r.lowCoord + (r.lowCoord > r.highCoord ? 0.6 : -0.6);
    } else {
      bx = r.lowCoord + (r.lowCoord < r.highCoord ? -0.6 : 0.6);
    }
    const dir = r.highCoord > r.lowCoord ? 1 : -1;
    for (let step = 0; step < 50; step++) {
      const by = getPlanetGroundY(bx, bz);
      const tx = r.axis === 'x' ? bx + dir * 0.14 : bx;
      const tz = r.axis === 'z' ? bz + dir * 0.14 : bz;
      const next = resolvePlanetMove(bx, bz, tx, tz, by, [], 0.62);
      bx = next.x;
      bz = next.z;
    }
    const finalY = getPlanetGroundY(bx, bz);
    assert.ok(
      Math.abs(finalY - r.height) < 0.01,
      `Ramp ${r.id} should reach plateau height ${r.height}, got ${finalY} at (${bx}, ${bz})`
    );
  }

  // Tall side of nw_ridge_ramp (y ~ 1.35) blocks courtyard clipping
  const ramp = PLANET_RAMPS[0];
  const sideHit = resolvePlanetMove(-8.0, -7.8, -8.6, -7.8, 0, activeBarriers, 0.62);
  assert.ok(sideHit.x >= ramp.maxX + 0.65);
});

test('Crater flora mushrooms and exit gate pillars block clipping without obstructing objectives', () => {
  for (const flora of PLANET_FLORA) {
    assert.equal(isPointBlockedInPlanet(flora.x, flora.z, getPlanetGroundY(flora.x, flora.z), activeBarriers, 0.62), true);
  }

  for (const pillar of PLANET_GATE_PILLARS) {
    assert.equal(isPointBlockedInPlanet(pillar.x, pillar.z, getPlanetGroundY(pillar.x, pillar.z), [], 0.62), true);
  }
  // Center of exit gate remains open for winning
  assert.equal(
    isPointBlockedInPlanet(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z, getPlanetGroundY(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z), [], 0.62),
    false
  );

  // Every core, bolt, and storm stabilizer remains clear of flora and pillars
  for (const c of PLANET_CORES) {
    assert.equal(isPointBlockedInPlanet(c.x, c.z, getPlanetGroundY(c.x, c.z), [], 0.62), false, `Core ${c.id} blocked`);
  }
  for (const b of PLANET_BOLTS) {
    assert.equal(isPointBlockedInPlanet(b.x, b.z, getPlanetGroundY(b.x, b.z), [], 0.62), false, `Bolt ${b.id} blocked`);
  }
  for (const s of STORM_STABILIZERS) {
    assert.equal(isPointBlockedInPlanet(s.x, s.z, getPlanetGroundY(s.x, s.z), [], 0.62), false, `Stabilizer ${s.label} blocked`);
  }
});

test('Terrain tilt stays steady at sharp cliff edges and post-landing depenetration pushes safely outward', () => {
  const nw = PLANET_PLATEAUS[0];
  const craterEdgeTilt = getPlanetTerrainTilt(nw.maxX - 0.12, -13, -Math.PI / 2);
  assert.equal(craterEdgeTilt.pitch, 0);
  assert.equal(craterEdgeTilt.roll, 0);

  const westPlat = RESCUE_PLATFORMS[0];
  const rescueEdgeTilt = getRescueTerrainTilt(westPlat.maxX - 0.1, -14, -Math.PI / 2);
  assert.equal(rescueEdgeTilt.pitch, 0);
  assert.equal(rescueEdgeTilt.roll, 0);

  const safePlanet = depenetratePlanetPosition(nw.maxX + 0.25, -14, 0, activeBarriers, 0.62);
  assert.equal(getPlanetTerracePenetration(safePlanet.x, safePlanet.z, 0, 0.62), 0);

  const safeRescue = depenetrateRescuePosition(westPlat.maxX + 0.25, -14, 0, 0.62);
  assert.ok(safeRescue.x >= westPlat.maxX + 0.67);
});

test('Level 21 Tide and Level 22 Aqua colliders slide cleanly while keeping all stations within interaction range', () => {
  for (const s of TIDE_SAMPLES) {
    assert.equal(isPointBlockedInTide(s.x, s.z, 0.62), true);
    let px: number = s.x;
    let pz: number = s.z + 2.4;
    for (let step = 0; step < 20; step++) {
      const next = resolveTideMove(px, pz, s.x, pz - 0.15, 0.62);
      px = next.x;
      pz = next.z;
    }
    const dist = Math.hypot(px - s.x, pz - s.z);
    assert.ok(dist >= 1.4 && dist <= 2.1, `Station ${s.id} should stop outside pedestal yet inside 2.1m scan ring, got ${dist}`);
  }
  assert.equal(isPointBlockedInTide(TIDE_DOCK.x, TIDE_DOCK.z, 0.62), false);

  const col = AQUA_COLUMNS[0];
  assert.equal(aquaBlocked(col.x, col.z), true);
  const aquaSlid = resolveAquaMove(col.x + col.r + 0.7, col.z, col.x + col.r + 0.2, col.z - 0.35);
  assert.equal(aquaBlocked(aquaSlid.x, aquaSlid.z), false);
  for (const target of [AQUA_DOCK, ...AQUA_TARGETS]) {
    assert.equal(aquaBlocked(target.x, target.z), false);
  }
});

test('worldScene wires Crater collision solver, smooth downward slope hugging, and Action Runner oil slick reaction', () => {
  const worldSrc = fs.readFileSync('src/three/worldScene.ts', 'utf8');
  assert.match(worldSrc, /resolvePlanetMove\(/);
  assert.match(worldSrc, /resolveTideMove\(/);
  assert.match(worldSrc, /resolveAquaMove\(/);
  assert.match(worldSrc, /depenetratePlanetPosition\(/);
  assert.match(worldSrc, /depenetrateRescuePosition\(/);
  assert.match(worldSrc, /wasGrounded && groundDrop >= -0\.02 && groundDrop <= 0\.28/);
  assert.match(worldSrc, /ent\.kind === 'oil'/);
});

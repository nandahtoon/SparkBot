import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelById } from './levels';
import { getSpatialMission, getSpatialMissionKind, isCampaignBonus } from './spatialMissionPolicy';
import { requiresEnergyExpedition, requiresRescueExpedition, requiresSupplyExpedition, requiresSpatialExpedition } from './energyExpedition';
import { getMissionObjectiveLabel } from './missionObjectives';
import { supportsDirectDrive } from './simulator';

test('all 24 campaign IDs retain the exact existing spatial and direct-drive eligibility', () => {
  const spatial: [number, string][] = [];
  const drive: number[] = [];
  for (let id = 1; id <= 24; id++) {
    const level = getLevelById(id)!;
    const config = getSpatialMission(level);
    assert.equal(requiresSpatialExpedition(level), Boolean(config));
    assert.equal(requiresEnergyExpedition(level), config?.kind === 'energy');
    assert.equal(requiresRescueExpedition(level), config?.kind === 'rescue');
    assert.equal(requiresSupplyExpedition(level), config?.kind === 'supply');
    if (config) {
      spatial.push([id, config.kind]);
      assert.equal(getMissionObjectiveLabel(level), config.goal);
      assert.notEqual(getMissionObjectiveLabel(level, true), config.goal);
      assert.ok(config.title.startsWith('Level ' + id));
      assert.ok(config.victory.length > 0);
    }
    if (supportsDirectDrive(level)) drive.push(id);
  }
  assert.deepEqual(spatial, [[13, 'rescue'], [17, 'energy'], [18, 'supply'], [21, 'tide'], [22, 'aqua'], [23, 'current']]);
  assert.deepEqual(drive, [13, 14, 17, 18, 21, 22, 23]);
});

test('custom modes and mismatched route objectives cannot accidentally inherit campaign rules', () => {
  for (const id of [13, 14, 17, 18, 21, 22, 23]) {
    const level = getLevelById(id)!;
    for (const flag of ['isPrototype', 'isDebug', 'isDaily', 'isSandbox', 'isClassCode']) {
      const custom = { ...level, [flag]: true };
      assert.equal(isCampaignBonus(custom), false);
      assert.equal(getSpatialMissionKind(custom), undefined);
      assert.equal(supportsDirectDrive(custom), false);
      assert.equal(getMissionObjectiveLabel(custom), getMissionObjectiveLabel(custom, true));
    }
    assert.equal(getSpatialMission({ ...level, isBonus: false }), undefined);
    assert.equal(getSpatialMission({ ...level, objective: {kind:'repair'} }), undefined);
  }
});

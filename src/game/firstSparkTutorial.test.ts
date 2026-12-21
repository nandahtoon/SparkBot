import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { computeSpotlightCardPosition, countForwardMoveBlocks, isFirstStoryMission, shouldShowMissionTutorial } from './missionTutorial';
import { LEVELS } from './levels';

test('First Spark guide counts only forward moves and preserves loop multiplicity', () => {
  assert.equal(countForwardMoveBlocks([
    {id:'a',type:'MOVE'}, {id:'b',type:'MOVE',direction:'backward'},
    {id:'c',type:'LOOP',count:2,children:[{id:'d',type:'MOVE'},{id:'e',type:'MOVE',direction:'backward'}]}
  ]), 3);
});
test('first story guide excludes practice and alternate entry variants', () => {
  const level=LEVELS[0];
  assert.equal(isFirstStoryMission(level),true);
  for (const flag of ['isDaily','isBonus','isSandbox','isClassCode','isDebug','isPrototype'] as const)
    assert.equal(isFirstStoryMission({...level,[flag]:true}),false,flag);
  const context={level,mode:'CODE_3D',tutorialDone:false,tutorialForceActive:false,tutorialDismissed:false,hasBlockingOverlay:false};
  assert.equal(shouldShowMissionTutorial(context),true);
  assert.equal(shouldShowMissionTutorial({...context,mode:'SIMULATING'}),false);
  assert.equal(shouldShowMissionTutorial({...context,hasBlockingOverlay:true}),false);
  assert.equal(shouldShowMissionTutorial({...context,tutorialDone:true}),false);
  assert.equal(shouldShowMissionTutorial({...context,tutorialDone:true,tutorialForceActive:true}),true);
  assert.equal(shouldShowMissionTutorial({...context,tutorialDismissed:true}),false);
});
test('Run and Step do not mark tutorial done; successful story victory or intentional skip does', () => {
  const app=fs.readFileSync('src/App.tsx','utf8');
  for (const [from,to] of [['const handleRunProgram','const handlePredictQuizComplete'],['const handleStepProgram','const handleToggleSimPause']]) {
    const handler=app.slice(app.indexOf(from),app.indexOf(to));
    assert.match(handler,/launchSimulation|setPendingPredictQuiz/);
    assert.doesNotMatch(handler,/completeMissionTutorial|tutorialDone/);
  }
  assert.match(app,/tutorialDone: Boolean\(prev.tutorialDone\) \|\| isFirstStoryMission\(cur.currentLevel\)/);
  assert.match(app,/next.delete\('code_add_move'\)/);
  assert.match(app,/next.delete\('code_rail_review'\)/);
  assert.match(app,/Boolean\(pendingPredictQuiz\) \|\|\s+Boolean\(mode === 'CODE_3D' && lastFailedSim && adaptiveHintTier > 0\)/);
});
test('compact landscape docks tutorial card above CodeDock instead of covering course strip', () => {
  const placed = computeSpotlightCardPosition({
    viewportWidth: 667,
    viewportHeight: 375,
    primaryRect: { left: 18, top: 252, width: 62, height: 52 },
    secondaryRect: { left: 20, top: 325, width: 620, height: 36 },
    cardHeight: 68
  });
  assert.equal(placed.top, 88);
  assert.ok(placed.top + 68 <= 165);
  assert.ok(placed.left >= 16 && placed.left + placed.width <= 651);
});
test('desktop 1280x720 tutorial card clears enclosing CodeDock objective banner and course strip', () => {
  const dockTop = 468;
  const placed = computeSpotlightCardPosition({
    viewportWidth: 1280,
    viewportHeight: 720,
    primaryRect: { left: 192, top: 552, width: 68, height: 56 },
    secondaryRect: { left: 188, top: 644, width: 904, height: 56 },
    avoidRect: { left: 180, top: dockTop, width: 920, height: 240 },
    cardHeight: 78
  });
  assert.ok(placed.top + 78 <= dockTop - 12, `expected card bottom ${placed.top + 78} above dock ${dockTop}`);
  assert.ok(placed.top >= 72);
});

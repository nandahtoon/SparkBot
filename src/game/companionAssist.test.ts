import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getCompanionHint } from './companionAssist';
import { createInitialPlanetMetrics } from './planetAdventure';
import { startAqua, AQUA_TARGETS } from './spatialAqua';
import { startCurrent, CURRENT_GATES } from './spatialCurrent';
import { startTideSurvey, TIDE_SAMPLES } from './spatialTideSurvey';
import { startSupply } from './spatialSupply';
import { PlanetAdventureHud } from '../components/PlanetAdventureHud';
import fs from 'node:fs';
const fresh=()=>createInitialPlanetMetrics({hasWheels:true,hasTreads:false,hasThrusters:false,hasBooster:false,hasLaser:false,hasMagnet:false});
test('assistance is optional and never shown when unequipped or ended',()=>{
 const m=fresh();assert.equal(getCompanionHint(m,false),null);
 for(const status of ['won','exited'] as const)assert.equal(getCompanionHint({...m,status},true),null);
});
test('rescue hint follows actual phase and interaction readiness',()=>{
 for(const [rescuePhase,expected] of [['tool','Find the tool box first.'],['repair','Follow the compass to the broken relay.'],['rescue','Find the lost robot near the rescue pod.'],['return','Bring the robot back to home base.']] as const)
  assert.equal(getCompanionHint({...fresh(),rescuePhase},true),expected);
 assert.equal(getCompanionHint({...fresh(),rescuePhase:'repair',rescueReady:true},true),'Use the tool to repair the relay.');
});
test('supply hints respect cargo choice and final delivery',()=>{
 const m={...fresh(),supply:startSupply()};
 assert.match(getCompanionHint(m,true)!,/depot/);
 assert.match(getCompanionHint({...m,supplyActions:['medicine','tools']},true)!,/Choose/);
 for(const cargo of ['medicine','tools'] as const)assert.match(getCompanionHint({...m,supply:{cargo,delivered:[]}},true)!,new RegExp(cargo));
 assert.equal(getCompanionHint({...m,supply:{cargo:null,delivered:['medicine','tools']}},true),null);
});
test('tide and current hints distinguish final action from collection',()=>{
 const m={...fresh(),tide:{...startTideSurvey(),scanned:TIDE_SAMPLES.map(t=>t.id)}};
 assert.match(getCompanionHint(m,true)!,/Return/);assert.match(getCompanionHint({...m,tideReady:true},true)!,/Upload/);
 const c={...fresh(),current:startCurrent()};
 assert.match(getCompanionHint(c,true)!,/wait/);assert.match(getCompanionHint({...c,currentOpen:true},true)!,/open/);
 assert.match(getCompanionHint({...c,current:{crossed:CURRENT_GATES.map(g=>g.id),delivered:false},currentReady:true},true)!,/Deliver/);
});
test('Aqua advice adapts to depth and upload without changing state',()=>{
 const m={...fresh(),aqua:{...startAqua(),active:true}};
 assert.match(getCompanionHint({...m,aquaHeight:0,aquaTargetHeight:5},true)!,/Rise/);
 assert.match(getCompanionHint({...m,aquaHeight:5,aquaTargetHeight:0},true)!,/Dive/);
 const all={...m,aqua:{...m.aqua,recorded:AQUA_TARGETS.map(t=>t.id)},aquaReady:true};
 assert.match(getCompanionHint(all,true)!,/Upload/);assert.equal(all.aqua.uploaded,false);
});
test('energy hint prioritizes exit and bog guidance',()=>{
 assert.match(getCompanionHint({...fresh(),inBog:true},true)!,/firmer/);
 assert.match(getCompanionHint({...fresh(),gateUnlocked:true},true)!,/exit/);
});
test('HUD help button is only available with equipped drone and retains movement',()=>{
 const noop=()=>{};const props={metrics:fresh(),onMoveInput:noop,onJump:noop,onBoost:noop,onLaser:noop,onExit:noop};
 const html=renderToStaticMarkup(React.createElement(PlanetAdventureHud,{...props,companionEquipped:true}));
 assert.match(html,/data-testid="companion-help-btn"/);assert.match(html,/aria-expanded="false"/);
 assert.match(html,/aria-label="Move Forward"/);assert.doesNotMatch(html,/data-testid="companion-hint"/);
 assert.doesNotMatch(renderToStaticMarkup(React.createElement(PlanetAdventureHud,props)),/companion-help-btn/);
 const app=fs.readFileSync('src/App.tsx','utf8');assert.match(app,/onDroneTap: \(\) => \{\s*if \(stateRef.current.mode === 'PLANET_ADVENTURE_3D'\) setCompanionHintRequest/);
});

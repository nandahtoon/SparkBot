import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatCompactExpeditionTitle, getAdventureJourney } from './adventureJourney';
import { createInitialPlanetMetrics } from './planetAdventure';
import { AQUA_TARGETS, startAqua } from './spatialAqua';
import { CURRENT_GATES, startCurrent } from './spatialCurrent';
import { TIDE_SAMPLES, startTideSurvey } from './spatialTideSurvey';
import { startSupply } from './spatialSupply';
import { PlanetAdventureHud } from '../components/PlanetAdventureHud';
const fresh=()=>createInitialPlanetMetrics({hasWheels:true,hasTreads:false,hasThrusters:false,hasBooster:false,hasLaser:false,hasMagnet:false});
test('rescue guidance advances through all four actual phases',()=>{
 const phases=['tool','repair','rescue','return','complete'] as const;
 const labels=['Find tool','Repair relay','Help robot','Return home','Rescue complete'];
 phases.forEach((rescuePhase,i)=>assert.deepEqual(getAdventureJourney({...fresh(),rescuePhase}),{action:labels[i],completed:i,total:4}));
});
test('supply keeps both choices and distinguishes loading from destination',()=>{
 const m={...fresh(),supply:startSupply()};
 assert.equal(getAdventureJourney(m).action,'Find depot');
 assert.equal(getAdventureJourney({...m,supplyActions:['medicine','tools']}).action,'Choose cargo');
 for(const cargo of ['medicine','tools'] as const) assert.equal(getAdventureJourney({...m,supply:{cargo,delivered:[]}}).action,'Deliver '+cargo);
 assert.deepEqual(getAdventureJourney({...m,supply:{cargo:null,delivered:['tools','medicine']}}),{action:'Delivery complete',completed:2,total:2});
 assert.equal(getAdventureJourney({...m,supply:{cargo:null,delivered:['medicine','medicine']}}).completed,1);
});
test('energy gate requires the final exit, not merely collecting all cores',()=>{
 const m=fresh();assert.equal(getAdventureJourney(m).action,'Recover core');
 const all={...m,coresCollected:m.totalCores,gateUnlocked:true};
 assert.deepEqual(getAdventureJourney(all),{action:'Reach exit',completed:m.totalCores,total:m.totalCores+1});
 assert.equal(getAdventureJourney({...all,status:'won'}).completed,m.totalCores+1);
});
test('tide counts unique real samples and final upload separately',()=>{
 const tide=startTideSurvey();const m={...fresh(),tide};
 assert.equal(getAdventureJourney(m).action,'Scan reef');
 const scanned=TIDE_SAMPLES.map(s=>s.id);
 assert.deepEqual(getAdventureJourney({...m,tide:{scanned,uploaded:false}}),{action:'Upload research',completed:5,total:6});
 assert.equal(getAdventureJourney({...m,tide:{scanned,uploaded:true}}).completed,6);
});
test('Aqua deploy, depth guidance, observations and dock upload are distinct',()=>{
 const aqua=startAqua();const m={...fresh(),aqua};
 assert.deepEqual(getAdventureJourney(m),{action:'Deploy Aqua',completed:0,total:8});
 const active={...m,aqua:{...aqua,active:true}};
 assert.equal(getAdventureJourney({...active,aquaHeight:0,aquaTargetHeight:2.5}).action,'Rise to station');
 assert.equal(getAdventureJourney({...active,aquaHeight:5,aquaTargetHeight:0}).action,'Dive to station');
 assert.equal(getAdventureJourney({...active,aquaAction:'Observe'}).action,'Observe reef');
 assert.equal(getAdventureJourney({...active,aquaAction:'Collect sample'}).action,'Collect sample');
 const all={...active,aqua:{...active.aqua,recorded:AQUA_TARGETS.map(t=>t.id)}};
 assert.deepEqual(getAdventureJourney(all),{action:'Return to dock',completed:7,total:8});
 assert.equal(getAdventureJourney({...all,aquaReady:true}).action,'Upload research');
 assert.equal(getAdventureJourney({...all,aqua:{...all.aqua,uploaded:true}}).completed,8);
});
test('current gates give signal-aware guidance and require final delivery',()=>{
 const current=startCurrent();const m={...fresh(),current};
 assert.equal(getAdventureJourney(m).action,'Watch signal');
 assert.equal(getAdventureJourney({...m,currentOpen:true}).action,'Cross gate');
 const crossed=CURRENT_GATES.map(g=>g.id);
 assert.deepEqual(getAdventureJourney({...m,current:{crossed,delivered:false}}),{action:'Deliver supplies',completed:3,total:4});
 assert.equal(getAdventureJourney({...m,current:{crossed,delivered:true}}).completed,4);
 assert.equal(getAdventureJourney({...m,current:{crossed:['coral','blue','deep'],delivered:true}}).completed,0);
});
test('HUD renders read-only action and progress on the actual compass, retaining movement and exit controls',()=>{
 const metrics={...fresh(),rescuePhase:'tool' as const,objectiveLabel:'Tool box',objectiveDistance:9};
 const noop=()=>{};
 const html=renderToStaticMarkup(React.createElement(PlanetAdventureHud,{metrics,onMoveInput:noop,onJump:noop,onBoost:noop,onLaser:noop,onExit:noop}));
 assert.match(html,/data-testid="planet-journey-action"[^>]*>Find tool/);
 assert.match(html,/data-testid="planet-journey-progress"[^>]*>0\/4/);
 assert.match(html,/Tool box 9 meters\. Find tool\. 0 of 4 objectives complete\./);
 assert.match(html,/aria-label="Move Forward"/);assert.match(html,/data-testid="planet-exit-btn"/);
 assert.equal(metrics.rescuePhase,'tool');
});
test('formatCompactExpeditionTitle strips redundant Level prefix for mobile HUD chips and PlanetAdventureHud renders both',()=>{
 assert.deepEqual(formatCompactExpeditionTitle('Level 17 · Energy Expedition'),{full:'Level 17 · Energy Expedition',short:'Energy Expedition'});
 assert.deepEqual(formatCompactExpeditionTitle('Level 13 · Robot Rescue'),{full:'Level 13 · Robot Rescue',short:'Robot Rescue'});
 assert.deepEqual(formatCompactExpeditionTitle('Custom Stage'),{full:'Custom Stage',short:'Custom Stage'});
 assert.deepEqual(formatCompactExpeditionTitle(undefined),{full:'',short:''});
 const noop=()=>{};
 const metricsWithTreads={...fresh(),capabilities:{...fresh().capabilities,hasTreads:true}};
 const html=renderToStaticMarkup(React.createElement(PlanetAdventureHud,{metrics:metricsWithTreads,campaignTitle:'Level 17 · Energy Expedition',onMoveInput:noop,onJump:noop,onBoost:noop,onLaser:noop,onExit:noop}));
 assert.match(html,/>Energy Expedition</);
 assert.match(html,/>Level 17 · Energy Expedition · 2\/2</);
 assert.match(html,/data-planet-gear="treads" data-gear-active="true"/);
});

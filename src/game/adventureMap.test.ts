import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildAdventureMap,canEnterCampaign,createMissionTravel} from './adventureMap';
import {getLevelById} from './levels';
const save={stars:{1:2},bonusStars:{9:{stars:3,bonusStar:true}},unlockedLevel:2};
test('world map covers exactly 24 actual missions and preserves existing unlock rules',()=>{
 const chapters=buildAdventureMap(save);
 assert.equal(chapters.length,6);
 const nodes=chapters.flatMap(ch=>ch.missions);
 assert.deepEqual(nodes.map(m=>m.id),Array.from({length:24},(_,i)=>i+1));
 assert.equal(nodes[0].stars,2);assert.equal(nodes[1].unlocked,true);assert.equal(nodes[2].unlocked,false);
 assert.equal(nodes[8].stars,3);assert.equal(nodes[23].unlocked,true);
 assert.equal(canEnterCampaign({...getLevelById(1)!,isSandbox:true},save),false);
});
test('travel only depicts real consecutive campaign missions, including chapter boundaries',()=>{
 for(const id of [1,3,7,12,16,20,23]){
  const from=getLevelById(id)!,to=getLevelById(id+1)!;
  const travel=createMissionTravel(from,to)!;
  assert.equal(travel.toId,id+1);assert.equal(travel.toName,to.name);
  assert.ok(travel.toBiome.length>0);
 }
 assert.equal(createMissionTravel(getLevelById(1)!,getLevelById(3)!),null);
 assert.equal(createMissionTravel({...getLevelById(1)!,isPrototype:true},getLevelById(2)!),null);
});
test('travel overlay is dismissible and does not own progression writes',()=>{
 const ui=fs.readFileSync('src/components/MissionTravelOverlay.tsx','utf8');
 const app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(ui,/Skip travel animation/);assert.match(ui,/clearTimeout/);assert.match(ui,/prefers-reduced-motion/);
 assert.match(ui,/1200/);assert.match(ui,/travelChime/);assert.match(ui,/BiomeEmblem/);
 assert.doesNotMatch(ui,/setSave|beginLevel/);
 assert.match(app,/beginLevel\(target\);\s*if\(travel\)/);
 assert.match(app,/target&&canEnterCampaign\(target,save\)/);
});

test('journey uses canonical snapshot, selectable real mission previews and explicit eligibility gate',()=>{
 const ui=fs.readFileSync('src/components/AdventureMap.tsx','utf8');
 const app=fs.readFileSync('src/App.tsx','utf8');
 const modal=fs.readFileSync('src/components/Modals.tsx','utf8');
 assert.match(ui,/buildMainGameSnapshot\(save\)/);
 assert.match(ui,/connected-chapter-journey/);
 assert.match(ui,/level.track.map/);
 assert.match(ui,/getMissionObjectiveLabel\(level\)/);
 assert.match(ui,/disabled=\{!mission.unlocked\}/);
 assert.match(ui,/if\(mission.unlocked\)onSelectLevel\(mission.id\)/);
 assert.match(app,/currentLevelId=\{mode==='TITLE'\?getRecommendedCampaignLevel\(save\).id:currentLevel.id\}/);
 assert.ok(modal.indexOf('<AdventureMap save=')<modal.indexOf('data-testid="adventure-first-practice"'));
 assert.match(modal,/aria-label="Campaign Journey"/);
 assert.doesNotMatch(ui,/setSave|localStorage/);
});

test('journey metadata surfaces Story Core vs Open Chapters, 3D/hazard/survey cues and existing rewards',async()=>{
 const {getChapterJourneyMeta,getMissionPreviewMeta,getJourneyPreview}=await import('./journey');
 const {STORY_CHAPTERS}=await import('./educationStrategy');
 const richSave={...save,unlockedFactIds:['wheels_friction'],totalBolts:120};
 const ch1=getChapterJourneyMeta(1,STORY_CHAPTERS[0].levelIds,richSave);
 const ch3=getChapterJourneyMeta(3,STORY_CHAPTERS[2].levelIds,richSave);
 const ch5=getChapterJourneyMeta(5,STORY_CHAPTERS[4].levelIds,richSave);
 assert.equal(ch1.progressionKind,'core');
 assert.equal(ch1.factCardsEarned,1);
 assert.ok(ch1.factCardsTotal>=1);
 assert.equal(ch3.progressionKind,'mixed');
 assert.equal(ch5.progressionKind,'open');
 assert.equal(ch5.spatialCount,2);

 const lv13Meta=getMissionPreviewMeta(getLevelById(13)!,richSave);
 assert.equal(lv13Meta.spatialKind,'rescue');
 assert.equal(lv13Meta.directDrive,true);
 assert.equal(lv13Meta.firstClearBolts,50);
 assert.equal(lv13Meta.progressionKind,'open');

 const lv16Meta=getMissionPreviewMeta(getLevelById(16)!,richSave);
 assert.equal(lv16Meta.spatialKind,null);
 assert.equal(lv16Meta.hazards.filter(h=>h.kind==='laser_gate').length,2);
 assert.equal(lv16Meta.hazards.filter(h=>h.kind==='patrol_drone').length,2);
 assert.equal(lv16Meta.factCard?.id,'boss_systems_engineering');

 const lv22Meta=getMissionPreviewMeta(getLevelById(22)!,richSave);
 assert.deepEqual(lv22Meta.surveyStations,[1,4,7]);
 assert.equal(lv22Meta.directDrive,true);

 const next13=getJourneyPreview(getLevelById(12)!)!;
 assert.equal(next13.spatialKind,'rescue');
 assert.equal(next13.directDrive,true);
 assert.ok(next13.objectiveLabel.length>0);
});

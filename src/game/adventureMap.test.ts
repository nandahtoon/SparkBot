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


test('ocean journey preview identifies real spatial missions and the coding finale',async()=>{
 const {getMissionPreviewMeta,getJourneyPreview,getDestinationLandmark}=await import('./journey');
 const {getSpatialMissionKind}=await import('./spatialMissionPolicy');
 const kinds=['tide','aqua','current',null];
 const landmarks=new Set<string>();
 for(let id=21;id<=24;id++){
  const level=getLevelById(id)!;
  const meta=getMissionPreviewMeta(level,save);
  const next=getJourneyPreview(getLevelById(id-1)!)!;
  assert.equal(meta.spatialKind,kinds[id-21]);assert.equal(next.spatialKind,kinds[id-21]);
  assert.equal(meta.spatialKind,getSpatialMissionKind(level)??null);
  assert.equal(next.landmark,getDestinationLandmark(level));landmarks.add(next.landmark);
  assert.equal(meta.firstClearBolts,id<24?50:null);
 }
 assert.equal(landmarks.size,4);
});

test('ocean destination cards render distinct landmarks and do not advertise coding routes for spatial entry',async()=>{
 const React=(await import('react')).default;
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {JourneyCard}=await import('../components/JourneyCard');
 const {getJourneyPreview}=await import('./journey');
 const zones=['sampling','reef','signal','beacon'];
 for(let id=21;id<=24;id++){
  const next=getJourneyPreview(getLevelById(id-1)!)!;
  const html=renderToStaticMarkup(React.createElement(JourneyCard,{next}));
  assert.ok(html.includes('data-zone="'+zones[id-21]+'"'));
  assert.ok(html.includes(next.landmark));
  if(id<24){assert.doesNotMatch(html,/Next mission route preview|Direct Drive|>3 Survey/);assert.ok(html.includes(next.spatialLabel!));}
  else assert.match(html,/Next mission route preview/);
 }
 const {AdventureMap}=await import('../components/AdventureMap');
 const html=renderToStaticMarkup(React.createElement(AdventureMap,{save,currentLevelId:22,onSelectLevel:()=>{},muted:true}));
 assert.match(html,/data-zone="reef"/);assert.match(html,/3D Aqua Research/);assert.doesNotMatch(html,/Actual mission track preview|3 Survey Decks|Use WAIT at the marked survey decks/);
});

test('journey and mission list chapter illustrations and visual mission icons render cleanly for all 24 levels',async()=>{
 const React=(await import('react')).default;
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {ChapterArtBackdrop,MissionVisualIcon,MiniTrackDots}=await import('../components/ChapterVisuals');
 const {AdventureMap}=await import('../components/AdventureMap');
 const modalsSrc=fs.readFileSync('src/components/Modals.tsx','utf8');

 for(const id of [1,2,3,4,5,6] as const){
  const artHtml=renderToStaticMarkup(React.createElement(ChapterArtBackdrop,{chapterId:id}));
  assert.match(artHtml,new RegExp(`data-chapter-art="${id}"`));
  assert.match(artHtml,/<svg/,'Chapter '+id+' should render authentic in-game SVG art');
  assert.doesNotMatch(artHtml,/\.jpg|\.png/,'Chapter '+id+' should not use unrelated raster files');
 }

 const journeyHtml=renderToStaticMarkup(React.createElement(AdventureMap,{save,currentLevelId:1,onSelectLevel:()=>{},muted:true}));
 assert.match(journeyHtml,/data-chapter-art="1"/);
 assert.match(journeyHtml,/data-chapter-art="6"/);
 assert.doesNotMatch(journeyHtml,/Story Core \(1–8 · Sequential\)/);

 assert.match(modalsSrc,/data-testid="mission-list-visual-grid"/);
 assert.match(modalsSrc,/MissionVisualIcon/);
 assert.doesNotMatch(modalsSrc,/Mission 8 Core · 9–12 Open Play/);

 for(let id=1;id<=24;id++){
  const lvl=getLevelById(id)!;
  const iconHtml=renderToStaticMarkup(React.createElement(MissionVisualIcon,{level:lvl}));
  const dotsHtml=renderToStaticMarkup(React.createElement(MiniTrackDots,{level:lvl}));
  assert.match(iconHtml,/<svg/,'Mission '+id+' should render a visual SVG icon');
  assert.ok(dotsHtml.length>0,'Mission '+id+' should render micro visual indicator');
 }
});


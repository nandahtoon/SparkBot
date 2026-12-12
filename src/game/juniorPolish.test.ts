import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('splash stays branded and exposes only a friendly recovery action', () => {
 const html=fs.readFileSync('index.html','utf8');
 const splash=fs.readFileSync('src/game/splashScreen.ts','utf8');
 assert.doesNotMatch(html,/app-splash-status|Powering up workshop/);
 assert.doesNotMatch(splash,/statusLabel|statusEl/);
 assert.match(html,/app-splash-retry/);
 assert.match(html,/prefers-reduced-motion/);
 assert.match(splash,/aria-valuenow/);
});
test('junior session keeps timer off, provides spoken guidance and simplified coding without changing save settings',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');
 const code=fs.readFileSync('src/components/CodeDock.tsx','utf8');
 const guide=fs.readFileSync('src/components/GuidedTutorialOverlay.tsx','utf8');
 assert.match(app,/!juniorSession && !currentLevel.isPrototype && Boolean\(save.challengeTimerEnabled\)/);
 assert.match(app,/!cur.juniorSession && Boolean\(cur.save.challengeTimerEnabled\)/);
 assert.match(app,/junior=\{juniorSession\}/);
 assert.match(code,/junior \? \(\['MOVE'\]/);
 assert.match(guide,/!junior && !autoReadAloud/);
 assert.match(guide,/SPEECH.speak\(spokenHint/);
});

test('short landscape dock has a bounded scrollable panel',()=>{
 const code=fs.readFileSync('src/components/CodeDock.tsx','utf8');
 assert.match(code,/data-testid="code-dock-panel"/);
 for(const rule of ['max-h-[55dvh]','overflow-y-auto','overscroll-contain']) assert.ok(code.includes('[@media(orientation:landscape)_and_(max-height:600px)]:'+rule));
 assert.match(code,/data-drop-zone="ROOT"/);
});

import { dockEdgeScrollDelta } from './dockEdgeScroll';
test('captured drag scrolls toward clipped dock edges, not the center or distant scene',()=>{
 for(const height of [247.5,297]) {
  const top=100,bottom=top+height;
  assert.ok(dockEdgeScrollDelta(top+5,top,bottom)<0);
  assert.ok(dockEdgeScrollDelta(bottom-5,top,bottom)>0);
  assert.equal(dockEdgeScrollDelta((top+bottom)/2,top,bottom),0);
  assert.equal(dockEdgeScrollDelta(top-25,top,bottom),0);
 }
 assert.equal(dockEdgeScrollDelta(100,100,100),0);
});

import { intersectDockRects } from './dockEdgeScroll';
import { computeMagneticDragPosition } from './codeFeedback';
test('magnetic targets use visible intersections, including nested clipped slots',()=>{
 for(const height of [247.5,297]) {
  const port={left:0,right:800,top:100,bottom:100+height};
  const hidden={left:20,right:200,top:port.bottom+5,bottom:port.bottom+50};
  assert.equal(intersectDockRects(hidden,port),null);
  const partial=intersectDockRects({...hidden,top:port.bottom-8},port)!;
  assert.equal(partial.height,8);
  const snap=computeMagneticDragPosition(80,port.bottom-3,partial,null);
  assert.ok(snap.engaged);assert.ok(snap.anchorY>=partial.top&&snap.anchorY<=partial.bottom);
  assert.equal(intersectDockRects(partial,{left:300,right:500,top:100,bottom:port.bottom}),null);
  const revealed=intersectDockRects({...hidden,top:hidden.top-50,bottom:hidden.bottom-50},port);
  assert.ok(revealed);
 }
});
test('pointer release recomputes target rather than using cached magnetic zone',()=>{
 const code=fs.readFileSync('src/components/CodeDock.tsx','utf8');
 const release=code.slice(code.indexOf('function handlePointerUp'),code.indexOf('function handlePointerUp')+8500);
 assert.match(release,/resolveMagneticDropTarget\(e.clientX, e.clientY, cur.blockId\)/);
 assert.match(release,/if \(!dz \|\| dz === 'TRASH'\) return/);
 assert.doesNotMatch(release,/cur.magneticZoneId/);
});

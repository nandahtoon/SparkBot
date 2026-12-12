import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(path.join(process.env.REVIEW_NODE_MODULES,'playwright/index.mjs')).href);
const dir='character-review-output/companion';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const results=[];

// Mount the real CodeDock in an isolated, test-only document, using the same
// Vite CSS and React modules as the game. No production route or save writes.
async function reviewCompactDock(browser, results) {
 for (const [width,height] of [[800,450],[960,540]]) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.route('http://localhost:3000/__dock-review',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="stage"></div></body></html>'
   }));
   await page.goto('http://localhost:3000/__dock-review');
   await page.evaluate(async()=>{
    const refresh=await import('/@react-refresh');
    refresh.default.injectIntoGlobalHook(window);
    window.$RefreshReg$=()=>{};
    window.$RefreshSig$=()=>type=>type;
    window.__vite_plugin_react_preamble_installed__=true;
    const React=(await import('/node_modules/.vite/deps/react.js')).default;
    const client=await import('/node_modules/.vite/deps/react-dom_client.js');
    const createRoot=client.createRoot??client.default?.createRoot;
    if(typeof createRoot!=='function')throw Error('React DOM client createRoot unavailable');
    await import('/src/index.css');
    const {CodeDock}=await import('/src/components/CodeDock.tsx');
    const loops=Array.from({length:4},(_,i)=>'qa-loop-'+i).reduceRight((children,id)=>[{id,type:'LOOP',count:2,children}],[]);
    function Fixture(){
     const [program,setProgram]=React.useState([]);
     const [functionBody,setFunctionBody]=React.useState(loops);
     React.useEffect(()=>{window.dockQA={program,functionBody};},[program,functionBody]);
     return React.createElement(CodeDock,{
      objectiveLabel:'QA fixture: collect crystals and reach the flag',
      program,functionBody,parBlocks:20,loopUnlocked:true,ifUnlocked:true,
      elseUnlocked:true,functionUnlocked:true,waitUnlocked:true,
      activeBlockId:null,simulating:false,tutorialStep:null,ghostHelp:false,
      onChangeProgram:setProgram,onChangeFunctionBody:setFunctionBody,onRunProgram:()=>{}
     });
    }
    createRoot(document.getElementById('stage')).render(React.createElement(Fixture));
   });
   const dock=page.getByTestId('code-dock-panel');
   const root=page.locator('[data-drop-slot="ROOT"]');
   const palette=page.getByRole('button',{name:'MOVE',exact:true});
   await dock.waitFor();
   await page.waitForFunction(()=>!!window.dockQA);
   const bounds=await dock.boundingBox();
   const metrics=await dock.evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight}));
   if(bounds.height>height*0.55+2||metrics.scroll<=metrics.client)throw Error('Dock is not bounded and scrollable at '+width+'x'+height);
   // Scroll to palette BEFORE pointer capture; then the real drag must reveal ROOT.
   await palette.scrollIntoViewIfNeeded();
   const source=await palette.boundingBox();
   const startScroll=await dock.evaluate(el=>el.scrollTop);
   await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
   await page.mouse.down();
   await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height-4,{steps:6});
   await page.getByTestId('drag-code-ghost').waitFor();
   await page.waitForFunction(start=>{
    const el=document.querySelector('[data-testid="code-dock-panel"]');
    return el.scrollTop>start && el.scrollTop+el.clientHeight>=el.scrollHeight-2;
   },startScroll,{timeout:10000});
   const dest=await root.boundingBox();
   const x=dest.x+dest.width/2;
   const y=Math.min(dest.y+dest.height/2,bounds.y+bounds.height-6);
   await page.mouse.move(x,y,{steps:4});
   await page.mouse.up();
   await page.waitForFunction(()=>window.dockQA.program.length===1&&window.dockQA.program[0].type==='MOVE');
   await page.getByTestId('drag-code-ghost').waitFor({state:'detached'});
   const first=await page.evaluate(()=>window.dockQA.program[0].id);
   // Drag an existing block from ROOT out into the scene. No hidden/default
   // destination is allowed to silently mutate the program.
   const block=page.locator('[data-block-id="'+first+'"]');
   const blockBounds=await block.boundingBox();
   await page.mouse.move(blockBounds.x+blockBounds.width/2,blockBounds.y+blockBounds.height/2);
   await page.mouse.down();
   await page.mouse.move(width/2,10,{steps:8});
   await page.getByTestId('drag-code-ghost').waitFor();
   await page.mouse.up();
   await page.getByTestId('drag-code-ghost').waitFor({state:'detached'});
   const afterOutside=await page.evaluate(()=>window.dockQA.program.map(b=>b.id));
   if(afterOutside.length!==1||afterOutside[0]!==first)throw Error('Outside release changed ROOT');
   // Tap fallback is a distinct interaction and still appends to ROOT.
   await palette.click();
   await page.waitForFunction(()=>window.dockQA.program.length===2);
   // Explicit cancellation exercises the window pointercancel handler; this
   // is a synthetic cancel event, not a claim of physical touch testing.
   await palette.scrollIntoViewIfNeeded();
   const again=await palette.boundingBox();
   await page.mouse.move(again.x+again.width/2,again.y+again.height/2);
   await page.mouse.down();
   await page.mouse.move(width/2,10,{steps:6});
   await page.getByTestId('drag-code-ghost').waitFor();
   await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel')));
   await page.getByTestId('drag-code-ghost').waitFor({state:'detached'});
   await page.mouse.up();
   const final=await page.evaluate(()=>({program:window.dockQA.program,functionBody:window.dockQA.functionBody}));
   if(final.program.length!==2||final.program[0].id!==first||final.functionBody[0]?.id!=='qa-loop-0')throw Error('Cancellation changed program or function fixture');
   if(errors.length)throw Error(errors.join('; '));
   results.push({check:'real compact CodeDock mouse drag, edge scroll, outside release, tap, synthetic cancel',status:'PASS',width,height,metrics});
   await page.screenshot({path:dir+'/dock-'+width+'x'+height+'.png'});
  } finally {await page.close();}
 }
}

try {
 const page=await browser.newPage({viewport:{width:1024,height:768},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Test-only document, served through Playwright interception. No new production route.
 await page.route('http://localhost:3000/__companion-review',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><style>html,body,#stage{margin:0;width:100%;height:100%;overflow:hidden}</style></head><body><div id="stage"></div></body></html>'}));
 await page.goto('http://localhost:3000/__companion-review');
 await page.evaluate(async()=>{
  const { UnifiedWorldController }=await import('/src/three/worldScene.ts');
  const { getLevelById }=await import('/src/game/levels.ts');
  const { spatialStarterChassis }=await import('/src/game/energyExpedition.ts');
  const { getSpatialMissionKind }=await import('/src/game/spatialMissionPolicy.ts');
  const { CURRENT_GATES,currentSignal }=await import('/src/game/spatialCurrent.ts');
  const { createDefaultLoadout }=await import('/src/game/shopAndQuests.ts');
  const noop=()=>{};
  const world=new UnifiedWorldController(document.getElementById('stage'),{
   onBotTap:noop,onCircuitCellTap:noop,onSimProgress:noop,onSimComplete:noop,onActionMetrics:noop,onActionFinish:noop,onSlotScreenUpdate:noop,onWebglLost:lost=>{if(lost)throw Error('WebGL unavailable')}
  });
  if(!world.renderer)throw Error('No real WebGL renderer');
  const loadout={...createDefaultLoadout(),ownedIds:['classic_spark','scout_pip'],equippedDroneId:'scout_pip'};
  world.setPlayerLoadout(loadout);
  world.setGraphicsQualityMode('eco');
  // The renderer is GPU-paced and can skip many browser RAF callbacks. Count actual
  // completed controller ticks, not display callbacks, before inspecting or capturing.
  const frames=async(n=3)=>{
    let remaining=n,last=world.lastTs;const deadline=performance.now()+60000;
    while(remaining>0){
      await new Promise(requestAnimationFrame);
      if(world.lastTs!==last){last=world.lastTs;remaining--;}
      if(performance.now()>deadline)throw Error('Timed out waiting for real world frames in '+world.mode);
    }
  };
  const inspect=()=>{
    const drone=world.scene.getObjectByName('companion-drone');
    if(!drone?.visible)throw Error('Equipped drone hidden in '+world.mode);
    const delta=drone.position.distanceTo(world.rig.root.position);
    const ndc=drone.position.clone().project(world.camera);
    if(!Number.isFinite(delta)||delta>=4)throw Error('Drone too far: '+delta);
    if(!ndc.toArray().every(Number.isFinite)||Math.abs(ndc.x)>=1||Math.abs(ndc.y)>=1||Math.abs(ndc.z)>=1)throw Error('Drone outside camera: '+ndc.toArray());
    return {mode:world.mode,distance:delta,ndc:ndc.toArray()};
  };
  window.companionQA={
    async enter(levelId){
      world.setMode('TITLE');
      const level=getLevelById(levelId);
      if(!level)throw Error('Missing level '+levelId);
      const kind=getSpatialMissionKind(level);
      if(!kind)throw Error('Missing spatial mission '+levelId);
      world.setLevel(level);world.updateChassis(spatialStarterChassis(level));
      world.startPlanetAdventure(true,kind);
      await frames(3);
      const entry=inspect();
      const position=world.rig.root.position.clone();
      if(kind==='aqua'){world.interactPlanetAqua();world.changePlanetAquaHeight(1);}
      world.setPlanetMoveInput(1,0.15);
      await frames(6);
      world.setPlanetMoveInput(0,0);
      const moved=world.rig.root.position.distanceTo(position);
      if(moved<0.01)throw Error('No real movement in level '+levelId+' ('+kind+')');
      let gateSignals;
      if(kind==='current'){
       const metrics=world.planetMetrics;
       if(!metrics?.current||!world.currentScene?.group.visible)throw Error('Current scene missing');
       gateSignals=CURRENT_GATES.map((g,index)=>{
        const root=world.currentScene.group;
        const passed=metrics.current.crossed.includes(g.id);
        const expected=passed?'done':currentSignal(g,metrics.elapsedSeconds).open?'go':'wait';
        const visible=['wait','go','done'].filter(mode=>root.getObjectByName('current-'+mode+'-'+g.id)?.visible);
        const pips=root.getObjectByName('current-identity-'+g.id)?.children.length;
        if(visible.length!==1||visible[0]!==expected||pips!==index+1)throw Error('Gate signal mismatch '+g.id);
        return {id:g.id,visible:visible[0],pips};
       });
      }
      return {levelId,kind,entry,movement:inspect(),moved,gateSignals};
    },
    async action(){
      world.setMode('TITLE');
      world.updateChassis([[null,null,null],[null,null,'thrusters'],['treads',null,null]]);
      world.startActionDash(false,true);
      await frames(3);
      const entry=inspect();
      const start=world.rig.root.position.clone();
      world.jumpActionDash();
      await frames(6);
      const moved=world.rig.root.position.distanceTo(start);
      if(moved<0.01)throw Error('No real runner movement');
      return {entry,jump:inspect(),moved};
    },
    async actionWalls(){
      world.setMode('TITLE');
      world.startActionDash(true,true);
      // Test-only fixture: keep random lethal barriers well ahead of the bounded
      // wall-steering scenario, even on slow GPU frames. Leave the real renderer,
      // runner movement, steering, collision code and all other tests unchanged.
      const barriers=world.runnerEntities.filter(entity=>entity.kind==='barrier');
      if(!barriers.length)throw Error('Missing runner barrier fixture');
      const startZ=world.botTrackZ;
      barriers.forEach((entity,i)=>{
        entity.z=startZ-1000000-i*16;
        entity.group.position.z=entity.z;
      });
      await frames(3);
      const evidence=[];
      const checkLane=async(dir,surface,lane,x,y)=>{
        world.steerActionDash(dir);
        const deadline=performance.now()+60000;
        do {
          await frames(1);
          if(world.runnerMetrics.finished || world.runnerMetrics.crashed)throw Error('Runner ended during wall steering fixture');
          if(barriers.some(entity=>world.botTrackZ-entity.z<100))throw Error('Barrier fixture lost its safe separation');
          const p=world.scene.getObjectByName('companion-drone').position;
          if(Math.abs(p.x)>3.05 || p.y<0.7 || p.y>3.0)throw Error('Companion crossed tunnel clearance during transition');
          if(performance.now()>deadline)throw Error('Robot did not reach '+surface+'/'+lane);
        } while(Math.abs(world.rig.root.position.x-x)>0.4 || Math.abs(world.rig.root.position.y-y)>0.4);
        if(world.runnerMetrics.surface!==surface || world.runnerMetrics.lane!==lane)throw Error('Incorrect runner lane');
        const visible=inspect();
        const drone=world.scene.getObjectByName('companion-drone');
        if(surface==='leftWall' && drone.position.x<=world.rig.root.position.x)throw Error('Left wall shoulder not inward');
        if(surface==='rightWall' && drone.position.x>=world.rig.root.position.x)throw Error('Right wall shoulder not inward');
        evidence.push({surface,lane,robot:world.rig.root.position.toArray(),drone:drone.position.toArray(),...visible});
      };
      for(const args of [
        [-1,'floor',0,-2.2,0],[-1,'leftWall',0,-3.33,1.5],[-1,'leftWall',1,-3.33,3.2],
        [1,'leftWall',0,-3.33,1.5],[1,'floor',0,-2.2,0],[1,'floor',1,0,0],
        [1,'floor',2,2.2,0],[1,'rightWall',0,3.33,1.5],[1,'rightWall',1,3.33,3.2],
        [-1,'rightWall',0,3.33,1.5],[-1,'floor',2,2.2,0],[-1,'floor',1,0,0]
      ])await checkLane(...args);
      if(startZ-world.botTrackZ<0.01)throw Error('No real forward movement in wall fixture');
      return {barrierCount:barriers.length,forwardDistance:startZ-world.botTrackZ,lanes:evidence};
    },
    async unequip(){
      world.setPlayerLoadout({...loadout,equippedDroneId:null});await frames(3);
      if(world.scene.getObjectByName('companion-drone').visible)throw Error('Unequipped companion still visible');
      world.setPlayerLoadout(loadout);await frames(5);return inspect();
    },
    inspectAfterResize:async()=>{await frames(3);return inspect();},
    dispose:()=>world.dispose()
  };
 });
 for(const id of [13,17,18,21,22,23]){
   const evidence=await page.evaluate(id=>window.companionQA.enter(id),id);
   results.push({check:'real spatial level '+id,status:'PASS',...evidence});
   await page.screenshot({path:dir+'/level-'+id+'.png'});
   console.log(JSON.stringify(results.at(-1)));
 }
 await page.setViewportSize({width:390,height:844});
 results.push({check:'portrait camera',status:'PASS',...await page.evaluate(()=>window.companionQA.inspectAfterResize())});
 await page.screenshot({path:dir+'/portrait.png'});
 results.push({check:'action runner and jump',status:'PASS',...await page.evaluate(()=>window.companionQA.action())});
 results.push({check:'unequip and re-equip',status:'PASS',...await page.evaluate(()=>window.companionQA.unequip())});
 await page.setViewportSize({width:1024,height:768});
 results.push({check:'action runner both wall lanes and transitions',status:'PASS',...await page.evaluate(()=>window.companionQA.actionWalls())});
 await page.evaluate(()=>window.companionQA.dispose());
 await page.close();
 await reviewCompactDock(browser,results);
 if(errors.length)throw Error(errors.join('; '));
} finally {
 await writeFile(dir+'/results.json',JSON.stringify(results,null,2));
 await browser.close();
}
console.log(JSON.stringify(results,null,2));

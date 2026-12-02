import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {AdaptiveQualityMonitor} from './graphicsConfig';
test('sustained severe foreground stalls can reduce auto quality to Eco',()=>{
 const m=new AdaptiveQualityMonitor();
 assert.equal(m.recordFrame(2),null);assert.equal(m.getTier(),'ultra');
 for(let i=0;i<60;i++)m.recordFrame(.32,true);
 assert.equal(m.getTier(),'eco');
});
test('background frames and isolated long resume gaps never downgrade auto quality',()=>{
 const m=new AdaptiveQualityMonitor();
 for(let i=0;i<80;i++)m.recordFrame(.7,false);
 assert.equal(m.recordFrame(12,true),null);
 for(let i=0;i<360;i++){if(i%60===0)m.recordFrame(.6,true);else m.recordFrame(1/60,true);}
 assert.equal(m.getTier(),'ultra');
});
test('manual quality and software WebGL remain fixed under severe stalls',()=>{
 for(const initialMode of ['ultra','balanced','eco'] as const){
  const m=new AdaptiveQualityMonitor({initialMode});
  for(let i=0;i<100;i++)assert.equal(m.recordFrame(.35,true),null);
  assert.equal(m.getTier(),initialMode);
 }
 const m=new AdaptiveQualityMonitor({isSoftwareGl:true});
 for(let i=0;i<100;i++)assert.equal(m.recordFrame(.35,true),null);
 assert.equal(m.getTier(),'eco');
});
test('auto mode clears old frame history and world supplies visibility',()=>{
 const m=new AdaptiveQualityMonitor();
 for(let i=0;i<8;i++)m.recordFrame(.2);
 m.setMode('balanced');m.setMode('auto');
 for(let i=0;i<240;i++)m.recordFrame(1/60);
 assert.equal(m.getTier(),'ultra');
 const w=fs.readFileSync('src/three/worldScene.ts','utf8');
 assert.match(w,/qualityMonitor.recordFrame\(frameSec, document.visibilityState !== 'hidden'\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {selectVisorExpression,visorEyeHeight} from './visorExpression';
test('visor expression priorities select only one visible face during simultaneous cues',()=>{
 assert.equal(selectVisorExpression('scan',true,true,true),'cheer');
 assert.equal(selectVisorExpression('surprised',false,true,true),'shock');
 assert.equal(selectVisorExpression('happy',false,true,true),'think');
 assert.equal(selectVisorExpression('confused',false,true,false),'think');
 assert.equal(selectVisorExpression('sad',false,true,false),'sad');
 assert.equal(selectVisorExpression('sleepy',false,true,false),'sleepy');
 assert.equal(selectVisorExpression('happy',false,true,false),'cheer');
 assert.equal(selectVisorExpression('neutral',false,true,false),'wink');
 assert.equal(selectVisorExpression('neutral',false,false,false),'default');
});
test('visor blink is bounded, restores open eyes and respects sad/sleepy poses',()=>{
 for(const expression of ['default','wink','sad','sleepy'] as const){
  const open=visorEyeHeight(expression,0),closed=visorEyeHeight(expression,1);
  assert.ok(open>closed&&closed>=.06);
  assert.equal(visorEyeHeight(expression,NaN),open);
  assert.equal(visorEyeHeight(expression,-1),open);
  assert.equal(visorEyeHeight(expression,2),closed);
 }
 assert.ok(visorEyeHeight('sleepy',0)<visorEyeHeight('sad',0));
 assert.ok(visorEyeHeight('sad',0)<visorEyeHeight('default',0));
});
test('real visor applies one expression, blink, sad mouth and resets normal smile',()=>{
 const r=fs.readFileSync('src/three/robotRig.ts','utf8');
 assert.match(r,/selectVisorExpression\(p.mood,isCelebrating,isTouched,isInstalling\)/);
 assert.match(r,/visorEyeHeight\(expression,blinkClose\)/);
 assert.match(r,/eye.scale.y = eyeHeight/);
 assert.match(r,/vf.smileSmall.rotation.z = isSad \? 0 : Math.PI/);
 assert.match(r,/vf.smileSmall.visible = \(isDefault && !isSleepy\) \|\| isWink/);
});

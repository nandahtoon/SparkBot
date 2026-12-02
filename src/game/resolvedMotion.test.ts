import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolvedVisualSpeed} from './resolvedMotion';
test('blocked movement and tiny numerical drift do not animate locomotion',()=>{
 assert.equal(resolvedVisualSpeed(4,-2,4,-2,1/60,9),0);
 assert.equal(resolvedVisualSpeed(4,-2,4.000001,-2,1/60,9),0);
});
test('full movement and axis sliding report actual traveled speed',()=>{
 const dt=1/60,step=8*dt;
 assert.ok(Math.abs(resolvedVisualSpeed(0,0,0,-step,dt,8)-8)<1e-9);
 assert.ok(Math.abs(resolvedVisualSpeed(0,0,step/Math.SQRT2,0,dt,8)-8/Math.SQRT2)<1e-9);
});
test('visual speed is bounded and handles invalid samples',()=>{
 assert.equal(resolvedVisualSpeed(0,0,100,100,.01,8),8);
 for(const dt of [0,-1,NaN,Infinity])assert.equal(resolvedVisualSpeed(0,0,1,1,dt,8),0);
 assert.equal(resolvedVisualSpeed(0,0,NaN,1,.01,8),0);
 assert.equal(resolvedVisualSpeed(0,0,1,1,.01,Infinity),0);
 assert.equal(resolvedVisualSpeed(0,0,1,1,.01,0),0);
});
test('actual spatial controller samples after collision and gate resolution, before effects',()=>{
 const w=fs.readFileSync('src/three/worldScene.ts','utf8');
 const block=w.slice(w.indexOf('// Horizontal Movement Vector (camera looks north along -Z)'),w.indexOf('// Vertical gravity + ground landing'));
 const sample=block.indexOf('speed = resolvedVisualSpeed(previous.x,previous.z,this.planetBotX,this.planetBotZ,dt,speed)');
 assert.ok(sample>block.indexOf('resolveVillageMove(')&&sample>block.indexOf('resolveRescueMove(')&&sample>block.lastIndexOf('if(m.current){const next=currentMove'));
 assert.ok(sample<block.indexOf('this.vfx.emitPuffs(')&&sample<block.indexOf('const goalLeadX'));
 assert.match(block,/isMoving = speed > 0/);
 assert.match(block,/if \(isMoving && !airborne && !this.pathReducedMotion\)/);
 assert.match(block,/const stepX = moveX \* speed \* dt/);
});

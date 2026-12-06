import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLivingOcean,createOceanDestinationPreview,oceanTrackStyle} from '../three/livingOcean';
import {getJourneyPreview} from './journey';
import {getLevelById} from './levels';
import type {OceanZone} from './oceanPresentation';
test('ocean zones have distinct geometry, safe off-track placement and reduced-motion animation',()=>{
 const resources:{dispose:()=>void}[]=[];
 const scene=createLivingOcean(v=>{resources.push(v);return v;});
 const zones:OceanZone[]=['sampling','reef','signal','beacon'];
 assert.equal(new Set(zones.map(z=>oceanTrackStyle(z).deck)).size,4);
 for(const zone of zones){
  scene.show(zone);assert.equal(Object.values(scene.zones).filter(g=>g.visible).length,1);
  scene.animate(17,false,false);scene.animate(0,true,true);
  scene.root.updateMatrixWorld(true);
  for(const mesh of scene.zones[zone].children){const b=new THREE.Box3().setFromObject(mesh);assert.ok(b.min.x>3||b.max.x< -3);}
 }
 scene.show(undefined);assert.equal(scene.root.visible,false);resources.forEach(r=>r.dispose());
});
test('upcoming ocean destination uses real route data and stays outside current track corridor',()=>{
 for(const id of [21,22,23]){
  const level=getLevelById(id)!,next=getJourneyPreview(level)!;
  const g=createOceanDestinationPreview(next,level.track.length);g.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(g);assert.ok(b.min.x>3);
  assert.ok(g.children.length>=next.track.filter(t=>t.type!=='gap').length*2);
  const owned=new Set<{dispose:()=>void}>();g.traverse(o=>{if(o instanceof THREE.Mesh){owned.add(o.geometry);if(!Array.isArray(o.material))owned.add(o.material);}});owned.forEach(v=>v.dispose());
 }
});

test('final beacon station has distinct silhouettes, bounded mesh cost and clear route corridor',()=>{
 const owned=new Set<{dispose:()=>void}>();
 const scene=createLivingOcean(v=>{owned.add(v);return v;});
 try{
  scene.show('beacon');scene.root.updateMatrixWorld(true);
  const tower=scene.zones.beacon.getObjectByName('beacon-lighthouse')!;
  const observatory=scene.zones.beacon.getObjectByName('beacon-observatory')!;
  assert.ok(tower&&observatory);assert.equal(tower.position.z,-36);assert.equal(observatory.position.z,-39);
  const a=new THREE.Box3().setFromObject(tower),b=new THREE.Box3().setFromObject(observatory);
  assert.ok(a.min.x>3&&b.max.x< -3);
  assert.ok(a.max.y>b.max.y);assert.ok(tower.children.some(m=>m instanceof THREE.Mesh&&m.geometry instanceof THREE.ConeGeometry));
  assert.ok(observatory.children.some(m=>m instanceof THREE.Mesh&&m.geometry instanceof THREE.SphereGeometry));
  let meshes=0;scene.zones.beacon.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;assert.ok(owned.has(o.geometry));assert.ok(owned.has(o.material as THREE.Material));}});
  assert.ok(meshes<=24);assert.equal(scene.zones.beacon.children.length,4);
  scene.show('signal');assert.equal(scene.zones.beacon.visible,false);
 }finally{owned.forEach(v=>v.dispose());}
});

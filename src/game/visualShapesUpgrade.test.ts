import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createChapterLandmarks } from '../three/chapterLandmarks';
import { buildAlienPlanetWorld } from '../three/planetWorld';
import { createRescueScene } from '../three/rescueScene';
import { createSupplyScene } from '../three/supplyScene';
import { createTideSurveyScene } from '../three/tideSurveyScene';
import { createAquaScene } from '../three/aquaScene';
import { createCurrentChannelScene } from '../three/currentChannelScene';
import { startTideSurvey } from './spatialTideSurvey';
import { startAqua } from './spatialAqua';
import { startCurrent } from './spatialCurrent';
import { startSupply } from './spatialSupply';
import { BIOME_THEMES } from './biomes';

test('upgraded chapter landmarks contain multi-part assemblies across all six biomes', () => {
  const disposables: { dispose: () => void }[] = [];
  const scenery = createChapterLandmarks((item) => {
    disposables.push(item);
    return item;
  });

  try {
    for (const biomeId of Object.keys(BIOME_THEMES) as (keyof typeof BIOME_THEMES)[]) {
      const group = scenery.groups[biomeId]!;
      assert.ok(group);
      let meshCount = 0;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshCount++;
      });
      assert.ok(meshCount >= 18, `Expected >=18 meshes for ${biomeId}, got ${meshCount}`);
    }
  } finally {
    disposables.forEach((d) => d.dispose());
  }
});

test('upgraded crater bolts, cores, and spatial level scenes build multi-part game shapes cleanly', () => {
  const planet = buildAlienPlanetWorld(true);
  try {
    assert.ok(planet.bolts.length > 0);
    assert.ok(planet.bolts[0].mesh.children.length >= 2);
    assert.ok(planet.cores.length > 0);
    assert.ok(planet.cores[0].group.children.length >= 5);
  } finally {
    planet.dispose();
  }

  const rescue = createRescueScene(true);
  try {
    rescue.update('tool', 0, 0, 0, 0, 1.2, false);
    let meshes = 0;
    rescue.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    assert.ok(meshes > 50);
  } finally {
    rescue.dispose();
  }

  const supply = createSupplyScene(true);
  try {
    supply.update(startSupply(), 0, 0, 0, 0, 1.0, false);
    let meshes = 0;
    supply.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    assert.ok(meshes > 60);
  } finally {
    supply.dispose();
  }

  const tide = createTideSurveyScene();
  try {
    tide.update(startTideSurvey(), 1.0);
    let meshes = 0;
    tide.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    assert.ok(meshes >= 45);
  } finally {
    tide.dispose();
  }

  const botRoot = new THREE.Group();
  const aqua = createAquaScene(botRoot);
  try {
    aqua.update(startAqua(), 1.0);
    let meshes = 0;
    aqua.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    assert.ok(meshes >= 70);
  } finally {
    aqua.dispose();
  }

  const current = createCurrentChannelScene();
  try {
    current.update(startCurrent(), 1.0);
    let meshes = 0;
    current.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    assert.ok(meshes >= 80);
  } finally {
    current.dispose();
  }
});

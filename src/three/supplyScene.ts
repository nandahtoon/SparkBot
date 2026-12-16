import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ProceduralTextures } from './materials';
import {
  SUPPLY_DEPOT,
  SUPPLY_VILLAGES,
  VILLAGE_BRIDGES,
  VILLAGE_EXPLORATION_ROADS,
  getVillageBridgeCoords,
  getVillageRoadBridge,
  VILLAGE_CROSSROADS,
  VILLAGE_ROAD_SEGMENTS,
  VILLAGE_TREE_LOCATIONS,
  getVillageBridgeArchY,
  getVillageGroundY,
  getVillageStreamCenterX,
  type SupplyState
} from '../game/spatialSupply';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface SupplyVillageScene {
  group: THREE.Group;
  applyTextures: (tex: ProceduralTextures) => void;
  update: (
    state: SupplyState,
    botX: number,
    botY: number,
    botZ: number,
    botYaw: number,
    timeSec?: number,
    reducedMotion?: boolean
  ) => void;
  dispose: () => void;
}

export function createSupplyScene(
  isSoftwareGl = false,
  tex?: ProceduralTextures
): SupplyVillageScene {
  const group = new THREE.Group();
  group.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const mat = (
    color: number,
    roughness = 0.78,
    metalness = 0.06,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        ...extra
      })
    );

  // Palette for Warm Sunlit Valley Village
  const meadowMat = mat(0xffffff, 0.92, 0.02, {
    vertexColors: true,
    map: tex?.villageGrass ?? null
  });
  const hillMat = mat(0x529b4d, 0.92, 0.02);
  const mountainMat = mat(0x7ca6b8, 0.95, 0.01);
  const roadStoneMat = mat(0xd1d5db, 0.84, 0.04, {
    map: tex?.villageCobble ?? null,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const roadCurbMat = mat(0xe7e5e4, 0.78, 0.05);
  const roadStripeMat = mat(0xfef3c7, 0.72, 0.04, {
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const stonePlinthMat = mat(0xd6dce5, 0.82, 0.06);
  const bridgeStoneMat = mat(0xb8c0cc, 0.8, 0.06, {
    map: tex?.villageCobble ?? null
  });
  const stuccoWhiteMat = mat(0xfbfbfa, 0.74, 0.03);
  const brickWarmMat = mat(0xc25928, 0.82, 0.05);
  const timberMat = mat(0x854d0e, 0.82, 0.04);
  const darkWoodMat = mat(0x451a03, 0.86, 0.05);
  const steelMat = mat(0x475569, 0.34, 0.78);
  const ironMat = mat(0x1e293b, 0.42, 0.65);
  const clinicBlueMat = mat(0x0284c7, 0.46, 0.14);
  const clinicTrimMat = mat(0x38bdf8, 0.32, 0.18, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.3
  });
  const workshopAmberMat = mat(0xd97706, 0.44, 0.28);
  const workshopGoldMat = mat(0xfbbf24, 0.28, 0.45, {
    emissive: 0xb45309,
    emissiveIntensity: 0.25
  });
  const greenDoneMat = mat(0x34d399, 0.25, 0.2, {
    emissive: 0x10b981,
    emissiveIntensity: 1.0
  });
  const windowWarmMat = mat(0xfef08a, 0.22, 0.1, {
    emissive: 0xfde047,
    emissiveIntensity: 0.65
  });
  const lanternGlowMat = mat(0xfef3c7, 0.2, 0.05, {
    emissive: 0xfbbf24,
    emissiveIntensity: 1.15
  });
  const trunkMat = mat(0x6b4423, 0.9, 0.02);
  const leafLightMat = mat(0x4ade80, 0.82, 0.02);
  const leafRichMat = mat(0x22c55e, 0.84, 0.02);
  const boulderMat = mat(0x94a3b8, 0.88, 0.04);
  const blossomMat = mat(0xffffff, 0.75, 0.02);
  const cloudMat = mat(0xffffff, 0.95, 0.0, {
    emissive: 0xf0f9ff,
    emissiveIntensity: 0.22
  });

  let waterTex = tex?.villageWater ? tex.villageWater.clone() : null;
  if (waterTex) {
    waterTex.needsUpdate = true;
    track(waterTex);
  }
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      map: waterTex,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84
    })
  );

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    castShadow = false
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    parent.add(mesh);
    return mesh;
  };

  // 1. Sculpted Sunlit Valley Meadow Terrain (vertex-colored continuous heightfield)
  const terrainGeo = track(new THREE.PlaneGeometry(88, 88, 68, 68));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const colGrass = new THREE.Color(0x66b35c);
  const colLush = new THREE.Color(0x529b4d);
  const colSun = new THREE.Color(0x88cc62);
  const colBank = new THREE.Color(0xb8b288);
  const colBed = new THREE.Color(0x6d7d7c);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i) - 10;
    posAttr.setZ(i, vz);

    // Terrain mesh dips inside the stream even beneath the bridge so the water flows underneath!
    const streamX = getVillageStreamCenterX(vz);
    const streamDist = Math.abs(vx - streamX);
    let vy = getVillageGroundY(vx, vz);
    const onBridge = VILLAGE_BRIDGES.some(bridge => {
      const { u, v } = getVillageBridgeCoords(vx, vz, bridge);
      return Math.abs(u) <= bridge.halfSpan && Math.abs(v) <= bridge.halfWidth;
    });
    if (onBridge) {
      vy = -0.58 * Math.max(0, 1 - streamDist / 2.2);
    }
    posAttr.setY(i, vy);

    if (vy < -0.22) {
      tmpCol.copy(colBed).lerp(colBank, Math.min(1, (vy + 0.58) / 0.36));
    } else if (vy < -0.02) {
      tmpCol.copy(colBank).lerp(colGrass, Math.min(1, (vy + 0.22) / 0.2));
    } else if (vy > 0.35) {
      tmpCol.copy(colLush).lerp(colSun, Math.min(1, vy / 2.2));
    } else {
      const wave = Math.sin(vx * 0.22) * Math.cos(vz * 0.22) * 0.5 + 0.5;
      tmpCol.copy(colLush).lerp(colGrass, wave);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const valleyFloor = new THREE.Mesh(terrainGeo, meadowMat);
  valleyFloor.receiveShadow = !isSoftwareGl;
  group.add(valleyFloor);

  // Winding Shimmering Valley Stream Ribbon (flowing beneath the stone bridge)
  const streamGeo = track(new THREE.PlaneGeometry(2.6, 52, 8, 48));
  streamGeo.rotateX(-Math.PI / 2);
  const sAttr = streamGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sAttr.count; i++) {
    const sx = sAttr.getX(i);
    const sz = sAttr.getZ(i) - 10;
    sAttr.setX(i, getVillageStreamCenterX(sz) + sx);
    sAttr.setZ(i, sz);
    sAttr.setY(i, -0.23);
  }
  streamGeo.computeVertexNormals();
  const streamMesh = new THREE.Mesh(streamGeo, waterMat);
  streamMesh.receiveShadow = !isSoftwareGl;
  group.add(streamMesh);

  // Mossy Riverbank Stones framing the winding brook (outside road approaches)
  const bankStoneGeo = track(new THREE.DodecahedronGeometry(0.42, 0));
  const bankRocks: Array<[number, number, number]> = [];
  for (let z = -22; z <= 8; z += 2.3) {
    if (VILLAGE_BRIDGES.some(bridge => Math.abs(z - bridge.centerZ) < 2.2)) continue;
    const cx = getVillageStreamCenterX(z);
    for (const side of [-1, 1]) {
      const rx = cx + side * (1.28 + ((Math.abs(Math.round(z)) % 3) * 0.18));
      const ry = getVillageGroundY(rx, z) + 0.08;
      const sc = 0.65 + (Math.abs(Math.round(z * 2)) % 4) * 0.22;
      bankRocks.push([rx, ry, z + side * 0.4 + sc * 0.001]);
    }
  }
  const bankRockInst = new THREE.InstancedMesh(bankStoneGeo, boulderMat, bankRocks.length);
  bankRocks.forEach(([rx, ry, rz], idx) => {
    _dummy.position.set(rx, ry, rz);
    _dummy.scale.set(1.15, 0.68, 1.0);
    _dummy.rotation.set(idx * 0.3, idx * 0.9, 0);
    _dummy.updateMatrix();
    bankRockInst.setMatrixAt(idx, _dummy.matrix);
  });
  bankRockInst.instanceMatrix.needsUpdate = true;
  group.add(bankRockInst);

  // Rolling Distant Valley Hills + Layered Far Blue Ridge Mountains (open South sightline)
  const hillGeo = track(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const hillCoords: Array<[number, number, number, number, number]> = [];
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const hx = Math.cos(angle) * 33;
    const hz = -13 + Math.sin(angle) * 34;
    if (hz > 7.5 && Math.abs(hx) < 21) continue;
    const rx = 6.5 + (i % 4) * 1.9;
    const ry = 3.0 + (i % 3) * 1.45;
    const rz = 5.8 + ((i + 1) % 3) * 1.7;
    hillCoords.push([hx, hz, rx, ry, rz]);
  }
  const hillInst = new THREE.InstancedMesh(hillGeo, hillMat, hillCoords.length);
  hillCoords.forEach(([hx, hz, rx, ry, rz], idx) => {
    _dummy.position.set(hx, -0.1, hz);
    _dummy.scale.set(rx, ry, rz);
    _dummy.rotation.set(0, idx * 0.65, 0);
    _dummy.updateMatrix();
    hillInst.setMatrixAt(idx, _dummy.matrix);
    _color.setHex(idx % 2 === 0 ? 0x4b8f47 : 0x5aa653);
    hillInst.setColorAt(idx, _color);
  });
  hillInst.instanceMatrix.needsUpdate = true;
  if (hillInst.instanceColor) hillInst.instanceColor.needsUpdate = true;
  hillInst.frustumCulled = false;
  group.add(hillInst);

  // Distant Pale-Blue Sunlit Mountain Peaks along Northern Valley Skyline
  const peakGeo = track(new THREE.ConeGeometry(1, 1, 6));
  const peakCount = 11;
  const peakInst = new THREE.InstancedMesh(peakGeo, mountainMat, peakCount);
  for (let i = 0; i < peakCount; i++) {
    const px = -46 + i * 9.2;
    const pz = -54 - (i % 3) * 7;
    const h = 11 + (i % 4) * 3.8;
    _dummy.position.set(px, h * 0.42 - 1, pz);
    _dummy.scale.set(9.5 + (i % 2) * 3, h, 8.5);
    _dummy.rotation.set(0, i * 0.5, 0);
    _dummy.updateMatrix();
    peakInst.setMatrixAt(i, _dummy.matrix);
  }
  peakInst.instanceMatrix.needsUpdate = true;
  peakInst.frustumCulled = false;
  group.add(peakInst);

  // Drifting Fluffy 3D Daytime Cloud Clusters
  const cloudGroups: Array<{ mesh: THREE.Group; baseX: number; speed: number; span: number }> = [];
  const cloudGeo = track(new THREE.SphereGeometry(1, 12, 10));
  [
    [-22, 14.5, -28, 1.3],
    [-4, 16.0, -34, 1.55],
    [18, 14.0, -26, 1.2],
    [6, 15.2, -44, 1.7]
  ].forEach(([cx, cy, cz, sc], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    [
      [0, 0.25, 0, 1.5, 0.85, 1.05],
      [-1.15, -0.05, 0.15, 1.05, 0.65, 0.9],
      [1.15, -0.08, -0.1, 1.12, 0.68, 0.92],
      [0.35, 0.45, 0.25, 0.9, 0.62, 0.85]
    ].forEach(([px, py, pz, sx, sy, sz]) => {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      cg.add(puff);
    });
    group.add(cg);
    cloudGroups.push({ mesh: cg, baseX: cx, speed: 0.28 + idx * 0.06, span: 68 });
  });

  // Wooden Valley Perimeter Fence Posts (open South entrance)
  const postGeo = track(new THREE.BoxGeometry(0.24, 0.95, 0.24));
  const railGeo = track(new THREE.BoxGeometry(3.2, 0.12, 0.1));
  const fenceGroup = new THREE.Group();
  const addFenceSpan = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.round(len / 3.2));
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const py = getVillageGroundY(px, pz);
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(px, py + 0.47, pz);
      fenceGroup.add(post);
      if (i < steps) {
        const nx = x1 + dx * ((i + 0.5) / steps);
        const nz = z1 + dz * ((i + 0.5) / steps);
        const ny = getVillageGroundY(nx, nz);
        const segLen = len / steps;
        for (const ry of [0.36, 0.72]) {
          const rail = new THREE.Mesh(railGeo, darkWoodMat);
          rail.scale.x = segLen / 3.2;
          rail.position.set(nx, ny + ry, nz);
          rail.rotation.y = yaw + Math.PI / 2;
          fenceGroup.add(rail);
        }
      }
    }
  };
  addFenceSpan(-18.5, 4.5, -18.5, -18.5);
  addFenceSpan(-18.5, -18.5, 16.5, -18.5);
  addFenceSpan(16.5, -18.5, 16.5, 4.5);
  group.add(fenceGroup);

  // 2. Textured Cobblestone Road Network + Arched Stone Bridge + Plazas
  for (const seg of [...VILLAGE_ROAD_SEGMENTS, ...VILLAGE_EXPLORATION_ROADS]) {
    const bridge = getVillageRoadBridge(seg.id);
    if (bridge) {
      // Split road into approach segments flanking the arched stone bridge
      const fullDx = seg.toX - seg.fromX;
      const fullDz = seg.toZ - seg.fromZ;
      const fullLen = Math.hypot(fullDx, fullDz);
      const ux = fullDx / fullLen;
      const uz = fullDz / fullLen;
      const yaw = Math.atan2(fullDx, fullDz);
      const center = (bridge.centerX - seg.fromX) * ux + (bridge.centerZ - seg.fromZ) * uz;
      const bridgeStart = center - bridge.halfSpan;
      const bridgeEnd = center + bridge.halfSpan;
      for (const [s0, s1] of [
        [0, bridgeStart + 0.15],
        [bridgeEnd - 0.15, fullLen]
      ]) {
        const len = Math.max(0.4, s1 - s0);
        const mid = (s0 + s1) * 0.5;
        const cx = seg.fromX + ux * mid;
        const cz = seg.fromZ + uz * mid;
        const roadContainer = new THREE.Group();
        roadContainer.position.set(cx, 0, cz);
        roadContainer.rotation.y = yaw;
        addBox(roadContainer, seg.width + 0.42, 0.04, len + 0.4, roadCurbMat, 0, 0.018, 0);
        addBox(roadContainer, seg.width, 0.036, len + 0.3, roadStoneMat, 0, 0.034, 0);
        addBox(roadContainer, 0.16, 0.014, Math.min(0.85, len * 0.5), roadStripeMat, 0, 0.052, 0);
        group.add(roadContainer);
      }
      continue;
    }

    const dx = seg.toX - seg.fromX;
    const dz = seg.toZ - seg.fromZ;
    const len = Math.hypot(dx, dz);
    const cx = (seg.fromX + seg.toX) * 0.5;
    const cz = (seg.fromZ + seg.toZ) * 0.5;
    const yaw = Math.atan2(dx, dz);

    const roadContainer = new THREE.Group();
    roadContainer.position.set(cx, 0, cz);
    roadContainer.rotation.y = yaw;

    const curb = addBox(roadContainer, seg.width + 0.42, 0.036, len + 0.8, roadCurbMat, 0, 0.018, 0);
    curb.castShadow = false;
    const surface = addBox(roadContainer, seg.width, 0.032, len + 0.6, roadStoneMat, 0, 0.032, 0);
    surface.castShadow = false;

    const dashCount = Math.max(2, Math.floor(len / 1.9));
    for (let i = 0; i < dashCount; i++) {
      const t = (i + 0.5) / dashCount - 0.5;
      addBox(roadContainer, 0.16, 0.014, 0.85, roadStripeMat, 0, 0.05, t * (len - 1.2));
    }
    group.add(roadContainer);
  }

  for (const bridge of VILLAGE_BRIDGES) {
    // Render both crossings from the same geometry definitions used by collision.
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = bridge === VILLAGE_BRIDGES[0] ? 'Workshop Stone Bridge' : 'Garden Crossing';
    bridgeGroup.position.set(bridge.centerX, 0, bridge.centerZ);
    bridgeGroup.rotation.y = Math.atan2(bridge.dirX, bridge.dirZ);
  
    const bridgeSlices = 14;
    const sliceLen = (bridge.halfSpan * 2) / bridgeSlices;
    for (let i = 0; i < bridgeSlices; i++) {
      const u0 = -bridge.halfSpan + i * sliceLen;
      const u1 = u0 + sliceLen;
      const uMid = (u0 + u1) * 0.5;
      const y0 = getVillageBridgeArchY(u0, bridge);
      const y1 = getVillageBridgeArchY(u1, bridge);
      const yMid = getVillageBridgeArchY(uMid, bridge);
      const pitch = Math.atan2(y1 - y0, sliceLen);
      const segSlopeLen = Math.hypot(sliceLen, y1 - y0) + 0.04;
  
      const plank = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridge.halfWidth * 2 + 0.1, 0.24, segSlopeLen)),
        bridgeStoneMat
      );
      plank.position.set(0, yMid - 0.1, uMid);
      plank.rotation.x = -pitch;
      plank.receiveShadow = !isSoftwareGl;
      plank.castShadow = !isSoftwareGl;
      bridgeGroup.add(plank);
  
      // Side stone parapets flanking the bridge roadway
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.28, 0.46, segSlopeLen)),
          roadCurbMat
        );
        wall.position.set(side * (bridge.halfWidth + 0.04), yMid + 0.18, uMid);
        wall.rotation.x = -pitch;
        wall.castShadow = !isSoftwareGl;
        bridgeGroup.add(wall);
      }
    }
    // Stone Bridge Corner Bollards + Warm Bridge Lanterns
    for (const endU of [-bridge.halfSpan + 0.15, bridge.halfSpan - 0.15]) {
      for (const side of [-1, 1]) {
        const bx = side * (bridge.halfWidth + 0.05);
        addBox(bridgeGroup, 0.42, 0.72, 0.42, stonePlinthMat, bx, 0.36, endU, true);
        const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), lanternGlowMat);
        cap.position.set(bx, 0.82, endU);
        bridgeGroup.add(cap);
      }
    }
    group.add(bridgeGroup);
  }

  // Round Plazas at Depot, Crossroads, West Clinic, and East Workshop
  const addPlazaPad = (x: number, z: number, radius: number) => {
    const curb = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius + 0.24, radius + 0.3, 0.04, 28)),
      roadCurbMat
    );
    curb.position.set(x, 0.02, z);
    const pad = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius, radius + 0.04, 0.042, 28)),
      roadStoneMat
    );
    pad.position.set(x, 0.032, z);
    pad.receiveShadow = !isSoftwareGl;
    group.add(curb, pad);
  };
  addPlazaPad(SUPPLY_DEPOT.x, SUPPLY_DEPOT.z, 3.25);
  addPlazaPad(VILLAGE_CROSSROADS.x, VILLAGE_CROSSROADS.z, 2.35);
  addPlazaPad(SUPPLY_VILLAGES.medicine.x, SUPPLY_VILLAGES.medicine.z, 2.85);
  addPlazaPad(SUPPLY_VILLAGES.tools.x, SUPPLY_VILLAGES.tools.z, 2.85);

  // Interactive Destination Ground Rings
  const makeTargetRing = (site: { x: number; z: number }, hex: number) => {
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.88
      })
    );
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.65, 0.09, 8, 36)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(site.x, 0.085, site.z);
    group.add(ring);
    return { ring, mat: ringMat };
  };

  const depotRing = makeTargetRing(SUPPLY_DEPOT, 0xfbbf24);
  const clinicRing = makeTargetRing(SUPPLY_VILLAGES.medicine, 0x38bdf8);
  const workshopRing = makeTargetRing(SUPPLY_VILLAGES.tools, 0xfbbf24);

  // Subtle Ground Waypoint Chevrons guiding kids from Depot -> Crossroads -> Active Village
  const chevronMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72
    })
  );
  const chevronGeo = track(new THREE.ConeGeometry(0.24, 0.42, 3));
  chevronGeo.rotateX(Math.PI / 2);
  const makeChevronTrack = (pts: Array<[number, number, number]>) =>
    pts.map(([cx, cz, yaw]) => {
      const m = new THREE.Mesh(chevronGeo, chevronMat);
      m.position.set(cx, getVillageGroundY(cx, cz) + 0.09, cz);
      m.rotation.y = yaw;
      m.scale.set(1.0, 0.25, 1.0);
      group.add(m);
      return m;
    });
  const clinicGuideChevrons = makeChevronTrack([
    [-3.2, -5.9, Math.PI / 2],
    [-6.8, -5.6, Math.PI / 2],
    [-10.4, -5.3, Math.PI / 2]
  ]);
  const workshopGuideChevrons = makeChevronTrack([
    [2.1, -6.68, -Math.PI / 2 - 0.22],
    [3.95, -7.09, -Math.PI / 2 - 0.22],
    [5.85, -7.52, -Math.PI / 2 - 0.22]
  ]);

  // 3. Crossroads Wooden Signpost (at x: 2.35, z: -4.15, outside roadway)
  const signpost = new THREE.Group();
  signpost.position.set(2.35, 0, -4.15);
  addBox(signpost, 0.58, 0.18, 0.58, stonePlinthMat, 0, 0.09, 0, true);
  addBox(signpost, 0.18, 2.25, 0.18, timberMat, 0, 1.16, 0, true);
  addBox(signpost, 0.28, 0.1, 0.28, darkWoodMat, 0, 2.3, 0, true);
  const westArrow = new THREE.Group();
  westArrow.position.set(-0.35, 1.9, 0);
  addBox(westArrow, 1.1, 0.34, 0.1, clinicBlueMat, 0, 0, 0, true);
  addBox(westArrow, 0.26, 0.09, 0.13, stuccoWhiteMat, -0.18, 0, 0);
  addBox(westArrow, 0.09, 0.24, 0.13, stuccoWhiteMat, -0.18, 0, 0);
  signpost.add(westArrow);

  const eastArrow = new THREE.Group();
  eastArrow.position.set(0.35, 1.44, 0);
  addBox(eastArrow, 1.1, 0.34, 0.1, workshopAmberMat, 0, 0, 0, true);
  addBox(eastArrow, 0.32, 0.1, 0.13, workshopGoldMat, 0.16, 0, 0);
  addBox(eastArrow, 0.12, 0.22, 0.13, workshopGoldMat, 0.3, 0, 0);
  signpost.add(eastArrow);
  group.add(signpost);

  // 4. Multi-Part Supply Depot Pavilion (shed behind pickup ring at x: 0, z: 5.85)
  const depotGroup = new THREE.Group();
  depotGroup.position.set(0, 0, 5.85);
  addBox(depotGroup, 4.35, 0.2, 1.8, stonePlinthMat, 0, 0.1, 0, true);
  for (const px of [-1.85, 1.85]) {
    for (const pz of [-0.65, 0.65]) {
      addBox(depotGroup, 0.22, 2.3, 0.22, timberMat, px, 1.24, pz, true);
      addBox(depotGroup, 0.32, 0.16, 0.32, stonePlinthMat, px, 0.24, pz, true);
    }
  }
  addBox(depotGroup, 3.85, 2.0, 0.2, timberMat, 0, 1.18, 0.68, true);
  addBox(depotGroup, 3.75, 0.72, 0.52, darkWoodMat, 0, 0.54, 0.15, true);
  const depotRoofL = new THREE.Mesh(track(new RoundedBoxGeometry(2.4, 0.16, 2.15, 2, 0.04)), workshopAmberMat);
  depotRoofL.position.set(-1.1, 2.52, 0);
  depotRoofL.rotation.z = 0.22;
  depotRoofL.castShadow = !isSoftwareGl;
  const depotRoofR = new THREE.Mesh(track(new RoundedBoxGeometry(2.4, 0.16, 2.15, 2, 0.04)), workshopAmberMat);
  depotRoofR.position.set(1.1, 2.52, 0);
  depotRoofR.rotation.z = -0.22;
  depotRoofR.castShadow = !isSoftwareGl;
  depotGroup.add(depotRoofL, depotRoofR);
  addBox(depotGroup, 0.22, 0.18, 2.2, darkWoodMat, 0, 2.75, 0);
  addBox(depotGroup, 1.5, 0.4, 0.12, workshopGoldMat, 0, 2.26, -0.78);
  group.add(depotGroup);

  // Interactive Cargo Crates sitting on the Depot Plinth edge
  const addCrateFrame = (crate: THREE.Group, trimMat: THREE.Material) => {
    for (const cx of [-0.34, 0.34]) {
      addBox(crate, 0.1, 0.66, 0.76, trimMat, cx, 0, 0);
    }
    addBox(crate, 0.34, 0.12, 0.12, trimMat, 0, 0.42, 0);
  };

  const medCrate = new THREE.Group();
  medCrate.position.set(SUPPLY_DEPOT.x - 1.05, 0.34, SUPPLY_DEPOT.z + 1.35);
  const medHull = new THREE.Mesh(track(new RoundedBoxGeometry(0.72, 0.62, 0.72, 2, 0.06)), stuccoWhiteMat);
  medHull.castShadow = !isSoftwareGl;
  medCrate.add(medHull);
  addBox(medCrate, 0.78, 0.12, 0.78, clinicBlueMat, 0, 0.32, 0);
  addCrateFrame(medCrate, steelMat);
  addBox(medCrate, 0.34, 0.1, 0.08, clinicBlueMat, 0, 0, -0.38);
  addBox(medCrate, 0.1, 0.34, 0.08, clinicBlueMat, 0, 0, -0.38);
  group.add(medCrate);

  const toolsCrate = new THREE.Group();
  toolsCrate.position.set(SUPPLY_DEPOT.x + 1.05, 0.34, SUPPLY_DEPOT.z + 1.35);
  const toolsHull = new THREE.Mesh(track(new RoundedBoxGeometry(0.72, 0.62, 0.72, 2, 0.06)), workshopAmberMat);
  toolsHull.castShadow = !isSoftwareGl;
  toolsCrate.add(toolsHull);
  addBox(toolsCrate, 0.78, 0.12, 0.78, steelMat, 0, 0.32, 0);
  addCrateFrame(toolsCrate, steelMat);
  addBox(toolsCrate, 0.36, 0.11, 0.08, workshopGoldMat, 0, 0, -0.38);
  group.add(toolsCrate);

  // 5. Multi-Part West Clinic Building (centered at x: -14, z: -7.65)
  const clinicGroup = new THREE.Group();
  clinicGroup.position.set(SUPPLY_VILLAGES.medicine.x, 0, -7.65);
  addBox(clinicGroup, 4.2, 0.2, 3.0, stonePlinthMat, 0, 0.1, 0, true);
  addBox(clinicGroup, 3.65, 2.15, 2.4, stuccoWhiteMat, 0, 1.24, 0, true);
  // Decorative timber corner beams
  for (const cx of [-1.8, 1.8]) {
    for (const cz of [-1.18, 1.18]) {
      addBox(clinicGroup, 0.14, 2.15, 0.14, timberMat, cx, 1.24, cz, true);
    }
  }
  const clinicRoofL = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.3, 0.18, 2.95, 2, 0.05)),
    clinicBlueMat
  );
  clinicRoofL.position.set(-1.04, 2.66, 0);
  clinicRoofL.rotation.z = 0.38;
  clinicRoofL.castShadow = !isSoftwareGl;
  const clinicRoofR = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.3, 0.18, 2.95, 2, 0.05)),
    clinicBlueMat
  );
  clinicRoofR.position.set(1.04, 2.66, 0);
  clinicRoofR.rotation.z = -0.38;
  clinicRoofR.castShadow = !isSoftwareGl;
  clinicGroup.add(clinicRoofL, clinicRoofR);
  addBox(clinicGroup, 0.2, 0.18, 3.0, stuccoWhiteMat, 0, 3.04, 0);
  addBox(clinicGroup, 1.55, 0.14, 0.78, clinicTrimMat, 0, 1.72, 1.48, true);
  addBox(clinicGroup, 0.85, 1.28, 0.12, darkWoodMat, 0, 0.82, 1.21);
  addBox(clinicGroup, 0.56, 0.56, 0.08, windowWarmMat, -1.12, 1.25, 1.22);
  addBox(clinicGroup, 0.56, 0.56, 0.08, windowWarmMat, 1.12, 1.25, 1.22);
  const clinicPorchLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), lanternGlowMat);
  clinicPorchLamp.position.set(0, 1.58, 1.68);
  clinicGroup.add(clinicPorchLamp);
  for (const px of [-1.15, 1.15]) {
    addBox(clinicGroup, 0.62, 0.28, 0.38, timberMat, px, 0.32, 1.38, true);
    addBox(clinicGroup, 0.52, 0.16, 0.28, leafRichMat, px, 0.52, 1.38);
  }
  addBox(clinicGroup, 0.72, 0.22, 0.14, clinicTrimMat, 0, 2.18, 1.28);
  addBox(clinicGroup, 0.22, 0.72, 0.14, clinicTrimMat, 0, 2.18, 1.28);
  const clinicBeacon = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.34, 0)),
    clinicTrimMat
  );
  clinicBeacon.position.set(0, 3.55, 0);
  clinicGroup.add(clinicBeacon);
  group.add(clinicGroup);

  // 6. Multi-Part East Workshop Building (centered at x: 8, z: -10.65)
  const workshopGroup = new THREE.Group();
  workshopGroup.position.set(SUPPLY_VILLAGES.tools.x, 0, -10.65);
  addBox(workshopGroup, 4.45, 0.2, 2.95, stonePlinthMat, 0, 0.1, 0, true);
  addBox(workshopGroup, 4.0, 2.25, 2.45, brickWarmMat, 0, 1.28, 0, true);
  const shopRoofL = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.5, 0.18, 2.98, 2, 0.05)),
    workshopAmberMat
  );
  shopRoofL.position.set(-1.14, 2.75, 0);
  shopRoofL.rotation.z = 0.35;
  shopRoofL.castShadow = !isSoftwareGl;
  const shopRoofR = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.5, 0.18, 2.98, 2, 0.05)),
    workshopAmberMat
  );
  shopRoofR.position.set(1.14, 2.75, 0);
  shopRoofR.rotation.z = -0.35;
  shopRoofR.castShadow = !isSoftwareGl;
  workshopGroup.add(shopRoofL, shopRoofR);
  addBox(workshopGroup, 0.22, 0.18, 3.04, darkWoodMat, 0, 3.12, 0);
  addBox(workshopGroup, 0.52, 1.05, 0.52, stonePlinthMat, -1.25, 3.2, -0.55, true);
  addBox(workshopGroup, 1.8, 0.16, 0.72, workshopGoldMat, 0, 1.82, 1.5, true);
  addBox(workshopGroup, 1.35, 1.42, 0.12, ironMat, 0, 0.88, 1.24);
  addBox(workshopGroup, 0.54, 0.54, 0.08, windowWarmMat, -1.3, 1.32, 1.24);
  addBox(workshopGroup, 0.85, 0.52, 0.45, darkWoodMat, 1.38, 0.44, 1.45, true);
  const gearProp = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.28, 0.075, 8, 16)),
    steelMat
  );
  gearProp.position.set(1.42, 0.86, 1.45);
  workshopGroup.add(gearProp);
  addBox(workshopGroup, 0.78, 0.2, 0.14, workshopGoldMat, 0, 2.25, 1.28);
  addBox(workshopGroup, 0.24, 0.45, 0.14, steelMat, -0.32, 2.25, 1.3);
  const workshopBeacon = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.34, 0)),
    workshopGoldMat
  );
  workshopBeacon.position.set(0, 3.65, 0);
  workshopGroup.add(workshopBeacon);

  // Subtle Rising Chimney Smoke Puffs above East Workshop
  const smokePuffs: THREE.Mesh[] = [];
  const smokeGeo = track(new THREE.SphereGeometry(0.22, 8, 6));
  const smokeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.42
    })
  );
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.position.set(-1.25, 3.85 + i * 0.42, -0.55);
    workshopGroup.add(puff);
    smokePuffs.push(puff);
  }
  group.add(workshopGroup);

  // 6b. Charming Valley Windmill overlooking the northern meadow ridge
  const valleyWindmill = new THREE.Group();
  const millX = -7.2;
  const millZ = -18.8;
  valleyWindmill.position.set(millX, getVillageGroundY(millX, millZ), millZ);
  const millBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.35, 3.6, 10)), stuccoWhiteMat);
  millBody.position.y = 1.8;
  millBody.castShadow = !isSoftwareGl;
  const millCap = new THREE.Mesh(track(new THREE.ConeGeometry(1.15, 1.1, 10)), brickWarmMat);
  millCap.position.y = 4.1;
  millCap.castShadow = !isSoftwareGl;
  const millHub = new THREE.Group();
  millHub.position.set(0, 3.25, 1.08);
  for (let b = 0; b < 4; b++) {
    const sailArm = new THREE.Group();
    sailArm.rotation.z = (b * Math.PI) / 2;
    addBox(sailArm, 0.14, 2.1, 0.08, darkWoodMat, 0, 1.05, 0);
    addBox(sailArm, 0.48, 1.55, 0.04, stuccoWhiteMat, 0.22, 1.25, 0.03);
    millHub.add(sailArm);
  }
  valleyWindmill.add(millBody, millCap, millHub);
  group.add(valleyWindmill);

  // 7. Village Streetlamps along Roads & Plazas
  const lampLocations: Array<[number, number]> = [
    [-2.1, 1.4],
    [2.1, 1.4],
    [-2.1, -3.4],
    [2.1, -8.3],
    [-6.6, -7.2],
    [-11.2, -3.4],
    [4.4, -5.2],
    [10.8, -6.2]
  ];
  const lampBaseGeo = track(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 10));
  const lampPoleGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 8));
  const lampCapGeo = track(new THREE.ConeGeometry(0.26, 0.22, 8));
  const lampGlassGeo = track(new THREE.SphereGeometry(0.16, 10, 8));
  for (const [lx, lz] of lampLocations) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, getVillageGroundY(lx, lz), lz);
    const base = new THREE.Mesh(lampBaseGeo, ironMat);
    base.position.y = 0.14;
    const pole = new THREE.Mesh(lampPoleGeo, ironMat);
    pole.position.y = 1.42;
    pole.castShadow = !isSoftwareGl;
    const arm = addBox(lamp, 0.36, 0.06, 0.06, ironMat, 0.14, 2.54, 0);
    arm.castShadow = false;
    const bulb = new THREE.Mesh(lampGlassGeo, lanternGlowMat);
    bulb.position.set(0.28, 2.4, 0);
    const cap = new THREE.Mesh(lampCapGeo, ironMat);
    cap.position.set(0.28, 2.6, 0);
    lamp.add(base, pole, bulb, cap);
    group.add(lamp);
  }

  // 8. Stylized Multi-Part Valley Trees framing Meadow & Villages (single-source VILLAGE_TREE_LOCATIONS)
  const treeLocations = VILLAGE_TREE_LOCATIONS;
  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.3, 1.35, 8));
  const crownLowGeo = track(new THREE.DodecahedronGeometry(0.95, 1));
  const crownHighGeo = track(new THREE.DodecahedronGeometry(0.72, 1));
  const animatedTrees: Array<{ crown: THREE.Group; phase: number }> = [];
  for (let i = 0; i < treeLocations.length; i++) {
    const [tx, tz, sc] = treeLocations[i];
    const tree = new THREE.Group();
    tree.position.set(tx, getVillageGroundY(tx, tz), tz);
    tree.scale.setScalar(sc);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.67;
    trunk.castShadow = !isSoftwareGl;
    const crownPivot = new THREE.Group();
    crownPivot.position.y = 1.2;
    const crownLow = new THREE.Mesh(crownLowGeo, leafRichMat);
    crownLow.position.set(0, 0.45, 0);
    crownLow.scale.set(1.08, 0.88, 1.08);
    crownLow.castShadow = !isSoftwareGl;
    const crownHigh = new THREE.Mesh(crownHighGeo, leafLightMat);
    crownHigh.position.set(0.12, 1.18, -0.06);
    crownPivot.add(crownLow, crownHigh);
    tree.add(trunk, crownPivot);
    group.add(tree);
    animatedTrees.push({ crown: crownPivot, phase: i * 0.85 });
  }

  // Wildflower Tufts near Meadow Borders & Plazas
  const flowerGeo = track(new THREE.OctahedronGeometry(0.12, 0));
  const flowerCoords: Array<[number, number]> = [
    [-3.8, 1.6], [3.6, 1.9], [-4.4, -3.1], [-8.8, -8.4], [-11.8, -8.8],
    [1.6, -1.8], [6.5, -4.4], [11.2, -3.5], [11.6, -9.8], [-15.8, -1.8]
  ];
  const flowerInst = new THREE.InstancedMesh(flowerGeo, blossomMat, flowerCoords.length * 3);
  const flowerPalette = [0xfef08a, 0xfda4af, 0xbae6fd, 0xfed7aa];
  flowerCoords.forEach(([fx, fz], idx) => {
    const fy = getVillageGroundY(fx, fz) + 0.1;
    for (let k = 0; k < 3; k++) {
      const slot = idx * 3 + k;
      _dummy.position.set(fx + (k - 1) * 0.24, fy, fz + ((k % 2) - 0.5) * 0.22);
      _dummy.scale.set(1, 0.7, 1);
      _dummy.rotation.set(0, k * 0.7, 0);
      _dummy.updateMatrix();
      flowerInst.setMatrixAt(slot, _dummy.matrix);
      _color.setHex(flowerPalette[(idx + k) % flowerPalette.length]);
      flowerInst.setColorAt(slot, _color);
    }
  });
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // 9. Visible Carried Cargo Crate mounted behind SparkBot's rack
  const carriedGroup = new THREE.Group();
  const carriedBody = new THREE.Mesh(track(new RoundedBoxGeometry(0.66, 0.52, 0.66, 2, 0.06)), clinicBlueMat);
  carriedBody.castShadow = !isSoftwareGl;
  carriedGroup.add(carriedBody);
  addBox(carriedGroup, 0.72, 0.1, 0.72, steelMat, 0, 0.25, 0);
  addBox(carriedGroup, 0.3, 0.09, 0.1, steelMat, 0, 0.34, 0);
  const carriedCrossH = addBox(carriedGroup, 0.32, 0.09, 0.7, stuccoWhiteMat, 0, 0, 0);
  const carriedCrossV = addBox(carriedGroup, 0.09, 0.32, 0.7, stuccoWhiteMat, 0, 0, 0);
  carriedGroup.visible = false;
  group.add(carriedGroup);

  return {
    group,
    applyTextures(nextTex: ProceduralTextures) {
      if (meadowMat.map !== nextTex.villageGrass) {
        meadowMat.map = nextTex.villageGrass;
        meadowMat.needsUpdate = true;
      }
      if (roadStoneMat.map !== nextTex.villageCobble) {
        roadStoneMat.map = nextTex.villageCobble;
        roadStoneMat.needsUpdate = true;
      }
      if (bridgeStoneMat.map !== nextTex.villageCobble) {
        bridgeStoneMat.map = nextTex.villageCobble;
        bridgeStoneMat.needsUpdate = true;
      }
      if (!waterTex && nextTex.villageWater) {
        waterTex = nextTex.villageWater.clone();
        waterTex.needsUpdate = true;
        track(waterTex);
        waterMat.map = waterTex;
        waterMat.needsUpdate = true;
      }
    },
    update(
      s: SupplyState,
      botX: number,
      botY: number,
      botZ: number,
      botYaw: number,
      timeSec = 0,
      reducedMotion = false
    ) {
      const medDelivered = s.delivered.includes('medicine');
      const toolsDelivered = s.delivered.includes('tools');

      medCrate.visible = s.cargo !== 'medicine' && !medDelivered;
      toolsCrate.visible = s.cargo !== 'tools' && !toolsDelivered;

      clinicBeacon.material = medDelivered ? greenDoneMat : clinicTrimMat;
      workshopBeacon.material = toolsDelivered ? greenDoneMat : workshopGoldMat;
      if (!reducedMotion) {
        clinicBeacon.rotation.y = timeSec * 1.4;
        workshopBeacon.rotation.y = -timeSec * 1.4;
        gearProp.rotation.z = timeSec * 1.2;
        millHub.rotation.z = timeSec * 0.85;
        if (waterTex) {
          waterTex.offset.y = -(timeSec * 0.38) % 1;
        }
        for (const cl of cloudGroups) {
          const spanOffset = ((timeSec * cl.speed) % cl.span);
          cl.mesh.position.x = ((cl.baseX + spanOffset + cl.span * 0.5) % cl.span) - cl.span * 0.5;
        }
        for (const t of animatedTrees) {
          t.crown.rotation.z = Math.sin(timeSec * 1.25 + t.phase) * 0.035;
        }
        for (let i = 0; i < smokePuffs.length; i++) {
          const cycle = (timeSec * 0.38 + i * 0.25) % 1;
          smokePuffs[i].position.y = 3.72 + cycle * 1.5;
          smokePuffs[i].position.x = -1.25 + Math.sin(cycle * 3.1 + i) * 0.14;
          smokePuffs[i].scale.setScalar(0.55 + cycle * 0.85);
        }
      }

      const pulse = reducedMotion ? 1 : 1 + Math.sin(timeSec * 3.6) * 0.055;
      const depotTarget = !s.cargo && s.delivered.length < 2;
      const clinicTarget = s.cargo === 'medicine';
      const workshopTarget = s.cargo === 'tools';

      depotRing.ring.scale.setScalar(depotTarget ? pulse : 0.92);
      depotRing.mat.opacity = depotTarget ? 0.95 : 0.42;

      clinicRing.ring.scale.setScalar(clinicTarget ? pulse : 0.92);
      clinicRing.mat.color.setHex(medDelivered ? 0x34d399 : 0x38bdf8);
      clinicRing.mat.opacity = clinicTarget ? 0.95 : medDelivered ? 0.55 : 0.45;

      workshopRing.ring.scale.setScalar(workshopTarget ? pulse : 0.92);
      workshopRing.mat.color.setHex(toolsDelivered ? 0x34d399 : 0xfbbf24);
      workshopRing.mat.opacity = workshopTarget ? 0.95 : toolsDelivered ? 0.55 : 0.45;

      for (let i = 0; i < clinicGuideChevrons.length; i++) {
        clinicGuideChevrons[i].visible = clinicTarget;
        if (clinicTarget && !reducedMotion) {
          clinicGuideChevrons[i].position.y = 0.09 + Math.max(0, Math.sin(timeSec * 4 - i * 0.9)) * 0.04;
        }
      }
      for (let i = 0; i < workshopGuideChevrons.length; i++) {
        workshopGuideChevrons[i].visible = workshopTarget;
        if (workshopTarget && !reducedMotion) {
          const baseY = getVillageGroundY(workshopGuideChevrons[i].position.x, workshopGuideChevrons[i].position.z);
          workshopGuideChevrons[i].position.y =
            baseY + 0.09 + Math.max(0, Math.sin(timeSec * 4 - i * 0.9)) * 0.04;
        }
      }

      carriedGroup.visible = Boolean(s.cargo);
      if (s.cargo) {
        const isMed = s.cargo === 'medicine';
        carriedBody.material = isMed ? clinicBlueMat : workshopAmberMat;
        carriedCrossH.visible = isMed;
        carriedCrossV.visible = isMed;
        carriedGroup.position.set(
          botX + Math.sin(botYaw) * 0.85,
          botY + 0.72,
          botZ + Math.cos(botYaw) * 0.85
        );
        carriedGroup.rotation.y = botYaw;
      }
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    }
  };
}

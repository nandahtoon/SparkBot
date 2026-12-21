import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ProceduralTextures } from './materials';
import { STORM_STABILIZERS } from '../game/stormGuardian';
import {
  PLANET_BOGS,
  PLANET_BOLTS,
  PLANET_CORES,
  PLANET_CRYSTAL_BARRIERS,
  PLANET_EXIT_GATE,
  PLANET_FLORA,
  PLANET_PLATEAUS,
  PLANET_RAMPS,
  PLANET_SPAWN,
  getPlanetGroundY,
  type PlanetCrystalBarrier
} from '../game/planetAdventure';

export interface PlanetCoreHandle {
  id: string;
  name: string;
  x: number;
  baseY: number;
  z: number;
  active: boolean;
  group: THREE.Group;
  ring: THREE.Mesh;
  groundMarker: THREE.Mesh;
}

export interface PlanetBoltHandle {
  id: string;
  x: number;
  baseY: number;
  z: number;
  homeX: number;
  homeY: number;
  homeZ: number;
  active: boolean;
  mesh: THREE.Mesh;
  groundMarker: THREE.Mesh;
}

export interface PlanetBarrierHandle extends PlanetCrystalBarrier {
  active: boolean;
  group: THREE.Group;
}

export interface AlienPlanetWorldHandles {
  planetGroup: THREE.Group;
  cores: PlanetCoreHandle[];
  bolts: PlanetBoltHandle[];
  barriers: PlanetBarrierHandle[];
  exitPortalMesh: THREE.Mesh;
  exitBeaconMesh: THREE.Mesh;
  exitRingMat: THREE.MeshStandardMaterial;
  exitPortalMat: THREE.MeshBasicMaterial;
  exitBeaconMat: THREE.MeshBasicMaterial;
  magnetAuraMesh: THREE.Mesh;
  laserBeamMesh: THREE.Mesh;
  bogRipples: THREE.Mesh[];
  floraCaps: THREE.Mesh[];
  applyTextures: (tex: ProceduralTextures) => void;
  setGateUnlocked: (unlocked: boolean) => void;
  setStormStage: (stage: number | null) => void;
  resetCollectibles: () => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildAlienPlanetWorld(
  isSoftwareGl: boolean,
  tex?: ProceduralTextures
): AlienPlanetWorldHandles {
  const planetGroup = new THREE.Group();
  planetGroup.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Alien Basalt Crater Floor, Bioluminescent Fissures & Layered Canyon Rim
  const floorGeo = track(new THREE.BoxGeometry(58, 1.2, 68));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex?.craterBasalt ?? null,
      roughness: 0.88,
      metalness: 0.14
    })
  );
  if (!tex?.craterBasalt) {
    floorMat.color.setHex(0x162238);
  }
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, -0.6, -14);
  floor.receiveShadow = !isSoftwareGl;
  planetGroup.add(floor);

  // Subtle glowing geothermal mineral veins across the crater basin floor
  const veinMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    })
  );
  [
    [-8, -7, 14, 0.35],
    [7, -11, 16, -0.45],
    [0, -21, 18, 0.12]
  ].forEach(([vx, vz, vlen, rot]) => {
    const vein = new THREE.Mesh(track(new THREE.PlaneGeometry(vlen, 0.26)), veinMat);
    vein.rotation.x = -Math.PI / 2;
    vein.rotation.z = rot;
    vein.position.set(vx, 0.014, vz);
    planetGroup.add(vein);
  });

  // Illuminated Spawn Landing Pad
  const padGeo = track(new THREE.CylinderGeometry(2.15, 2.45, 0.1, 24));
  const padMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.65
    })
  );
  const spawnPad = new THREE.Mesh(padGeo, padMat);
  spawnPad.position.set(PLANET_SPAWN.x, 0.05, PLANET_SPAWN.z);
  const spawnRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.85, 0.065, 8, 32)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.2
      })
    )
  );
  spawnRing.rotation.x = Math.PI / 2;
  spawnRing.position.set(PLANET_SPAWN.x, 0.09, PLANET_SPAWN.z);
  planetGroup.add(spawnPad, spawnRing);

  // Layered Outer Crater Rim Boulders + Distant Canyon Cliffs (keep south camera corridor open)
  const rockGeo = track(new THREE.DodecahedronGeometry(1.6, 0));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex?.craterBasalt ?? null,
      roughness: 0.9,
      metalness: 0.1
    })
  );
  const rimCoords: Array<[number, number, number, number, number]> = [];
  for (let i = 0; i < 36; i++) {
    const t = i / 36;
    const angle = t * Math.PI * 2;
    const rx = Math.cos(angle) * 23.2;
    const rz = -14.5 + Math.sin(angle) * 25.0;
    if (rz > 4.5) continue;
    const sc = 1.05 + (i % 5) * 0.42;
    rimCoords.push([rx, sc * 0.62, rz, sc, i % 3 === 0 ? 0x2c405e : 0x22334d]);
  }
  const rimInst = new THREE.InstancedMesh(rockGeo, rockMat, rimCoords.length);
  rimCoords.forEach(([x, y, z, s, hex], idx) => {
    _dummy.position.set(x, y, z);
    _dummy.scale.set(s * 1.25, s * 1.4, s * 1.15);
    _dummy.rotation.set(idx * 0.4, idx * 0.9, idx * 0.2);
    _dummy.updateMatrix();
    rimInst.setMatrixAt(idx, _dummy.matrix);
    _color.setHex(hex);
    rimInst.setColorAt(idx, _color);
  });
  rimInst.instanceMatrix.needsUpdate = true;
  if (rimInst.instanceColor) rimInst.instanceColor.needsUpdate = true;
  planetGroup.add(rimInst);

  // Towering distant volcanic spires beyond the crater edge
  const spireGeo = track(new THREE.ConeGeometry(3.4, 14, 7));
  const spireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16243a,
      roughness: 0.94,
      metalness: 0.08
    })
  );
  [
    [-26, -24, 1.1],
    [-16, -39, 1.35],
    [0, -43, 1.4],
    [17, -38, 1.25],
    [27, -23, 1.15]
  ].forEach(([sx, sz, ss]) => {
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.position.set(sx, 5.4 * ss, sz);
    spire.scale.setScalar(ss);
    planetGroup.add(spire);
  });

  // 2. Stepped Warm-Ochre Alien Plateaus & Grounded Walk-up Ramps
  const plateauBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x455c7a,
      map: tex?.craterBasalt ?? null,
      roughness: 0.76,
      metalness: 0.16
    })
  );
  const plateauTopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc97a24,
      map: tex?.craterBasalt ?? null,
      roughness: 0.7,
      metalness: 0.12
    })
  );
  const plateauEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14b8a6,
      emissive: 0x0d9488,
      emissiveIntensity: 0.8,
      roughness: 0.25
    })
  );

  for (const p of PLANET_PLATEAUS) {
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) * 0.5;
    const cz = (p.minZ + p.maxZ) * 0.5;

    const body = new THREE.Mesh(
      track(new RoundedBoxGeometry(w, Math.max(0.2, p.height - 0.16), d, 2, 0.08)),
      plateauBodyMat
    );
    body.position.set(cx, (p.height - 0.16) * 0.5, cz);
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = !isSoftwareGl;

    const cap = new THREE.Mesh(
      track(new RoundedBoxGeometry(w + 0.14, 0.22, d + 0.14, 2, 0.06)),
      plateauTopMat
    );
    cap.position.set(cx, p.height - 0.11, cz);
    cap.receiveShadow = !isSoftwareGl;

    const trim = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.18, 0.065, d + 0.18)),
      plateauEdgeMat
    );
    trim.position.set(cx, p.height - 0.23, cz);

    planetGroup.add(body, cap, trim);
  }

  const rampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: tex?.floorDeck ?? null,
      roughness: 0.56,
      metalness: 0.32
    })
  );
  const chevronMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.88
    })
  );

  const rampSupportMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3a4f69,
      roughness: 0.72,
      metalness: 0.24
    })
  );

  for (const r of PLANET_RAMPS) {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;
    const run = Math.abs(r.highCoord - r.lowCoord);
    const slopeLen = Math.hypot(run, r.height);
    const pitchAngle = Math.atan2(r.height, run);

    const widthAcross = r.axis === 'z' ? w : d;
    const plank = new THREE.Mesh(
      track(
        new RoundedBoxGeometry(
          r.axis === 'z' ? widthAcross : slopeLen,
          0.26,
          r.axis === 'z' ? slopeLen : widthAcross,
          2,
          0.04
        )
      ),
      rampMat
    );
    plank.position.set(cx, r.height * 0.5 - 0.06, cz);

    if (r.axis === 'z') {
      plank.rotation.x = r.highCoord < r.lowCoord ? pitchAngle : -pitchAngle;
    } else {
      plank.rotation.z = r.highCoord > r.lowCoord ? pitchAngle : -pitchAngle;
    }
    plank.receiveShadow = !isSoftwareGl;
    plank.castShadow = !isSoftwareGl;
    planetGroup.add(plank);

    // Side safety curb rails along the ramp slope
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        track(
          new RoundedBoxGeometry(
            r.axis === 'z' ? 0.14 : slopeLen,
            0.14,
            r.axis === 'z' ? slopeLen : 0.14,
            1,
            0.03
          )
        ),
        plateauTopMat
      );
      curb.position.set(
        r.axis === 'z' ? cx + side * (widthAcross * 0.48) : cx,
        r.height * 0.5 + 0.06,
        r.axis === 'z' ? cz : cz + side * (widthAcross * 0.48)
      );
      curb.rotation.copy(plank.rotation);
      planetGroup.add(curb);
    }

    // Solid grounded under-deck support piers down to y = 0 so ramps never appear to float
    const pierFractions = [0.35, 0.65, 0.9];
    for (const f of pierFractions) {
      const pierH = Math.max(0.24, r.height * f);
      const coordAlong = r.lowCoord + (r.highCoord - r.lowCoord) * f;
      const pier = new THREE.Mesh(
        track(
          new RoundedBoxGeometry(
            r.axis === 'z' ? widthAcross * 0.88 : Math.max(0.45, run * 0.24),
            pierH,
            r.axis === 'z' ? Math.max(0.45, run * 0.24) : widthAcross * 0.88,
            1,
            0.04
          )
        ),
        rampSupportMat
      );
      pier.position.set(
        r.axis === 'z' ? cx : coordAlong,
        pierH * 0.5 - 0.04,
        r.axis === 'z' ? coordAlong : cz
      );
      pier.receiveShadow = !isSoftwareGl;
      planetGroup.add(pier);
    }

    const strip = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          r.axis === 'z' ? 0.34 : slopeLen * 0.88,
          0.045,
          r.axis === 'z' ? slopeLen * 0.88 : 0.34
        )
      ),
      chevronMat
    );
    strip.position.set(cx, r.height * 0.5 + 0.075, cz);
    strip.rotation.copy(plank.rotation);
    planetGroup.add(strip);
  }

  // 3. Alien Spore Bogs (sticky mud-purple pools with swirling procedural texture & glowing bubbles)
  let sporeTex = tex?.sporePool ? tex.sporePool.clone() : null;
  if (sporeTex) {
    sporeTex.needsUpdate = true;
    track(sporeTex);
  }
  const bogMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sporeTex,
      emissive: 0x6b21a8,
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.1
    })
  );
  if (!sporeTex) {
    bogMat.color.setHex(0x6b21a8);
  }
  const bogRimMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.62
    })
  );
  const bogRipples: THREE.Mesh[] = [];
  for (const bog of PLANET_BOGS) {
    const pool = new THREE.Mesh(
      track(new THREE.CylinderGeometry(bog.radius, bog.radius * 1.05, 0.065, 28)),
      bogMat
    );
    pool.position.set(bog.x, 0.032, bog.z);
    const rim = new THREE.Mesh(
      track(new THREE.TorusGeometry(bog.radius * 0.96, 0.06, 8, 32)),
      bogRimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(bog.x, 0.068, bog.z);

    const bubble = new THREE.Mesh(
      track(new THREE.TorusGeometry(bog.radius * 0.45, 0.048, 8, 24)),
      bogRimMat
    );
    bubble.rotation.x = Math.PI / 2;
    bubble.position.set(bog.x, 0.08, bog.z);
    bogRipples.push(bubble);
    planetGroup.add(pool, rim, bubble);
  }

  // 4. Bioluminescent Alien Flora Clusters (multi-part grounded dome mushrooms with gill ring & stone mound)
  const stemMat = track(new THREE.MeshStandardMaterial({ color: 0x3b5978, roughness: 0.62 }));
  const moundMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));
  const gillMat = track(new THREE.MeshBasicMaterial({ color: 0x99f6e4 }));
  const capMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.72,
      roughness: 0.28
    })
  );
  const floraCaps: THREE.Mesh[] = [];
  const domeGeo = track(new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
  const gillGeo = track(new THREE.TorusGeometry(0.36, 0.035, 6, 16));
  const moundGeo = track(new THREE.CylinderGeometry(0.34, 0.54, 0.16, 10));
  for (const flora of PLANET_FLORA) {
    const gy = getPlanetGroundY(flora.x, flora.z);
    const g = new THREE.Group();
    g.position.set(flora.x, gy, flora.z);
    g.scale.setScalar(flora.scale);
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.position.y = 0.06;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.16, 0.88, 10)), stemMat);
    stem.position.y = 0.48;
    const cap = new THREE.Mesh(domeGeo, capMat);
    cap.position.y = 0.84;
    const gill = new THREE.Mesh(gillGeo, gillMat);
    gill.rotation.x = Math.PI / 2;
    gill.position.y = 0.85;
    const budStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.07, 0.42, 8)), stemMat);
    budStem.position.set(0.32, 0.25, 0.18);
    const budCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 10, 8)), capMat);
    budCap.scale.y = 0.78;
    budCap.position.set(0.32, 0.46, 0.18);
    floraCaps.push(cap);
    g.add(mound, stem, cap, gill, budStem, budCap);
    planetGroup.add(g);
  }

  // 5. Destructible Crystal Barricades (shatterable by Laser Emitter)
  const barrierCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xd946ef,
      emissiveIntensity: 0.92,
      roughness: 0.14,
      metalness: 0.28
    })
  );
  const barrierBaseRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.45
    })
  );
  const barrierPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.48
    })
  );
  const barrierGeo = track(new THREE.OctahedronGeometry(0.55, 0));
  const barrierPlinthGeo = track(new THREE.CylinderGeometry(0.72, 0.94, 0.22, 6));
  const barriers: PlanetBarrierHandle[] = PLANET_CRYSTAL_BARRIERS.map((b) => {
    const group = new THREE.Group();
    group.position.set(b.x, b.y, b.z);
    const plinth = new THREE.Mesh(barrierPlinthGeo, barrierPlinthMat);
    plinth.position.y = 0.11;
    const fissureRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.95, 0.05, 8, 24)),
      barrierBaseRingMat
    );
    fissureRing.rotation.x = Math.PI / 2;
    fissureRing.position.y = 0.04;
    group.add(plinth, fissureRing);
    [-0.56, 0, 0.56].forEach((ox, idx) => {
      const shard = new THREE.Mesh(barrierGeo, barrierCrystalMat);
      shard.position.set(ox, idx === 1 ? 0.98 : 0.7, idx === 1 ? 0 : idx === 0 ? 0.18 : -0.18);
      shard.scale.set(0.76, idx === 1 ? 1.75 : 1.28, 0.76);
      shard.rotation.y = idx * 0.7;
      shard.rotation.z = ox * -0.14;
      group.add(shard);
    });
    planetGroup.add(group);
    return { ...b, active: true, group };
  });

  // 6. Floating Energy Cores (Main Quest Collectibles)
  const coreGeo = track(new THREE.OctahedronGeometry(0.4, 0));
  const coreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      metalness: 0.35
    })
  );
  const coreRingGeo = track(new THREE.TorusGeometry(0.64, 0.055, 8, 24));
  const coreCapGeo = track(new THREE.CylinderGeometry(0.14, 0.22, 0.16, 6));
  const coreRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.65
    })
  );
  const coreCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.32,
      metalness: 0.8
    })
  );

  const coreGroundGeo = track(new THREE.RingGeometry(0.42, 0.72, 24));
  const coreGroundMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );

  const cores: PlanetCoreHandle[] = PLANET_CORES.map((c) => {
    const gy = getPlanetGroundY(c.x, c.z);
    const baseY = gy + c.hoverOffset;
    const group = new THREE.Group();
    group.position.set(c.x, baseY, c.z);
    const crystal = new THREE.Mesh(coreGeo, coreMat);
    crystal.scale.set(0.95, 1.25, 0.95);
    const capTop = new THREE.Mesh(coreCapGeo, coreCapMat);
    capTop.position.y = 0.46;
    const capBot = new THREE.Mesh(coreCapGeo, coreCapMat);
    capBot.rotation.x = Math.PI;
    capBot.position.y = -0.46;
    const ring = new THREE.Mesh(coreRingGeo, coreRingMat);
    ring.rotation.x = Math.PI / 3;
    const outerRing = new THREE.Mesh(coreRingGeo, coreMat);
    outerRing.scale.setScalar(1.22);
    outerRing.rotation.y = Math.PI / 4;
    group.add(crystal, capTop, capBot, ring, outerRing);
    const groundMarker = new THREE.Mesh(coreGroundGeo, coreGroundMat);
    groundMarker.rotation.x = -Math.PI / 2;
    groundMarker.position.set(c.x, gy + 0.045, c.z);
    planetGroup.add(group, groundMarker);
    return {
      id: c.id,
      name: c.name,
      x: c.x,
      baseY,
      z: c.z,
      active: true,
      group,
      ring,
      groundMarker
    };
  });

  // 7. Floating Golden Scrap Bolts (multi-part hex nut with recessed bronze socket & collar ring)
  const boltGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 6));
  const boltSocketGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.18, 6));
  const boltCollarGeo = track(new THREE.TorusGeometry(0.32, 0.032, 6, 12));
  const boltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.78,
      roughness: 0.22,
      metalness: 0.82
    })
  );
  const boltSocketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.45,
      metalness: 0.65
    })
  );
  const boltGroundGeo = track(new THREE.RingGeometry(0.24, 0.44, 18));
  const boltGroundMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const bolts: PlanetBoltHandle[] = PLANET_BOLTS.map((b) => {
    const gy = getPlanetGroundY(b.x, b.z);
    const baseY = gy + b.hoverOffset;
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.position.set(b.x, baseY, b.z);
    mesh.rotation.x = Math.PI / 2;
    const socket = new THREE.Mesh(boltSocketGeo, boltSocketMat);
    const collar = new THREE.Mesh(boltCollarGeo, boltMat);
    collar.rotation.x = Math.PI / 2;
    mesh.add(socket, collar);
    const groundMarker = new THREE.Mesh(boltGroundGeo, boltGroundMat);
    groundMarker.rotation.x = -Math.PI / 2;
    groundMarker.position.set(b.x, gy + 0.04, b.z);
    planetGroup.add(mesh, groundMarker);
    return {
      id: b.id,
      x: b.x,
      baseY,
      z: b.z,
      homeX: b.x,
      homeY: baseY,
      homeZ: b.z,
      active: true,
      mesh,
      groundMarker
    };
  });

  // 8. Extraction Exit Gate + Vertical Beacon Beam
  const gateGroup = new THREE.Group();
  const gateY = getPlanetGroundY(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z);
  gateGroup.position.set(PLANET_EXIT_GATE.x, gateY, PLANET_EXIT_GATE.z);

  const gatePillarMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334e6f, roughness: 0.38, metalness: 0.65 })
  );
  const gateButtressMat = track(
    new THREE.MeshStandardMaterial({ color: 0x476589, roughness: 0.45, metalness: 0.56 })
  );
  const exitRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
      roughness: 0.24
    })
  );
  const exitPortalMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide
    })
  );
  const exitBeaconMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  const plinth = new THREE.Mesh(track(new RoundedBoxGeometry(5.4, 0.28, 2.35, 2, 0.06)), gatePillarMat);
  plinth.position.set(0, 0.14, 0);
  gateGroup.add(plinth);
  const pillarGeo = track(new RoundedBoxGeometry(0.62, 3.85, 0.62, 2, 0.08));
  const buttressGeo = track(new THREE.BoxGeometry(0.32, 1.85, 1.05));
  const bollardGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.56, 8));
  [-2.08, 2.08].forEach((px) => {
    const pMesh = new THREE.Mesh(pillarGeo, gatePillarMat);
    pMesh.position.set(px, 1.95, 0);
    const buttress = new THREE.Mesh(buttressGeo, gateButtressMat);
    buttress.position.set(px + (px < 0 ? -0.34 : 0.34), 0.95, 0);
    const bollard = new THREE.Mesh(bollardGeo, exitRingMat);
    bollard.position.set(px, 0.52, 0.92);
    const capCrystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), exitRingMat);
    capCrystal.position.set(px, 4.35, 0);
    gateGroup.add(pMesh, buttress, bollard, capCrystal);
  });
  const archTop = new THREE.Mesh(
    track(new RoundedBoxGeometry(4.95, 0.6, 0.78, 2, 0.08)),
    gatePillarMat
  );
  archTop.position.set(0, 3.95, 0);
  const gateRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.78, 0.15, 12, 32)), exitRingMat);
  gateRing.position.set(0, 2.02, 0);
  const exitPortalMesh = new THREE.Mesh(track(new THREE.CircleGeometry(1.64, 28)), exitPortalMat);
  exitPortalMesh.position.set(0, 2.02, 0);
  const exitBeaconMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.65, 1.35, 24, 16, 1, true)),
    exitBeaconMat
  );
  exitBeaconMesh.position.set(0, 12.2, 0);
  gateGroup.add(archTop, gateRing, exitPortalMesh, exitBeaconMesh);
  planetGroup.add(gateGroup);

  // Three static, low-cost guardian stabilizer pads with radial fins; active marker is taller and brighter.
  const stormRingGeo = track(new THREE.TorusGeometry(0.92, 0.09, 8, 24));
  const stormBeaconGeo = track(new THREE.CylinderGeometry(0.13, 0.34, 1.4, 8));
  const stormFinGeo = track(new THREE.BoxGeometry(0.12, 0.45, 0.36));
  const stormTipGeo = track(new THREE.OctahedronGeometry(0.22, 0));
  const stormActiveMat = track(new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
  const stormDoneMat = track(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const stormIdleMat = track(new THREE.MeshBasicMaterial({ color: 0x64748b }));
  const stormPads = STORM_STABILIZERS.map((site, i) => {
    const group = new THREE.Group();
    group.name = 'storm-stabilizer-' + i;
    group.position.set(site.x, getPlanetGroundY(site.x, site.z) + 0.08, site.z);
    const ring = new THREE.Mesh(stormRingGeo, stormIdleMat);
    ring.rotation.x = -Math.PI / 2;
    const beacon = new THREE.Mesh(stormBeaconGeo, stormActiveMat);
    beacon.position.y = 0.72;
    const tip = new THREE.Mesh(stormTipGeo, stormActiveMat);
    tip.position.y = 0.88;
    beacon.add(tip);
    group.add(ring, beacon);
    for (let f = 0; f < 3; f++) {
      const a = (f * Math.PI * 2) / 3;
      const fin = new THREE.Mesh(stormFinGeo, gateButtressMat);
      fin.position.set(Math.sin(a) * 0.72, 0.22, Math.cos(a) * 0.72);
      fin.rotation.y = a;
      group.add(fin);
    }
    group.visible = false;
    planetGroup.add(group);
    return { group, ring, beacon };
  });
  const setStormStage = (stage: number | null) => {
    stormPads.forEach(({ group, ring, beacon }, i) => {
      group.visible = stage !== null && stage < stormPads.length;
      ring.material = stage === null ? stormIdleMat : i < stage ? stormDoneMat : i === stage ? stormActiveMat : stormIdleMat;
      beacon.visible = stage === i;
    });
  };

  // 9. Robot Magnet Field Aura & Laser Beam Pulse VFX
  const magnetAuraMesh = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.1, 0.05, 8, 36)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
  );
  magnetAuraMesh.rotation.x = Math.PI / 2;
  magnetAuraMesh.visible = false;
  planetGroup.add(magnetAuraMesh);

  const laserBeamMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.16, 9.0, 10)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
  );
  laserBeamMesh.visible = false;
  planetGroup.add(laserBeamMesh);

  const setGateUnlocked = (unlocked: boolean) => {
    if (unlocked) {
      exitRingMat.color.setHex(0x34d399);
      exitRingMat.emissive.setHex(0x10b981);
      exitRingMat.emissiveIntensity = 1.85;
      exitPortalMat.color.setHex(0x22d3ee);
      exitPortalMat.opacity = 0.72;
      exitBeaconMat.opacity = 0.34;
    } else {
      exitRingMat.color.setHex(0xf59e0b);
      exitRingMat.emissive.setHex(0xb45309);
      exitRingMat.emissiveIntensity = 0.9;
      exitPortalMat.color.setHex(0x64748b);
      exitPortalMat.opacity = 0.16;
      exitBeaconMat.opacity = 0.0;
    }
  };

  const resetCollectibles = () => {
    for (const c of cores) {
      c.active = true;
      c.group.visible = true;
      c.groundMarker.visible = true;
      c.group.position.set(c.x, c.baseY, c.z);
    }
    for (const b of bolts) {
      b.active = true;
      b.x = b.homeX;
      b.z = b.homeZ;
      b.mesh.visible = true;
      b.groundMarker.visible = true;
      b.mesh.position.set(b.homeX, b.homeY, b.homeZ);
    }
    for (const bar of barriers) {
      bar.active = true;
      bar.group.visible = true;
    }
    laserBeamMesh.visible = false;
    setStormStage(null);
    setGateUnlocked(false);
  };

  setGateUnlocked(false);

  return {
    planetGroup,
    cores,
    bolts,
    barriers,
    exitPortalMesh,
    exitBeaconMesh,
    exitRingMat,
    exitPortalMat,
    exitBeaconMat,
    magnetAuraMesh,
    laserBeamMesh,
    bogRipples,
    floraCaps,
    applyTextures(nextTex: ProceduralTextures) {
      if (floorMat.map !== nextTex.craterBasalt) {
        floorMat.map = nextTex.craterBasalt;
        floorMat.color.setHex(0xffffff);
        floorMat.needsUpdate = true;
      }
      if (rockMat.map !== nextTex.craterBasalt) {
        rockMat.map = nextTex.craterBasalt;
        rockMat.needsUpdate = true;
      }
      if (plateauBodyMat.map !== nextTex.craterBasalt) {
        plateauBodyMat.map = nextTex.craterBasalt;
        plateauBodyMat.needsUpdate = true;
      }
      if (plateauTopMat.map !== nextTex.craterBasalt) {
        plateauTopMat.map = nextTex.craterBasalt;
        plateauTopMat.needsUpdate = true;
      }
      if (rampMat.map !== nextTex.floorDeck) {
        rampMat.map = nextTex.floorDeck;
        rampMat.needsUpdate = true;
      }
      if (!sporeTex && nextTex.sporePool) {
        sporeTex = nextTex.sporePool.clone();
        sporeTex.needsUpdate = true;
        track(sporeTex);
        bogMat.map = sporeTex;
        bogMat.color.setHex(0xffffff);
        bogMat.needsUpdate = true;
      }
    },
    setGateUnlocked,
    setStormStage,
    resetCollectibles,
    dispose: () => {
      for (const item of disposables) item.dispose();
    }
  };
}

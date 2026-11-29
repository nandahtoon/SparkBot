import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  SUPPLY_DEPOT,
  SUPPLY_VILLAGES,
  VILLAGE_CROSSROADS,
  VILLAGE_ROAD_SEGMENTS,
  type SupplyState
} from '../game/spatialSupply';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface SupplyVillageScene {
  group: THREE.Group;
  update: (
    state: SupplyState,
    botX: number,
    botY: number,
    botZ: number,
    botYaw: number,
    timeSec?: number
  ) => void;
  dispose: () => void;
}

export function createSupplyScene(isSoftwareGl = false): SupplyVillageScene {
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
  const meadowMat = mat(0x63ad5a, 0.94, 0.02);
  const meadowPatchMat = mat(0x529b4c, 0.95, 0.02, {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const hillMat = mat(0x4b8f47, 0.92, 0.02);
  const roadStoneMat = mat(0x9ca3af, 0.86, 0.06, {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const roadCurbMat = mat(0xd6d3d1, 0.8, 0.05);
  const roadStripeMat = mat(0xfef3c7, 0.75, 0.04, {
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const stonePlinthMat = mat(0xcbd5e1, 0.82, 0.08);
  const stuccoWhiteMat = mat(0xf8fafc, 0.76, 0.04);
  const brickWarmMat = mat(0xb45309, 0.82, 0.06);
  const timberMat = mat(0x78350f, 0.84, 0.04);
  const darkWoodMat = mat(0x451a03, 0.86, 0.05);
  const steelMat = mat(0x475569, 0.34, 0.78);
  const ironMat = mat(0x1e293b, 0.42, 0.65);
  const clinicBlueMat = mat(0x0284c7, 0.48, 0.16);
  const clinicTrimMat = mat(0x38bdf8, 0.35, 0.2, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.25
  });
  const workshopAmberMat = mat(0xd97706, 0.44, 0.32);
  const workshopGoldMat = mat(0xfbbf24, 0.3, 0.45, {
    emissive: 0xb45309,
    emissiveIntensity: 0.22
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

  // 1. Expansive Sunlit Valley Meadow Floor + Soft Grass Variation Patches
  const valleyFloor = new THREE.Mesh(track(new THREE.BoxGeometry(108, 1.4, 120)), meadowMat);
  valleyFloor.position.set(0, -0.7, -14);
  valleyFloor.receiveShadow = !isSoftwareGl;
  group.add(valleyFloor);

  const patchGeo = track(new THREE.CircleGeometry(1, 20));
  const meadowPatches: Array<[number, number, number]> = [
    [-11, 2, 4.2],
    [11, 1.5, 4.6],
    [-16, -15, 5.2],
    [14.5, -17, 5.0],
    [0, -19, 6.2],
    [-8, -11.5, 3.8],
    [5.5, -2.5, 3.1]
  ];
  for (const [px, pz, rad] of meadowPatches) {
    const patch = new THREE.Mesh(patchGeo, meadowPatchMat);
    patch.rotation.x = -Math.PI / 2;
    patch.scale.set(rad, rad * 0.82, 1);
    patch.position.set(px, 0.008, pz);
    patch.receiveShadow = !isSoftwareGl;
    group.add(patch);
  }

  // Rolling Distant Valley Hills (open on south camera approach, framing W/N/E horizon)
  const hillGeo = track(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const hillCoords: Array<[number, number, number, number, number]> = [];
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const hx = Math.cos(angle) * 32;
    const hz = -13 + Math.sin(angle) * 33;
    if (hz > 7.5 && Math.abs(hx) < 20) continue; // keep South camera sightline completely open
    const rx = 6.2 + (i % 4) * 1.9;
    const ry = 2.8 + (i % 3) * 1.35;
    const rz = 5.6 + ((i + 1) % 3) * 1.6;
    hillCoords.push([hx, hz, rx, ry, rz]);
  }
  const hillInst = new THREE.InstancedMesh(hillGeo, hillMat, hillCoords.length);
  hillCoords.forEach(([hx, hz, rx, ry, rz], idx) => {
    _dummy.position.set(hx, -0.15, hz);
    _dummy.scale.set(rx, ry, rz);
    _dummy.rotation.set(0, idx * 0.65, 0);
    _dummy.updateMatrix();
    hillInst.setMatrixAt(idx, _dummy.matrix);
    _color.setHex(idx % 2 === 0 ? 0x4b8f47 : 0x569c51);
    hillInst.setColorAt(idx, _color);
  });
  hillInst.instanceMatrix.needsUpdate = true;
  if (hillInst.instanceColor) hillInst.instanceColor.needsUpdate = true;
  hillInst.frustumCulled = false;
  group.add(hillInst);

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
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(px, 0.47, pz);
      fenceGroup.add(post);
      if (i < steps) {
        const nx = x1 + dx * ((i + 0.5) / steps);
        const nz = z1 + dz * ((i + 0.5) / steps);
        const segLen = len / steps;
        for (const ry of [0.36, 0.72]) {
          const rail = new THREE.Mesh(railGeo, darkWoodMat);
          rail.scale.x = segLen / 3.2;
          rail.position.set(nx, ry, nz);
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

  // 2. Paved Village Road Network + Curbs + Crossroads Roundabout
  for (const seg of VILLAGE_ROAD_SEGMENTS) {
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

  // 3. Crossroads Wooden Signpost (at x: 2.35, z: -4.15, outside roadway)
  const signpost = new THREE.Group();
  signpost.position.set(2.35, 0, -4.15);
  addBox(signpost, 0.5, 0.16, 0.5, stonePlinthMat, 0, 0.08, 0, true);
  addBox(signpost, 0.18, 2.15, 0.18, timberMat, 0, 1.12, 0, true);
  const westArrow = new THREE.Group();
  westArrow.position.set(-0.35, 1.85, 0);
  addBox(westArrow, 1.05, 0.34, 0.1, clinicBlueMat, 0, 0, 0, true);
  addBox(westArrow, 0.26, 0.09, 0.13, stuccoWhiteMat, -0.18, 0, 0);
  addBox(westArrow, 0.09, 0.24, 0.13, stuccoWhiteMat, -0.18, 0, 0);
  signpost.add(westArrow);

  const eastArrow = new THREE.Group();
  eastArrow.position.set(0.35, 1.42, 0);
  addBox(eastArrow, 1.05, 0.34, 0.1, workshopAmberMat, 0, 0, 0, true);
  addBox(eastArrow, 0.32, 0.1, 0.13, workshopGoldMat, 0.16, 0, 0);
  addBox(eastArrow, 0.12, 0.22, 0.13, workshopGoldMat, 0.3, 0, 0);
  signpost.add(eastArrow);
  group.add(signpost);

  // 4. Multi-Part Supply Depot Pavilion (shed behind pickup ring at x: 0, z: 5.85)
  const depotGroup = new THREE.Group();
  depotGroup.position.set(0, 0, 5.85);
  addBox(depotGroup, 4.2, 0.18, 1.7, stonePlinthMat, 0, 0.09, 0, true);
  for (const px of [-1.85, 1.85]) {
    for (const pz of [-0.65, 0.65]) {
      addBox(depotGroup, 0.2, 2.25, 0.2, steelMat, px, 1.2, pz, true);
    }
  }
  // Rear wooden wall + service counter + canopy roof
  addBox(depotGroup, 3.85, 2.0, 0.2, timberMat, 0, 1.15, 0.68, true);
  addBox(depotGroup, 3.75, 0.72, 0.52, darkWoodMat, 0, 0.54, 0.15, true);
  const depotRoofL = new THREE.Mesh(track(new RoundedBoxGeometry(2.35, 0.16, 2.05, 2, 0.04)), steelMat);
  depotRoofL.position.set(-1.08, 2.48, 0);
  depotRoofL.rotation.z = 0.2;
  depotRoofL.castShadow = !isSoftwareGl;
  const depotRoofR = new THREE.Mesh(track(new RoundedBoxGeometry(2.35, 0.16, 2.05, 2, 0.04)), steelMat);
  depotRoofR.position.set(1.08, 2.48, 0);
  depotRoofR.rotation.z = -0.2;
  depotRoofR.castShadow = !isSoftwareGl;
  depotGroup.add(depotRoofL, depotRoofR);
  addBox(depotGroup, 1.4, 0.38, 0.12, workshopGoldMat, 0, 2.22, -0.78);
  group.add(depotGroup);

  // Interactive Cargo Crates sitting on the Depot Plinth edge
  const medCrate = new THREE.Group();
  medCrate.position.set(SUPPLY_DEPOT.x - 1.05, 0.34, SUPPLY_DEPOT.z + 1.35);
  addBox(medCrate, 0.72, 0.62, 0.72, stuccoWhiteMat, 0, 0, 0, true);
  addBox(medCrate, 0.78, 0.12, 0.78, clinicBlueMat, 0, 0.32, 0);
  addBox(medCrate, 0.34, 0.1, 0.08, clinicBlueMat, 0, 0, -0.37);
  addBox(medCrate, 0.1, 0.34, 0.08, clinicBlueMat, 0, 0, -0.37);
  group.add(medCrate);

  const toolsCrate = new THREE.Group();
  toolsCrate.position.set(SUPPLY_DEPOT.x + 1.05, 0.34, SUPPLY_DEPOT.z + 1.35);
  addBox(toolsCrate, 0.72, 0.62, 0.72, workshopAmberMat, 0, 0, 0, true);
  addBox(toolsCrate, 0.78, 0.12, 0.78, steelMat, 0, 0.32, 0);
  addBox(toolsCrate, 0.36, 0.11, 0.08, workshopGoldMat, 0, 0, -0.37);
  group.add(toolsCrate);

  // 5. Multi-Part West Clinic Building (centered at x: -14, z: -7.65)
  const clinicGroup = new THREE.Group();
  clinicGroup.position.set(SUPPLY_VILLAGES.medicine.x, 0, -7.65);
  addBox(clinicGroup, 4.1, 0.18, 2.9, stonePlinthMat, 0, 0.09, 0, true);
  addBox(clinicGroup, 3.65, 2.15, 2.4, stuccoWhiteMat, 0, 1.24, 0, true);
  // Sky-blue pitched gable roof + eaves + trim
  const clinicRoofL = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.25, 0.18, 2.85, 2, 0.05)),
    clinicBlueMat
  );
  clinicRoofL.position.set(-1.02, 2.66, 0);
  clinicRoofL.rotation.z = 0.38;
  clinicRoofL.castShadow = !isSoftwareGl;
  const clinicRoofR = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.25, 0.18, 2.85, 2, 0.05)),
    clinicBlueMat
  );
  clinicRoofR.position.set(1.02, 2.66, 0);
  clinicRoofR.rotation.z = -0.38;
  clinicRoofR.castShadow = !isSoftwareGl;
  clinicGroup.add(clinicRoofL, clinicRoofR);
  // Porch awning, front doorway facing +Z toward the delivery ring, warm windows, medical cross
  addBox(clinicGroup, 1.5, 0.14, 0.75, clinicTrimMat, 0, 1.72, 1.48, true);
  addBox(clinicGroup, 0.85, 1.28, 0.12, darkWoodMat, 0, 0.82, 1.21);
  addBox(clinicGroup, 0.56, 0.56, 0.08, windowWarmMat, -1.12, 1.25, 1.22);
  addBox(clinicGroup, 0.56, 0.56, 0.08, windowWarmMat, 1.12, 1.25, 1.22);
  // Flower planters flanking clinic door
  for (const px of [-1.15, 1.15]) {
    addBox(clinicGroup, 0.62, 0.28, 0.38, timberMat, px, 0.32, 1.38, true);
    addBox(clinicGroup, 0.52, 0.16, 0.28, leafRichMat, px, 0.52, 1.38);
  }
  // 3D Medical Cross Emblem above entrance
  addBox(clinicGroup, 0.72, 0.22, 0.14, clinicTrimMat, 0, 2.18, 1.28);
  addBox(clinicGroup, 0.22, 0.72, 0.14, clinicTrimMat, 0, 2.18, 1.28);
  // Elevated Status Beacon Lantern
  const clinicBeacon = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.32, 0)),
    clinicTrimMat
  );
  clinicBeacon.position.set(0, 3.45, 0);
  clinicGroup.add(clinicBeacon);
  group.add(clinicGroup);

  // 6. Multi-Part East Workshop Building (centered at x: 8, z: -10.65)
  const workshopGroup = new THREE.Group();
  workshopGroup.position.set(SUPPLY_VILLAGES.tools.x, 0, -10.65);
  addBox(workshopGroup, 4.4, 0.18, 2.9, stonePlinthMat, 0, 0.09, 0, true);
  addBox(workshopGroup, 4.0, 2.25, 2.45, brickWarmMat, 0, 1.28, 0, true);
  // Amber pitched roof + chimney stack
  const shopRoofL = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.45, 0.18, 2.9, 2, 0.05)),
    workshopAmberMat
  );
  shopRoofL.position.set(-1.12, 2.75, 0);
  shopRoofL.rotation.z = 0.35;
  shopRoofL.castShadow = !isSoftwareGl;
  const shopRoofR = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.45, 0.18, 2.9, 2, 0.05)),
    workshopAmberMat
  );
  shopRoofR.position.set(1.12, 2.75, 0);
  shopRoofR.rotation.z = -0.35;
  shopRoofR.castShadow = !isSoftwareGl;
  workshopGroup.add(shopRoofL, shopRoofR);
  addBox(workshopGroup, 0.48, 0.95, 0.48, steelMat, -1.25, 3.15, -0.55, true);
  // Garage bay opening + awning + exterior workbench & gear wheel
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
  // Bold 3D Tool Sign Emblem on gable
  addBox(workshopGroup, 0.78, 0.2, 0.14, workshopGoldMat, 0, 2.25, 1.28);
  addBox(workshopGroup, 0.24, 0.45, 0.14, steelMat, -0.32, 2.25, 1.3);
  const workshopBeacon = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.32, 0)),
    workshopGoldMat
  );
  workshopBeacon.position.set(0, 3.55, 0);
  workshopGroup.add(workshopBeacon);
  group.add(workshopGroup);

  // 7. Village Streetlamps along Roads & Plazas (multi-part wrought iron + warm lantern)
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
    lamp.position.set(lx, 0, lz);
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

  // 8. Stylized Multi-Part Valley Trees framing Meadow & Villages (clear of roads/camera)
  const treeLocations: Array<[number, number, number]> = [
    [-6.2, 2.4, 1.05],
    [6.4, 2.0, 1.0],
    [-7.8, -1.6, 0.92],
    [-17.2, -2.5, 1.15],
    [-17.5, -10.8, 1.2],
    [-10.2, -11.8, 1.05],
    [-3.6, -12.4, 1.18],
    [2.8, -13.2, 1.1],
    [13.4, -4.6, 1.05],
    [13.6, -12.4, 1.22],
    [-13.5, -15.6, 1.15],
    [9.2, -16.2, 1.18]
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.3, 1.35, 8));
  const crownLowGeo = track(new THREE.DodecahedronGeometry(0.95, 1));
  const crownHighGeo = track(new THREE.DodecahedronGeometry(0.72, 1));
  for (const [tx, tz, sc] of treeLocations) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(sc);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.67;
    trunk.castShadow = !isSoftwareGl;
    const crownLow = new THREE.Mesh(crownLowGeo, leafRichMat);
    crownLow.position.set(0, 1.65, 0);
    crownLow.scale.set(1.08, 0.88, 1.08);
    crownLow.castShadow = !isSoftwareGl;
    const crownHigh = new THREE.Mesh(crownHighGeo, leafLightMat);
    crownHigh.position.set(0.12, 2.38, -0.06);
    tree.add(trunk, crownLow, crownHigh);
    group.add(tree);
  }

  // 9. Visible Carried Cargo Crate mounted on SparkBot's rack
  const carriedGroup = new THREE.Group();
  const carriedBody = addBox(carriedGroup, 0.66, 0.52, 0.66, clinicBlueMat, 0, 0, 0, true);
  const carriedCrossH = addBox(carriedGroup, 0.32, 0.09, 0.7, stuccoWhiteMat, 0, 0, 0);
  const carriedCrossV = addBox(carriedGroup, 0.09, 0.32, 0.7, stuccoWhiteMat, 0, 0, 0);
  carriedGroup.visible = false;
  group.add(carriedGroup);

  return {
    group,
    update(
      s: SupplyState,
      botX: number,
      botY: number,
      botZ: number,
      botYaw: number,
      timeSec = 0
    ) {
      const medDelivered = s.delivered.includes('medicine');
      const toolsDelivered = s.delivered.includes('tools');

      medCrate.visible = s.cargo !== 'medicine' && !medDelivered;
      toolsCrate.visible = s.cargo !== 'tools' && !toolsDelivered;

      clinicBeacon.material = medDelivered ? greenDoneMat : clinicTrimMat;
      workshopBeacon.material = toolsDelivered ? greenDoneMat : workshopGoldMat;
      clinicBeacon.rotation.y = timeSec * 1.4;
      workshopBeacon.rotation.y = -timeSec * 1.4;

      const pulse = 1 + Math.sin(timeSec * 3.6) * 0.055;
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

      carriedGroup.visible = Boolean(s.cargo);
      if (s.cargo) {
        const isMed = s.cargo === 'medicine';
        carriedBody.material = isMed ? clinicBlueMat : workshopAmberMat;
        carriedCrossH.visible = isMed;
        carriedCrossV.visible = isMed;
        carriedGroup.position.set(
          botX + Math.cos(botYaw) * 0.95,
          botY + 0.68,
          botZ - Math.sin(botYaw) * 0.95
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

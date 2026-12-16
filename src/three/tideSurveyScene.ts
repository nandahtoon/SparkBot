import * as THREE from 'three';
import {
  allTideSamples,
  TIDE_DOCK,
  TIDE_SAMPLES,
  type TideSurveyState
} from '../game/spatialTideSurvey';

export function createTideSurveyScene() {
  const group = new THREE.Group();
  group.visible = false;

  const resources: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(v: T): T => {
    resources.push(v);
    return v;
  };
  const mat = (color: number, emissive = 0, roughness = 0.65, metalness = 0.18) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity: emissive ? 0.5 : 0
      })
    );

  const sandMat = mat(0x74a39e, 0, 0.85, 0.05);
  const rockMat = mat(0x284e68, 0, 0.78, 0.12);
  const coralPinkMat = mat(0xf472b6, 0x9d174d, 0.55, 0.1);
  const kelpTealMat = mat(0x2dd4bf, 0x0f766e, 0.6, 0.1);
  const dockDeckMat = mat(0xdff6ff, 0, 0.45, 0.22);
  const dockPostMat = mat(0x163952, 0, 0.48, 0.55);
  const floatMat = mat(0xf59e42, 0, 0.6, 0.22);
  const cyanBeaconMat = mat(0x38bdf8, 0x0ea5e9, 0.3, 0.25);
  const amberRingMat = mat(0xfcd34d, 0xd97706, 0.35, 0.35);
  const emeraldDoneMat = mat(0x4ade80, 0x16a34a, 0.35, 0.3);

  const box = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const cyl = (rTop: number, rBot: number, h: number, seg = 12) =>
    track(new THREE.CylinderGeometry(rTop, rBot, h, seg));
  const cone = (r: number, h: number, seg = 6) => track(new THREE.ConeGeometry(r, h, seg));
  const torus = (r: number, tube: number) => track(new THREE.TorusGeometry(r, tube, 8, 24));
  const gemGeo = track(new THREE.OctahedronGeometry(0.56, 0));

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Sandy tidal bay seabed
  addMesh(group, box(62, 1, 70), sandMat, 0, -0.5, -12);

  // Perimeter coral spires and stepped reef clusters framing the bay without obstructing navigation
  const rockGeo = cyl(1.05, 1.55, 3.2, 7);
  const rockCapGeo = cyl(0.75, 1.1, 0.85, 7);
  const kelpGeo = cone(0.38, 2.5, 6);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 4 - i * 3.1;
    const spire = addMesh(group, kelpGeo, i % 3 === 0 ? coralPinkMat : kelpTealMat, side * 16.5, 1.25, z);
    spire.rotation.z = side * 0.08;
    if (i % 3 === 0) {
      addMesh(group, rockGeo, rockMat, side * 18.2, 1.5, z - 0.8);
      addMesh(group, rockCapGeo, dockPostMat, side * 18.2, 3.25, z - 0.8);
    }
  }

  // Multi-Part Buoyant Ocean Research Upload Dock at south bay
  const dockGroup = new THREE.Group();
  dockGroup.position.set(TIDE_DOCK.x, 0, TIDE_DOCK.z);
  group.add(dockGroup);
  for (const px of [-1.75, 1.75]) {
    addMesh(dockGroup, box(0.65, 0.34, 3.45), floatMat, px, 0.14, 0);
    addMesh(dockGroup, cyl(0.14, 0.16, 0.65, 8), dockPostMat, px, 0.45, -1.35);
    addMesh(dockGroup, cyl(0.14, 0.16, 0.65, 8), dockPostMat, px, 0.45, 1.35);
  }
  addMesh(dockGroup, box(3.9, 0.18, 3.25), dockDeckMat, 0, 0.16, 0);
  addMesh(dockGroup, box(3.6, 0.06, 2.95), dockPostMat, 0, 0.25, 0);
  // Upload telemetry console & twin signal antenna masts
  addMesh(dockGroup, box(1.48, 1.45, 0.56), dockPostMat, 0, 0.94, 1.55);
  addMesh(dockGroup, box(1.05, 0.52, 0.1), cyanBeaconMat, 0, 1.2, 1.24);
  for (const mx of [-0.54, 0.54]) {
    addMesh(dockGroup, cyl(0.06, 0.08, 0.9, 8), dockDeckMat, mx, 2.05, 1.55);
    addMesh(dockGroup, gemGeo, amberRingMat, mx, 2.55, 1.55).scale.setScalar(0.32);
  }
  const dockRing = addMesh(dockGroup, torus(1.45, 0.1), amberRingMat, 0, 0.3, 0);
  dockRing.rotation.x = -Math.PI / 2;

  // Five Reef Sample Stations: distinct geometry signatures inside original footprint (<= 0.82)
  const shellGeo = track(new THREE.SphereGeometry(0.28, 12, 8));
  const frondGeo = cone(0.14, 0.56, 6);
  const branchGeo = cyl(0.075, 0.12, 0.48, 7);
  const poolGeo = torus(0.34, 0.075);
  const basinGeo = cyl(0.24, 0.42, 0.24, 6);
  const sonarCoreGeo = track(new THREE.OctahedronGeometry(0.18, 0));
  const ringGeo = torus(1.3, 0.09);
  const baseGeo = cyl(0.68, 0.84, 0.34, 12);
  const baseCollarGeo = cyl(0.56, 0.64, 0.08, 12);

  const sampleNodes = TIDE_SAMPLES.map((sample) => {
    const node = new THREE.Group();
    node.position.set(sample.x, sample.y, sample.z);
    group.add(node);

    addMesh(node, baseGeo, rockMat, 0, 0.17, 0);
    addMesh(node, baseCollarGeo, dockPostMat, 0, 0.35, 0);
    const halo = addMesh(node, ringGeo, amberRingMat, 0, 0.4, 0);
    halo.rotation.x = -Math.PI / 2;

    const landmark = new THREE.Group();
    landmark.name = 'reef-landmark-' + sample.id;
    node.add(landmark);
    switch (sample.id) {
      case 'shell-shelf':
        for (const x of [-0.22, 0, 0.22]) {
          const shell = addMesh(landmark, shellGeo, dockDeckMat, x, 0.46, 0);
          shell.scale.set(0.7, 0.48, 1.02);
          shell.rotation.z = x * 1.6;
        }
        break;
      case 'kelp-bed':
        for (const x of [-0.26, 0, 0.26]) {
          const frond = addMesh(landmark, frondGeo, kelpTealMat, x, 0.62, 0);
          frond.rotation.z = -x * 1.35;
        }
        break;
      case 'coral-ridge':
        for (const x of [-0.24, 0, 0.24]) {
          const arm = addMesh(landmark, branchGeo, coralPinkMat, x, 0.58, 0);
          arm.rotation.z = -x * 2;
        }
        break;
      case 'tide-pool': {
        const pool = addMesh(landmark, poolGeo, kelpTealMat, 0, 0.46, 0);
        pool.rotation.x = -Math.PI / 2;
        const water = addMesh(landmark, shellGeo, cyanBeaconMat, 0, 0.44, 0);
        water.scale.y = 0.18;
        break;
      }
      case 'deep-basin':
        addMesh(landmark, basinGeo, dockPostMat, 0, 0.45, 0);
        addMesh(landmark, sonarCoreGeo, cyanBeaconMat, 0, 0.68, 0);
        break;
    }

    const crystal = addMesh(node, gemGeo, cyanBeaconMat, 0, 1.18, 0);
    crystal.name = 'reef-status-' + sample.id;

    return { id: sample.id, halo, crystal, phase: Math.abs(sample.x + sample.z) * 0.25 };
  });

  return {
    group,
    update(s: TideSurveyState, time: number) {
      for (const node of sampleNodes) {
        const scanned = s.scanned.includes(node.id);
        node.halo.material = scanned ? emeraldDoneMat : amberRingMat;
        node.crystal.material = scanned ? emeraldDoneMat : cyanBeaconMat;
        node.crystal.scale.setScalar(scanned ? 0.58 : 1);
        node.crystal.rotation.y = time * (scanned ? 0.5 : 1.6) + node.phase;
        node.crystal.position.y = (scanned ? 0.84 : 1.18) + Math.sin(time * 2.4 + node.phase) * 0.12;
      }
      dockRing.material = allTideSamples(s) ? emeraldDoneMat : amberRingMat;
    },
    dispose() {
      group.removeFromParent();
      for (const r of resources) r.dispose();
    }
  };
}

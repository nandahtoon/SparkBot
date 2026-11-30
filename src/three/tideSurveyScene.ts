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
  const mat = (color: number, emissive = 0, roughness = 0.65) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        emissive,
        emissiveIntensity: emissive ? 0.5 : 0
      })
    );

  const sandMat = mat(0x74a39e, 0, 0.85);
  const rockMat = mat(0x284e68, 0, 0.78);
  const coralPinkMat = mat(0xf472b6, 0x9d174d, 0.55);
  const kelpTealMat = mat(0x2dd4bf, 0x0f766e, 0.6);
  const dockDeckMat = mat(0xdff6ff, 0, 0.45);
  const dockPostMat = mat(0x163952, 0, 0.55);
  const cyanBeaconMat = mat(0x38bdf8, 0x0ea5e9, 0.35);
  const amberRingMat = mat(0xfcd34d, 0xd97706, 0.35);
  const emeraldDoneMat = mat(0x4ade80, 0x16a34a, 0.35);

  const box = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const cyl = (rTop: number, rBot: number, h: number, seg = 12) =>
    track(new THREE.CylinderGeometry(rTop, rBot, h, seg));
  const cone = (r: number, h: number, seg = 6) => track(new THREE.ConeGeometry(r, h, seg));
  const torus = (r: number, tube: number) => track(new THREE.TorusGeometry(r, tube, 8, 24));
  const gemGeo = track(new THREE.OctahedronGeometry(0.58, 0));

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

  // Perimeter coral spires and reef rocks framing the bay without obstructing navigation
  const rockGeo = cyl(1.1, 1.55, 3.2, 7);
  const kelpGeo = cone(0.38, 2.5, 5);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 4 - i * 3.1;
    addMesh(group, kelpGeo, i % 3 === 0 ? coralPinkMat : kelpTealMat, side * 16.5, 1.25, z);
    if (i % 3 === 0) {
      addMesh(group, rockGeo, rockMat, side * 18.2, 1.5, z - 0.8);
    }
  }

  // Research Upload Dock at south bay
  const dockGroup = new THREE.Group();
  dockGroup.position.set(TIDE_DOCK.x, 0, TIDE_DOCK.z);
  group.add(dockGroup);
  addMesh(dockGroup, box(3.8, 0.16, 3.2), dockDeckMat, 0, 0.08, 0);
  addMesh(dockGroup, box(1.3, 1.5, 0.5), dockPostMat, 0, 0.85, 1.55);
  const dockRing = addMesh(dockGroup, torus(1.45, 0.1), amberRingMat, 0, 0.22, 0);
  dockRing.rotation.x = -Math.PI / 2;

  // Five Reef Sample Stations
  const ringGeo = torus(1.3, 0.09);
  const baseGeo = cyl(0.65, 0.82, 0.34, 12);
  const sampleNodes = TIDE_SAMPLES.map((sample) => {
    const node = new THREE.Group();
    node.position.set(sample.x, sample.y, sample.z);
    group.add(node);

    addMesh(node, baseGeo, rockMat, 0, 0.17, 0);
    const halo = addMesh(node, ringGeo, amberRingMat, 0, 0.38, 0);
    halo.rotation.x = -Math.PI / 2;
    const crystal = addMesh(node, gemGeo, cyanBeaconMat, 0, 1.15, 0);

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
        node.crystal.position.y = (scanned ? 0.82 : 1.15) + Math.sin(time * 2.4 + node.phase) * 0.12;
      }
      dockRing.material = allTideSamples(s) ? emeraldDoneMat : amberRingMat;
    },
    dispose() {
      group.removeFromParent();
      for (const r of resources) r.dispose();
    }
  };
}

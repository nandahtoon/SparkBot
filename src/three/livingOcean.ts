import * as THREE from 'three';
import type { OceanZone } from '../game/oceanPresentation';
import { TRACK_START_Z, TRACK_TILE_SPACING } from '../game/trackSurface';
import type { JourneyPreview } from '../game/journey';

type Own = <T extends { dispose: () => void }>(item: T) => T;

export function oceanTrackStyle(zone: OceanZone | undefined) {
  switch (zone) {
    case 'reef':
      return { deck: 0x5aa69e, trim: 0x86efac, deckWidth: 3.5 };
    case 'signal':
      return { deck: 0x3b7696, trim: 0xffd166, deckWidth: 3.2 };
    case 'beacon':
      return { deck: 0x577c95, trim: 0xc4b5fd, deckWidth: 3.2 };
    default:
      return { deck: 0xc9a575, trim: 0x2dd4bf, deckWidth: 3.45 };
  }
}

export function createLivingOcean(own: Own) {
  const root = new THREE.Group();
  root.name = 'living-ocean';
  root.visible = false;

  const box = own(new THREE.BoxGeometry(1, 1, 1));
  const ball = own(new THREE.SphereGeometry(1, 12, 8));
  const cone = own(new THREE.ConeGeometry(1, 1, 8));
  const cylinder = own(new THREE.CylinderGeometry(1, 1, 1, 12));
  const torus = own(new THREE.TorusGeometry(1, 0.14, 8, 20));

  const mat = (c: number, roughness = 0.72, metalness = 0.18, emissive = 0) =>
    own(
      new THREE.MeshStandardMaterial({
        color: c,
        roughness,
        metalness,
        emissive,
        emissiveIntensity: emissive ? 0.45 : 0
      })
    );

  const white = mat(0xfbf5e6, 0.65, 0.15);
  const blue = mat(0x176e8e, 0.48, 0.35);
  const darkHull = mat(0x16415c, 0.5, 0.42);
  const teal = mat(0x40c9bc, 0.4, 0.2, 0x0d9488);
  const coral = mat(0xff8e78, 0.75, 0.08);
  const gold = mat(0xfbd36b, 0.35, 0.35, 0xd97706);
  const green = mat(0x359f87, 0.78, 0.08);

  const add = (
    g: THREE.Group,
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    g.add(mesh);
    return mesh;
  };

  const zones: Record<OceanZone, THREE.Group> = {
    sampling: new THREE.Group(),
    reef: new THREE.Group(),
    signal: new THREE.Group(),
    beacon: new THREE.Group()
  };
  for (const [name, g] of Object.entries(zones)) {
    g.name = 'ocean-zone-' + name;
    root.add(g);
    g.visible = false;
  }

  // Upgraded Research Survey Vessels (tapered prow, hull bumper stripe, wheelhouse, mast)
  const vessel = (g: THREE.Group, x: number, z: number, hullMat: THREE.Material) => {
    const boat = new THREE.Group();
    boat.position.set(x, -3.05, z);
    g.add(boat);
    add(boat, ball, hullMat, 0, 0, 0, 0.85, 0.45, 1.9);
    const prow = add(boat, cone, hullMat, 0, 0.08, 1.85, 0.72, 0.9, 0.6);
    prow.rotation.x = Math.PI / 2;
    add(boat, box, darkHull, 0, 0.24, 0.05, 1.48, 0.14, 2.35);
    add(boat, box, white, 0, 0.54, 0.08, 1.12, 0.56, 1.35);
    add(boat, box, blue, 0, 0.58, 0.78, 0.84, 0.28, 0.06);
    add(boat, box, gold, 0, 0.86, 0.08, 1.24, 0.12, 1.46);
    add(boat, cylinder, white, 0, 1.26, -0.25, 0.07, 0.72, 0.07);
    add(boat, ball, gold, 0, 1.66, -0.25, 0.14, 0.14, 0.14);
    return boat;
  };
  const boats = [vessel(zones.sampling, -6.9, -11, teal), vessel(zones.signal, 7, -19, gold)];

  for (const side of [-1, 1]) {
    const x = side * 7.5;
    const z = side < 0 ? -12 : -23;
    const reef = zones.reef;
    for (let i = 0; i < 4; i++) {
      const b = add(reef, ball, i % 2 ? teal : coral, x + (i % 2) * 1.15, -3.15, z - i * 0.8, 1.1, 0.55, 0.9);
      for (let j = 0; j < 2; j++) {
        const branch = add(
          reef,
          cone,
          i % 2 ? green : coral,
          b.position.x + (j - 0.5) * 0.55,
          -2.65,
          z - i * 0.8,
          0.22,
          1.35,
          0.22
        );
        branch.rotation.z = (j - 0.5) * 0.65;
      }
    }

    // Floating Sampling Station Pod with twin pontoons, viewport bezel & beacon mast
    const station = zones.sampling;
    const stGroup = new THREE.Group();
    stGroup.position.set(x, 0, z);
    station.add(stGroup);
    for (const dz of [-0.95, 0.95]) {
      add(stGroup, box, gold, 0, -2.98, dz, 3.6, 0.45, 0.72);
    }
    add(stGroup, box, blue, 0, -2.6, 0, 3.45, 0.36, 3.05);
    add(stGroup, box, white, 0, -1.65, 0, 2.6, 1.58, 2.0);
    add(stGroup, box, teal, 0, -0.78, 0, 3.05, 0.24, 2.42);
    add(stGroup, box, blue, 0, -1.55, 1.03, 1.9, 0.74, 0.08);
    add(stGroup, cylinder, white, 0, -0.25, 0, 0.1, 0.85, 0.1);
    add(stGroup, ball, gold, 0, 0.24, 0, 0.22, 0.22, 0.22);

    // Signal Zone Relay Buoy Towers with pontoon ring & beacon lantern
    const signal = zones.signal;
    const sigGroup = new THREE.Group();
    sigGroup.position.set(x, 0, z);
    signal.add(sigGroup);
    add(sigGroup, cylinder, blue, 0, -2.85, 0, 1.35, 0.52, 1.35);
    add(sigGroup, cylinder, white, 0, -1.15, 0, 0.36, 3.3, 0.36);
    const sigRing = add(sigGroup, torus, gold, 0, -0.45, 0, 0.75, 0.75, 0.45);
    sigRing.rotation.x = Math.PI / 2;
    add(sigGroup, box, blue, 0, 0.55, 0, 1.65, 0.4, 0.68);
    add(sigGroup, ball, gold, 0, 0.92, 0, 0.34, 0.34, 0.34);
  }

  // Final station: keep zones.beacon.children.length === 4 and total meshes <= 24 per livingOcean.test.ts!
  const beacon = zones.beacon;
  const tower = (name: string, x: number, z: number) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, 0, z);
    beacon.add(g);
    add(g, cylinder, blue, 0, -2.85, 0, 2.4, 0.65, 2.4);
    return g;
  };
  const lighthouse = tower('beacon-lighthouse', 8, -36);
  add(lighthouse, cylinder, white, 0, -0.1, 0, 0.85, 5, 0.85);
  for (const y of [-1.4, 0.65]) add(lighthouse, cylinder, coral, 0, y, 0, 0.88, 0.5, 0.88);
  add(lighthouse, cylinder, blue, 0, 2.45, 0, 1.35, 0.24, 1.35);
  add(lighthouse, cylinder, gold, 0, 2.85, 0, 0.82, 0.65, 0.82);
  add(lighthouse, cone, blue, 0, 3.6, 0, 1.25, 0.9, 1.25);

  const observatory = tower('beacon-observatory', -8, -39);
  add(observatory, box, white, 0, -1.55, 0, 3.1, 1.9, 2.7);
  add(observatory, box, teal, 0, -1.25, 1.36, 1.7, 0.65, 0.08);
  for (const x of [-1.15, 1.15]) add(observatory, box, blue, x, -0.03, 0, 0.36, 1.6, 0.5);
  add(observatory, cylinder, blue, 0, 0.7, 0, 1.9, 0.24, 1.9);
  add(observatory, ball, teal, 0, 1.22, 0, 1.52, 0.85, 1.52);
  add(observatory, cylinder, white, 0, 2.2, 0, 0.12, 1.2, 0.12);
  add(observatory, ball, gold, 0, 2.9, 0, 0.25, 0.25, 0.25);

  // Two low floating approach markers stay well outside the playable deck.
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.name = 'beacon-approach-' + side;
    g.position.set(side * 5.8, 0, -29);
    beacon.add(g);
    add(g, cylinder, blue, 0, -3, 0, 0.85, 0.55, 0.85);
    add(g, box, white, 0, -1.8, 0, 0.25, 2.2, 0.25);
    add(g, box, teal, 0, -0.6, 0, 0.85, 0.3, 0.55);
  }

  // Stylized Ocean Fish School outside the route corridor
  const fish = new THREE.Group();
  fish.name = 'ocean-fish-school';
  root.add(fish);
  const fishMeshes: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Group();
    fish.add(f);
    add(f, ball, i % 2 ? gold : teal, 0, 0, 0, 0.43, 0.16, 0.19);
    const tail = add(f, cone, i % 2 ? gold : teal, -0.49, 0, 0, 0.23, 0.4, 0.18);
    tail.rotation.z = -Math.PI / 2;
    fishMeshes.push(f);
  }

  let active: OceanZone | undefined;
  return {
    root,
    zones,
    show(zone: OceanZone | undefined) {
      active = zone;
      root.visible = Boolean(zone);
      for (const [k, g] of Object.entries(zones)) g.visible = k === zone;
      fish.visible = zone === 'reef' || zone === 'sampling';
    },
    animate(t: number, reduced: boolean, eco: boolean) {
      if (!active) return;
      const time = reduced ? 0 : t;
      fish.visible = !eco && (active === 'reef' || active === 'sampling');
      for (let i = 0; i < fishMeshes.length; i++) {
        const f = fishMeshes[i];
        const a = time * 0.25 + i * 0.45;
        f.position.set(-6.5 + Math.sin(a) * 1.4, -3.24, -17 + Math.cos(a) * 3.0 + i * 0.4);
        f.rotation.y = Math.atan2(Math.sin(a) * 3, Math.cos(a) * 1.4);
      }
      for (const [i, b] of boats.entries()) {
        b.position.y = -3.05 + Math.sin(time * 1.3 + i) * 0.13;
        b.rotation.z = Math.sin(time * 0.9 + i) * 0.045;
      }
    }
  };
}

// Real-scale scenic next ocean route outside current playable tile coordinates.
export function createOceanDestinationPreview(next: JourneyPreview, currentLength: number) {
  const group = new THREE.Group();
  group.name = 'ocean-next-destination';
  group.position.set(6.6, -1.35, TRACK_START_Z - (currentLength - 1) * TRACK_TILE_SPACING - 4.6);

  const deck = new THREE.BoxGeometry(2.3, 0.25, 2.25);
  const float = new THREE.CylinderGeometry(1.15, 1.25, 0.55, 8);
  const gem = new THREE.OctahedronGeometry(0.24, 0);
  const box = new THREE.BoxGeometry(1, 1, 1);

  const deckMat = new THREE.MeshStandardMaterial({ color: 0x80c8c7, roughness: 0.75 });
  const floatMat = new THREE.MeshStandardMaterial({ color: 0xe9bb75, roughness: 0.85 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f4e5, roughness: 0.72 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x287890, roughness: 0.65 });
  const mark = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    group.add(m);
  };

  next.track.forEach((tile, i) => {
    if (tile.type === 'gap') return;
    const z = -i * 2.4;
    add(float, floatMat, 0, -1.7, z, 1.05, 1, 1);
    add(box, floatMat, 0, -0.8, z, 0.42, 1.35, 0.5);
    add(deck, deckMat, 0, 0, z);
    if (tile.crystal) add(gem, mark, 0, 0.56, z);
  });

  const z = -(next.track.length - 1) * 2.4 - 1.8;
  add(box, white, 0, 1.05, z, 3.3, 2, 1.9);
  add(box, roof, 0, 2.15, z, 3.65, 0.3, 2.25);
  add(box, mark, 0, 1.3, z + 1, 1.8, 0.62, 0.06);
  add(box, white, 1.4, 1.05, 0, 0.12, 2.1, 0.12);
  add(box, mark, 1.9, 1.92, 0, 0.9, 0.48, 0.1);
  return group;
}

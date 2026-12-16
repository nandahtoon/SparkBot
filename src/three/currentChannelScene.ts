import * as THREE from 'three';
import {
  CURRENT_GATES,
  CURRENT_DOCK,
  CURRENT_HALF_WIDTH,
  currentSignal,
  type CurrentState
} from '../game/spatialCurrent';

export function createCurrentChannelScene() {
  const group = new THREE.Group();
  group.visible = false;
  const resources: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(v: T) => {
    resources.push(v);
    return v;
  };
  const mat = (color: number, emissive = 0, roughness = 0.62, metalness = 0.28) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity: emissive ? 0.55 : 0
      })
    );

  const floor = mat(0x285c75, 0, 0.78, 0.12);
  const wall = mat(0x16334b, 0, 0.55, 0.45);
  const trimSteel = mat(0x1e293b, 0, 0.4, 0.72);
  const deck = mat(0x79b2ba, 0, 0.6, 0.2);
  const green = mat(0x49ffad, 0x0ca36b, 0.28, 0.25);
  const red = mat(0xff896b, 0xe34228, 0.28, 0.25);
  const blue = mat(0x38bdf8, 0x1374a1, 0.3, 0.28);
  const gold = mat(0xffd976, 0xb48727, 0.32, 0.4);

  const box = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const cyl = (rTop: number, rBot: number, h: number, seg = 8) =>
    track(new THREE.CylinderGeometry(rTop, rBot, h, seg));

  const mesh = (
    parent: THREE.Object3D,
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => {
    const v = new THREE.Mesh(g, m);
    v.position.set(x, y, z);
    parent.add(v);
    return v;
  };

  mesh(group, box(14.2, 1, 44), floor, 0, -0.5, -13);

  // Channel containment walls with coping ledges & ribbed architectural buttresses
  const buttressGeo = box(0.6, 3.4, 0.85);
  const wallCopingGeo = box(1.75, 0.22, 44.2);
  for (const sign of [-1, 1]) {
    const wallX = sign * (CURRENT_HALF_WIDTH + 1.55);
    mesh(group, box(1.5, 3.5, 44), wall, wallX, 1.6, -13);
    mesh(group, wallCopingGeo, trimSteel, wallX, 3.42, -13);
    for (let bz = 5; bz >= -31; bz -= 6) {
      mesh(group, buttressGeo, trimSteel, sign * (CURRENT_HALF_WIDTH + 0.85), 1.65, bz);
    }
  }

  const gateGeo = box(11.4, 0.22, 0.35);
  const postGeo = box(0.52, 4.05, 0.56);
  const postBaseGeo = box(0.86, 0.34, 0.86);
  const postCapGeo = cyl(0.28, 0.36, 0.28, 8);
  const signalGeo = track(new THREE.SphereGeometry(0.28, 12, 8));
  const signalHousingGeo = cyl(0.35, 0.35, 0.22, 12);

  // Shared geometry for color-independent signal symbols.
  const signBack = box(1.58, 1.18, 0.14);
  const stroke = box(1, 0.13, 0.14);
  const identityPip = box(0.24, 0.2, 0.12);

  const gates = CURRENT_GATES.map((g, index) => {
    const safe = mesh(group, box(10.9, 0.08, 3.6), deck, 0, 0.04, g.z + 2.25);
    const gate = new THREE.Group();
    gate.name = 'current-gate-' + g.id;
    gate.position.z = g.z;
    group.add(gate);

    for (const x of [-5.6, 5.6]) {
      mesh(gate, postBaseGeo, trimSteel, x, 0.17, 0);
      mesh(gate, postGeo, wall, x, 2.02, 0);
      mesh(gate, postCapGeo, trimSteel, x, 4.4, 0);
    }
    mesh(gate, box(11.8, 0.44, 0.64), wall, 0, 4.05, 0);
    mesh(gate, box(11.9, 0.14, 0.72), trimSteel, 0, 4.3, 0);

    const bars = [0.6, 1.4, 2.2].map((y) => mesh(gate, gateGeo, red, 0, y, 0));
    const signals = [-3.8, 3.8].map((x) => {
      const housing = mesh(gate, signalHousingGeo, trimSteel, x, 3.4, 0.12);
      housing.rotation.x = Math.PI / 2;
      return mesh(gate, signalGeo, red, x, 3.4, 0.22);
    });

    const sign = new THREE.Group();
    sign.name = 'current-signal-' + g.id;
    sign.position.set(0, 3.12, 0.42);
    gate.add(sign);
    mesh(sign, signBack, trimSteel, 0, 0, 0);

    const symbol = (
      name: string,
      material: THREE.Material,
      segments: readonly (readonly [number, number, number, number])[]
    ) => {
      const symbolGroup = new THREE.Group();
      symbolGroup.name = 'current-' + name + '-' + g.id;
      sign.add(symbolGroup);
      for (const [x, y, angle, length] of segments) {
        const segment = mesh(symbolGroup, stroke, material, x, y, 0.12);
        segment.scale.x = length;
        segment.rotation.z = angle;
      }
      return symbolGroup;
    };

    const wait = symbol('wait', red, [
      [0, 0, Math.PI / 4, 0.86],
      [0, 0, -Math.PI / 4, 0.86]
    ]);
    const go = symbol('go', green, [
      [-0.2, 0.12, Math.PI / 4, 0.58],
      [0.2, 0.12, -Math.PI / 4, 0.58],
      [0, -0.13, Math.PI / 2, 0.55]
    ]);
    const done = symbol('done', green, [
      [-0.18, -0.12, -Math.PI / 4, 0.37],
      [0.1, 0.02, Math.PI / 4, 0.7]
    ]);
    wait.visible = true;
    go.visible = false;
    done.visible = false;

    const identity = new THREE.Group();
    identity.name = 'current-identity-' + g.id;
    gate.add(identity);
    for (let i = 0; i <= index; i++) {
      mesh(identity, identityPip, [blue, gold, deck][index], (i - index / 2) * 0.36, 4.05, 0.37);
    }

    return { g, bars, signals, safe, wait, go, done };
  });

  const arrows: THREE.Mesh[] = [];
  const arrowGeo = track(new THREE.ConeGeometry(0.34, 0.9, 3));
  for (let z = -2; z > -30; z -= 2.5) {
    for (const x of [-3.7, 3.7]) {
      const v = mesh(group, arrowGeo, blue, x, 0.16, z);
      v.rotation.x = -Math.PI / 2;
      arrows.push(v);
    }
  }

  // Multi-Part Tide Lock Supply Terminal Dock at north end of channel
  const dock = new THREE.Group();
  dock.position.set(CURRENT_DOCK.x, 0, CURRENT_DOCK.z);
  group.add(dock);
  mesh(dock, box(5.4, 0.18, 3.6), deck, 0, 0.09, 0);
  mesh(dock, box(5.6, 0.08, 3.8), trimSteel, 0, 0.04, 0);
  mesh(dock, box(1.95, 1.45, 1.15), gold, 0, 0.8, -1.15);
  mesh(dock, box(2.25, 0.18, 1.35), trimSteel, 0, 1.56, -1.15);
  for (const bx of [-2.35, 2.35]) {
    mesh(dock, cyl(0.14, 0.18, 0.65, 8), trimSteel, bx, 0.42, 1.35);
    mesh(dock, cyl(0.14, 0.18, 1.45, 8), trimSteel, bx, 0.78, -1.15);
    mesh(dock, cyl(0.1, 0.1, 0.22, 8), blue, bx, 1.58, -1.15);
  }
  const ring = mesh(dock, track(new THREE.TorusGeometry(1.8, 0.09, 8, 32)), blue, 0, 0.25, 0);
  ring.rotation.x = -Math.PI / 2;

  return {
    group,
    update(s: CurrentState, seconds: number) {
      for (const v of gates) {
        const passed = s.crossed.includes(v.g.id);
        const open = passed || currentSignal(v.g, seconds).open;
        for (const bar of v.bars) {
          bar.visible = !open;
        }
        for (const light of v.signals) light.material = open ? green : red;
        v.safe.material = passed ? green : deck;
        v.wait.visible = !open;
        v.go.visible = open && !passed;
        v.done.visible = passed;
      }
      for (const arrow of arrows) {
        arrow.rotation.x = Math.sin(seconds * 0.8 + arrow.position.z * 0.13) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      ring.material = s.crossed.length === CURRENT_GATES.length ? green : blue;
    },
    dispose() {
      group.removeFromParent();
      for (const r of resources) r.dispose();
    }
  };
}

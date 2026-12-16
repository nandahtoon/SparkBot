import * as THREE from 'three';
import { createAquaForm } from './aquaForm';
import {
  AQUA_DOCK,
  AQUA_TARGETS,
  AQUA_COLUMNS,
  AQUA_HEIGHTS,
  type AquaState
} from '../game/spatialAqua';

export function createAquaScene(robotRoot: THREE.Group) {
  const group = new THREE.Group();
  group.visible = false;
  const aquaForm = createAquaForm(robotRoot);
  const form = aquaForm.group;
  const resources: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(v: T) => {
    resources.push(v);
    return v;
  };
  const mat = (color: number, glow = 0, roughness = 0.6, metalness = 0.22) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive: glow,
        emissiveIntensity: glow ? 0.45 : 0
      })
    );

  const dark = mat(0x153c56, 0, 0.48, 0.52);
  const sand = mat(0x759d9a, 0, 0.86, 0.06);
  const rock = mat(0x294b67, 0, 0.78, 0.12);
  const pink = mat(0xe88aaf, 0, 0.55, 0.12);
  const teal = mat(0x35cccd, 0x139db0, 0.35, 0.25);
  const yellow = mat(0xffdc77, 0xb48727, 0.32, 0.35);
  const green = mat(0x6effbc, 0x18a45e, 0.32, 0.25);
  const white = mat(0xd2f5ff, 0, 0.4, 0.28);
  const floatMat = mat(0xf59e42, 0, 0.58, 0.24);

  const box = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const cylinder = (a: number, b: number, h: number, seg = 10) =>
    track(new THREE.CylinderGeometry(a, b, h, seg));
  const mesh = (
    p: THREE.Object3D,
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => {
    const v = new THREE.Mesh(g, m);
    v.position.set(x, y, z);
    p.add(v);
    return v;
  };

  mesh(group, box(62, 1, 70), sand, 0, -0.5, -12);

  // Sculpt three continuous faceted rock strata inside the original column footprint (children.length === 3).
  const reefStone = mat(0x406878, 0, 0.74, 0.14);
  const reefCap = mat(0x557f86, 0, 0.7, 0.14);
  for (const [i, c] of AQUA_COLUMNS.entries()) {
    const column = new THREE.Group();
    column.name = 'aqua-reef-column-' + i;
    column.position.set(c.x, 0, c.z);
    group.add(column);
    const radii = [c.r, c.r * 0.9, c.r * 0.96, c.r * 0.84];
    const levels = [0, ...AQUA_HEIGHTS.slice(1), 8];
    for (let j = 0; j < 3; j++) {
      const h = levels[j + 1] - levels[j];
      mesh(column, cylinder(radii[j + 1], radii[j], h, 8), [rock, reefStone, reefCap][j], 0, levels[j] + h / 2, 0);
    }
  }

  const archGeo = track(new THREE.TorusGeometry(3.4, 0.65, 8, 24, Math.PI));
  mesh(group, archGeo, dark, -9, 0, -21);
  mesh(group, archGeo, dark, 10, 0, -22);
  const leaf = track(new THREE.ConeGeometry(0.34, 2.3, 6));
  for (let i = 0; i < 24; i++) {
    const x = i % 2 ? -17 : 17;
    const z = 4 - Math.floor(i / 2) * 3.2;
    mesh(group, leaf, i % 3 ? teal : pink, x, 1.15, z);
  }

  // Multi-Part Aqua Submersible Launch & Upload Dock
  const dock = new THREE.Group();
  dock.position.set(AQUA_DOCK.x, 0, AQUA_DOCK.z);
  group.add(dock);
  for (const px of [-1.62, 1.62]) {
    mesh(dock, box(0.62, 0.34, 3.25), floatMat, px, 0.14, 0);
    mesh(dock, cylinder(0.12, 0.15, 0.58, 8), dark, px, 0.44, -1.25);
    mesh(dock, cylinder(0.12, 0.15, 0.58, 8), dark, px, 0.44, 1.25);
  }
  mesh(dock, box(3.6, 0.18, 3.05), white, 0, 0.14, 0);
  mesh(dock, box(1.38, 1.45, 0.54), dark, 0, 0.9, 1.55);
  mesh(dock, box(0.95, 0.48, 0.1), teal, 0, 1.18, 1.26);
  for (const mx of [-0.5, 0.5]) {
    mesh(dock, cylinder(0.06, 0.08, 0.72, 8), white, mx, 1.98, 1.55);
  }
  const ring = track(new THREE.TorusGeometry(1.35, 0.1, 8, 24));
  const dockRing = mesh(dock, ring, yellow, 0, 0.28, 0);
  dockRing.rotation.x = -Math.PI / 2;

  const gem = track(new THREE.IcosahedronGeometry(0.54, 0));
  const cradleGeo = cylinder(0.32, 0.46, 0.24, 8);
  const cradleRingGeo = track(new THREE.TorusGeometry(0.48, 0.04, 6, 16));
  const observeDomeGeo = cylinder(0.46, 0.56, 0.72, 12);

  // Geometry encodes elevation independently of color: circle (32) / hexagon (6) / square (4).
  const depthOutlines = [32, 6, 4].map((segments) =>
    track(new THREE.TorusGeometry(1.05, 0.065, 6, segments))
  );
  const mastBand = track(new THREE.TorusGeometry(0.19, 0.045, 6, 12));
  const mastGeo = cylinder(0.055, 0.065, 1, 8);

  const sites = AQUA_TARGETS.map((t) => {
    const g = new THREE.Group();
    g.name = 'aqua-station-' + t.id;
    g.position.set(t.x, t.y, t.z);
    group.add(g);

    const tier = AQUA_HEIGHTS.findIndex((h) => h === t.y);
    const outline = mesh(g, depthOutlines[tier], white, 0, 0.12, 0);
    outline.name = 'aqua-depth-outline-' + t.id;
    outline.rotation.x = -Math.PI / 2;

    // Sensor cradle pedestal under the floating status ring & marker
    mesh(g, cradleGeo, dark, 0, 0.2, 0);
    const cradleRim = mesh(g, cradleRingGeo, white, 0, 0.34, 0);
    cradleRim.rotation.x = -Math.PI / 2;

    const halo = mesh(g, ring, t.kind === 'observe' ? teal : yellow, 0, 0.7, 0);
    halo.rotation.x = -Math.PI / 2;
    halo.name = 'aqua-status-' + t.id;

    const marker = mesh(
      g,
      t.kind === 'observe' ? observeDomeGeo : gem,
      t.kind === 'observe' ? teal : pink,
      0,
      1.05,
      0
    );
    marker.name = 'aqua-marker-' + t.id;

    if (t.y > 0) {
      const mast = mesh(group, mastGeo, white, t.x, t.y / 2, t.z);
      mast.scale.y = t.y;
      mast.name = 'aqua-depth-mast-' + t.id;
      for (let i = 0; i < tier; i++) {
        const band = mesh(group, mastBand, white, t.x, AQUA_HEIGHTS[i] + 0.35, t.z);
        band.name = 'aqua-depth-band-' + t.id + '-' + i;
        band.rotation.x = -Math.PI / 2;
      }
    }
    return { id: t.id, kind: t.kind, halo, marker };
  });

  return {
    group,
    form,
    update(s: AquaState, time: number, surging = false) {
      aquaForm.update(group.visible && s.active, time, surging && !s.uploaded);
      for (const t of sites) {
        const complete = s.recorded.includes(t.id);
        t.halo.material = complete ? green : t.kind === 'observe' ? teal : yellow;
        t.marker.visible = !complete || t.kind === 'observe';
        t.marker.rotation.y = time * 0.7;
      }
      dockRing.material = s.recorded.length === AQUA_TARGETS.length ? green : yellow;
    },
    hide() {
      group.visible = false;
      aquaForm.hide();
    },
    dispose() {
      aquaForm.dispose();
      group.removeFromParent();
      for (const r of resources) r.dispose();
    }
  };
}

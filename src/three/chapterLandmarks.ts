import * as THREE from 'three';
import type { BiomeId } from '../game/biomes';

export function createChapterLandmarks(
  trackDisposable: <T extends { dispose: () => void }>(item: T) => T
) {
  const groups: Partial<Record<BiomeId, THREE.Group>> = {};
  const animation: { mesh: THREE.Object3D; base: number; phase: number; spin?: number }[] = [];

  const box = trackDisposable(new THREE.BoxGeometry(1, 1, 1));
  const column = trackDisposable(new THREE.CylinderGeometry(0.7, 1, 1, 8));
  const hexPrism = trackDisposable(new THREE.CylinderGeometry(0.85, 1, 1, 6));
  const crystal = trackDisposable(new THREE.OctahedronGeometry(1, 0));
  const ring = trackDisposable(new THREE.TorusGeometry(1, 0.13, 8, 24));
  const cone = trackDisposable(new THREE.ConeGeometry(0.8, 1, 8));

  const mat = (
    color: number,
    emissive = 0,
    roughness = 0.68,
    metalness = 0.25,
    emissiveIntensity = 0.35
  ) =>
    trackDisposable(
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: emissive ? emissiveIntensity : 0,
        roughness,
        metalness
      })
    );

  const metal = mat(0x64748b, 0, 0.42, 0.72);
  const darkSteel = mat(0x334155, 0, 0.48, 0.68);
  const orange = mat(0xfbbf24, 0xd97706, 0.38, 0.4, 0.25);
  const cyanGlow = mat(0x38bdf8, 0x0ea5e9, 0.24, 0.25, 0.65);
  const sand = mat(0xc89b60, 0, 0.85, 0.08);
  const rock = mat(0x96653d, 0, 0.88, 0.06);
  const green = mat(0x285e54, 0, 0.76, 0.12);
  const gem = mat(0x7cead3, 0x159d8c, 0.2, 0.2, 0.55);
  const purple = mat(0x4c3f66, 0, 0.52, 0.52);
  const pink = mat(0xf472b6, 0xbe185d, 0.24, 0.25, 0.55);
  const solar = mat(0x1e4d78, 0x0c4a6e, 0.22, 0.55, 0.22);
  const white = mat(0xeef4f8, 0, 0.45, 0.22);
  const floatMat = mat(0xf59e42, 0, 0.56, 0.28);

  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  };

  const biomes: readonly BiomeId[] = [
    'skyport_canyon',
    'solar_dunes',
    'aurora_glade',
    'reactor_citadel',
    'energy_valley',
    'ocean_discovery'
  ];

  for (const id of biomes) {
    const g = new THREE.Group();
    g.name = 'chapter-landmarks-' + id;
    g.visible = false;
    groups[id] = g;

    for (const side of [-1, 1] as const) {
      const x = side * 8.5;
      const z = side < 0 ? -12 : -28;

      if (id === 'skyport_canyon') {
        // Multi-part Salvage Gantry Crane + Cargo Stack
        const gantry = new THREE.Group();
        for (const dx of [-1.6, 1.6]) {
          add(gantry, box, darkSteel, x + dx, -3.0, z, 0.95, 0.42, 0.95); // footing
          add(gantry, box, metal, x + dx, -0.25, z, 0.52, 5.4, 0.58); // upright
          add(gantry, box, orange, x + dx, 1.8, z, 0.62, 0.22, 0.68); // safety collar
        }
        // Overhead crane girder & crossbeam trim
        add(gantry, box, orange, x, 2.7, z, 4.3, 0.42, 0.8);
        add(gantry, box, darkSteel, x, 2.98, z, 4.1, 0.16, 0.62);
        // Hoist trolley + cable + suspended energy crate
        const trolley = add(gantry, box, darkSteel, x + side * 0.35, 2.38, z, 0.72, 0.26, 0.78);
        add(gantry, column, metal, trolley.position.x, 1.75, z, 0.08, 1.15, 0.08);
        const crate = add(gantry, box, cyanGlow, trolley.position.x, 1.05, z, 0.72, 0.62, 0.72);
        animation.push({ mesh: crate, base: crate.position.y, phase: side, spin: 0.35 });
        g.add(gantry);

        // Salvage Crate Stack + Beacon Pylon (keeps root children >= 6 and strictly outside |x| > 3)
        const stack = new THREE.Group();
        add(stack, box, darkSteel, x + side * 1.4, -2.65, z - 2.2, 2.1, 1.1, 2.1);
        add(stack, box, metal, x + side * 1.4, -1.75, z - 2.2, 1.45, 0.75, 1.45);
        add(stack, box, orange, x + side * 1.4, -1.75, z - 2.2, 1.52, 0.14, 1.52);
        g.add(stack);

        const beacon = new THREE.Group();
        add(beacon, column, darkSteel, x - side * 1.5, -2.55, z + 2.4, 0.52, 1.2, 0.52);
        const tip = add(beacon, crystal, orange, x - side * 1.5, -1.65, z + 2.4, 0.24, 0.36, 0.24);
        animation.push({ mesh: tip, base: tip.position.y, phase: side + 1.2, spin: 1.1 });
        g.add(beacon);
      } else if (id === 'solar_dunes') {
        // Stepped Sandstone Conduit Arch
        const arch = new THREE.Group();
        for (const dx of [-1.65, 1.65]) {
          add(arch, column, rock, x + dx, -2.7, z, 1.45, 0.95, 1.45);
          add(arch, column, sand, x + dx, -0.35, z, 0.95, 4.4, 0.95);
          add(arch, box, orange, x + dx, 1.35, z, 1.12, 0.22, 1.12);
        }
        add(arch, box, sand, x, 2.2, z, 4.4, 0.62, 1.25);
        add(arch, box, rock, x, 2.66, z, 3.6, 0.34, 1.02);
        const solarRing = add(arch, ring, orange, x, 1.05, z, 1.15, 1.15, 0.65);
        animation.push({ mesh: solarRing, base: solarRing.position.y, phase: side, spin: 0.45 });
        g.add(arch);

        // Stepped Dune Monolith Spire
        const monolith = new THREE.Group();
        add(monolith, hexPrism, rock, x + side * 2.9, -2.3, z - 3.8, 2.2, 2.2, 2.2);
        add(monolith, hexPrism, sand, x + side * 2.9, -0.5, z - 3.8, 1.35, 1.7, 1.35);
        add(monolith, cone, sand, x + side * 2.9, 0.75, z - 3.8, 1.1, 0.9, 1.1);
        g.add(monolith);

        // Solar Marker Cairn
        const cairn = new THREE.Group();
        add(cairn, hexPrism, rock, x - side * 1.9, -2.6, z + 2.5, 0.85, 1.1, 0.85);
        add(cairn, crystal, orange, x - side * 1.9, -1.65, z + 2.5, 0.28, 0.42, 0.28);
        g.add(cairn);
      } else if (id === 'aurora_glade') {
        // Clustered Hexagonal Basalt & Crystal Spires (5 clusters per side = 10 total)
        for (let i = 0; i < 5; i++) {
          const cluster = new THREE.Group();
          const cx = x + ((i % 3) - 1) * 1.35;
          const cz = z - Math.floor(i / 3) * 2.1;
          add(cluster, hexPrism, green, cx, -2.65, cz, 0.92, 1.1, 0.92);
          add(cluster, hexPrism, darkSteel, cx, -2.05, cz, 0.65, 0.35, 0.65);
          const spire = add(
            cluster,
            crystal,
            gem,
            cx,
            -0.3 + i * 0.16,
            cz,
            0.58,
            1.65 + i * 0.2,
            0.58
          );
          spire.rotation.z = (i - 2) * 0.12;
          const collar = add(cluster, ring, cyanGlow, cx, -1.55, cz, 0.68, 0.68, 0.45);
          collar.rotation.x = Math.PI / 2;
          animation.push({
            mesh: spire,
            base: spire.position.y,
            phase: i * 0.9 + side,
            spin: 0.4
          });
          g.add(cluster);
        }
      } else if (id === 'reactor_citadel') {
        // Armored Reactor Bastion Tower + Twin Flanking Fin Pylons
        const bastion = new THREE.Group();
        add(bastion, column, darkSteel, x, -2.75, z, 2.55, 1.0, 2.55);
        add(bastion, column, purple, x, -0.5, z, 1.95, 4.8, 1.95);
        for (let i = 0; i < 3; i++) {
          const hoop = add(bastion, ring, pink, x, -1.6 + i * 1.45, z, 1.85, 1.85, 0.65);
          hoop.rotation.x = Math.PI / 2;
        }
        // Armored vertical buttress ribs
        for (const rx of [-1.7, 1.7]) {
          add(bastion, box, darkSteel, x + rx, -0.8, z, 0.42, 3.6, 0.62);
        }
        const core = add(bastion, crystal, pink, x, 2.75, z, 0.8, 1.25, 0.8);
        animation.push({ mesh: core, base: core.position.y, phase: side, spin: 1.0 });
        g.add(bastion);

        // Twin Sentinel Conduits framing each bastion
        for (const dz of [-2.8, 2.8]) {
          const conduit = new THREE.Group();
          add(conduit, hexPrism, darkSteel, x + side * 2.1, -2.1, z + dz, 0.68, 2.2, 0.68);
          add(conduit, ring, pink, x + side * 2.1, -0.95, z + dz, 0.56, 0.56, 0.4);
          conduit.children[1].rotation.x = Math.PI / 2;
          const orb = add(conduit, crystal, cyanGlow, x + side * 2.1, -0.25, z + dz, 0.3, 0.45, 0.3);
          animation.push({ mesh: orb, base: orb.position.y, phase: side + dz, spin: 0.8 });
          g.add(conduit);
        }
      } else if (id === 'energy_valley') {
        // Solar Concentrator Collector Array + Energy Relay Box
        const tracker = new THREE.Group();
        add(tracker, hexPrism, darkSteel, x, -2.9, z, 1.3, 0.55, 1.3);
        add(tracker, column, white, x, -1.2, z, 0.55, 3.3, 0.55);
        add(tracker, box, metal, x, 0.38, z, 1.1, 0.35, 0.72); // pivot yoke

        const panelGroup = new THREE.Group();
        panelGroup.position.set(x, 0.85, z);
        panelGroup.rotation.z = side * 0.2;
        add(panelGroup, box, white, 0, 0, 0, 4.7, 0.14, 3.3); // outer frame
        add(panelGroup, box, solar, 0, 0.06, 0, 4.35, 0.12, 2.95); // photovoltaic cells
        for (let i = -1; i <= 1; i++) {
          add(panelGroup, box, white, i * 1.38, 0.13, 0, 0.08, 0.08, 3.0);
        }
        add(panelGroup, box, white, 0, 0.13, 0, 4.4, 0.08, 0.08);
        const collector = add(panelGroup, crystal, orange, 0, 0.65, 0, 0.28, 0.42, 0.28);
        animation.push({ mesh: collector, base: collector.position.y, phase: side, spin: 0.9 });
        tracker.add(panelGroup);
        g.add(tracker);

        // Ground Transformer Pod + Conduit Pylon
        const transformer = new THREE.Group();
        add(transformer, box, darkSteel, x + side * 1.9, -2.55, z - 2.6, 1.5, 0.9, 1.3);
        add(transformer, box, orange, x + side * 1.9, -2.02, z - 2.6, 1.2, 0.22, 1.0);
        add(transformer, column, metal, x + side * 1.9, -1.35, z - 2.6, 0.22, 1.2, 0.22);
        g.add(transformer);

        const pylon = new THREE.Group();
        add(pylon, column, white, x - side * 1.7, -2.2, z + 2.4, 0.38, 1.7, 0.38);
        add(pylon, ring, cyanGlow, x - side * 1.7, -1.25, z + 2.4, 0.46, 0.46, 0.35);
        pylon.children[1].rotation.x = Math.PI / 2;
        g.add(pylon);
      } else {
        // Ocean Discovery: Floating Research Pontoon Pod + Buoy Marker
        const pod = new THREE.Group();
        for (const dz of [-0.95, 0.95]) {
          add(pod, box, floatMat, x, -2.92, z + dz, 3.6, 0.65, 0.72); // twin pontoons
          add(pod, column, darkSteel, x - 1.1, -2.25, z + dz, 0.22, 0.85, 0.22);
          add(pod, column, darkSteel, x + 1.1, -2.25, z + dz, 0.22, 0.85, 0.22);
        }
        add(pod, box, darkSteel, x, -1.88, z, 3.3, 0.26, 2.75); // deck slab
        add(pod, box, white, x, -0.95, z, 2.85, 1.65, 2.25); // cabin hull
        add(pod, box, solar, x, -0.02, z, 3.25, 0.26, 2.55); // overhanging roof
        add(pod, box, gem, x, -0.92, z + 1.15, 1.65, 0.78, 0.09); // viewport window
        add(pod, box, orange, x, -0.92, z + 1.12, 1.82, 0.92, 0.05); // frame bezel
        add(pod, column, metal, x + side * 0.7, 0.65, z, 0.14, 1.2, 0.14); // mast
        const beacon = add(pod, crystal, orange, x + side * 0.7, 1.4, z, 0.32, 0.48, 0.32);
        animation.push({ mesh: beacon, base: beacon.position.y, phase: side, spin: 1.2 });
        g.add(pod);

        // Channel Marker Buoy + Reef Sensor Float
        const buoy = new THREE.Group();
        add(buoy, column, floatMat, x - side * 1.9, -2.85, z + 2.8, 0.88, 0.6, 0.88);
        add(buoy, cone, white, x - side * 1.9, -2.05, z + 2.8, 0.55, 1.1, 0.55);
        add(buoy, crystal, cyanGlow, x - side * 1.9, -1.3, z + 2.8, 0.24, 0.35, 0.24);
        g.add(buoy);

        const reefPod = new THREE.Group();
        add(reefPod, hexPrism, green, x + side * 1.8, -2.95, z - 2.7, 1.15, 0.85, 1.15);
        add(reefPod, crystal, gem, x + side * 1.8, -2.05, z - 2.7, 0.42, 0.85, 0.42);
        g.add(reefPod);
      }
    }
  }

  return {
    groups,
    show(id: BiomeId) {
      for (const [key, g] of Object.entries(groups)) {
        g.visible = key === id;
      }
    },
    animate(time: number, reduced: boolean) {
      for (const a of animation) {
        if (a.mesh.parent?.visible || a.mesh.parent?.parent?.visible) {
          a.mesh.position.y = a.base + (reduced ? 0 : Math.sin(time * 0.9 + a.phase) * 0.12);
          if (a.spin && !reduced) {
            a.mesh.rotation.y = time * a.spin + a.phase;
          }
        }
      }
    }
  };
}

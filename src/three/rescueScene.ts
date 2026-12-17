import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ProceduralTextures } from './materials';
import {
  RESCUE_PLATFORMS,
  RESCUE_RAMPS,
  RESCUE_SITES,
  type RescuePhase
} from '../game/spatialRescue';

export interface RescueScene {
  group: THREE.Group;
  applyTextures: (tex: ProceduralTextures) => void;
  update: (
    phase: RescuePhase,
    x: number,
    y: number,
    z: number,
    yaw: number,
    timeSec?: number,
    reducedMotion?: boolean
  ) => void;
  dispose: () => void;
}

export function createRescueScene(
  isSoftwareGl = false,
  tex?: ProceduralTextures
): RescueScene {
  const group = new THREE.Group();
  const resources: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(v: T) => {
    resources.push(v);
    return v;
  };
  const mat = (
    color: number,
    roughness = 0.45,
    metalness = 0.25,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) => track(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));

  const deckSlate = mat(0x31435e, 0.72, 0.24, { map: tex?.citadelDeck ?? null });
  const deckPlinth = mat(0x475e7d, 0.54, 0.34, { map: tex?.citadelDeck ?? null });
  const deckTrim = mat(0x64748b, 0.38, 0.54);
  const rampDeckMat = mat(0x425673, 0.48, 0.38);
  const gridLineMat = mat(0x38bdf8, 0.32, 0.2, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.52,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const violetGlow = mat(0xa78bfa, 0.28, 0.2, { emissive: 0x7c3aed, emissiveIntensity: 0.85 });
  const cyanGlow = mat(0x38bdf8, 0.25, 0.2, { emissive: 0x0ea5e9, emissiveIntensity: 0.92 });
  const amberGlow = mat(0xfbbf24, 0.3, 0.25, { emissive: 0xd97706, emissiveIntensity: 0.72 });
  const greenGlow = mat(0x34d399, 0.25, 0.2, { emissive: 0x10b981, emissiveIntensity: 1.0 });
  const redGlow = mat(0xfb7185, 0.28, 0.2, { emissive: 0xe11d48, emissiveIntensity: 0.9 });
  const yellow = mat(0xfbbf24, 0.4, 0.22);
  const blue = mat(0x38bdf8, 0.36, 0.25);
  const dark = mat(0x0f172a, 0.5, 0.48);
  const white = mat(0xe2e8f0, 0.42, 0.18);
  const green = mat(0x34d399, 0.35, 0.2);

  const box = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    m: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    shadow = false
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow && !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    parent.add(mesh);
    return mesh;
  };

  // 1. Citadel Relay Outpost Steel Courtyard Deck + Architectural Grid
  const floor = box(group, 96, 1.2, 108, deckSlate, 0, -0.6, -14, false);
  floor.castShadow = false;

  // Raised central courtyard pad + beveled perimeter safety curbs
  const courtyard = new THREE.Mesh(
    track(new RoundedBoxGeometry(28, 0.08, 34, 2, 0.03)),
    deckPlinth
  );
  courtyard.position.set(0, 0.02, -10);
  courtyard.receiveShadow = !isSoftwareGl;
  group.add(courtyard);

  for (const sx of [-14.08, 14.08]) {
    box(group, 0.26, 0.16, 34.4, deckTrim, sx, 0.08, -10, true);
    box(group, 0.08, 0.04, 33.6, violetGlow, sx, 0.17, -10, false);
  }

  // Recessed luminous circuit grid across the courtyard
  for (let gx = -12; gx <= 12; gx += 4) {
    box(group, 0.08, 0.02, 32, gridLineMat, gx, 0.062, -10);
  }
  for (let gz = 6; gz >= -26; gz -= 4) {
    box(group, 26, 0.02, 0.08, gridLineMat, 0, 0.062, gz);
  }

  // Stepped Flank Overlook Terraces & Walk-Up Ramps matching RESCUE_PLATFORMS / RESCUE_RAMPS
  for (const plat of RESCUE_PLATFORMS) {
    const pw = plat.maxX - plat.minX;
    const pd = plat.maxZ - plat.minZ;
    const cx = (plat.minX + plat.maxX) * 0.5;
    const cz = (plat.minZ + plat.maxZ) * 0.5;
    const platBody = new THREE.Mesh(
      track(new RoundedBoxGeometry(pw, plat.height, pd, 2, 0.08)),
      deckPlinth
    );
    platBody.position.set(cx, plat.height * 0.5, cz);
    platBody.castShadow = !isSoftwareGl;
    platBody.receiveShadow = !isSoftwareGl;
    const platTrim = box(group, pw + 0.1, 0.07, pd + 0.1, violetGlow, cx, plat.height - 0.06, cz, false);
    platTrim.receiveShadow = false;
    group.add(platBody);
  }

  for (const ramp of RESCUE_RAMPS) {
    const rw = ramp.maxX - ramp.minX;
    const rd = ramp.maxZ - ramp.minZ;
    const cx = (ramp.minX + ramp.maxX) * 0.5;
    const cz = (ramp.minZ + ramp.maxZ) * 0.5;
    const run = Math.abs(ramp.highCoord - ramp.lowCoord);
    const slopeLen = Math.hypot(run, ramp.height);
    const pitchAngle = Math.atan2(ramp.height, run);
    const plank = new THREE.Mesh(
      track(new RoundedBoxGeometry(rw, 0.2, slopeLen, 2, 0.04)),
      rampDeckMat
    );
    plank.position.set(cx, ramp.height * 0.5 - 0.05, cz);
    plank.rotation.x = ramp.highCoord < ramp.lowCoord ? pitchAngle : -pitchAngle;
    plank.receiveShadow = !isSoftwareGl;
    const guideStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.03, slopeLen * 0.86)),
      cyanGlow
    );
    guideStrip.position.set(cx, ramp.height * 0.5 + 0.05, cz);
    guideStrip.rotation.copy(plank.rotation);
    group.add(plank, guideStrip);
  }

  // Glowing deck conduit strips linking Home -> Tool -> Relay -> Stranded Bot
  const addConduit = (x1: number, z1: number, x2: number, z2: number, material: THREE.Material) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const cGroup = new THREE.Group();
    cGroup.position.set((x1 + x2) * 0.5, 0.074, (z1 + z2) * 0.5);
    cGroup.rotation.y = Math.atan2(dx, dz);
    box(cGroup, 0.36, 0.018, len, dark, 0, -0.005, 0);
    const strip = box(cGroup, 0.2, 0.025, len, material, 0, 0.006, 0);
    group.add(cGroup);
    return strip;
  };
  const conduitTool = addConduit(
    RESCUE_SITES.return.x,
    RESCUE_SITES.return.z,
    RESCUE_SITES.tool.x,
    RESCUE_SITES.tool.z,
    amberGlow
  );
  const conduitRelay = addConduit(
    RESCUE_SITES.tool.x,
    RESCUE_SITES.tool.z,
    RESCUE_SITES.repair.x,
    RESCUE_SITES.repair.z,
    redGlow
  );
  const conduitRescue = addConduit(
    RESCUE_SITES.repair.x,
    RESCUE_SITES.repair.z,
    RESCUE_SITES.rescue.x,
    RESCUE_SITES.rescue.z,
    cyanGlow
  );

  // 2. Citadel Gateway Piers flanking Home Base & Security Perimeter Pylons
  for (const gx of [-3.4, 3.4]) {
    const pier = new THREE.Group();
    pier.position.set(gx, 0, 5.2);
    const base = new THREE.Mesh(track(new RoundedBoxGeometry(1.18, 0.32, 1.18, 2, 0.06)), deckTrim);
    base.position.y = 0.16;
    base.castShadow = !isSoftwareGl;
    const shaft = new THREE.Mesh(track(new RoundedBoxGeometry(0.72, 2.75, 0.72, 2, 0.06)), deckPlinth);
    shaft.position.y = 1.66;
    shaft.castShadow = !isSoftwareGl;
    const collar = box(pier, 0.84, 0.18, 0.84, cyanGlow, 0, 2.95, 0);
    const beacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), cyanGlow);
    beacon.position.y = 3.55;
    pier.add(base, shaft, collar, beacon);
    group.add(pier);
  }
  const archHeader = new THREE.Mesh(track(new RoundedBoxGeometry(8.0, 0.44, 0.7, 2, 0.06)), deckTrim);
  archHeader.position.set(0, 3.22, 5.2);
  archHeader.castShadow = !isSoftwareGl;
  group.add(archHeader);
  box(group, 3.6, 0.16, 0.76, cyanGlow, 0, 3.22, 5.2);

  const pylonCoords: [number, number, number][] = [
    [-11.5, -22, 3.4],
    [11.5, -22, 3.4],
    [-12, -10.5, 2.9],
    [12, -11.5, 2.9],
    [-10.5, 2.2, 2.5],
    [10.5, 2.2, 2.5]
  ];
  const pylonCaps: THREE.Mesh[] = [];
  for (const [px, pz, h] of pylonCoords) {
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    const base = new THREE.Mesh(track(new RoundedBoxGeometry(1.36, 0.28, 1.36, 2, 0.06)), deckTrim);
    base.position.y = 0.14;
    base.castShadow = !isSoftwareGl;
    const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.56, h, 8)), dark);
    tower.position.y = h * 0.5 + 0.22;
    tower.castShadow = !isSoftwareGl;
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.52, 0.06, 8, 16)), violetGlow);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = h * 0.56;
    const cap = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 0)), violetGlow);
    cap.position.y = h + 0.46;
    pg.add(base, tower, collar, cap);
    pylonCaps.push(cap);
    group.add(pg);
  }

  // Distant Citadel Fortress Wall silhouette & twin horizon defense spires (framing N, W, E)
  box(group, 36, 4.4, 1.8, dark, 0, 2.2, -27.5, false);
  box(group, 36, 0.26, 1.94, violetGlow, 0, 4.45, -27.5, false);
  for (const bx of [-14, -7, 0, 7, 14]) {
    box(group, 2.4, 1.8, 2.0, deckPlinth, bx, 5.2, -27.5, false);
    box(group, 1.4, 0.3, 2.08, cyanGlow, bx, 5.4, -27.5, false);
  }
  for (const sx of [-19.5, 19.5]) {
    const bastion = new THREE.Mesh(track(new THREE.CylinderGeometry(1.6, 2.4, 9.5, 8)), dark);
    bastion.position.set(sx, 4.75, -24.5);
    const bastionRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.75, 0.12, 8, 20)), violetGlow);
    bastionRing.rotation.x = Math.PI / 2;
    bastionRing.position.set(sx, 8.6, -24.5);
    group.add(bastion, bastionRing);
  }

  // 3. Four Rescue Interaction Stations
  const station = (site: { x: number; z: number }, color: number) => {
    const g = new THREE.Group();
    g.position.set(site.x, 0, site.z);
    const ringMat = track(new THREE.MeshBasicMaterial({ color }));
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.5, 0.08, 8, 32)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.095;
    g.add(ring);
    group.add(g);
    return { g, ring, ringMat };
  };
  const tool = station(RESCUE_SITES.tool, 0xfbbf24);
  const relay = station(RESCUE_SITES.repair, 0xfb7185);
  const robot = station(RESCUE_SITES.rescue, 0x38bdf8);
  const home = station(RESCUE_SITES.return, 0x34d399);

  // Tool Crate + Citadel Supply Kiosk behind it (collider at -6.9, -2.4)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(-1.05, 0, -0.2);
  tool.g.add(crateGroup);
  const crate = new THREE.Mesh(track(new RoundedBoxGeometry(1.24, 0.66, 0.84, 2, 0.08)), yellow);
  crate.position.y = 0.38;
  crate.castShadow = !isSoftwareGl;
  crateGroup.add(crate);
  box(crateGroup, 1.3, 0.14, 0.9, deckTrim, 0, 0.68, 0); // metallic upper lid frame
  box(crateGroup, 0.5, 0.2, 0.2, dark, 0, 0.84, 0); // carry handle
  box(crateGroup, 0.28, 0.12, 0.92, amberGlow, -0.34, 0.44, 0);
  box(crateGroup, 0.28, 0.12, 0.92, amberGlow, 0.34, 0.44, 0);
  // Power wrench emblem & spare energy cell mounted on lid
  box(crateGroup, 0.62, 0.1, 0.14, cyanGlow, 0, 0.78, 0.22);

  const kiosk = new THREE.Group();
  kiosk.position.set(-6.9, 0, -2.4);
  box(kiosk, 1.24, 0.22, 1.24, deckTrim, 0, 0.11, 0, true);
  const kioskBody = new THREE.Mesh(track(new RoundedBoxGeometry(0.92, 1.75, 0.92, 2, 0.08)), deckPlinth);
  kioskBody.position.y = 1.06;
  kioskBody.castShadow = !isSoftwareGl;
  kiosk.add(kioskBody);
  box(kiosk, 0.68, 0.42, 0.1, amberGlow, 0, 1.48, 0.45);
  box(kiosk, 0.5, 0.24, 0.5, amberGlow, 0, 2.08, 0);
  group.add(kiosk);

  // Broken Relay Console + Tall Relay Tower with Rotating Parabolic Dish behind it (collider at 5, -8.95)
  const relayConsoleGroup = new THREE.Group();
  relayConsoleGroup.position.set(0, 0, -1.15);
  relay.g.add(relayConsoleGroup);
  const relayPlinth = box(relayConsoleGroup, 1.28, 0.18, 1.02, deckTrim, 0, 0.09, 0, true);
  relayPlinth.castShadow = !isSoftwareGl;
  const relayConsole = new THREE.Mesh(track(new RoundedBoxGeometry(1.04, 1.48, 0.82, 2, 0.08)), dark);
  relayConsole.position.y = 0.84;
  relayConsole.castShadow = !isSoftwareGl;
  relayConsoleGroup.add(relayConsole);
  for (const fy of [0.55, 0.82, 1.09]) {
    box(relayConsoleGroup, 1.14, 0.08, 0.68, deckTrim, 0, fy, 0);
  }
  const lamp = box(relayConsoleGroup, 0.74, 0.46, 0.12, redGlow, 0, 1.24, 0.44);
  box(relayConsoleGroup, 0.18, 0.42, 0.18, deckTrim, 0.34, 1.76, -0.15);

  const tower = new THREE.Group();
  tower.position.set(5, 0, -8.95);
  box(tower, 1.42, 0.26, 1.42, deckTrim, 0, 0.13, 0, true);
  const towerCore = new THREE.Mesh(track(new RoundedBoxGeometry(0.92, 2.95, 0.92, 2, 0.08)), deckPlinth);
  towerCore.position.y = 1.68;
  towerCore.castShadow = !isSoftwareGl;
  tower.add(towerCore);
  const towerStatusRing = box(tower, 1.06, 0.18, 1.06, redGlow, 0, 2.4, 0);

  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 3.3, 0);
  box(dishPivot, 0.24, 0.48, 0.24, deckTrim, 0, 0.22, 0);
  const dishBowl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.84, 0.26, 0.36, 14)),
    deckTrim
  );
  dishBowl.rotation.x = Math.PI / 2.6;
  dishBowl.position.set(0, 0.58, 0.22);
  const dishRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.05, 6, 18)), cyanGlow);
  dishRim.rotation.x = Math.PI / 2.6 + Math.PI / 2;
  dishRim.position.set(0, 0.64, 0.38);
  const dishHorn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.12, 0.55, 8)), cyanGlow);
  dishHorn.rotation.x = Math.PI / 2.6;
  dishHorn.position.set(0, 0.72, 0.52);
  dishPivot.add(dishBowl, dishRim, dishHorn);
  tower.add(dishPivot);
  group.add(tower);

  // Lost Robot + Shielded Rescue Pod Bay behind it (collider at -4, -21.15)
  const bot = new THREE.Group();
  robot.g.add(bot);
  const lostBody = new THREE.Mesh(track(new RoundedBoxGeometry(0.84, 0.66, 0.64, 2, 0.12)), white);
  lostBody.position.y = 0.48;
  lostBody.castShadow = !isSoftwareGl;
  const lostPack = new THREE.Mesh(track(new RoundedBoxGeometry(0.56, 0.42, 0.24, 2, 0.06)), blue);
  lostPack.position.set(0, 0.52, -0.36);
  const lostHead = new THREE.Mesh(track(new RoundedBoxGeometry(0.64, 0.46, 0.54, 2, 0.1)), yellow);
  lostHead.position.y = 1.02;
  lostHead.castShadow = !isSoftwareGl;
  const visorFrame = new THREE.Mesh(track(new RoundedBoxGeometry(0.56, 0.24, 0.1, 2, 0.04)), dark);
  visorFrame.position.set(0, 1.04, 0.26);
  const lostAntenna = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), cyanGlow);
  lostAntenna.position.y = 1.44;
  box(bot, 0.06, 0.22, 0.06, deckTrim, 0, 1.32, 0);
  bot.add(lostBody, lostPack, lostHead, visorFrame, lostAntenna);
  for (const x of [-0.19, 0.19]) {
    box(bot, 0.14, 0.14, 0.08, cyanGlow, x, 1.04, 0.31);
    box(bot, 0.24, 0.3, 0.56, dark, x * 2, 0.18, 0);
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8)), blue);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(x * 2, 0.18, 0);
    bot.add(hub);
  }

  const rescuePod = new THREE.Group();
  rescuePod.position.set(-4, 0, -21.15);
  box(rescuePod, 1.54, 0.24, 1.28, deckTrim, 0, 0.12, 0, true);
  const podShell = new THREE.Mesh(track(new RoundedBoxGeometry(1.18, 2.05, 0.9, 2, 0.1)), dark);
  podShell.position.y = 1.22;
  podShell.castShadow = !isSoftwareGl;
  rescuePod.add(podShell);
  box(rescuePod, 0.92, 0.24, 0.14, cyanGlow, 0, 1.95, 0.45);
  box(rescuePod, 0.16, 1.7, 0.16, violetGlow, -0.58, 1.2, 0.36);
  box(rescuePod, 0.16, 1.7, 0.16, violetGlow, 0.58, 1.2, 0.36);
  group.add(rescuePod);

  // Home Extraction Pad + Vertical Extraction Beacon Beam + Corner Pylons
  const homePad = new THREE.Mesh(track(new THREE.CylinderGeometry(1.25, 1.42, 0.18, 8)), green);
  homePad.position.y = 0.09;
  const homeInner = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.85, 0.08, 8)), greenGlow);
  homeInner.position.y = 0.2;
  const homeRim = new THREE.Mesh(track(new THREE.TorusGeometry(1.12, 0.06, 6, 16)), greenGlow);
  homeRim.rotation.x = Math.PI / 2;
  homeRim.position.y = 0.2;
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const px = Math.cos(a) * 1.28;
    const pz = Math.sin(a) * 1.28;
    box(home.g, 0.18, 0.52, 0.18, deckTrim, px, 0.34, pz);
    box(home.g, 0.12, 0.14, 0.12, greenGlow, px, 0.65, pz);
  }
  const homeBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  const homeBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.55, 1.15, 18, 16, 1, true)),
    homeBeamMat
  );
  homeBeam.position.y = 9.2;
  home.g.add(homePad, homeInner, homeRim, homeBeam);

  // Orbiting Citadel Security Drone above the courtyard
  const sentryGroup = new THREE.Group();
  sentryGroup.position.set(0, 6.2, -11);
  const sentryCore = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 14, 12)), deckTrim);
  const sentryRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.72, 0.06, 8, 24)), cyanGlow);
  sentryRing.rotation.x = Math.PI / 2;
  const sentryEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), cyanGlow);
  sentryEye.position.z = 0.38;
  sentryGroup.add(sentryCore, sentryRing, sentryEye);
  group.add(sentryGroup);

  const all = [tool, relay, robot, home];

  return {
    group,
    applyTextures(nextTex: ProceduralTextures) {
      if (deckSlate.map !== nextTex.citadelDeck) {
        deckSlate.map = nextTex.citadelDeck;
        deckSlate.needsUpdate = true;
      }
      if (deckPlinth.map !== nextTex.citadelDeck) {
        deckPlinth.map = nextTex.citadelDeck;
        deckPlinth.needsUpdate = true;
      }
    },
    update(phase, x, y, z, yaw, timeSec = 0, reducedMotion = false) {
      tool.g.visible = phase === 'tool';
      const relayRepaired = phase !== 'tool' && phase !== 'repair';
      lamp.material = relayRepaired ? greenGlow : redGlow;
      towerStatusRing.material = relayRepaired ? greenGlow : redGlow;
      conduitTool.material = phase === 'tool' ? amberGlow : greenGlow;
      conduitRelay.material = relayRepaired ? greenGlow : redGlow;
      conduitRescue.material = phase === 'return' || phase === 'complete' ? greenGlow : cyanGlow;

      if (!reducedMotion) {
        dishPivot.rotation.y = timeSec * (relayRepaired ? 2.6 : 0.38);
        sentryGroup.position.x = Math.cos(timeSec * 0.42) * 8.5;
        sentryGroup.position.z = -11 + Math.sin(timeSec * 0.42) * 5.2;
        sentryGroup.position.y = 6.2 + Math.sin(timeSec * 1.6) * 0.35;
        sentryGroup.rotation.y = -timeSec * 0.42;

        for (let i = 0; i < pylonCaps.length; i++) {
          const pulse = 1 + Math.sin(timeSec * 3.2 + i * 0.8) * 0.14;
          pylonCaps[i].scale.setScalar(pulse);
          pylonCaps[i].rotation.y = timeSec * 1.4 + i * 0.5;
        }
      }

      homeBeamMat.opacity = phase === 'return' ? 0.24 : phase === 'complete' ? 0.36 : 0.0;

      robot.ring.visible = phase === 'tool' || phase === 'repair' || phase === 'rescue';
      if (phase === 'return') {
        // Carried on a visible side mount beside SparkBot
        bot.position.set(
          x - RESCUE_SITES.rescue.x + Math.cos(yaw) * 1.05,
          y + 0.25,
          z - RESCUE_SITES.rescue.z - Math.sin(yaw) * 1.05
        );
        bot.rotation.y = yaw;
      } else {
        bot.position.set(0, 0, 0);
        bot.rotation.y = 0;
      }
      if (phase === 'complete') {
        bot.position.set(
          RESCUE_SITES.return.x - RESCUE_SITES.rescue.x + 1,
          0,
          RESCUE_SITES.return.z - RESCUE_SITES.rescue.z
        );
      }

      const active = phase === 'tool' ? 0 : phase === 'repair' ? 1 : phase === 'rescue' ? 2 : 3;
      all.forEach((v, i) => {
        const pulse = reducedMotion
          ? i === active
            ? 1.12
            : 0.85
          : i === active
            ? 1.14 + Math.sin(timeSec * 4.2) * 0.055
            : 0.85;
        v.ring.scale.setScalar(pulse);
      });
    },
    dispose() {
      for (const v of resources) v.dispose();
    }
  };
}

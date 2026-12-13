import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createEmptyChassis, type BotCharacterId } from '../game/engine';
import { BALANCED_GRAPHICS_BUDGET, ECO_GRAPHICS_BUDGET } from '../game/graphicsConfig';
import { createProceduralTextures, detectSoftwareGl, isWebGLContextLost } from './materials';
import { createRobotRig, type BotMood } from './robotRig';
import { createCompanionDroneRig } from './companionDrone';
import { VfxManager } from './vfxManager';
import { disposeObject3D } from './disposeUtils';

export interface GreenhousePreviewState {
  /** Number of 4x4 boards cleared so far (0..3) */
  boardsCleared: number;
  /** Live core ratio on the current 4x4 board (0..1) */
  boardProgress: number;
  /** Active robot character preview */
  characterId: BotCharacterId;
  /** Whether the 4x4 puzzle overlay is currently open (shifts camera framing smoothly) */
  puzzleOverlayOpen: boolean;
}

export interface GreenhousePreviewController {
  setState: (patch: Partial<GreenhousePreviewState>) => void;
  notifyTileTap: (poweredRatio: number) => void;
  notifyCoreLit: () => void;
  notifyBoardSolved: (boardNumber: number) => void;
  notifyFullRestoration: () => void;
  resetEffects: () => void;
  dispose: () => void;
}

interface FloraNode {
  group: THREE.Group;
  kind: 'fern' | 'sprout' | 'lotus';
  baseScale: number;
  phase: number;
  petalMat?: THREE.MeshStandardMaterial;
  dormantColor: number;
  restoredColor: number;
}

export function createGreenhousePreviewScene(
  container: HTMLElement,
  initialState: GreenhousePreviewState,
  onWebglFallback?: () => void
): GreenhousePreviewController {
  const softwareGl = detectSoftwareGl();
  const budget = softwareGl ? ECO_GRAPHICS_BUDGET : BALANCED_GRAPHICS_BUDGET;
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !softwareGl,
      powerPreference: softwareGl ? 'low-power' : 'high-performance',
      alpha: false
    });
  } catch {
    onWebglFallback?.();
    return {
      setState: () => {},
      notifyTileTap: () => {},
      notifyCoreLit: () => {},
      notifyBoardSolved: () => {},
      notifyFullRestoration: () => {},
      resetEffects: () => {},
      dispose: () => {}
    };
  }

  const width = Math.max(320, container.clientWidth || window.innerWidth);
  const height = Math.max(240, container.clientHeight || window.innerHeight);
  renderer.setPixelRatio(Math.min(budget.maxPixelRatio, window.devicePixelRatio || 1));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !softwareGl && budget.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'block h-full w-full touch-none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x6dd3ce);
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0x7be0da, 0.011);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
  camera.position.set(-1.6, 5.4, 12.2);

  // Disposables registry
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Three-point warm Living Planet daylight
  const hemi = new THREE.HemisphereLight(0xe0fff9, 0x224a3c, 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.05);
  keyLight.position.set(-7, 13, 9);
  keyLight.castShadow = !softwareGl && budget.shadowsEnabled;
  keyLight.shadow.mapSize.set(budget.shadowMapSize || 1024, budget.shadowMapSize || 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x6ee7b7, 0.95);
  rimLight.position.set(8, 7, -10);
  scene.add(rimLight);

  // Shared materials
  const mossMat = track(new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.88, metalness: 0.05 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 }));
  const sandPadMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8, metalness: 0.12 }));
  const mintRibMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      roughness: 0.34,
      metalness: 0.38,
      clearcoat: 0.5,
      emissive: 0x059669,
      emissiveIntensity: 0.12
    })
  );
  const amberStationMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.32,
      clearcoat: 0.45
    })
  );
  const solarPanelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.75
    })
  );
  const domeGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbaf7ef,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 0.9,
      depthWrite: false
    })
  );
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.82,
      roughness: 0.16,
      metalness: 0.12
    })
  );
  const soilMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3b32, roughness: 0.94, metalness: 0.02 }));
  const stemMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 }));
  const crystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.1,
      clearcoat: 0.9
    })
  );

  // 1. Living Planet Island Ground & Stepping Stones
  const islandGroup = new THREE.Group();
  scene.add(islandGroup);

  const islandTop = new THREE.Mesh(track(new THREE.CylinderGeometry(10.5, 11.4, 0.9, 12)), mossMat);
  islandTop.position.set(0, -0.45, -1.2);
  islandTop.receiveShadow = true;
  islandGroup.add(islandTop);

  const islandBase = new THREE.Mesh(track(new THREE.CylinderGeometry(11.3, 8.6, 2.2, 12)), stoneMat);
  islandBase.position.set(0, -2.0, -1.2);
  islandGroup.add(islandBase);

  // Distant floating biosphere silhouette for sci-fi depth
  const floatIsle = new THREE.Group();
  floatIsle.position.set(-13, 4.5, -18);
  const floatRock = new THREE.Mesh(track(new THREE.ConeGeometry(2.6, 3.2, 6)), stoneMat);
  floatRock.rotation.x = Math.PI;
  floatRock.position.y = -1.6;
  const floatGrass = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 2.4, 0.45, 6)), mossMat);
  const floatDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.5, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    domeGlassMat
  );
  floatDome.position.y = 0.22;
  floatIsle.add(floatRock, floatGrass, floatDome);
  scene.add(floatIsle);

  // Stepping stone path around station and greenhouse
  [
    [-4.3, 1.5],
    [-3.1, 1.65],
    [-1.9, 1.45],
    [-0.7, 1.35],
    [0.5, 1.4]
  ].forEach(([px, pz]) => {
    const pad = new THREE.Mesh(track(new RoundedBoxGeometry(0.95, 0.1, 0.85, 2, 0.08)), sandPadMat);
    pad.position.set(px, 0.05, pz);
    pad.receiveShadow = true;
    islandGroup.add(pad);
  });

  // Low-poly framing boulders & crystals
  const rockGeo = track(new THREE.DodecahedronGeometry(0.65, 0));
  const gemGeo = track(new THREE.OctahedronGeometry(0.32, 0));
  [
    [-6.6, -2.5, 1.2],
    [-7.1, 1.4, 0.9],
    [6.8, -3.2, 1.35],
    [6.5, 2.2, 0.85]
  ].forEach(([rx, rz, rs], idx) => {
    const rock = new THREE.Mesh(rockGeo, stoneMat);
    rock.position.set(rx, 0.25 * rs, rz);
    rock.scale.set(rs, rs * 0.72, rs);
    rock.rotation.y = idx * 1.1;
    rock.castShadow = true;
    islandGroup.add(rock);

    const gem = new THREE.Mesh(gemGeo, crystalMat);
    gem.position.set(rx + (idx % 2 === 0 ? 0.55 : -0.55), 0.32, rz + 0.45);
    gem.scale.set(0.9, 1.5, 0.9);
    gem.rotation.z = (idx % 2 === 0 ? -1 : 1) * 0.22;
    islandGroup.add(gem);
  });

  // 2. Energy & Water Station (Left, x = -2.85, z = -0.75)
  const stationGroup = new THREE.Group();
  stationGroup.position.set(-2.85, 0, -0.75);
  scene.add(stationGroup);

  const stationPlinth = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.7, 0.34, 2.3, 2, 0.08)),
    stoneMat
  );
  stationPlinth.position.y = 0.17;
  stationPlinth.receiveShadow = true;
  stationPlinth.castShadow = true;
  stationGroup.add(stationPlinth);

  // Amber Solar Pylon
  const pylonBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.68, 2.85, 6)), amberStationMat);
  pylonBody.position.set(-0.35, 1.72, -0.15);
  pylonBody.castShadow = true;
  stationGroup.add(pylonBody);

  const pylonCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.56, 0.56, 0.24, 6)), stoneMat);
  pylonCollar.position.set(-0.35, 2.55, -0.15);
  stationGroup.add(pylonCollar);

  const solarWing = new THREE.Mesh(track(new RoundedBoxGeometry(1.4, 0.09, 0.95, 2, 0.02)), solarPanelMat);
  solarWing.position.set(-0.35, 3.24, -0.15);
  solarWing.rotation.x = 0.25;
  solarWing.castShadow = true;
  stationGroup.add(solarWing);

  const energyCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      roughness: 0.2
    })
  );
  const energyWindow = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.32, 1.35, 0.98, 2, 0.05)),
    energyCoreMat
  );
  energyWindow.position.set(-0.35, 1.55, -0.15);
  stationGroup.add(energyWindow);

  // Hydro-Water Tank Column beside Pylon
  const tankShell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.38, 0.38, 1.7, 14)),
    domeGlassMat
  );
  tankShell.position.set(0.65, 1.2, -0.1);
  stationGroup.add(tankShell);

  const tankCapTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14)), mintRibMat);
  tankCapTop.position.set(0.65, 2.08, -0.1);
  const tankCapBot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 14)), stoneMat);
  tankCapBot.position.set(0.65, 0.38, -0.1);
  stationGroup.add(tankCapTop, tankCapBot);

  const waterFillMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.31, 0.31, 1.48, 12)),
    waterMat
  );
  waterFillMesh.position.set(0.65, 0.46, -0.1);
  stationGroup.add(waterFillMesh);

  // Slanted Holographic Console (where SparkBot works!)
  const consoleBase = new THREE.Mesh(track(new RoundedBoxGeometry(0.85, 0.72, 0.56, 2, 0.06)), stoneMat);
  consoleBase.position.set(-0.85, 0.56, 0.85);
  consoleBase.rotation.y = 0.38;
  consoleBase.castShadow = true;
  const consoleScreenMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
  );
  const consoleScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.68, 0.4)), consoleScreenMat);
  consoleScreen.position.set(-0.8, 0.98, 0.94);
  consoleScreen.rotation.set(-0.62, 0.38, 0);
  stationGroup.add(consoleBase, consoleScreen);

  // 3. Three Parallel Deck Conduit Rails (Station -> Greenhouse)
  const conduitRailMats: THREE.MeshStandardMaterial[] = [];
  const railGeo = track(new THREE.CylinderGeometry(0.085, 0.085, 2.85, 10));
  for (let i = 0; i < 3; i++) {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.06,
        roughness: 0.25,
        metalness: 0.55
      })
    );
    conduitRailMats.push(mat);
    const rail = new THREE.Mesh(railGeo, mat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(-0.35, 0.16, -0.82 + (i - 1) * 0.36);
    rail.castShadow = true;
    scene.add(rail);
  }

  // 4. Compact Sci-Fi Greenhouse Pod (Right, x = 2.65, z = -1.05)
  const greenhouseGroup = new THREE.Group();
  greenhouseGroup.position.set(2.65, 0, -1.05);
  scene.add(greenhouseGroup);

  const domePlinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.25, 3.5, 0.42, 12)),
    stoneMat
  );
  domePlinth.position.y = 0.21;
  domePlinth.receiveShadow = true;
  domePlinth.castShadow = true;
  greenhouseGroup.add(domePlinth);

  const plinthRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.12, 0.11, 8, 28)),
    mintRibMat
  );
  plinthRim.rotation.x = Math.PI / 2;
  plinthRim.position.y = 0.43;
  greenhouseGroup.add(plinthRim);

  // Translucent Dome Shell + 6 Structural Mint-Teal Ribs
  const domeShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.96, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    domeGlassMat
  );
  domeShell.position.y = 0.42;
  greenhouseGroup.add(domeShell);

  const ribGeo = track(new THREE.TorusGeometry(2.98, 0.075, 8, 28, Math.PI));
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(ribGeo, mintRibMat);
    rib.position.y = 0.42;
    rib.rotation.y = (i * Math.PI) / 3;
    greenhouseGroup.add(rib);
  }

  // Front Circular Airlock Portal
  const portalArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.68, 0.12, 10, 20, Math.PI)), mintRibMat);
  portalArch.position.set(0, 0.45, 2.94);
  const portalGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
  );
  const portalDoor = new THREE.Mesh(track(new THREE.CircleGeometry(0.6, 16, 0, Math.PI)), portalGlowMat);
  portalDoor.position.set(0, 0.45, 2.91);
  greenhouseGroup.add(portalArch, portalDoor);

  // Overhead Greenhouse Sun-Lamp
  const sunLampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.15,
      roughness: 0.2
    })
  );
  const sunLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.34, 14, 10)), sunLampMat);
  sunLamp.position.set(0, 2.95, 0);
  greenhouseGroup.add(sunLamp);

  const domeInteriorLight = new THREE.PointLight(0x6ee7b7, 0.4, 9);
  domeInteriorLight.position.set(0, 2.4, 0);
  greenhouseGroup.add(domeInteriorLight);

  // Terraced Planter Beds + Water Cascade Channel inside Greenhouse
  [
    { x: -1.15, y: 0.56, z: -0.55, w: 1.45, d: 1.65 },
    { x: 1.15, y: 0.56, z: -0.55, w: 1.45, d: 1.65 },
    { x: 0, y: 0.78, z: -1.35, w: 1.75, d: 1.1 }
  ].forEach((bed) => {
    const frame = new THREE.Mesh(
      track(new RoundedBoxGeometry(bed.w, 0.28, bed.d, 2, 0.05)),
      stoneMat
    );
    frame.position.set(bed.x, bed.y, bed.z);
    const soil = new THREE.Mesh(
      track(new RoundedBoxGeometry(bed.w - 0.16, 0.1, bed.d - 0.16, 2, 0.03)),
      soilMat
    );
    soil.position.set(bed.x, bed.y + 0.12, bed.z);
    greenhouseGroup.add(frame, soil);
  });

  // Central Water Channel & Basin inside Dome
  const upperPool = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.62, 0.22, 12)), stoneMat);
  upperPool.position.set(0, 0.66, -0.45);
  const upperWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 12)), waterMat);
  upperWater.position.set(0, 0.77, -0.45);

  const lowerPool = new THREE.Mesh(track(new THREE.CylinderGeometry(0.74, 0.82, 0.2, 14)), stoneMat);
  lowerPool.position.set(0, 0.46, 0.85);
  const lowerWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.64, 0.64, 0.07, 14)), waterMat);
  lowerWater.position.set(0, 0.56, 0.85);

  const waterBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.08, 1.3)), waterMat);
  waterBridge.position.set(0, 0.64, 0.2);
  waterBridge.rotation.x = 0.16;

  const basinCrystal = new THREE.Mesh(gemGeo, crystalMat);
  basinCrystal.position.set(0, 0.86, 0.85);
  basinCrystal.scale.set(0.85, 1.3, 0.85);
  greenhouseGroup.add(upperPool, upperWater, lowerPool, lowerWater, waterBridge, basinCrystal);

  // Botanical Flora Clusters inside Dome & Garden Edge
  const floraNodes: FloraNode[] = [];
  const fernGeo = track(new THREE.ConeGeometry(0.16, 0.56, 5));
  const budGeo = track(new THREE.OctahedronGeometry(0.16, 0));
  const stemGeo = track(new THREE.CylinderGeometry(0.03, 0.045, 0.34, 6));

  const floraSpecs: Array<{
    x: number;
    y: number;
    z: number;
    kind: FloraNode['kind'];
    scale: number;
    restoredColor: number;
  }> = [
    { x: -1.3, y: 0.72, z: -0.9, kind: 'fern', scale: 1.05, restoredColor: 0x22c55e },
    { x: -0.95, y: 0.72, z: -0.2, kind: 'lotus', scale: 0.95, restoredColor: 0xa78bfa },
    { x: -1.4, y: 0.72, z: 0.0, kind: 'sprout', scale: 0.9, restoredColor: 0x34d399 },
    { x: 1.3, y: 0.72, z: -0.9, kind: 'fern', scale: 1.05, restoredColor: 0x10b981 },
    { x: 0.95, y: 0.72, z: -0.2, kind: 'lotus', scale: 1.0, restoredColor: 0xf472b6 },
    { x: 1.4, y: 0.72, z: 0.05, kind: 'sprout', scale: 0.9, restoredColor: 0x4ade80 },
    { x: -0.45, y: 0.94, z: -1.45, kind: 'lotus', scale: 1.1, restoredColor: 0x38bdf8 },
    { x: 0.45, y: 0.94, z: -1.45, kind: 'fern', scale: 1.1, restoredColor: 0x34d399 },
    { x: 0, y: 0.94, z: -1.6, kind: 'lotus', scale: 1.2, restoredColor: 0xfde047 },
    { x: -1.75, y: 0.42, z: 1.35, kind: 'sprout', scale: 0.85, restoredColor: 0x4ade80 },
    { x: 1.75, y: 0.42, z: 1.35, kind: 'lotus', scale: 0.92, restoredColor: 0xc084fc },
    // Exterior garden sprouts beside the greenhouse
    { x: 5.5, y: 0.02, z: 1.35, kind: 'lotus', scale: 1.05, restoredColor: 0xfde047 },
    { x: 5.95, y: 0.02, z: 0.85, kind: 'fern', scale: 0.95, restoredColor: 0x34d399 },
    { x: -5.2, y: 0.02, z: 1.5, kind: 'sprout', scale: 0.9, restoredColor: 0x4ade80 }
  ];

  floraSpecs.forEach((spec, idx) => {
    const g = new THREE.Group();
    const isExterior = spec.y < 0.1;
    g.position.set(spec.x, spec.y, spec.z);

    const petalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: spec.restoredColor,
        emissiveIntensity: 0.04,
        roughness: 0.42
      })
    );

    if (spec.kind === 'fern') {
      for (let f = 0; f < 3; f++) {
        const frond = new THREE.Mesh(fernGeo, petalMat);
        frond.position.y = 0.25;
        frond.rotation.y = (f * Math.PI * 2) / 3;
        frond.rotation.z = 0.26;
        g.add(frond);
      }
    } else if (spec.kind === 'sprout') {
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.16;
      const leafL = new THREE.Mesh(budGeo, petalMat);
      leafL.scale.set(1.1, 0.45, 0.7);
      leafL.position.set(-0.1, 0.34, 0);
      leafL.rotation.z = 0.4;
      const leafR = new THREE.Mesh(budGeo, petalMat);
      leafR.scale.set(1.1, 0.45, 0.7);
      leafR.position.set(0.1, 0.34, 0);
      leafR.rotation.z = -0.4;
      g.add(stem, leafL, leafR);
    } else {
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.17;
      const bud = new THREE.Mesh(budGeo, petalMat);
      bud.position.y = 0.42;
      bud.scale.set(1.1, 1.35, 1.1);
      g.add(stem, bud);
    }

    if (isExterior) islandGroup.add(g);
    else greenhouseGroup.add(g);

    floraNodes.push({
      group: g,
      kind: spec.kind,
      baseScale: spec.scale,
      phase: idx * 0.65,
      petalMat,
      dormantColor: 0x5c7265,
      restoredColor: spec.restoredColor
    });
  });

  // 5. Real SparkBot Rig + Companion Drone + VFX Manager
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const tex = createProceduralTextures(maxAniso);
  const robotRig = createRobotRig(tex, softwareGl);
  const previewChassis = createEmptyChassis();
  previewChassis[2][1] = 'wheels';
  previewChassis[1][2] = 'laser';
  robotRig.applyChassis(previewChassis);
  robotRig.setCharacter(initialState.characterId);
  robotRig.setQualityBudget(budget);
  robotRig.root.position.set(-3.95, 0.08, 0.85);
  robotRig.root.rotation.y = 0.55;
  scene.add(robotRig.root);

  const companion = createCompanionDroneRig();
  companion.setDroneStyle('scout_pip');
  scene.add(companion.root);

  const vfx = new VfxManager(scene);

  // Runtime state & animation timers
  let state: GreenhousePreviewState = { ...initialState };
  let visualRestoration = Math.min(1, Math.max(0, state.boardsCleared / 3));
  let tapAnimTimer = 0;
  let celebrateTimer = 0;
  let mood: BotMood = 'neutral';
  let moodTimer = 0;

  // Gentle camera orbit drag support
  let orbitYaw = 0;
  let orbitPitch = 0;
  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    orbitYaw = THREE.MathUtils.clamp(orbitYaw - dx * 0.0045, -0.52, 0.52);
    orbitPitch = THREE.MathUtils.clamp(orbitPitch + dy * 0.003, -0.18, 0.28);
  };
  const onPointerUp = () => {
    dragging = false;
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    onWebglFallback?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const ro = new ResizeObserver(() => {
    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  const _camTarget = new THREE.Vector3();
  const _lookTarget = new THREE.Vector3();
  const _curLook = new THREE.Vector3(0.4, 1.3, -0.7);
  const _dormantCol = new THREE.Color();
  const _restoredCol = new THREE.Color();

  let rafId = 0;
  let prevTime = performance.now();
  let elapsed = 0;

  const tick = (now: number) => {
    if (isWebGLContextLost(renderer)) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    elapsed += dt;

    if (tapAnimTimer > 0) tapAnimTimer = Math.max(0, tapAnimTimer - dt);
    if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - dt);
    if (moodTimer > 0) {
      moodTimer = Math.max(0, moodTimer - dt);
      if (moodTimer <= 0 && celebrateTimer <= 0) mood = 'neutral';
    }

    const targetRestoration = Math.min(
      1,
      Math.max(0, (state.boardsCleared + state.boardProgress * 0.35) / 3)
    );
    visualRestoration = THREE.MathUtils.damp(visualRestoration, targetRestoration, 3.6, dt);

    // Update Hydro-Water Tank level
    const waterScaleY = 0.22 + visualRestoration * 0.78;
    waterFillMesh.scale.y = waterScaleY;
    waterFillMesh.position.y = 0.46 + (waterScaleY * 1.48) * 0.5;

    // Update Water & Energy emissives
    const pulse = reducedMotion ? 0 : Math.sin(elapsed * 3.4) * 0.14;
    waterMat.color.setHex(visualRestoration > 0.15 ? 0x22d3ee : 0x334155);
    waterMat.emissiveIntensity = 0.08 + visualRestoration * 0.75 + (visualRestoration > 0.25 ? pulse : 0);

    energyCoreMat.emissiveIntensity = 0.35 + visualRestoration * 1.45 + pulse * 0.5;
    sunLampMat.emissiveIntensity = 0.15 + visualRestoration * 1.65;
    domeInteriorLight.intensity = 0.35 + visualRestoration * 2.2;
    portalGlowMat.color.setHex(state.boardsCleared >= 3 ? 0x34d399 : 0x38bdf8);
    portalGlowMat.opacity = 0.25 + visualRestoration * 0.55;
    mintRibMat.emissiveIntensity = 0.12 + visualRestoration * 0.42;

    // Update 3 parallel deck conduit rails per board cleared
    for (let i = 0; i < conduitRailMats.length; i++) {
      const active = state.boardsCleared > i || (state.boardsCleared === i && state.boardProgress >= 0.99);
      conduitRailMats[i].color.setHex(active ? 0x67e8f9 : 0x475569);
      conduitRailMats[i].emissiveIntensity = active ? 1.15 + pulse : 0.06;
    }

    // Update Botanical Flora progressive bloom
    for (const node of floraNodes) {
      const bloomScale = node.baseScale * (0.38 + visualRestoration * 0.66);
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 2.1 + node.phase) * (0.04 * visualRestoration);
      node.group.scale.setScalar(bloomScale);
      node.group.rotation.z = sway;
      if (node.petalMat) {
        _dormantCol.setHex(node.dormantColor);
        _restoredCol.setHex(node.restoredColor);
        node.petalMat.color.lerpColors(_dormantCol, _restoredCol, visualRestoration);
        node.petalMat.emissiveIntensity = 0.04 + visualRestoration * 0.58;
      }
    }

    basinCrystal.rotation.y = elapsed * (reducedMotion ? 0.15 : 0.9);

    // Camera framing: showcase mode frames both station & greenhouse clearly;
    // puzzleOverlayOpen pulls slightly back so the 4x4 grid sits framed between left pylon and right dome
    const baseDist = state.puzzleOverlayOpen ? 13.6 : 11.4;
    const baseY = state.puzzleOverlayOpen ? 5.9 : 4.8;
    const lookX = state.puzzleOverlayOpen ? 0.15 : 0.45;
    const lookY = state.puzzleOverlayOpen ? 1.45 : 1.35;
    const lookZ = -0.85;

    _camTarget.set(
      lookX + Math.sin(orbitYaw) * baseDist * 0.85,
      baseY + orbitPitch * 4.5,
      lookZ + Math.cos(orbitYaw) * baseDist
    );
    _lookTarget.set(lookX, lookY, lookZ);
    camera.position.lerp(_camTarget, 1 - Math.exp(-5.5 * dt));
    _curLook.lerp(_lookTarget, 1 - Math.exp(-6.5 * dt));
    camera.lookAt(_curLook);

    // Update SparkBot rig & companion drone
    const activeMood: BotMood = celebrateTimer > 0 ? 'happy' : tapAnimTimer > 0 ? 'build' : mood;
    robotRig.update({
      dt,
      time: elapsed,
      mood: activeMood,
      speed: 0,
      isMoving: false,
      isAirborne: false,
      tiltPitch: 0,
      tiltRoll: 0,
      lookX: tapAnimTimer > 0 ? -0.35 : 0.25,
      lookY: celebrateTimer > 0 ? 0.22 : 0.06,
      buildTargetSlot: tapAnimTimer > 0 ? [1, 2] : null,
      buildTimer: tapAnimTimer,
      celebrateTimer,
      touchTimer: 0,
      scanMatch: null,
      shieldActive: false,
      turboActive: false,
      isWorking: tapAnimTimer > 0
    });

    companion.update(dt, elapsed, robotRig.root.position, 'workshop');
    vfx.update(dt);

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return {
    setState: (patch) => {
      const prevChar = state.characterId;
      state = { ...state, ...patch };
      if (patch.characterId && patch.characterId !== prevChar) {
        robotRig.setCharacter(patch.characterId);
      }
    },
    notifyTileTap: (poweredRatio) => {
      tapAnimTimer = 0.26;
      mood = poweredRatio > 0.5 ? 'determined' : 'build';
      moodTimer = 0.8;
      vfx.emitSparks(-3.65, 1.05, 0.1, 0x38bdf8, 6, budget, 1.3);
    },
    notifyCoreLit: () => {
      mood = 'happy';
      moodTimer = 1.0;
      companion.triggerHappySpin();
      vfx.emitSparks(2.65, 1.25, -0.3, 0x34d399, 14, budget, 2.0);
    },
    notifyBoardSolved: (boardNumber) => {
      celebrateTimer = 0.85;
      mood = 'happy';
      moodTimer = 1.1;
      companion.triggerHappySpin();
      vfx.emitShockwaveRing(2.65, 0.45, -1.05, 0x34d399, 0.8, 3.8, 0.65);
      vfx.emitPuffs(2.65, 0.7, -0.4, 0x67e8f9, 10, budget, 1.8);
      vfx.emitSparks(-0.35, 0.35, -0.82 + (boardNumber - 2) * 0.36, 0x22d3ee, 14, budget, 2.1);
    },
    notifyFullRestoration: () => {
      celebrateTimer = 2.6;
      mood = 'happy';
      moodTimer = 2.6;
      companion.triggerCelebrate();
      vfx.emitShockwaveRing(2.65, 0.5, -1.05, 0x10b981, 0.9, 5.2, 0.95);
      vfx.emitConfetti(2.65, 1.6, -1.05, budget, 36);
      vfx.emitPuffs(2.65, 0.85, 0.2, 0xa7f3d0, 14, budget, 2.4);
      vfx.emitSparks(-3.95, 1.3, 0.85, 0xfde047, 16, budget, 2.2);
    },
    resetEffects: () => {
      celebrateTimer = 0;
      tapAnimTimer = 0;
      mood = 'neutral';
      moodTimer = 0;
      visualRestoration = 0;
    },
    dispose: () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      robotRig.dispose();
      companion.dispose();
      vfx.dispose();
      disposeObject3D(scene);
      for (const item of disposables) item.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

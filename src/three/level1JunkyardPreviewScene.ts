import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createEmptyChassis,
  getLevelById,
  type BotCharacterId,
  type TrackTile
} from '../game/engine';
import { getQualityBudgetForTier } from '../game/graphicsConfig';
import { disposeObject3D } from './disposeUtils';
import {
  createProceduralTextures,
  detectSoftwareGl,
  getSharedTextureSet,
  isWebGLContextLost,
  scheduleAfterDraw
} from './materials';
import { createRobotRig, type BotMood } from './robotRig';
import { createCompanionDroneRig } from './companionDrone';
import { VfxManager } from './vfxManager';

export type Level1CameraPreset = 'overview' | 'closeup';

export interface Level1Pose {
  tileIndex: number;
  running: boolean;
  failed: boolean;
  won: boolean;
  equipped: boolean;
  collectedTiles: number[];
}

export interface Level1JunkyardSceneState {
  characterId: BotCharacterId;
  cameraPreset: Level1CameraPreset;
  previewReach: number;
  highlightRoute: boolean;
  pose: Level1Pose;
}

export interface Level1JunkyardController {
  setState: (patch: Partial<Level1JunkyardSceneState>) => void;
  notifyEquip: () => void;
  notifyBlockAdded: () => void;
  notifyStepMove: (tileIndex: number) => void;
  notifyCrystalCollected: (tileIndex: number) => void;
  notifyFailBump: (tileIndex: number) => void;
  notifyVictory: () => void;
  resetScene: () => void;
  dispose: () => void;
}

const TILE_SPACING = 2.75;

function createJunkyardSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e3a5f');
    grad.addColorStop(0.35, '#2b6cb0');
    grad.addColorStop(0.62, '#60a5fa');
    grad.addColorStop(0.84, '#fcd34d');
    grad.addColorStop(1.0, '#fb923c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTrackArrowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 128, 128);
    // Hazard trim bars along top & bottom edges
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 128, 12);
    ctx.fillRect(0, 116, 128, 12);
    // Rivet plate seams
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 18, 112, 92);
    // Child-friendly bright cyan directional chevron pointing +X
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 36);
    ctx.lineTo(84, 64);
    ctx.lineTo(46, 92);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createSalvageGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c26018';
    ctx.fillRect(0, 0, 256, 256);
    // Seamless wrap-safe sand mottling (wrapped across 256px boundary so zero grid lines!)
    for (let i = 0; i < 240; i++) {
      const x = ((i * 97) % 256);
      const y = ((i * 59) % 256);
      const r = 10 + (i % 18);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245,158,11,0.08)' : 'rgba(124,45,18,0.09)';
      for (const ox of [-256, 0, 256]) {
        for (const oy of [-256, 0, 256]) {
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _curLook = new THREE.Vector3();
const _moteDummy = new THREE.Object3D();
const _moteColor = new THREE.Color();

export function createLevel1JunkyardPreviewScene(
  container: HTMLElement,
  initialState: Level1JunkyardSceneState,
  onWebglFallback?: () => void,
  onBotInteract?: () => void
): Level1JunkyardController {
  const level = getLevelById(1);
  const track: TrackTile[] = level?.track ?? [
    { type: 'start', crystal: false },
    { type: 'normal', crystal: false },
    { type: 'normal', crystal: true },
    { type: 'normal', crystal: false },
    { type: 'normal', crystal: true },
    { type: 'gate', crystal: false }
  ];

  const disposables: Array<{ dispose: () => void }> = [];
  const trackRes = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const softwareGl = detectSoftwareGl();
  const budget = getQualityBudgetForTier(softwareGl ? 'balanced' : 'ultra');
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let viewWidth = Math.max(320, container.clientWidth || window.innerWidth);
  let viewHeight = Math.max(240, container.clientHeight || window.innerHeight);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !softwareGl,
      powerPreference: softwareGl ? 'low-power' : 'high-performance'
    });
  } catch {
    onWebglFallback?.();
    return {
      setState: () => {},
      notifyEquip: () => {},
      notifyBlockAdded: () => {},
      notifyStepMove: () => {},
      notifyCrystalCollected: () => {},
      notifyFailBump: () => {},
      notifyVictory: () => {},
      resetScene: () => {},
      dispose: () => {}
    };
  }
  renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, budget.maxPixelRatio));
  renderer.setSize(viewWidth, viewHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !softwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8bb5d6, 0.0052);

  const camera = new THREE.PerspectiveCamera(40, viewWidth / viewHeight, 0.1, 260);

  // Studio PBR Reflections via RoomEnvironment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmrem.dispose();

  // Golden-Hour Salvage Yard Sky Dome
  const skyTex = trackRes(createJunkyardSkyTexture());
  const skyDome = new THREE.Mesh(
    trackRes(new THREE.SphereGeometry(140, 24, 16)),
    trackRes(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
      })
    )
  );
  scene.add(skyDome);

  // Warm / Cool Child-Friendly Lighting Rig
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0xb45309, 0.95);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(0xfff1d6, 1.85);
  sunKey.position.set(11, 18, 12);
  sunKey.castShadow = !softwareGl;
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.camera.near = 1;
  sunKey.shadow.camera.far = 55;
  sunKey.shadow.camera.left = -16;
  sunKey.shadow.camera.right = 16;
  sunKey.shadow.camera.top = 14;
  sunKey.shadow.camera.bottom = -14;
  sunKey.shadow.bias = -0.0005;
  sunKey.shadow.normalBias = 0.02;
  scene.add(sunKey);

  const skyRim = new THREE.DirectionalLight(0x67e8f9, 0.85);
  skyRim.position.set(-12, 8, -14);
  scene.add(skyRim);

  // Salvage Yard Ground Plane (natural desert clay + scrap ridge perimeter)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const groundTex = trackRes(createSalvageGroundTexture(maxAniso));
  const groundMat = trackRes(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      color: 0xd97706,
      roughness: 0.9,
      metalness: 0.05
    })
  );
  const groundMesh = new THREE.Mesh(trackRes(new THREE.CircleGeometry(95, 48)), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.65;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Material Palette (contrasting painted salvage metals, copper, brushed steel, cyan energy)
  const rustSteelMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.68, metalness: 0.35 }));
  const tealHullMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.45 }));
  const yellowCraneMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.42 }));
  const darkIronMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 }));
  const copperMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.72 }));
  const rockMesaMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92, metalness: 0.04 }));
  const glowingCyanMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.25
    })
  );
  const warmAmberGlowMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25
    })
  );

  // Natural Perimeter: Sandstone Salvage Ridges & Distant Scrap Silhouettes
  const ridgeSpecs = [
    { x: -18, z: -12, r: 5.2, h: 7.4 },
    { x: -9, z: -22, r: 6.4, h: 9.8 },
    { x: 6, z: -24, r: 5.8, h: 8.6 },
    { x: 18, z: -14, r: 5.4, h: 7.9 },
    { x: -24, z: 2, r: 4.5, h: 5.8 }
  ];
  for (const r of ridgeSpecs) {
    const mound = new THREE.Group();
    mound.position.set(r.x, -0.65, r.z);
    const base = new THREE.Mesh(
      trackRes(new THREE.CylinderGeometry(r.r * 0.62, r.r, r.h, 7)),
      rockMesaMat
    );
    base.position.y = r.h * 0.5;
    const plate = new THREE.Mesh(
      trackRes(new THREE.CylinderGeometry(r.r * 0.7, r.r * 0.66, 0.5, 7)),
      rustSteelMat
    );
    plate.position.y = r.h * 0.45;
    mound.add(base, plate);
    scene.add(mound);
  }

  // Hero Background Prop 1: Multi-Part Articulated Salvage Crane (framed completely inside viewport!)
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-7.6, -0.65, -7.2);
  const cranePad = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(1.7, 2.0, 0.6, 8)), darkIronMat);
  cranePad.position.y = 0.3;
  const craneMast = new THREE.Mesh(trackRes(new THREE.BoxGeometry(0.9, 4.4, 0.9)), yellowCraneMat);
  craneMast.position.y = 2.5;
  craneMast.castShadow = !softwareGl;
  const craneCab = new THREE.Mesh(trackRes(new THREE.BoxGeometry(1.7, 1.1, 1.4)), tealHullMat);
  craneCab.position.set(0.2, 4.85, 0);
  const craneArmPivot = new THREE.Group();
  craneArmPivot.position.set(0, 5.15, 0);
  const craneBoom = new THREE.Mesh(trackRes(new THREE.BoxGeometry(5.8, 0.48, 0.48)), yellowCraneMat);
  craneBoom.position.set(2.35, 0.72, 0);
  craneBoom.rotation.z = 0.25;
  const hookCable = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6)), darkIronMat);
  hookCable.position.set(4.7, 0.3, 0);
  const magnetDisc = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.68, 0.68, 0.36, 12)), rustSteelMat);
  magnetDisc.position.set(4.7, -0.82, 0);
  const magnetGlow = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.55, 0.08, 8, 20)), glowingCyanMat);
  magnetGlow.rotation.x = Math.PI / 2;
  magnetGlow.position.set(4.7, -0.98, 0);
  craneArmPivot.add(craneBoom, hookCable, magnetDisc, magnetGlow);
  craneGroup.add(cranePad, craneMast, craneCab, craneArmPivot);
  scene.add(craneGroup);

  // Hero Background Prop 2: Stacked Scrapped Rover Pods + Glowing Energy Coils + Wind Beacon
  const scrapPileGroup = new THREE.Group();
  scrapPileGroup.position.set(-2.2, -0.65, -7.8);
  const podA = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(1.1, 1.25, 2.8, 10)), tealHullMat);
  podA.rotation.z = Math.PI / 2 - 0.14;
  podA.position.set(0, 1.05, 0);
  const podWindow = new THREE.Mesh(trackRes(new THREE.SphereGeometry(0.58, 12, 10)), glowingCyanMat);
  podWindow.position.set(-1.2, 1.25, 0.25);
  const tireA = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.7, 0.25, 8, 18)), darkIronMat);
  tireA.position.set(1.6, 0.8, 0.8);
  tireA.rotation.y = 0.4;
  const crateB = new THREE.Mesh(trackRes(new THREE.BoxGeometry(1.5, 1.1, 1.3)), rustSteelMat);
  crateB.position.set(2.4, 0.55, -0.5);
  crateB.rotation.y = -0.3;
  const antennaPole = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 8)), copperMat);
  antennaPole.position.set(2.4, 2.8, -0.5);
  const windRotor = new THREE.Group();
  windRotor.position.set(2.4, 4.8, -0.2);
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.Mesh(trackRes(new THREE.BoxGeometry(0.2, 1.4, 0.08)), yellowCraneMat);
    blade.rotation.z = (b * Math.PI * 2) / 3;
    blade.position.set(Math.sin(blade.rotation.z) * -0.65, Math.cos(blade.rotation.z) * 0.65, 0);
    windRotor.add(blade);
  }
  scrapPileGroup.add(podA, podWindow, tireA, crateB, antennaPole, windRotor);
  scene.add(scrapPileGroup);

  // Foreground Salvage Props (flanking track outside gameplay path for rich depth)
  const coilRack = new THREE.Group();
  coilRack.position.set(-5.8, -0.65, 3.8);
  const barrel1 = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.45, 0.48, 1.15, 10)), copperMat);
  barrel1.position.y = 0.58;
  const barrel2 = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.42, 0.44, 1.0, 10)), tealHullMat);
  barrel2.position.set(0.95, 0.5, -0.2);
  const coilTop = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.32, 0.07, 8, 16)), glowingCyanMat);
  coilTop.rotation.x = Math.PI / 2;
  coilTop.position.set(0, 1.18, 0);
  coilRack.add(barrel1, barrel2, coilTop);
  scene.add(coilRack);

  const scrapCrateRight = new THREE.Group();
  scrapCrateRight.position.set(4.5, -0.65, 4.1);
  const gearWheel = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.65, 0.2, 8, 14)), yellowCraneMat);
  gearWheel.position.set(0, 0.65, 0);
  gearWheel.rotation.y = -0.5;
  const canister = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.35, 0.35, 0.95, 10)), rustSteelMat);
  canister.position.set(1.05, 0.48, -0.35);
  scrapCrateRight.add(gearWheel, canister);
  scene.add(scrapCrateRight);

  // Elevated Magnetic Salvage-Rail Track from Tile 0 (left) -> Tile 5 (Beacon Gate, right)
  const originX = -((track.length - 1) * TILE_SPACING) * 0.5;
  const tileWorldX = (idx: number) => originX + idx * TILE_SPACING;

  const trackArrowTex = trackRes(createTrackArrowTexture(maxAniso));
  const tileDeckMat = trackRes(
    new THREE.MeshStandardMaterial({
      map: trackArrowTex,
      roughness: 0.48,
      metalness: 0.32
    })
  );
  const startDeckMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.35
    })
  );
  const gateDeckMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.35
    })
  );

  const railGroup = new THREE.Group();
  scene.add(railGroup);

  const tileTopPads: THREE.Mesh[] = [];
  const routeChevrons: THREE.Mesh[] = [];
  const crystalGroups = new Map<number, THREE.Group>();
  let landmarkRotor: THREE.Group | null = null;
  let landmarkPortalMat: THREE.MeshBasicMaterial | null = null;
  let landmarkBeaconBeamMat: THREE.MeshBasicMaterial | null = null;

  const padGeo = trackRes(new THREE.BoxGeometry(TILE_SPACING - 0.18, 0.34, 2.35));
  const legGeo = trackRes(new THREE.CylinderGeometry(0.24, 0.34, 0.9, 8));
  const chevronGeo = trackRes(new THREE.ConeGeometry(0.22, 0.45, 4));
  const crystalGeo = trackRes(new THREE.OctahedronGeometry(0.45, 0));

  track.forEach((tile, idx) => {
    const x = tileWorldX(idx);
    const tg = new THREE.Group();
    tg.position.set(x, 0.18, 0);

    // Support pylons grounded to -0.65
    for (const zOff of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(legGeo, darkIronMat);
      leg.position.set(0, -0.45, zOff);
      tg.add(leg);
    }

    const mat =
      tile.type === 'start'
        ? startDeckMat
        : tile.type === 'gate'
          ? gateDeckMat
          : tileDeckMat;

    const pad = new THREE.Mesh(padGeo, mat);
    pad.receiveShadow = true;
    pad.castShadow = !softwareGl;
    tg.add(pad);
    tileTopPads.push(pad);

    // Glowing guide chevron node above tile edge showing forward progression
    if (idx > 0) {
      const chevMat = trackRes(
        new THREE.MeshBasicMaterial({
          color: tile.type === 'gate' ? 0x34d399 : 0x38bdf8,
          transparent: true,
          opacity: 0.45
        })
      );
      const chev = new THREE.Mesh(chevronGeo, chevMat);
      chev.rotation.z = -Math.PI / 2;
      chev.position.set(0, 0.32, 0.92);
      tg.add(chev);
      routeChevrons.push(chev);
    }

    // Floating Cyan Energy Crystals (tiles 2 & 4)
    if (tile.crystal) {
      const cg = new THREE.Group();
      cg.position.set(0, 1.05, 0);
      const gem = new THREE.Mesh(crystalGeo, glowingCyanMat);
      const ring = new THREE.Mesh(
        trackRes(new THREE.TorusGeometry(0.56, 0.055, 8, 22)),
        warmAmberGlowMat
      );
      ring.rotation.x = Math.PI / 2;
      cg.add(gem, ring);
      tg.add(cg);
      crystalGroups.set(idx, cg);
    }

    // Recognizable Mission Landmark: Salvage Beacon Gate Tower at Tile 5!
    if (tile.type === 'gate') {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0.35, 0.17, 0);

      // Twin copper & amber capacitor pylons
      for (const zSide of [-1.25, 1.25]) {
        const pylonBase = new THREE.Mesh(trackRes(new THREE.BoxGeometry(0.72, 0.65, 0.72)), darkIronMat);
        pylonBase.position.set(0, 0.32, zSide);
        const pylonCol = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.24, 0.32, 2.9, 8)), copperMat);
        pylonCol.position.set(0, 1.9, zSide);
        const pylonCap = new THREE.Mesh(trackRes(new THREE.SphereGeometry(0.32, 12, 10)), warmAmberGlowMat);
        pylonCap.position.set(0, 3.45, zSide);
        gateGroup.add(pylonBase, pylonCol, pylonCap);
      }

      // Main Beacon Arch & Header Crossbeam
      const arch = new THREE.Mesh(
        trackRes(new THREE.TorusGeometry(1.38, 0.2, 10, 24, Math.PI)),
        yellowCraneMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.y = 2.05;

      // Glowing Portal Energy Field
      landmarkPortalMat = trackRes(
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide
        })
      );
      const portalDisc = new THREE.Mesh(trackRes(new THREE.CircleGeometry(1.22, 24)), landmarkPortalMat);
      portalDisc.rotation.y = Math.PI / 2;
      portalDisc.position.y = 1.9;

      // Top Rotating Lighthouse Dish & Vertical Sky Beam
      const topMast = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 8)), darkIronMat);
      topMast.position.y = 3.9;
      landmarkRotor = new THREE.Group();
      landmarkRotor.position.y = 4.55;
      const beaconCore = new THREE.Mesh(trackRes(new THREE.OctahedronGeometry(0.45, 0)), warmAmberGlowMat);
      const beaconHalo = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.75, 0.08, 8, 20)), glowingCyanMat);
      beaconHalo.rotation.x = Math.PI / 2;
      landmarkRotor.add(beaconCore, beaconHalo);

      landmarkBeaconBeamMat = trackRes(
        new THREE.MeshBasicMaterial({
          color: 0x6ee7b7,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        })
      );
      const skyBeam = new THREE.Mesh(
        trackRes(new THREE.CylinderGeometry(0.35, 1.05, 8.5, 14, 1, true)),
        landmarkBeaconBeamMat
      );
      skyBeam.position.y = 7.4;

      gateGroup.add(arch, portalDisc, topMast, landmarkRotor, skyBeam);
      tg.add(gateGroup);
    }

    railGroup.add(tg);
  });

  // Floating Ambient Junkyard Spark Motes (InstancedMesh)
  const moteCount = 24;
  const moteInst = new THREE.InstancedMesh(
    trackRes(new THREE.OctahedronGeometry(0.09, 0)),
    trackRes(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    moteCount
  );
  moteInst.frustumCulled = false;
  scene.add(moteInst);
  const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
    x: ((i * 53) % 24) - 12,
    y: 0.8 + ((i * 29) % 5),
    z: ((i * 37) % 14) - 8,
    phase: i * 0.7,
    speed: 0.65 + (i % 4) * 0.25,
    warm: i % 2 === 0
  }));
  for (let i = 0; i < moteCount; i++) {
    _moteColor.setHex(moteSeeds[i].warm ? 0xfde047 : 0x67e8f9);
    moteInst.setColorAt(i, _moteColor);
  }
  if (moteInst.instanceColor) moteInst.instanceColor.needsUpdate = true;

  // Shared Robot Rig + Companion Drone + VFX
  const tex = createProceduralTextures(maxAniso);
  const robotRig = createRobotRig(tex, softwareGl);
  const applyEquipToRig = (equipped: boolean) => {
    const ch = createEmptyChassis();
    if (equipped) {
      ch[2][1] = 'wheels';
      ch[1][2] = 'laser';
    }
    robotRig.applyChassis(ch);
  };
  applyEquipToRig(initialState.pose.equipped);
  robotRig.setCharacter(initialState.characterId);
  robotRig.setQualityBudget(budget);
  robotRig.root.rotation.y = Math.PI / 2; // face +X toward Beacon Gate
  scene.add(robotRig.root);

  const companion = createCompanionDroneRig();
  companion.setDroneStyle('scout_pip');
  scene.add(companion.root);

  const vfx = new VfxManager(scene);

  if (!softwareGl) {
    renderer.compile(scene, camera);
  }

  let state: Level1JunkyardSceneState = {
    ...initialState,
    pose: {
      ...initialState.pose,
      collectedTiles: [...initialState.pose.collectedTiles]
    }
  };

  let curBotX = tileWorldX(state.pose.tileIndex);
  let touchTimer = 0;
  let celebrateTimer = 0;
  let mood: BotMood = 'neutral';
  let moodTimer = 0;

  const computeFraming = (preset: Level1CameraPreset) => {
    const aspect = Math.max(0.45, viewWidth / viewHeight);
    const isPortrait = aspect < 0.95;
    if (preset === 'closeup') {
      const dist = isPortrait ? 10.6 : 8.2;
      return {
        camX: curBotX - 2.6,
        camY: 2.9,
        camZ: dist,
        lookX: curBotX + 1.2,
        lookY: 0.75,
        lookZ: 0
      };
    }
    const halfSpanWorld = isPortrait ? 10.8 : 10.6;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const camZ = THREE.MathUtils.clamp(halfSpanWorld / (halfTan * aspect), 21.8, 66.0);
    return {
      camX: isPortrait ? 0 : -2.2,
      camY: (isPortrait ? 5.8 : 5.3) + camZ * 0.1,
      camZ,
      lookX: isPortrait ? 0 : 0.2,
      lookY: isPortrait ? -1.45 : -0.35,
      lookZ: -0.6
    };
  };

  const initFrame = computeFraming(state.cameraPreset);
  camera.position.set(initFrame.camX, initFrame.camY, initFrame.camZ);
  _curLook.set(initFrame.lookX, initFrame.lookY, initFrame.lookZ);
  camera.lookAt(_curLook);

  // Interactive Raycasting on SparkBot / Companion
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const onPointerUp = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects([robotRig.root, companion.root], true);
    if (hits.length > 0) {
      touchTimer = 0.9;
      mood = 'happy';
      moodTimer = 1.1;
      companion.triggerHappySpin();
      vfx.emitSparks(curBotX, 1.4, 0, 0xfde047, 10, budget, 1.6);
      onBotInteract?.();
    }
  };
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    onWebglFallback?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const ro = new ResizeObserver(() => {
    viewWidth = Math.max(320, container.clientWidth || window.innerWidth);
    viewHeight = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = viewWidth / viewHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewWidth, viewHeight);
    const fr = computeFraming(state.cameraPreset);
    camera.position.set(fr.camX, fr.camY, fr.camZ);
    _curLook.set(fr.lookX, fr.lookY, fr.lookZ);
    camera.lookAt(_curLook);
  });
  ro.observe(container);

  let disposed = false;
  let scheduledFrame: { cancel: () => void } | null = null;
  let prevTime = performance.now();
  let elapsed = 0;

  const scheduleNextTick = () => {
    if (disposed || isWebGLContextLost(renderer)) return;
    scheduledFrame = scheduleAfterDraw(renderer, softwareGl, () => {
      if (!disposed) tick(performance.now());
    });
  };

  const tick = (now: number) => {
    if (disposed || isWebGLContextLost(renderer)) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    elapsed += dt;

    if (touchTimer > 0) touchTimer = Math.max(0, touchTimer - dt);
    if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - dt);
    if (moodTimer > 0) {
      moodTimer = Math.max(0, moodTimer - dt);
      if (moodTimer <= 0 && celebrateTimer <= 0 && touchTimer <= 0) mood = 'neutral';
    }

    // Background environmental life
    if (!reducedMotion) {
      windRotor.rotation.z = elapsed * 1.4;
      craneArmPivot.rotation.y = Math.sin(elapsed * 0.38) * 0.14;
      if (landmarkRotor) landmarkRotor.rotation.y = elapsed * 1.8;
    }

    // Crystal hover & collected toggle
    for (const [idx, cg] of crystalGroups.entries()) {
      const taken = state.pose.collectedTiles.includes(idx);
      cg.visible = !taken;
      if (!taken && !reducedMotion) {
        cg.rotation.y = elapsed * 2.2 + idx;
        cg.position.y = 1.05 + Math.sin(elapsed * 2.5 + idx) * 0.12;
      }
    }

    // Route chevrons wave pulse showing exact path to Beacon Gate
    for (let i = 0; i < routeChevrons.length; i++) {
      const tileIdx = i + 1;
      const inPlan = tileIdx <= state.previewReach;
      const mat = routeChevrons[i].material as THREE.MeshBasicMaterial;
      const wave = 0.55 + 0.45 * Math.sin(elapsed * 4.0 - i * 0.7);
      mat.opacity = state.highlightRoute || inPlan ? 0.35 + wave * 0.65 : 0.28 + wave * 0.25;
      routeChevrons[i].scale.setScalar(inPlan ? 1.15 : 0.9);
    }

    // Beacon Gate portal pulse
    if (landmarkPortalMat) {
      landmarkPortalMat.opacity = state.pose.won ? 0.85 : 0.36 + Math.sin(elapsed * 3.2) * 0.12;
    }
    if (landmarkBeaconBeamMat) {
      landmarkBeaconBeamMat.opacity = state.pose.won ? 0.38 : 0.16;
    }

    // Floating dust / spark motes
    for (let i = 0; i < moteCount; i++) {
      const m = moteSeeds[i];
      const y = m.y + (reducedMotion ? 0 : Math.sin(elapsed * m.speed + m.phase) * 0.45);
      _moteDummy.position.set(m.x, y, m.z);
      _moteDummy.rotation.y = elapsed + m.phase;
      _moteDummy.scale.setScalar(0.85 + Math.sin(elapsed * 2 + m.phase) * 0.25);
      _moteDummy.updateMatrix();
      moteInst.setMatrixAt(i, _moteDummy.matrix);
    }
    moteInst.instanceMatrix.needsUpdate = true;

    // Robot smooth motion along rail
    const targetX = tileWorldX(state.pose.tileIndex);
    const prevX = curBotX;
    curBotX = THREE.MathUtils.damp(curBotX, targetX, 8.5, dt);
    const moving = Math.abs(targetX - curBotX) > 0.05;
    robotRig.root.position.set(curBotX, 0.35, 0);

    // Smooth camera interpolation
    const fr = computeFraming(state.cameraPreset);
    _camTarget.set(fr.camX, fr.camY, fr.camZ);
    _lookTarget.set(fr.lookX, fr.lookY, fr.lookZ);
    camera.position.lerp(_camTarget, 1 - Math.exp(-5.0 * dt));
    _curLook.lerp(_lookTarget, 1 - Math.exp(-6.0 * dt));
    camera.lookAt(_curLook);

    const activeMood: BotMood =
      celebrateTimer > 0
        ? 'happy'
        : state.pose.failed
          ? 'sad'
          : touchTimer > 0
            ? 'happy'
            : mood;

    robotRig.update({
      dt,
      time: elapsed,
      mood: activeMood,
      speed: Math.abs(curBotX - prevX) / Math.max(0.001, dt),
      isMoving: moving,
      isAirborne: false,
      tiltPitch: 0,
      tiltRoll: 0,
      lookX: 0.25,
      lookY: celebrateTimer > 0 ? 0.22 : 0.04,
      buildTargetSlot: null,
      buildTimer: 0,
      celebrateTimer,
      touchTimer,
      scanMatch: null,
      shieldActive: false,
      turboActive: false,
      isWorking: false
    });

    companion.update(dt, elapsed, robotRig.root.position, 'track');
    vfx.update(dt);
    renderer.render(scene, camera);
    scheduleNextTick();
  };

  tick(performance.now());

  return {
    setState: (patch) => {
      const prevChar = state.characterId;
      const prevEquipped = state.pose.equipped;
      state = {
        ...state,
        ...patch,
        pose: patch.pose
          ? { ...patch.pose, collectedTiles: [...patch.pose.collectedTiles] }
          : state.pose
      };
      if (patch.characterId && patch.characterId !== prevChar) {
        robotRig.setCharacter(patch.characterId);
      }
      if (patch.pose && patch.pose.equipped !== prevEquipped) {
        applyEquipToRig(patch.pose.equipped);
      }
    },
    notifyEquip: () => {
      mood = 'happy';
      moodTimer = 1.0;
      vfx.emitSparks(curBotX, 1.15, 0, 0x38bdf8, 14, budget, 1.8);
    },
    notifyBlockAdded: () => {
      mood = 'determined';
      moodTimer = 0.65;
      vfx.emitSparks(curBotX, 1.35, 0, 0xfde047, 7, budget, 1.3);
    },
    notifyStepMove: (tileIndex) => {
      vfx.emitPuffs(tileWorldX(tileIndex) - 0.5, 0.55, 0, 0x38bdf8, 6, budget, 1.2);
    },
    notifyCrystalCollected: (tileIndex) => {
      mood = 'happy';
      moodTimer = 0.95;
      companion.triggerHappySpin();
      vfx.emitSparks(tileWorldX(tileIndex), 1.3, 0, 0x67e8f9, 14, budget, 2.0);
    },
    notifyFailBump: (tileIndex) => {
      mood = 'sad';
      moodTimer = 1.3;
      vfx.emitPuffs(tileWorldX(tileIndex), 0.75, 0, 0xfb7185, 10, budget, 1.5);
    },
    notifyVictory: () => {
      celebrateTimer = 2.8;
      mood = 'happy';
      moodTimer = 2.8;
      companion.triggerCelebrate();
      const gateX = tileWorldX(track.length - 1);
      vfx.emitShockwaveRing(gateX, 0.4, 0, 0x34d399, 0.7, 4.4, 0.9);
      vfx.emitConfetti(gateX, 2.1, 0, budget, 36);
    },
    resetScene: () => {
      celebrateTimer = 0;
      touchTimer = 0;
      mood = 'neutral';
      moodTimer = 0;
      curBotX = tileWorldX(0);
    },
    dispose: () => {
      disposed = true;
      scheduledFrame?.cancel();
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      robotRig.dispose();
      companion.dispose();
      vfx.dispose();
      disposeObject3D(scene);
      for (const r of disposables) r.dispose();
      for (const t of getSharedTextureSet(tex)) t.dispose();
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

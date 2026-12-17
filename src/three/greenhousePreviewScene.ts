import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createEmptyChassis, type BotCharacterId } from '../game/engine';
import { BALANCED_GRAPHICS_BUDGET, ECO_GRAPHICS_BUDGET } from '../game/graphicsConfig';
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
  kind: 'fern' | 'sprout' | 'lotus' | 'sapling';
  baseScale: number;
  phase: number;
  petalMat?: THREE.MeshStandardMaterial;
  petals?: THREE.Object3D[];
  fronds?: THREE.Object3D[];
  dormantColor: number;
  restoredColor: number;
}

interface ConduitPulseOrb {
  mesh: THREE.Mesh;
  railIndex: number;
  t: number;
  speed: number;
}

interface TankBubble {
  mesh: THREE.Mesh;
  yNorm: number;
  speed: number;
  angle: number;
  radius: number;
}

interface PollenMote {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  radius: number;
  colorHex: number;
}

function createSkyGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#0369a1');
    grad.addColorStop(0.28, '#0ea5e9');
    grad.addColorStop(0.49, '#5eead4');
    grad.addColorStop(0.56, '#fef08a');
    grad.addColorStop(0.72, '#0d9488');
    grad.addColorStop(1.0, '#042f2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSolarGridTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f2557';
    ctx.fillRect(0, 0, 256, 192);
    // Photovoltaic cell grid
    ctx.fillStyle = '#1d4ed8';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillRect(10 + c * 40, 10 + r * 44, 34, 38);
      }
    }
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    for (let r = 0; r <= 4; r++) {
      ctx.beginPath();
      ctx.moveTo(6, 7 + r * 44);
      ctx.lineTo(250, 7 + r * 44);
      ctx.stroke();
    }
    for (let c = 0; c <= 6; c++) {
      ctx.beginPath();
      ctx.moveTo(7 + c * 40, 7);
      ctx.lineTo(7 + c * 40, 183);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createConsoleCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawConsoleScreen(
  ctx: CanvasRenderingContext2D | null,
  tex: THREE.CanvasTexture,
  boardsCleared: number,
  boardProgress: number
): void {
  if (!ctx) return;
  ctx.fillStyle = '#081826';
  ctx.fillRect(0, 0, 256, 160);

  // Border glow
  ctx.strokeStyle = boardsCleared >= 3 ? '#34d399' : '#22d3ee';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 152);

  // Mini 4x4 schematic nodes on left
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const lit = boardsCleared >= 3 || (r === 1 && c <= Math.round(boardProgress * 3));
      ctx.fillStyle = lit ? '#22d3ee' : '#1e3a5f';
      ctx.fillRect(22 + c * 24, 26 + r * 24, 18, 18);
    }
  }

  // 3 Stage bar meters on right
  for (let s = 0; s < 3; s++) {
    const y = 32 + s * 36;
    const active = boardsCleared > s;
    const current = boardsCleared === s;
    ctx.fillStyle = '#0f2942';
    ctx.fillRect(136, y, 96, 22);
    const fillW = active ? 92 : current ? Math.max(10, Math.round(92 * boardProgress)) : 8;
    ctx.fillStyle = active ? '#34d399' : current ? '#38bdf8' : '#334155';
    ctx.fillRect(138, y + 2, fillW, 18);
  }
  tex.needsUpdate = true;
}

export function createGreenhousePreviewScene(
  container: HTMLElement,
  initialState: GreenhousePreviewState,
  onWebglFallback?: () => void,
  onBotInteract?: () => void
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

  let viewWidth = Math.max(320, container.clientWidth || window.innerWidth);
  let viewHeight = Math.max(240, container.clientHeight || window.innerHeight);
  renderer.setPixelRatio(softwareGl ? 1 : Math.min(budget.maxPixelRatio, window.devicePixelRatio || 1));
  renderer.setSize(viewWidth, viewHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = !softwareGl && budget.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'block h-full w-full touch-none';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0ea5e9);
  scene.fog = new THREE.FogExp2(0x4fd1c5, 0.0052);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(42, viewWidth / viewHeight, 0.1, 180);
  camera.position.set(0, 5.2, 13.5);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);

  // Atmospheric gradient sky dome
  const skyTex = track(createSkyGradientTexture());
  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(78, 24, 16)),
    track(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
      })
    )
  );
  scene.add(skyDome);

  // Warm sunlit daylight three-point lighting
  const hemi = new THREE.HemisphereLight(0xbaf7ef, 0x134e4a, 0.78);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.52);
  keyLight.position.set(-7.5, 13.5, 9.5);
  keyLight.castShadow = !softwareGl && budget.shadowsEnabled;
  keyLight.shadow.mapSize.set(budget.shadowMapSize || 1024, budget.shadowMapSize || 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 38;
  keyLight.shadow.camera.left = -10.5;
  keyLight.shadow.camera.right = 10.5;
  keyLight.shadow.camera.top = 10.5;
  keyLight.shadow.camera.bottom = -10.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x34d399, 0.65);
  rimLight.position.set(9, 7.5, -10);
  scene.add(rimLight);

  // Shared PBR Materials (distinct roughness & metalness contrast)
  const mossMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e6f4c, roughness: 0.88, metalness: 0.04 })
  );
  const mossTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x268c5b, roughness: 0.82, metalness: 0.05 })
  );
  const stoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.24 })
  );
  const lightStoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78, metalness: 0.14 })
  );
  const sandPadMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.74, metalness: 0.12 })
  );
  const mintRibMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      roughness: 0.28,
      metalness: 0.48,
      clearcoat: 0.65,
      emissive: 0x059669,
      emissiveIntensity: 0.14
    })
  );
  const amberStationMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.42,
      clearcoat: 0.55
    })
  );
  const brassAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.24,
      metalness: 0.82
    })
  );
  const solarTex = track(createSolarGridTexture(maxAniso));
  const solarPanelMat = track(
    new THREE.MeshStandardMaterial({
      map: solarTex,
      color: 0xffffff,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.65
    })
  );
  const domeGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcffafe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 0.95,
      depthWrite: false
    })
  );
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.84,
      roughness: 0.14,
      metalness: 0.1
    })
  );
  const soilMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3b32, roughness: 0.94, metalness: 0.02 }));
  const stemMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 }));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x78553b, roughness: 0.88 }));
  const crystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.95
    })
  );
  const cloudMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.76
    })
  );

  // 0. Soft Stylized Biosphere Clouds in Sky
  const cloudGroups: Array<{ group: THREE.Group; baseX: number; speed: number }> = [];
  const cloudSpecs = [
    { x: -16, y: 10.5, z: -26, s: 1.35 },
    { x: 14, y: 11.8, z: -29, s: 1.55 },
    { x: 2, y: 12.6, z: -34, s: 1.2 }
  ];
  const puffGeo = track(new THREE.IcosahedronGeometry(1.1, 1));
  cloudSpecs.forEach((cs, idx) => {
    const cg = new THREE.Group();
    cg.position.set(cs.x, cs.y, cs.z);
    cg.scale.setScalar(cs.s);
    const p1 = new THREE.Mesh(puffGeo, cloudMat);
    p1.scale.set(1.5, 0.72, 0.9);
    const p2 = new THREE.Mesh(puffGeo, cloudMat);
    p2.position.set(-1.15, -0.14, 0.1);
    p2.scale.set(1.0, 0.56, 0.8);
    const p3 = new THREE.Mesh(puffGeo, cloudMat);
    p3.position.set(1.15, -0.1, -0.1);
    p3.scale.set(1.1, 0.62, 0.85);
    cg.add(p1, p2, p3);
    scene.add(cg);
    cloudGroups.push({ group: cg, baseX: cs.x, speed: 0.25 + idx * 0.08 });
  });

  // 1. Living Planet Stepped Island & Distant Floating Biospheres
  const islandGroup = new THREE.Group();
  scene.add(islandGroup);

  const islandTop = new THREE.Mesh(track(new THREE.CylinderGeometry(10.8, 11.3, 0.75, 16)), mossMat);
  islandTop.position.set(0, -0.375, -1.0);
  islandTop.receiveShadow = true;
  islandGroup.add(islandTop);

  const islandInnerLawn = new THREE.Mesh(track(new THREE.CylinderGeometry(8.9, 9.2, 0.08, 16)), mossTrimMat);
  islandInnerLawn.position.set(0, 0.02, -1.0);
  islandInnerLawn.receiveShadow = true;
  islandGroup.add(islandInnerLawn);

  const islandRim = new THREE.Mesh(track(new THREE.TorusGeometry(10.65, 0.16, 8, 36)), mintRibMat);
  islandRim.rotation.x = Math.PI / 2;
  islandRim.position.set(0, 0.02, -1.0);
  islandGroup.add(islandRim);

  const islandBase = new THREE.Mesh(track(new THREE.CylinderGeometry(11.3, 8.2, 2.6, 16)), stoneMat);
  islandBase.position.set(0, -2.05, -1.0);
  islandGroup.add(islandBase);

  // Two distant floating biosphere islands for sci-fi depth
  const floatingIsles: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const createFloatingIsle = (x: number, y: number, z: number, scale: number, phase: number) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, z);
    fg.scale.setScalar(scale);

    const underRock = new THREE.Mesh(track(new THREE.ConeGeometry(2.5, 3.3, 7)), stoneMat);
    underRock.rotation.x = Math.PI;
    underRock.position.y = -1.65;

    const rimRock = new THREE.Mesh(track(new THREE.CylinderGeometry(2.8, 2.4, 0.42, 7)), lightStoneMat);
    rimRock.position.y = -0.1;

    const grassCap = new THREE.Mesh(track(new THREE.CylinderGeometry(2.65, 2.75, 0.28, 7)), mossTrimMat);
    grassCap.position.y = 0.22;

    const miniDome = new THREE.Mesh(
      track(new THREE.SphereGeometry(1.35, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      domeGlassMat
    );
    miniDome.position.y = 0.35;

    const miniArch = new THREE.Mesh(track(new THREE.TorusGeometry(1.37, 0.06, 6, 18, Math.PI)), mintRibMat);
    miniArch.position.y = 0.35;

    const spire = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.45, 0)), crystalMat);
    spire.position.set(-1.3, 0.65, 0.5);
    spire.scale.set(0.7, 1.5, 0.7);

    fg.add(underRock, rimRock, grassCap, miniDome, miniArch, spire);
    scene.add(fg);
    floatingIsles.push({ group: fg, baseY: y, phase });
  };
  createFloatingIsle(-12.5, 4.4, -18.5, 1.0, 0.2);
  createFloatingIsle(13.8, 5.2, -21.0, 0.85, 2.1);

  // Stepping stone path + SparkBot holographic work pad
  const padMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.4
    })
  );
  const botPadBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.88, 0.98, 0.08, 16)), stoneMat);
  botPadBase.position.set(-3.78, 0.06, 0.95);
  botPadBase.receiveShadow = true;
  const botPadRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.045, 8, 24)), padMat);
  botPadRing.rotation.x = Math.PI / 2;
  botPadRing.position.set(-3.78, 0.11, 0.95);
  islandGroup.add(botPadBase, botPadRing);

  [
    [-2.5, 1.55],
    [-1.4, 1.62],
    [-0.3, 1.55],
    [0.8, 1.62],
    [1.85, 1.85]
  ].forEach(([px, pz]) => {
    const outer = new THREE.Mesh(track(new RoundedBoxGeometry(0.88, 0.11, 0.76, 2, 0.08)), stoneMat);
    outer.position.set(px, 0.06, pz);
    outer.receiveShadow = true;
    const cap = new THREE.Mesh(track(new RoundedBoxGeometry(0.74, 0.06, 0.62, 2, 0.06)), sandPadMat);
    cap.position.set(px, 0.11, pz);
    cap.receiveShadow = true;
    islandGroup.add(outer, cap);
  });

  // Framing crystal-rock outcrops
  const rockGeo = track(new THREE.DodecahedronGeometry(0.65, 0));
  const gemGeo = track(new THREE.OctahedronGeometry(0.32, 0));
  [
    [-6.6, -2.5, 1.2],
    [-7.0, 1.5, 0.92],
    [7.0, -3.1, 1.35],
    [6.6, 2.3, 0.92]
  ].forEach(([rx, rz, rs], idx) => {
    const rock = new THREE.Mesh(rockGeo, stoneMat);
    rock.position.set(rx, 0.25 * rs, rz);
    rock.scale.set(rs, rs * 0.72, rs);
    rock.rotation.y = idx * 1.1;
    rock.castShadow = true;
    islandGroup.add(rock);

    for (let k = 0; k < 2; k++) {
      const gem = new THREE.Mesh(gemGeo, crystalMat);
      const sign = idx % 2 === 0 ? 1 : -1;
      gem.position.set(rx + sign * (0.48 + k * 0.24), 0.34 - k * 0.08, rz + 0.42 - k * 0.25);
      gem.scale.set(0.85 - k * 0.22, 1.45 - k * 0.35, 0.85 - k * 0.22);
      gem.rotation.z = -sign * (0.18 + k * 0.2);
      islandGroup.add(gem);
    }
  });

  // 2. Energy & Water Station (Left, x = -2.85, z = -0.85)
  const stationGroup = new THREE.Group();
  stationGroup.position.set(-2.85, 0, -0.85);
  scene.add(stationGroup);

  const stationPlinth = new THREE.Mesh(track(new RoundedBoxGeometry(3.0, 0.34, 2.45, 2, 0.08)), stoneMat);
  stationPlinth.position.y = 0.17;
  stationPlinth.receiveShadow = true;
  stationPlinth.castShadow = true;
  const stationTrim = new THREE.Mesh(track(new RoundedBoxGeometry(3.08, 0.08, 2.52, 2, 0.04)), mintRibMat);
  stationTrim.position.y = 0.34;
  stationGroup.add(stationPlinth, stationTrim);

  // Amber Solar Turbine Pylon
  const pylonBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.68, 2.85, 8)), amberStationMat);
  pylonBody.position.set(-0.42, 1.78, -0.15);
  pylonBody.castShadow = true;
  stationGroup.add(pylonBody);

  const pylonCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.58, 0.58, 0.22, 8)), stoneMat);
  pylonCollar.position.set(-0.42, 2.58, -0.15);
  stationGroup.add(pylonCollar);

  const turbineRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.72, 0.055, 8, 24)), brassAccentMat);
  turbineRing.rotation.x = Math.PI / 2;
  turbineRing.position.set(-0.42, 2.02, -0.15);
  stationGroup.add(turbineRing);

  // Twin angled photovoltaic solar wings with procedural cell texture
  const solarAssembly = new THREE.Group();
  solarAssembly.position.set(-0.42, 3.28, -0.15);
  solarAssembly.rotation.x = 0.26;
  const wingMount = new THREE.Mesh(track(new RoundedBoxGeometry(0.42, 0.22, 0.42, 2, 0.04)), stoneMat);
  const wingL = new THREE.Mesh(track(new RoundedBoxGeometry(1.15, 0.08, 0.92, 2, 0.02)), solarPanelMat);
  wingL.position.set(-0.78, 0.04, 0);
  wingL.rotation.z = 0.14;
  wingL.castShadow = true;
  const wingR = new THREE.Mesh(track(new RoundedBoxGeometry(1.15, 0.08, 0.92, 2, 0.02)), solarPanelMat);
  wingR.position.set(0.78, 0.04, 0);
  wingR.rotation.z = -0.14;
  wingR.castShadow = true;
  solarAssembly.add(wingMount, wingL, wingR);
  stationGroup.add(solarAssembly);

  const energyCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
      roughness: 0.2
    })
  );
  const energyWindow = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.34, 1.35, 1.0, 2, 0.05)),
    energyCoreMat
  );
  energyWindow.position.set(-0.42, 1.62, -0.15);
  stationGroup.add(energyWindow);

  // Hydro-Water Tank Column beside Pylon
  const tankShell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 1.82, 16)), domeGlassMat);
  tankShell.position.set(0.72, 1.3, -0.1);
  tankShell.renderOrder = 2;
  stationGroup.add(tankShell);

  const tankCapTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 16)), mintRibMat);
  tankCapTop.position.set(0.72, 2.24, -0.1);
  const tankCapBot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.46, 0.18, 16)), stoneMat);
  tankCapBot.position.set(0.72, 0.42, -0.1);
  stationGroup.add(tankCapTop, tankCapBot);

  // Graduated tank gauge rings
  for (let t = 0; t < 3; t++) {
    const tickRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.43, 0.022, 6, 20)), brassAccentMat);
    tickRing.rotation.x = Math.PI / 2;
    tickRing.position.set(0.72, 0.78 + t * 0.48, -0.1);
    stationGroup.add(tickRing);
  }

  const waterFillMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.34, 1.62, 14)), waterMat);
  waterFillMesh.position.set(0.72, 0.5, -0.1);
  stationGroup.add(waterFillMesh);

  // Animated hydro bubbles inside tank
  const tankBubbles: TankBubble[] = [];
  const bubbleGeo = track(new THREE.SphereGeometry(0.052, 8, 8));
  const bubbleMat = track(
    new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.78 })
  );
  for (let b = 0; b < 6; b++) {
    const bm = new THREE.Mesh(bubbleGeo, bubbleMat);
    stationGroup.add(bm);
    tankBubbles.push({
      mesh: bm,
      yNorm: b / 6,
      speed: 0.25 + (b % 3) * 0.09,
      angle: b * 1.1,
      radius: 0.12 + (b % 2) * 0.08
    });
  }

  // Holographic Control Console with live CanvasTexture screen
  const consoleBase = new THREE.Mesh(track(new RoundedBoxGeometry(0.9, 0.76, 0.6, 2, 0.06)), stoneMat);
  consoleBase.position.set(-0.82, 0.58, 0.88);
  consoleBase.rotation.y = 0.42;
  consoleBase.castShadow = true;

  const consoleCanvasObj = createConsoleCanvas();
  track(consoleCanvasObj.tex);
  drawConsoleScreen(consoleCanvasObj.ctx, consoleCanvasObj.tex, initialState.boardsCleared, initialState.boardProgress);

  const consoleScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.74, 0.44)),
    track(new THREE.MeshBasicMaterial({ map: consoleCanvasObj.tex }))
  );
  consoleScreen.position.set(-0.77, 1.03, 0.98);
  consoleScreen.rotation.set(-0.6, 0.42, 0);
  stationGroup.add(consoleBase, consoleScreen);

  // 3. Three Elevated Deck Conduit Bridges (Station -> Greenhouse)
  const conduitRailMats: THREE.MeshStandardMaterial[] = [];
  const railGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 3.0, 10));
  const saddleGeo = track(new THREE.CylinderGeometry(0.145, 0.145, 0.18, 10));
  const orbGeo = track(new THREE.SphereGeometry(0.13, 10, 8));
  const orbMat = track(
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95 })
  );
  const pulseOrbs: ConduitPulseOrb[] = [];

  for (let i = 0; i < 3; i++) {
    const zRail = -0.92 + (i - 1) * 0.4;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.08,
        roughness: 0.25,
        metalness: 0.55
      })
    );
    conduitRailMats.push(mat);

    const rail = new THREE.Mesh(railGeo, mat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(-0.3, 0.24, zRail);
    rail.castShadow = true;
    scene.add(rail);

    // Coupling collars on each conduit
    [-1.4, -0.3, 0.8].forEach((cx) => {
      const collar = new THREE.Mesh(saddleGeo, stoneMat);
      collar.rotation.z = Math.PI / 2;
      collar.position.set(cx, 0.24, zRail);
      scene.add(collar);
    });

    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(-1.6, 0.24, zRail);
    orb.visible = false;
    scene.add(orb);
    pulseOrbs.push({ mesh: orb, railIndex: i, t: i * 0.33, speed: 0.68 });
  }

  // 4. Sci-Fi Botanical Conservatory Greenhouse Dome (Right, x = 2.75, z = -1.0)
  const greenhouseGroup = new THREE.Group();
  greenhouseGroup.position.set(2.75, 0, -1.0);
  scene.add(greenhouseGroup);

  const domePlinth = new THREE.Mesh(track(new THREE.CylinderGeometry(3.45, 3.7, 0.44, 18)), stoneMat);
  domePlinth.position.y = 0.22;
  domePlinth.receiveShadow = true;
  domePlinth.castShadow = true;
  greenhouseGroup.add(domePlinth);

  const plinthRim = new THREE.Mesh(track(new THREE.TorusGeometry(3.26, 0.12, 8, 32)), mintRibMat);
  plinthRim.rotation.x = Math.PI / 2;
  plinthRim.position.y = 0.45;
  greenhouseGroup.add(plinthRim);

  // Translucent Geodesic Conservatory Dome + Arches + Purlin Rings + Oculus
  const domeShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(3.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    domeGlassMat
  );
  domeShell.position.y = 0.44;
  domeShell.renderOrder = 3;
  greenhouseGroup.add(domeShell);

  const ribGeo = track(new THREE.TorusGeometry(3.14, 0.08, 8, 32, Math.PI));
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(ribGeo, mintRibMat);
    rib.position.y = 0.44;
    rib.rotation.y = (i * Math.PI) / 3;
    greenhouseGroup.add(rib);
  }

  // Horizontal structural purlin ring + top oculus skylight ring
  const purlinRing = new THREE.Mesh(track(new THREE.TorusGeometry(2.58, 0.055, 8, 32)), mintRibMat);
  purlinRing.rotation.x = Math.PI / 2;
  purlinRing.position.y = 2.18;
  greenhouseGroup.add(purlinRing);

  const oculusRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.9, 0.085, 8, 24)), brassAccentMat);
  oculusRing.rotation.x = Math.PI / 2;
  oculusRing.position.y = 3.44;
  greenhouseGroup.add(oculusRing);

  // Front Circular Airlock Portal
  const portalArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.76, 0.12, 10, 22, Math.PI)), mintRibMat);
  portalArch.position.set(0, 0.45, 3.12);
  const portalGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
  );
  const portalDoor = new THREE.Mesh(track(new THREE.CircleGeometry(0.66, 18, 0, Math.PI)), portalGlowMat);
  portalDoor.position.set(0, 0.45, 3.09);
  greenhouseGroup.add(portalArch, portalDoor);

  // Overhead Greenhouse Sun-Lamp Carousel
  const sunLampGroup = new THREE.Group();
  sunLampGroup.position.set(0, 3.06, 0);
  const sunLampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.18,
      roughness: 0.18
    })
  );
  const sunLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 14, 10)), sunLampMat);
  const sunHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.58, 0.04, 8, 24)), brassAccentMat);
  sunHalo.rotation.x = Math.PI / 2;
  sunLampGroup.add(sunLamp, sunHalo);
  greenhouseGroup.add(sunLampGroup);

  const domeInteriorLight = new THREE.PointLight(0x6ee7b7, 0.5, 10);
  domeInteriorLight.position.set(0, 2.55, 0);
  greenhouseGroup.add(domeInteriorLight);

  // Terraced Hydroponic Planter Beds inside Greenhouse
  [
    { x: -1.28, y: 0.58, z: -0.45, w: 1.55, d: 1.75 },
    { x: 1.28, y: 0.58, z: -0.45, w: 1.55, d: 1.75 },
    { x: 0, y: 0.82, z: -1.48, w: 2.0, d: 1.2 }
  ].forEach((bed) => {
    const frame = new THREE.Mesh(track(new RoundedBoxGeometry(bed.w, 0.3, bed.d, 2, 0.06)), stoneMat);
    frame.position.set(bed.x, bed.y, bed.z);
    const rim = new THREE.Mesh(
      track(new RoundedBoxGeometry(bed.w + 0.06, 0.05, bed.d + 0.06, 2, 0.03)),
      mintRibMat
    );
    rim.position.set(bed.x, bed.y + 0.14, bed.z);
    const soil = new THREE.Mesh(
      track(new RoundedBoxGeometry(bed.w - 0.16, 0.1, bed.d - 0.16, 2, 0.03)),
      soilMat
    );
    soil.position.set(bed.x, bed.y + 0.13, bed.z);
    greenhouseGroup.add(frame, rim, soil);
  });

  // Two-Tier Water Cascade & Glowing Seed-Core Spire inside Dome
  const upperPool = new THREE.Mesh(track(new THREE.CylinderGeometry(0.6, 0.66, 0.24, 14)), stoneMat);
  upperPool.position.set(0, 0.68, -0.45);
  const upperWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 14)), waterMat);
  upperWater.position.set(0, 0.8, -0.45);

  const lowerPool = new THREE.Mesh(track(new THREE.CylinderGeometry(0.84, 0.92, 0.22, 16)), stoneMat);
  lowerPool.position.set(0, 0.48, 0.92);
  const lowerWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 16)), waterMat);
  lowerWater.position.set(0, 0.59, 0.92);

  const waterBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.08, 1.38)), waterMat);
  waterBridge.position.set(0, 0.66, 0.22);
  waterBridge.rotation.x = 0.16;

  const basinCrystal = new THREE.Mesh(gemGeo, crystalMat);
  basinCrystal.position.set(0, 0.95, 0.92);
  basinCrystal.scale.set(0.95, 1.55, 0.95);
  greenhouseGroup.add(upperPool, upperWater, lowerPool, lowerWater, waterBridge, basinCrystal);

  // Scientifically Inspired Composite Botanical Specimens (3–7 part groups)
  const floraNodes: FloraNode[] = [];
  const fernGeo = track(new THREE.ConeGeometry(0.16, 0.62, 5));
  const petalGeo = track(new THREE.ConeGeometry(0.11, 0.34, 4));
  const budGeo = track(new THREE.OctahedronGeometry(0.14, 0));
  const stemGeo = track(new THREE.CylinderGeometry(0.032, 0.048, 0.4, 6));
  const stamenGeo = track(new THREE.SphereGeometry(0.085, 10, 8));
  const stamenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.45,
      roughness: 0.25
    })
  );

  const floraSpecs: Array<{
    x: number;
    y: number;
    z: number;
    kind: FloraNode['kind'];
    scale: number;
    restoredColor: number;
  }> = [
    { x: -1.35, y: 0.74, z: -0.92, kind: 'fern', scale: 1.28, restoredColor: 0x16a34a },
    { x: -1.05, y: 0.74, z: -0.15, kind: 'lotus', scale: 1.18, restoredColor: 0x8b5cf6 },
    { x: -1.55, y: 0.74, z: 0.08, kind: 'sprout', scale: 1.12, restoredColor: 0x10b981 },
    { x: 1.35, y: 0.74, z: -0.92, kind: 'fern', scale: 1.28, restoredColor: 0x059669 },
    { x: 1.05, y: 0.74, z: -0.15, kind: 'lotus', scale: 1.2, restoredColor: 0xec4899 },
    { x: 1.55, y: 0.74, z: 0.08, kind: 'sprout', scale: 1.12, restoredColor: 0x22c55e },
    { x: -0.58, y: 0.98, z: -1.52, kind: 'lotus', scale: 1.24, restoredColor: 0x0284c7 },
    { x: 0.58, y: 0.98, z: -1.52, kind: 'lotus', scale: 1.24, restoredColor: 0xf43f5e },
    { x: 0, y: 0.98, z: -1.68, kind: 'sapling', scale: 1.32, restoredColor: 0x16a34a },
    { x: -1.85, y: 0.44, z: 1.38, kind: 'sprout', scale: 1.08, restoredColor: 0x22c55e },
    { x: 1.85, y: 0.44, z: 1.38, kind: 'lotus', scale: 1.14, restoredColor: 0xa855f7 },
    // Exterior biosphere garden clusters
    { x: 5.8, y: 0.04, z: 1.4, kind: 'lotus', scale: 1.22, restoredColor: 0xf59e0b },
    { x: 6.25, y: 0.04, z: 0.85, kind: 'fern', scale: 1.18, restoredColor: 0x10b981 },
    { x: -5.3, y: 0.04, z: 1.6, kind: 'sprout', scale: 1.12, restoredColor: 0x22c55e },
    { x: -5.8, y: 0.04, z: 1.05, kind: 'lotus', scale: 1.12, restoredColor: 0xec4899 }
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
        roughness: 0.38
      })
    );

    const petals: THREE.Object3D[] = [];
    const fronds: THREE.Object3D[] = [];

    if (spec.kind === 'fern') {
      for (let f = 0; f < 5; f++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (f * Math.PI * 2) / 5;
        const frond = new THREE.Mesh(fernGeo, petalMat);
        frond.position.y = 0.28;
        frond.rotation.z = 0.28;
        pivot.add(frond);
        g.add(pivot);
        fronds.push(frond);
      }
    } else if (spec.kind === 'sprout') {
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.2;
      g.add(stem);
      for (let pair = 0; pair < 2; pair++) {
        const yOff = 0.22 + pair * 0.16;
        const s = pair === 0 ? 1 : 0.78;
        const leafL = new THREE.Mesh(budGeo, petalMat);
        leafL.scale.set(1.25 * s, 0.45 * s, 0.72 * s);
        leafL.position.set(-0.14 * s, yOff, 0);
        leafL.rotation.z = 0.42;
        const leafR = new THREE.Mesh(budGeo, petalMat);
        leafR.scale.set(1.25 * s, 0.45 * s, 0.72 * s);
        leafR.position.set(0.14 * s, yOff, 0);
        leafR.rotation.z = -0.42;
        g.add(leafL, leafR);
      }
      const mistPod = new THREE.Mesh(stamenGeo, stamenMat);
      mistPod.position.y = 0.44;
      mistPod.scale.setScalar(0.8);
      g.add(mistPod);
    } else if (spec.kind === 'sapling') {
      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.12, 0.68, 7)), trunkMat);
      trunk.position.y = 0.34;
      g.add(trunk);
      [
        { x: 0, y: 0.78, z: 0, r: 0.44 },
        { x: -0.26, y: 0.62, z: 0.14, r: 0.28 },
        { x: 0.26, y: 0.64, z: -0.1, r: 0.28 }
      ].forEach((canopy) => {
        const puff = new THREE.Mesh(track(new THREE.IcosahedronGeometry(canopy.r, 1)), petalMat);
        puff.position.set(canopy.x, canopy.y, canopy.z);
        g.add(puff);
      });
      const crownStar = new THREE.Mesh(stamenGeo, stamenMat);
      crownStar.position.set(0, 1.18, 0);
      g.add(crownStar);
    } else {
      // Multi-petal Lotus Blossom that unfolds open as restoration climbs
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.2;
      const stamen = new THREE.Mesh(stamenGeo, stamenMat);
      stamen.position.y = 0.42;
      g.add(stem, stamen);

      for (let p = 0; p < 6; p++) {
        const pivot = new THREE.Group();
        pivot.position.y = 0.38;
        pivot.rotation.y = (p * Math.PI * 2) / 6;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.position.set(0, 0.14, 0.06);
        petal.scale.set(1.0, 1.0, 0.55);
        pivot.add(petal);
        g.add(pivot);
        petals.push(petal);
      }
    }

    if (isExterior) islandGroup.add(g);
    else greenhouseGroup.add(g);

    floraNodes.push({
      group: g,
      kind: spec.kind,
      baseScale: spec.scale,
      phase: idx * 0.62,
      petalMat,
      petals,
      fronds,
      dormantColor: 0x5c7265,
      restoredColor: spec.restoredColor
    });
  });

  // 24 Instanced Bioluminescent Pollen & Spore Motes
  const pollenCount = 24;
  const pollenInst = new THREE.InstancedMesh(
    track(new THREE.OctahedronGeometry(0.055, 0)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        toneMapped: false
      })
    ),
    pollenCount
  );
  pollenInst.frustumCulled = false;
  greenhouseGroup.add(pollenInst);

  const pollenData: PollenMote[] = [];
  const pollenPalette = [0xfde047, 0x34d399, 0x67e8f9, 0xf472b6];
  const _pollenDummy = new THREE.Object3D();
  const _pollenColor = new THREE.Color();
  for (let i = 0; i < pollenCount; i++) {
    const angle = (i / pollenCount) * Math.PI * 2;
    const rad = 0.55 + (i % 4) * 0.55;
    pollenData.push({
      x: Math.cos(angle) * rad,
      y: 0.65 + (i % 5) * 0.42,
      z: Math.sin(angle) * rad,
      phase: i * 0.77,
      speed: 0.45 + (i % 3) * 0.18,
      radius: rad,
      colorHex: pollenPalette[i % pollenPalette.length]
    });
    _pollenDummy.position.set(0, -20, 0);
    _pollenDummy.scale.setScalar(0.001);
    _pollenDummy.updateMatrix();
    pollenInst.setMatrixAt(i, _pollenDummy.matrix);
    _pollenColor.setHex(pollenPalette[i % pollenPalette.length]);
    pollenInst.setColorAt(i, _pollenColor);
  }
  pollenInst.instanceMatrix.needsUpdate = true;
  if (pollenInst.instanceColor) pollenInst.instanceColor.needsUpdate = true;

  // 5. SparkBot Rig + Companion Drone + VFX Manager
  const tex = createProceduralTextures(maxAniso);
  const robotRig = createRobotRig(tex, softwareGl);
  const previewChassis = createEmptyChassis();
  previewChassis[2][1] = 'wheels';
  previewChassis[1][2] = 'laser';
  robotRig.applyChassis(previewChassis);
  robotRig.setCharacter(initialState.characterId);
  robotRig.setQualityBudget(budget);
  robotRig.root.position.set(-3.78, 0.12, 0.95);
  robotRig.root.rotation.y = 0.6;
  scene.add(robotRig.root);

  const companion = createCompanionDroneRig();
  companion.setDroneStyle('scout_pip');
  scene.add(companion.root);

  const vfx = new VfxManager(scene);

  // Pre-warm shaders on GPU devices
  if (!softwareGl) {
    renderer.compile(scene, camera);
  }

  // Runtime state & animation timers
  let state: GreenhousePreviewState = { ...initialState };
  let visualRestoration = Math.min(1, Math.max(0, state.boardsCleared / 3));
  let tapAnimTimer = 0;
  let celebrateTimer = 0;
  let touchTimer = 0;
  let mood: BotMood = 'neutral';
  let moodTimer = 0;

  // Orbit drag & interactive tap raycast on SparkBot / Companion
  let orbitYaw = 0;
  let orbitPitch = 0;
  let dragging = false;
  let pointerMovedPx = 0;
  let downX = 0;
  let downY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    pointerMovedPx = 0;
    downX = e.clientX;
    downY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    pointerMovedPx = Math.max(pointerMovedPx, Math.hypot(e.clientX - downX, e.clientY - downY));
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    orbitYaw = THREE.MathUtils.clamp(orbitYaw - dx * 0.0045, -0.58, 0.58);
    orbitPitch = THREE.MathUtils.clamp(orbitPitch + dy * 0.003, -0.2, 0.28);
  };
  const onPointerUp = (e: PointerEvent) => {
    const wasTap = dragging && pointerMovedPx < 10;
    dragging = false;
    if (!wasTap) return;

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
      vfx.emitSparks(
        robotRig.root.position.x,
        robotRig.root.position.y + 1.3,
        robotRig.root.position.z,
        0xfde047,
        10,
        budget,
        1.6
      );
      onBotInteract?.();
    }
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
    viewWidth = Math.max(320, container.clientWidth || window.innerWidth);
    viewHeight = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = viewWidth / viewHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewWidth, viewHeight);
  });
  ro.observe(container);

  const _camTarget = new THREE.Vector3();
  const _lookTarget = new THREE.Vector3();
  const _curLook = new THREE.Vector3(0.1, 1.1, -0.8);
  const _dormantCol = new THREE.Color();
  const _restoredCol = new THREE.Color();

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

    if (tapAnimTimer > 0) tapAnimTimer = Math.max(0, tapAnimTimer - dt);
    if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - dt);
    if (touchTimer > 0) touchTimer = Math.max(0, touchTimer - dt);
    if (moodTimer > 0) {
      moodTimer = Math.max(0, moodTimer - dt);
      if (moodTimer <= 0 && celebrateTimer <= 0 && touchTimer <= 0) mood = 'neutral';
    }

    const targetRestoration = Math.min(
      1,
      Math.max(0, (state.boardsCleared + state.boardProgress * 0.35) / 3)
    );
    visualRestoration = THREE.MathUtils.damp(visualRestoration, targetRestoration, 3.8, dt);

    // Subtle clouds & floating biospheres
    if (!reducedMotion) {
      for (const cl of cloudGroups) {
        cl.group.position.x = cl.baseX + Math.sin(elapsed * 0.14 * cl.speed) * 2.2;
      }
      for (const fl of floatingIsles) {
        fl.group.position.y = fl.baseY + Math.sin(elapsed * 0.8 + fl.phase) * 0.25;
      }
      turbineRing.rotation.z = elapsed * (0.4 + visualRestoration * 2.6);
      sunLampGroup.rotation.y = elapsed * (0.35 + visualRestoration * 1.4);
    }

    // Hydro-Water Tank fluid level & rising bubbles
    const waterScaleY = 0.22 + visualRestoration * 0.78;
    waterFillMesh.scale.y = waterScaleY;
    waterFillMesh.position.y = 0.5 + waterScaleY * 1.62 * 0.5;
    const tankTopY = 0.5 + waterScaleY * 1.62;
    for (const tb of tankBubbles) {
      tb.yNorm = (tb.yNorm + dt * tb.speed * (0.4 + visualRestoration * 1.4)) % 1;
      const by = 0.55 + tb.yNorm * Math.max(0.2, tankTopY - 0.62);
      tb.mesh.position.set(
        0.72 + Math.cos(tb.angle + elapsed * 1.6) * tb.radius,
        by,
        -0.1 + Math.sin(tb.angle + elapsed * 1.6) * tb.radius
      );
      tb.mesh.visible = visualRestoration > 0.08 && by < tankTopY - 0.04;
    }

    // Water, Energy & Greenhouse emissive lighting
    const pulse = reducedMotion ? 0 : Math.sin(elapsed * 3.4) * 0.14;
    waterMat.color.setHex(visualRestoration > 0.15 ? 0x22d3ee : 0x334155);
    waterMat.emissiveIntensity = 0.08 + visualRestoration * 0.82 + (visualRestoration > 0.2 ? pulse : 0);

    energyCoreMat.emissiveIntensity = 0.35 + visualRestoration * 1.15 + pulse * 0.4;
    solarPanelMat.emissiveIntensity = 0.18 + visualRestoration * 0.42;
    sunLampMat.emissiveIntensity = 0.2 + visualRestoration * 1.15;
    domeInteriorLight.intensity = 0.4 + visualRestoration * 1.25;
    portalGlowMat.color.setHex(state.boardsCleared >= 3 ? 0x10b981 : 0x38bdf8);
    portalGlowMat.opacity = 0.25 + visualRestoration * 0.55;
    mintRibMat.emissiveIntensity = 0.1 + visualRestoration * 0.32;

    // Conduit rails & travelling energy/water pulse orbs
    for (let i = 0; i < conduitRailMats.length; i++) {
      const active =
        state.boardsCleared > i || (state.boardsCleared === i && state.boardProgress >= 0.99);
      conduitRailMats[i].color.setHex(active ? 0x67e8f9 : 0x475569);
      conduitRailMats[i].emissiveIntensity = active ? 1.05 + pulse : 0.08;

      const orb = pulseOrbs[i];
      orb.mesh.visible = active;
      if (active) {
        orb.t = (orb.t + dt * (reducedMotion ? 0.25 : orb.speed)) % 1;
        orb.mesh.position.x = THREE.MathUtils.lerp(-1.65, 1.05, orb.t);
      }
    }

    // Botanical flora growth, color shift & lotus petal unfolding
    for (const node of floraNodes) {
      const bloomScale = node.baseScale * (0.42 + visualRestoration * 0.68);
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 2.0 + node.phase) * (0.045 * visualRestoration);
      node.group.scale.setScalar(bloomScale);
      node.group.rotation.z = sway;

      if (node.petals) {
        const openAngle = 0.22 + visualRestoration * 0.82;
        for (const pt of node.petals) {
          pt.rotation.x = openAngle;
        }
      }
      if (node.fronds) {
        const spread = 0.22 + visualRestoration * 0.34;
        for (const fr of node.fronds) {
          fr.rotation.z = spread;
        }
      }

      if (node.petalMat) {
        _dormantCol.setHex(node.dormantColor);
        _restoredCol.setHex(node.restoredColor);
        node.petalMat.color.lerpColors(_dormantCol, _restoredCol, visualRestoration);
        node.petalMat.emissiveIntensity = 0.04 + visualRestoration * 0.22;
      }
    }

    // Instanced pollen motes floating inside dome
    for (let i = 0; i < pollenData.length; i++) {
      const pm = pollenData[i];
      const activeMotes = Math.floor(visualRestoration * pollenCount);
      if (i >= activeMotes) {
        _pollenDummy.position.set(0, -20, 0);
        _pollenDummy.scale.setScalar(0.001);
      } else {
        const rise = ((elapsed * pm.speed + pm.phase) % 2.4) / 2.4;
        const px = pm.x + Math.sin(elapsed * 1.4 + pm.phase) * 0.22;
        const py = 0.65 + rise * 2.15;
        const pz = pm.z + Math.cos(elapsed * 1.2 + pm.phase) * 0.22;
        const sc = Math.sin(rise * Math.PI) * (0.75 + visualRestoration * 0.5);
        _pollenDummy.position.set(px, py, pz);
        _pollenDummy.rotation.set(elapsed + pm.phase, elapsed * 1.3, 0);
        _pollenDummy.scale.setScalar(Math.max(0.01, sc));
      }
      _pollenDummy.updateMatrix();
      pollenInst.setMatrixAt(i, _pollenDummy.matrix);
    }
    pollenInst.instanceMatrix.needsUpdate = true;

    basinCrystal.rotation.y = elapsed * (reducedMotion ? 0.15 : 0.95);

    // Responsive aspect-aware camera framing:
    // - Portrait + puzzleOpen: place 3D diorama cleanly in the UPPER viewport band above the bottom puzzle dock
    // - Landscape + puzzleOpen: shift lookTarget right so 3D diorama sits cleanly on the LEFT side beside the puzzle
    // - Inspect / Restored (!puzzleOpen): center-frame the entire Living Planet Greenhouse
    const aspect = viewWidth / viewHeight;
    const isPortrait = aspect < 0.95;

    let baseDist = 12.2;
    let baseY = 4.8;
    let lookX = 0.25;
    let lookY = 1.25;
    const lookZ = -0.85;

    if (state.puzzleOverlayOpen) {
      if (isPortrait) {
        // Fit full diorama span (-4.6 to +5.4) horizontally within portrait width
        // and shift lookY downward so the diorama renders in the upper viewport band above the puzzle dock.
        baseDist = THREE.MathUtils.clamp(16.2 / Math.max(0.48, aspect), 18.5, 29.5);
        baseY = 5.6 + (baseDist - 18.5) * 0.18;
        lookX = -0.15;
        lookY = THREE.MathUtils.clamp(-0.65 - (0.75 - aspect) * 7.8, -2.25, -0.55);
      } else {
        // Keep SparkBot comfortably inside the left edge while framing Station + Dome beside the right puzzle card
        const compactLand = aspect < 1.5;
        baseDist = compactLand ? 16.4 : 14.2;
        baseY = compactLand ? 5.5 : 5.0;
        lookX = compactLand ? 1.45 : 1.95;
        lookY = 1.15;
      }
    } else if (isPortrait) {
      baseDist = THREE.MathUtils.clamp(15.6 / Math.max(0.48, aspect), 16.5, 27.0);
      baseY = 5.4 + (baseDist - 16.5) * 0.14;
      lookX = -0.1;
      lookY = 1.05;
    }

    _camTarget.set(
      lookX + Math.sin(orbitYaw) * baseDist * 0.85,
      baseY + orbitPitch * 4.5,
      lookZ + Math.cos(orbitYaw) * baseDist
    );
    _lookTarget.set(lookX, lookY, lookZ);
    camera.position.lerp(_camTarget, 1 - Math.exp(-5.5 * dt));
    _curLook.lerp(_lookTarget, 1 - Math.exp(-6.5 * dt));
    camera.lookAt(_curLook);

    // SparkBot & Companion animations
    const activeMood: BotMood =
      celebrateTimer > 0 ? 'happy' : touchTimer > 0 ? 'happy' : tapAnimTimer > 0 ? 'build' : mood;
    robotRig.update({
      dt,
      time: elapsed,
      mood: activeMood,
      speed: 0,
      isMoving: false,
      isAirborne: false,
      tiltPitch: 0,
      tiltRoll: 0,
      lookX: tapAnimTimer > 0 ? -0.35 : 0.25 + Math.sin(elapsed * 0.7) * 0.18,
      lookY: celebrateTimer > 0 ? 0.24 : 0.06,
      buildTargetSlot: tapAnimTimer > 0 ? [1, 2] : null,
      buildTimer: tapAnimTimer,
      celebrateTimer,
      touchTimer,
      scanMatch: null,
      shieldActive: false,
      turboActive: false,
      isWorking: tapAnimTimer > 0
    });

    companion.update(dt, elapsed, robotRig.root.position, 'workshop');
    vfx.update(dt);

    renderer.render(scene, camera);
    scheduleNextTick();
  };

  tick(performance.now());

  return {
    setState: (patch) => {
      const prevChar = state.characterId;
      const prevCleared = state.boardsCleared;
      const prevProg = state.boardProgress;
      state = { ...state, ...patch };
      if (patch.characterId && patch.characterId !== prevChar) {
        robotRig.setCharacter(patch.characterId);
      }
      if (
        (patch.boardsCleared !== undefined && patch.boardsCleared !== prevCleared) ||
        (patch.boardProgress !== undefined && patch.boardProgress !== prevProg)
      ) {
        drawConsoleScreen(
          consoleCanvasObj.ctx,
          consoleCanvasObj.tex,
          state.boardsCleared,
          state.boardProgress
        );
      }
    },
    notifyTileTap: (poweredRatio) => {
      tapAnimTimer = 0.28;
      mood = poweredRatio > 0.5 ? 'determined' : 'build';
      moodTimer = 0.85;
      vfx.emitSparks(-3.62, 1.08, 0.12, 0x38bdf8, 7, budget, 1.35);
    },
    notifyCoreLit: () => {
      mood = 'happy';
      moodTimer = 1.05;
      companion.triggerHappySpin();
      vfx.emitSparks(2.75, 1.35, -0.3, 0x34d399, 14, budget, 2.0);
    },
    notifyBoardSolved: (boardNumber) => {
      celebrateTimer = 0.9;
      mood = 'happy';
      moodTimer = 1.15;
      companion.triggerHappySpin();
      vfx.emitShockwaveRing(2.75, 0.48, -1.0, 0x34d399, 0.8, 4.0, 0.68);
      vfx.emitPuffs(2.75, 0.72, -0.35, 0x67e8f9, 10, budget, 1.8);
      vfx.emitSparks(-0.3, 0.4, -0.92 + (boardNumber - 2) * 0.4, 0x22d3ee, 14, budget, 2.1);
    },
    notifyFullRestoration: () => {
      celebrateTimer = 2.8;
      mood = 'happy';
      moodTimer = 2.8;
      companion.triggerCelebrate();
      vfx.emitShockwaveRing(2.75, 0.52, -1.0, 0x10b981, 0.9, 5.4, 1.0);
      vfx.emitConfetti(2.75, 1.7, -1.0, budget, 40);
      vfx.emitPuffs(2.75, 0.9, 0.2, 0xa7f3d0, 14, budget, 2.4);
      vfx.emitSparks(-3.78, 1.35, 0.95, 0xfde047, 16, budget, 2.2);
    },
    resetEffects: () => {
      celebrateTimer = 0;
      tapAnimTimer = 0;
      touchTimer = 0;
      mood = 'neutral';
      moodTimer = 0;
      visualRestoration = 0;
      orbitYaw = 0;
      orbitPitch = 0;
      drawConsoleScreen(consoleCanvasObj.ctx, consoleCanvasObj.tex, 0, 0);
    },
    dispose: () => {
      disposed = true;
      scheduledFrame?.cancel();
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
      for (const t of getSharedTextureSet(tex)) t.dispose();
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

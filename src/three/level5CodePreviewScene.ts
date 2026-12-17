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

export interface Level5PreviewPose {
  tileIndex: number;
  running: boolean;
  boosting: boolean;
  failed: boolean;
  won: boolean;
  collectedTiles: number[];
}

export interface Level5PreviewSceneState {
  characterId: BotCharacterId;
  dockCollapsed: boolean;
  previewEndTile: number;
  previewBlocked: boolean;
  highlightRamps: boolean;
  pose: Level5PreviewPose;
}

export interface Level5CodePreviewController {
  setState: (patch: Partial<Level5PreviewSceneState>) => void;
  notifyBlockAdded: () => void;
  notifyCrystalCollected: (tileIndex: number) => void;
  notifyBoosterBlast: (tileIndex: number) => void;
  notifyFailBump: (tileIndex: number) => void;
  notifyVictory: () => void;
  resetScene: () => void;
  dispose: () => void;
}

const TRACK_SPACING = 2.6;

function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.42, '#38bdf8');
    grad.addColorStop(0.75, '#bae6fd');
    grad.addColorStop(1, '#fef3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRampChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9d174d';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.strokeStyle = '#f9a8d4';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const yOff of [42, 86]) {
      ctx.beginPath();
      ctx.moveTo(28, yOff + 14);
      ctx.lineTo(64, yOff - 10);
      ctx.lineTo(100, yOff + 14);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLevel5CodePreviewScene(
  container: HTMLElement,
  initialState: Level5PreviewSceneState,
  onWebglFallback?: () => void,
  onBotInteract?: () => void
): Level5CodePreviewController {
  const level = getLevelById(5);
  const track: TrackTile[] = level?.track ?? [
    { type: 'start', crystal: false },
    { type: 'ramp', crystal: false },
    { type: 'ramp', crystal: true },
    { type: 'normal', crystal: false },
    { type: 'ramp', crystal: false },
    { type: 'ramp', crystal: true },
    { type: 'normal', crystal: false },
    { type: 'gate', crystal: false }
  ];

  const disposables: Array<{ dispose: () => void }> = [];
  const trackRes = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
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
      notifyBlockAdded: () => {},
      notifyCrystalCollected: () => {},
      notifyBoosterBlast: () => {},
      notifyFailBump: () => {},
      notifyVictory: () => {},
      resetScene: () => {},
      dispose: () => {}
    };
  }
  renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, budget.maxPixelRatio));
  renderer.setSize(viewWidth, viewHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0042);

  const camera = new THREE.PerspectiveCamera(39, viewWidth / viewHeight, 0.1, 320);

  // Environment IBL via RoomEnvironment (disposed right after bake)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmrem.dispose();

  // Sky Dome
  const skyTex = trackRes(createSkyTexture());
  const skyDome = new THREE.Mesh(
    trackRes(new THREE.SphereGeometry(155, 24, 16)),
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

  // Canyon Skylight & Warm Directional Sun
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xf59e0b, 0.95);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
  sun.position.set(12, 20, 14);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.72);
  rim.position.set(-14, 9, -16);
  scene.add(hemi, sun, rim);

  // Stylized Canyon Floor & Sandstone Mesas + Drifting Clouds
  const floorMesh = new THREE.Mesh(
    trackRes(new THREE.CircleGeometry(75, 48)),
    trackRes(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 }))
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -3.2, -10);
  scene.add(floorMesh);

  const mesaMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }));
  const mesaCapMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.85 }));
  const mesaSpecs = [
    { x: -16, z: -6, r: 4.4, h: 6.5 },
    { x: -14, z: -24, r: 5.5, h: 9.2 },
    { x: 16, z: -12, r: 4.8, h: 7.4 },
    { x: 15, z: -28, r: 6.0, h: 10.5 },
    { x: -5, z: -38, r: 7.5, h: 11.5 }
  ];
  for (const m of mesaSpecs) {
    const g = new THREE.Group();
    g.position.set(m.x, -3.2, m.z);
    const body = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(m.r * 0.68, m.r, m.h, 8)), mesaMat);
    body.position.y = m.h * 0.5;
    const cap = new THREE.Mesh(trackRes(new THREE.CylinderGeometry(m.r * 0.72, m.r * 0.7, 0.7, 8)), mesaCapMat);
    cap.position.y = m.h + 0.35;
    g.add(body, cap);
    scene.add(g);
  }

  const cloudMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }));
  const cloudGeo = trackRes(new THREE.IcosahedronGeometry(1.1, 1));
  const clouds: Array<{ group: THREE.Group; baseX: number; speed: number }> = [];
  for (let i = 0; i < 4; i++) {
    const cg = new THREE.Group();
    const baseX = -15 + i * 10;
    cg.position.set(baseX, 8.5 + (i % 2) * 1.8, -14 - i * 4);
    for (let j = 0; j < 3; j++) {
      const p = new THREE.Mesh(cloudGeo, cloudMat);
      p.position.set((j - 1) * 1.2, j === 1 ? 0.3 : 0, 0);
      p.scale.set(j === 1 ? 1.35 : 0.95, 0.62, 0.85);
      cg.add(p);
    }
    scene.add(cg);
    clouds.push({ group: cg, baseX, speed: 0.25 + i * 0.08 });
  }

  // Build Elevated 8-Tile Steep Sky Ramp Track along +X (so left-to-right matches code reading direction!)
  // Start Tile 0 is at x = -11.2, Gate Tile 7 is at x = +11.2 -> completely intuitive left-to-right visual flow!
  const trackOriginX = -((track.length - 1) * TRACK_SPACING) * 0.5;
  const tileWorldX = (idx: number) => trackOriginX + idx * TRACK_SPACING;
  const tileSurfaceY = (idx: number) => (track[idx]?.type === 'ramp' ? 0.48 : 0);

  const deckMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.25 }));
  const startMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.3, roughness: 0.45 }));
  const gateFloorMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x10b981, emissiveIntensity: 0.38, roughness: 0.4 }));
  const trimGoldMat = trackRes(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.45 }));
  const pillarMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }));
  const rampTex = trackRes(createRampChevronTexture());
  const rampMats: THREE.MeshStandardMaterial[] = [];

  const crystalMat = trackRes(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.2
    })
  );
  const crystalRingMat = trackRes(
    new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.75 })
  );

  const previewMarkerMat = trackRes(
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 })
  );
  const previewWarnMat = trackRes(
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
  );

  const trackGroup = new THREE.Group();
  scene.add(trackGroup);

  const crystalMeshes = new Map<number, THREE.Group>();
  const previewDots: THREE.Mesh[] = [];
  const pillarGeo = trackRes(new THREE.CylinderGeometry(0.24, 0.34, 3.4, 8));
  const deckGeo = trackRes(new THREE.BoxGeometry(TRACK_SPACING - 0.18, 0.32, 2.35));
  const rampGeo = trackRes(new THREE.BoxGeometry(TRACK_SPACING - 0.2, 0.26, 2.18));
  const crystalGeo = trackRes(new THREE.OctahedronGeometry(0.42, 0));
  const previewDotGeo = trackRes(new THREE.SphereGeometry(0.2, 12, 8));

  track.forEach((tile, idx) => {
    const x = tileWorldX(idx);
    const tileGroup = new THREE.Group();
    tileGroup.position.set(x, 0, 0);

    // Support column
    const col = new THREE.Mesh(pillarGeo, pillarMat);
    col.position.y = -1.75;
    tileGroup.add(col);

    // Base platform deck
    const baseMat = tile.type === 'start' ? startMat : tile.type === 'gate' ? gateFloorMat : deckMat;
    const deck = new THREE.Mesh(deckGeo, baseMat);
    deck.position.y = -0.16;
    tileGroup.add(deck);

    // Trim side rails
    for (const zSide of [-1.12, 1.12]) {
      const rail = new THREE.Mesh(trackRes(new THREE.BoxGeometry(TRACK_SPACING - 0.22, 0.08, 0.1)), trimGoldMat);
      rail.position.set(0, 0.02, zSide);
      tileGroup.add(rail);
    }

    if (tile.type === 'ramp') {
      const rMat = trackRes(
        new THREE.MeshStandardMaterial({
          map: rampTex,
          color: 0xffffff,
          emissive: 0xf43f5e,
          emissiveIntensity: 0.22,
          roughness: 0.35
        })
      );
      rampMats.push(rMat);
      const wedge = new THREE.Mesh(rampGeo, rMat);
      wedge.position.y = 0.26;
      wedge.rotation.z = 0.22; // tilts upwards toward +X!
      tileGroup.add(wedge);
    }

    if (tile.crystal) {
      const cg = new THREE.Group();
      cg.position.set(0, tileSurfaceY(idx) + 1.05, 0);
      const gem = new THREE.Mesh(crystalGeo, crystalMat);
      const halo = new THREE.Mesh(trackRes(new THREE.TorusGeometry(0.55, 0.05, 8, 24)), crystalRingMat);
      halo.rotation.x = Math.PI / 2;
      cg.add(gem, halo);
      tileGroup.add(cg);
      crystalMeshes.set(idx, cg);
    }

    // Destination Gate Landmark at final tile
    if (tile.type === 'gate') {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0.55, 0, 0);
      const arch = new THREE.Mesh(
        trackRes(new THREE.TorusGeometry(1.65, 0.22, 12, 28, Math.PI)),
        trackRes(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.35 }))
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.y = 0.25;
      const portal = new THREE.Mesh(
        trackRes(new THREE.CircleGeometry(1.42, 24)),
        trackRes(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.38, side: THREE.DoubleSide }))
      );
      portal.rotation.y = Math.PI / 2;
      portal.position.y = 1.45;
      const spire = new THREE.Mesh(
        trackRes(new THREE.OctahedronGeometry(0.45, 0)),
        trackRes(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.9 }))
      );
      spire.position.y = 2.65;
      gateGroup.add(arch, portal, spire);
      tileGroup.add(gateGroup);
    }

    // Live 3D path preview indicator dot above tile
    const dot = new THREE.Mesh(previewDotGeo, previewMarkerMat);
    dot.position.set(0, tileSurfaceY(idx) + 0.35, 0.92);
    dot.visible = false;
    tileGroup.add(dot);
    previewDots.push(dot);

    trackGroup.add(tileGroup);
  });

  // 4. SparkBot with Booster + Wheels equipped + Companion Drone + VFX
  const tex = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
  const robotRig = createRobotRig(tex, softwareGl);
  const chassis = createEmptyChassis();
  chassis[2][1] = 'wheels';
  chassis[1][0] = 'booster';
  chassis[1][2] = 'laser';
  robotRig.applyChassis(chassis);
  robotRig.setCharacter(initialState.characterId);
  robotRig.setQualityBudget(budget);
  robotRig.root.rotation.y = Math.PI / 2; // face +X down the track
  scene.add(robotRig.root);

  const companion = createCompanionDroneRig();
  companion.setDroneStyle('scout_pip');
  scene.add(companion.root);

  const vfx = new VfxManager(scene);

  if (!softwareGl) {
    renderer.compile(scene, camera);
  }

  let state: Level5PreviewSceneState = {
    ...initialState,
    pose: { ...initialState.pose, collectedTiles: [...initialState.pose.collectedTiles] }
  };

  let curBotX = tileWorldX(state.pose.tileIndex);
  let curBotY = tileSurfaceY(state.pose.tileIndex);
  let touchTimer = 0;
  let celebrateTimer = 0;
  let mood: BotMood = 'neutral';
  let moodTimer = 0;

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
      vfx.emitSparks(curBotX, curBotY + 1.3, 0, 0xfde047, 10, budget, 1.5);
      onBotInteract?.();
    }
  };
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    onWebglFallback?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const _camTarget = new THREE.Vector3();
  const _lookTarget = new THREE.Vector3();
  const computeFraming = (collapsed: boolean) => {
    const aspect = Math.max(0.45, viewWidth / viewHeight);
    const isPortrait = aspect < 0.95;
    const halfSpanWorld = isPortrait ? 12.2 : 12.1; // encloses Start bot (x=-9.1) and Gate arch/spire (x=+10.9)
    const halfTanFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const camZ = THREE.MathUtils.clamp(
      halfSpanWorld / (halfTanFov * aspect),
      25.5,
      74.0
    );
    const camX = isPortrait ? 0 : -2.6;
    const camY = (collapsed ? 6.6 : isPortrait ? 7.6 : 6.8) + camZ * 0.09;
    const lookX = isPortrait ? 0 : 0.2;
    const lookY = collapsed ? 0.45 : isPortrait ? -2.75 : -1.35;
    return { camX, camY, camZ, lookX, lookY };
  };

  const initFrame = computeFraming(initialState.dockCollapsed);
  camera.position.set(initFrame.camX, initFrame.camY, initFrame.camZ);
  const _curLook = new THREE.Vector3(initFrame.lookX, initFrame.lookY, 0);
  camera.lookAt(_curLook);

  const ro = new ResizeObserver(() => {
    viewWidth = Math.max(320, container.clientWidth || window.innerWidth);
    viewHeight = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = viewWidth / viewHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewWidth, viewHeight);
    const fr = computeFraming(state.dockCollapsed);
    camera.position.set(fr.camX, fr.camY, fr.camZ);
    _curLook.set(fr.lookX, fr.lookY, 0);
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

    if (!reducedMotion) {
      for (const c of clouds) {
        c.group.position.x = c.baseX + Math.sin(elapsed * c.speed) * 1.6;
      }
    }

    // Animate ramp highlight pulse when kid clicks Hint
    const rampPulse = state.highlightRamps
      ? 0.55 + Math.abs(Math.sin(elapsed * 5.0)) * 0.6
      : 0.2;
    for (const rm of rampMats) {
      rm.emissiveIntensity = rampPulse;
    }

    // Crystal rotation & collected visibility
    for (const [idx, cg] of crystalMeshes.entries()) {
      const collected = state.pose.collectedTiles.includes(idx);
      cg.visible = !collected;
      if (!collected && !reducedMotion) {
        cg.rotation.y = elapsed * 2.1 + idx;
        cg.position.y = tileSurfaceY(idx) + 1.05 + Math.sin(elapsed * 2.6 + idx) * 0.14;
      }
    }

    // Live 3D path preview dots
    for (let i = 1; i < previewDots.length; i++) {
      const reached = i <= state.previewEndTile;
      previewDots[i].visible = !state.pose.running && state.previewEndTile > 0 && reached;
      if (previewDots[i].visible) {
        const isWarn = state.previewBlocked && i === state.previewEndTile;
        previewDots[i].material = isWarn ? previewWarnMat : previewMarkerMat;
        previewDots[i].scale.setScalar(
          isWarn ? 1.1 + Math.sin(elapsed * 6) * 0.2 : 0.85
        );
      }
    }

    // Smooth SparkBot movement along track
    const targetX = tileWorldX(state.pose.tileIndex);
    const targetY = tileSurfaceY(state.pose.tileIndex);
    const prevX = curBotX;
    curBotX = THREE.MathUtils.damp(curBotX, targetX, 8.5, dt);
    curBotY = THREE.MathUtils.damp(curBotY, targetY, 8.5, dt);
    const moving = Math.abs(targetX - curBotX) > 0.06;

    robotRig.root.position.set(curBotX, curBotY, 0);
    if (state.pose.failed && !moving) {
      robotRig.root.rotation.z = Math.sin(elapsed * 14) * 0.08;
    } else if (track[state.pose.tileIndex]?.type === 'ramp') {
      robotRig.root.rotation.z = THREE.MathUtils.damp(robotRig.root.rotation.z, 0.18, 8, dt);
    } else {
      robotRig.root.rotation.z = THREE.MathUtils.damp(robotRig.root.rotation.z, 0, 8, dt);
    }

    // Aspect-aware camera framing keeping BOTH Start Robot and Gate clearly visible above dock
    const frame = computeFraming(state.dockCollapsed);
    _camTarget.set(frame.camX, frame.camY, frame.camZ);
    _lookTarget.set(frame.lookX, frame.lookY, 0);
    camera.position.lerp(_camTarget, 1 - Math.exp(-5.5 * dt));
    _curLook.lerp(_lookTarget, 1 - Math.exp(-6.5 * dt));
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
      tiltPitch: state.pose.boosting ? -0.16 : 0,
      tiltRoll: 0,
      lookX: 0.3,
      lookY: celebrateTimer > 0 ? 0.25 : 0.05,
      buildTargetSlot: null,
      buildTimer: 0,
      celebrateTimer,
      touchTimer,
      scanMatch: null,
      shieldActive: false,
      turboActive: state.pose.boosting || moving,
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
    },
    notifyBlockAdded: () => {
      mood = 'determined';
      moodTimer = 0.7;
      vfx.emitSparks(curBotX, curBotY + 1.1, 0, 0x38bdf8, 8, budget, 1.4);
    },
    notifyCrystalCollected: (tileIndex) => {
      mood = 'happy';
      moodTimer = 0.9;
      companion.triggerHappySpin();
      vfx.emitSparks(tileWorldX(tileIndex), tileSurfaceY(tileIndex) + 1.0, 0, 0x67e8f9, 14, budget, 2.0);
    },
    notifyBoosterBlast: (tileIndex) => {
      mood = 'determined';
      moodTimer = 0.9;
      vfx.emitPuffs(tileWorldX(tileIndex) - 0.6, tileSurfaceY(tileIndex) + 0.5, 0, 0xfbbf24, 10, budget, 1.8);
      vfx.emitSparks(tileWorldX(tileIndex), tileSurfaceY(tileIndex) + 0.6, 0, 0xf43f5e, 12, budget, 2.0);
    },
    notifyFailBump: (tileIndex) => {
      mood = 'sad';
      moodTimer = 1.4;
      vfx.emitPuffs(tileWorldX(tileIndex), tileSurfaceY(tileIndex) + 0.6, 0, 0xfb7185, 10, budget, 1.6);
    },
    notifyVictory: () => {
      celebrateTimer = 2.6;
      mood = 'happy';
      moodTimer = 2.6;
      companion.triggerCelebrate();
      const gateX = tileWorldX(track.length - 1);
      vfx.emitShockwaveRing(gateX, 0.25, 0, 0x34d399, 0.6, 4.2, 0.85);
      vfx.emitConfetti(gateX, 1.8, 0, budget, 36);
    },
    resetScene: () => {
      celebrateTimer = 0;
      touchTimer = 0;
      mood = 'neutral';
      moodTimer = 0;
      curBotX = tileWorldX(0);
      curBotY = tileSurfaceY(0);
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

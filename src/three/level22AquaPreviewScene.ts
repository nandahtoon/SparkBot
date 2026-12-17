import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createEmptyChassis, type BotCharacterId } from '../game/engine';
import { getQualityBudgetForTier } from '../game/graphicsConfig';
import {
  advanceAquaHeight,
  AQUA_DOCK,
  AQUA_HEIGHTS,
  AQUA_SURGE_COOLDOWN,
  AQUA_SURGE_SECONDS,
  AQUA_TARGETS,
  aquaBlocked,
  aquaComplete,
  aquaGuide,
  aquaPropulsionSpeed,
  canAquaSurge,
  changeAquaHeight,
  interactAqua,
  startAqua,
  type AquaState
} from '../game/spatialAqua';
import { createAquaScene } from './aquaScene';
import { createCompanionDroneRig } from './companionDrone';
import { disposeObject3D } from './disposeUtils';
import {
  createProceduralTextures,
  detectSoftwareGl,
  getSharedTextureSet,
  isWebGLContextLost,
  scheduleAfterDraw
} from './materials';
import { createRobotRig, type BotMood } from './robotRig';
import { VfxManager } from './vfxManager';

export interface Level22AquaHudSnapshot {
  active: boolean;
  uploaded: boolean;
  complete: boolean;
  heightIndex: number;
  currentY: number;
  targetY: number;
  observedCount: number;
  samplesCount: number;
  targetLabel: string;
  targetKind: 'dock' | 'observe' | 'sample';
  targetDistance: number;
  targetAngleRad: number;
  actionLabel: string;
  actionReady: boolean;
  surgeReady: boolean;
  surgeActiveSec: number;
  surgeCooldownSec: number;
}

export interface Level22AquaPreviewController {
  setCharacter: (charId: BotCharacterId) => void;
  setMoveInput: (forward: number, strafe: number) => void;
  dive: () => boolean;
  rise: () => boolean;
  finSurge: () => boolean;
  interact: () => { acted: boolean; action: string; complete: boolean };
  pulseGuideBeacon: () => void;
  reset: () => void;
  dispose: () => void;
}

function createUnderwaterSkyTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.28, '#22d3ee');
    grad.addColorStop(0.55, '#0e7490');
    grad.addColorStop(1, '#083344');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLevel22AquaPreviewScene(
  container: HTMLElement,
  initialCharacter: BotCharacterId,
  onSnapshot: (snap: Level22AquaHudSnapshot) => void,
  onWebglFallback?: () => void,
  onBotInteract?: () => void
): Level22AquaPreviewController {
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
      setCharacter: () => {},
      setMoveInput: () => {},
      dive: () => false,
      rise: () => false,
      finSurge: () => false,
      interact: () => ({ acted: false, action: 'Observe', complete: false }),
      pulseGuideBeacon: () => {},
      reset: () => {},
      dispose: () => {}
    };
  }
  renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, budget.maxPixelRatio));
  renderer.setSize(viewWidth, viewHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x147a94, 0.0155);

  const camera = new THREE.PerspectiveCamera(42, viewWidth / viewHeight, 0.1, 180);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmrem.dispose();

  const oceanSky = trackRes(createUnderwaterSkyTex());
  const dome = new THREE.Mesh(
    trackRes(new THREE.SphereGeometry(85, 24, 16)),
    trackRes(
      new THREE.MeshBasicMaterial({
        map: oceanSky,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
      })
    )
  );
  scene.add(dome);

  const hemi = new THREE.HemisphereLight(0xa5f3fc, 0x0f3b4d, 1.05);
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.55);
  sun.position.set(10, 26, 8);
  const rim = new THREE.DirectionalLight(0x2dd4bf, 0.72);
  rim.position.set(-14, 10, -22);
  scene.add(hemi, sun, rim);

  // Translucent Volumetric Ocean Sunbeams filtering from above
  const rayMat = trackRes(
    new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })
  );
  const rayGeo = trackRes(new THREE.CylinderGeometry(1.4, 4.4, 24, 14, 1, true));
  const sunbeamSpecs = [
    { x: -9, z: -5, rz: 0.12 },
    { x: 6, z: -12, rz: -0.1 },
    { x: -7, z: -23, rz: 0.08 },
    { x: 9, z: -26, rz: -0.12 }
  ];
  for (const sb of sunbeamSpecs) {
    const beam = new THREE.Mesh(rayGeo, rayMat);
    beam.position.set(sb.x, 10.5, sb.z);
    beam.rotation.z = sb.rz;
    scene.add(beam);
  }

  // Stylized Reef Floor Pebbles & Swaying Sea Kelp Clusters (ambient life)
  const kelpMat = trackRes(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65 }));
  const kelpGeo = trackRes(new THREE.ConeGeometry(0.28, 3.2, 5));
  const kelpClusters: Array<{ group: THREE.Group; phase: number }> = [];
  for (let i = 0; i < 14; i++) {
    const kg = new THREE.Group();
    const x = (i % 2 === 0 ? -1 : 1) * (12.5 + (i % 3) * 2.1);
    const z = 2 - Math.floor(i / 2) * 4.5;
    kg.position.set(x, 0, z);
    for (let k = 0; k < 2; k++) {
      const stalk = new THREE.Mesh(kelpGeo, kelpMat);
      stalk.position.set(k * 0.45 - 0.2, 1.5, k * 0.3);
      stalk.scale.setScalar(0.85 + k * 0.28);
      kg.add(stalk);
    }
    scene.add(kg);
    kelpClusters.push({ group: kg, phase: i * 0.6 });
  }

  // 28 Rising Instanced Underwater Bubble Particles
  const bubbleCount = 28;
  const bubbleInst = new THREE.InstancedMesh(
    trackRes(new THREE.SphereGeometry(0.11, 8, 6)),
    trackRes(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.55
      })
    ),
    bubbleCount
  );
  bubbleInst.frustumCulled = false;
  scene.add(bubbleInst);
  const bubbleData = Array.from({ length: bubbleCount }, (_, i) => ({
    x: ((i * 73) % 32) - 16,
    z: -((i * 41) % 30) + 4,
    phase: i * 0.55,
    speed: 0.9 + (i % 4) * 0.35,
    scale: 0.65 + (i % 3) * 0.4
  }));
  const _bDummy = new THREE.Object3D();

  // Active Destination Beacon Ring + Light Pillar (makes mission target unmistakable!)
  const beaconGroup = new THREE.Group();
  const beaconBeamMat = trackRes(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })
  );
  const beaconBeam = new THREE.Mesh(
    trackRes(new THREE.CylinderGeometry(0.45, 1.15, 9, 16, 1, true)),
    beaconBeamMat
  );
  beaconBeam.position.y = 4.5;
  const beaconRingMat = trackRes(
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.88 })
  );
  const beaconRing = new THREE.Mesh(
    trackRes(new THREE.TorusGeometry(1.55, 0.08, 8, 32)),
    beaconRingMat
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.22;
  beaconGroup.add(beaconBeam, beaconRing);
  scene.add(beaconGroup);

  // Robot Rig + Shared Real AquaScene + Companion + VFX
  const tex = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
  const robotRig = createRobotRig(tex, softwareGl);
  const chassis = createEmptyChassis();
  chassis[2][1] = 'wheels';
  chassis[1][2] = 'laser';
  robotRig.applyChassis(chassis);
  robotRig.setCharacter(initialCharacter);
  robotRig.setQualityBudget(budget);
  // Start right beside the dock pad facing open reef (-Z) with Aqua Form ready to swim!
  let botX = -0.6;
  let botY = 0;
  let botZ = 1.4;
  let botYaw = Math.PI + 0.24; // Facing -Z / slightly toward Shell Observatory!
  robotRig.root.position.set(botX, botY, botZ);
  robotRig.root.rotation.y = botYaw;
  scene.add(robotRig.root);

  const aquaScene = createAquaScene(robotRig.visual);
  aquaScene.group.visible = true;
  scene.add(aquaScene.group);

  const companion = createCompanionDroneRig();
  companion.setDroneStyle('scout_pip');
  scene.add(companion.root);

  const vfx = new VfxManager(scene);

  if (!softwareGl) {
    renderer.compile(scene, camera);
  }

  // Live Aqua Mission Simulation State
  let aquaState: AquaState = interactAqua(startAqua(), AQUA_DOCK); // Start with Aqua Form deployed so Level 22 preview showcases Dive/Rise/Fin Surge immediately!
  let moveForward = 0;
  let moveStrafe = 0;
  let surgeActiveTimer = 0;
  let surgeCooldown = 0;
  let beaconPulseTimer = 0;
  let celebrateTimer = 0;
  let touchTimer = 0;
  let mood: BotMood = 'neutral';
  let moodTimer = 0;

  const getNearestRemainingTarget = () => {
    if (!aquaState.active) return AQUA_DOCK;
    const remaining = AQUA_TARGETS.filter((t) => !aquaState.recorded.includes(t.id));
    if (remaining.length === 0) return AQUA_DOCK;
    let best = remaining[0];
    let bestD = Infinity;
    for (const t of remaining) {
      const d = Math.hypot(t.x - botX, t.y - botY, t.z - botZ);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  };

  const emitSnapshot = () => {
    const guide = aquaGuide(aquaState, { x: botX, y: botY, z: botZ });
    const remaining = AQUA_TARGETS.filter((t) => !aquaState.recorded.includes(t.id));
    const targetKind: Level22AquaHudSnapshot['targetKind'] =
      !aquaState.active || remaining.length === 0
        ? 'dock'
        : guide.action === 'Observe'
          ? 'observe'
          : 'sample';
    onSnapshot({
      active: aquaState.active,
      uploaded: aquaState.uploaded,
      complete: aquaComplete(aquaState),
      heightIndex: aquaState.heightIndex,
      currentY: botY,
      targetY: guide.height,
      observedCount: aquaState.recorded.filter((id) => id.startsWith('observe')).length,
      samplesCount: aquaState.recorded.filter((id) => id.startsWith('sample')).length,
      targetLabel: guide.label,
      targetKind,
      targetDistance: guide.distance,
      targetAngleRad: guide.angle,
      actionLabel: guide.action,
      actionReady: guide.ready,
      surgeReady: canAquaSurge(aquaState, surgeCooldown, surgeActiveTimer),
      surgeActiveSec: surgeActiveTimer,
      surgeCooldownSec: surgeCooldown
    });
  };
  emitSnapshot();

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
      moodTimer = 1.0;
      companion.triggerHappySpin();
      vfx.emitSparks(botX, botY + 1.25, botZ, 0x67e8f9, 10, budget, 1.5);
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
  });
  ro.observe(container);

  const _camTarget = new THREE.Vector3();
  const _lookTarget = new THREE.Vector3();
  const computeChaseFraming = () => {
    const isPortrait = viewWidth / viewHeight < 0.95;
    const camBack = isPortrait ? 10.4 : 8.5;
    const camRight = isPortrait ? 3.9 : 4.8;
    const camUp = isPortrait ? 4.4 : 4.1;
    return {
      camX: botX + camRight,
      camY: botY + camUp,
      camZ: botZ + camBack,
      lookX: botX - 0.65,
      lookY: botY + 0.85,
      lookZ: botZ - 5.2
    };
  };
  const initChase = computeChaseFraming();
  camera.position.set(initChase.camX, initChase.camY, initChase.camZ);
  const _curLook = new THREE.Vector3(initChase.lookX, initChase.lookY, initChase.lookZ);
  camera.lookAt(_curLook);

  let disposed = false;
  let scheduledFrame: { cancel: () => void } | null = null;
  let prevTime = performance.now();
  let elapsed = 0;
  let lastSnapAt = 0;
  let surgePuffTimer = 0;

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
    if (beaconPulseTimer > 0) beaconPulseTimer = Math.max(0, beaconPulseTimer - dt);
    if (moodTimer > 0) {
      moodTimer = Math.max(0, moodTimer - dt);
      if (moodTimer <= 0 && celebrateTimer <= 0 && touchTimer <= 0) mood = 'neutral';
    }

    if (surgeActiveTimer > 0) surgeActiveTimer = Math.max(0, surgeActiveTimer - dt);
    if (surgeCooldown > 0) surgeCooldown = Math.max(0, surgeCooldown - dt);

    // Smooth underwater swimming locomotion
    const speed = aquaPropulsionSpeed(botZ, moveStrafe, true, surgeActiveTimer);
    const inputMag = Math.hypot(moveForward, moveStrafe);
    let moving = false;
    if (inputMag > 0.05) {
      const nx = moveStrafe / Math.max(1, inputMag);
      const nz = -moveForward / Math.max(1, inputMag); // forward = -Z
      const candX = THREE.MathUtils.clamp(botX + nx * speed * dt, -14.5, 14.5);
      const candZ = THREE.MathUtils.clamp(botZ + nz * speed * dt, -31, 5.5);
      if (!aquaBlocked(candX, botZ)) botX = candX;
      if (!aquaBlocked(botX, candZ)) botZ = candZ;
      moving = true;

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - botYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      botYaw += diff * Math.min(1, dt * 8.5);

      if (surgeActiveTimer > 0) {
        surgePuffTimer += dt;
        if (surgePuffTimer >= 0.12) {
          surgePuffTimer = 0;
          vfx.emitPuffs(botX, botY + 0.55, botZ, 0xa5f3fc, 2, budget, 0.9);
        }
      } else {
        surgePuffTimer = 0;
      }
    } else {
      surgePuffTimer = 0;
    }

    // Smooth depth transition across AQUA_HEIGHTS [0, 2.5, 5]
    botY = advanceAquaHeight(aquaState, botY, dt);
    const hoverBob = reducedMotion ? 0 : Math.sin(elapsed * 2.4) * 0.08;
    robotRig.root.position.set(botX, botY + hoverBob, botZ);
    robotRig.root.rotation.y = botYaw;

    aquaScene.update(aquaState, elapsed, surgeActiveTimer > 0);

    // Active destination beacon placement
    const activeTarget = getNearestRemainingTarget();
    beaconGroup.position.set(activeTarget.x, activeTarget.y, activeTarget.z);
    beaconGroup.visible = !aquaState.uploaded;
    const beaconScale = beaconPulseTimer > 0 ? 1.25 + Math.sin(elapsed * 10) * 0.16 : 1 + Math.sin(elapsed * 3) * 0.07;
    beaconRing.scale.setScalar(beaconScale);
    beaconBeamMat.opacity = beaconPulseTimer > 0 ? 0.42 : 0.22;

    // Gentle swaying kelp + rising bubble particles
    if (!reducedMotion) {
      for (const kc of kelpClusters) {
        kc.group.rotation.z = Math.sin(elapsed * 1.4 + kc.phase) * 0.09;
      }
    }
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleData[i];
      const by = ((elapsed * b.speed + b.phase) % 9.5);
      _bDummy.position.set(
        b.x + Math.sin(elapsed * 1.5 + b.phase) * 0.25,
        by,
        b.z + Math.cos(elapsed * 1.2 + b.phase) * 0.25
      );
      _bDummy.scale.setScalar(b.scale * Math.sin((by / 9.5) * Math.PI));
      _bDummy.updateMatrix();
      bubbleInst.setMatrixAt(i, _bDummy.matrix);
    }
    bubbleInst.instanceMatrix.needsUpdate = true;

    // Clear unobstructed underwater chase camera: offset right & elevated
    // so neither the Research Dock sign nor the bottom HUD controls ever hide SparkBot!
    const chase = computeChaseFraming();
    _camTarget.set(chase.camX, chase.camY, chase.camZ);
    _lookTarget.set(chase.lookX, chase.lookY, chase.lookZ);
    camera.position.lerp(_camTarget, 1 - Math.exp(-5.0 * dt));
    _curLook.lerp(_lookTarget, 1 - Math.exp(-6.0 * dt));
    camera.lookAt(_curLook);

    const activeMood: BotMood =
      celebrateTimer > 0 ? 'happy' : touchTimer > 0 ? 'happy' : surgeActiveTimer > 0 ? 'determined' : mood;
    robotRig.update({
      dt,
      time: elapsed,
      mood: activeMood,
      speed: moving ? speed : 0,
      isMoving: moving,
      isAirborne: false,
      tiltPitch: moving ? -0.14 : 0,
      tiltRoll: 0,
      lookX: 0,
      lookY: celebrateTimer > 0 ? 0.25 : 0.05,
      buildTargetSlot: null,
      buildTimer: 0,
      celebrateTimer,
      touchTimer,
      scanMatch: null,
      shieldActive: false,
      turboActive: surgeActiveTimer > 0,
      isWorking: false
    });

    companion.update(dt, elapsed, robotRig.root.position, 'adventure');
    vfx.update(dt);

    if (now - lastSnapAt > 90) {
      lastSnapAt = now;
      emitSnapshot();
    }

    renderer.render(scene, camera);
    scheduleNextTick();
  };

  tick(performance.now());

  return {
    setCharacter: (charId) => robotRig.setCharacter(charId),
    setMoveInput: (forward, strafe) => {
      moveForward = THREE.MathUtils.clamp(forward, -1, 1);
      moveStrafe = THREE.MathUtils.clamp(strafe, -1, 1);
    },
    dive: () => {
      const next = changeAquaHeight(aquaState, -1);
      if (next === aquaState) return false;
      aquaState = next;
      vfx.emitPuffs(botX, botY + 0.9, botZ, 0x38bdf8, 8, budget, 1.5);
      emitSnapshot();
      return true;
    },
    rise: () => {
      const next = changeAquaHeight(aquaState, 1);
      if (next === aquaState) return false;
      aquaState = next;
      vfx.emitPuffs(botX, botY + 0.2, botZ, 0xa5f3fc, 8, budget, 1.5);
      emitSnapshot();
      return true;
    },
    finSurge: () => {
      if (!canAquaSurge(aquaState, surgeCooldown, surgeActiveTimer)) return false;
      surgeActiveTimer = AQUA_SURGE_SECONDS;
      surgeCooldown = AQUA_SURGE_COOLDOWN;
      mood = 'determined';
      moodTimer = 1.2;
      vfx.emitShockwaveRing(botX, botY + 0.5, botZ, 0x22d3ee, 0.5, 2.8, 0.5);
      vfx.emitSparks(botX, botY + 0.7, botZ, 0x67e8f9, 12, budget, 1.9);
      emitSnapshot();
      return true;
    },
    interact: () => {
      const guide = aquaGuide(aquaState, { x: botX, y: botY, z: botZ });
      const next = interactAqua(aquaState, { x: botX, y: botY, z: botZ });
      if (next === aquaState) {
        beaconPulseTimer = 1.5;
        return { acted: false, action: guide.action, complete: aquaComplete(aquaState) };
      }
      aquaState = next;
      const done = aquaComplete(next);
      if (done) {
        celebrateTimer = 2.8;
        mood = 'happy';
        moodTimer = 2.8;
        companion.triggerCelebrate();
        vfx.emitConfetti(botX, botY + 1.8, botZ, budget, 36);
        vfx.emitShockwaveRing(AQUA_DOCK.x, 0.3, AQUA_DOCK.z, 0x10b981, 0.7, 4.6, 0.9);
      } else {
        mood = 'happy';
        moodTimer = 1.2;
        companion.triggerHappySpin();
        vfx.emitSparks(botX, botY + 1.1, botZ, 0x34d399, 14, budget, 2.0);
      }
      emitSnapshot();
      return { acted: true, action: guide.action, complete: done };
    },
    pulseGuideBeacon: () => {
      beaconPulseTimer = 2.2;
    },
    reset: () => {
      aquaState = interactAqua(startAqua(), AQUA_DOCK);
      botX = -0.6;
      botY = 0;
      botZ = 1.4;
      botYaw = Math.PI + 0.24;
      moveForward = 0;
      moveStrafe = 0;
      surgeActiveTimer = 0;
      surgeCooldown = 0;
      beaconPulseTimer = 0;
      celebrateTimer = 0;
      touchTimer = 0;
      mood = 'neutral';
      moodTimer = 0;
      emitSnapshot();
    },
    dispose: () => {
      disposed = true;
      scheduledFrame?.cancel();
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      aquaScene.dispose();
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

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BOT_CHARACTER_ORDER,
  BOT_CHARACTERS,
  createDefaultPaintConfig,
  setPartPaint,
  type BotCharacterId,
  type BotEvolutionTier
} from '../game/customization';
import { createProceduralTextures, detectSoftwareGl, isWebGLContextLost } from './materials';
import { createRobotRig, type RobotAnimParams } from './robotRig';

export type CharacterPortraitVariant = 'card' | 'avatar';

export interface CharacterPortraitSet {
  card: string;
  avatar: string;
}

const portraitCache = new Map<string, CharacterPortraitSet>();
const pendingRenders = new Map<BotEvolutionTier, Promise<void>>();
const listeners = new Set<() => void>();

function cacheKey(charId: BotCharacterId, tier: BotEvolutionTier): string {
  return `${charId}:t${tier}`;
}

export function getCachedCharacterPortrait(
  charId: BotCharacterId,
  variant: CharacterPortraitVariant = 'card',
  evolutionTier: BotEvolutionTier = 1
): string | null {
  const clampedTier = Math.max(1, Math.min(4, Math.round(evolutionTier))) as BotEvolutionTier;
  const hit = portraitCache.get(cacheKey(charId, clampedTier)) ?? portraitCache.get(cacheKey(charId, 1));
  return hit ? hit[variant] : null;
}

export function subscribeCharacterPortraits(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notifyPortraitListeners() {
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function ensureCharacterPortraits(evolutionTier: BotEvolutionTier = 1): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return Promise.resolve();
  }
  const tier = Math.max(1, Math.min(4, Math.round(evolutionTier))) as BotEvolutionTier;
  const allCached = BOT_CHARACTER_ORDER.every((id) => portraitCache.has(cacheKey(id, tier)));
  if (allCached) {
    return Promise.resolve();
  }
  const existing = pendingRenders.get(tier);
  if (existing) {
    return existing;
  }

  const job = (async () => {
    const isSoftwareGl = detectSoftwareGl();
    // Let the main 3D scene finish its initial WebGL setup before opening an offscreen snapshot context.
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, isSoftwareGl ? 24 : 140);
    });

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let envTexture: THREE.Texture | null = null;
    let tex: ReturnType<typeof createProceduralTextures> | null = null;
    let rig: ReturnType<typeof createRobotRig> | null = null;
    let lost = false;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        preserveDrawingBuffer: true,
        powerPreference: 'default'
      });
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      if (isWebGLContextLost(renderer)) {
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));

      scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.55;
      roomEnv.dispose();
      pmrem.dispose();

      // Studio 3-point lighting matching the live Workshop character look
      const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.92);
      const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.15);
      keyLight.position.set(-2.4, 4.2, -3.6);
      const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
      fillLight.position.set(2.8, 2.2, -2.5);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
      rimLight.position.set(2.2, 2.6, 2.8);
      scene.add(hemi, keyLight, fillLight, rimLight);

      const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1);
      tex = createProceduralTextures(maxAniso);
      rig = createRobotRig(tex, true);
      scene.add(rig.root);

      const cardCam = new THREE.PerspectiveCamera(39, 320 / 240, 0.1, 25);
      cardCam.position.set(0.66, 1.42, -3.88);
      cardCam.lookAt(0, 1.18, 0);

      const avatarCam = new THREE.PerspectiveCamera(34, 1, 0.1, 25);
      avatarCam.position.set(0.36, 1.56, -2.28);
      avatarCam.lookAt(0, 1.42, -0.04);

      const neutralAnim: RobotAnimParams = {
        dt: 0.05,
        time: 0.2,
        mood: 'neutral',
        speed: 0,
        isMoving: false,
        isAirborne: false,
        tiltPitch: 0,
        tiltRoll: 0,
        lookX: 0.12,
        lookY: 0.06,
        buildTargetSlot: null,
        buildTimer: 0,
        celebrateTimer: 0,
        touchTimer: 0,
        scanMatch: null,
        shieldActive: false,
        turboActive: false,
        hasDrive: false
      };

      for (const charId of BOT_CHARACTER_ORDER) {
        if (lost || isWebGLContextLost(renderer)) break;
        if (portraitCache.has(cacheKey(charId, tier))) continue;

        const def = BOT_CHARACTERS[charId];
        rig.setCharacter(charId);
        rig.setEvolutionTier(tier);

        const armDefaultHex =
          charId === 'sparkpure' || charId === 'sparkhero'
            ? '#ffffff'
            : charId === 'sparkbot'
              ? '#dbeafe'
              : def.defaultAccentHex;

        let paint = createDefaultPaintConfig('amber', charId);
        paint = setPartPaint(paint, 'chassis', { color: def.defaultBodyHex });
        paint = setPartPaint(paint, 'head', { color: def.defaultHeadHex });
        paint = setPartPaint(paint, 'arms', { color: armDefaultHex });
        rig.applyPaintConfig(paint);

        // Settle springs/damped head pose in a few quick deterministic steps
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        for (let s = 0; s < 14; s++) {
          rig.update(neutralAnim);
        }

        if (lost || isWebGLContextLost(renderer)) break;

        // Card shot (4:3 full-character workshop pose)
        renderer.setSize(320, 240, false);
        renderer.render(scene, cardCam);
        const cardDataUrl = renderer.domElement.toDataURL('image/png');

        if (lost || isWebGLContextLost(renderer)) break;

        // Avatar shot (1:1 tight head & chest portrait)
        renderer.setSize(160, 160, false);
        renderer.render(scene, avatarCam);
        const avatarDataUrl = renderer.domElement.toDataURL('image/png');

        portraitCache.set(cacheKey(charId, tier), {
          card: cardDataUrl,
          avatar: avatarDataUrl
        });
        notifyPortraitListeners();

        // Yield cleanly between renders so UI input never stutters on software WebGL
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, isSoftwareGl ? 12 : 0);
        });
      }
    } catch {
      // Non-WebGL or context-lost environments safely retain the vector emblem fallback
    } finally {
      rig?.dispose();
      tex?.dispose();
      envTexture?.dispose();
      scene?.clear();
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.dispose();
        if (!isWebGLContextLost(renderer)) {
          try {
            renderer.forceContextLoss();
          } catch {
            // Ignore cleanup errors if context already torn down
          }
        }
      }
      pendingRenders.delete(tier);
    }
  })();

  pendingRenders.set(tier, job);
  return job;
}

import * as THREE from 'three';
import { getJourneyPreview } from '../game/journey';
import { getWorldArchitecture } from '../game/worldArchitecture';
import { oceanTrackStyle,createOceanDestinationPreview } from './livingOcean';
import { requiresMissionCircuit } from '../game/missionObjectives';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  BotCharacterId,
  BotEvolutionTier,
  BotThemeId,
  BotTransformMode,
  ChassisGrid,
  CircuitGrid,
  GhostPreviewPlan,
  LevelDef,
  PaintBoothConfig,
  PaintPartKey,
  PartId,
  SimEvent,
  SimResult
} from '../game/engine';
import {
  applyBoltCollection,
  BOT_THEMES,
  computeChassisInfo,
  createActionDashMetrics,
  evaluateAllHazardsAtTick,
  getBotCharacterProfile,
  getEnergyWingParticleProfile,
  isSparkEditionCharacter,
  normalizeBotCharacter,
  normalizeBotTheme,
  normalizePaintConfig,
  pickHigherPriorityRigSyncKind,
  stepActionSurfaceMove,
  traceCircuit,
  type ActionDashMetrics,
  type CharacterRigSyncEvent,
  type CharacterRigSyncKind,
  type DynamicHazardDef
} from '../game/engine';
import { SFX } from '../game/audio';
import {
  createProceduralTextures,
  detectSoftwareGl,
  getSharedTextureSet,
  isWebGLContextError,
  isWebGLContextLost,
  scheduleAfterDraw
} from './materials';
import { clearAndDisposeGroup, disposeObject3D } from './disposeUtils';
import {
  clampWorkshopOrbit,
  DEFAULT_WORKSHOP_ORBIT,
  type WorkshopOrbitState
} from '../game/audioConfig';
import type { RobotTouchZone } from '../game/robotVoice';
import {
  AdaptiveQualityMonitor,
  getGraphicsQualityBudget,
  type GraphicsQualityBudget,
  type GraphicsQualityMode
} from '../game/graphicsConfig';
import { CameraJuiceController } from '../game/springPhysics';
import { RenderPipeline } from './renderPipeline';
import { VfxManager } from './vfxManager';
import {
  CIRCUIT_BOARD_Y,
  CIRCUIT_BOARD_Z_OFFSET,
  CIRCUIT_BOT_X,
  clampTrackBotZBeforeClosedGate,
  GATE_BOT_STOP_Z_OFFSET,
  GATE_DECK_WIDTH,
  GATE_WALL_Z_OFFSET,
  getTrackBotStopZ,
  RAMP_WEDGE_CENTER_Y,
  RAMP_WEDGE_LENGTH,
  RAMP_WEDGE_ROT_X,
  RAMP_WEDGE_THICKNESS,
  sampleTrackSurfaceAtZ,
  TRACK_START_Z,
  TRACK_TILE_SPACING
} from '../game/trackSurface';
import type { CodeBlockFeedback, CodeComplexityTier } from '../game/codeFeedback';
import {
  isPreviewItemHighlighted,
  samplePathSegmentPoint,
  samplePathSegmentPointInto,
  type LivePathPreview,
  type PathPreviewSegment
} from '../game/pathPreview';
import {
  CHASSIS_SLOT_OFFSETS,
  createRobotRig,
  type BotMood,
  type HeadScreenPoint,
  type SlotScreenPoint
} from './robotRig';
import {
  buildWorkshopEnvironment,
  createGearGeometry as createWorkshopGearGeometry,
  type WorkshopEnvironmentHandles
} from './workshopEnvironment';
import { computeResponsiveCameraFraming } from './responsiveCamera';
import {
  clampCodeCameraState,
  computeCodeCameraPreset,
  computeTileFocusCameraState,
  evaluateCodeCameraVectors,
  type CodeCameraPreset,
  type CodeCameraState
} from './codeCamera';
import {
  clampPlanetPosition,
  computePlanetObjectiveGuide,
  createInitialPlanetMetrics,
  depenetratePlanetPosition,
  derivePlanetCapabilities,
  findLaserTargetBarrier,
  getBotForwardXZ,
  getPlanetBogSpeedMultiplier,
  getPlanetGroundY,
  getPlanetPullRadius,
  getPlanetTerrainTilt,
  isPointInPlanetBog,
  PLANET_EXIT_GATE,
  PLANET_SPAWN,
  resolvePlanetMove,
  type PlanetAdventureMetrics
} from '../game/planetAdventure';
import {
  PLANET_COYOTE_SECONDS,
  resolvePlanetJumpAttempt,
  shouldSnapPlanetDownRamp,
  stepPlanetJumpTimers,
  stepSmoothHorizontalVelocity
} from '../game/planetPhysics';
import { buildAlienPlanetWorld, type AlienPlanetWorldHandles } from './planetWorld';
import type { SpatialMissionKind } from '../game/spatialMissionPolicy';
import {createRescueScene, type RescueScene} from './rescueScene';
import {depenetrateRescuePosition,interactRescue,rescueGuide,getRescueGroundY,getRescueTerrainTilt,isPointBlockedInRescue,resolveRescueMove} from '../game/spatialRescue';
import {
  getVillageGroundY,
  getVillageTerrainTilt,
  interactSupply,
  isPointBlockedInVillage,
  resolveVillageMove,
  startSupply,
  supplyGuide,
  type SupplyAction
} from '../game/spatialSupply';
import { createSupplyScene, type SupplyVillageScene } from './supplyScene';
import { createTideSurveyScene } from './tideSurveyScene';
import { createAquaScene } from './aquaScene';
import { createCurrentChannelScene } from './currentChannelScene';
import { startCurrent,currentMove,currentGuide,deliverCurrent,currentComplete,currentSpeed } from '../game/spatialCurrent';
import { startAqua,aquaGuide,interactAqua,changeAquaHeight,advanceAquaHeight,aquaBlocked,aquaPropulsionSpeed,canAquaSurge,AQUA_SURGE_SECONDS,AQUA_SURGE_COOLDOWN,aquaComplete,resolveAquaMove } from '../game/spatialAqua';
import { startTideSurvey, tideGuide, interactTide, resolveTideMove } from '../game/spatialTideSurvey';
import { advanceStorm, startStorm, stormComplete, stormGuide } from '../game/stormGuardian';
import { resolvedVisualSpeed } from '../game/resolvedMotion';
import { companionPresentation, createCompanionDroneRig, type CompanionDroneRig } from './companionDrone';
import {
  createDefaultLoadout,
  getTrailPalette,
  normalizePlayerLoadout,
  type PlayerLoadout
} from '../game/shopAndQuests';
import { BIOME_THEMES, getBiomeForLevel, type BiomeThemeDef } from '../game/biomes';

export type WorldMode =
  | 'TITLE'
  | 'BUILD_3D'
  | 'PAINT_BOOTH'
  | 'CODE_3D'
  | 'SIMULATING'
  | 'CIRCUIT_3D'
  | 'ACTION_RUN_3D'
  | 'PLANET_ADVENTURE_3D'
  | 'VICTORY';

export interface WorldCallbacks {
  onBotTap: (zone: RobotTouchZone) => void;
  onDroneTap?: () => void;
  onPaintPartPick?: (part: PaintPartKey) => void;
  onInstallCelebrate?: (part: PartId) => void;
  onInstallPhaseChange?: (phase: 'idle' | 'working' | 'celebrating') => void;
  onCircuitCellTap: (r: number, c: number) => void;
  onSimProgress: (eventIndex: number, ev: SimEvent) => void;
  onSimPauseChange?: (paused: boolean, awaitingStep: boolean, isLastStep: boolean) => void;
  onSimComplete: (result: SimResult) => void;
  onActionMetrics: (metrics: ActionDashMetrics) => void;
  onActionFinish: (metrics: ActionDashMetrics) => void;
  onPlanetMetrics?: (metrics: PlanetAdventureMetrics) => void;
  onPlanetFinish?: (metrics: PlanetAdventureMetrics) => void;
  onSlotScreenUpdate: (pts: SlotScreenPoint[]) => void;
  onHeadScreenUpdate?: (pt: HeadScreenPoint) => void;
  onCodeCameraPresetChange?: (preset: CodeCameraPreset) => void;
  onCharacterSyncComplete?: (sync: CharacterRigSyncEvent) => void;
  onWebglLost: (lost: boolean) => void;
}

interface SimStepAnim {
  ev: SimEvent;
  duration: number;
}

interface RunnerEntity {
  group: THREE.Group;
  kind: 'bolt' | 'gear' | 'barrier' | 'oil';
  z: number;
  lane: number;
  surface: 'floor' | 'leftWall' | 'rightWall';
  active: boolean;
}

interface LaserBarrierVisual {
  kind: 'laser_barrier';
  def: DynamicHazardDef;
  group: THREE.Group;
  beamGroup: THREE.Group;
  capMats: THREE.MeshStandardMaterial[];
  targetActive: boolean;
  beamScale: number;
}

interface PatrolDroneVisual {
  kind: 'patrol_drone';
  def: DynamicHazardDef;
  podGroup: THREE.Group;
  rotorGroup: THREE.Group;
  targetZ: number;
  targetYaw: number;
}

type DynamicHazardVisual = LaserBarrierVisual | PatrolDroneVisual;

interface BossSentinelRig {
  group: THREE.Group;
  coreGroup: THREE.Group;
  visorMat: THREE.MeshStandardMaterial;
  petals: THREE.Group[];
  totalCores: number;
  litCores: number;
}

const TILE_SPACING = TRACK_TILE_SPACING;
const LANE_X = [-2.2, 0, 2.2];
const WALL_X = 3.85;
const WALL_Y = [1.5, 3.2];

// Pre-allocated scratch math objects (zero allocations inside render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _curLook = new THREE.Vector3(0, 1.0, 0);
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _beamUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _ghostPos = new THREE.Vector3();
const _arcPos = new THREE.Vector3();
const _weldStart = new THREE.Vector3();
const _weldEnd = new THREE.Vector3();
const _weldDiff = new THREE.Vector3();
const _droneGoal = new THREE.Vector3();
const _wingLeftWorld = new THREE.Vector3();
const _wingRightWorld = new THREE.Vector3();
const _backDirWorld = new THREE.Vector3();

export function createGearGeometry(radius: number, teeth: number, thickness: number): THREE.ExtrudeGeometry {
  return createWorkshopGearGeometry(radius, teeth, thickness);
}

export class UnifiedWorldController {
  private container: HTMLElement;
  private cb: WorldCallbacks;
  private renderer: THREE.WebGLRenderer | null = null;
  private renderPipeline: RenderPipeline | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private camBasePos = new THREE.Vector3(3.2, 2.5, 5.2);
  private cameraJuice = new CameraJuiceController();
  private isSoftwareGl: boolean;
  private qualityMonitor: AdaptiveQualityMonitor;
  private qualityBudget: GraphicsQualityBudget;
  private vfx: VfxManager;
  private tex;
  private sharedTextures: Set<THREE.Texture>;
  private envMapTexture: THREE.Texture | null = null;
  private contextLost = false;
  private rig;
  private companionDrone: CompanionDroneRig;
  private activeLoadout: PlayerLoadout = createDefaultLoadout();
  private trailPalette: number[] = getTrailPalette('classic_spark');
  private trailColorCursor = 0;
  private botTheme: BotThemeId = 'amber';
  private customAccentHex: number | null = null;
  private botEvolutionTier: BotEvolutionTier = 1;
  private lastTransformMode: BotTransformMode = 'standard';
  private activeBiome: BiomeThemeDef = BIOME_THEMES.skyport_canyon;

  private mode: WorldMode = 'TITLE';
  private gentleSpeed = true;
  private lowGraphics = false;
  private level: LevelDef | null = null;
  private chassis: ChassisGrid = [
    [null, null, null],
    [null, null, null],
    [null, null, null]
  ];
  private hoverSlot: { r: number; c: number; valid: boolean; part: PartId } | null = null;
  private circuitGrid: CircuitGrid = [];

  private botMood: BotMood = 'neutral';
  private moodTimer = 0;
  private buildTargetSlot: [number, number] | null = null;
  private buildTimer = 0;
  private celebrateTimer = 0;
  private touchTimer = 0;
  private codeFeedbackTier: CodeComplexityTier | null = null;
  private codeFeedbackTimer = 0;
  private codeFeedbackDuration = 0;
  private installSeq: {
    slot: [number, number];
    part: PartId;
    startMs: number;
    elapsed: number;
    sparkStage: number;
    celebrated: boolean;
  } | null = null;
  private lookX = 0;
  private lookY = 0;

  // Interactive 360° Rotatable 3D Model View state in BUILD_3D
  private orbitTarget: WorkshopOrbitState = { ...DEFAULT_WORKSHOP_ORBIT };
  private orbitCurrent: WorkshopOrbitState = { ...DEFAULT_WORKSHOP_ORBIT };
  private workshopAutoSpin = false;
  private pointerDownActive = false;
  private pointerDownId = -1;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerLastX = 0;
  private pointerLastY = 0;
  private pointerDragged = false;
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartOrbitDist = DEFAULT_WORKSHOP_ORBIT.distance;
  private codePinchStartDist = 15;
  private swipeConsumed = false;
  private resizeObserver: ResizeObserver | null = null;

  // Interactive 3D Track Inspection Camera state in CODE_3D (orbit, pan, pinch-zoom, presets)
  private codeCamPreset: CodeCameraPreset = 'overview';
  private codeCamUserDragged = false;
  private codeCamTarget: CodeCameraState = {
    yaw: 0.52,
    pitch: 0.37,
    distance: 14.6,
    focusZ: -9.6,
    lookYBias: -0.15
  };
  private codeCamCurrent: CodeCameraState = {
    yaw: 0.52,
    pitch: 0.37,
    distance: 14.6,
    focusZ: -9.6,
    lookYBias: -0.15
  };

  // Extracted Skyport & Workshop Environment Handles
  private env: WorkshopEnvironmentHandles;

  // Groups
  private trackGroup = new THREE.Group();
  private crystalMeshes: Map<number, THREE.Object3D> = new Map();
  private surveyMarkers = new Map<number, THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>>();
  private surveyedStations = new Set<number>();
  private dynamicHazardVisuals: Map<string, DynamicHazardVisual> = new Map();
  private bossRig: BossSentinelRig | null = null;
  private lastHazardTick = 0;
  private gateLeftDoor: THREE.Object3D | null = null;
  private gateRightDoor: THREE.Object3D | null = null;
  private gateOpenAmt = 0;

  // 3D Circuit Board on Gate
  private circuitGroup = new THREE.Group();
  private circuitCellMeshes: THREE.Object3D[][] = [];
  private circuitBeamGroup = new THREE.Group();
  private circuitInteractables: THREE.Object3D[] = [];

  // Runner velocity tracking for slipstream trails
  private prevRunnerBotX = 0;
  private prevRunnerBotY = 0;

  // Track Simulation Playback
  private simQueue: SimStepAnim[] = [];
  private simIndex = -1;
  private simElapsed = 0;
  private simResult: SimResult | null = null;
  private directPlayback = false;
  private simPaused = false;
  private simStepMode = false;
  private simStepFinished = false;
  private botTrackZ = 0;
  private botTrackY = 0;
  private botTrackPitchX = 0;
  private simFromZ = 0;
  private simTravelYaw = 0;
  private simToZ = 0;
  private simScanMatch: boolean | null = null;
  private simFailResetTimer = 0;

  // Action Wall-Run State
  private runnerGroup = new THREE.Group();
  private runnerSegments: THREE.Group[] = [];
  private runnerEntities: RunnerEntity[] = [];
  private runnerMetrics: ActionDashMetrics | null = null;
  private runnerBaseZ = -18;
  private runnerBotX = 0;
  private runnerBotY = 0;
  private runnerBotRoll = 0;
  private runnerJumpY = 0;
  private runnerJumpVy = 0;
  private runnerJumpBufferTimer = 0;
  private runnerSpeed = 14;
  private runnerEndless = false;
  private runnerMetricTimer = 0;

  // Alien Planet Adventure State
  private planetWorld: AlienPlanetWorldHandles | null = null;
  private rescueScene: RescueScene|null=null;
  private supplyScene: SupplyVillageScene | null = null;
  private tideScene: ReturnType<typeof createTideSurveyScene> | null = null;
  private aquaScene: ReturnType<typeof createAquaScene> | null = null;
  private currentScene: ReturnType<typeof createCurrentChannelScene> | null = null;
  private planetMetrics: PlanetAdventureMetrics | null = null;
  private planetBotX: number = PLANET_SPAWN.x;
  private planetBotY = 0;
  private planetBotZ: number = PLANET_SPAWN.z;
  private planetBotYaw: number = PLANET_SPAWN.yaw;
  private planetBotPitch = 0;
  private planetBotRoll = 0;
  private planetBotVy = 0;
  private planetJumpsUsed = 0;
  private planetCoyoteTimer = 0;
  private planetJumpBufferTimer = 0;
  private planetVelX = 0;
  private planetVelZ = 0;
  private planetMoveForward = 0;
  private planetMoveStrafe = 0;
  private planetCamLeadX = 0;
  private planetCamLeadZ = 0;
  private planetCamYawOffset = 0;
  private planetSwipeJumpConsumed = false;
  private planetLaserFlashTimer = 0;
  private planetMetricTimer = 0;

  // Playable 3D Holographic Ghost Preview
  private ghostGroup = new THREE.Group();
  private ghostBotGroup = new THREE.Group();
  private ghostPartOrb!: THREE.Mesh;
  private ghostArcDots: THREE.Mesh[] = [];
  private ghostCircuitRing!: THREE.Mesh;
  private ghostPlan: GhostPreviewPlan | null = null;
  private ghostElapsed = 0;
  private ghostDuration = 2.8;

  // Live 3D Holographic Trajectory Path Preview (visible in CODE_3D when enabled)
  private pathPreviewGroup = new THREE.Group();
  private pathPreviewModel: LivePathPreview | null = null;
  private pathPreviewEnabled = true;
  private pathPreviewBuiltLowGfx = false;
  private pathHoveredBlockId: string | null = null;
  private pathReducedMotion = false;
  private pathSegmentVisuals: Array<{
    segment: PathPreviewSegment;
    group: THREE.Group;
    materials: THREE.MeshBasicMaterial[];
    baseOpacities: number[];
  }> = [];
  private pathScanVisuals: Array<{
    blockId: string;
    ancestorBlockIds: string[];
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    baseOpacity: number;
    baseY: number;
  }> = [];
  private pathPulseDots: Array<{
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    phaseOffset: number;
  }> = [];
  private pathEndpointBeacon: THREE.Group | null = null;
  private pathEndpointHazardGlyph: THREE.Mesh | null = null;

  // Loop & Input
  private pacer: { cancel: () => void } | null = null;
  private disposed = false;
  private lastTs = 0;
  private totalTime = 0;
  private slotEmitTimer = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private width = 1280;
  private height = 720;
  private pendingRigSync: {
    characterId: BotCharacterId;
    kind: CharacterRigSyncKind;
    evolutionTier: BotEvolutionTier;
  } | null = null;
  private rigSyncCounter = 0;
  private lastPaintSignature = '';
  private lastChassisSignature = '';

  constructor(container: HTMLElement, callbacks: WorldCallbacks) {
    this.container = container;
    this.cb = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.qualityMonitor = new AdaptiveQualityMonitor({ isSoftwareGl: this.isSoftwareGl });
    this.qualityBudget = this.qualityMonitor.getBudget();
    this.lowGraphics = this.qualityBudget.lowGraphics;

    this.width = Math.max(320, container.clientWidth || window.innerWidth);
    this.height = Math.max(240, container.clientHeight || window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x13203d);
    this.scene.fog = new THREE.FogExp2(0x13203d, 0.0115);

    this.camera = new THREE.PerspectiveCamera(52, this.width / this.height, 0.15, 220);
    this.camera.position.copy(this.camBasePos);
    this.camera.lookAt(0, 1.0, 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        alpha: false,
        preserveDrawingBuffer: this.isSoftwareGl,
        powerPreference: 'high-performance'
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.96;
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.qualityBudget.maxPixelRatio)
      );
      this.renderer.setSize(this.width, this.height);
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.qualityBudget.shadowsEnabled;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(this.renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = envTex;
      this.scene.environmentIntensity = 0.42;
      this.envMapTexture = envTex;
      pmrem.dispose();

      this.renderPipeline = new RenderPipeline(
        this.renderer,
        this.scene,
        this.camera,
        this.width,
        this.height,
        this.isSoftwareGl,
        this.qualityBudget
      );

      this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    } catch {
      this.cb.onWebglLost(true);
    }

    const maxAniso = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 1;
    this.tex = createProceduralTextures(maxAniso);
    this.sharedTextures = getSharedTextureSet(this.tex);

    this.env = buildWorkshopEnvironment(this.scene, this.tex, this.isSoftwareGl);

    this.rig = createRobotRig(this.tex, this.isSoftwareGl);
    this.scene.add(this.rig.root);

    this.companionDrone = createCompanionDroneRig();
    this.scene.add(this.companionDrone.root);

    this.scene.add(this.trackGroup);
    this.scene.add(this.circuitGroup);
    this.circuitGroup.add(this.circuitBeamGroup);
    this.scene.add(this.runnerGroup);

    this.vfx = new VfxManager(this.scene);

    this.setupGhostPreviewRig();
    this.pathReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cameraJuice.setReducedMotion(this.pathReducedMotion);
    this.pathPreviewGroup.visible = false;
    this.scene.add(this.pathPreviewGroup);
    this.setupActionRunnerPool();
    this.applyQualityBudget(this.qualityBudget);

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer?.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer?.domElement.addEventListener('wheel', this.handleCanvasWheel, { passive: false });

    this.lastTs = performance.now();
    this.tick();
  }

  private handleVisibilityChange = () => {
    this.qualityMonitor.resetVisibilitySampling();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.pacer?.cancel();
    this.pacer = null;
    this.cb.onWebglLost(true);
  };

  private handleContextRestored = () => {
    if (this.disposed || isWebGLContextLost(this.renderer)) return;
    this.contextLost = false;
    if (this.renderer && !this.disposed) {
      try {
        this.envMapTexture?.dispose();
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = envTex;
        this.scene.environmentIntensity = 0.42;
        this.envMapTexture = envTex;
        pmrem.dispose();
      } catch {
        // Keep rendering cleanly even if PMREM regeneration is skipped
      }
      this.renderPipeline?.rebuildAfterContextRestore(this.qualityBudget);
      this.handleResize();
      this.queueRigSync('character');
      this.lastTs = performance.now();
      this.tick();
    }
    this.cb.onWebglLost(false);
  };

  private setupGhostPreviewRig() {
    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      wireframe: true,
      transparent: true,
      opacity: 0.55
    });

    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.72, 0.64, 2, 0.1), holoMat);
    torso.position.y = 0.76;
    const torsoWire = new THREE.Mesh(new RoundedBoxGeometry(0.79, 0.75, 0.67, 1, 0.1), wireMat);
    torsoWire.position.y = 0.76;

    const head = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.44, 0.52, 2, 0.1), holoMat);
    head.position.y = 1.42;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
    );
    visor.position.set(0, 1.44, -0.27);

    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
    [-0.44, 0.44].forEach((wx) => {
      const wheel = new THREE.Mesh(wheelGeo, holoMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.24, 0);
      this.ghostBotGroup.add(wheel);
    });
    this.ghostBotGroup.add(torso, torsoWire, head, visor);
    this.ghostGroup.add(this.ghostBotGroup);

    this.ghostPartOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
    );
    this.ghostGroup.add(this.ghostPartOrb);

    const dotGeo = new THREE.SphereGeometry(0.075, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 8; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      this.ghostGroup.add(dot);
      this.ghostArcDots.push(dot);
    }

    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);

    this.ghostCircuitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    );
    this.ghostCircuitRing.visible = false;
  }

  public playGhostPreview(plan: GhostPreviewPlan) {
    this.ghostPlan = plan;
    this.ghostElapsed = 0;
    this.ghostDuration = plan.kind === 'code' ? Math.max(2.6, plan.simResult.events.length * 0.55) : 2.8;
    SFX.sensorScan(true);
  }

  public clearGhostPreview() {
    this.ghostPlan = null;
    this.ghostGroup.visible = false;
    this.ghostCircuitRing.visible = false;
    this.syncHazardsToTick(0, false);
  }

  public setLivePathPreview(preview: LivePathPreview | null, enabled = true) {
    const modelChanged = this.pathPreviewModel !== preview;
    const gfxChanged = this.pathPreviewBuiltLowGfx !== this.lowGraphics;
    this.pathPreviewEnabled = Boolean(enabled);
    this.pathPreviewModel = preview;
    if (modelChanged || gfxChanged) {
      if (
        modelChanged &&
        this.mode === 'CODE_3D' &&
        (Math.abs(this.botTrackZ - TRACK_START_Z) > 0.05 || this.botTrackY < -0.1)
      ) {
        this.resetBotToTrackStart();
      }
      this.rebuildPathPreview3D();
    }
  }

  public setHoveredCodeBlock(blockId: string | null) {
    this.pathHoveredBlockId = blockId || null;
  }

  private clearPathPreview3D() {
    clearAndDisposeGroup(this.pathPreviewGroup, this.sharedTextures);
    this.pathSegmentVisuals = [];
    this.pathScanVisuals = [];
    this.pathPulseDots = [];
    this.pathEndpointBeacon = null;
    this.pathEndpointHazardGlyph = null;
  }

  private rebuildPathPreview3D() {
    this.clearPathPreview3D();
    this.pathPreviewBuiltLowGfx = this.lowGraphics;

    const model = this.pathPreviewModel;
    const track = this.level?.track;
    if (!model || !track || model.segments.length === 0) {
      return;
    }

    const tubularSegs = this.lowGraphics ? 10 : 18;
    const radialSegs = this.lowGraphics ? 6 : 8;
    const sampleSteps = this.lowGraphics ? 8 : 14;

    for (const seg of model.segments) {
      const segGroup = new THREE.Group();
      const materials: THREE.MeshBasicMaterial[] = [];
      const baseOpacities: number[] = [];

      const hexColor =
        seg.status !== 'ok'
          ? 0xfb7185
          : seg.action === 'WAIT'
            ? 0x22d3ee
            : seg.action === 'JUMP'
              ? 0xa78bfa
              : seg.action === 'BOOST'
                ? 0xfbbf24
                : 0x38bdf8;

      if (seg.action === 'WAIT') {
        const waitSurf = sampleTrackSurfaceAtZ(track, seg.fromZ);
        const waitRingMat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const waitRing = new THREE.Mesh(
          new THREE.RingGeometry(0.46, 0.62, this.lowGraphics ? 14 : 24),
          waitRingMat
        );
        waitRing.rotation.x = -Math.PI / 2;
        waitRing.position.set(0, waitSurf.y + 0.075, seg.fromZ);
        const waitGemMat = new THREE.MeshBasicMaterial({
          color: 0xa5f3fc,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        });
        const waitGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), waitGemMat);
        waitGem.position.set(0, waitSurf.y + 0.68, seg.fromZ);
        segGroup.add(waitRing, waitGem);
        materials.push(waitRingMat, waitGemMat);
        baseOpacities.push(0.82, 0.85);
        this.pathPreviewGroup.add(segGroup);
        this.pathSegmentVisuals.push({
          segment: seg,
          group: segGroup,
          materials,
          baseOpacities
        });
        continue;
      }

      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= sampleSteps; i++) {
        const p = samplePathSegmentPoint(track, seg, i / sampleSteps);
        pts.push(new THREE.Vector3(p.x, p.y, p.z));
      }
      // Guard against identical endpoints (e.g. blocked on gate tile)
      if (pts.length >= 2 && pts[0].distanceToSquared(pts[pts.length - 1]) < 0.002) {
        pts[pts.length - 1].z -= 0.45;
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = seg.action === 'BOOST' ? 0.085 : seg.action === 'MOVE' ? 0.068 : 0.075;

      const coreMat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const coreMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false),
        coreMat
      );
      segGroup.add(coreMesh);
      materials.push(coreMat);
      baseOpacities.push(0.78);

      if (!this.lowGraphics) {
        const auraMat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const auraMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, tubularSegs, radius * 1.75, radialSegs, false),
          auraMat
        );
        segGroup.add(auraMesh);
        materials.push(auraMat);
        baseOpacities.push(0.22);
      }

      if (seg.status === 'ok') {
        const endSurf = sampleTrackSurfaceAtZ(track, seg.toZ);
        const ringMat = new THREE.MeshBasicMaterial({
          color: hexColor,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const ringMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.3, 0.43, this.lowGraphics ? 14 : 24),
          ringMat
        );
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.set(0, endSurf.y + 0.055, seg.toZ);
        segGroup.add(ringMesh);
        materials.push(ringMat);
        baseOpacities.push(0.56);
      }

      if (seg.action === 'BOOST') {
        const midPt = samplePathSegmentPoint(track, seg, 0.5);
        const chevMat = new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        });
        const chev = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), chevMat);
        chev.rotation.x = -Math.PI / 2;
        chev.position.set(0, midPt.y + 0.02, midPt.z);
        segGroup.add(chev);
        materials.push(chevMat);
        baseOpacities.push(0.85);
      }

      for (const cIdx of seg.newCrystals) {
        const cz = getTrackBotStopZ(track, cIdx);
        const cTile = track[cIdx];
        const cy = cTile?.type === 'ramp' ? 1.34 : 1.0;
        const cHaloMat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.82,
          depthWrite: false
        });
        const cHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.036, 6, this.lowGraphics ? 14 : 22),
          cHaloMat
        );
        cHalo.rotation.x = Math.PI / 2;
        cHalo.position.set(0, cy, cz);
        segGroup.add(cHalo);
        materials.push(cHaloMat);
        baseOpacities.push(0.82);
      }

      this.pathPreviewGroup.add(segGroup);
      this.pathSegmentVisuals.push({
        segment: seg,
        group: segGroup,
        materials,
        baseOpacities
      });
    }

    for (const scan of model.scans) {
      const scanSurf = sampleTrackSurfaceAtZ(track, scan.scanZ);
      const baseY = scanSurf.y + 1.05;
      const scanColor = scan.matched ? 0x34d399 : 0x94a3b8;
      const baseOpacity = scan.matched ? 0.86 : 0.45;
      const scanMat = new THREE.MeshBasicMaterial({
        color: scanColor,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false
      });
      const scanMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), scanMat);
      scanMesh.position.set(0, baseY, scan.scanZ);
      this.pathPreviewGroup.add(scanMesh);
      this.pathScanVisuals.push({
        blockId: scan.blockId,
        ancestorBlockIds: scan.ancestorBlockIds,
        mesh: scanMesh,
        material: scanMat,
        baseOpacity,
        baseY
      });
    }

    if (model.endpoint.status !== 'empty') {
      const epSurf = sampleTrackSurfaceAtZ(track, model.endpoint.z);
      const beacon = new THREE.Group();
      beacon.position.set(0, epSurf.y + 0.06, model.endpoint.z);

      if (model.endpoint.status === 'win') {
        const winMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const outer = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 28), winMat);
        outer.rotation.x = -Math.PI / 2;
        const inner = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 24), winMat.clone());
        inner.rotation.x = -Math.PI / 2;
        beacon.add(outer, inner);
      } else if (model.endpoint.status === 'short') {
        const shortMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 24), shortMat);
        ring.rotation.x = -Math.PI / 2;
        beacon.add(ring);
      } else {
        const hazMat = new THREE.MeshBasicMaterial({
          color: 0xfb7185,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const octRing = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.86, 8), hazMat);
        octRing.rotation.x = -Math.PI / 2;
        const glyph = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), hazMat.clone());
        glyph.position.y = 0.74;
        beacon.add(octRing, glyph);
        this.pathEndpointHazardGlyph = glyph;
      }

      this.pathPreviewGroup.add(beacon);
      this.pathEndpointBeacon = beacon;
    }

    if (!this.lowGraphics && !this.pathReducedMotion) {
      const pulseCount = Math.min(4, Math.max(2, Math.ceil(model.segments.length / 2)));
      for (let i = 0; i < pulseCount; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), pMat);
        this.pathPreviewGroup.add(pMesh);
        this.pathPulseDots.push({
          mesh: pMesh,
          material: pMat,
          phaseOffset: i / pulseCount
        });
      }
    }
  }

  public spawnConfetti(x: number, y: number, z: number, count = 32) {
    this.vfx.emitConfetti(x, y, z, this.qualityBudget, count);
  }

  public spawnSparks(x: number, y: number, z: number, colorHex: number, count = 16) {
    this.vfx.emitSparks(x, y, z, colorHex, count, this.qualityBudget);
  }

  public spawnPartPlacementEffects(x: number, y: number, z: number, part: PartId) {
    this.vfx.emitPartPlacementBurst(part, x, y, z, this.qualityBudget);
    this.vfx.emitShockwaveRing(x, y, z, 0x38bdf8, 0.32, 1.5, 0.36);
  }

  public setPlayerLoadout(loadout: PlayerLoadout, celebrate = false) {
    const norm = normalizePlayerLoadout(loadout);
    this.activeLoadout = norm;
    this.trailPalette = getTrailPalette(norm.equippedTrailId);
    this.companionDrone.setDroneStyle(norm.equippedDroneId);
    this.rig.setAccessory(norm.equippedAccessoryId);
    if (celebrate) {
      this.setMood('happy', 1.4);
      this.companionDrone.triggerHappySpin();
      const c = this.nextTrailColor();
      this.spawnSparks(this.rig.root.position.x, this.rig.root.position.y + 1.4, this.rig.root.position.z, c, 18);
    }
  }

  public triggerCompanionCelebrate() {
    this.setMood('happy', 2.4);
    this.companionDrone.triggerCelebrate();
    const pos = this.rig.root.position;
    this.spawnConfetti(pos.x, pos.y + 1.8, pos.z, 34);
    this.spawnSparks(pos.x, pos.y + 1.35, pos.z, this.nextTrailColor(), 20);
  }

  private nextTrailColor(): number {
    const pal = this.trailPalette;
    if (!pal.length) return 0x38bdf8;
    const color = pal[this.trailColorCursor % pal.length];
    this.trailColorCursor = (this.trailColorCursor + 1) % pal.length;
    return color;
  }

  private getWorkshopSkyTexture(biome: BiomeThemeDef): THREE.Texture {
    if (biome.id === 'ocean_discovery') return this.tex.skyDomeOcean;
    if (biome.id === 'reactor_citadel') return this.tex.skyDomeCitadel;
    return this.tex.skyDome;
  }

  public applyBiomeForLevel(level: LevelDef | null) {
    const biome = getBiomeForLevel(level);
    this.activeBiome = biome;
    if (this.mode !== 'PLANET_ADVENTURE_3D') {
      this.scene.background = new THREE.Color(biome.skyHex);
      this.scene.fog = new THREE.FogExp2(biome.fogHex, biome.fogDensity);
      this.env.setSkyDomeTexture(this.getWorkshopSkyTexture(biome));
    }
    this.env.applyBiome(biome);
  }

  public setLevel(level: LevelDef) {
    this.level = level;
    this.applyBiomeForLevel(level);
    this.clearGhostPreview();
    this.pathPreviewModel = null;
    this.pathHoveredBlockId = null;
    this.clearPathPreview3D();
    this.rebuildTrack(level);
    this.circuitGrid = level.circuit.map((row) => row.map((c) => ({ ...c })));
    this.rebuildCircuit3D();
    if (this.mode === 'CODE_3D') {
      this.resetBotToTrackStart();
    } else {
      this.resetBotToWorkshop();
    }
  }

  private rebuildTrack(level: LevelDef) {
    clearAndDisposeGroup(this.trackGroup, this.sharedTextures);
    this.crystalMeshes.clear();
    this.surveyMarkers.clear();this.surveyedStations.clear();
    this.dynamicHazardVisuals.clear();
    this.bossRig = null;
    this.lastHazardTick = 0;
    this.gateLeftDoor = null;
    this.gateRightDoor = null;
    this.gateOpenAmt = 0;

    const architecture=getWorldArchitecture(this.activeBiome.id);
    const ocean=this.activeBiome.id==='ocean_discovery';
    const oceanStyle=oceanTrackStyle(this.activeBiome.oceanZone);
    const normalMat = new THREE.MeshStandardMaterial({
      map: ocean?null:this.tex.floorDeck,
      bumpMap: ocean?null:this.tex.floorBump,
      bumpScale: 0.02,
      color: ocean?oceanStyle.deck:architecture.deck,
      roughness: ocean?.86:.55,
      metalness: ocean?.08:.48
    });
    const startMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorDeck,
      color: 0x1d4ed8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.42
    });
    const mudMat = new THREE.MeshStandardMaterial({
      map: this.tex.mudTex,
      roughness: 0.18,
      metalness: 0.12
    });
    const rampMat = new THREE.MeshStandardMaterial({
      map: this.tex.rampTex,
      roughness: 0.38,
      metalness: 0.35,
      emissive: 0x831843,
      emissiveIntensity: 0.35
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: architecture.rail,
      emissive: architecture.rail,
      emissiveIntensity: 0.42
    });

    const pylonMat = new THREE.MeshStandardMaterial({
      color: architecture.support,
      roughness: 0.42,
      metalness: 0.74
    });
    const trimSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.78
    });
    const amberAccentMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.6
    });
    const launchGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.2
    });
    const crystalPadMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.72
    });
    const crystalEmitterMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const crystalCollarMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.82
    });

    // Shared geometries across tiles inside this trackGroup rebuild (disposed cleanly together)
    const pylonShaftGeo = new THREE.CylinderGeometry(0.2, 0.32, 4.0, 8);
    const pylonCollarGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.34, 8);
    const pylonCapGeo = new RoundedBoxGeometry(1.7, 0.24, 0.62, 2, 0.04);
    const crystalCoreGeo = new THREE.OctahedronGeometry(0.36, 0);
    const crystalCrownGeo = new THREE.OctahedronGeometry(0.24, 0);
    const crystalBandGeo = new THREE.TorusGeometry(0.34, 0.042, 8, 18);
    const crystalRingGeo = new THREE.TorusGeometry(0.6, 0.028, 8, 28);
    const crystalPadGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.08, 6);
    const crystalPadDiscGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.09, 6);
    const crystalRingMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.78
    });

    const deckBracketGeo = new THREE.BoxGeometry(0.18, 0.28, 0.44);
    const deckBoltGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 6);
    const launchBarGeo = new THREE.BoxGeometry(0.92, 0.03, 0.16);
    const mudBubbleGeo = new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const rampTreadGeo = new THREE.BoxGeometry(2.45, 0.035, 0.12);
    const rampStrutGeo = new THREE.BoxGeometry(0.18, 0.62, 0.22);
    const rampCapGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.18, 8);
    const gapEdgeGeo = new THREE.BoxGeometry(3.2, 0.24, 0.36);
    const gapEdgeMat = new THREE.MeshStandardMaterial({ map: this.tex.hazard, roughness: 0.5 });
    const gapBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const gapBeaconGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const gapBraceGeo = new THREE.BoxGeometry(0.24, 0.34, 0.44);

    const track = level.track;
    // A miniature holographic route of the following mission, not traversable geometry.
    const next=getJourneyPreview(level);
    if(next&&ocean&&next.biome==='ocean_discovery'){
      this.trackGroup.add(createOceanDestinationPreview(next,track.length));
    }else if(next){
      const group=new THREE.Group();group.name='next-mission-hologram';
      group.position.set(3.7,1.4,TRACK_START_Z-(track.length-1)*TILE_SPACING+1.8);
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.78,.95,.16,12),new THREE.MeshStandardMaterial({color:0x164e63,emissive:0x0891b2,emissiveIntensity:.25}));group.add(base);
      const mat=new THREE.MeshBasicMaterial({color:0x67e8f9,transparent:true,opacity:.7});const flagMat=new THREE.MeshBasicMaterial({color:0x34d399});
      const step=new THREE.BoxGeometry(.42,.07,.28);
      const spacing=Math.min(.35,2.5/Math.max(1,next.track.length-1));
      const jewel=new THREE.OctahedronGeometry(.095);
      mat.color.setHex(getWorldArchitecture(next.biome).rail);
      next.track.forEach((tile,i)=>{if(tile.type==='gap')return;const mesh=new THREE.Mesh(step,tile.type==='gate'?flagMat:mat);mesh.position.set(0,.25,.8-i*spacing);group.add(mesh);if(tile.crystal){const crystal=new THREE.Mesh(jewel,mat);crystal.position.set(0,.44,.8-i*spacing);group.add(crystal);}});
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.44,.055,6,16),flagMat);arch.position.set(0,.77,.8-(next.track.length-1)*spacing);group.add(arch);
      this.trackGroup.add(group);
    }
    for (let i = 0; i < track.length; i++) {
      const tile = track[i];
      const tz = TRACK_START_Z - i * TILE_SPACING;

      if (tile.type === 'gap') {
        // Caution edges framing open chasm with steel bumper brackets and beacon domes
        const frontEdge = new THREE.Mesh(gapEdgeGeo, gapEdgeMat);
        frontEdge.position.set(0, -0.14, tz + TILE_SPACING * 0.46);
        const backEdge = new THREE.Mesh(gapEdgeGeo, gapEdgeMat);
        backEdge.position.set(0, -0.14, tz - TILE_SPACING * 0.46);
        this.trackGroup.add(frontEdge, backEdge);
        for (const bx of [-1.52, 1.52]) {
          for (const bz of [tz + TILE_SPACING * 0.46, tz - TILE_SPACING * 0.46]) {
            const brace = new THREE.Mesh(gapBraceGeo, trimSteelMat);
            brace.position.set(bx, -0.14, bz);
            const node = new THREE.Mesh(gapBeaconGeo, gapBeaconMat);
            node.position.set(bx, 0.08, bz);
            this.trackGroup.add(brace, node);
          }
        }
        continue;
      }

      if (tile.type === 'mud') {
        const basin = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.36, TILE_SPACING - 0.18, 2, 0.06), normalMat);
        basin.position.set(0, -0.22, tz);
        const mudTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, TILE_SPACING - 0.42), mudMat);
        mudTop.position.set(0, -0.02, tz);
        this.trackGroup.add(basin, mudTop);
        [-1.48, 1.48].forEach((lx) => {
          const lip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, TILE_SPACING - 0.28), trimSteelMat);
          lip.position.set(lx, 0.02, tz);
          this.trackGroup.add(lip);
          for (const bz of [-0.95, 0.95]) {
            const bolt = new THREE.Mesh(deckBoltGeo, amberAccentMat);
            bolt.position.set(lx, 0.1, tz + bz);
            this.trackGroup.add(bolt);
          }
        });
        // Viscous mud domes for unmistakable tactile silhouette
        for (const [mx, mz, ms] of [[-0.65, -0.45, 1.0], [0.58, 0.32, 0.85], [-0.15, 0.72, 0.72]] as const) {
          const bubble = new THREE.Mesh(mudBubbleGeo, mudMat);
          bubble.position.set(mx, 0.03, tz + mz);
          bubble.scale.set(ms, ms * 0.65, ms);
          this.trackGroup.add(bubble);
        }
      } else if (tile.type === 'ramp') {
        const base = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.36, TILE_SPACING - 0.18, 2, 0.06), normalMat);
        base.position.set(0, -0.18, tz);
        const wedge = new THREE.Mesh(
          new THREE.BoxGeometry(2.85, RAMP_WEDGE_THICKNESS, RAMP_WEDGE_LENGTH),
          rampMat
        );
        wedge.position.set(0, RAMP_WEDGE_CENTER_Y, tz);
        wedge.rotation.x = RAMP_WEDGE_ROT_X;
        wedge.receiveShadow = true;
        this.trackGroup.add(base, wedge);
        // Sculpted anti-slip metal tread bars + under-deck support struts (visual only, preserves ramp collision)
        for (const tOff of [-0.9, -0.3, 0.3, 0.9]) {
          const tread = new THREE.Mesh(rampTreadGeo, trimSteelMat);
          tread.position.set(
            0,
            RAMP_WEDGE_CENTER_Y + 0.095 - Math.sin(RAMP_WEDGE_ROT_X) * tOff,
            tz + Math.cos(RAMP_WEDGE_ROT_X) * tOff
          );
          tread.rotation.x = RAMP_WEDGE_ROT_X;
          this.trackGroup.add(tread);
        }
        [-1.12, 1.12].forEach((sx) => {
          const strut = new THREE.Mesh(rampStrutGeo, trimSteelMat);
          strut.position.set(sx, RAMP_WEDGE_CENTER_Y * 0.55, tz - 0.72);
          this.trackGroup.add(strut);
        });
        [-1.46, 1.46].forEach((rx) => {
          const rRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, RAMP_WEDGE_LENGTH * 0.92), railMat);
          rRail.position.set(rx, RAMP_WEDGE_CENTER_Y + 0.12, tz);
          rRail.rotation.x = RAMP_WEDGE_ROT_X;
          const cap = new THREE.Mesh(rampCapGeo, trimSteelMat);
          cap.position.set(rx, 0.09, tz + TILE_SPACING * 0.4);
          this.trackGroup.add(rRail, cap);
        });
      } else {
        const isGateTile = tile.type === 'gate';
        const deckW = isGateTile ? GATE_DECK_WIDTH : ocean ? oceanStyle.deckWidth : 3.2;
        const deck = new THREE.Mesh(
          new RoundedBoxGeometry(deckW, 0.38, TILE_SPACING - 0.16, 2, 0.06),
          tile.type === 'start' ? startMat : normalMat
        );
        deck.position.set(0, -0.19, tz);
        deck.receiveShadow = true;
        this.trackGroup.add(deck);
        if (ocean) {
          // Pontoon flotation, plank seams, and bright side bumpers replace the industrial runway look.
          const floatMat = new THREE.MeshStandardMaterial({ color: 0xe9b878, roughness: 0.85, metalness: 0.1 });
          const trimMat = new THREE.MeshStandardMaterial({ color: oceanStyle.trim, roughness: 0.65 });
          for (const x of [-deckW * 0.37, deckW * 0.37]) {
            const pontoon = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.75, TILE_SPACING - 0.24, 2, 0.1), floatMat);
            pontoon.position.set(x, -3.05, tz);
            const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.3, 8), trimSteelMat);
            riser.position.set(x, -1.57, tz);
            this.trackGroup.add(pontoon, riser);
          }
          for (const dz of [-0.85, 0, 0.85]) {
            const seam = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.25, 0.014, 0.035), trimMat);
            seam.position.set(0, 0.009, tz + dz);
            this.trackGroup.add(seam);
          }
        } else {
          // Engineered side bumper brackets + corner anchor bolts on runway tiles
          const sideX = deckW * 0.5 + 0.03;
          for (const bx of [-sideX, sideX]) {
            const bracket = new THREE.Mesh(deckBracketGeo, trimSteelMat);
            bracket.position.set(bx, -0.15, tz);
            this.trackGroup.add(bracket);
          }
          if (tile.type === 'start') {
            for (const cx of [-0.52, 0.52]) {
              const chev = new THREE.Mesh(launchBarGeo, launchGlowMat);
              chev.position.set(cx, 0.015, tz - 0.48);
              chev.rotation.y = cx < 0 ? 0.52 : -0.52;
              this.trackGroup.add(chev);
            }
          }
        }

        // Glowing side rails framing the runway or wider Gate Landing Bay
        const railOffsetX = deckW * 0.5 - 0.06;
        [-railOffsetX, railOffsetX].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, TILE_SPACING - 0.3), railMat);
          rail.position.set(rx, 0.04, tz);
          this.trackGroup.add(rail);
        });
      }

      // Stepped architectural support column every 2nd solid tile
      if (!ocean && (i % 2 === 0 || tile.type === 'gate')) {
        const pylonGroup = new THREE.Group();
        pylonGroup.position.set(0, -0.4, tz);
        const cap = new THREE.Mesh(pylonCapGeo, trimSteelMat);
        cap.position.y = -0.12;
        const shaft = new THREE.Mesh(pylonShaftGeo, pylonMat);
        shaft.position.y = -2.1;
        const collar = new THREE.Mesh(pylonCollarGeo, trimSteelMat);
        collar.position.y = -0.82;
        pylonGroup.add(cap, shaft, collar);
        this.trackGroup.add(pylonGroup);
      }

      if (level.objective?.kind === 'survey' && level.objective.stations.includes(i)) {
        // Survey deck marker: geometry sits flat, outside the robot collision model.
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.73, 0.88, 24), new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.035, tz);
        this.trackGroup.add(ring);
        this.surveyMarkers.set(i, ring);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24), new THREE.MeshBasicMaterial({ color: 0x123b50 }));
        face.position.z = -0.006;
        ring.add(face);
        const longHand = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.48, 0.012), ring.material);
        longHand.position.set(0, 0.23, 0.008);
        ring.add(longHand);
        const shortHand = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.012), ring.material);
        shortHand.position.set(0.16, 0, 0.008);
        ring.add(shortHand);
        for (const x of [-1.27, 1.27]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.65, 8), trimSteelMat);
          post.position.set(x, 0.32, tz);
          const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalEmitterMat);
          lamp.position.set(x, 0.78, tz);
          this.trackGroup.add(post, lamp);
        }
      }

      if (tile.crystal) {
        // Deck emitter pad beneath the floating collectible crystal pod
        const padY = tile.type === 'ramp' ? 0.32 : 0.04;
        const pad = new THREE.Mesh(crystalPadGeo, crystalPadMat);
        pad.position.set(0, padY, tz);
        const padDisc = new THREE.Mesh(crystalPadDiscGeo, crystalEmitterMat);
        padDisc.position.set(0, padY + 0.01, tz);
        this.trackGroup.add(pad, padDisc);

        const crystalBaseY = tile.type === 'ramp' ? 1.34 : 1.02;
        const crystalGroup = new THREE.Group();
        crystalGroup.position.set(0, crystalBaseY, tz);
        crystalGroup.userData.baseY = crystalBaseY;
        const innerSpire = new THREE.Mesh(crystalCoreGeo, crystalMat);
        innerSpire.scale.set(0.95, 1.32, 0.95);
        const crossShard = new THREE.Mesh(crystalCrownGeo, crystalMat);
        crossShard.rotation.y = Math.PI / 4;
        crossShard.scale.set(1.18, 0.72, 1.18);
        const band = new THREE.Mesh(crystalBandGeo, crystalCollarMat);
        band.rotation.x = Math.PI / 2;
        const halo = new THREE.Mesh(crystalRingGeo, crystalRingMat);
        halo.rotation.x = Math.PI / 2.55;
        crystalGroup.add(innerSpire, crossShard, band, halo);
        this.trackGroup.add(crystalGroup);
        this.crystalMeshes.set(i, crystalGroup);
      }

      if (tile.type === 'gate') {
        const gateZ = tz + GATE_WALL_Z_OFFSET;
        const pillarMat = new THREE.MeshStandardMaterial({ color: architecture.destination, roughness: 0.36, metalness: 0.74 });
        [-2.25, 2.25].forEach((gx) => {
          const footing = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.34, 1.16, 2, 0.06), trimSteelMat);
          footing.position.set(gx, 0.17, gateZ);
          const pillar = new THREE.Mesh(new RoundedBoxGeometry(0.65, 5.1, 0.85, 2, 0.08), pillarMat);
          pillar.position.set(gx, 2.45, gateZ);
          pillar.castShadow = !this.isSoftwareGl;
          const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 1.05), trimSteelMat);
          buttress.position.set(gx + (gx < 0 ? -0.34 : 0.34), 1.1, gateZ);
          const capNode = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.28, 8), amberAccentMat);
          capNode.position.set(gx, 5.6, gateZ);
          this.trackGroup.add(footing, pillar, buttress, capNode);
        });
        const lintel = new THREE.Mesh(new RoundedBoxGeometry(5.4, 0.68, 0.96, 2, 0.08), pillarMat);
        lintel.position.set(0, 5.15, gateZ);
        const lintelTrim = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.04), trimSteelMat);
        lintelTrim.position.set(0, 5.42, gateZ);
        this.trackGroup.add(lintel, lintelTrim);

        // Glowing emerald stop-line bar on the Gate Landing Bay in front of the closed doors
        const stopLineMat = new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.95,
          roughness: 0.25,
          metalness: 0.2
        });
        const stopLine = new THREE.Mesh(new THREE.BoxGeometry(GATE_DECK_WIDTH - 0.5, 0.025, 0.16), stopLineMat);
        stopLine.position.set(0, 0.015, tz + GATE_BOT_STOP_Z_OFFSET - 0.78);
        this.trackGroup.add(stopLine);

        const doorMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          map: this.tex.hazard,
          roughness: 0.4,
          metalness: 0.65
        });
        const buildBlastDoor = (side: -1 | 1) => {
          const doorGroup = new THREE.Group();
          doorGroup.position.set(side * 0.975, 2.3, gateZ);
          const panel = new THREE.Mesh(new THREE.BoxGeometry(1.95, 4.6, 0.34), doorMat);
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.62, 0.42), trimSteelMat);
          seam.position.x = -side * 0.9;
          doorGroup.add(panel, seam);
          for (const ry of [-1.4, 0, 1.4]) {
            const rib = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.4), trimSteelMat);
            rib.position.y = ry;
            doorGroup.add(rib);
          }
          return doorGroup;
        };
        this.gateLeftDoor = buildBlastDoor(-1);
        this.gateRightDoor = buildBlastDoor(1);
        this.trackGroup.add(this.gateLeftDoor, this.gateRightDoor);
        if (!requiresMissionCircuit(level)) {
          this.gateLeftDoor.visible = false;
          this.gateRightDoor.visible = false;
          const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.44, 0.18), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
          sign.position.set(0, 4.65, gateZ + 0.48);
          this.trackGroup.add(sign);
        }
        if (architecture.silhouette === 'reef') {
          for (const x of [-2.25, 2.25]) {
            const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0xf6aa53, roughness: 0.65 }));
            buoy.position.set(x, 0.45, gateZ + 0.3);
            this.trackGroup.add(buoy);
          }
        }

        // Mount 3D Circuit Board elevated cleanly on the front face of the closed Gate doors
        this.circuitGroup.position.set(0, CIRCUIT_BOARD_Y, gateZ + CIRCUIT_BOARD_Z_OFFSET);
        // Position Action Runner continuation seamlessly beyond the Gate
        this.runnerBaseZ = gateZ - 4.0;

        // Chapter 4 Boss Sentinel Guardian perched atop the finish gate lintel
        if (level.isBoss) {
          const bossGroup = new THREE.Group();
          bossGroup.position.set(0, 6.25, gateZ + 0.15);

          const armorMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.34,
            metalness: 0.72
          });
          const accentMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.45,
            metalness: 0.58
          });
          const visorMat = new THREE.MeshStandardMaterial({
            color: 0xfb7185,
            emissive: 0xe11d48,
            emissiveIntensity: 0.95,
            roughness: 0.18,
            metalness: 0.1
          });
          const petalMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            emissive: 0x1e293b,
            emissiveIntensity: 0.25,
            roughness: 0.34,
            metalness: 0.68
          });
          const trimMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.45,
            roughness: 0.3,
            metalness: 0.55
          });

          const coreGroup = new THREE.Group();
          const bodyMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.76, 0.88, 1.05, 8),
            armorMat
          );
          const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 20), trimMat);
          crownRing.rotation.x = Math.PI / 2;
          crownRing.position.y = 0.54;
          const crownSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), visorMat);
          crownSpire.position.y = 0.92;
          const visorEye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), visorMat);
          visorEye.position.set(0, 0.04, 0.64);
          const visorBezel = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 8, 18), accentMat);
          visorBezel.position.set(0, 0.04, 0.72);
          coreGroup.add(bodyMesh, crownRing, crownSpire, visorEye, visorBezel);
          for (const fx of [-0.92, 0.92]) {
            const shoulderFin = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.92, 0.56, 2, 0.04), accentMat);
            shoulderFin.position.set(fx, 0.18, -0.08);
            shoulderFin.rotation.z = fx < 0 ? 0.22 : -0.22;
            coreGroup.add(shoulderFin);
          }

          const totalCores = Math.max(1, level.bossMeta?.coreCount ?? 3);
          const petals: THREE.Group[] = [];
          for (let p = 0; p < totalCores; p++) {
            const angle = (p / totalCores) * Math.PI * 2 + Math.PI / 6;
            const pivot = new THREE.Group();
            pivot.rotation.y = angle;
            const petalArm = new THREE.Group();
            petalArm.position.set(0, 0, 1.08);
            const shieldPlate = new THREE.Mesh(
              new RoundedBoxGeometry(0.95, 0.74, 0.16, 2, 0.04),
              petalMat
            );
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.19), trimMat);
            const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.22), accentMat);
            petalArm.add(shieldPlate, stripe, bracket);
            pivot.add(petalArm);
            bossGroup.add(pivot);
            petals.push(petalArm);
          }

          bossGroup.add(coreGroup);
          this.trackGroup.add(bossGroup);
          this.bossRig = {
            group: bossGroup,
            coreGroup,
            visorMat,
            petals,
            totalCores,
            litCores: 0
          };
        }
      }
    }

    // Build Chapter 4 deterministic moving hazards (Timed Laser Barriers & Patrol Drones)
    if (level.hazards && level.hazards.length > 0) {
      const hazPylonMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.4,
        metalness: 0.72
      });
      const hazCollarMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.32,
        metalness: 0.5
      });
      const droneBodyMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.26,
        metalness: 0.28
      });
      const droneWingMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.38,
        metalness: 0.68
      });
      const droneVisorMat = new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        emissive: 0xe11d48,
        emissiveIntensity: 0.85,
        roughness: 0.2
      });
      const railStripMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        roughness: 0.4
      });

      for (const haz of level.hazards) {
        if (haz.kind === 'laser_gate') {
          const hz = TRACK_START_Z - haz.tileIndex * TILE_SPACING;
          const barrierGroup = new THREE.Group();
          barrierGroup.position.set(0, 0, hz);

          const capMats: THREE.MeshStandardMaterial[] = [];
          [-1.56, 1.56].forEach((px) => {
            const baseCollar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8),
              hazCollarMat
            );
            baseCollar.position.set(px, 0.09, 0);
            const post = new THREE.Mesh(
              new RoundedBoxGeometry(0.28, 1.65, 0.3, 2, 0.05),
              hazPylonMat
            );
            post.position.set(px, 0.92, 0);
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.42), trimSteelMat);
            fin.position.set(px + (px < 0 ? -0.14 : 0.14), 0.88, 0);
            const capMat = new THREE.MeshStandardMaterial({
              color: 0xfb7185,
              emissive: 0xe11d48,
              emissiveIntensity: 0.85,
              roughness: 0.25
            });
            capMats.push(capMat);
            const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), capMat);
            cap.position.set(px, 1.84, 0);
            const emitterCone = new THREE.Mesh(
              new THREE.ConeGeometry(0.11, 0.22, 8),
              hazCollarMat
            );
            emitterCone.rotation.z = px < 0 ? -Math.PI / 2 : Math.PI / 2;
            emitterCone.position.set(px + (px < 0 ? 0.22 : -0.22), 0.96, 0);
            const lensCollar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 14), trimSteelMat);
            lensCollar.rotation.y = Math.PI / 2;
            lensCollar.position.set(px + (px < 0 ? 0.18 : -0.18), 0.96, 0);
            barrierGroup.add(baseCollar, post, fin, cap, emitterCone, lensCollar);
          });
          const thresholdStrip = new THREE.Mesh(
            new THREE.BoxGeometry(2.88, 0.03, 0.18),
            railStripMat
          );
          thresholdStrip.position.y = 0.02;
          barrierGroup.add(thresholdStrip);

          const beamGroup = new THREE.Group();
          const beamCoreMat = new THREE.MeshBasicMaterial({
            color: 0xfda4af,
            transparent: true,
            opacity: 0.9
          });
          const beamOuterMat = new THREE.MeshBasicMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: 0.34,
            depthWrite: false
          });
          [0.68, 1.24].forEach((by) => {
            const core = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.94, 8), beamCoreMat);
            core.rotation.z = Math.PI / 2;
            core.position.y = by;
            const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 2.94, 8), beamOuterMat);
            outer.rotation.z = Math.PI / 2;
            outer.position.y = by;
            beamGroup.add(core, outer);
          });
          barrierGroup.add(beamGroup);
          this.trackGroup.add(barrierGroup);

          this.dynamicHazardVisuals.set(haz.id, {
            kind: 'laser_barrier',
            def: haz,
            group: barrierGroup,
            beamGroup,
            capMats,
            targetActive: true,
            beamScale: 1
          });
        } else {
          // Patrol Drone with floor rail corridor spanning minTile..maxTile
          const zStart = TRACK_START_Z - haz.minTile * TILE_SPACING;
          const zEnd = TRACK_START_Z - haz.maxTile * TILE_SPACING;
          const spanLen = Math.abs(zEnd - zStart) + TILE_SPACING * 0.55;
          const midZ = (zStart + zEnd) * 0.5;
          [-1.22, 1.22].forEach((rx) => {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, spanLen), railStripMat);
            strip.position.set(rx, 0.03, midZ);
            this.trackGroup.add(strip);
          });

          const podGroup = new THREE.Group();
          const initZ = TRACK_START_Z - haz.startTile * TILE_SPACING;
          podGroup.position.set(0, 1.18, initZ);

          const chassisPod = new THREE.Mesh(
            new RoundedBoxGeometry(1.12, 0.56, 0.88, 3, 0.14),
            droneBodyMat
          );
          const visorBand = new THREE.Mesh(
            new RoundedBoxGeometry(0.86, 0.18, 0.92, 2, 0.05),
            droneVisorMat
          );
          visorBand.position.y = 0.04;
          [-0.72, 0.72].forEach((wx) => {
            const wing = new THREE.Mesh(
              new RoundedBoxGeometry(0.36, 0.12, 0.62, 2, 0.03),
              droneWingMat
            );
            wing.position.set(wx, -0.02, 0);
            const thruster = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 12), hazCollarMat);
            thruster.rotation.x = Math.PI / 2;
            thruster.position.set(wx, -0.1, 0);
            podGroup.add(wing, thruster);
          });
          const bellyRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 14), trimSteelMat);
          bellyRing.rotation.x = Math.PI / 2;
          bellyRing.position.y = -0.28;
          const scanCone = new THREE.Mesh(
            new THREE.ConeGeometry(0.68, 1.05, 14, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xfb7185,
              transparent: true,
              opacity: 0.18,
              side: THREE.DoubleSide,
              depthWrite: false
            })
          );
          scanCone.position.y = -0.68;

          const rotorGroup = new THREE.Group();
          rotorGroup.position.y = 0.4;
          const rotorRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 18), hazCollarMat);
          rotorRing.rotation.x = Math.PI / 2;
          const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.09), droneWingMat);
          const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.82), droneWingMat);
          rotorGroup.add(rotorRing, bladeA, bladeB);

          podGroup.add(chassisPod, visorBand, bellyRing, scanCone, rotorGroup);
          this.trackGroup.add(podGroup);

          this.dynamicHazardVisuals.set(haz.id, {
            kind: 'patrol_drone',
            def: haz,
            podGroup,
            rotorGroup,
            targetZ: initZ,
            targetYaw: haz.startDir > 0 ? Math.PI : 0
          });
        }
      }

      this.syncHazardsToTick(0, true);
    }
  }

  private syncHazardsToTick(tick: number, instant = false) {
    if (!this.level || this.dynamicHazardVisuals.size === 0) return;
    this.lastHazardTick = tick;
    const snaps = evaluateAllHazardsAtTick(this.level, tick);
    for (const snap of snaps) {
      const vis = this.dynamicHazardVisuals.get(snap.id);
      if (!vis) continue;
      if (vis.kind === 'laser_barrier') {
        vis.targetActive = snap.active;
        if (instant) {
          vis.beamScale = snap.active ? 1 : 0;
          vis.beamGroup.visible = snap.active;
          vis.beamGroup.scale.set(1, snap.active ? 1 : 0.01, snap.active ? 1 : 0.01);
        }
      } else {
        vis.targetZ = TRACK_START_Z - snap.tileIndex * TILE_SPACING;
        vis.targetYaw = (snap.dir ?? 1) > 0 ? Math.PI : 0;
        if (instant) {
          vis.podGroup.position.z = vis.targetZ;
          vis.podGroup.rotation.y = vis.targetYaw;
        }
      }
    }
  }

  public setCircuitGrid(grid: CircuitGrid) {
    this.circuitGrid = grid.map((row) => row.map((c) => ({ ...c })));
    this.rebuildCircuit3D();
  }

  private rebuildCircuit3D() {
    // Preserve reusable circuitBeamGroup and ghostCircuitRing while disposing previous tile meshes/materials
    clearAndDisposeGroup(
      this.circuitGroup,
      this.sharedTextures,
      new Set<THREE.Object3D>([this.circuitBeamGroup, this.ghostCircuitRing])
    );
    if (this.circuitBeamGroup.parent !== this.circuitGroup) {
      this.circuitGroup.add(this.circuitBeamGroup);
    }
    this.circuitCellMeshes = [];
    this.circuitInteractables = [];

    const boardW = 3.6;
    const cellSize = boardW / 5;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.46, metalness: 0.75 });
    const frame = new THREE.Mesh(
      new RoundedBoxGeometry(boardW + 0.35, boardW + 0.35, 0.16, 2, 0.04),
      frameMat
    );
    frame.position.z = -0.08;
    this.circuitGroup.add(frame);

    const cornerGeo = new THREE.BoxGeometry(0.34, 0.34, 0.22);
    const cornerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const corner = new THREE.Mesh(cornerGeo, cornerMat);
        corner.position.set(sx * (boardW * 0.5 + 0.06), sy * (boardW * 0.5 + 0.06), -0.04);
        this.circuitGroup.add(corner);
      }
    }

    // Emitter gun on left row 2 with cooling fins & luminous aperture lens ring
    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.38, 12),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.5 })
    );
    emitter.rotation.z = Math.PI / 2;
    emitter.position.set(-boardW / 2 - 0.25, 0, 0.15);
    const emitterShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.18, 8), cornerMat);
    emitterShroud.rotation.z = Math.PI / 2;
    emitterShroud.position.set(-boardW / 2 - 0.32, 0, 0.15);
    const emitterAperture = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc })
    );
    emitterAperture.rotation.y = Math.PI / 2;
    emitterAperture.position.set(-boardW / 2 - 0.08, 0, 0.15);
    this.circuitGroup.add(emitter, emitterShroud, emitterAperture);

    const trace = traceCircuit(this.circuitGrid);

    const cellBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
    const turretMountMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.76 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.08, metalness: 0.96, emissive: 0x38bdf8, emissiveIntensity: 0.35 });
    const splitterMat = new THREE.MeshPhysicalMaterial({ color: 0xa78bfa, roughness: 0.08, metalness: 0.28, clearcoat: 1.0, emissive: 0x7c3aed, emissiveIntensity: 0.52 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.55 });
    const coreSocketMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.75 });

    const clipGeo = new THREE.BoxGeometry(0.12, 0.16, 0.28);
    const finGeo = new THREE.BoxGeometry(cellSize * 0.62, 0.06, 0.08);
    const coreBezelGeo = new THREE.TorusGeometry(cellSize * 0.28, 0.042, 8, 16);
    const coreCrystalGeo = new THREE.OctahedronGeometry(cellSize * 0.22, 0);

    for (let r = 0; r < 5; r++) {
      const rowArr: THREE.Object3D[] = [];
      for (let c = 0; c < 5; c++) {
        const cell = this.circuitGrid[r]?.[c] || { type: 'empty', rot: 0 };
        const cx = (c - 2) * cellSize;
        const cy = (2 - r) * cellSize;

        const pad = new THREE.Mesh(new RoundedBoxGeometry(cellSize * 0.9, cellSize * 0.9, 0.08, 2, 0.02), cellBaseMat);
        pad.position.set(cx, cy, 0.02);
        pad.userData = { circuitRow: r, circuitCol: c };
        this.circuitGroup.add(pad);

        if (cell.type === 'mirror' || cell.type === 'splitter') {
          const holder = new THREE.Group();
          holder.position.set(cx, cy, 0.18);
          holder.rotation.z = cell.rot === 0 ? Math.PI / 4 : -Math.PI / 4;
          const turretDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(cellSize * 0.3, cellSize * 0.34, 0.08, 12),
            turretMountMat
          );
          turretDisc.rotation.x = Math.PI / 2;
          turretDisc.position.z = -0.07;
          const bar = new THREE.Mesh(
            new RoundedBoxGeometry(cellSize * 0.72, 0.095, 0.24, 2, 0.02),
            cell.type === 'splitter' ? splitterMat : mirrorMat
          );
          bar.userData = { circuitRow: r, circuitCol: c };
          holder.add(turretDisc, bar);
          // End retaining brackets make Mirror vs Splitter optics distinct and readable
          for (const ex of [-cellSize * 0.34, cellSize * 0.34]) {
            const clip = new THREE.Mesh(clipGeo, turretMountMat);
            clip.position.set(ex, 0, 0);
            clip.userData = { circuitRow: r, circuitCol: c };
            holder.add(clip);
          }
          if (cell.type === 'mirror') {
            const backing = new THREE.Mesh(
              new THREE.BoxGeometry(cellSize * 0.64, 0.04, 0.2),
              turretMountMat
            );
            backing.position.y = -0.045;
            backing.userData = { circuitRow: r, circuitCol: c };
            holder.add(backing);
          }
          // Invisible generous click hitbox
          const hit = new THREE.Mesh(
            new THREE.BoxGeometry(cellSize * 0.92, cellSize * 0.92, 0.38),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hit.userData = { circuitRow: r, circuitCol: c };
          holder.add(hit);
          this.circuitGroup.add(holder);
          this.circuitInteractables.push(pad, bar, hit);
          rowArr.push(holder);
        } else if (cell.type === 'core') {
          const lit = Boolean(trace.litCores[`${r},${c}`]);
          const coreSocket = new THREE.Group();
          coreSocket.position.set(cx, cy, 0.16);
          const bezel = new THREE.Mesh(coreBezelGeo, coreSocketMat);
          const orb = new THREE.Mesh(
            coreCrystalGeo,
            new THREE.MeshStandardMaterial({
              color: lit ? 0x34d399 : 0x475569,
              emissive: lit ? 0x10b981 : 0x0f172a,
              emissiveIntensity: lit ? 1.85 : 0.25,
              roughness: 0.16,
              metalness: 0.25
            })
          );
          orb.position.z = 0.06;
          coreSocket.add(bezel, orb);
          this.circuitGroup.add(coreSocket);
          rowArr.push(coreSocket);
        } else if (cell.type === 'wall') {
          const wallGrp = new THREE.Group();
          wallGrp.position.set(cx, cy, 0.16);
          const blk = new THREE.Mesh(new RoundedBoxGeometry(cellSize * 0.74, cellSize * 0.74, 0.24, 2, 0.03), wallMat);
          wallGrp.add(blk);
          for (const fy of [-0.14, 0, 0.14]) {
            const fin = new THREE.Mesh(finGeo, turretMountMat);
            fin.position.set(0, fy, 0.14);
            wallGrp.add(fin);
          }
          this.circuitGroup.add(wallGrp);
          rowArr.push(wallGrp);
        } else {
          rowArr.push(pad);
        }
      }
      this.circuitCellMeshes.push(rowArr);
    }

    // Build 3D Laser Beam Segments (disposing previous beam cylinders/materials first)
    clearAndDisposeGroup(this.circuitBeamGroup, this.sharedTextures);
    const beamMat = new THREE.MeshBasicMaterial({ color: trace.solved ? 0x34d399 : 0x22d3ee });
    const glowMat = new THREE.MeshBasicMaterial({
      color: trace.solved ? 0x6ee7b7 : 0x67e8f9,
      transparent: true,
      opacity: 0.42
    });
    for (const seg of trace.segments) {
      const p1x = (seg.x1 - 2.5) * cellSize;
      const p1y = (2.5 - seg.y1) * cellSize;
      const p2x = (seg.x2 - 2.5) * cellSize;
      const p2y = (2.5 - seg.y2) * cellSize;
      _rayOrigin.set(p1x, p1y, 0.19);
      _rayDir.set(p2x - p1x, p2y - p1y, 0);
      const len = _rayDir.length();
      if (len < 0.01) continue;
      _beamMid.addVectors(_rayOrigin, _rayDir.clone().multiplyScalar(0.5));
      _rayDir.normalize();
      _quat.setFromUnitVectors(_beamUp, _rayDir);

      const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 8), beamMat);
      coreCyl.position.copy(_beamMid);
      coreCyl.quaternion.copy(_quat);
      const haloCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 8), glowMat);
      haloCyl.position.copy(_beamMid);
      haloCyl.quaternion.copy(_quat);
      this.circuitBeamGroup.add(coreCyl, haloCyl);
    }
    this.circuitGroup.add(this.ghostCircuitRing);

    // Sync Boss Sentinel shield petals to lit optical circuit cores
    if (this.bossRig) {
      const litCount = Object.values(trace.litCores).filter(Boolean).length;
      this.bossRig.litCores = litCount;
    }
  }

  private setupActionRunnerPool() {
    const SEG_LEN = 16;
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorDeck,
      bumpMap: this.tex.floorBump,
      bumpScale: 0.025,
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.45
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.tex.magWall,
      bumpMap: this.tex.metalBump,
      bumpScale: 0.02,
      color: 0x475569,
      roughness: 0.45,
      metalness: 0.55
    });

    const archRibMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.78
    });
    const speedStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const railGlowMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
    const archTopGeo = new THREE.BoxGeometry(8.2, 0.22, 0.36);
    const archStripGeo = new THREE.BoxGeometry(6.8, 0.06, 0.12);
    const floorRailGeo = new THREE.BoxGeometry(0.07, 0.05, SEG_LEN);

    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, SEG_LEN), floorMat);
      floor.position.y = -0.18;
      floor.receiveShadow = true;
      seg.add(floor);

      // Luminous guide rail strips along left/right lane edges for high-speed depth perception
      [-3.38, -1.1, 1.1, 3.38].forEach((lx) => {
        const strip = new THREE.Mesh(floorRailGeo, railGlowMat);
        strip.position.set(lx, 0.025, 0);
        seg.add(strip);
      });

      [-1, 1].forEach((side) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, SEG_LEN), wallMat);
        wall.position.set(side * (WALL_X + 0.2), 2.1, 0);
        seg.add(wall);
      });

      // Overhead neon speed-gate arch ribs every segment
      [-SEG_LEN * 0.25, SEG_LEN * 0.25].forEach((az) => {
        const topRib = new THREE.Mesh(archTopGeo, archRibMat);
        topRib.position.set(0, 4.48, az);
        const neonStrip = new THREE.Mesh(archStripGeo, speedStripMat);
        neonStrip.position.set(0, 4.35, az);
        seg.add(topRib, neonStrip);
      });

      this.runnerGroup.add(seg);
      this.runnerSegments.push(seg);
    }

    // Pool of Bolts, Gears, Barriers, Oil patches
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      metalness: 0.88,
      roughness: 0.2
    });
    const boltSocketMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      metalness: 0.65,
      roughness: 0.45
    });
    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.75,
      roughness: 0.38
    });
    const barrierMat = new THREE.MeshStandardMaterial({ map: this.tex.hazard, roughness: 0.45 });
    const oilMat = new THREE.MeshStandardMaterial({ map: this.tex.mudTex, roughness: 0.14 });

    const nutGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 6);
    const nutSocketGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.18, 6);
    const nutRingGeo = new THREE.TorusGeometry(0.36, 0.03, 6, 12);
    const barrierBeamGeo = new RoundedBoxGeometry(1.52, 0.38, 0.26, 2, 0.04);
    const barrierLegGeo = new THREE.BoxGeometry(0.14, 0.88, 0.38);
    const barrierBeaconGeo = new THREE.SphereGeometry(0.1, 8, 6);
    const oilBaseGeo = new THREE.CylinderGeometry(0.84, 0.9, 0.07, 12);
    const oilLobeGeo = new THREE.CylinderGeometry(0.45, 0.5, 0.08, 10);

    for (let i = 0; i < 22; i++) {
      const kind: RunnerEntity['kind'] = i < 14 ? 'bolt' : i < 19 ? 'barrier' : 'oil';
      const g = new THREE.Group();
      if (kind === 'bolt') {
        const nut = new THREE.Mesh(nutGeo, boltMat);
        nut.rotation.x = Math.PI / 2;
        const socket = new THREE.Mesh(nutSocketGeo, boltSocketMat);
        socket.rotation.x = Math.PI / 2;
        const rim = new THREE.Mesh(nutRingGeo, boltMat);
        g.add(nut, socket, rim);
      } else if (kind === 'barrier') {
        const beamTop = new THREE.Mesh(barrierBeamGeo, barrierMat);
        beamTop.position.y = 0.64;
        const beamMid = new THREE.Mesh(barrierBeamGeo, barrierMat);
        beamMid.position.y = 0.26;
        g.add(beamTop, beamMid);
        for (const lx of [-0.62, 0.62]) {
          const leg = new THREE.Mesh(barrierLegGeo, frameSteelMat);
          leg.position.set(lx, 0.44, 0);
          const cap = new THREE.Mesh(barrierBeaconGeo, boltMat);
          cap.position.set(lx, 0.92, 0);
          g.add(leg, cap);
        }
      } else {
        const patch = new THREE.Mesh(oilBaseGeo, oilMat);
        patch.position.y = 0.035;
        const lobe = new THREE.Mesh(oilLobeGeo, oilMat);
        lobe.position.set(0.48, 0.042, 0.32);
        g.add(patch, lobe);
      }
      g.visible = false;
      this.runnerGroup.add(g);
      this.runnerEntities.push({ group: g, kind, z: -999, lane: 1, surface: 'floor', active: false });
    }
    this.runnerGroup.visible = false;
  }

  public startActionDash(endless: boolean, gentle: boolean) {
    this.gentleSpeed = gentle;
    this.runnerEndless = endless;
    this.companionDrone.resetFollow();
    this.mode = 'ACTION_RUN_3D';
    this.runnerGroup.visible = true;
    this.trackGroup.visible = false;
    this.circuitGroup.visible = false;
    const info = computeChassisInfo(this.chassis);
    this.runnerMetrics = createActionDashMetrics({ endless, gentleSpeed: gentle, chassisInfo: info });
    this.runnerMetrics.targetDistance = endless ? 0 : 120;
    this.runnerSpeed = gentle ? 11.5 : 15.5;
    if (info.hasBooster) this.runnerSpeed += 2;

    const startZ = endless ? -6 : this.runnerBaseZ;
    this.gateOpenAmt = 1.85;
    this.botTrackZ = startZ;
    this.botTrackY = 0;
    this.botTrackPitchX = 0;
    this.runnerBotX = 0;
    this.runnerBotY = 0;
    this.prevRunnerBotX = 0;
    this.prevRunnerBotY = 0;
    this.runnerBotRoll = 0;
    this.runnerJumpY = 0;
    this.runnerJumpVy = 0;
    this.runnerJumpBufferTimer = 0;
    this.clearActionTrails();
    this.camBasePos.set(0, 3.6, startZ + 6.8);
    this.camera.position.copy(this.camBasePos);
    _curLook.set(0, 1.2, startZ - 7.5);

    this.runnerGroup.position.set(0, 0, 0);
    for (let i = 0; i < this.runnerSegments.length; i++) {
      this.runnerSegments[i].position.set(0, 0, startZ - i * 16 - 8);
    }
    // Place initial bolts and gentle obstacles ahead
    this.runnerEntities.forEach((ent, idx) => {
      ent.active = true;
      ent.group.visible = true;
      const aheadZ = startZ - 12 - idx * 6.5;
      this.respawnEntity(ent, aheadZ);
    });

    this.setMood('neutral', 0);
    this.cb.onActionMetrics({ ...this.runnerMetrics });
  }

  private clearActionTrails() {
    this.vfx.resetActionTrails();
  }

  private spawnActionTrailBurst(count: number, speedBoost = 1.25) {
    if (!this.runnerMetrics) return;
    const m = this.runnerMetrics;
    const info = computeChassisInfo(this.chassis);
    const boostMult = m.turboTimer > 0 ? 1.45 : 1;
    const effSpeed = this.runnerSpeed * boostMult * speedBoost;
    this.vfx.spawnActionTrailBurst(
      {
        speed: effSpeed,
        surface: m.surface,
        isAirborne: this.runnerJumpY > 0.15,
        turboActive: m.turboTimer > 0,
        hasThrusters: info.hasThrusters,
        hasBooster: info.hasBooster,
        hasMagnet: info.hasMagnet,
        botX: this.runnerBotX,
        botY: this.runnerBotY,
        botZ: this.botTrackZ,
        botVx: (Math.random() - 0.5) * 4.5,
        botVy: (Math.random() - 0.3) * 3.0,
        botRoll: this.runnerBotRoll
      },
      this.qualityBudget,
      undefined,
      count
    );
  }

  private respawnEntity(ent: RunnerEntity, zPos: number) {
    ent.z = zPos;
    if (ent.kind === 'bolt') {
      const onWall = Math.random() < 0.34;
      if (onWall) {
        ent.surface = Math.random() < 0.5 ? 'leftWall' : 'rightWall';
        ent.lane = Math.random() < 0.5 ? 0 : 1;
        const wx = ent.surface === 'leftWall' ? -WALL_X + 0.55 : WALL_X - 0.55;
        ent.group.position.set(wx, WALL_Y[ent.lane], zPos);
      } else {
        ent.surface = 'floor';
        ent.lane = Math.floor(Math.random() * 3);
        ent.group.position.set(LANE_X[ent.lane], 0.65, zPos);
      }
    } else {
      ent.surface = 'floor';
      ent.lane = Math.floor(Math.random() * 3);
      ent.group.position.set(LANE_X[ent.lane], 0, zPos);
    }
  }

  public steerActionDash(dir: -1 | 1) {
    if (this.mode !== 'ACTION_RUN_3D' || !this.runnerMetrics || this.runnerMetrics.finished) return;
    const allowWall = true; // All bots can magnet-ride walls; magnet coils extend bolt pull & speed!
    const next = stepActionSurfaceMove(
      this.runnerMetrics.surface,
      this.runnerMetrics.lane,
      dir,
      allowWall
    );
    if (next.surface !== this.runnerMetrics.surface || next.lane !== this.runnerMetrics.lane) {
      SFX.magAttach();
      const wallSwitch = next.surface !== this.runnerMetrics.surface;
      this.spawnActionTrailBurst(wallSwitch ? 12 : 8, 1.25);
      this.rig.injectImpact(wallSwitch ? 0.35 : 0.18, 0, dir * 0.65);
      this.cameraJuice.addImpulse(dir * (wallSwitch ? 1.1 : 0.45), 0.2, 0, 0);
    }
    this.runnerMetrics.surface = next.surface;
    this.runnerMetrics.lane = next.lane;
  }

  public jumpActionDash() {
    if (this.mode !== 'ACTION_RUN_3D' || !this.runnerMetrics || this.runnerMetrics.finished) return;
    if (this.runnerJumpY <= 0.08) {
      this.runnerJumpVy = 11.2;
      this.runnerJumpBufferTimer = 0;
      SFX.jump();
      this.spawnActionTrailBurst(12, 1.35);
      this.rig.injectImpact(-0.65, -0.4, 0);
      this.cameraJuice.addImpulse(0, 0.8, 0, 1.5);
      this.vfx.emitShockwaveRing(
        this.runnerBotX,
        this.runnerBotY + 0.04,
        this.botTrackZ,
        0x38bdf8,
        0.38,
        1.85,
        0.34
      );
    } else {
      this.runnerJumpBufferTimer = 0.14;
    }
  }

  public startPlanetAdventure(gentle: boolean, mission?: SpatialMissionKind) {
    const rescue = mission === 'rescue';
    const supply = mission === 'supply';
    const tide = mission === 'tide';
    const aqua = mission === 'aqua';
    const current = mission === 'current';
    this.gentleSpeed = gentle;
    this.companionDrone.resetFollow();
    this.mode = 'PLANET_ADVENTURE_3D';

    if(this.rescueScene)this.rescueScene.group.visible=false;
    if(this.supplyScene)this.supplyScene.group.visible=false;
    if(this.tideScene)this.tideScene.group.visible=false;
    this.aquaScene?.hide();
    if(this.currentScene)this.currentScene.group.visible=false;

    if(current){
      if(this.planetWorld)this.planetWorld.planetGroup.visible=false;
      if(!this.currentScene){this.currentScene=createCurrentChannelScene();this.scene.add(this.currentScene.group);}
      this.currentScene.group.visible=true;
      this.env.setVillageLighting(false);this.env.applyBiome(this.activeBiome);
      this.env.setSkyDomeTexture(this.tex.skyDomeOcean);
      this.scene.background=new THREE.Color(0x183d55);this.scene.fog=new THREE.FogExp2(0x183d55,0.019);
    }else if(aqua){
      if(this.planetWorld)this.planetWorld.planetGroup.visible=false;
      if(!this.aquaScene){this.aquaScene=createAquaScene(this.rig.visual);this.scene.add(this.aquaScene.group);}
      this.aquaScene.group.visible=true;
      this.env.setVillageLighting(false);
      this.env.applyBiome(this.activeBiome);
      this.env.setSkyDomeTexture(this.tex.skyDomeOcean);
      this.scene.background=new THREE.Color(0x124968);
      this.scene.fog=new THREE.FogExp2(0x124968,0.023);
    }else if(tide){
      if(this.planetWorld)this.planetWorld.planetGroup.visible=false;
      if(!this.tideScene){this.tideScene=createTideSurveyScene();this.scene.add(this.tideScene.group);}
      this.tideScene.group.visible=true;
      this.env.setVillageLighting(false);
      this.env.applyBiome(this.activeBiome);
      this.env.setSkyDomeTexture(this.tex.skyDomeOcean);
      this.scene.background=new THREE.Color(0x126b86);
      this.scene.fog=new THREE.FogExp2(0x126b86,0.021);
    }else if(supply){
      if (this.planetWorld) {
        this.planetWorld.planetGroup.visible = false;
      }
      if(!this.supplyScene){
        this.supplyScene = createSupplyScene(this.isSoftwareGl);
        this.supplyScene.applyTextures(this.tex);
        this.scene.add(this.supplyScene.group);
      }
      this.supplyScene.group.visible = true;
      this.scene.background = new THREE.Color(0x87ceeb);
      this.scene.fog = new THREE.FogExp2(0xc7e9fb, 0.0062);
      this.env.setSkyDomeTexture(this.tex.skyDomeVillage);
      this.env.setVillageLighting(true);
    }else if(rescue){
      if(this.planetWorld){
        this.planetWorld.planetGroup.visible=false;
        for(const core of this.planetWorld.cores){core.active=false;core.group.visible=false;core.groundMarker.visible=false;}
        for(const bolt of this.planetWorld.bolts){bolt.active=false;bolt.mesh.visible=false;bolt.groundMarker.visible=false;}
      }
      if(!this.rescueScene){
        this.rescueScene=createRescueScene(this.isSoftwareGl);
        this.rescueScene.applyTextures(this.tex);
        this.scene.add(this.rescueScene.group);
      }
      this.rescueScene.group.visible=true;
      this.env.setVillageLighting(false);this.env.applyBiome(this.activeBiome);
      this.env.setSkyDomeTexture(this.tex.skyDomeCitadel);
      this.scene.background=new THREE.Color(0x1a1230);this.scene.fog=new THREE.FogExp2(0x1a1230,.014);
    }else{
      if (!this.planetWorld) {
        this.planetWorld = buildAlienPlanetWorld(this.isSoftwareGl);
        this.planetWorld.applyTextures(this.tex);
        this.scene.add(this.planetWorld.planetGroup);
      }
      this.planetWorld.resetCollectibles();
      this.planetWorld.planetGroup.visible = true;
      this.env.setVillageLighting(false);
      this.env.applyBiome(this.activeBiome);
      this.env.setSkyDomeTexture(this.tex.skyDomeCrater);
      this.scene.background = new THREE.Color(0x0c1b2e);
      this.scene.fog = new THREE.FogExp2(0x0c1b2e, 0.0135);
    }

    this.env.workshopGroup.visible = false;
    this.env.skyportGroup.visible = false;
    this.trackGroup.visible = false;
    this.circuitGroup.visible = false;
    this.runnerGroup.visible = false;
    this.clearActionTrails();

    const info = computeChassisInfo(this.chassis);
    const caps = derivePlanetCapabilities(info);
    this.planetMetrics = createInitialPlanetMetrics(caps);
    if(mission === 'energy') this.planetMetrics.storm=startStorm();
    if(current){
      this.planetMetrics.current=startCurrent();this.planetMetrics.totalCores=0;this.planetMetrics.totalBolts=0;
      this.currentScene?.update(this.planetMetrics.current,0);
    }else if(aqua){
      this.planetMetrics.aqua=startAqua();this.planetMetrics.totalCores=0;this.planetMetrics.totalBolts=0;
      this.aquaScene?.update(this.planetMetrics.aqua,this.totalTime);
    }else if(tide){
      this.planetMetrics.tide=startTideSurvey();this.planetMetrics.totalCores=0;this.planetMetrics.totalBolts=0;
      this.tideScene?.update(this.planetMetrics.tide,this.totalTime);
    }else if(supply){
      this.planetMetrics.supply=startSupply();this.planetMetrics.totalCores=0;this.planetMetrics.totalBolts=0;
      this.supplyScene?.update(this.planetMetrics.supply,PLANET_SPAWN.x,0,PLANET_SPAWN.z,0,this.totalTime,this.pathReducedMotion);
    }else if(rescue){
      this.planetMetrics.rescuePhase='tool';this.planetMetrics.rescueReady=false;
      this.planetMetrics.totalCores=0;this.planetMetrics.totalBolts=0;
      this.rescueScene?.update('tool',PLANET_SPAWN.x,0,PLANET_SPAWN.z,0,this.totalTime,this.pathReducedMotion);
    }
    this.planetBotX = PLANET_SPAWN.x;
    this.planetBotZ = PLANET_SPAWN.z;
    this.planetBotY = rescue ? getRescueGroundY(PLANET_SPAWN.x,PLANET_SPAWN.z) : tide || aqua || current ? 0 : supply
      ? getVillageGroundY(PLANET_SPAWN.x, PLANET_SPAWN.z)
      : getPlanetGroundY(PLANET_SPAWN.x, PLANET_SPAWN.z);
    this.planetBotYaw = PLANET_SPAWN.yaw;
    this.planetBotPitch = 0;
    this.planetBotRoll = 0;
    this.planetBotVy = 0;
    this.planetJumpsUsed = 0;
    this.planetCoyoteTimer = PLANET_COYOTE_SECONDS;
    this.planetJumpBufferTimer = 0;
    this.planetVelX = 0;
    this.planetVelZ = 0;
    this.planetMoveForward = 0;
    this.planetMoveStrafe = 0;
    this.planetCamLeadX = 0;
    this.planetCamLeadZ = 0;
    this.planetCamYawOffset = 0;
    this.planetSwipeJumpConsumed = false;
    this.planetLaserFlashTimer = 0;
    this.planetMetricTimer = 0;
    if(current)this.updateCurrentGuide();else if(aqua)this.updateAquaGuide();else if(tide)this.updateTideGuide();else if(supply)this.updateSupplyGuide();else if(rescue)this.updateRescueGuide();

    if (this.planetWorld) {
      this.planetWorld.magnetAuraMesh.visible = !rescue && !current && !aqua && !tide && !supply && caps.hasMagnet;
      this.planetWorld.magnetAuraMesh.position.set(this.planetBotX, this.planetBotY + 0.14, this.planetBotZ);
    }

    this.rig.applyChassis(this.chassis, null);
    this.rig.root.position.set(this.planetBotX, this.planetBotY, this.planetBotZ);
    this.rig.root.rotation.set(0, this.planetBotYaw, 0);

    this.camBasePos.set(this.planetBotX, this.planetBotY + 5.2, this.planetBotZ + 8.6);
    this.camera.position.copy(this.camBasePos);
    _curLook.set(this.planetBotX, this.planetBotY + 1.1, this.planetBotZ - 2.6);

    this.setMood('happy', 1.2);
    this.cb.onPlanetMetrics?.({ ...this.planetMetrics });
  }

  private updateCurrentGuide(){
    const m=this.planetMetrics;if(!m?.current)return;
    const g=currentGuide(m.current,{x:this.planetBotX,z:this.planetBotZ},m.elapsedSeconds);
    m.objectiveLabel=g.label;m.objectiveDistance=g.distance;m.objectiveAngleRad=g.angle;m.currentOpen=g.open;m.currentSeconds=g.secondsLeft;m.currentReady=g.ready;
  }
  public deliverPlanetCurrent(){
    const m=this.planetMetrics;if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.current)return;
    const next=deliverCurrent(m.current,{x:this.planetBotX,z:this.planetBotZ});if(next===m.current)return;
    m.current=next;this.updateCurrentGuide();this.currentScene?.update(next,m.elapsedSeconds);
    if(currentComplete(next)){m.status='won';this.planetMoveForward=0;this.planetMoveStrafe=0;SFX.crystal();this.setMood('happy',1.2);this.cb.onPlanetFinish?.({...m});}
  }
  private updateAquaGuide(){
    const m=this.planetMetrics;if(!m?.aqua)return;
    const g=aquaGuide(m.aqua,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    m.objectiveLabel=g.label;m.objectiveDistance=g.distance;m.objectiveAngleRad=g.angle;m.aquaReady=g.ready;m.aquaAction=g.action;m.aquaHeight=this.planetBotY;m.aquaTargetHeight=g.height;
  }
  public interactPlanetAqua(){
    const m=this.planetMetrics;if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.aqua)return;
    const next=interactAqua(m.aqua,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    if(next===m.aqua)return;
    m.aqua=next;this.updateAquaGuide();this.aquaScene?.update(next,this.totalTime,m.boostActiveTimer>0);SFX.crystal();this.setMood('happy',1.2);
    if(aquaComplete(next)){m.status='won';m.boostActiveTimer=0;m.boostCooldown=0;this.planetMoveForward=0;this.planetMoveStrafe=0;this.cb.onPlanetFinish?.({...m});}
    else this.cb.onPlanetMetrics?.({...m});
  }
  public changePlanetAquaHeight(dir:-1|1){
    const m=this.planetMetrics;if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.aqua)return;
    m.aqua=changeAquaHeight(m.aqua,dir);this.cb.onPlanetMetrics?.({...m});
  }
  private updateTideGuide(){
    const m=this.planetMetrics;if(!m?.tide)return;
    const guide=tideGuide(m.tide,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    m.objectiveLabel=guide.label;m.objectiveDistance=guide.distance;m.objectiveAngleRad=guide.angle;m.tideReady=guide.ready;m.tideAction=guide.action;
  }
  public interactPlanetTide(){
    const m=this.planetMetrics;if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.tide)return;
    const next=interactTide(m.tide,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    if(next===m.tide)return;
    m.tide=next;this.updateTideGuide();this.tideScene?.update(next,this.totalTime);
    this.spawnSparks(this.planetBotX,0.8,this.planetBotZ,0x45f3a0,14);SFX.crystal();this.setMood('happy',1.2);
    if(next.uploaded){m.status='won';this.planetMoveForward=0;this.planetMoveStrafe=0;this.cb.onPlanetFinish?.({...m});}
    else this.cb.onPlanetMetrics?.({...m});
  }
  private updateSupplyGuide(){
    const m=this.planetMetrics;if(!m?.supply)return;
    const g=supplyGuide(m.supply,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    m.objectiveLabel=g.label;m.objectiveDistance=g.distance;m.objectiveAngleRad=g.angle;m.supplyActions=g.actions;
  }
  public interactPlanetSupply(action:SupplyAction){
    const m=this.planetMetrics;if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.supply)return;
    const next=interactSupply(m.supply,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ},action);
    if(next===m.supply)return;
    m.supply=next;this.updateSupplyGuide();this.supplyScene?.update(next,this.planetBotX,this.planetBotY,this.planetBotZ,this.planetBotYaw,this.totalTime,this.pathReducedMotion);
    const burstHex = action === 'deliver' ? 0x34d399 : action === 'medicine' ? 0x38bdf8 : 0xfbbf24;
    this.spawnSparks(this.planetBotX, this.planetBotY + 0.85, this.planetBotZ, burstHex, action === 'deliver' ? 20 : 12);
    this.vfx.emitShockwaveRing(this.planetBotX, this.planetBotY + 0.08, this.planetBotZ, burstHex, 0.45, action === 'deliver' ? 2.4 : 1.7, 0.42);
    SFX.crystal();this.setMood('happy',1.2);
    if(next.delivered.length===2){m.status='won';this.planetMoveForward=0;this.planetMoveStrafe=0;this.cb.onPlanetFinish?.({...m});}
    else this.cb.onPlanetMetrics?.({...m});
  }
  private updateRescueGuide(){
    const m=this.planetMetrics;if(!m?.rescuePhase)return;
    const g=rescueGuide(m.rescuePhase,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    m.objectiveLabel=g.label;m.objectiveDistance=g.distance;m.objectiveAngleRad=g.angle;m.rescueReady=g.ready;
  }
  public interactPlanetRescue(){
    const m=this.planetMetrics;
    if(this.mode!=='PLANET_ADVENTURE_3D'||m?.status!=='playing'||!m.rescuePhase)return;
    const next=interactRescue(m.rescuePhase,{x:this.planetBotX,y:this.planetBotY,z:this.planetBotZ});
    if(next===m.rescuePhase)return;
    m.rescuePhase=next;this.updateRescueGuide();
    this.rescueScene?.update(next,this.planetBotX,this.planetBotY,this.planetBotZ,this.planetBotYaw,this.totalTime,this.pathReducedMotion);
    const burstHex = next === 'complete' ? 0x34d399 : next === 'rescue' ? 0x38bdf8 : 0xfbbf24;
    this.spawnSparks(this.planetBotX,this.planetBotY+0.8,this.planetBotZ,burstHex,next==='complete'?24:14);
    this.vfx.emitShockwaveRing(this.planetBotX,this.planetBotY+0.08,this.planetBotZ,burstHex,0.45,next==='complete'?2.4:1.75,0.4);
    SFX.crystal();this.setMood('happy',1.2);
    if(next==='complete'){m.status='won';this.planetMoveForward=0;this.planetMoveStrafe=0;this.cb.onPlanetFinish?.({...m});}
    else this.cb.onPlanetMetrics?.({...m});
  }
  public setPlanetMoveInput(forward: number, strafe: number) {
    this.planetMoveForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.planetMoveStrafe = THREE.MathUtils.clamp(strafe, -1, 1);
  }

  private executePlanetJumpAction(action: 'primary' | 'double', hasThrusters: boolean) {
    if (!this.planetMetrics) return;
    if (action === 'primary') {
      this.planetBotVy = hasThrusters ? 12.2 : 8.6;
      SFX.jump();
      this.rig.injectImpact(-0.6, -0.35, 0);
      this.cameraJuice.addImpulse(0, 0.7, 0, 1.2);
      this.vfx.emitShockwaveRing(
        this.planetBotX,
        this.planetBotY + 0.05,
        this.planetBotZ,
        hasThrusters ? 0x38bdf8 : 0xfbbf24,
        0.38,
        1.75,
        0.36
      );
      this.spawnSparks(
        this.planetBotX,
        this.planetBotY + 0.25,
        this.planetBotZ,
        hasThrusters ? 0x38bdf8 : 0xfbbf24,
        12
      );
    } else {
      this.planetBotVy = 11.4;
      this.planetMetrics.doubleJumpReady = false;
      SFX.boost();
      this.rig.injectImpact(-0.75, -0.45, 0);
      this.cameraJuice.addImpulse(0, 0.9, 0, 2.0);
      this.vfx.emitShockwaveRing(
        this.planetBotX,
        this.planetBotY + 0.15,
        this.planetBotZ,
        0x22d3ee,
        0.45,
        2.2,
        0.4
      );
      this.spawnSparks(this.planetBotX, this.planetBotY + 0.35, this.planetBotZ, 0x22d3ee, 16);
      this.cb.onPlanetMetrics?.({ ...this.planetMetrics });
    }
  }

  public jumpPlanetAdventure() {
    if (this.mode !== 'PLANET_ADVENTURE_3D' || !this.planetMetrics || this.planetMetrics.status !== 'playing') {
      return;
    }
    if(this.planetMetrics.current)return;
    if(this.planetMetrics.aqua){this.changePlanetAquaHeight(1);return;}
    const groundY = this.planetMetrics.rescuePhase ? getRescueGroundY(this.planetBotX,this.planetBotZ) : this.planetMetrics.tide ? 0 : this.planetMetrics.supply
      ? getVillageGroundY(this.planetBotX, this.planetBotZ)
      : getPlanetGroundY(this.planetBotX, this.planetBotZ);
    const grounded = this.planetBotY <= groundY + 0.1 && this.planetBotVy <= 0.05;
    const caps = this.planetMetrics.capabilities;

    const { action, nextState } = resolvePlanetJumpAttempt(
      {
        grounded,
        coyoteTimer: this.planetCoyoteTimer,
        jumpBufferTimer: this.planetJumpBufferTimer,
        jumpsUsed: this.planetJumpsUsed
      },
      caps.hasThrusters,
      false
    );
    this.planetJumpsUsed = nextState.jumpsUsed;
    this.planetCoyoteTimer = nextState.coyoteTimer;
    this.planetJumpBufferTimer = nextState.jumpBufferTimer;

    if (action === 'primary' || action === 'double') {
      this.executePlanetJumpAction(action, caps.hasThrusters);
    }
  }

  public triggerPlanetBoost() {
    if (this.mode !== 'PLANET_ADVENTURE_3D' || !this.planetMetrics || this.planetMetrics.status !== 'playing') {
      return;
    }
    if(this.planetMetrics.current)return;
    if(this.planetMetrics.aqua){
      const m=this.planetMetrics;
      if(!m.aqua||!canAquaSurge(m.aqua,m.boostCooldown,m.boostActiveTimer))return;
      m.boostActiveTimer=AQUA_SURGE_SECONDS;
      m.boostCooldown=AQUA_SURGE_COOLDOWN;
      SFX.boost();this.setMood('boost',1.0);
      this.cb.onPlanetMetrics?.({...m});
      return;
    }
    if (!this.planetMetrics.capabilities.hasBooster || this.planetMetrics.boostCooldown > 0) return;

    this.planetMetrics.boostActiveTimer = 2.0;
    this.planetMetrics.boostCooldown = 4.2;
    this.setMood('boost', 1.6);
    SFX.boost();
    this.rig.injectImpact(-0.55, -0.5, 0);
    this.cameraJuice.addImpulse(0, 0.2, 1.4, 3.2);
    this.vfx.emitShockwaveRing(
      this.planetBotX,
      this.planetBotY + 0.25,
      this.planetBotZ,
      0xf472b6,
      0.5,
      2.4,
      0.42
    );
    this.spawnSparks(this.planetBotX, this.planetBotY + 0.65, this.planetBotZ, 0xf472b6, 18);
    this.cb.onPlanetMetrics?.({ ...this.planetMetrics });
  }

  public firePlanetLaser() {
    if (
      this.mode !== 'PLANET_ADVENTURE_3D' ||
      !this.planetMetrics ||
      this.planetMetrics.supply ||
      this.planetMetrics.tide ||
      this.planetMetrics.aqua ||
      this.planetMetrics.current ||
      !this.planetWorld ||
      this.planetMetrics.status !== 'playing'
    ) {
      return;
    }
    if (!this.planetMetrics.capabilities.hasLaser || this.planetMetrics.laserCooldown > 0) return;

    this.planetMetrics.laserCooldown = 0.65;
    this.planetLaserFlashTimer = 0.22;
    SFX.laserSolved();
    this.rig.injectImpact(0.35, 0.45, 0);
    this.cameraJuice.addImpulse(0, 0.1, 0.9, 0);

    const charProfile = getBotCharacterProfile(this.rig.getCharacter());
    const beamHex = this.customAccentHex ?? charProfile.laserBeamHex;
    const { fx, fz } = getBotForwardXZ(this.planetBotYaw);
    const beam = this.planetWorld.laserBeamMesh;
    const beamMat = beam.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
    if (beamMat && beamMat.color) {
      beamMat.color.setHex(beamHex);
    }
    beam.position.set(
      this.planetBotX + fx * 4.5,
      this.planetBotY + 0.85,
      this.planetBotZ + fz * 4.5
    );
    beam.rotation.set(Math.PI / 2, 0, -this.planetBotYaw);
    beam.visible = true;

    const hit = findLaserTargetBarrier(
      this.planetBotX,
      this.planetBotZ,
      this.planetBotYaw,
      this.planetWorld.barriers
    );
    if (hit) {
      const handle = this.planetWorld.barriers.find((b) => b.id === hit.id);
      if (handle && handle.active) {
        handle.active = false;
        handle.group.visible = false;
        this.planetMetrics.crystalsShattered += 1;
        this.planetMetrics.boltsCollected += 2;
        this.cameraJuice.addImpulse(1.2, 0.9, 0.5, 1.8);
        this.vfx.emitShockwaveRing(handle.x, handle.y + 0.5, handle.z, beamHex, 0.55, 2.8, 0.45);
        this.spawnSparks(handle.x, handle.y + 0.85, handle.z, beamHex, 22);
        this.spawnSparks(handle.x, handle.y + 0.85, handle.z, charProfile.secondarySparkHex, 14);
        SFX.compactCrunch();
        this.setMood('happy', 1.1);
      }
    }
    this.cb.onPlanetMetrics?.({ ...this.planetMetrics });
  }

  public setMode(mode: WorldMode) {
    if (mode !== 'SIMULATING' && this.directPlayback) {
      this.directPlayback = false;
      this.simQueue = []; this.simIndex = -1; this.simResult = null;
    }
    if (this.mode !== mode) this.companionDrone.resetFollow();
    this.mode = mode;
    this.clearGhostPreview();
    if (mode !== 'CODE_3D') {
      this.codeFeedbackTimer = 0;
      this.codeFeedbackTier = null;
    }
    if (mode !== 'PLANET_ADVENTURE_3D') {
      this.planetMoveForward=0;this.planetMoveStrafe=0;
      if (this.planetWorld) {
        this.planetWorld.planetGroup.visible = false;
      }
      if (this.supplyScene) {
        this.supplyScene.group.visible = false;
      }
      if(this.tideScene)this.tideScene.group.visible=false;
      if(this.rescueScene)this.rescueScene.group.visible=false;
      this.aquaScene?.hide();
      if(this.currentScene)this.currentScene.group.visible=false;
      this.env.setVillageLighting(false);
      this.env.setSkyDomeTexture(this.getWorkshopSkyTexture(this.activeBiome));
      this.env.applyBiome(this.activeBiome);
      this.env.workshopGroup.visible = this.activeBiome.id!=='ocean_discovery'||mode==='TITLE'||mode==='BUILD_3D'||mode==='PAINT_BOOTH';
      this.env.skyportGroup.visible = true;
      this.scene.background = new THREE.Color(this.activeBiome.skyHex);
      this.scene.fog = new THREE.FogExp2(this.activeBiome.fogHex, this.activeBiome.fogDensity);
    }
    if (mode !== 'ACTION_RUN_3D' && mode !== 'PLANET_ADVENTURE_3D') {
      this.runnerGroup.visible = false;
      this.trackGroup.visible = true;
      this.circuitGroup.visible = !this.level || requiresMissionCircuit(this.level);
      this.clearActionTrails();
      SFX.setGlide(false);
    }
    if (mode === 'TITLE') {
      this.resetBotToWorkshop();
      this.rig.root.rotation.y = -2.55;
      this.rig.applyChassis(
        [
          [null, null, null],
          ['thrusters', null, 'laser'],
          ['wheels', null, null]
        ],
        null
      );
    } else if (mode === 'BUILD_3D') {
      this.resetBotToWorkshop();
      this.rig.root.rotation.y = -2.42;
      this.orbitTarget = { ...DEFAULT_WORKSHOP_ORBIT };
      this.rig.applyChassis(this.chassis, this.hoverSlot);
    } else if (mode === 'PAINT_BOOTH') {
      this.resetBotToWorkshop();
      this.rig.root.rotation.y = -2.72;
      this.orbitTarget = clampWorkshopOrbit({
        azimuth: 0.34,
        polar: 1.18,
        distance: 5.45
      });
      this.rig.applyChassis(this.chassis, null);
    } else if (mode === 'CODE_3D') {
      this.resetBotToTrackStart();
      this.applyDefaultCodeCameraPreset();
    } else if (mode === 'CIRCUIT_3D') {
      const gateIdx = Math.max(1, (this.level?.track.length ?? 6) - 1);
      // Keep the bot planted solidly on the Gate Landing Bay stop pad (never floating over a preceding gap!)
      this.botTrackZ = getTrackBotStopZ(this.level?.track, gateIdx);
      this.botTrackY = 0;
    }
  }

  public rotateWorkshopBy(deltaAzimuth: number) {
    this.workshopAutoSpin = false;
    this.orbitTarget = clampWorkshopOrbit({
      ...this.orbitTarget,
      azimuth: this.orbitTarget.azimuth + deltaAzimuth
    });
  }

  public zoomWorkshopBy(deltaDist: number) {
    this.orbitTarget = clampWorkshopOrbit({
      ...this.orbitTarget,
      distance: this.orbitTarget.distance + deltaDist
    });
  }

  public setWorkshopAutoSpin(enabled: boolean) {
    this.workshopAutoSpin = enabled;
  }

  public resetWorkshopView() {
    this.workshopAutoSpin = false;
    this.orbitTarget =
      this.mode === 'PAINT_BOOTH'
        ? clampWorkshopOrbit({ azimuth: 0.34, polar: 1.18, distance: 5.45 })
        : { ...DEFAULT_WORKSHOP_ORBIT };
  }

  private getCurrentTrackLength(): number {
    return Math.max(2, this.level?.track.length ?? 6);
  }

  private applyDefaultCodeCameraPreset() {
    const trackLen = this.getCurrentTrackLength();
    const isPortrait = this.width / Math.max(1, this.height) < 0.92;
    const defaultPreset: CodeCameraPreset = isPortrait || trackLen >= 8 ? 'overview' : 'follow';
    this.setCodeCameraPreset(defaultPreset);
  }

  public setCodeCameraPreset(preset: CodeCameraPreset) {
    this.codeCamPreset = preset;
    this.codeCamUserDragged = false;
    const framing = computeResponsiveCameraFraming('CODE_3D', this.width, this.height);
    this.codeCamTarget = computeCodeCameraPreset(
      preset,
      this.getCurrentTrackLength(),
      this.width,
      this.height,
      framing.baseFov
    );
    this.cb.onCodeCameraPresetChange?.(preset);
  }

  public focusCodeTrackTile(tileIndex: number) {
    this.codeCamUserDragged = true;
    this.codeCamTarget = computeTileFocusCameraState(
      this.codeCamTarget,
      tileIndex,
      this.getCurrentTrackLength(),
      this.width,
      this.height
    );
  }

  public getCodeCameraPreset(): CodeCameraPreset {
    return this.codeCamPreset;
  }

  public triggerTouchReaction(zone: RobotTouchZone = 'head') {
    this.touchTimer = 1.45;
    this.setMood('happy', 1.45);
    const pos = this.rig.root.position;
    const charProfile = getBotCharacterProfile(this.rig.getCharacter());
    const sparkY = pos.y + (zone === 'head' ? 1.85 : 1.05);
    this.spawnSparks(pos.x, sparkY, pos.z, charProfile.primarySparkHex, 14);
    this.spawnSparks(pos.x, sparkY, pos.z, charProfile.secondarySparkHex, 10);
  }

  public resetBotToWorkshop() {
    this.simFailResetTimer = 0;
    this.botTrackZ = 0;
    this.botTrackY = 0;
    this.botTrackPitchX = 0;
    this.runnerBotX = 0;
    this.runnerBotY = 0;
    this.runnerBotRoll = 0;
    this.codeFeedbackTimer = 0;
    this.codeFeedbackTier = null;
    this.rig.root.position.set(0, 0, 0);
    this.rig.root.rotation.set(0, 0, 0);
    this.crystalMeshes.forEach((m) => {
      m.visible = true;
    });
    this.surveyedStations.clear();
    this.surveyMarkers.forEach(marker=>{marker.material.color.setHex(0x22d3ee);marker.scale.setScalar(1);});
    this.syncHazardsToTick(0, true);
  }

  public resetBotToTrackStart() {
    this.simTravelYaw = 0;
    this.simFailResetTimer = 0;
    this.botTrackZ = TRACK_START_Z;
    this.botTrackY = 0;
    this.botTrackPitchX = 0;
    this.runnerBotX = 0;
    this.runnerBotY = 0;
    this.runnerBotRoll = 0;
    this.codeFeedbackTimer = 0;
    this.codeFeedbackTier = null;
    this.rig.root.position.set(0, 0, TRACK_START_Z);
    this.rig.root.rotation.set(0, 0, 0);
    this.crystalMeshes.forEach((m) => {
      m.visible = true;
    });
    this.surveyedStations.clear();
    this.surveyMarkers.forEach(marker=>{marker.material.color.setHex(0x22d3ee);marker.scale.setScalar(1);});
    this.syncHazardsToTick(0, true);
  }

  public setGentleSpeed(gentle: boolean) {
    this.gentleSpeed = gentle;
  }

  private applyQualityBudget(budget: GraphicsQualityBudget) {
    this.qualityBudget = budget;
    this.lowGraphics = budget.lowGraphics;
    this.env.setQualityBudget(budget);
    this.rig.setQualityBudget(budget);
    this.vfx.trimRibbonsToBudget(budget);

    if (this.renderPipeline) {
      this.renderPipeline.applyBudget(budget);
    } else if (this.renderer) {
      const targetDpr = this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, budget.maxPixelRatio);
      this.renderer.setPixelRatio(targetDpr);
      this.renderer.setSize(this.width, this.height);
      const enableShadows = !this.isSoftwareGl && budget.shadowsEnabled;
      this.renderer.shadowMap.enabled = enableShadows;
      if (enableShadows) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    if (this.pathPreviewModel && this.pathPreviewBuiltLowGfx !== this.lowGraphics) {
      this.rebuildPathPreview3D();
    }
  }

  public setGraphicsQualityMode(mode: GraphicsQualityMode) {
    const { budget } = this.qualityMonitor.setMode(mode);
    this.applyQualityBudget(budget);
  }

  public setLowGraphics(enabled: boolean) {
    this.setGraphicsQualityMode(enabled ? 'eco' : 'auto');
  }

  private queueRigSync(kind: CharacterRigSyncKind) {
    const characterId = this.rig.getCharacter();
    const mergedKind = pickHigherPriorityRigSyncKind(this.pendingRigSync?.kind ?? null, kind);
    this.pendingRigSync = {
      characterId,
      kind: mergedKind,
      evolutionTier: this.botEvolutionTier
    };
  }

  public updateChassis(
    chassis: ChassisGrid,
    hoverSlot: { r: number; c: number; valid: boolean; part: PartId } | null = null,
    weldedSlot: [number, number] | null = null,
    weldedPart: PartId | null = null
  ) {
    this.chassis = chassis.map((r) => [...r]);
    this.hoverSlot = hoverSlot;
    this.rig.applyChassis(this.chassis, hoverSlot);
    const chassisSig = this.chassis.map((row) => row.map((cell) => cell ?? '-').join(',')).join('|');
    if (!hoverSlot && (weldedPart !== null || chassisSig !== this.lastChassisSignature)) {
      this.lastChassisSignature = chassisSig;
      this.queueRigSync('chassis');
    }
    if (weldedSlot && weldedPart) {
      this.rig.triggerPartPop(weldedPart);
      this.rig.injectImpact(0.65, 0.2, 0);
      this.cameraJuice.addImpulse(0, -0.35, 0.45, 0);
      this.buildTargetSlot = weldedSlot;
      this.buildTimer = 0.92;
      this.celebrateTimer = 0;
      this.installSeq = {
        slot: weldedSlot,
        part: weldedPart,
        startMs: performance.now(),
        elapsed: 0,
        sparkStage: 1,
        celebrated: false
      };
      this.setMood('build', 0.95);
      this.cb.onInstallPhaseChange?.('working');
      const wPos = this.rig.getSlotWorldPosition(weldedSlot[0], weldedSlot[1], _rayOrigin);
      this.spawnPartPlacementEffects(wPos.x, wPos.y, wPos.z, weldedPart);
      this.spawnSparks(wPos.x, wPos.y, wPos.z, 0xfef08a, 6);
    }
  }

  public setMood(mood: BotMood, duration = 2.0, spawnBurst = true) {
    this.botMood = mood;
    this.moodTimer = duration;
    if (mood === 'happy' && spawnBurst) {
      this.spawnConfetti(this.rig.root.position.x, this.rig.root.position.y + 1.5, this.rig.root.position.z, 26);
    }
  }

  public triggerCodeBlockFeedback(feedback: CodeBlockFeedback) {
    if (this.mode !== 'CODE_3D') return;
    this.codeFeedbackTier = feedback.tier;
    this.codeFeedbackTimer = feedback.duration;
    this.codeFeedbackDuration = feedback.duration;
    this.setMood(feedback.mood, feedback.duration, false);
    this.rig.injectImpact(-0.32, 0, 0);

    const bx = this.rig.root.position.x;
    const by = this.rig.root.position.y + 1.35;
    const bz = this.rig.root.position.z;

    if (feedback.sparkCount > 0) {
      this.spawnSparks(bx, by, bz, feedback.sparkColorHex, feedback.sparkCount);
    }
    if (feedback.puffCount > 0) {
      this.vfx.emitPuffs(bx, by - 0.1, bz, feedback.puffColorHex, feedback.puffCount, this.qualityBudget, 0.85);
    }
  }

  public setBotTheme(theme: BotThemeId, burst = false) {
    const next = normalizeBotTheme(theme);
    const changed = next !== this.botTheme;
    this.botTheme = next;
    this.rig.setTheme(next);
    if (changed || burst) {
      this.queueRigSync('theme');
    }
    if (burst) {
      const def = BOT_THEMES[next];
      this.celebrateTimer = Math.max(this.celebrateTimer, 1.25);
      this.setMood('happy', 1.55);
      this.spawnSparks(
        this.rig.root.position.x,
        this.rig.root.position.y + 0.95,
        this.rig.root.position.z,
        def.bodyHex,
        24
      );
      this.spawnConfetti(
        this.rig.root.position.x,
        this.rig.root.position.y + 1.55,
        this.rig.root.position.z,
        22
      );
    }
  }

  public setBotEvolutionTier(tier: BotEvolutionTier) {
    const clamped = Math.max(1, Math.min(4, Math.round(tier))) as BotEvolutionTier;
    const changed = clamped !== this.botEvolutionTier;
    this.botEvolutionTier = clamped;
    this.rig.setEvolutionTier(clamped);
    if (changed) {
      this.queueRigSync('evolution');
    }
  }

  public triggerEvolutionUpgradeEffect(tier: BotEvolutionTier) {
    this.setBotEvolutionTier(tier);
    this.queueRigSync('evolution');
    this.celebrateTimer = Math.max(this.celebrateTimer, 2.0);
    this.touchTimer = 0;
    this.setMood('happy', 2.2);
    this.companionDrone.triggerCelebrate();
    const pos = this.rig.root.position;
    const charProfile = getBotCharacterProfile(this.rig.getCharacter());
    this.vfx.emitShockwaveRing(pos.x, pos.y + 0.4, pos.z, charProfile.primarySparkHex, 0.5, 2.9, 0.55);
    this.vfx.emitShockwaveRing(pos.x, pos.y + 1.05, pos.z, 0xfde047, 0.4, 2.4, 0.48);
    this.spawnSparks(pos.x, pos.y + 1.15, pos.z, charProfile.primarySparkHex, 24);
    this.spawnSparks(pos.x, pos.y + 1.35, pos.z, 0xfde047, 20);
    this.spawnConfetti(pos.x, pos.y + 1.85, pos.z, 40);
  }

  public setBotTransformModeOverride(mode: BotTransformMode | null) {
    this.rig.setTransformModeOverride(this.mode==='PAINT_BOOTH'?mode:null);
  }

  public setPaintConfig(config: PaintBoothConfig, burstPart: PaintPartKey | null = null) {
    const norm = normalizePaintConfig(config);
    const sig = Object.entries(norm.parts)
      .map(([k, v]) => `${k}:${v.color}:${v.decal}`)
      .join('|');
    const changed = sig !== this.lastPaintSignature;
    this.lastPaintSignature = sig;
    this.rig.applyPaintConfig(norm);
    const accentHexStr=norm.parts.booster?.color||norm.parts.chassis?.color;
    const parsedAccent=accentHexStr?parseInt(accentHexStr.slice(1),16):NaN;
    this.customAccentHex=Number.isFinite(parsedAccent)&&parsedAccent>0?parsedAccent:null;
    if (changed || burstPart !== null) {
      this.queueRigSync('paint');
    }
    if (burstPart) {
      const spec = norm.parts[burstPart];
      const hexNum = parseInt(spec.color.slice(1), 16) || 0x38bdf8;
      const pPos = this.rig.getPartWorldPosition(burstPart, _rayOrigin);
      this.touchTimer = Math.max(this.touchTimer, 0.9);
      this.setMood('happy', 1.15);
      this.spawnSparks(pPos.x, pPos.y, pPos.z, hexNum, 22);
      this.spawnSparks(pPos.x, pPos.y + 0.15, pPos.z, 0xfde047, 10);
    }
  }

  public setBotCharacter(charId: BotCharacterId, celebrate = false) {
    const norm = normalizeBotCharacter(charId);
    const prev = this.rig.getCharacter();
    this.rig.setCharacter(norm);
    if (norm !== prev || celebrate) {
      this.queueRigSync('character');
    }
    if (celebrate) {
      const charProfile = getBotCharacterProfile(norm);
      this.touchTimer = Math.max(this.touchTimer, 1.35);
      this.setMood('happy', 1.65);
      this.vfx.emitShockwaveRing(
        this.rig.root.position.x,
        this.rig.root.position.y + 0.45,
        this.rig.root.position.z,
        charProfile.primarySparkHex,
        0.4,
        2.1,
        0.42
      );
      this.spawnConfetti(
        this.rig.root.position.x,
        this.rig.root.position.y + 1.6,
        this.rig.root.position.z,
        34
      );
      this.spawnSparks(
        this.rig.root.position.x,
        this.rig.root.position.y + 1.1,
        this.rig.root.position.z,
        charProfile.primarySparkHex,
        18
      );
      this.spawnSparks(
        this.rig.root.position.x,
        this.rig.root.position.y + 1.25,
        this.rig.root.position.z,
        charProfile.secondarySparkHex,
        12
      );
    }
  }

  public playSimulation(result: SimResult, options?: { stepMode?: boolean; directFrom?: number }) {
    this.directPlayback = options?.directFrom !== undefined;
    const from = this.directPlayback ? Math.max(0, Math.min(result.events.length, options!.directFrom!)) : 0;
    if (!this.directPlayback || from === 0) this.resetBotToTrackStart();
    this.simFailResetTimer = 0;
    this.simResult = result;
    this.simStepMode = Boolean(options?.stepMode);
    this.simPaused = false;
    this.simStepFinished = false;
    this.simQueue = result.events.map((ev) => ({
      ev,
      duration: ev.action === 'SCAN' ? (this.gentleSpeed ? 0.55 : 0.36) : this.gentleSpeed ? 0.72 : 0.48
    }));
    this.simIndex = from;
    this.simElapsed = 0;
    this.mode = 'SIMULATING';
    this.cb.onSimPauseChange?.(false, false, this.simQueue.length <= 1);

    if (this.simIndex >= this.simQueue.length) {
      this.finishSimulation();
      return;
    }
    this.prepareCurrentSimStep();
  }

  public setSimStepMode(enabled: boolean) {
    this.simStepMode = Boolean(enabled);
  }

  public pauseSimulation() {
    if (this.mode !== 'SIMULATING' || this.simIndex < 0) return;
    this.simPaused = true;
    const isLast = this.simIndex >= this.simQueue.length - 1;
    this.cb.onSimPauseChange?.(true, this.simStepFinished, isLast);
  }

  public resumeSimulation() {
    if (this.mode !== 'SIMULATING' || this.simIndex < 0) return;
    this.simStepMode = false;
    this.simPaused = false;
    if (this.simStepFinished) {
      this.simStepFinished = false;
      this.simIndex++;
      this.simElapsed = 0;
      if (this.simIndex >= this.simQueue.length) {
        this.finishSimulation();
        return;
      }
      this.prepareCurrentSimStep();
    }
    const isLast = this.simIndex >= this.simQueue.length - 1;
    this.cb.onSimPauseChange?.(false, false, isLast);
  }

  public advanceSimulationStep() {
    if (this.mode !== 'SIMULATING' || this.simIndex < 0) return;
    this.simStepMode = true;
    if (!this.simStepFinished && this.simPaused) {
      // Paused mid-animation: smoothly finish the current instruction then auto-pause
      this.simPaused = false;
      const isLast = this.simIndex >= this.simQueue.length - 1;
      this.cb.onSimPauseChange?.(false, false, isLast);
      return;
    }
    if (!this.simStepFinished) {
      // Currently animating: snap current instruction to its landed pose and advance immediately
      const curStep = this.simQueue[this.simIndex];
      if (curStep && curStep.ev.action !== 'SCAN') {
        this.botTrackZ = clampTrackBotZBeforeClosedGate(this.level?.track, this.simToZ, false);
        const landedSurface = sampleTrackSurfaceAtZ(this.level?.track, this.botTrackZ);
        this.botTrackY = curStep.ev.status === 'fall' ? -3.5 : landedSurface.y;
        this.botTrackPitchX = curStep.ev.status === 'fall' ? 0 : landedSurface.pitchX;
      }
    }
    this.simStepFinished = false;
    this.simPaused = false;
    this.simIndex++;
    this.simElapsed = 0;
    if (this.simIndex >= this.simQueue.length) {
      this.finishSimulation();
      return;
    }
    const isLast = this.simIndex >= this.simQueue.length - 1;
    this.cb.onSimPauseChange?.(false, false, isLast);
    this.prepareCurrentSimStep();
  }

  public stopSimulation() {
    this.directPlayback = false;
    this.simQueue = [];
    this.simIndex = -1;
    this.simElapsed = 0;
    this.simResult = null;
    this.simPaused = false;
    this.simStepFinished = false;
    this.simScanMatch = null;
    this.resetBotToTrackStart();
    this.setMood('neutral', 0);
    this.mode = 'CODE_3D';
    this.cb.onSimPauseChange?.(false, false, false);
  }

  private prepareCurrentSimStep() {
    const step = this.simQueue[this.simIndex];
    if (!step) return;
    const ev = step.ev;
    this.simFromZ = getTrackBotStopZ(this.level?.track, ev.fromPos);
    this.simToZ = getTrackBotStopZ(this.level?.track, ev.toPos);
    if(ev.fromPos!==ev.toPos)this.simTravelYaw=ev.toPos<ev.fromPos?Math.PI:0;
    this.simScanMatch = ev.scanMatch ?? null;

    this.cb.onSimProgress(this.simIndex, ev);

    if (typeof ev.tick === 'number') {
      this.syncHazardsToTick(ev.tick, false);
    }

    if (ev.action === 'SCAN') {
      this.setMood('scan', step.duration);
      SFX.sensorScan(Boolean(ev.scanMatch));
    } else if (ev.action === 'WAIT') {
      this.setMood('scan', step.duration);
      const marker=this.surveyMarkers.get(ev.toPos);
      if(marker && ev.status==='ok' && ev.fromPos===ev.toPos && !this.surveyedStations.has(ev.toPos)){
        this.surveyedStations.add(ev.toPos);marker.material.color.setHex(0x34d399);marker.scale.setScalar(1.2);
        this.spawnSparks(0,0.5,this.simToZ,0x67e8f9,12);SFX.sensorScan(true);
      }else SFX.uiTick();
    } else if (ev.action === 'JUMP') {
      this.setMood('neutral', 0);
      this.spawnSparks(0, 0.5, this.simFromZ, this.nextTrailColor(), 14);
      SFX.jump();
    } else if (ev.action === 'BOOST') {
      this.setMood('boost', step.duration);
      this.spawnSparks(0, 0.7, this.simFromZ, this.nextTrailColor(), 20);
      SFX.boost();
    } else {
      this.setMood('neutral', 0);
      if (this.activeLoadout.equippedTrailId !== 'classic_spark') {
        this.spawnSparks(0, 0.25, this.simFromZ, this.nextTrailColor(), 8);
      }
      SFX.step();
    }
    if (ev.status === 'stuck') {
      this.spawnSparks(0, 0.35, this.simToZ, 0xd97706, 18);
    } else if (ev.status === 'fail' && ev.hazardId) {
      this.spawnSparks(0, 0.95, this.simToZ, 0xfb7185, 22);
      this.rig.injectImpact(0.75, 0.45, 0);
      this.cameraJuice.addImpulse(0.9, -0.55, 0.6, 0);
      this.setMood('nervous', 0.9, false);
      SFX.chirpNervous();
    }

    if (ev.newCrystals && ev.newCrystals.length > 0) {
      ev.newCrystals.forEach((tileIdx) => {
        const mesh = this.crystalMeshes.get(tileIdx);
        if (mesh) {
          mesh.visible = false;
          this.spawnSparks(mesh.position.x, mesh.position.y, mesh.position.z, 0x67e8f9, 16);
        }
      });
      SFX.crystal();
    }
  }

  private finishSimulation() {
    const res = this.simResult;
    if (!res) return;
    this.simPaused = false;
    this.simStepFinished = false;
    this.simIndex = -1;
    if (this.directPlayback) {
      this.directPlayback = false;
      this.simResult = null;
      this.simQueue = [];
      this.simFailResetTimer = 0;
      this.setMood(res.status === 'win' ? 'happy' : res.failCode === 'short' ? 'neutral' : 'confused', 0);
      this.cb.onSimPauseChange?.(false, false, false);
      this.cb.onSimComplete(res);
      return;
    }
    this.mode = 'CODE_3D';
    this.cb.onSimPauseChange?.(false, false, false);
    if (res.status === 'win') {
      this.simFailResetTimer = 0;
      this.setMood('happy', 2.4);
      this.companionDrone.triggerCelebrate();
      SFX.chirpHappy();
      if (this.activeLoadout.equippedDroneId) {
        SFX.droneChirp(1, 'celebrate');
      }
    } else if (
      res.failCode === 'empty' ||
      res.failCode === 'empty_container' ||
      res.failCode === 'empty_function' ||
      res.failCode === 'short'
    ) {
      this.setMood('confused', 2.8);
      SFX.chirpConfused();
      if (Math.abs(this.botTrackZ - TRACK_START_Z) > 0.05 || this.botTrackY < -0.1) {
        this.simFailResetTimer = 1.25;
      }
    } else {
      this.setMood('sad', 3.0);
      SFX.chirpGentleRetry();
      if (Math.abs(this.botTrackZ - TRACK_START_Z) > 0.05 || this.botTrackY < -0.1) {
        this.simFailResetTimer = 1.25;
      }
    }
    this.cb.onSimComplete(res);
  }

  private handleResize = () => {
    if (!this.renderer) return;
    this.width = Math.max(320, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (this.mode === 'CODE_3D' && !this.codeCamUserDragged) {
      const framing = computeResponsiveCameraFraming('CODE_3D', this.width, this.height);
      this.codeCamTarget = computeCodeCameraPreset(
        this.codeCamPreset,
        this.getCurrentTrackLength(),
        this.width,
        this.height,
        framing.baseFov
      );
    }
    if (this.renderPipeline) {
      this.renderPipeline.resize(this.width, this.height);
    } else {
      this.renderer.setSize(this.width, this.height);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    this.lookX = THREE.MathUtils.clamp(nx, -1, 1);
    this.lookY = THREE.MathUtils.clamp(-ny, -1, 1);

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger touch pinch-to-zoom in BUILD_3D, PAINT_BOOTH, & CODE_3D
    if (
      this.activePointers.size === 2 &&
      (this.mode === 'BUILD_3D' || this.mode === 'PAINT_BOOTH' || this.mode === 'CODE_3D')
    ) {
      const pts = Array.from(this.activePointers.values());
      const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinchStartDist > 12) {
        const ratio = this.pinchStartDist / Math.max(12, curDist);
        this.pointerDragged = true;
        if (this.mode === 'CODE_3D') {
          this.codeCamUserDragged = true;
          this.codeCamTarget = clampCodeCameraState(
            {
              ...this.codeCamTarget,
              distance: this.codePinchStartDist * ratio
            },
            this.getCurrentTrackLength()
          );
        } else {
          this.workshopAutoSpin = false;
          this.orbitTarget = clampWorkshopOrbit({
            ...this.orbitTarget,
            distance: this.pinchStartOrbitDist * ratio
          });
        }
      }
      return;
    }

    // Touch swipe steering & jump during ACTION_RUN_3D
    if (
      this.pointerDownActive &&
      e.pointerId === this.pointerDownId &&
      this.mode === 'ACTION_RUN_3D' &&
      !this.swipeConsumed
    ) {
      const sdx = e.clientX - this.pointerDownX;
      const sdy = e.clientY - this.pointerDownY;
      if (Math.hypot(sdx, sdy) >= 34) {
        this.swipeConsumed = true;
        this.pointerDragged = true;
        if (Math.abs(sdx) >= Math.abs(sdy)) {
          this.steerActionDash(sdx > 0 ? 1 : -1);
        } else if (sdy < -24) {
          this.jumpActionDash();
        }
      }
      return;
    }

    if (
      this.pointerDownActive &&
      e.pointerId === this.pointerDownId &&
      this.mode === 'CODE_3D'
    ) {
      const dx = e.clientX - this.pointerLastX;
      const dy = e.clientY - this.pointerLastY;
      this.pointerLastX = e.clientX;
      this.pointerLastY = e.clientY;
      const totalDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      if (totalDist >= 6) {
        this.pointerDragged = true;
        this.codeCamUserDragged = true;
      }
      if (this.pointerDragged) {
        const panScale = 0.036 * Math.max(0.75, this.codeCamTarget.distance / 15);
        this.codeCamTarget = clampCodeCameraState(
          {
            ...this.codeCamTarget,
            yaw: this.codeCamTarget.yaw - dx * 0.0072,
            focusZ: this.codeCamTarget.focusZ - dy * panScale
          },
          this.getCurrentTrackLength()
        );
      }
      return;
    }

    if (
      this.pointerDownActive &&
      e.pointerId === this.pointerDownId &&
      this.mode === 'PLANET_ADVENTURE_3D'
    ) {
      const dx = e.clientX - this.pointerLastX;
      this.pointerLastX = e.clientX;
      this.pointerLastY = e.clientY;
      const sdx = e.clientX - this.pointerDownX;
      const sdy = e.clientY - this.pointerDownY;
      if (Math.hypot(sdx, sdy) >= 8) {
        this.pointerDragged = true;
      }
      if (!this.planetSwipeJumpConsumed && sdy < -36 && Math.abs(sdy) > Math.abs(sdx) * 1.25) {
        this.planetSwipeJumpConsumed = true;
        this.jumpPlanetAdventure();
      } else if (this.pointerDragged) {
        this.planetCamYawOffset = THREE.MathUtils.clamp(
          this.planetCamYawOffset - dx * 0.0055,
          -0.58,
          0.58
        );
      }
      return;
    }

    if (
      this.pointerDownActive &&
      e.pointerId === this.pointerDownId &&
      (this.mode === 'BUILD_3D' || this.mode === 'PAINT_BOOTH')
    ) {
      const dx = e.clientX - this.pointerLastX;
      const dy = e.clientY - this.pointerLastY;
      this.pointerLastX = e.clientX;
      this.pointerLastY = e.clientY;
      const totalDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      if (totalDist >= 7) {
        this.pointerDragged = true;
        this.workshopAutoSpin = false;
      }
      if (this.pointerDragged) {
        this.orbitTarget = clampWorkshopOrbit({
          azimuth: this.orbitTarget.azimuth - dx * 0.0085,
          polar: this.orbitTarget.polar - dy * 0.0065,
          distance: this.orbitTarget.distance
        });
      }
    }
  };

  private handleCanvasWheel = (e: WheelEvent) => {
    if (this.mode === 'CODE_3D') {
      e.preventDefault();
      this.codeCamUserDragged = true;
      this.codeCamTarget = clampCodeCameraState(
        {
          ...this.codeCamTarget,
          distance: this.codeCamTarget.distance + e.deltaY * 0.009
        },
        this.getCurrentTrackLength()
      );
      return;
    }
    if (this.mode !== 'BUILD_3D' && this.mode !== 'PAINT_BOOTH') return;
    e.preventDefault();
    this.orbitTarget = clampWorkshopOrbit({
      ...this.orbitTarget,
      distance: this.orbitTarget.distance + e.deltaY * 0.0032
    });
  };

  private resolveTouchZone(obj: THREE.Object3D | null): RobotTouchZone {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData && typeof cur.userData.touchZone === 'string') {
        return cur.userData.touchZone as RobotTouchZone;
      }
      cur = cur.parent;
    }
    return 'body';
  }

  private resolvePaintPart(obj: THREE.Object3D | null): PaintPartKey {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData && typeof cur.userData.paintPart === 'string') {
        return cur.userData.paintPart as PaintPartKey;
      }
      cur = cur.parent;
    }
    return 'chassis';
  }

  private handleCanvasPointerDown = (e: PointerEvent) => {
    if (!this.renderer) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.pinchStartOrbitDist = this.orbitTarget.distance;
      this.codePinchStartDist = this.codeCamTarget.distance;
      this.pointerDragged = true;
      return;
    }
    this.pointerDownLastReset();
    this.pointerDownActive = true;
    this.pointerDownId = e.pointerId;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerLastX = e.clientX;
    this.pointerLastY = e.clientY;
    this.pointerDragged = false;
    this.swipeConsumed = false;
    this.planetSwipeJumpConsumed = false;
  };

  private pointerDownLastReset() {
    this.planetSwipeJumpConsumed = false;
  }

  private handlePointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.pinchStartDist = 0;
    }
    if (!this.pointerDownActive || e.pointerId !== this.pointerDownId) return;
    const wasDragged = this.pointerDragged;
    this.pointerDownActive = false;
    this.pointerDownId = -1;
    this.pointerDragged = false;
    this.swipeConsumed = false;
    this.planetSwipeJumpConsumed = false;

    if (wasDragged || !this.renderer) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.mode === 'CIRCUIT_3D') {
      const hits = this.raycaster.intersectObjects(this.circuitInteractables, false);
      if (hits.length > 0) {
        const { circuitRow, circuitCol } = hits[0].object.userData;
        if (typeof circuitRow === 'number' && typeof circuitCol === 'number') {
          this.cb.onCircuitCellTap(circuitRow, circuitCol);
          return;
        }
      }
    }

    // Only a completed tap (not a drag or movement gesture) pets the equipped companion.
    if (this.companionDrone.root.visible) {
      const hit = this.raycaster.intersectObject(this.companionDrone.root, true).find(({ object }) => {
        let node: THREE.Object3D | null = object;
        while (node) {
          if (!node.visible) return false;
          if (node === this.companionDrone.root) return true;
          node = node.parent;
        }
        return false;
      });
      if (hit) {
        this.companionDrone.triggerHappySpin();
        this.setMood('happy', 1.1);
        this.spawnSparks(hit.point.x, hit.point.y, hit.point.z, this.nextTrailColor(), 16);
        this.cb.onDroneTap?.();
        return;
      }
    }

    if (
      this.mode === 'TITLE' ||
      this.mode === 'BUILD_3D' ||
      this.mode === 'PAINT_BOOTH' ||
      this.mode === 'CODE_3D' ||
      this.mode === 'PLANET_ADVENTURE_3D' ||
      this.mode === 'VICTORY'
    ) {
      const botHits = this.raycaster.intersectObject(this.rig.visual, true);
      if (botHits.length > 0) {
        const hit = botHits[0];
        if (this.mode === 'PAINT_BOOTH') {
          const pickedPart = this.resolvePaintPart(hit.object);
          this.touchTimer = 0.85;
          this.setMood('happy', 1.0);
          this.spawnSparks(hit.point.x, hit.point.y, hit.point.z, 0xe879f9, 14);
          this.cb.onPaintPartPick?.(pickedPart);
          return;
        }
        const zone = this.resolveTouchZone(hit.object);
        const charProfile = getBotCharacterProfile(this.rig.getCharacter());
        this.touchTimer = 1.45;
        this.setMood('happy', 1.45);
        this.spawnSparks(hit.point.x, hit.point.y, hit.point.z, charProfile.primarySparkHex, 14);
        this.spawnSparks(hit.point.x, hit.point.y, hit.point.z, charProfile.secondarySparkHex, 10);
        this.cb.onBotTap(zone);
      }
    }
  };

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const frameMs = now - this.lastTs;
    const rawDt = Math.min(0.25, Math.max(0.001, frameMs / 1000));
    const dt = Math.min(0.05, rawDt);
    this.lastTs = now;
    this.totalTime += rawDt;

    const frameSec = frameMs / 1000;
    const adaptiveBudget = this.qualityMonitor.recordFrame(frameSec, document.visibilityState !== 'hidden');
    if (adaptiveBudget) {
      this.applyQualityBudget(adaptiveBudget);
    }

    this.env.animateEnvironment(this.totalTime,this.pathReducedMotion);
    // Spin windmills, solar horizon ring, ambient dust motes & crystals
    for (let i = 0; i < this.env.windmills.length; i++) {
      this.env.windmills[i].rotation.z += dt * (0.7 + i * 0.15);
    }
    this.env.solarRing.rotation.z = -0.1 + Math.sin(this.totalTime * 0.14) * 0.04;
    this.env.turntableOuterRing.rotation.z -= dt * 0.22;

    const inWorkshopMode =
      this.mode === 'TITLE' || this.mode === 'BUILD_3D' || this.mode === 'PAINT_BOOTH';
    const isActivelyInstalling = Boolean(
      this.installSeq && !this.installSeq.celebrated && this.buildTargetSlot
    );
    this.renderPipeline?.setBloomSuppressed(inWorkshopMode && !isActivelyInstalling);

    const inVillageDaytime =
      this.mode === 'PLANET_ADVENTURE_3D' && Boolean(this.planetMetrics?.supply);
    // Hide twinkling ambient motes inside the workshop and daytime village so kids' eyes stay completely relaxed
    const showMotes =
      this.qualityBudget.ambientMotesVisible && !inWorkshopMode && !inVillageDaytime;
    this.env.ambientMotes.visible = showMotes;
    if (showMotes) {
      for (let i = 0; i < this.env.moteSeeds.length; i++) {
        const m = this.env.moteSeeds[i];
        const bobY = m.y + Math.sin(this.totalTime * m.speed + m.phase) * 0.24;
        const driftX = m.x + Math.cos(this.totalTime * m.speed * 0.5 + m.phase) * 0.18;
        _dummy.position.set(driftX, bobY, m.z);
        _dummy.rotation.set(this.totalTime * 0.4 + m.phase, this.totalTime * 0.6 + m.phase, 0);
        _dummy.scale.setScalar(m.scale);
        _dummy.updateMatrix();
        this.env.ambientMotes.setMatrixAt(i, _dummy.matrix);
      }
      this.env.ambientMotes.instanceMatrix.needsUpdate = true;
    }

    this.crystalMeshes.forEach((m, idx) => {
      if (m.visible) {
        m.rotation.y += dt * 2.2;
        const baseY = typeof m.userData.baseY === 'number' ? m.userData.baseY : 1.0;
        m.position.y = baseY + Math.sin(this.totalTime * 3 + idx) * 0.14;
      }
    });

    // Gate Doors Open Smoothly when solved
    const targetOpen = this.mode === 'ACTION_RUN_3D' || this.mode === 'VICTORY' ? 1.85 : 0;
    this.gateOpenAmt = THREE.MathUtils.damp(this.gateOpenAmt, targetOpen, 7, dt);
    if (this.gateLeftDoor && this.gateRightDoor) {
      this.gateLeftDoor.position.x = -0.975 - this.gateOpenAmt;
      this.gateRightDoor.position.x = 0.975 + this.gateOpenAmt;
    }

    // Chapter 4 Moving Hazards (Timed Laser Barriers & Patrol Drones) smooth damped updates
    if (this.dynamicHazardVisuals.size > 0) {
      if (this.mode === 'CODE_3D') {
        let previewTick = 0;
        if (this.pathHoveredBlockId && this.pathPreviewModel) {
          const hoveredSeg = this.pathPreviewModel.segments.find((seg) =>
            isPreviewItemHighlighted(seg, this.pathHoveredBlockId)
          );
          if (hoveredSeg && typeof hoveredSeg.tick === 'number') {
            previewTick = hoveredSeg.tick;
          }
        }
        if (previewTick !== this.lastHazardTick) {
          this.syncHazardsToTick(previewTick, false);
        }
      }

      this.dynamicHazardVisuals.forEach((vis) => {
        if (vis.kind === 'laser_barrier') {
          const goalScale = vis.targetActive ? 1 : 0;
          vis.beamScale = THREE.MathUtils.damp(vis.beamScale, goalScale, 12, dt);
          vis.beamGroup.visible = vis.beamScale > 0.03;
          vis.beamGroup.scale.set(1, Math.max(0.02, vis.beamScale), Math.max(0.02, vis.beamScale));
          const capHex = vis.targetActive ? 0xfb7185 : 0x34d399;
          const capEmissive = vis.targetActive ? 0xe11d48 : 0x059669;
          for (let i = 0; i < vis.capMats.length; i++) {
            vis.capMats[i].color.setHex(capHex);
            vis.capMats[i].emissive.setHex(capEmissive);
          }
        } else {
          vis.podGroup.position.z = THREE.MathUtils.damp(vis.podGroup.position.z, vis.targetZ, 10, dt);
          vis.podGroup.position.y = 1.18 + Math.sin(this.totalTime * 2.4) * 0.08;
          vis.podGroup.rotation.y = THREE.MathUtils.damp(vis.podGroup.rotation.y, vis.targetYaw, 8, dt);
          vis.rotorGroup.rotation.y += dt * 7.5;
        }
      });
    }

    // Chapter 4 Boss Sentinel Guardian smooth hover & shield petal opening as cores light up
    if (this.bossRig) {
      const allCleared =
        this.bossRig.litCores >= this.bossRig.totalCores || this.mode === 'VICTORY';
      this.bossRig.coreGroup.position.y = Math.sin(this.totalTime * 1.9) * 0.1;
      this.bossRig.visorMat.color.setHex(allCleared ? 0x34d399 : 0xfb7185);
      this.bossRig.visorMat.emissive.setHex(allCleared ? 0x10b981 : 0xe11d48);
      for (let i = 0; i < this.bossRig.petals.length; i++) {
        const petal = this.bossRig.petals[i];
        const opened = i < this.bossRig.litCores || this.mode === 'VICTORY';
        const targetZ = opened ? 1.55 : 1.08;
        const targetTilt = opened ? -0.62 : 0;
        petal.position.z = THREE.MathUtils.damp(petal.position.z, targetZ, 7, dt);
        petal.rotation.x = THREE.MathUtils.damp(petal.rotation.x, targetTilt, 7, dt);
      }
    }

    // 2-Phase Mechanic Installation Work -> Joyful Celebration Sequence
    if (this.installSeq) {
      this.installSeq.elapsed = (now - this.installSeq.startMs) / 1000;
      const wPos = this.rig.getSlotWorldPosition(this.installSeq.slot[0], this.installSeq.slot[1], _weldEnd);

      if (this.installSeq.elapsed < 0.9) {
        // Phase 1: Mechanic welding waves
        if (this.installSeq.sparkStage === 1 && this.installSeq.elapsed >= 0.3) {
          this.installSeq.sparkStage = 2;
          this.spawnSparks(wPos.x, wPos.y, wPos.z, 0xfde047, 16);
          SFX.weldSparks();
        } else if (this.installSeq.sparkStage === 2 && this.installSeq.elapsed >= 0.6) {
          this.installSeq.sparkStage = 3;
          this.spawnSparks(wPos.x, wPos.y, wPos.z, 0x38bdf8, 18);
          this.spawnSparks(wPos.x, wPos.y, wPos.z, 0xfde047, 12);
        }
      } else if (!this.installSeq.celebrated) {
        // Phase 2: Transition to big joyful celebration dance!
        this.installSeq.celebrated = true;
        this.buildTimer = 0;
        this.buildTargetSlot = null;
        this.celebrateTimer = 1.8;
        this.setMood('happy', 1.95);
        this.spawnConfetti(0, 1.65, 0, 38);
        SFX.installComplete();
        this.cb.onInstallPhaseChange?.('celebrating');
        this.cb.onInstallCelebrate?.(this.installSeq.part);
      } else if (this.installSeq.elapsed >= 2.7) {
        this.installSeq = null;
        this.cb.onInstallPhaseChange?.('idle');
      }
    }

    // Turntable glow & tactile lab props animation (steady & glare-free; active shimmer ONLY during equipment install)
    const ringMat = this.env.turntableRing.material as THREE.MeshStandardMaterial;
    if (this.buildTimer > 0) {
      this.env.turntableRing.rotation.z += dt * 1.4;
      ringMat.color.setHex(0xfbbf24);
      ringMat.emissive.setHex(0xf59e0b);
      ringMat.emissiveIntensity = 0.68;
    } else if (this.celebrateTimer > 0) {
      this.env.turntableRing.rotation.z += dt * 1.2;
      ringMat.color.setHex(0x34d399);
      ringMat.emissive.setHex(0x10b981);
      ringMat.emissiveIntensity = 0.6;
    } else if (this.mode === 'PAINT_BOOTH') {
      this.env.turntableRing.rotation.z += dt * 0.5;
      ringMat.color.setHex(0xe879f9);
      ringMat.emissive.setHex(0xc026d3);
      ringMat.emissiveIntensity = 0.52;
    } else {
      this.env.turntableRing.rotation.z += dt * 0.28;
      ringMat.color.setHex(0x38bdf8);
      ringMat.emissive.setHex(0x0ea5e9);
      ringMat.emissiveIntensity = 0.42;
    }

    const gearMult = this.buildTimer > 0 ? 3.2 : this.celebrateTimer > 0 ? 1.8 : 0.7;
    this.env.gearLarge.rotation.z += dt * 0.8 * gearMult;
    this.env.gearSmall.rotation.z -= dt * 1.2 * gearMult;

    // Helper Drone: swoops in to weld ONLY during Phase 1 of equipment installation, calm hover otherwise
    const installing = isActivelyInstalling;
    if (installing && this.buildTargetSlot) {
      const wPos = this.rig.getSlotWorldPosition(this.buildTargetSlot[0], this.buildTargetSlot[1], _weldEnd);
      _droneGoal.set(
        wPos.x + (wPos.x >= 0 ? 0.92 : -0.92) + Math.cos(this.totalTime * 5) * 0.1,
        Math.max(1.2, wPos.y + 0.58 + Math.sin(this.totalTime * 6) * 0.06),
        wPos.z + (wPos.z >= 0 ? 0.85 : -0.85)
      );
      this.env.helperDrone.position.x = THREE.MathUtils.damp(this.env.helperDrone.position.x, _droneGoal.x, 9, dt);
      this.env.helperDrone.position.y = THREE.MathUtils.damp(this.env.helperDrone.position.y, _droneGoal.y, 9, dt);
      this.env.helperDrone.position.z = THREE.MathUtils.damp(this.env.helperDrone.position.z, _droneGoal.z, 9, dt);
      this.env.helperDrone.lookAt(wPos);
      this.env.droneRotor.rotation.y += dt * 20;

      this.env.droneWeldBeam.visible = true;
      _weldStart.copy(this.env.helperDrone.position);
      _weldDiff.subVectors(_weldEnd, _weldStart);
      const len = _weldDiff.length();
      if (len > 0.05) {
        _beamMid.addVectors(_weldStart, _weldEnd).multiplyScalar(0.5);
        _weldDiff.normalize();
        _quat.setFromUnitVectors(_beamUp, _weldDiff);
        this.env.droneWeldBeam.position.copy(_beamMid);
        this.env.droneWeldBeam.quaternion.copy(_quat);
        const gentleShimmer = 0.92 + Math.sin(this.totalTime * 10) * 0.08;
        this.env.droneWeldBeam.scale.set(gentleShimmer, len, gentleShimmer);
        (this.env.droneWeldBeam.material as THREE.MeshBasicMaterial).color.setHex(0x7dd3fc);
      }
    } else {
      this.env.droneWeldBeam.visible = false;
      const cheerY =
        this.celebrateTimer > 0
          ? 2.48 + Math.abs(Math.sin(this.totalTime * 6)) * 0.2
          : 2.25 + Math.sin(this.totalTime * 1.4) * 0.08;
      this.env.helperDrone.position.x = THREE.MathUtils.damp(this.env.helperDrone.position.x, -1.95, 5.5, dt);
      this.env.helperDrone.position.y = THREE.MathUtils.damp(this.env.helperDrone.position.y, cheerY, 6, dt);
      this.env.helperDrone.position.z = THREE.MathUtils.damp(this.env.helperDrone.position.z, -0.25, 5.5, dt);
      this.env.helperDrone.rotation.x = THREE.MathUtils.damp(this.env.helperDrone.rotation.x, 0, 6, dt);
      this.env.helperDrone.rotation.z = THREE.MathUtils.damp(this.env.helperDrone.rotation.z, 0, 6, dt);
      this.env.helperDrone.rotation.y = THREE.MathUtils.damp(
        this.env.helperDrone.rotation.y,
        this.celebrateTimer > 0 ? this.env.helperDrone.rotation.y + dt * 4 : 0.45 + this.lookX * 0.35,
        5,
        dt
      );
      this.env.droneRotor.rotation.y += dt * (this.celebrateTimer > 0 ? 10 : 3.5);
    }
    for (let i = 0; i < this.env.conduitOrbs.length; i++) {
      const orb = this.env.conduitOrbs[i];
      const baseOffset = (orb.userData.phaseOffset as number) || 0;
      if (this.buildTimer > 0) {
        const phase = (((this.totalTime * 0.55 + baseOffset) % 1) + 1) % 1;
        orb.position.z = THREE.MathUtils.lerp(-1.95, -4.15, phase);
        orb.scale.setScalar(0.75 + Math.sin(phase * Math.PI) * 0.25);
      } else {
        orb.position.z = THREE.MathUtils.lerp(-2.15, -3.95, baseOffset);
        orb.scale.setScalar(0.65);
      }
    }

    // Playable 3D Holographic Ghost Preview Update
    if (this.ghostPlan) {
      this.ghostElapsed += rawDt;
      if (this.ghostElapsed >= this.ghostDuration) {
        this.clearGhostPreview();
      } else if (this.ghostPlan.kind === 'build') {
        this.ghostGroup.visible = true;
        this.ghostBotGroup.visible = false;
        this.ghostPartOrb.visible = true;
        this.ghostCircuitRing.visible = false;
        const [tr, tc] = this.ghostPlan.targetSlot;
        const off = CHASSIS_SLOT_OFFSETS[`${tr},${tc}`] || [0, 0.9, 0];
        _ghostPos.set(off[0], off[1], off[2]);
        this.rig.visual.localToWorld(_ghostPos);
        const startX = -1.65;
        const startY = 1.25;
        const startZ = 1.25;
        const cycle = (this.ghostElapsed / 1.4) % 1;
        const arc = Math.sin(cycle * Math.PI) * 0.75;
        this.ghostPartOrb.position.set(
          THREE.MathUtils.lerp(startX, _ghostPos.x, cycle),
          THREE.MathUtils.lerp(startY, _ghostPos.y, cycle) + arc,
          THREE.MathUtils.lerp(startZ, _ghostPos.z, cycle)
        );
        this.ghostPartOrb.rotation.y += dt * 4;
        for (let i = 0; i < this.ghostArcDots.length; i++) {
          const dot = this.ghostArcDots[i];
          const f = (i + 1) / (this.ghostArcDots.length + 1);
          dot.visible = true;
          dot.position.set(
            THREE.MathUtils.lerp(startX, _ghostPos.x, f),
            THREE.MathUtils.lerp(startY, _ghostPos.y, f) + Math.sin(f * Math.PI) * 0.75,
            THREE.MathUtils.lerp(startZ, _ghostPos.z, f)
          );
          dot.scale.setScalar(0.75 + Math.sin(this.totalTime * 6 - i) * 0.25);
        }
      } else if (this.ghostPlan.kind === 'code') {
        this.ghostGroup.visible = true;
        this.ghostBotGroup.visible = true;
        this.ghostPartOrb.visible = false;
        this.ghostCircuitRing.visible = false;
        const evs = this.ghostPlan.simResult.events.filter((ev) => ev.action !== 'SCAN');
        const stepCount = Math.max(1, evs.length);
        const progress = Math.min(0.999, this.ghostElapsed / this.ghostDuration);
        const rawIdx = progress * stepCount;
        const idx = Math.min(evs.length - 1, Math.floor(rawIdx));
        const localT = rawIdx - idx;
        const ev = evs[idx];
        if (ev) {
          if (typeof ev.tick === 'number' && ev.tick !== this.lastHazardTick) {
            this.syncHazardsToTick(ev.tick, false);
          }
          const fZ = getTrackBotStopZ(this.level?.track, ev.fromPos);
          const tZ = getTrackBotStopZ(this.level?.track, ev.toPos);
          const gz = clampTrackBotZBeforeClosedGate(
            this.level?.track,
            THREE.MathUtils.lerp(fZ, tZ, localT),
            false
          );
          const gSurf = sampleTrackSurfaceAtZ(this.level?.track, gz);
          const fSurf = sampleTrackSurfaceAtZ(this.level?.track, fZ);
          const tSurf = sampleTrackSurfaceAtZ(this.level?.track, tZ);
          const baseLerpY = THREE.MathUtils.lerp(fSurf.y, tSurf.y, localT);
          const gy =
            ev.action === 'WAIT'
              ? gSurf.y + Math.sin(localT * Math.PI) * 0.22
              : ev.action === 'JUMP'
                ? Math.max(gSurf.y, baseLerpY + Math.sin(localT * Math.PI) * 1.9)
                : ev.action === 'BOOST'
                  ? Math.max(gSurf.y + 0.04, baseLerpY + Math.sin(localT * Math.PI) * 0.95)
                  : gSurf.y;
          this.ghostBotGroup.position.set(0, gy, gz);
          this.ghostBotGroup.rotation.x = gy <= gSurf.y + 0.12 ? gSurf.pitchX : 0;
          this.ghostBotGroup.rotation.y = 0;
          this.ghostBotGroup.scale.setScalar(1.02 + Math.sin(this.totalTime * 8) * 0.03);
          for (let i = 0; i < this.ghostArcDots.length; i++) {
            const dot = this.ghostArcDots[i];
            const f = (i + 1) / (this.ghostArcDots.length + 1);
            const dzDot = THREE.MathUtils.lerp(fZ, tZ, f);
            const dotSurf = sampleTrackSurfaceAtZ(this.level?.track, dzDot);
            dot.visible = true;
            _arcPos.set(
              0,
              Math.max(
                dotSurf.y + 0.25,
                ev.action === 'JUMP'
                  ? Math.sin(f * Math.PI) * 1.9
                  : ev.action === 'BOOST'
                    ? Math.sin(f * Math.PI) * 0.95
                    : dotSurf.y + 0.35
              ),
              dzDot
            );
            dot.position.copy(_arcPos);
            dot.scale.setScalar(0.85);
          }
        }
      } else if (this.ghostPlan.kind === 'circuit') {
        this.ghostGroup.visible = false;
        this.ghostCircuitRing.visible = true;
        const cellSize = 3.6 / 5;
        this.ghostCircuitRing.position.set(
          (this.ghostPlan.cell.c - 2) * cellSize,
          (2 - this.ghostPlan.cell.r) * cellSize,
          0.25
        );
        const pulse = 1 + Math.sin(this.totalTime * 7) * 0.16;
        this.ghostCircuitRing.scale.setScalar(pulse);
        this.ghostCircuitRing.rotation.z += dt * 2.5;
      }
    } else {
      this.ghostGroup.visible = false;
      this.ghostCircuitRing.visible = false;
    }

    // Live 3D Holographic Path Preview (CODE_3D only, hides automatically during playback or Ghost Demo)
    const showLivePath =
      this.mode === 'CODE_3D' &&
      this.pathPreviewEnabled &&
      !this.ghostPlan &&
      Boolean(this.pathPreviewModel && this.pathPreviewModel.segments.length > 0);
    this.pathPreviewGroup.visible = showLivePath;
    if (showLivePath && this.pathPreviewModel) {
      const hoveredId = this.pathHoveredBlockId;
      const hasHover = Boolean(hoveredId);

      for (let i = 0; i < this.pathSegmentVisuals.length; i++) {
        const item = this.pathSegmentVisuals[i];
        const highlighted = isPreviewItemHighlighted(item.segment, hoveredId);
        const opacityMult = !hasHover ? 1 : highlighted ? 1.32 : 0.22;
        const targetScaleY = !hasHover ? 1 : highlighted ? 1.05 : 0.96;
        item.group.scale.y = THREE.MathUtils.damp(item.group.scale.y, targetScaleY, 14, dt);
        for (let j = 0; j < item.materials.length; j++) {
          const goalOp = Math.min(1, item.baseOpacities[j] * opacityMult);
          item.materials[j].opacity = THREE.MathUtils.damp(item.materials[j].opacity, goalOp, 14, dt);
        }
      }

      for (let i = 0; i < this.pathScanVisuals.length; i++) {
        const scanVis = this.pathScanVisuals[i];
        const highlighted = isPreviewItemHighlighted(scanVis, hoveredId);
        const opacityMult = !hasHover ? 1 : highlighted ? 1.25 : 0.25;
        const goalOp = Math.min(1, scanVis.baseOpacity * opacityMult);
        scanVis.material.opacity = THREE.MathUtils.damp(scanVis.material.opacity, goalOp, 14, dt);
        const targetScale = highlighted ? 1.35 : 1;
        const nextScale = THREE.MathUtils.damp(scanVis.mesh.scale.x, targetScale, 14, dt);
        scanVis.mesh.scale.setScalar(nextScale);
        if (!this.pathReducedMotion) {
          scanVis.mesh.rotation.y += dt * 1.4;
          scanVis.mesh.position.y = scanVis.baseY + Math.sin(this.totalTime * 2.8 + i) * 0.07;
        }
      }

      if (this.pathEndpointBeacon && !this.pathReducedMotion) {
        this.pathEndpointBeacon.rotation.y += dt * 0.85;
        if (this.pathEndpointHazardGlyph) {
          this.pathEndpointHazardGlyph.rotation.y += dt * 2.2;
          this.pathEndpointHazardGlyph.position.y = 0.74 + Math.sin(this.totalTime * 3.8) * 0.08;
        }
      }

      const segs = this.pathPreviewModel.segments;
      const segCount = segs.length;
      if (this.pathPulseDots.length > 0 && segCount > 0) {
        for (let i = 0; i < this.pathPulseDots.length; i++) {
          const dot = this.pathPulseDots[i];
          const normProgress = (this.totalTime * 0.38 + dot.phaseOffset) % 1;
          const scaled = normProgress * segCount;
          const segIdx = Math.min(segCount - 1, Math.floor(scaled));
          const localT = scaled - segIdx;
          const seg = segs[segIdx];
          samplePathSegmentPointInto(this.level?.track, seg, localT, _arcPos);
          dot.mesh.position.copy(_arcPos);
          const dotGoalOp =
            !hasHover || isPreviewItemHighlighted(seg, hoveredId) ? 0.92 : 0.2;
          dot.material.opacity = THREE.MathUtils.damp(dot.material.opacity, dotGoalOp, 14, dt);
        }
      }
    }

    // Mood / Build / Celebration / Touch timers
    if (this.buildTimer > 0) {
      this.buildTimer = Math.max(0, this.buildTimer - dt);
      if (this.buildTimer === 0) this.buildTargetSlot = null;
    }
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
    }
    if (this.touchTimer > 0) {
      this.touchTimer = Math.max(0, this.touchTimer - dt);
    }
    if (this.codeFeedbackTimer > 0) {
      this.codeFeedbackTimer = Math.max(0, this.codeFeedbackTimer - dt);
      if (this.codeFeedbackTimer === 0) {
        this.codeFeedbackTier = null;
      }
    }
    if (this.moodTimer > 0) {
      this.moodTimer = Math.max(0, this.moodTimer - dt);
      if (this.moodTimer === 0 && this.mode !== 'SIMULATING') {
        this.botMood = 'neutral';
      }
    }
    if (this.simFailResetTimer > 0) {
      this.simFailResetTimer = Math.max(0, this.simFailResetTimer - dt);
      if (this.simFailResetTimer === 0 && this.mode === 'CODE_3D') {
        this.resetBotToTrackStart();
      }
    }

    // Update Simulation Playback
    let isMoving = false;
    let isAirborne = false;
    let speed = 0;
    let tiltPitch = 0;

    if (this.mode === 'SIMULATING' && this.simIndex >= 0) {
      const step = this.simQueue[this.simIndex];
      if (step) {
        if (!this.simPaused) {
          this.simElapsed += rawDt;
        }
        const t = Math.min(1, this.simElapsed / step.duration);
        const eased = 1 - Math.pow(1 - t, 2.2);

        if (step.ev.action === 'WAIT') {
          isMoving = false;
          speed = 0;
          const waitSurf = sampleTrackSurfaceAtZ(this.level?.track, this.simFromZ);
          this.botTrackZ = this.simFromZ;
          this.botTrackY = waitSurf.y + Math.sin(t * Math.PI) * 0.14;
          tiltPitch = 0;
        } else if (step.ev.action !== 'SCAN') {
          isMoving = !this.simPaused;
          speed = this.simPaused ? 0 : step.ev.action === 'BOOST' ? 14 : 7;
          this.botTrackZ = clampTrackBotZBeforeClosedGate(
            this.level?.track,
            THREE.MathUtils.lerp(this.simFromZ, this.simToZ, eased),
            false
          );
          const fromSurf = sampleTrackSurfaceAtZ(this.level?.track, this.simFromZ);
          const toSurf = sampleTrackSurfaceAtZ(this.level?.track, this.simToZ);
          const curSurf = sampleTrackSurfaceAtZ(this.level?.track, this.botTrackZ);
          const baseTrackY = THREE.MathUtils.lerp(fromSurf.y, toSurf.y, eased);
          if (step.ev.action === 'JUMP') {
            isAirborne = t > 0.04 && t < 0.96;
            this.botTrackY = Math.max(curSurf.y, baseTrackY + Math.sin(t * Math.PI) * 1.85);
            tiltPitch = (0.5 - t) * 0.45;
          } else if (step.ev.action === 'BOOST') {
            isAirborne = t > 0.15 && t < 0.85;
            this.botTrackY = Math.max(curSurf.y + 0.04, baseTrackY + Math.sin(t * Math.PI) * 0.95);
            tiltPitch = t < 0.96 ? -0.18 : 0;
          } else if (step.ev.status === 'fall') {
            this.botTrackY = -t * t * 3.5;
            tiltPitch = 0.5 * t;
          } else {
            this.botTrackY = curSurf.y;
          }
        }

        if (t >= 1 && !this.simPaused) {
          if (this.simStepMode) {
            this.simPaused = true;
            this.simStepFinished = true;
            const isLast = this.simIndex >= this.simQueue.length - 1;
            this.cb.onSimPauseChange?.(true, true, isLast);
          } else {
            this.simIndex++;
            this.simElapsed = 0;
            if (this.simIndex >= this.simQueue.length) {
              this.finishSimulation();
            } else {
              this.prepareCurrentSimStep();
            }
          }
        }
      }
    } else if (this.mode === 'ACTION_RUN_3D' && this.runnerMetrics) {
      const m = this.runnerMetrics;
      if (!m.finished) {
        isMoving = true;
        const boostMult = m.turboTimer > 0 ? 1.45 : 1;
        speed = this.runnerSpeed * boostMult;
        this.botTrackZ -= speed * rawDt;
        m.distance += speed * rawDt;
        if (m.turboTimer > 0) m.turboTimer = Math.max(0, m.turboTimer - rawDt);
        if (m.magnetTimer > 0) m.magnetTimer = Math.max(0, m.magnetTimer - rawDt);

        // Gravity & Jump (with short jump input buffering on touchdown)
        if (this.runnerJumpBufferTimer > 0) {
          this.runnerJumpBufferTimer = Math.max(0, this.runnerJumpBufferTimer - rawDt);
        }
        if (this.runnerJumpY > 0 || this.runnerJumpVy !== 0) {
          this.runnerJumpY += this.runnerJumpVy * dt;
          this.runnerJumpVy -= 28 * dt;
          if (this.runnerJumpY <= 0) {
            this.runnerJumpY = 0;
            this.runnerJumpVy = 0;
            this.rig.injectImpact(0.75, 0.25, 0);
            this.cameraJuice.addImpulse(0, -0.75, 0, 0);
            this.vfx.emitShockwaveRing(
              this.runnerBotX,
              0.04,
              this.botTrackZ,
              0x38bdf8,
              0.38,
              1.7,
              0.32
            );
            if (this.runnerJumpBufferTimer > 0) {
              this.jumpActionDash();
            }
          }
        }
        isAirborne = this.runnerJumpY > 0.15;

        // Smooth surface & lane placement
        let goalX = 0;
        let goalY = this.runnerJumpY;
        let goalRoll = 0;
        if (m.surface === 'floor') {
          goalX = LANE_X[m.lane] ?? 0;
          goalY = this.runnerJumpY;
          goalRoll = 0;
        } else if (m.surface === 'leftWall') {
          goalX = -WALL_X + 0.52 + this.runnerJumpY * 0.6;
          goalY = WALL_Y[m.lane] ?? 1.5;
          goalRoll = -Math.PI / 2;
        } else {
          goalX = WALL_X - 0.52 - this.runnerJumpY * 0.6;
          goalY = WALL_Y[m.lane] ?? 1.5;
          goalRoll = Math.PI / 2;
        }
        this.runnerBotX = THREE.MathUtils.damp(this.runnerBotX, goalX, 14, dt);
        this.runnerBotY = THREE.MathUtils.damp(this.runnerBotY, goalY, 14, dt);
        this.runnerBotRoll = THREE.MathUtils.damp(this.runnerBotRoll, goalRoll, 14, dt);
        this.botTrackY = this.runnerBotY;

        // Emit continuous high-speed trailing particles behind wheels, thrusters & booster
        const info = computeChassisInfo(this.chassis);
        const safeDt = Math.max(0.004, dt);
        const botVx = (this.runnerBotX - this.prevRunnerBotX) / safeDt;
        const botVy = (this.runnerBotY - this.prevRunnerBotY) / safeDt;
        this.prevRunnerBotX = this.runnerBotX;
        this.prevRunnerBotY = this.runnerBotY;

        this.vfx.updateActionRunnerTrails(
          dt,
          {
            speed,
            surface: m.surface,
            isAirborne,
            turboActive: m.turboTimer > 0,
            hasThrusters: info.hasThrusters,
            hasBooster: info.hasBooster,
            hasMagnet: info.hasMagnet,
            botX: this.runnerBotX,
            botY: this.runnerBotY,
            botZ: this.botTrackZ,
            botVx,
            botVy,
            botRoll: this.runnerBotRoll
          },
          this.qualityBudget
        );

        // Recycle runner tunnel segments ahead of robot
        const segHalf = 16;
        for (const seg of this.runnerSegments) {
          if (seg.position.z > this.botTrackZ + segHalf * 1.5) {
            seg.position.z -= this.runnerSegments.length * segHalf;
          }
        }

        // Collisions & Magnet Pull on Runner Entities
        const pullRadius = m.magnetTimer > 0 || info.hasMagnet ? 4.4 : 1.55;
        for (const ent of this.runnerEntities) {
          if (ent.kind === 'bolt') ent.group.rotation.y += dt * 3.5;

          const dx = this.runnerBotX - ent.group.position.x;
          const dy = this.runnerBotY + 0.7 - ent.group.position.y;
          const dz = this.botTrackZ - ent.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

          if (ent.kind === 'bolt' && dist < pullRadius) {
            ent.group.position.x = THREE.MathUtils.damp(ent.group.position.x, this.runnerBotX, 14, dt);
            ent.group.position.y = THREE.MathUtils.damp(ent.group.position.y, this.runnerBotY + 0.7, 14, dt);
            ent.z = THREE.MathUtils.damp(ent.z, this.botTrackZ, 14, dt);
            ent.group.position.z = ent.z;
            if (dist < 1.25) {
              const { cubesEarned } = applyBoltCollection(m, 1);
              this.spawnSparks(this.runnerBotX, this.runnerBotY + 0.8, this.botTrackZ, 0xfbbf24, 8);
              if (cubesEarned > 0) {
                SFX.compactCrunch();
                this.setMood('happy', 0.9);
              } else {
                SFX.crystal();
              }
              this.respawnEntity(ent, this.botTrackZ - 48 - Math.random() * 44);
              continue;
            }
          } else if (ent.kind === 'barrier' && Math.abs(dz) < 0.95 && Math.abs(dx) < 1.0 && this.runnerBotY < 0.85) {
            if (m.shieldActive || m.turboTimer > 0) {
              m.shieldActive = false;
              this.spawnSparks(ent.group.position.x, 0.8, ent.z, 0x38bdf8, 16);
              this.vfx.emitShockwaveRing(ent.group.position.x, 0.5, ent.z, 0x38bdf8, 0.45, 2.3, 0.38);
              this.rig.injectImpact(0.55, -0.35, 0);
              this.cameraJuice.addImpulse(1.1, 0.7, 0.9, 1.2);
              SFX.compactCrunch();
              this.respawnEntity(ent, this.botTrackZ - 55 - Math.random() * 40);
              continue;
            } else if (!this.runnerEndless) {
              // Gentle kid-friendly bounce slowdown rather than harsh instant death
              this.runnerJumpVy = 5.5;
              this.rig.injectImpact(0.85, 0.5, 0);
              this.cameraJuice.addImpulse(1.2, -0.9, 0.6, 0);
              this.setMood('sad', 0.9);
              SFX.chirpSad();
              this.respawnEntity(ent, this.botTrackZ - 55 - Math.random() * 40);
              continue;
            } else {
              m.finished = true;
              m.crashed = true;
              this.rig.injectImpact(1.05, 0.6, 0);
              this.cameraJuice.addImpulse(1.6, -1.1, 1.2, 0);
              this.setMood('sad', 2.0);
              SFX.chirpSad();
              this.cb.onActionFinish({ ...m });
            }
          } else if (
            ent.kind === 'oil' &&
            m.surface === 'floor' &&
            Math.abs(dz) < 0.85 &&
            Math.abs(dx) < 0.95 &&
            this.runnerBotY < 0.35
          ) {
            if (!info.hasTreads && m.turboTimer <= 0 && !m.shieldActive) {
              const wobbleDir = dx >= 0 ? 1 : -1;
              this.rig.injectImpact(0.38, 0.14, wobbleDir * 0.42);
              this.cameraJuice.addImpulse(wobbleDir * 0.45, -0.25, 0, 0);
              this.spawnSparks(ent.group.position.x, 0.18, ent.z, 0x38bdf8, 8);
              SFX.jump();
            }
            this.respawnEntity(ent, this.botTrackZ - 54 - Math.random() * 40);
            continue;
          }

          if (ent.z > this.botTrackZ + 12) {
            this.respawnEntity(ent, this.botTrackZ - 52 - Math.random() * 48);
          }
        }

        if (!this.runnerEndless && m.targetDistance > 0 && m.distance >= m.targetDistance && !m.finished) {
          m.finished = true;
          this.setMood('happy', 3.0);
          SFX.laserSolved();
          this.cb.onActionFinish({ ...m });
        }

        this.runnerMetricTimer += dt;
        if (this.runnerMetricTimer >= 0.08) {
          this.runnerMetricTimer = 0;
          this.cb.onActionMetrics({ ...m });
        }
      }
    } else if (
      this.mode === 'PLANET_ADVENTURE_3D' &&
      this.planetMetrics &&
      (this.planetMetrics.current ? this.currentScene : this.planetMetrics.aqua ? this.aquaScene : this.planetMetrics.tide ? this.tideScene : this.planetMetrics.supply ? this.supplyScene : this.planetMetrics.rescuePhase ? this.rescueScene : this.planetWorld)
    ) {
      const m = this.planetMetrics;
      const isVillage = Boolean(m.supply);
      const isTide = Boolean(m.tide);
      const isAqua=Boolean(m.aqua);
      const isCurrent=Boolean(m.current);
      const isRescue=Boolean(m.rescuePhase);
      const pw = isVillage || isTide || isAqua || isCurrent || isRescue ? null : this.planetWorld;
      const caps = m.capabilities;

      if (m.status === 'playing') {
        m.elapsedSeconds += rawDt;
        if (m.boostCooldown > 0) m.boostCooldown = Math.max(0, m.boostCooldown - rawDt);
        if (m.boostActiveTimer > 0) m.boostActiveTimer = Math.max(0, m.boostActiveTimer - rawDt);
        if (m.laserCooldown > 0) m.laserCooldown = Math.max(0, m.laserCooldown - rawDt);

        if (this.planetLaserFlashTimer > 0) {
          this.planetLaserFlashTimer = Math.max(0, this.planetLaserFlashTimer - dt);
          if (this.planetLaserFlashTimer <= 0 && pw) {
            pw.laserBeamMesh.visible = false;
          }
        }

        // Ground & Bog Detection (Level 18 Village uses flat sunlit terrain with zero spore bogs)
        const groundHere = isRescue ? getRescueGroundY(this.planetBotX,this.planetBotZ) : isTide || isAqua || isCurrent ? 0 : isVillage
          ? getVillageGroundY(this.planetBotX, this.planetBotZ)
          : getPlanetGroundY(this.planetBotX, this.planetBotZ);
        const airborne = this.planetBotY > groundHere + 0.14;
        const wasGrounded = this.planetBotY <= groundHere + 0.1 && this.planetBotVy <= 0.05;
        const steppedJumpTimers = stepPlanetJumpTimers(
          {
            grounded: wasGrounded,
            coyoteTimer: this.planetCoyoteTimer,
            jumpBufferTimer: this.planetJumpBufferTimer,
            jumpsUsed: this.planetJumpsUsed
          },
          wasGrounded,
          this.planetBotVy,
          dt
        );
        this.planetCoyoteTimer = steppedJumpTimers.coyoteTimer;
        this.planetJumpBufferTimer = steppedJumpTimers.jumpBufferTimer;
        this.planetJumpsUsed = steppedJumpTimers.jumpsUsed;

        const bogCheck = isVillage || isTide || isAqua || isCurrent || isRescue
          ? { inBog: false, bogId: null }
          : isPointInPlanetBog(this.planetBotX, this.planetBotZ);
        m.inBog = bogCheck.inBog;

        // Horizontal Movement Vector (camera looks north along -Z)
        let moveX = this.planetMoveStrafe;
        let moveZ = -this.planetMoveForward;
        const moveMag = Math.hypot(moveX, moveZ);
        const canSteer = !m.aqua || m.aqua.active;
        if (moveMag > 0.01 && canSteer) {
          moveX /= Math.max(1, moveMag);
          moveZ /= Math.max(1, moveMag);
        } else {
          moveX = 0;
          moveZ = 0;
        }
        const baseSpeed =
          (this.gentleSpeed ? 7.2 : 9.2) *
          (caps.hasWheels ? 1.08 : 1.0) +
          (m.boostActiveTimer > 0 ? 6.2 : 0);
        const bogMult = getPlanetBogSpeedMultiplier(caps, bogCheck.inBog, airborne);
        const targetSpeed = m.current ? (this.gentleSpeed?4.8:6.2)*currentSpeed(this.planetBotZ,moveZ,m.elapsedSeconds) : m.aqua ? aquaPropulsionSpeed(this.planetBotZ,moveX,this.gentleSpeed,m.boostActiveTimer) : baseSpeed * bogMult;
        const smoothedVel = stepSmoothHorizontalVelocity(
          this.planetVelX,
          this.planetVelZ,
          moveX * targetSpeed,
          moveZ * targetSpeed,
          dt
        );
        this.planetVelX = smoothedVel.vx;
        this.planetVelZ = smoothedVel.vz;
        const velMag = Math.hypot(this.planetVelX, this.planetVelZ);

        if (velMag > 0.02 && canSteer) {
          moveX = this.planetVelX / velMag;
          moveZ = this.planetVelZ / velMag;
          speed = velMag;
          const stepX = moveX * speed * dt;
          const stepZ = moveZ * speed * dt;

          const previous={x:this.planetBotX,z:this.planetBotZ};
          const canStepTo = (tx: number, tz: number): boolean => {
            if(m.current){
              if(Math.abs(tx)<1.68&&tz<-31.35)return false;
              return currentMove(m.current,previous,{x:tx,z:tz},m.elapsedSeconds)!==null;
            }
            if (isAqua) return !aquaBlocked(tx,tz);
            if (isTide) return true;
            if (isRescue) return !isPointBlockedInRescue(tx,tz,0.62);
            if (isVillage) {
              return !isPointBlockedInVillage(tx, tz, 0.62);
            }
            return true;
          };

          const candFull = clampPlanetPosition(this.planetBotX + stepX, this.planetBotZ + stepZ, pw ? 0.62 : 0);
          if (isVillage) {
            const moved = resolveVillageMove(
              this.planetBotX,
              this.planetBotZ,
              candFull.x,
              candFull.z,
              0.62
            );
            this.planetBotX = moved.x;
            this.planetBotZ = moved.z;
          } else if (isRescue) {
            const moved = resolveRescueMove(
              this.planetBotX,
              this.planetBotZ,
              candFull.x,
              candFull.z,
              this.planetBotY,
              0.62
            );
            this.planetBotX = moved.x;
            this.planetBotZ = moved.z;
          } else if (isTide) {
            const moved = resolveTideMove(this.planetBotX, this.planetBotZ, candFull.x, candFull.z, 0.62);
            this.planetBotX = moved.x;
            this.planetBotZ = moved.z;
          } else if (isAqua) {
            const moved = resolveAquaMove(this.planetBotX, this.planetBotZ, candFull.x, candFull.z);
            this.planetBotX = moved.x;
            this.planetBotZ = moved.z;
          } else if (pw) {
            const moved = resolvePlanetMove(
              this.planetBotX,
              this.planetBotZ,
              candFull.x,
              candFull.z,
              this.planetBotY,
              pw.barriers,
              0.62
            );
            this.planetBotX = moved.x;
            this.planetBotZ = moved.z;
          } else if (canStepTo(candFull.x, candFull.z)) {
            this.planetBotX = candFull.x;
            this.planetBotZ = candFull.z;
          } else {
            const candX = clampPlanetPosition(this.planetBotX + stepX, this.planetBotZ);
            if (canStepTo(candX.x, candX.z)) {
              this.planetBotX = candX.x;
            } else {
              const candZ = clampPlanetPosition(this.planetBotX, this.planetBotZ + stepZ);
              if (canStepTo(candZ.x, candZ.z)) {
                this.planetBotZ = candZ.z;
              }
            }
          }

          if(m.current){const next=currentMove(m.current,previous,{x:this.planetBotX,z:this.planetBotZ},m.elapsedSeconds);if(next&&next!==m.current){m.current=next;SFX.crystal();this.setMood('happy',0.8);}}
          // Feed the rig and camera actual resolved travel, not the requested
          // speed. Blocked input still turns the robot without walking in place.
          speed = resolvedVisualSpeed(previous.x,previous.z,this.planetBotX,this.planetBotZ,dt,speed);
          isMoving = speed > 0;
          // Smooth yaw alignment toward active steering vector
          if (moveMag > 0.05) {
            const steerYaw = Math.atan2(-this.planetMoveStrafe, this.planetMoveForward);
            let yawDiff = steerYaw - this.planetBotYaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            this.planetBotYaw += yawDiff * (1 - Math.exp(-13 * dt));
          }

          // Grounded wheel/tread dust & bog splash puffs while moving
          if (isMoving && !airborne && !this.pathReducedMotion) {
            const puffChance = bogCheck.inBog && !caps.hasTreads ? 0.42 : m.boostActiveTimer > 0 ? 0.36 : 0.16;
            if (Math.random() < puffChance) {
              const dustHex =
                bogCheck.inBog && !caps.hasTreads
                  ? 0xc084fc
                  : isVillage
                    ? 0xfef3c7
                    : isRescue
                      ? 0x7dd3fc
                      : 0x5eead4;
              this.vfx.emitPuffs(
                this.planetBotX - moveX * 0.52,
                this.planetBotY + 0.08,
                this.planetBotZ - moveZ * 0.52,
                dustHex,
                1,
                this.qualityBudget,
                bogCheck.inBog ? 1.05 : 0.72
              );
            }
          }
        }

        // Smooth velocity look-ahead camera offset (attenuated when reduced motion is active)
        if (!this.pointerDownActive) {
          this.planetCamYawOffset = THREE.MathUtils.damp(this.planetCamYawOffset, 0, 6.2, dt);
        }
        const leadScale = this.pathReducedMotion ? 0 : m.boostActiveTimer > 0 ? 2.15 : 1.45;
        const { fx: fwdX, fz: fwdZ } = getBotForwardXZ(this.planetBotYaw);
        const goalLeadX = isMoving ? fwdX * leadScale : 0;
        const goalLeadZ = isMoving ? fwdZ * leadScale : 0;
        this.planetCamLeadX = THREE.MathUtils.damp(this.planetCamLeadX, goalLeadX, 3.8, dt);
        this.planetCamLeadZ = THREE.MathUtils.damp(this.planetCamLeadZ, goalLeadZ, 3.8, dt);

        // Vertical gravity + ground landing
        const groundNow = isRescue ? getRescueGroundY(this.planetBotX,this.planetBotZ) : isTide || isAqua || isCurrent ? 0 : isVillage
          ? getVillageGroundY(this.planetBotX, this.planetBotZ)
          : getPlanetGroundY(this.planetBotX, this.planetBotZ);
        const groundDrop = this.planetBotY - groundNow;
        let landedThisFrame = false;
        if(m.aqua){this.planetBotY=advanceAquaHeight(m.aqua,this.planetBotY,dt);this.planetBotVy=0;}
        else if (shouldSnapPlanetDownRamp(wasGrounded, groundDrop, this.planetBotVy)) {
          // Hug continuous downward ramps and bridges smoothly instead of micro-bouncing
          this.planetBotY = groundNow;
          this.planetBotVy = 0;
          this.planetJumpsUsed = 0;
          m.doubleJumpReady = caps.hasThrusters;
          landedThisFrame = true;
        } else if (this.planetBotY > groundNow || this.planetBotVy !== 0) {
          const prevVy = this.planetBotVy;
          this.planetBotY += this.planetBotVy * dt;
          this.planetBotVy -= 26 * dt;
          if (this.planetBotY <= groundNow) {
            this.planetBotY = groundNow;
            this.planetBotVy = 0;
            this.planetJumpsUsed = 0;
            m.doubleJumpReady = caps.hasThrusters;
            landedThisFrame = true;
            if (pw) {
              const safe = depenetratePlanetPosition(this.planetBotX, this.planetBotZ, this.planetBotY, pw.barriers, 0.62);
              this.planetBotX = safe.x;
              this.planetBotZ = safe.z;
            } else if (isRescue) {
              const safe = depenetrateRescuePosition(this.planetBotX, this.planetBotZ, this.planetBotY, 0.62);
              this.planetBotX = safe.x;
              this.planetBotZ = safe.z;
            }
            if (prevVy < -3.2) {
              const strength = Math.min(1, Math.abs(prevVy) / 14);
              this.rig.injectImpact(0.8 * strength, 0.25 * strength, 0);
              this.cameraJuice.addImpulse(0, -0.75 * strength, 0, 0);
              this.vfx.emitPuffs(
                this.planetBotX,
                this.planetBotY + 0.06,
                this.planetBotZ,
                isVillage ? 0xfef3c7 : isRescue ? 0x7dd3fc : 0xa5f3fc,
                4,
                this.qualityBudget,
                1.1
              );
            }
          }
        } else {
          this.planetBotY = groundNow;
          this.planetJumpsUsed = 0;
          m.doubleJumpReady = caps.hasThrusters;
          landedThisFrame = true;
        }
        if (landedThisFrame && this.planetJumpBufferTimer > 0 && !m.current && !m.aqua) {
          const buffered = resolvePlanetJumpAttempt(
            {
              grounded: true,
              coyoteTimer: PLANET_COYOTE_SECONDS,
              jumpBufferTimer: this.planetJumpBufferTimer,
              jumpsUsed: 0
            },
            caps.hasThrusters,
            true
          );
          if (buffered.action === 'primary') {
            this.planetJumpsUsed = buffered.nextState.jumpsUsed;
            this.planetCoyoteTimer = buffered.nextState.coyoteTimer;
            this.planetJumpBufferTimer = 0;
            this.executePlanetJumpAction('primary', caps.hasThrusters);
          }
        }
        isAirborne = this.planetBotY > groundNow + 0.14;
        tiltPitch = m.boostActiveTimer > 0 ? -0.14 : isMoving ? -0.06 : 0;

        if (isVillage && !isAirborne) {
          const slope = getVillageTerrainTilt(this.planetBotX, this.planetBotZ, this.planetBotYaw);
          this.planetBotPitch = THREE.MathUtils.damp(this.planetBotPitch, slope.pitch, 12, dt);
          this.planetBotRoll = THREE.MathUtils.damp(this.planetBotRoll, slope.roll, 12, dt);
        } else if (isRescue && !isAirborne) {
          const slope = getRescueTerrainTilt(this.planetBotX, this.planetBotZ, this.planetBotYaw);
          this.planetBotPitch = THREE.MathUtils.damp(this.planetBotPitch, slope.pitch, 12, dt);
          this.planetBotRoll = THREE.MathUtils.damp(this.planetBotRoll, slope.roll, 12, dt);
        } else if (!isTide && !isAqua && !isCurrent && !isAirborne) {
          const slope = getPlanetTerrainTilt(this.planetBotX, this.planetBotZ, this.planetBotYaw);
          this.planetBotPitch = THREE.MathUtils.damp(this.planetBotPitch, slope.pitch, 12, dt);
          this.planetBotRoll = THREE.MathUtils.damp(this.planetBotRoll, slope.roll, 12, dt);
        } else {
          this.planetBotPitch = THREE.MathUtils.damp(this.planetBotPitch, 0, 10, dt);
          this.planetBotRoll = THREE.MathUtils.damp(this.planetBotRoll, 0, 10, dt);
        }

        // Booster spark wake
        if (m.boostActiveTimer > 0 && Math.random() < 0.65) {
          const { fx, fz } = getBotForwardXZ(this.planetBotYaw);
          this.spawnSparks(
            this.planetBotX - fx * 0.65,
            this.planetBotY + 0.55,
            this.planetBotZ - fz * 0.65,
            0xf472b6,
            2
          );
        }

        if (pw) {
          // Magnet aura pulse
          if (caps.hasMagnet) {
            pw.magnetAuraMesh.visible = true;
            pw.magnetAuraMesh.position.set(this.planetBotX, this.planetBotY + 0.16, this.planetBotZ);
            const pulse = 0.92 + Math.sin(this.totalTime * 5.2) * 0.12;
            pw.magnetAuraMesh.scale.setScalar(pulse);
          } else {
            pw.magnetAuraMesh.visible = false;
          }

          // Animate bog ripples & flora glow
          for (let i = 0; i < pw.bogRipples.length; i++) {
            const rip = pw.bogRipples[i];
            const s = 0.65 + ((this.totalTime * 0.55 + i * 0.33) % 1) * 0.95;
            rip.scale.setScalar(s);
          }
        }

        if(m.current){
          this.updateCurrentGuide();this.currentScene?.update(m.current,m.elapsedSeconds);
        }else if(m.aqua){
          this.updateAquaGuide();this.aquaScene?.update(m.aqua,this.totalTime,m.boostActiveTimer>0);
        }else if(m.tide){
          this.updateTideGuide();this.tideScene?.update(m.tide,this.totalTime);
        }else if (m.supply) {
          this.updateSupplyGuide();
          this.supplyScene?.update(
            m.supply,
            this.planetBotX,
            this.planetBotY,
            this.planetBotZ,
            this.planetBotYaw,
            this.totalTime,
            this.pathReducedMotion
          );
        } else if (m.rescuePhase) {
          this.updateRescueGuide();
          this.rescueScene?.update(m.rescuePhase,this.planetBotX,this.planetBotY,this.planetBotZ,this.planetBotYaw,this.totalTime,this.pathReducedMotion);
        } else if (pw) {
          // Core spin + Magnet Pull + Collection
          const pullRadius = getPlanetPullRadius(caps);
          const remainingCores: Array<{ x: number; z: number; name: string }> = [];
          for (const core of pw.cores) {
            if (!core.active) continue;
            core.group.rotation.y += dt * 1.9;
            core.ring.rotation.z += dt * 2.4;
            core.group.position.y = core.baseY + Math.sin(this.totalTime * 2.8 + core.x) * 0.16;

            const dx = this.planetBotX - core.group.position.x;
            const dy = this.planetBotY + 0.75 - core.group.position.y;
            const dz = this.planetBotZ - core.group.position.z;
            const dist = Math.hypot(dx, dy, dz);

            if (caps.hasMagnet && dist < pullRadius) {
              core.group.position.x = THREE.MathUtils.damp(core.group.position.x, this.planetBotX, 8, dt);
              core.group.position.z = THREE.MathUtils.damp(core.group.position.z, this.planetBotZ, 8, dt);
            }

            if (
              Math.hypot(this.planetBotX - core.group.position.x, this.planetBotZ - core.group.position.z) < 1.38 &&
              Math.abs(this.planetBotY + 0.6 - core.group.position.y) < 1.85
            ) {
              core.active = false;
              core.group.visible = false;
              core.groundMarker.visible = false;
              m.coresCollected += 1;
              this.spawnConfetti(core.group.position.x, core.group.position.y + 0.4, core.group.position.z, 22);
              SFX.crystal();
              this.setMood('happy', 1.2);
              if (m.coresCollected >= m.totalCores && !m.gateUnlocked && !m.storm) {
                m.gateUnlocked = true;
                pw.setGateUnlocked(true);
                SFX.laserSolved();
                this.spawnSparks(PLANET_EXIT_GATE.x, 3.0, PLANET_EXIT_GATE.z, 0x34d399, 28);
              }
            } else {
              remainingCores.push({ x: core.x, z: core.z, name: core.name });
            }
          }

          // Scrap Bolt spin + Magnet Pull + Collection
          for (const bolt of pw.bolts) {
            if (!bolt.active) continue;
            bolt.mesh.rotation.z += dt * 3.0;
            const dx = this.planetBotX - bolt.mesh.position.x;
            const dz = this.planetBotZ - bolt.mesh.position.z;
            const horizDist = Math.hypot(dx, dz);
            if (horizDist < pullRadius) {
              bolt.mesh.position.x = THREE.MathUtils.damp(bolt.mesh.position.x, this.planetBotX, 12, dt);
              bolt.mesh.position.z = THREE.MathUtils.damp(bolt.mesh.position.z, this.planetBotZ, 12, dt);
            }
            const collectDist = Math.hypot(
              this.planetBotX - bolt.mesh.position.x,
              this.planetBotZ - bolt.mesh.position.z
            );
            if (collectDist < 1.2 && Math.abs(this.planetBotY + 0.6 - bolt.mesh.position.y) < 1.8) {
              bolt.active = false;
              bolt.mesh.visible = false;
              bolt.groundMarker.visible = false;
              m.boltsCollected += 1;
              this.spawnSparks(bolt.mesh.position.x, bolt.mesh.position.y, bolt.mesh.position.z, 0xfbbf24, 8);
              SFX.crystal();
            }
          }

          {
            // Campaign guardian: collect all cores, then stabilize three distinct pads.
            if (m.storm && m.coresCollected >= m.totalCores) {
              const old=m.storm;
              m.storm=advanceStorm(old,this.planetBotX,this.planetBotY,this.planetBotZ,getPlanetGroundY(this.planetBotX,this.planetBotZ),dt,true);
              if(m.storm.stage!==old.stage){SFX.crystal();this.setMood('happy',0.8);}
              pw.setStormStage(m.storm.stage);
              if(stormComplete(m.storm)&&!m.gateUnlocked){
                m.gateUnlocked=true;pw.setGateUnlocked(true);SFX.laserSolved();
                this.spawnSparks(PLANET_EXIT_GATE.x,3.0,PLANET_EXIT_GATE.z,0x34d399,28);
              }
            }
            // Waypoint compass update
            const guide = (m.storm && m.coresCollected >= m.totalCores ? stormGuide(m.storm,this.planetBotX,this.planetBotZ) : null) ?? computePlanetObjectiveGuide(
              this.planetBotX,
              this.planetBotZ,
              remainingCores,
              m.gateUnlocked
            );
            m.objectiveLabel = guide.targetLabel;
            m.objectiveDistance = guide.distanceMeters;
            m.objectiveAngleRad = guide.compassAngleRad;

            // Exit Gate Portal check
            if (m.gateUnlocked) {
              pw.exitPortalMesh.rotation.z += dt * 1.4;
              const gateDist = Math.hypot(
                this.planetBotX - PLANET_EXIT_GATE.x,
                this.planetBotZ - PLANET_EXIT_GATE.z
              );
              const gateY = getPlanetGroundY(PLANET_EXIT_GATE.x, PLANET_EXIT_GATE.z);
              if (gateDist < PLANET_EXIT_GATE.radius && Math.abs(this.planetBotY - gateY) < 2.2) {
                m.status = 'won';
                this.setMood('happy', 2.8);
                this.spawnConfetti(PLANET_EXIT_GATE.x, gateY + 1.8, PLANET_EXIT_GATE.z, 36);
                SFX.laserSolved();
                this.cb.onPlanetFinish?.({ ...m });
              }
            }
          }
        }
        this.planetMetricTimer += dt;
        if (this.planetMetricTimer >= 0.09) {
          this.planetMetricTimer = 0;
          this.cb.onPlanetMetrics?.({ ...m });
        }
      }
    }

    // Enforce closed-gate stop barrier on mission track so robot never enters the end wall
    if (this.mode === 'SIMULATING' || this.mode === 'CODE_3D' || this.mode === 'CIRCUIT_3D') {
      this.botTrackZ = clampTrackBotZBeforeClosedGate(this.level?.track, this.botTrackZ, false);
    }

    // Align robot height & slope pitch to track surface (ramps & mud) when on mission track
    const trackSurface =
      this.mode === 'SIMULATING' || this.mode === 'CODE_3D' || this.mode === 'CIRCUIT_3D'
        ? sampleTrackSurfaceAtZ(this.level?.track, this.botTrackZ)
        : null;
    if (this.mode === 'CODE_3D' && trackSurface && this.botTrackY >= -0.2) {
      this.botTrackY = THREE.MathUtils.damp(this.botTrackY, trackSurface.y, 14, dt);
    }
    const targetTrackPitchX =
      trackSurface &&
      (this.mode === 'SIMULATING' || this.mode === 'CODE_3D') &&
      !isAirborne &&
      this.botTrackY >= -0.2 &&
      this.botTrackY <= trackSurface.y + 0.16
        ? trackSurface.pitchX
        : 0;
    this.botTrackPitchX = THREE.MathUtils.damp(this.botTrackPitchX, targetTrackPitchX, 14, dt);

    // Apply Robot World Transform (step neatly onto the left bay of the wide Gate platform in CIRCUIT_3D)
    const targetTrackX = this.mode === 'CIRCUIT_3D' ? CIRCUIT_BOT_X : 0;
    const smoothTrackX =
      this.mode === 'ACTION_RUN_3D'
        ? this.runnerBotX
        : this.mode === 'PLANET_ADVENTURE_3D'
          ? this.planetBotX
          : THREE.MathUtils.damp(this.rig.root.position.x, targetTrackX, 10, dt);
    this.rig.root.position.set(
      smoothTrackX,
      this.mode === 'PLANET_ADVENTURE_3D' ? this.planetBotY : this.botTrackY,
      this.mode === 'PLANET_ADVENTURE_3D' ? this.planetBotZ : this.botTrackZ
    );
    this.rig.root.rotation.x =
      this.mode === 'SIMULATING' || this.mode === 'CODE_3D'
        ? this.botTrackPitchX
        : this.mode === 'PLANET_ADVENTURE_3D'
          ? this.planetBotPitch
          : 0;
    this.rig.root.rotation.z =
      this.mode === 'ACTION_RUN_3D'
        ? this.runnerBotRoll
        : this.mode === 'PLANET_ADVENTURE_3D'
          ? this.planetBotRoll
          : 0;

    // Workshop, Paint Booth, Expressive Mood, & Victory Facing: face -Z robot front toward camera
    if (this.mode === 'TITLE') {
      this.rig.root.rotation.y = -2.55 + Math.sin(this.totalTime * 0.55) * 0.28;
    } else if (this.mode === 'PLANET_ADVENTURE_3D') {
      this.rig.root.rotation.y = this.planetBotYaw;
    } else if (this.mode === 'BUILD_3D') {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -2.42, 6, dt);
    } else if (this.mode === 'PAINT_BOOTH') {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -2.72, 6, dt);
    } else if (this.mode === 'VICTORY') {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -2.75, 6, dt);
    } else if (this.mode === 'CIRCUIT_3D') {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -0.45, 7, dt);
    } else if (
      this.mode === 'CODE_3D' &&
      (this.botMood === 'confused' || this.botMood === 'sad' || this.botMood === 'happy')
    ) {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -2.25, 7, dt);
    } else if (this.mode === 'CODE_3D' && this.botMood === 'boost') {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, -0.75, 7, dt);
    } else {
      this.rig.root.rotation.y = THREE.MathUtils.damp(this.rig.root.rotation.y, this.mode==='SIMULATING'?this.simTravelYaw:0, 8, dt);
    }

    // Contact shadow height offset (fed directly into articulated RobotRig)
    const shadowHeightOffset =
      this.mode === 'PLANET_ADVENTURE_3D'
        ? Math.max(0, this.planetBotY - ((this.planetMetrics?.tide||this.planetMetrics?.aqua||this.planetMetrics?.current)?0:this.planetMetrics?.supply?getVillageGroundY(this.planetBotX,this.planetBotZ):this.planetMetrics?.rescuePhase?getRescueGroundY(this.planetBotX,this.planetBotZ):getPlanetGroundY(this.planetBotX, this.planetBotZ)))
        : Math.max(0, this.botTrackY - (trackSurface?.y ?? 0));

    // Update Robot Articulated Animation Rig (spring kinematics, wheel suspension, plasma shaders)
    const chassisInfo = computeChassisInfo(this.chassis);
    this.rig.update({
      dt,
      time: this.totalTime,
      mood: this.botMood,
      speed,
      isMoving,
      isAirborne,
      heightAboveGround: shadowHeightOffset,
      tiltPitch,
      tiltRoll: this.mode === 'ACTION_RUN_3D' ? (this.runnerMetrics?.lane === 0 ? 0.1 : -0.1) * 0.3 : 0,
      lookX: this.lookX,
      lookY: this.lookY,
      buildTargetSlot: this.buildTargetSlot,
      buildTimer: this.buildTimer,
      celebrateTimer: this.celebrateTimer,
      touchTimer: this.touchTimer,
      codeFeedbackTier: this.mode === 'CODE_3D' ? this.codeFeedbackTier : null,
      codeFeedbackTimer: this.mode === 'CODE_3D' ? this.codeFeedbackTimer : 0,
      codeFeedbackDuration: this.codeFeedbackDuration,
      scanMatch: this.simScanMatch,
      shieldActive: Boolean(this.runnerMetrics?.shieldActive),
      turboActive: Boolean(
        (this.runnerMetrics && this.runnerMetrics.turboTimer > 0) ||
          (this.planetMetrics && this.planetMetrics.boostActiveTimer > 0)
      ),
      hasDrive: chassisInfo.hasDrive,
      isWorking: this.mode === 'BUILD_3D' || this.mode === 'CIRCUIT_3D'
    });

    // Synchronized Transform Mode SFX & Flight Energy-Wing Trail
    const activeTransformMode = this.rig.getCurrentTransformMode();
    if (activeTransformMode !== this.lastTransformMode) {
      if (isSparkEditionCharacter(this.rig.getCharacter())) {
        SFX.modeTransform(activeTransformMode, this.lastTransformMode);
        if (activeTransformMode === 'flight') {
          const wingProfile = getEnergyWingParticleProfile(this.botEvolutionTier);
          const themeColor = BOT_THEMES[this.botTheme].bodyHex;
          this.spawnSparks(
            this.rig.root.position.x,
            this.rig.root.position.y + 1.05,
            this.rig.root.position.z,
            themeColor,
            wingProfile.burstSparkCount
          );
        }
      }
      this.lastTransformMode = activeTransformMode;
    }

    const wingsEmittingTrail =
      activeTransformMode === 'flight' &&
      this.rig.getFlightWingTipWorldPositions(_wingLeftWorld, _wingRightWorld);
    _backDirWorld.set(0, 0, 1).applyQuaternion(this.rig.root.quaternion).normalize();
    this.vfx.updateFlightWingTrail({
      dt,
      active: wingsEmittingTrail,
      leftWingWorld: _wingLeftWorld,
      rightWingWorld: _wingRightWorld,
      backDirX: _backDirWorld.x,
      backDirY: _backDirWorld.y,
      backDirZ: _backDirWorld.z,
      tier: this.botEvolutionTier,
      themeId: this.botTheme,
      customAccentHex: this.customAccentHex,
      speed,
      budget: this.qualityBudget
    });

    // The equipped helper follows the actual robot in all campaign modes.
    this.companionDrone.update(dt, this.totalTime, this.rig.root.position,
      companionPresentation(this.mode, this.activeLoadout.equippedDroneId));

    // Update Unified Zero-GC 3D VFX Pools (sparks, pastel puffs, plasma trails, shockwave rings)
    this.vfx.update(dt);

    // Responsive 4-Preset Damped Camera Rig + Interactive 360° Orbit in BUILD_3D & PAINT_BOOTH
    const framing = computeResponsiveCameraFraming(this.mode, this.width, this.height);
    if (this.mode === 'TITLE') {
      _camGoal.set(
        (2.9 + this.lookX * 0.35) * framing.distanceScale,
        2.35 + this.lookY * 0.2,
        4.7 * framing.distanceScale
      );
      _lookGoal.set(-0.6 + framing.lookXOffset, 1.05 + framing.lookYOffset, -0.5);
    } else if (this.mode === 'BUILD_3D' || this.mode === 'PAINT_BOOTH') {
      if (this.workshopAutoSpin && !this.pointerDownActive) {
        this.orbitTarget.azimuth += dt * 0.72;
      }
      // Shortest-angle azimuth interpolation
      let azDiff = this.orbitTarget.azimuth - this.orbitCurrent.azimuth;
      while (azDiff > Math.PI) azDiff -= Math.PI * 2;
      while (azDiff < -Math.PI) azDiff += Math.PI * 2;
      this.orbitCurrent.azimuth += azDiff * (1 - Math.exp(-8 * dt));
      this.orbitCurrent.polar = THREE.MathUtils.damp(this.orbitCurrent.polar, this.orbitTarget.polar, 8, dt);
      this.orbitCurrent.distance = THREE.MathUtils.damp(this.orbitCurrent.distance, this.orbitTarget.distance, 8, dt);

      const r = this.orbitCurrent.distance * framing.distanceScale;
      const sinP = Math.sin(this.orbitCurrent.polar);
      const cosP = Math.cos(this.orbitCurrent.polar);
      const baseLookY = this.mode === 'PAINT_BOOTH' ? 0.2 : 0.24;
      _camGoal.set(
        Math.sin(this.orbitCurrent.azimuth) * sinP * r,
        baseLookY + 0.56 + cosP * r,
        Math.cos(this.orbitCurrent.azimuth) * sinP * r
      );
      _lookGoal.set(0, baseLookY + framing.lookYOffset, 0);
    } else if (this.mode === 'CODE_3D') {
      this.codeCamCurrent.yaw = THREE.MathUtils.damp(this.codeCamCurrent.yaw, this.codeCamTarget.yaw, 8.5, dt);
      this.codeCamCurrent.pitch = THREE.MathUtils.damp(this.codeCamCurrent.pitch, this.codeCamTarget.pitch, 8.5, dt);
      this.codeCamCurrent.distance = THREE.MathUtils.damp(this.codeCamCurrent.distance, this.codeCamTarget.distance, 8.5, dt);
      this.codeCamCurrent.focusZ = THREE.MathUtils.damp(this.codeCamCurrent.focusZ, this.codeCamTarget.focusZ, 8.5, dt);
      this.codeCamCurrent.lookYBias = THREE.MathUtils.damp(this.codeCamCurrent.lookYBias, this.codeCamTarget.lookYBias, 8.5, dt);
      const v = evaluateCodeCameraVectors(this.codeCamCurrent, framing.lookYOffset);
      _camGoal.set(v.camX, v.camY, v.camZ);
      _lookGoal.set(v.lookX, v.lookY, v.lookZ);
    } else if (this.mode === 'SIMULATING') {
      _camGoal.set(
        4.8 * framing.distanceScale,
        3.8 + Math.max(0, this.botTrackY) * 0.4,
        this.botTrackZ + 6.2 * framing.distanceScale
      );
      _lookGoal.set(0, 0.9 + framing.lookYOffset, this.botTrackZ - 3.5);
    } else if (this.mode === 'CIRCUIT_3D') {
      const cz = this.circuitGroup.position.z;
      _camGoal.set(0, CIRCUIT_BOARD_Y - 0.05, cz + 6.2 * framing.distanceScale);
      _lookGoal.set(0, CIRCUIT_BOARD_Y - 0.25 + framing.lookYOffset, cz);
    } else if (this.mode === 'ACTION_RUN_3D') {
      _camGoal.set(
        this.runnerBotX * 0.35,
        3.6 + this.runnerBotY * 0.4,
        this.botTrackZ + 6.8 * framing.distanceScale
      );
      _lookGoal.set(
        this.runnerBotX * 0.4,
        1.2 + this.runnerBotY * 0.35 + framing.lookYOffset,
        this.botTrackZ - 7.5
      );
    } else if (this.mode === 'PLANET_ADVENTURE_3D') {
      const orbitBackZ = 8.6 * framing.distanceScale;
      const peekSin = Math.sin(this.planetCamYawOffset);
      const peekCos = Math.cos(this.planetCamYawOffset);
      _camGoal.set(
        this.planetBotX * 0.88 + this.planetCamLeadX * 0.35 + peekSin * orbitBackZ,
        5.15 + this.planetBotY * 0.72,
        this.planetBotZ + peekCos * orbitBackZ + this.planetCamLeadZ * 0.28
      );
      _lookGoal.set(
        this.planetBotX + this.planetCamLeadX * 0.65,
        1.05 + this.planetBotY * 0.65 + framing.lookYOffset,
        this.planetBotZ - 2.6 + this.planetCamLeadZ * 0.65
      );
    } else {
      // VICTORY
      _camGoal.set(1.8 * framing.distanceScale, 2.4, this.botTrackZ + 4.4 * framing.distanceScale);
      _lookGoal.set(0, 1.1 + framing.lookYOffset, this.botTrackZ);
    }

    const camLambda =
      this.mode === 'BUILD_3D' || this.mode === 'PAINT_BOOTH'
        ? 9.5
        : this.mode === 'PLANET_ADVENTURE_3D'
          ? 7.2
          : 5.5;
    this.camBasePos.x = THREE.MathUtils.damp(this.camBasePos.x, _camGoal.x, camLambda, dt);
    this.camBasePos.y = THREE.MathUtils.damp(this.camBasePos.y, _camGoal.y, camLambda, dt);
    this.camBasePos.z = THREE.MathUtils.damp(this.camBasePos.z, _camGoal.z, camLambda, dt);
    _curLook.x = THREE.MathUtils.damp(_curLook.x, _lookGoal.x, 7.5, dt);
    _curLook.y = THREE.MathUtils.damp(_curLook.y, _lookGoal.y, 7.5, dt);
    _curLook.z = THREE.MathUtils.damp(_curLook.z, _lookGoal.z, 7.5, dt);

    const targetFovBoost =
      (this.mode === 'ACTION_RUN_3D' && this.runnerMetrics && this.runnerMetrics.turboTimer > 0) ||
      (this.mode === 'PLANET_ADVENTURE_3D' &&
        this.planetMetrics &&
        this.planetMetrics.boostActiveTimer > 0)
        ? 5.2
        : 0;
    const camJuice = this.cameraJuice.step(dt, targetFovBoost);
    this.camera.position.set(
      this.camBasePos.x + camJuice.offsetX,
      this.camBasePos.y + camJuice.offsetY,
      this.camBasePos.z + camJuice.offsetZ
    );
    this.camera.lookAt(_curLook);

    const targetFov = framing.baseFov + camJuice.fovBoost;
    const prevFov = this.camera.fov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
    if (Math.abs(this.camera.fov - prevFov) > 0.015) {
      this.camera.updateProjectionMatrix();
    }

    // Emit 3D Chassis Slot & Head Screen Coordinates smoothly (~20Hz)
    this.slotEmitTimer += dt;
    if (this.slotEmitTimer >= 0.05) {
      this.slotEmitTimer = 0;
      if (this.mode === 'BUILD_3D') {
        const pts = this.rig.getSlotScreenPoints(this.camera, this.width, this.height, this.chassis);
        this.cb.onSlotScreenUpdate(pts);
      }
      if (this.cb.onHeadScreenUpdate) {
        const headPt = this.rig.getHeadScreenPoint(this.camera, this.width, this.height);
        this.cb.onHeadScreenUpdate(headPt);
      }
    }

    if (this.renderer && !this.contextLost) {
      if (isWebGLContextLost(this.renderer)) {
        this.contextLost = true;
        this.pacer?.cancel();
        this.pacer = null;
        this.cb.onWebglLost(true);
        return;
      }
      try {
        if (this.renderPipeline) {
          this.renderPipeline.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      } catch (err) {
        if (isWebGLContextLost(this.renderer) || isWebGLContextError(err)) {
          this.contextLost = true;
          this.pacer?.cancel();
          this.pacer = null;
          this.cb.onWebglLost(true);
          return;
        }
        throw err;
      }
      if (this.pendingRigSync) {
        const sync = this.pendingRigSync;
        this.pendingRigSync = null;
        this.cb.onCharacterSyncComplete?.({
          syncId: ++this.rigSyncCounter,
          characterId: sync.characterId,
          kind: sync.kind,
          evolutionTier: sync.evolutionTier
        });
      }
      this.pacer = scheduleAfterDraw(this.renderer, this.isSoftwareGl, this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    this.pacer?.cancel();
    this.pacer = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer?.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer?.domElement.removeEventListener('wheel', this.handleCanvasWheel);
    this.renderer?.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer?.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderPipeline?.dispose();
    this.renderPipeline = null;
    this.env.dispose();
    this.currentScene?.dispose();
    this.aquaScene?.dispose();
    this.tideScene?.dispose();
    this.supplyScene?.dispose();
    this.rescueScene?.dispose();
    this.planetWorld?.dispose();
    this.companionDrone.dispose();
    this.rig.dispose();
    clearAndDisposeGroup(this.trackGroup, this.sharedTextures);
    clearAndDisposeGroup(this.pathPreviewGroup, this.sharedTextures);
    clearAndDisposeGroup(this.circuitBeamGroup, this.sharedTextures);
    clearAndDisposeGroup(this.circuitGroup, this.sharedTextures);
    clearAndDisposeGroup(this.runnerGroup, this.sharedTextures);
    disposeObject3D(this.ghostGroup, this.sharedTextures);
    this.envMapTexture?.dispose();
    this.envMapTexture = null;
    this.vfx.dispose();
    this.tex.dispose();
    if (this.renderer) {
      const hadContext = !isWebGLContextLost(this.renderer);
      this.renderer.dispose();
      if (hadContext) {
        try {
          this.renderer.forceContextLoss();
        } catch {
          // Ignore if WebGL context already torn down
        }
      }
    }
    SFX.setGlide(false);
    SFX.cancelSpeech();
  }
}

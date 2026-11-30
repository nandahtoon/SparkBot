import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface ChibiEyeHandle {
  group: THREE.Group;
  irisMesh: THREE.Mesh;
  pupilGroup: THREE.Group;
  upperLid: THREE.Mesh;
  lowerLid: THREE.Mesh;
  corneaDome: THREE.Mesh;
}

export interface ChibiCraftTextures {
  irisTex: THREE.CanvasTexture;
  chestCoreTex: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-craft procedural 2D canvas textures for glossy chibi toy-ceramic bots:
 * 1. Multi-ring luminous anime/toy-bot iris with dark limbal ring & inner light crescent
 * 2. Recessed chest telemetry heart-spark screen with micro charge bars
 */
export function createChibiCraftTextures(maxAniso: number): ChibiCraftTextures {
  // 1. Multi-ring luminous radial iris texture (tinted dynamically by eyeGlow color)
  const irisCanvas = document.createElement('canvas');
  irisCanvas.width = 256;
  irisCanvas.height = 256;
  const ictx = irisCanvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Deep luminous base radial gradient
  const grad = ictx.createRadialGradient(cx, cy, 18, cx, cy, 122);
  grad.addColorStop(0.0, '#e0f7ff');
  grad.addColorStop(0.32, '#ffffff');
  grad.addColorStop(0.62, '#bae6fd');
  grad.addColorStop(0.84, '#38bdf8');
  grad.addColorStop(0.95, '#0c4a6e');
  grad.addColorStop(1.0, '#07182b');
  ictx.fillStyle = grad;
  ictx.fillRect(0, 0, 256, 256);

  // Subtle radial crystal iris fibers
  ictx.save();
  ictx.translate(cx, cy);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ictx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(14,116,144,0.24)';
    ictx.lineWidth = i % 3 === 0 ? 3 : 1.8;
    ictx.beginPath();
    ictx.moveTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ictx.lineTo(Math.cos(a) * 112, Math.sin(a) * 112);
    ictx.stroke();
  }
  ictx.restore();

  // Warm lower luminous bounce crescent (signature cute Pixar/vinyl toy eye glow)
  const bounceGrad = ictx.createRadialGradient(cx, cy + 54, 6, cx, cy + 54, 64);
  bounceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  bounceGrad.addColorStop(0.55, 'rgba(224, 242, 254, 0.35)');
  bounceGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ictx.fillStyle = bounceGrad;
  ictx.beginPath();
  ictx.arc(cx, cy + 54, 64, 0, Math.PI * 2);
  ictx.fill();

  const irisTex = new THREE.CanvasTexture(irisCanvas);
  irisTex.colorSpace = THREE.SRGBColorSpace;
  irisTex.anisotropy = maxAniso;
  irisTex.needsUpdate = true;

  // 2. Cute recessed chest heart-spark telemetry core texture
  const chestCanvas = document.createElement('canvas');
  chestCanvas.width = 256;
  chestCanvas.height = 160;
  const cctx = chestCanvas.getContext('2d')!;

  const bg = cctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#091529');
  bg.addColorStop(1, '#112240');
  cctx.fillStyle = bg;
  cctx.fillRect(0, 0, 256, 160);

  // Subtle rounded inner border glow
  cctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  cctx.lineWidth = 5;
  cctx.strokeRect(10, 10, 236, 140);

  // Micro scanlines
  cctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  for (let y = 16; y < 144; y += 12) {
    cctx.fillRect(14, y, 228, 3);
  }

  // Central glowing heart-spark icon
  const hGlow = cctx.createRadialGradient(128, 80, 6, 128, 80, 52);
  hGlow.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  hGlow.addColorStop(0.6, 'rgba(14, 165, 233, 0.2)');
  hGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  cctx.fillStyle = hGlow;
  cctx.beginPath();
  cctx.arc(128, 80, 52, 0, Math.PI * 2);
  cctx.fill();

  cctx.fillStyle = '#38bdf8';
  cctx.beginPath();
  cctx.moveTo(128, 114);
  cctx.bezierCurveTo(86, 86, 88, 44, 128, 66);
  cctx.bezierCurveTo(168, 44, 170, 86, 128, 114);
  cctx.closePath();
  cctx.fill();

  // Inner golden spark bolt inside heart
  cctx.fillStyle = '#fef08a';
  cctx.beginPath();
  cctx.moveTo(132, 62);
  cctx.lineTo(118, 83);
  cctx.lineTo(128, 83);
  cctx.lineTo(123, 102);
  cctx.lineTo(140, 77);
  cctx.lineTo(129, 77);
  cctx.closePath();
  cctx.fill();

  // Left & right mini energy charge bars
  const barColors = ['#34d399', '#34d399', '#38bdf8', '#fbbf24'];
  for (let i = 0; i < 4; i++) {
    cctx.fillStyle = barColors[i];
    const y = 112 - i * 24;
    cctx.fillRect(28, y, 28, 14);
    cctx.fillRect(200, y, 28, 14);
  }

  const chestCoreTex = new THREE.CanvasTexture(chestCanvas);
  chestCoreTex.colorSpace = THREE.SRGBColorSpace;
  chestCoreTex.anisotropy = maxAniso;
  chestCoreTex.needsUpdate = true;

  return {
    irisTex,
    chestCoreTex,
    dispose: () => {
      irisTex.dispose();
      chestCoreTex.dispose();
    }
  };
}

/**
 * Builds a layered glossy chibi 3D eye assembly with:
 * - Luminous gradient iris disc
 * - Deep pupil + triple specular starlight catchlights
 * - Articulated upper & lower curved eyelids for natural blinks and cute expressions
 * - Glossy clearcoat crystal cornea dome
 */
export function buildChibiEyeAssembly(params: {
  irisMat: THREE.Material;
  pupilMat: THREE.Material;
  catchlightMat: THREE.Material;
  lidMat: THREE.Material;
  corneaMat: THREE.Material;
}): ChibiEyeHandle {
  const group = new THREE.Group();

  // Outer iris ring (faces -Z front of bot)
  const irisMesh = new THREE.Mesh(new THREE.CircleGeometry(0.132, 28), params.irisMat);
  irisMesh.rotation.y = Math.PI;
  group.add(irisMesh);

  // Pupil + triple catchlight group (tracks lookX/lookY smoothly)
  const pupilGroup = new THREE.Group();
  pupilGroup.position.set(0, 0, -0.006);

  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.087, 28), params.pupilMat);
  pupil.rotation.y = Math.PI;

  // Signature twin pearl catchlights + tiny diamond glint
  const catchMain = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), params.catchlightMat);
  catchMain.rotation.y = Math.PI;
  catchMain.position.set(-0.028, 0.036, -0.004);

  const catchSub = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), params.catchlightMat);
  catchSub.rotation.y = Math.PI;
  catchSub.position.set(0.03, -0.026, -0.004);

  const catchMicro = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), params.catchlightMat);
  catchMicro.rotation.y = Math.PI;
  catchMicro.position.set(-0.044, -0.005, -0.004);

  pupilGroup.add(pupil, catchMain, catchSub, catchMicro);
  group.add(pupilGroup);

  // Articulated upper & lower curved shutter eyelids (scale Y smoothly during blink / mood)
  const lidShapeUpper = new THREE.Shape();
  lidShapeUpper.absarc(0, 0, 0.142, 0, Math.PI, false);
  lidShapeUpper.lineTo(-0.142, 0);
  const upperLidGeo = new THREE.ShapeGeometry(lidShapeUpper, 20);
  const upperLid = new THREE.Mesh(upperLidGeo, params.lidMat);
  upperLid.rotation.y = Math.PI;
  upperLid.position.set(0, 0.142, -0.014);
  upperLid.scale.set(1, 0.001, 1);
  group.add(upperLid);

  const lidShapeLower = new THREE.Shape();
  lidShapeLower.absarc(0, 0, 0.142, Math.PI, Math.PI * 2, false);
  lidShapeLower.lineTo(0.142, 0);
  const lowerLidGeo = new THREE.ShapeGeometry(lidShapeLower, 20);
  const lowerLid = new THREE.Mesh(lowerLidGeo, params.lidMat);
  lowerLid.rotation.y = Math.PI;
  lowerLid.position.set(0, -0.142, -0.014);
  lowerLid.scale.set(1, 0.001, 1);
  group.add(lowerLid);

  // Subtle curved glossy cornea dome for ceramic/glass toy specular highlight
  const corneaDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.32),
    params.corneaMat
  );
  corneaDome.rotation.x = -Math.PI / 2;
  corneaDome.position.set(0, 0, 0.095);
  group.add(corneaDome);

  return { group, irisMesh, pupilGroup, upperLid, lowerLid, corneaDome };
}

/**
 * Builds an articulated miniature titanium/chrome ball-and-socket gimbal joint
 * with chrome collar band and brass end caps for premium toy-robot detail.
 */
export function buildGimbalJoint(params: {
  radius: number;
  titaniumMat: THREE.Material;
  chromeMat: THREE.Material;
  brassMat: THREE.Material;
}): THREE.Group {
  const { radius, titaniumMat, chromeMat, brassMat } = params;
  const g = new THREE.Group();

  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), titaniumMat);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.96, radius * 0.16, 10, 22),
    chromeMat
  );
  const axleCapL = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, radius * 2.18, 12),
    brassMat
  );
  axleCapL.rotation.z = Math.PI / 2;

  g.add(ball, ring, axleCapL);
  return g;
}

/**
 * Builds a chunky chibi explorer sneaker/boot with ceramic upper, toe bumper,
 * glowing heel trim strip, sculpted rubber outsole, and chrome ankle ring.
 * Grounded cleanly at local y = -0.42 (world y = 0.0 when hip is at y = 0.42).
 */
export function buildExplorerSneakerBoot(params: {
  isSoftwareGl: boolean;
  shellMat: THREE.Material;
  trimMat: THREE.Material;
  rubberMat: THREE.Material;
  chromeMat: THREE.Material;
  glowMat: THREE.Material;
}): THREE.Group {
  const g = new THREE.Group();

  const ankleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.102, 0.018, 10, 20),
    params.chromeMat
  );
  ankleRing.rotation.x = Math.PI / 2;
  ankleRing.position.set(0, -0.23, -0.01);

  const bootUpper = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.19, 0.40, 4, 0.085),
    params.shellMat
  );
  bootUpper.position.set(0, -0.29, -0.065);
  bootUpper.castShadow = !params.isSoftwareGl;

  // Glossy curved toe cap bumper
  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    params.rubberMat
  );
  toeCap.rotation.x = -Math.PI / 2;
  toeCap.scale.set(1.28, 0.86, 0.83);
  toeCap.position.set(0, -0.307, -0.195);

  const bootMidStripe = new THREE.Mesh(
    new RoundedBoxGeometry(0.335, 0.055, 0.415, 3, 0.022),
    params.trimMat
  );
  bootMidStripe.position.set(0, -0.358, -0.055);

  // Cute glowing heel accent LED bar
  const heelLed = new THREE.Mesh(
    new RoundedBoxGeometry(0.16, 0.024, 0.028, 2, 0.01),
    params.glowMat
  );
  heelLed.position.set(0, -0.33, 0.125);

  const bootSole = new THREE.Mesh(
    new RoundedBoxGeometry(0.35, 0.054, 0.44, 3, 0.022),
    params.rubberMat
  );
  bootSole.position.set(0, -0.393, -0.055);

  const instep = new THREE.Mesh(new RoundedBoxGeometry(.21,.07,.12,3,.025),params.trimMat);
  instep.position.set(0,-.205,-.105);
  instep.rotation.x=.18;
  const bootStatus = new THREE.Mesh(new RoundedBoxGeometry(.10,.022,.028,2,.009),params.glowMat);
  bootStatus.position.set(0,-.192,-.163);
  g.add(ankleRing, bootUpper, toeCap, bootMidStripe, heelLed, bootSole,instep,bootStatus);
  return g;
}

/**
 * Builds SparkBot's upgraded glossy chibi chest telemetry core:
 * Rounded chrome bezel, recessed illuminated heart-spark screen, micro LED status dots,
 * brass corner rivets, and sleek top solar energy deck.
 */
export function buildSparkBotChestCore(params: {
  chestCoreTex: THREE.CanvasTexture;
  chromeMat: THREE.Material;
  darkMat: THREE.Material;
  brassMat: THREE.Material;
  eyeGlowMat: THREE.Material;
  solarMat: THREE.Material;
  amberGlowMat: THREE.Material;
}): THREE.Group {
  const g = new THREE.Group();

  // Sculpted layered heart-spark reactor, in the same chest mounting envelope.
  const heart = new THREE.Shape();
  heart.moveTo(0,-.205);
  heart.bezierCurveTo(-.12,-.12,-.295,.015,-.275,.13);
  heart.bezierCurveTo(-.255,.255,-.095,.285,0,.16);
  heart.bezierCurveTo(.095,.285,.255,.255,.275,.13);
  heart.bezierCurveTo(.295,.015,.12,-.12,0,-.205);
  const bezelGeo=new THREE.ExtrudeGeometry(heart,{depth:.042,bevelEnabled:true,bevelThickness:.023,bevelSize:.023,bevelSegments:3,steps:1,curveSegments:14});
  const bezel=new THREE.Mesh(bezelGeo,params.brassMat);
  bezel.name='v3-heart-bezel';bezel.rotation.y=Math.PI;bezel.position.set(0,.83,-.385);g.add(bezel);
  const gasket=new THREE.Mesh(bezelGeo,params.darkMat);
  gasket.rotation.y=Math.PI;gasket.position.set(0,.83,-.427);gasket.scale.set(.84,.84,.6);g.add(gasket);
  const core=new THREE.Mesh(bezelGeo,new THREE.MeshPhysicalMaterial({color:0x0e7490,emissive:0x0891b2,emissiveIntensity:.62,roughness:.25,metalness:.22,clearcoat:.8}));
  core.name='v3-heart-core';core.rotation.y=Math.PI;core.position.set(0,.83,-.453);core.scale.set(.72,.72,.45);g.add(core);
  const bolt=new THREE.Shape();
  bolt.moveTo(.035,.13);bolt.lineTo(-.075,-.005);bolt.lineTo(-.01,-.005);bolt.lineTo(-.035,-.13);bolt.lineTo(.083,.035);bolt.lineTo(.019,.035);bolt.closePath();
  const spark=new THREE.Mesh(new THREE.ExtrudeGeometry(bolt,{depth:.014,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2}),new THREE.MeshBasicMaterial({color:0xbdfcff}));
  spark.name='v3-heart-spark';spark.rotation.y=Math.PI;spark.position.set(0,.86,-.492);g.add(spark);
  // Group the decorative emblem so the rig can compact it above a mounted tool.
  const emblem=new THREE.Group();
  emblem.name='v3-heart-emblem';
  emblem.add(bezel,gasket,core,spark);g.add(emblem);
  // Keep texture resource ownership with caller; V3 emblem is geometry, not a flat display.
  void params.chestCoreTex;
  // Top sculpted status bar + twin micro indicator gems
  const chestGauge = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.052, 0.045, 3, 0.022),
    params.eyeGlowMat
  );
  chestGauge.name='v3-heart-gauge';
  chestGauge.position.set(0, 1.07, -0.405);

  const ledL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), params.amberGlowMat);
  ledL.position.set(-0.23, 1.07, -0.41);
  const ledR = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), params.amberGlowMat);
  ledR.position.set(0.23, 1.07, -0.41);

  // Sleek tilted top solar charging pad on upper back
  const solarDeck = new THREE.Mesh(
    new RoundedBoxGeometry(0.5, 0.045, 0.28, 3, 0.018),
    params.solarMat
  );
  solarDeck.position.set(0, 1.24, 0.24);
  solarDeck.rotation.x = -0.22;

  g.add(chestGauge, ledL, ledR, solarDeck);
  return g;
}

/**
 * Generates an extruded beveled 3D lightning bolt geometry (faces -Z / +Z cleanly).
 */
export function makeLightningBoltGeo(scale = 1, depth = 0.045): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.05 * scale, 0.22 * scale);
  s.lineTo(-0.11 * scale, 0.01 * scale);
  s.lineTo(-0.01 * scale, 0.01 * scale);
  s.lineTo(-0.06 * scale, -0.22 * scale);
  s.lineTo(0.12 * scale, 0.02 * scale);
  s.lineTo(0.015 * scale, 0.02 * scale);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: 0.012 * scale,
    bevelSegments: 2
  });
  geo.center();
  return geo;
}

/**
 * Builds the circular glowing cyan lightning-bolt chest core medallion
 * from the SparkBot Pure & Hero 3D model sheets.
 */
export function buildSparkHeroChestCore(params: {
  shellMat: THREE.Material;
  darkMat: THREE.Material;
  orangeMat: THREE.Material;
  cyanMat: THREE.Material;
  highlightCyanMat: THREE.Material;
}): {
  group: THREE.Group;
  orangeTrim: THREE.Mesh;
  heroAuraRing: THREE.Mesh;
  boltMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const pos = new THREE.Vector3(0, 0.86, -0.405);

  const outerShell = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.036, 14, 32),
    params.shellMat
  );
  outerShell.position.copy(pos);

  const orangeTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.022, 12, 32),
    params.orangeMat
  );
  orangeTrim.position.set(pos.x, pos.y, pos.z + 0.012);

  const coreWell = new THREE.Mesh(
    new THREE.CircleGeometry(0.165, 28),
    params.darkMat
  );
  coreWell.rotation.y = Math.PI;
  coreWell.position.set(pos.x, pos.y, pos.z - 0.014);

  const energyRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.02, 12, 30),
    params.cyanMat
  );
  energyRing.position.set(pos.x, pos.y, pos.z - 0.024);

  const boltMesh = new THREE.Mesh(
    makeLightningBoltGeo(0.56, 0.032),
    params.highlightCyanMat
  );
  boltMesh.position.set(pos.x, pos.y, pos.z - 0.032);

  // Tier 4 Hero overdrive outer halo ring
  const heroAuraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.014, 10, 36),
    params.highlightCyanMat
  );
  heroAuraRing.position.set(pos.x, pos.y, pos.z - 0.018);
  heroAuraRing.visible = false;

  group.add(outerShell, orangeTrim, coreWell, energyRing, boltMesh, heroAuraRing);
  return { group, orangeTrim, heroAuraRing, boltMesh };
}

export interface FiveFingerHandHandle {
  group: THREE.Group;
  fingersPivot: THREE.Group;
  thumbPivot: THREE.Group;
  orangePlate: THREE.Mesh;
}

/**
 * Builds an articulated 5-finger chibi mechanical hand (dark slate palm,
 * dorsal ceramic armor plate, curling 4-finger cluster & independent thumb)
 * capable of thumbs-up victory poses and expressive gestures.
 */
export function buildArticulatedFiveFingerHand(params: {
  side: number;
  shellMat: THREE.Material;
  darkMat: THREE.Material;
  orangeMat: THREE.Material;
}): FiveFingerHandHandle {
  const { side, shellMat, darkMat, orangeMat } = params;
  const group = new THREE.Group();

  const palm = new THREE.Mesh(
    new RoundedBoxGeometry(0.11, 0.125, 0.115, 3, 0.035),
    darkMat
  );
  palm.position.set(0, 0, -0.05);

  const dorsalPlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.055, 0.105, 0.095, 3, 0.022),
    shellMat
  );
  dorsalPlate.position.set(side * 0.042, 0.005, -0.052);

  const orangePlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.042, 0.072, 0.068, 2, 0.015),
    orangeMat
  );
  orangePlate.position.set(side * 0.058, 0.005, -0.055);

  // 4 articulated fingers (index -> pinky)
  const fingersPivot = new THREE.Group();
  fingersPivot.position.set(0, 0, -0.102);
  const fingerYs = [0.042, 0.014, -0.014, -0.042];
  const fingerLens = [0.072, 0.08, 0.075, 0.062];
  for (let f = 0; f < 4; f++) {
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), darkMat);
    knuckle.position.set(0, fingerYs[f], 0);
    const seg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0145, fingerLens[f], 6, 10),
      shellMat
    );
    seg.rotation.x = Math.PI / 2;
    seg.position.set(-side * 0.01, fingerYs[f], -fingerLens[f] * 0.52);
    fingersPivot.add(knuckle, seg);
  }

  // Independent opposable thumb pivot (rotates up for Thumbs-Up hero pose!)
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-side * 0.025, 0.064, -0.048);
  const thumbBase = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), darkMat);
  const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.058, 6, 10), shellMat);
  thumbTip.position.set(0, 0.036, -0.024);
  thumbTip.rotation.x = -0.55;
  thumbPivot.add(thumbBase, thumbTip);

  group.add(palm, dorsalPlate, orangePlate, fingersPivot, thumbPivot);
  return { group, fingersPivot, thumbPivot, orangePlate };
}

/**
 * Builds the sleek futuristic boot with continuous glowing cyan energy-pad sole band
 * matching both Spark Bot & SparkBot Hero sheets. Grounded cleanly at local y = -0.42.
 */
export function buildSparkHeroBoot(params: {
  isSoftwareGl: boolean;
  shellMat: THREE.Material;
  darkMat: THREE.Material;
  orangeMat: THREE.Material;
  cyanMat: THREE.Material;
  rubberMat: THREE.Material;
}): {
  group: THREE.Group;
  orangeToe: THREE.Mesh;
  orangeKnee: THREE.Mesh;
  jetFlame: THREE.Mesh;
} {
  const { isSoftwareGl, shellMat, darkMat, orangeMat, cyanMat, rubberMat } = params;
  const group = new THREE.Group();

  // Dark upper knee/ankle joint & sculpted ceramic knee guard
  const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), darkMat);
  kneeJoint.position.set(0, -0.09, 0);

  const shinShell = new THREE.Mesh(
    new RoundedBoxGeometry(0.21, 0.17, 0.22, 4, 0.065),
    shellMat
  );
  shinShell.position.set(0, -0.18, -0.015);
  shinShell.castShadow = !isSoftwareGl;

  const orangeKnee = new THREE.Mesh(
    new RoundedBoxGeometry(0.16, 0.085, 0.075, 3, 0.025),
    orangeMat
  );
  orangeKnee.position.set(0, -0.135, -0.11);

  // Wide rounded futuristic boot upper
  const bootUpper = new THREE.Mesh(
    new RoundedBoxGeometry(0.265, 0.145, 0.37, 5, 0.072),
    shellMat
  );
  bootUpper.position.set(0, -0.305, -0.058);
  bootUpper.castShadow = !isSoftwareGl;

  // Orange hero front toe bumper cap
  const orangeToe = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    orangeMat
  );
  orangeToe.rotation.x = -Math.PI / 2;
  orangeToe.scale.set(1.04, 0.72, 0.56);
  orangeToe.position.set(0, -0.322, -0.186);

  // Continuous glowing cyan sole energy band wrapping the boot perimeter
  const cyanSoleRing = new THREE.Mesh(
    new RoundedBoxGeometry(0.278, 0.036, 0.388, 4, 0.018),
    cyanMat
  );
  cyanSoleRing.position.set(0, -0.374, -0.058);

  // Grounded dark traction outsole (bottom at y = -0.42)
  const outsole = new THREE.Mesh(
    new RoundedBoxGeometry(0.272, 0.044, 0.382, 4, 0.018),
    rubberMat
  );
  outsole.position.set(0, -0.398, -0.058);

  // Flight mode sole thrust plume (downward from outsole)
  const jetFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.42, 14),
    cyanMat
  );
  jetFlame.rotation.x = Math.PI;
  jetFlame.position.set(0, -0.62, -0.05);
  jetFlame.visible = false;

  group.add(kneeJoint, shinShell, orangeKnee, bootUpper, orangeToe, cyanSoleRing, outsole, jetFlame);
  return { group, orangeToe, orangeKnee, jetFlame };
}

export interface SparkVisorFaceHandle {
  group: THREE.Group;
  pillEyes: [THREE.Mesh, THREE.Mesh];
  happyArcs: [THREE.Mesh, THREE.Mesh];
  winkChevron: THREE.Group;
  surprisedRings: [THREE.Mesh, THREE.Mesh];
  thinkingDots: [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  smileSmall: THREE.Mesh;
  smileOpen: THREE.Mesh;
  crestSparks: THREE.Group;
}

/**
 * Builds the 7-expression interactive glowing cyan visor face display
 * matching Default, Happy, Excited, Wink, Thinking, Surprised, and Cheer.
 */
export function buildSparkHeroVisorFace(params: {
  cyanMat: THREE.Material;
  highlightCyanMat: THREE.Material;
  sparkleMat: THREE.Material;
}): SparkVisorFaceHandle {
  const { cyanMat, highlightCyanMat, sparkleMat } = params;
  const group = new THREE.Group();
  const faceZ = -0.436;

  // 1. Default rounded cyan pill eyes
  const pillGeo = new THREE.CapsuleGeometry(0.056, 0.095, 8, 16);
  const pillL = new THREE.Mesh(pillGeo, highlightCyanMat);
  pillL.scale.set(1, 1, 0.28);
  pillL.position.set(-0.17, 0.07, faceZ);
  const pillR = new THREE.Mesh(pillGeo, highlightCyanMat);
  pillR.scale.set(1, 1, 0.28);
  pillR.position.set(0.17, 0.07, faceZ);

  // 2. Happy / Excited / Cheer curved ^ ^ arcs
  const arcGeo = new THREE.TorusGeometry(0.088, 0.025, 10, 24, Math.PI);
  const arcL = new THREE.Mesh(arcGeo, highlightCyanMat);
  arcL.scale.set(1, 0.9, 0.4);
  arcL.position.set(-0.17, 0.045, faceZ);
  arcL.visible = false;
  const arcR = new THREE.Mesh(arcGeo, highlightCyanMat);
  arcR.scale.set(1, 0.9, 0.4);
  arcR.position.set(0.17, 0.045, faceZ);
  arcR.visible = false;

  // 3. Wink '<' chevron for right eye (+X viewer-right / robot-left in -Z facing)
  const winkChevron = new THREE.Group();
  winkChevron.position.set(0.17, 0.07, faceZ);
  const barTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.095, 6, 10), highlightCyanMat);
  barTop.rotation.z = -0.95;
  barTop.position.set(0.01, 0.034, 0);
  const barBot = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.095, 6, 10), highlightCyanMat);
  barBot.rotation.z = 0.95;
  barBot.position.set(0.01, -0.034, 0);
  winkChevron.add(barTop, barBot);
  winkChevron.visible = false;

  // 4. Surprised hollow '0 0' rings
  const ringGeo = new THREE.TorusGeometry(0.068, 0.022, 10, 22);
  const ringL = new THREE.Mesh(ringGeo, highlightCyanMat);
  ringL.scale.set(0.86, 1.18, 0.4);
  ringL.position.set(-0.17, 0.07, faceZ);
  ringL.visible = false;
  const ringR = new THREE.Mesh(ringGeo, highlightCyanMat);
  ringR.scale.set(0.86, 1.18, 0.4);
  ringR.position.set(0.17, 0.07, faceZ);
  ringR.visible = false;

  // 5. Thinking '...' glowing dots
  const dotGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const dot1 = new THREE.Mesh(dotGeo, cyanMat);
  dot1.scale.set(1, 1, 0.35);
  dot1.position.set(-0.16, 0.055, faceZ);
  const dot2 = new THREE.Mesh(dotGeo, cyanMat);
  dot2.scale.set(1, 1, 0.35);
  dot2.position.set(0, 0.055, faceZ);
  const dot3 = new THREE.Mesh(dotGeo, cyanMat);
  dot3.scale.set(1, 1, 0.35);
  dot3.position.set(0.16, 0.055, faceZ);
  dot1.visible = false;
  dot2.visible = false;
  dot3.visible = false;

  // 6. Small crescent smile & open excited D-smile on lower visor
  const smileSmall = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.019, 10, 20, Math.PI),
    cyanMat
  );
  smileSmall.rotation.z = Math.PI;
  smileSmall.scale.set(1.15, 0.78, 0.4);
  smileSmall.position.set(0, -0.062, faceZ);
  smileSmall.visible = false;

  const openShape = new THREE.Shape();
  openShape.moveTo(-0.095, 0);
  openShape.absarc(0, 0, 0.095, Math.PI, Math.PI * 2, false);
  openShape.closePath();
  const smileOpen = new THREE.Mesh(new THREE.ShapeGeometry(openShape, 20), highlightCyanMat);
  smileOpen.rotation.y = Math.PI;
  smileOpen.position.set(0, -0.058, faceZ - 0.004);
  smileOpen.visible = false;

  // 7. Animated golden-cyan spark streaks next to top crest (Excited / Cheer)
  const crestSparks = new THREE.Group();
  crestSparks.position.set(0, 0.56, -0.06);
  const streakGeo = new THREE.CapsuleGeometry(0.014, 0.11, 6, 8);
  [-0.24, 0.24, 0.31].forEach((sx, i) => {
    const st = new THREE.Mesh(streakGeo, i === 2 ? highlightCyanMat : sparkleMat);
    st.position.set(sx, i === 2 ? -0.04 : 0.06, 0);
    st.rotation.z = sx < 0 ? 0.55 : -0.58 - (i === 2 ? 0.28 : 0);
    crestSparks.add(st);
  });
  crestSparks.visible = false;

  group.add(
    pillL,
    pillR,
    arcL,
    arcR,
    winkChevron,
    ringL,
    ringR,
    dot1,
    dot2,
    dot3,
    smileSmall,
    smileOpen,
    crestSparks
  );

  return {
    group,
    pillEyes: [pillL, pillR],
    happyArcs: [arcL, arcR],
    winkChevron,
    surprisedRings: [ringL, ringR],
    thinkingDots: [dot1, dot2, dot3],
    smileSmall,
    smileOpen,
    crestSparks
  };
}

/**
 * Builds the modular Energy/Jet Back Pack (Tier 3+) and multi-blade glowing cyan
 * Hero Energy Wings (Tier 4 & Flight Mode) matching the model sheet.
 */
export function buildSparkHeroWingsAndPack(params: {
  shellMat: THREE.Material;
  darkMat: THREE.Material;
  orangeMat: THREE.Material;
  cyanMat: THREE.Material;
  highlightCyanMat: THREE.Material;
  flameMat: THREE.Material;
  flameCoreMat: THREE.Material;
}): {
  packGroup: THREE.Group;
  wingsGroup: THREE.Group;
  wingPivots: THREE.Group[];
  jetFlames: THREE.Group[];
  orangeAccents: THREE.Mesh[];
} {
  const { shellMat, darkMat, orangeMat, cyanMat, highlightCyanMat, flameMat, flameCoreMat } = params;

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.88, 0.44);
  const orangeAccents: THREE.Mesh[] = [];

  const packBody = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.38, 0.22, 4, 0.07), shellMat);
  const packCenterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20), cyanMat);
  packCenterCore.rotation.x = Math.PI / 2;
  packCenterCore.position.set(0, 0.02, 0.105);

  const packRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 10, 22), darkMat);
  packRim.position.set(0, 0.02, 0.125);
  packGroup.add(packBody, packCenterCore, packRim);

  const jetFlames: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const pod = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.28, 0.18, 3, 0.045), darkMat);
    pod.position.set(side * 0.25, -0.01, 0.01);
    const podOrangeCap = new THREE.Mesh(new RoundedBoxGeometry(0.148, 0.085, 0.185, 3, 0.03), orangeMat);
    podOrangeCap.position.set(side * 0.25, 0.11, 0.01);
    orangeAccents.push(podOrangeCap);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.1, 16), darkMat);
    nozzle.position.set(side * 0.25, -0.17, 0.03);
    nozzle.rotation.x = 0.28;

    const flameGrp = new THREE.Group();
    flameGrp.position.set(side * 0.25, -0.44, 0.12);
    flameGrp.rotation.x = Math.PI * 0.9;
    const fOut = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.48, 14), flameMat);
    const fIn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.34, 10), flameCoreMat);
    fIn.position.y = -0.05;
    flameGrp.add(fOut, fIn);
    flameGrp.visible = false;

    packGroup.add(pod, podOrangeCap, nozzle, flameGrp);
    jetFlames.push(flameGrp);
  });

  // Glowing Cyan Multi-Blade Hero Energy Wings
  const wingsGroup = new THREE.Group();
  const wingPivots: THREE.Group[] = [];

  const makeBladeShape = (len: number, width: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(len * 0.45, width * 0.85, len, width * 0.18);
    sh.quadraticCurveTo(len * 0.58, -width * 0.45, 0, -width * 0.25);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2
    });
    g.center();
    return g;
  };

  const bladeConfigs = [
    { len: 0.72, width: 0.17, y: 0.24, rotZ: 0.56, x: 0.36 },
    { len: 0.62, width: 0.15, y: 0.08, rotZ: 0.24, x: 0.32 },
    { len: 0.5, width: 0.13, y: -0.08, rotZ: -0.08, x: 0.26 },
    { len: 0.38, width: 0.11, y: -0.22, rotZ: -0.36, x: 0.2 }
  ];

  [-1, 1].forEach((side) => {
    const wp = new THREE.Group();
    wp.position.set(side * 0.26, 0.06, 0.08);

    const wingMount = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.22, 0.1, 3, 0.03), shellMat);
    wingMount.position.set(side * 0.06, 0, 0);
    const wingOrangeTrim = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.075, 0.11, 2, 0.02), orangeMat);
    wingOrangeTrim.position.set(side * 0.06, 0.09, 0);
    orangeAccents.push(wingOrangeTrim);
    wp.add(wingMount, wingOrangeTrim);

    bladeConfigs.forEach((bc, bi) => {
      const geo = makeBladeShape(bc.len, bc.width);
      const blade = new THREE.Mesh(geo, bi % 2 === 0 ? highlightCyanMat : cyanMat);
      blade.position.set(side * bc.x, bc.y, -bi * 0.015);
      blade.rotation.z = side * bc.rotZ;
      if (side < 0) {
        blade.scale.x = -1;
      }
      wp.add(blade);
    });

    wingsGroup.add(wp);
    wingPivots.push(wp);
  });

  packGroup.add(wingsGroup);
  return { packGroup, wingsGroup, wingPivots, jetFlames, orangeAccents };
}


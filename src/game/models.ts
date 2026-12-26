import type { LegShape } from './gait';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildJetliner, buildRocket, buildRover, buildSaucer, buildSkyhawk } from './aircraft';
import * as THREE from 'three';
import { buildBoat, buildMotorcycle } from './bikeBoat';
import { buildPistol, buildRifle, buildShotgun, buildSmg, makeGunMats } from './weaponModels';
import { createLandmarkMesh } from './landmarks';
import type { LandmarkKind } from './landmarks';
import { addPorticos, buildArchitecture } from './architecture';
import type { BuildingCollider, ShopType, VehicleSpec, WeaponId } from './types';
import type { WorldTextureSet } from './textures';
import { attachRealisticBody, realisticBodyOf } from './humanModels';
import { buildCarBody, mergeByMaterial, type CarStyle } from './carBody';

export interface RiderSeat {
  /** Hips, measured in the chassis. */
  hip: THREE.Vector3;
  /** How far the back leans forward. */
  lean: number;
  /** Ankle on the left side; the right one mirrors it about the hips. */
  foot: THREE.Vector3;
  /** Sits astride, and puts a foot down when stopped. */
  astride?: boolean;
  /** What the hands hold: the one at +x, then the one at -x. */
  grips: THREE.Object3D[];
}

/** A place for a hand, fixed to whatever it is added to. */
export function gripAt(parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.Object3D();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  headlightBeam?: THREE.Mesh;
  taillightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  driverHead: THREE.Group;
  chassisGroup: THREE.Group;
  targetMarker?: THREE.Group;
  lockMarker?: THREE.Group;
  propeller?: THREE.Group;
  flameCone?: THREE.Mesh;
  /** Undercarriage that folds away in flight. */
  gear?: THREE.Group;
  /** Rocket landing legs (hinges). */
  legs?: THREE.Group[];
  /** Where you sit when the vehicle is open and everyone can see you. */
  seat?: RiderSeat;
  /** The same vehicle baked into one piece, shown further off, and the separate parts it replaces. */
  far?: THREE.Group;
  nearParts?: THREE.Object3D[];
}

let beamMat: THREE.ShaderMaterial | null = null;
/** Two soft pools of light on the road that fade out with distance and at the sides. */
function createHeadlightBeamMesh(forwardZ: number, width: number, length: number): THREE.Mesh {
  length *= 1.6;
  const geo = new THREE.PlaneGeometry(width * 1.5, length);
  geo.rotateX(-Math.PI / 2);
  beamMat ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -7,
    polygonOffsetUnits: -8,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP;
      float lamp(float side){ float w = 0.1 + vP.y * 0.42; float d = (vP.x - side * (0.3 + vP.y * 0.12)) / w; return exp(-d * d * 1.6); }
      void main(){ float along = smoothstep(0.0, 0.05, vP.y) * pow(1.0 - vP.y, 1.3); float a = (lamp(-1.0) + lamp(1.0)) * along * smoothstep(1.0, 0.75, abs(vP.x)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.76) * a * 0.75, 1.0); }`,
  });
  const beam = new THREE.Mesh(geo, beamMat);
  beam.position.set(0, 0.13, forwardZ + length * 0.5);
  beam.visible = false;
  return beam;
}

/** Per-person movement memory: their own way of walking, and how they were moving last frame. */
export interface RigMotion {
  heading: number;
  speed: number;
  lean: number;
  bank: number;
  /** Shift of the hips towards where the feet are going, when that is not where the body faces. */
  strafe: number;
  /** 0..1, how far the legs have caught up with the walk cycle. */
  legs: number;
  crouch: number;
  arm: number;
  sway: number;
  stoop: number;
  idle: number;
  /** Where to look, as a yaw from straight ahead; null looks where they are going. */
  look: number | null;
  crouchTo: number;
  strafeTo: number;
  /** A gesture has the arms, trunk and head. */
  busyArms: boolean;
}

export interface CharacterRig {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  headgearMat: THREE.MeshStandardMaterial;
  shadesMesh: THREE.Mesh;
  armorVest: THREE.Mesh;
  chainMesh: THREE.Group;
  backpackMesh: THREE.Group;
  beardMesh: THREE.Mesh;
  collarMesh: THREE.Mesh;
  robeSkirtMesh: THREE.Mesh;
  headgearMeshes: Record<string, THREE.Object3D>;
  hairMesh: THREE.Mesh;
  alienGroup?: THREE.Group;
  weaponGroup: THREE.Group;
  targetMarker?: THREE.Group;
  lockMarker?: THREE.Group;
  setWeapon: (weapon: WeaponId) => void;
  /** The weapon currently shown in the hand. */
  heldWeapon: WeaponId;
  /** 0 = open relaxed hand, 1 = closed fist (set by the animator, read by the skinned body). */
  fistClench?: number;
  /** Points in the world the hands are holding on to (handlebars, a wheel). */
  reach?: { left?: THREE.Vector3; right?: THREE.Vector3 } | null;
  /** This body's own leg lengths, for the walk. */
  legShape?: LegShape;
  /** Foot pitch from level (toes down positive), left and right; unset leaves the feet to follow the shins. */
  footPitch?: { left: number; right: number } | null;
  /** Middle of the right palm in the world, as last drawn. */
  palm?: (out: THREE.Vector3, turn: THREE.Quaternion) => void;
  /** What the animator remembers about this person from frame to frame. */
  anim?: RigMotion;
  applyProfile: (profile: {
    shirtColor: number;
    pantsColor: number;
    accentColor: number;
    skinColor: number;
    hairColor: number;
    hasSunglasses: boolean;
    headgear: string;
    headgearColor: number;
    outfitStyle: string;
    hasChain: boolean;
    hasBackpack: boolean;
    hasBeard: boolean;
    buildScale: number;
    isAlien?: boolean;
  }) => void;
}

export function createTargetMarker(height = 2.4): THREE.Group {
  const group = new THREE.Group();
  group.position.y = height;
  group.visible = false;

  const redMat = new THREE.MeshBasicMaterial({
    color: 0xff1e38,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Glowing red inverted pointer cone
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.58, 6), redMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.32;
  group.add(cone);

  // Red beacon ring
  const ringGeo = new THREE.RingGeometry(0.24, 0.42, 14);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, redMat);
  ring.position.y = 0.72;
  group.add(ring);

  return group;
}

export function createLockMarker(height = 0.25, radius = 0.75): THREE.Group {
  const group = new THREE.Group();
  group.position.y = height;
  group.visible = false;

  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const ringGeo = new THREE.RingGeometry(radius * 0.82, radius, 16);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, reticleMat);
  group.add(ring);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, radius * 0.4), reticleMat);
    bracket.position.set(Math.sin(angle) * radius, 0.02, Math.cos(angle) * radius);
    bracket.rotation.y = angle;
    group.add(bracket);
  }

  return group;
}

export function createContactShadowDisc(
  shadowTex: THREE.CanvasTexture,
  rx: number,
  rz: number,
  opacity = 0.52,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.112;
  mesh.renderOrder = 3;
  return mesh;
}

// Multi-part sculpted Ghanaian vehicle (Taxi, Trotro, Kantanka SUV, Coupe, GPS Interceptor)
/** Shapes already on the graphics card. Two cars of a kind differ in paint, not in shape. */
const shapePool = new Map<string, THREE.BufferGeometry>();

function shapeKey(g: THREE.BufferGeometry): string {
  let key = '';
  const add = (a: ArrayLike<number>, name: string) => {
    let h = 2166136261;
    for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 4096), 16777619);
    key += `${name}${a.length}:${h >>> 0};`;
  };
  for (const name of Object.keys(g.attributes).sort()) add(g.attributes[name].array, name);
  if (g.index) add(g.index.array, 'i');
  return key + g.groups.map((q) => `${q.start},${q.count},${q.materialIndex}`).join('|');
}

/** Swap every geometry under `root` for the pooled one of the same shape. */
export function shareShapes(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
    const g = m.geometry;
    if (g.userData.pooled) return;
    const key = shapeKey(g);
    const known = shapePool.get(key);
    if (known) {
      if (known !== g) {
        g.dispose();
        m.geometry = known;
      }
    } else {
      g.userData.pooled = true;
      shapePool.set(key, g);
    }
  });
}

/** One finished vehicle of each make and colour. Sculpting one takes many times longer than copying it. */
const vehicleMoulds = new WeakMap<THREE.Texture, Map<string, VehicleRig>>();

export function createVehicleMesh(spec: VehicleSpec, shadowTex: THREE.CanvasTexture, isSoftwareGl: boolean): VehicleRig {
  let moulds = vehicleMoulds.get(shadowTex);
  if (!moulds) vehicleMoulds.set(shadowTex, (moulds = new Map()));
  const key = `${isSoftwareGl}${JSON.stringify(spec)}`;
  let mould = moulds.get(key);
  if (!mould) {
    mould = buildVehicleMesh(spec, shadowTex, isSoftwareGl);
    shareShapes(mould.group);
    moulds.set(key, mould);
  }
  return copyRig(mould);
}

/** The same vehicle again: shapes are shared, paint and lights are its own. */
function copyRig(rig: VehicleRig): VehicleRig {
  const group = rig.group.clone(true);
  const twin = new Map<THREE.Object3D, THREE.Object3D>();
  const pair = (a: THREE.Object3D, b: THREE.Object3D) => {
    twin.set(a, b);
    for (let i = 0; i < a.children.length; i++) pair(a.children[i], b.children[i]);
  };
  pair(rig.group, group);
  const mats = new Map<THREE.Material, THREE.Material>();
  const own = (m: THREE.Material): THREE.Material => {
    if (m === beamMat) return m;
    let c = mats.get(m);
    if (!c) {
      c = m.clone();
      if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) {
        c.onBeforeCompile = m.onBeforeCompile;
        c.customProgramCacheKey = m.customProgramCacheKey;
      }
      const tones = m.userData.tones as number[] | undefined;
      if (tones) (c as THREE.MeshStandardMaterial).color.setHex(tones[Math.floor(Math.random() * tones.length)]);
      mats.set(m, c);
    }
    return c;
  };
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.material) return;
    m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material);
  });
  const of = <T extends THREE.Object3D | undefined>(o: T): T => (o ? (twin.get(o) as T) : o);
  return {
    ...rig,
    group,
    wheels: rig.wheels.map(of),
    frontSteerPivots: rig.frontSteerPivots.map(of),
    headlightMeshes: rig.headlightMeshes.map(of),
    headlightBeam: of(rig.headlightBeam),
    taillightMat: own(rig.taillightMat) as THREE.MeshStandardMaterial,
    paintMat: own(rig.paintMat) as THREE.MeshPhysicalMaterial,
    sirenRed: of(rig.sirenRed),
    sirenBlue: of(rig.sirenBlue),
    driverHead: of(rig.driverHead),
    chassisGroup: of(rig.chassisGroup),
    targetMarker: of(rig.targetMarker),
    lockMarker: of(rig.lockMarker),
    propeller: of(rig.propeller),
    flameCone: of(rig.flameCone),
    gear: of(rig.gear),
    legs: rig.legs?.map(of),
    seat: rig.seat && { ...rig.seat, grips: rig.seat.grips.map(of) },
  };
}

function buildVehicleMesh(
  spec: VehicleSpec,
  shadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): VehicleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;

  if (spec.isSpacecraft) {
    const craft =
      spec.spacecraftRole === 'rocket'
        ? buildRocket(chassisGroup, spec.accentColor)
        : spec.spacecraftRole === 'ufo'
          ? buildSaucer(chassisGroup)
          : buildRover(root, chassisGroup);
    const { paintMat, wheels, frontSteerPivots, headlightMeshes, propeller, flameCone, legs } = craft;

    const driverHead = new THREE.Group();
    const astronautSuit = new THREE.MeshStandardMaterial({ color: spec.spacecraftRole === 'ufo' ? 0x4ade80 : 0xf8fafc, roughness: 0.45 });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), astronautSuit);
    const dHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: spec.spacecraftRole === 'ufo' ? 0x4ade80 : 0xf59e0b, metalness: 0.6, roughness: 0.2 }),
    );
    dHead.position.y = 0.32;
    driverHead.add(dTorso, dHead);
    driverHead.position.set(0, spec.spacecraftRole === 'rocket' ? 14.5 : spec.spacecraftRole === 'ufo' ? 1.48 : 0.95, 0.15);
    chassisGroup.add(driverHead);
    if (spec.spacecraftRole === 'rocket') driverHead.visible = false;

    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
    root.add(createContactShadowDisc(shadowTex, spec.width * 0.55, spec.length * 0.55, 0.48));
    const targetMarker = createTargetMarker(spec.height + 1.1);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.3, Math.max(spec.width, spec.length) * 0.48);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller,
      flameCone,
      legs,
      seat:
        spec.spacecraftRole === 'rover'
          ? {
              hip: new THREE.Vector3(0.34, 0.96, 0.04),
              lean: 0.02,
              foot: new THREE.Vector3(0.44, 0.76, 0.76),
              grips: [gripAt(chassisGroup, 0.48, 1.16, 0.42), gripAt(chassisGroup, 0.08, 1.18, 0.4)],
            }
          : undefined,
    };
  }

  if (spec.isMotorcycle) {
    const { wheels, frontSteerPivots, headlightMeshes, taillightMat, paintMat, driverHead, seat } = buildMotorcycle(spec, root, chassisGroup);
    root.add(createContactShadowDisc(shadowTex, 0.44, halfL * 0.88, 0.54));
    const headlightBeam = createHeadlightBeamMesh(halfL * 0.85, 1.9, 6.2);
    root.add(headlightBeam);

    const targetMarker = createTargetMarker(2.2);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.24, 0.78);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      headlightBeam,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller: undefined,
      seat,
    };
  }

  if (spec.isAircraft) {
    const isJet = spec.kind === 'jetliner';
    const body = new THREE.Group();
    chassisGroup.add(body);
    if (isJet) body.scale.setScalar(spec.length / 11.4);
    const { paintMat, wheels, frontSteerPivots, headlightMeshes, propeller: propHub, gear } = isJet ? buildJetliner(body, spec.accentColor) : buildSkyhawk(body, spec.accentColor);

    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5 });

    // Pilot
    const driverHead = new THREE.Group();
    const dSkin = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65 });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dSkin);
    dHead.position.y = 0.32;
    const aviatorHeadset = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: 0x18181b }));
    aviatorHeadset.position.y = 0.34;
    driverHead.add(dTorso, dHead, aviatorHeadset);
    driverHead.position.set(0, isJet ? 2.15 : 1.35, isJet ? 4.35 : 0.5);
    driverHead.visible = !isJet;
    body.add(driverHead);

    root.add(createContactShadowDisc(shadowTex, isJet ? spec.length * 0.26 : 1.8, isJet ? spec.length * 0.42 : 3.2, 0.45));
    const targetMarker = createTargetMarker(isJet ? 4.1 : 2.8);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.35, isJet ? 2.2 : 1.4);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller: propHub,
      gear,
    };
  }

  if (spec.isWatercraft) {
    const isShip = spec.kind === 'ship';
    const { headlightMeshes, taillightMat, paintMat, driverHead, propeller, seat } = buildBoat(spec, root, chassisGroup);

    const targetMarker = createTargetMarker(isShip ? 4.4 : 2.3);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.55, spec.width * 0.75);
    root.add(lockMarker);

    return {
      group: root,
      wheels: [],
      frontSteerPivots: [],
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      seat,
      propeller,
    };
  }

  const isSuv = spec.kind === 'cruiser';
  const isTrotro = spec.kind === 'trotro';
  const isTaxi = spec.kind === 'taxi';
  const isSport = spec.kind === 'banshee' || spec.kind === 'cheetah';
  const wheelRadius = isSuv ? 0.43 : isTrotro ? 0.38 : 0.34;
  const groundClearance = isSuv ? 0.27 : isTrotro ? 0.24 : isSport ? 0.12 : 0.17;
  const style: CarStyle = isTrotro ? 'van' : isSuv ? 'suv' : isSport ? 'sport' : 'sedan';
  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const carBody = buildCarBody({
    style,
    length: spec.length,
    width: spec.width,
    height: Math.max(isSport ? 1.24 : 1.4, groundClearance + spec.height - 0.08),
    groundClearance,
    wheelRadius,
    wheelZ: [wheelZFront, wheelZRear],
  });
  const hoodY = carBody.belt(carBody.windscreenZ) - 0.06;
  const roofY = carBody.top((carBody.roofFrontZ + carBody.roofRearZ) / 2);
  const trunkY = carBody.top(-halfL + 0.2);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: isTrotro ? 0.2 : 0.55,
    roughness: isTrotro ? 0.4 : 0.28,
    clearcoat: isTrotro ? 0.35 : 1.0,
    clearcoatRoughness: 0.06,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070c12,
    metalness: 0.55,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.66,
  });
  const bodyTrimMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.7, metalness: 0.1 });
  const bodyMesh = new THREE.Mesh(carBody.geometry, [paintMat, glassMat, bodyTrimMat, paintMat]);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.62,
    metalness: 0.28,
  });
  const matteRubberMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.84,
    metalness: 0.08,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.12,
  });

  // Dark wheel wells behind the arch cut-outs
  const wellGeo = new THREE.CylinderGeometry(wheelRadius + 0.052, wheelRadius + 0.052, spec.width * 0.9, 16, 1, true, -Math.PI / 2, Math.PI);
  wellGeo.rotateZ(Math.PI / 2);
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1, side: THREE.BackSide });
  for (const wz of [wheelZFront, wheelZRear]) {
    const well = new THREE.Mesh(wellGeo, wellMat);
    well.position.set(0, wheelRadius, wz);
    chassisGroup.add(well);
  }

  const roofRack = (len: number, bars: number, mat: THREE.Material) => {
    const zc = (carBody.roofFrontZ + carBody.roofRearZ) / 2;
    const rx = halfW * 0.66;
    const bar = (l: number, x: number, y: number, z: number, along: boolean) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, l, 8), mat);
      if (along) m.rotation.x = Math.PI / 2;
      else m.rotation.z = Math.PI / 2;
      m.position.set(x, y, z);
      chassisGroup.add(m);
    };
    for (const sx of [-1, 1]) {
      bar(len, sx * rx, roofY + 0.07, zc, true);
      for (const t of [-0.46, 0, 0.46]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.05), mat);
        foot.position.set(sx * rx, roofY + 0.02, zc + t * len);
        chassisGroup.add(foot);
      }
    }
    for (let k = 0; k < bars; k++) bar(rx * 2, 0, roofY + 0.075, zc + ((k + 0.5) / bars - 0.5) * len, false);
  };
  if (isTaxi) {
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.18, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 }),
    );
    taxiSign.position.set(0, roofY + 0.08, (carBody.roofFrontZ + carBody.roofRearZ) / 2);
    chassisGroup.add(taxiSign);
  } else if (isTrotro) {
    roofRack(spec.length * 0.56, 6, bodyTrimMat);
  }

  // Cabin interior visible through the glass: seats, dashboard and steering wheel
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: isSport ? 0x7f1d1d : 0x292524, roughness: 0.8 });
  const driverZ = isTrotro ? halfL * 0.45 : 0.05;
  const seatY = Math.min(hoodY - 0.18, roofY - 0.98);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.36, 0.16, 0.32), interiorMat);
  dash.position.set(0, hoodY + 0.02, driverZ + (isTrotro ? 0.75 : halfL * 0.22));
  chassisGroup.add(dash);
  for (const sx of [-0.38, 0.38]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), seatMat);
    seatBase.position.set(sx, seatY, driverZ);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.12), seatMat);
    seatBack.position.set(sx, seatY + 0.34, driverZ - 0.27);
    seatBack.rotation.x = -0.18;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.1), seatMat);
    headrest.position.set(sx, seatY + 0.74, driverZ - 0.33);
    chassisGroup.add(seatBase, seatBack, headrest);
  }
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), interiorMat);
  steering.position.set(-0.38, hoodY + 0.08, driverZ + 0.38);
  steering.rotation.x = -0.45;
  chassisGroup.add(steering);

  // Driver: a seated person with hands on the wheel (shown only when the car is occupied)
  const driverHead = new THREE.Group();
  const driverSkinTones = [0x3b2219, 0x5c3a24, 0x7d4a2b, 0xa0673f, 0xc68642, 0xe0ac69, 0xf1c27d, 0xffdbac];
  const driverSkin = new THREE.MeshStandardMaterial({
    color: driverSkinTones[0],
    roughness: 0.6,
  });
  driverSkin.userData.tones = driverSkinTones;
  const driverShirt = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.75,
  });
  if (!spec.isPolice) driverShirt.userData.tones = [0xf5f5f4, 0x1e3a8a, 0x6b7280, 0x111827, 0x7f1d1d, 0x93c5fd];
  const driverHair = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.8 });
  driverHair.userData.tones = [0x0b0b0b, 0x2b1a10, 0x4a2f1b, 0x9ca3af];
  const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.48, 10), driverShirt);
  dTorso.scale.set(1, 1, 0.62);
  dTorso.position.y = 0.06;
  dTorso.rotation.x = -0.12;
  const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), driverSkin);
  dNeck.position.y = 0.33;
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), driverSkin);
  dHead.scale.set(0.92, 1.1, 1.0);
  dHead.position.y = 0.46;
  const dHairCap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), driverHair);
  dHairCap.position.set(0, 0.48, -0.012);
  driverHead.add(dTorso, dNeck, dHead, dHairCap);
  for (const side of [-1, 1]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.28, 8), driverShirt);
    upper.position.set(side * 0.2, 0.14, 0.1);
    upper.rotation.x = -0.9;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.26, 8), driverSkin);
    fore.position.set(side * 0.13, 0.08, 0.3);
    fore.rotation.set(-1.45, 0, side * 0.35);
    driverHead.add(upper, fore);
  }
  driverHead.position.set(-0.38, seatY + 0.28, driverZ);
  chassisGroup.add(driverHead);

  const flat = (y: number) => () => y;
  const put = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    chassisGroup.add(mesh);
    return mesh;
  };
  // ---- nose: grille with slats, lower intake, badge
  const noseTop = carBody.belt(halfL * 0.985);
  const noseBot = groundClearance + 0.05;
  const span = noseTop - noseBot;
  const gw = halfW * (isSport ? 0.4 : isSuv ? 0.5 : 0.42);
  const g0 = noseBot + span * (isSport ? 0.62 : 0.5);
  const g1 = noseBot + span * (isSport ? 0.8 : 0.93);
  put(carBody.face(1, -gw, gw, flat(g0), flat(g1), 0.01, 10, 2), matteRubberMat);
  for (let k = 0; k < (isSuv ? 7 : 5); k++) {
    if (isSuv) {
      const x = -gw + ((k + 0.5) / 7) * gw * 2;
      put(carBody.face(1, x - 0.035, x + 0.035, flat(g0 + 0.02), flat(g1 - 0.02), 0.02, 1, 2), chromeMat);
    } else {
      const y = g0 + ((k + 0.5) / 5) * (g1 - g0);
      put(carBody.face(1, -gw + 0.02, gw - 0.02, flat(y - 0.007), flat(y + 0.007), 0.017, 10, 1), isSport ? bodyTrimMat : chromeMat);
    }
  }
  put(carBody.face(1, -gw - 0.012, gw + 0.012, flat(g1), flat(g1 + 0.016), 0.016, 10, 1), chromeMat);
  put(carBody.face(1, -halfW * 0.62, halfW * 0.62, flat(noseBot), (t) => noseBot + span * (0.3 - 0.08 * Math.abs(t * 2 - 1)), 0.01, 14, 2), bodyTrimMat);
  for (const side of [-1, 1]) {
    put(carBody.face(1, side * halfW * 0.7, side * halfW * 0.93, flat(noseBot + 0.02), flat(noseBot + span * 0.36), 0.01, 6, 2), bodyTrimMat);
  }
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 20), chromeMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, isSport ? g1 + 0.06 : (g0 + g1) / 2 + 0.03, halfL + 0.034);
  chassisGroup.add(badge);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4 });
  const plateTextMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
  for (const dir of [-1, 1]) {
    const y = dir > 0 ? noseBot + span * 0.38 : groundClearance + (isSuv || isTrotro ? 0.42 : 0.36);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.012), plateMat);
    plate.position.set(0, y, dir * (halfL + 0.032));
    chassisGroup.add(plate);
    // seven raised characters
    for (let k = 0; k < 7; k++) {
      if (k === 3) continue;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.036 + ((k * 7) % 3) * 0.004, 0.066, 0.004), plateTextMat);
      ch.position.set((k - 3) * 0.062, y, dir * (halfL + 0.04));
      chassisGroup.add(ch);
    }
  }

  // ---- flanks: door gaps, handles, sills, window line
  const frontDoor = isTrotro ? halfL * 0.56 : carBody.windscreenZ - 0.16;
  const seams = isTrotro ? [frontDoor, halfL * 0.42, halfL * 0.02] : isSport ? [frontDoor, -halfL * 0.24] : [frontDoor, isSuv ? 0 : -halfL * 0.1, wheelZRear + wheelRadius * 0.9];
  for (const side of [-1, 1] as const) {
    for (const z of seams) put(carBody.flank(side, z - 0.005, z + 0.005, flat(groundClearance + 0.11), flat(carBody.belt(z) + 0.01), 0.0115), bodyTrimMat);
    put(carBody.flank(side, wheelZRear + wheelRadius + 0.12, wheelZFront - wheelRadius - 0.12, flat(groundClearance + 0.015), flat(groundClearance + 0.085), 0.006, 10, 2), bodyTrimMat);
    if (!isTrotro) put(carBody.flank(side, carBody.roofRearZ - 0.1, carBody.windscreenZ - 0.2, (t) => carBody.belt(carBody.roofRearZ - 0.1 + t * (carBody.windscreenZ - 0.1 - carBody.roofRearZ)) - 0.012, (t) => carBody.belt(carBody.roofRearZ - 0.1 + t * (carBody.windscreenZ - 0.1 - carBody.roofRearZ)) + 0.006, 0.006, 12, 1), isSport ? bodyTrimMat : chromeMat);
    for (let k = 1; k < seams.length; k++) {
      const z = seams[k] + 0.17;
      const y = carBody.belt(z) - 0.115;
      const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.13, 4, 8), isTrotro ? bodyTrimMat : chromeMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(side * (carBody.halfWidth(z) * 0.985 + 0.018), y, z);
      chassisGroup.add(grip);
    }
    // arch lips
    for (const wz of [wheelZFront, wheelZRear]) {
      const lip = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius + 0.058, isSuv ? 0.034 : 0.012, 6, 28, Math.PI), isSuv ? bodyTrimMat : paintMat);
      lip.rotation.y = Math.PI / 2;
      lip.position.set(side * (carBody.halfWidth(wz) * 1.01), wheelRadius, wz);
      chassisGroup.add(lip);
    }
  }
  // liveries painted along the flanks
  const over = (z: number, y: number) => {
    let q = y;
    for (const wz of [wheelZFront, wheelZRear]) {
      const d = Math.abs(z - wz);
      const r = wheelRadius + 0.07;
      if (d < r) q = Math.max(q, wheelRadius + Math.sqrt(r * r - d * d));
    }
    return q;
  };
  const stripe = (z0: number, z1: number, lo: (z: number) => number, hi: (z: number) => number, color: number) => {
    const mat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.35, clearcoat: 0.8 });
    const at = (t: number) => z0 + (z1 - z0) * t;
    for (const side of [-1, 1] as const) put(carBody.flank(side, z0, z1, (t) => Math.min(hi(at(t)), over(at(t), lo(at(t)))), (t) => hi(at(t)), 0.009, 60, 8), mat);
  };
  const waist = (d: number) => (z: number) => carBody.belt(z) - d;
  if (isTaxi && !spec.plainLivery) {
    const low = () => groundClearance + 0.1;
    stripe(halfL * 0.36, halfL * 0.93, low, waist(0.03), 0xf97316);
    stripe(-halfL * 0.94, -halfL * 0.36, low, waist(0.03), 0xf97316);
  } else if (isTrotro) {
    stripe(-halfL * 0.95, halfL * 0.86, waist(0.2), waist(0.1), 0xdc2626);
    stripe(-halfL * 0.95, halfL * 0.86, waist(0.29), waist(0.2), 0xfacc15);
    stripe(-halfL * 0.95, halfL * 0.86, waist(0.38), waist(0.29), 0x16a34a);
  } else if (spec.isPolice) {
    stripe(-halfL * 0.28, halfL * 0.34, () => groundClearance + 0.11, waist(0.015), 0xf8fafc);
  }
  // bonnet and boot shut lines
  const hoodBack = carBody.windscreenZ + 0.07;
  if (!isTrotro) {
    const hx = halfW * 0.78;
    for (const side of [-1, 1]) put(carBody.deck(side * hx - 0.004, side * hx + 0.004, hoodBack, halfL * 0.93, 0.003, 1, 14), bodyTrimMat);
    put(carBody.deck(-hx, hx, halfL * 0.93 - 0.004, halfL * 0.93 + 0.004, 0.003, 14, 1), bodyTrimMat);
    put(carBody.deck(-hx, hx, hoodBack - 0.03, hoodBack, 0.004, 14, 1), bodyTrimMat);
    if (!isSuv) put(carBody.deck(-hx, hx, carBody.rearGlassZ - 0.06, carBody.rearGlassZ - 0.05, 0.003, 14, 1), bodyTrimMat);
    for (const wx of [-0.28, 0.3]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.018), bodyTrimMat);
      wiper.position.set(wx, carBody.top(carBody.windscreenZ - 0.09) + 0.012, carBody.windscreenZ - 0.07);
      wiper.rotation.z = -0.04;
      chassisGroup.add(wiper);
    }
  }

  if (isSport) {
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.055, 0.32), darkTrimMat);
    wingBlade.position.set(0, trunkY + 0.22, -halfL + 0.26);
    chassisGroup.add(wingBlade);
    for (const sx of [-0.54, 0.54]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.18), darkTrimMat);
      strut.position.set(sx, trunkY + 0.11, -halfL + 0.26);
      chassisGroup.add(strut);
    }
  } else if (isSuv) {
    roofRack(spec.length * 0.42, 3, chromeMat);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), matteRubberMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, groundClearance + 0.62, -halfL - 0.13);
    chassisGroup.add(spare);
  }

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7ed,
    emissiveIntensity: 2.1,
    roughness: 0.1,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  const lampHousingMat = new THREE.MeshPhysicalMaterial({ color: 0x20262e, metalness: 0.7, roughness: 0.12, clearcoat: 1 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.4, roughness: 0.2 });
  // lamps wrap around the corners of the nose
  const ly = isTrotro || isSuv ? g1 - 0.02 : noseTop - 0.03;
  const lh = isTrotro ? 0.2 : isSuv ? 0.17 : isSport ? 0.085 : 0.13;
  for (const side of [-1, 1]) {
    const x0 = side * (isSport ? halfW * 0.5 : gw + 0.03);
    const x1 = side * halfW * 0.965;
    const rise = isSport ? 0.09 : isTrotro ? 0 : 0.035;
    put(carBody.face(1, x0, x1, (t) => ly - lh + rise * t + (isSport ? 0.03 * (1 - t) : 0), (t) => ly + rise * t, 0.012, 14, 3), lampHousingMat);
    put(carBody.face(1, x0 + side * 0.02, x1, (t) => ly - lh + rise * t + 0.012 + (isSport ? 0.03 * (1 - t) : 0), (t) => ly - lh + rise * t + 0.03 + (isSport ? 0.03 * (1 - t) : 0), 0.017, 14, 1), headlightMat);
    put(carBody.face(1, x1 - side * 0.06, x1, (t) => ly - lh * 0.6 + rise, (t) => ly - lh * 0.15 + rise, 0.017, 3, 1), amberMat);
    for (const k of isSport ? [0.45] : [0.32, 0.66]) {
      const hx = x0 + (x1 - x0) * k * 0.72;
      const hl = new THREE.Mesh(new THREE.SphereGeometry(lh * 0.29, 14, 10), headlightMat);
      const probe = carBody.face(1, hx, hx + side * 0.01, flat(ly - lh * 0.45), flat(ly - lh * 0.4), 0, 1, 1).attributes.position;
      hl.scale.z = 0.5;
      hl.position.set(hx, ly - lh * 0.42 + rise * k, probe.getZ(0) + 0.012);
      chassisGroup.add(hl);
      headlightMeshes.push(hl);
    }
  }

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  // Rear light clusters: red tail lamp, white reversing lamp, amber indicator, high brake light
  const reverseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.15 });
  const ty = isTrotro ? carBody.belt(-halfL * 0.98) - 0.06 : isSuv ? carBody.belt(-halfL * 0.98) - 0.05 : carBody.belt(-halfL * 0.985) - 0.05;
  const th = isTrotro ? 0.34 : isSuv ? 0.3 : isSport ? 0.07 : 0.13;
  for (const side of [-1, 1]) {
    const x0 = side * halfW * (isTrotro || isSuv ? 0.76 : 0.42);
    const x1 = side * halfW * 0.965;
    put(carBody.face(-1, x0, x1, flat(ty - th), flat(ty), 0.012, 12, 3), taillightMat);
    put(carBody.face(-1, x0, x0 + side * halfW * 0.1, flat(ty - th * 0.8), flat(ty - th * 0.35), 0.017, 2, 1), reverseMat);
    put(carBody.face(-1, x1 - side * halfW * 0.16, x1, flat(ty - th * 0.45), flat(ty - th * 0.1), 0.017, 4, 1), amberMat);
    // reflectors low in the bumper
    put(carBody.face(-1, side * halfW * 0.66, side * halfW * 0.86, flat(groundClearance + 0.2), flat(groundClearance + 0.225), 0.012, 5, 1), taillightMat);
  }
  if (isSport) put(carBody.face(-1, -halfW * 0.44, halfW * 0.44, flat(ty - th * 0.62), flat(ty - th * 0.38), 0.012, 12, 1), taillightMat);
  put(carBody.face(-1, -halfW * 0.72, halfW * 0.72, flat(groundClearance + 0.07), flat(groundClearance + 0.2), 0.01, 14, 2), bodyTrimMat);
  if (!isTrotro) {
    const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.03), taillightMat);
    brakeLight.position.set(0, carBody.top(carBody.roofRearZ - 0.06) + 0.004, carBody.roofRearZ - 0.06);
    chassisGroup.add(brakeLight);
  }

  // Door mirrors on stalks, and exhaust tips
  const mz = isTrotro ? carBody.roofFrontZ + 0.35 : carBody.windscreenZ - 0.34;
  for (const side of [-1, 1]) {
    const my = carBody.belt(mz) + 0.09;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), isTrotro ? bodyTrimMat : paintMat);
    shell.scale.set(1.05, 0.72, 0.62);
    shell.position.set(side * (halfW + 0.075), my, mz);
    const mirrorFace = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), chromeMat);
    mirrorFace.scale.set(1.2, 0.8, 1);
    mirrorFace.rotation.y = Math.PI;
    mirrorFace.position.set(side * (halfW + 0.075), my, mz - 0.058);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.05), bodyTrimMat);
    stalk.position.set(side * (halfW - 0.01), my - 0.055, mz);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(isSport ? 0.052 : 0.034, isSport ? 0.052 : 0.034, 0.14, 14, 1, true), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * halfW * 0.55, groundClearance + 0.09, -halfL + 0.0);
    if (side < 0 || isSport) chassisGroup.add(pipe);
    chassisGroup.add(shell, mirrorFace, stalk);
  }

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (spec.isPolice) {
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.16), matteRubberMat);
    pushBar.position.set(0, groundClearance + 0.25, halfL + 0.08);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.28), darkTrimMat);
    barBase.position.set(0, roofY + 0.03, -halfL * 0.1);
    chassisGroup.add(pushBar, barBase);

    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 2.4 }),
    );
    sirenRed.position.set(-0.34, roofY + 0.09, -halfL * 0.1);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 2.4 }),
    );
    sirenBlue.position.set(0.34, roofY + 0.09, -halfL * 0.1);
    chassisGroup.add(sirenRed, sirenBlue);
  }

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, metalness: 0.02 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isSuv || isTrotro ? 0x9ca3af : isSport ? 0x27272a : 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.9,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.45, metalness: 0.75 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: isSport ? 0xdc2626 : 0x3f3f46, roughness: 0.5, metalness: 0.4 });
  const tireW = isSuv ? 0.27 : isSport ? 0.27 : 0.22;
  const R = wheelRadius;
  const rr = R * (isSport ? 0.72 : isTrotro ? 0.58 : 0.66);
  const turned = (pts: Array<[number, number]>, seg: number) => {
    const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg);
    g.rotateZ(-Math.PI / 2);
    return g;
  };
  const hw = tireW / 2;
  // tyre: bead, bulging sidewall, square shoulder, tread with grooves
  const tireGeo = turned(
    [[rr, -hw * 0.82], [rr * 1.06, -hw * 0.98], [R * 0.9, -hw * 1.03], [R * 0.975, -hw * 0.86], [R * 0.995, -hw * 0.5], [R * 0.975, -hw * 0.46], [R, -hw * 0.4], [R * 1.0, -hw * 0.06], [R * 0.978, 0], [R, hw * 0.06], [R, hw * 0.4], [R * 0.975, hw * 0.46], [R * 0.995, hw * 0.5], [R * 0.975, hw * 0.86], [R * 0.9, hw * 1.03], [rr * 1.06, hw * 0.98], [rr, hw * 0.82]],
    32,
  );
  const barrelGeo = turned([[rr * 0.97, -hw * 0.8], [rr * 0.9, -hw * 0.3], [rr * 0.9, hw * 0.5], [rr * 0.97, hw * 0.8]], 28);
  const spokes: THREE.BufferGeometry[] = [turned([[rr * 0.93, hw * 0.66], [rr * 1.0, hw * 0.86], [rr * 1.02, hw * 0.8]], 32), turned([[0.001, hw * 0.8], [rr * 0.13, hw * 0.78], [rr * 0.2, hw * 0.6], [rr * 0.2, 0]], 18)];
  const nSpoke = isSport ? 10 : isTrotro ? 12 : isSuv ? 6 : 5;
  for (let k = 0; k < nSpoke; k++) {
    for (const split of isSport || isTrotro ? [0] : [-0.13, 0.13]) {
      const wide = isTrotro ? 0.14 : isSport ? 0.075 : 0.085;
      const sp = new THREE.BoxGeometry(hw * 0.34, rr * 0.8, R * wide, 1, 4, 1);
      const q = sp.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const t = q.getY(i) / (rr * 0.8) + 0.5;
        // dished towards the hub, tapering outwards
        q.setX(i, q.getX(i) + hw * (0.5 + 0.2 * t * t));
        q.setZ(i, q.getZ(i) * (1.35 - 0.5 * t) + split * rr * t);
        q.setY(i, rr * (0.14 + 0.82 * t));
      }
      sp.rotateX((k / nSpoke) * Math.PI * 2);
      sp.computeVertexNormals();
      spokes.push(sp);
    }
  }
  const rimGeo = mergeGeometries(spokes.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    return n;
  }), false)!;
  const discGeo = turned([[R * 0.12, -0.012], [R * 0.52, -0.012], [R * 0.52, 0.012], [R * 0.12, 0.012]], 24);
  (rimMat as THREE.MeshStandardMaterial).side = THREE.DoubleSide;

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelOffsets: Array<[number, number, boolean]> = [
    [-halfW + hw + 0.012, halfL * 0.62, true],
    [halfW - hw - 0.012, halfL * 0.62, true],
    [-halfW + hw + 0.012, -halfL * 0.62, false],
    [halfW - hw - 0.012, -halfL * 0.62, false],
  ];

  for (const [wx, wz, isFront] of wheelOffsets) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wheelRadius, wz);
    const wheelSpinGroup = new THREE.Group();
    const outer = Math.sign(wx) || 1;
    const tyre = new THREE.Mesh(tireGeo, tireMat);
    tyre.castShadow = !isSoftwareGl;
    const face = new THREE.Mesh(rimGeo, rimMat);
    if (outer < 0) face.rotation.y = Math.PI;
    wheelSpinGroup.add(tyre, new THREE.Mesh(barrelGeo, rimMat), face, new THREE.Mesh(discGeo, discMat));
    steerPivot.add(wheelSpinGroup);
    // Brake caliper does not spin with the wheel
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, wheelRadius * 0.3, wheelRadius * 0.24), caliperMat);
    caliper.position.set(outer * 0.0, wheelRadius * 0.32, -wheelRadius * 0.22);
    steerPivot.add(caliper);
    root.add(steerPivot);
    wheels.push(wheelSpinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  mergeByMaterial(chassisGroup, new Set<THREE.Object3D>([...headlightMeshes, driverHead, bodyMesh]));
  root.add(createContactShadowDisc(shadowTex, spec.width * 0.68, spec.length * 0.58, 0.58));
  const headlightBeam = createHeadlightBeamMesh(halfL + 0.05, spec.width * 1.95, 8.6);
  root.add(headlightBeam);

  const targetMarker = createTargetMarker(spec.height + 0.95);
  root.add(targetMarker);
  const lockMarker = createLockMarker(0.24, Math.max(spec.width, spec.length) * 0.44);
  root.add(lockMarker);

  return {
    group: root,
    wheels,
    frontSteerPivots,
    headlightMeshes,
    headlightBeam,
    taillightMat,
    paintMat,
    sirenRed,
    sirenBlue,
    driverHead,
    chassisGroup,
    targetMarker,
    lockMarker,
  };
}

// Fully Articulated 3D-Designed Character with Headgear, Outfits, Gold Chains, Backpacks, Beards & Weapons
export type HairStyle = 'short' | 'buzz' | 'afro' | 'long' | 'ponytail' | 'bun' | 'bald' | 'braids';

/** Optional body & styling variation so crowds read as different real people. */
export interface CharacterLook {
  female?: boolean;
  /** Overall height multiplier (1 = ~1.78 m). */
  height?: number;
  /** Width multiplier for torso & limbs (0.9 slim .. 1.15 heavy). */
  build?: number;
  hairStyle?: HairStyle;
  shoeColor?: number;
  beltColor?: number;
  /** Skirt or dress instead of trousers (legs show skin / tights). */
  skirt?: boolean;
  longSleeves?: boolean;
  hasBeard?: boolean;
  eyeColor?: number;
  /** Which person of the crowd: the same number always gives the same one. */
  seed?: number;
  culture?: string;
  role?: 'civilian' | 'uniform' | 'tough';
  /** One particular person, by the id in scripts/build-human-models.mjs. */
  body?: string;
  /** Mesh detail for the realistic body: 'hi' for leads, 'lo' for crowds. */
  detail?: 'hi' | 'lo';
}

/** Body look for a playable character profile (female shape & hairstyle). */
export function lookForProfile(p: { female?: boolean; hairStyle?: HairStyle; outfitStyle?: string }): CharacterLook {
  return {
    female: Boolean(p.female),
    hairStyle: p.hairStyle ?? (p.female ? 'long' : 'short'),
    height: p.female ? 0.95 : 1,
    longSleeves: p.outfitStyle !== 'tunic' && p.outfitStyle !== 'kente-robe',
    detail: 'hi',
  };
}

export function createCharacterMesh(
  shadowTex: THREE.CanvasTexture,
  shirtColor: number,
  pantsColor: number,
  skinColor = 0x6f4329,
  hairColor = 0x18181b,
  hasSunglasses = true,
  accentColor = 0xfacc15,
  look: CharacterLook = {},
): CharacterRig {
  const female = Boolean(look.female);
  const build = look.build ?? 1;
  const root = new THREE.Group();
  if (look.height && look.height !== 1) root.scale.setScalar(look.height);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: look.shoeColor ?? 0x2b211b, roughness: 0.5 });
  const beltMat = new THREE.MeshStandardMaterial({ color: look.beltColor ?? 0x2a1d14, roughness: 0.55, metalness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(female ? 0x9f1239 : 0x7f1d1d), female ? 0.5 : 0.35),
    roughness: female ? 0.35 : 0.6,
  });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: look.eyeColor ?? 0x2b1a10, roughness: 0.2 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.25 });
  const headgearMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55, metalness: 0.2 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.18 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(female ? 0.32 : 0.35, 0.18, female ? 0.19 : 0.22), look.skirt ? shirtMat : pantsMat);
  pelvis.position.y = -0.04;
  hips.add(pelvis);
  if (female) {
    // Rounded hips & seat give a feminine hourglass silhouette
    const hipShape = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), look.skirt ? shirtMat : pantsMat);
    hipShape.scale.set(1.0 * build, 0.66, 0.6);
    hipShape.position.set(0, -0.04, -0.03);
    hipShape.castShadow = true;
    hips.add(hipShape);
  }

  const torso = new THREE.Group();
  hips.add(torso);

  // Tapered torso: broad shoulders narrowing to the waist (narrower shoulders for women)
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(female ? 0.185 : 0.235, female ? 0.142 : 0.18, 0.52, 14),
    shirtMat,
  );
  chest.scale.set(build, 1, 0.64 * (0.85 + build * 0.15));
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);

  if (female) {
    // Bust, shaped under the shirt
    for (const side of [-1, 1]) {
      const breast = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), shirtMat);
      breast.scale.set(1.0, 0.86, 0.78);
      breast.position.set(side * 0.068 * build, 0.335, 0.088);
      breast.castShadow = true;
      torso.add(breast);
    }
  }
  // Leather belt with a metal buckle at the waistline
  const sash = new THREE.Mesh(new THREE.BoxGeometry((female ? 0.31 : 0.37) * build, 0.045, (female ? 0.21 : 0.245) * (0.85 + build * 0.15)), beltMat);
  sash.position.y = 0.02;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.035, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.85, roughness: 0.25 }),
  );
  buckle.position.set(0, 0.02, (female ? 0.107 : 0.125) * (0.85 + build * 0.15));
  // Shirt button placket & hem so the top reads as clothing
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.36, 0.006),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(shirtColor).multiplyScalar(0.78), roughness: 0.8 }),
  );
  placket.position.set(0, 0.24, 0.137 * (0.85 + build * 0.15));
  placket.visible = !female;
  torso.add(placket);
  sash.visible = !look.skirt;
  buckle.visible = !look.skirt;
  torso.add(sash, buckle);
  // Shoulder caps so the arms join the torso naturally
  for (const side of [-1, 1]) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), shirtMat);
    shoulderCap.scale.set(1.1, 0.75, 0.9);
    shoulderCap.position.set(side * (female ? 0.19 : 0.215) * build, 0.47, 0);
    torso.add(shoulderCap);
  }

  // Jacket / Hoodie raised collar
  const collarMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.042, 8, 14),
    accentMat,
  );
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.set(0, 0.5, 0);
  collarMesh.visible = false;
  torso.add(collarMesh);

  // Royal Kente / Tunic lower drape skirt
  const robeSkirtMesh = new THREE.Mesh(
    female
      ? new THREE.CylinderGeometry(0.19, 0.3, 0.62, 16, 1, true)
      : new THREE.CylinderGeometry(0.2, 0.25, 0.34, 12),
    accentMat,
  );
  robeSkirtMesh.scale.set(1.05, 1, female ? 0.78 : 0.68);
  robeSkirtMesh.position.y = female ? -0.22 : -0.08;
  if (female) (robeSkirtMesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  robeSkirtMesh.visible = false;
  torso.add(robeSkirtMesh);

  // Gold Chain & Medallion
  const chainMesh = new THREE.Group();
  const chainRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), goldMat);
  chainRing.rotation.x = Math.PI * 0.42;
  chainRing.position.set(0, 0.42, 0.06);
  const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat);
  medallion.scale.set(1, 1, 0.4);
  medallion.position.set(0, 0.32, 0.15);
  chainMesh.add(chainRing, medallion);
  chainMesh.visible = false;
  torso.add(chainMesh);

  // Tactical / Explorer Backpack
  const backpackMesh = new THREE.Group();
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.16), packMat);
  packBody.position.set(0, 0.28, -0.19);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), accentMat);
  packPocket.position.set(0, 0.2, -0.28);
  backpackMesh.add(packBody, packPocket);
  backpackMesh.visible = false;
  torso.add(backpackMesh);

  // Fitted plate carrier that follows the torso taper (and the bust on women)
  const armorVest = new THREE.Mesh(
    new THREE.CylinderGeometry(female ? 0.2 : 0.25, female ? 0.16 : 0.2, 0.4, 14),
    vestMat,
  );
  armorVest.scale.set(build, 1, 0.7 * (0.85 + build * 0.15));
  armorVest.position.y = 0.27;
  if (female) {
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 9), vestMat);
      cup.scale.set(1.0 / build, 0.86, 0.8 / (0.7 * (0.85 + build * 0.15)));
      cup.position.set((side * 0.068 * build) / build, 0.065, 0.1 / (0.7 * (0.85 + build * 0.15)));
      armorVest.add(cup);
    }
  }
  const vestStrap = new THREE.Mesh(new THREE.BoxGeometry(female ? 0.27 : 0.34, 0.035, 0.02), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }));
  vestStrap.position.set(0, -0.08, 0.135 / (0.7 * (0.85 + build * 0.15)));
  armorVest.add(vestStrap);
  armorVest.visible = false;
  torso.add(armorVest);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.52;
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(female ? 0.048 : 0.06, female ? 0.056 : 0.07, female ? 0.12 : 0.1, 10), skinMat);
  neck.position.y = 0.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), skinMat);
  head.scale.set(female ? 0.9 : 0.94, 1.1, 1.02);
  head.position.y = 0.15;
  head.castShadow = true;
  // Jaw / chin gives the face a real profile
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), skinMat);
  jaw.scale.set(female ? 0.92 : 1.05, 0.75, 0.95);
  jaw.position.set(0, 0.07, 0.025);
  // Face: eyes (sclera + iris), brows, nose, lips and ears
  const face = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.021 : 0.019, 10, 8), scleraMat);
    eye.scale.set(1.25, 0.8, 0.6);
    eye.position.set(side * 0.047, 0.168, 0.118);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 8, 8), irisMat);
    iris.position.set(side * 0.047, 0.168, 0.1295);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, female ? 0.008 : 0.012, 0.014), hairMat);
    brow.position.set(side * 0.048, 0.197, 0.122);
    brow.rotation.z = side * -0.08;
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.42, 1.0, 0.72);
    ear.position.set(side * 0.128, 0.155, 0.0);
    face.add(eye, iris, brow, ear);
    if (female) {
      // Eyelashes, arched brows and earrings
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.007, 0.012), lashMat);
      lash.position.set(side * 0.049, 0.182, 0.125);
      lash.rotation.z = side * -0.12;
      const lashFlick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.01), lashMat);
      lashFlick.position.set(side * 0.077, 0.186, 0.118);
      lashFlick.rotation.z = side * -0.6;
      brow.position.y = 0.203;
      brow.rotation.z = side * -0.18;
      const earring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), goldMat);
      earring.position.set(side * 0.13, 0.112, 0.004);
      earring.rotation.y = Math.PI / 2;
      face.add(lash, lashFlick, earring);
    }
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(female ? 0.016 : 0.02, female ? 0.05 : 0.06, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.42;
  nose.position.set(0, 0.142, 0.138);
  const nostrils = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skinMat);
  nostrils.scale.set(1.1, 0.6, 0.7);
  nostrils.position.set(0, 0.124, 0.135);
  const lips = new THREE.Mesh(
    female ? new THREE.CapsuleGeometry(0.0085, 0.036, 3, 8) : new THREE.BoxGeometry(0.052, 0.014, 0.012),
    lipMat,
  );
  if (female) {
    lips.rotation.z = Math.PI / 2;
    lips.scale.set(1, 1, 0.75);
  }
  lips.position.set(0, 0.093, 0.122);
  lips.name = 'lips';
  face.add(nose, nostrils, lips);
  // Cheekbones and chin for a more sculpted face
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
    cheek.scale.set(1, 0.7, 0.6);
    cheek.position.set(side * 0.072, 0.135, 0.095);
    face.add(cheek);
  }
  const chin = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.032 : 0.04, 10, 8), skinMat);
  chin.scale.set(1.1, 0.8, 0.8);
  chin.position.set(0, 0.06, 0.1);
  face.add(chin);
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairMesh.scale.set(0.97, 1.08, 1.04);
  hairMesh.position.set(0, 0.175, -0.018);
  // Extra hair volume for the chosen hairstyle (follows hairMesh visibility)
  const hairStyle: HairStyle = look.hairStyle ?? (female ? 'long' : 'short');
  const hairExtras = new THREE.Group();
  if (hairStyle === 'buzz') {
    hairMesh.scale.set(0.95, 1.02, 1.0);
    hairMesh.position.set(0, 0.165, -0.012);
  } else if (hairStyle === 'afro') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), hairMat);
    puff.scale.set(1.0, 0.92, 1.0);
    puff.position.set(0, 0.23, -0.03);
    hairExtras.add(puff);
  } else if (hairStyle === 'long' || hairStyle === 'braids') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, hairStyle === 'braids' ? 0.42 : 0.34, 0.07), hairMat);
    back.position.set(0, 0.03, -0.1);
    hairExtras.add(back);
    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.09), hairMat);
      sideLock.position.set(side * 0.125, 0.09, -0.03);
      hairExtras.add(sideLock);
    }
  } else if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.24, 8), hairMat);
    tail.position.set(0, 0.12, -0.17);
    tail.rotation.x = 0.35;
    hairExtras.add(tail);
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), hairMat);
    bun.position.set(0, 0.29, -0.09);
    hairExtras.add(bun);
  } else if (hairStyle === 'bald') {
    hairMesh.scale.setScalar(0.001);
  }
  headGroup.add(neck, head, jaw, face, hairMesh, hairExtras);

  const beardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.1, 0.13),
    hairMat,
  );
  beardMesh.position.set(0, 0.065, 0.075);
  beardMesh.scale.set(1, 0.85, 0.9);
  beardMesh.visible = Boolean(look.hasBeard) && !female;
  headGroup.add(beardMesh);

  const shadesMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.23, 0.055, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.78, roughness: 0.08 }),
  );
  shadesMesh.position.set(0, 0.168, 0.128);
  shadesMesh.visible = hasSunglasses;
  headGroup.add(shadesMesh);

  // Alien Antennae + Glossy Black Almond Eyes (shown cleanly for Lunar Aliens)
  const alienGroup = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.08, metalness: 0.85 });
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
    eye.scale.set(0.85, 1.35, 0.55);
    eye.position.set(side * 0.065, 0.165, 0.118);
    eye.rotation.z = side * -0.28;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.2, 6), skinMat);
    stalk.position.set(side * 0.07, 0.34, -0.01);
    stalk.rotation.z = side * -0.25;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), orbMat);
    orb.position.set(side * 0.1, 0.44, -0.01);
    alienGroup.add(eye, stalk, orb);
  }
  alienGroup.visible = false;
  headGroup.add(alienGroup);

  // 3D Headgear Library (Cap, Headwrap, Beret, Kufi, Crown, Helmet, Hood)
  const capGroup = new THREE.Group();
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    headgearMat,
  );
  capDome.position.set(0, 0.18, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.16), headgearMat);
  capBrim.position.set(0, 0.21, 0.14);
  capGroup.add(capDome, capBrim);

  const headwrapGroup = new THREE.Group();
  const wrapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.148, 0.16, 12), headgearMat);
  wrapBase.position.set(0, 0.25, -0.01);
  const wrapKnot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), goldMat);
  wrapKnot.position.set(0.06, 0.31, 0.09);
  headwrapGroup.add(wrapBase, wrapKnot);

  const beretGroup = new THREE.Group();
  const beretDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.15, 0.075, 12), headgearMat);
  beretDisc.position.set(0.02, 0.265, 0);
  beretDisc.rotation.z = -0.18;
  const beretBadge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), goldMat);
  beretBadge.position.set(0.05, 0.26, 0.155);
  beretGroup.add(beretDisc, beretBadge);

  const kufiGroup = new THREE.Group();
  const kufiBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.152, 0.12, 12), headgearMat);
  kufiBody.position.set(0, 0.25, 0);
  const kufiBand = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.03, 12), goldMat);
  kufiBand.position.set(0, 0.22, 0);
  kufiGroup.add(kufiBody, kufiBand);

  const crownGroup = new THREE.Group();
  const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.09, 10), goldMat);
  crownRing.position.set(0, 0.255, 0);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 4), goldMat);
    spike.position.set(Math.sin(a) * 0.13, 0.32, Math.cos(a) * 0.13);
    crownGroup.add(spike);
  }
  crownGroup.add(crownRing);

  const helmetGroup = new THREE.Group();
  const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), headgearMat);
  helmShell.position.set(0, 0.17, 0);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.085, 0.11),
    new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.08, clearcoat: 1 }),
  );
  visor.position.set(0, 0.18, 0.125);
  helmetGroup.add(helmShell, visor);

  const hoodGroup = new THREE.Group();
  const hoodShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
    headgearMat,
  );
  hoodShell.position.set(0, 0.175, -0.02);
  hoodGroup.add(hoodShell);

  const headgearMeshes: Record<string, THREE.Object3D> = {
    cap: capGroup,
    headwrap: headwrapGroup,
    beret: beretGroup,
    kufi: kufiGroup,
    crown: crownGroup,
    helmet: helmetGroup,
    hood: hoodGroup,
  };
  Object.values(headgearMeshes).forEach((m) => {
    m.visible = false;
    headGroup.add(m);
  });

  const makeArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * (female ? 0.225 : 0.25) * build, 0.45, 0);
    const limbW = (female ? 0.88 : 1) * build;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.07 * limbW, 10, 8), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * limbW, 0.05 * limbW, 0.25, 10), shirtMat);
    upperArm.position.y = -0.12;
    // Short sleeves end at mid upper arm; bare skin below unless long sleeves
    const sleeveMat = look.longSleeves ? shirtMat : skinMat;
    if (!look.longSleeves) {
      const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * limbW, 0.047 * limbW, 0.1, 10), skinMat);
      bicep.position.y = -0.2;
      armPivot.add(bicep);
      upperArm.scale.y = 0.62;
      upperArm.position.y = -0.075;
    }
    armPivot.add(shoulder, upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.24, 0);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046 * limbW, 8, 8), sleeveMat);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * limbW, 0.036 * limbW, 0.23, 10), sleeveMat);
    forearm.position.y = -0.12;
    // Hand: palm, curled fingers and a thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.255, 0.0);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.032), skinMat);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.05, 0.03), skinMat);
    fingers.position.set(0, -0.055, 0.012);
    fingers.rotation.x = 0.55;
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.022), skinMat);
    thumb.position.set(-side * 0.038, -0.012, 0.022);
    thumb.rotation.z = side * 0.4;
    hand.add(palm, fingers, thumb);
    forearmPivot.add(elbow, forearm, hand);

    armPivot.add(forearmPivot);
    torso.add(armPivot);
    return { armPivot, forearmPivot };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  const makeLeg = (side: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (female ? 0.11 : 0.1) * build, -0.04, 0);
    const legMat = look.skirt ? skinMat : pantsMat;
    const legW = (female ? 0.92 : 1) * build;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * legW, 0.062 * legW, 0.4, 10), legMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.4, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.06 * legW, 8, 8), legMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * legW, 0.045 * legW, 0.4, 10), legMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    // Shoe: sole + rounded upper
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.03, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }),
    );
    sole.position.set(0, -0.465, 0.045);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.15, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1, 1, 0.85);
    shoe.position.set(0, -0.425, 0.05);
    shinPivot.add(knee, shin, sole, shoe);
    if (female) {
      // Slim ankle and a low block heel
      shoe.scale.set(0.82, 0.9, 0.78);
      sole.scale.set(0.82, 1, 0.9);
      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), sole.material);
      heel.position.set(0, -0.455, -0.055);
      shinPivot.add(heel);
      sole.position.y = -0.455;
      sole.rotation.x = -0.12;
    }

    legPivot.add(shinPivot);
    hips.add(legPivot);
    return { legPivot, shinPivot };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  if (look.skirt) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.42, 14, 1, true), pantsMat);
    (skirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    skirt.scale.set(1, 1, 0.75);
    skirt.position.y = -0.2;
    skirt.castShadow = true;
    hips.add(skirt);
  }

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.25, 0.02);
  weaponGroup.rotation.x = Math.PI * 0.48;

  // made when first drawn from the holster: most people never carry any of them
  const held: Partial<Record<WeaponId, THREE.Object3D>> = {};
  const makeBomb = () => {
    const bombMesh = new THREE.Group();
    const c4Block = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
    );
    c4Block.position.set(0, 0.04, 0.12);
    const c4Strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.04, 0.23),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }),
    );
    c4Strap.position.set(0, 0.04, 0.12);
    const timerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.8 }),
    );
    timerLed.position.set(0, 0.13, 0.12);
    bombMesh.add(c4Block, c4Strap, timerLed);
    return bombMesh;
  };
  const makeHeld = (weapon: WeaponId): THREE.Object3D | null => {
    if (weapon === 'bomb') return makeBomb();
    if (weapon === 'pistol' || weapon === 'smg' || weapon === 'shotgun' || weapon === 'rifle') return gunTemplates()[weapon].clone();
    return null;
  };

  rightA.forearmPivot.add(weaponGroup);

  const rigHolder: { rig: CharacterRig | null } = { rig: null };
  const setWeapon = (weapon: WeaponId) => {
    if (rigHolder.rig) rigHolder.rig.heldWeapon = weapon;
    if (!held[weapon]) {
      const m = makeHeld(weapon);
      if (m) {
        held[weapon] = m;
        weaponGroup.add(m);
      }
    }
    for (const k in held) held[k as WeaponId]!.visible = k === weapon;
  };
  setWeapon('fists');

  const applyProfile: CharacterRig['applyProfile'] = (p) => {
    shirtMat.color.setHex(p.shirtColor);
    pantsMat.color.setHex(p.pantsColor);
    accentMat.color.setHex(p.accentColor);
    skinMat.color.setHex(p.skinColor);
    hairMat.color.setHex(p.hairColor);
    headgearMat.color.setHex(p.headgearColor);
    const alien = Boolean(p.isAlien);
    alienGroup.visible = alien;
    shadesMesh.visible = !alien && p.hasSunglasses && p.headgear !== 'helmet';
    chainMesh.visible = !alien && p.hasChain;
    backpackMesh.visible = p.hasBackpack;
    beardMesh.visible = !alien && p.hasBeard && p.headgear !== 'helmet';
    robeSkirtMesh.visible = p.outfitStyle === 'kente-robe' || p.outfitStyle === 'tunic';
    collarMesh.visible = p.outfitStyle === 'jacket' || p.outfitStyle === 'hoodie' || p.outfitStyle === 'racing-suit';
    hairMesh.visible = !alien && p.headgear !== 'helmet' && p.headgear !== 'hood';
    const longHair = hairStyle === 'ponytail' || hairStyle === 'long' || hairStyle === 'braids';
    hairExtras.visible = hairMesh.visible && ((p.headgear !== 'cap' && p.headgear !== 'beret') || longHair);
    face.visible = !alien;
    Object.entries(headgearMeshes).forEach(([k, mesh]) => {
      mesh.visible = !alien && k === p.headgear;
    });
    torso.scale.set(p.buildScale, 1, p.buildScale > 1 ? 1.04 : 0.96);
  };

  root.add(createContactShadowDisc(shadowTex, 0.44, 0.44, 0.48));

  const targetMarker = createTargetMarker(2.25);
  root.add(targetMarker);
  const lockMarker = createLockMarker(0.18, 0.62);
  root.add(lockMarker);

  const rig: CharacterRig = {
    group: root,
    hips,
    torso,
    headGroup,
    leftLeg: leftL.legPivot,
    rightLeg: rightL.legPivot,
    leftShin: leftL.shinPivot,
    rightShin: rightL.shinPivot,
    leftArm: leftA.armPivot,
    rightArm: rightA.armPivot,
    leftForearm: leftA.forearmPivot,
    rightForearm: rightA.forearmPivot,
    shirtMat,
    pantsMat,
    skinMat,
    hairMat,
    accentMat,
    headgearMat,
    shadesMesh,
    armorVest,
    chainMesh,
    backpackMesh,
    beardMesh,
    collarMesh,
    robeSkirtMesh,
    headgearMeshes,
    hairMesh,
    alienGroup,
    weaponGroup,
    targetMarker,
    lockMarker,
    setWeapon,
    heldWeapon: 'fists',
    applyProfile: (p) => {
      applyProfile(p);
      const body = realisticBodyOf(rig);
      alienRigs[p.isAlien ? 'add' : 'delete'](rig);
      if (!body) return;
      if (p.isAlien) {
        body.setEnabled(false);
        applyProfile(p);
      } else {
        body.setEnabled(true);
      }
    },
  };
  rigHolder.rig = rig;
  // Swap the block body for a realistic skinned one (loads once, then attaches)
  queueMicrotask(() => {
    if (alienRigs.has(rig)) return;
    attachRealisticBody(rig, {
      female,
      detail: look.detail ?? 'lo',
      shoeColor: look.shoeColor,
      body: look.body,
      seed: look.seed,
      culture: look.culture,
      role: look.role ?? 'tough',
      skip: () => alienRigs.has(rig),
    });
  });
  return rig;
}

const alienRigs = new WeakSet<CharacterRig>();

let gunCache: { pistol: THREE.Group; smg: THREE.Group; shotgun: THREE.Group; rifle: THREE.Group } | null = null;
/** Gun models are built once and shared (geometry and materials) by every character. */
function gunTemplates() {
  if (!gunCache) {
    const m = makeGunMats();
    gunCache = { pistol: buildPistol(m), smg: buildSmg(m), shotgun: buildShotgun(m), rifle: buildRifle(m) };
  }
  return gunCache;
}

/** Box whose UVs are scaled to world size so a tiling facade keeps real proportions on every face. */
function facadeBoxGeometry(w: number, h: number, d: number, tileW: number, tileH: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tileW, (uv.getY(i) * dims[f][1]) / tileH);
    }
  }
  uv.needsUpdate = true;
  return g;
}

/** Triangular gable roof prism running along X. */
function gableRoofGeometry(w: number, d: number, rise: number, overhang = 0.35): THREE.ExtrudeGeometry {
  const half = d * 0.5 + overhang;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w + overhang * 2, bevelEnabled: false });
  geo.translate(0, 0, -(w + overhang * 2) * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function shadeHex(hex: number, hueShift: number, lightShift: number): number {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL((hsl.h + hueShift + 1) % 1, hsl.s, Math.max(0.08, Math.min(0.92, hsl.l + lightShift)));
  return c.getHex();
}

export function createBuildingGroup(
  b: BuildingCollider,
  textures: WorldTextureSet,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const baseY = b.baseY ?? 0;
  group.position.set(cx, baseY, cz);

  if (b.style === 'landmark' && b.landmark) {
    group.add(createLandmarkMesh(b.landmark as LandmarkKind, w, d, b.height, isSoftwareGl));
    return group;
  }

  // Helper: attach glowing green entry portal or Respray Garage bay if interactive
  const addDoorMarker = () => {
    if (!b.enterable && b.shopType !== 'garage') {
      addPorticos(group, b);
      return;
    }
    if (b.doorX === undefined || b.doorZ === undefined) return;
    const lx = b.doorX - cx;
    const lz = b.doorZ - cz;
    const markerColor = b.shopType === 'garage' ? 0x22c55e : b.shopType === 'bank' ? 0xfbbf24 : 0x10b981;
    const mat = new THREE.MeshBasicMaterial({
      color: markerColor,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 20), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, 0.16, lz);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 3.2, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: markerColor, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    pillar.position.set(lx, 1.6, lz);
    group.add(ring, pillar);
  };

  if (buildArchitecture(group, b, textures, isSoftwareGl)) {
    addDoorMarker();
    return group;
  }

  if (b.style === 'church') {
    const creamMat = new THREE.MeshStandardMaterial({
      color: b.color,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.05,
      roughness: 0.58,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, bumpMap: textures.stuccoBump, bumpScale: 0.06, roughness: 0.82 });

    const steps = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.8, d * 0.98), stoneMat);
    steps.position.y = 0.4;
    const naveH = Math.max(6.2, b.height * 0.52);
    const nave = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, naveH, d * 0.82), creamMat);
    nave.position.y = 0.8 + naveH * 0.5;
    nave.castShadow = !isSoftwareGl;
    nave.receiveShadow = true;

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.35, d * 0.86), stoneMat);
    cornice.position.y = 0.8 + naveH;

    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.64, 3.8, 4), roofMat);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.position.y = 0.8 + naveH + 1.9;

    const stainedGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.838, naveH * 0.48, d * 0.56), glassMat);
    stainedGlass.position.y = 0.8 + naveH * 0.55;

    // Tall Bell Steeple & Spire with Louvered Belfry + 3D Cross
    const towerW = Math.min(w, d) * 0.34;
    const towerH = Math.max(10.5, b.height * 0.88);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, towerW), creamMat);
    tower.position.set(0, towerH * 0.5, 0);
    tower.castShadow = !isSoftwareGl;

    const belfryRing = new THREE.Mesh(new THREE.BoxGeometry(towerW * 1.12, 1.1, towerW * 1.12), stoneMat);
    belfryRing.position.set(0, towerH - 1.1, 0);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.72, 4.8, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, towerH + 2.4, 0);

    const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.32), goldMat);
    crossVert.position.set(0, towerH + 6.1, 0);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.3, 0.3), goldMat);
    crossBar.position.set(0, towerH + 6.65, 0);

    group.add(steps, nave, cornice, naveRoof, stainedGlass, tower, belfryRing, spire, crossVert, crossBar);
    addDoorMarker();
    return group;
  }

  if (b.style === 'modern') {
    // International & Regional Airport Passenger Terminal (e.g. Kotoka Terminal 3)
    const concourseMat = new THREE.MeshStandardMaterial({
      color: b.color,
      roughness: 0.38,
      metalness: 0.42,
    });
    const wingRoofMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.58,
      roughness: 0.24,
      clearcoat: 0.6,
    });
    const curtainGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      map: textures.skyscraperMap,
      emissive: 0xfef3c7,
      emissiveMap: textures.skyscraperEmissive,
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 0.9,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 0.9, d + 2.4), steelMat);
    plinth.position.y = 0.45;
    plinth.receiveShadow = true;

    const mainH = Math.max(9.5, b.height * 0.74);
    const hallCore = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, mainH, d * 0.82), concourseMat);
    hallCore.position.y = 0.9 + mainH * 0.5;
    hallCore.castShadow = !isSoftwareGl;
    hallCore.receiveShadow = true;

    const glassCurtain = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, mainH * 0.76, d * 0.85), curtainGlassMat);
    glassCurtain.position.y = 0.9 + mainH * 0.46;

    // Iconic Sweeping Wing Roof Canopy & Accent Fascia
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(w + 5.0, 1.15, d + 6.5), wingRoofMat);
    roofDeck.position.y = 0.9 + mainH + 0.55;
    roofDeck.castShadow = !isSoftwareGl;
    const roofAccent = new THREE.Mesh(new THREE.BoxGeometry(w + 5.15, 0.34, d + 6.65), accentMat);
    roofAccent.position.y = 0.9 + mainH + 0.15;

    // Departure/Arrival Colonnade Pillars
    const colCount = Math.max(3, Math.floor(d / 14));
    for (let i = 0; i < colCount; i++) {
      const czOff = -d * 0.38 + (i / Math.max(1, colCount - 1)) * (d * 0.76);
      for (const sx of [-w * 0.5 - 1.3, w * 0.5 + 1.3]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, mainH + 0.6, 8), wingRoofMat);
        pillar.position.set(sx, 0.9 + (mainH + 0.6) * 0.5, czOff);
        group.add(pillar);
      }
    }

    // Two Elevated Boarding Jetbridges extending toward the Runway Apron side (+X)
    for (const jz of [-d * 0.24, d * 0.24]) {
      const jetway = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.2, 2.4), wingRoofMat);
      jetway.position.set(w * 0.5 + 4.1, 4.4, jz);
      const jetDock = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.8), steelMat);
      jetDock.position.set(w * 0.5 + 8.6, 4.3, jz);
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8), steelMat);
      support.position.set(w * 0.5 + 6.5, 2.1, jz);
      group.add(jetway, jetDock, support);
    }

    group.add(plinth, hallCore, glassCurtain, roofDeck, roofAccent);
    addDoorMarker();
    return group;
  }

  if (b.style === 'monument') {
    // Air Traffic Control Tower & Aviation Radar Spire
    const concreteMat = new THREE.MeshStandardMaterial({
      color: b.color,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.04,
      roughness: 0.62,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.32 });
    const cabGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.38,
      metalness: 0.22,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.8,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 3.2, d * 0.94), darkSteelMat);
    base.position.y = 1.6;
    const shaftH = Math.max(18, b.height - 6.5);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.24, Math.min(w, d) * 0.34, shaftH, 8),
      concreteMat,
    );
    shaft.position.y = 3.2 + shaftH * 0.5;
    shaft.castShadow = !isSoftwareGl;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.48, Math.min(w, d) * 0.26, 2.4, 10),
      darkSteelMat,
    );
    collar.position.y = 3.2 + shaftH + 1.0;

    // Angled 360° Air Traffic Control Cab
    const cab = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.58, Math.min(w, d) * 0.44, 3.2, 10),
      cabGlassMat,
    );
    cab.position.y = 3.2 + shaftH + 3.6;

    const cabRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.62, Math.min(w, d) * 0.6, 0.7, 10),
      whiteMat,
    );
    cabRoof.position.y = 3.2 + shaftH + 5.4;

    const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4.2, 8), darkSteelMat);
    radarMast.position.y = 3.2 + shaftH + 7.6;
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 0.45), whiteMat);
    radarDish.position.y = 3.2 + shaftH + 9.4;

    for (const bx of [-Math.min(w, d) * 0.5, Math.min(w, d) * 0.5]) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
      beacon.position.set(bx, 3.2 + shaftH + 5.9, 0);
      group.add(beacon);
    }

    group.add(base, shaft, collar, cab, cabRoof, radarMast, radarDish);
    addDoorMarker();
    return group;
  }

  if (b.style === 'industrial') {
    // Barrel-Vaulted Aviation Maintenance Hangar
    const claddingMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.48,
      metalness: 0.46,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      roughness: 0.42,
      metalness: 0.55,
    });
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const floodMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 2.1,
    });

    const wallH = Math.max(6.4, b.height * 0.62);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), claddingMat);
    hall.position.y = wallH * 0.5;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;

    // Arched metal hangar roof along X or Z depending on longest side
    const archGeo = new THREE.CylinderGeometry(
      Math.min(w, d) * 0.5,
      Math.min(w, d) * 0.5,
      Math.max(w, d) + 0.6,
      14,
      1,
      false,
      0,
      Math.PI,
    );
    if (w >= d) {
      archGeo.rotateZ(Math.PI / 2);
      archGeo.rotateX(-Math.PI / 2);
    } else {
      archGeo.rotateX(Math.PI / 2);
      archGeo.rotateZ(Math.PI / 2);
    }
    const archRoof = new THREE.Mesh(archGeo, roofMat);
    archRoof.position.y = wallH;
    archRoof.scale.set(1, 0.55, 1);

    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, wallH * 0.78, d * 0.72), bayMat);
    bayDoor.position.y = wallH * 0.39;
    const bayLightBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.32, d * 0.74), floodMat);
    bayLightBar.position.y = wallH * 0.82;

    group.add(hall, archRoof, bayDoor, bayLightBar);
    addDoorMarker();
    return group;
  }

  if (b.style === 'arch') {
    // Black Star Independence Arch Monument (Accra)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.04,
      roughness: 0.48,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      metalness: 0.7,
      roughness: 0.22,
    });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 12, d * 0.26), stoneMat);
    p1.position.set(0, 6, -d * 0.32);
    p1.castShadow = !isSoftwareGl;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 12, d * 0.26), stoneMat);
    p2.position.set(0, 6, d * 0.32);
    p2.castShadow = !isSoftwareGl;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 4.2, d * 0.95), stoneMat);
    lintel.position.set(0, 14, 0);
    lintel.castShadow = !isSoftwareGl;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), goldMat);
    star.position.set(0, 18.6, 0);
    star.scale.set(0.45, 1.15, 1.15);
    group.add(p1, p2, lintel, star);
    return group;
  }

  if (b.style === 'mosque') {
    // Tamale Central Mosque & Minarets
    const creamMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.6 });
    const greenMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.42 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, b.height * 0.45, d * 0.88), creamMat);
    hall.position.y = b.height * 0.225;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), greenMat);
    dome.position.y = b.height * 0.45;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8), goldMat);
    finial.position.y = b.height * 0.45 + Math.min(w, d) * 0.28 + 1.2;

    for (const sx of [-w * 0.38, w * 0.38]) {
      for (const sz of [-d * 0.35, d * 0.35]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, b.height * 0.88, 10), creamMat);
        tower.position.set(sx, b.height * 0.44, sz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 10), greenMat);
        cap.position.set(sx, b.height * 0.88 + 1.5, sz);
        group.add(tower, cap);
      }
    }
    group.add(hall, dome, finial);
    addDoorMarker();
    return group;
  }

  if (b.style === 'market') {
    const wallMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.05, roughness: 0.7 });
    const kenteMat = new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.55, d), wallMat);
    base.position.y = b.height * 0.275;
    base.receiveShadow = true;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.4, d + 0.4), kenteMat);
    banner.position.y = b.height * 0.58;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.68, 3.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.65 + 1.7;
    group.add(base, banner, roof);
    addDoorMarker();
    return group;
  }

  if (b.style === 'palace') {
    const creamMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.55 });
    const kenteMat = new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.72, roughness: 0.24 });

    const main = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.68, d), creamMat);
    main.position.y = b.height * 0.34;
    main.castShadow = !isSoftwareGl;
    main.receiveShadow = true;
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.8, d + 0.3), kenteMat);
    frieze.position.y = b.height * 0.66;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.68, 4.6, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.72 + 2.3;
    group.add(main, frieze, roof);
    addDoorMarker();
    return group;
  }

  if (b.style === 'mesa') {
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.redrockMap,
      roughness: 0.92,
      metalness: 0.02,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9 });
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.48, d), mesaMat);
    tier1.position.y = b.height * 0.24 - 1.5;
    tier1.castShadow = !isSoftwareGl;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, b.height * 0.36, d * 0.84), mesaMat);
    tier2.position.y = b.height * 0.62 - 1.2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, b.height * 0.2, d * 0.72), capMat);
    cap.position.y = b.height * 0.88 - 1.0;
    group.add(tier1, tier2, cap);
    return group;
  }

  if (b.style === 'lodge') {
    const timberMat = new THREE.MeshStandardMaterial({ map: textures.woodDeckMap, color: 0xc29b6f, roughness: 0.8 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, bumpMap: textures.stuccoBump, bumpScale: 0.06, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75 });
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 2.2, d + 0.8), stoneMat);
    foundation.position.y = 0.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.68, d), timberMat);
    cabin.position.y = b.height * 0.34 + 1.2;
    cabin.castShadow = !isSoftwareGl;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 4.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.68 + 3.2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 2.1, d * 0.55), winMat);
    win.position.y = 3.5;
    group.add(foundation, cabin, roof, win);
    addDoorMarker();
    return group;
  }

  if (b.style === 'diner') {
    const stuccoMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.12,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), stuccoMat);
    body.position.y = b.height * 0.5 - 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.36, d + 3.4), trimMat);
    canopy.position.y = 3.8;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 2.2, d * 0.72), glassMat);
    windows.position.y = 2.0;
    const kenteTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.75, d + 0.2), new THREE.MeshStandardMaterial({ map: textures.kenteMap }));
    kenteTrim.position.y = 4.35;
    group.add(body, canopy, windows, kenteTrim);
    addDoorMarker();
    return group;
  }

  if (b.style === 'warehouse') {
    const wallMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.58,
      metalness: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.82, d), wallMat);
    hall.position.y = b.height * 0.41;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;
    const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 1.2, d + 1.0), trimMat);
    roofRidge.position.y = b.height * 0.82 + 0.5;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 5.2, d * 0.45),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }),
    );
    door.position.y = 2.6;
    group.add(hall, roofRidge, door);
    addDoorMarker();
    return group;
  }

  if (b.style === 'container') {
    const mat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.52,
      metalness: 0.42,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), mat);
    box.position.y = b.height * 0.5;
    box.castShadow = !isSoftwareGl;
    box.receiveShadow = true;
    group.add(box);
    return group;
  }

  if (b.style === 'launchpad') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    const gantryMat = new THREE.MeshStandardMaterial({ color: b.accentColor, metalness: 0.45, roughness: 0.38 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
    const padDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), steelMat);
    padDeck.position.y = 0.7;
    // steel lattice tower with floors, a lift shaft and two swing arms
    const beam = (from: THREE.Vector3, to: THREE.Vector3, t: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, from.distanceTo(to)), mat);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.up.set(Math.abs(to.y - from.y) > 0.99 * from.distanceTo(to) ? 1 : 0, Math.abs(to.y - from.y) > 0.99 * from.distanceTo(to) ? 0 : 1, 0);
      m.lookAt(to);
      group.add(m);
    };
    const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const tx = -w * 0.28;
    const hw = w * 0.14;
    const levels = Math.max(3, Math.round(b.height / 4.2));
    const lh = (b.height - 1.4) / levels;
    const ring: Array<[number, number]> = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
    ring.forEach(([cx, cz], k) => {
      const [nx, nz] = ring[(k + 1) % 4];
      beam(P(tx + cx, 1.4, cz), P(tx + cx, b.height, cz), 0.42, gantryMat);
      for (let l = 0; l < levels; l++) {
        const y0 = 1.4 + l * lh;
        const y1 = y0 + lh;
        beam(P(tx + cx, y1, cz), P(tx + nx, y1, nz), 0.26, gantryMat);
        if (l % 2 === 0) beam(P(tx + cx, y0, cz), P(tx + nx, y1, nz), 0.18, gantryMat);
        else beam(P(tx + nx, y0, nz), P(tx + cx, y1, cz), 0.18, gantryMat);
      }
    });
    for (let l = 1; l <= levels; l++) {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.12, hw * 2), steelMat);
      floor.position.set(tx, 1.4 + l * lh, 0);
      group.add(floor);
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.7, b.height - 1, hw * 0.7), whiteMat);
    shaft.position.set(tx - hw * 0.4, b.height * 0.5 + 0.5, 0);
    group.add(shaft);
    for (const f of [0.45, 0.74]) {
      const y = b.height * f;
      const x0 = tx + hw;
      const x1 = w * 0.3;
      for (const z of [-0.7, 0.7]) for (const dy of [0, 1.7]) beam(P(x0, y + dy, z), P(x1, y + dy, z), 0.16, whiteMat);
      for (let k = 0; k <= 5; k++) {
        const x = x0 + ((x1 - x0) * k) / 5;
        const xn = x0 + ((x1 - x0) * Math.min(5, k + 1)) / 5;
        for (const z of [-0.7, 0.7]) {
          beam(P(x, y, z), P(x, y + 1.7, z), 0.1, whiteMat);
          if (k < 5) beam(P(x, y, z), P(xn, y + 1.7, z), 0.08, whiteMat);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, 1.4), steelMat);
      deck.position.set((x0 + x1) / 2, y, 0);
      group.add(deck);
    }
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
    );
    beacon.position.set(-w * 0.28, b.height + 0.8, 0);
    group.add(padDeck, beacon);
    return group;
  }

  if (b.style === 'biodome') {
    const radius = Math.min(w, d) * 0.48;
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.04, 1.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.55, roughness: 0.38 }),
    );
    baseRing.position.y = 0.8;
    const floorPark = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, 0.4, 18),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
    );
    floorPark.position.y = 1.6;
    const innerPod = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.55, radius * 0.34, radius * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: b.accentColor, emissiveIntensity: 0.25 }),
    );
    innerPod.position.y = 1.8 + radius * 0.17;
    const domeGlass = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        clearcoat: 0.9,
      }),
    );
    domeGlass.position.y = 1.4;
    const domeRib = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.25, 8, 24),
      new THREE.MeshStandardMaterial({ color: b.accentColor, emissive: b.accentColor, emissiveIntensity: 0.9 }),
    );
    domeRib.rotation.x = Math.PI / 2;
    domeRib.position.y = 1.6;
    group.add(baseRing, floorPark, innerPod, domeGlass, domeRib);
    return group;
  }

  if (b.style === 'alien-spire') {
    const crystalMat = new THREE.MeshStandardMaterial({
      color: b.color,
      emissive: b.accentColor,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.18,
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.34, b.height, 6), crystalMat);
    spire.position.y = b.height * 0.5;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(w, d) * 0.36, 0.32, 8, 18),
      new THREE.MeshStandardMaterial({ color: b.accentColor, emissive: b.accentColor, emissiveIntensity: 1.8 }),
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = b.height * 0.55;
    group.add(spire, ring1);
    return group;
  }

  if (b.style === 'artdeco') {
    const facadeMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.artDecoMap,
      bumpMap: textures.artDecoBump,
      bumpScale: 0.08,
      roughness: 0.62,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), facadeMat);
    base.position.y = b.height * 0.5;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.8, d * 0.72), facadeMat);
    crown.position.y = b.height + 1.4;
    const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.48, d + 0.24), trimMat);
    neonBand.position.y = b.height - 0.35;
    group.add(base, crown, neonBand);
    addDoorMarker();
    return group;
  }

  return group;
}

export interface VaultLootItem {
  id: number;
  x: number;
  z: number;
  value: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface InteriorStage {
  group: THREE.Group;
  counterX: number;
  counterZ: number;
  exitX: number;
  exitZ: number;
  halfW: number;
  halfD: number;
  clerkRig: CharacterRig;
  /** Other people in the room. */
  people?: CharacterRig[];
  /** Furniture you cannot walk through. */
  obstacles?: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  /** Ceiling height, when lower than the big halls. */
  wallH?: number;
  guardRig?: CharacterRig;
  vaultDoorPivot?: THREE.Group;
  vaultZoneX?: number;
  vaultZoneZ?: number;
  vaultLoot: VaultLootItem[];
  alarmLight?: THREE.Mesh;
  eatSpotX?: number;
  eatSpotZ?: number;
  relaxSpotX?: number;
  relaxSpotZ?: number;
  discoLights: THREE.Mesh[];
}

// Walkable 3D Building Interior Stage (Armory, Club, Bank Heist, Real Restaurant, Safehouse)
export function createInteriorStage(
  shopType: Exclude<ShopType, 'garage' | 'home' | 'apartment' | 'office' | 'store' | 'depot' | 'prayer'>,
  textures: WorldTextureSet,
  shadowTex: THREE.CanvasTexture,
  /** Kente and local dress only belong in West Africa. */
  westAfrican = true,
): InteriorStage {
  const group = new THREE.Group();
  const halfW = 11.5;
  const halfD = shopType === 'bank' ? 14.5 : 10.5;
  const wallH = 6.2;

  const floorColor =
    shopType === 'club'
      ? 0x0f172a
      : shopType === 'bank' || shopType === 'church'
        ? 0xe2e8f0
        : shopType === 'chopbar'
          ? 0x78350f
          : 0x334155;
  const wallColor =
    shopType === 'club'
      ? 0x1e1b4b
      : shopType === 'bank' || shopType === 'church'
        ? 0xf8fafc
        : shopType === 'safehouse'
          ? 0xfef3c7
          : shopType === 'chopbar'
            ? 0xfde68a
            : 0x1e293b;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, halfD * 2),
    new THREE.MeshStandardMaterial({
      color: floorColor,
      map: shopType === 'chopbar' || shopType === 'safehouse' ? textures.woodDeckMap : textures.sidewalkMap,
      roughness: shopType === 'bank' || shopType === 'club' ? 0.25 : 0.72,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, halfD * 2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  group.add(ceiling);

  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.65, side: THREE.DoubleSide });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, wallH, 0.4), wallMat);
  backWall.position.set(0, wallH * 0.5, -halfD);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, wallH, 0.4), wallMat);
  frontWall.position.set(0, wallH * 0.5, halfD);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, halfD * 2), wallMat);
  leftWall.position.set(-halfW, wallH * 0.5, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, halfD * 2), wallMat);
  rightWall.position.set(halfW, wallH * 0.5, 0);
  group.add(backWall, frontWall, leftWall, rightWall);

  // Kente accent banner along main wall
  const kenteWall = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.8, 0.12),
    new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.55 }),
  );
  kenteWall.position.set(0, 4.3, (shopType === 'bank' ? -8.7 : -halfD) + 0.3);
  if (westAfrican) group.add(kenteWall);

  // Exit Door Mat at front (Z = halfD - 1.2)
  const exitMat = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.08, 1.8),
    new THREE.MeshBasicMaterial({ color: 0x10b981 }),
  );
  exitMat.position.set(0, 0.04, halfD - 1.2);
  const exitDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.6, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.7 }),
  );
  exitDoorFrame.position.set(0, 1.8, halfD - 0.2);
  group.add(exitMat, exitDoorFrame);

  // Service / Teller Counter
  const counterX = shopType === 'bank' ? -3.4 : 0;
  const counterZ = shopType === 'bank' ? -2.8 : -5.2;
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(shopType === 'bank' ? 7.2 : 8.5, 1.25, 1.4),
    new THREE.MeshStandardMaterial({
      color: shopType === 'bank' ? 0x1e293b : shopType === 'club' ? 0xec4899 : 0x92400e,
      roughness: 0.4,
    }),
  );
  counter.position.set(counterX, 0.625, counterZ);
  group.add(counter);

  const counterRing = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.38, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
  );
  counterRing.rotation.x = -Math.PI / 2;
  counterRing.position.set(counterX, 0.05, counterZ + 2.0);
  group.add(counterRing);

  const discoLights: THREE.Mesh[] = [];
  const vaultLoot: VaultLootItem[] = [];
  let guardRig: CharacterRig | undefined;
  let vaultDoorPivot: THREE.Group | undefined;
  let vaultZoneX: number | undefined;
  let vaultZoneZ: number | undefined;
  let alarmLight: THREE.Mesh | undefined;
  let eatSpotX: number | undefined;
  let eatSpotZ: number | undefined;
  let relaxSpotX: number | undefined;
  let relaxSpotZ: number | undefined;

  if (shopType === 'armory') {
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    for (let x = -7; x <= 7; x += 2.8) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.25), new THREE.MeshStandardMaterial({ color: 0x475569 }));
      rack.position.set(x, 2.2, -halfD + 0.45);
      const rifleBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.14), gunMat);
      rifleBar.position.set(x, 2.4, -halfD + 0.62);
      group.add(rack, rifleBar);
    }
  } else if (shopType === 'bank') {
    // Teller Glass over counter (left side, leaving right corridor walk-through toward vault)
    const tellerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.5, 0.12),
      new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 }),
    );
    tellerGlass.position.set(counterX, 2.0, counterZ);
    group.add(tellerGlass);

    // Vault Chamber Concrete Partition Walls at Z = -8.8 with central vault doorway (X: -2.2..+2.2)
    const steelWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
    const leftVaultWall = new THREE.Mesh(new THREE.BoxGeometry(9.3, wallH, 0.55), steelWallMat);
    leftVaultWall.position.set(-6.85, wallH * 0.5, -8.8);
    const rightVaultWall = new THREE.Mesh(new THREE.BoxGeometry(9.3, wallH, 0.55), steelWallMat);
    rightVaultWall.position.set(6.85, wallH * 0.5, -8.8);
    const topVaultHeader = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 0.55), steelWallMat);
    topVaultHeader.position.set(0, 5.1, -8.8);
    group.add(leftVaultWall, rightVaultWall, topVaultHeader);

    // Hinged Heavy Steel Vault Door (pivots from X = -2.2, Z = -8.6)
    vaultDoorPivot = new THREE.Group();
    vaultDoorPivot.position.set(-2.2, 0, -8.6);
    const doorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 4.0, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.18 }),
    );
    doorSlab.position.set(2.2, 2.0, 0);
    const wheelSpoke = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.09, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    wheelSpoke.position.set(2.2, 2.05, 0.22);
    vaultDoorPivot.add(doorSlab, wheelSpoke);
    group.add(vaultDoorPivot);

    vaultZoneX = 0;
    vaultZoneZ = -6.8;
    const vaultRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
    );
    vaultRing.rotation.x = -Math.PI / 2;
    vaultRing.position.set(vaultZoneX, 0.06, vaultZoneZ);
    group.add(vaultRing);

    alarmLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2 }),
    );
    alarmLight.position.set(0, 4.4, -8.4);
    group.add(alarmLight);

    // 3 Physical 3D Gold Bar & Cash Stack Pickups Inside the Inner Vault (Z = -11.5..-13)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.15 });
    const cashMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.45, roughness: 0.45 });
    const lootSpots: Array<[number, number]> = [
      [-3.2, -11.8],
      [0, -12.6],
      [3.2, -11.8],
    ];
    lootSpots.forEach(([lx, lz], idx) => {
      const stack = new THREE.Group();
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1.1), steelWallMat);
      table.position.y = 0.375;
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.26, 0.55), idx === 1 ? goldMat : cashMat);
      bar1.position.y = 0.88;
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.45), goldMat);
      bar2.position.y = 1.13;
      stack.add(table, bar1, bar2);
      stack.position.set(lx, 0, lz);
      group.add(stack);
      vaultLoot.push({ id: idx + 1, x: lx, z: lz, value: 6500, collected: false, mesh: stack });
    });

    // Armed Bank Security Guard
    guardRig = createCharacterMesh(shadowTex, 0x1e3a8a, 0x0f172a, 0x6f4329, 0x111827, true, 0xfacc15);
    guardRig.setWeapon('pistol');
    guardRig.armorVest.visible = true;
    guardRig.group.position.set(4.5, 0, -4.0);
    group.add(guardRig.group);
  } else if (shopType === 'club') {
    const palette = [0xec4899, 0x06b6d4, 0xfacc15, 0x22c55e];
    for (let i = 0; i < 6; i++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 2.2),
        new THREE.MeshStandardMaterial({
          color: palette[i % palette.length],
          emissive: palette[i % palette.length],
          emissiveIntensity: 1.4,
        }),
      );
      tile.position.set(((i % 3) - 1) * 2.5, 0.06, Math.floor(i / 3) * 2.5 - 1.2);
      group.add(tile);
      discoLights.push(tile);
    }
    const vipSofa = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x9d174d, roughness: 0.6 }),
    );
    vipSofa.position.set(6.8, 0.475, 2.4);
    group.add(vipSofa);
    relaxSpotX = 6.2;
    relaxSpotZ = 2.4;
    const relaxRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    relaxRing.rotation.x = -Math.PI / 2;
    relaxRing.position.set(relaxSpotX, 0.06, relaxSpotZ);
    group.add(relaxRing);
  } else if (shopType === 'chopbar') {
    // Real Ghanaian Restaurant with Tables, Chairs, Jollof/Tilapia Plates, Eating Table & Relaxation Lounge
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const jollofMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
    const tilapiaMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });

    for (const tx of [-6.0, 6.0]) {
      for (const tz of [-1.2, 3.2]) {
        const tbl = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.85, 1.8),
          new THREE.MeshStandardMaterial(westAfrican ? { map: textures.kenteMap, roughness: 0.7 } : { color: 0xf1ede2, roughness: 0.7 }),
        );
        tbl.position.set(tx, 0.425, tz);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.08, 12), plateMat);
        plate.position.set(tx - 0.35, 0.89, tz);
        const jollof = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), jollofMat);
        jollof.scale.set(1, 0.55, 1);
        jollof.position.set(tx - 0.35, 0.94, tz);
        const fish = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.18), tilapiaMat);
        fish.position.set(tx + 0.35, 0.9, tz);
        const chairL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 0.65), woodMat);
        chairL.position.set(tx, 0.45, tz + 1.3);
        group.add(tbl, plate, jollof, fish, chairL);
      }
    }

    // Dining Eat Zone at front-left table
    eatSpotX = -6.0;
    eatSpotZ = 3.2;
    const eatRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }),
    );
    eatRing.rotation.x = -Math.PI / 2;
    eatRing.position.set(eatSpotX, 0.05, eatSpotZ + 1.4);
    group.add(eatRing);

    // Relaxation Lounge Sofa & Palm Corner on right side
    const loungeSofa = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.95, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 }),
    );
    loungeSofa.position.set(7.2, 0.475, 5.8);
    group.add(loungeSofa);
    relaxSpotX = 6.2;
    relaxSpotZ = 5.4;
    const relaxRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    relaxRing.rotation.x = -Math.PI / 2;
    relaxRing.position.set(relaxSpotX, 0.05, relaxSpotZ);
    group.add(relaxRing);
  } else if (shopType === 'church') {
    // Peaceful Cathedral Sanctuary with Red Aisle, Wooden Pews, Stained Glass & Altar
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.04, halfD * 1.55),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 }),
    );
    carpet.position.set(0, 0.03, 0.5);
    group.add(carpet);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    for (const px of [-5.2, 5.2]) {
      for (let pz = -1.8; pz <= 4.2; pz += 2.0) {
        const pew = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 0.85), woodMat);
        pew.position.set(px, 0.45, pz);
        group.add(pew);
      }
    }

    const stainedMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
    });
    const stainedWindow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.16), stainedMat);
    stainedWindow.position.set(0, 3.6, -halfD + 0.35);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 0.18), goldMat);
    crossV.position.set(0, 3.6, -halfD + 0.5);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.18), goldMat);
    crossH.position.set(0, 3.9, -halfD + 0.5);
    group.add(stainedWindow, crossV, crossH);

    relaxSpotX = 0;
    relaxSpotZ = -1.6;
    const prayerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    prayerRing.rotation.x = -Math.PI / 2;
    prayerRing.position.set(relaxSpotX, 0.05, relaxSpotZ);
    group.add(prayerRing);
  } else {
    // Safehouse lounge sofa & bed
    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.0, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 }),
    );
    sofa.position.set(-5.5, 0.5, -1);
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.85, 4.4),
      new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.65 }),
    );
    bed.position.set(6.2, 0.425, -4);
    group.add(sofa, bed);
    relaxSpotX = -5.5;
    relaxSpotZ = 0.6;
  }

  const clerkRig = createCharacterMesh(
    shadowTex,
    shopType === 'bank' ? 0x1e293b : shopType === 'armory' ? 0x475569 : 0xd97706,
    0x0f172a,
    0x6f4329,
    0x111827,
    shopType === 'club',
  );
  clerkRig.group.position.set(counterX, 0, counterZ - 1.4);
  group.add(clerkRig.group);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.4);
  group.add(hemi);

  return {
    group,
    counterX,
    counterZ: counterZ + 2.0,
    exitX: 0,
    exitZ: halfD - 1.4,
    halfW: halfW - 1.0,
    halfD: halfD - 1.0,
    clerkRig,
    guardRig,
    vaultDoorPivot,
    vaultZoneX,
    vaultZoneZ,
    vaultLoot,
    alarmLight,
    eatSpotX,
    eatSpotZ: eatSpotZ !== undefined ? eatSpotZ + 1.4 : undefined,
    relaxSpotX,
    relaxSpotZ,
    discoLights,
  };
}

export function createStuntRampMesh(width: number, length: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-length * 0.5, 0);
  shape.lineTo(length * 0.5, 0);
  shape.lineTo(length * 0.5, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);

  const rampMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
  const mesh = new THREE.Mesh(geo, rampMat);
  g.add(mesh);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.12, length * 0.94), deckMat);
  stripe.position.set(0, height * 0.5 + 0.04, 0);
  stripe.rotation.x = -Math.atan2(height, length);
  g.add(stripe);

  return g;
}

export function createCollectibleMesh(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.1, 8, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      metalness: 0.88,
      roughness: 0.16,
    }),
  );
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x16a34a,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.35,
    }),
  );
  g.add(ring, gem);
  return g;
}

export function createPickupDropMesh(kind: 'medkit' | 'armor' | 'ammo'): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'medkit' ? 0x10b981 : kind === 'armor' ? 0x38bdf8 : 0xfbbf24;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.8,
    roughness: 0.3,
    metalness: 0.35,
  });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.45), mat);
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.1, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }),
  );
  g.add(crate, band);
  return g;
}

export function createWaypointBeacon(): THREE.Group {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 48, 14, 1, true), beamMat);
  beam.position.y = 24;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.4, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;

  g.add(beam, ring);
  return g;
}



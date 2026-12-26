import type { UiSound } from '../uiSound';
import { carThreat, clearToCross, fleeHeading, pavementWalk, reactionTo, type Mover } from './pedBrain';
import { DEFAULT_LEG, cyclePerMetre, footPhase, hipDrop, legPose, legScale, solveLeg, type LegPose } from './gait';
import type { RigMotion } from './models';
import { CAST, lineSeconds, missionStory, type Line } from './missionStory';
import { nearby, recentre } from './recentre';
import { emptyScratch } from './scratch';
import { freeze, mergedLamps, mergedVehicle, useFastSceneWalk } from './perf';
import { GroundCover } from './groundCover';
import { ISS_AXIS, buildEvaSuit, clampToIss, createIssStage, insideIss, pushOutOfIss, type IssStage } from './issModel';
import * as THREE from 'three';
import { BloodMarks } from './blood';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GhanaAudioEngine, type NearbyEngine, type SirenSource, type StepGround } from './audio';
import { ENGINE_OF, sirenStyleOf } from './soundBank';
import type { MusicMood } from './music';
import { canCall } from './ambience';
import { setKenteRegion } from './bodyShader';
import { TerrainRings } from './terrainRings';
import { TouchWheel } from './touchWheel';
import { foliageUniforms } from './foliage';
import { SEA_LEVEL, Water } from './water';
import { biomeAt } from './biomes';
import { Clouds, puffTexture } from './clouds';
import { Fx } from './fx';
import { Countryside } from './countryside';
import { BorderScenery } from './borderScenery';
import { CITY_PLANS } from './roadNet';
import { AirlineFlight, AirportScenery, airportById, allAirports, flightPrice, nearestAirportDesk } from './airline';
import { PET_NAMES, RIDEABLE, speciesInfo, type Animal, type Species } from './wildlife';
import {
  createDisconnectedGamepadSnapshot,
  createEmptyButtonsState,
  diffGamepadButtons,
  type GamepadButtonsState,
  type GamepadEdgeMap,
  type GamepadLike,
  type GamepadMenuAction,
  type GamepadSnapshot,
  mapGamepadGameplayIntent,
  mapGamepadToMenuAction,
  mergeGamepadSnapshots,
  readStandardGamepadState,
  shortenGamepadName,
} from './gamepad';
import {
  CharacterRig,
  createBuildingGroup,
  createCharacterMesh,
  lookForProfile,
  createCollectibleMesh,
  createInteriorStage,
  createPickupDropMesh,
  createStuntRampMesh,
  createVehicleMesh,
  createWaypointBeacon,
  InteriorStage,
  VehicleRig,
} from './models';
import { doorLabel, interiorFor, nearestDoor } from './architecture';
import { createRoomStage, isRoomKind } from './interiors';
import { textureSteps, WorldTextureSet } from './textures';
import type {
  VehicleKind,
  ActiveInteriorState,
  BuildingCollider,
  CameraMode,
  CharacterId,
  CollectibleItem,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  LifePathId,
  PoliceMissionSpec,
  PropCollider,
  ShopType,
  StoryChapter,
  TargetHudInfo,
  TimeOfDay,
  TutorialModeId,
  VehicleState,
  WeaponId,
  WorldRealm,
  RoadSegment,
  MissionResult,
  StoryPageHud,
  ScriptedRole,
} from './types';
import {
  applyStoryChoiceOutcome,
  CHARACTER_PROFILES,
  CHARACTER_ORDER,
  computeWaypointNav,
  getPoliceDispatchBeat,
  getPoliceMission,
  isActFinale,
  getPoliceRank,
  LIFE_PATHS,
  TOTAL_POLICE_CAMPAIGN_LEVELS,
} from './storyData';
import {
  ALL_SATELLITE_CITIES,
  baseTerrainHeightAt,
  buildSpatialIndex,
  buildingsInCell,
  computeCameraRelativeMoveAngle,
  computeStreetRouteWaypoints,
  createInitialCollectibles,
  createInitialVehicles,
  createIssBuildings,
  createMoonBuildings,
  createMoonProps,
  createMoonVehicles,
  createWorldBuildings,
  createWorldProps,
  dampAngle,
  getDistrictName,
  getRealmLocationDetails,
  GHANA_CITIES,
  groundHeightAt,
  cityBlockAt,
  isInWaterAt,
  ISS_BOUNDS,
  MOON_BOUNDS,
  MOON_CITIES,
  MOON_ROADS,
  moonGroundHeightAt,
  resolveCircleRectCollisions,
  resolveCircleVsVehicleOBB,
  resolveVehicleOBBvsBuildings,
  resolveVehicleOBBvsOBB,
  nearestCityCulture,
  ROAD_SEGMENTS,
  roadSegmentsNear,
  roadsWithin,
  kerbSpots,
  reliefInfoAt,
  SpatialIndex,
  speedToGear,
  stepVehiclePhysics,
  stallSpeed,
  distanceToNearestRoadEdge,
  roadSurface,
  GRAVITY,
  MOON_GRAVITY,
  PEAK_SITES,
  stepWantedSystem,
  STUNT_RAMPS,
  VEHICLE_SPECS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  WORLD_BOUNDS,
  WORLD_CITIES,
} from './worldLogic';
import { CITY_FOOTPRINT_HALF, CORE_WORLD_BOXES, EARTH_LANDMASSES, continentFactorAt, riverFactorAt, GEO_CITIES, HOME_REGION_BOX, landFactorAt, relocateCorePoint, toCoreSource, worldToGeo } from './earthGeo';
import {
  createSpaceScene,
  EARTH_LANDING_LATLON,
  flightGeometry,
  HANDOVER_ALT_EARTH,
  HANDOVER_ALT_MOON,
  ISS_ALT,
  MOON_CENTER,
  planFlight,
  pushTrail,
  R_EARTH,
  R_MOON,
  renderSpaceScene,
  resetTrail,
  updateSpaceScene,
} from './spaceFlight';
import type { FlightBody, FlightGeometry, FlightSegment, SpaceScene } from './spaceFlight';
import type { CityCulture } from './earthGeo';
import { mulberry32, randomPerson } from './people';
import { changeBody, realisticBodyOf } from './humanModels';
import { SPEECH_LINES, holdsPhone, applyGesture, createSpeechBubble, pickLine, setBubbleText, setSpeechCulture, tickBubble } from './pedSocial';
import { clearProgress, isLevelUnlocked, loadProgress, medalFor, recordLevelPass, clearResume, saveProgress, saveResume, type ResumePoint, type SavedProgress } from './progress';
import { getCampaignMission, parTime, stepTarget } from './campaign';
import { MissionDirector, missionTag } from './missionDirector';
import type { MissionStep, StepVehicle } from './campaign';
import type { PedGesture, PedSocial, SpeechBubble, SpeechKey } from './pedSocial';


/** Where a part of a mission began, to try it again from. */
interface MissionCheckpoint {
  realm: WorldRealm;
  x: number;
  y: number;
  z: number;
  heading: number;
  vehicle: { kind: VehicleKind; color: number; speed: number; marked: boolean } | null;
}

interface ProjectileSlot {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
}

interface PedActor {
  id: number;
  rig: CharacterRig;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  heading: number;
  speed: number;
  walkCycle: number;
  waypointIdx: number;
  route: Array<[number, number]>;
  personality: 'civilian' | 'armed' | 'police' | 'enforcer' | 'trader';
  traderName?: string;
  traderKind?: 'food' | 'gear' | 'momo';
  linkedVehicleId?: string;
  weapon: WeaponId;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  hostile: boolean;
  fleeing: boolean;
  fireCooldown: number;
  burstLeft: number;
  staggerTimer: number;
  aimAnimTimer: number;
  /** Brawling: which punch of the 1-2-hook combo, and time left in the current punch. */
  meleeStep?: number;
  punchTimer?: number;
  /** Knocked off their feet: seconds until back up. */
  knockdownTimer?: number;
  meleeTimer: number;
  respawnTimer: number;
  missionLevel?: number;
  missionStep?: number;
  isBoss?: boolean;
  bossName?: string;
  isAmbient?: boolean;
  /** How an ordinary citizen reacts to violence. */
  temper?: 'timid' | 'brave' | 'armed' | 'caller';
  /** An officer sent to the player by the police dispatch. */
  dispatched?: boolean;
  /** Clothes before they were put into a police uniform. */
  civvies?: { shirt: number; pants: number };
  isAlien?: boolean;
  isAstronaut?: boolean;
  pauseTimer?: number;
  /** Current social behaviour (chatting, greeting, cowering, ...). */
  social?: PedSocial | null;
  /** Seconds before this person greets or reacts again. */
  socialCooldown?: number;
  bubble?: SpeechBubble | null;
  /** Speed they are really moving at, and the speed they want. */
  move?: number;
  moveWant?: number;
  /** Seconds spent pushing against something. */
  blockedFor?: number;
  /** What they are running from; `player` keeps it on you while they can see you. */
  danger?: { x: number; z: number; player: boolean } | null;
  fleeYaw?: number;
  fleePickAt?: number;
  fleeUntil?: number;
  /** A doorway they are running for. */
  shelter?: { x: number; z: number } | null;
  /** Gone indoors until then. */
  insideUntil?: number;
  /** Violence they have noticed but not reacted to yet. */
  reactAt?: number;
  reactKill?: boolean;
  sawCrimeAt?: number;
  /** Jumping clear of a car. */
  dodge?: { dx: number; dz: number; until: number; byPlayer: boolean } | null;
  /** Leaning left or right around whoever is in the way. */
  steer?: number;
  kerbWait?: number;
  crossing?: boolean;
  /** Someone lying hurt that they are going to help. */
  helping?: PedActor | null;
  /** Fell on their face, not their back. */
  fellForward?: boolean;
}

interface CombatDrop {
  id: number;
  kind: 'medkit' | 'armor' | 'ammo';
  x: number;
  y: number;
  z: number;
  life: number;
  mesh: THREE.Group;
}

interface ActiveInteriorRuntime {
  building: BuildingCollider;
  shopType: Exclude<ShopType, 'garage'>;
  stage: InteriorStage;
  robKey: string;
  robbed: boolean;
  vaultOpen: boolean;
  guardAlive: boolean;
  guardHp: number;
  guardX: number;
  guardZ: number;
  guardHeading: number;
  guardFireCooldown: number;
  guardHostile: boolean;
  activeActivity: 'none' | 'cracking' | 'eating' | 'relaxing';
  activityProgress: number;
  exitWorldX: number;
  exitWorldZ: number;
}

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    elevation: number;
    azimuth: number;
    turbidity: number;
    rayleigh: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    fogColor: number;
    fogDensity: number;
    exposure: number;
    nightLights: boolean;
  }
> = {
  golden: {
    elevation: 17,
    azimuth: 118,
    turbidity: 6.2,
    rayleigh: 2.4,
    sunColor: 0xffba73,
    sunIntensity: 4.6,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x8f664a,
    hemiIntensity: 0.62,
    fogColor: 0xf7b98f,
    fogDensity: 0.00088,
    exposure: 1.06,
    nightLights: false,
  },
  noon: {
    elevation: 54,
    azimuth: 145,
    turbidity: 2.2,
    rayleigh: 1.55,
    sunColor: 0xfff8e7,
    sunIntensity: 4.2,
    hemiSky: 0x93c5fd,
    hemiGround: 0x9c8266,
    hemiIntensity: 0.6,
    fogColor: 0xbfe0fa,
    fogDensity: 0.00066,
    exposure: 1.0,
    nightLights: false,
  },
  dawn: {
    elevation: 6.0,
    azimuth: 76,
    turbidity: 4.5,
    rayleigh: 2.1,
    sunColor: 0xffa8b8,
    sunIntensity: 3.8,
    hemiSky: 0xa5b4fc,
    hemiGround: 0x6b5a63,
    hemiIntensity: 0.62,
    fogColor: 0xd9b8cb,
    fogDensity: 0.00092,
    exposure: 1.05,
    nightLights: true,
  },
  night: {
    elevation: 6,
    azimuth: 120,
    turbidity: 8,
    rayleigh: 0.75,
    sunColor: 0x93c5fd,
    sunIntensity: 1.7,
    hemiSky: 0x4b6a99,
    hemiGround: 0x2c384a,
    hemiIntensity: 0.8,
    fogColor: 0x182640,
    fogDensity: 0.00105,
    exposure: 1.18,
    nightLights: true,
  },
};

// Multi-city highway traffic routes linking Accra, Kumasi, Tamale, Takoradi, Tema, Aburi & Adomi Bridge
/** A street loop given along the middle of its roads, moved over to the right-hand lane. */
function laneLoop(mid: Array<[number, number]>, off = 3.4): Array<[number, number]> {
  const n = mid.length;
  const dir = (a: [number, number], b: [number, number]): [number, number] => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  return mid.map((p, i) => {
    const u = dir(mid[(i + n - 1) % n], p);
    const w = dir(p, mid[(i + 1) % n]);
    const nx = -u[1] - w[1];
    const nz = u[0] + w[0];
    const k = 2 / Math.max(0.5, nx * nx + nz * nz);
    return [p[0] + nx * k * off, p[1] + nz * k * off];
  });
}

/** Out along a road and back again on the other side. */
function laneShuttle(mid: Array<[number, number]>, off = 3.4): Array<[number, number]> {
  const side = (list: Array<[number, number]>) =>
    list.map((p, i): [number, number] => {
      const a = list[Math.max(0, i - 1)];
      const b = list[Math.min(list.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off];
    });
  return [...side(mid), ...side([...mid].reverse())];
}

const AUTHORED_TRAFFIC_ROUTES: Array<Array<[number, number]>> = [
  // 0-3: Accra
  laneLoop([[0, -180], [0, 160], [-80, 160], [-80, -180]]),
  laneLoop([[-80, -180], [-80, 160], [-155, 160], [-155, -180]]),
  laneLoop([[0, -80], [90, -80], [90, 160], [0, 160]]),
  laneLoop([[-155, -80], [0, -80], [0, 80], [-155, 80]]),
  // 4-8: Kumasi
  laneShuttle([[-225, 0], [-495, 0]]),
  laneShuttle([[-495, 0], [-225, 0]]),
  laneLoop([[-320, -185], [-320, 180], [-410, 180], [-410, -185]]),
  laneLoop([[-410, -90], [-500, -90], [-500, 90], [-410, 90]]),
  laneShuttle([[-320, -230], [-320, 250]]),
  // 9-10: Tamale
  laneLoop([[0, -340], [110, -340], [110, -520], [-110, -520], [-110, -340]]),
  laneShuttle([[0, -515], [0, -300]]),
  // 11: Takoradi
  laneLoop([[-430, 340], [-240, 340], [-240, 440], [-430, 440]]),
  // 12-14: Tema
  laneShuttle([[-195, 440], [475, 440]]),
  laneLoop([[360, 290], [480, 290], [480, 440], [360, 440]]),
  laneShuttle([[0, 160], [425, 160]]),
  // 15: over the Adomi bridge and up to Aburi
  laneShuttle([[90, -80], [360, -80], [360, -250], [436, -250]]),
];
// Hand-built district routes follow their district to its real position.
const TRAFFIC_ROUTES: Array<Array<[number, number]>> = AUTHORED_TRAFFIC_ROUTES.map((route) => {
  const mx = route.reduce((t, p) => t + p[0], 0) / route.length;
  const mz = route.reduce((t, p) => t + p[1], 0) / route.length;
  const m = relocateCorePoint(mx, mz);
  return route.map(([x, z]) => [x + m.x - mx, z + m.z - mz] as [number, number]);
});

const RESPRAY_COLORS = [0xf59e0b, 0x10b981, 0xe11d48, 0x06b6d4, 0xf8fafc, 0x8b5cf6];

// Pre-allocated scratch math objects (Zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3Fwd = new THREE.Vector3(0, 0, 1);
const _v3Dir = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _sunDir = new THREE.Vector3();
const _projPlayerColor = new THREE.Color(0xfef08a);
const _projEnemyColor = new THREE.Color(0xff2244);

const FIXED_DT = 1 / 60;

/** Earth as seen from the lunar surface: ~2.3° wide, 48° above the horizon. */
// Ground colour of the real climate zone at a latitude/longitude (coarse Köppen-style map).

/**
 * Merge a static building's many small meshes into one mesh per material: same look, a
 * fraction of the draw calls. Meshes with array materials, skinning or instancing stay as they are.
 */
const _mergeInv = new THREE.Matrix4();
const _mergeRel = new THREE.Matrix4();
const _mergeCol = new THREE.Color();
const mergedMatCache = new Map<string, THREE.Material>();
const texId = (t: THREE.Texture | null | undefined) => (t ? t.uuid : '-');
/** Materials that look the same apart from their colour share one merged material (colour goes into vertices). */
function mergeKey(m: THREE.Material): string | null {
  const sm = m as THREE.MeshStandardMaterial & { clearcoat?: number; isMeshBasicMaterial?: boolean };
  if (!(sm as THREE.MeshStandardMaterial).isMeshStandardMaterial && !sm.isMeshBasicMaterial) return null;
  const parts = [
    m.type,
    texId(sm.map),
    texId(sm.emissiveMap),
    texId(sm.bumpMap),
    texId(sm.normalMap),
    texId(sm.roughnessMap),
    texId(sm.alphaMap),
    m.transparent ? `t${m.opacity.toFixed(2)}` : 'o',
    m.side,
    m.depthWrite ? 1 : 0,
    m.alphaTest,
    sm.isMeshBasicMaterial ? '' : `${Math.round(sm.roughness * 10)}:${Math.round(sm.metalness * 10)}:${sm.emissive.getHexString()}:${sm.emissiveIntensity.toFixed(2)}:${sm.bumpScale ?? 0}:${sm.clearcoat ?? 0}:${sm.flatShading ? 1 : 0}`,
  ];
  return parts.join('|');
}

/**
 * Merge a static building's many small meshes into a few: parts that differ only in colour are
 * combined with the colour baked into the vertices, so a building costs a handful of draw calls.
 */
/** Runways, taxiways and aprons: drawn once with their own surface, not streamed as roads. */
function isPavedArea(s: RoadSegment): boolean {
  return s.name.includes('Runway') || s.name.includes('Apron') || s.name.includes('Taxiway');
}

/** One stretch of road (or its pavement, `extra` metres wider each side) draped on the ground. */
function roadStrip(s: RoadSegment, extra: number, lift: number): THREE.BufferGeometry {
  const dx = s.x2 - s.x1;
  const dz = s.z2 - s.z1;
  const len = Math.hypot(dx, dz) || 1;
  const half = s.width * 0.5;
  const flat: [number, number] = [(dz / len) * half, (-dx / len) * half];
  const k = (half + extra) / half;
  const a = s.m1 ?? flat;
  const b = s.m2 ?? flat;
  const rows = Math.max(1, Math.ceil(len / 14));
  const cols = [-1, 0, 1];
  const pos = new Float32Array((rows + 1) * 3 * 3);
  const uv = new Float32Array((rows + 1) * 3 * 2);
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const mx = (a[0] + (b[0] - a[0]) * t) * k;
    const mz = (a[1] + (b[1] - a[1]) * t) * k;
    const cx = s.x1 + dx * t;
    const cz = s.z1 + dz * t;
    cols.forEach((c, i) => {
      const n = r * 3 + i;
      const x = cx + mx * c;
      const z = cz + mz * c;
      pos[n * 3] = x;
      pos[n * 3 + 1] = groundHeightAt(x, z) + lift;
      pos[n * 3 + 2] = z;
      uv[n * 2] = (c + 1) / 2;
      uv[n * 2 + 1] = (t * len) / 28;
    });
    if (r < rows) {
      for (const i of [0, 1]) {
        const n = r * 3 + i;
        idx.push(n, n + 3, n + 1, n + 1, n + 3, n + 4);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mergeStaticGroup(group: THREE.Group) {
  group.updateMatrixWorld(true);
  _mergeInv.copy(group.matrixWorld).invert();
  const buckets = new Map<string, { mat: THREE.Material; meshes: THREE.Mesh[]; bake: boolean }>();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
    if (Array.isArray(m.material) || !m.visible) return;
    const g = m.geometry;
    if (!g.attributes.position || !g.attributes.normal) return;
    const k = mergeKey(m.material);
    const sig = `${k ?? m.material.uuid}|${g.attributes.uv ? 'uv' : ''}`;
    let b = buckets.get(sig);
    if (!b) {
      b = { mat: m.material, meshes: [], bake: k !== null };
      buckets.set(sig, b);
    }
    b.meshes.push(m);
  });
  for (const [sig, { mat, meshes, bake }] of buckets) {
    if (meshes.length < 2 && !bake) continue;
    const geos: THREE.BufferGeometry[] = [];
    let cast = false;
    let receive = false;
    for (const m of meshes) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(src.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') src.deleteAttribute(name);
      }
      src.morphAttributes = {};
      const mm = m.material as THREE.MeshStandardMaterial;
      if (bake) {
        // colour (x any existing vertex colour) into a fresh colour attribute
        const n = src.attributes.position.count;
        const cols = new Float32Array(n * 3);
        const had = mm.vertexColors && src.attributes.color ? (src.attributes.color as THREE.BufferAttribute) : null;
        _mergeCol.copy(mm.color);
        for (let i = 0; i < n; i++) {
          cols[i * 3] = _mergeCol.r * (had ? had.getX(i) : 1);
          cols[i * 3 + 1] = _mergeCol.g * (had ? had.getY(i) : 1);
          cols[i * 3 + 2] = _mergeCol.b * (had ? had.getZ(i) : 1);
        }
        src.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      } else if (src.attributes.color) {
        src.deleteAttribute('color');
      }
      _mergeRel.multiplyMatrices(_mergeInv, m.matrixWorld);
      src.applyMatrix4(_mergeRel);
      geos.push(src);
      cast ||= m.castShadow;
      receive ||= m.receiveShadow;
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    for (const m of meshes) m.removeFromParent();
    let outMat = mat;
    if (bake) {
      let cached = mergedMatCache.get(sig);
      if (!cached) {
        const c = mat.clone() as THREE.MeshStandardMaterial;
        c.color.set(0xffffff);
        c.vertexColors = true;
        cached = c;
        mergedMatCache.set(sig, cached);
      }
      outMat = cached;
    }
    const out = new THREE.Mesh(merged, outMat);
    out.castShadow = cast;
    out.receiveShadow = receive;
    group.add(out);
  }
}

const MOON_SKY_EARTH_DIR = new THREE.Vector3(0.4, 0.92, 0.7).normalize();
const MOON_SKY_EARTH_DIST = 1150;
const MOON_SKY_EARTH_RADIUS = 23;

/** Where the Sun stands as seen from the station. */
const _issSun = new THREE.Vector3(0.55, 0.62, -0.56);

const _railMat = new THREE.MeshStandardMaterial({ color: 0xc3c9cf, metalness: 0.6, roughness: 0.4 });
const _pierMat = new THREE.MeshStandardMaterial({ color: 0x9b9a94, roughness: 0.9 });

const FIGHTS = new Set(['fight', 'defend', 'survive', 'destroy', 'eliminate', 'chase', 'race']);
/** A walk whose long sides run down the middle of some other road. */
function inTraffic(route: Array<[number, number]>): boolean {
  for (const [a, b] of [[0, 3], [1, 2]]) {
    let wet = 0;
    for (let k = 1; k < 10; k++) {
      const t = k / 10;
      if (distanceToNearestRoadEdge(route[a][0] + (route[b][0] - route[a][0]) * t, route[a][1] + (route[b][1] - route[a][1]) * t) < 0) wet++;
    }
    if (wet > 3) return true;
  }
  return false;
}

const _phoneTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
const _legL: LegPose = { hip: 0, knee: 0, foot: 0 };
const _legR: LegPose = { hip: 0, knee: 0, foot: 0 };

/** This person's own way of moving, made up once and kept. */
function motionOf(rig: CharacterRig): RigMotion {
  if (rig.anim) return rig.anim;
  const r = mulberry32(rig.group.id * 7919 + 17);
  return (rig.anim = {
    heading: rig.group.rotation.y,
    speed: 0,
    lean: 0,
    bank: 0,
    strafe: 0,
    legs: 0,
    crouch: 0,
    arm: 0.7 + r() * 0.55,
    sway: 0.75 + r() * 0.8,
    stoop: r() < 0.25 ? 0.04 + r() * 0.07 : -0.015,
    idle: r() * 20,
    look: null,
    crouchTo: 0,
    busyArms: false,
    strafeTo: 0,
  });
}

/** How far the walk cycle turns over for this much ground, for this body's legs. */
const strideOf = (rig: CharacterRig, speed: number) => cyclePerMetre(speed, legScale(rig.legShape ?? DEFAULT_LEG));

/** Move towards a speed, no faster than this much up or down. */
const ramp = (from: number, to: number, up: number, down: number) => (to > from ? Math.min(to, from + up) : Math.max(to, from - down));

const hasDoors = (v?: VehicleState | null) => Boolean(v && !v.spec.isMotorcycle && !v.spec.isWatercraft && v.spec.spacecraftRole !== 'rover');

function nearestCityName(x: number, z: number): string {
  let best = WORLD_CITIES[0];
  for (const c of WORLD_CITIES) if (Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z)) best = c;
  return best.name;
}

/** Give the page a moment to draw and to answer the player. */
const breathe = () => new Promise<void>((r) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => {
    c.port1.close();
    r();
  };
  c.port2.postMessage(0);
});

export class GhanaWorldEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private worldGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private camera!: THREE.PerspectiveCamera;
  private sky!: Sky;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private textures!: WorldTextureSet;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl = false;
  /** Phones and tablets: lighter defaults and a resolution that follows the frame rate. */
  private isMobileGpu = false;
  private dynScale = 1;
  private frameMsAvg = 16.7;
  private dynTimer = 0;
  private ambientCityTimer = 0;
  private ambientCityDist = 9999;
  private graphicsQuality: GraphicsQuality = 'balanced';
  private shadowsEnabled = true;
  private cameraFov = 60;
  private cameraSensitivity = 1.0;
  private steerSensitivity = 1.0;

  private audio = new GhanaAudioEngine();
  private phase: GamePhase = 'title';
  private timeOfDay: TimeOfDay = 'golden';
  private gameTimeSeconds: number = 28800; // 08:00 AM
  private weather: 'clear' | 'rain' | 'storm' = 'clear';
  private weatherTimer: number = 180;
  private rainLines: THREE.LineSegments | null = null;
  private water!: Water;
  private clouds!: Clouds;
  private fx!: Fx;
  private terrainMat!: THREE.MeshStandardMaterial;
  private roadMatEW!: THREE.MeshStandardMaterial;
  private roadMatNS!: THREE.MeshStandardMaterial;
  private runwayMat!: THREE.MeshStandardMaterial;
  private wetRoadFactor = 0;
  private playerBraking = false;
  private lightningTimer: number = 0;
  private cameraMode: CameraMode = 'chase-far';
  private characterId: CharacterId = 'kwame';

  private buildings: BuildingCollider[] = [];
  private props: PropCollider[] = [];
  private spatialIndex!: SpatialIndex;
  private vehicles: VehicleState[] = [];
  private vehicleRigs = new Map<string, VehicleRig>();
  private collectibles: CollectibleItem[] = [];
  private collectibleMeshes = new Map<string, THREE.Group>();
  private enterableMinimapCache: Array<{ x: number; z: number; shopType: ShopType; label: string }> = [];
  private activeBuildingGroups = new Map<string, THREE.Group>();
  private terrain!: TerrainRings;
  private ambientPedCulture = new Map<number, CityCulture>();
  private countryside!: Countryside;
  private borderScenery: BorderScenery | null = null;
  private airportScenery: AirportScenery | null = null;
  /** A commercial flight you are a passenger on. */
  private airTrip: AirlineFlight | null = null;
  /** When the police last actually saw you, and where. Out of sight, they search there instead of homing in on you. */
  private copSeenAt = -1e9;
  private copLastX = 0;
  private copLastZ = 0;
  private prevWantedHeat = 0;
  private airYaw0 = 0;
  private airFogDensity = 0;
  /** Departures desk the booking screen is open for. */
  private bookingAirportId: string | null = null;
  /** Where the player said they want to fly; preselected when they reach the departures desk. */
  private flightDestId: string | null = null;
  private flightRouteAirportId: string | null = null;
  private petsAssigned = false;
  private lastStreamX = 999999;
  private lastStreamZ = 999999;
  private peds: PedActor[] = [];
  private nextPedId = 100;
  private drops: CombatDrop[] = [];
  private nextDropId = 1;
  private garageCooldowns = new Map<string, number>();

  // Multi-realm state (Earth, ISS Orbit, Lunar Moon Colony)
  private realm: WorldRealm = 'earth';
  private earthBuildings: BuildingCollider[] = [];
  private earthProps: PropCollider[] = [];
  private earthSpatialIndex!: SpatialIndex;
  private earthVehicles: VehicleState[] = [];
  private earthVehicleRigs = new Map<string, VehicleRig>();
  private earthPeds: PedActor[] = [];
  private earthEnterableMinimapCache: Array<{ x: number; z: number; shopType: ShopType; label: string }> = [];
  private savedEarthPlayer = { x: 8.5, y: 0.14, z: 6.5, heading: -0.4 };

  private issGroup = new THREE.Group();
  private issStage: IssStage | null = null;
  /** Outside the station on a spacewalk. */
  private eva = false;
  private drift = new THREE.Vector3();
  private groundCover!: GroundCover;
  private evaSuit: ReturnType<typeof buildEvaSuit> | null = null;
  private issBuildings: BuildingCollider[] = [];
  private issSpatialIndex!: SpatialIndex;
  private issPeds: PedActor[] = [];

  private moonGroup = new THREE.Group();
  private moonBuildings: BuildingCollider[] = [];
  private moonProps: PropCollider[] = [];
  private moonSpatialIndex!: SpatialIndex;
  private moonVehicles: VehicleState[] = [];
  private moonVehicleRigs = new Map<string, VehicleRig>();
  private moonPeds: PedActor[] = [];
  private moonLocalTerrainMesh!: THREE.Mesh;
  private lastMoonTerrainSnapX = 999999;
  private lastMoonTerrainSnapZ = 999999;
  private moonEnterableMinimapCache: Array<{ x: number; z: number; shopType: ShopType; label: string }> = [];
  private spaceStars!: THREE.Points;
  private moonEarthGlobe!: THREE.Mesh;
  private moonEarthAtmo: THREE.Mesh | null = null;
  private spaceScene: SpaceScene | null = null;
  private inSpaceView = false;
  /** Dev-only: speeds up the simulation clock for automated checks. */
  public debugTimeScale = 1;
  // Traffic routes made on the fly for towns that have no hand-authored route (index >= 1000).
  /** The way each traffic car is going, and the next corner on it. */
  private trafficWay = new Map<string, { route: Array<[number, number]>; at: number }>();

  private trafficWayOf(v: VehicleState): { route: Array<[number, number]>; at: number } {
    let way = this.trafficWay.get(v.id);
    if (!way) {
      let route = TRAFFIC_ROUTES[(v.npcTargetIdx ?? 0) % TRAFFIC_ROUTES.length];
      if (v.id.startsWith('ambient-veh-')) {
        let seg: RoadSegment | null = null;
        let best = Infinity;
        for (const r of roadsWithin(v.x, v.z, 160)) {
          if (isPavedArea(r)) continue;
          const mx = (r.x1 + r.x2) / 2;
          const mz = (r.z1 + r.z2) / 2;
          const d = Math.hypot(mx - v.x, mz - v.z);
          if (d < best) {
            best = d;
            seg = r;
          }
        }
        if (seg) route = this.roadWay(seg);
      }
      // join it on the leg you are standing on, not back at its start
      let at = 0;
      let bd = Infinity;
      for (let i = 0; i < route.length; i++) {
        const [ax, az] = route[i];
        const [bx, bz] = route[(i + 1) % route.length];
        const lx = bx - ax;
        const lz = bz - az;
        const t = THREE.MathUtils.clamp(((v.x - ax) * lx + (v.z - az) * lz) / (lx * lx + lz * lz || 1), 0, 1);
        const d = Math.hypot(ax + lx * t - v.x, az + lz * t - v.z) + (Math.sin(v.heading) * lx + Math.cos(v.heading) * lz < 0 ? 4 : 0);
        if (d < bd) {
          bd = d;
          at = (i + 1) % route.length;
        }
      }
      way = { route, at };
      this.trafficWay.set(v.id, way);
    }
    return way;
  }

  /** Follow a real road both ways from one of its stretches, as far as it runs on, and come back on the other side. */
  private roadWay(seg: RoadSegment): Array<[number, number]> {
    const used = new Set<RoadSegment>([seg]);
    const grow = (x: number, z: number, ux: number, uz: number): Array<[number, number]> => {
      const out: Array<[number, number]> = [];
      for (let k = 0; k < 7; k++) {
        let next: RoadSegment | null = null;
        let nx = 0;
        let nz = 0;
        let best = 0.2; // never double back
        for (const r of roadSegmentsNear(x, z)) {
          if (used.has(r) || isPavedArea(r)) continue;
          for (const [ax, az, bx, bz] of [[r.x1, r.z1, r.x2, r.z2], [r.x2, r.z2, r.x1, r.z1]]) {
            if (Math.abs(ax - x) > 1.5 || Math.abs(az - z) > 1.5) continue;
            const l = Math.hypot(bx - ax, bz - az) || 1;
            const straight = ((bx - ax) * ux + (bz - az) * uz) / l;
            if (straight > best && !isInWaterAt((ax + bx) / 2, (az + bz) / 2)) {
              best = straight;
              next = r;
              nx = bx;
              nz = bz;
            }
          }
        }
        if (!next) break;
        used.add(next);
        const l = Math.hypot(nx - x, nz - z) || 1;
        ux = (nx - x) / l;
        uz = (nz - z) / l;
        x = nx;
        z = nz;
        out.push([x, z]);
      }
      return out;
    };
    const l = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) || 1;
    const ux = (seg.x2 - seg.x1) / l;
    const uz = (seg.z2 - seg.z1) / l;
    const mid = [...grow(seg.x1, seg.z1, -ux, -uz).reverse(), [seg.x1, seg.z1], [seg.x2, seg.z2], ...grow(seg.x2, seg.z2, ux, uz)] as Array<[number, number]>;
    return laneShuttle(mid, Math.min(3.4, seg.width * 0.24));
  }

  public debugSpaceTrip() {
    const t = this.spaceTrip;
    return t ? { stage: t.stage, seg: t.segIndex, label: t.label, alt: t.altitudeKm, progress: t.elapsed / t.total } : null;
  }
  private spaceGeometry: FlightGeometry | null = null;
  private spaceCraftRig: VehicleRig | null = null;
  private spaceTrip: {
    from: FlightBody;
    to: FlightBody;
    cityId?: string;
    stage: 'local-ascent' | 'transit' | 'local-landing';
    stageTime: number;
    segIndex: number;
    segTime: number;
    segments: FlightSegment[];
    rocketId: string | null;
    padY: number;
    localAscent: number;
    localLanding: number;
    total: number;
    elapsed: number;
    camYaw0: number;
    camDist?: number;
    fade: number;
    fadeColor: string;
    warp: number;
    label: string;
    altitudeKm: number;
    speedKms: number;
    prevFar: number;
  } | null = null;
  private rocketLaunchState: {
    active: boolean;
    dest: WorldRealm;
    timer: number;
    vehicleId: string;
    startY: number;
  } | null = null;

  private activeInterior: ActiveInteriorRuntime | null = null;
  private customWaypoint: { x: number; z: number } | null = null;

  private playerRig!: CharacterRig;
  private waypointBeacon!: THREE.Group;
  private mapOpen = false;
  private story = {
    lifePathId: 'racer' as LifePathId,
    chapterIndex: 0,
    completed: false,
    reputation: 0,
    pendingBeat: null as StoryChapter | null,
  };
  private missionState: {
    levelNumber: number;
    totalCompleted: number;
    current: PoliceMissionSpec;
  } = {
    levelNumber: 1,
    totalCompleted: 0,
    current: getPoliceMission(1, 'enforcer'),
  };
  private missionCheckpointIndex = 0;
  /** Story mission step machine. */
  private step = {
    idx: 0,
    timeLeft: -1,
    spawned: false,
    elapsed: 0,
    markedVehicleId: null as string | null,
    /** Police heat when this part began. */
    heat: 0,
  };
  private missionDialogue: { who: string; speaker: string; text: string; timer: number } | null = null;
  /** What is still to be said after the line on screen. */
  private talkQueue: Line[] = [];
  /** The mission whose opening scene has been shown. */
  private storyTold = 0;
  private director!: MissionDirector;
  /** How this attempt at the mission is going. */
  private run = {
    /** The player was put at the start of the mission, so its first set piece begins at once. */
    placed: false,
    clockOn: false,
    retries: 0,
    damage: 0,
    failIn: -1,
    passIn: -1,
    checkpoint: null as MissionCheckpoint | null,
    lostFor: new Map<number, number>(),
  };
  private lastResult: MissionResult | undefined;
  /** Opening shot: the camera swoops down to the player and the world holds its breath. */
  private cine: { t: number; len: number; title: string; place: string; act: string; swing: number | null; roofs: BuildingCollider[]; pages?: StoryPageHud[]; page: number; pageT: number; then?: () => void } | null = null;
  private slowMo = 0;
  private lastHurtSec = -99;
  private nextAfterChoice = false;
  private beaconTimer = 0;
  private autopilot = false;
  private lastCompletedLevel = 0;
  /** Progress saved on this device: unlocked level, resume level, history. */
  private progress: SavedProgress = loadProgress();
  private missionStartSec = 0;
  private autosaveTimer = 0;
  private lastCompletedTitle = '';
  private lastMissionRewardCash = 0;
  private player = {
    x: 8.5,
    y: 0.14,
    z: 6.5,
    vy: 0,
    heading: -0.4,
    speed: 0,
    grounded: true,
    health: 150,
    maxHealth: 150,
    armor: 50,
    stamina: 100,
    cash: 4500,
    wantedLevel: 0,
    wantedHeat: 0,
    wantedCooldown: 0,
    walkCycle: 0,
    stepAccum: 0,
    drivenVehicleId: null as string | null,
    airtime: 0,
    squashY: 1,
    staggerTimer: 0,
    dodgeTimer: 0,
    dodgeDirX: 0,
    dodgeDirZ: 0,
  };

  private camCut = false;
  private camState = {
    pos: new THREE.Vector3(24, 10, 26),
    look: new THREE.Vector3(0, 2, 0),
    yaw: -0.4,
    driveYawOffset: 0,
    pitchOffset: 0.22,
    trauma: 0,
    fov: 60,
  };

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private pointerDown = false;
  private activeOrbitPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMovedDist = 0;
  private rightMouseFire = false;
  private triggerTapFire = false;
  private fireButtonHeld = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private lockedTarget: { kind: 'ped'; id: number } | { kind: 'vehicle'; id: string } | null = null;
  private lastDamagedTarget:
    | { kind: 'ped'; id: number; timer: number }
    | { kind: 'vehicle'; id: string; timer: number }
    | null = null;

  private currentWeapon: WeaponId = 'pistol';
  private ammo: Record<WeaponId, number> = {
    fists: 999,
    pistol: 96,
    smg: 210,
    shotgun: 40,
    rifle: 180,
    bomb: 15,
  };
  private fireCooldown = 0;
  private aimAnimTimer = 0;
  private recoilKick = 0;
  private meleeStep = 0;
  private meleeComboTimer = 0;
  /** Seconds left with the hands up after throwing a punch. */
  private fightGuardTimer = 0;
  /** Length of the current strike animation (punches are quick, kicks slower). */
  private meleeAnimLen = 0.36;
  private kills = 0;
  private comboCount = 0;
  private comboResetTimer = 0;
  private damageFlash = 0;
  private playerSirenOn = true;
  private flightAutoHold = true;
  private prevGroundY: number | null = null;
  private flightPath = 0;
  private parachute: THREE.Group | null = null;
  private flightLandingMode = false;

  private wasInWater = false;
  private touchInput = {
    moveX: 0,
    moveY: 0,
    steerLeft: false,
    steerRight: false,
    gas: false,
    brake: false,
    handbrake: false,
    sprint: false,
    jump: false,
    pitchUp: false,
    pitchDown: false,
  };

  private physicalGamepad: GamepadSnapshot = createDisconnectedGamepadSnapshot();
  private virtualGamepad: GamepadSnapshot | null = null;
  private mergedGamepad: GamepadSnapshot = createDisconnectedGamepadSnapshot();
  private prevGamepadButtons: GamepadButtonsState = createEmptyButtonsState();
  private pendingGamepadEdges: GamepadEdgeMap = {};
  private gamepadMenuHandler: ((action: GamepadMenuAction) => void) | null = null;
  private gamepadHudAccumSec = 0;


  private projectilePool: ProjectileSlot[] = [];
  private projectileInstanced!: THREE.InstancedMesh;
  private projectileCursor = 0;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private simAccumSec = 0;
  private hudAccumSec = 0;
  private stuntBanner: string | null = null;
  private stuntBannerTimer = 0;
  private resizeObserver: ResizeObserver | null = null;
  private resizeTimers: number[] = [];

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void,
    initialPhase: GamePhase = 'title',
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;
    this.phase = initialPhase;

  }

  /** Set once the world is standing and the first picture has been drawn. */
  private booted = false;

  /**
   * Build the world a little at a time, so the loading screen keeps moving and the phone keeps
   * answering. `onProgress` gets 0..1. Resolves to false if the engine was thrown away meanwhile.
   */
  public async start(onProgress?: (done: number) => void): Promise<boolean> {
    const steps = this.bootSteps();
    for (;;) {
      await breathe();
      if (this.disposed) return false;
      const t0 = performance.now();
      let r = steps.next();
      while (!r.done && performance.now() - t0 < 14) r = steps.next();
      onProgress?.(this.bootDone);
      if (r.done) break;
    }
    if (!this.isSoftwareGl) {
      // let the phone prepare every surface in the background rather than on first sight of it
      let t0 = performance.now();
      for (const child of [...this.scene.children, ...this.worldGroup.children]) {
        if (child === this.worldGroup || child === this.issGroup || child === this.moonGroup) continue;
        this.renderer.compile(child, this.camera, this.scene);
        if (performance.now() - t0 < 14) continue;
        await breathe();
        if (this.disposed) return false;
        t0 = performance.now();
      }
      for (const t1 = performance.now(); performance.now() - t1 < 9000; ) {
        const programs = (this.renderer.info.programs ?? []) as unknown as Array<{ isReady(): boolean }>;
        if (programs.every((q) => q.isReady())) break;
        await new Promise((r) => setTimeout(r, 30));
        if (this.disposed) return false;
      }
      // and its pictures, one by one
      const maps = new Set<THREE.Texture>();
      this.worldGroup.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        for (const q of (Array.isArray(m) ? m : [m]) as THREE.MeshStandardMaterial[])
          for (const t of [q.map, q.bumpMap, q.normalMap, q.emissiveMap, q.roughnessMap]) if (t?.image) maps.add(t);
      });
      for (const t of maps) {
        this.renderer.initTexture(t);
        await breathe();
        if (this.disposed) return false;
      }
    }
    onProgress?.(0.97);
    await breathe();
    if (this.disposed) return false;
    this.booted = true;
    this.emitHud();
    this.lastTimeMs = performance.now();
    this.tick();
    await breathe();
    return !this.disposed;
  }

  private bootDone = 0;
  private *bootSteps(): Generator<void> {
    this.initRendererAndScene();
    this.bootDone = 0.05;
    yield;
    yield* textureSteps((t) => (this.textures = t), this.renderer.capabilities.getMaxAnisotropy());
    this.bootDone = 0.12;
    yield;
    this.buildEnvironment();
    yield;
    yield* this.buildWorldGeometry();
    this.bootDone = 0.6;
    yield* this.buildActors();
    this.bootDone = 0.86;
    yield;
    this.buildIssWorld();
    this.scene.add(this.moonGroup);
    this.moonGroup.visible = false;
    this.buildProjectiles();
    yield;
    {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem('ow.graphics');
      } catch {
        saved = null;
      }
      const q: GraphicsQuality = saved === 'fast' || saved === 'balanced' || saved === 'high' ? saved : 'balanced';
      this.applyGraphicsQuality(this.isSoftwareGl ? 'fast' : q);
    }
    this.applyTimeOfDay(this.timeOfDay);
    this.bindEvents();
    yield;
    // The one-piece versions of the vehicles that are shown further off
    for (const v of this.vehicles) {
      const rig = this.vehicleRigs.get(v.id);
      if (rig) this.bakeFar(v, rig);
      yield;
    }
    this.bootDone = 0.92;
    if (this.phase === 'playing') {
      this.camState.yaw = this.player.heading;
      this.snapCameraBehindPlayer();
    }
  }

  /** Everything standing around a place on Earth, a small piece at a time. */
  private *worldSteps(x: number, z: number): Generator<void> {
    yield* this.terrain.steps(x, z);
    yield* this.countryside.steps(x, z);
    yield* this.roadSteps(x, z);
    yield* this.buildingSteps(x, z);
  }

  /** The world stands still while the next place is being put up behind the loading screen. */
  private holding = false;
  private async warmArea(x: number, z: number) {
    if (!this.booted || this.disposed) return;
    this.holding = true;
    this.streamJob = this.roadJob = null;
    try {
      // The old place comes down first: two cities standing at once is when a phone runs out of room
      this.countryside.leave(x, z);
      this.takeUpRoads(x, z);
      this.takeDownBuildings(x, z);
      this.lastStreamX = this.roadAt.x = 1e9;
      const steps = this.worldSteps(x, z);
      for (let done = false; !done; ) {
        await breathe();
        if (this.disposed) return;
        const t0 = performance.now();
        while (!done && performance.now() - t0 < 14) done = Boolean(steps.next().done);
      }
    } finally {
      emptyScratch();
      this.holding = false;
    }
  }

  /** Thrown away, by leaving the page for instance. */
  public get isGone() {
    return this.disposed;
  }

  /** Get a place ready ahead of a jump there, so the jump itself does not freeze the game. */
  public async prepareCity(cityId: string) {
    const c = WORLD_CITIES.find((q) => q.id === cityId);
    if (c) await this.warmArea(c.x, c.z);
  }

  public async prepareLevel(level: number, lifePath = this.story.lifePathId) {
    if (!isLevelUnlocked(this.progress, level)) return;
    const m = getPoliceMission(level, lifePath);
    const st = m.steps?.[0];
    if (!st || (st.realm && st.kind !== 'space' && st.realm !== 'earth')) return;
    const at = st.mount ?? stepTarget(st) ?? { x: m.targetX, z: m.targetZ };
    await this.warmArea(at.x, at.z);
  }

  public async prepareCharacter(charId: CharacterId) {
    await this.prepareLevel(this.progress.currentLevel, CHARACTER_PROFILES[charId].lifePathId);
  }

  private snapCameraBehindPlayer() {
    const activeDriven = this.player.drivenVehicleId
      ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
      : null;
    const focus = this.getPlayerWorldFocus();
    const yaw = activeDriven ? activeDriven.heading + this.camState.driveYawOffset : this.camState.yaw;
    this.camState.pos.set(
      focus.x - Math.sin(yaw) * 4.6,
      focus.y + 1.95,
      focus.z - Math.cos(yaw) * 4.6,
    );
    this.camState.look.set(
      focus.x + Math.sin(yaw) * 1.6,
      focus.y - 0.15,
      focus.z + Math.cos(yaw) * 1.6,
    );
    this.camera.position.copy(this.camState.pos);
    this.camera.lookAt(this.camState.look);
    if (this.sky) {
      this.sky.position.set(this.camState.pos.x, 0, this.camState.pos.z);
    }
  }

  /** The drawing surface, and whether a real graphics chip is behind it. */
  private openGl(): { canvas: HTMLCanvasElement; context: WebGL2RenderingContext } | null {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', {
      alpha: true,
      depth: true,
      stencil: false,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = true;
    if (!context) return null;
    const ext = context.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(context.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : context.RENDERER));
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    if (!this.isSoftwareGl) return { canvas, context };
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }

  private initRendererAndScene() {
    const surface = this.openGl();
    this.isMobileGpu =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ?? false) &&
      Math.min(window.screen?.width ?? 9999, window.screen?.height ?? 9999) < 900;
    this.shadowsEnabled = !this.isSoftwareGl;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      ...surface,
    });
    // Checking each shader for typing mistakes makes the phone stop and wait; that is for development
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.4));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = this.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.renderer.domElement.style.display = 'block';
    // The phone can take the graphics away for a moment: wait for them instead of going blank
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.glLost = true;
      this.renderer.domElement.style.visibility = 'hidden'; // some phones show a dead picture as plain white
      this.saveNow();
      window.setTimeout(() => {
        if (this.glLost && !this.disposed && !document.hidden) window.location.reload();
      }, 5000);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.glLost = false;
      this.renderer.domElement.style.visibility = '';
      this.lightEnvironment();
      // the countryside only lived on the graphics card, so it is planted again
      this.countryside?.clear();
      if (this.realm === 'earth') this.countryside?.fill(this.player.x, this.player.z);
      this.lastTimeMs = performance.now();
      this.renderer.shadowMap.needsUpdate = true;
    });
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    useFastSceneWalk(this.scene);
    this.scene.fog = new THREE.FogExp2(0xf7b98f, 0.00125);
    this.scene.add(this.worldGroup);
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    this.camera = new THREE.PerspectiveCamera(this.cameraFov, w / h, 0.55, 5200);
    this.camera.position.copy(this.camState.pos);

    this.lightEnvironment();

  }

  /** The soft light from all round. Made on the graphics card, so it has to be made again if that is reset. */
  private lightEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT?.dispose();
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    try {
      localStorage.setItem('ow.graphics', quality);
    } catch {
      // ignore
    }
    this.applyGraphicsQuality(quality);
    this.emitHud();
  }

  public setBlood(on: boolean) {
    this.fx.bloodOn = on;
    this.audio.bloodOn = on;
    this.blood.mesh.visible = on;
    if (!on) this.blood.clear();
    try {
      localStorage.setItem('ow.blood', on ? 'on' : 'off');
    } catch {
      // private browsing: the choice lasts until the page closes
    }
    this.emitHud();
  }

  public setShadowsEnabled(enabled: boolean) {
    this.shadowsEnabled = enabled && !this.isSoftwareGl;
    this.applyGraphicsQuality(this.graphicsQuality);
    this.emitHud();
  }

  private visFrame = 0;
  private basePixelRatio(quality = this.graphicsQuality): number {
    if (this.isSoftwareGl) return 1;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    // Phones have small, dense screens: below ~1.7x the picture turns visibly soft / blocky
    const cap = quality === 'fast' ? (this.isMobileGpu ? 1.5 : 1.25) : quality === 'balanced' ? (this.isMobileGpu ? 2 : 1.6) : 2.25;
    return Math.min(dpr, cap);
  }

  private applyGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    this.dynScale = 1;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    void dpr;
    const wantShadows = this.shadowsEnabled && !this.isSoftwareGl && quality !== 'fast';
    const targetShadowRes = quality === 'high' || this.isMobileGpu ? 2048 : 1024;

    if (quality === 'fast') {
      this.renderer.setPixelRatio(this.basePixelRatio(quality));
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.camera.far = 4600;
    } else if (quality === 'balanced') {
      this.renderer.setPixelRatio(this.basePixelRatio(quality));
      this.renderer.shadowMap.enabled = wantShadows;
      this.sunLight.castShadow = wantShadows;
      this.camera.far = 5200;
    } else {
      this.renderer.setPixelRatio(this.basePixelRatio(quality));
      this.renderer.shadowMap.enabled = wantShadows;
      this.sunLight.castShadow = wantShadows;
      this.camera.far = 6000;
    }

    if (this.sunLight.shadow.mapSize.width !== targetShadowRes) {
      this.sunLight.shadow.mapSize.set(targetShadowRes, targetShadowRes);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    // phones redraw the shadow map every other frame: same shadows, half the work
    this.renderer.shadowMap.autoUpdate = !this.isMobileGpu;
    this.renderer.shadowMap.needsUpdate = true;
    this.camera.updateProjectionMatrix();
    this.applyTimeOfDay(this.timeOfDay);
  }

  private buildEnvironment() {
    this.sky = new Sky();
    {
      // Sit the sky in the same exposure as the ground, and let it melt into the haze at the horizon
      const m = this.sky.material;
      m.uniforms.uGain = { value: 0.5 };
      m.uniforms.uHaze = { value: new THREE.Color(0xbfe0fa) };
      m.uniforms.cloudCoverage.value = 0.32;
      m.uniforms.cloudDensity.value = 0.12;
      m.uniforms.cloudElevation.value = 0.3;
      m.fragmentShader = 'uniform float uGain;\nuniform vec3 uHaze;\n' + m.fragmentShader
        .replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * uGain, 1.0 );')
        .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n gl_FragColor.rgb = mix( uHaze, gl_FragColor.rgb, smoothstep( -0.01, 0.17, direction.y ) );');
    }
    this.sky.scale.setScalar(4200);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x7c5338, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffba73, 2.45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 260;
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Orbital & Lunar Starfield (visible in ISS & Moon realms)
    const starCount = 1500;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 720 + Math.random() * 280;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 2.8,
      sizeAttenuation: false,
      fog: false,
    });
    this.spaceStars = new THREE.Points(starGeo, starMat);
    this.spaceStars.frustumCulled = false;
    this.spaceStars.visible = false;
    this.scene.add(this.spaceStars);
  }

  private *buildWorldGeometry(): Generator<void> {
    this.buildings = createWorldBuildings();
    yield;
    this.props = createWorldProps();
    yield;
    this.spatialIndex = buildSpatialIndex(this.buildings, this.props);
    this.earthBuildings = this.buildings;
    this.earthProps = this.props;
    this.earthSpatialIndex = this.spatialIndex;
    // Villages, suburbs, farms, forests and wildlife between the cities (streamed around you)
    this.countryside = new Countryside(() => this.earthSpatialIndex, this.isSoftwareGl, this.isMobileGpu, {
      map: this.textures.facadeMap,
      emissive: this.textures.facadeEmissive,
    });
    this.worldGroup.add(this.countryside.group);
    yield;
    this.borderScenery = new BorderScenery(() => this.earthSpatialIndex);
    this.worldGroup.add(this.borderScenery.group);
    this.airportScenery = new AirportScenery();
    this.worldGroup.add(this.airportScenery.group);
    this.audio.onSong = (title, artist, station) => {
      const free = this.stuntBannerTimer < 0.4 || !this.stuntBanner || this.stuntBanner === this.songBanner;
      if (!station || !free) return;
      this.songBanner = `${station}: ${title} by ${artist}`;
      this.stuntBanner = this.songBanner;
      this.stuntBannerTimer = 3;
    };
    this.countryside.wildlife.onHurt = (a) => this.audio.playAnimal(a);
    this.countryside.wildlife.onSurface = (at, big) => this.audio.playSplashAt(at, big);
    this.countryside.wildlife.onAttack = (dmg, a) => {
      this.audio.playAnimal(a);
      if (this.realm !== 'earth' || this.phase !== 'playing') return;
      if (this.mount) return this.applyMountDamage(dmg);
      if (this.player.drivenVehicleId) return;
      this.applyPlayerDamage(dmg);
      this.camState.trauma = Math.min(1, this.camState.trauma + 0.3);
      this.player.staggerTimer = 0.25;
      this.audio.playMeleeHit(true);
      this.stuntBanner = `${a.species.replace(/([A-Z])/g, ' $1').toUpperCase()} ATTACK!`;
      this.stuntBannerTimer = 1.4;
    };

    this.enterableMinimapCache = this.buildings
      .filter((b) => b.enterable || b.shopType === 'garage')
      .map((b) => ({
        x: b.doorX ?? (b.minX + b.maxX) * 0.5,
        z: b.doorZ ?? (b.minZ + b.maxZ) * 0.5,
        shopType: b.shopType ?? 'safehouse',
        label: b.label ?? 'Building',
      }));
    this.earthEnterableMinimapCache = this.enterableMinimapCache;

    // 1. Ground in three rings around the player, out past the edge of sight
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.terrainMap,
      bumpMap: this.textures.terrainBump,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.terrain = new TerrainRings(this.terrainMat, this.isMobileGpu);
    this.groundCover = new GroundCover(this.isSoftwareGl ? 34 : this.isMobileGpu ? 46 : 60);
    this.worldGroup.add(this.groundCover.group);
    this.worldGroup.add(this.terrain.group);
    this.bootDone = 0.2;
    yield* this.terrain.steps(this.player.x, this.player.z);
    this.bootDone = 0.3;
    const lowFx = this.isMobileGpu || this.isSoftwareGl;
    this.water = new Water(this.terrain.depthMap, this.terrain.depthRect, lowFx);
    this.worldGroup.add(this.water.mesh);
    const puffs = puffTexture();
    this.clouds = new Clouds(puffs, lowFx);
    this.worldGroup.add(this.clouds.mesh);
    this.fx = new Fx(puffs, lowFx);
    this.director = this.makeDirector();
    this.scene.add(this.fx.mesh);
    this.blood = new BloodMarks();
    this.scene.add(this.blood.mesh);
    try {
      if (localStorage.getItem('ow.blood') === 'off') this.fx.bloodOn = this.audio.bloodOn = this.blood.mesh.visible = false;
    } catch {
      // nothing saved: blood stays on
    }
    this.loadPrefs();
    this.fx.onBlood = (x, z, size) => {
      if (Math.random() < 0.5) this.stain(x, z, 0.1 + size * 5 * Math.random(), 'splash');
    };

    // Wind-slanted volumetric rain streaks (LineSegments)
    const rainGeo = new THREE.BufferGeometry();
    const rainCount = 1100;
    const rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 105;
      const ry = Math.random() * 38;
      const rz = (Math.random() - 0.5) * 105;
      const base = i * 6;
      rainPositions[base] = rx;
      rainPositions[base + 1] = ry;
      rainPositions[base + 2] = rz;
      rainPositions[base + 3] = rx - 0.22;
      rainPositions[base + 4] = ry + 1.55;
      rainPositions[base + 5] = rz - 0.12;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.worldGroup.add(this.rainLines);


    // 3. Terrain-Conforming Multi-City Asphalt Road Network + Airport Runways & Aprons
    this.roadMatEW = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.roadMatNS = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.runwayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.runwayMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.045,
      roughness: 0.72,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x333b48,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.045,
      roughness: 0.78,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.apronMat = apronMat;
    const runwayEdgeLights: Array<[number, number, boolean]> = [];
    // The hand-built cores' runways and aprons are always there; every other road streams in
    // around the player (streamRoadsAround)
    for (const seg of ROAD_SEGMENTS) {
      if (!isPavedArea(seg)) continue;
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const isNorthSouth = Math.abs(dx) < Math.abs(dz);
      const isRunway = seg.name.includes('Runway');
      const isApron = seg.name.includes('Apron') || seg.name.includes('Taxiway');
      const len = Math.hypot(dx, dz);
      const lenSegs = len > 450 ? Math.min(220, Math.ceil(len / 54)) : Math.max(4, Math.ceil(len / 8));
      const geo = new THREE.PlaneGeometry(seg.width, len, 2, lenSegs);
      geo.rotateX(-Math.PI / 2);

      const cx = (seg.x1 + seg.x2) * 0.5;
      const cz = (seg.z1 + seg.z2) * 0.5;
      const yaw = Math.atan2(dx, dz);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const yLift = isRunway ? 0.1 : isNorthSouth ? 0.092 : 0.06;

      const segPos = geo.attributes.position;
      const segUv = geo.attributes.uv;
      for (let i = 0; i < segPos.count; i++) {
        const lx = segPos.getX(i);
        const lz = segPos.getZ(i);
        const wx = cx + lx * cosY + lz * sinY;
        const wz = cz - lx * sinY + lz * cosY;
        const gh = groundHeightAt(wx, wz);
        segPos.setXYZ(i, wx, gh + yLift, wz);
        if (isRunway) {
          segUv.setY(i, segUv.getY(i) * 4);
        } else {
          segUv.setY(i, (segUv.getY(i) * len) / 28);
        }
      }
      geo.computeVertexNormals();

      const mat = isRunway ? this.runwayMat : isApron ? apronMat : isNorthSouth ? this.roadMatNS : this.roadMatEW;
      yield;
      const mesh = recentre(new THREE.Mesh(geo, mat));
      mesh.renderOrder = isRunway ? 3 : isNorthSouth ? 2 : 1;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);

      if (isRunway) {
        const halfW = seg.width * 0.5 + 0.6;
        const steps = Math.max(6, Math.floor(len / 34));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const bx = seg.x1 + dx * t;
          const bz = seg.z1 + dz * t;
          const isThreshold = s === 0 || s === steps;
          runwayEdgeLights.push(
            [bx - cosY * halfW, bz + sinY * halfW, isThreshold],
            [bx + cosY * halfW, bz - sinY * halfW, isThreshold],
          );
        }
      }
    }

    if (runwayEdgeLights.length > 0) {
      const rwLightGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.36, 6);
      rwLightGeo.translate(0, 0.18, 0);
      const rwWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: 2.2,
      });
      const rwGreenMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 2.4,
      });
      const whiteLights = runwayEdgeLights.filter((l) => !l[2]);
      const threshLights = runwayEdgeLights.filter((l) => l[2]);
      const dummy = new THREE.Object3D();
      if (whiteLights.length > 0) {
        const instW = new THREE.InstancedMesh(rwLightGeo, rwWhiteMat, whiteLights.length);
        whiteLights.forEach(([lx, lz], i) => {
          dummy.position.set(lx, groundHeightAt(lx, lz) + 0.08, lz);
          dummy.updateMatrix();
          instW.setMatrixAt(i, dummy.matrix);
        });
        instW.instanceMatrix.needsUpdate = true;
        instW.computeBoundingSphere();
        this.worldGroup.add(instW);
      }
      if (threshLights.length > 0) {
        const instG = new THREE.InstancedMesh(rwLightGeo, rwGreenMat, threshLights.length);
        threshLights.forEach(([lx, lz], i) => {
          dummy.position.set(lx, groundHeightAt(lx, lz) + 0.08, lz);
          dummy.updateMatrix();
          instG.setMatrixAt(i, dummy.matrix);
        });
        instG.instanceMatrix.needsUpdate = true;
        instG.computeBoundingSphere();
        this.worldGroup.add(instG);
      }
    }

    // 4. Iconic White Steel Adomi Arch Bridge (Z = -80) & Lower Volta Bridges
    this.buildVoltaBridges();

    // 5. Tema Port Gantry Cranes & Volta Boat Marina Pier
    this.buildTemaCranes();
    this.buildVoltaMarinaPier();
    yield;

    // 6. Streamed Buildings across all 56 Cities (Mounts buildings within 440m radius cleanly)
    yield* this.worldSteps(this.player.x, this.player.z);
    this.bootDone = 0.5;
    this.streamWorldAround(this.player.x, this.player.z, true);

    // 7. Stunt Ramps & Collectibles
    for (const r of STUNT_RAMPS) {
      const ramp = createStuntRampMesh(r.width, r.length, r.height);
      ramp.position.set(r.x, baseTerrainHeightAt(r.x, r.z), r.z);
      ramp.rotation.y = r.heading;
      this.worldGroup.add(ramp);
    }

    this.collectibles = createInitialCollectibles();
    for (const c of this.collectibles) {
      const mesh = createCollectibleMesh();
      mesh.position.set(c.x, c.y, c.z);
      this.worldGroup.add(mesh);
      this.collectibleMeshes.set(c.id, mesh);
    }

    // 8. Instanced Market Stalls, MoMo Kiosks, Baobabs, Palms, Pines, Boulders, Street Details
    yield;
    this.buildPalmTrees();
    yield;
    this.buildPineTrees();
    yield;
    this.buildBaobabsAndBoulders();
    yield;
    this.buildMarketStallsAndKiosks();
    yield;
    this.buildStreetLamps();
    yield;
    this.buildStreetDetails();
    yield;
    this.registerNearInstances();

    this.waypointBeacon = createWaypointBeacon();
    this.worldGroup.add(this.waypointBeacon);
    this.syncWaypointBeaconPosition();
  }

  /**
   * The world's trees, lamps and stalls are instanced across every city on Earth. Drawing all of
   * them every frame (over a million triangles) is wasted work, so only the copies within about a
   * kilometre of the player are kept in each instanced mesh.
   */
  private lastCullX = 1e9;
  private lastCullZ = 1e9;
  private nearInstanced: Array<{ mesh: THREE.InstancedMesh; mats: Float32Array; cols: Float32Array | null; total: number }> = [];

  private registerNearInstances() {
    for (const child of this.worldGroup.children) {
      if (!(child instanceof THREE.InstancedMesh) || child.count < 48) continue;
      this.nearInstanced.push({
        mesh: child,
        mats: (child.instanceMatrix.array as Float32Array).slice(0, child.count * 16),
        cols: child.instanceColor ? (child.instanceColor.array as Float32Array).slice(0, child.count * 3) : null,
        total: child.count,
      });
    }
    this.cullInstancesAround(this.player.x, this.player.z);
  }

  private cullInstancesAround(x: number, z: number) {
    const r2 = 1050 * 1050;
    const ox = nearby(x);
    const oz = nearby(z);
    for (const e of this.nearInstanced) {
      e.mesh.position.set(ox, 0, oz);
      const dst = e.mesh.instanceMatrix.array as Float32Array;
      const dcol = e.mesh.instanceColor ? (e.mesh.instanceColor.array as Float32Array) : null;
      let n = 0;
      for (let i = 0; i < e.total; i++) {
        const tx = e.mats[i * 16 + 12];
        const tz = e.mats[i * 16 + 14];
        if ((tx - x) * (tx - x) + (tz - z) * (tz - z) > r2) continue;
        dst.set(e.mats.subarray(i * 16, i * 16 + 16), n * 16);
        dst[n * 16 + 12] = tx - ox;
        dst[n * 16 + 14] = tz - oz;
        if (dcol && e.cols) dcol.set(e.cols.subarray(i * 3, i * 3 + 3), n * 3);
        n++;
      }
      e.mesh.count = n;
      e.mesh.instanceMatrix.needsUpdate = true;
      if (e.mesh.instanceColor) e.mesh.instanceColor.needsUpdate = true;
      e.mesh.frustumCulled = false;
    }
  }

  private streamWorldAround(focusX: number, focusZ: number, force = false) {
    if (this.realm !== 'earth' || (this.holding && !force)) {
      return;
    }
    this.terrain.update(focusX, focusZ, force);
    // buildings one frame, countryside the next, so the two never pile up in the same one
    const mine = !force && (this.streamJob || this.roadJob) && (this.streamTurn = !this.streamTurn);
    if (mine) this.streamSome();
    if (this.countryside) {
      if (force) this.countryside.fill(focusX, focusZ);
      else if (!mine) this.countryside.update(focusX, focusZ, true);
    }
    this.borderScenery?.update(focusX, focusZ, force);
    this.airportScenery?.update(focusX, focusZ);
    this.streamRoadsAround(focusX, focusZ, force);
    if (!force && Math.hypot(focusX - this.lastStreamX, focusZ - this.lastStreamZ) < 48) {
      return;
    }
    this.lastStreamX = focusX;
    this.lastStreamZ = focusZ;
    if (this.nearInstanced.length && (force || Math.hypot(focusX - this.lastCullX, focusZ - this.lastCullZ) > 200)) {
      this.lastCullX = focusX;
      this.lastCullZ = focusZ;
      this.cullInstancesAround(focusX, focusZ);
    }

    this.takeDownBuildings(focusX, focusZ);
    if (force) {
      this.streamJob = null;
      for (const _ of this.buildingSteps(focusX, focusZ));
    } else this.streamJob = this.buildingSteps(focusX, focusZ);
  }

  private takeDownBuildings(focusX: number, focusZ: number) {
    const unmountDistSq = 540 * 540;
    const landmarkUnmountSq = 2000 * 2000;
    for (const [id, group] of this.activeBuildingGroups.entries()) {
      const b = group.userData.building as BuildingCollider;
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      if ((cx - focusX) ** 2 + (cz - focusZ) ** 2 > (b.style === 'landmark' ? landmarkUnmountSq : unmountDistSq)) {
        this.worldGroup.remove(group);
        // give the memory back: phones close a page that keeps filling up
        group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        this.activeBuildingGroups.delete(id);
      }
    }
  }

  /** Buildings and roads still being put up around you: a few milliseconds of it in each frame. */
  private streamJob: Generator<void> | null = null;
  private roadJob: Generator<void> | null = null;
  private lastStreamWork = 0;
  private streamTurn = false;
  private streamSome() {
    const t0 = performance.now();
    // several simulation steps can share one frame: only the first does any building
    if (t0 - this.lastStreamWork < 7) return;
    while (this.roadJob && performance.now() - t0 < 2.5) if (this.roadJob.next().done) this.roadJob = null;
    while (this.streamJob && performance.now() - t0 < 4) if (this.streamJob.next().done) this.streamJob = null;
    this.lastStreamWork = performance.now();
  }

  /** Put up the buildings around a place that are not standing yet, nearest first. */
  private *buildingSteps(focusX: number, focusZ: number): Generator<void> {
    const mountDistSq = 440 * 440;
    // Landmarks are visible from much further away than ordinary blocks
    const landmarkMountSq = 1800 * 1800;
    if (!this.buildingBuckets) {
      this.buildingBuckets = new Map();
      for (const b of this.buildings) {
        const k = `${Math.floor((b.minX + b.maxX) / 2000)},${Math.floor((b.minZ + b.maxZ) / 2000)}`;
        const list = this.buildingBuckets.get(k);
        if (list) list.push(b);
        else this.buildingBuckets.set(k, [b]);
      }
    }
    const want: Array<{ b: BuildingCollider; d: number }> = [];
    for (let bx = Math.floor((focusX - 1800) / 1000); bx <= Math.floor((focusX + 1800) / 1000); bx++) {
      for (let bz = Math.floor((focusZ - 1800) / 1000); bz <= Math.floor((focusZ + 1800) / 1000); bz++) {
        for (const b of this.buildingBuckets.get(`${bx},${bz}`) ?? []) {
          if (this.activeBuildingGroups.has(b.id)) continue;
          const d = ((b.minX + b.maxX) * 0.5 - focusX) ** 2 + ((b.minZ + b.maxZ) * 0.5 - focusZ) ** 2;
          if (d <= (b.style === 'landmark' ? landmarkMountSq : mountDistSq)) want.push({ b, d });
        }
      }
    }
    want.sort((p, q) => p.d - q.d);
    for (const { b } of want) {
      if (this.activeBuildingGroups.has(b.id)) continue;
      const group = createBuildingGroup(b, this.textures, this.isSoftwareGl);
      mergeStaticGroup(group);
      freeze(group);
      group.userData.building = b;
      this.worldGroup.add(group);
      this.activeBuildingGroups.set(b.id, group);
      yield;
    }
  }

  private buildingBuckets: Map<string, BuildingCollider[]> | null = null;
  private apronMat!: THREE.Material;
  private pavementMat = new THREE.MeshStandardMaterial({ color: 0xa8a49b, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private roadChunks = new Map<string, THREE.Group>();
  private static readonly ROAD_CHUNK = 500;
  private static roadChunkIndex: Map<string, RoadSegment[]> | null = null;

  /** Lay the roads and pavements within about a kilometre; take up the ones left behind. */
  private roadAt = { x: 1e9, z: 1e9 };
  private streamRoadsAround(x: number, z: number, force: boolean) {
    if (!force && Math.hypot(x - this.roadAt.x, z - this.roadAt.z) <= 60) return;
    this.takeUpRoads(x, z);
    if (force) {
      this.roadJob = null;
      for (const _ of this.roadSteps(x, z));
    } else this.roadJob ??= this.roadSteps(x, z);
    this.roadAt = { x, z };
  }

  private takeUpRoads(x: number, z: number) {
    const S = GhanaWorldEngine.ROAD_CHUNK;
    const far = GhanaWorldEngine.ROAD_FAR;
    for (const [k, g] of this.roadChunks) {
      const [c, r] = k.split(',').map(Number);
      if (Math.abs((c + 0.5) * S - x) < far + S && Math.abs((r + 0.5) * S - z) < far + S) continue;
      this.worldGroup.remove(g);
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      this.roadChunks.delete(k);
    }
  }

  private static readonly ROAD_FAR = 1500;
  private *roadSteps(x: number, z: number): Generator<void> {
    const S = GhanaWorldEngine.ROAD_CHUNK;
    const far = GhanaWorldEngine.ROAD_FAR;
    if (!GhanaWorldEngine.roadChunkIndex) {
      const index = new Map<string, RoadSegment[]>();
      for (const s of ROAD_SEGMENTS) {
        if (isPavedArea(s)) continue;
        const k = `${Math.floor((s.x1 + s.x2) / 2 / S)},${Math.floor((s.z1 + s.z2) / 2 / S)}`;
        const list = index.get(k);
        if (list) list.push(s);
        else index.set(k, [s]);
      }
      GhanaWorldEngine.roadChunkIndex = index;
    }
    const want: Array<{ k: string; d: number }> = [];
    for (let c = Math.floor((x - far) / S); c <= Math.floor((x + far) / S); c++) {
      for (let r = Math.floor((z - far) / S); r <= Math.floor((z + far) / S); r++) {
        const k = `${c},${r}`;
        if (this.roadChunks.has(k) || !GhanaWorldEngine.roadChunkIndex.has(k)) continue;
        want.push({ k, d: Math.hypot((c + 0.5) * S - x, (r + 0.5) * S - z) });
      }
    }
    want.sort((p, q) => p.d - q.d);
    for (const { k } of want) {
      const g = yield* this.buildRoadChunk(GhanaWorldEngine.roadChunkIndex.get(k)!);
      this.roadChunks.set(k, g);
      this.worldGroup.add(g);
    }
  }

  private *buildRoadChunk(segs: RoadSegment[]): Generator<void, THREE.Group> {
    const group = new THREE.Group();
    const layers: Array<{ mat: THREE.Material; order: number; geos: THREE.BufferGeometry[] }> = [
      { mat: this.pavementMat, order: 0, geos: [] },
      { mat: this.roadMatEW, order: 1, geos: [] },
      { mat: this.roadMatNS, order: 2, geos: [] },
    ];
    const rails: THREE.BufferGeometry[] = [];
    const piers: THREE.BufferGeometry[] = [];
    for (const [i, s] of segs.entries()) {
      yield;
      const main = s.width >= 14;
      const lift = (main ? 0.092 : 0.06) + (i % 5) * 0.003;
      layers[main ? 2 : 1].geos.push(roadStrip(s, 0, lift));
      this.bridgeWork(s, rails, piers);
      if (!s.name.endsWith('Highway')) layers[0].geos.push(roadStrip(s, 2.4, 0.03));
    }
    yield;
    for (const l of layers) {
      if (!l.geos.length) continue;
      const merged = mergeGeometries(l.geos, false);
      for (const g of l.geos) g.dispose();
      if (!merged) continue;
      const m = recentre(new THREE.Mesh(merged, l.mat));
      m.renderOrder = l.order;
      m.receiveShadow = true;
      group.add(m);
      yield;
    }
    for (const [list, mat] of [[rails, _railMat], [piers, _pierMat]] as Array<[THREE.BufferGeometry[], THREE.Material]>) {
      if (!list.length) continue;
      const m = recentre(new THREE.Mesh(mergeGeometries(list, false)!, mat));
      m.castShadow = !this.isSoftwareGl;
      group.add(m);
      for (const g of list) g.dispose();
    }
    return group;
  }

  /** Where a road runs with water on both sides it is a bridge: parapets, guard rails, lamp-less piers below. */
  private bridgeWork(s: RoadSegment, rails: THREE.BufferGeometry[], piers: THREE.BufferGeometry[]) {
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const nx = dz / len;
    const nz = -dx / len;
    const yaw = Math.atan2(dx, dz);
    const n = Math.max(1, Math.round(len / 8));
    const L = len / n;
    const off = s.width / 2 + 0.7;
    const wet = (x: number, z: number, side: number) => isInWaterAt(x + nx * side * (off + 9), z + nz * side * (off + 9));
    for (let k = 0; k < n; k++) {
      const x = s.x1 + (dx * (k + 0.5)) / n;
      const z = s.z1 + (dz * (k + 0.5)) / n;
      for (const side of [-1, 1]) {
        if (!wet(x, z, side)) continue;
        const px = x + nx * side * off;
        const pz = z + nz * side * off;
        const y = groundHeightAt(x + nx * side * (off - 1.2), z + nz * side * (off - 1.2));
        const put = (g: THREE.BufferGeometry, h: number, along = 0) => rails.push(g.rotateY(yaw).translate(px + (dx / len) * along, y + h, pz + (dz / len) * along));
        put(new THREE.BoxGeometry(0.3, 0.45, L + 0.05), 0.1);
        for (const h of [0.62, 0.92]) put(new THREE.BoxGeometry(0.09, 0.13, L + 0.05), h);
        for (const a of [-L / 4, L / 4]) put(new THREE.BoxGeometry(0.12, 0.9, 0.12), 0.5, a);
        // deck edge and piers
        piers.push(new THREE.BoxGeometry(0.7, 1.1, L + 0.05).rotateY(yaw).translate(px, y - 0.6, pz));
        if (k % 3 === 1) piers.push(new THREE.CylinderGeometry(0.75, 0.85, 7, 12).translate(px, y - 4, pz));
      }
    }
  }

  private buildVoltaBridges() {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.65 });

    // Bridge decks at Adomi (-80), Lower Volta (+160), and Southern Volta (+440)
    const bridges: Array<{ z: number; rise: number; hasArch: boolean }> = [
      { z: -80, rise: 3.4, hasArch: true },
      { z: 160, rise: 2.1, hasArch: false },
      { z: 440, rise: 2.1, hasArch: false },
    ];

    for (const br of bridges) {
      const bridgeGeo = new THREE.BoxGeometry(82, 0.55, 15.5, 22, 1, 1);
      const bPos = bridgeGeo.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        const bx = bPos.getX(i) + 41;
        const t = Math.max(0, Math.min(1, bx / 82));
        bPos.setY(i, bPos.getY(i) + Math.sin(t * Math.PI) * br.rise);
      }
      bridgeGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(bridgeGeo, deckMat);
      mesh.position.set(245, -0.24, br.z);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);

      // Raised bridge side guardrails for realistic depth & clean edges
      for (const railZ of [-7.65, 7.65]) {
        const railGeo = new THREE.BoxGeometry(82, 0.75, 0.42, 22, 1, 1);
        const rPos = railGeo.attributes.position;
        for (let i = 0; i < rPos.count; i++) {
          const rx = rPos.getX(i) + 41;
          const t = Math.max(0, Math.min(1, rx / 82));
          rPos.setY(i, rPos.getY(i) + Math.sin(t * Math.PI) * br.rise);
        }
        railGeo.computeVertexNormals();
        const railMesh = new THREE.Mesh(railGeo, steelMat);
        railMesh.position.set(245, 0.55, br.z + railZ);
        this.worldGroup.add(railMesh);
      }

      if (br.hasArch) {
        // Adomi Arch Bridge iconic parabolic white steel arches & cables
        for (const sideZ of [-7.4, 7.4]) {
          for (let s = 0; s < 14; s++) {
            const t1 = s / 14;
            const t2 = (s + 1) / 14;
            const x1 = 206 + t1 * 78;
            const x2 = 206 + t2 * 78;
            const y1 = 0.5 + Math.sin(t1 * Math.PI) * 18;
            const y2 = 0.5 + Math.sin(t2 * Math.PI) * 18;
            const segLen = Math.hypot(x2 - x1, y2 - y1);
            const archBeam = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.35, 0.9, 0.9), steelMat);
            archBeam.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, br.z + sideZ);
            archBeam.rotation.z = Math.atan2(y2 - y1, x2 - x1);
            this.worldGroup.add(archBeam);

            if (s > 1 && s < 13 && s % 2 === 0) {
              const deckY = 0.25 + Math.sin(t1 * Math.PI) * br.rise;
              const cableH = y1 - deckY;
              const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cableH, 6), steelMat);
              cable.position.set(x1, deckY + cableH * 0.5, br.z + sideZ);
              this.worldGroup.add(cable);
            }
          }
        }
      }
    }
  }

  private buildTemaCranes() {
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.55 });
    const legGeo = new THREE.BoxGeometry(0.95, 22, 0.95);
    const boomGeo = new THREE.BoxGeometry(28, 1.4, 2.2);
    for (const cz of [265, 365]) {
      const g = new THREE.Group();
      g.position.set(538, 0.2, cz);
      for (const lx of [-4, 4]) {
        for (const lz of [-3, 3]) {
          const leg = new THREE.Mesh(legGeo, craneMat);
          leg.position.set(lx, 11, lz);
          g.add(leg);
        }
      }
      const boom = new THREE.Mesh(boomGeo, craneMat);
      boom.position.set(-5, 22.5, 0);
      g.add(boom);
      this.worldGroup.add(g);
    }
  }

  private buildVoltaMarinaPier() {
    const pierGroup = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xc49562,
      map: this.textures.woodDeckMap,
      roughness: 0.78,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
    });

    // Main timber pier deck extending from shore X=200 out into Volta River X=226 at Z=-30
    const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.36, 7.6), deckMat);
    deck.position.set(213, 0.26, -30);
    deck.receiveShadow = true;
    pierGroup.add(deck);

    // Timber curb rails along main pier edges
    for (const edgeZ of [-33.65, -26.35]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 0.24), postMat);
      curb.position.set(212, 0.52, edgeZ);
      pierGroup.add(curb);
    }

    // Side T-jetty at X=224 spanning Z=-42..-18 for mooring speedboats & ferry
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 26), deckMat);
    jetty.position.set(224, 0.26, -30);
    jetty.receiveShadow = true;
    pierGroup.add(jetty);

    // Pilings & lantern posts
    const pilingGeo = new THREE.CylinderGeometry(0.22, 0.26, 3.0, 8);
    for (const px of [203, 211, 219, 224]) {
      for (const pz of [-33.2, -26.8]) {
        const piling = new THREE.Mesh(pilingGeo, postMat);
        piling.position.set(px, -0.75, pz);
        pierGroup.add(piling);
      }
    }
    for (const pz of [-41, -33.2, -26.8, -19]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.9, 8), postMat);
      bollard.position.set(225.2, 0.8, pz);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampMat);
      lantern.position.set(225.2, 1.35, pz);
      pierGroup.add(bollard, lantern);
    }

    // Harbor welcome sign post at shore entrance (203, -30)
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 7.8), postMat);
    arch.position.set(202, 1.9, -30);
    pierGroup.add(arch);

    this.worldGroup.add(pierGroup);
  }

  private buildPalmTrees() {
    const palms = this.props.filter((p) => p.kind === 'palm');
    if (palms.length === 0) return;

    const count = palms.length;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 6.8, 8, 5);
    trunkGeo.translate(0, 3.4, 0);
    const tPos = trunkGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const ty = tPos.getY(i);
      const t = ty / 6.8;
      tPos.setZ(i, tPos.getZ(i) + t * t * 0.65);
    }
    trunkGeo.computeVertexNormals();
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.palmBarkMap,
      roughness: 0.92,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunkInst.castShadow = !this.isSoftwareGl;

    const frondBlades: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.65, 0.08, 3.1, 1, 1, 4);
      const bPos = blade.attributes.position;
      for (let vi = 0; vi < bPos.count; vi++) {
        const bz = bPos.getZ(vi) + 1.55;
        const t = bz / 3.1;
        const archY = Math.sin(t * Math.PI * 0.78) * 0.65 - t * t * 1.15;
        const taperW = 1 - t * 0.75;
        bPos.setX(vi, bPos.getX(vi) * taperW);
        bPos.setY(vi, bPos.getY(vi) + archY);
        bPos.setZ(vi, bz);
      }
      blade.computeVertexNormals();
      blade.rotateY(ang);
      frondBlades.push(blade);
    }
    const frondGeo = mergeGeometries(frondBlades)!;
    frondBlades.forEach((b) => b.dispose());

    const frondMat = new THREE.MeshStandardMaterial({ color: 0x228b4a, roughness: 0.65 });
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, count * 2);

    // Coconut clusters beneath palm crown
    const nutA = new THREE.SphereGeometry(0.18, 6, 5);
    nutA.translate(0.18, -0.25, 0.12);
    const nutB = new THREE.SphereGeometry(0.17, 6, 5);
    nutB.translate(-0.18, -0.28, 0.1);
    const nutC = new THREE.SphereGeometry(0.17, 6, 5);
    nutC.translate(0.02, -0.26, -0.18);
    const nutGeo = mergeGeometries([nutA, nutB, nutC])!;
    nutA.dispose();
    nutB.dispose();
    nutC.dispose();
    const nutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
    const nutInst = new THREE.InstancedMesh(nutGeo, nutMat, count);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    palms.forEach((p, i) => {
      const sc = 0.88 + ((i * 37) % 100) * 0.0028;
      const baseY = groundHeightAt(p.x, p.z);
      const yaw = (i * 1.1) % (Math.PI * 2);
      const crownX = p.x + Math.sin(yaw) * 0.65 * sc;
      const crownZ = p.z + Math.cos(yaw) * 0.65 * sc;

      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0.05 * Math.sin(i), yaw, 0.05 * Math.cos(i));
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(crownX, baseY + 6.7 * sc, crownZ);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i * 2, dummy.matrix);
      nutInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.36 + (i % 5) * 0.012, 0.58, 0.34 + (i % 3) * 0.04);
      frondInst.setColorAt(i * 2, tint);

      dummy.position.set(crownX, baseY + 6.9 * sc, crownZ);
      dummy.rotation.y += 0.45;
      dummy.scale.set(sc * 0.72, sc * 0.9, sc * 0.72);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      frondInst.setColorAt(i * 2 + 1, tint);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    nutInst.instanceMatrix.needsUpdate = true;
    if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    nutInst.computeBoundingSphere();
    this.worldGroup.add(trunkInst, frondInst, nutInst);
  }

  private buildPineTrees() {
    const pines = this.props.filter((p) => p.kind === 'pine');
    if (pines.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ map: this.textures.pineBarkMap, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);

    const c1 = new THREE.ConeGeometry(2.6, 4.2, 7);
    c1.translate(0, 4.4, 0);
    const c2 = new THREE.ConeGeometry(2.0, 3.8, 7);
    c2.translate(0, 6.4, 0);
    const c3 = new THREE.ConeGeometry(1.3, 3.0, 7);
    c3.translate(0, 8.2, 0);
    const canopyGeo = mergeGeometries([c1, c2, c3])!;
    c1.dispose();
    c2.dispose();
    c3.dispose();

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, pines.length);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    pines.forEach((p, i) => {
      const sc = 0.85 + ((i * 29) % 100) * 0.0032;
      const y = groundHeightAt(p.x, p.z);
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.35 + (i % 4) * 0.015, 0.45, 0.24 + (i % 3) * 0.04);
      canopyInst.setColorAt(i, tint);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    this.worldGroup.add(trunkInst, canopyInst);
  }

  private buildBaobabsAndBoulders() {
    const baobabs = this.props.filter((p) => p.kind === 'baobab');
    if (baobabs.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.62, 1.15, 5.2, 8);
      trunkGeo.translate(0, 2.6, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x785a40, roughness: 0.95 });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, baobabs.length);

      const c1 = new THREE.SphereGeometry(2.6, 8, 6);
      c1.scale(1.35, 0.58, 1.35);
      c1.translate(0, 5.8, 0);
      const c2 = new THREE.SphereGeometry(1.7, 7, 5);
      c2.scale(1.2, 0.55, 1.2);
      c2.translate(1.2, 6.4, 0.6);
      const canopyGeo = mergeGeometries([c1, c2])!;
      c1.dispose();
      c2.dispose();
      const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
      const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, baobabs.length);

      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      baobabs.forEach((b, i) => {
        const sc = 0.85 + (i % 4) * 0.14;
        const y = groundHeightAt(b.x, b.z);
        dummy.position.set(b.x, y, b.z);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        canopyInst.setMatrixAt(i, dummy.matrix);

        tint.setHSL(0.24 + (i % 3) * 0.02, 0.42, 0.28 + (i % 3) * 0.03);
        canopyInst.setColorAt(i, tint);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      canopyInst.computeBoundingSphere();
      this.worldGroup.add(trunkInst, canopyInst);
    }

    const boulders = this.props.filter((p) => p.kind === 'boulder');
    if (boulders.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
      const rockMat = new THREE.MeshStandardMaterial({
        color: 0xb45309,
        map: this.textures.redrockMap,
        roughness: 0.92,
      });
      const inst = new THREE.InstancedMesh(rockGeo, rockMat, boulders.length);
      inst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      boulders.forEach((b, i) => {
        const y = groundHeightAt(b.x, b.z);
        dummy.position.set(b.x, y + b.radius * 0.4, b.z);
        dummy.rotation.set(i * 0.4, i * 1.2, i * 0.3);
        dummy.scale.set(b.radius * 1.1, b.radius * 0.78, b.radius * 0.95);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.worldGroup.add(inst);
    }
  }

  private buildMarketStallsAndKiosks() {
    const stalls = this.props.filter((p) => p.kind === 'stall');
    if (stalls.length > 0) {
      const tableGeo = new THREE.BoxGeometry(2.5, 0.9, 1.4);
      tableGeo.translate(0, 0.45, 0);
      const tableMat = new THREE.MeshStandardMaterial({ map: this.textures.woodDeckMap, roughness: 0.8 });
      const tables = new THREE.InstancedMesh(tableGeo, tableMat, stalls.length);

      const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 7);
      poleGeo.translate(0, 1.25, 0);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, stalls.length);

      const canopyGeo = new THREE.ConeGeometry(2.05, 0.8, 6);
      // Kente canopies belong to West African markets; elsewhere plain canvas in local colours
      const isWA = stalls.map((st) => nearestCityCulture(st.x, st.z) === 'west-africa');
      const nWA = isWA.filter(Boolean).length;
      const canopyMat = new THREE.MeshStandardMaterial({ map: this.textures.kenteMap, roughness: 0.55 });
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, Math.max(1, nWA));
      canopies.count = nWA;
      const canvasMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
      const canvases = new THREE.InstancedMesh(canopyGeo, canvasMat, Math.max(1, stalls.length - nWA));
      canvases.count = stalls.length - nWA;
      const canvasCols = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xf8fafc, 0xea580c, 0x374151, 0x7c2d12];
      const tmpC = new THREE.Color();
      let ia = 0;
      let ib = 0;

      const dummy = new THREE.Object3D();
      stalls.forEach((s, i) => {
        const y = groundHeightAt(s.x, s.z);
        dummy.position.set(s.x, y, s.z);
        dummy.rotation.set(0, (i % 4) * (Math.PI * 0.5), 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        tables.setMatrixAt(i, dummy.matrix);
        poles.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, y + 2.55, s.z);
        dummy.updateMatrix();
        if (isWA[i]) {
          canopies.setMatrixAt(ia++, dummy.matrix);
        } else {
          canvases.setMatrixAt(ib, dummy.matrix);
          canvases.setColorAt(ib++, tmpC.setHex(canvasCols[i % canvasCols.length]));
        }
      });
      tables.instanceMatrix.needsUpdate = true;
      poles.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      canvases.instanceMatrix.needsUpdate = true;
      if (canvases.instanceColor) canvases.instanceColor.needsUpdate = true;
      tables.computeBoundingSphere();
      poles.computeBoundingSphere();
      canopies.computeBoundingSphere();
      canvases.computeBoundingSphere();
      this.worldGroup.add(tables, poles, canopies, canvases);
    }

    const kiosks = this.props.filter((p) => p.kind === 'kiosk');
    if (kiosks.length > 0) {
      const bodyGeo = new THREE.BoxGeometry(1.5, 2.3, 1.4);
      bodyGeo.translate(0, 1.15, 0);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
      const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, kiosks.length);
      const kCol = new THREE.Color();

      const roofGeo = new THREE.BoxGeometry(1.85, 0.24, 1.85);
      roofGeo.translate(0, 2.4, 0);
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const roofs = new THREE.InstancedMesh(roofGeo, roofMat, kiosks.length);

      const dummy = new THREE.Object3D();
      kiosks.forEach((k, i) => {
        const y = groundHeightAt(k.x, k.z);
        dummy.position.set(k.x, y, k.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        roofs.setMatrixAt(i, dummy.matrix);
        const wa = nearestCityCulture(k.x, k.z) === 'west-africa';
        bodies.setColorAt(i, kCol.setHex(wa ? 0xfacc15 : [0x166534, 0x1e3a8a, 0x9f1239, 0x334155][i % 4]));
        roofs.setColorAt(i, kCol.setHex(wa ? 0x0284c7 : 0xe5e7eb));
      });
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
      bodies.instanceMatrix.needsUpdate = true;
      roofs.instanceMatrix.needsUpdate = true;
      bodies.computeBoundingSphere();
      roofs.computeBoundingSphere();
      this.worldGroup.add(bodies, roofs);
    }
  }

  private buildStreetLamps() {
    const spots: Array<[number, number]> = [];
    // Accra, Kumasi, Manhyia, Tamale, Takoradi, Tema streetlamps
    for (let z = -180; z <= 160; z += 42) {
      if (Math.abs(z) > 12) {
        spots.push([9, z], [-9, z], [-311, z], [-401, z], [-419, z], [-491, z]);
      }
    }
    for (let x = -520; x <= -260; x += 48) {
      spots.push([x, -81], [x, -99], [x, -176], [x, 81]);
    }
    for (let x = -150; x <= 140; x += 48) {
      if (Math.abs(x) > 14) spots.push([x, -432], [x, -348]);
    }
    for (const [x, z] of [
      [-350, 332], [-420, 332], [352, 220], [352, 340], [352, -210], [352, -310],
    ]) {
      spots.push([x, z]);
    }
    for (const sp of spots) {
      const m = relocateCorePoint(sp[0], sp[1]);
      sp[0] = m.x;
      sp[1] = m.z;
    }
    for (const city of GHANA_CITIES.slice(6)) {
      if (city.id === 'manhyia' || city.id.includes('airport') || city.id === 'volta-marina') continue;
      spots.push([city.x + 12, city.z + 24], [city.x - 12, city.z - 24], ...kerbSpots(city.id, 46, city.isTown ? 12 : 26, 1));
    }

    const postGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.4, 7);
    postGeo.translate(0, 2.7, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
    const bulbGeo = new THREE.SphereGeometry(0.24, 7, 7);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.5,
    });

    const posts = new THREE.InstancedMesh(postGeo, postMat, spots.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, spots.length);
    const dummy = new THREE.Object3D();

    spots.forEach(([x, z], i) => {
      const y = groundHeightAt(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 5.45, z);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    });
    posts.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    this.worldGroup.add(posts, bulbs);
  }

  private buildStreetDetails() {
    const cwGeo = new THREE.PlaneGeometry(11.8, 3.4);
    cwGeo.rotateX(-Math.PI / 2);
    const cwMat = new THREE.MeshBasicMaterial({
      map: this.textures.crosswalkMap,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    const cwSpots: Array<[number, number, number]> = [];
    for (const rx of [0, -80, -320, -410, 360]) {
      for (const rz of [-80, 0, 80, 160]) {
        if (rx === 360 && rz === 80) continue;
        cwSpots.push([rx, rz - 9.5, 0], [rx, rz + 9.5, 0]);
      }
    }
    cwSpots.push([0, -430, 0], [0, -350, 0], [-320, 330, 0], [-320, 430, 0]);
    for (const sp of cwSpots) {
      const m = relocateCorePoint(sp[0], sp[1]);
      sp[0] = m.x;
      sp[1] = m.z;
    }

    const cwInst = new THREE.InstancedMesh(cwGeo, cwMat, cwSpots.length);
    cwInst.renderOrder = 4;
    const dummy = new THREE.Object3D();
    cwSpots.forEach(([x, z, rot], i) => {
      dummy.position.set(x, groundHeightAt(x, z) + 0.125, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cwInst.setMatrixAt(i, dummy.matrix);
    });
    cwInst.instanceMatrix.needsUpdate = true;
    cwInst.computeBoundingSphere();
    this.worldGroup.add(cwInst);

    const sigSpots: Array<[number, number]> = [
      [8.5, -9.5], [-8.5, 9.5], [-71.5, -9.5], [-88.5, 9.5],
      [-311.5, -9.5], [-328.5, 9.5], [8.5, -431], [-311.5, 331], [351.5, 169],
    ].map(([x, z]) => {
      const m = relocateCorePoint(x, z);
      return [m.x, m.z] as [number, number];
    });
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.8, 7);
    poleGeo.translate(0, 2.9, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.35 });
    const headGeo = new THREE.BoxGeometry(0.45, 1.15, 0.45);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x22c55e,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, sigSpots.length);
    const heads = new THREE.InstancedMesh(headGeo, headMat, sigSpots.length);
    sigSpots.forEach(([sx, sz], i) => {
      const y = groundHeightAt(sx, sz);
      dummy.position.set(sx, y, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sx, y + 5.6, sz);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    heads.computeBoundingSphere();
    this.worldGroup.add(poles, heads);
  }

  private getCurrentChapter(): StoryChapter | null {
    if (this.story.completed) return null;
    const cfg = LIFE_PATHS[this.story.lifePathId];
    return cfg.chapters[this.story.chapterIndex] ?? null;
  }

  /** Everything a mission set piece is allowed to do to the world. */
  private makeDirector(): MissionDirector {
    const self = this;
    return new MissionDirector({
      realm: () => self.realm,
      get player() {
        return self.player;
      },
      driven: () => (self.player.drivenVehicleId ? self.vehicles.find((v) => v.id === self.player.drivenVehicleId) ?? null : null),
      vehicle: (id) => (id ? self.vehicles.find((v) => v.id === id) ?? null : null),
      groundY: (x, z) => self.activeGroundY(x, z),
      inWater: (x, z) => self.activeInWater(x, z),
      isClear: (x, z, r) => {
        if (self.realm === 'moon' && (x < MOON_BOUNDS.minX + 30 || x > MOON_BOUNDS.maxX - 30 || z < MOON_BOUNDS.minZ + 30 || z > MOON_BOUNDS.maxZ - 30)) return false;
        return !resolveCircleRectCollisions(x, z, r, self.buildings, self.props, self.spatialIndex).hit;
      },
      spawnVehicle: (kind, x, z, o) => self.spawnMissionVehicle(kind, x, z, o),
      removeVehicle: (id) => self.removeMissionVehicle(id),
      seat: (v) => self.seatPlayer(v),
      spawnEnemies: (x, z, count, boss, spread) => self.spawnMissionEnemies(x, z, count, boss, self.missionState.levelNumber, self.step.idx, spread),
      enemiesLeft: () => self.missionFoes().length,
      boss: () => {
        const b = self.missionFoes().find((p) => p.isBoss);
        return b ? { name: b.bossName ?? 'Boss', hp: Math.max(0, b.hp), maxHp: b.maxHp } : null;
      },
      shoot: (x, y, z, tx, ty, tz, speed, dmg, spread) => {
        const d = Math.hypot(tx - x, ty - y, tz - z) || 1;
        const r = () => (Math.random() - 0.5) * 2 * spread * speed;
        self.spawnProjectile(false, x, y, z, ((tx - x) / d) * speed + r(), ((ty - y) / d) * speed + r() * 0.5, ((tz - z) / d) * speed + r(), self.player.drivenVehicleId ? dmg : dmg * 0.4, 1.6);
        self.spawnParticle(x, y, z, 0, 0.4, 0, 0xff5533, 0.3, 0.1);
        if (Math.hypot(x - self.player.x, z - self.player.z) < 400) self.audio.playWeaponFire('smg', { x, y, z });
      },
      blast: (x, y, z, power, dmg) => self.missionBlast(x, y, z, power, dmg),
      drive: (v, throttle, steer, dt) => {
        stepVehiclePhysics(v, { throttle, steer, handbrake: false }, dt, self.buildings, self.props, self.spatialIndex, self.realm === 'moon' ? moonGroundHeightAt : groundHeightAt);
      },
      float: (v, steer, dt) => self.floatOnWater(v, steer, dt),
      banner: (text, seconds = 2) => {
        self.stuntBanner = text;
        self.stuntBannerTimer = seconds;
      },
      chime: () => self.audio.playPickup(),
      add: (o) => {
        self.realmGroup().add(o);
      },
      fx: self.fx,
    });
  }

  private missionFoes(): PedActor[] {
    return this.peds.filter((p) => p.alive && p.missionLevel === this.missionState.levelNumber && p.missionStep === this.step.idx);
  }

  /** A meteor, a shell or a fuel tank going up. */
  private missionBlast(x: number, y: number, z: number, power: number, dmg: number) {
    this.fx.explosion(x, y + 0.6, z, power);
    const d = Math.hypot(this.player.x - x, this.player.y - y, this.player.z - z);
    const near = Math.max(0, 1 - d / 150);
    if (d < 900) this.audio.playMassiveExplosion({ x, y, z });
    if (near > 0) {
      this.camState.trauma = Math.min(1, Math.max(this.camState.trauma, 0.8 * near * near));
    }
    if (d < 8.5) {
      const k = 1 - d / 12;
      const v = this.player.drivenVehicleId ? this.vehicles.find((q) => q.id === this.player.drivenVehicleId) : null;
      if (v) {
        v.health = Math.max(0, v.health - dmg * 1.5 * k);
        if (v.health <= 0) this.explodeVehicle(v);
      }
      if (this.phase === 'playing') this.applyPlayerDamage(dmg * k * (v ? 0.4 : 0.8));
    }
    for (const p of this.peds) {
      if (p.alive && !p.hostile && p.personality === 'civilian' && Math.abs(p.x - x) < 45 && Math.abs(p.z - z) < 45) {
        this.frighten(p, x, z, false, 9);
        p.sawCrimeAt = undefined;
      }
    }
  }

  private removeMissionVehicle(id: string) {
    for (const [list, rigs] of [
      [this.earthVehicles, this.earthVehicleRigs],
      [this.moonVehicles, this.moonVehicleRigs],
    ] as Array<[VehicleState[], Map<string, VehicleRig>]>) {
      const i = list.findIndex((v) => v.id === id);
      if (i < 0) continue;
      rigs.get(id)?.group.removeFromParent();
      rigs.delete(id);
      list.splice(i, 1);
    }
    if (this.lockedTarget?.kind === 'vehicle' && this.lockedTarget.id === id) this.lockedTarget = null;
  }

  /** Get out of whatever the player is in, without the door routine. */
  private unseatPlayer() {
    if (this.mount) this.tryMountOrDismount();
    if (this.player.drivenVehicleId) {
      const cur = this.vehicles.find((v) => v.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
    }
    this.player.drivenVehicleId = null;
    this.playerRig.group.visible = true;
    this.closeParachute();
    this.autopilot = false;
    this.flightLandingMode = false;
    this.flightAutoHold = true;
    this.flightPath = 0;
    this.prevGroundY = null;
    this.player.airtime = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.wasInWater = false;
  }

  private seatPlayer(v: VehicleState) {
    if (this.activeInterior) this.exitCurrentInterior(false);
    const far = Math.hypot(v.x - this.player.x, v.z - this.player.z) > 60;
    this.unseatPlayer();
    v.isPlayerDriven = true;
    v.isNpcTraffic = false;
    this.player.drivenVehicleId = v.id;
    this.player.x = v.x;
    this.player.y = v.y;
    this.player.z = v.z;
    this.player.heading = v.heading;
    this.playerRig.group.visible = false;
    this.step.markedVehicleId = v.id;
    this.camState.yaw = v.heading;
    this.camState.driveYawOffset = 0;
    if (far && this.realm === 'earth') {
      this.streamWorldAround(v.x, v.z, true);
      this.recycleAmbientCrowdAround(v.x, v.z, true);
    } else if (this.realm === 'moon') this.rebuildMoonTerrain(v.x, v.z);
    if (far && !this.cine && this.step.idx > 0 && this.phase === 'playing') this.startCine(2.4, this.currentStep()?.label ?? '');
    this.snapCameraBehindPlayer();
  }

  /** How high above the player a camera must be, out along a direction, to see over the roofs between. */
  private clearHeight(focus: { x: number; y: number; z: number }, yaw: number, far: number): number {
    let need = 0;
    for (let d = 5; d <= far + 3; d += 3) {
      const x = focus.x - Math.sin(yaw) * d;
      const z = focus.z - Math.cos(yaw) * d;
      for (const b of this.cine?.roofs ?? []) {
        if (x < b.minX - 2 || x > b.maxX + 2 || z < b.minZ - 2 || z > b.maxZ + 2) continue;
        need = Math.max(need, ((b.height + 3 - focus.y) / Math.min(d, far)) * far);
      }
    }
    return need;
  }

  private startCine(len: number, title?: string) {
    const m = this.missionState.current;
    this.cine = { t: 0, len, title: title ?? m.title, place: title ? '' : m.locationName, act: title ? '' : `Mission ${m.level}`, swing: null, roofs: [], page: 0, pageT: 0 };
  }

  /** Who a line belongs to: whose picture, and what they are called. */
  private voice(who: string) {
    if (who === 'me') return { who: this.characterId as string, name: CHARACTER_PROFILES[this.characterId].alias, job: 'You' };
    return { who, name: CAST[who]?.name ?? who, job: CAST[who]?.job ?? '' };
  }

  private linePage([who, text]: Line, at: number, ending = false): StoryPageHud {
    return { kind: 'line', ...this.voice(who), text, at, ending };
  }

  /** The scene that opens a mission: where things stand, who is asking and why, then what has to be done. */
  private startStory(level: number) {
    const story = missionStory(level);
    const m = this.missionState.current;
    this.storyTold = level;
    this.startCine(4.6);
    this.cine!.pages = [
      { kind: 'opening', text: story.opening, at: 0 },
      ...story.talk.map((l, i) => this.linePage(l, i + 1)),
      { kind: 'plan', steps: (m.steps ?? []).map((s, i) => ({ label: s.label, why: story.plan[i] })), reward: m.rewardCash, at: story.talk.length + 1 },
    ];
  }

  /** The scene that closes a mission, and then the results. */
  private startEnding() {
    const finish = () => this.completeCurrentPoliceMission();
    this.talkQueue = [];
    this.missionDialogue = null;
    this.startCine(0.01, '');
    this.cine!.pages = missionStory(this.missionState.levelNumber).after.map((l, i) => this.linePage(l, i, true));
    this.cine!.then = finish;
    this.emitHud();
  }

  /** On to the next line of a scene. */
  public nextCine() {
    const c = this.cine;
    if (!c?.pages || c.page >= c.pages.length - 1) return this.skipCine();
    c.page++;
    c.pageT = 0;
    this.emitHud();
  }

  /** Talk while you play, one line after another. */
  private speak(lines: Line[]) {
    this.talkQueue = [...lines];
    this.missionDialogue = null;
    this.sayNext();
  }

  private sayNext() {
    const l = this.talkQueue.shift();
    if (!l) {
      this.missionDialogue = null;
      return;
    }
    const v = this.voice(l[0]);
    this.missionDialogue = { who: v.who, speaker: v.name, text: l[1], timer: lineSeconds(l[1]) + 0.8 };
  }

  private speakStep() {
    this.speak(missionStory(this.missionState.levelNumber).during[this.step.idx] ?? []);
  }

  public skipCine() {
    if (this.cine) {
      const then = this.cine.then;
      const cut = Boolean(this.cine.pages) && !then;
      this.cine = null;
      // the scene ends with a cut, not with the camera swinging round through you
      if (cut) this.camCut = true;
      this.keysHeld.clear();
      then?.();
      this.emitHud();
    }
  }

  /** Put the player where a mission starts, wherever on Earth or off it that is, and begin. */
  private beginMissionAtStart(level: number) {
    if (this.activeInterior) this.exitCurrentInterior(false);
    const m = getPoliceMission(level, this.story.lifePathId);
    const st = m.steps![0];
    const realm = st.realm && st.kind !== 'space' ? st.realm : 'earth';
    this.director.clear();
    this.unseatPlayer();
    if (this.realm !== realm) this.switchRealm(realm);
    const at = st.mount ?? stepTarget(st) ?? { x: m.targetX, z: m.targetZ };
    const back = st.mount ? 0 : st.kind === 'goto' ? 75 : st.kind === 'steal' ? 17 : 24;
    let x = at.x;
    let z = at.z;
    if (realm !== 'iss' && back) {
      // on dry land, clear of walls
      for (let k = 0; k < 12; k++) {
        const a = Math.PI * 1.25 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.55;
        const q = resolveCircleRectCollisions(at.x + Math.sin(a) * back, at.z + Math.cos(a) * back, 0.7, this.buildings, this.props, this.spatialIndex);
        x = q.x;
        z = q.z;
        if (!this.activeInWater(x, z)) break;
      }
    } else if (realm === 'iss') {
      x = 0;
      z = 5.5;
    }
    this.player.x = x;
    this.player.z = z;
    this.player.y = realm === 'iss' ? 0.3 : this.activeGroundY(x, z);
    this.player.heading = realm === 'iss' ? Math.PI : Math.atan2(at.x - x, at.z - z);
    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
    this.player.health = this.player.maxHealth;
    this.player.armor = Math.max(this.player.armor, 60);
    this.player.stamina = 100;
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.stockUp();
    if (realm === 'earth') this.streamWorldAround(x, z, true);
    else if (realm === 'moon') this.rebuildMoonTerrain(x, z);
    this.recycleAmbientCrowdAround(x, z, true);
    this.spawnPoliceMission(level, true);
    this.startStory(level);
    this.stuntBanner = null;
    this.snapCameraBehindPlayer();
  }

  private stockUp() {
    this.ammo.pistol = Math.max(this.ammo.pistol, 120);
    this.ammo.smg = Math.max(this.ammo.smg, 210);
    this.ammo.shotgun = Math.max(this.ammo.shotgun, 40);
    this.ammo.rifle = Math.max(this.ammo.rifle, 180);
    if (this.currentWeapon === 'fists') this.selectWeapon('smg', true);
  }

  /** Walk away from the mission: it waits, unstarted, for you to come back to it. */
  private leaveMission() {
    if (!this.step.spawned && this.step.idx === 0) return;
    this.spawnPoliceMission(this.missionState.levelNumber);
  }

  private getActiveWaypoint(): { x: number; z: number } | null {
    if (this.customWaypoint) return this.customWaypoint;
    if (this.missionState.current.steps) return this.currentStepTarget();
    const checkpoint = this.missionState.current.checkpoints[this.missionCheckpointIndex];
    return {
      x: checkpoint?.x ?? this.missionState.current.targetX,
      z: checkpoint?.z ?? this.missionState.current.targetZ,
    };
  }

  private syncWaypointBeaconPosition() {
    if (!this.waypointBeacon) return;
    if (this.realm !== 'earth') {
      this.waypointBeacon.visible = false;
      return;
    }
    const wp = this.getActiveWaypoint();
    if (!wp) {
      this.waypointBeacon.visible = false;
      return;
    }
    // set pieces mark their own gates, rings and vehicles
    const st = this.currentStep();
    this.waypointBeacon.visible = Boolean(this.customWaypoint) || !this.step.spawned || !st || ['goto', 'steal', 'eliminate', 'defend'].includes(st.kind);
    this.waypointBeacon.position.set(wp.x, groundHeightAt(wp.x, wp.z), wp.z);
  }

  private activeGroundY(x: number, z: number): number {
    if (this.realm === 'iss') return 0;
    if (this.realm === 'moon') return moonGroundHeightAt(x, z);
    return groundHeightAt(x, z);
  }

  private activeInWater(x: number, z: number): boolean {
    return this.realm === 'earth' && isInWaterAt(x, z);
  }

  public setCustomWaypoint(x: number, z: number) {
    const bounds =
      this.realm === 'moon' ? MOON_BOUNDS : this.realm === 'iss' ? ISS_BOUNDS : WORLD_BOUNDS;
    this.customWaypoint = {
      x: THREE.MathUtils.clamp(x, bounds.minX + 10, bounds.maxX - 10),
      z: THREE.MathUtils.clamp(z, bounds.minZ + 10, bounds.maxZ - 10),
    };
    this.syncWaypointBeaconPosition();
    const loc = getRealmLocationDetails(this.realm, this.customWaypoint.x, this.customWaypoint.z);
    this.stuntBanner = `GPS SET: ${loc.district.toUpperCase()}`;
    this.stuntBannerTimer = 2.2;
    this.emitHud();
  }

  /** Instant realm switch (used internally once a flight has physically arrived). */
  private arriveInRealmInstant(targetRealm: WorldRealm, cityId?: string) {
    if (this.activeInterior) {
      this.exitCurrentInterior(false);
    }
    this.rocketLaunchState = null;
    this.switchRealm(targetRealm, cityId);
    this.mapOpen = false;
    this.phase = 'playing';
    this.onPhaseChange('playing');
    this.audio.unlock();
    this.snapCameraBehindPlayer();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
    this.audio.playPickup();
    this.stuntBanner =
      targetRealm === 'iss'
        ? 'DOCKED AT INTERNATIONAL SPACE STATION!'
        : targetRealm === 'moon'
          ? 'WELCOME TO THE MOON — MEET ALIENS & EXPLORE!'
          : 'RE-ENTRY COMPLETE — WELCOME BACK TO EARTH!';
    this.stuntBannerTimer = 3.2;
    this.emitHud();
  }

  /** Menu / map / station travel: always a real rocket flight, never a teleport. */
  public travelToSpaceRealm(targetRealm: WorldRealm, cityId?: string) {
    if (this.currentStep()?.kind !== 'space') this.leaveMission();
    this.beginSpaceTrip(targetRealm, cityId);
  }

  public launchRocketTo(dest: WorldRealm) {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (!v || v.spec.spacecraftRole !== 'rocket') return;
    if (this.spaceTrip) return;
    this.beginSpaceTrip(dest);
  }

  private legacyLaunchRocketTo(dest: WorldRealm) {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (!v || v.spec.spacecraftRole !== 'rocket') return;
    if (this.rocketLaunchState?.active) return;

    this.rocketLaunchState = {
      active: true,
      dest,
      timer: 2.35,
      vehicleId: v.id,
      startY: v.y,
    };
    this.audio.unlock();
    this.audio.playMassiveExplosion();
    this.camState.trauma = 0.72;
    const destName = dest === 'iss' ? 'ISS ORBITAL STATION' : dest === 'moon' ? 'THE MOON COLONY' : 'PLANET EARTH';
    this.stuntBanner = `IGNITION! LAUNCHING TO ${destName}...`;
    this.stuntBannerTimer = 2.8;
    this.emitHud();
  }


  // ---------------------------------------------------------------------------
  // Continuous space trips: pad → sky → space → pad, with no teleports
  // ---------------------------------------------------------------------------

  private rocketPads = new Map<string, { x: number; z: number; heading: number; realm: WorldRealm }>();

  private ensureSpaceScene(): SpaceScene {
    if (!this.spaceScene) {
      const craft = createVehicleMesh(VEHICLE_SPECS.rocket, this.textures.contactShadowMap, this.isSoftwareGl);
      craft.group.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) o.visible = false;
      });
      craft.driverHead.visible = false;
      this.spaceCraftRig = craft;
      this.spaceScene = createSpaceScene(this.textures, craft.group, this.isSoftwareGl);
      this.spaceGeometry = flightGeometry();
      // Orient the ISS: docking port (+Z) faces the incoming craft, solar truss across the orbit
      const g = this.spaceGeometry;
      const zAxis = g.issPrograde.clone().negate();
      const yAxis = g.issUp.clone();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
      this.spaceScene.iss.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      this.spaceScene.iss.position.copy(g.issPos);
    }
    return this.spaceScene;
  }

  private rocketLatLon(rocketId: string | null): [number, number] {
    const byRocket: Record<string, string> = { 'rocket-usa': 'cape-canaveral', 'rocket-paris': 'paris', 'rocket-tokyo': 'tokyo' };
    const cityId = rocketId ? byRocket[rocketId] : undefined;
    const geo = cityId ? GEO_CITIES.find((c) => c.id === cityId) : undefined;
    if (geo) return [geo.lat, geo.lon];
    // a mission's own rocket goes up from wherever it stands
    const own = rocketId?.startsWith('mission-veh-') && this.realm === 'earth' ? this.vehicles.find((v) => v.id === rocketId) : null;
    if (!own) return EARTH_LANDING_LATLON;
    const g = worldToGeo(own.x, own.z);
    return [g.lat, g.lon];
  }

  /** Put the player in the driver's seat of a rocket standing on its pad. */
  private boardRocketOnPad(rocketId: string, altitude = 0): VehicleState | null {
    const v = this.vehicles.find((veh) => veh.id === rocketId);
    if (!v) return null;
    const pad = this.rocketPads.get(rocketId);
    if (pad) {
      v.x = pad.x;
      v.z = pad.z;
      v.heading = pad.heading;
    }
    if (this.player.drivenVehicleId && this.player.drivenVehicleId !== v.id) {
      const cur = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
    }
    v.destroyed = false;
    v.health = Math.max(v.health, 100);
    v.speed = 0;
    v.lateralVel = 0;
    v.y = this.activeGroundY(v.x, v.z) + altitude;
    v.isPlayerDriven = true;
    v.hasDriver = false;
    this.player.drivenVehicleId = v.id;
    this.player.x = v.x;
    this.player.z = v.z;
    this.player.y = v.y;
    this.player.heading = v.heading;
    this.playerRig.group.visible = false;
    return v;
  }

  /** Start a real flight to `dest`. From Earth or the Moon the player boards a rocket at a spaceport. */
  public beginSpaceTrip(dest: WorldRealm, cityId?: string) {
    if (this.spaceTrip) return;
    if (this.activeInterior) this.exitCurrentInterior(false);
    this.mapOpen = false;
    if (this.phase !== 'playing') {
      this.phase = 'playing';
      this.onPhaseChange('playing');
    }
    this.audio.unlock();
    if (dest === this.realm) {
      if (dest === 'moon' && cityId) this.fastTravelToCity(cityId);
      return;
    }

    let rocket: VehicleState | null = null;
    if (this.realm === 'earth' || this.realm === 'moon') {
      const driven = this.player.drivenVehicleId ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) : null;
      if (driven && driven.spec.spacecraftRole === 'rocket') {
        rocket = driven;
      } else {
        // Walk-on boarding at the nearest spaceport (a ride across the same planet, not to space)
        let best: VehicleState | null = null;
        let bestD = Infinity;
        for (const v of this.vehicles) {
          if (v.spec.spacecraftRole !== 'rocket') continue;
          const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
          if (d < bestD) {
            bestD = d;
            best = v;
          }
        }
        if (best) {
          rocket = this.boardRocketOnPad(best.id);
          if (rocket) this.streamWorldAround(rocket.x, rocket.z, true);
        }
      }
      if (!rocket) return;
      rocket.y = this.activeGroundY(rocket.x, rocket.z);
      rocket.speed = 0;
    }

    const from = this.realm as FlightBody;
    // before the engines light: the station is one big model (the Moon is put up during the climb)
    if (dest === 'iss') this.ensureIssStage();
    const geo = (this.ensureSpaceScene(), this.spaceGeometry!);
    const launchLatLon = this.rocketLatLon(rocket?.id ?? null);
    const segments = planFlight(from, dest as FlightBody, launchLatLon, geo);
    const localAscent = from === 'iss' ? 0 : from === 'earth' ? 12 : 9;
    const localLanding = dest === 'iss' ? 0 : dest === 'earth' ? 14 : 11;
    const total = localAscent + segments.reduce((a, sgm) => a + sgm.duration, 0) + localLanding;
    this.spaceTrip = {
      from,
      to: dest as FlightBody,
      cityId,
      stage: from === 'iss' ? 'transit' : 'local-ascent',
      stageTime: 0,
      segIndex: 0,
      segTime: 0,
      segments,
      rocketId: rocket?.id ?? null,
      padY: rocket ? rocket.y : 0,
      localAscent,
      localLanding,
      total,
      elapsed: 0,
      camYaw0: this.camState.yaw,
      fade: from === 'iss' ? 1 : 0,
      fadeColor: from === 'iss' ? '#000000' : '#ffffff',
      warp: 1,
      label: from === 'iss' ? 'BOARDING CREW CAPSULE' : 'IGNITION SEQUENCE',
      altitudeKm: from === 'iss' ? ISS_ALT : 0,
      speedKms: 0,
      prevFar: this.camera.far,
    };
    this.camera.far = Math.max(this.camera.far, 9000);
    this.camera.updateProjectionMatrix();
    if (this.spaceTrip.stage === 'transit') this.enterTransit();
    this.camState.trauma = 0.7;
    this.audio.playMassiveExplosion();
    const destName = dest === 'iss' ? 'THE INTERNATIONAL SPACE STATION' : dest === 'moon' ? 'THE MOON' : 'EARTH';
    this.stuntBanner = from === 'iss' ? `UNDOCKING · COURSE SET FOR ${destName}` : `LIFTOFF! COURSE SET FOR ${destName}`;
    this.stuntBannerTimer = 3;
    this.emitHud();
  }

  private enterTransit() {
    const trip = this.spaceTrip!;
    const sc = this.ensureSpaceScene();
    trip.stage = 'transit';
    trip.segIndex = 0;
    trip.segTime = 0;
    resetTrail(sc);
    this.spaceScene!.iss.visible = true;
  }

  private spaceNose = new THREE.Vector3(0, 1, 0);
  private spacePos = new THREE.Vector3();

  /** Advance the active trip. Returns true while the space scene should be rendered instead of the world. */
  private updateSpaceTrip(dt: number): boolean {
    const trip = this.spaceTrip;
    if (!trip) return false;
    const warpHeld = this.keysHeld.has('Space') || this.touchInput.gas || this.touchInput.jump;

    if (trip.stage === 'local-ascent' || trip.stage === 'local-landing') {
      const v = trip.rocketId ? this.vehicles.find((veh) => veh.id === trip.rocketId) : null;
      if (!v) {
        this.finishSpaceTrip(false);
        return false;
      }
      trip.stageTime += dt;
      trip.elapsed += dt;
      const earth = this.realm === 'earth';
      const dur = trip.stage === 'local-ascent' ? trip.localAscent : trip.localLanding;
      const height = earth ? 1500 : 700;
      const k = Math.min(1, trip.stageTime / dur);
      const handoverKm = earth ? HANDOVER_ALT_EARTH : HANDOVER_ALT_MOON;
      if (trip.stage === 'local-ascent') {
        v.y = trip.padY + height * k * k;
        trip.altitudeKm = handoverKm * k * k;
        trip.speedKms = (2 * handoverKm * k) / dur;
        trip.label = k < 0.12 ? 'LIFTOFF' : k < 0.6 ? 'CLEARING THE TOWER · PITCH PROGRAM' : earth ? 'CLIMBING THROUGH THE CLOUDS' : 'LUNAR ASCENT';
        // Fade through the cloud deck (Earth) or a short dip (Moon) into the space view
        trip.fade = earth ? Math.max(0, (k - 0.82) / 0.18) : Math.max(0, (k - 0.9) / 0.1);
        trip.fadeColor = earth ? '#eef2f7' : '#000000';
      } else {
        const u = 1 - k;
        v.y = trip.padY + height * u * u;
        trip.altitudeKm = handoverKm * u * u;
        trip.speedKms = (2 * handoverKm * u) / dur;
        trip.label = k < 0.55 ? (earth ? 'DESCENT THROUGH THE CLOUDS' : 'TERMINAL DESCENT') : k < 0.92 ? 'LANDING BURN · LEGS DEPLOYED' : 'TOUCHDOWN';
        trip.fade = Math.max(0, 1 - trip.stageTime / 1.1);
      }
      this.player.x = v.x;
      this.player.y = v.y;
      this.player.z = v.z;
      this.camState.trauma = Math.min(0.55, this.camState.trauma + dt * (k < 0.25 || k > 0.75 ? 1.2 : 0.4));
      if (dt > 0) this.emitRocketPlume(v, trip.padY, dt);
      if (k >= 1) {
        if (trip.stage === 'local-ascent') {
          this.enterTransit();
          trip.fade = 1;
        } else {
          v.y = trip.padY;
          this.player.y = v.y;
          this.finishSpaceTrip(true);
          return false;
        }
      }
      return false;
    }

    // ----- Transit through space -----
    const seg = trip.segments[trip.segIndex];
    trip.warp = seg.warp && warpHeld ? 5 : 1;
    trip.segTime += dt * trip.warp;
    trip.elapsed += dt * trip.warp;
    const t = Math.min(1, trip.segTime / seg.duration);
    const sc = this.spaceScene!;
    seg.pos(t, this.spacePos);
    const ahead = seg.pos(Math.min(1, t + 0.004), new THREE.Vector3());
    let vel = ahead.sub(this.spacePos);
    if (vel.lengthSq() < 1e-10) vel = seg.pos(t, new THREE.Vector3()).sub(seg.pos(Math.max(0, t - 0.004), new THREE.Vector3()));
    if (vel.lengthSq() > 1e-12) {
      const target = vel.normalize();
      if (seg.orient === 'retro') target.negate();
      this.spaceNose.lerp(target, 1 - Math.exp(-dt * 3)).normalize();
    }
    const centerEarth = this.spacePos.length();
    const centerMoon = this.spacePos.distanceTo(MOON_CENTER);
    const altE = centerEarth - R_EARTH;
    const altM = centerMoon - R_MOON;
    trip.altitudeKm = Math.min(altE, altM);
    trip.speedKms = seg.speed(t);
    trip.label = seg.label;
    if (trip.fade > 0) trip.fade = Math.max(0, trip.fade - dt / 1.2);

    // Camera: chase behind the craft, orbitable by drag; pulled back in long coasts
    const up = (altM < altE ? this.spacePos.clone().sub(MOON_CENTER) : this.spacePos.clone()).normalize();
    let camUp = up.clone().sub(this.spaceNose.clone().multiplyScalar(up.dot(this.spaceNose)));
    if (camUp.lengthSq() < 1e-6) camUp = new THREE.Vector3().crossVectors(this.spaceNose, new THREE.Vector3(1, 0, 0));
    camUp.normalize();
    const wantWide = seg.wide || this.cameraMode === 'chase-far';
    trip.camDist = THREE.MathUtils.damp(trip.camDist ?? 0.042, wantWide ? 0.11 : 0.042, 1.2, dt);
    const userYaw = this.camState.driveYawOffset + (this.camState.yaw - trip.camYaw0);
    // Three-quarter chase view: behind, above and to the side so the whole rocket reads on screen
    const sideAxis = new THREE.Vector3().crossVectors(this.spaceNose, camUp).normalize();
    const offset = this.spaceNose
      .clone()
      .multiplyScalar(-trip.camDist * 0.55)
      .addScaledVector(camUp, trip.camDist * (0.35 + this.camState.pitchOffset))
      .addScaledVector(sideAxis, trip.camDist * 0.75);
    offset.applyAxisAngle(this.spaceNose, userYaw);
    const shake = seg.burn ? 0.00012 : 0;
    offset.x += (Math.random() - 0.5) * shake;
    offset.y += (Math.random() - 0.5) * shake;
    updateSpaceScene(sc, this.spacePos, this.spaceNose, offset, camUp, this.camera.fov, this.camera.aspect, this.elapsedSec);

    // Engine flame, plasma, contrail
    const flame = this.spaceCraftRig?.flameCone;
    if (flame) {
      flame.visible = seg.burn;
      const vac = THREE.MathUtils.clamp(altE / 80, 0, 1);
      flame.scale.set(0.9 + Math.random() * 0.25 + vac * 1.4, 0.85 + Math.random() * 0.55 + vac * 0.8, 0.9 + Math.random() * 0.25 + vac * 1.4);
    }
    const plasma = seg.plasma ? seg.plasma(t) : 0;
    (sc.plasma.material as THREE.MeshBasicMaterial).opacity = plasma * (0.55 + Math.random() * 0.25);
    sc.plasma.position.set(0, -0.002, 0);
    if (altE < 70 && seg.burn) pushTrail(sc, this.spacePos);
    sc.trail.visible = altE < 90;

    if (t >= 1) {
      trip.segIndex++;
      trip.segTime = 0;
      if (trip.segIndex >= trip.segments.length) {
        this.arriveFromTransit();
        return trip.to === 'iss' ? false : false;
      }
    }
    return true;
  }

  private arriveFromTransit() {
    const trip = this.spaceTrip!;
    if (trip.to === 'iss') {
      this.switchRealm('iss');
      this.finishSpaceTrip(true);
      return;
    }
    this.switchRealm(trip.to, trip.to === 'earth' ? 'kotoka-spaceport' : trip.cityId);
    const padRocket = trip.to === 'earth' ? 'rocket-kotoka' : 'rocket-moon-return';
    const height = trip.to === 'earth' ? 1500 : 700;
    const v = this.boardRocketOnPad(padRocket, 0);
    if (!v) {
      this.finishSpaceTrip(false);
      return;
    }
    trip.padY = v.y;
    v.y = trip.padY + height;
    this.player.y = v.y;
    trip.rocketId = v.id;
    trip.stage = 'local-landing';
    trip.stageTime = 0;
    trip.fade = 1;
    trip.fadeColor = trip.to === 'earth' ? '#eef2f7' : '#000000';
    this.camera.far = Math.max(this.camera.far, 9000);
    this.camera.updateProjectionMatrix();
    if (trip.to === 'earth') this.streamWorldAround(v.x, v.z, true);
    this.camState.yaw = v.heading;
    this.camState.driveYawOffset = 0;
    this.snapCameraBehindPlayer();
  }

  private finishSpaceTrip(arrived: boolean) {
    const trip = this.spaceTrip;
    if (!trip) return;
    this.spaceTrip = null;
    this.camera.far = trip.prevFar;
    this.camera.updateProjectionMatrix();
    if (!arrived) return;
    this.audio.playPickup();
    if (trip.to === 'iss') {
      this.stuntBanner = 'DOCKED · WELCOME ABOARD THE INTERNATIONAL SPACE STATION';
    } else if (trip.to === 'moon') {
      this.stuntBanner = 'TOUCHDOWN · WELCOME TO THE MOON';
    } else {
      this.stuntBanner = 'TOUCHDOWN · WELCOME HOME TO ACCRA, GHANA';
    }
    this.stuntBannerTimer = 4;
    this.snapCameraBehindPlayer();
    this.emitHud();
  }

  private switchRealm(targetRealm: WorldRealm, cityId?: string) {
    if (targetRealm === 'moon') this.buildMoonSome(Infinity);
    if (targetRealm === 'iss') this.ensureIssStage();
    if (this.player.drivenVehicleId) {
      const cur = this.vehicles.find((v) => v.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
      this.player.drivenVehicleId = null;
      this.playerRig.group.visible = true;
    }

    if (this.realm === 'earth') {
      this.savedEarthPlayer = {
        x: this.player.x,
        y: this.player.y,
        z: this.player.z,
        heading: this.player.heading,
      };
    }

    this.realm = targetRealm;
    this.lockedTarget = null;
    this.lastDamagedTarget = null;
    this.customWaypoint = null;
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;

    if (targetRealm === 'earth') {
      this.buildings = this.earthBuildings;
      this.props = this.earthProps;
      this.spatialIndex = this.earthSpatialIndex;
      this.vehicles = this.earthVehicles;
      this.vehicleRigs = this.earthVehicleRigs;
      this.peds = this.earthPeds;
      this.enterableMinimapCache = this.earthEnterableMinimapCache;
    } else if (targetRealm === 'iss') {
      this.buildings = this.issBuildings;
      this.props = [];
      this.spatialIndex = this.issSpatialIndex;
      this.vehicles = [];
      this.vehicleRigs = new Map();
      this.peds = this.issPeds;
      this.enterableMinimapCache = [];
    } else {
      this.buildings = this.moonBuildings;
      this.props = this.moonProps;
      this.spatialIndex = this.moonSpatialIndex;
      this.vehicles = this.moonVehicles;
      this.vehicleRigs = this.moonVehicleRigs;
      this.peds = this.moonPeds;
      this.enterableMinimapCache = this.moonEnterableMinimapCache;
    }

    this.worldGroup.visible = targetRealm === 'earth';
    this.issGroup.visible = targetRealm === 'iss';
    this.moonGroup.visible = targetRealm === 'moon';

    if (targetRealm === 'earth') {
      this.sky.visible = true;
      this.clouds.mesh.visible = true;
      if (this.spaceStars) this.spaceStars.visible = false;
      this.scene.fog = new THREE.FogExp2(TIME_PRESETS[this.timeOfDay].fogColor, TIME_PRESETS[this.timeOfDay].fogDensity);
      this.applyTimeOfDay(this.timeOfDay);

      const city =
        (cityId ? WORLD_CITIES.find((c) => c.id === cityId) : null) ??
        WORLD_CITIES.find((c) => c.id === 'kotoka-spaceport');
      const sx = city ? city.x : this.savedEarthPlayer.x;
      const sz = city ? city.z : this.savedEarthPlayer.z;
      this.player.x = sx;
      this.player.z = sz;
      this.player.y = groundHeightAt(sx, sz);
      this.player.vy = 0;
      this.player.heading = city?.heading ?? this.savedEarthPlayer.heading;
      this.streamWorldAround(sx, sz, true);
      this.recycleAmbientCrowdAround(sx, sz, true);
      this.syncWaypointBeaconPosition();
    } else if (targetRealm === 'iss') {
      this.sky.visible = false;
      this.clouds.mesh.visible = false;
      if (this.rainLines) this.rainLines.visible = false;
      if (this.spaceStars) this.spaceStars.visible = true;
      this.scene.fog = null;
      this.scene.background = new THREE.Color(0x02040a);
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 1.7;
      this.hemiLight.color.setHex(0xe8eef6);
      this.hemiLight.groundColor.setHex(0x5a7391);
      this.hemiLight.intensity = 0.55;
      this.scene.environmentIntensity = 1;
      this.renderer.toneMappingExposure = 1.0;

      this.player.x = 0;
      this.player.z = 6;
      this.player.y = 0.3;
      this.player.vy = 0;
      this.eva = false;
      this.drift.set(0, 0, -0.6);
      this.player.heading = Math.PI;
    } else {
      this.sky.visible = false;
      this.clouds.mesh.visible = false;
      if (this.rainLines) this.rainLines.visible = false;
      if (this.spaceStars) this.spaceStars.visible = true;
      this.scene.fog = null;
      this.scene.background = new THREE.Color(0x03050d);
      this.sunLight.color.setHex(0xf8fafc);
      this.sunLight.intensity = 2.4;
      this.hemiLight.color.setHex(0x94a3b8);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 1.15;
      this.scene.environmentIntensity = 1;
      this.renderer.toneMappingExposure = 1.08;

      const mCity = (cityId ? MOON_CITIES.find((c) => c.id === cityId) : null) ?? MOON_CITIES[0];
      const mx = mCity.x;
      const mz = mCity.z + 10;
      this.player.x = mx;
      this.player.z = mz;
      this.player.y = moonGroundHeightAt(mx, mz);
      this.player.vy = 0;
      this.player.heading = mCity.heading ?? 0;
      this.rebuildMoonTerrain(mx, mz);
      this.recycleAmbientCrowdAround(mx, mz, true);
    }

    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
  }

  public fastTravelToCity(cityId: string) {
    if (cityId === 'iss') {
      this.travelToSpaceRealm('iss');
      return;
    }
    const moonCity = MOON_CITIES.find((c) => c.id === cityId);
    if (moonCity) {
      if (this.activeInterior) {
        this.exitCurrentInterior(false);
      }
      if (this.realm !== 'moon') {
        // Getting to the Moon means flying there
        this.beginSpaceTrip('moon', moonCity.id);
        return;
      } else {
        const my = moonGroundHeightAt(moonCity.x, moonCity.z + 10);
        if (this.player.drivenVehicleId) {
          const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
          if (v) {
            v.x = moonCity.x;
            v.z = moonCity.z + 10;
            v.y = my;
            v.speed = 0;
            v.lateralVel = 0;
          }
        }
        this.player.x = moonCity.x;
        this.player.z = moonCity.z + 10;
        this.player.y = my;
        this.player.vy = 0;
        this.player.heading = moonCity.heading ?? 0;
        this.rebuildMoonTerrain(this.player.x, this.player.z);
        this.recycleAmbientCrowdAround(this.player.x, this.player.z, true);
      }
      this.camState.yaw = this.player.heading;
      this.camState.driveYawOffset = 0;
      this.mapOpen = false;
      this.phase = 'playing';
      this.onPhaseChange('playing');
      this.snapCameraBehindPlayer();
      this.updateSceneVisuals(0.016);
      this.renderer.render(this.scene, this.camera);
      this.stuntBanner = `LUNAR ARRIVAL: ${moonCity.name.toUpperCase()}`;
      this.stuntBannerTimer = 2.6;
      this.audio.playPickup();
      this.emitHud();
      return;
    }

    const city = WORLD_CITIES.find((c) => c.id === cityId);
    if (!city) return;
    this.leaveMission();
    if (this.activeInterior) {
      this.exitCurrentInterior(false);
    }
    if (this.realm !== 'earth') {
      this.switchRealm('earth', city.id);
    }
    const gy = groundHeightAt(city.x, city.z);
    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) {
        v.x = city.x;
        v.z = city.z;
        v.y = gy;
        v.speed = 0;
        v.lateralVel = 0;
        v.angularVel = 0;
      }
    }
    this.player.x = city.x;
    this.player.z = city.z;
    this.player.y = gy;
    this.player.vy = 0;
    this.player.heading = city.heading ?? 0;
    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
    this.streamWorldAround(city.x, city.z, true);
    this.recycleAmbientCrowdAround(city.x, city.z, true);
    this.mapOpen = false;
    this.phase = 'playing';
    this.onPhaseChange('playing');
    this.snapCameraBehindPlayer();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
    this.stuntBanner = `ARRIVED IN ${city.name.toUpperCase()}${city.country ? ` · ${city.country.toUpperCase()}` : ''}`;
    this.stuntBannerTimer = 2.6;
    this.audio.playPickup();
    this.emitHud();
  }

  private applyCharacterAppearance(charId: CharacterId) {
    const profile = CHARACTER_PROFILES[charId];
    const prev = CHARACTER_PROFILES[this.characterId];
    this.characterId = charId;
    if (!this.playerRig) return;
    const bodyChanged =
      Boolean(prev?.female) !== Boolean(profile.female) ||
      prev?.hairStyle !== profile.hairStyle ||
      prev?.outfitStyle !== profile.outfitStyle;
    if (bodyChanged) {
      // Rebuild the rig so body shape (hips, bust, face, hair) matches the new character
      const old = this.playerRig;
      const fresh = this.createPlayerRig(charId);
      fresh.group.position.copy(old.group.position);
      fresh.group.rotation.copy(old.group.rotation);
      fresh.group.visible = old.group.visible;
      old.group.parent?.add(fresh.group);
      old.group.removeFromParent();
      this.playerRig = fresh;
      return;
    }
    this.playerRig.applyProfile(profile);
  }

  private createPlayerRig(charId: CharacterId): CharacterRig {
    const profile = CHARACTER_PROFILES[charId];
    const rig = createCharacterMesh(
      this.textures.contactShadowMap,
      profile.shirtColor,
      profile.pantsColor,
      profile.skinColor,
      profile.hairColor,
      profile.hasSunglasses,
      profile.accentColor,
      lookForProfile(profile),
    );
    rig.applyProfile(profile);
    rig.setWeapon(this.currentWeapon);
    rig.armorVest.visible = this.player.armor > 0;
    return rig;
  }

  public selectCharacter(charId: CharacterId, restartStory = true) {
    const profile = CHARACTER_PROFILES[charId];
    this.applyCharacterAppearance(charId);
    if (restartStory) {
      this.startLifePath(profile.lifePathId, charId);
      return;
    }
    this.player.maxHealth = profile.maxHealth;
    this.player.health = Math.min(this.player.maxHealth, Math.max(this.player.health, profile.maxHealth));
    this.stuntBanner = `NOW PLAYING: ${profile.name.toUpperCase()}`;
    this.stuntBannerTimer = 2.4;
    this.emitHud();
  }

  public startLifePath(lifeId: LifePathId, charOverride?: CharacterId) {
    if (this.activeInterior) {
      this.exitCurrentInterior(false);
    }
    if (this.realm !== 'earth') {
      this.switchRealm('earth');
    }
    const matchingChar =
      charOverride ??
      (CHARACTER_ORDER.find((id) => CHARACTER_PROFILES[id].lifePathId === lifeId) ??
        (CHARACTER_ORDER.includes(this.characterId) ? this.characterId : CHARACTER_ORDER[0]));
    const charProfile = CHARACTER_PROFILES[matchingChar];
    this.applyCharacterAppearance(matchingChar);

    const cfg = LIFE_PATHS[lifeId];
    this.story.lifePathId = lifeId;
    this.story.chapterIndex = 0;
    this.story.completed = cfg.chapters.length === 0;
    this.story.reputation = 0;
    this.story.pendingBeat = null;
    this.customWaypoint = null;

    if (this.player.drivenVehicleId) {
      const cur = this.vehicles.find((v) => v.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
      this.player.drivenVehicleId = null;
      this.playerRig.group.visible = true;
    }

    this.player.x = cfg.spawnX;
    this.player.z = cfg.spawnZ;
    this.player.y = groundHeightAt(cfg.spawnX, cfg.spawnZ);
    this.player.vy = 0;
    this.player.heading = cfg.spawnHeading;
    this.player.maxHealth = charProfile.maxHealth;
    this.player.health = charProfile.maxHealth;
    this.player.armor = charProfile.startingArmor;
    this.player.stamina = 100;
    this.player.cash = Math.max(cfg.startingCash, charProfile.startingCash);
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.player.wantedCooldown = 0;
    this.player.staggerTimer = 0;
    this.kills = 0;
    this.comboCount = 0;
    this.damageFlash = 0;
    this.ammo = { fists: 999, pistol: 96, smg: 210, shotgun: 40, rifle: 180, bomb: 15 };
    this.selectWeapon(charProfile.starterWeapon, true);
    this.camState.yaw = cfg.spawnHeading;
    this.camState.driveYawOffset = 0;

    for (const d of this.drops) this.worldGroup.remove(d.mesh);
    this.drops = [];

    for (const v of this.vehicles) {
      v.health = 130;
      v.destroyed = false;
      v.driverEliminated = !v.hasDriver;
      v.driverHp = v.driverPersonality === 'police' ? 140 : v.driverPersonality === 'armed' ? 120 : 90;
      const rig = this.vehicleRigs.get(v.id);
      if (rig) rig.paintMat.color.setHex(v.spec.bodyColor);
    }

    // Remove temporary yanked-driver peds & reset permanent peds
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const ped = this.peds[i];
      if (ped.linkedVehicleId) {
        this.worldGroup.remove(ped.rig.group);
        this.peds.splice(i, 1);
      } else {
        ped.alive = true;
        ped.hp = ped.maxHp;
        ped.hostile = false;
        ped.fleeing = false;
        ped.burstLeft = 0;
        ped.staggerTimer = 0;
        ped.x = ped.spawnX;
        ped.z = ped.spawnZ;
        ped.rig.setWeapon('fists');
        ped.rig.group.rotation.x = 0;
      }
    }

    this.applyTimeOfDay(cfg.startingTime);
    // Resume the saved story on this device
    if (this.progress.cash >= 0) this.player.cash = this.progress.cash;
    this.story.reputation = this.progress.reputation;
    this.missionState.totalCompleted = this.progress.totalCompleted;
    this.beginMissionAtStart(this.progress.currentLevel);

    this.phase = 'playing';
    this.audio.unlock();
    this.snapCameraBehindPlayer();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
    this.onPhaseChange('playing');
    this.emitHud();
  }

  public startPoliceLevel(level: number): boolean {
    if (!isLevelUnlocked(this.progress, Math.floor(level))) {
      this.stuntBanner = `LOCKED · PASS MISSION ${this.progress.unlockedLevel} FIRST`;
      this.stuntBannerTimer = 2.6;
      this.emitHud();
      return false;
    }
    if (this.airTrip || this.spaceTrip) return false;
    this.customWaypoint = null;
    this.story.pendingBeat = null;
    this.mapOpen = false;
    this.beginMissionAtStart(Math.max(1, Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, Math.floor(level))));
    this.handleBlur();
    this.phase = 'playing';
    this.audio.unlock();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
    this.onPhaseChange('playing');
    this.emitHud();
    return true;
  }

  public startTutorialMode(mode: TutorialModeId) {
    if (this.activeInterior) {
      this.exitCurrentInterior(false);
    }
    if (this.realm !== 'earth') {
      this.switchRealm('earth');
    }
    if (this.player.drivenVehicleId) {
      const cur = this.vehicles.find((v) => v.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
      this.player.drivenVehicleId = null;
      this.playerRig.group.visible = true;
    }

    this.customWaypoint = null;
    this.story.pendingBeat = null;
    this.applyTimeOfDay('golden');
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.player.health = this.player.maxHealth;
    this.player.armor = Math.max(this.player.armor, 75);
    this.ammo.pistol = Math.max(this.ammo.pistol, 96);
    this.ammo.smg = Math.max(this.ammo.smg, 180);
    this.selectWeapon('pistol', true);

    if (mode === 'patrol-combat') {
      this.spawnPoliceMission(1);
      this.player.x = 8.5;
      this.player.z = 6.5;
      this.player.heading = -0.4;
      this.stuntBanner = 'TUTORIAL: PATROL & COMBAT';
    } else if (mode === 'driving-pursuit') {
      this.player.x = -1.2;
      this.player.z = 11;
      this.player.heading = -Math.PI * 0.5;
      const cruiser = this.vehicles.find((v) => v.id === 'accra-police-parked');
      if (cruiser) {
        cruiser.destroyed = false;
        cruiser.health = 130;
        cruiser.x = -5.5;
        cruiser.z = 11;
        cruiser.heading = 0;
        cruiser.speed = 0;
      }
      this.stuntBanner = 'TUTORIAL: DRIVING & SIREN SCHOOL';
    } else {
      // Spawn cleanly outside Osu Jollof & Grill Restaurant (door 18,40) near Accra Commercial Bank (-18,120)
      this.player.x = 12.5;
      this.player.z = 40;
      this.player.heading = Math.PI * 0.5;
      this.stuntBanner = 'TUTORIAL: BUILDINGS & BANK HEISTS';
    }

    this.player.y = groundHeightAt(this.player.x, this.player.z);
    this.player.vy = 0;
    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
    this.streamWorldAround(this.player.x, this.player.z, true);
    this.recycleAmbientCrowdAround(this.player.x, this.player.z, true);
    this.mapOpen = false;
    this.phase = 'playing';
    this.audio.unlock();
    this.snapCameraBehindPlayer();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
    this.stuntBannerTimer = 3.0;
    this.onPhaseChange('playing');
    this.emitHud();
  }

  private realmGroup(): THREE.Group {
    return this.realm === 'moon' ? this.moonGroup : this.realm === 'iss' ? this.issGroup : this.worldGroup;
  }

  private clearMissionActors() {
    this.director.clear();
    // Clear the previous mission's people and vehicles in every realm (keep whatever the player is in)
    for (const list of [this.earthPeds, this.issPeds, this.moonPeds]) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].missionLevel !== undefined) {
          list[i].rig.group.removeFromParent();
          list.splice(i, 1);
        }
      }
    }
    for (const [list, rigs] of [
      [this.earthVehicles, this.earthVehicleRigs],
      [this.moonVehicles, this.moonVehicleRigs],
    ] as Array<[VehicleState[], Map<string, VehicleRig>]>) {
      for (let i = list.length - 1; i >= 0; i--) {
        const v = list[i];
        if (v.id.startsWith('mission-veh-') && !v.isPlayerDriven) {
          rigs.get(v.id)?.group.removeFromParent();
          rigs.delete(v.id);
          list.splice(i, 1);
        }
      }
    }
  }

  private spawnPoliceMission(level: number, placed = false) {
    this.director.clear();
    this.run = { placed, clockOn: placed, retries: 0, damage: 0, failIn: -1, passIn: -1, checkpoint: null, lostFor: new Map() };
    this.missionDialogue = null;
    this.talkQueue = [];
    this.clearMissionActors();
    const mission = getPoliceMission(level, this.story.lifePathId);
    this.missionState.levelNumber = level;
    this.missionState.current = mission;
    this.missionStartSec = this.elapsedSec;
    this.missionCheckpointIndex = 0;
    this.step.markedVehicleId = null;
    this.autopilot = false;
    this.beginMissionStep(0);
    this.syncWaypointBeaconPosition();
  }

  private spawnMissionEnemies(cx: number, cz: number, count: number, bossName: string | undefined, level: number, stepIdx: number, spread = 0) {
    const palette = [0xdc2626, 0xb45309, 0x7c3aed, 0x1e293b];
    for (let i = 0; i < count; i++) {
      const isBoss = Boolean(bossName) && i === 0;
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + (spread ? Math.random() * 0.8 : 0);
      const radius = spread ? spread * (0.8 + Math.random() * 0.35) : isBoss ? 2.2 : 5.5 + (i % 3) * 2.8;
      const rawX = cx + Math.cos(ang) * radius;
      const rawZ = cz + Math.sin(ang) * radius;
      const col = resolveCircleRectCollisions(rawX, rawZ, 0.5, this.buildings, this.props, this.spatialIndex);

      const shirt = isBoss ? 0x991b1b : palette[i % palette.length];
      const thug = randomPerson(Math.floor(Math.random() * 1e6), nearestCityCulture(cx, cz));
      const rig = createCharacterMesh(
        this.textures.contactShadowMap,
        shirt,
        0x090d16,
        thug.skin,
        thug.hair,
        true,
        isBoss ? 0xfacc15 : 0xf43f5e,
        { seed: thug.look.seed, shoeColor: thug.look.shoeColor, female: !isBoss && Boolean(thug.look.female) && i % 3 === 1, role: 'tough' },
      );
      if (isBoss) {
        // Crime bosses dress local: kente & crown only in West Africa, a dark tunic elsewhere
        const westAfrican = nearestCityCulture(cx, cz) === 'west-africa';
        rig.applyProfile({
          ...CHARACTER_PROFILES.nana,
          shirtColor: westAfrican ? 0x991b1b : 0x1f2937,
          pantsColor: 0x090d16,
          accentColor: 0xfacc15,
          headgear: westAfrican ? 'crown' : 'none',
          headgearColor: 0xfacc15,
          outfitStyle: westAfrican ? 'kente-robe' : 'tunic',
          hasChain: true,
          buildScale: 1.16,
        });
      }
      const weapon: WeaponId = isBoss
        ? level >= 15
          ? 'rifle'
          : 'smg'
        : i % 3 === 0
          ? 'smg'
          : i % 3 === 1
            ? 'shotgun'
            : 'pistol';
      rig.setWeapon(weapon);
      rig.armorVest.visible = isBoss || level >= 6;
      const y = this.activeGroundY(col.x, col.z);
      rig.group.position.set(col.x, y, col.z);
      this.realmGroup().add(rig.group);

      const maxHp = isBoss ? 420 + Math.min(420, level * 14) : 92 + Math.min(60, level * 2);
      const armor = isBoss ? 65 + Math.min(100, level * 2) : level >= 8 ? 35 : 10;

      this.peds.push({
        id: this.nextPedId++,
        rig,
        x: col.x,
        z: col.z,
        spawnX: col.x,
        spawnZ: col.z,
        heading: ang + Math.PI,
        speed: isBoss ? 2.5 : 2.3,
        walkCycle: i * 0.9,
        waypointIdx: 0,
        route: [
          [col.x, col.z],
          [cx + Math.sin(ang) * 7, cz + Math.cos(ang) * 7],
        ],
        personality: 'enforcer',
        weapon,
        hp: maxHp,
        maxHp,
        armor,
        alive: true,
        // waves come for you; the rest notice when you get close
        hostile: spread > 0,
        fleeing: false,
        fireCooldown: 0.65 + (i % 3) * 0.2 + (spread ? 1 : 0),
        burstLeft: 0,
        staggerTimer: 0,
        aimAnimTimer: 0,
        meleeTimer: 0,
        respawnTimer: 99999,
        missionLevel: level,
        missionStep: stepIdx,
        isBoss,
        bossName: isBoss ? bossName : undefined,
      });
    }

  }

  private completeCurrentPoliceMission() {
    const cleared = this.missionState.current;
    const bonusMult = this.characterId === 'abena' ? 1.25 : 1;
    const rewardCash = Math.round(cleared.rewardCash * bonusMult);
    this.player.cash += rewardCash;
    this.story.reputation += cleared.rewardRep;
    this.missionState.totalCompleted += 1;
    const timeSec = Math.max(1, Math.round(this.elapsedSec - this.missionStartSec));
    const parSec = parTime(getCampaignMission(cleared.level));
    const result: MissionResult = {
      timeSec,
      parSec,
      retries: this.run.retries,
      damage: Math.round(this.run.damage),
      medal: medalFor(timeSec, parSec, this.run.retries, this.run.damage),
    };
    this.lastResult = result;
    this.lastCompletedLevel = cleared.level;
    this.lastCompletedTitle = cleared.title;
    this.lastMissionRewardCash = rewardCash;
    this.progress = recordLevelPass(
      {
        ...this.progress,
        cash: this.player.cash,
        reputation: this.story.reputation,
        characterId: this.characterId,
      },
      {
        level: cleared.level,
        title: cleared.title,
        completedAt: Date.now(),
        timeSec,
        rewardCash,
        rewardRep: cleared.rewardRep,
        characterId: this.characterId,
        medal: result.medal,
      },
      TOTAL_POLICE_CAMPAIGN_LEVELS,
    );
    this.missionState.totalCompleted = this.progress.totalCompleted;

    const nextLvl = Math.min(TOTAL_POLICE_CAMPAIGN_LEVELS, this.missionState.levelNumber + 1);
    const shouldPromptDebrief = isActFinale(cleared.level);
    this.audio.playPickup();

    if (shouldPromptDebrief) {
      this.story.pendingBeat = getPoliceDispatchBeat(cleared.level, cleared);
    }

    this.spawnPoliceMission(nextLvl);
    this.stuntBanner = `MISSION PASSED · ${cleared.title.toUpperCase()} +₵${rewardCash.toLocaleString()}`;
    this.audio.playMissionPassed();
    if (this.weather === 'storm') {
      this.weather = 'clear';
      this.weatherTimer = 200;
    }
    this.stuntBannerTimer = 3.2;
    this.phase = 'mission-complete';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.onPhaseChange('mission-complete');
    this.emitHud();
  }

  public continueAfterMission(next = false) {
    if (this.phase !== 'mission-complete') return;
    this.nextAfterChoice = next;
    if (next && !this.story.pendingBeat) {
      this.startPoliceLevel(this.missionState.levelNumber);
      return;
    }
    if (this.story.pendingBeat) {
      this.phase = 'story-choice';
      this.onPhaseChange('story-choice');
    } else {
      this.phase = 'playing';
      this.onPhaseChange('playing');
    }
    this.emitHud();
  }

  public selectStoryChoice(choiceIndex: 0 | 1) {
    const beat = this.story.pendingBeat;
    if (!beat) return;
    const option = beat.choices[choiceIndex];
    if (!option) return;

    const bonusMult = this.characterId === 'abena' && option.cashDelta > 0 ? 1.25 : 1;
    const adjustedOption = {
      ...option,
      cashDelta: Math.round(option.cashDelta * bonusMult),
    };

    const nextStats = applyStoryChoiceOutcome(
      {
        cash: this.player.cash,
        reputation: this.story.reputation,
        wantedHeat: this.player.wantedHeat,
      },
      adjustedOption,
    );
    this.player.cash = nextStats.cash;
    this.story.reputation = nextStats.reputation;
    this.player.wantedHeat = nextStats.wantedHeat;

    const wanted = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, false, 0);
    this.player.wantedLevel = wanted.wantedLevel;

    this.stuntBanner = option.outcomeBanner;
    this.stuntBannerTimer = 3.2;
    this.audio.playPickup();

    this.story.pendingBeat = null;
    if (this.nextAfterChoice) {
      this.nextAfterChoice = false;
      this.startPoliceLevel(this.missionState.levelNumber);
      return;
    }
    this.syncWaypointBeaconPosition();

    this.phase = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.onPhaseChange('playing');
    this.emitHud();
  }

  private *buildActors(): Generator<void> {
    this.playerRig = this.createPlayerRig(this.characterId);
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.group.rotation.y = this.player.heading;
    this.scene.add(this.playerRig.group);

    this.vehicles = createInitialVehicles();
    for (const v of this.vehicles) {
      if (v.spec.spacecraftRole === 'rocket') this.rocketPads.set(v.id, { x: v.x, z: v.z, heading: v.heading, realm: 'earth' });
    }
    for (const v of this.vehicles) {
      const rig = createVehicleMesh(v.spec, this.textures.contactShadowMap, this.isSoftwareGl);
      rig.group.position.set(v.x, v.y, v.z);
      rig.group.rotation.y = v.heading;
      rig.driverHead.visible = v.hasDriver && !v.driverEliminated;
      this.worldGroup.add(rig.group);
      this.vehicleRigs.set(v.id, rig);
      yield;
    }
    this.bootDone = 0.72;

    // Populated Ghanaian Citizens, Street Traders, Armed Crews & GPS Police across all 6 Cities!
    const pedConfigs: Array<{
      x: number;
      z: number;
      shirt: number;
      pants: number;
      personality: PedActor['personality'];
      weapon: WeaponId;
      route: Array<[number, number]>;
      traderName?: string;
      traderKind?: PedActor['traderKind'];
    }> = [
      // --- Accra (Osu, Makola, Circle, Black Star Sq) ---
      { x: 11, z: -8, shirt: 0xe11d48, pants: 0x111827, personality: 'civilian', weapon: 'fists', route: [[11, -56], [11, 48]] },
      { x: -11, z: 24, shirt: 0xfacc15, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[-11, -40], [-11, 90]] },
      { x: -11, z: -20, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-11, -90], [-11, 50]] },
      { x: -72, z: -18, shirt: 0x10b981, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[-72, -100], [-72, 100]] },
      { x: -88, z: 18, shirt: 0xf97316, pants: 0x334155, personality: 'civilian', weapon: 'fists', route: [[-88, -80], [-88, 95]] },
      { x: -146, z: 16, shirt: 0x334155, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-146, -90], [-146, 110]] },
      { x: 102, z: -16, shirt: 0xfbbf24, pants: 0x064e3b, personality: 'civilian', weapon: 'fists', route: [[98, -60], [104, 60]] },
      { x: 82, z: 22, shirt: 0x7c3aed, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[82, -55], [82, 95]] },
      // Accra Market Traders & MoMo Vendors
      { x: -64, z: 68.5, shirt: 0xf59e0b, pants: 0x7c2d12, personality: 'trader', weapon: 'fists', route: [[-64, 68.5]], traderName: 'Sister Akosua (Waakye & Jollof)', traderKind: 'food' },
      { x: -96, z: 68.5, shirt: 0xfacc15, pants: 0x0284c7, personality: 'trader', weapon: 'fists', route: [[-96, 68.5]], traderName: 'Kwabena MoMo & Armor', traderKind: 'momo' },
      { x: -64, z: 91.5, shirt: 0x16a34a, pants: 0x1e293b, personality: 'trader', weapon: 'fists', route: [[-64, 91.5]], traderName: 'Makola Kente & Gear', traderKind: 'gear' },
      { x: -12, z: 18.2, shirt: 0xfacc15, pants: 0x1e293b, personality: 'trader', weapon: 'fists', route: [[-12, 18.2]], traderName: 'Osu MoMo Stand', traderKind: 'momo' },

      // --- Kumasi (Adum, Kejetia, Manhyia) ---
      { x: -310, z: -20, shirt: 0xf59e0b, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[-310, -110], [-310, 110]] },
      { x: -330, z: 30, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-330, -80], [-330, 130]] },
      { x: -400, z: -30, shirt: 0x059669, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-400, -120], [-400, 120]] },
      { x: -490, z: -40, shirt: 0xb45309, pants: 0x1c1917, personality: 'civilian', weapon: 'fists', route: [[-490, -125], [-490, 80]] },
      { x: -424, z: -11.5, shirt: 0xea580c, pants: 0x1e293b, personality: 'trader', weapon: 'fists', route: [[-424, -11.5]], traderName: 'Maame Efua (Tilapia & Banku)', traderKind: 'food' },
      { x: -396, z: -11.5, shirt: 0xdc2626, pants: 0x0f172a, personality: 'trader', weapon: 'fists', route: [[-396, -11.5]], traderName: 'Kejetia Tactical Trader', traderKind: 'gear' },
      { x: -338, z: 24.5, shirt: 0xfacc15, pants: 0x0284c7, personality: 'trader', weapon: 'fists', route: [[-338, 24.5]], traderName: 'Adum MoMo Booth', traderKind: 'momo' },

      // --- Tamale (Northern Savanna Metropolis) ---
      { x: 10, z: -420, shirt: 0xf8fafc, pants: 0x166534, personality: 'civilian', weapon: 'fists', route: [[10, -510], [10, -345]] },
      { x: -12, z: -460, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-12, -510], [-12, -360]] },
      { x: 96, z: -420, shirt: 0xb45309, pants: 0x292524, personality: 'civilian', weapon: 'fists', route: [[96, -500], [96, -350]] },
      { x: -96, z: -410, shirt: 0xd97706, pants: 0x1c1917, personality: 'civilian', weapon: 'fists', route: [[-96, -490], [-96, -350]] },
      { x: -20, z: -353.5, shirt: 0x16a34a, pants: 0x1e293b, personality: 'trader', weapon: 'fists', route: [[-20, -353.5]], traderName: 'Alhaji Shea & Grill', traderKind: 'food' },
      { x: 20, z: -353.5, shirt: 0xb45309, pants: 0x0f172a, personality: 'trader', weapon: 'fists', route: [[20, -353.5]], traderName: 'Tamale Leather & Gear', traderKind: 'gear' },
      { x: -16, z: -421.5, shirt: 0xfacc15, pants: 0x0284c7, personality: 'trader', weapon: 'fists', route: [[-16, -421.5]], traderName: 'Tamale MoMo Stand', traderKind: 'momo' },

      // --- Takoradi (Western Hub) ---
      { x: -315, z: 350, shirt: 0x0284c7, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-315, 290], [-315, 435]] },
      { x: -422, z: 360, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[-422, 290], [-422, 460]] },
      { x: -250, z: 350, shirt: 0xdc2626, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[-250, 290], [-250, 460]] },
      { x: -446, z: 328.5, shirt: 0xf59e0b, pants: 0x1e293b, personality: 'trader', weapon: 'fists', route: [[-446, 328.5]], traderName: 'Takoradi Market Provisions', traderKind: 'food' },
      { x: -346, z: 357.5, shirt: 0xfacc15, pants: 0x0284c7, personality: 'trader', weapon: 'fists', route: [[-346, 357.5]], traderName: 'Takoradi MoMo Hub', traderKind: 'momo' },

      // --- Tema Industrial City ---
      { x: 370, z: 220, shirt: 0xea580c, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[370, 175], [370, 410]] },
      { x: 470, z: 280, shirt: 0x334155, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[470, 180], [470, 410]] },
      { x: 350, z: 300, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[350, 190], [350, 420]] },
      { x: 344, z: 277.5, shirt: 0xfacc15, pants: 0x0284c7, personality: 'trader', weapon: 'fists', route: [[344, 277.5]], traderName: 'Tema Port Kiosk', traderKind: 'momo' },

      // --- Aburi Highlands & Adomi Bridge ---
      { x: 370, z: -240, shirt: 0x15803d, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[370, -340], [370, -140]] },
      { x: 420, z: -242, shirt: 0x047857, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[370, -242], [470, -242]] },
      { x: 250, z: -72, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[212, -72], [278, -72]] },

      // --- Kotoka International Airport Travelers, Crew & Volta Boat Marina Sailors ---
      { x: 428, z: -64, shirt: 0x0284c7, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[426, -78], [442, -62], [428, -28]] },
      { x: 430, z: -22, shirt: 0xf59e0b, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[428, -50], [440, 8], [426, 20]] },
      { x: 434, z: 12, shirt: 0xf8fafc, pants: 0x334155, personality: 'civilian', weapon: 'fists', route: [[428, 2], [442, 22], [428, 60]] },
      { x: 416, z: 72, shirt: 0xea580c, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[412, 58], [426, 86]] },
      { x: 210, z: -29, shirt: 0x06b6d4, pants: 0x0f172a, personality: 'civilian', weapon: 'fists', route: [[204, -31], [222, -31], [222, -22]] },
      { x: 218, z: -32, shirt: 0xfacc15, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[222, -38], [222, -20], [206, -28]] },
    ];
    // Hand-placed district pedestrians follow their district to its real position
    for (const cfg of pedConfigs) {
      const m = relocateCorePoint(cfg.x, cfg.z);
      const dx = m.x - cfg.x;
      const dz = m.z - cfg.z;
      if (dx === 0 && dz === 0) continue;
      cfg.x = m.x;
      cfg.z = m.z;
      cfg.route = cfg.route.map(([x, z]) => [x + dx, z + dz] as [number, number]);
    }

    for (const [idx, cfg] of pedConfigs.entries()) {
      yield;
      const person = randomPerson(idx + 1, 'west-africa');
      const uniformed = cfg.personality === 'police' || cfg.personality === 'enforcer';
      const rig = createCharacterMesh(
        this.textures.contactShadowMap,
        cfg.shirt,
        cfg.pants,
        person.skin,
        person.hair,
        uniformed || person.sunglasses,
        cfg.personality === 'trader' ? 0xfacc15 : cfg.shirt,
        uniformed ? { ...person.look, skirt: false, role: 'uniform', shoeColor: 0x111111 } : person.look,
      );
      const isArmored = cfg.personality === 'enforcer' || cfg.personality === 'police';
      rig.armorVest.visible = isArmored;

      const y = groundHeightAt(cfg.x, cfg.z);
      rig.group.position.set(cfg.x, y, cfg.z);
      this.worldGroup.add(rig.group);

      const maxHp =
        cfg.personality === 'enforcer'
          ? 180
          : cfg.personality === 'police'
            ? 160
            : cfg.personality === 'armed'
              ? 130
              : 95;

      this.peds.push({
        id: idx,
        rig,
        x: cfg.x,
        z: cfg.z,
        spawnX: cfg.x,
        spawnZ: cfg.z,
        heading: 0,
        speed: cfg.personality === 'trader' ? 0 : 1.85 + (idx % 3) * 0.34,
        walkCycle: idx * 1.4,
        waypointIdx: 0,
        route: cfg.route,
        personality: cfg.personality,
        traderName: cfg.traderName,
        traderKind: cfg.traderKind,
        weapon: cfg.weapon,
        hp: maxHp,
        maxHp,
        armor: isArmored ? 40 : 0,
        alive: true,
        hostile: false,
        fleeing: false,
        fireCooldown: 0.6 + (idx % 4) * 0.25,
        burstLeft: 0,
        staggerTimer: 0,
        aimAnimTimer: 0,
        meleeTimer: 0,
        respawnTimer: 0,
      });
    }

    // 72 Dense Diverse Global Citizens recycled dynamically around whichever of the 95+ Earth cities the player visits!
    for (let i = 0; i < 72; i++) {
      yield;
      const pers: PedActor['personality'] = 'civilian';
      const person = randomPerson(1000 + i, 'west-africa');
      const rig = createCharacterMesh(
        this.textures.contactShadowMap,
        person.shirt,
        person.pants,
        person.skin,
        person.hair,
        person.sunglasses,
        0x2a1d14,
        person.look,
      );
      rig.armorVest.visible = false;
      const ang = (i / 72) * Math.PI * 2;
      const dist = 16 + (i % 8) * 14;
      const px = this.player.x + Math.cos(ang) * dist;
      const pz = this.player.z + Math.sin(ang) * dist;
      const col = resolveCircleRectCollisions(px, pz, 0.5, this.buildings, this.props, this.spatialIndex);
      rig.group.position.set(col.x, groundHeightAt(col.x, col.z), col.z);
      this.worldGroup.add(rig.group);

      this.peds.push({
        id: this.nextPedId++,
        rig,
        x: col.x,
        z: col.z,
        spawnX: col.x,
        spawnZ: col.z,
        heading: ang,
        speed: 1.15 + (i % 4) * 0.12,
        walkCycle: i * 0.7,
        waypointIdx: 0,
        route: [
          [col.x, col.z],
          [col.x + Math.cos(ang + 1.2) * 28, col.z + Math.sin(ang + 1.2) * 28],
        ],
        personality: pers,
        weapon: 'fists',
        hp: 80,
        maxHp: 80,
        armor: 0,
        alive: true,
        hostile: false,
        fleeing: false,
        fireCooldown: 0.7,
        burstLeft: 0,
        staggerTimer: 0,
        aimAnimTimer: 0,
        meleeTimer: 0,
        respawnTimer: 8,
        isAmbient: true,
        // A city is a mix: most people run, some call the cops, a few fight back, a few carry a gun
        temper: i % 10 === 3 ? 'armed' : i % 8 === 5 ? 'brave' : i % 5 === 1 ? 'caller' : 'timid',
      });
    }

    // 14 Ambient Roaming Traffic Cars & Motorcycles recycled near active player across Earth cities
    const ambVehKinds: Array<keyof typeof VEHICLE_SPECS> = [
      'taxi', 'trotro', 'okada', 'sedan', 'superbike',
    ];
    for (let i = 0; i < 14; i++) {
      const kind = ambVehKinds[i % ambVehKinds.length];
      const spec = VEHICLE_SPECS[kind];
      yield;
      const ang = (i / 14) * Math.PI * 2;
      const vx = this.player.x + Math.cos(ang) * (55 + (i % 3) * 38);
      const vz = this.player.z + Math.sin(ang) * (55 + (i % 3) * 38);
      const vCol = resolveCircleRectCollisions(vx, vz, 2.2, this.buildings, this.props, this.spatialIndex);
      const vehState: VehicleState = {
        id: `ambient-veh-${i}`,
        spec,
        x: vCol.x,
        y: groundHeightAt(vCol.x, vCol.z),
        z: vCol.z,
        vy: 0,
        heading: ang + Math.PI * 0.5,
        speed: 0,
        lateralVel: 0,
        angularVel: 0,
        steerAngle: 0,
        wheelSpin: 0,
        pitchAngle: 0,
        rollAngle: 0,
        drifting: false,
        isPlayerDriven: false,
        isNpcTraffic: true,
        isPoliceChaser: false,
        npcTargetIdx: i,
        headlightsOn: TIME_PRESETS[this.timeOfDay].nightLights,
        sirenPhase: 0,
        health: 130,
        destroyed: false,
        respawnTimer: 0,
        hasDriver: true,
        driverEliminated: false,
        driverHp: spec.isPolice ? 140 : 100,
        driverPersonality: spec.isPolice ? 'police' : 'civilian',
      };
      const rig = createVehicleMesh(spec, this.textures.contactShadowMap, this.isSoftwareGl);
      if (kind === 'sedan' || kind === 'superbike') {
        // Real-world traffic is mostly white, black, silver & grey with the odd colour
        const realPaints = [0xf5f5f5, 0xeeeeee, 0x0d0d0d, 0xbfc3c7, 0x9ea3a8, 0x5f6368, 0x1d2b4f, 0x8b1a1a, 0xc8b89a, 0x1f3b2c];
        rig.paintMat.color.setHex(realPaints[(i * 7 + 3) % realPaints.length]);
      }
      rig.group.position.set(vehState.x, vehState.y, vehState.z);
      rig.group.rotation.y = vehState.heading;
      rig.driverHead.visible = true;
      this.worldGroup.add(rig.group);
      this.vehicles.push(vehState);
      this.vehicleRigs.set(vehState.id, rig);
    }

    this.earthVehicles = this.vehicles;
    this.earthVehicleRigs = this.vehicleRigs;
    this.earthPeds = this.peds;
    this.spawnPoliceMission(this.progress.currentLevel);
  }

  /** Built for the first visit: it is a big model, and most of the time nobody is there. */
  private ensureIssStage() {
    if (this.issStage) return;
    this.issStage = createIssStage(this.textures.earthSurfaceMap, _issSun);
    this.issGroup.add(this.issStage.group);
  }

  private buildIssWorld() {
    this.issGroup.visible = false;
    this.scene.add(this.issGroup);
    this.issBuildings = createIssBuildings();
    this.issSpatialIndex = buildSpatialIndex(this.issBuildings, []);

    const astronauts: Array<{ x: number; z: number; name: string; color: number; route: Array<[number, number]> }> = [
      { x: -0.3, z: -20, name: 'Cmdr. Tariq (Station Commander)', color: 0x2f5fa8, route: [[-0.3, -24], [0.3, -9], [0.3, 2]] },
      { x: 9, z: 4.7, name: 'Dr. Elena (Payload Specialist)', color: 0xc7ccd2, route: [[11.5, 4.7], [5, 4.1]] },
      { x: -6, z: 4.2, name: 'Maj. Kojo (Flight Engineer)', color: 0x23364f, route: [[-7.8, 4.2], [-4, 4.7]] },
      { x: 0.55, z: 6.4, name: 'Airlock Pilot (Earth/Moon Shuttle)', color: 0xb8862f, route: [[0.55, 6.4]] },
    ];
    astronauts.forEach((a, idx) => {
      const rig = createCharacterMesh(this.textures.contactShadowMap, a.color, 0xe2e8f0, 0x8d5524, 0x111827, false, 0x38bdf8);
      rig.applyProfile({
        shirtColor: a.color,
        pantsColor: 0xe2e8f0,
        skinColor: idx % 2 === 0 ? 0x8d5524 : 0xe0ac69,
        hairColor: 0x111827,
        accentColor: 0x38bdf8,
        headgear: 'none',
        headgearColor: 0xf8fafc,
        outfitStyle: 'tactical',
        hasSunglasses: false,
        hasChain: false,
        hasBackpack: false,
        hasBeard: false,
        buildScale: 1.0,
      });
      rig.group.position.set(a.x, 0, a.z);
      this.issGroup.add(rig.group);
      this.issPeds.push({
        id: 5000 + idx,
        rig,
        x: a.x,
        z: a.z,
        spawnX: a.x,
        spawnZ: a.z,
        heading: 0,
        speed: idx === 3 ? 0 : 0.6,
        walkCycle: idx * 1.1,
        waypointIdx: 0,
        route: a.route,
        personality: idx === 3 ? 'trader' : 'civilian',
        traderName: a.name,
        traderKind: 'gear',
        weapon: 'fists',
        hp: 150,
        maxHp: 150,
        armor: 25,
        alive: true,
        hostile: false,
        fleeing: false,
        fireCooldown: 1,
        burstLeft: 0,
        staggerTimer: 0,
        aimAnimTimer: 0,
        meleeTimer: 0,
        respawnTimer: 8,
        isAstronaut: true,
      });
    });
  }

  /** The Moon is only built when someone sets off for it. */
  private moonJob: Generator<void> | null = null;
  private moonReady = false;
  private buildMoonSome(ms: number) {
    if (this.moonReady) return;
    this.moonJob ??= this.buildMoonWorld();
    const t0 = performance.now();
    do {
      if (this.moonJob.next().done) {
        this.moonReady = true;
        this.moonJob = null;
        return;
      }
    } while (performance.now() - t0 < ms);
  }

  private *buildMoonWorld(): Generator<void> {
    this.moonBuildings = createMoonBuildings();
    this.moonProps = createMoonProps();
    this.moonSpatialIndex = buildSpatialIndex(this.moonBuildings, this.moonProps);
    this.moonEnterableMinimapCache = this.moonBuildings
      .filter((b) => b.enterable)
      .map((b) => ({
        x: b.doorX ?? (b.minX + b.maxX) * 0.5,
        z: b.doorZ ?? (b.minZ + b.maxZ) * 0.5,
        shopType: b.shopType ?? 'safehouse',
        label: b.label ?? 'Moon Facility',
      }));

    // Broad cratered lunar plain + 1000m high-detail sculpted lunar terrain
    // Wide enough that the horizon has no edge when descending from orbit
    const moonBaseGeo = new THREE.PlaneGeometry(26000, 26000, 1, 1);
    moonBaseGeo.rotateX(-Math.PI / 2);
    const moonBaseMap = this.textures.moonSurfaceMap.clone();
    moonBaseMap.repeat.set(16 * (26000 / 3600), 16 * (26000 / 3600));
    moonBaseMap.needsUpdate = true;
    const moonBaseBump = this.textures.moonBumpMap.clone();
    moonBaseBump.repeat.copy(moonBaseMap.repeat);
    moonBaseBump.needsUpdate = true;
    const moonBaseMat = new THREE.MeshStandardMaterial({
      color: 0xb8c2cf,
      map: moonBaseMap,
      bumpMap: moonBaseBump,
      bumpScale: 0.25,
      roughness: 0.94,
    });
    const moonBase = new THREE.Mesh(moonBaseGeo, moonBaseMat);
    moonBase.position.y = -0.35;
    this.moonGroup.add(moonBase);

    const mGeo = new THREE.PlaneGeometry(1000, 1000, 96, 96);
    mGeo.rotateX(-Math.PI / 2);
    const mMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.moonSurfaceMap,
      bumpMap: this.textures.moonBumpMap,
      bumpScale: 0.22,
      roughness: 0.9,
      metalness: 0.04,
    });
    this.moonLocalTerrainMesh = new THREE.Mesh(mGeo, mMat);
    this.moonLocalTerrainMesh.receiveShadow = true;
    this.moonGroup.add(this.moonLocalTerrainMesh);
    this.rebuildMoonTerrain(0, 0);
    yield;

    // Planet Earth hanging magnificently in the black lunar sky!
    this.moonEarthGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(MOON_SKY_EARTH_RADIUS, 48, 32),
      new THREE.MeshStandardMaterial({
        map: this.textures.earthGlobeMap,
        roughness: 0.62,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.34,
        fog: false,
      }),
    );
    // Earth is a sky object: it follows the camera so it always stays at sky distance
    this.moonEarthGlobe.position.copy(MOON_SKY_EARTH_DIR).multiplyScalar(MOON_SKY_EARTH_DIST);
    const moonEarthAtmo = new THREE.Mesh(
      new THREE.RingGeometry(MOON_SKY_EARTH_RADIUS * 1.01, MOON_SKY_EARTH_RADIUS * 1.12, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: this.isSoftwareGl ? 0.28 : 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    moonEarthAtmo.position.copy(this.moonEarthGlobe.position);
    moonEarthAtmo.lookAt(0, 0, 0);
    this.moonEarthAtmo = moonEarthAtmo;
    this.moonGroup.add(this.moonEarthGlobe, moonEarthAtmo);

    // Lunar rover causeways
    const mRoadMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: this.textures.asphaltMap,
      roughness: 0.72,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const mEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
    });
    for (const seg of MOON_ROADS) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const geo = new THREE.PlaneGeometry(seg.width, len, 1, Math.max(4, Math.ceil(len / 16)));
      geo.rotateX(-Math.PI / 2);
      const yaw = Math.atan2(dx, dz);
      const mesh = new THREE.Mesh(geo, mRoadMat);
      mesh.position.set((seg.x1 + seg.x2) * 0.5, 0.2, (seg.z1 + seg.z2) * 0.5);
      mesh.rotation.y = yaw;
      this.moonGroup.add(mesh);

      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, len), mEdgeMat);
        edge.position.set(
          (seg.x1 + seg.x2) * 0.5 + Math.cos(yaw) * (seg.width * 0.5 * side),
          0.24,
          (seg.z1 + seg.z2) * 0.5 - Math.sin(yaw) * (seg.width * 0.5 * side),
        );
        edge.rotation.y = yaw;
        this.moonGroup.add(edge);
      }
    }

    // Moon bio-domes, alien crystal spires, lunar shops, & Tycho return launchpad
    for (const b of this.moonBuildings) {
      yield;
      const g = createBuildingGroup(b, this.textures, this.isSoftwareGl);
      this.moonGroup.add(g);
    }

    // Moon crystals, beacons, boulders & bazaars
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x6366f1,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.65,
    });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
    const beaconPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7 });
    const beaconGlowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 });

    for (const p of this.moonProps) {
      yield;
      const y = moonGroundHeightAt(p.x, p.z);
      if (p.kind === 'crystal') {
        const g = new THREE.Group();
        const mainC = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), crystalMat);
        mainC.scale.set(0.75, 2.2, 0.75);
        mainC.position.y = 2.0;
        const sideC = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crystalMat);
        sideC.scale.set(0.7, 1.7, 0.7);
        sideC.position.set(0.7, 1.1, 0.4);
        sideC.rotation.z = -0.35;
        g.add(mainC, sideC);
        g.position.set(p.x, y, p.z);
        this.moonGroup.add(g);
      } else if (p.kind === 'beacon') {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.2, 8), beaconPoleMat);
        pole.position.y = 2.6;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconGlowMat);
        orb.position.y = 5.35;
        g.add(pole, orb);
        g.position.set(p.x, y, p.z);
        this.moonGroup.add(g);
      } else if (p.kind === 'boulder') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(p.radius, 0), rockMat);
        rock.position.set(p.x, y + p.radius * 0.55, p.z);
        this.moonGroup.add(rock);
      } else if (p.kind === 'stall') {
        const g = new THREE.Group();
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.4), beaconPoleMat);
        desk.position.y = 0.55;
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.9), crystalMat);
        canopy.position.y = 2.4;
        g.add(desk, canopy);
        g.position.set(p.x, y, p.z);
        this.moonGroup.add(g);
      }
    }

    // Lunar Rovers, Alien Saucers (UFOs), and Tycho Return Rocket
    this.moonVehicles = createMoonVehicles();
    for (const v of this.moonVehicles) {
      if (v.spec.spacecraftRole === 'rocket') this.rocketPads.set(v.id, { x: v.x, z: v.z, heading: v.heading, realm: 'moon' });
    }
    for (const v of this.moonVehicles) {
      yield;
      const rig = createVehicleMesh(v.spec, this.textures.contactShadowMap, this.isSoftwareGl);
      rig.group.position.set(v.x, v.y, v.z);
      rig.group.rotation.y = v.heading;
      this.moonGroup.add(rig.group);
      this.moonVehicleRigs.set(v.id, rig);
    }

    // Friendly Aliens, Lunar Traders, and Astronaut Colonists across Moon Cities
    const alienColors = [0x4ade80, 0x22d3ee, 0xc084fc, 0x34d399, 0xfacc15];
    const moonCitizenConfigs: Array<{
      x: number;
      z: number;
      isAlien: boolean;
      skin: number;
      suit: number;
      route: Array<[number, number]>;
      traderName?: string;
      traderKind?: 'food' | 'gear' | 'momo';
      isAmbient?: boolean;
    }> = [
      // Tranquility Moon City Aliens & Colonists
      { x: 14, z: 17, isAlien: true, skin: 0x4ade80, suit: 0x312e81, route: [[14, 17]], traderName: 'Zylar the Alien Merchant', traderKind: 'food' },
      { x: -12, z: 16, isAlien: false, skin: 0x8d5524, suit: 0xf8fafc, route: [[-16, 16], [12, 16]] },
      { x: 8, z: -16, isAlien: true, skin: 0x22d3ee, suit: 0x1e293b, route: [[8, -22], [8, 22]] },
      { x: -18, z: -18, isAlien: true, skin: 0xc084fc, suit: 0x0f172a, route: [[-24, -18], [16, -18]] },
      // Xenon Alien Citadel
      { x: 465, z: -306, isAlien: true, skin: 0x4ade80, suit: 0x581c87, route: [[465, -306]], traderName: 'High Elder Vex (Xenon Bazaar)', traderKind: 'gear' },
      { x: 478, z: -322, isAlien: true, skin: 0x22d3ee, suit: 0x312e81, route: [[460, -340], [510, -290]] },
      { x: 492, z: -315, isAlien: true, skin: 0xc084fc, suit: 0x1e1b4b, route: [[492, -350], [492, -280]] },
      { x: 455, z: -335, isAlien: true, skin: 0x34d399, suit: 0x0f172a, route: [[445, -335], [515, -335]] },
      { x: 505, z: -295, isAlien: true, skin: 0xfacc15, suit: 0x312e81, route: [[505, -295], [470, -295]] },
      // Artemis Bio-Dome
      { x: -480, z: -315, isAlien: false, skin: 0xe0ac69, suit: 0x22c55e, route: [[-505, -315], [-455, -315]] },
      { x: -472, z: -332, isAlien: true, skin: 0x4ade80, suit: 0x1e293b, route: [[-488, -345], [-460, -310]] },
      // Tycho Spaceport
      { x: 10, z: 465, isAlien: false, skin: 0x6f4329, suit: 0xf97316, route: [[10, 445], [10, 495]] },
      { x: -12, z: 468, isAlien: true, skin: 0x22d3ee, suit: 0x1e293b, route: [[-18, 468], [16, 468]] },
    ];

    // Add 14 dynamic ambient Alien & Astronaut explorers recycled around active Moon settlement!
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2;
      const isAl = k % 2 === 0;
      moonCitizenConfigs.push({
        x: Math.cos(ang) * (14 + (k % 4) * 9),
        z: Math.sin(ang) * (14 + (k % 4) * 9),
        isAlien: isAl,
        skin: isAl ? alienColors[k % alienColors.length] : k % 3 === 0 ? 0x8d5524 : 0xe0ac69,
        suit: isAl ? 0x312e81 : 0xf1f5f9,
        route: [
          [Math.cos(ang) * 18, Math.sin(ang) * 18],
          [Math.cos(ang + 1.2) * 26, Math.sin(ang + 1.2) * 26],
        ],
        isAmbient: true,
      });
    }

    for (const [idx, mc] of moonCitizenConfigs.entries()) {
      yield;
      const rig = createCharacterMesh(this.textures.contactShadowMap, mc.suit, 0x1e293b, mc.skin, 0x0f172a, false, 0x22d3ee);
      rig.applyProfile({
        shirtColor: mc.suit,
        pantsColor: 0x1e293b,
        skinColor: mc.skin,
        hairColor: 0x0f172a,
        accentColor: mc.isAlien ? 0x22d3ee : 0xf97316,
        headgear: mc.isAlien ? 'none' : 'helmet',
        headgearColor: 0xf8fafc,
        outfitStyle: 'tactical',
        hasSunglasses: false,
        hasChain: false,
        hasBackpack: !mc.isAlien,
        hasBeard: false,
        buildScale: mc.isAlien ? 1.04 : 1.0,
        isAlien: mc.isAlien,
      });
      rig.group.position.set(mc.x, moonGroundHeightAt(mc.x, mc.z), mc.z);
      this.moonGroup.add(rig.group);
      this.moonPeds.push({
        id: 7000 + idx,
        rig,
        x: mc.x,
        z: mc.z,
        spawnX: mc.x,
        spawnZ: mc.z,
        heading: idx * 0.7,
        speed: mc.traderName ? 0 : mc.isAlien ? 2.0 : 1.65,
        walkCycle: idx * 0.8,
        waypointIdx: 0,
        route: mc.route,
        personality: mc.traderName ? 'trader' : 'civilian',
        traderName: mc.traderName,
        traderKind: mc.traderKind,
        weapon: 'fists',
        hp: 110,
        maxHp: 110,
        armor: 0,
        alive: true,
        hostile: false,
        fleeing: false,
        fireCooldown: 1,
        burstLeft: 0,
        staggerTimer: 0,
        aimAnimTimer: 0,
        meleeTimer: 0,
        respawnTimer: 8,
        isAlien: mc.isAlien,
        isAmbient: mc.isAmbient,
      });
    }
  }

  private rebuildMoonTerrain(focusX: number, focusZ: number) {
    if (!this.moonLocalTerrainMesh) return;
    const snapX = Math.round(focusX / 64) * 64;
    const snapZ = Math.round(focusZ / 64) * 64;
    if (
      Math.abs(snapX - this.lastMoonTerrainSnapX) < 48 &&
      Math.abs(snapZ - this.lastMoonTerrainSnapZ) < 48
    ) {
      return;
    }
    this.lastMoonTerrainSnapX = snapX;
    this.lastMoonTerrainSnapZ = snapZ;

    const geo = this.moonLocalTerrainMesh.geometry as THREE.PlaneGeometry;
    const posAttr = geo.attributes.position;
    let colorAttr = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
    const colors = colorAttr ? (colorAttr.array as Float32Array) : new Float32Array(posAttr.count * 3);

    const colRegolith = new THREE.Color(0xcbd5e1);
    const colCrater = new THREE.Color(0x64748b);
    const colAlien = new THREE.Color(0x6366f1);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i) + snapX;
      const wz = posAttr.getZ(i) + snapZ;
      const wy = moonGroundHeightAt(wx, wz);
      posAttr.setY(i, wy);

      tmpCol.copy(colRegolith);
      if (wy < -0.5) {
        tmpCol.lerp(colCrater, Math.min(1, (-wy) / 4.5));
      }
      if (wx > 310 && wz < -140) {
        const alienMix = Math.min(1, (wx - 310) / 160) * Math.min(1, (-140 - wz) / 160);
        tmpCol.lerp(colAlien, alienMix * 0.55);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    posAttr.needsUpdate = true;
    if (!colorAttr) {
      colorAttr = new THREE.BufferAttribute(colors, 3);
      geo.setAttribute('color', colorAttr);
    } else {
      colorAttr.needsUpdate = true;
    }
    geo.computeVertexNormals();
    this.moonLocalTerrainMesh.position.set(snapX, 0, snapZ);
  }

  private crowdRoads: { x: number; z: number; list: RoadSegment[] } = { x: Infinity, z: 0, list: [] };
  /** Somewhere on a pavement for one more passer-by; once you are playing, only where you cannot see them appear. */
  private pavementSpot(fx: number, fz: number, force: boolean) {
    const c = this.crowdRoads;
    if (Math.hypot(c.x - fx, c.z - fz) > 25) {
      c.x = fx;
      c.z = fz;
      c.list = roadsWithin(fx, fz, 110).filter((s) => !isPavedArea(s) && Math.hypot(s.x2 - s.x1, s.z2 - s.z1) > 14);
    }
    if (!c.list.length) return null;
    for (let k = 0; k < 8; k++) {
      const seg = c.list[Math.floor(Math.random() * c.list.length)];
      const lx = seg.x2 - seg.x1;
      const lz = seg.z2 - seg.z1;
      const mid = THREE.MathUtils.clamp(((fx - seg.x1) * lx + (fz - seg.z1) * lz) / (lx * lx + lz * lz), 0, 1);
      const t = THREE.MathUtils.clamp(mid + ((Math.random() - 0.5) * 200) / Math.hypot(lx, lz), 0.04, 0.96);
      const side = Math.random() < 0.5 ? 1 : -1;
      const w = pavementWalk(seg, seg.x1 + lx * t + lz * side * 0.01, seg.z1 + lz * t - lx * side * 0.01, Math.random());
      const [x, z] = w.start;
      const dx = x - fx;
      const dz = z - fz;
      const d = Math.hypot(dx, dz);
      if (d > 125 || d < 5) continue;
      if (!force) {
        const off = Math.atan2(dx, dz) - this.camState.yaw;
        const inView = Math.cos(off) > 0.25;
        if (inView ? d < 80 : d < 22) continue;
      }
      if (distanceToNearestRoadEdge(x, z) < 0.3 || this.activeInWater(x, z) || this.resolveActorWorldAndVehicles(x, z, 0.5).hit) continue;
      if (inTraffic(w.route)) continue;
      return { x, z, route: w.route };
    }
    return null;
  }

  private recycleAmbientCrowdAround(focusX: number, focusZ: number, force = false) {
    // Out in the countryside people only appear where people live: village streets and doorsteps
    const inTown =
      this.realm !== 'earth' ||
      Boolean(toCoreSource(focusX, focusZ)) ||
      Boolean(cityBlockAt(focusX, focusZ, CITY_FOOTPRINT_HALF + 60));
    let spots: Array<{ x: number; z: number; dir: number }> | null = null;
    // 1. Keep ambient citizens (Earth) or Moon explorers/aliens populated around the player
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i];
      if (!p.isAmbient || p.hostile || p.linkedVehicleId) continue;
      const distSq = (p.x - focusX) ** 2 + (p.z - focusZ) ** 2;
      if (!force && distSq <= 145 * 145) continue;
      if (!force && this.elapsedSec < (p.insideUntil ?? 0)) continue;

      if (!inTown) {
        if (!spots) spots = this.countryside ? this.countryside.spotsNear(focusX, focusZ, 135) : [];
        // only a share of the crowd lives out here; the rest wait off-stage
        if (spots.length === 0 || p.id % 4 >= Math.min(4, 1 + Math.floor(spots.length / 12))) {
          if (distSq < 900 * 900 || force) {
            p.x = focusX + 5000 + (p.id % 10) * 5;
            p.z = focusZ + 5000;
          }
          continue;
        }
        const sp = spots[(p.id * 7 + Math.floor(this.elapsedSec / 30)) % spots.length];
        const off = ((p.id % 5) - 2) * 1.2;
        const sx = sp.x + Math.cos(sp.dir + Math.PI / 2) * off;
        const sz = sp.z + Math.sin(sp.dir + Math.PI / 2) * off;
        p.alive = true;
        p.hp = p.maxHp;
        if (this.realm === 'earth') this.restyleAmbientPed(p, focusX, focusZ);
        p.x = sx;
        p.z = sz;
        p.spawnX = sx;
        p.spawnZ = sz;
        const len = 20 + (p.id % 4) * 8;
        const sgn = p.id % 2 === 0 ? 1 : -1;
        p.route = [
          [sx, sz],
          [sx + Math.sin(sp.dir) * len * sgn, sz + Math.cos(sp.dir) * len * sgn],
        ];
        p.waypointIdx = 0;
        p.rig.group.rotation.x = 0;
        continue;
      }

      const street = this.realm === 'earth' ? this.pavementSpot(focusX, focusZ, force) : null;
      if (street) {
        p.alive = true;
        p.hp = p.maxHp;
        this.restyleAmbientPed(p, focusX, focusZ);
        this.settlePed(p);
        p.x = p.spawnX = street.x;
        p.z = p.spawnZ = street.z;
        p.route = street.route;
        p.waypointIdx = 0;
        p.heading = Math.atan2(street.route[0][0] - p.x, street.route[0][1] - p.z);
        p.rig.group.rotation.x = 0;
        continue;
      }
      const ang = ((p.id * 1.7 + this.elapsedSec) % (Math.PI * 2));
      const r = 18 + (p.id % 7) * 10;
      const col = resolveCircleRectCollisions(
        focusX + Math.cos(ang) * r,
        focusZ + Math.sin(ang) * r,
        0.5,
        this.buildings,
        this.props,
        this.spatialIndex,
      );
      p.alive = true;
      p.hp = p.maxHp;
      if (this.realm === 'earth') this.restyleAmbientPed(p, focusX, focusZ);
      p.x = col.x;
      p.z = col.z;
      p.spawnX = col.x;
      p.spawnZ = col.z;
      p.route = [
        [col.x, col.z],
        [col.x + Math.cos(ang + 1.1) * 26, col.z + Math.sin(ang + 1.1) * 26],
      ];
      p.waypointIdx = 0;
      p.rig.group.rotation.x = 0;
    }

    if (this.realm !== 'earth') return;

    // 2. Keep ambient road vehicles circulating within ~280m of any Earth city
    let nearRoads: RoadSegment[] | null = null;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.id.startsWith('ambient-veh-') || v.isPlayerDriven || v.destroyed) continue;
      const distSq = (v.x - focusX) ** 2 + (v.z - focusZ) ** 2;
      const astray = distSq > 60 * 60 && v.isNpcTraffic && !v.airborne && (isInWaterAt(v.x, v.z) || distanceToNearestRoadEdge(v.x, v.z) > 30);
      // wedged behind something: start again on another street
      v.stuckFor = v.isNpcTraffic && Math.abs(v.speed) < 0.6 ? (v.stuckFor ?? 0) + 1 : 0;
      const wedged = v.stuckFor > 300 && distSq > 60 * 60;
      if (!force && !astray && !wedged && distSq <= 310 * 310) continue;

      if (!nearRoads) nearRoads = roadsWithin(focusX, focusZ, 260).filter((r) => !isPavedArea(r) && Math.hypot(r.x2 - r.x1, r.z2 - r.z1) > 12);
      if (!nearRoads.length) continue;
      let chosenSeg = nearRoads[0];
      let bestScore = Infinity;
      for (let k = 0; k < nearRoads.length; k++) {
        const seg = nearRoads[(i * 17 + k) % nearRoads.length];
        const mx = (seg.x1 + seg.x2) * 0.5;
        const mz = (seg.z1 + seg.z2) * 0.5;
        // each car aims for its own distance so they spread over the streets
        const score = Math.abs(Math.hypot(mx - focusX, mz - focusZ) - (70 + (i % 6) * 26));
        if (score < bestScore) {
          bestScore = score;
          chosenSeg = seg;
        }
      }
      const dx = chosenSeg.x2 - chosenSeg.x1;
      const dz = chosenSeg.z2 - chosenSeg.z1;
      const len = Math.hypot(dx, dz) || 1;
      const proj = Math.max(0.05, Math.min(0.95, ((focusX - chosenSeg.x1) * dx + (focusZ - chosenSeg.z1) * dz) / (len * len)));
      const shift = (((i % 5) - 2) * 26) / len;
      const way = i % 2 === 0 ? 1 : -1;
      const lane = Math.min(3.4, chosenSeg.width * 0.24) * way;
      let rx = 0;
      let rz = 0;
      // a free stretch of the lane, clear of the other cars
      for (let k = 0; k < 12; k++) {
        const t = 0.04 + ((((proj + shift - 0.04 + (k * 14) / len) % 0.92) + 0.92) % 0.92);
        rx = chosenSeg.x1 + dx * t - (dz / len) * lane;
        rz = chosenSeg.z1 + dz * t + (dx / len) * lane;
        if (!this.vehicles.some((o) => o !== v && Math.abs(o.x - rx) < 9 && Math.abs(o.z - rz) < 9)) break;
      }
      v.x = rx;
      v.z = rz;
      v.y = groundHeightAt(v.x, v.z);
      v.vy = 0;
      v.airborne = false;
      v.heading = Math.atan2(dx, dz) + (way > 0 ? 0 : Math.PI);
      v.stuckFor = 0;
      this.trafficWay.delete(v.id);
      v.speed = 0;
      v.lateralVel = 0;
      this.regionalizeAmbientVehicle(v, i, nearestCityCulture(rx, rz));
    }
  }

  private ambientVehCulture = new Map<string, CityCulture>();

  // ---------------------------------------------------------------------------------------------
  // Riding animals: horses, camels, elephants, llamas and ostriches
  private mount: Animal | null = null;

  /** Mount an animal if one is closer than any vehicle. */
  private tryMountOrDismountNearby(): boolean {
    if (this.realm !== 'earth' || !this.countryside) return false;
    const a = this.countryside.wildlife.nearestRideable(this.player.x, this.player.z, 2.6);
    if (!a) return false;
    const v = this.findNearestVehicle();
    if (v && Math.hypot(v.x - this.player.x, v.z - this.player.z) < Math.hypot(a.x - this.player.x, a.z - this.player.z)) return false;
    return this.tryMountOrDismount();
  }

  private tryMountOrDismount(): boolean {
    if (this.mount) {
      const a = this.mount;
      a.ridden = false;
      a.speed = 0;
      a.state = 'idle';
      a.timer = 4;
      a.homeX = a.x;
      a.homeZ = a.z;
      const side = this.resolveActorWorldAndVehicles(
        a.x + Math.cos(a.heading) * 1.6,
        a.z - Math.sin(a.heading) * 1.6,
        0.48,
      );
      this.player.x = side.x;
      this.player.z = side.z;
      this.player.y = this.activeGroundY(side.x, side.z);
      this.mount = null;
      this.stuntBanner = 'DISMOUNTED';
      this.stuntBannerTimer = 1.2;
      this.emitHud();
      return true;
    }
    if (this.realm !== 'earth' || !this.countryside) return false;
    const a = this.countryside.wildlife.nearestRideable(this.player.x, this.player.z, 2.6);
    if (!a) return false;
    a.ridden = true;
    a.charging = false;
    a.state = 'idle';
    this.mount = a;
    this.player.heading = a.heading;
    this.player.x = a.x;
    this.player.z = a.z;
    this.stuntBanner = `RIDING ${RIDEABLE[a.species]!.name.toUpperCase()} · SHIFT TO GALLOP · F TO GET OFF`;
    this.stuntBannerTimer = 2.6;
    this.audio.playPickup();
    this.emitHud();
    return true;
  }

  /** Hits while mounted land on the animal first; a dead mount throws you off. */
  private applyMountDamage(dmg: number) {
    const a = this.mount;
    if (!a) return;
    this.countryside.wildlife.damage(a, dmg, this.player.x, this.player.z);
    if (a.dead) {
      a.ridden = false;
      this.mount = null;
      this.player.y = this.activeGroundY(this.player.x, this.player.z);
      this.stuntBanner = 'YOUR MOUNT WENT DOWN!';
      this.stuntBannerTimer = 2;
    } else {
      this.applyPlayerDamage(Math.round(dmg * 0.3));
    }
  }

  /** 0 = both feet up, 1 = one foot down at a standstill. */
  private footDown = 0;
  /** Counts down after a shot from the saddle, while the gun is out. */
  private rideShot = 0;

  /** On anything open (motorbikes, the speedboat, the Moon rover) you are really there, holding on. */
  private sitOnVehicle(dt: number) {
    const r = this.playerRig;
    r.reach = null;
    const id = this.player.drivenVehicleId;
    if (!id || this.spaceTrip || this.airTrip) return;
    const v = this.vehicles.find((q) => q.id === id);
    const rig = this.vehicleRigs.get(id);
    const seat = rig?.seat;
    r.group.visible = Boolean(v && seat && !v.destroyed && this.cameraMode !== 'hood');
    if (!v || !rig || !seat || !r.group.visible) return;
    const HIP = 0.92;
    rig.group.updateMatrixWorld(true);
    r.hips.position.y = HIP;
    r.group.scale.set(1, 1, 1);
    rig.chassisGroup.localToWorld(r.group.position.set(seat.hip.x, seat.hip.y - HIP, seat.hip.z));
    rig.chassisGroup.getWorldQuaternion(r.group.quaternion);
    const pelvis = seat.lean * 0.35;
    r.hips.rotation.set(pelvis, 0, 0);
    r.torso.rotation.set(seat.lean - pelvis, 0, 0);
    r.headGroup.rotation.set(-seat.lean * 0.85, THREE.MathUtils.clamp(v.steerAngle, -0.4, 0.4) * 0.8, 0);
    this.footDown = THREE.MathUtils.damp(this.footDown, seat.astride && Math.abs(v.speed) < 1.2 ? 1 : 0, 7, dt);
    // hip, knee and ankle as a triangle, knees forward
    const thigh = 0.44;
    const shin = 0.43;
    for (const [leg, low, s] of [
      [r.leftLeg, r.leftShin, Math.sign(r.leftLeg.position.x)],
      [r.rightLeg, r.rightShin, Math.sign(r.rightLeg.position.x)],
    ] as const) {
      const down = s === 1 ? this.footDown : 0;
      const dy = seat.hip.y - THREE.MathUtils.lerp(seat.foot.y, 0.13, down);
      const dz = THREE.MathUtils.lerp(seat.foot.z, seat.hip.z + 0.22, down) - seat.hip.z;
      const out = THREE.MathUtils.lerp(seat.foot.x - seat.hip.x, 0.36, down) - 0.1;
      const d = THREE.MathUtils.clamp(Math.hypot(dy, dz, out), 0.25, thigh + shin - 0.005);
      const aim = Math.atan2(dz, dy);
      const up = Math.acos((thigh * thigh + d * d - shin * shin) / (2 * thigh * d));
      const knee = Math.PI - Math.acos((thigh * thigh + shin * shin - d * d) / (2 * thigh * shin));
      leg.rotation.set(-(aim + up) - pelvis, 0, s * (Math.atan2(out, dy) + (seat.astride ? 0.12 : 0)));
      low.rotation.set(knee, 0, 0);
    }
    for (const arm of [r.leftArm, r.rightArm]) arm.rotation.set(-0.9, 0, 0);
    for (const fore of [r.leftForearm, r.rightForearm]) fore.rotation.set(-0.4, 0, 0);
    r.fistClench = 0.78;
    this.rideShot = Math.max(0, this.rideShot - dt);
    const armed = this.rideShot > 0 && r.heldWeapon !== 'fists';
    r.weaponGroup.visible = armed;
    if (armed) {
      r.rightArm.rotation.set(-1.45 + seat.lean, -THREE.MathUtils.clamp(this.camState.driveYawOffset, -1.2, 0.6), 0);
      r.rightForearm.rotation.set(-0.08, 0, 0);
    }
    r.reach = {
      left: seat.grips[r.leftArm.position.x > 0 ? 0 : 1].getWorldPosition(this.gripL),
      right: armed ? undefined : seat.grips[r.rightArm.position.x > 0 ? 0 : 1].getWorldPosition(this.gripR),
    };
  }
  private gripL = new THREE.Vector3();
  private gripR = new THREE.Vector3();

  /** Straddle pose on top of the walking animal. */
  private poseRider() {
    const r = this.playerRig;
    const a = this.mount;
    if (!a) return;
    const saddle = RIDEABLE[a.species]?.saddle ?? 1.3;
    const bounce = Math.abs(Math.sin(a.phase * 0.5)) * Math.min(0.12, a.speed * 0.012);
    r.group.position.y = a.y + saddle - 0.95 + bounce;
    r.hips.rotation.set(0, 0, 0);
    r.torso.rotation.set(a.speed > 6 ? 0.28 : 0.08, 0, 0);
    for (const [leg, shin, sgn] of [
      [r.leftLeg, r.leftShin, 1],
      [r.rightLeg, r.rightShin, -1],
    ] as const) {
      leg.rotation.set(-1.35, 0, sgn * 0.42);
      shin.rotation.set(1.45, 0, 0);
    }
    // hands forward on the reins
    for (const [arm, fore, sgn] of [
      [r.leftArm, r.leftForearm, 1],
      [r.rightArm, r.rightForearm, -1],
    ] as const) {
      arm.rotation.set(-0.55, 0, sgn * 0.12);
      fore.rotation.set(-0.9, 0, 0);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Your own pet: adopt any household dog or cat; it follows you and defends you
  private playerPet: Animal | null = null;
  private petBiteCd = 0;
  private petTarget: PedActor | null = null;

  private tryAdoptPet(): boolean {
    if (this.realm !== 'earth' || !this.countryside || this.player.drivenVehicleId || this.mount) return false;
    const a = this.countryside.wildlife.nearestStrayPet(this.player.x, this.player.z, 2.4);
    if (!a) return false;
    if (this.playerPet && !this.playerPet.dead) {
      // the old pet goes home where it is
      this.playerPet.follow = undefined;
      this.playerPet.homeX = this.playerPet.x;
      this.playerPet.homeZ = this.playerPet.z;
      this.playerPet.group = 'released';
    }
    a.group = 'player-pet'; // keeps it when the countryside cell unloads
    a.state = 'follow';
    a.follow = () => {
      if (this.realm !== 'earth' || this.activeInterior || this.player.drivenVehicleId) return null;
      const t = this.petTarget;
      if (t && t.alive && t.hostile) return { x: t.x, z: t.z, heading: t.heading, moving: true };
      const p = this.player;
      const rideOff = this.mount ? 2.2 : 0;
      return { x: p.x - Math.cos(p.heading) * rideOff, z: p.z + Math.sin(p.heading) * rideOff, heading: p.heading, moving: p.speed > 0.3 };
    };
    this.playerPet = a;
    this.stuntBanner = `ADOPTED A ${(PET_NAMES[a.species] ?? 'PET').toUpperCase()} — IT FOLLOWS YOU EVERYWHERE`;
    this.stuntBannerTimer = 2.6;
    this.audio.playPickup();
    this.emitHud();
    return true;
  }

  /** Your dog goes for anyone attacking you. */
  private stepPlayerPet(dt: number) {
    const a = this.playerPet;
    if (!a) return;
    if (a.dead) {
      this.playerPet = null;
      this.petTarget = null;
      this.stuntBanner = 'YOUR PET DIED';
      this.stuntBannerTimer = 2.2;
      return;
    }
    const dog = PET_NAMES[a.species] && !a.species.toLowerCase().includes('cat') && a.species !== 'tortoise';
    if (!dog) return;
    this.petBiteCd = Math.max(0, this.petBiteCd - dt);
    if (!this.petTarget || !this.petTarget.alive || !this.petTarget.hostile) {
      this.petTarget = null;
      let best = 14;
      for (const p of this.peds) {
        if (!p.alive || !p.hostile) continue;
        const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
        if (d < best) {
          best = d;
          this.petTarget = p;
        }
      }
    }
    const t = this.petTarget;
    if (t && Math.hypot(t.x - a.x, t.z - a.z) < 1.3 && this.petBiteCd <= 0) {
      this.petBiteCd = 0.8;
      const dx = t.x - a.x;
      const dz = t.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      this.damagePed(t, 14, dx / d, dz / d, false);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Commercial flights

  public closeFlightBooking() {
    this.bookingAirportId = null;
    this.flightDestId = null;
    this.emitHud();
  }

  /** The airport that serves a city: its own, or the closest one. */
  private airportForCity(cityId: string): string | null {
    const own = airportById(`air-${cityId}`);
    if (own) return own.id;
    const c = WORLD_CITIES.find((w) => w.id === cityId);
    if (!c) return null;
    let best: string | null = null;
    let bd = Infinity;
    for (const a of allAirports()) {
      const d = Math.hypot(a.deskX - c.x, a.deskZ - c.z);
      if (d < bd) {
        bd = d;
        best = a.id;
      }
    }
    return best;
  }

  /**
   * "Fly somewhere": at an airport this opens the departures desk; anywhere else it sets the GPS
   * to the nearest airport's departures desk and remembers the destination for when you get there.
   */
  public planFlight(destCityId?: string): string {
    if (this.realm !== 'earth') return 'Flights leave from airports on Earth.';
    const destAirport = destCityId ? this.airportForCity(destCityId) : null;
    let near: ReturnType<typeof allAirports>[number] | null = null;
    let nd = Infinity;
    for (const a of allAirports()) {
      const d = Math.hypot(a.deskX - this.player.x, a.deskZ - this.player.z);
      if (d < nd) {
        nd = d;
        near = a;
      }
    }
    if (!near) return 'No airport found.';
    this.flightDestId = destAirport && destAirport !== near.id ? destAirport : null;
    if (nd < 40 && !this.player.drivenVehicleId) {
      this.bookingAirportId = near.id;
      this.flightRouteAirportId = null;
      this.emitHud();
      return `At ${near.name}`;
    }
    this.flightRouteAirportId = near.id;
    this.setCustomWaypoint(near.deskX, near.deskZ);
    this.stuntBanner = `GPS: ${near.name.toUpperCase()} · DEPARTURES`;
    this.stuntBannerTimer = 4;
    this.missionDialogue = { who: '',
      speaker: 'Travel',
      text: `Head to ${near.name}. Walk into the blue Departures ring and press E (or tap Fly) to book your seat.`,
      timer: 7,
    };
    this.emitHud();
    return `Route set to ${near.name}`;
  }

  /** Buy a ticket from the open departures desk and fly as a passenger. */
  public bookFlight(destId: string): string | null {
    const from = this.bookingAirportId ? airportById(this.bookingAirportId) : null;
    const to = airportById(destId);
    if (!from || !to || from.id === to.id) return 'Pick a destination';
    if (this.player.wantedLevel > 0) return 'Airport security will not let a wanted person board. Lose the police first.';
    const price = flightPrice(from, to);
    if (this.player.cash < price) return `You need ₵${price} for this ticket`;
    this.player.cash -= price;
    this.bookingAirportId = null;
    this.flightDestId = null;
    if (this.mount) this.tryMountOrDismount();
    this.airTrip = new AirlineFlight(this.scene, from, to, this.textures.contactShadowMap);
    this.airYaw0 = this.camState.yaw;
    this.playerRig.group.visible = false;
    if (this.scene.fog instanceof THREE.FogExp2) this.airFogDensity = this.scene.fog.density;
    this.camera.far = Math.max(this.camera.far, 6000);
    this.camera.updateProjectionMatrix();
    this.stuntBanner = `FLIGHT ${this.airTrip.state.flightNo} TO ${to.city.toUpperCase()} · ₵${price}`;
    this.stuntBannerTimer = 3;
    this.audio.playPickup();
    this.emitHud();
    return null;
  }

  public toggleAirTripView() {
    this.airTrip?.toggleView();
  }

  public setAirWarp(on: boolean) {
    this.touchInput.gas = on;
  }

  private stepAirTrip(dt: number) {
    const trip = this.airTrip;
    if (!trip) return;
    if (this.justPressed.has('KeyC') || this.justPressed.has('KeyV')) trip.toggleView();
    this.justPressed.clear();
    const warp = this.keysHeld.has('Space') || this.touchInput.gas || this.touchInput.jump ? 4 : 1;
    trip.update(dt * warp);
    const st = trip.state;
    const fog = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog : null;
    if (st.streamAt) {
      this.worldGroup.visible = true;
      this.player.x = st.streamAt.x;
      this.player.z = st.streamAt.z;
      this.player.y = this.activeGroundY(st.streamAt.x, st.streamAt.z);
      this.streamWorldAround(st.streamAt.x, st.streamAt.z);
      if (fog) fog.density = this.airFogDensity;
    } else {
      // above the clouds: the ground is hidden under the cloud deck
      this.worldGroup.visible = false;
      if (fog) fog.density = this.airFogDensity * 0.15;
    }
    this.audio.updateContinuous(true, st.stage === 'takeoff' || st.stage === 'climb' ? 1 : 0.35, false, [], false, this.elapsedSec, 'jet');
    if (st.stage === 'arrived') this.finishAirTrip();
  }

  private finishAirTrip() {
    const trip = this.airTrip;
    if (!trip) return;
    const to = trip.state.to;
    trip.dispose();
    this.airTrip = null;
    this.worldGroup.visible = true;
    if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = this.airFogDensity;
    const g = this.activeGroundY(to.deskX, to.deskZ);
    this.player.x = to.deskX + 3;
    this.player.z = to.deskZ + 3;
    this.player.y = g;
    this.player.vy = 0;
    this.player.speed = 0;
    this.playerRig.group.visible = true;
    this.camState.yaw = to.heading;
    this.streamWorldAround(this.player.x, this.player.z, true);
    this.recycleAmbientCrowdAround(this.player.x, this.player.z, true);
    this.stuntBanner = `ARRIVED IN ${to.city.toUpperCase()} · ${to.country.toUpperCase()}`;
    this.stuntBannerTimer = 3.5;
    this.audio.playPickup();
    this.emitHud();
  }

  /** Some people in town walk their dog. */
  private assignPetDogs() {
    this.petsAssigned = true;
    const walkers: Species[] = ['dog', 'husky', 'blackLab', 'terrier', 'dalmatian', 'dog'];
    for (const ped of this.peds) {
      if (!ped.isAmbient || ped.id % 7 !== 4) continue;
      const owner = ped;
      this.countryside.wildlife.add(walkers[Math.floor(ped.id / 7) % walkers.length], owner.x, owner.z, 'pets', {
        follow: () => {
          if (!owner.alive || !owner.rig.group.visible || owner.hostile) return null;
          const moving = owner.speed > 0.2 && !owner.social;
          return { x: owner.x, z: owner.z, heading: owner.heading, moving };
        },
      });
    }
  }

  /** Local traffic: trotros & okadas in West Africa, black cabs in London, yellow cabs in New York… */
  private regionalizeAmbientVehicle(v: VehicleState, i: number, culture: CityCulture) {
    if (this.ambientVehCulture.get(v.id) === culture) return;
    this.ambientVehCulture.set(v.id, culture);
    const westAfrica = culture === 'west-africa';
    const lists: Record<string, Array<keyof typeof VEHICLE_SPECS>> = {
      wa: ['taxi', 'trotro', 'okada', 'sedan', 'superbike', 'sedan', 'cruiser'],
      asia: ['taxi', 'sedan', 'okada', 'sedan', 'superbike', 'okada', 'cruiser'],
      default: ['taxi', 'sedan', 'cruiser', 'sedan', 'superbike', 'sedan', 'banshee'],
    };
    const motorbikeLands = culture === 'south-asia' || culture === 'southeast-asia' || culture === 'east-africa';
    const list = westAfrica ? lists.wa : motorbikeLands ? lists.asia : lists.default;
    const kind = list[i % list.length];
    const geo = worldToGeo(v.x, v.z);
    // Real taxi colours by place
    let taxiCol = 0xfacc15;
    if (culture === 'europe') taxiCol = geo.lon < 2 && geo.lat > 50 ? 0x111111 : 0xf1f5f9;
    else if (culture === 'east-asia') taxiCol = geo.lon > 128 ? 0x1f2937 : 0xf59e0b;
    else if (culture === 'middle-east' || culture === 'north-africa') taxiCol = 0xf8fafc;
    else if (culture === 'latin-america') taxiCol = 0xfde047;
    else if (culture === 'oceania') taxiCol = 0xf8fafc;
    else if (culture === 'southern-africa') taxiCol = 0xf8fafc;
    const base = VEHICLE_SPECS[kind];
    const spec: typeof base =
      kind === 'taxi' && !westAfrica ? { ...base, plainLivery: true, bodyColor: taxiCol } : base;
    if (v.spec.kind === spec.kind && v.spec.plainLivery === spec.plainLivery && v.spec.bodyColor === spec.bodyColor) return;
    v.spec = spec;
    // a stood-down patrol car goes back to being ordinary traffic
    v.isNpcTraffic = true;
    v.isPoliceChaser = false;
    v.driverPersonality = 'civilian';
    const old = this.vehicleRigs.get(v.id);
    if (old) {
      old.group.removeFromParent();
    }
    const rig = createVehicleMesh(spec, this.textures.contactShadowMap, this.isSoftwareGl);
    if (kind === 'sedan' || kind === 'superbike' || kind === 'cruiser' || kind === 'banshee') {
      const realPaints = [0xf5f5f5, 0xeeeeee, 0x0d0d0d, 0xbfc3c7, 0x9ea3a8, 0x5f6368, 0x1d2b4f, 0x8b1a1a, 0xc8b89a, 0x1f3b2c];
      rig.paintMat.color.setHex(realPaints[(i * 7 + 3) % realPaints.length]);
    }
    rig.group.position.set(v.x, v.y, v.z);
    rig.group.rotation.y = v.heading;
    rig.driverHead.visible = true;
    this.worldGroup.add(rig.group);
    this.vehicleRigs.set(v.id, rig);
  }

  /** Re-dress a recycled pedestrian so crowds match the region the player is in. */
  private restyleAmbientPed(p: PedActor, x: number, z: number) {
    const culture: CityCulture = nearestCityCulture(x, z);
    if (this.ambientPedCulture.get(p.id) === culture) return;
    this.ambientPedCulture.set(p.id, culture);
    const person = randomPerson(p.id * 31 + culture.length, culture);
    p.rig.skinMat.color.setHex(person.skin);
    p.rig.hairMat.color.setHex(person.hair);
    p.rig.shirtMat.color.setHex(person.shirt);
    p.rig.pantsMat.color.setHex(person.pants);
    changeBody(p.rig, { ...person.look, female: Boolean(person.look.female), detail: 'lo' });
  }

  private spawnVehicleDriverPed(v: VehicleState) {
    // Reuse existing dead/inactive linked ped if present, else create a new one
    const existing = this.peds.find((p) => p.linkedVehicleId === v.id);
    const doorX = v.x + Math.cos(v.heading) * 2.15;
    const doorZ = v.z - Math.sin(v.heading) * 2.15;
    const col = resolveCircleRectCollisions(doorX, doorZ, 0.44, this.buildings, this.props, this.spatialIndex);

    const isPolice = v.driverPersonality === 'police';
    const isArmed = v.driverPersonality === 'armed';
    const pers: PedActor['personality'] = isPolice ? 'police' : isArmed ? 'armed' : 'civilian';
    const wep: WeaponId = isPolice || isArmed ? 'pistol' : 'fists';
    const isHostile = isPolice || isArmed;

    if (existing) {
      existing.alive = true;
      existing.hp = v.driverHp;
      existing.maxHp = v.driverHp;
      existing.x = col.x;
      existing.z = col.z;
      existing.spawnX = col.x;
      existing.spawnZ = col.z;
      existing.hostile = isHostile;
      existing.fleeing = !isHostile;
      existing.weapon = wep;
      existing.rig.setWeapon(wep);
      existing.rig.group.rotation.x = 0;
      existing.rig.group.visible = true;
      existing.fireCooldown = 0.55;
      return;
    }

    const shirt =
      v.driverPersonality === 'police'
        ? 0x1e3a8a
        : v.spec.kind === 'taxi'
          ? 0xfacc15
          : v.spec.kind === 'trotro'
            ? 0xdc2626
            : 0x0ea5e9;
    const driver = randomPerson([...v.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), nearestCityCulture(col.x, col.z));
    const rig = createCharacterMesh(
      this.textures.contactShadowMap,
      shirt,
      0x111827,
      driver.skin,
      driver.hair,
      v.driverPersonality === 'police',
      0xf59e0b,
      { ...driver.look, height: 1, role: v.driverPersonality === 'police' ? 'uniform' : driver.look.role },
    );
    rig.setWeapon(wep);
    rig.armorVest.visible = v.driverPersonality === 'police';
    rig.group.position.set(col.x, groundHeightAt(col.x, col.z), col.z);
    this.worldGroup.add(rig.group);

    this.peds.push({
      id: this.nextPedId++,
      rig,
      x: col.x,
      z: col.z,
      spawnX: col.x,
      spawnZ: col.z,
      heading: Math.atan2(this.player.x - col.x, this.player.z - col.z),
      speed: 2.8,
      walkCycle: 0,
      waypointIdx: 0,
      route: [[col.x, col.z]],
      personality: pers,
      linkedVehicleId: v.id,
      weapon: wep,
      hp: v.driverHp,
      maxHp: v.driverHp,
      armor: isPolice ? 30 : 0,
      alive: true,
      hostile: isHostile,
      fleeing: !isHostile,
      fireCooldown: 0.55,
      burstLeft: isHostile ? 2 : 0,
      staggerTimer: 0.25,
      aimAnimTimer: 0,
      meleeTimer: 0,
      respawnTimer: 9999,
    });
    this.audio.playPersonShout('angry');
  }


  /** Phones in people's hands, all drawn in one go. */
  private phoneMesh!: THREE.InstancedMesh;

  /** What catches this person's eye, as a yaw from straight ahead; null for nothing in particular. */
  private whereToLook(ped: PedActor, dist: number): number | null {
    let x: number;
    let z: number;
    if (ped.fleeing) {
      // glance back over the shoulder now and then
      if (!ped.danger || Math.sin(this.elapsedSec * 2.1 + ped.id * 1.3) < 0.55) return null;
      x = ped.danger.x;
      z = ped.danger.z;
    } else if (ped.hostile || ped.social?.kind === 'cower' || ped.social?.gesture === 'phoneLook') return null;
    else if (ped.reactAt || (dist < 5.5 && !ped.social?.partnerId && (dist < 3 || (ped.id * 7 + Math.floor(this.elapsedSec / 3)) % 3 === 0))) {
      x = this.player.x;
      z = this.player.z;
    } else return null;
    let a = Math.atan2(x - ped.x, z - ped.z) - ped.heading;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    return Math.abs(a) > 2 && !ped.fleeing ? null : a;
  }

  /** Lying where they fell, limbs loose; or getting back up through a crouch. */
  private poseFallen(ped: PedActor, down: boolean, dt: number) {
    const g = ped.rig.group;
    const rig = ped.rig;
    const face = ped.fellForward ? 1 : -1;
    g.rotation.order = 'YXZ'; // tip over the way they are facing, not along the map
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, down ? (face * Math.PI) / 2 : 0, down ? 9 : 7, dt);
    g.rotation.y = ped.heading;
    // a body lies on its back or front, not on the line its feet stood on
    const flat = Math.abs(Math.sin(g.rotation.x));
    const thick = ped.fellForward ? 0.12 : 0.11;
    g.position.set(ped.x, this.activeGroundY(ped.x, ped.z) + this.standOnPaving(ped, ped.x, ped.z) + flat * thick, ped.z);
    const m = motionOf(rig);
    const r = mulberry32(ped.id * 31 + 5);
    const k = down ? 7 : 6;
    const d = (o: THREE.Object3D, x: number, z: number) => {
      o.rotation.x = THREE.MathUtils.damp(o.rotation.x, x, k, dt);
      o.rotation.z = THREE.MathUtils.damp(o.rotation.z, z, k, dt);
    };
    m.legs = 0;
    m.speed = 0;
    ped.move = 0;
    rig.footPitch = null;
    if (down) {
      const bend = 0.15 + r() * 0.7;
      const other = r() * 0.25;
      // on the back a knee can stand up; on the front it slides out sideways
      d(rig.leftLeg, face < 0 ? -bend * 0.7 : -0.05, -0.1 - (face > 0 ? bend * 0.5 : 0.05));
      d(rig.leftShin, bend * (face < 0 ? 1.3 : 0.9), 0);
      d(rig.rightLeg, face < 0 ? -other * 0.4 : 0.02, 0.08 + r() * 0.2);
      d(rig.rightShin, other, 0);
      // arms drop to the ground beside them
      const lay = face < 0 ? 0.1 : -0.06;
      d(rig.leftArm, lay, -0.45 - r() * 1.1);
      d(rig.rightArm, lay, 0.35 + r() * 1.2);
      d(rig.leftForearm, face < 0 ? -0.12 - r() * 0.2 : -0.03, 0);
      d(rig.rightForearm, face < 0 ? -0.1 - r() * 0.2 : -0.03, 0);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, (r() - 0.5) * 0.35, k, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0, k, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, (r() - 0.5) * 1.6, k, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, 0, k, dt);
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.92, k, dt);
    } else {
      // up on one knee, hands pushing off
      d(rig.leftLeg, -1.5, 0);
      d(rig.leftShin, 1.7, 0);
      d(rig.rightLeg, -0.35, 0);
      d(rig.rightShin, 1.6, 0);
      d(rig.leftArm, -0.6, 0);
      d(rig.rightArm, -0.9, 0);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.55, k, dt);
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.52, k, dt);
    }
  }

  private buildProjectiles() {
    this.phoneMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.072, 0.15, 0.009),
      new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.25, metalness: 0.5, emissive: 0x3b5470, emissiveIntensity: 0.25 }),
      24,
    );
    this.phoneMesh.frustumCulled = false;
    this.phoneMesh.count = 0;
    this.scene.add(this.phoneMesh);
    const maxProj = 96;
    for (let i = 0; i < maxProj; i++) {
      this.projectilePool.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 0,
        life: 0,
      });
    }
    const geo = new THREE.BoxGeometry(0.11, 0.11, 1.05);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.projectileInstanced = new THREE.InstancedMesh(geo, mat, maxProj);
    this.projectileInstanced.frustumCulled = false;
    this.scene.add(this.projectileInstanced);
  }

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    life: number,
  ) {
    const slot = this.projectilePool[this.projectileCursor];
    this.projectileCursor = (this.projectileCursor + 1) % this.projectilePool.length;
    slot.active = true;
    slot.fromPlayer = fromPlayer;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.damage = damage;
    slot.life = life;
  }

  /** One puff, drop or spark. What it is made of is read from its colour. */
  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size = 0.5, life = 0.7) {
    const fx = this.fx;
    switch (color) {
      case 0xe0f2fe:
      case 0x38bdf8:
      case 0xbae6fd:
        fx.emit('spray', x, y, z, vx, vy, vz, { size: size * 0.28, grow: size * 0.5, life: life * 1.5, color: 0xeaf4fa, alpha: 0.7 });
        if (Math.random() < 0.4) fx.emit('steam', x, y + 0.1, z, vx * 0.5, vy * 0.35, vz * 0.5, { size: size * 0.7, grow: size * 1.6, life: life * 1.7, color: 0xf2f8fb, alpha: 0.28, heat: 0.05 });
        return;
      case 0xfbbf24:
      case 0xfef08a:
      case 0xfde047:
        if (size < 0.9) {
          if (life < 0.2) fx.emit('fire', x, y, z, vx, vy, vz, { size: 0.16, grow: 2.2, life: 0.09, alpha: 1 });
          for (let i = 0; i < 4; i++) fx.emit('spark', x, y, z, vx + (Math.random() - 0.5) * 5, vy + Math.random() * 2.5, vz + (Math.random() - 0.5) * 5, { size: 0.028, grow: 0, life: 0.25 + Math.random() * 0.35, color: 0xffc860, alpha: 1 });
          return;
        }
        break;
      case 0xef4444:
      case 0x991b1b:
        for (let i = 0; i < 5; i++) fx.emit('blood', x, y, z, vx + (Math.random() - 0.5) * 2, vy + Math.random(), vz + (Math.random() - 0.5) * 2, { size: 0.045 + Math.random() * 0.05, grow: 0.12, life: 0.5 + Math.random() * 0.3, color: 0x6d0a0a, alpha: 0.85 });
        return;
      case 0xff5533:
        fx.emit('fire', x, y, z, vx, vy, vz, { size: 0.16, grow: 2.2, life: 0.09, alpha: 1 });
        return;
      case 0x22d3ee:
        fx.emit('spark', x, y, z, vx, vy, vz, { size: 0.12, grow: 0, life, color: 0x4be8ff, alpha: 0.9 });
        return;
      case 0x94a3b8:
        fx.emit('dust', x, y, z, vx, vy, vz, { size: 0.14, grow: 0.55, life: 0.9, color: 0xa89a84, alpha: 0.22 });
        return;
    }
    fx.emit('fire', x, y, z, vx, vy, vz, { size: size * 0.6, grow: size * 2, life: life * 1.2 });
  }

  /** What your shoes land on here. */
  /** Tarmac and paving are laid a few centimetres above the ground; without this, shoes sink into the road. */
  private pavingLift = new WeakMap<object, { x: number; z: number; to: number; y: number }>();
  private standOnPaving(who: object, x: number, z: number): number {
    if (this.realm !== 'earth') return 0;
    let l = this.pavingLift.get(who);
    if (!l) this.pavingLift.set(who, (l = { x: Infinity, z: 0, to: 0, y: -1 }));
    if (Math.abs(l.x - x) + Math.abs(l.z - z) > 0.25) {
      if (Math.abs(l.x - x) + Math.abs(l.z - z) > 5) l.y = -1;
      l.x = x;
      l.z = z;
      const edge = distanceToNearestRoadEdge(x, z);
      l.to = edge <= 0 ? 0.095 : edge < 2.4 ? 0.03 : 0;
    }
    l.y = l.y < 0 ? l.to : l.y + (l.to - l.y) * 0.25;
    return l.y;
  }

  private stepGroundAt(x: number, z: number): StepGround {
    if (this.activeInterior || this.realm === 'iss') return 'wood';
    if (this.realm === 'moon') return 'sand';
    if (distanceToNearestRoadEdge(x, z) < 4.5) return 'road'; // the pavement too
    const { lat, lon } = worldToGeo(x, z);
    const b = biomeAt(lat, lon);
    return b === 'desert' || b === 'redDesert' || b === 'ice' || b === 'tundra' ? 'sand' : 'grass';
  }

  /** Put the player's ears where they are standing, facing the way the camera looks. */
  private listenTimer = 0;
  private birdTimer = 0;

  /** What there is to hear here: street or countryside, time, weather, sea, and the animals close by. */
  private listenAround(dt: number, car: VehicleState | null) {
    const s = this.audio.around;
    const onEarth = this.realm === 'earth';
    s.airless = !onEarth;
    s.indoors = Boolean(this.activeInterior);
    s.inCar = Boolean(car && !car.spec.isMotorcycle && !car.spec.isWatercraft);
    s.rush = car ? Math.min(1, Math.abs(car.speed) / car.spec.maxSpeed) : 0;
    this.listenTimer -= dt;
    if (!onEarth || this.listenTimer > 0) return;
    this.listenTimer = 0.5;
    const { x, y, z } = this.player;
    s.city = THREE.MathUtils.clamp(1.15 - this.ambientCityDist / 900, 0, 1);
    s.night = this.timeOfDay === 'night';
    s.dawn = this.timeOfDay === 'dawn';
    s.rain = this.weather === 'storm' ? 1 : this.weather === 'rain' ? 0.6 : 0;
    const g = worldToGeo(x, z);
    s.biome = biomeAt(g.lat, g.lon);
    s.height = Math.max(0, (car ? car.y : y) - Math.max(0, this.activeGroundY(x, z)));
    let wet = 0;
    let bank = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 45 : 110;
      if (continentFactorAt(x + Math.sin(a) * r, z + Math.cos(a) * r) < 0.45) wet += i % 2 ? 0.2 : 0.1;
      if (i % 2) bank = Math.min(bank, riverFactorAt(x + Math.sin(a) * 25, z + Math.cos(a) * 25));
    }
    s.shore = Math.min(1, wet);
    s.river = 1 - Math.min(bank, riverFactorAt(x, z));
    const life = this.countryside?.wildlife;
    this.audio.callers = life && !s.indoors ? life.near(x, z, 65).filter((a) => canCall(a.species)) : [];
    this.birdTimer -= 0.5;
    if (life && this.birdTimer <= 0) {
      this.birdTimer = 2 + Math.random() * 5;
      const f = life.flocksNear(x, z, 130);
      if (f.length) this.audio.playBird(f[0].kind, f[Math.floor(Math.random() * f.length)]);
    }
  }

  private songBanner = '';
  private musicTimer = 0;
  private chaseUntil = 0;
  private strollSec = 0;

  /** The right music for this moment. Runs in menus too. */
  private scoreTheMoment(dt: number) {
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.2;
    const behind = this.phase !== 'playing' && this.phase !== 'title';
    this.audio.updateMusic(this.musicMood(), this.phase === 'playing' && Boolean(this.missionDialogue), behind || this.mapOpen);
  }

  private musicMood(): MusicMood {
    if (this.phase === 'title') return 'theme';
    if (this.phase === 'gameover') return 'none';
    if (this.spaceTrip || this.realm !== 'earth') return 'space';
    if (this.airTrip) return 'sky';
    if (this.player.wantedLevel >= 2) this.chaseUntil = this.elapsedSec + 6;
    if (this.elapsedSec < this.chaseUntil && this.player.wantedLevel > 0) return 'chase';
    const step = this.currentStep();
    if (step && FIGHTS.has(step.kind) && !this.activeInterior) {
      const t = this.currentStepTarget();
      if (t && Math.hypot(t.x - this.player.x, t.z - this.player.z) < 260) return 'battle';
    }
    const car = this.player.drivenVehicleId ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) : null;
    if (car?.spec.isAircraft) return this.audio.around.height > 25 ? 'sky' : 'none';
    if (car) return this.audio.radioOn ? 'radio' : 'none';
    // out in the country on foot: a piece of music now and then, and nature the rest of the time
    if (this.audio.around.city > 0.1 || this.activeInterior) {
      this.strollSec = 0;
      return 'none';
    }
    this.strollSec += 0.2;
    const t = this.strollSec % 330;
    return t > 20 && t < 168 ? 'wild' : 'none';
  }

  private readonly handleHidden = () => this.audio.setHidden(document.hidden);
  /** The first touch or key press anywhere is what lets a browser play the menu music. */
  private readonly wakeAudio = () => {
    this.audio.unlock();
    window.removeEventListener('pointerup', this.wakeAudio);
    window.removeEventListener('keydown', this.wakeAudio);
  };

  private placeEar() {
    const ear = this.audio.ear;
    ear.x = this.player.x;
    ear.y = this.player.y;
    ear.z = this.player.z;
    const v = this.player.drivenVehicleId ? this.vehicles.find((q) => q.id === this.player.drivenVehicleId) : null;
    ear.yaw = v ? v.heading + this.camState.driveYawOffset : this.camState.yaw;
    this.audio.indoors = Boolean(this.activeInterior);
    this.audio.airless = this.realm === 'moon' && !this.activeInterior;
  }

  private sirenTimer = 0;
  private sirens: SirenSource[] = [];
  private sirenCars: VehicleState[] = [];
  private hereCountry = '';
  /** Police cars after you with the siren on, nearest first, and your own if you are driving one. */
  private sirensNearby(dt: number, car: VehicleState | null): SirenSource[] {
    this.sirenTimer -= dt;
    const { x, z } = this.player;
    if (this.sirenTimer <= 0) {
      this.sirenTimer = 0.4;
      this.audio.sirenStyle = sirenStyleOf(this.hereCountry);
      const d = (v: { x: number; z: number }) => Math.hypot(v.x - x, v.z - z);
      const cars = this.vehicles
        .filter((v) => v.isPoliceChaser && !v.destroyed && !v.driverEliminated && !v.isPlayerDriven && d(v) < 420)
        .sort((a, b) => d(a) - d(b))
        .slice(0, 2);
      this.sirenCars = cars;
      const chasing: SirenSource[] = cars.map((v) => ({ id: v.id, x: v.x, y: v.y, z: v.z }));
      // wanted with no car in sight yet: one on its way, a few streets off
      if (!chasing.length && this.player.wantedLevel > 0) chasing.push({ id: 'on-its-way', x: x + Math.sin(this.elapsedSec * 0.05) * 240, z: z + Math.cos(this.elapsedSec * 0.05) * 240 });
      this.sirens = car?.spec.isPolice && this.playerSirenOn ? [{ id: `own-${car.id}`, x, z, own: true }, ...chasing] : chasing;
    }
    // the list is looked over now and then, but each car is followed every frame
    for (const s of this.sirens) {
      if (s.own) Object.assign(s, { x, z });
      const v = this.sirenCars.find((q) => q.id === s.id);
      if (v) Object.assign(s, { x: v.x, y: v.y, z: v.z });
    }
    return this.sirens;
  }

  private hearTimer = 0;
  private heard: VehicleState[] = [];
  /** The nearest engines running around you, nearest first. */
  private enginesNearby(dt: number): NearbyEngine[] {
    this.hearTimer -= dt;
    if (this.hearTimer <= 0) {
      this.hearTimer = 0.2;
      const { x, y, z } = this.player;
      const d = (v: VehicleState) => Math.hypot(v.x - x, v.y - y, v.z - z);
      this.heard = this.vehicles
        .filter((v) => !v.isPlayerDriven && !v.driverEliminated && (v.isNpcTraffic || Math.abs(v.speed) > 0.8) && Math.abs(v.x - x) < 70 && Math.abs(v.z - z) < 70)
        .sort((a, b) => d(a) - d(b))
        .slice(0, 3);
    }
    return this.heard.map((v) => ({ id: v.id, kind: ENGINE_OF[v.spec.kind] ?? 'four', x: v.x, z: v.z, speed: Math.min(1, Math.abs(v.speed) / v.spec.maxSpeed) }));
  }

  /** Colour of the dust a wheel throws up here; null on paved ground. */
  private dustColorAt(x: number, z: number): number | null {
    if (this.realm === 'moon') return 0x9a9a98;
    if (this.realm !== 'earth' || distanceToNearestRoadEdge(x, z) < 0.8 || this.activeInWater(x, z)) return null;
    const { lat, lon } = worldToGeo(x, z);
    const b = biomeAt(lat, lon);
    return b === 'desert' ? 0xd8bd8c : b === 'redDesert' ? 0xb8683c : b === 'savanna' || b === 'steppe' ? 0xb99a6a : b === 'ice' || b === 'tundra' ? 0xe8edf2 : 0x8a7a62;
  }

  /** Exhaust, tyre smoke, dust, wash and the smoke of damaged engines. */
  private emitVehicleFx(v: VehicleState, dt: number, near: number) {
    const fx = this.fx;
    const sin = Math.sin(v.heading);
    const cos = Math.cos(v.heading);
    const sp = Math.abs(v.speed);
    const hl = v.spec.length * 0.48;
    const hw = v.spec.width * 0.4;
    const chance = (rate: number) => Math.random() < rate * dt * near;
    const moon = this.realm === 'moon';
    if (v.destroyed) {
      if (chance(14)) fx.emit('fire', v.x + (Math.random() - 0.5) * 1.6, v.y + 0.7, v.z + (Math.random() - 0.5) * 1.6, 0, 1.6, 0, { size: 0.45, grow: 0.9, life: 0.9 });
      if (chance(13)) fx.emit('smoke', v.x + (Math.random() - 0.5), v.y + 1.5, v.z + (Math.random() - 0.5), 0, 2.6, 0, { size: 0.7, grow: 1.3, life: 6.5, color: 0x1d1a18, alpha: 0.8, heat: 0.9 });
      return;
    }
    const ex = v.x - sin * hl;
    const ez = v.z - cos * hl;
    if (v.health < 60 && chance(v.health < 25 ? 18 : 9)) {
      const bad = v.health < 25;
      fx.emit('smoke', v.x + sin * hl * 0.75, v.y + 1, v.z + cos * hl * 0.75, sin * v.speed * 0.4, 1.4, cos * v.speed * 0.4, { size: 0.3, grow: 0.9, life: bad ? 4 : 2.6, color: bad ? 0x1c1a19 : 0xb9bcc0, alpha: bad ? 0.75 : 0.4, heat: 0.7 });
      if (bad && Math.random() < 0.6) fx.emit('fire', v.x + sin * hl * 0.7, v.y + 0.9, v.z + cos * hl * 0.7, sin * v.speed * 0.6, 1, cos * v.speed * 0.6, { size: 0.25, grow: 0.6, life: 0.5 });
    }
    if (v.spec.isWatercraft) {
      const plane = Math.min(1, sp / 14);
      if (sp > 1.5) {
        // stern wash, and a sheet of spray off each bow
        if (chance(26 * plane + 5)) fx.emit('steam', ex + (Math.random() - 0.5) * hw, SEA_LEVEL + 0.12, ez + (Math.random() - 0.5) * hw, 0, 0.5, 0, { size: 0.5, grow: 1.1, life: 2.4, color: 0xf0f7fa, alpha: 0.5 * plane, heat: 0 });
        for (const side of [-1, 1]) {
          if (!chance(30 * plane)) continue;
          fx.emit('spray', v.x + sin * hl * 0.5 + cos * hw * side, SEA_LEVEL + 0.25, v.z + cos * hl * 0.5 - sin * hw * side, sin * v.speed * 0.5 + cos * side * (2 + 3 * plane), 1.4 + 2.4 * plane * Math.random(), cos * v.speed * 0.5 - sin * side * (2 + 3 * plane), { size: 0.1, grow: 0.7, life: 0.9, color: 0xf0f7fb, alpha: 0.6 });
        }
      }
      return;
    }
    if (v.spec.isAircraft) {
      const ground = this.activeGroundY(v.x, v.z);
      if (v.spec.spacecraftRole !== 'ufo' && !moon) {
        // vapour trails off the wing tips in tight turns, contrails high up
        const pull = Math.abs(v.rollAngle) > 0.5 && sp > 30;
        const high = v.y > 230 && v.spec.kind === 'jetliner';
        if ((pull || high) && chance(36)) {
          const w = v.spec.width * (high ? 0.22 : 0.47);
          for (const side of [-1, 1]) fx.emit('steam', v.x + cos * w * side - sin * 2, v.y + 1.2, v.z - sin * w * side - cos * 2, 0, 0, 0, { size: high ? 0.4 : 0.12, grow: high ? 0.7 : 0.3, life: high ? 5 : 1.1, alpha: high ? 0.5 : 0.35, heat: 0 });
        }
        if (this.weather !== 'clear' && v.y < ground + 1 && sp > 12 && chance(20)) fx.emit('steam', ex, ground + 0.3, ez, sin * -3, 1, cos * -3, { size: 0.6, grow: 1.6, life: 1.4, alpha: 0.3, heat: 0 });
      }
      return;
    }
    if (v.airborne || v.spec.spacecraftRole === 'rocket') return;
    const dust = sp > 3 || v.drifting ? this.dustColorAt(v.x, v.z) : null;
    if (dust !== null) {
      if (chance(Math.min(34, sp * 1.7))) {
        const side = Math.random() < 0.5 ? -1 : 1;
        fx.emit('dust', ex + cos * hw * side, v.y + 0.15, ez - sin * hw * side, sin * v.speed * 0.25, moon ? 1.4 + Math.random() * 2 : 0.7, cos * v.speed * 0.25, { size: moon ? 0.14 : 0.35, grow: moon ? 0.2 : 1.5, life: moon ? 2.4 : 2.6, color: dust, alpha: 0.42 });
      }
    } else if (v.drifting && chance(38)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const wet = this.wetRoadFactor > 0.4;
      fx.emit(wet ? 'steam' : 'smoke', v.x - sin * hl * 0.65 + cos * hw * side, v.y + 0.12, v.z - cos * hl * 0.65 - sin * hw * side, sin * v.speed * 0.2, 0.4, cos * v.speed * 0.2, { size: 0.3, grow: 1.5, life: 2.6, color: 0xe4e6e8, alpha: 0.45, heat: 0.16 });
    }
    if (this.wetRoadFactor > 0.4 && dust === null && sp > 7 && chance(sp)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      fx.emit('steam', ex + cos * hw * side, v.y + 0.25, ez - sin * hw * side, sin * v.speed * 0.45, 0.9, cos * v.speed * 0.45, { size: 0.25, grow: 1.6, life: 0.9, color: 0xdbe4ea, alpha: 0.24, heat: 0 });
    }
    // exhaust: a faint warm haze, visible when pulling away
    if (!moon && (v.isPlayerDriven || (v.hasDriver && !v.driverEliminated)) && chance(v.isPlayerDriven && sp < 14 ? 7 : 2.2)) {
      fx.emit('smoke', ex + cos * hw * 0.6, v.y + 0.32, ez - sin * hw * 0.6, sin * (v.speed - 1.4), 0.15, cos * (v.speed - 1.4), { size: 0.1, grow: 0.55, life: 1.1, color: v.spec.kind === 'trotro' ? 0x54504c : 0xb8bcc0, alpha: v.spec.kind === 'trotro' ? 0.4 : 0.16, heat: 0.2 });
    }
  }

  /** Launch or landing plume: flame, then a wall of steam and dust rolling out from the pad. */
  private emitRocketPlume(v: VehicleState, padY: number, dt: number) {
    const fx = this.fx;
    const moon = this.realm === 'moon';
    const agl = v.y - padY;
    const n = Math.min(6, Math.ceil(dt * 90));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const r = Math.random() * 0.9;
      fx.emit('fire', v.x + Math.cos(a) * r, v.y - 0.5, v.z + Math.sin(a) * r, Math.cos(a) * 1.5, -30 - Math.random() * 14, Math.sin(a) * 1.5, { size: 0.9, grow: 3, life: 0.35, alpha: 0.9 });
      if (!moon) fx.emit('smoke', v.x + Math.cos(a) * r, v.y - 9, v.z + Math.sin(a) * r, Math.cos(a) * 4, -14, Math.sin(a) * 4, { size: 1.8, grow: 3.6, life: 5 + Math.random() * 3, color: 0xe9ebee, alpha: 0.7, heat: 0.25 });
      if (agl < 60) {
        const k = 1 - agl / 60;
        const s = (moon ? 26 : 19) * (0.5 + Math.random() * 0.6) * k;
        fx.emit(moon ? 'dust' : 'steam', v.x + Math.cos(a) * 3, padY + 0.7, v.z + Math.sin(a) * 3, Math.cos(a) * s, moon ? 0.6 + Math.random() * 3 : 1.5, Math.sin(a) * s, { size: moon ? 0.3 : 1.7, grow: moon ? 0.3 : 4.4, life: moon ? 3 : 4.5 + Math.random() * 3, color: moon ? 0xa7a6a3 : 0xf3f1ec, alpha: 0.75 * k, heat: 0.45 });
      }
    }
  }

  /** Archimedes with a hull: bow, stern and beam each ride the water where they are; speed lifts the bow. */
  private floatOnWater(v: VehicleState, steer: number, dt: number) {
    const hl = v.spec.length * 0.42;
    const hw = v.spec.width * 0.45;
    const s = Math.sin(v.heading);
    const c = Math.cos(v.heading);
    const w = this.water;
    const bow = w.heightAt(v.x + s * hl, v.z + c * hl);
    const stern = w.heightAt(v.x - s * hl, v.z - c * hl);
    const a = w.heightAt(v.x + c * hw, v.z - s * hw);
    const b = w.heightAt(v.x - c * hw, v.z + s * hw);
    const heavy = v.spec.mass > 3000 ? 0.55 : 1;
    const speed = Math.min(1, Math.abs(v.speed) / 18);
    const target = (bow + stern + a + b) / 4 + speed * 0.12 * heavy;
    v.vy += ((target - v.y) * 26 * heavy - v.vy * 5) * dt;
    // leaving a crest at speed, only gravity brings it back down
    if (v.y > target + 0.25) v.vy = Math.max(v.vy - GRAVITY * dt, -9);
    v.y = THREE.MathUtils.clamp(v.y + v.vy * dt, target - 0.7, target + 2.5);
    const hump = Math.min(1, Math.abs(v.speed) / 7) * (1 - speed * 0.55) * 0.13;
    v.pitchAngle = THREE.MathUtils.damp(v.pitchAngle, Math.atan2(stern - bow, hl * 2) * heavy - hump * Math.sign(v.speed || 1), 5, dt);
    v.rollAngle = THREE.MathUtils.damp(v.rollAngle, Math.atan2(a - b, hw * 2) * heavy - steer * speed * 0.3 * heavy, 4, dt);
  }

  private spawnCombatDrop(x: number, z: number, kind: 'medkit' | 'armor' | 'ammo') {
    if (this.drops.length >= 16) {
      const oldest = this.drops.shift();
      if (oldest) {
        this.worldGroup.remove(oldest.mesh);
        this.issGroup.remove(oldest.mesh);
        this.moonGroup.remove(oldest.mesh);
      }
    }
    const y = this.activeGroundY(x, z) + 0.45;
    const mesh = createPickupDropMesh(kind);
    mesh.position.set(x, y, z);
    const parentGroup = this.realm === 'moon' ? this.moonGroup : this.realm === 'iss' ? this.issGroup : this.worldGroup;
    parentGroup.add(mesh);
    this.drops.push({ id: this.nextDropId++, kind, x, y, z, life: 32, mesh });
  }

  public setPhase(next: GamePhase) {
    if (this.phase === next) return;
    const prevPhase = this.phase;
    this.phase = next;
    this.handleBlur();
    if (next === 'playing') {
      this.audio.unlock();
      if (prevPhase === 'title') {
        this.camState.yaw = this.player.heading;
        this.camState.driveYawOffset = 0;
        this.snapCameraBehindPlayer();
      }
    }
    this.onPhaseChange(next);
    this.emitHud();
  }

  public cycleTimeOfDay(target?: TimeOfDay) {
    // Manual time selection disabled: autonomous continuous time & weather active
  }

  private applyTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    const p = TIME_PRESETS[tod];
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value = p.turbidity;
    uniforms['rayleigh'].value = p.rayleigh;
    uniforms['mieCoefficient'].value = 0.005;
    uniforms['mieDirectionalG'].value = 0.82;

    const phi = THREE.MathUtils.degToRad(90 - p.elevation);
    const theta = THREE.MathUtils.degToRad(p.azimuth);
    _sunDir.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(_sunDir);

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.updateShadowFrustumCenter();

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    // sky fill stays well under the sun, or it washes every shadow out
    this.scene.environmentIntensity = this.activeInterior ? 1 : tod === 'night' ? 0.4 : 0.5;

    this.scene.background = new THREE.Color(p.fogColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(p.fogColor);
      const qMul = this.graphicsQuality === 'fast' ? 1.4 : this.graphicsQuality === 'high' ? 0.72 : 1.0;
      this.scene.fog.density = p.fogDensity * qMul;
    }
    this.renderer.toneMappingExposure = p.exposure;

    for (const v of this.vehicles) {
      v.headlightsOn = p.nightLights;
    }
    this.countryside?.setNightGlow(p.nightLights ? 1.1 : 0);
    mergedLamps.value = p.nightLights ? 2.6 : 0.25;
  }

  private farBuilds = 0;
  /** Draw a vehicle further off as one piece (same shape, same finish), and take it apart again up close. */
  private showMerged(v: VehicleState, rig: VehicleRig, far: boolean) {
    if (!far) {
      if (!rig.far?.visible) return;
      rig.far.visible = false;
      for (const o of rig.nearParts!) o.visible = true;
      return;
    }
    if (rig.far?.visible) return;
    if (!rig.far) {
      if (this.farBuilds >= 1) return; // at most one baked per frame
      this.farBuilds++;
      this.bakeFar(v, rig);
    }
    rig.far!.visible = true;
    for (const o of rig.nearParts!) o.visible = false;
  }

  /** The vehicle in one piece, for showing further off. */
  private bakeFar(v: VehicleState, rig: VehicleRig) {
    if (rig.far) return;
    {
      const keep = new Set<THREE.Object3D | undefined>([rig.targetMarker, rig.lockMarker, rig.headlightBeam]);
      const parts = rig.group.children.filter((o) => !keep.has(o) && o.visible && !((o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined)?.isMeshBasicMaterial);
      const { name, kind, bodyColor, accentColor, length, width, height } = v.spec;
      rig.far = mergedVehicle([kind, name, bodyColor, accentColor, length, width, height].join('|'), rig.group, (o) => o === rig.driverHead || keep.has(o));
      rig.nearParts = parts;
      rig.far.visible = false;
      rig.group.add(rig.far);
    }
  }

  private updateShadowFrustumCenter() {
    if (!this.sunLight.castShadow) return;
    const res = this.sunLight.shadow.mapSize.width || 1024;
    const texelSize = (88 * 2) / res;
    const snapX = Math.round(this.player.x / texelSize) * texelSize;
    const snapZ = Math.round(this.player.z / texelSize) * texelSize;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();
    if (this.realm === 'iss') {
      this.sunLight.position.set(snapX + _issSun.x * 130, _issSun.y * 130, snapZ + _issSun.z * 130);
      return;
    }
    this.sunLight.position.set(
      snapX + _sunDir.x * 130,
      Math.max(18, _sunDir.y * 130),
      snapZ + _sunDir.z * 130,
    );
  }

  /** Floating: you push off, keep your momentum, and stop yourself on the handrails (or with the jet pack outside). */
  private stepZeroG(dt: number) {
    const held = (...k: string[]) => k.some((q) => this.keysHeld.has(q));
    const f = THREE.MathUtils.clamp((held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0) + this.touchInput.moveY + this.mergedGamepad.leftY, -1, 1);
    const s = THREE.MathUtils.clamp((held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0) + this.touchInput.moveX + this.mergedGamepad.leftX, -1, 1);
    const up = held('Space') || this.touchInput.jump || this.mergedGamepad.buttons.a ? 1 : 0;
    const fast = held('ShiftLeft', 'ShiftRight') || this.touchInput.sprint || this.mergedGamepad.buttons.l3;
    const p = this.player;
    const top = this.eva ? (fast ? 7 : 3.4) : fast ? 3.6 : 1.9;
    const push = Math.min(1, Math.hypot(f, s));
    if (push > 0.05) {
      const a = computeCameraRelativeMoveAngle(this.camState.yaw, f, s);
      const k = this.eva ? 1.3 : 3.2;
      this.drift.x = THREE.MathUtils.damp(this.drift.x, Math.sin(a) * top * push, k, dt);
      this.drift.z = THREE.MathUtils.damp(this.drift.z, Math.cos(a) * top * push, k, dt);
      p.heading = dampAngle(p.heading, a, 5, dt);
    } else {
      const k = this.eva ? 0.25 : 0.9;
      this.drift.x = THREE.MathUtils.damp(this.drift.x, 0, k, dt);
      this.drift.z = THREE.MathUtils.damp(this.drift.z, 0, k, dt);
    }
    // looking down or up steers the way you fly; jump rises
    const dive = -this.camState.pitchOffset * Math.max(0, f) * top * 0.9 - (held('KeyZ') ? top * 0.8 : 0);
    this.drift.y = THREE.MathUtils.damp(this.drift.y, up * top * 0.8 + dive, this.eva ? 1.5 : 3, dt);
    const nx = p.x + this.drift.x * dt;
    const nz = p.z + this.drift.z * dt;
    if (this.eva) {
      const q = { x: nx, y: p.y + ISS_AXIS * 0.7 + this.drift.y * dt, z: nz };
      if (pushOutOfIss(q)) this.drift.multiplyScalar(1 - Math.min(1, 2 * dt));
      p.x = THREE.MathUtils.clamp(q.x, -75, 75);
      p.y = THREE.MathUtils.clamp(q.y, -32, 34) - ISS_AXIS * 0.7;
      p.z = THREE.MathUtils.clamp(q.z, -75, 45);
      if ((push > 0.05 || up) && Math.random() < dt * 14) {
        const c = Math.cos(p.heading);
        const n = Math.sin(p.heading);
        for (const w of [-0.2, 0.2]) this.fx.emit('steam', p.x - n * 0.32 + c * w, p.y + 1.35, p.z - c * 0.32 - n * w, -n * 2.4, 0, -c * 2.4, { size: 0.05, grow: 0.5, life: 0.35, alpha: 0.5 });
      }
    } else {
      const q = clampToIss(nx, nz);
      if (Math.abs(q.x - nx) > 1e-4) this.drift.x *= -0.15;
      if (Math.abs(q.z - nz) > 1e-4) this.drift.z *= -0.15;
      p.x = q.x;
      p.z = q.z;
      const y = p.y + this.drift.y * dt;
      // hatchways are lower than the modules
      const hatch = !insideIss(p.x, p.z, 0.7);
      p.y = THREE.MathUtils.damp(THREE.MathUtils.clamp(y, 0, 0.72), hatch ? THREE.MathUtils.clamp(y, 0.12, 0.42) : THREE.MathUtils.clamp(y, 0, 0.72), 5, dt);
    }
    p.speed = Math.hypot(this.drift.x, this.drift.z);
    p.walkCycle += dt * (0.8 + p.speed * 0.6);
    p.vy = 0;
    p.grounded = true;
    p.stamina = Math.min(100, p.stamina + dt * 19);
  }

  private atIssAirlock(): boolean {
    if (this.realm !== 'iss') return false;
    return this.eva ? Math.hypot(this.player.x + 9.8, this.player.y - 0.4, this.player.z + 10.5) < 3.2 : this.player.x < -5.4 && Math.abs(this.player.z + 10.5) < 1.5;
  }

  /** Through Quest's crew lock, out into open space or back into the cabin. */
  private toggleSpacewalk() {
    this.eva = !this.eva;
    const p = this.player;
    p.z = -10.5;
    p.x = this.eva ? -10.2 : -6.4;
    p.y = this.eva ? 0.4 : 0.35;
    p.heading = this.eva ? -Math.PI / 2 : Math.PI / 2;
    this.drift.set(this.eva ? -0.7 : 0.5, 0, 0);
    this.camState.yaw = p.heading;
    this.camState.pitchOffset = 0;
    this.snapCameraBehindPlayer();
    this.stuntBanner = this.eva ? 'SPACEWALK · LOOK UP OR DOWN TO STEER' : 'BACK INSIDE THE STATION';
    this.stuntBannerTimer = 3;
    this.emitHud();
  }

  /** Suit up for a spacewalk (and back out of it). */
  private syncEvaSuit() {
    const on = this.realm === 'iss' && this.eva;
    if (on && !this.evaSuit) this.evaSuit = buildEvaSuit();
    if (!this.evaSuit) return;
    const { helmet, pack } = this.evaSuit;
    if (on && helmet.parent !== this.playerRig.headGroup) {
      this.playerRig.headGroup.add(helmet);
      this.playerRig.torso.add(pack);
      helmet.position.set(0, 0.14, 0.01);
      pack.position.set(0, 0.3, -0.24);
      const base = CHARACTER_PROFILES[this.characterId];
      this.playerRig.applyProfile({ ...base, skinColor: 0xe6e6e2, shirtColor: 0xf1f1ee, pantsColor: 0xf1f1ee, accentColor: 0xd0392b });
    } else if (!on && helmet.parent) {
      helmet.removeFromParent();
      pack.removeFromParent();
      this.playerRig.applyProfile(CHARACTER_PROFILES[this.characterId]);
    }
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['chase-far', 'chase-close', 'hood', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.emitHud();
  }

  public setCameraFov(fov: number) {
    this.cameraFov = THREE.MathUtils.clamp(Math.round(fov), 52, 80);
    this.savePrefs();
    this.emitHud();
  }

  public setCameraSensitivity(sens: number) {
    this.cameraSensitivity = THREE.MathUtils.clamp(sens, 0.4, 2.0);
    this.savePrefs();
    this.emitHud();
  }

  public setSteerSensitivity(sens: number) {
    this.steerSensitivity = THREE.MathUtils.clamp(sens, 0.5, 2.0);
    this.savePrefs();
    this.emitHud();
  }

  public setUiSounds(on: boolean) {
    this.audio.uiOn = on;
    this.savePrefs();
    this.emitHud();
  }

  public playUi(kind: UiSound) {
    this.audio.playUi(kind);
  }

  /** Choices from Settings that should still be there next time. */
  private savePrefs() {
    try {
      localStorage.setItem(
        'ow.prefs',
        JSON.stringify({
          look: this.cameraSensitivity,
          steer: this.steerSensitivity,
          fov: this.cameraFov,
          volume: this.audio.masterVolume,
          muted: this.audio.muted,
          ui: this.audio.uiOn,
        }),
      );
    } catch {
      // private browsing: they last until the page closes
    }
  }

  private loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem('ow.prefs') ?? '{}');
      const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? THREE.MathUtils.clamp(v, lo, hi) : or);
      this.cameraSensitivity = num(p.look, 0.4, 2, 1);
      this.steerSensitivity = num(p.steer, 0.5, 2, 1);
      this.cameraFov = num(p.fov, 52, 80, this.cameraFov);
      this.audio.setVolume(num(p.volume, 0, 1, this.audio.masterVolume));
      if (p.muted === true) this.audio.setMuted(true);
      if (p.ui === false) this.audio.uiOn = false;
    } catch {
      // nothing saved, or not readable: the usual settings
    }
  }

  public setMusicVolume(vol: number) {
    this.audio.setMusicVolume(vol);
    this.emitHud();
  }

  public setMasterVolume(vol: number) {
    this.audio.setVolume(vol);
    this.savePrefs();
    this.emitHud();
  }

  public selectRadioStation(idx: number) {
    this.audio.selectStation(idx);
    this.emitHud();
  }

  public applyVehicleRespray(colorHex: number) {
    const target =
      (this.player.drivenVehicleId
        ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId)
        : null) ?? this.vehicles[0];
    if (!target) return;
    const rig = this.vehicleRigs.get(target.id);
    if (rig) {
      rig.paintMat.color.setHex(colorHex);
    }
    this.stuntBanner = `${target.spec.name.toUpperCase()} RESPRAY APPLIED`;
    this.stuntBannerTimer = 2.0;
    this.audio.playPickup();
    this.emitHud();
  }

  public toggleRadio() {
    this.audio.setRadio(!this.audio.radioOn);
    this.emitHud();
  }

  public cycleRadioStation() {
    this.audio.cycleStation();
    this.emitHud();
  }

  public toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.savePrefs();
    this.emitHud();
  }

  private touchWheel: TouchWheel | null = null;

  /** Where on the screen the phone's steering wheel goes, or null when it is not shown. */
  public setWheelElement(el: HTMLElement | null) {
    if (el) this.touchWheel ??= new TouchWheel();
    this.touchWheel?.attach(el);
  }

  public setTouchMove(x: number, y: number) {
    this.touchInput.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchInput.moveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchAction(
    action: 'steerLeft' | 'steerRight' | 'gas' | 'brake' | 'handbrake' | 'sprint' | 'jump' | 'pitchUp' | 'pitchDown',
    pressed: boolean,
  ) {
    this.touchInput[action] = pressed;
  }

  public triggerEnterExitVehicle() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.tryToggleVehicle();
  }

  public triggerInteract() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.tryContextInteract();
  }

  public triggerHorn() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    this.audio.unlock();
    this.audio.playHorn();
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (v) {
      // people in your way hop aside; the rest just look round
      const fx = Math.sin(v.heading);
      const fz = Math.cos(v.heading);
      for (const p of this.peds) {
        if (!p.alive || p.hostile || p.personality === 'trader') continue;
        const f = (p.x - v.x) * fx + (p.z - v.z) * fz;
        const side = (p.x - v.x) * fz - (p.z - v.z) * fx;
        if (f > -1 && f < 14 && Math.abs(side) < 2.4) {
          const out = side >= 0 ? 1 : -1;
          p.dodge = { dx: fz * out, dz: -fx * out, until: this.elapsedSec + 0.8, byPlayer: true };
          p.pauseTimer = 0;
          p.social = null;
        }
      }
    }
  }

  /** Long-haul flights: the plane flies itself toward the GPS / mission target at cruise speed. */
  public toggleAutopilot() {
    const v = this.player.drivenVehicleId ? this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId) : null;
    if (!v || !v.spec.isAircraft || v.spec.isSpacecraft) {
      this.stuntBanner = 'AUTOPILOT WORKS IN PLANES ONLY';
      this.stuntBannerTimer = 1.6;
      this.emitHud();
      return;
    }
    if (!this.autopilot && v.y - this.activeGroundY(v.x, v.z) < 15) {
      this.stuntBanner = 'TAKE OFF FIRST · THEN AUTOPILOT [O]';
      this.stuntBannerTimer = 1.8;
      this.emitHud();
      return;
    }
    this.autopilot = !this.autopilot;
    this.stuntBanner = this.autopilot ? 'AUTOPILOT ON · CRUISING TO TARGET' : 'AUTOPILOT OFF';
    this.stuntBannerTimer = 2;
    this.emitHud();
  }

  public toggleFlightAutoHold() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (!v || !v.spec.isAircraft) return;
    this.flightAutoHold = !this.flightAutoHold;
    if (this.flightAutoHold) this.flightLandingMode = false;
    this.stuntBanner = this.flightAutoHold
      ? 'AIRBORNE AUTO-HOLD ON — STEADY SKY CRUISE'
      : 'AIRBORNE AUTO-HOLD OFF — MANUAL FLIGHT';
    this.stuntBannerTimer = 2.0;
    this.emitHud();
  }

  public triggerAircraftLanding() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (!v || !v.spec.isAircraft) return;
    const minY = groundHeightAt(v.x, v.z);
    if (v.y <= minY + 0.6) {
      this.flightLandingMode = false;
      this.stuntBanner = 'ALREADY ON GROUND — READY FOR TAKEOFF';
      this.stuntBannerTimer = 1.6;
      this.emitHud();
      return;
    }
    this.flightLandingMode = !this.flightLandingMode;
    if (this.flightLandingMode) {
      this.flightAutoHold = false;
      this.stuntBanner = 'SAFE LANDING ENGAGED — SMOOTH DESCENT TO GROUND';
    } else {
      this.flightAutoHold = true;
      this.stuntBanner = 'LANDING ABORTED — HOLDING ALTITUDE';
    }
    this.stuntBannerTimer = 2.4;
    this.emitHud();
  }

  public toggleVehicleSiren() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    this.audio.unlock();
    this.playerSirenOn = !this.playerSirenOn;
    this.stuntBanner = this.playerSirenOn ? 'POLICE SIREN ON' : 'POLICE SIREN OFF';
    this.stuntBannerTimer = 1.4;
    this.emitHud();
  }

  public toggleVehicleHeadlights() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
    if (!v) return;
    v.headlightsOn = !v.headlightsOn;
    this.stuntBanner = v.headlightsOn ? 'HEADLIGHTS ON' : 'HEADLIGHTS OFF';
    this.stuntBannerTimer = 1.4;
    this.emitHud();
  }

  public selectWeapon(id: WeaponId, silent = false) {
    if (id !== 'fists' && this.ammo[id] <= 0) {
      if (!silent) {
        this.stuntBanner = `${WEAPON_SPECS[id].name.toUpperCase()} EMPTY`;
        this.stuntBannerTimer = 1.6;
      }
      return;
    }
    if (!silent && id !== this.currentWeapon) this.audio.playGunReady(id);
    this.currentWeapon = id;
    this.playerRig?.setWeapon(id);
    if (!silent) {
      this.emitHud();
    }
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    const idx = WEAPON_ORDER.indexOf(this.currentWeapon);
    for (let step = 1; step <= WEAPON_ORDER.length; step++) {
      const nextId = WEAPON_ORDER[(idx + step * dir + WEAPON_ORDER.length) % WEAPON_ORDER.length];
      if (nextId === 'fists' || this.ammo[nextId] > 0) {
        this.selectWeapon(nextId);
        return;
      }
    }
  }

  public setTouchFire(pressed: boolean) {
    this.fireButtonHeld = pressed;
    if (pressed) {
      this.audio.unlock();
    }
  }

  public toggleMap() {
    this.mapOpen = !this.mapOpen;
    this.emitHud();
  }

  public unlockTarget() {
    this.lockedTarget = null;
    this.lastDamagedTarget = null;
    this.emitHud();
  }

  public setGamepadMenuHandler(handler: ((action: GamepadMenuAction) => void) | null) {
    this.gamepadMenuHandler = handler;
  }

  public setVirtualGamepad(
    patch: {
      active: boolean;
      leftX?: number;
      leftY?: number;
      rightX?: number;
      rightY?: number;
      ltValue?: number;
      rtValue?: number;
      buttons?: Partial<GamepadButtonsState>;
    } | null,
  ) {
    if (!patch || !patch.active) {
      this.virtualGamepad = null;
      return;
    }
    const base = this.virtualGamepad ?? {
      ...createDisconnectedGamepadSnapshot(),
      connected: true,
      id: 'Virtual Desktop Gamepad',
    };
    const nextButtons: GamepadButtonsState = {
      ...base.buttons,
      ...(patch.buttons ?? {}),
    };
    if (patch.ltValue !== undefined) nextButtons.lt = patch.ltValue > 0.45;
    if (patch.rtValue !== undefined) nextButtons.rt = patch.rtValue > 0.45;
    this.virtualGamepad = {
      connected: true,
      id: 'Virtual Desktop Gamepad',
      leftX: patch.leftX !== undefined ? THREE.MathUtils.clamp(patch.leftX, -1, 1) : base.leftX,
      leftY: patch.leftY !== undefined ? THREE.MathUtils.clamp(patch.leftY, -1, 1) : base.leftY,
      rightX: patch.rightX !== undefined ? THREE.MathUtils.clamp(patch.rightX, -1, 1) : base.rightX,
      rightY: patch.rightY !== undefined ? THREE.MathUtils.clamp(patch.rightY, -1, 1) : base.rightY,
      ltValue: patch.ltValue !== undefined ? THREE.MathUtils.clamp(patch.ltValue, 0, 1) : base.ltValue,
      rtValue: patch.rtValue !== undefined ? THREE.MathUtils.clamp(patch.rtValue, 0, 1) : base.rtValue,
      buttons: nextButtons,
    };
  }

  public lockNearestFrontTarget() {
    if (this.phase !== 'playing' || this.activeInterior) return;
    if (this.lockedTarget) {
      this.lockedTarget = null;
      this.lastDamagedTarget = null;
      this.emitHud();
      return;
    }
    const camFwdX = Math.sin(this.camState.yaw);
    const camFwdZ = Math.cos(this.camState.yaw);
    let bestPed: PedActor | null = null;
    let bestScore = Infinity;

    for (const p of this.peds) {
      if (!p.alive || !p.rig.group.visible) continue;
      const dx = p.x - this.player.x;
      const dz = p.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 60 || dist < 0.8) continue;
      const dot = (dx * camFwdX + dz * camFwdZ) / dist;
      if (dot < 0.15) continue;
      const priorityBias = p.hostile || p.missionLevel !== undefined ? 0.55 : 1.35;
      const score = dist * (1.35 - dot * 0.6) * priorityBias;
      if (score < bestScore) {
        bestScore = score;
        bestPed = p;
      }
    }

    if (bestPed) {
      this.lockedTarget = { kind: 'ped', id: bestPed.id };
      this.lastDamagedTarget = { kind: 'ped', id: bestPed.id, timer: 5.5 };
      this.stuntBanner = bestPed.isBoss ? 'LOCKED ON CRIME BOSS!' : 'TARGET LOCKED — FIRE!';
      this.stuntBannerTimer = 1.4;
      this.emitHud();
    }
  }

  private findNearestEnterableBuilding(maxDist = 5.4): BuildingCollider | null {
    if (this.activeInterior) return null;
    let best: BuildingCollider | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const b of this.buildings) {
      if (!b.enterable) continue;
      if (b.doorX !== undefined && b.doorZ !== undefined) {
        const d2 = (this.player.x - b.doorX) ** 2 + (this.player.z - b.doorZ) ** 2;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = b;
          continue;
        }
      }
      const closestX = Math.max(b.minX, Math.min(this.player.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.player.z, b.maxZ));
      const d2 = (this.player.x - closestX) ** 2 + (this.player.z - closestZ) ** 2;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = b;
      }
    }
    if (best || this.realm !== 'earth') return best;
    // Any ordinary building nearby, including streamed towns and villages: stand at its door
    let doorSq = 2.4 * 2.4;
    const cs = this.spatialIndex.cellSize;
    const px = this.player.x;
    const pz = this.player.z;
    for (let cx = Math.floor((px - 4) / cs); cx <= Math.floor((px + 4) / cs); cx++) {
      for (let cz = Math.floor((pz - 4) / cs); cz <= Math.floor((pz + 4) / cs); cz++) {
        for (const b of buildingsInCell(this.spatialIndex, cx, cz)) {
          if (px < b.minX - 4 || px > b.maxX + 4 || pz < b.minZ - 4 || pz > b.maxZ + 4) continue;
          if (!interiorFor(b)) continue;
          const door = nearestDoor(b, px, pz);
          const d2 = (px - door.x) ** 2 + (pz - door.z) ** 2;
          if (d2 < doorSq) {
            doorSq = d2;
            best = b;
          }
        }
      }
    }
    return best;
  }

  /** Show a speech bubble over a person. Accepts a line pool key or literal text. */
  private pedSay(ped: PedActor, what: SpeechKey | string, duration = 2.6) {
    if ((ped.x - this.player.x) ** 2 + (ped.z - this.player.z) ** 2 > 60 * 60) return;
    if (!ped.bubble) {
      ped.bubble = createSpeechBubble();
      if (ped.bubble) ped.rig.group.add(ped.bubble.sprite);
    }
    if (!ped.bubble) return;
    const text =
      what in SPEECH_LINES ? pickLine(what as SpeechKey, ped.id * 7 + Math.floor(this.elapsedSec * 3)) : what;
    setBubbleText(ped.bubble, text, duration);
  }

  private isSocialCivilian(p: PedActor) {
    return (
      p.alive &&
      p.personality === 'civilian' &&
      !p.hostile &&
      !p.fleeing &&
      !p.linkedVehicleId &&
      !p.isAlien &&
      !p.isAstronaut &&
      p.missionLevel === undefined &&
      p.route.length > 0
    );
  }

  private startSocial(ped: PedActor, social: PedSocial) {
    ped.social = social;
    ped.pauseTimer = 0;
  }

  private findNearestCivilian(maxDist: number): PedActor | null {
    let best: PedActor | null = null;
    let bestD = maxDist * maxDist;
    for (const p of this.peds) {
      if (!this.isSocialCivilian(p) && !(p.alive && p.social && p.personality === 'civilian')) continue;
      const d2 = (this.player.x - p.x) ** 2 + (this.player.z - p.z) ** 2;
      if (d2 < bestD) {
        bestD = d2;
        best = p;
      }
    }
    return best;
  }

  /** Civilians noticing the player and each other: greetings, chats, fear, bumps. */
  private stepPedSocial(ped: PedActor, distP: number, dt: number) {
    if (ped.socialCooldown && ped.socialCooldown > 0) ped.socialCooldown -= dt;
    if ((ped.social && ped.social.kind !== 'idle') || !this.isSocialCivilian(ped) || distP > 45 || ped.dodge || ped.helping) return;
    // Spread the checks over frames: each person looks around ~3 times a second.
    if ((this.socialTick + ped.id) % 20 !== 0) return;

    const onFoot = !this.player.drivenVehicleId;
    const armed = this.currentWeapon !== 'fists' && this.currentWeapon !== 'bomb';

    // A gun pointed at them: hands up, then run.
    if (onFoot && armed && this.aimAnimTimer > 0 && distP < 16) {
      const fx = Math.sin(this.player.heading);
      const fz = Math.cos(this.player.heading);
      const dot = ((ped.x - this.player.x) * fx + (ped.z - this.player.z) * fz) / Math.max(0.01, distP);
      if (dot > 0.8) {
        this.startSocial(ped, { kind: 'cower', timer: 1.8 + (ped.id % 3) * 0.4, gesture: 'handsUp', lineTimer: 99, speaking: true });
        this.pedSay(ped, 'scared', 1.8);
        return;
      }
    }
    // They remember what you did
    if (this.elapsedSec - (ped.sawCrimeAt ?? -999) < 100 && distP < 15) {
      this.frighten(ped, this.player.x, this.player.z, true, 6);
      this.pedSay(ped, 'itsYou', 2);
      return;
    }
    if ((ped.socialCooldown ?? 0) > 0) return;

    // The player strolls by calmly: say hello.
    if (onFoot && distP < 3.6 && this.player.wantedLevel === 0 && this.aimAnimTimer <= 0) {
      const roll = mulberry32(ped.id * 977 + Math.floor(this.elapsedSec))();
      if (roll < 0.55) {
        this.startSocial(ped, { kind: 'greet', timer: 2.2, gesture: 'wave', lineTimer: 99, speaking: true });
        this.pedSay(ped, 'greet', 2.2);
      }
      ped.socialCooldown = 30;
      return;
    }

    // Two people meet on the pavement: stop and chat.
    const roll = mulberry32(ped.id * 131 + Math.floor(this.elapsedSec * 0.5))();
    if (roll > 0.3) return;
    for (const other of this.peds) {
      if (other === ped || other.social || other.dodge || other.helping || !this.isSocialCivilian(other) || (other.socialCooldown ?? 0) > 0) continue;
      const dx = other.x - ped.x;
      const dz = other.z - ped.z;
      if (Math.abs(dx) > 3.2 || Math.abs(dz) > 3.2) continue;
      const d = Math.hypot(dx, dz);
      if (d > 3.2 || d < 0.5) continue;
      const dur = 6 + (ped.id % 5);
      this.startSocial(ped, { kind: 'chat', partnerId: other.id, timer: dur, gesture: 'talk', lineTimer: 0.2, speaking: true });
      this.startSocial(other, { kind: 'chat', partnerId: ped.id, timer: dur, gesture: 'listen', lineTimer: 99, speaking: false });
      ped.socialCooldown = dur + 25;
      other.socialCooldown = dur + 25;
      // step apart to a comfortable talking distance
      if (d < 1.1) {
        ped.x -= (dx / d) * (1.1 - d) * 0.5;
        ped.z -= (dz / d) * (1.1 - d) * 0.5;
      }
      return;
    }
  }

  /** Runs the current social behaviour. Returns true while it holds the person in place. */
  private runPedSocial(ped: PedActor, dxP: number, dzP: number, dt: number): boolean {
    const s = ped.social;
    if (!s) return false;
    s.timer -= dt;
    let faceX = dxP;
    let faceZ = dzP;
    if (s.kind === 'chat' || s.kind === 'argue') {
      const partner = s.partnerId !== undefined ? this.peds.find((p) => p.id === s.partnerId) : undefined;
      if (!partner || !partner.alive || !partner.social || partner.social.partnerId !== ped.id || partner.fleeing) {
        ped.social = null;
        return false;
      }
      faceX = partner.x - ped.x;
      faceZ = partner.z - ped.z;
      if (s.speaking) {
        s.lineTimer -= dt;
        if (s.lineTimer <= 0) {
          const n = s.lines ?? 0;
          this.pedSay(ped, n % 2 === 0 ? 'chatOpen' : 'chatReply', 2.1);
          s.lines = n + 1;
          partner.social.lines = n + 1;
          // hand the turn over
          s.speaking = false;
          s.gesture = 'listen';
          s.lineTimer = 99;
          partner.social.speaking = true;
          partner.social.gesture = 'talk';
          partner.social.lineTimer = 2.3;
        }
      }
    }
    if (s.at) {
      faceX = s.at.x - ped.x;
      faceZ = s.at.z - ped.z;
    }
    if (s.kind === 'call' && Math.hypot(dxP, dzP) < 9 && this.elapsedSec - (ped.sawCrimeAt ?? -99) < 60) {
      // you caught them at it: they drop the phone and run
      ped.social = null;
      this.frighten(ped, this.player.x, this.player.z, true, 8);
      this.pedSay(ped, 'scared', 1.5);
      return false;
    }
    if (s.kind !== 'idle') ped.heading = dampAngle(ped.heading, Math.atan2(faceX, faceZ), 6, dt);
    if (s.timer <= 0) {
      const wasCower = s.kind === 'cower';
      ped.social = null;
      if (wasCower) {
        this.frighten(ped, this.player.x, this.player.z, true, 9);
        if (Math.random() < 0.5) this.pedSay(ped, 'scared', 1.6);
      } else if (s.kind === 'call') {
        // the call went through
        this.lastCallAt = this.elapsedSec;
        this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (ped.reactKill ? 9 : 5));
        if (this.player.wantedLevel > 0 && Math.hypot(dxP, dzP) < 60) {
          this.stuntBanner = 'SOMEONE CALLED THE POLICE';
          this.stuntBannerTimer = 2;
        }
      } else if (s.kind === 'kneel') ped.helping = null;
      return false;
    }
    return true;
  }

  private socialTick = 0;

  private findNearestTrader(maxDist = 4.5): PedActor | null {
    if (this.activeInterior) return null;
    let best: PedActor | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const p of this.peds) {
      if (!p.alive || p.personality !== 'trader' || p.hostile || p.fleeing) continue;
      const d2 = (this.player.x - p.x) ** 2 + (this.player.z - p.z) ** 2;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = p;
      }
    }
    return best;
  }

  /** Rooms already robbed, by door, with the time it happened. */
  private robbedRooms = new Map<string, number>();

  private enterBuildingInterior(b: BuildingCollider) {
    const kind = interiorFor(b);
    if (!kind) return;
    if (this.player.drivenVehicleId) return;
    const culture = b.culture ?? nearestCityCulture(this.player.x, this.player.z);
    const door = nearestDoor(b, this.player.x, this.player.z);
    // Each front door has its own rooms
    const seed = Math.abs(Math.round(door.x * 7 + door.z * 13)) % 99991;

    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    const stage = isRoomKind(kind)
      ? createRoomStage(kind, culture, seed, this.textures)
      : createInteriorStage(kind, this.textures, this.textures.contactShadowMap, culture === 'west-africa');
    this.interiorGroup.add(stage.group);

    this.scene.environmentIntensity = 1;
    this.activeInterior = {
      building: b,
      shopType: kind,
      stage,
      robKey: `${b.id}@${seed}`,
      robbed: (this.robbedRooms.get(`${b.id}@${seed}`) ?? -1e9) > this.elapsedSec - 600,
      vaultOpen: false,
      guardAlive: Boolean(stage.guardRig),
      guardHp: 120,
      guardX: 4.5,
      guardZ: -4.0,
      guardHeading: 0,
      guardFireCooldown: 0.75,
      guardHostile: false,
      activeActivity: 'none',
      activityProgress: 0,
      exitWorldX: door.x,
      exitWorldZ: door.z,
    };

    this.worldGroup.visible = false;
    this.issGroup.visible = false;
    this.moonGroup.visible = false;
    this.interiorGroup.visible = true;
    this.player.x = stage.exitX;
    this.player.z = stage.exitZ - 1.6;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.heading = Math.PI; // Facing into the interior room (-Z)
    this.camState.yaw = Math.PI;
    this.snapCameraBehindPlayer();
    this.audio.playDoorEnter();
    this.stuntBanner =
      b.shopType === 'bank'
        ? `${(b.label ?? 'BANK').toUpperCase()} — FIGHT GUARD & CRACK VAULT!`
        : b.shopType === 'chopbar'
          ? `${(b.label ?? 'RESTAURANT').toUpperCase()} — WALK TO TABLE OR LOUNGE!`
          : b.shopType === 'church'
            ? `${(b.label ?? 'CHURCH').toUpperCase()} — SANCTUARY HEALING & PEACE`
            : `ENTERED: ${doorLabel(b).toUpperCase()}`;
    this.stuntBannerTimer = 2.8;
    this.emitHud();
  }

  private exitCurrentInterior(showBanner = true) {
    if (!this.activeInterior) return;
    const exitX = this.activeInterior.exitWorldX;
    const exitZ = this.activeInterior.exitWorldZ;
    const label = doorLabel(this.activeInterior.building);

    this.activeInterior = null;
    this.scene.environmentIntensity = this.timeOfDay === 'night' ? 0.4 : 0.5;
    this.interiorGroup.visible = false;
    this.worldGroup.visible = this.realm === 'earth';
    this.issGroup.visible = this.realm === 'iss';
    this.moonGroup.visible = this.realm === 'moon';

    const col = resolveCircleRectCollisions(exitX, exitZ, 0.5, this.buildings, this.props, this.spatialIndex);
    this.player.x = col.x;
    this.player.z = col.z;
    this.player.y = this.activeGroundY(col.x, col.z);
    this.player.vy = 0;
    this.camState.yaw = this.player.heading;
    if (this.realm === 'earth') {
      this.streamWorldAround(col.x, col.z, true);
    } else if (this.realm === 'moon') {
      this.rebuildMoonTerrain(col.x, col.z);
    }
    this.snapCameraBehindPlayer();
    this.audio.playDoorSlam();
    if (showBanner) {
      this.stuntBanner = `EXITED ${label.toUpperCase()}`;
      this.stuntBannerTimer = 1.8;
    }
    this.emitHud();
  }

  public interactInterior(
    action: 'heal' | 'armor' | 'ammo' | 'weapons' | 'rob' | 'crack' | 'eat' | 'relax' | 'clearheat' | 'exit',
  ) {
    if (!this.activeInterior) return;
    if (action === 'exit') {
      this.exitCurrentInterior(true);
      return;
    }

    const interior = this.activeInterior;
    const shop = interior.shopType;
    if (action === 'rob' && isRoomKind(shop) && shop !== 'prayer') {
      if (interior.robbed) {
        this.stuntBanner = 'NOTHING LEFT TO TAKE';
      } else {
        interior.robbed = true;
        this.robbedRooms.set(interior.robKey, this.elapsedSec);
        const loot = Math.round((shop === 'office' ? 500 + Math.random() * 900 : shop === 'store' ? 250 + Math.random() * 500 : 120 + Math.random() * 380) / 10) * 10;
        this.player.cash += loot;
        if (shop === 'depot') {
          this.ammo.pistol += 36;
          this.ammo.smg += 60;
        }
        this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 24);
        const w = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, true, 0);
        this.player.wantedLevel = w.wantedLevel;
        this.stuntBanner = `STOLE ₵${loot.toLocaleString()}${shop === 'depot' ? ' + AMMO' : ''} — THEY CALLED THE POLICE!`;
        this.audio.playPickup();
      }
    } else if (action === 'crack' || action === 'rob') {
      if (shop !== 'bank') return;
      if (interior.vaultOpen) {
        this.stuntBanner = 'VAULT OPEN — WALK INSIDE TO COLLECT GOLD STACKS!';
      } else if (interior.activeActivity === 'cracking') {
        this.stuntBanner = 'DRILLING STEEL VAULT DOOR...';
      } else {
        interior.activeActivity = 'cracking';
        interior.activityProgress = 0;
        interior.guardHostile = true;
        this.stuntBanner = 'CRACKING BANK VAULT — HOLD POSITION!';
        this.audio.playDoorSlam();
      }
    } else if (action === 'eat' || (action === 'heal' && shop === 'chopbar')) {
      if (interior.activeActivity === 'eating') return;
      const cost = shop === 'chopbar' ? 120 : shop === 'store' ? 30 : 0;
      if (this.player.cash < cost) {
        this.stuntBanner = `NEED ₵${cost} TO EAT`;
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= cost;
      interior.activeActivity = 'eating';
      interior.activityProgress = 0;
      this.stuntBanner =
        shop === 'office' ? 'POURING A COFFEE...' : shop === 'store' ? 'HAVING A SNACK...' : shop !== 'chopbar' ? 'RAIDING THE FRIDGE...' : nearestCityCulture(interior.exitWorldX, interior.exitWorldZ) === 'west-africa' ? 'ENJOYING JOLLOF & GRILLED TILAPIA...' : 'ENJOYING THE HOUSE SPECIAL...';
      this.audio.playPickup();
    } else if (action === 'relax') {
      if (interior.activeActivity === 'relaxing') return;
      interior.activeActivity = 'relaxing';
      interior.activityProgress = 0;
      this.stuntBanner = shop === 'church' || shop === 'prayer' ? 'A QUIET MOMENT...' : 'RELAXING...';
      this.audio.playPickup();
    } else if (action === 'heal') {
      if (shop === 'safehouse' || shop === 'church') {
        this.player.health = this.player.maxHealth;
        this.player.stamina = 100;
        if (shop === 'safehouse') this.player.armor = Math.max(this.player.armor, 80);
        this.player.wantedHeat = Math.max(0, this.player.wantedHeat - 35);
        const w = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, false, 0);
        this.player.wantedLevel = w.wantedLevel;
        this.stuntBanner =
          shop === 'church'
            ? 'SANCTUARY BLESSING: FULL HEALTH & PEACE!'
            : 'SAFEHOUSE: RESTED, HEALED & SAVED!';
      } else {
        const cost = 150;
        if (this.player.cash < cost) {
          this.stuntBanner = `NEED ₵${cost} FOR VIP REFRESHMENT`;
          this.stuntBannerTimer = 1.8;
          this.emitHud();
          return;
        }
        this.player.cash -= cost;
        this.player.health = this.player.maxHealth;
        this.player.stamina = 100;
        this.stuntBanner = 'VIP REFRESHMENT — FULL HEALTH!';
      }
      this.audio.playPickup();
    } else if (action === 'armor') {
      const cost = shop === 'safehouse' ? 0 : 400;
      if (this.player.cash < cost) {
        this.stuntBanner = 'NEED ₵400 FOR ARMOR VEST';
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= cost;
      this.player.armor = 100;
      this.stuntBanner = 'BODY ARMOR EQUIPPED (100%)';
      this.audio.playPickup();
    } else if (action === 'ammo') {
      const cost = shop === 'safehouse' ? 0 : 250;
      if (this.player.cash < cost) {
        this.stuntBanner = 'NEED ₵250 FOR AMMO CRATE';
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= cost;
      this.ammo.pistol += 64;
      this.ammo.smg += 150;
      this.ammo.shotgun += 28;
      this.ammo.rifle += 120;
      this.stuntBanner = 'ALL WEAPONS RESTOCKED!';
      this.audio.playPickup();
    } else if (action === 'weapons') {
      const cost = 900;
      if (this.player.cash < cost) {
        this.stuntBanner = 'NEED ₵900 FOR FULL ARSENAL';
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= cost;
      this.ammo.pistol += 80;
      this.ammo.smg += 180;
      this.ammo.shotgun += 36;
      this.ammo.rifle += 160;
      this.selectWeapon('rifle', true);
      this.stuntBanner = 'FULL TACTICAL ARSENAL EQUIPPED!';
      this.audio.playPickup();
    } else if (action === 'clearheat') {
      const cost = shop === 'bank' ? 1200 : 500;
      if (this.player.cash < cost) {
        this.stuntBanner = `NEED ₵${cost} TO CLEAR WANTED HEAT`;
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= cost;
      this.player.wantedHeat = 0;
      this.player.wantedLevel = 0;
      this.stuntBanner = 'WANTED HEAT CLEARED!';
      this.audio.playPickup();
    }

    this.stuntBannerTimer = 2.6;
    this.emitHud();
  }

  private tryTradeWithPed(trader: PedActor) {
    if (trader.traderKind === 'food') {
      if (this.player.health >= this.player.maxHealth) {
        this.stuntBanner = `${trader.traderName?.split('(')[0].trim().toUpperCase()}: FULL HP ALREADY!`;
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      if (this.player.cash < 80) {
        this.stuntBanner = 'NEED ₵80 FOR HOT WAAKYE & JOLLOF';
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= 80;
      this.player.health = Math.min(this.player.maxHealth, this.player.health + 55);
      this.player.stamina = 100;
      this.stuntBanner = 'HOT JOLLOF & WAAKYE (+55 HP) -₵80';
      this.audio.playPickup();
    } else if (trader.traderKind === 'momo') {
      if (this.player.armor < 100 && this.player.cash >= 250) {
        this.player.cash -= 250;
        this.player.armor = Math.min(100, this.player.armor + 50);
        this.stuntBanner = 'MOMO KEVLAR VEST (+50 ARMOR) -₵250';
        this.audio.playPickup();
      } else if (this.player.cash >= 150) {
        this.player.cash -= 150;
        this.ammo.pistol += 36;
        this.ammo.smg += 75;
        this.ammo.shotgun += 16;
        this.ammo.rifle += 60;
        this.stuntBanner = 'MOMO SUPPLY DROP (+AMMO) -₵150';
        this.audio.playPickup();
      } else {
        this.stuntBanner = 'NEED ₵150 FOR SUPPLIES';
      }
    } else {
      if (this.player.cash < 150) {
        this.stuntBanner = 'NEED ₵150 FOR MARKET AMMO & GEAR';
        this.stuntBannerTimer = 1.8;
        this.emitHud();
        return;
      }
      this.player.cash -= 150;
      this.ammo.pistol += 40;
      this.ammo.smg += 90;
      this.ammo.shotgun += 18;
      this.ammo.rifle += 70;
      this.player.armor = Math.min(100, this.player.armor + 25);
      this.stuntBanner = 'MARKET GEAR & AMMO BOUGHT -₵150';
      this.audio.playPickup();
    }
    this.stuntBannerTimer = 2.2;
    this.emitHud();
  }

  private tryContextInteract() {
    if (this.activeInterior) {
      const stage = this.activeInterior.stage;
      const distExit = Math.hypot(this.player.x - stage.exitX, this.player.z - stage.exitZ);
      if (distExit < (stage.obstacles ? 1.6 : 2.6)) {
        this.exitCurrentInterior(true);
        return;
      }
      if (
        stage.vaultZoneX !== undefined &&
        stage.vaultZoneZ !== undefined &&
        Math.hypot(this.player.x - stage.vaultZoneX, this.player.z - stage.vaultZoneZ) < 2.8
      ) {
        this.interactInterior('crack');
        return;
      }
      if (
        stage.eatSpotX !== undefined &&
        stage.eatSpotZ !== undefined &&
        Math.hypot(this.player.x - stage.eatSpotX, this.player.z - stage.eatSpotZ) < (stage.obstacles ? 1.3 : 2.8)
      ) {
        this.interactInterior('eat');
        return;
      }
      if (
        stage.relaxSpotX !== undefined &&
        stage.relaxSpotZ !== undefined &&
        Math.hypot(this.player.x - stage.relaxSpotX, this.player.z - stage.relaxSpotZ) < (stage.obstacles ? 1.3 : 2.8)
      ) {
        this.interactInterior('relax');
        return;
      }
      const distCounter = Math.hypot(this.player.x - stage.counterX, this.player.z - stage.counterZ);
      if (distCounter < (stage.obstacles ? 1.4 : 3.6)) {
        const s = this.activeInterior.shopType;
        if (s === 'bank') this.interactInterior('clearheat');
        else if (s === 'armory') this.interactInterior('ammo');
        else if (s === 'chopbar' || s === 'store') this.interactInterior('eat');
        else if (s === 'home' || s === 'apartment' || s === 'office' || s === 'depot') this.interactInterior('rob');
        else if (s === 'prayer') this.interactInterior('relax');
        else this.interactInterior('heal');
      }
      return;
    }

    if (this.atIssAirlock()) {
      this.toggleSpacewalk();
      return;
    }
    if (this.realm === 'iss' && !this.eva && Math.hypot(this.player.x, this.player.z - 6.8) < 2.4 && Math.abs(this.player.x) < 2.2) {
      // The transfer hatch goes wherever the story needs you next (the Moon in Act VI)
      const st = this.currentStep();
      const nextSpace = this.missionState.current.steps?.slice(this.step.idx).find((x) => x.kind === 'space');
      const goMoon = st && nextSpace && nextSpace.kind === 'space' && nextSpace.realm === 'moon';
      this.travelToSpaceRealm(goMoon ? 'moon' : 'earth');
      return;
    }

    if (this.realm === 'earth' && !this.player.drivenVehicleId) {
      const desk = nearestAirportDesk(this.player.x, this.player.z, 7);
      if (desk) {
        this.bookingAirportId = desk.id;
        this.emitHud();
        return;
      }
    }

    const nearBuilding = this.findNearestEnterableBuilding();
    if (nearBuilding) {
      this.enterBuildingInterior(nearBuilding);
      return;
    }

    const trader = this.findNearestTrader();
    if (trader) {
      this.tryTradeWithPed(trader);
      return;
    }

    if (this.tryAdoptPet()) return;

    const civ = this.findNearestCivilian(3.2);
    if (civ && !this.player.drivenVehicleId) {
      const partner = civ.social?.partnerId !== undefined ? this.peds.find((p) => p.id === civ.social?.partnerId) : undefined;
      if (partner?.social) partner.social = null;
      this.startSocial(civ, { kind: 'talkToPlayer', timer: 3.2, gesture: 'talk', lineTimer: 99, speaking: true });
      this.pedSay(civ, this.weather === 'rain' && civ.id % 2 ? 'talkRain' : this.timeOfDay === 'night' && civ.id % 3 ? 'talkNight' : 'talkToPlayer', 3.2);
      civ.socialCooldown = 8;
      this.player.heading = Math.atan2(civ.x - this.player.x, civ.z - this.player.z);
    }
  }

  private openParachute() {
    const g = new THREE.Group();
    const cloth = new THREE.SphereGeometry(3.6, 28, 8, 0, Math.PI * 2, 0, Math.PI * 0.36);
    const col = new Float32Array(cloth.attributes.position.count * 3);
    for (let i = 0; i < cloth.attributes.position.count; i++) {
      const c = Math.floor((i % 29) / 3.5) % 2 ? [0.9, 0.9, 0.88] : [0.72, 0.1, 0.09];
      col.set(c, i * 3);
    }
    cloth.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const canopy = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
    canopy.position.y = 3.6;
    canopy.scale.set(1.15, 0.8, 0.8);
    g.add(canopy);
    const pts: number[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      pts.push(Math.cos(a) * 3.75, 4.85, Math.sin(a) * 2.6, k % 2 ? 0.18 : -0.18, 1.5, 0);
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0xdddddd })));
    this.worldGroup.add(g);
    this.parachute = g;
    this.player.grounded = false; // walked off a cliff: in the air now, or it would fold again at once
    this.audio.playCanopy();
  }

  private closeParachute() {
    if (!this.parachute) return;
    this.parachute.removeFromParent();
    this.parachute = null;
  }

  /** Patched up at the nearest town (or on the spot, off Earth). Any mission in progress is dropped. */
  public respawnAtBeach() {
    if (this.airTrip || this.spaceTrip) return;
    if (this.activeInterior) this.exitCurrentInterior(false);
    this.unseatPlayer();
    this.cine = null;
    let x = this.player.x;
    let z = this.player.z;
    let heading = this.player.heading;
    if (this.realm === 'earth') {
      let best = WORLD_CITIES[0];
      let bd = Infinity;
      for (const c of WORLD_CITIES) {
        const d = (c.x - x) ** 2 + (c.z - z) ** 2;
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      x = best.x;
      z = best.z;
      heading = best.heading ?? 0;
    } else if (this.realm === 'moon') {
      const c = MOON_CITIES.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
      x = c.x;
      z = c.z + 10;
    } else {
      this.eva = false;
      this.drift.set(0, 0, 0);
      x = 0;
      z = 5.5;
    }
    this.leaveMission();
    const spot = this.realm === 'iss' ? { x, z } : resolveCircleRectCollisions(x, z, 0.7, this.buildings, this.props, this.spatialIndex);
    this.player.x = spot.x;
    this.player.z = spot.z;
    this.player.y = this.realm === 'iss' ? 0.3 : this.activeGroundY(spot.x, spot.z);
    this.player.heading = heading;
    const profile = CHARACTER_PROFILES[this.characterId];
    this.player.maxHealth = profile.maxHealth;
    this.player.health = profile.maxHealth;
    this.player.armor = profile.startingArmor;
    if (this.phase === 'gameover') this.player.cash = Math.max(0, this.player.cash - Math.min(this.player.cash, 500));
    this.calmDown();
    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
    if (this.realm === 'earth') this.streamWorldAround(spot.x, spot.z, true);
    else if (this.realm === 'moon') this.rebuildMoonTerrain(spot.x, spot.z);
    this.recycleAmbientCrowdAround(spot.x, spot.z, true);
    this.setPhase('playing');
    this.snapCameraBehindPlayer();
    this.updateSceneVisuals(0.016);
    this.renderer.render(this.scene, this.camera);
  }

  private calmDown() {
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.prevWantedHeat = 0;
    this.player.staggerTimer = 0;
    this.damageFlash = 0;
    this.comboCount = 0;
    for (const pr of this.projectilePool) pr.active = false;
    for (const ped of this.peds) {
      if (ped.personality === 'trader') continue;
      ped.hostile = false;
      ped.fleeing = false;
      ped.burstLeft = 0;
      ped.rig.setWeapon('fists');
    }
  }

  /** Try the part of the mission you failed again, from where it began. */
  public retryMission() {
    const cp = this.run.checkpoint;
    const level = this.missionState.levelNumber;
    this.cine = null;
    if (!cp || this.step.idx === 0) {
      this.beginMissionAtStart(level);
      this.cine = null;
    } else {
      if (this.activeInterior) this.exitCurrentInterior(false);
      this.unseatPlayer();
      if (this.realm !== cp.realm) this.switchRealm(cp.realm);
      this.clearMissionActors();
      this.run.retries++;
      this.run.failIn = this.run.passIn = -1;
      this.run.lostFor.clear();
      this.calmDown();
      this.player.x = cp.x;
      this.player.z = cp.z;
      this.player.y = cp.y;
      this.player.heading = cp.heading;
      this.player.health = this.player.maxHealth;
      this.player.armor = Math.max(this.player.armor, 60);
      this.stockUp();
      this.camState.yaw = cp.heading;
      this.camState.driveYawOffset = 0;
      if (this.realm === 'earth') this.streamWorldAround(cp.x, cp.z, true);
      else if (this.realm === 'moon') this.rebuildMoonTerrain(cp.x, cp.z);
      this.recycleAmbientCrowdAround(cp.x, cp.z, true);
      this.step.markedVehicleId = null;
      if (cp.vehicle) {
        const v = this.spawnMissionVehicle(cp.vehicle.kind, cp.x, cp.z, { role: 'marked', color: cp.vehicle.color, heading: cp.heading, y: cp.y, health: 420, exact: true });
        v.speed = cp.vehicle.speed;
        this.seatPlayer(v);
        if (!cp.vehicle.marked) this.step.markedVehicleId = null;
      }
      this.beginMissionStep(this.step.idx, true);
    }
    this.handleBlur();
    if (this.phase !== 'playing') {
      this.phase = 'playing';
      this.onPhaseChange('playing');
    }
    this.snapCameraBehindPlayer();
    this.syncWaypointBeaconPosition();
    this.emitHud();
  }

  private bindEvents() {
    window.addEventListener('resize', this.scheduleSettledResize);
    window.addEventListener('orientationchange', this.scheduleSettledResize);
    window.visualViewport?.addEventListener('resize', this.scheduleSettledResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);
    window.addEventListener('pagehide', this.saveNow);
    document.addEventListener('visibilitychange', this.handleHidden);
    window.addEventListener('pointerup', this.wakeAudio);
    window.addEventListener('keydown', this.wakeAudio);
    document.addEventListener('visibilitychange', this.saveNow);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
  }

  private handleGamepadConnected = (e: GamepadEvent) => {
    this.physicalGamepad = readStandardGamepadState(e.gamepad);
    this.stuntBanner = `GAMEPAD CONNECTED: ${shortenGamepadName(e.gamepad.id).toUpperCase()}`;
    this.stuntBannerTimer = 2.4;
    this.emitHud();
  };

  private handleGamepadDisconnected = () => {
    this.physicalGamepad = createDisconnectedGamepadSnapshot();
    this.stuntBanner = 'GAMEPAD DISCONNECTED';
    this.stuntBannerTimer = 1.8;
    this.emitHud();
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.player.drivenVehicleId) return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private scheduleSettledResize = () => {
    this.handleResize();
    for (const id of this.resizeTimers) clearTimeout(id);
    this.resizeTimers = [
      window.setTimeout(() => this.handleResize(), 120),
      window.setTimeout(() => this.handleResize(), 340),
    ];
  };

  private handleResize = () => {
    if (this.disposed) return;
    if (typeof window !== 'undefined' && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const w = Math.max(1, Math.round(this.container.clientWidth || vv?.width || window.innerWidth));
    const h = Math.max(1, Math.round(this.container.clientHeight || vv?.height || window.innerHeight));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.booted) this.renderer.render(this.scene, this.camera);
  };

  private handleBlur = () => {
    this.keysHeld.clear();
    this.pointerDown = false;
    this.activeOrbitPointerId = null;
    this.rightMouseFire = false;
    this.fireButtonHeld = false;
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.steerLeft = false;
    this.touchInput.steerRight = false;
    this.touchInput.gas = false;
    this.touchInput.brake = false;
    this.touchInput.handbrake = false;
    this.touchInput.sprint = false;
    this.touchInput.jump = false;
    this.touchInput.pitchUp = false;
    this.touchInput.pitchDown = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.phase === 'playing') e.preventDefault();
    }

    if (this.phase === 'title') {
      // The main menu handles its own keys (and marks them handled) while it is open.
      if (e.defaultPrevented) return;
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startLifePath(this.story.lifePathId, this.characterId);
      }
      return;
    }

    if (this.phase === 'playing' && this.cine && !this.spaceTrip) {
      if (e.repeat || code === 'KeyP') return;
      e.preventDefault();
      if (code === 'Escape' || !this.cine.pages) this.skipCine();
      else this.nextCine();
      return;
    }

    if (this.phase === 'story-choice') {
      if (code === 'Digit1') {
        e.preventDefault();
        this.selectStoryChoice(0);
      } else if (code === 'Digit2') {
        e.preventDefault();
        this.selectStoryChoice(1);
      }
      return;
    }

    if (this.phase === 'mission-complete') {
      if (code === 'Enter' || code === 'Space' || code === 'Digit1') {
        e.preventDefault();
        this.continueAfterMission();
      } else if (code === 'Escape') {
        e.preventDefault();
        this.setPhase('paused');
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.respawnAtBeach();
      }
      return;
    }

    if (code === 'KeyM') {
      e.preventDefault();
      this.toggleMap();
      return;
    }

    if (code === 'KeyO' && this.phase === 'playing') {
      this.toggleAutopilot();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.mapOpen) {
        this.mapOpen = false;
        this.emitHud();
      } else {
        this.setPhase(this.phase === 'playing' ? 'paused' : 'playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
      if (code === 'KeyG' || code === 'KeyJ') {
        this.triggerTapFire = true;
      }
    }
    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.rightMouseFire = true;
      return;
    }
    if (this.activeOrbitPointerId === null) {
      this.activeOrbitPointerId = e.pointerId;
      this.pointerDown = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerMovedDist = 0;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerDown || this.phase !== 'playing') return;
    if (this.activeOrbitPointerId !== null && e.pointerId !== this.activeOrbitPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.abs(dx) > 90 || Math.abs(dy) > 90) return;

    this.pointerMovedDist += Math.hypot(dx, dy);
    const sens = this.cameraSensitivity;
    if (this.player.drivenVehicleId) {
      this.camState.driveYawOffset -= dx * 0.0055 * sens;
    } else {
      this.camState.yaw -= dx * 0.0055 * sens;
    }
    this.camState.pitchOffset = THREE.MathUtils.clamp(this.camState.pitchOffset + dy * 0.004 * sens, -0.05, 0.72);
  };

  private tryTapLockAtScreen(clientX: number, clientY: number): boolean {
    if (this.activeInterior) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets: THREE.Object3D[] = [];
    const pedLookup = new Map<THREE.Object3D, PedActor>();
    const vehLookup = new Map<THREE.Object3D, VehicleState>();

    for (const ped of this.peds) {
      if (!ped.alive || !ped.rig.group.visible) continue;
      if (Math.hypot(ped.x - this.player.x, ped.z - this.player.z) > 95) continue;
      targets.push(ped.rig.group);
      pedLookup.set(ped.rig.group, ped);
    }

    for (const v of this.vehicles) {
      if (v.destroyed || v.isPlayerDriven) continue;
      const rig = this.vehicleRigs.get(v.id);
      if (!rig || !rig.group.visible) continue;
      if (Math.hypot(v.x - this.player.x, v.z - this.player.z) > 110) continue;
      targets.push(rig.group);
      vehLookup.set(rig.group, v);
    }

    if (targets.length === 0) return false;
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return false;

    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      const matchedPed = pedLookup.get(obj);
      if (matchedPed) {
        const alreadyLocked = this.lockedTarget?.kind === 'ped' && this.lockedTarget.id === matchedPed.id;
        this.lockedTarget = { kind: 'ped', id: matchedPed.id };
        this.lastDamagedTarget = { kind: 'ped', id: matchedPed.id, timer: 5.5 };
        if (!alreadyLocked) {
          this.stuntBanner = matchedPed.isBoss ? 'LOCKED ON CRIME BOSS!' : 'TARGET LOCKED — FIRE!';
          this.stuntBannerTimer = 1.6;
        }
        this.emitHud();
        return !alreadyLocked;
      }
      const matchedVeh = vehLookup.get(obj);
      if (matchedVeh) {
        const alreadyLocked = this.lockedTarget?.kind === 'vehicle' && this.lockedTarget.id === matchedVeh.id;
        this.lockedTarget = { kind: 'vehicle', id: matchedVeh.id };
        this.lastDamagedTarget = { kind: 'vehicle', id: matchedVeh.id, timer: 5.5 };
        if (!alreadyLocked) {
          this.stuntBanner = `LOCKED ON ${matchedVeh.spec.name.toUpperCase()}!`;
          this.stuntBannerTimer = 1.6;
        }
        this.emitHud();
        return !alreadyLocked;
      }
      obj = obj.parent;
    }
    return false;
  }

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 2) {
      this.rightMouseFire = false;
    }
    if (this.activeOrbitPointerId === e.pointerId) {
      if (e.button === 0 && this.pointerMovedDist < 6 && this.phase === 'playing') {
        const lockedNew = this.tryTapLockAtScreen(e.clientX, e.clientY);
        if (!lockedNew && !this.player.drivenVehicleId) {
          this.triggerTapFire = true;
        }
      }
      this.activeOrbitPointerId = null;
      this.pointerDown = false;
    }
  };

  private getPlayerWorldFocus(): THREE.Vector3 {
    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) return _v3A.set(v.x, v.y + (this.spaceTrip && v.spec.spacecraftRole === 'rocket' ? 9 : 1.1), v.z);
    }
    return _v3A.set(this.player.x, this.player.y + 1.35, this.player.z);
  }

  private findNearestVehicle(maxDist = 5.6): VehicleState | null {
    if (this.activeInterior) return null;
    let best: VehicleState | null = null;
    let bestDistNorm = 1;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const limit = v.spec.isAircraft || v.spec.isWatercraft ? Math.max(maxDist, 10.5) : maxDist;
      const dx = v.x - this.player.x;
      const dz = v.z - this.player.z;
      const d = Math.hypot(dx, dz);
      if (d < limit) {
        // the one the mission wants comes first
        const norm = (d / limit) * (v.id === this.step.markedVehicleId ? 0.35 : 1);
        if (norm < bestDistNorm) {
          bestDistNorm = norm;
          best = v;
        }
      }
    }
    return best;
  }

  private tryToggleVehicle() {
    if (this.activeInterior) {
      this.tryContextInteract();
      return;
    }
    if (this.mount) {
      this.tryMountOrDismount();
      return;
    }
    if (!this.player.drivenVehicleId && this.tryMountOrDismountNearby()) return;

    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) {
        v.isPlayerDriven = false;
        const exitX = v.x + Math.cos(v.heading) * (v.spec.isWatercraft || v.spec.isAircraft ? 3.1 : 2.3);
        const exitZ = v.z - Math.sin(v.heading) * (v.spec.isWatercraft || v.spec.isAircraft ? 3.1 : 2.3);
        const col = resolveCircleRectCollisions(exitX, exitZ, 0.55, this.buildings, this.props, this.spatialIndex);
        this.player.x = col.x;
        this.player.z = col.z;
        const exitInWater = this.activeInWater(col.x, col.z);
        this.player.y = exitInWater ? -0.74 : this.activeGroundY(col.x, col.z);
        this.player.vy = 0;
        if (v.spec.isAircraft && v.y > this.player.y + 6) {
          // bailing out: you keep the height, and the parachute opens
          this.player.y = v.y - 1.5;
          this.player.grounded = false;
          this.wasInWater = false;
          v.vy = 0;
        }
        this.prevGroundY = null;
        this.player.heading = v.heading;
        this.camState.yaw = v.heading;
      }
      if (this.rocketLaunchState) {
        this.rocketLaunchState = null;
      }
      this.flightLandingMode = false;
      this.player.drivenVehicleId = null;
      this.camState.driveYawOffset = 0;
      this.playerRig.group.visible = true;
      if (hasDoors(v)) this.audio.playCarDoor();
      this.emitHud();
    } else {
      const near = this.findNearestVehicle();
      if (near) {
        if (near.hasDriver && !near.driverEliminated) {
          if (near.spec.isAircraft || near.spec.isWatercraft) {
            // Instant boarding / hijack for planes and boats: eject pilot safely!
            near.driverEliminated = true;
            near.isNpcTraffic = false;
            near.isPoliceChaser = false;
            near.speed = Math.min(near.speed, 12);
            this.spawnVehicleDriverPed(near);
            this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 14);
            this.stuntBanner = near.spec.isAircraft
              ? `AIRCRAFT HIJACKED — CLEAR FOR TAKEOFF!`
              : `BOARDED ${near.spec.name.toUpperCase()}!`;
            this.stuntBannerTimer = 2.6;
          } else {
            // Carjack: yank the driver out and take the wheel straight away.
            near.driverEliminated = true;
            near.speed = Math.min(Math.abs(near.speed), 3) * Math.sign(near.speed || 1);
            near.lateralVel = 0;
            const existingDriver = this.peds.find((p) => p.linkedVehicleId === near.id && p.alive);
            if (!existingDriver) this.spawnVehicleDriverPed(near);
            const yanked = this.peds.find((p) => p.linkedVehicleId === near.id && p.alive);
            if (yanked) {
              // Thrown onto the road, then either flees or (if armed/police) fights back.
              yanked.staggerTimer = yanked.hostile ? 1.1 : 0;
              yanked.rig.group.rotation.x = 0;
              if (!yanked.hostile) {
                yanked.knockdownTimer = 1.7;
                yanked.fellForward = true;
                yanked.heading = near.heading + Math.PI / 2;
              }
              this.pedSay(yanked, yanked.hostile ? 'carjackAngry' : 'carjackScared');
            }
            this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (near.spec.isPolice ? 25 : 12));
            this.audio.playMeleeHit(true);
            this.camState.trauma = Math.min(1, this.camState.trauma + 0.16);
            this.stuntBanner = `CARJACKED ${near.spec.name.toUpperCase()}!`;
            this.stuntBannerTimer = 2.2;
          }
        }

        if (near.isNpcTraffic || near.spec.isPolice) {
          this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (near.spec.isPolice ? 28 : 14));
        }
        near.isNpcTraffic = false;
        near.isPoliceChaser = false;
        near.isPlayerDriven = true;
        this.player.drivenVehicleId = near.id;
        if (near.spec.spacecraftRole === 'rocket') {
          this.flightAutoHold = false;
          this.flightLandingMode = false;
          this.stuntBanner =
            this.realm === 'moon'
              ? 'RETURN ROCKET READY — PRESS [SPACE] OR LAUNCH BUTTON!'
              : 'ORBITAL ROCKET BOARDED — PRESS [SPACE] OR CLICK LAUNCH!';
          this.stuntBannerTimer = 3.2;
        } else if (near.spec.spacecraftRole === 'ufo') {
          this.flightAutoHold = true;
          this.flightLandingMode = false;
          this.stuntBanner = 'ALIEN SAUCER · [W] FLY · [SPACE] HOVER UP · [SHIFT] DOWN';
          this.stuntBannerTimer = 2.8;
        } else if (near.spec.spacecraftRole === 'rover') {
          this.stuntBanner = 'LUNAR ROVER — EXPLORE MOON CRATERS & ALIENS';
          this.stuntBannerTimer = 2.4;
        } else if (near.spec.isAircraft) {
          this.flightAutoHold = true;
          this.flightLandingMode = false;
          this.stuntBanner = `${near.spec.kind === 'jetliner' ? 'SKYBUS JET' : 'SKYHAWK'} · [W] FLY · [SPACE] UP · [V] LAND`;
          this.stuntBannerTimer = 2.8;
        }
        this.playerRig.group.visible = false;
        this.camState.driveYawOffset = 0;
        if (hasDoors(this.vehicles.find((q) => q.id === this.player.drivenVehicleId))) this.audio.playCarDoor();
        this.emitHud();
      } else {
        const nearBldg = this.findNearestEnterableBuilding();
        if (nearBldg) this.enterBuildingInterior(nearBldg);
      }
    }
  }

  private resolveActorWorldAndVehicles(
    x: number,
    z: number,
    radius: number,
  ): { x: number; z: number; hit: boolean } {
    if (this.activeInterior) {
      const s = this.activeInterior.stage;
      let outX = THREE.MathUtils.clamp(x, -s.halfW, s.halfW);
      let outZ = THREE.MathUtils.clamp(z, -s.halfD, s.halfD);

      if (s.obstacles) {
        const r = 0.32;
        for (let pass = 0; pass < 2; pass++) {
          for (const o of s.obstacles) {
            if (outX <= o.minX - r || outX >= o.maxX + r || outZ <= o.minZ - r || outZ >= o.maxZ + r) continue;
            const l = outX - (o.minX - r);
            const rt = o.maxX + r - outX;
            const n = outZ - (o.minZ - r);
            const f = o.maxZ + r - outZ;
            const least = Math.min(l, rt, n, f);
            if (least === l) outX = o.minX - r;
            else if (least === rt) outX = o.maxX + r;
            else if (least === n) outZ = o.minZ - r;
            else outZ = o.maxZ + r;
          }
        }
        outX = THREE.MathUtils.clamp(outX, -s.halfW, s.halfW);
        outZ = THREE.MathUtils.clamp(outZ, -s.halfD, s.halfD);
      } else if (this.activeInterior.shopType === 'bank') {
        // Bank teller counter on left side (X: -7.2..0.4, Z: -3.7..-1.9)
        if (outX > -7.2 && outX < 0.4 && outZ > -3.7 && outZ < -1.9) {
          if (Math.abs(outZ - -1.9) < Math.abs(outZ - -3.7)) outZ = -1.9;
          else outZ = -3.7;
        }
        // Vault steel partition walls at Z = -8.8 (-9.25..-8.35); central doorway (-2.05..2.05) opens once vaultOpen=true
        const inDoorGap = Math.abs(outX) <= 2.05;
        if (outZ > -9.25 && outZ < -8.35 && (!inDoorGap || !this.activeInterior.vaultOpen)) {
          if (Math.abs(outZ - -8.35) < Math.abs(outZ - -9.25)) outZ = -8.35;
          else outZ = -9.25;
        }
      } else {
        // Standard counter box collision ([-4.4..4.4] x [-6.0..-4.4])
        if (outX > -4.6 && outX < 4.6 && outZ > -6.2 && outZ < -4.2) {
          if (Math.abs(outZ - -4.2) < Math.abs(outZ - -6.2)) outZ = -4.2;
          else outZ = -6.2;
        }
      }
      return { x: outX, z: outZ, hit: outX !== x || outZ !== z };
    }

    let col = resolveCircleRectCollisions(x, z, radius, this.buildings, this.props, this.spatialIndex);
    for (const v of this.vehicles) {
      if (Math.abs(v.x - col.x) > 8 || Math.abs(v.z - col.z) > 8) continue;
      const vCol = resolveCircleVsVehicleOBB(col.x, col.z, radius, v);
      if (vCol.hit) {
        col = { x: vCol.x, z: vCol.z, hit: true };
      }
    }
    return col;
  }

  private checkAutoResprayGarages(activeDriven: VehicleState) {
    for (const b of this.buildings) {
      if (b.shopType !== 'garage') continue;
      const gx = b.doorX ?? (b.minX + b.maxX) * 0.5;
      const gz = b.doorZ ?? (b.minZ + b.maxZ) * 0.5;
      if (Math.hypot(activeDriven.x - gx, activeDriven.z - gz) < 11.5) {
        const lastUsed = this.garageCooldowns.get(b.id) ?? -99;
        if (this.elapsedSec - lastUsed < 14) continue;
        this.garageCooldowns.set(b.id, this.elapsedSec);

        const fee = Math.min(this.player.cash, 350);
        this.player.cash -= fee;
        activeDriven.health = 130;
        const newColor = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
        const rig = this.vehicleRigs.get(activeDriven.id);
        if (rig) rig.paintMat.color.setHex(newColor);
        this.player.wantedHeat = 0;
        this.player.wantedLevel = 0;
        this.audio.playPickup();
        this.stuntBanner = `${(b.label ?? 'AUTO RESPRAY').toUpperCase()}: REPAIRED & HEAT CLEARED!`;
        this.stuntBannerTimer = 2.8;
        break;
      }
    }
  }

  private stepSimulation(dt: number) {
    const gpIntent = mapGamepadGameplayIntent(
      this.mergedGamepad,
      this.pendingGamepadEdges,
      this.player.drivenVehicleId ? 'driving' : 'onfoot',
    );
    this.pendingGamepadEdges = {};

    // Gamepad Right-Stick Analog Camera Look
    if (Math.abs(gpIntent.lookYawRate) > 0.01 || Math.abs(gpIntent.lookPitchRate) > 0.01) {
      const lookSpeed = 2.65 * this.cameraSensitivity;
      if (this.player.drivenVehicleId) {
        this.camState.driveYawOffset -= gpIntent.lookYawRate * lookSpeed * dt;
      } else {
        this.camState.yaw -= gpIntent.lookYawRate * lookSpeed * dt;
      }
      this.camState.pitchOffset = THREE.MathUtils.clamp(
        this.camState.pitchOffset - gpIntent.lookPitchRate * 1.45 * this.cameraSensitivity * dt,
        -0.05,
        0.72,
      );
    }

    // One-shot keys + Gamepad edge actions
    if ((this.justPressed.has('KeyF') || gpIntent.enterVehiclePressed) && !this.spaceTrip) {
      this.audio.unlock();
      this.tryToggleVehicle();
    }
    if (this.justPressed.has('KeyE') || gpIntent.interactPressed) {
      this.audio.unlock();
      this.tryContextInteract();
    }
    if (this.justPressed.has('Digit1')) this.selectWeapon('fists');
    if (this.justPressed.has('Digit2')) this.selectWeapon('pistol');
    if (this.justPressed.has('Digit3')) this.selectWeapon('smg');
    if (this.justPressed.has('Digit4')) this.selectWeapon('shotgun');
    if (this.justPressed.has('Digit5')) this.selectWeapon('rifle');
    if (this.justPressed.has('Digit6')) this.selectWeapon('bomb');
    if (gpIntent.prevWeaponPressed) this.cycleWeapon(-1);
    if (gpIntent.nextWeaponPressed) this.cycleWeapon(1);
    if (gpIntent.lockTargetPressed) this.lockNearestFrontTarget();
    if ((this.justPressed.has('KeyK') || gpIntent.kickPressed) && !this.player.drivenVehicleId && !this.spaceTrip && this.phase === 'playing') this.attemptPlayerKick();
    if (this.justPressed.has('KeyC') || gpIntent.cycleCameraPressed) this.cycleCameraMode();
    if (this.justPressed.has('KeyT')) this.cycleTimeOfDay();
    if (gpIntent.dodgePressed && this.lockedTarget) {
      this.unlockTarget();
    } else if ((this.justPressed.has('KeyV') || gpIntent.dodgePressed) && !this.player.drivenVehicleId && this.player.dodgeTimer <= 0) {
      this.player.dodgeTimer = 0.24;
      const moveAng = this.player.heading + Math.PI * 0.5;
      this.player.dodgeDirX = Math.sin(moveAng);
      this.player.dodgeDirZ = Math.cos(moveAng);
      this.player.squashY = 0.85;
    } else if (this.justPressed.has('KeyV') && this.player.drivenVehicleId) {
      this.triggerAircraftLanding();
    }
    if (this.justPressed.has('KeyR') || gpIntent.toggleRadioPressed) this.toggleRadio();
    if (this.justPressed.has('KeyN') || gpIntent.nextRadioPressed) this.cycleRadioStation();
    if ((this.justPressed.has('KeyH') || gpIntent.hornPressed) && this.player.drivenVehicleId) {
      this.triggerHorn();
    }
    if ((this.justPressed.has('KeyL') || gpIntent.headlightsPressed) && this.player.drivenVehicleId) {
      const drivenVeh = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (drivenVeh?.spec.isAircraft) this.toggleFlightAutoHold();
      else this.toggleVehicleHeadlights();
    }
    if ((this.justPressed.has('KeyX') || gpIntent.sirenPressed) && this.player.drivenVehicleId) {
      this.toggleVehicleSiren();
    }
    this.justPressed.clear();

    if (this.stuntBannerTimer > 0) {
      this.stuntBannerTimer -= dt;
      if (this.stuntBannerTimer <= 0) this.stuntBanner = null;
    }
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.aimAnimTimer > 0) this.aimAnimTimer = Math.max(0, this.aimAnimTimer - dt);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 8);
    if (this.fightGuardTimer > 0) this.fightGuardTimer -= dt;
    if (this.meleeComboTimer > 0) {
      this.meleeComboTimer -= dt;
      if (this.meleeComboTimer <= 0) this.meleeStep = 0;
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.player.staggerTimer > 0) this.player.staggerTimer = Math.max(0, this.player.staggerTimer - dt);

    if (this.keysHeld.has('KeyQ')) {
      if (this.player.drivenVehicleId) this.camState.driveYawOffset += 1.9 * dt;
      else this.camState.yaw += 1.9 * dt;
    }

    let activeDriven: VehicleState | null = null;
    if (this.player.drivenVehicleId && !this.activeInterior) {
      activeDriven = this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null;
      if (activeDriven && activeDriven.destroyed) {
        this.tryToggleVehicle();
        activeDriven = null;
      }
    }

    const charProfile = CHARACTER_PROFILES[this.characterId];

    if (activeDriven) {
      const kbThrottle =
        (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
      const touchThrottle = (this.touchInput.gas ? 1 : 0) - (this.touchInput.brake ? 1 : 0);
      const throttle = THREE.MathUtils.clamp(kbThrottle + touchThrottle + gpIntent.throttle, -1, 1);

      const kbSteer =
        (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
        (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
      const touchSteer =
        (this.touchInput.steerLeft ? 1 : 0) -
        (this.touchInput.steerRight ? 1 : 0) -
        this.touchInput.moveX;
      const steer = THREE.MathUtils.clamp(kbSteer + touchSteer + gpIntent.steer, -1, 1);

      const heightLookup = this.realm === 'moon' ? moonGroundHeightAt : groundHeightAt;

      if (activeDriven.spec.spacecraftRole === 'rocket') {
        activeDriven.speed = 0;
        activeDriven.lateralVel = 0;
        activeDriven.angularVel = 0;
        activeDriven.pitchAngle = 0;
        activeDriven.rollAngle = 0;

        if (this.spaceTrip) {
          // Position is flown by the space-trip autopilot (updateSpaceTrip)
        } else if (this.rocketLaunchState?.active && this.rocketLaunchState.vehicleId === activeDriven.id) {
          this.rocketLaunchState.timer -= dt;
          activeDriven.y += 28 * dt;
          this.camState.trauma = Math.min(1, this.camState.trauma + dt * 1.4);
          this.emitRocketPlume(activeDriven, this.activeGroundY(activeDriven.x, activeDriven.z), dt);
          if (this.rocketLaunchState.timer <= 0) {
            const dest = this.rocketLaunchState.dest;
            activeDriven.y = this.activeGroundY(activeDriven.x, activeDriven.z);
            this.rocketLaunchState = null;
            this.travelToSpaceRealm(dest);
            return;
          }
        } else {
          activeDriven.y = this.activeGroundY(activeDriven.x, activeDriven.z);
          if (this.keysHeld.has('Space') || this.touchInput.gas || this.touchInput.jump || gpIntent.handbrake) {
            const st = this.currentStep();
            this.launchRocketTo(st?.kind === 'space' && st.realm !== this.realm ? st.realm : this.realm === 'moon' ? 'earth' : 'moon');
          }
        }
        this.player.x = activeDriven.x;
        this.player.y = activeDriven.y;
        this.player.z = activeDriven.z;
        this.player.heading = activeDriven.heading;
      } else {
        const handbrake =
          !activeDriven.spec.isAircraft &&
          (this.keysHeld.has('Space') || this.touchInput.handbrake || gpIntent.handbrake);
        this.playerBraking =
          handbrake || (throttle < -0.05 && activeDriven.speed > 1.2) || (throttle < -0.1 && Math.abs(activeDriven.speed) <= 1.2);

        if (this.autopilot && (!activeDriven.spec.isAircraft || activeDriven.spec.isSpacecraft)) this.autopilot = false;
        if (this.autopilot) {
          const tgt = this.getActiveWaypoint();
          const agl = activeDriven.y - this.activeGroundY(activeDriven.x, activeDriven.z);
          const dist = tgt ? Math.hypot(tgt.x - activeDriven.x, tgt.z - activeDriven.z) : 0;
          if (!tgt || dist < 1400 || Math.abs(steer) > 0.6) {
            this.autopilot = false;
            this.stuntBanner = tgt && dist < 1400 ? 'AUTOPILOT OFF · DESTINATION AHEAD · LAND WITH [V]' : 'AUTOPILOT OFF';
            this.stuntBannerTimer = 3;
          } else {
            const cruise = activeDriven.spec.kind === 'jetliner' ? 420 : 210;
            const want = Math.atan2(tgt.x - activeDriven.x, tgt.z - activeDriven.z);
            activeDriven.heading = dampAngle(activeDriven.heading, want, 0.8, dt);
            activeDriven.speed = THREE.MathUtils.damp(activeDriven.speed, cruise, 0.5, dt);
            activeDriven.x += Math.sin(activeDriven.heading) * activeDriven.speed * dt;
            activeDriven.z += Math.cos(activeDriven.heading) * activeDriven.speed * dt;
            const groundHere = Math.max(this.activeGroundY(activeDriven.x, activeDriven.z), 0);
            activeDriven.y = THREE.MathUtils.damp(activeDriven.y, Math.min(420, groundHere + 150), 0.6, dt);
            activeDriven.rollAngle = THREE.MathUtils.damp(activeDriven.rollAngle, 0, 2, dt);
            activeDriven.pitchAngle = THREE.MathUtils.damp(activeDriven.pitchAngle, 0, 2, dt);
            void agl;
          }
        }
        const res = this.autopilot ? null : stepVehiclePhysics(
          activeDriven,
          { throttle, steer, handbrake, assist: true, sensitivity: this.steerSensitivity },
          dt,
          this.buildings,
          this.props,
          this.spatialIndex,
          heightLookup,
        );
        if (this.realm === 'moon') {
          activeDriven.x = THREE.MathUtils.clamp(activeDriven.x, MOON_BOUNDS.minX + 20, MOON_BOUNDS.maxX - 20);
          activeDriven.z = THREE.MathUtils.clamp(activeDriven.z, MOON_BOUNDS.minZ + 20, MOON_BOUNDS.maxZ - 20);
        }

        if (this.autopilot) {
          this.player.airtime += dt;
        } else if (activeDriven.spec.isAircraft) {
          const climbInput =
            (this.keysHeld.has('Space') || this.keysHeld.has('KeyI') || this.touchInput.pitchUp || gpIntent.handbrake ? 1 : 0) -
            (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.keysHeld.has('KeyK') || this.touchInput.pitchDown ? 1 : 0);
          const targetGround = this.activeGroundY(activeDriven.x, activeDriven.z);
          const minFlightY = this.activeInWater(activeDriven.x, activeDriven.z) ? -0.35 : targetGround;
          const distGround = activeDriven.y - minFlightY;

          if (climbInput !== 0) {
            this.flightLandingMode = false;
          }

          if (this.flightLandingMode) {
            const vRef = activeDriven.spec.spacecraftRole === 'ufo' ? 14 : stallSpeed(activeDriven.spec) * 1.2;
            activeDriven.speed = Math.max(0, THREE.MathUtils.damp(activeDriven.speed, distGround > 1.5 ? vRef : 0, distGround > 1.5 ? 0.5 : 0.8, dt));
            // flare: the sink rate eases off as the ground comes up
            const sinkRate = -THREE.MathUtils.clamp(distGround * 0.42, 1.1, 11);
            const nextY = THREE.MathUtils.clamp(activeDriven.y + sinkRate * dt, minFlightY, 420);
            activeDriven.y = nextY;
            activeDriven.pitchAngle = THREE.MathUtils.damp(activeDriven.pitchAngle, nextY <= minFlightY + 0.35 ? 0 : distGround < 12 ? -0.09 : 0.05, 3, dt);
            activeDriven.rollAngle = THREE.MathUtils.damp(activeDriven.rollAngle, 0, 6, dt);
            if (nextY <= minFlightY + 0.35) {
              activeDriven.y = minFlightY;
              this.flightLandingMode = false;
              this.flightAutoHold = true;
              this.player.airtime = 0;
              this.stuntBanner = 'SAFE TOUCHDOWN — WELCOME BACK ON GROUND!';
              this.stuntBannerTimer = 2.4;
            }
          } else if (activeDriven.spec.spacecraftRole === 'ufo' || Math.abs(activeDriven.speed) > 3.5 || distGround > 0.8) {
            const plane = activeDriven.spec.spacecraftRole !== 'ufo';
            const vs = stallSpeed(activeDriven.spec);
            // on the runway, asking to climb opens the throttle
            if (climbInput > 0 && plane && distGround <= 0.8 && throttle <= 0) activeDriven.speed += activeDriven.spec.accel * 0.8 * dt;
            let autoClimb = 0;
            if (climbInput === 0) {
              if (distGround <= 0.8 && throttle > 0.2 && Math.abs(activeDriven.speed) > (plane ? vs * 1.25 : 14)) {
                autoClimb = 6.4;
              } else if (this.flightAutoHold && distGround > 0.8) {
                const lookDist = 32;
                const fwdX = activeDriven.x + Math.sin(activeDriven.heading) * lookDist;
                const fwdZ = activeDriven.z + Math.cos(activeDriven.heading) * lookDist;
                const nearX = activeDriven.x + Math.sin(activeDriven.heading) * 16;
                const nearZ = activeDriven.z + Math.cos(activeDriven.heading) * 16;
                const obFwd = resolveVehicleOBBvsBuildings(
                  fwdX,
                  fwdZ,
                  activeDriven.heading,
                  activeDriven.spec.width * 0.65,
                  activeDriven.spec.length * 0.65,
                  this.buildings,
                  [],
                  this.spatialIndex,
                  activeDriven.y,
                );
                const obNear = resolveVehicleOBBvsBuildings(
                  nearX,
                  nearZ,
                  activeDriven.heading,
                  activeDriven.spec.width * 0.65,
                  activeDriven.spec.length * 0.65,
                  this.buildings,
                  [],
                  this.spatialIndex,
                  activeDriven.y,
                );
                const aheadTerrain = Math.max(this.activeGroundY(fwdX, fwdZ), this.activeGroundY(nearX, nearZ));
                if (obFwd.hit || obNear.hit || aheadTerrain + 6 > activeDriven.y) {
                  autoClimb = 15.0;
                } else {
                  autoClimb = 0;
                }
              } else if (!this.flightAutoHold && distGround > 0.6) {
                autoClimb = -2.4;
              }
            }
            let climbRate = climbInput !== 0 ? climbInput * 24 : autoClimb;
            if (plane) {
              const va = Math.max(activeDriven.speed, 8);
              const airborne = distGround > 0.55;
              // The stick sets a flight path; the wing can only hold it with enough speed.
              const steepest = climbInput < 0 ? 0.5 : 0.36;
              const wanted = climbInput !== 0 ? climbInput * steepest : THREE.MathUtils.clamp(autoClimb / va, -0.3, 0.32);
              const lift = Math.min(1, (va / vs) ** 2) * Math.cos(activeDriven.rollAngle * 0.55);
              activeDriven.stalled = airborne && lift < 0.92 && va < vs;
              this.flightPath = THREE.MathUtils.damp(this.flightPath, activeDriven.stalled ? -0.42 : airborne || va > vs * 1.08 ? wanted : Math.min(0, wanted), 1.9, dt);
              // climbing costs speed, diving gives it back
              if (airborne) activeDriven.speed -= GRAVITY * Math.sin(this.flightPath) * 0.55 * dt;
              climbRate = Math.sin(this.flightPath) * va - (activeDriven.stalled ? (1 - lift) * 7 : 0);
              if (distGround < 0.2 && climbRate < 0) this.flightPath = climbRate = 0;
              if (activeDriven.stalled && this.stuntBannerTimer <= 0) {
                this.stuntBanner = 'STALL — ADD THROTTLE, NOSE DOWN';
                this.stuntBannerTimer = 0.6;
              }
            }
            const nextY = THREE.MathUtils.clamp(activeDriven.y + climbRate * dt, minFlightY, 420);
            if (plane && nextY <= minFlightY && distGround > 0.3 && climbRate < -9) {
              // hit hard: the gear takes the blow, and past that the airframe does
              const hit = -climbRate - 9;
              activeDriven.health = Math.max(0, activeDriven.health - Math.round(hit * 9));
              this.camState.trauma = Math.min(1, this.camState.trauma + 0.2 + hit * 0.05);
              this.audio.playCrash();
            }
            activeDriven.y = nextY;
            const alpha = plane && nextY > minFlightY + 0.4 ? THREE.MathUtils.clamp(0.2 * (vs / Math.max(activeDriven.speed, 12)) ** 2, 0, 0.2) : 0;
            const targetPitch = nextY <= minFlightY + 0.2 ? 0 : plane ? -this.flightPath - alpha : THREE.MathUtils.clamp(-climbRate * 0.015, -0.32, 0.26);
            activeDriven.pitchAngle = THREE.MathUtils.damp(activeDriven.pitchAngle, targetPitch, 4, dt);
            if (nextY <= minFlightY + 0.4) activeDriven.rollAngle = THREE.MathUtils.damp(activeDriven.rollAngle, 0, 5, dt);
            if (nextY > minFlightY + 0.5) {
              this.player.airtime += dt;
            } else {
              this.player.airtime = 0;
            }
          } else {
            activeDriven.y = minFlightY;
            activeDriven.rollAngle = THREE.MathUtils.damp(activeDriven.rollAngle, 0, 8, dt);
            this.player.airtime = 0;
          }
          this.wasInWater = this.activeInWater(activeDriven.x, activeDriven.z) && activeDriven.y <= 0.4;
        } else if (activeDriven.spec.isWatercraft) {
          this.floatOnWater(activeDriven, steer, dt);
          this.player.airtime = 0;
          this.wasInWater = true;
        } else {
          const targetGround = this.activeGroundY(activeDriven.x, activeDriven.z);
          const vehInWater = this.activeInWater(activeDriven.x, activeDriven.z) && activeDriven.y <= 0.45;
          if (vehInWater) {
            if (!this.wasInWater) {
              this.audio.playWaterSplash();
              for (let s = 0; s < 14; s++) {
                const ang = (s / 14) * Math.PI * 2;
                this.spawnParticle(
                  activeDriven.x,
                  -0.15,
                  activeDriven.z,
                  Math.cos(ang) * 5.2,
                  3.5 + Math.random() * 3.5,
                  Math.sin(ang) * 5.2,
                  s % 2 === 0 ? 0xe0f2fe : 0x38bdf8,
                  0.55,
                  0.65,
                );
              }
            }
            activeDriven.speed *= Math.max(0, 1 - 1.65 * dt);
            activeDriven.y = Math.max(this.water.heightAt(activeDriven.x, activeDriven.z) - 0.35, targetGround);
            if (Math.abs(activeDriven.speed) > 2.2 && Math.random() < 0.72) {
              this.spawnParticle(
                activeDriven.x - Math.sin(activeDriven.heading) * 1.4 + (Math.random() - 0.5) * 1.2,
                -0.18,
                activeDriven.z - Math.cos(activeDriven.heading) * 1.4 + (Math.random() - 0.5) * 1.2,
                (Math.random() - 0.5) * 2.8,
                2.2 + Math.random() * 1.8,
                (Math.random() - 0.5) * 2.8,
                0xbae6fd,
                0.48,
                0.52,
              );
            }
            activeDriven.vy = 0;
            activeDriven.airborne = false;
          } else {
            // Wheels follow the ground until it drops away faster than gravity can pull the car after it
            const grav = this.realm === 'moon' ? MOON_GRAVITY : GRAVITY;
            const prev = this.prevGroundY ?? targetGround;
            const rise = THREE.MathUtils.clamp((targetGround - prev) / Math.max(dt, 0.004), -40, 22);
            const wasAir = Boolean(activeDriven.airborne);
            activeDriven.vy -= grav * dt;
            const nextY = activeDriven.y + activeDriven.vy * dt;
            if (nextY <= targetGround + (wasAir ? 0 : 0.12)) {
              const impact = wasAir ? rise - activeDriven.vy : 0;
              activeDriven.y = targetGround;
              activeDriven.vy = wasAir ? Math.max(0, rise) : THREE.MathUtils.damp(activeDriven.vy + grav * dt, rise, 14, dt);
              activeDriven.airborne = false;
              if (wasAir) {
                activeDriven.suspV = (activeDriven.suspV ?? 0) - Math.min(3.2, impact * 0.32);
                this.camState.trauma = Math.min(1, this.camState.trauma + Math.min(0.5, impact * 0.035));
                if (impact > 4) {
                  this.audio.playCrash();
                  for (let i = 0; i < 10; i++) {
                    const an = (i / 10) * 6.283;
                    this.fx.emit('dust', activeDriven.x, targetGround + 0.2, activeDriven.z, Math.cos(an) * 5, 0.5, Math.sin(an) * 5, { size: 0.4, grow: 1.4, life: 1.6, color: this.dustColorAt(activeDriven.x, activeDriven.z) ?? 0xb5b0a8, alpha: 0.4 });
                  }
                }
                // a hard landing bends things
                if (impact > 11) activeDriven.health = Math.max(0, activeDriven.health - Math.round((impact - 11) * 6));
                if (this.player.airtime > 0.8) {
                  const bonus = Math.round(this.player.airtime * 380);
                  this.player.cash += bonus;
                  this.stuntBanner = `AIR STUNT +₵${bonus}`;
                  this.stuntBannerTimer = 2.6;
                  this.audio.playPickup();
                }
              }
              this.player.airtime = 0;
            } else {
              activeDriven.y = nextY;
              activeDriven.airborne = true;
              this.player.airtime += dt;
            }
            this.prevGroundY = targetGround;
          }
          if (vehInWater) this.prevGroundY = null;
          this.wasInWater = vehInWater;
        }
        if (res?.crashed) {
          this.camState.trauma = Math.min(1, this.camState.trauma + 0.48);
          this.audio.playCrash();
          this.spawnParticle(
            activeDriven.x,
            activeDriven.y + 0.6,
            activeDriven.z,
            (Math.random() - 0.5) * 6,
            4,
            (Math.random() - 0.5) * 6,
            0xfbbf24,
            0.35,
            0.45,
          );
        }
      }

      // crash feedback handled inside non-rocket branch

      this.player.x = activeDriven.x;
      this.player.y = activeDriven.y;
      this.player.z = activeDriven.z;
      this.player.heading = activeDriven.heading;

      this.checkAutoResprayGarages(activeDriven);
    } else {
      this.playerBraking = false;
      if (Math.hypot(this.player.x - this.footX, this.player.z - this.footZ) > 4) this.footSpeed = 0; // moved by something else
      // On-Foot Movement (Works both Outdoors AND Inside 3D Building Interiors!)
      if (this.realm === 'iss' && !this.activeInterior) {
        this.stepZeroG(dt);
      } else if (this.player.dodgeTimer > 0) {
        this.player.dodgeTimer -= dt;
        const dodgeSpeed = 13.8 * charProfile.speedMult;
        const col = this.resolveActorWorldAndVehicles(
          this.player.x + this.player.dodgeDirX * dodgeSpeed * dt,
          this.player.z + this.player.dodgeDirZ * dodgeSpeed * dt,
          0.48,
        );
        this.player.x = col.x;
        this.player.z = col.z;
        this.player.speed = dodgeSpeed;
      } else {
        const kbForward =
          (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
          (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
        const kbStrafe =
          (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
          (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0);

        const gpForward = this.mergedGamepad.leftY;
        const gpStrafe = this.mergedGamepad.leftX;
        const forwardInput = THREE.MathUtils.clamp(kbForward + this.touchInput.moveY + gpForward, -1, 1);
        const strafeInput = THREE.MathUtils.clamp(kbStrafe + this.touchInput.moveX + gpStrafe, -1, 1);
        const analogMag = Math.max(
          Math.hypot(this.touchInput.moveX, this.touchInput.moveY),
          Math.hypot(gpStrafe, gpForward),
        );

        const sprinting =
          this.keysHeld.has('ShiftLeft') ||
          this.keysHeld.has('ShiftRight') ||
          this.touchInput.sprint ||
          this.mergedGamepad.buttons.l3 ||
          analogMag > 0.82;
        const mountInfo = this.mount ? speciesInfo(this.mount.species) : null;
        const canSprint = sprinting && (this.player.stamina > 4 || Boolean(mountInfo));
        const inVoltaNow = !this.activeInterior && this.activeInWater(this.player.x, this.player.z);
        const moveSpeed = mountInfo
          ? canSprint
            ? mountInfo.run
            : Math.max(mountInfo.walk * 2, mountInfo.run * 0.38)
          : inVoltaNow
            ? (canSprint ? 2.4 : 1.5) * charProfile.speedMult
            : (canSprint ? 6.6 : 3.0) * charProfile.speedMult;

        if (Math.abs(forwardInput) > 0.05 || Math.abs(strafeInput) > 0.05) {
          if (canSprint && !mountInfo) this.player.stamina = Math.max(0, this.player.stamina - dt * 18);
          else this.player.stamina = Math.min(100, this.player.stamina + dt * 16);

          const moveAngle = computeCameraRelativeMoveAngle(this.camState.yaw, forwardInput, strafeInput);
          const inputStrength = Math.min(1, Math.hypot(forwardInput, strafeInput));
          // uphill is slow going, and very steep ground is a scramble
          let grade = 0;
          if (!this.activeInterior && this.realm !== 'iss') {
            const here = this.activeGroundY(this.player.x, this.player.z);
            grade = (this.activeGroundY(this.player.x + Math.sin(moveAngle) * 1.2, this.player.z + Math.cos(moveAngle) * 1.2) - here) / 1.2;
          }
          const wantSpeed = moveSpeed * inputStrength * (grade > 0 ? Math.max(0.28, 1 - grade * 0.62) : 1 + Math.max(-0.25, grade * 0.2));
          this.footSpeed = ramp(Math.min(this.footSpeed, moveSpeed * 1.3), wantSpeed, (mountInfo ? 9 : 15) * dt, 24 * dt);
          this.footDir = moveAngle;
          const activeSpeed = this.footSpeed;
          const vx = Math.sin(moveAngle) * activeSpeed;
          const vz = Math.cos(moveAngle) * activeSpeed;

          const col = this.resolveActorWorldAndVehicles(
            this.player.x + vx * dt,
            this.player.z + vz * dt,
            0.48,
          );
          if (!this.activeInterior) {
            if (this.realm === 'iss') {
              this.player.x = THREE.MathUtils.clamp(col.x, ISS_BOUNDS.minX, ISS_BOUNDS.maxX);
              this.player.z = THREE.MathUtils.clamp(col.z, ISS_BOUNDS.minZ, ISS_BOUNDS.maxZ);
            } else if (this.realm === 'moon') {
              this.player.x = THREE.MathUtils.clamp(col.x, MOON_BOUNDS.minX + 20, MOON_BOUNDS.maxX - 20);
              this.player.z = THREE.MathUtils.clamp(col.z, MOON_BOUNDS.minZ + 20, MOON_BOUNDS.maxZ - 20);
            } else {
              this.player.x = col.x;
              this.player.z = col.z;
            }
          } else {
            this.player.x = col.x;
            this.player.z = col.z;
          }
          this.player.speed = activeSpeed;
          this.player.heading = dampAngle(this.player.heading, moveAngle, mountInfo ? 4 : 14, dt);

          const strideBefore = Math.floor(this.player.walkCycle / Math.PI + 0.5);
          this.player.walkCycle += activeSpeed * dt * (inVoltaNow ? 3.2 : strideOf(this.playerRig, activeSpeed));
          // a step is heard as each foot lands
          if (Math.floor(this.player.walkCycle / Math.PI + 0.5) !== strideBefore && this.player.grounded) {
            if (!inVoltaNow) this.audio.playFootstep(this.stepGroundAt(this.player.x, this.player.z), canSprint);
            if (canSprint && !this.activeInterior && !inVoltaNow) {
              this.spawnParticle(
                this.player.x + (Math.random() - 0.5) * 0.3,
                this.player.y + 0.08,
                this.player.z + (Math.random() - 0.5) * 0.3,
                (Math.random() - 0.5) * 0.9,
                0.5 + Math.random() * 0.4,
                (Math.random() - 0.5) * 0.9,
                0x94a3b8,
                0.28,
                0.32,
              );
            }
          }
        } else {
          // a step or so to pull up
          this.footSpeed = ramp(this.footSpeed, 0, 0, (mountInfo ? 10 : 24) * dt);
          if (this.footSpeed > 0.3) {
            const col = this.resolveActorWorldAndVehicles(
              this.player.x + Math.sin(this.footDir) * this.footSpeed * dt,
              this.player.z + Math.cos(this.footDir) * this.footSpeed * dt,
              0.48,
            );
            this.player.x = col.x;
            this.player.z = col.z;
            this.player.walkCycle += this.footSpeed * dt * (inVoltaNow ? 3.2 : strideOf(this.playerRig, this.footSpeed));
          } else this.footSpeed = 0;
          this.player.speed = this.footSpeed;
          this.player.stamina = Math.min(100, this.player.stamina + dt * 19);
        }
      }

      this.footX = this.player.x;
      this.footZ = this.player.z;
      if (this.mount) {
        const a = this.mount;
        if (a.dead || a.hidden || this.realm !== 'earth' || this.activeInterior) {
          a.ridden = false;
          this.mount = null;
        } else {
          a.x = this.player.x;
          a.z = this.player.z;
          a.heading = this.player.heading;
          a.speed = this.player.speed;
          // trample anything small underfoot at a gallop
          if (a.speed > 6) this.countryside.wildlife.damageRadius(a.x + Math.sin(a.heading) * 1.2, a.z + Math.cos(a.heading) * 1.2, 0.6, 30);
        }
      }
      if ((this.keysHeld.has('Space') || this.touchInput.jump || this.mergedGamepad.buttons.a) && this.player.grounded && this.realm !== 'iss') {
        this.player.vy = this.realm === 'moon' ? 2.7 : 4.7;
        this.player.grounded = false;
        this.player.squashY = 1.18;
      }

      const rawGroundY = this.activeInterior ? 0 : this.activeGroundY(this.player.x, this.player.z);
      const inWater = !this.activeInterior && this.activeInWater(this.player.x, this.player.z);
      const groundY = inWater ? Math.max(rawGroundY, this.water.heightAt(this.player.x, this.player.z) - 0.38) : rawGroundY;
      if (inWater && !this.wasInWater) {
        this.audio.playWaterSplash();
        for (let s = 0; s < 12; s++) {
          const ang = (s / 12) * Math.PI * 2;
          this.spawnParticle(
            this.player.x,
            -0.25,
            this.player.z,
            Math.cos(ang) * 3.4,
            2.6 + Math.random() * 2.5,
            Math.sin(ang) * 3.4,
            s % 2 === 0 ? 0xe0f2fe : 0x38bdf8,
            0.42,
            0.55,
          );
        }
      }
      if (inWater && this.player.speed > 1.2 && Math.random() < 0.48) {
        this.spawnParticle(
          this.player.x + (Math.random() - 0.5) * 0.7,
          -0.28,
          this.player.z + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 1.6,
          1.4 + Math.random() * 1.2,
          (Math.random() - 0.5) * 1.6,
          0xbae6fd,
          0.32,
          0.45,
        );
      }
      this.wasInWater = inWater;

      const footGrav = this.realm === 'moon' ? MOON_GRAVITY : GRAVITY;
      if (this.realm === 'iss' && !this.activeInterior) {
        // weightless: stepZeroG has already moved the player
      } else if (!this.player.grounded || this.player.y > groundY) {
        this.player.vy -= footGrav * dt;
        const drop = this.player.y - groundY;
        if (this.realm === 'earth' && !this.activeInterior && !this.parachute && drop > 22 && this.player.vy < -13) this.openParachute();
        if (this.parachute) this.player.vy = THREE.MathUtils.damp(this.player.vy, -5.2, 2.6, dt);
        else this.player.vy = Math.max(-54, this.player.vy); // terminal velocity
        // stepping down a slope is not falling
        if (this.player.grounded && drop < 0.45 && this.player.vy <= 0) this.player.y = groundY;
        else this.player.y += this.player.vy * dt;
        if (this.player.y <= groundY) {
          const impact = -this.player.vy;
          this.closeParachute();
          if (impact > 10.5 && !inWater && this.realm === 'earth') {
            // more than about 5.5 m: it hurts, and from high enough it kills
            this.player.health = Math.max(0, this.player.health - Math.round((impact - 10) ** 1.7 * 2.2));
            this.camState.trauma = Math.min(1, this.camState.trauma + 0.4);
            this.audio.playMeleeHit(true);
          }
          this.player.y = groundY;
          this.player.vy = 0;
          this.player.grounded = true;
          this.player.squashY = 0.82;
          if (inWater) this.audio.playWaterSplash();
        }
      } else {
        this.player.y = groundY;
      }
      this.player.squashY += (1 - this.player.squashY) * Math.min(1, 14 * dt);

      // Walk onto exit door mat inside building interior -> smooth exit
      if (this.activeInterior) {
        const s = this.activeInterior.stage;
        if (this.player.z > s.exitZ + 0.15 && Math.abs(this.player.x) < 1.8) {
          this.exitCurrentInterior(true);
          return;
        }
      }

      const wantsFire =
        this.keysHeld.has('KeyG') ||
        this.keysHeld.has('KeyJ') ||
        this.rightMouseFire ||
        this.fireButtonHeld ||
        this.triggerTapFire ||
        gpIntent.fireHeld;
      this.triggerTapFire = false;
      if (wantsFire && this.fireCooldown <= 0) {
        this.attemptPlayerFire();
      }
    }

    if (activeDriven && activeDriven.spec.spacecraftRole !== 'rocket' && !this.spaceTrip) {
      const firing = this.keysHeld.has('KeyG') || this.keysHeld.has('KeyJ') || this.rightMouseFire || this.fireButtonHeld || gpIntent.vehicleFireHeld;
      if (firing && this.fireCooldown <= 0) this.fireFromVehicle(activeDriven);
    }

    // Out of the fight for a few seconds, you get your breath back
    if (this.elapsedSec - this.lastHurtSec > 5 && this.player.health < this.player.maxHealth * 0.6) {
      this.player.health = Math.min(this.player.maxHealth * 0.6, this.player.health + dt * 9);
    }

    if (this.lastDamagedTarget) {
      this.lastDamagedTarget.timer -= dt;
      if (this.lastDamagedTarget.timer <= 0) {
        this.lastDamagedTarget = null;
      }
    }

    if (this.activeInterior) {
      this.stepActiveInterior(dt);
      // Keep audio quiet indoors (no street sirens/engine)
      this.placeEar();
      this.listenAround(dt, null);
      this.audio.updateContinuous(false, 0, false, [], false, this.elapsedSec);
      return;
    }

    // Stream world terrain & nearby buildings and keep ambient citizens/traffic alive near the player
    if (this.realm === 'earth') {
      this.streamWorldAround(this.player.x, this.player.z);
    } else if (this.realm === 'moon') {
      this.rebuildMoonTerrain(this.player.x, this.player.z);
    }
    this.recycleAmbientCrowdAround(this.player.x, this.player.z);
    if (this.countryside) {
      if (this.realm === 'earth' && !this.petsAssigned) this.assignPetDogs();
      const threat = activeDriven ? Math.abs(activeDriven.speed) : Math.abs(this.player.speed) * 1.5;
      this.countryside.wildlife.update(dt, this.player.x, this.player.z, threat, this.elapsedSec, this.realm === 'earth');
      this.stepPlayerPet(dt);
      if (activeDriven && this.realm === 'earth' && Math.abs(activeDriven.speed) > 5 && !activeDriven.spec.isWatercraft) {
        const groundHere = this.activeGroundY(activeDriven.x, activeDriven.z);
        if (activeDriven.y - groundHere < 2.5) {
          const hit = this.countryside.wildlife.damageRadius(
            activeDriven.x,
            activeDriven.z,
            Math.max(activeDriven.spec.width, activeDriven.spec.length) * 0.45,
            Math.abs(activeDriven.speed) * 9,
          );
          if (hit.length) {
            this.audio.playCrash();
            this.camState.trauma = Math.min(1, this.camState.trauma + 0.15 * hit.length);
            // big animals stop you dead
            for (const a of hit) {
              const h = speciesInfo(a.species).height;
              if (h > 1.4) {
                activeDriven.speed *= 0.45;
                activeDriven.health = Math.max(1, activeDriven.health - Math.round(h * 8));
              }
            }
          }
        }
      }
    }

    // Step Peds, Combat, Drops & Projectiles
    this.stepPedsAndCombat(dt, activeDriven);
    if (this.phase !== 'playing') return;

    // Step All Vehicles (AI Traffic across 6 cities, Chasers, Smoke/Explosions)
    let policeClose = false;
    this.settleTick++;
    for (const v of this.vehicles) {
      {
        const d = Math.hypot(v.x - this.player.x, v.y - this.player.y, v.z - this.player.z);
        if (d < 160 && !this.activeInterior) this.emitVehicleFx(v, dt, v.isPlayerDriven ? 1 : d < 60 ? 0.8 : 0.4);
      }
      if (!v.isPlayerDriven) this.settleVehicle(v, dt);
      if (v.destroyed) {
        v.respawnTimer -= dt;
        if (v.respawnTimer <= 0) {
          v.destroyed = false;
          v.health = 130;
          v.driverEliminated = !v.hasDriver;
          v.driverHp = v.driverPersonality === 'police' ? 140 : v.driverPersonality === 'armed' ? 120 : 90;
          const rig = this.vehicleRigs.get(v.id);
          if (rig) rig.paintMat.color.setHex(v.spec.bodyColor);
        }
        continue;
      }

      if (!v.isPlayerDriven && v.scripted && v.scripted !== 'marked') {
        this.director.stepVehicle(v, dt);
        if (v.spec.isPolice) v.sirenPhase += dt * 10;
        continue;
      }
      if (!v.isPlayerDriven) {
        if (v.isNpcTraffic && v.hasDriver && !v.driverEliminated) {
          if (v.spec.isAircraft) {
            // Real Scheduled Airliner & Propeller Flight Cycle: Runway Roll -> Climb -> Sky Cruise -> Touchdown
            const kumasiAir = relocateCorePoint(-560, 190);
            const baseAirport = v.id.startsWith('kumasi-')
              ? { cx: kumasiAir.x, cz: kumasiAir.z, rx: 145, rz: 210 }
              : { cx: 480, cz: -40, rx: 220, rz: 265 };
            const cycleLen = 40;
            const phaseT = (this.elapsedSec + (v.npcTargetIdx ?? 0) * 14) % cycleLen;
            let tx = baseAirport.cx;
            let tz = baseAirport.cz;
            let alt = 0;
            let spd = 28;
            let bank = 0;

            if (phaseT < 7) {
              // Runway acceleration & liftoff along runway centerline
              const u = phaseT / 7;
              tx = baseAirport.cx;
              tz = baseAirport.cz + 140 - u * 310;
              spd = 12 + u * 44;
              alt = Math.max(0, (u - 0.55) * 44);
            } else if (phaseT < 31) {
              // Airborne scenic sky loop above the city
              const u = (phaseT - 7) / 24;
              const ang = u * Math.PI * 2;
              tx = baseAirport.cx + Math.sin(ang) * baseAirport.rx;
              tz = baseAirport.cz - 170 + (1 - Math.cos(ang)) * baseAirport.rz;
              spd = v.spec.kind === 'jetliner' ? 54 : 44;
              alt = 44 + Math.sin(u * Math.PI) * 14;
              bank = 0.28;
            } else {
              // Final approach & landing back onto open runway
              const u = (phaseT - 31) / 9;
              tx = baseAirport.cx;
              tz = baseAirport.cz + 230 - u * 90;
              spd = 36 - u * 24;
              alt = Math.max(0, (1 - u) * 38);
            }
            const dx = tx - v.x;
            const dz = tz - v.z;
            const targetH = Math.hypot(dx, dz) > 1 ? Math.atan2(dx, dz) : v.heading;
            v.heading = dampAngle(v.heading, targetH, 2.2, dt);
            v.speed = THREE.MathUtils.damp(v.speed, spd, 3, dt);
            v.x += Math.sin(v.heading) * v.speed * dt;
            v.z += Math.cos(v.heading) * v.speed * dt;
            const targetY = groundHeightAt(v.x, v.z) + alt;
            const prevY = v.y;
            v.y = THREE.MathUtils.damp(v.y, targetY, 2.8, dt);
            v.pitchAngle = THREE.MathUtils.clamp(-(v.y - prevY) / Math.max(0.01, dt) * 0.012, -0.22, 0.22);
            v.rollAngle = THREE.MathUtils.damp(v.rollAngle, bank, 2.5, dt);
            v.wheelSpin += (v.speed * dt) / 0.35;
          } else if (v.spec.isWatercraft) {
            // Live Volta River Cruises (Speedboats & Ferries gliding north-south with wake spray)
            const dir = Math.sin(this.elapsedSec * 0.045 + (v.npcTargetIdx ?? 0) * Math.PI) >= 0 ? 1 : -1;
            const targetZ = dir > 0 ? 155 : -240;
            const laneOff = (v.npcTargetIdx ?? 0) % 2 === 0 ? -9 : 9;
            const riverX = 245 + Math.sin(v.z * 0.012) * 16 + laneOff;
            const dx = riverX - v.x;
            const dz = targetZ - v.z;
            const desiredH = Math.atan2(dx, dz);
            v.heading = dampAngle(v.heading, desiredH, 3.0, dt);
            v.speed = THREE.MathUtils.damp(v.speed, v.spec.kind === 'ship' ? 9.5 : 14.5, 2.5, dt);
            v.x += Math.sin(v.heading) * v.speed * dt;
            v.z += Math.cos(v.heading) * v.speed * dt;
            this.floatOnWater(v, 0, dt);
          } else {
            const way = this.trafficWayOf(v);
            const n = way.route.length;
            // Hold the lane: aim a little way ahead along it, round the next corner if need be
            let from = way.route[(way.at + n - 1) % n];
            let to = way.route[way.at % n];
            let lx = to[0] - from[0];
            let lz = to[1] - from[1];
            let len = Math.hypot(lx, lz) || 1;
            let along = ((v.x - from[0]) * lx + (v.z - from[1]) * lz) / len;
            if (along > len - 3) {
              way.at = (way.at + 1) % n;
              from = to;
              to = way.route[way.at];
              lx = to[0] - from[0];
              lz = to[1] - from[1];
              len = Math.hypot(lx, lz) || 1;
              along = Math.max(0, ((v.x - from[0]) * lx + (v.z - from[1]) * lz) / len);
            }
            const left = len - along;
            const after = way.route[(way.at + 1) % n];
            const al = Math.hypot(after[0] - to[0], after[1] - to[1]) || 1;
            const bend = Math.acos(THREE.MathUtils.clamp((lx * (after[0] - to[0]) + lz * (after[1] - to[1])) / (len * al), -1, 1));
            let ahead = 5 + Math.abs(v.speed) * 0.55;
            let ax = from[0] + (lx / len) * Math.min(len, Math.max(0, along) + ahead);
            let az = from[1] + (lz / len) * Math.min(len, Math.max(0, along) + ahead);
            ahead -= left;
            if (ahead > 0) {
              ax = to[0] + ((after[0] - to[0]) / al) * Math.min(al, ahead);
              az = to[1] + ((after[1] - to[1]) / al) * Math.min(al, ahead);
            }
            if (this.elapsedSec < (v.aroundUntil ?? 0)) {
              // swing out towards the middle of the road and past
              const nx = lz / len;
              const nz = -lx / len;
              const out = distanceToNearestRoadEdge(v.x + nx * 1.5, v.z + nz * 1.5) < distanceToNearestRoadEdge(v.x - nx * 1.5, v.z - nz * 1.5) ? 3 : -3;
              ax += nx * out;
              az += nz * out;
            }
            const dx = ax - v.x;
            const dz = az - v.z;
            const desiredHeading = Math.atan2(dx, dz);
            let diff = desiredHeading - v.heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const steer = THREE.MathUtils.clamp(diff * 1.85, -1, 1);
            const aiHeightFn = this.realm === 'moon' ? moonGroundHeightAt : groundHeightAt;
            // City traffic keeps to about 45-60 km/h and slows for sharp turns.
            const top = (12.5 + ((v.npcTargetIdx ?? 0) % 4) * 1.2) * (1 - Math.min(0.7, Math.abs(diff) * 0.7));
            // brake in good time for a sharp corner or the turn at the end of the road
            let cruise = bend > 0.5 ? Math.min(top, (bend > 2 ? 3.2 : 5) + Math.max(0, left - 4) * 0.4) : top;
            // keep a gap to whatever is going the same way in front
            const fx = Math.sin(v.heading);
            const fz = Math.cos(v.heading);
            for (const o of this.vehicles) {
              if (o === v || Math.abs(o.x - v.x) > 22 || Math.abs(o.z - v.z) > 22 || Math.abs(o.y - v.y) > 4) continue;
              const f = (o.x - v.x) * fx + (o.z - v.z) * fz;
              const side = Math.abs((o.x - v.x) * fz - (o.z - v.z) * fx);
              const same = Math.sin(o.heading) * fx + Math.cos(o.heading) * fz;
              if (f < 1 || side > 1.9 || same < 0.3) continue;
              const gap = f - (o.spec.length + v.spec.length) / 2 - 1.6;
              cruise = Math.min(cruise, Math.max(0, gap * 0.9 + Math.max(0, o.speed) * 0.8));
            }
            const dP = Math.hypot(v.x - this.player.x, v.z - this.player.z);
            const scared = this.elapsedSec < (v.panicUntil ?? 0);
            const around = this.elapsedSec < (v.aroundUntil ?? 0);
            if (scared) cruise *= 1.6;
            if (dP < 130) {
              // stop for people in the road, and for anything standing across it
              let stop = Infinity;
              let person = false;
              const inPath = (x: number, z: number, half: number, deep: number) => {
                const f = (x - v.x) * fx + (z - v.z) * fz;
                if (f < 0.5 || f > 26) return Infinity;
                const side = Math.abs((x - v.x) * fz - (z - v.z) * fx);
                return side < v.spec.width / 2 + half ? f - v.spec.length / 2 - deep : Infinity;
              };
              if (!this.player.drivenVehicleId && Math.abs(this.player.y - v.y) < 3) {
                const g = inPath(this.player.x, this.player.z, 0.55, 1.9);
                if (g < stop) {
                  stop = g;
                  person = true;
                }
              }
              for (const p of this.peds) {
                if (!p.alive || Math.abs(p.x - v.x) > 27 || Math.abs(p.z - v.z) > 27) continue;
                const g = inPath(p.x, p.z, 0.5, 1.9);
                if (g < stop) {
                  stop = g;
                  person = true;
                }
              }
              for (const o of this.vehicles) {
                if (o === v || Math.abs(o.speed) > 1.5 || Math.abs(o.x - v.x) > 27 || Math.abs(o.z - v.z) > 27 || Math.abs(o.y - v.y) > 4) continue;
                const across = Math.abs(Math.sin(o.heading) * fz - Math.cos(o.heading) * fx);
                const g = inPath(o.x, o.z, (o.spec.width * (1 - across) + o.spec.length * across) / 2 + 0.1, (o.spec.length * (1 - across) + o.spec.width * across) / 2 + 1.2);
                if (g < stop) {
                  stop = g;
                  person = false;
                }
              }
              if (stop < Infinity && !(around && !person)) cruise = Math.min(cruise, Math.max(0, stop * (person ? 0.75 : 0.9)));
              // held up: hoot, then find a way past
              if (stop < 5 && Math.abs(v.speed) < 1) v.heldFor = (v.heldFor ?? 0) + dt;
              else if (stop > 8 || Math.abs(v.speed) > 2) v.heldFor = 0;
              if ((v.heldFor ?? 0) > 1.4 && this.elapsedSec - (v.hootAt ?? -99) > 4.5 && dP < 60) {
                v.hootAt = this.elapsedSec + Math.random() * 2;
                this.audio.playHorn(THREE.MathUtils.clamp(1 - dP / 60, 0.05, 0.8) * 0.7, 0.85 + ((v.npcTargetIdx ?? 0) % 5) * 0.07);
              }
              if ((v.heldFor ?? 0) > 3.6) {
                // back off a little first, so there is room to swing out
                v.backUntil = this.elapsedSec + 1.5;
                v.aroundUntil = this.elapsedSec + 5.4;
                v.heldFor = 0;
              }
              if (around) cruise = stop < 0.4 ? 0 : THREE.MathUtils.clamp(cruise, 2.6, 5);
            }
            const backing = this.elapsedSec < (v.backUntil ?? 0);
            stepVehiclePhysics(
              v,
              { throttle: backing ? (v.speed > -2.6 ? -0.6 : 0) : v.speed < cruise ? 0.7 : v.speed > cruise + 4 ? -0.7 : v.speed > cruise + 1 || (cruise < 0.3 && v.speed > 0.2) ? -0.3 : 0, steer: backing ? 0 : steer, handbrake: false },
              dt,
              this.buildings,
              this.props,
              this.spatialIndex,
              aiHeightFn,
            );
          }
        } else if (v.spec.isPolice && this.player.wantedLevel > 0 && v.hasDriver && !v.driverEliminated) {
          v.isPoliceChaser = true;
          const pd = Math.hypot(this.player.x - v.x, this.player.z - v.z);
          if (pd < 55) policeClose = true;
          const tgt = this.copTarget();
          const dx = tgt.x - v.x;
          const dz = tgt.z - v.z;
          const dist = tgt.live ? pd : Math.max(pd, Math.hypot(dx, dz));
          if (dist < 260) {
            const desiredHeading = Math.atan2(dx, dz);
            let diff = desiredHeading - v.heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const steer = THREE.MathUtils.clamp(diff * 2.4, -1, 1);
            const chaseHeightFn = this.realm === 'moon' ? moonGroundHeightAt : groundHeightAt;
            stepVehiclePhysics(
              v,
              { throttle: dist > 8.5 ? 0.92 : 0.05, steer, handbrake: false },
              dt,
              this.buildings,
              this.props,
              this.spatialIndex,
              chaseHeightFn,
            );
          }
          v.sirenPhase += dt * 10;
        } else {
          v.isPoliceChaser = false;
          if (v.spec.isWatercraft) {
            if (Math.abs(v.speed) > 0.1 || Math.abs(v.lateralVel) > 0.1) {
              stepVehiclePhysics(
                v,
                { throttle: 0, steer: 0, handbrake: true },
                dt,
                this.buildings,
                this.props,
                this.spatialIndex,
              );
            }
            if (Math.abs(v.x - this.player.x) + Math.abs(v.z - this.player.z) < 400) this.floatOnWater(v, 0, dt);
          } else if (v.spec.isAircraft && v.y > this.activeGroundY(v.x, v.z) + 1.2) {
            // nobody at the controls: it noses over and comes down
            v.vy = Math.max(-55, v.vy - GRAVITY * 0.7 * dt);
            v.x += Math.sin(v.heading) * v.speed * dt;
            v.z += Math.cos(v.heading) * v.speed * dt;
            v.y += v.vy * dt;
            v.pitchAngle = Math.min(1.1, v.pitchAngle + dt * 0.35);
            v.rollAngle += dt * 0.5;
            const gy = this.activeGroundY(v.x, v.z);
            if (v.y <= gy + 0.5) {
              v.y = gy;
              v.vy = v.pitchAngle = v.rollAngle = 0;
              this.explodeVehicle(v);
            }
          } else if (Math.abs(v.speed) > 0.1 || Math.abs(v.lateralVel) > 0.1) {
            const coastHeightFn = this.realm === 'moon' ? moonGroundHeightAt : groundHeightAt;
            stepVehiclePhysics(
              v,
              { throttle: 0, steer: 0, handbrake: true },
              dt,
              this.buildings,
              this.props,
              this.spatialIndex,
              coastHeightFn,
            );
          }
        }
      }
    }

    // 2-Pass Pairwise OBB-vs-OBB Vehicle Collision Solver (with broadphase distance early-out for ultra-fast FPS!)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        if (a.destroyed) continue;
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          if (b.destroyed) continue;
          if (Math.abs(a.x - b.x) > 8.5 || Math.abs(a.z - b.z) > 8.5) continue;
          // a plane overhead never touches the traffic below it
          if (a.y > b.y + b.spec.height + 0.3 || b.y > a.y + a.spec.height + 0.3) continue;
          const col = resolveVehicleOBBvsOBB(a, b);
          if (col.hit && iter === 0 && col.impactSpeed > 7) {
            const involvesPlayer = a.isPlayerDriven || b.isPlayerDriven;
            if (involvesPlayer) {
              this.camState.trauma = Math.min(1, this.camState.trauma + Math.min(0.55, col.impactSpeed * 0.02));
              this.audio.playCrash();
              const other = a.isPlayerDriven ? b : a;
              // ordinary fender-benders are not a crime; ramming a police car when you are clean is
              if (other.spec.isPolice && this.player.wantedLevel === 0) {
                this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 14);
              }
            }
            // traffic fender-benders dent cars but never blow them up on their own
            const floorHp = (v: VehicleState) => (involvesPlayer || v.isPoliceChaser ? 0 : 1);
            const dent = (v: VehicleState) => (v.scripted === 'rival' || v.scripted === 'ally' ? 0 : v.scripted === 'marked' ? 0.3 : 0.6);
            a.health = Math.max(floorHp(a), a.health - Math.round(col.impactSpeed * dent(a)));
            b.health = Math.max(floorHp(b), b.health - Math.round(col.impactSpeed * dent(b)));
            if (a.health <= 0 && !a.destroyed) this.explodeVehicle(a);
            if (b.health <= 0 && !b.destroyed) this.explodeVehicle(b);
          }
        }
      }
    }

    if (!activeDriven) {
      const pushed = this.resolveActorWorldAndVehicles(this.player.x, this.player.z, 0.48);
      this.player.x = pushed.x;
      this.player.z = pushed.z;
    }

    this.stepPoliceDispatch(dt);
    // Arriving at the airport you were routed to opens the departures desk
    if (this.flightRouteAirportId && !activeDriven && this.realm === 'earth') {
      const ap = airportById(this.flightRouteAirportId);
      if (ap && Math.hypot(ap.deskX - this.player.x, ap.deskZ - this.player.z) < 7) {
        this.bookingAirportId = ap.id;
        this.flightRouteAirportId = null;
        this.customWaypoint = null;
        this.syncWaypointBeaconPosition();
        this.emitHud();
      }
    }
    if (!policeClose && this.player.wantedLevel > 0) {
      for (const p of this.peds) {
        if (p.alive && p.personality === 'police' && p.hostile && (p.x - this.player.x) ** 2 + (p.z - this.player.z) ** 2 < 40 * 40) {
          policeClose = true;
          break;
        }
      }
    }
    // a fresh crime, or a cop with eyes on you, tells them where you are
    if (policeClose || this.player.wantedHeat > this.prevWantedHeat + 0.5) {
      this.copSeenAt = this.elapsedSec;
      this.copLastX = this.player.x;
      this.copLastZ = this.player.z;
    }
    // once someone has phoned it in, officers are on their way: hang around and they will find you
    const reported = this.elapsedSec - this.lastCallAt < 15 && Math.hypot(this.player.x - this.copLastX, this.player.z - this.copLastZ) < 70;
    const wanted = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, policeClose || reported, dt);
    this.player.wantedHeat = wanted.wantedHeat;
    this.player.wantedLevel = wanted.wantedLevel;
    this.player.wantedCooldown = wanted.cooldownProgress;
    this.prevWantedHeat = this.player.wantedHeat;

    // Collectibles (Earth)
    if (this.realm === 'earth') {
      for (const c of this.collectibles) {
        if (c.collected) continue;
        if (Math.hypot(c.x - this.player.x, c.z - this.player.z) < 3.0) {
          c.collected = true;
          this.player.cash += c.value;
          this.stuntBanner = `${c.label.toUpperCase()} +₵${c.value}`;
          this.stuntBannerTimer = 2.8;
          this.audio.playPickup();
          const mesh = this.collectibleMeshes.get(c.id);
          if (mesh) mesh.visible = false;
          for (let k = 0; k < 10; k++) {
            this.spawnParticle(
              c.x, c.y, c.z,
              (Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6,
              0xfbbf24, 0.35, 0.8,
            );
          }
        }
      }
    }

    // Combat Drops
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.worldGroup.remove(d.mesh);
        this.issGroup.remove(d.mesh);
        this.moonGroup.remove(d.mesh);
        this.drops.splice(i, 1);
        continue;
      }
      if (Math.hypot(d.x - this.player.x, d.z - this.player.z) < 2.2) {
        if (d.kind === 'medkit') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 42);
          this.stuntBanner = '+42 HEALTH';
        } else if (d.kind === 'armor') {
          this.player.armor = Math.min(100, this.player.armor + 40);
          this.stuntBanner = '+40 BODY ARMOR';
        } else {
          this.ammo.pistol += 24;
          this.ammo.smg += 45;
          this.ammo.shotgun += 10;
          this.ammo.rifle += 40;
          this.stuntBanner = '+AMMO CRATE';
        }
        this.stuntBannerTimer = 1.6;
        this.audio.playPickup();
        this.worldGroup.remove(d.mesh);
        this.issGroup.remove(d.mesh);
        this.moonGroup.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }

    // Custom GPS waypoint arrival
    if (this.customWaypoint && Math.hypot(this.player.x - this.customWaypoint.x, this.player.z - this.customWaypoint.z) < 9.0) {
      this.customWaypoint = null;
      this.syncWaypointBeaconPosition();
      this.stuntBanner = 'ARRIVED AT GPS WAYPOINT';
      this.stuntBannerTimer = 2.0;
      this.audio.playPickup();
    }

    this.stepMissionObjective(dt);
    if (this.missionDialogue) {
      this.missionDialogue.timer -= dt;
      if (this.missionDialogue.timer <= 0) this.sayNext();
    }

    const speedRatio = activeDriven
      ? Math.min(1, Math.abs(activeDriven.speed) / activeDriven.spec.maxSpeed)
      : 0;
    // Background soundscape follows where you are
    {
      this.ambientCityTimer -= 1;
      if (this.ambientCityTimer <= 0) {
        this.ambientCityTimer = 30;
        let best = 1e9;
        const px = this.player.x;
        const pz = this.player.z;
        for (const c of WORLD_CITIES) {
          const d = Math.abs(c.x - px) + Math.abs(c.z - pz);
          if (d < best) best = d;
        }
        this.ambientCityDist = best;
        const here = nearestCityCulture(px, pz);
        setKenteRegion(this.realm === 'earth' && here === 'west-africa');
        setSpeechCulture(here);
        this.hereCountry = getRealmLocationDetails(this.realm, px, pz).country;
      }
    }
    this.placeEar();
    this.listenAround(dt, activeDriven ?? null);
    this.audio.updateContinuous(
      Boolean(activeDriven),
      speedRatio,
      Boolean(activeDriven?.drifting),
      this.sirensNearby(dt, activeDriven ?? null),
      false,
      this.elapsedSec,
      activeDriven ? ENGINE_OF[activeDriven.spec.kind] ?? 'four' : null,
      this.enginesNearby(dt),
    );
  }

  // ------------------------------------------------------------------ story mission steps
  private currentStep(): MissionStep | null {
    return this.missionState.current.steps?.[this.step.idx] ?? null;
  }

  private currentStepTarget(): { x: number; z: number } | null {
    const st = this.currentStep();
    if (!st) return null;
    if ((st.realm ?? 'earth') !== this.realm) return null;
    if (this.step.spawned) {
      const t = this.director.target();
      if (t) return t;
    }
    if (st.kind === 'steal' && this.step.markedVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.step.markedVehicleId);
      if (v) return { x: v.x, z: v.z };
    }
    return stepTarget(st);
  }

  private setWantedStars(stars: number) {
    const heat = [0, 12, 34, 57, 78, 95][Math.max(0, Math.min(5, stars))];
    this.player.wantedHeat = Math.max(this.player.wantedHeat, heat);
    this.player.wantedLevel = Math.max(this.player.wantedLevel, stars);
  }

  private beginMissionStep(idx: number, retry = false) {
    const st = this.missionState.current.steps?.[idx];
    this.director.clear();
    this.step.idx = idx;
    this.step.spawned = false;
    this.step.elapsed = 0;
    this.step.timeLeft = st?.timeLimit ?? -1;
    if (!st) return;
    if (idx > 0 && !retry) {
      const v = this.player.drivenVehicleId ? this.vehicles.find((q) => q.id === this.player.drivenVehicleId) : null;
      this.run.checkpoint = {
        realm: this.realm,
        x: this.player.x,
        y: v ? v.y : this.player.y,
        z: this.player.z,
        heading: v ? v.heading : this.player.heading,
        vehicle: v && !v.destroyed && v.spec.spacecraftRole !== 'rocket' ? { kind: v.spec.kind, color: v.spec.bodyColor, speed: v.spec.isAircraft ? v.speed : 0, marked: v.id === this.step.markedVehicleId } : null,
      };
    }
    if (st.kind === 'space') this.speakStep();
    this.trySpawnMissionStep();
  }

  private trySpawnMissionStep() {
    const st = this.currentStep();
    if (!st || this.step.spawned || this.spaceTrip || this.airTrip || st.kind === 'space') return;
    if ((st.realm ?? 'earth') !== this.realm) return;
    // The first set piece waits until you turn up; later ones follow on from where you are
    const at = this.step.idx === 0 && st.mount ? st.mount : stepTarget(st);
    if (at && !(this.step.idx === 0 && this.run.placed)) {
      const setPiece = Boolean(st.mount) || !['goto', 'steal', 'eliminate'].includes(st.kind);
      const roams = this.step.idx > 0 && (Boolean(st.mount) || ['chase', 'fight', 'survive', 'race', 'tail', 'escort'].includes(st.kind));
      const reach = this.step.idx === 0 && setPiece ? 60 : 1100;
      if (!roams && Math.hypot(this.player.x - at.x, this.player.z - at.z) > reach) return;
    }
    this.step.spawned = true;
    // A mission that ends in a launch has its rocket standing there from the start
    const board = this.missionState.current.steps?.find((q) => q.kind === 'goto' && q.vehicle === 'rocket' && (q.realm ?? 'earth') === this.realm);
    if (board && board.kind === 'goto' && !this.vehicles.some((v) => v.spec.spacecraftRole === 'rocket' && !v.destroyed && Math.hypot(v.x - board.x, v.z - board.z) < 60)) {
      this.spawnMissionVehicle('rocket', board.x, board.z, { health: 99999, exact: true });
    }
    this.speakStep();
    // got here under your own steam: hear what it is about first
    if (this.step.idx === 0 && !this.run.placed && this.storyTold !== this.missionState.levelNumber) this.startStory(this.missionState.levelNumber);
    if (st.kind === 'lose-wanted') this.setWantedStars(st.stars);
    if (st.hour !== undefined) this.gameTimeSeconds = st.hour * 3600;
    if (st.weather) {
      this.weather = st.weather;
      this.weatherTimer = 420;
    }
    if (st.kind === 'steal') {
      // Already sitting in the right kind of marked vehicle (a retry): keep it
      const driven = this.player.drivenVehicleId ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) : null;
      if (driven && driven.spec.kind === st.vehicle && driven.id.startsWith('mission-veh-')) {
        this.step.markedVehicleId = driven.id;
        return;
      }
      const v = this.spawnMissionVehicle(st.vehicle, st.x, st.z, { color: st.color, health: 420 });
      this.step.markedVehicleId = v.id;
      return;
    }
    this.director.begin(st);
    if (st.kind === 'eliminate') this.spawnMissionEnemies(st.x, st.z, st.count, st.boss, this.missionState.levelNumber, this.step.idx);
  }

  private spawnMissionVehicle(
    kind: VehicleKind,
    x: number,
    z: number,
    o: { role?: ScriptedRole; color?: number; heading?: number; y?: number; driver?: boolean; health?: number; exact?: boolean },
  ): VehicleState {
    const spec = { ...VEHICLE_SPECS[kind] };
    if (o.color !== undefined) spec.bodyColor = o.color;
    let px = x;
    let pz = z;
    if (spec.isWatercraft) {
      // nearest open water
      search: for (let r = 0; r < 1500; r += 15) {
        for (let k = 0; k < 16; k++) {
          const qx = x + Math.cos((k / 16) * Math.PI * 2) * r;
          const qz = z + Math.sin((k / 16) * Math.PI * 2) * r;
          if (isInWaterAt(qx, qz) && isInWaterAt(qx + 8, qz) && isInWaterAt(qx - 8, qz) && isInWaterAt(qx, qz + 8)) {
            px = qx;
            pz = qz;
            break search;
          }
        }
      }
    } else if (o.y === undefined && !o.exact) {
      const radius = spec.isAircraft ? Math.max(spec.width, spec.length) * 0.7 : 2.4;
      const col = resolveCircleRectCollisions(x, z, radius, this.buildings, this.props, this.spatialIndex);
      px = col.x;
      pz = col.z;
      // not on top of a parked car
      const taken = (qx: number, qz: number) => this.vehicles.some((v) => !v.destroyed && Math.abs(v.x - qx) < 6 && Math.abs(v.z - qz) < 6);
      for (let k = 0; k < 24 && taken(px, pz); k++) {
        const r = 7 + (k >> 3) * 5;
        const q = resolveCircleRectCollisions(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r, radius, this.buildings, this.props, this.spatialIndex);
        if (this.activeInWater(q.x, q.z)) continue;
        px = q.x;
        pz = q.z;
      }
    }
    const id = `mission-veh-${this.missionState.levelNumber}-${this.step.idx}-${this.missionVehNo++}`;
    const health = o.health ?? 160;
    const vehState: VehicleState = {
      id,
      spec,
      x: px,
      y: o.y ?? (spec.isWatercraft ? -0.36 : this.activeGroundY(px, pz)),
      z: pz,
      vy: 0,
      heading: o.heading ?? 0,
      speed: 0,
      lateralVel: 0,
      angularVel: 0,
      steerAngle: 0,
      wheelSpin: 0,
      pitchAngle: 0,
      rollAngle: 0,
      drifting: false,
      isPlayerDriven: false,
      isNpcTraffic: false,
      isPoliceChaser: false,
      npcTargetIdx: 0,
      headlightsOn: TIME_PRESETS[this.timeOfDay].nightLights,
      sirenPhase: 0,
      health,
      maxHealth: health,
      scripted: o.role,
      destroyed: false,
      respawnTimer: 99999,
      hasDriver: Boolean(o.driver),
      driverEliminated: !o.driver,
      driverHp: 130,
      driverPersonality: o.driver ? 'armed' : 'civilian',
    };
    const rig = createVehicleMesh(spec, this.textures.contactShadowMap, this.isSoftwareGl);
    rig.group.position.set(vehState.x, vehState.y, vehState.z);
    rig.group.rotation.y = vehState.heading;
    rig.driverHead.visible = Boolean(o.driver);
    if (o.role && o.role !== 'marked') {
      const tag = missionTag(o.role === 'ally' ? 'friend' : o.role === 'rival' ? 'rival' : 'foe');
      tag.name = 'mission-tag';
      tag.position.y = spec.height + 1.7;
      rig.group.add(tag);
    }
    this.realmGroup().add(rig.group);
    this.vehicles.push(vehState);
    this.vehicleRigs.set(vehState.id, rig);
    return vehState;
  }
  private missionVehNo = 0;

  private stepVehicleOk(need: StepVehicle | undefined, v: VehicleState | null): boolean {
    switch (need ?? 'any') {
      case 'any':
        return true;
      case 'foot':
        return !v;
      case 'marked':
        return Boolean(v && v.id === this.step.markedVehicleId);
      case 'car':
        return Boolean(v && !v.spec.isMotorcycle && !v.spec.isAircraft && !v.spec.isWatercraft && !v.spec.isSpacecraft);
      case 'bike':
        return Boolean(v?.spec.isMotorcycle);
      case 'boat':
        return Boolean(v?.spec.isWatercraft);
      case 'aircraft':
        return Boolean(v?.spec.isAircraft && !v.spec.isSpacecraft);
      case 'rocket':
        return v?.spec.spacecraftRole === 'rocket';
      case 'rover':
        return v?.spec.spacecraftRole === 'rover';
      case 'ufo':
        return v?.spec.spacecraftRole === 'ufo';
    }
  }

  private failMission(reason: string) {
    if (this.run.failIn > 0 || this.run.passIn > 0) return;
    this.stuntBanner = `MISSION FAILED · ${reason}`;
    this.stuntBannerTimer = 3;
    this.audio.playWasted();
    this.run.failIn = 2.4;
    this.emitHud();
  }

  private stepMissionObjective(dt: number) {
    const mission = this.missionState.current;
    const st = this.currentStep();
    if (!mission.steps || !st || this.spaceTrip || this.airTrip || this.phase !== 'playing') return;
    if (this.run.failIn > 0) {
      this.run.failIn -= dt;
      if (this.run.failIn <= 0) this.retryMission();
      return;
    }
    if (this.run.passIn > 0) {
      this.run.passIn -= dt;
      if (this.run.passIn <= 0) this.startEnding();
      return;
    }
    this.trySpawnMissionStep();
    this.beaconTimer -= dt;
    if (this.beaconTimer <= 0) {
      this.beaconTimer = 0.1;
      this.syncWaypointBeaconPosition();
    }
    if (!this.run.clockOn) {
      const t = stepTarget(st);
      if (this.step.idx > 0 || (t && (st.realm ?? 'earth') === this.realm && Math.hypot(t.x - this.player.x, t.z - this.player.z) < 150)) {
        this.run.clockOn = true;
        this.missionStartSec = this.elapsedSec;
      }
    }
    if (!this.step.spawned && st.kind !== 'space') return;
    // The police leave you to it in the middle of a battle or a race; stars come from the story
    if (this.step.elapsed === 0) this.step.heat = this.player.wantedHeat;
    if (!['goto', 'steal', 'lose-wanted', 'space'].includes(st.kind)) this.player.wantedHeat = Math.min(this.player.wantedHeat, this.step.heat);
    this.step.elapsed += dt;
    this.bringBackStragglers(dt);

    const verdict = this.step.spawned ? this.director.update(dt) : 'on';
    if (this.phase !== 'playing') return;
    if (typeof verdict === 'object') {
      this.failMission(verdict.fail);
      return;
    }

    if (this.step.timeLeft > 0) {
      this.step.timeLeft -= dt;
      if (this.step.timeLeft <= 0 && verdict !== 'done') {
        this.failMission('OUT OF TIME');
        return;
      }
    }

    const driven = this.player.drivenVehicleId ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null : null;
    const marked = this.step.markedVehicleId ? this.vehicles.find((v) => v.id === this.step.markedVehicleId) : null;
    if (marked?.destroyed) {
      const need = 'vehicle' in st ? st.vehicle : undefined;
      if (st.kind === 'race' || st.kind === 'steal' || need === 'marked' || need === 'aircraft' || need === 'boat' || need === 'rover' || marked.spec.isAircraft || marked.spec.isWatercraft) {
        this.failMission('VEHICLE DESTROYED');
        return;
      }
      this.step.markedVehicleId = null;
    }

    let done = verdict === 'done';
    const sameRealm = (st.realm ?? 'earth') === this.realm;
    switch (st.kind) {
      case 'goto': {
        if (!sameRealm) break;
        const radius = st.radius ?? (driven?.spec.isAircraft ? 40 : driven?.spec.spacecraftRole === 'rocket' ? 14 : 10);
        if (Math.hypot(this.player.x - st.x, this.player.z - st.z) > radius) break;
        if (!this.stepVehicleOk(st.vehicle, driven)) {
          if (this.stuntBannerTimer <= 0) {
            this.stuntBanner = st.vehicle === 'marked' ? 'YOU NEED THE MARKED VEHICLE' : `YOU NEED TO BE IN A ${String(st.vehicle).toUpperCase()}`;
            this.stuntBannerTimer = 1.5;
          }
          break;
        }
        if (st.landed && driven) {
          const agl = driven.y - this.activeGroundY(driven.x, driven.z);
          if (agl > 1.2 || Math.abs(driven.speed) > 24) {
            if (this.stuntBannerTimer <= 0) {
              this.stuntBanner = 'LAND THE PLANE · PRESS [V]';
              this.stuntBannerTimer = 1.5;
            }
            break;
          }
        }
        done = true;
        break;
      }
      case 'steal':
        done = Boolean(this.step.markedVehicleId && this.player.drivenVehicleId === this.step.markedVehicleId);
        if (done && st.wanted) this.setWantedStars(st.wanted);
        break;
      case 'eliminate':
        done = this.step.spawned && this.missionFoes().length === 0;
        break;
      case 'lose-wanted':
        done = this.step.elapsed > 1.5 && this.player.wantedLevel === 0;
        break;
      case 'space':
        done = this.realm === st.realm;
        break;
    }
    if (!done) return;

    this.audio.playPickup();
    const next = this.step.idx + 1;
    if (st.kind === 'chase' || ('boss' in st && st.boss)) this.slowMo = 1.3;
    if (next >= mission.steps.length) {
      // a beat to enjoy it before the results
      this.slowMo = 1.6;
      this.run.passIn = 0.7;
      this.talkQueue = [];
      this.missionDialogue = null;
      return;
    }
    this.beginMissionStep(next);
    this.stuntBanner = mission.steps[next].label.toUpperCase();
    this.stuntBannerTimer = 2.8;
    this.syncWaypointBeaconPosition();
    this.emitHud();
  }

  /** Gunmen who get lost behind a wall come round another way, so a fight can always be finished. */
  private bringBackStragglers(dt: number) {
    if (this.realm === 'iss') return;
    for (const p of this.missionFoes()) {
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      if (!p.hostile && d < 55) p.hostile = true;
      if (!p.hostile || d < 45 || d > 400) {
        this.run.lostFor.delete(p.id);
        continue;
      }
      const t = (this.run.lostFor.get(p.id) ?? 0) + dt;
      if (t < 9) {
        this.run.lostFor.set(p.id, t);
        continue;
      }
      this.run.lostFor.delete(p.id);
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * 6.283;
        const x = this.player.x + Math.sin(a) * 34;
        const z = this.player.z + Math.cos(a) * 34;
        if (this.activeInWater(x, z) || resolveCircleRectCollisions(x, z, 0.6, this.buildings, this.props, this.spatialIndex).hit) continue;
        p.x = x;
        p.z = z;
        break;
      }
    }
  }

  /**
   * Nothing with wheels hangs in the air: cars, wrecks and abandoned bikes drop to the ground
   * under their own weight and stay on it, whoever left them up there.
   */
  private settleVehicle(v: VehicleState, dt: number) {
    if (this.realm === 'iss' || v.spec.isSpacecraft && v.spec.spacecraftRole !== 'rover') return;
    if (v.spec.isWatercraft) return;
    if (v.spec.isAircraft && !v.destroyed) return;
    const far = Math.abs(v.x - this.player.x) + Math.abs(v.z - this.player.z) > 1600;
    const moving = Math.abs(v.speed) > 0.1 || Math.abs(v.lateralVel) > 0.1 || v.airborne;
    // parked and out of sight: a look now and then is plenty
    if (!moving && (far || (this.settleTick + v.id.length * 7 + v.id.charCodeAt(v.id.length - 1)) % 12 !== 0)) return;
    const g = this.activeGroundY(v.x, v.z);
    const gap = v.y - g;
    if (gap <= 0.35 || far) {
      if (v.airborne && v.vy < -6) v.suspV = (v.suspV ?? 0) - Math.min(3, -v.vy * 0.2);
      v.y = g;
      v.vy = 0;
      v.airborne = false;
      return;
    }
    v.airborne = true;
    v.vy = Math.max(-70, v.vy - (this.realm === 'moon' ? MOON_GRAVITY : GRAVITY) * dt);
    v.y = Math.max(g, v.y + v.vy * dt);
    // a wreck falling from the sky keeps some of its way on
    if (v.destroyed && v.spec.isAircraft) v.rollAngle += dt * 1.2;
    if (v.y <= g) {
      if (v.spec.isAircraft) v.rollAngle = v.pitchAngle = 0;
      if (v.vy < -14 && !v.destroyed && Math.hypot(v.x - this.player.x, v.z - this.player.z) < 300) {
        v.health = Math.max(0, v.health + v.vy * 3);
        if (v.health <= 0) this.explodeVehicle(v);
      }
      v.vy = 0;
      v.airborne = false;
    }
  }
  private settleTick = 0;

  private explodeVehicle(v: VehicleState) {
    v.destroyed = true;
    v.driverEliminated = true;
    v.respawnTimer = v.id.startsWith('mission-veh-') ? 99999 : 28;
    const scripted = v.scripted && v.scripted !== 'marked';
    v.speed = 0;
    v.lateralVel = 0;
    const rig = this.vehicleRigs.get(v.id);
    if (rig) rig.paintMat.color.setHex(0x1f2937);
    const tag = rig?.group.getObjectByName('mission-tag');
    if (tag) tag.visible = false;
    if (scripted) {
      this.director.onDestroyed(v);
      this.kills += 1;
      this.player.cash += 250;
    }

    // what you feel depends on how far away it is (3D: a plane at altitude barely notices)
    const dCam = Math.hypot(this.player.x - v.x, this.player.y - v.y, this.player.z - v.z);
    const near = Math.max(0, 1 - dCam / 140);
    if (dCam < 900) this.audio.playMassiveExplosion(v);
    if (near > 0) {
      this.camState.trauma = Math.max(this.camState.trauma, 0.95 * near * near);
    }
    if (!scripted && (v.isPlayerDriven || this.lastDamagedTarget?.id === v.id)) {
      this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 24);
    }
    if (near > 0.3 && !scripted) {
      this.stuntBanner = `MASSIVE ${v.spec.name.toUpperCase()} EXPLOSION!`;
      this.stuntBannerTimer = 2.4;
    }

    this.fx.explosion(v.x, v.y + 0.6, v.z, v.spec.mass > 3000 ? 2.6 : 1);

    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const d = Math.hypot(ped.x - v.x, ped.z - v.z);
      if (d < 13.0 && v.y - this.activeGroundY(ped.x, ped.z) < 8) {
        const dx = (ped.x - v.x) / (d || 1);
        const dz = (ped.z - v.z) / (d || 1);
        this.damagePed(ped, 190, dx, dz, true);
      }
    }

    this.countryside?.wildlife.damageRadius(v.x, v.z, 12, 400, v.y + 8);
    for (const other of this.vehicles) {
      if (other.id === v.id || other.destroyed) continue;
      const dV = Math.hypot(other.x - v.x, other.y - v.y, other.z - v.z);
      if (dV < 8.5) {
        // the ones that come after you go up right beside you: that must not be the end of your car too
        other.health = Math.max(0, other.health - (scripted && other.isPlayerDriven ? 16 : 95));
        if (other.health <= 0) this.explodeVehicle(other);
      }
    }

    if (dCam < 12.0 && !(scripted && this.player.drivenVehicleId)) {
      const dP = dCam;
      const dmg = Math.max(12, Math.round(58 * (1 - dP / 12.0)));
      this.applyPlayerDamage(dmg);
    }
  }

  private applyPlayerDamage(rawDmg: number) {
    if (this.run.failIn > 0 || this.run.passIn > 0 || this.cine) return;
    this.run.damage += rawDmg;
    this.lastHurtSec = this.elapsedSec;
    let rem = rawDmg;
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, rem * 0.65);
      this.player.armor = Math.max(0, this.player.armor - absorbed);
      rem -= absorbed;
    }
    this.player.health = Math.max(0, this.player.health - rem);
    this.damageFlash = 1.0;
    this.player.staggerTimer = 0.14;
    this.camState.trauma = Math.min(1, this.camState.trauma + 0.24);
    this.audio.playPlayerHurt();
    if (this.player.health <= 0) {
      this.audio.playWasted();
      this.phase = 'gameover';
      this.handleBlur();
      this.onPhaseChange('gameover');
      this.emitHud();
    }
  }

  public triggerKick() {
    if (this.phase !== 'playing' || this.player.drivenVehicleId || this.spaceTrip) return;
    this.audio.unlock();
    this.attemptPlayerKick();
  }

  /**
   * Kicks: front kick (pushes them back), then a roundhouse (sweeps everyone in an arc and
   * knocks them down). Kick while sprinting for a flying kick that launches you at the target.
   */
  private attemptPlayerKick() {
    if (this.fireCooldown > 0 || this.activeInterior || this.player.dodgeTimer > 0) return;
    const sprinting = this.player.speed > 5 && this.player.grounded;
    const step = sprinting ? 7 : this.meleeStep === 5 && this.meleeComboTimer > 0 ? 6 : 5;
    const dmgMult = CHARACTER_PROFILES[this.characterId].damageMult;
    const range = step === 7 ? 2.6 : step === 6 ? 2.1 : 1.95;

    // aim: locked target, else the nearest person in front of the camera
    let aimYaw = this.camState.yaw;
    const lp = this.lockedTarget?.kind === 'ped' ? this.peds.find((p) => p.id === this.lockedTarget?.id && p.alive) : null;
    if (lp && Math.hypot(lp.x - this.player.x, lp.z - this.player.z) < range * 1.8) {
      aimYaw = Math.atan2(lp.x - this.player.x, lp.z - this.player.z);
    } else {
      let best = range + (step === 7 ? 3 : 1.2);
      const cx = Math.sin(this.camState.yaw);
      const cz = Math.cos(this.camState.yaw);
      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dx = ped.x - this.player.x;
        const dz = ped.z - this.player.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3 || d > best) continue;
        if ((dx * cx + dz * cz) / d < 0.6) continue;
        best = d;
        aimYaw = Math.atan2(dx, dz);
      }
    }
    this.player.heading = aimYaw;
    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);

    this.meleeStep = step;
    this.meleeComboTimer = 1.0;
    this.meleeAnimLen = step === 7 ? 0.7 : step === 6 ? 0.62 : 0.5;
    this.aimAnimTimer = this.meleeAnimLen;
    this.fireCooldown = step === 7 ? 0.75 : step === 6 ? 0.6 : 0.48;
    this.fightGuardTimer = 2.6;
    this.audio.playWeaponFire('fists');

    if (step === 7) {
      // launch forward and up
      this.player.dodgeTimer = 0.34;
      this.player.dodgeDirX = fwdX;
      this.player.dodgeDirZ = fwdZ;
      this.player.vy = 4.6;
      this.player.grounded = false;
    }

    // the strike lands as the leg extends
    const hitDelay = step === 7 ? 0.22 : step === 6 ? 0.24 : 0.17;
    window.setTimeout(() => {
      if (this.phase !== 'playing' || this.player.drivenVehicleId) return;
      let landed = false;
      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dx = ped.x - this.player.x;
        const dz = ped.z - this.player.z;
        const d = Math.hypot(dx, dz);
        if (d > range + 0.35 || d < 0.05) continue;
        const dot = (dx * fwdX + dz * fwdZ) / d;
        // roundhouse sweeps a wide arc; front and flying kicks go straight
        if (dot < (step === 6 ? -0.15 : 0.35)) continue;
        landed = true;
        if (step === 7) this.damagePed(ped, Math.round(64 * dmgMult), dx / d, dz / d, true, 1.6, 2.6);
        else if (step === 6) this.damagePed(ped, Math.round(50 * dmgMult), dx / d, dz / d, true, 1.3, 1.4);
        else this.damagePed(ped, Math.round(32 * dmgMult), dx / d, dz / d, true, 0, 1.7);
      }
      if (landed) {
        this.audio.playMeleeHit(true);
        this.camState.trauma = Math.min(1, this.camState.trauma + (step === 5 ? 0.14 : 0.26));
        if (step >= 6) {
          this.stuntBanner = step === 7 ? 'FLYING KICK!' : 'ROUNDHOUSE!';
          this.stuntBannerTimer = 1.1;
        }
      }
    }, hitDelay * 1000);
  }

  /**
   * Leaning out of the window with an SMG, or the guns of a plane. The aim is helped along: from a car
   * at the nearest enemy, from a plane at whoever is ahead of the nose, allowing for where they will be.
   */
  private fireFromVehicle(me: VehicleState) {
    const air = Boolean(me.spec.isAircraft || me.spec.spacecraftRole === 'ufo');
    const range = air ? 460 : 90;
    const speed = air ? 300 : 170;
    const x0 = me.x;
    const y0 = me.y + (air ? 0.7 : 1.2);
    const z0 = me.z;
    let best: { x: number; y: number; z: number; id: string } | null = null;
    let score = Infinity;
    const consider = (id: string, x: number, y: number, z: number, vx: number, vz: number) => {
      const d = Math.hypot(x - x0, y - y0, z - z0);
      if (d > range || d < 1) return;
      const t = d / speed;
      const ax = x + vx * t;
      const az = z + vz * t;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(ax - x0, az - z0) - me.heading), Math.cos(Math.atan2(ax - x0, az - z0) - me.heading)));
      if (air && off > 0.42) return;
      const s = air ? off * 300 + d * 0.5 : d * (this.lockedTarget?.id === id ? 0.2 : 1);
      if (s < score) {
        score = s;
        best = { x: ax, y, z: az, id };
      }
    };
    for (const v of this.vehicles) {
      if (v.isPlayerDriven || v.destroyed) continue;
      if (!this.director.isFoe(v) && !(v.isPoliceChaser && !v.driverEliminated)) continue;
      consider(v.id, v.x, v.y + Math.min(1.2, v.spec.height * 0.5), v.z, Math.sin(v.heading) * v.speed, Math.cos(v.heading) * v.speed);
    }
    for (const p of this.peds) if (p.alive && p.hostile) consider(`ped${p.id}`, p.x, this.activeGroundY(p.x, p.z) + 1.2, p.z, 0, 0);
    const aim = best as { x: number; y: number; z: number; id: string } | null;
    let dx = Math.sin(me.heading + (air ? 0 : this.camState.driveYawOffset));
    let dz = Math.cos(me.heading + (air ? 0 : this.camState.driveYawOffset));
    let dy = air ? -Math.sin(me.pitchAngle) : 0;
    if (aim) {
      const d = Math.hypot(aim.x - x0, aim.y - y0, aim.z - z0) || 1;
      dx = (aim.x - x0) / d;
      dy = (aim.y - y0) / d;
      dz = (aim.z - z0) / d;
    }
    const own = air ? Math.max(0, me.speed) : 0;
    const spread = air ? 0.008 : 0.014;
    const r = () => (Math.random() - 0.5) * 2 * spread * speed;
    const muzzle = air ? me.spec.length * 0.5 : 1.2;
    const guns = air ? [-1, 1] : [0];
    for (const g of guns) {
      const sx = x0 + dx * muzzle + Math.cos(me.heading) * g * 1.4;
      const sz = z0 + dz * muzzle - Math.sin(me.heading) * g * 1.4;
      this.spawnProjectile(true, sx, y0 + dy * muzzle, sz, dx * speed + r(), dy * speed + r() * 0.6, dz * speed + r(), air ? 15 : 17, (range / speed) * 1.15);
      this.spawnParticle(sx, y0, sz, dx * 5 + dx * own, 0.3, dz * 5 + dz * own, 0xfde047, 0.3, 0.1);
    }
    this.fireCooldown = air ? 0.1 : 0.115;
    this.rideShot = 0.7;
    this.audio.playWeaponFire(air ? 'rifle' : 'smg');
    this.camState.trauma = Math.min(1, this.camState.trauma + 0.025);
    if (!aim) {
      // spraying the street is still a crime
      if (this.elapsedSec - this.lastGunAlertAt > 1.2) {
        this.lastGunAlertAt = this.elapsedSec;
        if (!air) this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 5);
        this.alertWitnesses(me.x, me.z, 40, false, false);
      }
    }
  }

  private attemptPlayerFire() {
    let wId = this.currentWeapon;
    if (wId !== 'fists' && this.ammo[wId] <= 0) {
      wId = 'fists';
      this.selectWeapon('fists', true);
      this.stuntBanner = 'OUT OF AMMO — FISTS';
      this.stuntBannerTimer = 1.6;
    }

    const spec = WEAPON_SPECS[wId];
    const dmgMult = CHARACTER_PROFILES[this.characterId].damageMult;
    this.fireCooldown = spec.fireInterval;
    this.aimAnimTimer = spec.isMelee ? 0.36 : 0.55;
    if (spec.isMelee) this.fightGuardTimer = 2.4;
    this.recoilKick = spec.isMelee ? 0.6 : 1.0;

    if (wId === 'bomb') {
      const bx = this.player.x + Math.sin(this.player.heading) * 9;
      const bz = this.player.z + Math.cos(this.player.heading) * 9;
      const hitWater = !this.activeInterior && this.activeInWater(bx, bz);
      const by = (hitWater ? -0.3 : this.activeGroundY(bx, bz)) + 0.4;
      this.audio.playMassiveExplosion({ x: bx, y: by, z: bz });
      if (hitWater) this.audio.playWaterSplash();
      this.camState.trauma = 0.98;
      this.stuntBanner = hitWater ? 'DEPTH CHARGE DETONATED!' : 'C4 BOMB DETONATED — CROWD CLEARED!';
      this.stuntBannerTimer = 2.4;

      if (hitWater) {
        for (let i = 0; i < 70; i++) {
          const ang = Math.random() * 6.283;
          const out = Math.random() * 6;
          this.spawnParticle(bx, by + 0.4, bz, Math.cos(ang) * out, 9 + Math.random() * 15, Math.sin(ang) * out, 0xe0f2fe, 1.5, 1.2);
        }
      } else {
        this.fx.explosion(bx, by, bz, 1.6);
      }

      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dist = Math.hypot(ped.x - bx, ped.z - bz);
        if (dist < 22) {
          const dx = (ped.x - bx) / (dist || 1);
          const dz = (ped.z - bz) / (dist || 1);
          this.damagePed(ped, 350, dx, dz, true);
        }
      }
      this.countryside?.wildlife.damageRadius(bx, bz, 20, 600, by + 10);
      for (const veh of this.vehicles) {
        if (veh.destroyed) continue;
        if (Math.hypot(veh.x - bx, veh.y - by, veh.z - bz) < 20) {
          this.explodeVehicle(veh);
        }
      }

      this.ammo[wId] = Math.max(0, this.ammo[wId] - 1);
      return;
    }

    if (this.activeInterior) {
      const interior = this.activeInterior;
      let aimYaw = this.camState.yaw;
      if (interior.shopType === 'bank' && interior.guardAlive) {
        const dxG = interior.guardX - this.player.x;
        const dzG = interior.guardZ - this.player.z;
        const distG = Math.hypot(dxG, dzG);
        const camFwdX = Math.sin(this.camState.yaw);
        const camFwdZ = Math.cos(this.camState.yaw);
        const dotG = distG > 0.1 ? (dxG * camFwdX + dzG * camFwdZ) / distG : 0;
        if (distG <= spec.range + 0.5 && dotG > (spec.isMelee ? 0.25 : 0.78)) {
          aimYaw = Math.atan2(dxG, dzG);
          const hitDmg = Math.round(spec.damage * (spec.pellets > 1 ? 2.4 : 1.0) * dmgMult);
          interior.guardHp -= hitDmg;
          interior.guardHostile = true;
          this.spawnParticle(interior.guardX, 1.3, interior.guardZ, (Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 3, 0xef4444, 0.3, 0.45);
          if (spec.isMelee) this.audio.playMeleeHit(true);
          if (interior.guardHp <= 0) {
            interior.guardAlive = false;
            this.kills += 1;
            this.player.cash += 350;
            this.stuntBanner = 'BANK GUARD DOWN +₵350 — CRACK THE VAULT DOOR [E]!';
            this.stuntBannerTimer = 2.8;
            this.audio.playPickup();
          }
        }
      }
      this.player.heading = aimYaw;
      this.audio.playWeaponFire(wId);
      if (!spec.isMelee) this.ammo[wId] = Math.max(0, this.ammo[wId] - 1);
      return;
    }

    let aimYaw = this.camState.yaw;
    let usedLockAim = false;
    if (this.lockedTarget) {
      if (this.lockedTarget.kind === 'ped') {
        const lp = this.peds.find((p) => p.id === this.lockedTarget?.id && p.alive);
        if (lp) {
          const distL = Math.hypot(lp.x - this.player.x, lp.z - this.player.z);
          if (distL <= spec.range * 1.25 && distL > 0.2) {
            aimYaw = Math.atan2(lp.x - this.player.x, lp.z - this.player.z);
            usedLockAim = true;
          }
        } else {
          this.lockedTarget = null;
        }
      } else if (this.lockedTarget.kind === 'vehicle') {
        const lv = this.vehicles.find((veh) => veh.id === this.lockedTarget?.id && !veh.destroyed);
        if (lv) {
          const distL = Math.hypot(lv.x - this.player.x, lv.z - this.player.z);
          if (distL <= spec.range * 1.25 && distL > 0.4) {
            aimYaw = Math.atan2(lv.x - this.player.x, lv.z - this.player.z);
            usedLockAim = true;
          }
        } else {
          this.lockedTarget = null;
        }
      }
    }

    if (!usedLockAim) {
      let bestScore = spec.range + 1;
      const camFwdX = Math.sin(this.camState.yaw);
      const camFwdZ = Math.cos(this.camState.yaw);
      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dx = ped.x - this.player.x;
        const dz = ped.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > spec.range || dist < 0.3) continue;
        const dot = (dx * camFwdX + dz * camFwdZ) / dist;
        if (dot > 0.91 && dist < bestScore) {
          bestScore = dist;
          aimYaw = Math.atan2(dx, dz);
        }
      }
    }

    this.player.heading = aimYaw;
    this.audio.playWeaponFire(wId);

    if (spec.isMelee) {
      // jab -> cross -> hook -> uppercut (kicks reset the punch count)
      this.meleeStep = this.meleeStep >= 1 && this.meleeStep <= 3 ? this.meleeStep + 1 : 1;
      this.meleeComboTimer = 0.85;
      this.meleeAnimLen = this.meleeStep === 4 ? 0.44 : 0.36;
      this.aimAnimTimer = this.meleeAnimLen;
      const isFinisher = this.meleeStep >= 3;
      const knockdown = this.meleeStep === 4;
      const dmg = Math.round((this.meleeStep === 4 ? 60 : this.meleeStep === 3 ? 46 : this.meleeStep === 2 ? 38 : spec.damage) * dmgMult);

      const fwdX = Math.sin(aimYaw);
      const fwdZ = Math.cos(aimYaw);
      const lunge = this.resolveActorWorldAndVehicles(
        this.player.x + fwdX * (isFinisher ? 0.55 : 0.32),
        this.player.z + fwdZ * (isFinisher ? 0.55 : 0.32),
        0.48,
      );
      this.player.x = lunge.x;
      this.player.z = lunge.z;

      let landed = false;
      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dx = ped.x - this.player.x;
        const dz = ped.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= spec.range + 0.35 && dist > 0.05) {
          const dot = (dx * fwdX + dz * fwdZ) / dist;
          if (dot > 0.2) {
            landed = true;
            this.damagePed(ped, dmg, fwdX, fwdZ, isFinisher, knockdown ? 1.4 : 0);
          }
        }
      }
      if (this.realm === 'earth' && this.countryside) {
        const hit = this.countryside.wildlife.meleeHit(this.player.x, this.player.z, fwdX, fwdZ, spec.range + 0.35, dmg);
        if (hit.length) landed = true;
      }
      if (landed) {
        this.audio.playMeleeHit(isFinisher);
        this.camState.trauma = Math.min(1, this.camState.trauma + (isFinisher ? 0.22 : 0.1));
      }
      return;
    }

    this.ammo[wId] = Math.max(0, this.ammo[wId] - 1);
    this.camState.trauma = Math.min(1, this.camState.trauma + (wId === 'shotgun' ? 0.16 : wId === 'rifle' ? 0.08 : 0.05));

    const muzzleX = this.player.x + Math.sin(aimYaw) * 0.72;
    const muzzleY = this.player.y + 1.38;
    const muzzleZ = this.player.z + Math.cos(aimYaw) * 0.72;

    this.spawnParticle(
      muzzleX, muzzleY, muzzleZ,
      Math.sin(aimYaw) * 5, 0.5, Math.cos(aimYaw) * 5,
      0xfde047, 0.34, 0.13,
    );

    const life = spec.range / spec.projectileSpeed;
    for (let p = 0; p < spec.pellets; p++) {
      const yaw = aimYaw + (Math.random() - 0.5) * spec.spread * 2;
      const vy = (Math.random() - 0.5) * spec.spread * spec.projectileSpeed * 0.28;
      this.spawnProjectile(
        true,
        muzzleX, muzzleY, muzzleZ,
        Math.sin(yaw) * spec.projectileSpeed, vy, Math.cos(yaw) * spec.projectileSpeed,
        Math.round(spec.damage * dmgMult), life,
      );
    }

    const missionTargetsNearby = this.peds.some(
      (p) => p.alive && p.missionLevel !== undefined && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 65,
    );
    if (!missionTargetsNearby) {
      this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 4);
    }
    for (const ped of this.peds) {
      if (!ped.alive || ped.hostile) continue;
      const d = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
      if (d < 46) {
        if (ped.personality === 'police') {
          if (this.player.wantedLevel > 0 || !missionTargetsNearby) {
            ped.hostile = true;
            ped.fleeing = false;
            ped.rig.setWeapon(ped.weapon === 'fists' ? 'pistol' : ped.weapon);
            ped.fireCooldown = 0.45 + Math.random() * 0.45;
            ped.burstLeft = 2 + (ped.id % 2);
          }
        } else if (ped.personality === 'armed' || ped.personality === 'enforcer') {
          ped.hostile = true;
          ped.fleeing = false;
          ped.rig.setWeapon(ped.weapon === 'fists' ? 'pistol' : ped.weapon);
          ped.fireCooldown = 0.45 + Math.random() * 0.45;
          ped.burstLeft = 2 + (ped.id % 2);
        } else if (ped.personality === 'civilian' && ped.isAmbient && (ped.temper === 'armed' || ped.temper === 'caller')) {
          // left to the witness logic: draw, or phone it in
        } else {
          ped.fleeing = true;
        }
      }
    }
    // gunfire: ordinary citizens react by temperament (throttled so a burst isn't 30 reactions)
    if (this.elapsedSec - this.lastGunAlertAt > 1.2) {
      this.lastGunAlertAt = this.elapsedSec;
      this.alertWitnesses(this.player.x, this.player.z, 40, false, missionTargetsNearby);
    }
  }
  private lastGunAlertAt = -99;

  private blood!: BloodMarks;
  private bloodPlace = '';

  /** Blood on whatever is underfoot there. Water washes it away, and in orbit it has nothing to land on. */
  private stain(x: number, z: number, size: number, shape: 'splash' | 'pool', grow = 0) {
    if (!this.fx.bloodOn || this.realm === 'iss' || (this.realm === 'earth' && !this.activeInterior && this.activeInWater(x, z))) return;
    let paved = 0;
    if (this.realm === 'earth' && !this.activeInterior) {
      // across a kerb it lies on the higher side, or half of it would be under the paving
      const h = size / 2;
      for (const [a, b] of [[0, 0], [h, h], [-h, h], [h, -h], [-h, -h]]) paved = Math.max(paved, this.standOnPaving({}, x + a, z + b));
    }
    this.blood.add(x, z, size, shape, (a, b) => this.activeGroundY(a, b) + paved, grow);
  }

  /** `shotY` is the height a bullet went in at. */
  private damagePed(ped: PedActor, damage: number, dirX: number, dirZ: number, heavy = false, knockdown = 0, push = 0, shotY?: number) {
    if (!ped.alive) return;
    const place = { x: ped.x, y: this.activeGroundY(ped.x, ped.z) + 1.2, z: ped.z };
    const female = realisticBodyOf(ped.rig)?.female ?? false;
    this.lastDamagedTarget = { kind: 'ped', id: ped.id, timer: 4.5 };
    if (shotY !== undefined) {
      this.audio.playShotBody(place, Math.min(1.25, 0.8 + damage / 150));
      this.fx.wound(ped.x, THREE.MathUtils.clamp(shotY, place.y - 0.7, place.y + 0.45), ped.z, dirX, dirZ, Math.min(1.6, 0.7 + damage / 60));
    }

    let rem = damage;
    if (ped.armor > 0) {
      const absorbed = Math.min(ped.armor, rem * 0.5);
      ped.armor -= absorbed;
      rem -= absorbed;
    }
    ped.hp -= rem;
    ped.staggerTimer = heavy ? 0.35 : 0.16;

    const pushDist = push > 0 ? push : heavy ? 0.95 : 0.42;
    // hit from behind they go down on their face, from in front on their back
    ped.fellForward = Math.sin(ped.heading) * dirX + Math.cos(ped.heading) * dirZ > 0.25;
    if (knockdown > 0) {
      ped.knockdownTimer = knockdown + 0.6;
      ped.heading = ped.fellForward ? Math.atan2(dirX, dirZ) : Math.atan2(-dirX, -dirZ);
      ped.social = null;
    }
    const col = this.resolveActorWorldAndVehicles(ped.x + dirX * pushDist, ped.z + dirZ * pushDist, 0.44);
    ped.x = col.x;
    ped.z = col.z;

    const py = this.activeGroundY(ped.x, ped.z) + 1.25;
    if (shotY === undefined && (heavy || damage > 45)) this.fx.wound(ped.x, py + 0.2, ped.z, dirX, dirZ, damage > 100 ? 1.3 : 0.3);

    if (ped.hp > 0) {
      if (ped.hp + rem === ped.maxHp || Math.random() < 0.55) this.audio.playCry('pain', female, ped.id, place);
    } else {
      this.audio.playCry('death', female, ped.id, place);
      this.audio.playBodyFall(place);
      // the pool spreads under the chest, not where the feet were
      const lies = ped.fellForward ? 1.15 : -1.15;
      if (shotY !== undefined || damage > 100) this.stain(ped.x + Math.sin(ped.heading) * lies, ped.z + Math.cos(ped.heading) * lies, 1.1 + Math.random() * 0.5, 'pool', 14);
    }
    if (ped.hp <= 0) {
      ped.alive = false;
      ped.hostile = false;
      ped.fleeing = false;
      ped.respawnTimer = ped.linkedVehicleId || ped.missionLevel !== undefined ? 99999 : 30;
      this.kills += 1;
      this.comboCount += 1;
      this.comboResetTimer = 5.5;
      const isMissionTarget = ped.missionLevel !== undefined;
      const reward = ped.isBoss ? 1200 : isMissionTarget ? 350 : ped.personality === 'enforcer' ? 280 : ped.personality === 'police' ? 240 : 150;
      this.player.cash += reward;
      const refillId: WeaponId = this.currentWeapon === 'fists' ? 'pistol' : this.currentWeapon;
      this.ammo[refillId] += refillId === 'bomb' ? 1 : 12;

      if (ped.linkedVehicleId) {
        const linkedVeh = this.vehicles.find((v) => v.id === ped.linkedVehicleId);
        if (linkedVeh) {
          linkedVeh.driverEliminated = true;
          this.stuntBanner = `DRIVER KILLED +₵${reward} — PRESS F TO STEAL ${linkedVeh.spec.name.toUpperCase()}!`;
        } else {
          this.stuntBanner = `ELIMINATED +₵${reward}`;
        }
      } else if (isMissionTarget) {
        this.story.reputation += ped.isBoss ? 30 : 10;
        const aliveRemaining = this.peds.filter(
          (p) => p.alive && p.missionLevel === this.missionState.levelNumber,
        ).length;
        this.stuntBanner = ped.isBoss
          ? `CRIME LORD NEUTRALIZED +₵${reward}! (${aliveRemaining} LEFT)`
          : `SUSPECT DOWN +₵${reward} (${aliveRemaining} LEFT)`;
      } else {
        this.stuntBanner =
          this.comboCount > 1
            ? `${this.comboCount}x COMBO ELIMINATED +₵${reward}`
            : `ELIMINATED +₵${reward}`;
      }
      this.stuntBannerTimer = 2.4;

      if (!isMissionTarget) {
        this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (ped.personality === 'police' ? 22 : 12));
      }
      this.audio.playPickup();

      const roll = Math.random();
      if (roll < 0.34) this.spawnCombatDrop(ped.x, ped.z, 'medkit');
      else if (roll < 0.64) this.spawnCombatDrop(ped.x, ped.z, 'armor');
      else this.spawnCombatDrop(ped.x, ped.z, 'ammo');

      if (isMissionTarget && !this.missionState.current.steps) {
        const remainingForLvl = this.peds.filter(
          (p) => p.alive && p.missionLevel === this.missionState.levelNumber,
        ).length;
        if (remainingForLvl === 0) {
          this.completeCurrentPoliceMission();
        }
      }
      // everyone who saw it reacts: screams, runs, phones the police, or fights back
      this.alertWitnesses(ped.x, ped.z, 48, true, ped.missionLevel !== undefined);
      return;
    }

    if (ped.personality === 'armed' || ped.personality === 'police' || ped.personality === 'enforcer') {
      ped.hostile = true;
      ped.fleeing = false;
      const w = ped.weapon === 'fists' ? 'pistol' : ped.weapon;
      ped.rig.setWeapon(w);
      ped.fireCooldown = Math.min(ped.fireCooldown, 0.38);
      ped.burstLeft = Math.max(ped.burstLeft, 2);
    } else {
      this.frighten(ped, this.player.x, this.player.z, true, 12);
      ped.sawCrimeAt = this.elapsedSec;
    }

    this.alertWitnesses(ped.x, ped.z, 36, false, ped.missionLevel !== undefined, ped.id);
  }

  private lastCallAt = -99;
  private lastViolenceAt = -99;

  /** Send someone running, from a place or from you. */
  private frighten(p: PedActor, x: number, z: number, player: boolean, secs = 9) {
    if (!p.fleeing) {
      p.fleePickAt = 0;
      p.shelter = null;
    }
    p.fleeing = true;
    p.social = null;
    p.helping = null;
    p.dodge = null;
    p.danger = { x, z, player };
    p.fleeUntil = this.elapsedSec + secs + (p.id % 4);
  }

  /** The moment it sinks in: run, freeze, reach for a phone. */
  private reactNow(p: PedActor, distP: number) {
    p.reactAt = undefined;
    if (p.hostile || p.linkedVehicleId || !p.alive) return;
    const what = reactionTo(p.temper, distP, Boolean(p.reactKill), Math.random());
    if (what === 'film') {
      this.startSocial(p, { kind: 'film', timer: 5 + Math.random() * 5, gesture: 'film', lineTimer: 99, speaking: false });
      if (Math.random() < 0.6) this.pedSay(p, 'filming', 2.4);
    } else if (what === 'freeze') {
      this.startSocial(p, { kind: 'cower', timer: 2.5 + Math.random() * 3, gesture: 'cower', lineTimer: 99, speaking: false });
      this.pedSay(p, 'scared', 1.8);
    } else {
      // whoever phones the police gets clear first
      this.frighten(p, this.player.x, this.player.z, true, what === 'call' ? 4 : 9);
    }
  }
  /**
   * People near violence react by temperament: most scream and run, some phone the police
   * (raising your wanted level), brave ones square up, and the odd one pulls a gun.
   */
  private alertWitnesses(x: number, z: number, radius: number, killing: boolean, missionFight: boolean, skipId = -1) {
    let screams = 0;
    for (const other of this.peds) {
      if (!other.alive || other.id === skipId || other.hostile || other.linkedVehicleId) continue;
      const d = Math.hypot(other.x - x, other.z - z);
      if (d >= radius) continue;
      if (other.personality === 'police' && missionFight && this.player.wantedLevel === 0) continue;
      other.social = null;
      if (other.personality === 'armed' || other.personality === 'police' || other.personality === 'enforcer') {
        other.hostile = true;
        other.fleeing = false;
        other.rig.setWeapon(other.weapon === 'fists' ? 'pistol' : other.weapon);
        other.burstLeft = 2;
        if (other.personality === 'police') this.pedSay(other, 'copShout', 2.2);
        continue;
      }
      if (other.personality !== 'civilian' || !other.isAmbient) {
        other.fleeing = true;
        continue;
      }
      const t = other.temper ?? 'timid';
      if (t === 'armed' && this.player.wantedLevel < 5) {
        other.hostile = true;
        other.fleeing = false;
        other.weapon = 'pistol';
        other.rig.setWeapon('pistol');
        other.burstLeft = 2;
        other.fireCooldown = 0.6;
        this.pedSay(other, 'fightBack', 2);
      } else if (t === 'brave' && d < 16 && !killing) {
        other.hostile = true;
        other.fleeing = false;
        other.weapon = 'fists';
        other.rig.setWeapon('fists');
        this.pedSay(other, 'fightBack', 2);
      } else {
        // nobody moves in the same instant: it takes a moment to notice, longer from further off
        other.sawCrimeAt = this.elapsedSec;
        other.reactKill = killing || other.reactKill;
        if (other.fleeing || other.reactAt) {
          other.fleeUntil = Math.max(other.fleeUntil ?? 0, this.elapsedSec + 7);
          continue;
        }
        other.reactAt = this.elapsedSec + 0.1 + d * 0.013 + Math.random() * 0.35;
        if (screams < 3 && Math.random() < (killing ? 0.7 : 0.35)) {
          screams++;
          this.pedSay(other, d < 8 && killing ? 'mourn' : 'witness', 1.8);
        }
      }
    }
    this.lastViolenceAt = this.elapsedSec;
    // drivers put their foot down
    for (const v of this.vehicles) if (v.isNpcTraffic && Math.hypot(v.x - x, v.z - z) < radius) v.panicUntil = this.elapsedSec + 6 + (v.npcTargetIdx ?? 0) % 3;
    if (screams > 0) this.audio.playScream({ x: x + (Math.random() - 0.5) * 16, z: z + (Math.random() - 0.5) * 16 }, Math.floor(this.elapsedSec));
  }

  // ---------------------------------------------------------------------------------------------
  // Police dispatch: wherever you are on Earth, stars bring officers on foot and patrol cars.
  private dispatchTimer = 0;
  private readonly POLICE_COLOURS = { shirt: 0x1e3a8a, pants: 0x111827 };

  /** A dispatched officer goes back to being an ordinary citizen. */
  private standDownOfficer(p: PedActor) {
    p.dispatched = false;
    p.personality = 'civilian';
    p.hostile = false;
    p.fleeing = false;
    p.weapon = 'fists';
    p.rig.setWeapon('fists');
    p.rig.armorVest.visible = false;
    if (p.civvies) {
      p.rig.shirtMat.color.setHex(p.civvies.shirt);
      p.rig.pantsMat.color.setHex(p.civvies.pants);
    }
    p.maxHp = 80;
    p.hp = Math.min(p.hp, 80);
    p.armor = 0;
  }

  /** Where the police head: you, while they can see you; otherwise the last place you were seen. */
  private copTarget() {
    const live = this.elapsedSec - this.copSeenAt < 2.5;
    return live ? { x: this.player.x, z: this.player.z, live } : { x: this.copLastX, z: this.copLastZ, live };
  }

  private stepPoliceDispatch(dt: number) {
    if (this.realm !== 'earth' || this.activeInterior) return;
    const lvl = this.player.wantedLevel;
    const px = this.player.x;
    const pz = this.player.z;
    if (lvl === 0) {
      // stand the response down; local police go back to their beat
      for (const p of this.peds) {
        if (!p.dispatched && p.personality === 'police' && p.hostile && p.alive && p.missionLevel === undefined) {
          p.hostile = false;
          continue;
        }
        if (!p.dispatched) continue;
        this.standDownOfficer(p);
        // walk off and get recycled
        p.x = px + 5000 + (p.id % 10) * 5;
        p.z = pz + 5000;
      }
      for (const v of this.vehicles) {
        if (!v.id.startsWith('ambient-veh-') || !v.spec.isPolice || v.isPlayerDriven) continue;
        this.ambientVehCulture.delete(v.id);
        v.isNpcTraffic = true;
        v.driverPersonality = 'civilian';
        v.isPoliceChaser = false;
        v.x = px + 6000;
        v.z = pz + 6000;
      }
      return;
    }
    // officers that fell too far behind give up and come back later
    for (const p of this.peds) {
      if (p.dispatched && p.alive && (p.x - px) ** 2 + (p.z - pz) ** 2 > 260 * 260) {
        p.x = px + 5000 + (p.id % 10) * 5;
        p.z = pz + 5000;
        p.hostile = false;
      }
    }
    this.dispatchTimer -= dt;
    if (this.dispatchTimer > 0) return;
    this.dispatchTimer = Math.max(3.5, 8 - lvl);
    // out of sight for a while: no more units are sent to you, they search where you were
    if (this.elapsedSec - this.copSeenAt > 8) return;

    const onScene = this.peds.filter(
      (p) => p.dispatched && p.alive && (p.x - px) ** 2 + (p.z - pz) ** 2 < 220 * 220,
    ).length;
    const wantCops = Math.min(8, lvl + Math.floor(lvl / 2) + 1);
    if (onScene < wantCops) {
      const recruit = this.peds.find(
        (p) =>
          p.isAmbient &&
          !p.dispatched &&
          !p.linkedVehicleId &&
          !p.hostile &&
          p.alive &&
          (p.x - px) ** 2 + (p.z - pz) ** 2 > 45 * 45,
      );
      if (recruit) {
        // arrive from somewhere you are not looking
        const camYaw = this.camState.yaw;
        const ang = camYaw + Math.PI + (Math.random() - 0.5) * 2.2;
        const r = 70 + Math.random() * 25;
        const spot = this.resolveActorWorldAndVehicles(px + Math.sin(ang) * r, pz + Math.cos(ang) * r, 0.5);
        recruit.civvies = { shirt: recruit.rig.shirtMat.color.getHex(), pants: recruit.rig.pantsMat.color.getHex() };
        recruit.rig.shirtMat.color.setHex(this.POLICE_COLOURS.shirt);
        recruit.rig.pantsMat.color.setHex(this.POLICE_COLOURS.pants);
        recruit.rig.armorVest.visible = lvl >= 3;
        recruit.dispatched = true;
        recruit.personality = 'police';
        recruit.weapon = lvl >= 4 ? 'rifle' : lvl >= 3 ? 'smg' : 'pistol';
        recruit.rig.setWeapon(recruit.weapon);
        recruit.maxHp = 150;
        recruit.hp = 150;
        recruit.armor = lvl >= 3 ? 40 : 0;
        recruit.x = spot.x;
        recruit.z = spot.z;
        recruit.social = null;
        recruit.fleeing = false;
        recruit.hostile = true;
        recruit.burstLeft = 2;
        recruit.fireCooldown = 1.2;
        recruit.rig.group.rotation.x = 0;
        recruit.rig.group.visible = true;
      }
    }
    // patrol cars from two stars up
    if (lvl >= 2) {
      const cars = this.vehicles.filter(
        (v) => v.id.startsWith('ambient-veh-') && v.spec.isPolice && !v.destroyed && !v.isPlayerDriven,
      ).length;
      if (cars < Math.min(3, lvl - 1)) {
        let best: VehicleState | null = null;
        let bestD = 0;
        for (const v of this.vehicles) {
          if (!v.id.startsWith('ambient-veh-') || v.spec.isPolice || v.isPlayerDriven || v.destroyed) continue;
          if (v.spec.isMotorcycle) continue;
          const d = (v.x - px) ** 2 + (v.z - pz) ** 2;
          if (d > 60 * 60 && d < 320 * 320 && d > bestD) {
            best = v;
            bestD = d;
          }
        }
        if (best) {
          const spec = VEHICLE_SPECS.interceptor;
          best.spec = spec;
          best.isNpcTraffic = false;
          best.hasDriver = true;
          best.driverEliminated = false;
          best.driverPersonality = 'police';
          best.driverHp = 140;
          best.health = 130;
          best.heading = Math.atan2(px - best.x, pz - best.z);
          this.ambientVehCulture.set(best.id, 'police' as CityCulture);
          const old = this.vehicleRigs.get(best.id);
          if (old) old.group.removeFromParent();
          const rig = createVehicleMesh(spec, this.textures.contactShadowMap, this.isSoftwareGl);
          rig.group.position.set(best.x, best.y, best.z);
          rig.group.rotation.y = best.heading;
          rig.driverHead.visible = true;
          this.worldGroup.add(rig.group);
          this.vehicleRigs.set(best.id, rig);
        }
      }
    }
  }

  /** Gunmen take turns: however many there are, only so many bursts a second come your way. */
  private nextBurstAt = 0;
  private nextPunchAt = 0;

  /** The player's own legs: current speed, which way, and where they last stood. */
  private footSpeed = 0;
  private footDir = 0;
  private footX = 0;
  private footZ = 0;

  /** Everything back to an ordinary day. */
  private settlePed(p: PedActor) {
    p.fleeing = false;
    p.danger = null;
    p.shelter = null;
    p.dodge = null;
    p.helping = null;
    p.reactAt = undefined;
    p.reactKill = false;
    p.sawCrimeAt = undefined;
    p.social = null;
    p.kerbWait = 0;
    p.crossing = false;
    p.blockedFor = 0;
    p.move = 0;
    p.pauseTimer = 0;
  }

  /** Move someone on their own feet. The legs turn over with the ground really covered. */
  private walkPed(ped: PedActor, yaw: number, want: number, dt: number) {
    ped.moveWant = want;
    const v = (ped.move = ramp(ped.move ?? 0, want, 11 * dt, 14 * dt));
    const col = this.resolveActorWorldAndVehicles(ped.x + Math.sin(yaw) * v * dt, ped.z + Math.cos(yaw) * v * dt, 0.44);
    const gone = Math.hypot(col.x - ped.x, col.z - ped.z) / Math.max(dt, 1e-3);
    ped.x = col.x;
    ped.z = col.z;
    ped.blockedFor = gone < v * 0.4 ? (ped.blockedFor ?? 0) + dt : Math.max(0, (ped.blockedFor ?? 0) - dt * 2);
    if (gone < v * 0.4) ped.move = Math.max(0.6, v * 0.9);
    // sideways or backwards, the hips follow the feet; backwards the steps run in reverse
    let off = yaw - ped.heading;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    const back = Math.abs(off) > 1.75;
    motionOf(ped.rig).strafeTo = back ? off - Math.sign(off) * Math.PI : off;
    ped.walkCycle += v * dt * strideOf(ped.rig, v) * (back ? -1 : 1);
  }

  /** Cars on the move near you, gathered once a frame for everyone who wants to know. */
  private movers: Array<Mover & { byPlayer: boolean }> = [];
  private gatherMovers() {
    this.movers.length = 0;
    if (this.activeInterior) return;
    for (const v of this.vehicles) {
      if (v.destroyed || v.spec.isAircraft || v.spec.isWatercraft || v.spec.isSpacecraft || Math.abs(v.speed) < 1.5) continue;
      if (Math.abs(v.x - this.player.x) > 170 || Math.abs(v.z - this.player.z) > 170) continue;
      this.movers.push({ x: v.x, z: v.z, heading: v.heading, speed: v.speed, halfWidth: v.spec.width / 2, halfLength: v.spec.length / 2, byPlayer: v.isPlayerDriven });
    }
  }

  /** Leap out of the way, but only of a car that is really going to hit. */
  private watchForCars(ped: PedActor, distP: number) {
    if (ped.dodge) {
      if (this.elapsedSec < ped.dodge.until) return;
      const mine = ped.dodge.byPlayer;
      ped.dodge = null;
      if (mine && !ped.fleeing && ped.personality === 'civilian') {
        this.startSocial(ped, { kind: 'angry', timer: 1.7, gesture: 'fist', lineTimer: 99, speaking: true });
        this.pedSay(ped, 'nearMiss', 1.8);
      }
      return;
    }
    if (distP > 90 || (this.socialTick + ped.id) % 3 !== 0) return;
    for (const v of this.movers) {
      if (Math.abs(v.x - ped.x) > 40 || Math.abs(v.z - ped.z) > 40) continue;
      const hit = carThreat(ped.x, ped.z, v, v.byPlayer ? 1.5 : 1);
      if (!hit) continue;
      ped.dodge = { dx: hit.dx, dz: hit.dz, until: this.elapsedSec + 0.55 + Math.min(0.5, v.speed * 0.02), byPlayer: v.byPlayer };
      ped.social = null;
      ped.pauseTimer = 0;
      if (v.byPlayer && Math.random() < 0.35) this.audio.playScream({ x: v.x, z: v.z }, Math.floor(this.elapsedSec));
      return;
    }
  }

  private stepDodge(ped: PedActor, dt: number) {
    const d = ped.dodge!;
    const yaw = Math.atan2(d.dx, d.dz);
    ped.move = Math.max(ped.move ?? 0, 3.4); // a jump, not a stroll
    ped.heading = dampAngle(ped.heading, yaw, 12, dt);
    this.walkPed(ped, yaw, 5.2, dt);
  }

  /** How open the way is: 1 clear, less the sooner there is a wall. */
  private openAhead(x: number, z: number, yaw: number): number {
    for (const d of [1.4, 3.4, 6]) {
      const px = x + Math.sin(yaw) * d;
      const pz = z + Math.cos(yaw) * d;
      if (this.activeInWater(px, pz)) return d < 2 ? 0 : d < 4 ? 0.35 : 0.7;
      if (this.resolveActorWorldAndVehicles(px, pz, 0.45).hit) return d < 2 ? 0 : d < 4 ? 0.45 : 0.75;
    }
    return 1;
  }

  /** A front door close by that is not towards the danger. */
  private doorToHideIn(ped: PedActor): { x: number; z: number } | null {
    if (this.realm !== 'earth' || !ped.danger) return null;
    const cs = this.spatialIndex.cellSize;
    const R = 16;
    let best: { x: number; z: number } | null = null;
    let bd = R;
    for (let cx = Math.floor((ped.x - R) / cs); cx <= Math.floor((ped.x + R) / cs); cx++) {
      for (let cz = Math.floor((ped.z - R) / cs); cz <= Math.floor((ped.z + R) / cs); cz++) {
        for (const b of buildingsInCell(this.spatialIndex, cx, cz)) {
          if (!interiorFor(b)) continue;
          const door = nearestDoor(b, ped.x, ped.z);
          const d = Math.hypot(door.x - ped.x, door.z - ped.z);
          if (d >= bd) continue;
          const toDoor = (door.x - ped.x) * (ped.danger.x - ped.x) + (door.z - ped.z) * (ped.danger.z - ped.z);
          if (toDoor > 0 && d > 3) continue;
          bd = d;
          best = door;
        }
      }
    }
    return best;
  }

  /** Running for it: away from the danger itself, round corners, and indoors if there is a door. */
  private stepFlee(ped: PedActor, distP: number, dt: number) {
    const now = this.elapsedSec;
    if (!ped.danger) ped.danger = { x: this.player.x, z: this.player.z, player: true };
    const g = ped.danger;
    if (g.player && distP < 45) {
      g.x = this.player.x;
      g.z = this.player.z;
    }
    const far = Math.hypot(ped.x - g.x, ped.z - g.z);
    if (ped.shelter) {
      const dx = ped.shelter.x - ped.x;
      const dz = ped.shelter.z - ped.z;
      if (Math.hypot(dx, dz) < 1.1) {
        // in through the door
        if (distP < 30) this.audio.playDoorSlam();
        ped.insideUntil = now + 20 + (ped.id % 5) * 4;
        this.settlePed(ped);
        ped.x = this.player.x + 5000 + (ped.id % 10) * 5;
        ped.z = this.player.z + 5000;
        return;
      }
      ped.fleeYaw = Math.atan2(dx, dz);
      if ((ped.blockedFor ?? 0) > 0.8) ped.shelter = null;
    } else if (now >= (ped.fleePickAt ?? 0) || (ped.blockedFor ?? 0) > 0.2) {
      const first = !ped.fleePickAt;
      ped.fleePickAt = now + 0.45 + Math.random() * 0.3;
      if (first && ped.isAmbient && ped.id % 5 < 3 && far > 5) ped.shelter = this.doorToHideIn(ped);
      ped.fleeYaw = fleeHeading(ped.x, ped.z, g.x, g.z, ped.fleeYaw ?? ped.heading, (yaw) => this.openAhead(ped.x, ped.z, yaw), ped.id % 2 ? 1 : -1);
      ped.blockedFor = 0;
      if (first && distP < 30 && Math.random() < 0.25) this.pedSay(ped, 'witness', 1.6);
    }
    ped.heading = dampAngle(ped.heading, ped.fleeYaw ?? ped.heading, 9, dt);
    // fear is quickest close up; out of breath further away
    const legs = 4.3 + (ped.id % 7) * 0.24;
    this.walkPed(ped, ped.heading, far < 25 ? legs : Math.max(3, legs - 1), dt);
    if (far > 55 || (far > 22 && now > (ped.fleeUntil ?? 0))) {
      ped.fleeing = false;
      ped.danger = null;
      ped.shelter = null;
      ped.fleePickAt = 0;
      if (ped.isAmbient && ped.temper === 'caller' && ped.sawCrimeAt && now - ped.sawCrimeAt < 30 && now - this.lastCallAt > 12) {
        this.lastCallAt = now;
        this.startSocial(ped, { kind: 'call', timer: 4.5, gesture: 'phoneEar', lineTimer: 99, speaking: true });
        this.pedSay(ped, 'callCops', 4);
      } else if (ped.isAmbient && this.realm === 'earth') this.findWalk(ped, ped.x, ped.z);
    }
  }

  /** Give someone a stretch of pavement to walk. False where there is no street. */
  private findWalk(ped: PedActor, x: number, z: number, roads = roadsWithin(x, z, 60)): boolean {
    let best: RoadSegment | null = null;
    let bd = Infinity;
    for (const seg of roads) {
      if (isPavedArea(seg) || Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) < 14) continue;
      const lx = seg.x2 - seg.x1;
      const lz = seg.z2 - seg.z1;
      const t = THREE.MathUtils.clamp(((x - seg.x1) * lx + (z - seg.z1) * lz) / (lx * lx + lz * lz), 0, 1);
      const d = Math.hypot(seg.x1 + lx * t - x, seg.z1 + lz * t - z);
      if (d < bd) {
        bd = d;
        best = seg;
      }
    }
    if (!best) return false;
    ped.route = pavementWalk(best, x, z, ((ped.id * 0.618) % 1 + 1) % 1).route;
    ped.waypointIdx = 0;
    ped.blockedFor = 0;
    return true;
  }

  /** An ordinary walk: keep to the pavement, look before crossing, go round people, stop for things. */
  private stepStroll(ped: PedActor, distP: number, dt: number) {
    const now = this.elapsedSec;
    const street = Boolean(ped.isAmbient) && this.realm === 'earth';
    const tick = this.socialTick + ped.id;
    // someone is lying hurt and it has gone quiet: go and help
    if (street && !ped.helping && tick % 50 === 0 && ped.id % 3 !== 0 && distP < 70 && now - this.lastViolenceAt > 7) {
      const hurt = this.peds.find(
        (q) => !q.alive && !q.linkedVehicleId && q.missionLevel === undefined && Math.abs(q.x - ped.x) < 24 && Math.abs(q.z - ped.z) < 24 && !this.peds.some((o) => o.helping === q),
      );
      if (hurt) ped.helping = hurt;
    }
    let tx: number;
    let tz: number;
    if (ped.helping) {
      const q = ped.helping;
      if (q.alive || Math.hypot(q.x - ped.x, q.z - ped.z) > 40) {
        ped.helping = null;
        return;
      }
      q.respawnTimer = Math.max(q.respawnTimer, 3);
      tx = q.x;
      tz = q.z;
      if (Math.hypot(tx - ped.x, tz - ped.z) < 1.25) {
        this.startSocial(ped, { kind: 'kneel', timer: 9, gesture: 'kneel', lineTimer: 99, speaking: true, at: { x: tx, z: tz } });
        this.pedSay(ped, 'helping', 3);
        return;
      }
    } else {
      const target = ped.route[ped.waypointIdx % ped.route.length];
      tx = target[0];
      tz = target[1];
      if (Math.hypot(tx - ped.x, tz - ped.z) < 1.4 || ((ped.blockedFor ?? 0) > 1.6 && ped.route.length > 1)) {
        if ((ped.blockedFor ?? 0) > 1.6) ped.steer = 0;
        ped.blockedFor = 0;
        ped.waypointIdx = (ped.waypointIdx + 1) % ped.route.length;
        return;
      }
      // every so often there is something else to do
      if (tick % 240 === 0 && !ped.crossing && Math.random() < 0.14 && (!street || distanceToNearestRoadEdge(ped.x, ped.z) > 0.3)) {
        const g = (['phoneLook', 'phoneEar', 'handsClasped', 'phoneLook'] as const)[Math.floor(Math.random() * 4)];
        this.startSocial(ped, { kind: 'idle', timer: 4 + Math.random() * 6, gesture: g, lineTimer: 99, speaking: false });
        if (g === 'phoneEar' && distP < 14) this.pedSay(ped, 'onPhone', 2.6);
        return;
      }
    }
    let yaw = Math.atan2(tx - ped.x, tz - ped.z);
    let pace = ped.helping ? 3 : ped.speed;

    // the kerb: wait for a gap in the traffic
    if (street && tick % 6 === 0) {
      const here = distanceToNearestRoadEdge(ped.x, ped.z);
      ped.crossing = here < 0;
      const ax = ped.x + Math.sin(yaw) * 1.3;
      const az = ped.z + Math.cos(yaw) * 1.3;
      if (here >= 0 && distanceToNearestRoadEdge(ax, az) < 0) {
        const waited = ped.kerbWait ?? 0;
        const need = waited > 9 ? 1.8 : 4.6;
        const ok = clearToCross(ped.x + Math.sin(yaw) * 3.2, ped.z + Math.cos(yaw) * 3.2, this.movers, need) && clearToCross(ped.x + Math.sin(yaw) * 7, ped.z + Math.cos(yaw) * 7, this.movers, need);
        ped.kerbWait = ok ? 0 : waited + 0.001;
      } else ped.kerbWait = 0;
    }
    const m = motionOf(ped.rig);
    if (ped.kerbWait) {
      ped.kerbWait += dt;
      ped.heading = dampAngle(ped.heading, yaw, 6, dt);
      m.look = Math.sin(now * 1.5 + ped.id) * 1.1; // left, right, left again
      return;
    }
    if (ped.crossing) pace *= 1.3;

    // others in the way: ease to one side; walls and parked cars: find the way round
    if (tick % 6 === 0 && distP < 70) {
      let steer = 0;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const lookAt = (ox: number, oz: number, gap: number) => {
        const f = (ox - ped.x) * fx + (oz - ped.z) * fz;
        const side = (ox - ped.x) * fz - (oz - ped.z) * fx;
        if (f > 0.2 && f < 3.2 && Math.abs(side) < gap) steer += (side > 0.05 ? 1 : -1) * (1 - f / 3.6) * 0.75;
      };
      for (const o of this.peds) {
        if (o === ped || o === ped.helping || Math.abs(o.x - ped.x) > 3.3 || Math.abs(o.z - ped.z) > 3.3) continue;
        lookAt(o.x, o.z, 0.85);
      }
      if (distP < 3.3 && !this.player.drivenVehicleId) lookAt(this.player.x, this.player.z, 0.95);
      const px = (a: number) => this.resolveActorWorldAndVehicles(ped.x + Math.sin(a) * 1.5, ped.z + Math.cos(a) * 1.5, 0.44).hit;
      if (px(yaw + steer)) {
        const s0 = ped.steer && Math.abs(ped.steer) > 0.6 ? Math.sign(ped.steer) : ped.id % 2 ? 1 : -1;
        for (const a of [0.7, -0.7, 1.25, -1.25, 1.9, -1.9]) {
          if (!px(yaw + a * s0)) {
            steer = a * s0;
            break;
          }
        }
      }
      ped.steer = THREE.MathUtils.clamp(steer, -2, 2);
    }
    yaw += ped.steer ?? 0;
    ped.heading = dampAngle(ped.heading, yaw, 6, dt);
    this.walkPed(ped, ped.heading, pace, dt);
  }

  private stepPedsAndCombat(dt: number, activeDriven: VehicleState | null) {
    this.socialTick++;
    this.gatherMovers();
    if (this.realm === 'iss') {
      for (const ped of this.peds) {
        const q = clampToIss(ped.x, ped.z);
        ped.x = q.x;
        ped.z = q.z;
      }
    }
    for (const ped of this.peds) {
      if (!ped.alive) {
        if (ped.linkedVehicleId) continue;
        ped.respawnTimer -= dt;
        if (ped.respawnTimer <= 0) {
          if (ped.dispatched) this.standDownOfficer(ped);
          ped.alive = true;
          ped.hp = ped.maxHp;
          ped.armor = ped.personality === 'enforcer' || ped.personality === 'police' ? 40 : 0;
          ped.hostile = false;
          ped.fleeing = false;
          ped.burstLeft = 0;
          ped.staggerTimer = 0;
          ped.x = ped.spawnX;
          ped.z = ped.spawnZ;
          if (ped.isAmbient && this.realm === 'earth') {
            // out of sight; the crowd keeper brings them back round a corner somewhere
            ped.x = this.player.x + 5000 + (ped.id % 10) * 5;
            ped.z = this.player.z + 5000;
          }
          this.settlePed(ped);
          ped.rig.setWeapon('fists');
          ped.rig.group.rotation.x = 0;
        }
        continue;
      }

      if (ped.knockdownTimer && ped.knockdownTimer > 0) {
        ped.knockdownTimer = Math.max(0, ped.knockdownTimer - dt);
        if (ped.knockdownTimer === 0 && ped.personality !== 'civilian' && ped.personality !== 'trader') ped.hostile = true;
        else if (ped.knockdownTimer === 0) this.frighten(ped, this.player.x, this.player.z, true, 9);
        continue;
      }
      if (ped.staggerTimer > 0) ped.staggerTimer = Math.max(0, ped.staggerTimer - dt);
      if (ped.aimAnimTimer > 0) ped.aimAnimTimer = Math.max(0, ped.aimAnimTimer - dt);
      if (ped.meleeTimer > 0) ped.meleeTimer = Math.max(0, ped.meleeTimer - dt);

      const dxP = this.player.x - ped.x;
      const dzP = this.player.z - ped.z;
      const distP = Math.hypot(dxP, dzP);
      if (!ped.moveWant) ped.move = ramp(ped.move ?? 0, 0, 0, 12 * dt);
      ped.moveWant = 0;

      // A citizen who squared up gives up once you are long gone
      if (ped.hostile && ped.isAmbient && !ped.dispatched && ped.personality === 'civilian' && distP > 110) {
        ped.hostile = false;
        ped.weapon = 'fists';
        ped.rig.setWeapon('fists');
      }
      // Skip far-away NPC AI when > 155m from player (saves massive CPU!)
      if (distP > 155 && !ped.hostile) continue;
      if (ped.bubble) tickBubble(ped.bubble, dt, null, ped.rig.group.scale.y);
      if (ped.reactAt && this.elapsedSec >= ped.reactAt) this.reactNow(ped, distP);
      this.stepPedSocial(ped, distP, dt);
      if (!ped.hostile && ped.personality !== 'trader') this.watchForCars(ped, distP);
      if (ped.social && (ped.hostile || ped.fleeing || ped.staggerTimer > 0) && ped.social.kind !== 'cower') ped.social = null;

      if (
        (ped.personality === 'police' || (ped.personality === 'enforcer' && this.player.wantedLevel >= 2)) &&
        this.player.wantedLevel > 0 &&
        distP < 40 &&
        !ped.hostile
      ) {
        ped.hostile = true;
        const w =
          this.player.wantedLevel >= 3
            ? 'rifle'
            : ped.weapon === 'fists'
              ? 'pistol'
              : ped.weapon;
        ped.weapon = w;
        ped.rig.setWeapon(w);
        ped.burstLeft = 3;
      }

      const searching = ped.hostile && ped.personality === 'police' && this.player.wantedLevel > 0 && !this.copTarget().live && distP > 30;
      if (searching && ped.staggerTimer <= 0) {
        // lost sight of you: sweep the last place you were seen
        const sx = this.copLastX + Math.sin(ped.id * 2.4) * 12 - ped.x;
        const sz = this.copLastZ + Math.cos(ped.id * 2.4) * 12 - ped.z;
        const sd = Math.hypot(sx, sz);
        ped.heading = dampAngle(ped.heading, sd > 2 ? Math.atan2(sx, sz) : ped.heading + Math.sin(this.elapsedSec + ped.id) * 0.5, 4, dt);
        if (sd > 2) {
          this.walkPed(ped, ped.heading, 3.2, dt);
        }
      } else if (ped.hostile && ped.staggerTimer <= 0) {
        ped.heading = dampAngle(ped.heading, Math.atan2(dxP, dzP), 10, dt);

        if (distP > 18 && (distP < 75 || ped.dispatched || ped.missionLevel !== undefined)) {
          const moveSpd = (ped.dispatched || ped.missionLevel !== undefined) && distP > 40 ? 5.6 : 4.2;
          if (ped.dispatched && ped.fireCooldown <= 0.05 && distP > 40 && Math.random() < 0.02) this.pedSay(ped, 'copShout', 2);
          // round the corner rather than into the wall
          const way = ped.heading + ((ped.blockedFor ?? 0) > 0.25 ? (ped.id % 2 ? 1.2 : -1.2) : 0);
          this.walkPed(ped, way, moveSpd, dt);
        } else if (distP <= 18 && distP > 2.2) {
          // circle, close in or back off depending on what they are holding
          const brawler = ped.weapon === 'fists';
          let side = Math.sin(this.elapsedSec * 0.9 + ped.id * 1.7) >= 0 ? 1 : -1;
          if ((ped.blockedFor ?? 0) > 0.3) side = -side;
          if (brawler) this.walkPed(ped, ped.heading, distP > 5 ? 4.6 : 2.6, dt);
          else if (distP < 6) this.walkPed(ped, ped.heading + Math.PI + side * 0.5, 2.2, dt);
          else if (Math.sin(this.elapsedSec * 1.7 + ped.id * 2.3) > -0.35) this.walkPed(ped, ped.heading + side * Math.PI * 0.5, 2.2, dt);
        }

        ped.fireCooldown -= dt;
        if (ped.punchTimer && ped.punchTimer > 0) ped.punchTimer -= dt;
        if (distP <= 2.4 && ped.fireCooldown <= 0 && !activeDriven) {
          if (this.elapsedSec < this.nextPunchAt) continue;
          this.nextPunchAt = this.elapsedSec + 0.55;
          ped.fireCooldown = 0.95;
          ped.meleeTimer = 0.9;
          ped.punchTimer = 0.36;
          ped.meleeStep = ((ped.meleeStep ?? 0) % 3) + 1;
          this.applyPlayerDamage(12);
          this.audio.playMeleeHit(false);
        } else if (ped.fireCooldown <= 0 && distP < 68 && distP > 2.0 && ped.weapon !== 'fists') {
          if (ped.burstLeft <= 0) {
            if (this.elapsedSec < this.nextBurstAt) {
              ped.fireCooldown = 0.1 + Math.random() * 0.25;
              continue;
            }
            this.nextBurstAt = this.elapsedSec + 0.6;
            ped.burstLeft = ped.weapon === 'smg' || ped.weapon === 'rifle' ? 3 : 2;
          }
          ped.burstLeft -= 1;
          ped.fireCooldown = ped.burstLeft > 0 ? 0.16 : 1.3 + Math.random() * 0.8;
          ped.aimAnimTimer = 0.38;

          // a moving target is a hard one
          const dodge = Math.min(1, Math.abs(this.player.speed) / 5);
          const shotYaw = ped.heading + (Math.random() - 0.5) * (0.13 + dodge * 0.17);
          const pedY = this.activeGroundY(ped.x, ped.z) + 1.36;
          const mx = ped.x + Math.sin(shotYaw) * 0.65;
          const mz = ped.z + Math.cos(shotYaw) * 0.65;
          this.spawnProjectile(
            false,
            mx, pedY, mz,
            Math.sin(shotYaw) * 76, 0, Math.cos(shotYaw) * 76,
            ped.weapon === 'rifle' ? 11 : 8,
            1.05,
          );
          this.spawnParticle(mx, pedY, mz, Math.sin(shotYaw) * 3, 0.4, Math.cos(shotYaw) * 3, 0xff5533, 0.25, 0.12);
          this.audio.playWeaponFire(ped.weapon, { x: mx, y: pedY, z: mz });
        }
      } else if (ped.fleeing && ped.staggerTimer <= 0) {
        this.stepFlee(ped, distP, dt);
      } else if (ped.dodge && ped.staggerTimer <= 0) {
        this.stepDodge(ped, dt);
      } else if (ped.social && ped.staggerTimer <= 0 && this.runPedSocial(ped, dxP, dzP, dt)) {
        // talking / waving / hands up: stays put
      } else if (ped.personality === 'trader') {
        // Traders face nearby player warmly when close!
        if (distP < 12) {
          ped.heading = dampAngle(ped.heading, Math.atan2(dxP, dzP), 6, dt);
        }
      } else if (ped.staggerTimer <= 0 && ped.route.length > 0) {
        this.stepStroll(ped, distP, dt);
      }

      if (activeDriven && Math.abs(activeDriven.speed) > 6.5) {
        if (Math.hypot(activeDriven.x - ped.x, activeDriven.z - ped.z) < 1.85) {
          this.damagePed(ped, 140, Math.sin(activeDriven.heading), Math.cos(activeDriven.heading), true);
          this.camState.trauma = Math.min(1, this.camState.trauma + 0.22);
        }
      }
    }

    // Actor-vs-Actor Separation (only for nearby peds within 80m)
    const minSep = 0.84;
    for (let i = 0; i < this.peds.length; i++) {
      const a = this.peds[i];
      if (!a.alive) continue;
      if (Math.abs(this.player.x - a.x) > 85 || Math.abs(this.player.z - a.z) > 85) continue;

      if (!activeDriven) {
        const dx = this.player.x - a.x;
        const dz = this.player.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep && dist > 1e-4) {
          const push = (minSep - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          if (this.isSocialCivilian(a) && !a.social && (a.socialCooldown ?? 0) <= 4) {
            this.startSocial(a, { kind: 'shove', timer: 0.9, gesture: 'shove', lineTimer: 99, speaking: true });
            this.pedSay(a, 'bumped', 1.8);
            a.socialCooldown = 12;
            // a hurried shoulder-check from a sprinting player knocks them off balance
            if (this.player.speed > 6) {
              a.staggerTimer = 0.6;
              a.social = null;
            } else {
              this.player.x += nx * 0.12;
              this.player.z += nz * 0.12;
            }
          }
          this.player.x += nx * push;
          this.player.z += nz * push;
          a.x -= nx * push;
          a.z -= nz * push;
        }
      }

      for (let j = i + 1; j < this.peds.length; j++) {
        const b = this.peds[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.abs(dx) > minSep || Math.abs(dz) > minSep) continue;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep && dist > 1e-4) {
          const push = (minSep - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }

    // Step Projectiles (Buildings, Props, Terrain, Vehicles + Driver Shoot-Out, Peds, Player)
    for (const proj of this.projectilePool) {
      if (!proj.active) continue;
      proj.life -= dt;
      if (proj.life <= 0) {
        proj.active = false;
        continue;
      }
      const prevX = proj.x;
      const prevZ = proj.z;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;

      const segX = proj.x - prevX;
      const segZ = proj.z - prevZ;
      const segLenSq = segX * segX + segZ * segZ || 1e-6;

      const hitWater = this.activeInWater(proj.x, proj.z) && proj.y <= -0.25;
      const bCol = resolveCircleRectCollisions(proj.x, proj.z, 0.12, this.buildings, this.props, this.spatialIndex);
      if (hitWater) {
        proj.active = false;
        this.audio.playWaterSplash();
        for (let k = 0; k < 6; k++) {
          this.spawnParticle(
            proj.x,
            -0.25,
            proj.z,
            (Math.random() - 0.5) * 3.2,
            3.5 + Math.random() * 4,
            (Math.random() - 0.5) * 3.2,
            k % 2 === 0 ? 0xe0f2fe : 0x38bdf8,
            0.38,
            0.48,
          );
        }
        continue;
      }
      if (bCol.hit || proj.y < this.activeGroundY(proj.x, proj.z)) {
        proj.active = false;
        this.spawnParticle(proj.x, proj.y, proj.z, 0, 2, 0, 0xfbbf24, 0.22, 0.25);
        continue;
      }

      let hitVeh = false;
      for (const v of this.vehicles) {
        if (proj.fromPlayer && v.isPlayerDriven) continue;
        // gunmen never hit each other, nor the truck they are shooting from
        if (!proj.fromPlayer && !v.isPlayerDriven && v.scripted) continue;
        if (v.destroyed && v.scripted) continue;
        const segLen = Math.sqrt(segLenSq);
        const reach = Math.max(5.5, v.spec.length * 0.6 + 1) + segLen;
        if (Math.abs(v.x - proj.x) > reach || Math.abs(v.z - proj.z) > reach) continue;
        // fast rounds cover metres in a step: look all along the way they came
        const slack = v.spec.isAircraft ? 1.3 : 0.35;
        const looks = Math.max(1, Math.ceil(segLen / 1.3));
        let struck = false;
        for (let k = 1; k <= looks && !struck; k++) {
          const u = k / looks;
          const py = proj.y - proj.vy * dt * (1 - u);
          if (py > v.y + v.spec.height + slack || py < v.y - 0.1 - (v.spec.isAircraft ? 1.2 : 0)) continue;
          struck = resolveCircleVsVehicleOBB(prevX + segX * u, prevZ + segZ * u, v.spec.isAircraft && proj.fromPlayer ? 0.9 : 0.16, v).hit;
        }
        if (struck) {
          proj.active = false;
          hitVeh = true;
          this.spawnParticle(proj.x, proj.y, proj.z, (Math.random() - 0.5) * 4, 2.5, (Math.random() - 0.5) * 4, 0xfef08a, 0.26, 0.28);

          // Player shooting an occupied car's driver through windshield/cab!
          if (proj.fromPlayer) {
            this.lastDamagedTarget = { kind: 'vehicle', id: v.id, timer: 4.5 };
          }
          if (proj.fromPlayer && !v.scripted && v.hasDriver && !v.driverEliminated && proj.y >= v.y + 0.72) {
            v.driverHp -= Math.round(proj.damage * 1.15);
            this.audio.playShotBody(v, 0.8);
            this.fx.wound(v.x, v.y + 1.2, v.z, proj.vx / (Math.hypot(proj.vx, proj.vz) || 1), proj.vz / (Math.hypot(proj.vx, proj.vz) || 1), 0.5);
            this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 8);
            if (v.driverHp <= 0) {
              v.driverEliminated = true;
              v.isNpcTraffic = false;
              v.isPoliceChaser = false;
              this.kills += 1;
              this.player.cash += 150;
              this.audio.playCry('death', false, Math.floor(v.x), v);
              this.audio.playPickup();
              this.stuntBanner = `DRIVER ELIMINATED +₵150 — CAR READY TO STEAL!`;
              this.stuntBannerTimer = 2.6;
            }
          }

          if (!v.destroyed) {
            v.health = Math.max(0, v.health - Math.round(proj.damage * (proj.fromPlayer ? (v.scripted ? 0.95 : 0.42) : v.scripted === 'marked' ? 0.27 : 0.42)));
            if (v.health <= 0) this.explodeVehicle(v);
          }
          break;
        }
      }
      if (hitVeh) continue;
      if (this.realm === 'earth' && this.countryside) {
        const an = this.countryside.wildlife.damageAt(proj.x, proj.y, proj.z, proj.damage, proj.x - proj.vx * 0.05, proj.z - proj.vz * 0.05);
        if (an) {
          proj.active = false;
          const len = Math.hypot(proj.vx, proj.vz) || 1;
          this.fx.wound(proj.x, proj.y, proj.z, proj.vx / len, proj.vz / len, 1);
          this.audio.playShotBody(proj);
          if (an.dead && proj.fromPlayer) {
            // shooting someone's pet or livestock in town gets noticed
            if (an.group === 'pets' || an.species === 'cow' || an.species === 'horse' || an.species === 'dog') {
              this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 6);
            }
            this.stuntBanner = `${an.species.replace(/([A-Z])/g, ' $1').toUpperCase()} DOWN`;
            this.stuntBannerTimer = 1.2;
          }
          continue;
        }
      }

      if (proj.fromPlayer) {
        for (const ped of this.peds) {
          if (!ped.alive) continue;
          if (Math.abs(ped.x - proj.x) > 8 || Math.abs(ped.z - proj.z) > 8) continue;
          const t = THREE.MathUtils.clamp(
            ((ped.x - prevX) * segX + (ped.z - prevZ) * segZ) / segLenSq,
            0, 1,
          );
          const cx = prevX + segX * t;
          const cz = prevZ + segZ * t;
          const dx = ped.x - cx;
          const dz = ped.z - cz;
          const pedY = this.activeGroundY(ped.x, ped.z);
          if (dx * dx + dz * dz < 0.92 * 0.92 && proj.y >= pedY - 0.2 && proj.y <= pedY + 2.1) {
            proj.active = false;
            const len = Math.hypot(proj.vx, proj.vz) || 1;
            this.damagePed(ped, proj.damage, proj.vx / len, proj.vz / len, false, 0, 0, proj.y);
            break;
          }
        }
      } else {
        const t = THREE.MathUtils.clamp(
          ((this.player.x - prevX) * segX + (this.player.z - prevZ) * segZ) / segLenSq,
          0, 1,
        );
        const cx = prevX + segX * t;
        const cz = prevZ + segZ * t;
        const dx = this.player.x - cx;
        const dz = this.player.z - cz;
        const hitRadius = activeDriven ? 1.35 : 0.78;
        if (dx * dx + dz * dz < hitRadius * hitRadius && proj.y >= this.player.y - 0.2 && proj.y <= this.player.y + 2.1) {
          proj.active = false;
          const dmg = activeDriven ? proj.damage * 0.35 : proj.damage;
          this.audio.playShotBody(this.player, 0.8);
          if (!activeDriven) {
            const len = Math.hypot(proj.vx, proj.vz) || 1;
            this.fx.wound(this.player.x, proj.y, this.player.z, proj.vx / len, proj.vz / len, 0.7);
          }
          if (dmg < this.player.health) this.audio.playCry('pain', realisticBodyOf(this.playerRig)?.female ?? false, 1);
          this.applyPlayerDamage(dmg);
          if (this.phase === 'gameover') return;
        }
      }
    }
  }

  private animateCharacterRig(
    rig: CharacterRig,
    walkCycle: number,
    speed: number,
    aiming: boolean,
    recoil: number,
    isMelee: boolean,
    meleeStep: number,
    staggered: boolean,
    grounded: boolean,
    dt: number,
    isSwimming = false,
    /** 0..1 progress through the current punch, or -1 when not punching. */
    punchT = -1,
    /** Hands up in a fighting guard (0..1). */
    guard = 0,
  ) {
    const m = motionOf(rig);
    // speeding up, slowing down and turning, worked out from how the body actually moved
    const step = Math.max(dt, 1e-3);
    const yaw = rig.group.rotation.y;
    let turn = yaw - m.heading;
    if (turn > Math.PI) turn -= Math.PI * 2;
    else if (turn < -Math.PI) turn += Math.PI * 2;
    if (Math.abs(turn) > 1.2) turn = 0;
    m.lean = THREE.MathUtils.damp(m.lean, THREE.MathUtils.clamp((speed - m.speed) / step, -14, 14) * 0.016, 9, dt);
    m.bank = THREE.MathUtils.damp(m.bank, THREE.MathUtils.clamp((turn / step) * speed * 0.016, -0.2, 0.2), 7, dt);
    m.heading = yaw;
    m.speed = speed;
    m.crouch = THREE.MathUtils.damp(m.crouch, m.crouchTo, 8, dt);
    rig.footPitch = null;
    const unarmed = !rig.weaponGroup.visible || rig.heldWeapon === 'fists';
    rig.fistClench = THREE.MathUtils.damp(rig.fistClench ?? 0, unarmed && (guard > 0.3 || punchT >= 0 || (aiming && isMelee)) ? 1 : 0, 18, dt);
    if (isSwimming && this.realm === 'iss') {
      // weightless neutral posture: knees and elbows bent, arms floating up in front, legs trailing when under way
      const go = THREE.MathUtils.clamp(speed / 2.2, 0, 1);
      const w = Math.sin(walkCycle * 0.7);
      const d = (cur: number, to: number, k = 4) => THREE.MathUtils.damp(cur, to, k, dt);
      rig.hips.position.y = d(rig.hips.position.y, 0.9 + Math.sin(this.elapsedSec * 0.8 + rig.group.id) * 0.03);
      rig.hips.rotation.x = d(rig.hips.rotation.x, 0.1 + go * 0.95);
      rig.torso.rotation.x = d(rig.torso.rotation.x, 0.08);
      rig.torso.rotation.y = d(rig.torso.rotation.y, w * 0.07);
      rig.headGroup.rotation.x = d(rig.headGroup.rotation.x, -go * 0.75);
      rig.headGroup.rotation.y = d(rig.headGroup.rotation.y, 0);
      rig.leftLeg.rotation.x = d(rig.leftLeg.rotation.x, -0.42 + go * 0.5 + w * 0.08);
      rig.rightLeg.rotation.x = d(rig.rightLeg.rotation.x, -0.3 + go * 0.55 - w * 0.08);
      rig.leftShin.rotation.x = d(rig.leftShin.rotation.x, 0.85 - go * 0.3);
      rig.rightShin.rotation.x = d(rig.rightShin.rotation.x, 0.7 - go * 0.45);
      rig.leftArm.rotation.x = d(rig.leftArm.rotation.x, -0.75 - go * 1.1 + w * 0.18);
      rig.rightArm.rotation.x = d(rig.rightArm.rotation.x, -0.65 - go * 0.6 - w * 0.18);
      rig.leftForearm.rotation.x = d(rig.leftForearm.rotation.x, -0.95 + go * 0.55);
      rig.rightForearm.rotation.x = d(rig.rightForearm.rotation.x, -0.9 + go * 0.2);
      return;
    }
    if (isSwimming) {
      const moving = speed > 0.2;
      const stroke = Math.sin(walkCycle);
      const flutter = Math.sin(walkCycle * 2.2);
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.72 + Math.sin(this.elapsedSec * 3.5) * 0.04, 10, dt);
      rig.hips.rotation.x = THREE.MathUtils.damp(rig.hips.rotation.x, moving ? Math.PI * 0.44 : 0.14, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.12, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, moving ? stroke * 0.25 : 0, 10, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, moving ? -0.95 : -0.1, 10, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, 0, 10, dt);

      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, flutter * 0.52, 16, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -flutter * 0.52, 16, dt);
      rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0.28, 12, dt);
      rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0.28, 12, dt);

      if (moving) {
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, stroke * 1.45 - Math.PI * 0.45, 16, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -stroke * 1.45 - Math.PI * 0.45, 16, dt);
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.35, 12, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.35, 12, dt);
      } else {
        const tread = Math.sin(this.elapsedSec * 3.8);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.55 + tread * 0.35, 10, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.55 - tread * 0.35, 10, dt);
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.8, 10, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.8, 10, dt);
      }
      return;
    }

    rig.hips.rotation.x = THREE.MathUtils.damp(rig.hips.rotation.x, 0, 14, dt);
    const moving = speed > 0.15;
    const stride = moving ? Math.sin(walkCycle) : 0;
    const sprinting = speed > 4.6;
    // 0 walking, 1 jogging, 2 flat out, with everything in between
    const pace = THREE.MathUtils.clamp((speed - 1.6) / 1.4, 0, 1) + THREE.MathUtils.clamp((speed - 3.4) / 2.6, 0, 1);
    const by = (walk: number, jog: number, run: number) => (pace < 1 ? walk + (jog - walk) * pace : jog + (run - jog) * (pace - 1));
    const held = rig.heldWeapon;
    const longGun = rig.weaponGroup.visible && (held === 'rifle' || held === 'shotgun' || held === 'smg');
    const legs = rig.legShape ?? DEFAULT_LEG;
    const size = legScale(legs);
    const calm = !moving && !aiming && !staggered && grounded;

    const lean = by(0.03, 0.1, 0.19);
    const targetTorsoX = staggered ? -0.32 : aiming ? 0.08 : (moving ? lean : 0) + m.lean + m.stoop + m.crouch * 0.62;
    if (!m.busyArms) rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetTorsoX, 12, dt);
    const glance = Math.sin(this.elapsedSec * 0.45 + m.idle) * 0.18 * Math.max(0, Math.sin(this.elapsedSec * 0.21 + m.idle * 1.7));
    rig.headGroup.rotation.y = THREE.MathUtils.damp(
      rig.headGroup.rotation.y,
      m.look !== null ? THREE.MathUtils.clamp(m.look, -1.15, 1.15) : moving ? THREE.MathUtils.clamp(m.bank * 2, -0.3, 0.3) : glance,
      m.look !== null ? 7 : 4,
      dt,
    );
    if (!m.busyArms) rig.headGroup.rotation.x = THREE.MathUtils.damp(
      rig.headGroup.rotation.x,
      staggered ? -0.22 : -targetTorsoX * (m.crouch > 0.3 ? 0.2 : 0.7),
      10,
      dt,
    );

    // Feet going one way while the body faces another: the hips turn to follow the feet
    m.strafe = THREE.MathUtils.damp(m.strafe, moving ? THREE.MathUtils.clamp(m.strafeTo, -1.1, 1.1) : 0, 9, dt);

    const kickingNow = punchT >= 0 && meleeStep >= 5;
    const stance = unarmed && !moving && (punchT >= 0 || guard > 0.05 || (aiming && isMelee));
    if (!grounded && !kickingNow) {
      // in the air: legs gather under you, then reach for the ground on the way down
      m.legs = 0;
      const falling = rig === this.playerRig ? THREE.MathUtils.clamp(-this.player.vy / 6, 0, 1) : 0;
      const d = (o: THREE.Object3D, to: number) => (o.rotation.x = THREE.MathUtils.damp(o.rotation.x, to, 11, dt));
      d(rig.leftLeg, THREE.MathUtils.lerp(-0.95, -0.42, falling));
      d(rig.leftShin, THREE.MathUtils.lerp(1.25, 0.4, falling));
      d(rig.rightLeg, THREE.MathUtils.lerp(-0.15, 0.02, falling));
      d(rig.rightShin, THREE.MathUtils.lerp(0.95, 0.34, falling));
      rig.footPitch = { left: 0.3, right: 0.45 };
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.92, 12, dt);
    } else if (!kickingNow && !stance) {
      const gait = speed;
      let drop: number;
      if (moving) {
        drop = hipDrop(walkCycle, gait, size) - m.crouch * 0.2;
        legPose(legs, footPhase(walkCycle, true), gait, drop, _legL);
        legPose(legs, footPhase(walkCycle, false), gait, drop, _legR);
      } else {
        // standing: weight settles on one leg, then the other; crouching folds both
        const shift = calm ? Math.sin(this.elapsedSec * 0.31 + m.idle) : 0;
        drop = -0.012 + Math.sin(this.elapsedSec * 1.6 + m.idle) * 0.003 - m.crouch * 0.44 * size;
        const hip = legs.thigh + legs.shin + legs.ankle + drop;
        const back = m.crouch * 0.95;
        solveLeg(legs, 0.02 + Math.max(0, shift) * 0.05 + m.crouch * 0.24, legs.ankle - hip, 0, _legL);
        solveLeg(
          legs,
          0.02 + Math.max(0, -shift) * 0.05 - m.crouch * 0.2,
          legs.ankle * Math.cos(back) + legs.ball * Math.sin(back) - hip,
          back,
          _legR,
        );
      }
      // the legs catch up with the cycle in a moment, then follow it exactly so that feet do not skate
      m.legs = Math.min(1, m.legs + dt * (moving ? 6 : 1.5));
      if (!moving) m.legs = Math.min(m.legs, 0.4);
      const ease = 1 - Math.exp(-THREE.MathUtils.lerp(12, 160, m.legs * m.legs) * dt);
      const to = (o: THREE.Object3D, x: number) => (o.rotation.x += (x - o.rotation.x) * ease);
      to(rig.leftLeg, _legL.hip);
      to(rig.leftShin, _legL.knee);
      to(rig.rightLeg, _legR.hip);
      to(rig.rightShin, _legR.knee);
      rig.footPitch = { left: _legL.foot, right: _legR.foot };
      rig.hips.position.y += (0.92 + drop - rig.hips.position.y) * ease;
    } else {
      m.legs = 0;
    }

    const fighting = (unarmed && (punchT >= 0 || guard > 0.05 || (aiming && isMelee))) || (punchT >= 0 && meleeStep >= 5);
    if (fighting) {
      this.poseFighter(rig, punchT, meleeStep, moving, stride, dt);
    } else if (aiming && longGun) {
      // Shouldered: elbow down and in front, forearm level, stock against the shoulder.
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.32, 12, dt);
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, 0.12, 12, dt);
      const kick = recoil * 0.18;
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.02 - kick, 22, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.56 + kick * 0.5, 18, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.2, 18, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.4, 18, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, -0.28, 12, dt);
    } else if (aiming) {
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.14, 14, dt);
      const kick = recoil * 0.24;
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -Math.PI * 0.48 - kick, 22, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.08, 18, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.PI * 0.42 - kick * 0.6, 18, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.55, 18, dt);
    } else if (longGun) {
      // Low ready: gun across the body, muzzle forward and down, both hands on it.
      const torsoTwist = moving ? -stride * 0.05 : 0;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.12 + torsoTwist, 12, dt);
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, moving ? stride * 0.08 : 0, 12, dt);
      const bounce = moving ? Math.sin(walkCycle * 2) * 0.03 : 0;
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.32 + bounce, 14, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, sprinting ? -1.15 : -0.95, 14, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.6, 14, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -1.0, 14, dt);
    } else if (m.busyArms) {
      // the hands are doing something else: applyGesture poses the upper body
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, 0, 12, dt);
    } else {
      // Pelvis turns with the forward leg, shoulders counter-rotate; arms swing opposite the legs.
      const torsoTwist = moving ? -stride * by(0.07, 0.11, 0.16) * m.sway : 0;
      const hipTwist = moving ? stride * by(0.07, 0.08, 0.12) * m.sway : 0;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoTwist - m.strafe, 16, dt);
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, hipTwist + m.strafe, 16, dt);
      const armAmp = !moving ? 0 : by(0.34 * Math.min(1, speed / 1.1), 0.58, 0.95) * m.arm;
      const flung = grounded ? 0 : -0.5;
      const restArm = moving ? 0.04 : 0.02;
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -stride * armAmp + restArm + flung, 18, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, stride * armAmp + restArm + flung, 18, dt);
      const armBend = moving ? by(-0.26, -1.2, -1.5) : -0.14;
      // forearms bend a little more on the forward swing
      const lBend = armBend - (moving ? Math.max(0, stride) * 0.25 : 0);
      const rBend = armBend - (moving ? Math.max(0, -stride) * 0.25 : 0);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, lBend, 14, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, rBend, 14, dt);
    }
    if (!fighting) {
      for (const limb of [rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg]) {
        if (m.busyArms && (limb === rig.leftArm || limb === rig.rightArm)) continue;
        limb.rotation.y = THREE.MathUtils.damp(limb.rotation.y, 0, 14, dt);
        // in the air the arms go out for balance
        limb.rotation.z = THREE.MathUtils.damp(limb.rotation.z, grounded || aiming || longGun ? 0 : limb === rig.leftArm ? -0.6 : limb === rig.rightArm ? 0.6 : 0, 14, dt);
      }
      // into the bend when running; the shoulders roll a little over the standing leg when walking
      rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, -m.bank + (moving ? stride * 0.025 * m.sway * (1 - Math.min(1, pace)) : 0), 12, dt);
      if ((aiming || longGun) && Math.abs(m.strafe) > 0.01) {
        rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, m.strafe, 16, dt);
        rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, (longGun ? 0.24 : 0.14) - m.strafe, 16, dt);
      }
    }
  }

  /**
   * Boxing guard and punches. Fists up by the chin, lead (left) foot forward, knees soft.
   * Step 1 = left jab, 2 = right cross, 3 = right hook. Punches snap out from the guard
   * with the hips and shoulders turning into them, then return to the guard.
   */
  private poseFighter(rig: CharacterRig, punchT: number, step: number, moving: boolean, stride: number, dt: number) {
    const lerp = THREE.MathUtils.lerp;
    const damp = THREE.MathUtils.damp;
    // extension curve: brief load, fast snap out, short hold, slower return
    let ext = 0;
    let load = 0;
    if (punchT >= 0) {
      const t = punchT;
      if (t < 0.18) load = t / 0.18;
      else if (t < 0.42) {
        const u = (t - 0.18) / 0.24;
        ext = 1 - (1 - u) * (1 - u) * (1 - u);
        load = 1 - u;
      } else if (t < 0.56) ext = 1;
      else {
        const u = (t - 0.56) / 0.44;
        ext = 1 - u * u * (3 - 2 * u);
      }
    }
    const k = punchT >= 0 ? 40 : 14; // snappy while punching, smooth into the guard

    // Guard (both hands): elbows tucked in front of the ribs, forearms up, fists at chin height
    const G = { arm: -0.42, inward: 0.22, fore: -2.05 };
    let lArmX = G.arm;
    let lArmY = 0;
    let lArmZ = G.inward; // left arm (-x side): +z swings it inward
    let lFore = G.fore;
    let rArmX = G.arm;
    let rArmY = 0;
    let rArmZ = -G.inward;
    let rFore = G.fore;
    let torsoY = 0.32; // lead shoulder (left) slightly forward
    let hipsY = 0.18;
    let headY = -0.22;

    if (punchT >= 0 && (step === 1 || step === 0)) {
      // Jab: lead arm straight to the target at shoulder height, small shoulder turn
      torsoY = lerp(0.32, 0.5, ext) - load * 0.06;
      hipsY = lerp(0.18, 0.22, ext);
      lArmX = lerp(G.arm, -1.52, ext);
      lArmZ = lerp(G.inward, 0.1, ext);
      lFore = lerp(G.fore, -0.06, ext);
      headY = lerp(-0.22, -0.5, ext);
    } else if (punchT >= 0 && step === 2) {
      // Cross: rear hand drives straight through as the rear hip and shoulder rotate forward
      torsoY = lerp(0.32, -0.42, ext) + load * 0.12;
      hipsY = lerp(0.18, -0.22, ext);
      rArmX = lerp(G.arm, -1.55, ext);
      rArmZ = lerp(-G.inward, -0.16, ext);
      rFore = lerp(G.fore, -0.05, ext);
      lFore = G.fore - 0.1; // lead hand stays home protecting the chin
      headY = lerp(-0.22, 0.35, ext);
    } else if (punchT >= 0 && step === 4) {
      // Uppercut: dip the knees, then drive the rear fist up under the chin as the body rises
      torsoY = lerp(0.32, -0.38, ext) + load * 0.1;
      hipsY = lerp(0.18, -0.2, ext);
      rArmX = lerp(G.arm, -0.62, ext) + load * 0.25; // drops a little before driving up
      rArmZ = lerp(-G.inward, -0.32, ext);
      rFore = lerp(G.fore, -2.15, ext); // fist finishes at chin height, elbow tight
      headY = lerp(-0.22, 0.2, ext);
    } else if (punchT >= 0 && step >= 5) {
      // Kicks keep the hands in a guard; the legs do the work (below)
      torsoY = step === 6 ? lerp(0.32, -1.0, ext) + load * 0.2 : step === 7 ? 0.1 : 0.15;
      hipsY = step === 6 ? lerp(0.18, -1.05, ext) : 0.05;
      if (step === 6) {
        // lead arm drops and swings back for balance
        lArmX = lerp(G.arm, 0.35, ext);
        lFore = lerp(G.fore, -0.5, ext);
      }
      if (step === 7) {
        // arms flung forward / up in the air
        lArmX = lerp(G.arm, -1.1, ext);
        lFore = lerp(G.fore, -0.6, ext);
        rArmX = lerp(G.arm, 0.4, ext);
        rFore = lerp(G.fore, -0.4, ext);
      }
      headY = 0;
    } else if (punchT >= 0) {
      // Hook: rear elbow lifts to shoulder height, forearm level, whole body turns through
      torsoY = lerp(0.32, -0.55, ext) + load * 0.25;
      hipsY = lerp(0.18, -0.3, ext);
      rArmZ = lerp(-G.inward, 1.3, ext); // abduct: elbow up and out
      rArmY = lerp(0, -0.75, ext); // swing the upper arm forward (added to the aim yaw below)
      rArmX = lerp(G.arm, -0.15, ext);
      rFore = lerp(G.fore, -1.65, ext); // elbow bent ~90 degrees, now horizontal
      headY = lerp(-0.22, 0.45, ext);
    }

    // Aim: cancel the shoulder turn so fists travel toward the target in front, converging on the
    // centre line. Arm yaw is applied last (YXZ) so it swings the raised arm around the vertical.
    const bodyYaw = torsoY + hipsY;
    const AIM_IN = 0.14;
    lArmY += -bodyYaw * 0.9 + AIM_IN;
    rArmY += -bodyYaw * 0.9 - AIM_IN;
    rig.leftArm.rotation.order = 'YXZ';
    rig.rightArm.rotation.order = 'YXZ';

    // guard bob and footwork
    const kicking = punchT >= 0 && step >= 5;
    const dip = punchT >= 0 && step === 4 ? load * 0.08 - ext * 0.05 : 0;
    const bob = moving || kicking ? 0 : Math.sin(this.elapsedSec * 6) * 0.012;
    rig.hips.position.y = damp(rig.hips.position.y, (kicking ? 0.9 : 0.86) + bob - ext * (kicking ? 0 : 0.03) - dip, 16, dt);
    // lean back away from a kick, forward into punches
    const torsoLean = kicking ? (step === 7 ? -0.35 : -0.28) * ext : 0.14 + ext * 0.08;
    rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoLean, kicking ? 22 : 14, dt);
    rig.torso.rotation.z = damp(rig.torso.rotation.z, kicking && step === 6 ? -0.4 * ext : 0, 18, dt);
    rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY, k, dt);
    rig.hips.rotation.y = damp(rig.hips.rotation.y, hipsY, k * 0.8, dt);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, headY, k * 0.6, dt);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.05, 12, dt);

    rig.leftArm.rotation.set(damp(rig.leftArm.rotation.x, lArmX, k, dt), damp(rig.leftArm.rotation.y, lArmY, k, dt), damp(rig.leftArm.rotation.z, lArmZ, k, dt));
    rig.rightArm.rotation.set(damp(rig.rightArm.rotation.x, rArmX, k, dt), damp(rig.rightArm.rotation.y, rArmY, k, dt), damp(rig.rightArm.rotation.z, rArmZ, k, dt));
    rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, lFore, k, dt);
    rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, rFore, k, dt);

    if (kicking) {
      // Rear (right) leg kicks. Chamber: knee lifts high and folded. Strike: the shin snaps out.
      // Then it folds back and steps down. The standing leg stays soft.
      const t = punchT;
      const chamber = t < 0.3 ? t / 0.3 : t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
      const kk = 34;
      let legX = 0;
      let legZ = 0;
      let shin = 0;
      if (step === 5) {
        // front (push) kick: knee up to the chest, foot thrusts straight out at belly height
        legX = lerp(0.2, -1.55, chamber);
        shin = lerp(lerp(0.3, 2.0, chamber), 0.08, ext);
        legX -= ext * 0.05;
      } else if (step === 6) {
        // roundhouse: knee lifts out to the side, hips turn over, shin whips round at the head/ribs
        legX = lerp(0.2, -0.4, chamber);
        legZ = lerp(0, 1.45, chamber);
        shin = lerp(lerp(0.3, 1.9, chamber), 0.1, ext);
      } else {
        // flying kick: kicking leg straight, the other tucked under
        legX = lerp(0.1, -1.35, chamber);
        shin = lerp(1.2, 0.05, ext);
        rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, -0.9 * chamber, kk, dt);
        rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, 2.0 * chamber, kk, dt);
      }
      rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, legX, kk, dt);
      rig.rightLeg.rotation.z = damp(rig.rightLeg.rotation.z, legZ, kk, dt);
      rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, shin, kk, dt);
      if (step !== 7) {
        rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, -0.1, 18, dt);
        rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, 0.22, 18, dt);
      }
    } else if (!moving) {
      // staggered stance: lead leg forward, rear leg back, knees bent; rear heel pivots on the cross/hook
      const pivot = step >= 2 && step <= 4 ? ext : 0;
      rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, -0.32 - ext * 0.06 - dip, 14, dt);
      rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, 0.22 - pivot * 0.1 - dip, 14, dt);
      rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, 0.34 + dip * 3, 14, dt);
      rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, 0.26 + pivot * 0.12 + dip * 3, 14, dt);
    } else {
      void stride;
    }
    if (!kicking) {
      rig.rightLeg.rotation.z = damp(rig.rightLeg.rotation.z, 0, 14, dt);
      rig.leftLeg.rotation.z = damp(rig.leftLeg.rotation.z, 0, 14, dt);
    }
  }

  private stepActiveInterior(dt: number) {
    const interior = this.activeInterior;
    if (!interior) return;
    const stage = interior.stage;

    // 1. Timed Physical Activities (Safe Cracking / Restaurant Eating / Lounge Relaxation)
    if (interior.activeActivity === 'cracking') {
      const distVault =
        stage.vaultZoneX !== undefined && stage.vaultZoneZ !== undefined
          ? Math.hypot(this.player.x - stage.vaultZoneX, this.player.z - stage.vaultZoneZ)
          : 0;
      if (distVault > 4.8) {
        interior.activeActivity = 'none';
        interior.activityProgress = 0;
        this.stuntBanner = 'MOVED TOO FAR FROM VAULT DOOR!';
        this.stuntBannerTimer = 1.6;
      } else {
        interior.activityProgress = Math.min(1, interior.activityProgress + dt / 2.6);
        if (Math.random() < 0.35 && stage.vaultZoneX !== undefined && stage.vaultZoneZ !== undefined) {
          this.spawnParticle(stage.vaultZoneX, 1.5, -8.3, (Math.random() - 0.5) * 4, 2.5, 2, 0xfbbf24, 0.22, 0.35);
        }
        if (interior.activityProgress >= 1) {
          interior.activeActivity = 'none';
          interior.activityProgress = 0;
          interior.vaultOpen = true;
          this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 55);
          const w = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, true, 0);
          this.player.wantedLevel = w.wantedLevel;
          this.audio.playDoorSlam();
          this.audio.playExplosion();
          this.camState.trauma = Math.min(1, this.camState.trauma + 0.32);
          this.stuntBanner = 'VAULT BREACHED! WALK INSIDE TO COLLECT GOLD STACKS!';
          this.stuntBannerTimer = 3.2;
        }
      }
    } else if (interior.activeActivity === 'eating') {
      interior.activityProgress = Math.min(1, interior.activityProgress + dt / 2.0);
      this.player.health = Math.min(this.player.maxHealth, this.player.health + dt * 45);
      this.player.stamina = Math.min(100, this.player.stamina + dt * 50);
      if (interior.activityProgress >= 1) {
        interior.activeActivity = 'none';
        interior.activityProgress = 0;
        this.player.health = this.player.maxHealth;
        this.player.stamina = 100;
        this.audio.playPickup();
        this.stuntBanner = 'ALL DONE — FULL HEALTH & STAMINA!';
        this.stuntBannerTimer = 2.6;
      }
    } else if (interior.activeActivity === 'relaxing') {
      interior.activityProgress = Math.min(1, interior.activityProgress + dt / 2.2);
      this.player.stamina = Math.min(100, this.player.stamina + dt * 60);
      this.player.health = Math.min(this.player.maxHealth, this.player.health + dt * 20);
      this.player.wantedHeat = Math.max(0, this.player.wantedHeat - dt * 14);
      const w = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, false, 0);
      this.player.wantedLevel = w.wantedLevel;
      if (interior.activityProgress >= 1) {
        interior.activeActivity = 'none';
        interior.activityProgress = 0;
        this.audio.playPickup();
        this.stuntBanner = 'RELAXED & REFRESHED — STAMINA FULL & HEAT COOLED!';
        this.stuntBannerTimer = 2.6;
      }
    }

    // 2. Physical Gold & Cash Stack Pickups Inside Open Bank Vault
    if (interior.shopType === 'bank' && interior.vaultOpen) {
      for (const item of stage.vaultLoot) {
        if (item.collected) continue;
        if (Math.hypot(this.player.x - item.x, this.player.z - item.z) < 1.85) {
          item.collected = true;
          item.mesh.visible = false;
          const mult = this.characterId === 'abena' ? 1.25 : 1;
          const gain = Math.round(item.value * mult);
          this.player.cash += gain;
          this.audio.playPickup();
          for (let k = 0; k < 10; k++) {
            this.spawnParticle(
              item.x, 1.0, item.z,
              (Math.random() - 0.5) * 5, 3 + Math.random() * 3, (Math.random() - 0.5) * 5,
              0xfacc15, 0.3, 0.6,
            );
          }
          const left = stage.vaultLoot.filter((l) => !l.collected).length;
          if (left === 0) {
            interior.robbed = true;
            this.stuntBanner = `ALL VAULT GOLD COLLECTED! ESCAPE OUTSIDE!`;
          } else {
            this.stuntBanner = `GRABBED GOLD & CASH +₵${gain.toLocaleString()} (${left} LEFT)`;
          }
          this.stuntBannerTimer = 2.6;
        }
      }
    }

    // 3. Armed Bank Security Guard AI
    if (interior.shopType === 'bank' && interior.guardAlive && stage.guardRig) {
      const dx = this.player.x - interior.guardX;
      const dz = this.player.z - interior.guardZ;
      const dist = Math.hypot(dx, dz);
      if (this.player.z < 1.2 || interior.vaultOpen || interior.activeActivity === 'cracking') {
        interior.guardHostile = true;
      }
      if (interior.guardHostile) {
        interior.guardHeading = dampAngle(interior.guardHeading, Math.atan2(dx, dz), 10, dt);
        if (dist > 4.2 && dist < 18) {
          const spd = 2.6;
          interior.guardX = THREE.MathUtils.clamp(interior.guardX + Math.sin(interior.guardHeading) * spd * dt, -9, 9);
          interior.guardZ = THREE.MathUtils.clamp(interior.guardZ + Math.cos(interior.guardHeading) * spd * dt, -7.8, 9);
        }
        interior.guardFireCooldown -= dt;
        if (interior.guardFireCooldown <= 0 && dist < 18) {
          interior.guardFireCooldown = 1.05;
          this.audio.playWeaponFire('pistol', { x: interior.guardX, z: interior.guardZ });
          this.spawnParticle(
            interior.guardX + Math.sin(interior.guardHeading) * 0.6,
            1.35,
            interior.guardZ + Math.cos(interior.guardHeading) * 0.6,
            Math.sin(interior.guardHeading) * 14,
            0.2,
            Math.cos(interior.guardHeading) * 14,
            0xff2244,
            0.28,
            0.25,
          );
          if (this.player.dodgeTimer <= 0 && Math.random() < 0.72) {
            this.applyPlayerDamage(9);
          }
        }
      }
    }
  }

  private updateSceneVisuals(dt: number) {
    // Autonomous Day/Night Time Progression
    this.gameTimeSeconds += dt * 90; // 90x real-time speed
    this.gameTimeSeconds %= 86400;

    if (this.realm === 'earth') {
      foliageUniforms.uTime.value = this.elapsedSec;
      const high = this.player.y - this.activeGroundY(this.player.x, this.player.z) > 40;
      this.groundCover.group.visible = !high;
      if (!high) this.groundCover.update(this.player.x, this.player.z, (x, z) => resolveCircleRectCollisions(x, z, 0.5, this.buildings, this.props, this.spatialIndex).hit);
      foliageUniforms.uWind.value = this.weather === 'storm' ? 2.6 : this.weather === 'rain' ? 1.6 : 1;
      {
        const p = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : this.sunLight.color;
        const power = this.timeOfDay === 'night' ? 0.35 : TIME_PRESETS[this.timeOfDay].sunIntensity * 0.58 * (this.weather === 'clear' ? 1 : this.weather === 'rain' ? 0.62 : 0.42);
        const stormy = this.weather === 'storm' ? 1 : this.weather === 'rain' ? 0.55 : 0;
        this.water.update(this.elapsedSec, dt, this.camera.position, 0.85 + stormy * 1.9, _sunDir, this.sunLight.color, power, p);
        p.getRGB(this.sky.material.uniforms.uHaze.value, THREE.SRGBColorSpace);
        this.sky.material.uniforms.uGain.value = this.timeOfDay === 'night' ? 0.05 : (this.timeOfDay === 'noon' ? 0.42 : 0.5) * (1 - stormy * 0.45);
        this.sky.material.uniforms.time.value = this.elapsedSec;
        this.sky.material.uniforms.cloudCoverage.value = 0.32 + stormy * 0.35;
        this.clouds.update(this.elapsedSec, dt, 0.5 + stormy * 0.5, _sunDir, this.sunLight.color, power, p, stormy);
        this.fx.wind.set(1.6 + stormy * 3.4, 0, 0.6 + stormy * 1.3);
        roadSurface.wet = this.wetRoadFactor;
        // smoke from volcanoes in view
        for (const v of PEAK_SITES) {
          if (!v.active || !v.volcano) continue;
          const d = Math.hypot(v.x - this.camera.position.x, v.z - this.camera.position.z);
          if (d > 2600 || Math.random() > dt * 7) continue;
          const y = groundHeightAt(v.x, v.z) + 6;
          this.fx.emit('smoke', v.x + (Math.random() - 0.5) * v.r * 0.08, y, v.z + (Math.random() - 0.5) * v.r * 0.08, 0, 14 + Math.random() * 8, 0, { size: 9, grow: 9, life: 16, color: Math.random() < 0.5 ? 0x4d4845 : 0x8d8883, alpha: 0.75, heat: 1.6 });
          if (d < 900 && Math.random() < 0.3) for (let i = 0; i < 6; i++) this.fx.emit('spark', v.x, y, v.z, (Math.random() - 0.5) * 14, 16 + Math.random() * 14, (Math.random() - 0.5) * 14, { size: 0.5, grow: 0, life: 3, color: 0xff7a28, alpha: 1 });
        }
      }
      if (this.sky) {
        this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
      }

      const totalMin = Math.floor(this.gameTimeSeconds / 60);
      const hours = Math.floor(totalMin / 60) % 24;

      let computedTod: TimeOfDay = 'noon';
      if (hours >= 5 && hours < 7) computedTod = 'dawn';
      else if (hours >= 7 && hours < 17) computedTod = 'noon';
      else if (hours >= 17 && hours < 19.5) computedTod = 'golden';
      else computedTod = 'night';

      if (computedTod !== this.timeOfDay) {
        this.applyTimeOfDay(computedTod);
      }

      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 180 + Math.random() * 180;
        const roll = Math.random();
        if (roll < 0.58) this.weather = 'clear';
        else if (roll < 0.84) this.weather = 'rain';
        else this.weather = 'storm';
      }

      // Smooth wet pavement specular glossiness when raining or storming
      const targetWet = this.weather === 'clear' ? 0 : this.weather === 'rain' ? 0.72 : 1.0;
      this.wetRoadFactor = THREE.MathUtils.damp(this.wetRoadFactor, targetWet, 0.85, dt);
      if (this.roadMatEW && this.roadMatNS && this.runwayMat) {
        const roadRough = THREE.MathUtils.lerp(0.78, 0.34, this.wetRoadFactor);
        const roadMetal = THREE.MathUtils.lerp(0.04, 0.1, this.wetRoadFactor);
        this.roadMatEW.roughness = roadRough;
        this.roadMatNS.roughness = roadRough;
        this.roadMatEW.metalness = roadMetal;
        this.roadMatNS.metalness = roadMetal;
        this.runwayMat.roughness = THREE.MathUtils.lerp(0.72, 0.18, this.wetRoadFactor);
        this.runwayMat.metalness = roadMetal;
      }

      if (this.rainLines) {
        this.rainLines.position.set(this.camera.position.x, 0, this.camera.position.z);
        const mat = this.rainLines.material as THREE.LineBasicMaterial;
        const targetOpacity = this.weather === 'clear' ? 0 : this.weather === 'rain' ? 0.56 : 0.78;
        mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 3, dt);
        this.rainLines.visible = mat.opacity > 0.01;

        if (this.rainLines.visible) {
          const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const fall = dt * 42;
          const windX = dt * 6;
          for (let i = 0; i < arr.length; i += 6) {
            arr[i] -= windX;
            arr[i + 1] -= fall;
            arr[i + 3] -= windX;
            arr[i + 4] -= fall;
            if (arr[i + 1] < 0) {
              const rx = (Math.random() - 0.5) * 105;
              const ry = 35 + Math.random() * 10;
              const rz = (Math.random() - 0.5) * 105;
              arr[i] = rx;
              arr[i + 1] = ry;
              arr[i + 2] = rz;
              arr[i + 3] = rx - 0.22;
              arr[i + 4] = ry + 1.55;
              arr[i + 5] = rz - 0.12;
            }
          }
          posAttr.needsUpdate = true;
        }
      }

      if (this.weather === 'storm') {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 9 + Math.random() * 15;
          this.sunLight.intensity = 5.2;
          setTimeout(() => {
            if (this.realm === 'earth') {
              this.sunLight.intensity = TIME_PRESETS[this.timeOfDay].sunIntensity;
            }
          }, 110);
          this.audio.playThunder();
        }
      }
    } else if (this.realm === 'iss') {
      this.issStage?.update(this.elapsedSec, dt);
      if (this.spaceStars) {
        this.spaceStars.position.copy(this.camera.position);
      }
      if (this.rainLines) this.rainLines.visible = false;
    } else if (this.realm === 'moon') {
      if (this.moonEarthGlobe) {
        this.moonEarthGlobe.rotation.y += dt * 0.018;
        this.moonEarthGlobe.position.copy(this.camera.position).addScaledVector(MOON_SKY_EARTH_DIR, MOON_SKY_EARTH_DIST);
        if (this.moonEarthAtmo) {
          this.moonEarthAtmo.position.copy(this.moonEarthGlobe.position);
          this.moonEarthAtmo.lookAt(this.camera.position);
        }
      }
      if (this.spaceStars) {
        this.spaceStars.position.copy(this.camera.position);
      }
      if (this.rainLines) this.rainLines.visible = false;
    }
    if (!this.activeInterior) {
      this.updateShadowFrustumCenter();
    } else {
      // Animate interior disco floor lights, bank vault door swing, alarm light, guard & clerk
      const interior = this.activeInterior;
      const stage = interior.stage;
      if (stage.obstacles) {
        for (const rig of [stage.clerkRig, ...(stage.people ?? [])]) this.animateCharacterRig(rig, this.elapsedSec * 1.5, 0, false, 0, true, 0, false, true, dt);
      } else stage.clerkRig.hips.position.y = 0.92 + Math.sin(this.elapsedSec * 2.2) * 0.015;
      if (stage.vaultDoorPivot) {
        const targetRot = interior.vaultOpen ? -Math.PI * 0.58 : 0;
        stage.vaultDoorPivot.rotation.y = THREE.MathUtils.damp(stage.vaultDoorPivot.rotation.y, targetRot, 6, dt);
      }
      if (stage.alarmLight) {
        const mat = stage.alarmLight.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = interior.vaultOpen || interior.activeActivity === 'cracking'
          ? 0.4 + 2.6 * Math.abs(Math.sin(this.elapsedSec * 9))
          : 0.2;
      }
      if (stage.guardRig) {
        stage.guardRig.group.position.set(interior.guardX, 0, interior.guardZ);
        stage.guardRig.group.rotation.y = interior.guardHeading;
        if (!interior.guardAlive) {
          stage.guardRig.group.position.y = 0.16;
          stage.guardRig.group.rotation.x = THREE.MathUtils.damp(stage.guardRig.group.rotation.x, -Math.PI / 2, 12, dt);
        } else {
          stage.guardRig.group.rotation.x = 0;
          this.animateCharacterRig(
            stage.guardRig,
            this.elapsedSec * 3.0,
            interior.guardHostile ? 2.4 : 0,
            interior.guardHostile,
            0,
            false,
            1,
            false,
            true,
            dt,
          );
        }
      }
      for (let i = 0; i < stage.discoLights.length; i++) {
        const mat = stage.discoLights[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.8 + 0.9 * Math.sin(this.elapsedSec * 6 + i * 1.4);
      }
    }

    this.visFrame++;
    this.farBuilds = 0;
    if (this.isMobileGpu && this.visFrame % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    // Distance-Culled Pedestrian Visual Updates (Super fast 60 FPS across 40+ NPCs!)
    if (!this.activeInterior) {
      const refX = this.phase === 'title' ? 0 : this.player.x;
      const refZ = this.phase === 'title' ? 0 : this.player.z;

      let phones = 0;
      for (const ped of this.peds) {
        if (this.phase === 'title' && ped.personality !== 'trader' && ped.route.length > 0) {
          const target = ped.route[ped.waypointIdx % ped.route.length];
          const dx = target[0] - ped.x;
          const dz = target[1] - ped.z;
          if (Math.hypot(dx, dz) < 1.6) ped.waypointIdx = (ped.waypointIdx + 1) % ped.route.length;
          ped.heading = dampAngle(ped.heading, Math.atan2(dx, dz), 8, dt);
          ped.x += Math.sin(ped.heading) * ped.speed * dt;
          ped.z += Math.cos(ped.heading) * ped.speed * dt;
          ped.walkCycle += ped.speed * dt * strideOf(ped.rig, ped.speed);
        }

        const distSq = (ped.x - refX) ** 2 + (ped.z - refZ) ** 2;
        if (distSq > 145 * 145) {
          ped.rig.group.visible = false;
          continue;
        }
        ped.rig.group.visible = true;

        if (!ped.alive) {
          if (ped.rig.targetMarker) ped.rig.targetMarker.visible = false;
          if (ped.rig.lockMarker) ped.rig.lockMarker.visible = false;
          this.poseFallen(ped, true, dt);
          continue;
        }

        if (ped.knockdownTimer && ped.knockdownTimer > 0) {
          // flat on the back, then pushing back up for the last 0.6 s
          const down = ped.knockdownTimer > 0.6;
          this.poseFallen(ped, down, dt);
          continue;
        }
        ped.rig.group.rotation.x = 0;
        ped.rig.group.position.set(ped.x, this.activeGroundY(ped.x, ped.z) + (this.realm === 'iss' ? 0.32 + Math.sin(this.elapsedSec * 0.5 + ped.id) * 0.08 : distSq < 60 * 60 ? this.standOnPaving(ped, ped.x, ped.z) : 0), ped.z);
        ped.rig.group.rotation.y = ped.heading;

        const isMissionTarget = ped.missionLevel === this.missionState.levelNumber;
        const isLockedPed = this.lockedTarget?.kind === 'ped' && this.lockedTarget.id === ped.id;
        if (ped.rig.targetMarker) {
          ped.rig.targetMarker.visible = isMissionTarget || ped.hostile;
          if (ped.rig.targetMarker.visible) {
            ped.rig.targetMarker.rotation.y = this.elapsedSec * 3.0;
            ped.rig.targetMarker.position.y = 2.45 + Math.sin(this.elapsedSec * 5.2 + ped.id) * 0.12;
          }
        }
        if (ped.rig.lockMarker) {
          ped.rig.lockMarker.visible = isLockedPed;
          if (isLockedPed) {
            ped.rig.lockMarker.rotation.y = -this.elapsedSec * 4.5;
          }
        }

        const every = distSq < 60 * 60 ? 1 : 2;
        if (distSq < 78 * 78 && (this.visFrame + ped.id) % every === 0) {
          const socialGesture: PedGesture | null = ped.social ? ped.social.gesture : null;
          const m = motionOf(ped.rig);
          m.busyArms = socialGesture !== null;
          m.crouchTo = socialGesture === 'cower' ? 1 : socialGesture === 'kneel' ? 0.94 : 0;
          if (!ped.kerbWait) m.look = this.whereToLook(ped, Math.sqrt(distSq));
          this.animateCharacterRig(
            ped.rig,
            ped.walkCycle,
            ped.move ?? 0,
            ped.hostile || ped.aimAnimTimer > 0 || ped.meleeTimer > 0,
            ped.aimAnimTimer > 0.25 ? 0.8 : 0,
            ped.meleeTimer > 0,
            ped.meleeStep ?? 1,
            ped.staggerTimer > 0,
            true,
            dt * every,
            this.realm === 'iss' && !ped.hostile && !ped.social,
            ped.punchTimer !== undefined && ped.punchTimer > 0 ? THREE.MathUtils.clamp(1 - ped.punchTimer / 0.36, 0, 0.999) : -1,
            ped.meleeTimer > 0 || (ped.hostile && ped.rig.heldWeapon === 'fists' && !ped.fleeing) ? 1 : 0,
          );
          applyGesture(ped.rig, socialGesture, this.elapsedSec + ped.id, dt * every);
          if (holdsPhone(socialGesture) && ped.rig.palm && phones < this.phoneMesh.instanceMatrix.count) {
            ped.rig.palm(_v3B, _quat);
            // lying in the palm, screen towards the face
            _quat.multiply(_phoneTurn);
            this.phoneMesh.setMatrixAt(phones++, _mat4.compose(_v3B, _quat, _scale.set(1, 1, 1)));
          }
        }
      }

      this.phoneMesh.count = phones;
      this.phoneMesh.visible = phones > 0;
      if (phones) this.phoneMesh.instanceMatrix.needsUpdate = true;

      if (this.realm === 'earth') {
        for (const c of this.collectibles) {
          if (c.collected) continue;
          const mesh = this.collectibleMeshes.get(c.id);
          if (mesh) {
            mesh.rotation.y = this.elapsedSec * 2.2;
            mesh.position.y = c.y + Math.sin(this.elapsedSec * 3.0 + c.x) * 0.16;
          }
        }
      }
      for (const d of this.drops) {
        d.mesh.rotation.y = this.elapsedSec * 2.6;
        d.mesh.position.y = d.y + Math.sin(this.elapsedSec * 3.5 + d.id) * 0.12;
      }

      if (this.realm === 'earth' && this.waypointBeacon && this.waypointBeacon.visible) {
        this.waypointBeacon.rotation.y = this.elapsedSec * 1.4;
        const pulse = 1 + Math.sin(this.elapsedSec * 3.5) * 0.12;
        this.waypointBeacon.scale.set(pulse, 1, pulse);
      }

      for (const v of this.vehicles) {
        const rig = this.vehicleRigs.get(v.id);
        if (!rig) continue;
        const d2 = (v.x - refX) ** 2 + (v.z - refZ) ** 2;
        const big = v.spec.isAircraft || v.spec.isSpacecraft || v.spec.length > 12;
        if (!v.isPlayerDriven && d2 > 225 * 225) {
          rig.group.visible = false;
          continue;
        }
        rig.group.visible = true;
        // hysteresis, so a car on the boundary does not flicker between the two
        const farCar = !big && !v.isPlayerDriven && !v.destroyed && !(v.isPoliceChaser && d2 < 80 * 80) && d2 > (26 * (rig.far?.visible ? 0.92 : 1)) ** 2;
        this.showMerged(v, rig, farCar);
        // your own driver shows through the glass, unless you are looking out from the seat
        const yours = v.isPlayerDriven && !rig.seat && !v.spec.isSpacecraft && this.cameraMode !== 'hood';
        rig.driverHead.visible = !v.destroyed && (yours || (v.hasDriver && !v.driverEliminated && !v.isPlayerDriven));
        // roads are laid a little above the ground: the tyres stand on the tarmac, not in it
        const onWheels = !v.airborne && !v.spec.isWatercraft && !v.spec.isSpacecraft && d2 < 150 * 150 && !(v.isPlayerDriven && this.wasInWater);
        const grounded = onWheels && (!v.spec.isAircraft || v.y - this.activeGroundY(v.x, v.z) < 0.15);
        rig.group.position.set(v.x, v.y + (grounded ? this.standOnPaving(v, v.x, v.z) : 0), v.z);
        rig.group.rotation.y = v.heading;

        const isEnemyVeh = !v.destroyed && (v.isPoliceChaser || this.director.isFoe(v));
        const isLockedVeh = !v.destroyed && this.lockedTarget?.kind === 'vehicle' && this.lockedTarget.id === v.id;
        if (rig.targetMarker) {
          rig.targetMarker.visible = isEnemyVeh;
          if (isEnemyVeh) {
            rig.targetMarker.rotation.y = this.elapsedSec * 3.0;
            rig.targetMarker.position.y = v.spec.height + 0.95 + Math.sin(this.elapsedSec * 5) * 0.12;
          }
        }
        if (rig.lockMarker) {
          rig.lockMarker.visible = isLockedVeh;
          if (isLockedVeh) {
            rig.lockMarker.rotation.y = -this.elapsedSec * 4.5;
          }
        }
        if (farCar) continue;

        const bodyRoll =
          v.spec.isAircraft || v.spec.isWatercraft ? 0 : v.spec.isMotorcycle
              ? -THREE.MathUtils.clamp(Math.atan((v.speed * v.speed * Math.tan(v.steerAngle)) / (1.4 * 9.81)), -0.75, 0.75) * Math.min(1, v.speed / 5)
              : THREE.MathUtils.clamp((v.speed * v.speed * Math.tan(v.steerAngle)) / (v.spec.length * 0.56), -10, 10) * 0.0062;
        rig.chassisGroup.rotation.z = THREE.MathUtils.damp(
          rig.chassisGroup.rotation.z,
          bodyRoll + v.rollAngle,
          9,
          dt,
        );
        rig.chassisGroup.rotation.x = THREE.MathUtils.damp(
          rig.chassisGroup.rotation.x,
          v.pitchAngle,
          10,
          dt,
        );

        if (v.suspY || v.suspV) {
          v.suspV = ((v.suspV ?? 0) - (v.suspY ?? 0) * 190 * dt) * Math.max(0, 1 - 9 * dt);
          v.suspY = THREE.MathUtils.clamp((v.suspY ?? 0) + v.suspV * dt, -0.22, 0.14);
          if (Math.abs(v.suspY) + Math.abs(v.suspV) < 0.002) v.suspY = v.suspV = 0;
        }
        rig.chassisGroup.position.y = v.suspY ?? 0;
        for (const pivot of rig.frontSteerPivots) {
          pivot.rotation.y = v.steerAngle;
        }
        for (const w of rig.wheels) {
          w.rotation.x = v.wheelSpin;
        }
        if (rig.propeller) {
          const rpm = v.destroyed ? 0 : v.isPlayerDriven ? Math.max(14, Math.abs(v.speed) * 1.45) : Math.abs(v.speed) * 1.2;
          rig.propeller.rotation.z += rpm * dt;
        }
        if (rig.gear) {
          const up = v.y - this.activeGroundY(v.x, v.z) > 14 ? 1 : 0;
          const k = THREE.MathUtils.damp((rig.gear.userData.k as number) ?? 0, up, 1.6, dt);
          rig.gear.userData.k = k;
          rig.gear.visible = k < 0.96;
          rig.gear.position.y = k * 0.95;
          rig.gear.scale.y = 1 - k * 0.6;
        }
        if (rig.legs) {
          const flying = (this.spaceTrip?.rocketId === v.id && this.spaceTrip.stage !== 'local-landing') || this.rocketLaunchState?.vehicleId === v.id;
          for (const h of rig.legs) h.rotation.x = THREE.MathUtils.damp(h.rotation.x, flying ? 0 : 2.03, 2.2, dt);
        }
        if (rig.flameCone) {
          const burning = Boolean(
            (this.rocketLaunchState?.active && this.rocketLaunchState.vehicleId === v.id) ||
              (this.spaceTrip && this.spaceTrip.stage !== 'transit' && this.spaceTrip.rocketId === v.id),
          );
          rig.flameCone.visible = burning;
          if (burning) {
            rig.flameCone.scale.set(
              0.92 + Math.random() * 0.25,
              0.85 + Math.random() * 0.55,
              0.92 + Math.random() * 0.25,
            );
          }
        }
        if (rig.sirenRed && rig.sirenBlue) {
          const active = !v.destroyed && (v.isPoliceChaser || (v.isPlayerDriven && v.spec.isPolice && this.playerSirenOn));
          const flash = active && Math.sin(this.elapsedSec * 16) > 0;
          (rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active ? (flash ? 3.5 : 0.2) : 0.4;
          (rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active ? (!flash ? 3.5 : 0.2) : 0.4;
        }
        for (const hm of rig.headlightMeshes) {
          (hm.material as THREE.MeshStandardMaterial).emissiveIntensity = v.headlightsOn && !v.destroyed ? 2.6 : 0.25;
        }
        if (rig.headlightBeam) {
          rig.headlightBeam.visible =
            Boolean(v.headlightsOn && !v.destroyed) &&
            (this.realm !== 'earth' || this.timeOfDay === 'night' || this.timeOfDay === 'dawn' || this.weather !== 'clear' || v.isPlayerDriven);
        }
        rig.taillightMat.emissiveIntensity =
          v.destroyed ? 0.1 : v.isPlayerDriven && this.playerBraking ? 4.2 : v.headlightsOn ? 1.85 : 0.7;
      }
    }

    // Sync Player Rig
    const playerSwimming =
      !this.activeInterior && !this.player.drivenVehicleId && this.activeInWater(this.player.x, this.player.z);
    this.syncEvaSuit();
    // The old box-shaped vest doesn't fit the realistic body; armour is shown in the HUD instead
    this.playerRig.armorVest.visible = false;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    if (Math.abs(this.player.y - this.activeGroundY(this.player.x, this.player.z)) < 0.05) this.playerRig.group.position.y += this.standOnPaving(this.player, this.player.x, this.player.z);
    this.playerRig.group.rotation.set(0, this.player.heading, 0);
    const invXZ = 1 / Math.sqrt(this.player.squashY);
    this.playerRig.group.scale.set(invXZ, this.player.squashY, invXZ);
    this.animateCharacterRig(
      this.playerRig,
      this.player.walkCycle,
      this.player.speed,
      !playerSwimming && this.aimAnimTimer > 0,
      this.recoilKick,
      this.currentWeapon === 'fists',
      this.meleeStep,
      this.player.staggerTimer > 0,
      this.player.grounded,
      dt,
      playerSwimming || (this.realm === 'iss' && !this.activeInterior && this.aimAnimTimer <= 0 && this.meleeStep < 5),
      (this.currentWeapon === 'fists' || this.meleeStep >= 5) && this.aimAnimTimer > 0
        ? THREE.MathUtils.clamp(1 - this.aimAnimTimer / this.meleeAnimLen, 0, 0.999)
        : -1,
      this.currentWeapon === 'fists' && this.fightGuardTimer > 0 ? 1 : 0,
    );
    if (this.realm === 'iss' || playerSwimming) this.playerRig.weaponGroup.visible = this.aimAnimTimer > 0 && this.playerRig.heldWeapon !== 'fists';
    else if (this.playerRig.heldWeapon) this.playerRig.weaponGroup.visible = this.playerRig.heldWeapon !== 'fists';
    if (this.mount) this.poseRider();
    this.sitOnVehicle(dt);
    if (this.parachute) {
      this.parachute.position.set(this.player.x, this.player.y, this.player.z);
      this.parachute.rotation.set(Math.sin(this.elapsedSec * 0.9) * 0.07, this.player.heading, Math.sin(this.elapsedSec * 0.7) * 0.09);
      if (this.player.drivenVehicleId || this.player.grounded || this.realm !== 'earth') this.closeParachute();
    }

    // Smoke, dust, fire and spray
    this.fx.air = this.realm === 'moon' ? 0 : 1;
    this.fx.gravity = this.realm === 'moon' ? MOON_GRAVITY : this.realm === 'iss' ? 0 : GRAVITY;
    const place = `${this.realm}${this.activeInterior ? ' indoors' : ''}`;
    if (place !== this.bloodPlace) {
      // the same spot on another world, or in another room, is not the same floor
      this.bloodPlace = place;
      this.blood.clear();
    }
    this.blood.update(dt);
    this.fx.update(dt, this.activeInterior ? () => 0 : (x, z) => Math.max(this.activeGroundY(x, z), this.realm === 'earth' && this.activeInWater(x, z) ? SEA_LEVEL : -99));
    const fogNow = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog : null;
    this.fx.light(_sunDir, this.sunLight.color, this.activeInterior ? 1.2 : this.timeOfDay === 'night' ? 0.35 : this.sunLight.intensity * (this.realm === 'earth' ? 0.58 : 1), fogNow?.color ?? new THREE.Color(0), fogNow?.density ?? 0);
    this.fx.sync(this.camera);

    // Pooled Projectiles
    for (let i = 0; i < this.projectilePool.length; i++) {
      const pr = this.projectilePool[i];
      if (!pr.active) {
        _mat4.makeScale(0, 0, 0);
        this.projectileInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      _v3B.set(pr.x, pr.y, pr.z);
      _v3Dir.set(pr.vx, pr.vy, pr.vz).normalize();
      _quat.setFromUnitVectors(_v3Fwd, _v3Dir);
      _scale.set(1, 1, 1);
      _mat4.compose(_v3B, _quat, _scale);
      this.projectileInstanced.setMatrixAt(i, _mat4);
      this.projectileInstanced.setColorAt(i, pr.fromPlayer ? _projPlayerColor : _projEnemyColor);
    }
    this.projectileInstanced.instanceMatrix.needsUpdate = true;
    if (this.projectileInstanced.instanceColor) this.projectileInstanced.instanceColor.needsUpdate = true;

    this.updateCamera(dt);
  }

  private updateCamera(dt: number) {
    if (this.phase === 'title') {
      const t = this.elapsedSec * 0.14;
      const camX = 32 + Math.sin(t) * 44;
      const camZ = Math.cos(t * 0.7) * 95;
      const camY = 18 + Math.sin(t * 1.3) * 5;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(-20, 8, camZ * 0.35 - 10);
      return;
    }

    const activeDriven =
      this.player.drivenVehicleId && !this.activeInterior
        ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
        : null;

    const focus = this.getPlayerWorldFocus();
    const isShortLandscape = this.camera.aspect > 1.35 && (this.container.clientHeight || 800) <= 520;
    const isPortrait = this.camera.aspect < 0.95;
    let dist = isPortrait ? 5.0 : isShortLandscape ? 4.1 : 4.6;
    let height = isShortLandscape ? 1.8 : 2.1;
    let targetYaw = this.camState.yaw;

    if (activeDriven) {
      if (!this.pointerDown && Math.abs(activeDriven.speed) > 5) {
        this.camState.driveYawOffset = dampAngle(this.camState.driveYawOffset, 0, 3.2, dt);
      }
      targetYaw = activeDriven.heading + this.camState.driveYawOffset;
      if (activeDriven.spec.spacecraftRole === 'rocket') {
        dist = this.spaceTrip ? 52 : isShortLandscape ? 16.5 : 19.5;
        height = this.spaceTrip ? 2 : isShortLandscape ? 6.5 : 7.8;
        targetYaw = activeDriven.heading + 0.65;
      } else if (activeDriven.spec.spacecraftRole === 'ufo') {
        dist = isShortLandscape ? 8.2 : 9.5;
        height = isShortLandscape ? 2.7 : 3.2;
      } else if (activeDriven.spec.isAircraft) {
        if (this.cameraMode === 'chase-far') {
          dist = isShortLandscape ? 10.5 : 12.2;
          height = isShortLandscape ? 3.5 : 4.2;
        } else if (this.cameraMode === 'chase-close') {
          dist = isShortLandscape ? 8.2 : 9.4;
          height = isShortLandscape ? 2.8 : 3.2;
        } else if (this.cameraMode === 'hood') {
          dist = -0.9;
          height = 2.05;
        } else {
          dist = isShortLandscape ? 12.5 : 14.5;
          height = isShortLandscape ? 4.8 : 5.6;
          targetYaw = activeDriven.heading + 0.55;
        }
      } else if (this.cameraMode === 'chase-far') {
        dist = isShortLandscape ? 5.3 : 6.0;
        height = isShortLandscape ? 2.05 : 2.35;
      } else if (this.cameraMode === 'chase-close') {
        dist = isShortLandscape ? 4.2 : 4.7;
        height = isShortLandscape ? 1.7 : 1.9;
      } else if (this.cameraMode === 'hood') {
        dist = -0.35;
        height = 1.45;
      } else {
        dist = isShortLandscape ? 8.2 : 9.4;
        height = isShortLandscape ? 3.5 : 4.0;
        targetYaw = activeDriven.heading + 0.55;
      }
      const baseFov = isPortrait ? Math.min(82, this.cameraFov + 5) : this.cameraFov;
      const speedFov = baseFov + Math.min(13, (Math.abs(activeDriven.speed) / activeDriven.spec.maxSpeed) * 13);
      this.camState.fov = THREE.MathUtils.damp(this.camState.fov, speedFov, 5, dt);
    } else if (this.activeInterior) {
      dist = isShortLandscape ? 3.2 : 3.6;
      height = 1.5 + this.camState.pitchOffset * 1.6;
      this.camState.fov = THREE.MathUtils.damp(this.camState.fov, Math.min(82, this.cameraFov + 4), 6, dt);
    } else {
      dist = isPortrait ? 4.9 : isShortLandscape ? 3.9 : 4.5;
      height = (isShortLandscape ? 1.72 : 1.98) + this.camState.pitchOffset * 2.8;
      const footFov = isPortrait ? Math.min(82, this.cameraFov + 5) : isShortLandscape ? Math.min(82, this.cameraFov + 4) : this.cameraFov;
      this.camState.fov = THREE.MathUtils.damp(this.camState.fov, footFov, 6, dt);
    }

    if (Math.abs(this.camera.fov - this.camState.fov) > 0.14) {
      this.camera.fov = this.camState.fov;
      this.camera.updateProjectionMatrix();
    }

    let desiredX = focus.x - Math.sin(targetYaw) * dist;
    let desiredZ = focus.z - Math.cos(targetYaw) * dist;
    let desiredY = focus.y + height;

    if (this.activeInterior) {
      const s = this.activeInterior.stage;
      desiredX = THREE.MathUtils.clamp(desiredX, -s.halfW + 0.25, s.halfW - 0.25);
      desiredZ = THREE.MathUtils.clamp(desiredZ, -s.halfD + 0.25, s.halfD - 0.25);
      desiredY = THREE.MathUtils.clamp(desiredY, 1.3, s.wallH ? s.wallH - 0.35 : 5.2);
    } else if (this.realm === 'iss') {
      if (this.eva) {
        dist = isShortLandscape ? 4.6 : 5.6;
        const pitch = THREE.MathUtils.clamp(this.camState.pitchOffset, -1, 1) * 0.9;
        desiredX = focus.x - Math.sin(targetYaw) * dist * Math.cos(pitch);
        desiredZ = focus.z - Math.cos(targetYaw) * dist * Math.cos(pitch);
        desiredY = focus.y + 0.6 + Math.sin(pitch) * dist;
        const q = { x: desiredX, y: desiredY, z: desiredZ };
        pushOutOfIss(q, 0.5);
        desiredX = q.x;
        desiredY = q.y;
        desiredZ = q.z;
      } else {
        // stay inside the cabin: pull in until the camera clears the walls
        let d = 0.3;
        while (d < 2.9 && insideIss(focus.x - Math.sin(targetYaw) * (d + 0.12), focus.z - Math.cos(targetYaw) * (d + 0.12), 0.2)) d += 0.1;
        desiredX = focus.x - Math.sin(targetYaw) * d;
        desiredZ = focus.z - Math.cos(targetYaw) * d;
        desiredY = THREE.MathUtils.clamp(focus.y + 0.35 + this.camState.pitchOffset * 1.4, 0.45, 2.42);
      }
    } else if (dist > 0.5) {
      const col = resolveCircleRectCollisions(desiredX, desiredZ, 0.85, this.buildings, [], this.spatialIndex);
      if (col.hit) {
        desiredX = THREE.MathUtils.lerp(focus.x, col.x, 0.88);
        desiredZ = THREE.MathUtils.lerp(focus.z, col.z, 0.88);
      }
      const groundAtCam = this.activeGroundY(desiredX, desiredZ);
      if (desiredY < groundAtCam + 1.0) desiredY = groundAtCam + 1.0;
    }

    if (this.cine?.pages && this.realm !== 'iss' && (this.cine.page > 0 || this.cine.pages[0].kind === 'line')) {
      // a conversation: round to the front, close on you, drifting a little
      const far = activeDriven ? Math.max(4.2, activeDriven.spec.length * (activeDriven.spec.isAircraft ? 1.15 : 1.25)) : 2.7;
      const a = (activeDriven?.heading ?? this.player.heading) + 0.6 + Math.sin(this.cine.t * 0.16) * 0.3;
      const head = activeDriven ? activeDriven.y + Math.min(2.2, activeDriven.spec.height * 0.62) : this.player.y + 1.45;
      let x = focus.x + Math.sin(a) * far;
      let z = focus.z + Math.cos(a) * far;
      const col = resolveCircleRectCollisions(x, z, 0.6, this.buildings, [], this.spatialIndex);
      if (this.realm === 'earth' && col.hit) {
        x = THREE.MathUtils.lerp(focus.x, col.x, 0.9);
        z = THREE.MathUtils.lerp(focus.z, col.z, 0.9);
      }
      const y = Math.max(head + far * 0.12, this.activeGroundY(x, z) + 0.8);
      this.camState.pos.set(x, y, z);
      // you stand to the right of the words
      this.camState.look.set(focus.x + Math.cos(a) * far * 0.2, head - far * 0.09, focus.z - Math.sin(a) * far * 0.2);
      this.camera.position.copy(this.camState.pos);
      this.camera.lookAt(this.camState.look);
      return;
    }

    if (this.cine && this.realm !== 'iss') {
      // a crane shot: high and wide, swinging down to settle behind the player
      const u = THREE.MathUtils.clamp(this.cine.t / this.cine.len, 0, 1);
      const k = 1 - u * u * (3 - 2 * u);
      const reach = this.cine.len > 3 ? 62 : 26;
      if (this.cine.swing === null) {
        this.cine.roofs = this.realm === 'earth' ? this.buildings.filter((b) => b.maxX > focus.x - 90 && b.minX < focus.x + 90 && b.maxZ > focus.z - 90 && b.minZ < focus.z + 90) : [];
        // come in from whichever side has the fewest buildings in the way
        let least = Infinity;
        for (const s of [1.9, -1.9, 1.2, -1.2, 2.7, 0.6, -0.6]) {
          const need = this.clearHeight(focus, targetYaw + s, dist + reach) + this.clearHeight(focus, targetYaw + s * 0.5, dist + reach * 0.5);
          if (need < least - 1) {
            least = need;
            this.cine.swing = s;
          }
        }
        this.cine.swing ??= 1.9;
      }
      const a = targetYaw + k * this.cine.swing;
      const wide = reach * k;
      const high = Math.max((this.cine.len > 3 ? 30 : 11) * k, k > 0.02 ? Math.min(95, this.clearHeight(focus, a, dist + wide)) * Math.min(1, k * 3) : 0);
      const x = focus.x - Math.sin(a) * (dist + wide);
      const z = focus.z - Math.cos(a) * (dist + wide);
      const y = Math.max(focus.y + height + high, this.activeGroundY(x, z) + 2);
      this.camState.pos.set(x, y, z);
      this.camState.look.set(focus.x + Math.sin(targetYaw) * 1.6 * (1 - k), focus.y, focus.z + Math.cos(targetYaw) * 1.6 * (1 - k));
      this.camera.position.copy(this.camState.pos);
      this.camera.lookAt(this.camState.look);
      return;
    }

    // On the road the camera swings round with the car; if it trails behind, every corner looks like a slide.
    const onWheels = Boolean(activeDriven && !activeDriven.spec.isAircraft && !activeDriven.spec.spacecraftRole && dist > 0.5);
    if (onWheels) {
      // the distance it used to fall back by at speed
      const back = activeDriven!.speed * (1 / 10 - 1 / 18);
      desiredX -= Math.sin(activeDriven!.heading) * back;
      desiredZ -= Math.cos(activeDriven!.heading) * back;
    }
    const dampK = this.camCut ? 1e4 : this.cameraMode === 'hood' ? 28 : onWheels ? 18 : 10;
    this.camState.pos.x = THREE.MathUtils.damp(this.camState.pos.x, desiredX, dampK, dt);
    this.camState.pos.y = THREE.MathUtils.damp(this.camState.pos.y, desiredY, dampK, dt);
    this.camState.pos.z = THREE.MathUtils.damp(this.camState.pos.z, desiredZ, dampK, dt);

    const lookAheadDist = this.cameraMode === 'hood' ? 14 : activeDriven ? 1.8 : 1.5;
    const lookYOffset = activeDriven ? (isShortLandscape ? -0.22 : -0.1) : isShortLandscape ? -0.35 : -0.18;
    const lookAheadX = focus.x + Math.sin(targetYaw) * lookAheadDist;
    const lookAheadZ = focus.z + Math.cos(targetYaw) * lookAheadDist;
    this.camState.look.x = THREE.MathUtils.damp(this.camState.look.x, lookAheadX, this.camCut ? 1e4 : 15, dt);
    this.camState.look.y = THREE.MathUtils.damp(this.camState.look.y, focus.y + lookYOffset, this.camCut ? 1e4 : 15, dt);
    this.camState.look.z = THREE.MathUtils.damp(this.camState.look.z, lookAheadZ, this.camCut ? 1e4 : 15, dt);
    this.camCut = false;

    this.camera.position.copy(this.camState.pos);
    this.camera.lookAt(this.camState.look);

    if (this.camState.trauma > 0.001) {
      const shake = this.camState.trauma * this.camState.trauma;
      _euler.set(
        (Math.random() - 0.5) * 0.04 * shake,
        (Math.random() - 0.5) * 0.04 * shake,
        (Math.random() - 0.5) * 0.05 * shake,
      );
      this.camera.rotation.x += _euler.x;
      this.camera.rotation.y += _euler.y;
      this.camera.rotation.z += _euler.z;
      this.camState.trauma = Math.max(0, this.camState.trauma - dt * 1.8);
    }
  }

  private emitHud() {
    const activeDriven =
      this.player.drivenVehicleId && !this.activeInterior
        ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
        : null;
    const near = !activeDriven && !this.activeInterior ? this.findNearestVehicle() : null;
    const nearBldg = !activeDriven && !this.activeInterior ? this.findNearestEnterableBuilding() : null;
    const nearTrader = !activeDriven && !this.activeInterior ? this.findNearestTrader() : null;
    const speedMph = activeDriven ? Math.round(Math.abs(activeDriven.speed) * 2.237) : 0;

    const charProfile = CHARACTER_PROFILES[this.characterId];
    const lifeCfg = LIFE_PATHS[this.story.lifePathId];
    const wp = this.getActiveWaypoint();
    const nav = wp
      ? computeWaypointNav(this.activeInterior?.exitWorldX ?? this.player.x, this.activeInterior?.exitWorldZ ?? this.player.z, this.player.heading, wp.x, wp.z)
      : { distanceMeters: 0, bearingDeg: 0 };

    let interiorHud: ActiveInteriorState | null = null;
    if (this.activeInterior) {
      const s = this.activeInterior.stage;
      const atExitDoor = Math.hypot(this.player.x - s.exitX, this.player.z - s.exitZ) < (s.obstacles ? 1.6 : 2.6);
      const nearVault =
        s.vaultZoneX !== undefined &&
        s.vaultZoneZ !== undefined &&
        Math.hypot(this.player.x - s.vaultZoneX, this.player.z - s.vaultZoneZ) < 2.8;
      const nearEat =
        s.eatSpotX !== undefined &&
        s.eatSpotZ !== undefined &&
        Math.hypot(this.player.x - s.eatSpotX, this.player.z - s.eatSpotZ) < (s.obstacles ? 1.3 : 2.8);
      const nearRelax =
        s.relaxSpotX !== undefined &&
        s.relaxSpotZ !== undefined &&
        Math.hypot(this.player.x - s.relaxSpotX, this.player.z - s.relaxSpotZ) < (s.obstacles ? 1.3 : 2.8);
      const canInteractCounter = Math.hypot(this.player.x - s.counterX, this.player.z - s.counterZ) < (s.obstacles ? 1.4 : 3.6);

      const nearZone: ActiveInteriorState['nearZone'] = atExitDoor
        ? 'exit'
        : nearVault
          ? 'vault'
          : nearEat
            ? 'eat'
            : nearRelax
              ? 'relax'
              : canInteractCounter
                ? 'counter'
                : 'none';

      interiorHud = {
        buildingId: this.activeInterior.building.id,
        label: doorLabel(this.activeInterior.building),
        shopType: this.activeInterior.shopType,
        robbed: this.activeInterior.robbed,
        vaultOpen: this.activeInterior.vaultOpen,
        vaultLootRemaining: s.vaultLoot.filter((l) => !l.collected).length,
        guardAlive: this.activeInterior.guardAlive,
        activeActivity: this.activeInterior.activeActivity,
        activityProgress: Number(this.activeInterior.activityProgress.toFixed(2)),
        nearZone,
        canInteractCounter,
        atExitDoor,
      };
    }

    const mission = this.missionState.current;
    const enemiesRemaining = this.peds.filter(
      (p) => p.alive && p.missionLevel === this.missionState.levelNumber,
    ).length;

    const worldPlayerX = this.activeInterior ? this.activeInterior.exitWorldX : this.player.x;
    const worldPlayerZ = this.activeInterior ? this.activeInterior.exitWorldZ : this.player.z;

    let targetHud: TargetHudInfo | null = null;
    const activeTargetRef =
      this.lockedTarget ||
      (this.lastDamagedTarget && this.lastDamagedTarget.timer > 0 ? this.lastDamagedTarget : null);

    if (activeTargetRef) {
      if (activeTargetRef.kind === 'ped') {
        const p = this.peds.find((ped) => ped.id === activeTargetRef.id);
        if (p && (p.alive || (this.lastDamagedTarget && this.lastDamagedTarget.id === p.id && this.lastDamagedTarget.timer > 0))) {
          const isMission = p.missionLevel !== undefined;
          const name = p.isAlien
            ? (p.traderName?.toUpperCase() ?? 'XENON ALIEN')
            : p.isAstronaut
              ? (p.traderName?.toUpperCase() ?? 'ISS ASTRONAUT')
              : p.isBoss
                ? (p.bossName?.toUpperCase() ?? 'GANG BOSS')
                : isMission
                  ? 'ARMED SUSPECT'
                  : p.personality === 'police'
                    ? 'POLICE OFFICER'
                    : p.personality === 'armed' || p.personality === 'enforcer'
                      ? 'ROAD CRIMINAL'
                      : 'CIVILIAN';
          const dist = Math.round(Math.hypot(p.x - this.player.x, p.z - this.player.z));
          targetHud = {
            name,
            kind: 'ped',
            health: Math.max(0, Math.round((p.hp / p.maxHp) * 100)),
            maxHealth: 100,
            distance: dist,
            isMissionTarget: isMission,
            isBoss: Boolean(p.isBoss),
            isHostile: p.hostile,
            isLocked: this.lockedTarget?.id === p.id && this.lockedTarget.kind === 'ped',
          };
        } else if (this.lockedTarget?.id === activeTargetRef.id) {
          this.lockedTarget = null;
        }
      } else if (activeTargetRef.kind === 'vehicle') {
        const v = this.vehicles.find((veh) => veh.id === activeTargetRef.id);
        if (v && (!v.destroyed || (this.lastDamagedTarget && this.lastDamagedTarget.id === v.id && this.lastDamagedTarget.timer > 0))) {
          const dist = Math.round(Math.hypot(v.x - this.player.x, v.z - this.player.z));
          targetHud = {
            name: v.spec.name.toUpperCase(),
            kind: 'vehicle',
            health: Math.max(0, Math.min(100, Math.round((v.health / (v.maxHealth ?? 130)) * 100))),
            maxHealth: 100,
            distance: dist,
            isMissionTarget: Boolean(v.isPoliceChaser || this.director.isFoe(v)),
            isBoss: false,
            isHostile: Boolean(v.isPoliceChaser || this.director.isFoe(v)),
            isLocked: this.lockedTarget?.id === v.id && this.lockedTarget.kind === 'vehicle',
          };
        } else if (this.lockedTarget?.id === activeTargetRef.id) {
          this.lockedTarget = null;
        }
      }
    }

    const enemiesOnMap = this.peds
      .filter((p) => p.alive && (p.missionLevel === this.missionState.levelNumber || p.hostile))
      .map((p) => ({
        x: p.x,
        z: p.z,
        isBoss: Boolean(p.isBoss),
        isVehicle: false,
        alive: p.alive,
      }));

    for (const v of this.vehicles) {
      if (
        !v.destroyed &&
        (v.isPoliceChaser || this.director.isFoe(v) || v.scripted === 'rival' ||
          (v.hasDriver &&
            !v.driverEliminated &&
            this.peds.some(
              (p) =>
                p.linkedVehicleId === v.id &&
                p.missionLevel === this.missionState.levelNumber,
            )))
      ) {
        enemiesOnMap.push({
          x: v.x,
          z: v.z,
          isBoss: false,
          isVehicle: true,
          alive: true,
        });
      }
    }

    let routeWaypoints: Array<{ x: number; z: number }> = [];
    let navTargetPos: { x: number; z: number } | null = null;
    if (wp) {
      navTargetPos = { x: wp.x, z: wp.z };
    } else if (activeTargetRef) {
      if (activeTargetRef.kind === 'ped') {
        const p = this.peds.find((ped) => ped.id === activeTargetRef.id && ped.alive);
        if (p) navTargetPos = { x: p.x, z: p.z };
      } else {
        const v = this.vehicles.find((veh) => veh.id === activeTargetRef.id && !veh.destroyed);
        if (v) navTargetPos = { x: v.x, z: v.z };
      }
    } else {
      const firstEnemy = this.peds.find((p) => p.alive && p.missionLevel === this.missionState.levelNumber);
      if (firstEnemy) navTargetPos = { x: firstEnemy.x, z: firstEnemy.z };
    }

    if (this.realm === 'earth' && navTargetPos && Math.hypot(worldPlayerX - navTargetPos.x, worldPlayerZ - navTargetPos.z) > 10) {
      routeWaypoints = computeStreetRouteWaypoints(worldPlayerX, worldPlayerZ, navTargetPos.x, navTargetPos.z);
    }

    const totalMin = Math.floor(this.gameTimeSeconds / 60);
    const hours = Math.floor(totalMin / 60) % 24;
    const mins = totalMin % 60;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const timeString = `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ampm}`;

    const loc = getRealmLocationDetails(this.realm, worldPlayerX, worldPlayerZ);
    if (this.realm === 'iss' && this.eva) loc.district = 'Spacewalk';
    const nearbySpaceDestPrompt =
      this.realm === 'iss' &&
      !activeDriven &&
      !this.activeInterior &&
      ((!this.eva && Math.hypot(this.player.x, this.player.z - 6.8) < 2.4) || this.atIssAirlock());

    const spaceObjective =
      this.realm === 'iss'
        ? this.eva ? 'Spacewalk: fly round the station, then come back to the Quest airlock [E]' : 'Float through the station. Quest airlock [E] for a spacewalk, forward hatch [E] to leave'
        : this.realm === 'moon'
          ? 'Explore the Lunar Colony, talk to Xenon Aliens [E], drive Rovers/UFOs or board a Rocket back to Earth'
          : mission.objective;

    const setPiece = this.step.spawned ? this.director.hud() : {};
    this.onHudUpdate({
      phase: this.phase,
      mode: activeDriven ? 'driving' : 'onfoot',
      realm: this.realm,
      country: loc.country,
      characterId: this.characterId,
      characterName: charProfile.name,
      district: this.activeInterior
        ? `${doorLabel(this.activeInterior.building)} · Inside`
        : loc.district,
      timeOfDay: this.timeOfDay,
      timeString,
      weather: this.weather,
      cameraMode: this.cameraMode,
      graphicsQuality: this.graphicsQuality,
      shadowsEnabled: this.shadowsEnabled,
      bloodOn: this.fx.bloodOn,
      cameraFov: this.cameraFov,
      cameraSensitivity: this.cameraSensitivity,
      steerSensitivity: this.steerSensitivity,
      uiSounds: this.audio.uiOn,
      speedMph,
      gear: activeDriven ? speedToGear(speedMph, activeDriven.speed < -0.5) : 'N',
      vehicleName: activeDriven ? activeDriven.spec.name : null,
      vehicleHealth: activeDriven ? Math.max(0, Math.min(100, Math.round((activeDriven.health / 130) * 100))) : 100,
      vehicleIsPolice: Boolean(activeDriven?.spec.isPolice),
      vehicleIsAircraft: Boolean(activeDriven?.spec.isAircraft),
      vehicleIsWatercraft: Boolean(activeDriven?.spec.isWatercraft),
      vehicleIsSpacecraft: Boolean(activeDriven?.spec.isSpacecraft),
      vehicleSpacecraftRole: activeDriven?.spec.spacecraftRole ?? null,
      rocketLaunching: Boolean(this.rocketLaunchState?.active || this.spaceTrip),
      spaceFlight: this.spaceTrip
        ? {
            from: this.spaceTrip.from,
            to: this.spaceTrip.to,
            label: this.spaceTrip.label,
            altitudeKm: this.spaceTrip.altitudeKm,
            speedKms: this.spaceTrip.speedKms,
            progress: Math.min(1, this.spaceTrip.elapsed / this.spaceTrip.total),
            remainingSec: Math.max(0, this.spaceTrip.total - this.spaceTrip.elapsed),
            fade: this.spaceTrip.fade,
            fadeColor: this.spaceTrip.fadeColor,
            warp: this.spaceTrip.warp,
            canWarp: this.spaceTrip.stage === 'transit' && Boolean(this.spaceTrip.segments[this.spaceTrip.segIndex]?.warp),
            nearBody:
              this.spaceTrip.stage === 'transit'
                ? this.spacePos.distanceTo(MOON_CENTER) - R_MOON < this.spacePos.length() - R_EARTH
                  ? 'Moon'
                  : 'Earth'
                : this.realm === 'moon'
                  ? 'Moon'
                  : 'Earth',
          }
        : null,
      vehicleAltitudeMeters: activeDriven?.spec.isAircraft
        ? Math.max(0, Math.round(activeDriven.y - Math.max(0, this.activeGroundY(activeDriven.x, activeDriven.z))))
        : 0,
      vehicleAutoHold: this.flightAutoHold,
      vehicleLandingMode: this.flightLandingMode,
      isSwimming: !this.activeInterior && !activeDriven && this.activeInWater(this.player.x, this.player.z),
      vehicleSirenOn: Boolean(activeDriven?.spec.isPolice && this.playerSirenOn),
      vehicleHeadlightsOn: Boolean(activeDriven?.headlightsOn),
      vehicleDrifting: Boolean(activeDriven?.drifting),
      nearbyVehicleName: near ? near.spec.name : null,
      nearbyMountName: (() => {
        if (this.mount || activeDriven || this.realm !== 'earth' || !this.countryside) return null;
        const a = this.countryside.wildlife.nearestRideable(this.player.x, this.player.z, 2.6);
        return a ? (RIDEABLE[a.species]?.name ?? null) : null;
      })(),
      ridingName: this.mount ? (RIDEABLE[this.mount.species]?.name ?? null) : null,
      nearbyAirportName:
        this.realm === 'earth' && !activeDriven && !this.airTrip
          ? (nearestAirportDesk(this.player.x, this.player.z, 7)?.name ?? null)
          : null,
      bookingAirportId: this.bookingAirportId,
      bookingDestId: this.flightDestId,
      airTrip: this.airTrip
        ? {
            stage: this.airTrip.state.stage,
            label: this.airTrip.state.label,
            flightNo: this.airTrip.state.flightNo,
            fromCity: this.airTrip.state.from.city,
            toCity: this.airTrip.state.to.city,
            toCountry: this.airTrip.state.to.country,
            altitudeFt: this.airTrip.state.altitudeFt,
            speedKmh: this.airTrip.state.speedKmh,
            progress: this.airTrip.state.progress,
            remainingSec: this.airTrip.state.remainingSec,
            fade: this.airTrip.state.fade,
            view: this.airTrip.state.view,
          }
        : null,
      nearbyPetName: (() => {
        if (this.mount || activeDriven || this.realm !== 'earth' || !this.countryside || this.activeInterior) return null;
        const a = this.countryside.wildlife.nearestStrayPet(this.player.x, this.player.z, 2.4);
        return a ? (PET_NAMES[a.species] ?? null) : null;
      })(),
      petName: this.playerPet && !this.playerPet.dead ? (PET_NAMES[this.playerPet.species] ?? null) : null,
      nearbyVehicleNeedsKill: Boolean(near && near.hasDriver && !near.driverEliminated),
      nearbyVehicleIsAircraft: Boolean(near?.spec.isAircraft),
      nearbyVehicleIsWatercraft: Boolean(near?.spec.isWatercraft),
      nearbyVehicleIsSpacecraft: Boolean(near?.spec.isSpacecraft),
      nearbyVehicleIsRocket: near?.spec.spacecraftRole === 'rocket',
      nearbySpaceDestPrompt,
      enterableBuildingName: nearBldg ? doorLabel(nearBldg) : null,
      nearbyTraderName: nearTrader ? (nearTrader.traderName ?? 'Market Trader') : null,
      interior: interiorHud,
      mapOpen: this.mapOpen,
      health: Math.round(this.player.health),
      maxHealth: Math.round(this.player.maxHealth),
      targetHud,
      armor: Math.round(this.player.armor),
      stamina: Math.round(this.player.stamina),
      cash: this.player.cash,
      kills: this.kills,
      comboCount: this.comboCount,
      hostilesNearby: this.peds.filter(
        (p) => p.alive && p.hostile && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 55,
      ).length,
      weaponId: this.currentWeapon,
      weaponName: WEAPON_SPECS[this.currentWeapon].name,
      ammo: this.ammo[this.currentWeapon],
      damageFlash: Number(this.damageFlash.toFixed(2)),
      wantedLevel: this.player.wantedLevel,
      wantedHeat: Math.round(this.player.wantedHeat),
      wantedCooldown: this.player.wantedCooldown,
      postcardsFound: this.collectibles.filter((c) => c.collected).length,
      postcardsTotal: this.collectibles.length,
      radioOn: this.audio.radioOn,
      radioStation: this.audio.radioStation,
      radioStationIdx: this.audio.stationIdx,
      masterVolume: this.audio.masterVolume,
      musicVolume: this.audio.musicVolume,
      muted: this.audio.muted,
      stuntBanner: this.stuntBanner,
      gamepad: {
        connected: this.mergedGamepad.connected,
        name: shortenGamepadName(this.mergedGamepad.id),
        leftX: Number(this.mergedGamepad.leftX.toFixed(2)),
        leftY: Number(this.mergedGamepad.leftY.toFixed(2)),
        rightX: Number(this.mergedGamepad.rightX.toFixed(2)),
        rightY: Number(this.mergedGamepad.rightY.toFixed(2)),
        ltValue: Number(this.mergedGamepad.ltValue.toFixed(2)),
        rtValue: Number(this.mergedGamepad.rtValue.toFixed(2)),
        buttons: { ...this.mergedGamepad.buttons },
      },
      story: {
        lifePathId: this.story.lifePathId,
        lifeTitle: lifeCfg.title,
        levelNumber: this.missionState.levelNumber,
        totalLevelsCompleted: Math.max(this.missionState.totalCompleted, this.progress.totalCompleted),
        unlockedLevel: this.progress.unlockedLevel,
        rankTitle: getPoliceRank(this.missionState.levelNumber),
        missionType: mission.type,
        enemiesRemaining,
        enemiesTotal: mission.enemyCount,
        objectiveProgress: mission.steps ? this.step.idx :
          mission.type === 'courier-run' ||
          mission.type === 'checkpoint-race' ||
          mission.type === 'community-rescue'
            ? this.missionCheckpointIndex
            : mission.enemyCount - enemiesRemaining,
        objectiveTotal: mission.steps ? mission.steps.length :
          mission.type === 'courier-run' ||
          mission.type === 'checkpoint-race' ||
          mission.type === 'community-rescue'
            ? mission.checkpoints.length
            : mission.enemyCount,
        lastCompletedLevel: this.lastCompletedLevel,
        lastCompletedTitle: this.lastCompletedTitle,
        lastMissionRewardCash: this.lastMissionRewardCash,
        chapterIndex: this.missionState.levelNumber - 1,
        chaptersTotal: TOTAL_POLICE_CAMPAIGN_LEVELS,
        completed: false,
        reputation: this.story.reputation,
        chapterTitle: mission.steps ? mission.title :
          this.realm === 'iss'
            ? 'ISS Orbital Station'
            : this.realm === 'moon'
              ? 'Lunar Colony Sector'
              : mission.title,
        objective: this.customWaypoint
          ? `Follow GPS pin to ${loc.district}`
          : this.currentStep()?.label ?? spaceObjective,
        actTitle: mission.act ? `Act ${mission.act} · ${mission.actTitle}` : undefined,
        missionTitle: mission.title,
        brief: mission.brief,
        stepTimeLeft: !this.step.spawned ? undefined : setPiece.secondsLeft !== undefined ? Math.ceil(setPiece.secondsLeft) : this.step.timeLeft > 0 ? Math.ceil(this.step.timeLeft) : undefined,
        counter: setPiece.counter,
        bar: setPiece.bar,
        cine: this.cine ? { title: this.cine.title, place: this.cine.place, act: this.cine.act, page: this.cine.pages?.[this.cine.page] } : null,
        lastResult: this.lastResult,
        canRetry: this.step.spawned && (this.step.idx > 0 || this.run.placed),
        dialogue: this.missionDialogue ? { who: this.missionDialogue.who, speaker: this.missionDialogue.speaker, text: this.missionDialogue.text } : null,
        autopilot: this.autopilot,
        canAutopilot: Boolean(activeDriven?.spec.isAircraft && !activeDriven.spec.isSpacecraft),
        locationName: this.realm === 'earth' ? mission.locationName : loc.district,
        targetX: wp ? wp.x : mission.targetX,
        targetZ: wp ? wp.z : mission.targetZ,
        distanceMeters: nav.distanceMeters,
        bearingDeg: nav.bearingDeg,
        pendingBeat: this.story.pendingBeat,
      },
      minimap: {
        playerX: worldPlayerX,
        playerZ: worldPlayerZ,
        heading: this.player.heading,
        vehicles: this.vehicles.map((v) => ({
          x: v.x,
          z: v.z,
          isPolice: Boolean(v.spec.isPolice),
          isAircraft: Boolean(v.spec.isAircraft),
          isWatercraft: Boolean(v.spec.isWatercraft),
          isSpacecraft: Boolean(v.spec.isSpacecraft),
          isDriven: v.isPlayerDriven,
          destroyed: v.destroyed,
        })),
        collectibles: this.realm === 'earth' ? this.collectibles.filter((c) => !c.collected).map((c) => ({ x: c.x, z: c.z })) : [],
        enterables: this.enterableMinimapCache,
        waypoint: wp,
        enemies: enemiesOnMap,
        routeWaypoints,
      },
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private pollGamepadInputs() {
    let firstPhysical: GamepadLike | null = null;
    try {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (gp && gp.connected) {
          firstPhysical = gp;
          break;
        }
      }
    } catch {
      firstPhysical = null;
    }

    this.physicalGamepad = readStandardGamepadState(firstPhysical);
    this.mergedGamepad = mergeGamepadSnapshots(this.physicalGamepad, this.virtualGamepad);
    const { justPressed } = diffGamepadButtons(this.prevGamepadButtons, this.mergedGamepad.buttons);
    this.prevGamepadButtons = { ...this.mergedGamepad.buttons };

    for (const [k, v] of Object.entries(justPressed)) {
      if (v) this.pendingGamepadEdges[k as keyof GamepadButtonsState] = true;
    }

    if (this.phase === 'title' || this.phase === 'paused') {
      if (justPressed.back) {
        this.toggleMap();
      } else {
        const action = mapGamepadToMenuAction(justPressed);
        if (action && this.gamepadMenuHandler) {
          this.gamepadMenuHandler(action);
        }
      }
      return;
    }

    if (this.phase === 'story-choice') {
      if (justPressed.a) this.selectStoryChoice(0);
      else if (justPressed.b || justPressed.x) this.selectStoryChoice(1);
      return;
    }

    if (this.phase === 'mission-complete') {
      if (justPressed.a || justPressed.start) this.continueAfterMission(true);
      else if (justPressed.x) this.continueAfterMission();
      else if (justPressed.b) this.setPhase('paused');
      return;
    }

    if (this.phase === 'gameover') {
      if (justPressed.a || justPressed.start) {
        if (this.step.spawned && (this.step.idx > 0 || this.run.placed)) this.retryMission();
        else this.respawnAtBeach();
      } else if (justPressed.b) {
        this.respawnAtBeach();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (justPressed.start) {
        if (this.mapOpen) {
          this.mapOpen = false;
          this.emitHud();
        } else {
          this.setPhase('paused');
        }
      } else if (justPressed.back) {
        this.toggleMap();
      }
    }
  }

  private glLost = false;

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    if (this.glLost) {
      this.lastTimeMs = now;
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    // 120 Hz phones: draw 60 steady frames rather than run hot. Paused: the picture stands still, so barely draw.
    const gap = this.phase === 'paused' && !this.isSoftwareGl ? 220 : this.isMobileGpu && !this.isSoftwareGl ? 10 : 0;
    if (now - this.lastTimeMs < gap) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    const rawDt = (now - this.lastTimeMs) * 0.001;
    this.lastTimeMs = now;
    this.adaptResolution(rawDt);
    this.scoreTheMoment(rawDt);
    if (this.phase === 'playing') {
      this.autosaveTimer += rawDt;
      if (this.autosaveTimer > 4) {
        this.autosaveTimer = 0;
        this.saveNow();
      }
    }
    let dt = Math.min(rawDt, 0.05) * this.debugTimeScale;
    if (this.slowMo > 0 && this.phase === 'playing') {
      this.slowMo -= rawDt;
      dt *= 0.32;
    }
    if (this.cine && this.phase === 'playing' && !this.spaceTrip) {
      this.cine.t += Math.min(rawDt, 0.1);
      const pg = this.cine.pages?.[this.cine.page];
      if (!pg) {
        if (this.cine.t >= this.cine.len) this.skipCine();
      } else {
        this.cine.pageT += Math.min(rawDt, 0.1);
        // a scene plays on by itself; the plan waits for you
        if (pg.kind !== 'plan' && this.cine.pageT > lineSeconds(pg.text ?? '') + 1.6) this.nextCine();
      }
    }

    this.pollGamepadInputs();
    if (this.cine && this.cine.t > 0.4 && this.pendingGamepadEdges.b) this.skipCine();
    else if (this.cine && this.cine.pageT + (this.cine.pages ? 0 : this.cine.t) > 0.25 && this.pendingGamepadEdges.a) {
      this.nextCine();
      this.pendingGamepadEdges = {};
    }

    if (this.holding) {
      this.audio.updateContinuous(false, 0, false, [], true, this.elapsedSec);
    } else if (this.phase !== 'paused' && this.phase !== 'story-choice' && this.phase !== 'gameover') {
      this.elapsedSec += dt;
      if (this.phase === 'playing' && this.spaceTrip) {
        if (!this.moonReady && this.spaceTrip.to === 'moon') this.buildMoonSome(3);
        this.inSpaceView = this.updateSpaceTrip(dt);
      } else {
        this.inSpaceView = false;
      }
      if (this.phase === 'playing' && this.airTrip) {
        this.stepAirTrip(dt);
        this.hudAccumSec += dt;
        if (this.hudAccumSec >= 0.1) {
          this.hudAccumSec = 0;
          this.emitHud();
        }
      } else if (this.phase === 'playing' && this.inSpaceView) {
        this.audio.updateContinuous(true, this.spaceTrip?.segments[this.spaceTrip.segIndex]?.burn ? 1 : 0.05, false, [], false, this.elapsedSec, 'rocket');
        this.hudAccumSec += dt;
        if (this.hudAccumSec >= 0.08) {
          this.hudAccumSec = 0;
          this.emitHud();
        }
      } else if (this.phase === 'playing' && this.cine) {
        this.justPressed.clear();
        this.pendingGamepadEdges = {};
        this.hudAccumSec += rawDt;
        if (this.hudAccumSec > 0.2) {
          this.hudAccumSec = 0;
          this.emitHud();
        }
      } else if (this.phase === 'playing') {
        if (dt > 0.024 && !this.isSoftwareGl) {
          // slow frame: fewer, longer steps, so catching up does not make the next frame slower still
          const n = Math.ceil(dt / 0.034);
          for (let k = 0; k < n && this.phase === 'playing'; k++) this.stepSimulation(dt / n);
          this.simAccumSec = 0;
        } else {
          this.simAccumSec = Math.min(this.simAccumSec + dt, FIXED_DT * 4);
          while (this.simAccumSec >= FIXED_DT) {
            this.stepSimulation(FIXED_DT);
            this.simAccumSec -= FIXED_DT;
            if (this.phase !== 'playing') break;
          }
        }
        this.hudAccumSec += dt;
        if (this.hudAccumSec >= (this.isMobileGpu ? 0.16 : 0.08)) {
          this.hudAccumSec = 0;
          this.emitHud();
        }
      } else {
        this.audio.updateContinuous(false, 0, false, [], true, this.elapsedSec);
        if (this.physicalGamepad.connected) {
          this.gamepadHudAccumSec += dt;
          if (this.gamepadHudAccumSec >= 0.12) {
            this.gamepadHudAccumSec = 0;
            this.emitHud();
          }
        }
      }
      if (!this.inSpaceView) this.updateSceneVisuals(dt);
      if (this.airTrip) {
        this.playerRig.group.visible = false;
        this.airTrip.placeCamera(this.camera, this.camState.yaw - this.airYaw0, this.elapsedSec);
      }
      this.airportScenery?.animate(this.elapsedSec);
    } else {
      this.audio.updateContinuous(false, 0, false, [], true, this.elapsedSec);
      if (this.physicalGamepad.connected) {
        this.gamepadHudAccumSec += dt;
        if (this.gamepadHudAccumSec >= 0.12) {
          this.gamepadHudAccumSec = 0;
          this.emitHud();
        }
      }
    }

    if (this.inSpaceView && this.spaceScene) {
      renderSpaceScene(this.renderer, this.spaceScene);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    if (this.touchWheel) {
      const mine = this.player.drivenVehicleId ? this.vehicles.find((q) => q.id === this.player.drivenVehicleId) : null;
      this.touchWheel.draw(
        this.renderer,
        mine?.spec.isMotorcycle ? 'bars' : mine?.spec.isAircraft || mine?.spec.spacecraftRole === 'ufo' ? 'yoke' : 'wheel',
        {
          turn: this.touchInput.moveX,
          pitch: (this.touchInput.pitchUp ? 1 : 0) - (this.touchInput.pitchDown ? 1 : 0),
          kmh: (mine?.speed ?? 0) * 3.6,
        },
        dt,
        this.envRT?.texture ?? null,
        TIME_PRESETS[this.timeOfDay].nightLights ? 0 : 1,
      );
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private saveNow = (e?: Event) => {
    if (this.phase === 'title') {
      clearResume();
      return;
    }
    this.progress = {
      ...this.progress,
      cash: this.player.cash,
      reputation: this.story.reputation,
      characterId: this.characterId,
      currentLevel: Math.min(this.progress.unlockedLevel, this.missionState.levelNumber),
    };
    saveProgress(this.progress);
    if (this.phase === 'gameover' || this.phase === 'mission-complete' || this.phase === 'story-choice') return;
    const v = this.player.drivenVehicleId ? this.vehicles.find((q) => q.id === this.player.drivenVehicleId) : null;
    saveResume({
      at: Date.now(),
      characterId: this.characterId,
      lifePathId: this.story.lifePathId,
      level: this.missionState.levelNumber,
      step: this.step.spawned ? this.step.idx : -1,
      cp: this.run.checkpoint,
      realm: this.spaceTrip ? 'earth' : this.realm,
      x: v ? v.x : this.player.x,
      z: v ? v.z : this.player.z,
      heading: v ? v.heading : this.player.heading,
      away: document.hidden || e?.type === 'pagehide',
      noPicture: this.glLost,
      place: this.realm === 'moon' ? 'the Moon' : this.realm === 'iss' ? 'the space station' : nearestCityName(this.player.x, this.player.z),
      minutes: Math.round(performance.now() / 60000),
    });
  };

  /** The phone closed the game under us: carry on from the same place rather than starting over. */
  public resumeAfterCrash(r: ResumePoint) {
    this.startLifePath(r.lifePathId as LifePathId, r.characterId as CharacterId);
    if (r.level !== this.missionState.levelNumber && isLevelUnlocked(this.progress, r.level)) this.beginMissionAtStart(r.level);
    this.cine = null;
    if (r.step > 0 && r.cp && r.step < (this.missionState.current.steps?.length ?? 0)) {
      this.step.idx = r.step;
      this.run.checkpoint = r.cp as MissionCheckpoint;
      this.retryMission();
      this.run.retries = 0;
    } else if (r.realm === 'earth' && this.realm === 'earth' && (r.step < 0 || Math.hypot(r.x - this.player.x, r.z - this.player.z) > 60)) {
      // out exploring, or off somewhere else with the job not begun yet
      if (r.step < 0) this.leaveMission();
      this.unseatPlayer();
      const q = resolveCircleRectCollisions(r.x, r.z, 0.7, this.buildings, this.props, this.spatialIndex);
      this.player.x = q.x;
      this.player.z = q.z;
      this.player.y = this.activeGroundY(q.x, q.z);
      this.player.heading = this.camState.yaw = r.heading;
      this.streamWorldAround(q.x, q.z, true);
      this.recycleAmbientCrowdAround(q.x, q.z, true);
      this.snapCameraBehindPlayer();
    }
    this.stuntBanner = null;
    this.setPhase('paused');
    this.emitHud();
  }

  /** Saved progress for the menus (history, unlocked level). */
  public getProgress(): SavedProgress {
    return this.progress;
  }

  /** Wipe saved progress on this device and go back to mission 1. */
  public resetProgress() {
    clearProgress();
    this.progress = loadProgress();
    this.missionState.totalCompleted = 0;
    this.story.reputation = 0;
    if (this.phase !== 'title') this.spawnPoliceMission(1);
    this.emitHud();
  }

  /** Keep phones near 50-60 fps: render fewer pixels when frames are slow, more when there is headroom. */
  private adaptResolution(rawDt: number) {
    if (this.isSoftwareGl || this.phase !== 'playing' || rawDt <= 0 || rawDt > 0.5) return;
    this.frameMsAvg += (rawDt * 1000 - this.frameMsAvg) * 0.05;
    this.dynTimer += rawDt;
    // Each change makes the phone set up its picture afresh, which is itself a small stutter:
    // one step down when it is needed, and back up only after a long smooth spell
    if (this.dynTimer < (this.dynScale === 1 ? 4 : 25)) return;
    let next = this.dynScale;
    if (this.frameMsAvg > 22) next = 0.9;
    else if (this.frameMsAvg < 17.3) next = 1;
    this.dynTimer = 0;
    if (Math.abs(next - this.dynScale) < 0.01) return;
    this.dynScale = next;
    this.renderer.setPixelRatio(this.basePixelRatio() * this.dynScale);
  }

  public dispose() {
    this.disposed = true;
    if (!this.booted) {
      // thrown away while still being built
      this.resizeObserver?.disconnect();
      this.renderer?.dispose();
      this.renderer?.domElement.remove();
      return;
    }
    this.touchWheel?.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.scheduleSettledResize);
    window.removeEventListener('orientationchange', this.scheduleSettledResize);
    window.visualViewport?.removeEventListener('resize', this.scheduleSettledResize);
    this.resizeObserver?.disconnect();
    for (const id of this.resizeTimers) clearTimeout(id);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    window.removeEventListener('pagehide', this.saveNow);
    document.removeEventListener('visibilitychange', this.saveNow);
    document.removeEventListener('visibilitychange', this.handleHidden);
    window.removeEventListener('pointerup', this.wakeAudio);
    window.removeEventListener('keydown', this.wakeAudio);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);

    this.audio.dispose();
    this.textures.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

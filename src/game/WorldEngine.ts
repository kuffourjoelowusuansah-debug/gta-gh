import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SolaraAudioEngine } from './audio';
import {
  CharacterRig,
  createBuildingGroup,
  createCharacterMesh,
  createCollectibleMesh,
  createPickupDropMesh,
  createStuntRampMesh,
  createVehicleMesh,
  createWaypointBeacon,
  createYachtMesh,
  VehicleRig,
} from './models';
import { createWorldTextures, WorldTextureSet } from './textures';
import type {
  BuildingCollider,
  CameraMode,
  CollectibleItem,
  GamePhase,
  HudSnapshot,
  LifePathId,
  PropCollider,
  StoryChapter,
  TimeOfDay,
  VehicleState,
  WeaponId,
} from './types';
import { applyStoryChoiceOutcome, computeWaypointNav, LIFE_PATHS } from './storyData';
import {
  baseTerrainHeightAt,
  computeCameraRelativeMoveAngle,
  createInitialCollectibles,
  createInitialVehicles,
  createWorldBuildings,
  createWorldProps,
  dampAngle,
  getDistrictName,
  groundHeightAt,
  resolveCircleRectCollisions,
  resolveCircleVsVehicleOBB,
  resolveVehicleOBBvsOBB,
  ROAD_SEGMENTS,
  speedToGear,
  stepVehiclePhysics,
  stepWantedSystem,
  STUNT_RAMPS,
  WEAPON_ORDER,
  WEAPON_SPECS,
} from './worldLogic';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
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
  personality: 'civilian' | 'armed' | 'police' | 'enforcer';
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
  meleeTimer: number;
  respawnTimer: number;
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
    elevation: 8.5,
    azimuth: 115,
    turbidity: 6.5,
    rayleigh: 2.6,
    sunColor: 0xffb470,
    sunIntensity: 2.4,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x6b4c3b,
    hemiIntensity: 0.95,
    fogColor: 0xf7b28b,
    fogDensity: 0.0016,
    exposure: 1.05,
    nightLights: false,
  },
  noon: {
    elevation: 54,
    azimuth: 145,
    turbidity: 2.8,
    rayleigh: 1.1,
    sunColor: 0xfff8e7,
    sunIntensity: 2.6,
    hemiSky: 0xbae6fd,
    hemiGround: 0x8d7b68,
    hemiIntensity: 1.1,
    fogColor: 0xbfe7ff,
    fogDensity: 0.0012,
    exposure: 1.02,
    nightLights: false,
  },
  dawn: {
    elevation: 5,
    azimuth: 78,
    turbidity: 4.5,
    rayleigh: 2.2,
    sunColor: 0xff9eb5,
    sunIntensity: 1.9,
    hemiSky: 0xa5b4fc,
    hemiGround: 0x4b4252,
    hemiIntensity: 0.85,
    fogColor: 0xd8b4ce,
    fogDensity: 0.0018,
    exposure: 1.0,
    nightLights: true,
  },
  night: {
    elevation: -4,
    azimuth: 120,
    turbidity: 10,
    rayleigh: 0.4,
    sunColor: 0x60a5fa,
    sunIntensity: 0.7,
    hemiSky: 0x1e293b,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.6,
    fogColor: 0x0b1326,
    fogDensity: 0.0022,
    exposure: 0.95,
    nightLights: true,
  },
};

const TRAFFIC_WAYPOINTS: Array<[number, number]> = [
  [3.5, -145],
  [3.5, 145],
  [-64.5, 145],
  [-64.5, -145],
  [-134.5, -145],
  [-134.5, 145],
  [-265, -220],
  [-34, 245],
];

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

export class SolaraWorldEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sky!: Sky;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private textures!: WorldTextureSet;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private oceanShaderUniforms = { uTime: { value: 0 } };
  private isSoftwareGl = false;

  private audio = new SolaraAudioEngine();
  private phase: GamePhase = 'title';
  private timeOfDay: TimeOfDay = 'golden';
  private cameraMode: CameraMode = 'chase-far';

  private buildings: BuildingCollider[] = [];
  private props: PropCollider[] = [];
  private vehicles: VehicleState[] = [];
  private vehicleRigs = new Map<string, VehicleRig>();
  private collectibles: CollectibleItem[] = [];
  private collectibleMeshes = new Map<string, THREE.Group>();
  private peds: PedActor[] = [];
  private drops: CombatDrop[] = [];
  private nextDropId = 1;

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
  private player = {
    x: 8.5,
    y: 0.14,
    z: 6.2,
    vy: 0,
    heading: -0.45,
    speed: 0,
    grounded: true,
    health: 150,
    maxHealth: 150,
    armor: 50,
    stamina: 100,
    cash: 3500,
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

  private camState = {
    pos: new THREE.Vector3(24, 10, 26),
    look: new THREE.Vector3(0, 2, 0),
    yaw: -0.45,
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

  private currentWeapon: WeaponId = 'pistol';
  private ammo: Record<WeaponId, number> = {
    fists: 999,
    pistol: 96,
    smg: 210,
    shotgun: 40,
    rifle: 180,
  };
  private fireCooldown = 0;
  private aimAnimTimer = 0;
  private recoilKick = 0;
  private meleeStep = 0;
  private meleeComboTimer = 0;
  private kills = 0;
  private comboCount = 0;
  private comboResetTimer = 0;
  private damageFlash = 0;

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
  };

  private particlePool: ParticleSlot[] = [];
  private particleInstanced!: THREE.InstancedMesh;
  private particleCursor = 0;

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

    this.initRendererAndScene();
    this.buildEnvironment();
    this.buildWorldGeometry();
    this.buildActors();
    this.buildParticles();
    this.buildProjectiles();
    this.applyTimeOfDay(this.timeOfDay);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (this.phase === 'playing') {
      this.camState.yaw = this.player.heading;
      this.snapCameraBehindPlayer();
    }
    this.emitHud();
    this.lastTimeMs = performance.now();
    this.tick();
  }

  private snapCameraBehindPlayer() {
    const activeDriven = this.player.drivenVehicleId
      ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
      : null;
    const focus = this.getPlayerWorldFocus();
    const yaw = activeDriven ? activeDriven.heading + this.camState.driveYawOffset : this.camState.yaw;
    this.camState.pos.set(
      focus.x - Math.sin(yaw) * 5.4,
      focus.y + 2.35,
      focus.z - Math.cos(yaw) * 5.4,
    );
    this.camState.look.set(
      focus.x + Math.sin(yaw) * 3.0,
      focus.y + 0.35,
      focus.z + Math.cos(yaw) * 3.0,
    );
    this.camera.position.copy(this.camState.pos);
    this.camera.lookAt(this.camState.look);
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareGl();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    // Cap pixel ratio at 1.5 for rock-solid smooth frame pacing on high-DPI displays
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xf7b28b, 0.0016);

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.25, 1100);
    this.camera.position.copy(this.camState.pos);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createWorldTextures(maxAniso);
  }

  private buildEnvironment() {
    this.sky = new Sky();
    this.sky.scale.setScalar(5000);
    this.scene.add(this.sky);

    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x6b4c3b, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb470, 2.4);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 280;
    const d = 92;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private buildWorldGeometry() {
    this.buildings = createWorldBuildings();
    this.props = createWorldProps();

    // 1. Unified Multi-Biome Landscape Terrain (City, Redrock Desert, Pinecrest Highlands, Port, Beach)
    // Covers X: -440..+80 (center -180, width 520), Z: -420..+380 (center -20, depth 800)
    const tWidth = 520;
    const tDepth = 800;
    const tCx = -180;
    const tCz = -20;
    const segX = 110;
    const segZ = 140;
    const terrainGeo = new THREE.PlaneGeometry(tWidth, tDepth, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const colCity = new THREE.Color(0xc8c2b8);
    const colSand = new THREE.Color(0xe6cea0);
    const colDesert = new THREE.Color(0xc96d38);
    const colAlpine = new THREE.Color(0x3a6b35);
    const colPort = new THREE.Color(0x64748b);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i) + tCx;
      const wz = posAttr.getZ(i) + tCz;

      let wy = 0.14;
      if (wx > 24) {
        const t = Math.min(1.15, (wx - 24) / 48);
        wy = 0.14 * (1 - t) - 0.85 * Math.pow(Math.max(0, t), 1.4);
        if (wz < -185) {
          const nBlend = Math.min(1, (-185 - wz) / 60);
          wy += nBlend * 2.2 * (1 - Math.min(1, t));
        }
        if (wz >= 228 && wz <= 292 && wx <= 138) {
          const penBlend = Math.min(1, (wx - 24) / 94);
          wy = 0.14 + penBlend * 1.45;
        }
      } else {
        wy = baseTerrainHeightAt(wx, wz);
        if (wz >= 188) wy = 0.24;
      }
      posAttr.setY(i, wy);

      // Smooth vertex biome tinting
      tmpCol.copy(colCity);
      if (wx > 24) {
        const sandMix = Math.min(1, (wx - 22) / 14);
        tmpCol.lerp(colSand, sandMix);
        if (wz >= 228 && wz <= 292 && wx > 65) {
          tmpCol.lerp(colAlpine, 0.55);
        }
      } else {
        if (wx < -188) {
          const desertMix = Math.min(1, (-188 - wx) / 38);
          tmpCol.lerp(colDesert, desertMix);
        }
        if (wz < -182) {
          const alpineMix = Math.min(1, (-182 - wz) / 40);
          tmpCol.lerp(colAlpine, alpineMix);
        }
        if (wz > 184) {
          const portMix = Math.min(1, (wz - 184) / 20);
          tmpCol.lerp(colPort, portMix);
        }
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.sidewalkMap,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(tCx, 0, tCz);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // 2. Lighthouse Peninsula Scenic Turf Overlay (extending past X=80 to X=142)
    const penGeo = new THREE.CylinderGeometry(36, 44, 2.2, 24);
    penGeo.scale(1.65, 1, 0.85);
    const penMesh = new THREE.Mesh(
      penGeo,
      new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.88 }),
    );
    penMesh.position.set(96, 0.35, 260);
    penMesh.receiveShadow = true;
    this.scene.add(penMesh);

    // 3. Animated Tropical Ocean (x from 48 to 800, z from -550 to 550)
    const oceanGeo = new THREE.PlaneGeometry(760, 1200, 48, 56);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x0891b2,
      emissive: 0x064e63,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.96,
    });
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.oceanShaderUniforms.uTime;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float wave1 = sin(position.x * 0.09 + uTime * 1.4) * 0.18;
           float wave2 = cos(position.z * 0.07 + uTime * 1.1) * 0.14;
           transformed.y += wave1 + wave2;`,
        );
    };
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(428, -0.32, 0);
    this.scene.add(oceanMesh);

    const foamGeo = new THREE.PlaneGeometry(3.5, 1100);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMesh = new THREE.Mesh(
      foamGeo,
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    foamMesh.position.set(57.5, -0.26, 0);
    this.scene.add(foamMesh);

    // 4. Terrain-Conforming Asphalt Road Network (vertices conform to groundHeightAt + 0.045!)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    for (const seg of ROAD_SEGMENTS) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const lenSegs = Math.max(4, Math.ceil(len / 12));
      const geo = new THREE.PlaneGeometry(seg.width, len, 2, lenSegs);
      geo.rotateX(-Math.PI / 2);

      const cx = (seg.x1 + seg.x2) * 0.5;
      const cz = (seg.z1 + seg.z2) * 0.5;
      const yaw = Math.atan2(dx, dz);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const rPos = geo.attributes.position;
      const rUv = geo.attributes.uv;
      for (let i = 0; i < rPos.count; i++) {
        const lx = rPos.getX(i);
        const lz = rPos.getZ(i);
        const wx = cx + lx * cosY + lz * sinY;
        const wz = cz - lx * sinY + lz * cosY;
        const gh = groundHeightAt(wx, wz);
        rPos.setXYZ(i, wx, gh + 0.055, wz);
        rUv.setY(i, (rUv.getY(i) * len) / 28);
      }
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, roadMat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // 5. Emerald Bay Arched Bridge (x = 35..135, z = 0)
    const bridgeGeo = new THREE.BoxGeometry(102, 0.5, 14.5, 24, 1, 1);
    const bPos = bridgeGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const bx = bPos.getX(i) + 51;
      const t = Math.max(0, Math.min(1, bx / 102));
      const arch = Math.sin(t * Math.PI) * 2.4;
      bPos.setY(i, bPos.getY(i) + arch);
    }
    bridgeGeo.computeVertexNormals();
    const bridgeMesh = new THREE.Mesh(
      bridgeGeo,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }),
    );
    bridgeMesh.position.set(85, -0.05, 0);
    bridgeMesh.receiveShadow = true;
    this.scene.add(bridgeMesh);

    // 6. Emerald Bay Island Terrain
    const islandGeo = new THREE.CylinderGeometry(42, 46, 1.4, 28);
    islandGeo.scale(1, 1, 1.15);
    const island = new THREE.Mesh(
      islandGeo,
      new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.88 }),
    );
    island.position.set(172, -0.25, 0);
    island.receiveShadow = true;
    this.scene.add(island);

    // 7. Solara Marina Wooden Pier, Beach Entry Ramp & Luxury Yacht
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(52, 0.6, 12),
      new THREE.MeshStandardMaterial({ map: this.textures.woodDeckMap, roughness: 0.82 }),
    );
    pier.position.set(80, 0.45, 42);
    pier.receiveShadow = true;
    this.scene.add(pier);

    const pierRamp = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.28, 12),
      new THREE.MeshStandardMaterial({ map: this.textures.woodDeckMap, roughness: 0.82 }),
    );
    pierRamp.position.set(52, 0.36, 42);
    pierRamp.rotation.z = Math.atan2(0.7, 6.0);
    pierRamp.receiveShadow = true;
    this.scene.add(pierRamp);

    const yacht = createYachtMesh();
    yacht.position.set(100, -0.2, 60);
    yacht.rotation.y = Math.PI * 0.42;
    this.scene.add(yacht);

    // 8. Port Aurelia Gantry Cranes (iconic industrial skyline landmark)
    this.buildPortCranes();

    // 9. Buildings across all cities & landscapes
    for (const b of this.buildings) {
      const group = createBuildingGroup(b, this.textures, this.isSoftwareGl);
      this.scene.add(group);
    }

    // 10. Stunt Ramps & Collectibles
    for (const r of STUNT_RAMPS) {
      const ramp = createStuntRampMesh(r.width, r.length, r.height);
      ramp.position.set(r.x, baseTerrainHeightAt(r.x, r.z), r.z);
      ramp.rotation.y = r.heading;
      this.scene.add(ramp);
    }

    this.collectibles = createInitialCollectibles();
    for (const c of this.collectibles) {
      const mesh = createCollectibleMesh();
      mesh.position.set(c.x, c.y, c.z);
      this.scene.add(mesh);
      this.collectibleMeshes.set(c.id, mesh);
    }

    // 11. Instanced Foliage, Rocks, Cacti, Street Details
    this.buildPalmTrees();
    this.buildPineTrees();
    this.buildDesertCactiAndBoulders();
    this.buildBeachUmbrellas();
    this.buildStreetLamps();
    this.buildStreetDetails();

    this.waypointBeacon = createWaypointBeacon();
    this.scene.add(this.waypointBeacon);
    this.syncWaypointBeaconPosition();
  }

  private buildPortCranes() {
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.55 });
    const legGeo = new THREE.BoxGeometry(0.9, 22, 0.9);
    const boomGeo = new THREE.BoxGeometry(28, 1.4, 2.2);
    for (const cz of [272, 294]) {
      const g = new THREE.Group();
      g.position.set(-148, 0.24, cz);
      for (const lx of [-4, 4]) {
        for (const lz of [-3, 3]) {
          const leg = new THREE.Mesh(legGeo, craneMat);
          leg.position.set(lx, 11, lz);
          g.add(leg);
        }
      }
      const boom = new THREE.Mesh(boomGeo, craneMat);
      boom.position.set(6, 22.5, 0);
      g.add(boom);
      this.scene.add(g);
    }
  }

  private buildPalmTrees() {
    const palms = this.props.filter((p) => p.kind === 'palm');
    if (palms.length === 0) return;

    const count = palms.length;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.32, 6.8, 8);
    trunkGeo.translate(0, 3.4, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.palmBarkMap,
      roughness: 0.92,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunkInst.castShadow = !this.isSoftwareGl;

    const frondBlades: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.65, 0.08, 3.2, 1, 1, 5);
      const bPos = blade.attributes.position;
      for (let vi = 0; vi < bPos.count; vi++) {
        const bz = bPos.getZ(vi) + 1.6;
        const t = bz / 3.2;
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

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    palms.forEach((p, i) => {
      const sc = 0.88 + ((i * 37) % 100) * 0.0028;
      const baseY = groundHeightAt(p.x, p.z);
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0.05 * Math.sin(i), (i * 1.1) % (Math.PI * 2), 0.05 * Math.cos(i));
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, baseY + 6.7 * sc, p.z);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i * 2, dummy.matrix);
      tint.setHSL(0.36 + (i % 5) * 0.012, 0.58, 0.34 + (i % 3) * 0.04);
      frondInst.setColorAt(i * 2, tint);

      dummy.position.set(p.x, baseY + 6.9 * sc, p.z);
      dummy.rotation.y += 0.45;
      dummy.scale.set(sc * 0.72, sc * 0.9, sc * 0.72);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      frondInst.setColorAt(i * 2 + 1, tint);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    this.scene.add(trunkInst, frondInst);
  }

  private buildPineTrees() {
    const pines = this.props.filter((p) => p.kind === 'pine');
    if (pines.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.6, 8);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ map: this.textures.pineBarkMap, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);
    trunkInst.castShadow = !this.isSoftwareGl;

    const c1 = new THREE.ConeGeometry(2.6, 4.2, 8);
    c1.translate(0, 4.4, 0);
    const c2 = new THREE.ConeGeometry(2.0, 3.8, 8);
    c2.translate(0, 6.4, 0);
    const c3 = new THREE.ConeGeometry(1.3, 3.0, 8);
    c3.translate(0, 8.2, 0);
    const canopyGeo = mergeGeometries([c1, c2, c3])!;
    c1.dispose();
    c2.dispose();
    c3.dispose();

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, pines.length);
    canopyInst.castShadow = !this.isSoftwareGl;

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

      tint.setHSL(0.35 + (i % 4) * 0.015, 0.45, 0.22 + (i % 3) * 0.04);
      canopyInst.setColorAt(i, tint);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    this.scene.add(trunkInst, canopyInst);
  }

  private buildDesertCactiAndBoulders() {
    const cacti = this.props.filter((p) => p.kind === 'cactus');
    if (cacti.length > 0) {
      const stem = new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8);
      stem.translate(0, 1.6, 0);
      const armL = new THREE.CylinderGeometry(0.16, 0.18, 1.3, 7);
      armL.rotateZ(Math.PI * 0.25);
      armL.translate(-0.45, 1.9, 0);
      const armR = new THREE.CylinderGeometry(0.16, 0.18, 1.1, 7);
      armR.rotateZ(-Math.PI * 0.25);
      armR.translate(0.42, 2.2, 0);
      const cactusGeo = mergeGeometries([stem, armL, armR])!;
      stem.dispose();
      armL.dispose();
      armR.dispose();

      const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.78 });
      const inst = new THREE.InstancedMesh(cactusGeo, cactusMat, cacti.length);
      inst.castShadow = !this.isSoftwareGl;
      const dummy = new THREE.Object3D();
      cacti.forEach((c, i) => {
        const y = groundHeightAt(c.x, c.z);
        dummy.position.set(c.x, y, c.z);
        dummy.rotation.set(0, i * 1.3, 0);
        dummy.scale.setScalar(0.9 + (i % 3) * 0.14);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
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
      inst.castShadow = !this.isSoftwareGl;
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
      this.scene.add(inst);
    }
  }

  private buildBeachUmbrellas() {
    const spots: Array<[number, number]> = [
      [34, -45], [36, -18], [38, 18], [35, 38],
      [40, 72], [37, 108], [34, -95], [38, -125],
    ];
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8);
    poleGeo.translate(0, 1.2, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
    const canopyGeo = new THREE.ConeGeometry(1.7, 0.65, 8);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
    const palette = [0xff4d6d, 0x06b6d4, 0xfbbf24, 0xf97316];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    spots.forEach(([x, z], i) => {
      const y = groundHeightAt(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, i * 0.8, 0.08);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x - 0.1, y + 2.35, z);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      canopies.setColorAt(i, color);
    });
    poles.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    poles.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.scene.add(poles, canopies);
  }

  private buildStreetLamps() {
    const spots: Array<[number, number]> = [];
    for (let z = -156; z <= 156; z += 36) {
      if (Math.abs(z) > 10) {
        spots.push([8.2, z], [-8.2, z], [-60, z]);
      }
    }
    const postGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.4, 8);
    postGeo.translate(0, 2.7, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
    const bulbGeo = new THREE.SphereGeometry(0.24, 8, 8);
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
    this.scene.add(posts, bulbs);
  }

  private buildStreetDetails() {
    const cwGeo = new THREE.PlaneGeometry(11.6, 3.4);
    cwGeo.rotateX(-Math.PI / 2);
    const cwMat = new THREE.MeshBasicMaterial({
      map: this.textures.crosswalkMap,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const cwSpots: Array<[number, number, number]> = [];
    for (const rx of [0, -68, -138]) {
      for (const rz of [-120, -60, 0, 60, 120]) {
        cwSpots.push([rx, rz - 9.2, 0], [rx, rz + 9.2, 0]);
      }
    }
    const cwInst = new THREE.InstancedMesh(cwGeo, cwMat, cwSpots.length);
    const dummy = new THREE.Object3D();
    cwSpots.forEach(([x, z, rot], i) => {
      dummy.position.set(x, groundHeightAt(x, z) + 0.08, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cwInst.setMatrixAt(i, dummy.matrix);
    });
    cwInst.instanceMatrix.needsUpdate = true;
    cwInst.computeBoundingSphere();
    this.scene.add(cwInst);

    const benchSpots: number[] = [-105, -75, -45, -15, 16, 44, 75, 105];
    const benchGeo = new THREE.BoxGeometry(0.75, 0.55, 2.2);
    benchGeo.translate(0, 0.275, 0);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.woodDeckMap,
      roughness: 0.78,
    });
    const benchInst = new THREE.InstancedMesh(benchGeo, benchMat, benchSpots.length);
    benchSpots.forEach((bz, i) => {
      dummy.position.set(17.5, groundHeightAt(17.5, bz), bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchInst.setMatrixAt(i, dummy.matrix);
    });
    benchInst.instanceMatrix.needsUpdate = true;
    benchInst.computeBoundingSphere();
    this.scene.add(benchInst);

    const sigSpots: Array<[number, number]> = [
      [8.2, -9.5], [-8.2, 9.5], [-59.5, -9.5],
      [-76.5, 9.5], [-129.5, -9.5], [-146.5, 9.5],
    ];
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.8, 8);
    poleGeo.translate(0, 2.9, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.35 });
    const headGeo = new THREE.BoxGeometry(0.45, 1.15, 0.45);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x22c55e,
      emissiveIntensity: 0.65,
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
    this.scene.add(poles, heads);
  }

  private getCurrentChapter(): StoryChapter | null {
    if (this.story.completed) return null;
    const cfg = LIFE_PATHS[this.story.lifePathId];
    return cfg.chapters[this.story.chapterIndex] ?? null;
  }

  private syncWaypointBeaconPosition() {
    if (!this.waypointBeacon) return;
    const ch = this.getCurrentChapter();
    if (!ch) {
      this.waypointBeacon.visible = false;
      return;
    }
    this.waypointBeacon.visible = true;
    this.waypointBeacon.position.set(ch.targetX, groundHeightAt(ch.targetX, ch.targetZ), ch.targetZ);
  }

  public startLifePath(lifeId: LifePathId) {
    const cfg = LIFE_PATHS[lifeId];
    this.story.lifePathId = lifeId;
    this.story.chapterIndex = 0;
    this.story.completed = cfg.chapters.length === 0;
    this.story.reputation = 0;
    this.story.pendingBeat = null;

    if (this.player.drivenVehicleId) {
      const cur = this.vehicles.find((v) => v.id === this.player.drivenVehicleId);
      if (cur) cur.isPlayerDriven = false;
      this.player.drivenVehicleId = null;
      this.playerRig.group.visible = true;
    }

    this.playerRig.shirtMat.color.setHex(cfg.shirtColor);
    this.playerRig.pantsMat.color.setHex(cfg.pantsColor);
    this.player.x = cfg.spawnX;
    this.player.z = cfg.spawnZ;
    this.player.y = groundHeightAt(cfg.spawnX, cfg.spawnZ);
    this.player.vy = 0;
    this.player.heading = cfg.spawnHeading;
    this.player.health = 150;
    this.player.maxHealth = 150;
    this.player.armor = 50;
    this.player.stamina = 100;
    this.player.cash = cfg.startingCash;
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.player.wantedCooldown = 0;
    this.player.staggerTimer = 0;
    this.kills = 0;
    this.comboCount = 0;
    this.damageFlash = 0;
    this.ammo = { fists: 999, pistol: 96, smg: 210, shotgun: 40, rifle: 180 };
    this.selectWeapon('pistol', true);
    this.camState.yaw = cfg.spawnHeading;
    this.camState.driveYawOffset = 0;

    // Clear active drops & reset vehicles/peds
    for (const d of this.drops) this.scene.remove(d.mesh);
    this.drops = [];

    for (const v of this.vehicles) {
      v.health = 120;
      v.destroyed = false;
      const rig = this.vehicleRigs.get(v.id);
      if (rig) rig.paintMat.color.setHex(v.spec.bodyColor);
    }

    for (const ped of this.peds) {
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

    this.applyTimeOfDay(cfg.startingTime);
    this.syncWaypointBeaconPosition();

    this.stuntBanner = lifeId === 'freeroam' ? 'FREE ROAM — SOLARA COAST' : `${cfg.title.toUpperCase()} — CH. 1`;
    this.stuntBannerTimer = 2.6;

    this.phase = 'playing';
    this.audio.unlock();
    this.snapCameraBehindPlayer();
    this.onPhaseChange('playing');
    this.emitHud();
  }

  public selectStoryChoice(choiceIndex: 0 | 1) {
    const beat = this.story.pendingBeat;
    if (!beat) return;
    const option = beat.choices[choiceIndex];
    if (!option) return;

    const nextStats = applyStoryChoiceOutcome(
      {
        cash: this.player.cash,
        reputation: this.story.reputation,
        wantedHeat: this.player.wantedHeat,
      },
      option,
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
    this.story.chapterIndex += 1;
    const cfg = LIFE_PATHS[this.story.lifePathId];
    if (this.story.chapterIndex >= cfg.chapters.length) {
      this.story.completed = true;
    }
    this.syncWaypointBeaconPosition();

    this.phase = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.onPhaseChange('playing');
    this.emitHud();
  }

  private buildActors() {
    this.playerRig = createCharacterMesh(
      this.textures.contactShadowMap,
      0xf43f5e,
      0x1e293b,
      0xd69e72,
      0x271911,
      true,
    );
    this.playerRig.setWeapon(this.currentWeapon);
    this.playerRig.armorVest.visible = this.player.armor > 0;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.group.rotation.y = this.player.heading;
    this.scene.add(this.playerRig.group);

    this.vehicles = createInitialVehicles();
    for (const v of this.vehicles) {
      const rig = createVehicleMesh(v.spec, this.textures.contactShadowMap, this.isSoftwareGl);
      rig.group.position.set(v.x, v.y, v.z);
      rig.group.rotation.y = v.heading;
      this.scene.add(rig.group);
      this.vehicleRigs.set(v.id, rig);
    }

    // Populated Citizens, Armed Enforcers & SCPD Patrols across every City & Landscape
    const pedConfigs: Array<{
      x: number;
      z: number;
      shirt: number;
      pants: number;
      personality: 'civilian' | 'armed' | 'police' | 'enforcer';
      weapon: WeaponId;
      route: Array<[number, number]>;
    }> = [
      // Paloma Boulevard & Golden Sands
      { x: 10.5, z: -6, shirt: 0x38bdf8, pants: 0xfef3c7, personality: 'armed', weapon: 'pistol', route: [[10.5, -60], [10.5, 45]] },
      { x: 12.2, z: 22, shirt: 0xfbbf24, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[12.2, 95], [12.2, -35]] },
      { x: -9.5, z: -12, shirt: 0xa855f7, pants: 0x0f172a, personality: 'armed', weapon: 'smg', route: [[-9.5, -90], [-9.5, 70]] },
      { x: -10.5, z: 36, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'police', weapon: 'pistol', route: [[-10.5, -50], [-10.5, 90]] },
      { x: 26, z: 14, shirt: 0x14b8a6, pants: 0xf1f5f9, personality: 'civilian', weapon: 'fists', route: [[26, -70], [26, 95]] },
      { x: 28, z: -48, shirt: 0xf43f5e, pants: 0x334155, personality: 'armed', weapon: 'pistol', route: [[28, -110], [28, 10]] },
      // Miramar & Downtown Solara
      { x: -62, z: -18, shirt: 0xf97316, pants: 0x334155, personality: 'enforcer', weapon: 'smg', route: [[-62, -110], [-62, 105]] },
      { x: -75, z: 28, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'police', weapon: 'rifle', route: [[-75, -90], [-75, 110]] },
      { x: -130, z: -24, shirt: 0x22c55e, pants: 0x1e293b, personality: 'enforcer', weapon: 'rifle', route: [[-130, -100], [-130, 80]] },
      { x: -145, z: 54, shirt: 0xec4899, pants: 0xf8fafc, personality: 'civilian', weapon: 'fists', route: [[-145, -80], [-145, 120]] },
      { x: -102, z: -30, shirt: 0x475569, pants: 0x0f172a, personality: 'enforcer', weapon: 'shotgun', route: [[-112, -45], [-92, -15]] },
      // Solara Marina & Emerald Bay Island
      { x: 68, z: 42, shirt: 0xeab308, pants: 0x0f172a, personality: 'armed', weapon: 'smg', route: [[60, 42], [96, 42]] },
      { x: 148, z: 8, shirt: 0x6366f1, pants: 0xf1f5f9, personality: 'enforcer', weapon: 'rifle', route: [[142, -24], [156, 26]] },
      { x: 162, z: -14, shirt: 0x1e293b, pants: 0x0f172a, personality: 'enforcer', weapon: 'smg', route: [[154, -22], [166, 20]] },
      // Redrock Canyon Outpost
      { x: -272, z: -128, shirt: 0xb45309, pants: 0x1c1917, personality: 'enforcer', weapon: 'rifle', route: [[-276, -150], [-256, -110]] },
      { x: -258, z: -92, shirt: 0xd97706, pants: 0x292524, personality: 'armed', weapon: 'shotgun', route: [[-262, -115], [-254, -68]] },
      { x: -274, z: -40, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'police', weapon: 'pistol', route: [[-274, -80], [-274, 20]] },
      // Pinecrest Highlands
      { x: -75, z: -265, shirt: 0x15803d, pants: 0x1e293b, personality: 'civilian', weapon: 'fists', route: [[-80, -280], [-60, -250]] },
      { x: -60, z: -275, shirt: 0x047857, pants: 0x0f172a, personality: 'armed', weapon: 'rifle', route: [[-75, -278], [-45, -278]] },
      // Port Aurelia Shipyard & Point Aurelia
      { x: -130, z: 245, shirt: 0x334155, pants: 0x0f172a, personality: 'enforcer', weapon: 'smg', route: [[-140, 236], [-95, 256]] },
      { x: -75, z: 254, shirt: 0xdc2626, pants: 0x1e293b, personality: 'enforcer', weapon: 'shotgun', route: [[-90, 260], [-55, 260]] },
      { x: -10, z: 248, shirt: 0x1e3a8a, pants: 0x0f172a, personality: 'police', weapon: 'rifle', route: [[-25, 240], [15, 252]] },
      { x: 96, z: 256, shirt: 0x0284c7, pants: 0xf8fafc, personality: 'armed', weapon: 'pistol', route: [[84, 242], [110, 268]] },
    ];

    pedConfigs.forEach((cfg, idx) => {
      const rig = createCharacterMesh(
        this.textures.contactShadowMap,
        cfg.shirt,
        cfg.pants,
        idx % 2 === 0 ? 0xe0ac82 : 0x8d5524,
        0x1e1b18,
        idx % 2 === 0 || cfg.personality === 'police' || cfg.personality === 'enforcer',
      );
      const isArmored = cfg.personality === 'enforcer' || cfg.personality === 'police';
      rig.armorVest.visible = isArmored;

      const y = groundHeightAt(cfg.x, cfg.z);
      rig.group.position.set(cfg.x, y, cfg.z);
      this.scene.add(rig.group);

      const maxHp =
        cfg.personality === 'enforcer'
          ? 185
          : cfg.personality === 'police'
            ? 165
            : cfg.personality === 'armed'
              ? 135
              : 100;

      this.peds.push({
        id: idx,
        rig,
        x: cfg.x,
        z: cfg.z,
        spawnX: cfg.x,
        spawnZ: cfg.z,
        heading: 0,
        speed: 1.8 + (idx % 3) * 0.34,
        walkCycle: idx * 1.4,
        waypointIdx: 0,
        route: cfg.route,
        personality: cfg.personality,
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
    });
  }

  private buildParticles() {
    const maxParticles = 140;
    for (let i = 0; i < maxParticles; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0.1,
        color: new THREE.Color(0xffffff),
      });
    }
    const geo = new THREE.DodecahedronGeometry(0.32, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      transparent: true,
      opacity: 0.85,
    });
    this.particleInstanced = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.particleInstanced.frustumCulled = false;
    this.scene.add(this.particleInstanced);
  }

  private buildProjectiles() {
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

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale = 0.5,
    maxLife = 0.7,
  ) {
    const slot = this.particlePool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.scale = scale;
    slot.color.setHex(colorHex);
  }

  private spawnCombatDrop(x: number, z: number, kind: 'medkit' | 'armor' | 'ammo') {
    if (this.drops.length >= 16) {
      const oldest = this.drops.shift();
      if (oldest) this.scene.remove(oldest.mesh);
    }
    const y = groundHeightAt(x, z) + 0.45;
    const mesh = createPickupDropMesh(kind);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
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
    const order: TimeOfDay[] = ['golden', 'noon', 'dawn', 'night'];
    const next = target ?? order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.applyTimeOfDay(next);
    this.emitHud();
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

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(p.fogColor);
      this.scene.fog.density = p.fogDensity;
    }
    this.renderer.toneMappingExposure = p.exposure;

    for (const v of this.vehicles) {
      v.headlightsOn = p.nightLights;
    }
  }

  // Texel-snapped directional shadow frustum following the player across the whole open world
  private updateShadowFrustumCenter() {
    if (!this.sunLight.castShadow) return;
    const texelSize = (92 * 2) / 1024;
    const snapX = Math.round(this.player.x / texelSize) * texelSize;
    const snapZ = Math.round(this.player.z / texelSize) * texelSize;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(
      snapX + _sunDir.x * 130,
      Math.max(18, _sunDir.y * 130),
      snapZ + _sunDir.z * 130,
    );
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['chase-far', 'chase-close', 'hood', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  public toggleRadio() {
    this.audio.setRadio(!this.audio.radioOn);
    this.emitHud();
  }

  public toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.emitHud();
  }

  public setTouchMove(x: number, y: number) {
    this.touchInput.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchInput.moveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchAction(
    action: 'steerLeft' | 'steerRight' | 'gas' | 'brake' | 'handbrake' | 'sprint' | 'jump',
    pressed: boolean,
  ) {
    this.touchInput[action] = pressed;
  }

  public triggerEnterExitVehicle() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.tryToggleVehicle();
  }

  public triggerHorn() {
    if (this.phase !== 'playing' || !this.player.drivenVehicleId) return;
    this.audio.unlock();
    this.audio.playHorn();
  }

  public selectWeapon(id: WeaponId, silent = false) {
    if (id !== 'fists' && this.ammo[id] <= 0) {
      if (!silent) {
        this.stuntBanner = `${WEAPON_SPECS[id].name.toUpperCase()} EMPTY`;
        this.stuntBannerTimer = 1.6;
      }
      return;
    }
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

  private findNearestEnterableBuilding(maxDist = 4.4): BuildingCollider | null {
    let best: BuildingCollider | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const b of this.buildings) {
      if (!b.enterable) continue;
      const closestX = Math.max(b.minX, Math.min(this.player.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.player.z, b.maxZ));
      const d2 = (this.player.x - closestX) ** 2 + (this.player.z - closestZ) ** 2;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = b;
      }
    }
    return best;
  }

  private tryInteractEnterableBuilding() {
    const b = this.findNearestEnterableBuilding();
    if (!b) return;
    if (b.shopType === 'ammunition') {
      this.ammo.pistol += 48;
      this.ammo.smg += 90;
      this.ammo.shotgun += 24;
      this.ammo.rifle += 90;
      this.player.armor = Math.min(100, this.player.armor + 50);
      this.stuntBanner = 'ARMORY: AMMO & ARMOR RESTOCKED';
      this.stuntBannerTimer = 2.8;
      this.audio.playPickup();
    } else if (b.shopType === 'safehouse') {
      this.player.health = this.player.maxHealth;
      this.player.armor = 100;
      this.stuntBanner = 'SAFEHOUSE: FULLY HEALED & SAVED';
      this.stuntBannerTimer = 2.8;
      this.audio.playPickup();
    } else {
      this.stuntBanner = `${(b.label ?? 'BUILDING').toUpperCase()}: ENTERED`;
      this.stuntBannerTimer = 2.6;
      this.audio.playPickup();
    }
    this.emitHud();
  }

  public respawnAtBeach() {
    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) v.isPlayerDriven = false;
      this.player.drivenVehicleId = null;
      this.playerRig.group.visible = true;
    }
    this.player.x = 9.5;
    this.player.z = 6.0;
    this.player.y = groundHeightAt(9.5, 6.0);
    this.player.vy = 0;
    this.player.heading = -0.45;
    this.player.health = 150;
    this.player.maxHealth = 150;
    this.player.armor = 50;
    this.player.wantedHeat = 0;
    this.player.wantedLevel = 0;
    this.player.staggerTimer = 0;
    this.damageFlash = 0;
    this.comboCount = 0;
    this.camState.yaw = this.player.heading;
    this.camState.driveYawOffset = 0;
    for (const ped of this.peds) {
      ped.hostile = false;
      ped.fleeing = false;
      ped.burstLeft = 0;
      ped.rig.setWeapon('fists');
    }
    this.setPhase('playing');
    this.snapCameraBehindPlayer();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.player.drivenVehicleId) return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.phase === 'playing') e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startLifePath(this.story.lifePathId);
      }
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
    if (this.player.drivenVehicleId) {
      this.camState.driveYawOffset -= dx * 0.0055;
    } else {
      this.camState.yaw -= dx * 0.0055;
    }
    this.camState.pitchOffset = THREE.MathUtils.clamp(this.camState.pitchOffset + dy * 0.004, -0.05, 0.72);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 2) {
      this.rightMouseFire = false;
    }
    if (this.activeOrbitPointerId === e.pointerId) {
      if (e.button === 0 && this.pointerMovedDist < 6 && !this.player.drivenVehicleId && this.phase === 'playing') {
        this.triggerTapFire = true;
      }
      this.activeOrbitPointerId = null;
      this.pointerDown = false;
    }
  };

  private getPlayerWorldFocus(): THREE.Vector3 {
    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) return _v3A.set(v.x, v.y + 1.1, v.z);
    }
    return _v3A.set(this.player.x, this.player.y + 1.35, this.player.z);
  }

  private findNearestVehicle(maxDist = 5.6): VehicleState | null {
    let best: VehicleState | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dx = v.x - this.player.x;
      const dz = v.z - this.player.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = v;
      }
    }
    return best;
  }

  private tryToggleVehicle() {
    if (this.player.drivenVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.player.drivenVehicleId);
      if (v) {
        v.isPlayerDriven = false;
        const exitX = v.x + Math.cos(v.heading) * 2.3;
        const exitZ = v.z - Math.sin(v.heading) * 2.3;
        const col = resolveCircleRectCollisions(exitX, exitZ, 0.55, this.buildings, this.props);
        this.player.x = col.x;
        this.player.z = col.z;
        this.player.y = groundHeightAt(col.x, col.z);
        this.player.heading = v.heading;
        this.camState.yaw = v.heading;
      }
      this.player.drivenVehicleId = null;
      this.camState.driveYawOffset = 0;
      this.playerRig.group.visible = true;
      this.audio.playDoorSlam();
      this.emitHud();
    } else {
      const nearBuilding = this.findNearestEnterableBuilding();
      if (nearBuilding) {
        this.tryInteractEnterableBuilding();
        return;
      }
      const near = this.findNearestVehicle();
      if (near) {
        if (near.isNpcTraffic || near.spec.isPolice) {
          this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (near.spec.isPolice ? 28 : 14));
        }
        near.isNpcTraffic = false;
        near.isPoliceChaser = false;
        near.isPlayerDriven = true;
        this.player.drivenVehicleId = near.id;
        this.playerRig.group.visible = false;
        this.camState.driveYawOffset = 0;
        this.audio.playDoorSlam();
        this.emitHud();
      }
    }
  }

  private resolveActorWorldAndVehicles(
    x: number,
    z: number,
    radius: number,
  ): { x: number; z: number; hit: boolean } {
    let col = resolveCircleRectCollisions(x, z, radius, this.buildings, this.props);
    for (const v of this.vehicles) {
      const vCol = resolveCircleVsVehicleOBB(col.x, col.z, radius, v);
      if (vCol.hit) {
        col = { x: vCol.x, z: vCol.z, hit: true };
      }
    }
    return col;
  }

  private stepSimulation(dt: number) {
    // One-shot keys
    if (this.justPressed.has('KeyF') || this.justPressed.has('KeyE')) {
      this.tryToggleVehicle();
    }
    if (this.justPressed.has('Digit1')) this.selectWeapon('fists');
    if (this.justPressed.has('Digit2')) this.selectWeapon('pistol');
    if (this.justPressed.has('Digit3')) this.selectWeapon('smg');
    if (this.justPressed.has('Digit4')) this.selectWeapon('shotgun');
    if (this.justPressed.has('Digit5')) this.selectWeapon('rifle');
    if (this.justPressed.has('KeyC')) this.cycleCameraMode();
    if (this.justPressed.has('KeyT')) this.cycleTimeOfDay();
    if (this.justPressed.has('KeyV') && !this.player.drivenVehicleId && this.player.dodgeTimer <= 0) {
      // Combat Dodge / Dash sidestep!
      this.player.dodgeTimer = 0.24;
      const moveAng = this.player.heading + Math.PI * 0.5;
      this.player.dodgeDirX = Math.sin(moveAng);
      this.player.dodgeDirZ = Math.cos(moveAng);
      this.player.squashY = 0.85;
    }
    if (this.justPressed.has('KeyR')) this.toggleRadio();
    if (this.justPressed.has('KeyH') && this.player.drivenVehicleId) {
      this.audio.playHorn();
    }
    this.justPressed.clear();

    if (this.stuntBannerTimer > 0) {
      this.stuntBannerTimer -= dt;
      if (this.stuntBannerTimer <= 0) this.stuntBanner = null;
    }
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.aimAnimTimer > 0) this.aimAnimTimer = Math.max(0, this.aimAnimTimer - dt);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 8);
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
    if (this.player.drivenVehicleId) {
      activeDriven = this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null;
      if (activeDriven && activeDriven.destroyed) {
        this.tryToggleVehicle();
        activeDriven = null;
      }
    }

    if (activeDriven) {
      const kbThrottle =
        (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
      const touchThrottle = (this.touchInput.gas ? 1 : 0) - (this.touchInput.brake ? 1 : 0);
      const throttle = THREE.MathUtils.clamp(kbThrottle + touchThrottle, -1, 1);

      const kbSteer =
        (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
        (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
      const touchSteer = (this.touchInput.steerLeft ? 1 : 0) - (this.touchInput.steerRight ? 1 : 0);
      const steer = THREE.MathUtils.clamp(kbSteer + touchSteer, -1, 1);

      const handbrake = this.keysHeld.has('Space') || this.touchInput.handbrake;

      const res = stepVehiclePhysics(activeDriven, { throttle, steer, handbrake }, dt, this.buildings, this.props);
      const targetGround = groundHeightAt(activeDriven.x, activeDriven.z);
      if (activeDriven.y > targetGround + 0.15) {
        activeDriven.vy -= 19 * dt;
        activeDriven.y = Math.max(targetGround, activeDriven.y + activeDriven.vy * dt);
        this.player.airtime += dt;
      } else {
        if (this.player.airtime > 0.65) {
          const bonus = Math.round(this.player.airtime * 380);
          this.player.cash += bonus;
          this.stuntBanner = `AIR STUNT +$${bonus}`;
          this.stuntBannerTimer = 2.6;
          this.camState.trauma = Math.min(1, this.camState.trauma + 0.35);
          this.audio.playPickup();
        }
        this.player.airtime = 0;
        activeDriven.y = targetGround;
        activeDriven.vy = Math.max(0, activeDriven.speed * 0.12);
      }

      if (res.crashed) {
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

      if (activeDriven.drifting && Math.random() < 0.45) {
        this.spawnParticle(
          activeDriven.x - Math.sin(activeDriven.heading) * 1.4,
          activeDriven.y + 0.25,
          activeDriven.z - Math.cos(activeDriven.heading) * 1.4,
          (Math.random() - 0.5) * 1.8,
          1.2,
          (Math.random() - 0.5) * 1.8,
          0xe2e8f0,
          0.55,
          0.6,
        );
      }

      this.player.x = activeDriven.x;
      this.player.y = activeDriven.y;
      this.player.z = activeDriven.z;
      this.player.heading = activeDriven.heading;
    } else {
      // On-Foot Movement with Dodging, Building + Prop + Vehicle Collision
      if (this.player.dodgeTimer > 0) {
        this.player.dodgeTimer -= dt;
        const dodgeSpeed = 13.5;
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

        const forwardInput = THREE.MathUtils.clamp(kbForward + this.touchInput.moveY, -1, 1);
        const strafeInput = THREE.MathUtils.clamp(kbStrafe + this.touchInput.moveX, -1, 1);
        const analogMag = Math.hypot(this.touchInput.moveX, this.touchInput.moveY);

        const sprinting =
          this.keysHeld.has('ShiftLeft') ||
          this.keysHeld.has('ShiftRight') ||
          this.touchInput.sprint ||
          analogMag > 0.82;
        const canSprint = sprinting && this.player.stamina > 4;
        const moveSpeed = canSprint ? 10.8 : 6.0;

        if (Math.abs(forwardInput) > 0.05 || Math.abs(strafeInput) > 0.05) {
          if (canSprint) this.player.stamina = Math.max(0, this.player.stamina - dt * 20);
          else this.player.stamina = Math.min(100, this.player.stamina + dt * 15);

          const moveAngle = computeCameraRelativeMoveAngle(this.camState.yaw, forwardInput, strafeInput);
          const inputStrength = Math.min(1, Math.hypot(forwardInput, strafeInput));
          const activeSpeed = moveSpeed * inputStrength;
          const vx = Math.sin(moveAngle) * activeSpeed;
          const vz = Math.cos(moveAngle) * activeSpeed;

          const col = this.resolveActorWorldAndVehicles(
            this.player.x + vx * dt,
            this.player.z + vz * dt,
            0.48,
          );
          this.player.x = col.x;
          this.player.z = col.z;
          this.player.speed = activeSpeed;
          this.player.heading = dampAngle(this.player.heading, moveAngle, 14, dt);

          this.player.walkCycle += activeSpeed * dt * 1.5;
          this.player.stepAccum += activeSpeed * dt;
          if (this.player.stepAccum > 2.3 && this.player.grounded) {
            this.player.stepAccum = 0;
            this.audio.playFootstep();
          }
        } else {
          this.player.speed = 0;
          this.player.stamina = Math.min(100, this.player.stamina + dt * 19);
        }
      }

      if ((this.keysHeld.has('Space') || this.touchInput.jump) && this.player.grounded) {
        this.player.vy = 7.5;
        this.player.grounded = false;
        this.player.squashY = 1.18;
      }

      const groundY = groundHeightAt(this.player.x, this.player.z);
      if (!this.player.grounded || this.player.y > groundY) {
        this.player.vy -= 19.5 * dt;
        this.player.y += this.player.vy * dt;
        if (this.player.y <= groundY) {
          this.player.y = groundY;
          this.player.vy = 0;
          this.player.grounded = true;
          this.player.squashY = 0.82;
        }
      } else {
        this.player.y = groundY;
      }
      this.player.squashY += (1 - this.player.squashY) * Math.min(1, 14 * dt);

      const wantsFire =
        this.keysHeld.has('KeyG') ||
        this.keysHeld.has('KeyJ') ||
        this.rightMouseFire ||
        this.fireButtonHeld ||
        this.triggerTapFire;
      this.triggerTapFire = false;
      if (wantsFire && this.fireCooldown <= 0) {
        this.attemptPlayerFire();
      }
    }

    // Step Peds, Combat, Drops & Projectiles
    this.stepPedsAndCombat(dt, activeDriven);
    if (this.phase !== 'playing') return;

    // Step All Vehicles (AI, Chasers, Smoke/Explosions) + Multi-Iteration OBB-OBB Anti-Penetration!
    let policeClose = false;
    for (const v of this.vehicles) {
      if (v.destroyed) {
        v.respawnTimer -= dt;
        if (v.respawnTimer <= 0) {
          v.destroyed = false;
          v.health = 120;
          const rig = this.vehicleRigs.get(v.id);
          if (rig) rig.paintMat.color.setHex(v.spec.bodyColor);
        }
        continue;
      }

      if (v.health < 50 && Math.random() < 0.25) {
        this.spawnParticle(
          v.x + Math.sin(v.heading) * 1.4,
          v.y + 1.0,
          v.z + Math.cos(v.heading) * 1.4,
          (Math.random() - 0.5) * 1.2,
          2.2,
          (Math.random() - 0.5) * 1.2,
          v.health < 25 ? 0x111827 : 0x64748b,
          0.6,
          0.9,
        );
      }

      if (!v.isPlayerDriven) {
        if (v.isNpcTraffic) {
          const target = TRAFFIC_WAYPOINTS[v.npcTargetIdx ?? 0];
          const dx = target[0] - v.x;
          const dz = target[1] - v.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 10) {
            v.npcTargetIdx = ((v.npcTargetIdx ?? 0) + 1) % TRAFFIC_WAYPOINTS.length;
          }
          const desiredHeading = Math.atan2(dx, dz);
          let diff = desiredHeading - v.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const steer = THREE.MathUtils.clamp(diff * 1.8, -1, 1);
          stepVehiclePhysics(v, { throttle: 0.48, steer, handbrake: false }, dt, this.buildings, this.props);
          v.y = groundHeightAt(v.x, v.z);
        } else if (v.spec.isPolice && this.player.wantedLevel > 0) {
          v.isPoliceChaser = true;
          const dx = this.player.x - v.x;
          const dz = this.player.z - v.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 78) policeClose = true;
          const desiredHeading = Math.atan2(dx, dz);
          let diff = desiredHeading - v.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const steer = THREE.MathUtils.clamp(diff * 2.4, -1, 1);
          stepVehiclePhysics(v, { throttle: dist > 8.5 ? 0.92 : 0.05, steer, handbrake: false }, dt, this.buildings, this.props);
          v.y = groundHeightAt(v.x, v.z);
          v.sirenPhase += dt * 10;
        } else {
          v.isPoliceChaser = false;
          stepVehiclePhysics(v, { throttle: 0, steer: 0, handbrake: true }, dt, this.buildings, this.props);
          v.y = groundHeightAt(v.x, v.z);
        }
      }
    }

    // 2-Pass Pairwise OBB-vs-OBB Vehicle Collision Solver (Stops ALL vehicles from passing through each other!)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const a = this.vehicles[i];
          const b = this.vehicles[j];
          const col = resolveVehicleOBBvsOBB(a, b);
          if (col.hit && iter === 0 && col.impactSpeed > 7) {
            const involvesPlayer = a.isPlayerDriven || b.isPlayerDriven;
            if (involvesPlayer) {
              this.camState.trauma = Math.min(1, this.camState.trauma + Math.min(0.55, col.impactSpeed * 0.02));
              this.audio.playCrash();
              const other = a.isPlayerDriven ? b : a;
              this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (other.spec.isPolice ? 26 : 12));
            }
            a.health = Math.max(0, a.health - Math.round(col.impactSpeed * 0.6));
            b.health = Math.max(0, b.health - Math.round(col.impactSpeed * 0.6));
            if (a.health <= 0 && !a.destroyed) this.explodeVehicle(a);
            if (b.health <= 0 && !b.destroyed) this.explodeVehicle(b);
          }
        }
      }
    }

    // Keep player on-foot outside vehicles after vehicle moves
    if (!activeDriven) {
      const pushed = this.resolveActorWorldAndVehicles(this.player.x, this.player.z, 0.48);
      this.player.x = pushed.x;
      this.player.z = pushed.z;
    }

    // Wanted System Decay
    const wanted = stepWantedSystem(this.player.wantedHeat, this.player.wantedLevel, policeClose, dt);
    this.player.wantedHeat = wanted.wantedHeat;
    this.player.wantedLevel = wanted.wantedLevel;
    this.player.wantedCooldown = wanted.cooldownProgress;

    // Collectibles
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const dist = Math.hypot(c.x - this.player.x, c.z - this.player.z);
      if (dist < 2.8) {
        c.collected = true;
        this.player.cash += c.value;
        this.stuntBanner = `${c.label.toUpperCase()} +$${c.value}`;
        this.stuntBannerTimer = 2.8;
        this.audio.playPickup();
        const mesh = this.collectibleMeshes.get(c.id);
        if (mesh) mesh.visible = false;
        for (let k = 0; k < 12; k++) {
          this.spawnParticle(
            c.x, c.y, c.z,
            (Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6,
            0xfbbf24, 0.35, 0.8,
          );
        }
      }
    }

    // Combat Drops (Medkits, Armor, Ammo)
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
        continue;
      }
      if (Math.hypot(d.x - this.player.x, d.z - this.player.z) < 2.1) {
        if (d.kind === 'medkit') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 38);
          this.stuntBanner = '+38 HEALTH';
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
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }

    // Story Waypoint Arrival
    const activeChapter = this.getCurrentChapter();
    if (activeChapter && !this.story.pendingBeat) {
      const distToObjective = Math.hypot(
        this.player.x - activeChapter.targetX,
        this.player.z - activeChapter.targetZ,
      );
      if (distToObjective < 9.5) {
        if (activeDriven) {
          activeDriven.speed = 0;
          activeDriven.lateralVel = 0;
        }
        this.story.pendingBeat = activeChapter;
        this.phase = 'story-choice';
        this.keysHeld.clear();
        this.justPressed.clear();
        this.audio.playPickup();
        this.onPhaseChange('story-choice');
        this.emitHud();
        return;
      }
    }

    // Audio
    const speedRatio = activeDriven
      ? Math.min(1, Math.abs(activeDriven.speed) / activeDriven.spec.maxSpeed)
      : 0;
    this.audio.updateContinuous(
      Boolean(activeDriven),
      speedRatio,
      Boolean(activeDriven?.drifting),
      this.player.wantedLevel,
      false,
      this.elapsedSec,
    );
  }

  private explodeVehicle(v: VehicleState) {
    v.destroyed = true;
    v.respawnTimer = 28;
    v.speed = 0;
    v.lateralVel = 0;
    const rig = this.vehicleRigs.get(v.id);
    if (rig) rig.paintMat.color.setHex(0x1f2937);

    this.audio.playExplosion();
    this.camState.trauma = Math.min(1, this.camState.trauma + 0.75);
    this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 24);

    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 10;
      this.spawnParticle(
        v.x, v.y + 0.9, v.z,
        Math.cos(ang) * spd, 4 + Math.random() * 8, Math.sin(ang) * spd,
        i % 2 === 0 ? 0xf97316 : 0xfde047,
        0.95, 1.0,
      );
    }

    // Blast damage to nearby peds & player
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const d = Math.hypot(ped.x - v.x, ped.z - v.z);
      if (d < 9.5) {
        const dx = (ped.x - v.x) / (d || 1);
        const dz = (ped.z - v.z) / (d || 1);
        this.damagePed(ped, 160, dx, dz, true);
      }
    }
    const dP = Math.hypot(this.player.x - v.x, this.player.z - v.z);
    if (dP < 8.5) {
      this.applyPlayerDamage(35);
    }
  }

  private applyPlayerDamage(rawDmg: number) {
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
      this.phase = 'gameover';
      this.handleBlur();
      this.onPhaseChange('gameover');
      this.emitHud();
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
    this.fireCooldown = spec.fireInterval;
    this.aimAnimTimer = spec.isMelee ? 0.28 : 0.55;
    this.recoilKick = spec.isMelee ? 0.6 : 1.0;

    // Soft aim-assist toward nearest alive ped inside camera forward cone
    let aimYaw = this.camState.yaw;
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

    this.player.heading = aimYaw;
    this.audio.playWeaponFire(wId);

    if (spec.isMelee) {
      // 3-Hit Melee Combo with Forward Lunge!
      this.meleeStep = (this.meleeStep % 3) + 1;
      this.meleeComboTimer = 0.85;
      const isFinisher = this.meleeStep === 3;
      const dmg = isFinisher ? 54 : this.meleeStep === 2 ? 38 : spec.damage;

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
            this.damagePed(ped, dmg, fwdX, fwdZ, isFinisher);
          }
        }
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
        spec.damage, life,
      );
    }

    // Gunshots alert nearby armed squads & police within wider 42m combat radius
    this.player.wantedHeat = Math.min(100, this.player.wantedHeat + 4);
    for (const ped of this.peds) {
      if (!ped.alive || ped.hostile) continue;
      const d = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
      if (d < 42) {
        if (ped.personality === 'armed' || ped.personality === 'police' || ped.personality === 'enforcer') {
          ped.hostile = true;
          ped.fleeing = false;
          ped.rig.setWeapon(ped.weapon === 'fists' ? 'pistol' : ped.weapon);
          ped.fireCooldown = 0.45 + Math.random() * 0.45;
          ped.burstLeft = 2 + (ped.id % 2);
        } else {
          ped.fleeing = true;
        }
      }
    }
  }

  private damagePed(ped: PedActor, damage: number, dirX: number, dirZ: number, heavy = false) {
    if (!ped.alive) return;
    let rem = damage;
    if (ped.armor > 0) {
      const absorbed = Math.min(ped.armor, rem * 0.5);
      ped.armor -= absorbed;
      rem -= absorbed;
    }
    ped.hp -= rem;
    ped.staggerTimer = heavy ? 0.35 : 0.16;

    const pushDist = heavy ? 0.95 : 0.42;
    const col = this.resolveActorWorldAndVehicles(ped.x + dirX * pushDist, ped.z + dirZ * pushDist, 0.44);
    ped.x = col.x;
    ped.z = col.z;

    const py = groundHeightAt(ped.x, ped.z) + 1.25;
    for (let i = 0; i < (heavy ? 7 : 4); i++) {
      this.spawnParticle(
        ped.x, py, ped.z,
        (Math.random() - 0.5) * 4.5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4.5,
        0xef4444, 0.28, 0.42,
      );
    }

    if (ped.hp <= 0) {
      ped.alive = false;
      ped.hostile = false;
      ped.fleeing = false;
      ped.respawnTimer = 11;
      this.kills += 1;
      this.comboCount += 1;
      this.comboResetTimer = 5.5;
      const reward = ped.personality === 'enforcer' ? 260 : ped.personality === 'police' ? 220 : 140;
      this.player.cash += reward;
      const refillId: WeaponId = this.currentWeapon === 'fists' ? 'pistol' : this.currentWeapon;
      this.ammo[refillId] += 12;
      this.stuntBanner = this.comboCount > 1
        ? `${this.comboCount}x COMBO ELIMINATED +$${reward}`
        : `ELIMINATED +$${reward}`;
      this.stuntBannerTimer = 2.0;
      this.player.wantedHeat = Math.min(100, this.player.wantedHeat + (ped.personality === 'police' ? 22 : 12));
      this.audio.playPickup();

      // Drop Medkit / Armor / Ammo crates for sustained gunfights
      const roll = Math.random();
      if (roll < 0.34) this.spawnCombatDrop(ped.x, ped.z, 'medkit');
      else if (roll < 0.64) this.spawnCombatDrop(ped.x, ped.z, 'armor');
      else this.spawnCombatDrop(ped.x, ped.z, 'ammo');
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
      ped.fleeing = true;
    }

    // Witness rally across wider 36m zone for dynamic squad firefights
    for (const other of this.peds) {
      if (!other.alive || other.id === ped.id || other.hostile) continue;
      if (Math.hypot(other.x - ped.x, other.z - ped.z) < 36) {
        if (other.personality === 'armed' || other.personality === 'police' || other.personality === 'enforcer') {
          other.hostile = true;
          other.fleeing = false;
          other.rig.setWeapon(other.weapon === 'fists' ? 'pistol' : other.weapon);
          other.burstLeft = 2;
        } else {
          other.fleeing = true;
        }
      }
    }
  }

  private stepPedsAndCombat(dt: number, activeDriven: VehicleState | null) {
    for (const ped of this.peds) {
      if (!ped.alive) {
        ped.respawnTimer -= dt;
        if (ped.respawnTimer <= 0) {
          ped.alive = true;
          ped.hp = ped.maxHp;
          ped.armor = ped.personality === 'enforcer' || ped.personality === 'police' ? 40 : 0;
          ped.hostile = false;
          ped.fleeing = false;
          ped.burstLeft = 0;
          ped.staggerTimer = 0;
          ped.x = ped.spawnX;
          ped.z = ped.spawnZ;
          ped.rig.setWeapon('fists');
          ped.rig.group.rotation.x = 0;
        }
        continue;
      }

      if (ped.staggerTimer > 0) ped.staggerTimer = Math.max(0, ped.staggerTimer - dt);
      if (ped.aimAnimTimer > 0) ped.aimAnimTimer = Math.max(0, ped.aimAnimTimer - dt);
      if (ped.meleeTimer > 0) ped.meleeTimer = Math.max(0, ped.meleeTimer - dt);

      const dxP = this.player.x - ped.x;
      const dzP = this.player.z - ped.z;
      const distP = Math.hypot(dxP, dzP);

      // Police & Enforcers engage across wide range when wanted level > 0
      if (
        (ped.personality === 'police' || (ped.personality === 'enforcer' && this.player.wantedLevel >= 2)) &&
        this.player.wantedLevel > 0 &&
        distP < 75 &&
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

      if (ped.hostile && ped.staggerTimer <= 0) {
        ped.heading = dampAngle(ped.heading, Math.atan2(dxP, dzP), 10, dt);

        if (distP > 18 && distP < 75) {
          const moveSpd = 4.2;
          const col = this.resolveActorWorldAndVehicles(
            ped.x + Math.sin(ped.heading) * moveSpd * dt,
            ped.z + Math.cos(ped.heading) * moveSpd * dt,
            0.44,
          );
          ped.x = col.x;
          ped.z = col.z;
          ped.walkCycle += moveSpd * dt * 1.9;
        } else if (distP <= 18 && distP > 2.2) {
          // Tactical combat strafe!
          const dirSign = Math.sin(this.elapsedSec * 0.9 + ped.id) >= 0 ? 1 : -1;
          const strafeAng = ped.heading + dirSign * Math.PI * 0.5;
          const col = this.resolveActorWorldAndVehicles(
            ped.x + Math.sin(strafeAng) * 2.8 * dt,
            ped.z + Math.cos(strafeAng) * 2.8 * dt,
            0.44,
          );
          ped.x = col.x;
          ped.z = col.z;
          ped.walkCycle += 2.8 * dt * 2.0;
        }

        // Melee punch if close, otherwise sustained burst gunfire!
        ped.fireCooldown -= dt;
        if (distP <= 2.4 && ped.fireCooldown <= 0 && !activeDriven) {
          ped.fireCooldown = 0.75;
          ped.meleeTimer = 0.3;
          this.applyPlayerDamage(12);
          this.audio.playMeleeHit(false);
        } else if (ped.fireCooldown <= 0 && distP < 68 && distP > 2.0) {
          if (ped.burstLeft <= 0) {
            ped.burstLeft = ped.weapon === 'smg' || ped.weapon === 'rifle' ? 3 : 2;
          }
          ped.burstLeft -= 1;
          ped.fireCooldown = ped.burstLeft > 0 ? 0.16 : 0.95 + Math.random() * 0.55;
          ped.aimAnimTimer = 0.38;

          const shotYaw = ped.heading + (Math.random() - 0.5) * 0.14;
          const pedY = groundHeightAt(ped.x, ped.z) + 1.36;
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
          this.audio.playWeaponFire(ped.weapon === 'fists' ? 'pistol' : ped.weapon);
        }
      } else if (ped.fleeing && ped.staggerTimer <= 0) {
        const awayYaw = Math.atan2(-dxP, -dzP);
        ped.heading = awayYaw;
        const fleeSpd = 5.2;
        const col = this.resolveActorWorldAndVehicles(
          ped.x + Math.sin(awayYaw) * fleeSpd * dt,
          ped.z + Math.cos(awayYaw) * fleeSpd * dt,
          0.44,
        );
        ped.x = col.x;
        ped.z = col.z;
        ped.walkCycle += fleeSpd * dt * 2.1;
        if (distP > 55) ped.fleeing = false;
      } else if (ped.staggerTimer <= 0) {
        const target = ped.route[ped.waypointIdx];
        const dx = target[0] - ped.x;
        const dz = target[1] - ped.z;
        if (Math.hypot(dx, dz) < 1.6) ped.waypointIdx = (ped.waypointIdx + 1) % ped.route.length;
        ped.heading = dampAngle(ped.heading, Math.atan2(dx, dz), 8, dt);
        const col = this.resolveActorWorldAndVehicles(
          ped.x + Math.sin(ped.heading) * ped.speed * dt,
          ped.z + Math.cos(ped.heading) * ped.speed * dt,
          0.44,
        );
        ped.x = col.x;
        ped.z = col.z;
        ped.walkCycle += ped.speed * dt * 2.1;
      }

      // Vehicle impact hit on ped
      if (activeDriven && Math.abs(activeDriven.speed) > 6.5) {
        if (Math.hypot(activeDriven.x - ped.x, activeDriven.z - ped.z) < 1.85) {
          this.damagePed(ped, 140, Math.sin(activeDriven.heading), Math.cos(activeDriven.heading), true);
          this.camState.trauma = Math.min(1, this.camState.trauma + 0.22);
        }
      }
    }

    // Actor-vs-Actor Separation (Player vs Peds & Ped vs Ped so characters never pass through each other!)
    const minSep = 0.84;
    for (let i = 0; i < this.peds.length; i++) {
      const a = this.peds[i];
      if (!a.alive) continue;

      if (!activeDriven) {
        const dx = this.player.x - a.x;
        const dz = this.player.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep && dist > 1e-4) {
          const push = (minSep - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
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

    // Step Projectiles (Swept collision against Buildings, Props, Terrain, Vehicles, Peds, Player)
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

      // Building, prop, or terrain hit
      const bCol = resolveCircleRectCollisions(proj.x, proj.z, 0.12, this.buildings, this.props);
      if (bCol.hit || proj.y < groundHeightAt(proj.x, proj.z)) {
        proj.active = false;
        this.spawnParticle(proj.x, proj.y, proj.z, 0, 2, 0, 0xfbbf24, 0.22, 0.25);
        continue;
      }

      // Vehicle collision check for bullets (bullets hit cars and spark instead of passing through!)
      let hitVeh = false;
      for (const v of this.vehicles) {
        if (proj.fromPlayer && v.isPlayerDriven) continue;
        if (proj.y > v.y + v.spec.height + 0.3 || proj.y < v.y - 0.1) continue;
        const vCol = resolveCircleVsVehicleOBB(proj.x, proj.z, 0.16, v);
        if (vCol.hit) {
          proj.active = false;
          hitVeh = true;
          this.spawnParticle(proj.x, proj.y, proj.z, (Math.random() - 0.5) * 4, 2.5, (Math.random() - 0.5) * 4, 0xfef08a, 0.26, 0.28);
          if (!v.destroyed) {
            v.health = Math.max(0, v.health - Math.round(proj.damage * 0.45));
            if (v.health <= 0) this.explodeVehicle(v);
          }
          break;
        }
      }
      if (hitVeh) continue;

      if (proj.fromPlayer) {
        for (const ped of this.peds) {
          if (!ped.alive) continue;
          const t = THREE.MathUtils.clamp(
            ((ped.x - prevX) * segX + (ped.z - prevZ) * segZ) / segLenSq,
            0, 1,
          );
          const cx = prevX + segX * t;
          const cz = prevZ + segZ * t;
          const dx = ped.x - cx;
          const dz = ped.z - cz;
          const pedY = groundHeightAt(ped.x, ped.z);
          if (dx * dx + dz * dz < 0.92 * 0.92 && proj.y >= pedY - 0.2 && proj.y <= pedY + 2.1) {
            proj.active = false;
            const len = Math.hypot(proj.vx, proj.vz) || 1;
            this.damagePed(ped, proj.damage, proj.vx / len, proj.vz / len);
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
  ) {
    const moving = speed > 0.15;
    const stride = moving ? Math.sin(walkCycle) : 0;
    const strideCos = moving ? Math.cos(walkCycle) : 0;
    const sprinting = speed > 7.5;
    const legAmp = sprinting ? 0.85 : 0.58;

    // Subtle idle breathing + hip bob while running
    const bobY = moving ? Math.abs(Math.sin(walkCycle)) * (sprinting ? 0.08 : 0.045) : Math.sin(this.elapsedSec * 2.4) * 0.012;
    rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.92 + bobY, 16, dt);

    // Torso forward sprint lean & hit stagger back-lean
    const targetTorsoX = staggered ? -0.32 : sprinting ? 0.18 : aiming ? 0.06 : 0;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetTorsoX, 14, dt);

    // Legs & Knees
    const targetLLeg = !grounded ? -0.45 : stride * legAmp;
    const targetRLeg = !grounded ? 0.32 : -stride * legAmp;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, targetLLeg, 16, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, targetRLeg, 16, dt);

    const targetLShin = !grounded ? 0.65 : Math.max(0, -strideCos * (sprinting ? 0.9 : 0.52));
    const targetRShin = !grounded ? 0.45 : Math.max(0, strideCos * (sprinting ? 0.9 : 0.52));
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, targetLShin, 16, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, targetRShin, 16, dt);

    // Arms, Elbows & Torso Twist for Melee Combo vs Aiming vs Running
    if (aiming && isMelee) {
      // 3-Hit Boxing / Martial Combo!
      const twist = meleeStep === 1 ? -0.45 : meleeStep === 2 ? 0.55 : -0.85;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, twist, 18, dt);
      if (meleeStep === 1) {
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.PI * 0.52, 22, dt);
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.1, 22, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.45, 18, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -1.2, 18, dt);
      } else if (meleeStep === 2) {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -Math.PI * 0.55, 22, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.08, 22, dt);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.45, 18, dt);
        rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -1.2, 18, dt);
      } else {
        // Heavy finisher uppercut/hook
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -Math.PI * 0.78, 24, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.45, 24, dt);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.PI * 0.45, 20, dt);
      }
    } else if (aiming) {
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.14, 14, dt);
      const kick = recoil * 0.24;
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -Math.PI * 0.48 - kick, 22, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.08, 18, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.PI * 0.42 - kick * 0.6, 18, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.55, 18, dt);
    } else {
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -stride * 0.72, 14, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, stride * 0.72, 14, dt);
      const armBend = sprinting ? -1.15 : -0.28;
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, armBend, 14, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, armBend, 14, dt);
    }
  }

  private updateSceneVisuals(dt: number) {
    this.oceanShaderUniforms.uTime.value = this.elapsedSec;
    this.updateShadowFrustumCenter();

    // Sync Pedestrians
    for (const ped of this.peds) {
      if (this.phase === 'title') {
        const target = ped.route[ped.waypointIdx];
        const dx = target[0] - ped.x;
        const dz = target[1] - ped.z;
        if (Math.hypot(dx, dz) < 1.6) ped.waypointIdx = (ped.waypointIdx + 1) % ped.route.length;
        ped.heading = dampAngle(ped.heading, Math.atan2(dx, dz), 8, dt);
        ped.x += Math.sin(ped.heading) * ped.speed * dt;
        ped.z += Math.cos(ped.heading) * ped.speed * dt;
        ped.walkCycle += ped.speed * dt * 2.1;
      }

      if (!ped.alive) {
        ped.rig.group.position.set(ped.x, groundHeightAt(ped.x, ped.z) + 0.16, ped.z);
        ped.rig.group.rotation.y = ped.heading;
        ped.rig.group.rotation.x = THREE.MathUtils.damp(ped.rig.group.rotation.x, -Math.PI / 2, 12, dt);
        continue;
      }

      ped.rig.group.rotation.x = 0;
      ped.rig.group.position.set(ped.x, groundHeightAt(ped.x, ped.z), ped.z);
      ped.rig.group.rotation.y = ped.heading;
      this.animateCharacterRig(
        ped.rig,
        ped.walkCycle,
        ped.fleeing ? 5.0 : ped.speed,
        ped.hostile || ped.aimAnimTimer > 0 || ped.meleeTimer > 0,
        ped.aimAnimTimer > 0.25 ? 0.8 : 0,
        ped.meleeTimer > 0,
        1,
        ped.staggerTimer > 0,
        true,
        dt,
      );
    }

    // Sync Collectibles & Drops
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const mesh = this.collectibleMeshes.get(c.id);
      if (mesh) {
        mesh.rotation.y = this.elapsedSec * 2.2;
        mesh.position.y = c.y + Math.sin(this.elapsedSec * 3.0 + c.x) * 0.16;
      }
    }
    for (const d of this.drops) {
      d.mesh.rotation.y = this.elapsedSec * 2.6;
      d.mesh.position.y = d.y + Math.sin(this.elapsedSec * 3.5 + d.id) * 0.12;
    }

    if (this.waypointBeacon && this.waypointBeacon.visible) {
      this.waypointBeacon.rotation.y = this.elapsedSec * 1.4;
      const pulse = 1 + Math.sin(this.elapsedSec * 3.5) * 0.12;
      this.waypointBeacon.scale.set(pulse, 1, pulse);
    }

    // Sync Player Rig
    this.playerRig.armorVest.visible = this.player.armor > 0;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.group.rotation.y = this.player.heading;
    const invXZ = 1 / Math.sqrt(this.player.squashY);
    this.playerRig.group.scale.set(invXZ, this.player.squashY, invXZ);
    this.animateCharacterRig(
      this.playerRig,
      this.player.walkCycle,
      this.player.speed,
      this.aimAnimTimer > 0,
      this.recoilKick,
      this.currentWeapon === 'fists',
      this.meleeStep,
      this.player.staggerTimer > 0,
      this.player.grounded,
      dt,
    );

    // Sync Vehicle Rigs (including slope Pitch & Roll suspension!)
    for (const v of this.vehicles) {
      const rig = this.vehicleRigs.get(v.id);
      if (!rig) continue;
      rig.group.position.set(v.x, v.y, v.z);
      rig.group.rotation.y = v.heading;

      const bodyRoll = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 22) * 0.11;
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

      for (const pivot of rig.frontSteerPivots) {
        pivot.rotation.y = v.steerAngle;
      }
      for (const w of rig.wheels) {
        w.rotation.x = v.wheelSpin;
      }
      if (rig.sirenRed && rig.sirenBlue) {
        const active = !v.destroyed && (v.isPoliceChaser || (v.isPlayerDriven && v.spec.isPolice));
        const flash = active && Math.sin(this.elapsedSec * 16) > 0;
        (rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active ? (flash ? 3.5 : 0.2) : 0.4;
        (rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active ? (!flash ? 3.5 : 0.2) : 0.4;
      }
    }

    // Update Pooled Particles
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) {
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 6.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * ratio;
      _v3B.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s, s);
      _mat4.compose(_v3B, _quat, _scale);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, p.color);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;

    // Update Pooled Projectiles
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
      const camX = 36 + Math.sin(t) * 32;
      const camZ = Math.cos(t * 0.7) * 95;
      const camY = 18 + Math.sin(t * 1.3) * 5;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(-35, 8, camZ * 0.35 - 15);
      return;
    }

    const activeDriven = this.player.drivenVehicleId
      ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
      : null;

    const focus = this.getPlayerWorldFocus();
    let dist = 5.4;
    let height = 2.25;
    let targetYaw = this.camState.yaw;

    if (activeDriven) {
      if (!this.pointerDown && Math.abs(activeDriven.speed) > 5) {
        this.camState.driveYawOffset = dampAngle(this.camState.driveYawOffset, 0, 3.2, dt);
      }
      targetYaw = activeDriven.heading + this.camState.driveYawOffset;
      if (this.cameraMode === 'chase-far') {
        dist = 8.4;
        height = 3.1;
      } else if (this.cameraMode === 'chase-close') {
        dist = 5.8;
        height = 2.2;
      } else if (this.cameraMode === 'hood') {
        dist = -0.35;
        height = 1.45;
      } else {
        dist = 11.2;
        height = 4.6;
        targetYaw = activeDriven.heading + 0.55;
      }
      const speedFov = 60 + Math.min(18, (Math.abs(activeDriven.speed) / activeDriven.spec.maxSpeed) * 18);
      this.camState.fov = THREE.MathUtils.damp(this.camState.fov, speedFov, 5, dt);
    } else {
      dist = 4.9;
      height = 2.1 + this.camState.pitchOffset * 3.5;
      this.camState.fov = THREE.MathUtils.damp(this.camState.fov, 60, 6, dt);
    }

    if (Math.abs(this.camera.fov - this.camState.fov) > 0.14) {
      this.camera.fov = this.camState.fov;
      this.camera.updateProjectionMatrix();
    }

    let desiredX = focus.x - Math.sin(targetYaw) * dist;
    let desiredZ = focus.z - Math.cos(targetYaw) * dist;
    let desiredY = focus.y + height;

    if (dist > 0.5) {
      const col = resolveCircleRectCollisions(desiredX, desiredZ, 0.85, this.buildings, []);
      if (col.hit) {
        desiredX = THREE.MathUtils.lerp(focus.x, col.x, 0.88);
        desiredZ = THREE.MathUtils.lerp(focus.z, col.z, 0.88);
      }
      const groundAtCam = groundHeightAt(desiredX, desiredZ);
      if (desiredY < groundAtCam + 1.0) desiredY = groundAtCam + 1.0;
    }

    const dampK = this.cameraMode === 'hood' ? 28 : 10;
    this.camState.pos.x = THREE.MathUtils.damp(this.camState.pos.x, desiredX, dampK, dt);
    this.camState.pos.y = THREE.MathUtils.damp(this.camState.pos.y, desiredY, dampK, dt);
    this.camState.pos.z = THREE.MathUtils.damp(this.camState.pos.z, desiredZ, dampK, dt);

    const lookAheadX = focus.x + Math.sin(targetYaw) * (this.cameraMode === 'hood' ? 14 : 2.5);
    const lookAheadZ = focus.z + Math.cos(targetYaw) * (this.cameraMode === 'hood' ? 14 : 2.5);
    this.camState.look.x = THREE.MathUtils.damp(this.camState.look.x, lookAheadX, 15, dt);
    this.camState.look.y = THREE.MathUtils.damp(this.camState.look.y, focus.y + 0.35, 15, dt);
    this.camState.look.z = THREE.MathUtils.damp(this.camState.look.z, lookAheadZ, 15, dt);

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
    const activeDriven = this.player.drivenVehicleId
      ? this.vehicles.find((v) => v.id === this.player.drivenVehicleId) ?? null
      : null;
    const near = !activeDriven ? this.findNearestVehicle() : null;
    const nearBldg = !activeDriven ? this.findNearestEnterableBuilding() : null;
    const speedMph = activeDriven ? Math.round(Math.abs(activeDriven.speed) * 2.237) : 0;

    const lifeCfg = LIFE_PATHS[this.story.lifePathId];
    const ch = this.getCurrentChapter();
    const nav = ch
      ? computeWaypointNav(this.player.x, this.player.z, this.player.heading, ch.targetX, ch.targetZ)
      : { distanceMeters: 0, bearingDeg: 0 };

    this.onHudUpdate({
      phase: this.phase,
      mode: activeDriven ? 'driving' : 'onfoot',
      district: getDistrictName(this.player.x, this.player.z),
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      speedMph,
      gear: activeDriven ? speedToGear(speedMph, activeDriven.speed < -0.5) : 'N',
      vehicleName: activeDriven ? activeDriven.spec.name : null,
      nearbyVehicleName: near ? near.spec.name : null,
      enterableBuildingName: nearBldg ? (nearBldg.label ?? 'Enterable Building') : null,
      mapOpen: this.mapOpen,
      health: Math.round((this.player.health / this.player.maxHealth) * 100),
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
      muted: this.audio.muted,
      stuntBanner: this.stuntBanner,
      story: {
        lifePathId: this.story.lifePathId,
        lifeTitle: lifeCfg.title,
        chapterIndex: this.story.chapterIndex,
        chaptersTotal: lifeCfg.chapters.length,
        completed: this.story.completed,
        reputation: this.story.reputation,
        chapterTitle: ch ? ch.title : this.story.completed && lifeCfg.chapters.length > 0 ? 'Story Complete' : 'Free Roam',
        objective: ch
          ? ch.objective
          : this.story.completed && lifeCfg.chapters.length > 0
            ? 'Explore Solara Coast or switch life paths in Pause'
            : 'Explore Downtown, Redrock Canyon, Pinecrest & Port Aurelia',
        locationName: ch ? ch.locationName : 'Solara Coast',
        targetX: ch ? ch.targetX : 0,
        targetZ: ch ? ch.targetZ : 0,
        distanceMeters: nav.distanceMeters,
        bearingDeg: nav.bearingDeg,
        pendingBeat: this.story.pendingBeat,
      },
      minimap: {
        playerX: this.player.x,
        playerZ: this.player.z,
        heading: this.player.heading,
        vehicles: this.vehicles.map((v) => ({
          x: v.x,
          z: v.z,
          isPolice: Boolean(v.spec.isPolice),
          isDriven: v.isPlayerDriven,
          destroyed: v.destroyed,
        })),
        collectibles: this.collectibles.filter((c) => !c.collected).map((c) => ({ x: c.x, z: c.z })),
        waypoint: ch ? { x: ch.targetX, z: ch.targetZ } : null,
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

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) * 0.001;
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.phase !== 'paused' && this.phase !== 'story-choice' && this.phase !== 'gameover') {
      this.elapsedSec += dt;
      if (this.phase === 'playing') {
        // Fixed-timestep physics accumulator for rock-solid smooth physics & zero tunneling
        this.simAccumSec = Math.min(this.simAccumSec + dt, FIXED_DT * 4);
        while (this.simAccumSec >= FIXED_DT) {
          this.stepSimulation(FIXED_DT);
          this.simAccumSec -= FIXED_DT;
          if (this.phase !== 'playing') break;
        }
        this.hudAccumSec += dt;
        if (this.hudAccumSec >= 0.08) {
          this.hudAccumSec = 0;
          this.emitHud();
        }
      } else {
        this.audio.updateContinuous(false, 0, false, 0, true, this.elapsedSec);
      }
      this.updateSceneVisuals(dt);
    } else {
      this.audio.updateContinuous(false, 0, false, 0, true, this.elapsedSec);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    this.audio.dispose();
    this.textures.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

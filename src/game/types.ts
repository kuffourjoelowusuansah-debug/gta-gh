export type GamePhase = 'title' | 'playing' | 'paused' | 'story-choice' | 'gameover';

export type TimeOfDay = 'golden' | 'noon' | 'night' | 'dawn';

export type CameraMode = 'chase-far' | 'chase-close' | 'hood' | 'cinematic';

export type VehicleKind = 'banshee' | 'cheetah' | 'cruiser' | 'interceptor' | 'sedan';

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'shotgun' | 'rifle';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  damage: number;
  fireInterval: number; // seconds
  range: number;
  pellets: number;
  spread: number; // radians
  projectileSpeed: number;
  isMelee: boolean;
}

export type LifePathId = 'racer' | 'mogul' | 'enforcer' | 'freeroam';

export interface StoryChoiceOption {
  id: string;
  label: string;
  detail: string;
  cashDelta: number;
  repDelta: number;
  heatDelta: number;
  outcomeBanner: string;
}

export interface StoryChapter {
  id: string;
  title: string;
  objective: string;
  targetX: number;
  targetZ: number;
  locationName: string;
  beatTitle: string;
  beatText: string;
  choices: [StoryChoiceOption, StoryChoiceOption];
}

export interface LifePathConfig {
  id: LifePathId;
  title: string;
  subtitle: string;
  summary: string;
  startingCash: number;
  startingDistrict: string;
  startingTime: TimeOfDay;
  shirtColor: number;
  pantsColor: number;
  spawnX: number;
  spawnZ: number;
  spawnHeading: number;
  starterVehicleId: string;
  chapters: StoryChapter[];
}

export interface ActiveStoryHud {
  lifePathId: LifePathId;
  lifeTitle: string;
  chapterIndex: number; // 0-based
  chaptersTotal: number;
  completed: boolean;
  reputation: number;
  chapterTitle: string;
  objective: string;
  locationName: string;
  targetX: number;
  targetZ: number;
  distanceMeters: number;
  bearingDeg: number; // relative to player heading (-180..180)
  pendingBeat: StoryChapter | null;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  bodyColor: number;
  accentColor: number;
  maxSpeed: number; // m/s
  accel: number; // m/s^2
  turnSpeed: number; // rad/s
  grip: number;
  length: number;
  width: number;
  height: number;
  mass: number;
  isPolice?: boolean;
}

export interface VehicleState {
  id: string;
  spec: VehicleSpec;
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  speed: number;
  lateralVel: number;
  angularVel: number;
  steerAngle: number;
  wheelSpin: number;
  pitchAngle: number;
  rollAngle: number;
  drifting: boolean;
  isPlayerDriven: boolean;
  isNpcTraffic: boolean;
  isPoliceChaser: boolean;
  npcTargetIdx?: number;
  headlightsOn: boolean;
  sirenPhase: number;
  health: number;
  destroyed: boolean;
  respawnTimer: number;
}

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY?: number;
  height: number;
  style: 'artdeco' | 'skyscraper' | 'villa' | 'lifeguard' | 'lodge' | 'diner' | 'container' | 'warehouse' | 'lighthouse' | 'mesa';
  color: number;
  accentColor: number;
  label?: string;
  enterable?: boolean;
  shopType?: 'ammunition' | 'safehouse' | 'club' | 'bank';
}

export interface PropCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'palm' | 'pine' | 'cactus' | 'boulder' | 'pole';
}

export interface StuntRamp {
  id: string;
  x: number;
  z: number;
  heading: number;
  width: number;
  length: number;
  height: number;
}

export interface CollectibleItem {
  id: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  label: string;
  value: number;
}

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  lanes: number;
  name: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: 'onfoot' | 'driving';
  district: string;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  speedMph: number;
  gear: string;
  vehicleName: string | null;
  nearbyVehicleName: string | null;
  enterableBuildingName: string | null;
  mapOpen: boolean;
  health: number;
  armor: number;
  stamina: number;
  cash: number;
  kills: number;
  comboCount: number;
  hostilesNearby: number;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  damageFlash: number;
  wantedLevel: number;
  wantedHeat: number;
  wantedCooldown: number;
  postcardsFound: number;
  postcardsTotal: number;
  radioOn: boolean;
  radioStation: string;
  muted: boolean;
  stuntBanner: string | null;
  story: ActiveStoryHud;
  minimap: {
    playerX: number;
    playerZ: number;
    heading: number;
    vehicles: Array<{ x: number; z: number; isPolice: boolean; isDriven: boolean; destroyed: boolean }>;
    collectibles: Array<{ x: number; z: number }>;
    waypoint: { x: number; z: number } | null;
  };
}

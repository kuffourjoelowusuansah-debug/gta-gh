import type { CityCulture } from './earthGeo';
import type { GamepadButtonsState } from './gamepad';

export type GamePhase = 'title' | 'playing' | 'paused' | 'story-choice' | 'mission-complete' | 'gameover';

export type TimeOfDay = 'golden' | 'noon' | 'night' | 'dawn';

export type CameraMode = 'chase-far' | 'chase-close' | 'hood' | 'cinematic';

export type GraphicsQuality = 'fast' | 'balanced' | 'high';

export type TutorialModeId = 'patrol-combat' | 'driving-pursuit' | 'heist-dining';

export type WorldRealm = 'earth' | 'iss' | 'moon';

export type VehicleKind =
  | 'banshee'
  | 'cheetah'
  | 'cruiser'
  | 'interceptor'
  | 'sedan'
  | 'taxi'
  | 'trotro'
  | 'okada'
  | 'superbike'
  | 'airplane'
  | 'jetliner'
  | 'boat'
  | 'ship'
  | 'rocket'
  | 'rover'
  | 'ufo';

export interface TargetHudInfo {
  id?: string | number;
  name: string;
  kind: 'ped' | 'vehicle';
  health: number;
  maxHealth: number;
  distance: number;
  isMissionTarget: boolean;
  isBoss: boolean;
  isHostile: boolean;
  isLocked: boolean;
}

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'bomb';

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

export type LifePathId = 'racer' | 'mogul' | 'enforcer' | 'outlaw' | 'freeroam';

export type CharacterId =
  | 'kwame'
  | 'abena'
  | 'kojo'
  | 'yaw'
  | 'esi'
  | 'nana'
  | 'kofi'
  | 'ama';

export type CharacterHeadgear =
  | 'none'
  | 'cap'
  | 'headwrap'
  | 'beret'
  | 'kufi'
  | 'crown'
  | 'helmet'
  | 'hood';

export type CharacterOutfitStyle =
  | 'jacket'
  | 'kente-robe'
  | 'tactical'
  | 'tunic'
  | 'hoodie'
  | 'racing-suit';

export interface SpaceFlightHud {
  from: 'earth' | 'iss' | 'moon';
  to: 'earth' | 'iss' | 'moon';
  label: string;
  altitudeKm: number;
  speedKms: number;
  progress: number;
  remainingSec: number;
  /** 0..1 full-screen fade (cloud deck / hatch) */
  fade: number;
  fadeColor: string;
  warp: number;
  canWarp: boolean;
  nearBody: 'Earth' | 'Moon';
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  alias: string;
  role: string;
  hometown: string;
  bio: string;
  perkSummary: string;
  lifePathId: LifePathId;
  shirtColor: number;
  pantsColor: number;
  accentColor: number;
  skinColor: number;
  hairColor: number;
  hasSunglasses: boolean;
  headgear: CharacterHeadgear;
  headgearColor: number;
  outfitStyle: CharacterOutfitStyle;
  hasChain: boolean;
  hasBackpack: boolean;
  hasBeard: boolean;
  buildScale: number;
  speedMult: number;
  damageMult: number;
  maxHealth: number;
  startingArmor: number;
  startingCash: number;
  starterWeapon: WeaponId;
  /** Female body shape (narrow waist, hips, bust, softer face, lashes). */
  female?: boolean;
  /** Hairstyle shown when no full-cover headgear is worn. */
  hairStyle?: 'short' | 'buzz' | 'afro' | 'long' | 'ponytail' | 'bun' | 'bald' | 'braids';
}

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

export type PoliceMissionType =
  | 'highway-chase'
  | 'crime-lord'
  | 'gang-bust'
  | 'heist-stop'
  | 'street-brawl'
  | 'courier-run'
  | 'checkpoint-race'
  | 'community-rescue'
  | 'story';

export interface MissionCheckpoint {
  x: number;
  z: number;
  label: string;
}

export interface PoliceMissionSpec {
  level: number;
  type: PoliceMissionType;
  title: string;
  objective: string;
  cityId: string;
  locationName: string;
  targetX: number;
  targetZ: number;
  enemyCount: number;
  hasBoss: boolean;
  bossName?: string;
  hasGetawayVehicle: boolean;
  checkpoints: MissionCheckpoint[];
  rewardCash: number;
  rewardRep: number;
  rankTitle: string;
  /** Story campaign: the steps of this mission, its act and briefing. */
  steps?: import('./campaign').MissionStep[];
  act?: number;
  actTitle?: string;
  brief?: string;
}

export interface ActiveStoryHud {
  lifePathId: LifePathId;
  lifeTitle: string;
  levelNumber: number;
  totalLevelsCompleted: number;
  /** Highest mission the player may start (one past the last passed). */
  unlockedLevel?: number;
  rankTitle: string;
  missionType: PoliceMissionType;
  enemiesRemaining: number;
  enemiesTotal: number;
  objectiveProgress: number;
  objectiveTotal: number;
  lastCompletedLevel: number;
  lastCompletedTitle: string;
  lastMissionRewardCash: number;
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
  /** Story campaign extras */
  actTitle?: string;
  missionTitle?: string;
  brief?: string;
  stepTimeLeft?: number;
  dialogue?: { who: string; speaker: string; text: string } | null;
  autopilot?: boolean;
  canAutopilot?: boolean;
  /** Set piece read-out: race position, wave, items left... */
  counter?: string;
  /** Health of the boss, getaway car or whoever you protect; or how suspicious your target is. */
  bar?: { label: string; pct: number; good?: boolean };
  /** Mission opening shot: the camera flies in and the controls are off. */
  cine?: { title: string; place: string; act: string; page?: StoryPageHud } | null;
  /** How the last mission went. */
  lastResult?: MissionResult;
  /** The step can be tried again from where it started. */
  canRetry?: boolean;
}

/** One screen of a story scene. */
export interface StoryPageHud {
  kind: 'opening' | 'line' | 'plan';
  /** Whose picture to show. */
  who?: string;
  name?: string;
  job?: string;
  text?: string;
  steps?: Array<{ label: string; why: string }>;
  reward?: number;
  /** Which page this is, from 0, so the screen can tell two alike pages apart. */
  at: number;
  /** The scene after a mission rather than before it. */
  ending?: boolean;
}

export type Medal = 0 | 1 | 2 | 3;

export interface MissionResult {
  medal: Medal;
  timeSec: number;
  parSec: number;
  retries: number;
  damage: number;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  /** Drop the Ghanaian taxi quarter-panel paint (taxis outside West Africa). */
  plainLivery?: boolean;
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
  isMotorcycle?: boolean;
  isAircraft?: boolean;
  isWatercraft?: boolean;
  isSpacecraft?: boolean;
  spacecraftRole?: 'rocket' | 'rover' | 'ufo';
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
  /** Checks in a row this traffic car has not moved. */
  stuckFor?: number;
  /** Traffic: seconds held up behind something, and when the driver last hooted. */
  heldFor?: number;
  hootAt?: number;
  /** Pulling round an obstacle until then; frightened and speeding until then. */
  aroundUntil?: number;
  backUntil?: number;
  panicUntil?: number;
  headlightsOn: boolean;
  sirenPhase: number;
  health: number;
  destroyed: boolean;
  respawnTimer: number;
  hasDriver: boolean;
  driverEliminated: boolean;
  driverHp: number;
  driverPersonality: 'civilian' | 'armed' | 'police';
  /** All wheels off the ground: no drive, brakes or steering until it lands. */
  airborne?: boolean;
  /** Suspension travel (m, positive = extended) and its velocity. */
  suspY?: number;
  suspV?: number;
  /** Aircraft below flying speed. */
  stalled?: boolean;
  /** Full health, where it is not the usual 130 (mission vehicles are tougher). */
  maxHealth?: number;
  /** Part of a mission set piece: the mission director drives it. */
  scripted?: ScriptedRole;
}

export type ScriptedRole = 'hunter' | 'rival' | 'runner' | 'ally' | 'target' | 'marked';

export type ShopType =
  | 'armory'
  | 'safehouse'
  | 'club'
  | 'bank'
  | 'chopbar'
  | 'garage'
  | 'church'
  // Ordinary buildings you can walk into
  | 'home'
  | 'apartment'
  | 'office'
  | 'store'
  | 'depot'
  | 'prayer';

export interface CityTeleportTarget {
  id: string;
  name: string;
  country?: string;
  region: string;
  biome: 'coast' | 'forest' | 'volta' | 'savanna';
  color: string;
  x: number;
  z: number;
  heading: number;
  description: string;
  isSpaceport?: boolean;
  isTown?: boolean;
  tier?: 1 | 2 | 3;
}

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY?: number;
  height: number;
  style:
    | 'artdeco'
    | 'skyscraper'
    | 'villa'
    | 'lodge'
    | 'diner'
    | 'container'
    | 'warehouse'
    | 'mesa'
    | 'mosque'
    | 'arch'
    | 'market'
    | 'palace'
    | 'house'
    | 'modern'
    | 'monument'
    | 'industrial'
    | 'church'
    | 'launchpad'
    | 'biodome'
    | 'alien-spire'
    | 'apartment'
    | 'townhouse'
    | 'shops'
    | 'landmark';
  /** Real-world landmark model for style 'landmark' (see landmarks.ts). */
  landmark?: string;
  color: number;
  accentColor: number;
  label?: string;
  /** Regional building tradition (roofs, balconies, doors). */
  culture?: CityCulture;
  enterable?: boolean;
  shopType?: ShopType;
  doorX?: number;
  doorZ?: number;
}

export interface PropCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'palm' | 'pine' | 'baobab' | 'boulder' | 'pole' | 'stall' | 'kiosk' | 'crystal' | 'beacon';
  label?: string;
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
  /** Mitred half-width vectors at each end, so bends in a curving road join without gaps. */
  m1?: [number, number];
  m2?: [number, number];
}

export interface ActiveInteriorState {
  buildingId: string;
  label: string;
  shopType: Exclude<ShopType, 'garage'>;
  robbed: boolean;
  vaultOpen: boolean;
  vaultLootRemaining: number;
  guardAlive: boolean;
  activeActivity: 'none' | 'cracking' | 'eating' | 'relaxing';
  activityProgress: number; // 0..1
  nearZone: 'counter' | 'vault' | 'eat' | 'relax' | 'exit' | 'none';
  canInteractCounter: boolean;
  atExitDoor: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  realm: WorldRealm;
  mode: 'onfoot' | 'driving';
  characterId: CharacterId;
  characterName: string;
  district: string;
  country: string;
  timeOfDay: TimeOfDay;
  timeString: string;
  weather: 'clear' | 'rain' | 'storm';
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  bloodOn: boolean;
  cameraFov: number;
  cameraSensitivity: number;
  /** How hard vehicles turn for the player: 0.5 to 2. */
  steerSensitivity: number;
  uiSounds: boolean;
  masterVolume: number;
  musicVolume: number;
  speedMph: number;
  gear: string;
  vehicleName: string | null;
  vehicleHealth: number;
  vehicleIsPolice: boolean;
  vehicleIsAircraft: boolean;
  vehicleIsWatercraft: boolean;
  vehicleIsSpacecraft: boolean;
  vehicleSpacecraftRole: 'rocket' | 'rover' | 'ufo' | null;
  vehicleAltitudeMeters: number;
  vehicleAutoHold: boolean;
  vehicleLandingMode: boolean;
  rocketLaunching: boolean;
  /** Live telemetry while a rocket trip is in progress. */
  spaceFlight: SpaceFlightHud | null;
  isSwimming: boolean;
  vehicleSirenOn: boolean;
  vehicleHeadlightsOn: boolean;
  vehicleDrifting: boolean;
  nearbyVehicleName: string | null;
  /** A horse/camel/elephant close enough to climb on. */
  nearbyMountName: string | null;
  /** What the player is riding right now. */
  ridingName: string | null;
  /** Standing at an airport's departures desk. */
  nearbyAirportName: string | null;
  /** The booking screen is open for this airport. */
  bookingAirportId: string | null;
  /** Destination picked on the map before reaching the airport. */
  bookingDestId?: string | null;
  /** Flying as a passenger on an airliner. */
  airTrip: {
    stage: string;
    label: string;
    flightNo: string;
    fromCity: string;
    toCity: string;
    toCountry: string;
    altitudeFt: number;
    speedKmh: number;
    progress: number;
    remainingSec: number;
    fade: number;
    view: 'outside' | 'cabin';
  } | null;
  /** An ownerless pet close enough to adopt. */
  nearbyPetName: string | null;
  /** Your own pet, if you have one. */
  petName: string | null;
  nearbyVehicleIsAircraft?: boolean;
  nearbyVehicleIsWatercraft?: boolean;
  nearbyVehicleIsSpacecraft?: boolean;
  nearbyVehicleIsRocket?: boolean;
  nearbySpaceDestPrompt?: boolean;
  nearbyVehicleNeedsKill: boolean;
  enterableBuildingName: string | null;
  nearbyTraderName: string | null;
  interior: ActiveInteriorState | null;
  mapOpen: boolean;
  health: number;
  maxHealth: number;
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
  radioStationIdx: number;
  muted: boolean;
  stuntBanner: string | null;
  targetHud: TargetHudInfo | null;
  gamepad: {
    connected: boolean;
    name: string | null;
    leftX: number;
    leftY: number;
    rightX: number;
    rightY: number;
    ltValue: number;
    rtValue: number;
    buttons: GamepadButtonsState;
  };
  story: ActiveStoryHud;
  minimap: {
    playerX: number;
    playerZ: number;
    heading: number;
    vehicles: Array<{
      x: number;
      z: number;
      isPolice: boolean;
      isDriven: boolean;
      destroyed: boolean;
      isAircraft?: boolean;
      isWatercraft?: boolean;
      isSpacecraft?: boolean;
    }>;
    collectibles: Array<{ x: number; z: number }>;
    enterables: Array<{ x: number; z: number; shopType: ShopType; label: string }>;
    enemies: Array<{ x: number; z: number; isBoss?: boolean; isVehicle?: boolean; alive: boolean }>;
    waypoint: { x: number; z: number } | null;
    routeWaypoints?: Array<{ x: number; z: number }>;
  };
}

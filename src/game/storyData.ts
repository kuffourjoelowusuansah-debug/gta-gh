import { PLACED_GEO_CITIES, relocateCorePoint } from './earthGeo';
import type {
  CharacterId,
  CharacterProfile,
  LifePathConfig,
  LifePathId,
  StoryChoiceOption,
} from './types';

// Two main protagonists: one male lead and one female lead. The other profiles stay defined
// (saves and story data still reference them) but are no longer offered as playable.
export const CHARACTER_ORDER: CharacterId[] = ['kwame', 'abena'];

export const CHARACTER_PROFILES: Record<CharacterId, CharacterProfile> = {
  kwame: {
    id: 'kwame',
    name: 'Kwame "Turbo" Mensah',
    alias: 'Turbo',
    role: 'Osu Street Racer',
    hometown: 'Osu Oxford St · Accra',
    bio: 'Former Cantonments midnight circuit champion running pink-slip sprints between Independence Square and the Adomi Bridge.',
    perkSummary: '+15% Sprint Speed · Sport Coupe Start',
    lifePathId: 'racer',
    shirtColor: 0xe11d48,
    pantsColor: 0x111827,
    accentColor: 0xfacc15,
    skinColor: 0x6f4329,
    hairColor: 0x111827,
    hasSunglasses: true,
    headgear: 'cap',
    headgearColor: 0xfacc15,
    outfitStyle: 'jacket',
    hasChain: true,
    hasBackpack: false,
    hasBeard: false,
    buildScale: 1.0,
    speedMult: 1.15,
    damageMult: 1.0,
    maxHealth: 150,
    startingArmor: 50,
    startingCash: 4500,
    starterWeapon: 'pistol',
  },
  abena: {
    id: 'abena',
    female: true,
    hairStyle: 'braids',
    name: 'Abena "Gold" Boateng',
    alias: 'Gold',
    role: 'Kumasi Trade Mogul',
    hometown: 'Adum · Kumasi',
    bio: 'Ashanti gold & wholesale market queenpin uniting Trotro fleets from Kejetia Mega-Market to Tema Container Yards.',
    perkSummary: '₵15,000 Capital · +25% Trade & Heist Value',
    lifePathId: 'mogul',
    shirtColor: 0xd97706,
    pantsColor: 0x064e3b,
    accentColor: 0xfde047,
    skinColor: 0x845032,
    hairColor: 0x1a120b,
    hasSunglasses: true,
    headgear: 'headwrap',
    headgearColor: 0x16a34a,
    outfitStyle: 'kente-robe',
    hasChain: true,
    hasBackpack: false,
    hasBeard: false,
    buildScale: 0.96,
    speedMult: 1.05,
    damageMult: 1.0,
    maxHealth: 150,
    startingArmor: 60,
    startingCash: 15000,
    starterWeapon: 'smg',
  },
  kojo: {
    id: 'kojo',
    name: 'Sgt. Kojo Appiah',
    alias: 'Command',
    role: 'Taskforce Enforcer',
    hometown: 'Takoradi Metro',
    bio: 'Armored rapid-response commander policing the Sekondi rail yards, Makola corridors, and Tema port convoys.',
    perkSummary: '100 Armor Vest · Carbine Rifle Unlocked',
    lifePathId: 'enforcer',
    shirtColor: 0x1e3a8a,
    pantsColor: 0x0f172a,
    accentColor: 0x38bdf8,
    skinColor: 0x5d3720,
    hairColor: 0x0f172a,
    hasSunglasses: true,
    headgear: 'beret',
    headgearColor: 0xdc2626,
    outfitStyle: 'tactical',
    hasChain: false,
    hasBackpack: true,
    hasBeard: true,
    buildScale: 1.08,
    speedMult: 1.0,
    damageMult: 1.12,
    maxHealth: 165,
    startingArmor: 100,
    startingCash: 6000,
    starterWeapon: 'rifle',
  },
  yaw: {
    id: 'yaw',
    name: 'Yaw "Sandstorm" Fuseini',
    alias: 'Sandstorm',
    role: 'Savanna Syndicate',
    hometown: 'Tamale Central',
    bio: 'Northern highway outlaw riding south from Tamale Savanna to hit bullion convoys and Accra bank vaults.',
    perkSummary: '+25% Combat Damage · 180 Max Health',
    lifePathId: 'outlaw',
    shirtColor: 0xb45309,
    pantsColor: 0x292524,
    accentColor: 0xef4444,
    skinColor: 0x4e2d1a,
    hairColor: 0x18181b,
    hasSunglasses: false,
    headgear: 'kufi',
    headgearColor: 0xfef3c7,
    outfitStyle: 'tunic',
    hasChain: false,
    hasBackpack: true,
    hasBeard: true,
    buildScale: 1.06,
    speedMult: 1.06,
    damageMult: 1.25,
    maxHealth: 180,
    startingArmor: 65,
    startingCash: 5500,
    starterWeapon: 'shotgun',
  },
  esi: {
    id: 'esi',
    female: true,
    hairStyle: 'long',
    name: 'Esi "Star" Osei',
    alias: 'Star',
    role: 'Ghana Free Explorer',
    hometown: 'Black Star Sq · Accra',
    bio: 'Urban courier and street explorer who knows every chop bar, market alley, and highland lookout across all six cities.',
    perkSummary: 'All Cities Open · Balanced Street Runner',
    lifePathId: 'freeroam',
    shirtColor: 0x0d9488,
    pantsColor: 0x1e293b,
    accentColor: 0xf59e0b,
    skinColor: 0x7c4b2d,
    hairColor: 0x18181b,
    hasSunglasses: true,
    headgear: 'hood',
    headgearColor: 0x0f766e,
    outfitStyle: 'hoodie',
    hasChain: false,
    hasBackpack: true,
    hasBeard: false,
    buildScale: 0.95,
    speedMult: 1.12,
    damageMult: 1.08,
    maxHealth: 160,
    startingArmor: 60,
    startingCash: 5000,
    starterWeapon: 'pistol',
  },
  nana: {
    id: 'nana',
    name: 'Nana "Chief" Prempeh',
    alias: 'Chief',
    role: 'Ashanti Kingpin',
    hometown: 'Manhyia · Kumasi',
    bio: 'Heavy-hitting Manhyia powerbroker draped in ceremonial gold and Kente cloth, commanding deep syndicate reserves.',
    perkSummary: '200 Max Health · ₵12,000 Start · Heavy Tank',
    lifePathId: 'mogul',
    shirtColor: 0x7c2d12,
    pantsColor: 0x1c1917,
    accentColor: 0xfbbf24,
    skinColor: 0x56321d,
    hairColor: 0x111827,
    hasSunglasses: true,
    headgear: 'crown',
    headgearColor: 0xfacc15,
    outfitStyle: 'kente-robe',
    hasChain: true,
    hasBackpack: false,
    hasBeard: true,
    buildScale: 1.12,
    speedMult: 0.98,
    damageMult: 1.18,
    maxHealth: 200,
    startingArmor: 80,
    startingCash: 12000,
    starterWeapon: 'smg',
  },
  kofi: {
    id: 'kofi',
    name: 'Kofi "Volt" Tetteh',
    alias: 'Volt',
    role: 'Tema Drift King',
    hometown: 'Tema Industrial City',
    bio: 'Port mechanic and drift specialist who tunes supercars between Tema container cranes and the Aburi hairpin switchbacks.',
    perkSummary: '+18% Sprint Speed · Full Racing Helmet',
    lifePathId: 'racer',
    shirtColor: 0x0284c7,
    pantsColor: 0x0f172a,
    accentColor: 0x38bdf8,
    skinColor: 0x6b3e26,
    hairColor: 0x111827,
    hasSunglasses: false,
    headgear: 'helmet',
    headgearColor: 0x38bdf8,
    outfitStyle: 'racing-suit',
    hasChain: false,
    hasBackpack: false,
    hasBeard: false,
    buildScale: 1.0,
    speedMult: 1.18,
    damageMult: 1.04,
    maxHealth: 155,
    startingArmor: 70,
    startingCash: 7000,
    starterWeapon: 'smg',
  },
  ama: {
    id: 'ama',
    female: true,
    hairStyle: 'ponytail',
    name: 'Ama "Viper" Darko',
    alias: 'Viper',
    role: 'Takoradi Night Ops',
    hometown: 'Takoradi Market Circle',
    bio: 'Precision night specialist hired for high-risk vault extractions, armored car intercepts, and rooftop ambushes.',
    perkSummary: '+30% Precision Damage · Stealth Rifle Rig',
    lifePathId: 'outlaw',
    shirtColor: 0x312e81,
    pantsColor: 0x090d16,
    accentColor: 0xf43f5e,
    skinColor: 0x7a482b,
    hairColor: 0x111827,
    hasSunglasses: true,
    headgear: 'cap',
    headgearColor: 0xe11d48,
    outfitStyle: 'tactical',
    hasChain: false,
    hasBackpack: true,
    hasBeard: false,
    buildScale: 0.94,
    speedMult: 1.1,
    damageMult: 1.3,
    maxHealth: 155,
    startingArmor: 75,
    startingCash: 8500,
    starterWeapon: 'rifle',
  },
};

export const LIFE_PATHS: Record<LifePathId, LifePathConfig> = {
  racer: {
    id: 'racer',
    title: 'Accra Street Racer',
    subtitle: 'Osu to Adomi Bridge & Aburi',
    summary:
      'Tear through Osu Oxford Street, cross the Adomi Arch Bridge over the Volta River, and dominate the Kumasi midnight circuit.',
    startingCash: 4500,
    startingDistrict: 'Osu Oxford St · Accra',
    startingTime: 'golden',
    shirtColor: 0xe11d48,
    pantsColor: 0x111827,
    spawnX: 8.5,
    spawnZ: 6.5,
    spawnHeading: -0.4,
    starterVehicleId: 'hero-banshee',
    chapters: [
      {
        id: 'racer-1',
        title: 'Independence Launch',
        objective: 'Show up at Black Star Arch Plaza in Accra',
        targetX: 112,
        targetZ: 0,
        locationName: 'Black Star Arch · Accra',
        beatTitle: 'Showdown Under the Black Star',
        beatText:
          'Accra street crews are revving by Independence Square with cash on the hood. Take the high-heat pink-slip sprint or set a clean lap.',
        choices: [
          {
            id: 'wager',
            label: 'Run Pink-Slip Boulevard Sprint',
            detail: '+₵5,500 cash · +30 Street Rep · +1 Wanted Star',
            cashDelta: 5500,
            repDelta: 30,
            heatDelta: 24,
            outcomeBanner: 'BLACK STAR SPRINT WON +₵5,500',
          },
          {
            id: 'clean',
            label: 'Set Clean Time-Trial Record',
            detail: '+₵2,500 cash · +20 Street Rep · Zero Heat',
            cashDelta: 2500,
            repDelta: 20,
            heatDelta: 0,
            outcomeBanner: 'CLEAN LAP RECORD +₵2,500',
          },
        ],
      },
      {
        id: 'racer-2',
        title: 'Volta Bridge Run',
        objective: 'Blast east across the Adomi Arch Bridge to Aburi',
        targetX: 250,
        targetZ: -80,
        locationName: 'Adomi Arch Bridge · Volta',
        beatTitle: 'Midnight Crossing Over the Volta',
        beatText:
          'You made it onto the iconic Adomi Bridge above the Volta River while Aburi hill-climb racers wait on the eastern ridge.',
        choices: [
          {
            id: 'hillclimb',
            label: 'Take the Aburi Ridge Wager',
            detail: '+₵8,200 cash · +40 Street Rep · +2 Wanted Stars',
            cashDelta: 8200,
            repDelta: 40,
            heatDelta: 36,
            outcomeBanner: 'ABURI RIDGE CONQUERED +₵8,200',
          },
          {
            id: 'cruise',
            label: 'Sweep the Escarpment Clean',
            detail: '+₵4,200 cash · +25 Street Rep · Low Heat',
            cashDelta: 4200,
            repDelta: 25,
            heatDelta: 6,
            outcomeBanner: 'VOLTA RUN CLEARED +₵4,200',
          },
        ],
      },
      {
        id: 'racer-3',
        title: 'Kejetia Grand Finale',
        objective: 'Drive west on the Trans-Highway to Kejetia, Kumasi',
        targetX: -395,
        targetZ: 0,
        locationName: 'Kejetia · Kumasi',
        beatTitle: 'King of Ghana Streets',
        beatText:
          'Crowds line the avenues from Makola to Kejetia. Claim the solo crown or unite the Accra–Kumasi racing crews.',
        choices: [
          {
            id: 'crown',
            label: 'Claim the National Solo Crown',
            detail: '+₵16,000 cash · +55 Rep · Legend Status',
            cashDelta: 16000,
            repDelta: 55,
            heatDelta: 14,
            outcomeBanner: 'GHANA STREET RACING LEGEND!',
          },
          {
            id: 'syndicate',
            label: 'Unite Accra & Kumasi Crews',
            detail: '+₵10,500 cash · +65 Rep · Cool Heat',
            cashDelta: 10500,
            repDelta: 65,
            heatDelta: -30,
            outcomeBanner: 'BLACK STAR CREW UNITED!',
          },
        ],
      },
    ],
  },
  mogul: {
    id: 'mogul',
    title: 'Kumasi Trade Mogul',
    subtitle: 'Kejetia Markets, Tema & Gold Vaults',
    summary:
      'Build a nationwide commercial empire linking Kejetia Mega-Market, Makola stalls, Tema Container Yards, and Aburi Estates.',
    startingCash: 15000,
    startingDistrict: 'Adum · Kumasi',
    startingTime: 'noon',
    shirtColor: 0xd97706,
    pantsColor: 0x064e3b,
    spawnX: -332,
    spawnZ: 12,
    spawnHeading: 0,
    starterVehicleId: 'kumasi-cruiser',
    chapters: [
      {
        id: 'mogul-1',
        title: 'Kejetia Gold Exchange',
        objective: 'Visit Adum Gold Exchange Bank in Kumasi',
        targetX: -316,
        targetZ: -44,
        locationName: 'Adum Gold Exchange · Kumasi',
        beatTitle: 'Ashanti Gold & Trade Ledger',
        beatText:
          'Wholesale traders at Kejetia are bidding for regional transport routes. Fund a fleet of Trotros or lock in gold futures.',
        choices: [
          {
            id: 'fleet',
            label: 'Finance 40 Sprinter Trotros',
            detail: '+₵9,000 cash · +35 Empire Rep',
            cashDelta: 9000,
            repDelta: 35,
            heatDelta: 0,
            outcomeBanner: 'TROTRO FLEET DEPLOYED +₵9,000',
          },
          {
            id: 'gold',
            label: 'Corner Gold Exchange Futures',
            detail: '+₵14,500 cash · +25 Empire Rep · Heat',
            cashDelta: 14500,
            repDelta: 25,
            heatDelta: 16,
            outcomeBanner: 'GOLD FUTURES SETTLED +₵14,500',
          },
        ],
      },
      {
        id: 'mogul-2',
        title: 'Tema Container Empire',
        objective: 'Cross the Motorway to Tema Container Terminal',
        targetX: 410,
        targetZ: 290,
        locationName: 'Tema Industrial City',
        beatTitle: 'Eastern Logistics Chokepoint',
        beatText:
          'Tema handles goods bound for every market from Makola to Tamale. Sign an exclusive freight hub lease or acquire the berth.',
        choices: [
          {
            id: 'berth',
            label: 'Acquire Tema Container Yard',
            detail: '-₵6,000 invest · +60 Empire Rep · Prime Asset',
            cashDelta: -6000,
            repDelta: 60,
            heatDelta: 0,
            outcomeBanner: 'TEMA CONTAINER HUB ACQUIRED',
          },
          {
            id: 'contract',
            label: 'Sign Nationwide Supply Deal',
            detail: '+₵12,500 cash · +35 Empire Rep',
            cashDelta: 12500,
            repDelta: 35,
            heatDelta: 0,
            outcomeBanner: 'SUPPLY DEAL SIGNED +₵12,500',
          },
        ],
      },
      {
        id: 'mogul-3',
        title: 'Aburi Mountain Sanctuary',
        objective: 'Ascend to the Aburi Mountain Villa in the Highlands',
        targetX: 386,
        targetZ: -318,
        locationName: 'Aburi Highlands',
        beatTitle: 'Crown of the Akuapem Ridge',
        beatText:
          'Overlooking the Volta Valley from your Aburi estate, finalize your Gold Coast conglomerate merger.',
        choices: [
          {
            id: 'conglomerate',
            label: 'Launch Black Star Holdings',
            detail: '+₵28,000 dividend · +65 Rep',
            cashDelta: 28000,
            repDelta: 65,
            heatDelta: 0,
            outcomeBanner: 'BLACK STAR HOLDINGS LAUNCHED!',
          },
          {
            id: 'cashout',
            label: 'Execute Blockbuster Merger',
            detail: '+₵45,000 payout · +45 Rep',
            cashDelta: 45000,
            repDelta: 45,
            heatDelta: 0,
            outcomeBanner: 'EMPIRE MERGER +₵45,000!',
          },
        ],
      },
    ],
  },
  enforcer: {
    id: 'enforcer',
    title: 'Taskforce Enforcer',
    subtitle: 'Takoradi, Tema & Accra High-Stakes Raid',
    summary:
      'Patrol western rail yards in Takoradi, intercept smuggling convoys in Accra, and dismantle syndicates across Ghana.',
    startingCash: 6000,
    startingDistrict: 'Takoradi Metro',
    startingTime: 'night',
    shirtColor: 0x1e3a8a,
    pantsColor: 0x0f172a,
    spawnX: -328,
    spawnZ: 348,
    spawnHeading: 1.57,
    starterVehicleId: 'takoradi-police',
    chapters: [
      {
        id: 'enf-1',
        title: 'Takoradi Market Sweep',
        objective: 'Investigate Western Oil & Trust Plaza in Takoradi',
        targetX: -348,
        targetZ: 302,
        locationName: 'Takoradi Market Circle',
        beatTitle: 'Midnight Drop by the Rail Yard',
        beatText:
          'Armed smugglers are moving crates near Sekondi Rail Boulevard. Tag their plates quietly or breach immediately.',
        choices: [
          {
            id: 'intel',
            label: 'Trace Convoy Uplinks Quietly',
            detail: '+₵4,000 bureau bonus · +40 Badge Rep',
            cashDelta: 4000,
            repDelta: 40,
            heatDelta: 0,
            outcomeBanner: 'CONVOY INTEL LOGGED',
          },
          {
            id: 'breach',
            label: 'Breach & Seize Contraband',
            detail: '+₵8,500 seized · +20 Rep · Crossfire',
            cashDelta: 8500,
            repDelta: 20,
            heatDelta: 24,
            outcomeBanner: 'CONTRABAND SEIZED +₵8,500',
          },
        ],
      },
      {
        id: 'enf-2',
        title: 'Makola Syndicate Bust',
        objective: 'Respond to Makola Market Boulevard in Accra',
        targetX: -75,
        targetZ: 80,
        locationName: 'Makola Market · Accra',
        beatTitle: 'Standoff Near Circle & Makola',
        beatText:
          'Cartel couriers cornered near Makola are holding an encrypted ledger and off-book cash.',
        choices: [
          {
            id: 'evidence',
            label: 'Turn In Ledger to Headquarters',
            detail: '+₵6,000 commendation · +45 Badge Rep · Clear Heat',
            cashDelta: 6000,
            repDelta: 45,
            heatDelta: -30,
            outcomeBanner: 'SYNDICATE LEDGER SECURED',
          },
          {
            id: 'seize',
            label: 'Pocket Seized Syndicate Cash',
            detail: '+₵15,000 cash · +15 Rep · +2 Wanted Stars',
            cashDelta: 15000,
            repDelta: 15,
            heatDelta: 40,
            outcomeBanner: 'OFF-BOOK SEIZURE +₵15,000',
          },
        ],
      },
      {
        id: 'enf-3',
        title: 'Tema Depot Lockdown',
        objective: 'Corner the Ring at Tema Heavy Armory',
        targetX: 382,
        targetZ: 214,
        locationName: 'Tema Industrial City',
        beatTitle: 'Final Showdown at Container Row',
        beatText:
          'The ringleaders are boxed in behind the Tema shipping stacks. Bring them in clean or take over their operation.',
        choices: [
          {
            id: 'arrest',
            label: 'Execute Clean Takedown',
            detail: '+₵14,000 reward · +60 Badge Rep · National Hero',
            cashDelta: 14000,
            repDelta: 60,
            heatDelta: -60,
            outcomeBanner: 'CASE CLOSED — NATIONAL HERO!',
          },
          {
            id: 'rogue',
            label: 'Go Rogue & Claim the Depot',
            detail: '+₵35,000 vault · +40 Shadow Rep · +3 Stars',
            cashDelta: 35000,
            repDelta: 40,
            heatDelta: 65,
            outcomeBanner: 'TEMA SYNDICATE TAKEN OVER!',
          },
        ],
      },
    ],
  },
  outlaw: {
    id: 'outlaw',
    title: 'Savanna Outlaw',
    subtitle: 'Tamale Plains to Accra Bank Heists',
    summary:
      'Ride south from Tamale Savanna, hijack armored convoys, hit the Kumasi Gold Exchange, and pull off the Accra Central Bank job.',
    startingCash: 5500,
    startingDistrict: 'Tamale Central',
    startingTime: 'dawn',
    shirtColor: 0xb45309,
    pantsColor: 0x292524,
    spawnX: 12,
    spawnZ: -428,
    spawnHeading: Math.PI,
    starterVehicleId: 'tamale-cruiser',
    chapters: [
      {
        id: 'outlaw-1',
        title: 'Tamale Savanna Score',
        objective: 'Meet the crew by Tamale Central Mosque Plaza',
        targetX: -55,
        targetZ: -440,
        locationName: 'Tamale Central',
        beatTitle: 'Northern Highway Ambush',
        beatText:
          'Your crew spotted a bullion van heading down Independence Highway toward Kumasi. Strike loud or hijack quietly.',
        choices: [
          {
            id: 'ambush',
            label: 'Intercept Bullion Van Loud',
            detail: '+₵9,500 cash · +35 Outlaw Rep · +2 Stars',
            cashDelta: 9500,
            repDelta: 35,
            heatDelta: 35,
            outcomeBanner: 'BULLION HIT +₵9,500',
          },
          {
            id: 'siphon',
            label: 'Siphon Depot Crates Quietly',
            detail: '+₵4,800 cash · +25 Outlaw Rep · Low Heat',
            cashDelta: 4800,
            repDelta: 25,
            heatDelta: 10,
            outcomeBanner: 'DEPOT CRATES LIFTED +₵4,800',
          },
        ],
      },
      {
        id: 'outlaw-2',
        title: 'Accra Bank Job',
        objective: 'Reach Accra Commercial Bank on Osu Oxford St',
        targetX: -18,
        targetZ: 120,
        locationName: 'Osu Oxford St · Accra',
        beatTitle: 'The Big Osu Vault Job',
        beatText:
          'You are outside Accra Commercial Bank! Crack the main vault or slip inside and enter the building to clear it yourself.',
        choices: [
          {
            id: 'vault',
            label: 'Crack Main Vault & Escape',
            detail: '+₵22,000 cash · +50 Outlaw Rep · +3 Wanted Stars',
            cashDelta: 22000,
            repDelta: 50,
            heatDelta: 55,
            outcomeBanner: 'OSU BANK VAULT CLEARED +₵22,000!',
          },
          {
            id: 'clean-cut',
            label: 'Take Negotiated Insider Cut',
            detail: '+₵11,000 cash · +35 Rep · +1 Star',
            cashDelta: 11000,
            repDelta: 35,
            heatDelta: 20,
            outcomeBanner: 'INSIDER CUT SECURED +₵11,000',
          },
        ],
      },
    ],
  },
  freeroam: {
    id: 'freeroam',
    title: 'Open World Free Roam',
    subtitle: 'All 56 Cities, Churches, Homes & Highways Open',
    summary:
      'Explore 56+ cities across the 100x expanded world — enter churches, banks, and restaurants, cruise regional highways, or run endless ops.',
    startingCash: 5000,
    startingDistrict: 'Osu Oxford St · Accra',
    startingTime: 'golden',
    shirtColor: 0x0d9488,
    pantsColor: 0x1e293b,
    spawnX: 8.5,
    spawnZ: 6.5,
    spawnHeading: -0.4,
    starterVehicleId: 'hero-cheetah',
    chapters: [],
  },
};

export function computeWaypointNav(
  playerX: number,
  playerZ: number,
  playerHeading: number,
  targetX: number,
  targetZ: number,
): { distanceMeters: number; bearingDeg: number } {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const distanceMeters = Math.round(Math.hypot(dx, dz));
  const worldAngle = Math.atan2(dx, dz);
  let rel = worldAngle - playerHeading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const bearingDeg = Math.round((rel * 180) / Math.PI);
  return { distanceMeters, bearingDeg };
}

export function applyStoryChoiceOutcome(
  current: { cash: number; reputation: number; wantedHeat: number },
  option: StoryChoiceOption,
): { cash: number; reputation: number; wantedHeat: number } {
  return {
    cash: Math.max(0, current.cash + option.cashDelta),
    reputation: Math.max(0, current.reputation + option.repDelta),
    wantedHeat: Math.max(0, Math.min(100, current.wantedHeat + option.heatDelta)),
  };
}

// Life paths are authored in the compact core layout; move their spawns and chapter targets
// to where Kumasi, Tamale and Takoradi now sit on the true-scale map.
for (const cfg of Object.values(LIFE_PATHS)) {
  const s = relocateCorePoint(cfg.spawnX, cfg.spawnZ);
  cfg.spawnX = s.x;
  cfg.spawnZ = s.z;
  for (const ch of cfg.chapters) {
    const t = relocateCorePoint(ch.targetX, ch.targetZ);
    ch.targetX = t.x;
    ch.targetZ = t.z;
  }
}

export const TOTAL_POLICE_CAMPAIGN_LEVELS = 250;

const POLICE_RANKS: Array<{ minLevel: number; title: string }> = [
  { minLevel: 1, title: 'Patrol Cadet' },
  { minLevel: 5, title: 'Street Officer' },
  { minLevel: 12, title: 'Highway Corporal' },
  { minLevel: 25, title: 'Taskforce Sergeant' },
  { minLevel: 45, title: 'Tactical Detective' },
  { minLevel: 75, title: 'SWAT Inspector' },
  { minLevel: 110, title: 'Syndicate Hunter' },
  { minLevel: 160, title: 'Chief Superintendent' },
  { minLevel: 210, title: 'Ghana Police Commissioner' },
];

export function getPoliceRank(level: number): string {
  let rank = POLICE_RANKS[0].title;
  for (const r of POLICE_RANKS) {
    if (level >= r.minLevel) rank = r.title;
  }
  return rank;
}

const AUTHORED_CRIME_HOTSPOTS: Array<{
  cityId: string;
  locationName: string;
  x: number;
  z: number;
  preferredTypes: Array<'highway-chase' | 'crime-lord' | 'gang-bust' | 'heist-stop' | 'street-brawl'>;
}> = [
  { cityId: 'accra', locationName: 'Independence Square · Accra', x: 96, z: 0, preferredTypes: ['highway-chase', 'gang-bust'] },
  { cityId: 'accra', locationName: 'Makola Market · Accra', x: -75, z: 76, preferredTypes: ['gang-bust', 'street-brawl'] },
  { cityId: 'accra', locationName: 'Osu Oxford Bank Strip · Accra', x: -10, z: 118, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'accra', locationName: 'Circle Central Interchange · Accra', x: -148, z: 6, preferredTypes: ['highway-chase', 'crime-lord'] },
  { cityId: 'kumasi', locationName: 'Adum Gold Exchange · Kumasi', x: -318, z: -42, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'kumasi', locationName: 'Kejetia Mega-Market · Kumasi', x: -406, z: 4, preferredTypes: ['gang-bust', 'street-brawl'] },
  { cityId: 'kumasi', locationName: 'Manhyia Boulevard · Kumasi', x: -460, z: -85, preferredTypes: ['crime-lord', 'highway-chase'] },
  { cityId: 'aburi', locationName: 'Adomi Arch Bridge · Volta', x: 245, z: -80, preferredTypes: ['highway-chase', 'heist-stop'] },
  { cityId: 'aburi', locationName: 'Aburi Ridge Lookout · Highlands', x: 382, z: -245, preferredTypes: ['crime-lord', 'gang-bust'] },
  { cityId: 'tema', locationName: 'Tema Container Terminal', x: 374, z: 228, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'tema', locationName: 'Tema Motorway Junction', x: 356, z: 162, preferredTypes: ['highway-chase', 'gang-bust'] },
  { cityId: 'takoradi', locationName: 'Takoradi Market Circle', x: -332, z: 350, preferredTypes: ['gang-bust', 'street-brawl'] },
  { cityId: 'takoradi', locationName: 'Western Rail & Oil Yard · Takoradi', x: -418, z: 356, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'tamale', locationName: 'Tamale Central Plaza', x: 0, z: -425, preferredTypes: ['gang-bust', 'crime-lord'] },
  { cityId: 'tamale', locationName: 'Tamale Northern Highway', x: 0, z: -345, preferredTypes: ['highway-chase', 'street-brawl'] },
  // Regional Hotspots across expanded 50+ cities
  { cityId: 'kasoa', locationName: 'Kasoa Highway Plaza', x: -1200, z: 1000, preferredTypes: ['highway-chase', 'gang-bust'] },
  { cityId: 'cape-coast', locationName: 'Cape Coast Marine Ave', x: -3400, z: 3200, preferredTypes: ['crime-lord', 'heist-stop'] },
  { cityId: 'elmina', locationName: 'Elmina Harbour Square', x: -4500, z: 3200, preferredTypes: ['gang-bust', 'street-brawl'] },
  { cityId: 'east-legon', locationName: 'East Legon Estates', x: 1200, z: 1000, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'koforidua', locationName: 'Koforidua Central Plaza', x: -1200, z: -1000, preferredTypes: ['gang-bust', 'street-brawl'] },
  { cityId: 'ho', locationName: 'Ho Highland Blvd', x: 3400, z: -1000, preferredTypes: ['crime-lord', 'highway-chase'] },
  { cityId: 'sogakope', locationName: 'Sogakope Crossing', x: 3400, z: 1000, preferredTypes: ['highway-chase', 'heist-stop'] },
  { cityId: 'sunyani', locationName: 'Sunyani Civic Square', x: -4500, z: -1000, preferredTypes: ['gang-bust', 'crime-lord'] },
  { cityId: 'obuasi', locationName: 'Obuasi Gold District', x: -3400, z: 1000, preferredTypes: ['heist-stop', 'crime-lord'] },
  { cityId: 'techiman', locationName: 'Techiman Mega Crossroads', x: -3400, z: -2000, preferredTypes: ['highway-chase', 'street-brawl'] },
  { cityId: 'wa', locationName: 'Wa Upper West Plaza', x: -5600, z: -4400, preferredTypes: ['crime-lord', 'gang-bust'] },
  { cityId: 'bolgatanga', locationName: 'Bolgatanga Red Plaza', x: 1200, z: -4400, preferredTypes: ['gang-bust', 'heist-stop'] },
  { cityId: 'yendi', locationName: 'Yendi Royal Square', x: 3400, z: -3200, preferredTypes: ['street-brawl', 'crime-lord'] },
  { cityId: 'aflao', locationName: 'Aflao Border Terminal', x: 5600, z: 1000, preferredTypes: ['heist-stop', 'highway-chase'] },
  { cityId: 'tarkwa', locationName: 'Tarkwa Mining Depot', x: -4500, z: 2000, preferredTypes: ['heist-stop', 'gang-bust'] },
];

// Hand-built districts follow relocateCorePoint; regional towns sit at their real position.
const PLACED_TOWNS = new Map(PLACED_GEO_CITIES.map((c) => [c.id, c]));
const CRIME_HOTSPOTS = AUTHORED_CRIME_HOTSPOTS.map((h) => {
  const town = PLACED_TOWNS.get(h.cityId);
  return town ? { ...h, x: town.x, z: town.z } : { ...h, ...relocateCorePoint(h.x, h.z) };
});

const CRIME_LORD_NAMES = [
  'Don Kofi Mensah',
  'Chief Kwabena Sarpong',
  'Baron Yaw Agyemang',
  'Alhaji Haruna Red',
  'Lady Viper Efua',
  'General Tetteh Razor',
  'Syndicate Boss Ofori',
  'Kingpin Nana Adu',
  'Warlord Malik Fuseini',
  'Commander Baah Darko',
];

export function getPoliceMission(
  level: number,
  lifePathId: LifePathId = 'enforcer',
): import('./types').PoliceMissionSpec {
  const lvl = Math.max(1, Math.floor(level));
  // First 3 levels stay close to Accra for immediate action; then rotate seamlessly across all cities!
  const hotspotIdx =
    lvl <= 3
      ? (lvl - 1) % 4
      : (lvl * 5 + (lifePathId === 'mogul' ? 4 : lifePathId === 'outlaw' ? 13 : 0)) % CRIME_HOTSPOTS.length;
  const spot = CRIME_HOTSPOTS[hotspotIdx];

  const isBoss = lvl % 5 === 0 || lvl >= 100 && lvl % 3 === 0;
  const type: import('./types').PoliceMissionType = isBoss
    ? 'crime-lord'
    : lvl === 1
      ? 'highway-chase'
      : lvl % 12 === 2
        ? 'courier-run'
        : lvl % 12 === 6
          ? 'checkpoint-race'
          : lvl % 12 === 9
            ? 'community-rescue'
            : spot.preferredTypes[lvl % spot.preferredTypes.length];

  const bossName = isBoss ? CRIME_LORD_NAMES[(Math.floor(lvl / 5) + lvl) % CRIME_LORD_NAMES.length] : undefined;
  const enemyCount = Math.min(10, 2 + Math.floor((lvl + 2) / 4) + (isBoss ? 1 : 0));
  const hasGetawayVehicle = type === 'highway-chase' || type === 'heist-stop';

  const title =
    type === 'crime-lord'
      ? `Lvl ${lvl}: Takedown ${bossName}`
      : type === 'highway-chase'
        ? `Lvl ${lvl}: Road Criminals Intercept`
        : type === 'courier-run'
          ? `Lvl ${lvl}: Community Supply Run`
          : type === 'checkpoint-race'
            ? `Lvl ${lvl}: City Checkpoint Rally`
            : type === 'community-rescue'
              ? `Lvl ${lvl}: Roadside Rescue`
        : type === 'heist-stop'
          ? `Lvl ${lvl}: Stop Armed Heist Crew`
          : type === 'street-brawl'
            ? `Lvl ${lvl}: Contraband Smuggler Bust`
            : `Lvl ${lvl}: Syndicate Squad Raid`;

  const objective =
    type === 'crime-lord'
      ? `Neutralize Crime Lord ${bossName} & ${enemyCount - 1} guards at ${spot.locationName}`
      : type === 'highway-chase'
        ? `Stop & eliminate ${enemyCount} road criminals near ${spot.locationName}`
        : type === 'courier-run'
          ? `Deliver essential supplies to the community at ${spot.locationName}`
          : type === 'checkpoint-race'
            ? `Drive through every rally checkpoint around ${spot.locationName}`
            : type === 'community-rescue'
              ? `Reach the stranded residents at ${spot.locationName}`
        : type === 'heist-stop'
          ? `Eliminate ${enemyCount} armed heist robbers at ${spot.locationName}`
          : type === 'street-brawl'
            ? `Fight & clear ${enemyCount} smugglers at ${spot.locationName}`
            : `Raid & clear ${enemyCount} syndicate gunmen at ${spot.locationName}`;

  const isNonCombatMission =
    type === 'courier-run' || type === 'checkpoint-race' || type === 'community-rescue';
  const checkpoints =
    type === 'checkpoint-race'
      ? [
          { x: spot.x, z: spot.z, label: 'Start Gate' },
          { x: spot.x + 22, z: spot.z + 24, label: 'Checkpoint 2' },
          { x: spot.x - 18, z: spot.z + 42, label: 'Checkpoint 3' },
          { x: spot.x - 26, z: spot.z + 8, label: 'Finish Line' },
        ]
      : [{ x: spot.x, z: spot.z, label: type === 'community-rescue' ? 'Rescue Site' : 'Delivery Point' }];

  const finalEnemyCount = isNonCombatMission ? 0 : enemyCount;
  const rewardCash = 2600 + Math.min(45000, lvl * 380) + (isBoss ? 4000 : 0);
  const rewardRep = 30 + Math.min(180, lvl * 2) + (isBoss ? 45 : 0);

  return {
    level: lvl,
    type,
    title,
    objective,
    cityId: spot.cityId,
    locationName: spot.locationName,
    targetX: spot.x,
    targetZ: spot.z,
    enemyCount: finalEnemyCount,
    hasBoss: isBoss,
    bossName,
    hasGetawayVehicle: !isNonCombatMission && hasGetawayVehicle,
    checkpoints,
    rewardCash,
    rewardRep,
    rankTitle: getPoliceRank(lvl),
  };
}

export function getPoliceDispatchBeat(
  clearedLevel: number,
  mission: import('./types').PoliceMissionSpec,
): import('./types').StoryChapter {
  const bonusEvidence = Math.round(mission.rewardCash * 0.5);
  const dirtyCash = Math.round(mission.rewardCash * 1.4);
  return {
    id: `dispatch-${clearedLevel}`,
    title: `Operation #${clearedLevel} Debrief`,
    objective: mission.objective,
    targetX: mission.targetX,
    targetZ: mission.targetZ,
    locationName: mission.locationName,
    beatTitle: `${mission.bossName ?? 'Syndicate'} Neutralized — HQ Report`,
    beatText: `Suspects down at ${mission.locationName} and crates of illicit cash were recovered at the scene. Turn the evidence in to Ghana Police HQ or pocket the syndicate cut yourself (Police will hunt you if spotted).`,
    choices: [
      {
        id: 'honest-badge',
        label: 'Impound Cash for Police HQ',
        detail: `+₵${bonusEvidence.toLocaleString()} commendation · +60 Police Rep · Clear Heat`,
        cashDelta: bonusEvidence,
        repDelta: 60,
        heatDelta: -45,
        outcomeBanner: `COMMENDATION AWARDED +₵${bonusEvidence.toLocaleString()}`,
      },
      {
        id: 'corrupt-cut',
        label: 'Keep Syndicate Cash Off-Book',
        detail: `+₵${dirtyCash.toLocaleString()} cash · +25 Shadow Rep · +2 Wanted Stars`,
        cashDelta: dirtyCash,
        repDelta: 25,
        heatDelta: 38,
        outcomeBanner: `SYNDICATE CUT POCKETED +₵${dirtyCash.toLocaleString()}!`,
      },
    ],
  };
}


import type { LifePathConfig, LifePathId, StoryChoiceOption } from './types';

export const LIFE_PATHS: Record<LifePathId, LifePathConfig> = {
  racer: {
    id: 'racer',
    title: 'Apex Street Racer',
    subtitle: 'Paloma Strip to Redrock Canyon',
    summary:
      'Race tuned coupes from Golden Sands ramps across Emerald Bay and out through the Redrock Canyon switchbacks.',
    startingCash: 3500,
    startingDistrict: 'Paloma Boulevard',
    startingTime: 'golden',
    shirtColor: 0xf43f5e,
    pantsColor: 0x1e293b,
    spawnX: 8.5,
    spawnZ: 6.2,
    spawnHeading: -0.45,
    starterVehicleId: 'hero-banshee',
    chapters: [
      {
        id: 'racer-1',
        title: 'Coastal Launch',
        objective: 'Drive to the Golden Sands Stunt Ramp',
        targetX: 38,
        targetZ: -64,
        locationName: 'Golden Sands Ramp',
        beatTitle: 'Dusk Challenge on the Shore',
        beatText:
          'A street crew has gathered by the north beach ramp with cash on the hood. Do you put your Solara GT up for a high-stakes stunt wager or run a clean time trial?',
        choices: [
          {
            id: 'wager',
            label: 'Run Pink-Slip Stunt Wager',
            detail: '+$4,500 cash · +30 Street Rep · +1 Wanted Star',
            cashDelta: 4500,
            repDelta: 30,
            heatDelta: 24,
            outcomeBanner: 'CREW WAGER WON +$4,500',
          },
          {
            id: 'clean-run',
            label: 'Set a Clean Track Record',
            detail: '+$2,000 cash · +20 Street Rep · No Police Heat',
            cashDelta: 2000,
            repDelta: 20,
            heatDelta: 0,
            outcomeBanner: 'CLEAN RECORD SET +$2,000',
          },
        ],
      },
      {
        id: 'racer-2',
        title: 'Redrock Canyon Run',
        objective: 'Tear west on Canyon Highway to Redrock Outpost',
        targetX: -272,
        targetZ: -120,
        locationName: 'Redrock Mesa Outpost',
        beatTitle: 'Dust & Red Sandstone',
        beatText:
          'Out in Redrock Canyon, desert runners challenge you to a high-speed loop past the sandstone mesas while SCPD choppers sweep the ridge.',
        choices: [
          {
            id: 'canyon-rush',
            label: 'Take the Canyon Rush Contract',
            detail: '+$7,200 cash · +40 Street Rep · +2 Wanted Stars',
            cashDelta: 7200,
            repDelta: 40,
            heatDelta: 36,
            outcomeBanner: 'CANYON RUN CLEARED +$7,200',
          },
          {
            id: 'outdrive',
            label: 'Sweep the Mesa Circuit Clean',
            detail: '+$3,800 cash · +25 Street Rep · +8 Heat',
            cashDelta: 3800,
            repDelta: 25,
            heatDelta: 8,
            outcomeBanner: 'MESA CIRCUIT WON +$3,800',
          },
        ],
      },
      {
        id: 'racer-3',
        title: 'Highland Crown',
        objective: 'Climb north to Pinecrest Alpine Summit',
        targetX: -68,
        targetZ: -260,
        locationName: 'Pinecrest Highlands',
        beatTitle: 'King of the Coast & Mountains',
        beatText:
          'Top drivers from every district are idling under the tall pines of Pinecrest Village. Seal your legacy across Solara Coast.',
        choices: [
          {
            id: 'crown',
            label: 'Claim the Solo Crown',
            detail: '+$14,000 cash · +55 Street Rep · Legend Status',
            cashDelta: 14000,
            repDelta: 55,
            heatDelta: 15,
            outcomeBanner: 'SOLARA COAST STREET LEGEND!',
          },
          {
            id: 'crew',
            label: 'Form the Apex Syndicate',
            detail: '+$9,000 cash · +65 Street Rep · Cool Heat',
            cashDelta: 9000,
            repDelta: 65,
            heatDelta: -30,
            outcomeBanner: 'APEX SYNDICATE FOUNDED!',
          },
        ],
      },
    ],
  },
  mogul: {
    id: 'mogul',
    title: 'Harbor Mogul',
    subtitle: 'Yachts, Docks & Alpine Estates',
    summary:
      'Build a coastal empire stretching from Solara Marina and Port Aurelia shipping lanes to Emerald Bay Island.',
    startingCash: 12000,
    startingDistrict: 'Solara Marina',
    startingTime: 'noon',
    shirtColor: 0xf8fafc,
    pantsColor: 0x0f766e,
    spawnX: 49,
    spawnZ: 38,
    spawnHeading: 1.57,
    starterVehicleId: 'marina-cheetah',
    chapters: [
      {
        id: 'mogul-1',
        title: 'Marina Acquisition',
        objective: 'Head out to the Solara Marina Yacht Slip',
        targetX: 98,
        targetZ: 42,
        locationName: 'Solara Marina Pier',
        beatTitle: 'Harbor Master Negotiations',
        beatText:
          'The marina superyacht berth is open at midday. Book an immediate VIP charter or lock down the permanent pier lease.',
        choices: [
          {
            id: 'charter',
            label: 'Host Sunset VIP Charter',
            detail: '+$7,500 cash · +25 Empire Rep · Immediate Profit',
            cashDelta: 7500,
            repDelta: 25,
            heatDelta: 0,
            outcomeBanner: 'VIP CHARTER BOOKED +$7,500',
          },
          {
            id: 'lease',
            label: 'Acquire Exclusive Pier Lease',
            detail: '-$3,000 invest · +45 Empire Rep · Prime Asset',
            cashDelta: -3000,
            repDelta: 45,
            heatDelta: 0,
            outcomeBanner: 'MARINA PIER LEASE SECURED',
          },
        ],
      },
      {
        id: 'mogul-2',
        title: 'Port Aurelia Freight',
        objective: 'Inspect the Container Yard in Port Aurelia',
        targetX: -88,
        targetZ: 245,
        locationName: 'Port Aurelia Shipyard',
        beatTitle: 'Container Terminal Deal',
        beatText:
          'Port Aurelia controls every offshore shipment along the coast. Take over the shipping lanes or sign a coastal logistics alliance.',
        choices: [
          {
            id: 'buyout',
            label: 'Acquire Port Terminal Berth',
            detail: '-$5,000 buyout · +55 Empire Rep · Port Equity',
            cashDelta: -5000,
            repDelta: 55,
            heatDelta: 0,
            outcomeBanner: 'PORT TERMINAL ACQUIRED',
          },
          {
            id: 'partner',
            label: 'Sign Coastal Freight Contract',
            detail: '+$10,500 bonus · +30 Empire Rep',
            cashDelta: 10500,
            repDelta: 30,
            heatDelta: 0,
            outcomeBanner: 'FREIGHT DEAL SIGNED +$10,500',
          },
        ],
      },
      {
        id: 'mogul-3',
        title: 'Emerald Island Estate',
        objective: 'Cross Emerald Causeway to the Island Mansion',
        targetX: 162,
        targetZ: 0,
        locationName: 'Emerald Bay Island',
        beatTitle: 'Flagship Coastal Holdings',
        beatText:
          'With the marina and port secured, the crown jewel villa on Emerald Bay Island awaits your signature.',
        choices: [
          {
            id: 'launch',
            label: 'Launch Solara Hospitality Group',
            detail: '+$26,000 dividend · +60 Empire Rep',
            cashDelta: 26000,
            repDelta: 60,
            heatDelta: 0,
            outcomeBanner: 'SOLARA HOSPITALITY EMPIRE!',
          },
          {
            id: 'ipo',
            label: 'Cash Out Portfolio & Expand',
            detail: '+$42,000 payout · +40 Empire Rep',
            cashDelta: 42000,
            repDelta: 40,
            heatDelta: 0,
            outcomeBanner: 'PORTFOLIO CASHED OUT +$42,000!',
          },
        ],
      },
    ],
  },
  enforcer: {
    id: 'enforcer',
    title: 'Coastal Enforcer',
    subtitle: 'Night Patrol Across Every Frontier',
    summary:
      'Command an SCPD Interceptor from Downtown Solara to Port Aurelia docks and Redrock Canyon smuggling rings.',
    startingCash: 4500,
    startingDistrict: 'Miramar Mile',
    startingTime: 'night',
    shirtColor: 0x1e293b,
    pantsColor: 0x0f172a,
    spawnX: -58,
    spawnZ: -14,
    spawnHeading: 0,
    starterVehicleId: 'hero-police',
    chapters: [
      {
        id: 'enf-1',
        title: 'Metro Alley Drop',
        objective: 'Respond to Metro Neon Strip in Solara Downtown',
        targetX: -138,
        targetZ: 90,
        locationName: 'Metro Parkway',
        beatTitle: 'Midnight Signal at Metro Plaza',
        beatText:
          'Armored coupes just exchanged crates beneath the downtown towers. Trace the cartel uplinks quietly or move in with sirens blazing.',
        choices: [
          {
            id: 'wiretap',
            label: 'Log Plates & Trace the Syndicate',
            detail: '+$3,000 bureau bonus · +35 Badge Rep · Stealthy',
            cashDelta: 3000,
            repDelta: 35,
            heatDelta: 0,
            outcomeBanner: 'SYNDICATE INTEL LOGGED',
          },
          {
            id: 'bust',
            label: 'Move In & Seize Contraband',
            detail: '+$6,800 seized funds · +20 Rep · Crossfire Alert',
            cashDelta: 6800,
            repDelta: 20,
            heatDelta: 24,
            outcomeBanner: 'CONTRABAND SEIZED +$6,800',
          },
        ],
      },
      {
        id: 'enf-2',
        title: 'Lighthouse Convoy',
        objective: 'Intercept Smugglers near Point Aurelia Lighthouse',
        targetX: 108,
        targetZ: 248,
        locationName: 'Point Aurelia',
        beatTitle: 'Beacon on the Southern Rocks',
        beatText:
          'A fast skiff offloaded crates below Point Aurelia Lighthouse. Inside is an encrypted ledger plus unmarked cash.',
        choices: [
          {
            id: 'evidence',
            label: 'Secure Ledger as Federal Evidence',
            detail: '+$4,000 commendation · +45 Badge Rep',
            cashDelta: 4000,
            repDelta: 45,
            heatDelta: -20,
            outcomeBanner: 'LEDGER SECURED FOR BUREAU',
          },
          {
            id: 'pocket',
            label: 'Confiscate Cash Off-Book',
            detail: '+$12,000 cash · +15 Rep · +2 Wanted Stars',
            cashDelta: 12000,
            repDelta: 15,
            heatDelta: 42,
            outcomeBanner: 'OFF-BOOK SEIZURE +$12,000',
          },
        ],
      },
      {
        id: 'enf-3',
        title: 'Emerald Island Raid',
        objective: 'Corner the Ring at Emerald Bay Mansion',
        targetX: 162,
        targetZ: 0,
        locationName: 'Emerald Bay Island',
        beatTitle: 'Final Showdown Over the Bay',
        beatText:
          'You have the syndicate cornered by the infinity pool overlooking Solara Bay. Make the call that defines your career.',
        choices: [
          {
            id: 'clean-arrest',
            label: 'Bring the Syndicate In Clean',
            detail: '+$11,000 reward · +60 Badge Rep · Coast Hero',
            cashDelta: 11000,
            repDelta: 60,
            heatDelta: -50,
            outcomeBanner: 'CASE CLOSED — COAST HERO!',
          },
          {
            id: 'takeover',
            label: 'Turn Rogue & Seize the Island',
            detail: '+$30,000 vault · +40 Shadow Rep · +3 Wanted Stars',
            cashDelta: 30000,
            repDelta: 40,
            heatDelta: 65,
            outcomeBanner: 'ISLAND SYNDICATE TAKEN OVER!',
          },
        ],
      },
    ],
  },
  freeroam: {
    id: 'freeroam',
    title: 'Free Roam',
    subtitle: 'Explore All Cities & Landscapes',
    summary:
      'Roam freely across Solara Downtown, Redrock Canyon mesas, Pinecrest Alpine Highlands, Port Aurelia docks, and Emerald Bay.',
    startingCash: 4000,
    startingDistrict: 'Paloma Boulevard',
    startingTime: 'golden',
    shirtColor: 0xf43f5e,
    pantsColor: 0x1e293b,
    spawnX: 7.5,
    spawnZ: 6.2,
    spawnHeading: -0.45,
    starterVehicleId: 'hero-banshee',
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

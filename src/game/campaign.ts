// "Black Star Odyssey" — the story campaign.
//
// Each mission is a short chain of steps: drive somewhere, steal a marked vehicle, race the
// clock, chase a getaway car, shake off the police, fly a plane across the ocean, ride a rocket
// to the ISS or the Moon... Fights are part of it, not all of it.

import { relocateCorePoint } from './earthGeo';
import { MOON_CITIES, WORLD_CITIES } from './worldLogic';
import type { VehicleKind, WorldRealm } from './types';

/** What the player must be riding for a step to count. 'marked' = the vehicle stolen earlier in this mission. */
export type StepVehicle = 'any' | 'foot' | 'car' | 'bike' | 'boat' | 'aircraft' | 'rocket' | 'rover' | 'marked';

interface StepBase {
  label: string;
  /** Radio / phone line that plays when the step starts. */
  say?: [speaker: string, line: string];
  realm?: WorldRealm;
  /** Seconds to finish this step, or the mission fails and restarts. */
  timeLimit?: number;
}

export type MissionStep =
  | (StepBase & { kind: 'goto'; x: number; z: number; radius?: number; vehicle?: StepVehicle; landed?: boolean })
  | (StepBase & { kind: 'steal'; x: number; z: number; vehicle: VehicleKind; color?: number; wanted?: number })
  | (StepBase & { kind: 'eliminate'; x: number; z: number; count: number; boss?: string })
  | (StepBase & { kind: 'chase'; x: number; z: number; vehicle: VehicleKind })
  | (StepBase & { kind: 'lose-wanted'; stars: number })
  | (StepBase & { kind: 'space'; realm: WorldRealm });

export interface CampaignMission {
  id: string;
  act: number;
  actTitle: string;
  title: string;
  cityId: string;
  locationName: string;
  brief: string;
  steps: MissionStep[];
  rewardCash: number;
  rewardRep: number;
}

// ---------------------------------------------------------------- places
const city = (id: string) => {
  const c = WORLD_CITIES.find((w) => w.id === id);
  if (!c) throw new Error(`campaign: unknown city ${id}`);
  return c;
};
const at = (id: string, dx = 0, dz = 0) => {
  const c = city(id);
  return { x: c.x + dx, z: c.z + dz };
};
/** In front of a city's landmark (Eiffel Tower, Big Ben, ...). */
const landmark = (id: string) => at(id, 49, 12);
/** Hand-built Accra district points, written in authoring coordinates. */
const core = (x: number, z: number) => relocateCorePoint(x, z);
const moon = (id: string, dx = 0, dz = 0) => {
  const c = MOON_CITIES.find((m) => m.id === id)!;
  return { x: c.x + dx, z: c.z + dz };
};

const ACCRA_MAKOLA = core(-75, 76);
const ACCRA_OSU = core(-10, 118);
const ACCRA_BLACKSTAR = core(112, 0);
const ACCRA_CIRCLE = core(-148, 6);
const KOTOKA_RUNWAY = core(480, -28);
const KOTOKA_APRON = core(462, 30);
const VOLTA_MARINA = core(228, -27);
const SPACEPORT = core(575, -245);
const ACCRA_SEA = { x: 8, z: 1960 };
const LAGOS_SEA = { x: 7154, z: -1248 };

const K = 'Kojo · Mechanic';
const E = 'Auntie Esi · Makola';
const D = 'Dr. Ama Owusu · Ghana Space Agency';
const V = 'Viktor Crane · Meridian Syndicate';
const P = 'Captain Adjei · Police';

// ---------------------------------------------------------------- the story
export const CAMPAIGN: CampaignMission[] = [
  // ======================= ACT I — ACCRA HUSTLE
  {
    id: 'm1', act: 1, actTitle: 'Accra Hustle', title: 'Wheels of Accra', cityId: 'accra',
    locationName: 'Makola Market · Accra',
    brief: 'Kojo needs a driver. Grab the taxi outside Makola Market and get his passenger to Osu before her flight.',
    steps: [
      { kind: 'goto', ...ACCRA_MAKOLA, label: 'Walk to Makola Market', vehicle: 'any', say: [K, 'Charley, you still drive? I have a fare and no driver. Come to Makola, quick-quick.'] },
      { kind: 'steal', x: ACCRA_MAKOLA.x + 10, z: ACCRA_MAKOLA.z + 6, vehicle: 'taxi', label: 'Get in the marked taxi' },
      { kind: 'goto', ...ACCRA_OSU, label: 'Drive the passenger to Osu', vehicle: 'marked', timeLimit: 90, say: [K, 'She has a flight in one hour. Oxford Street, no scratches!'] },
    ],
    rewardCash: 1500, rewardRep: 20,
  },
  {
    id: 'm2', act: 1, actTitle: 'Accra Hustle', title: 'Okada Express', cityId: 'accra',
    locationName: 'Circle · Accra',
    brief: 'A parcel has to cross Accra in rush hour. Only an okada can make it.',
    steps: [
      { kind: 'steal', x: ACCRA_CIRCLE.x + 6, z: ACCRA_CIRCLE.z + 8, vehicle: 'okada', label: 'Take the okada at Circle', say: [K, 'Traffic everywhere. Take my okada — filter through it.'] },
      { kind: 'goto', ...ACCRA_MAKOLA, label: 'Pick up the parcel at Makola', vehicle: 'marked', timeLimit: 70 },
      { kind: 'goto', ...ACCRA_BLACKSTAR, label: 'Deliver to Black Star Square', vehicle: 'marked', timeLimit: 70, say: [E, 'That parcel is for the Space Agency people. Don\'t open it, my son.'] },
    ],
    rewardCash: 1800, rewardRep: 22,
  },
  {
    id: 'm3', act: 1, actTitle: 'Accra Hustle', title: 'Black Star Sprint', cityId: 'accra',
    locationName: 'Black Star Square · Accra',
    brief: 'The Osu crews race for pink slips. Win the sprint and you get the car.',
    steps: [
      { kind: 'steal', x: ACCRA_BLACKSTAR.x - 12, z: ACCRA_BLACKSTAR.z + 10, vehicle: 'cheetah', label: 'Get in the race car', say: [K, 'They say you can\'t drive. Show them.'] },
      { kind: 'goto', ...ACCRA_CIRCLE, label: 'Checkpoint 1 · Circle', vehicle: 'marked', timeLimit: 45 },
      { kind: 'goto', ...ACCRA_MAKOLA, label: 'Checkpoint 2 · Makola', vehicle: 'marked', timeLimit: 30 },
      { kind: 'goto', ...ACCRA_OSU, label: 'Checkpoint 3 · Osu', vehicle: 'marked', timeLimit: 30 },
      { kind: 'goto', ...ACCRA_BLACKSTAR, label: 'Finish line · Black Star Square', vehicle: 'marked', timeLimit: 40 },
    ],
    rewardCash: 4000, rewardRep: 35,
  },
  {
    id: 'm4', act: 1, actTitle: 'Accra Hustle', title: 'Hot Property', cityId: 'east-legon',
    locationName: 'East Legon · Accra',
    brief: 'A Meridian Syndicate supercar sits in East Legon with a tracker inside. Kojo wants it in his garage in Tema.',
    steps: [
      { kind: 'steal', ...at('east-legon', 8, 10), vehicle: 'banshee', color: 0x111827, wanted: 2, label: 'Steal the black supercar', say: [K, 'Black car, East Legon. Alarm will go. Police will come. Don\'t stop.'] },
      { kind: 'lose-wanted', stars: 2, label: 'Lose the police' },
      { kind: 'goto', ...at('tema', -10, 20), label: 'Deliver it to Kojo\'s garage in Tema', vehicle: 'marked', say: [K, 'Inside the glovebox... a chip with "AURORA" on it? Bring it, bring it.'] },
    ],
    rewardCash: 6000, rewardRep: 40,
  },
  {
    id: 'm5', act: 1, actTitle: 'Accra Hustle', title: 'Volta Run', cityId: 'aburi',
    locationName: 'Volta Marina',
    brief: 'Syndicate men are coming for the chip. Get it upriver by speedboat before they close the bridge.',
    steps: [
      { kind: 'steal', x: VOLTA_MARINA.x + 2, z: VOLTA_MARINA.z + 4, vehicle: 'boat', label: 'Take the speedboat at the marina', say: [D, 'That chip is ours — the guidance core of Ghana\'s first Moon lander. Bring it to me, please.'] },
      { kind: 'goto', x: VOLTA_MARINA.x + 18, z: VOLTA_MARINA.z + 150, label: 'Run the river · buoy 1', vehicle: 'boat', timeLimit: 40 },
      { kind: 'goto', x: VOLTA_MARINA.x + 18, z: VOLTA_MARINA.z - 240, label: 'Run the river · buoy 2', vehicle: 'boat', timeLimit: 50 },
      { kind: 'goto', x: VOLTA_MARINA.x + 18, z: VOLTA_MARINA.z - 470, label: 'Reach the north jetty', vehicle: 'boat', timeLimit: 40 },
    ],
    rewardCash: 5000, rewardRep: 35,
  },
  {
    id: 'm6', act: 1, actTitle: 'Accra Hustle', title: 'Makola Under Siege', cityId: 'accra',
    locationName: 'Makola Market · Accra',
    brief: 'The Syndicate is shaking down Auntie Esi\'s market to find you. Drive them out.',
    steps: [
      { kind: 'goto', ...ACCRA_MAKOLA, label: 'Get back to Makola', vehicle: 'any', say: [E, 'They are breaking my stalls! They are asking for you!'] },
      { kind: 'eliminate', ...ACCRA_MAKOLA, count: 4, label: 'Drive out the Syndicate thugs' },
      { kind: 'chase', x: ACCRA_MAKOLA.x + 14, z: ACCRA_MAKOLA.z - 8, vehicle: 'cruiser', label: 'Stop the van taking the stall money', say: [E, 'The van! They took the susu money!'] },
    ],
    rewardCash: 5500, rewardRep: 45,
  },
  {
    id: 'm7', act: 1, actTitle: 'Accra Hustle', title: 'Trans-Highway', cityId: 'kumasi',
    locationName: 'Kumasi',
    brief: 'Dr. Owusu is hiding in Kumasi. Drive the Accra–Kumasi highway with a Syndicate tail.',
    steps: [
      { kind: 'steal', ...core(-5.5, -16), vehicle: 'cruiser', label: 'Take the SUV', say: [D, 'I am at the Kumasi lab. Come by road — the airport is watched.'] },
      { kind: 'goto', ...at('kumasi', 0, 20), label: 'Drive to Kumasi', vehicle: 'marked', say: [K, 'Watch your mirror. A red car follows you since Nsawam.'] },
      { kind: 'eliminate', ...at('kumasi', 10, 26), count: 3, boss: 'Kwesi "Razor" Darko', label: 'Deal with the tail at Kumasi' },
    ],
    rewardCash: 8000, rewardRep: 50,
  },

  // ======================= ACT II — WEST AFRICA
  {
    id: 'm8', act: 2, actTitle: 'Gold Coast', title: 'Golden Ledger', cityId: 'kumasi',
    locationName: 'Adum · Kumasi',
    brief: 'The Syndicate\'s accountant keeps a ledger of every buyer. Grab it and get out.',
    steps: [
      { kind: 'goto', ...at('kumasi', -30, -20), label: 'Find the accountant\'s office', vehicle: 'foot', say: [D, 'Their ledger names the buyer. Without it we are blind.'] },
      { kind: 'goto', ...at('kumasi', -46, -34), label: 'Grab the ledger', vehicle: 'foot', timeLimit: 25 },
      { kind: 'lose-wanted', stars: 3, label: 'Escape — lose 3 stars', say: [P, 'All units, armed suspect leaving Adum. Use force.'] },
    ],
    rewardCash: 7500, rewardRep: 45,
  },
  {
    id: 'm9', act: 2, actTitle: 'Gold Coast', title: 'Coastline Run', cityId: 'lagos',
    locationName: 'Gulf of Guinea → Lagos',
    brief: 'The ledger points to Lagos. The roads are watched. Go by sea.',
    steps: [
      { kind: 'goto', x: ACCRA_SEA.x, z: ACCRA_SEA.z - 70, label: 'Go to the beach south of Accra', vehicle: 'any', say: [K, 'My cousin left a boat on the beach. Lagos is east, follow the coast.'] },
      { kind: 'steal', x: ACCRA_SEA.x, z: ACCRA_SEA.z, vehicle: 'boat', label: 'Board the speedboat' },
      { kind: 'goto', ...LAGOS_SEA, radius: 120, label: 'Sail east along the coast to Lagos', vehicle: 'boat' },
    ],
    rewardCash: 6500, rewardRep: 40,
  },
  {
    id: 'm10', act: 2, actTitle: 'Gold Coast', title: 'Lagos Gridlock', cityId: 'lagos',
    locationName: 'Lagos · Nigeria',
    brief: 'The Syndicate\'s Lagos fixer is leaving town with the buyer\'s address.',
    steps: [
      { kind: 'goto', ...at('lagos'), label: 'Get into Lagos', vehicle: 'any' },
      { kind: 'steal', ...at('lagos', 12, 30), vehicle: 'superbike', label: 'Take the superbike', say: [K, 'Bike is faster in Lagos traffic. Trust me.'] },
      { kind: 'chase', ...at('lagos', -20, -30), vehicle: 'banshee', label: 'Chase down the fixer\'s car' },
    ],
    rewardCash: 9000, rewardRep: 55,
  },
  {
    id: 'm11', act: 2, actTitle: 'Gold Coast', title: 'Wings Over Accra', cityId: 'accra',
    locationName: 'Kotoka Airport · Accra',
    brief: 'The buyer is overseas. You need to learn to fly. Kojo\'s friend has a Skyhawk at Kotoka.',
    steps: [
      { kind: 'goto', ...KOTOKA_APRON, label: 'Go to Kotoka Airport', vehicle: 'any', say: [K, 'Small plane first. Throttle, lift, steer. Easy.'] },
      { kind: 'steal', ...KOTOKA_RUNWAY, vehicle: 'airplane', label: 'Climb into the Skyhawk' },
      { kind: 'goto', ...ACCRA_BLACKSTAR, radius: 60, label: 'Fly over Black Star Square', vehicle: 'aircraft' },
      { kind: 'goto', ...at('tema'), radius: 70, label: 'Fly over Tema Harbour', vehicle: 'aircraft' },
      { kind: 'goto', ...KOTOKA_RUNWAY, radius: 140, label: 'Land back at Kotoka ([V] to land)', vehicle: 'aircraft', landed: true },
    ],
    rewardCash: 6000, rewardRep: 40,
  },

  // ======================= ACT III — ACROSS THE SAHARA
  {
    id: 'm12', act: 3, actTitle: 'Across the Sahara', title: 'Skybus to Cairo', cityId: 'giza',
    locationName: 'Giza · Egypt',
    brief: 'The ledger says the AURORA buyer meets at the Pyramids. Fly the jet across the Sahara.',
    steps: [
      { kind: 'goto', ...KOTOKA_APRON, label: 'Go to Kotoka Airport', vehicle: 'any', say: [D, 'Take the Skybus. Once you are up, switch on AUTOPILOT ([O] or the AUTO button) — it is a long way.'] },
      { kind: 'steal', x: KOTOKA_RUNWAY.x, z: KOTOKA_RUNWAY.z - 40, vehicle: 'jetliner', label: 'Board the Skybus jet' },
      { kind: 'goto', ...at('giza', -400, 300), radius: 650, label: 'Fly north-east to Egypt and land near Giza', vehicle: 'aircraft', landed: true },
      { kind: 'goto', ...landmark('giza'), label: 'Go to the Pyramids', vehicle: 'any' },
    ],
    rewardCash: 9000, rewardRep: 50,
  },
  {
    id: 'm13', act: 3, actTitle: 'Across the Sahara', title: 'Pharaoh\'s Toll', cityId: 'giza',
    locationName: 'Pyramids of Giza',
    brief: 'It was a trap. Syndicate guns at the Sphinx.',
    steps: [
      { kind: 'eliminate', ...landmark('giza'), count: 5, boss: 'Selim "The Jackal"', label: 'Survive the ambush at the Pyramids', say: [V, 'You flew all this way to die in the sand. Kill them.'] },
      { kind: 'steal', ...at('giza', -30, 40), vehicle: 'cruiser', label: 'Grab an SUV', wanted: 3 },
      { kind: 'goto', ...at('cairo'), label: 'Escape into Cairo', vehicle: 'marked', timeLimit: 120 },
    ],
    rewardCash: 12000, rewardRep: 60,
  },
  {
    id: 'm14', act: 3, actTitle: 'Across the Sahara', title: 'Desert Gold', cityId: 'dubai',
    locationName: 'Dubai · UAE',
    brief: 'Crane\'s money moves through Dubai. Win the underground race and the winner\'s envelope is yours.',
    steps: [
      { kind: 'steal', ...at('cairo', 40, 40), vehicle: 'jetliner', label: 'Take a jet from Cairo', say: [D, 'Dubai. Crane\'s gold dealers race on Sheikh Zayed Road.'] },
      { kind: 'goto', ...at('dubai', -500, 0), radius: 650, label: 'Fly to Dubai and land', vehicle: 'aircraft', landed: true },
      { kind: 'steal', ...at('dubai', 15, 40), vehicle: 'cheetah', label: 'Get in the race car', color: 0xd4af37 },
      { kind: 'goto', ...landmark('dubai'), label: 'Checkpoint · Burj Khalifa', vehicle: 'marked', timeLimit: 35 },
      { kind: 'goto', ...at('dubai', -200, 120), label: 'Checkpoint · Marina', vehicle: 'marked', timeLimit: 35 },
      { kind: 'goto', ...at('dubai', 0, -10), label: 'Finish line', vehicle: 'marked', timeLimit: 35 },
    ],
    rewardCash: 20000, rewardRep: 70,
  },

  // ======================= ACT IV — EUROPE
  {
    id: 'm15', act: 4, actTitle: 'Old World', title: 'Roman Holiday', cityId: 'rome',
    locationName: 'Colosseum · Rome',
    brief: 'The winner\'s envelope held a key card for a Rome vault. Fly in, ride fast.',
    steps: [
      { kind: 'steal', ...at('dubai', 40, -60), vehicle: 'jetliner', label: 'Board the jet in Dubai' },
      { kind: 'goto', ...at('rome', -400, 200), radius: 650, label: 'Fly to Rome and land', vehicle: 'aircraft', landed: true },
      { kind: 'steal', ...at('rome', 12, 30), vehicle: 'superbike', label: 'Take the superbike' },
      { kind: 'goto', ...landmark('rome'), label: 'Race to the Colosseum', vehicle: 'marked', timeLimit: 60, say: [V, 'Rome? You are persistent. I will give you that.'] },
      { kind: 'chase', ...at('rome', 60, -20), vehicle: 'banshee', label: 'Stop the courier with the vault codes' },
    ],
    rewardCash: 16000, rewardRep: 65,
  },
  {
    id: 'm16', act: 4, actTitle: 'Old World', title: 'The Iron Lady', cityId: 'paris',
    locationName: 'Eiffel Tower · Paris',
    brief: 'The vault is under the Eiffel Tower. Get in, take Crane\'s drive, get out.',
    steps: [
      { kind: 'goto', ...at('paris', 0, 30), label: 'Drive north to Paris', vehicle: 'any', say: [D, 'Rome to Paris by road is long — a plane is faster. Your choice.'] },
      { kind: 'eliminate', ...landmark('paris'), count: 4, label: 'Take out the vault guards' },
      { kind: 'goto', ...at('paris', 72, 40), label: 'Grab Crane\'s drive from the vault', vehicle: 'foot', timeLimit: 30 },
      { kind: 'lose-wanted', stars: 4, label: 'Escape Paris — lose 4 stars', say: [P, 'Interpol here. All units: the Ghanaian driver. Stop him.'] },
    ],
    rewardCash: 22000, rewardRep: 80,
  },
  {
    id: 'm17', act: 4, actTitle: 'Old World', title: 'Midnight at Big Ben', cityId: 'london',
    locationName: 'Westminster · London',
    brief: 'The drive is locked. Only Crane\'s London banker can open it — at midnight under Big Ben.',
    steps: [
      { kind: 'steal', ...at('paris', -20, -40), vehicle: 'airplane', label: 'Take a plane in Paris' },
      { kind: 'goto', ...at('london', 0, 300), radius: 500, label: 'Fly across the Channel to London and land', vehicle: 'aircraft', landed: true },
      { kind: 'goto', ...landmark('london'), label: 'Meet the banker at Big Ben', vehicle: 'any', say: [V, 'My banker will not be there. My men will.'] },
      { kind: 'chase', ...at('london', 70, 20), vehicle: 'taxi', label: 'The banker is running — stop his cab' },
    ],
    rewardCash: 18000, rewardRep: 70,
  },

  // ======================= ACT V — THE AMERICAS
  {
    id: 'm18', act: 5, actTitle: 'New World', title: 'Atlantic Crossing', cityId: 'new-york',
    locationName: 'New York City',
    brief: 'The drive opens: the AURORA chip will be sold to a buyer in New York. Cross the Atlantic.',
    steps: [
      { kind: 'steal', ...at('london', 40, -60), vehicle: 'jetliner', label: 'Board the jet at London', say: [D, 'New York. 150 km of ocean — switch on AUTOPILOT once you are up.'] },
      { kind: 'goto', ...at('new-york', 300, 400), radius: 700, label: 'Fly across the Atlantic and land near New York', vehicle: 'aircraft', landed: true },
      { kind: 'goto', ...landmark('new-york'), label: 'Get to Liberty Island', vehicle: 'any' },
    ],
    rewardCash: 15000, rewardRep: 60,
  },
  {
    id: 'm19', act: 5, actTitle: 'New World', title: 'Empire State of Mind', cityId: 'new-york',
    locationName: 'Manhattan · New York',
    brief: 'The buyer\'s armoured car is leaving Manhattan with the chip.',
    steps: [
      { kind: 'steal', ...at('new-york', -15, -40), vehicle: 'cheetah', label: 'Take a fast car' },
      { kind: 'chase', ...at('new-york', 20, 60), vehicle: 'cruiser', label: 'Stop the armoured SUV', say: [V, 'Take the chip to Washington. Now.'] },
      { kind: 'eliminate', ...at('new-york', 20, 60), count: 3, label: 'Fight off the escort' },
      { kind: 'lose-wanted', stars: 3, label: 'Lose the NYPD' },
    ],
    rewardCash: 20000, rewardRep: 70,
  },
  {
    id: 'm20', act: 5, actTitle: 'New World', title: 'Capital Gains', cityId: 'washington',
    locationName: 'Washington, D.C.',
    brief: 'The chip was a decoy. The real one is on its way to Cape Canaveral. Drive south — fast.',
    steps: [
      { kind: 'goto', ...landmark('washington'), label: 'Drive to the Washington Monument', vehicle: 'car', say: [D, 'A launch is booked at Cape Canaveral tomorrow. Crane is going to space.'] },
      { kind: 'goto', ...at('miami'), label: 'Drive south to Miami', vehicle: 'car' },
    ],
    rewardCash: 14000, rewardRep: 55,
  },
  {
    id: 'm21', act: 5, actTitle: 'New World', title: 'Miami Vice', cityId: 'miami',
    locationName: 'Biscayne Bay · Miami',
    brief: 'Crane\'s launch crew is boating up the coast to the Cape. Beat them there.',
    steps: [
      { kind: 'steal', x: at('miami').x, z: at('miami').z - 760, vehicle: 'boat', label: 'Take a speedboat in the bay', say: [K, 'Boat race in Miami! Me, I am jealous.'] },
      { kind: 'goto', ...at('cape-canaveral', 400, 0), radius: 300, label: 'Race up the coast to Cape Canaveral', vehicle: 'boat', timeLimit: 240 },
      { kind: 'goto', ...at('cape-canaveral', 35, 15), label: 'Get to the launch pad', vehicle: 'any' },
    ],
    rewardCash: 18000, rewardRep: 65,
  },

  // ======================= ACT VI — SPACE
  {
    id: 'm22', act: 6, actTitle: 'Beyond the Sky', title: 'Ride the Fire', cityId: 'cape-canaveral',
    locationName: 'Cape Canaveral → ISS',
    brief: 'Crane is already in orbit. The second rocket on the pad is yours.',
    steps: [
      { kind: 'eliminate', ...at('cape-canaveral', 30, 30), count: 4, label: 'Clear the pad crew', say: [V, 'See you in orbit, driver. Or not.'] },
      { kind: 'goto', ...at('cape-canaveral', 35, 15), label: 'Board the rocket', vehicle: 'rocket', say: [D, 'Hold [SPACE] to launch. You will dock with the ISS.'] },
      { kind: 'space', realm: 'iss', label: 'Fly to the International Space Station' },
    ],
    rewardCash: 25000, rewardRep: 90,
  },
  {
    id: 'm23', act: 6, actTitle: 'Beyond the Sky', title: 'Station Keeping', cityId: 'iss',
    locationName: 'International Space Station',
    brief: 'Crane\'s men took over a module. Clear the station and use the transfer hatch to follow him to the Moon.',
    steps: [
      { kind: 'eliminate', x: 0, z: -4, count: 3, realm: 'iss', label: 'Clear the hijackers from the station', say: [D, 'Careful — low gravity. The hatch at the end leads to the lunar shuttle.'] },
      { kind: 'goto', x: 0, z: 6.8, radius: 3, realm: 'iss', label: 'Go to the transfer hatch and press [E]', vehicle: 'foot' },
      { kind: 'space', realm: 'moon', label: 'Fly to the Moon' },
    ],
    rewardCash: 25000, rewardRep: 90,
  },
  {
    id: 'm24', act: 6, actTitle: 'Beyond the Sky', title: 'Dark Side Drive', cityId: 'moon-tranquility',
    locationName: 'Tranquility · The Moon',
    brief: 'Crane\'s buyer is at the Tycho spaceport. Take a rover across the craters.',
    steps: [
      { kind: 'goto', ...moon('moon-tranquility', 9, 10), realm: 'moon', label: 'Get to the rover', vehicle: 'any', say: [D, 'One-sixth gravity. Drive gently.'] },
      { kind: 'goto', ...moon('moon-artemis'), realm: 'moon', label: 'Drive to Artemis Bio-Dome', vehicle: 'rover' },
      { kind: 'goto', ...moon('moon-xenon'), realm: 'moon', label: 'Cross the basin to Xenon', vehicle: 'rover', timeLimit: 120 },
      { kind: 'goto', ...moon('moon-tycho-spaceport', 0, -30), realm: 'moon', label: 'Reach Tycho Spaceport', vehicle: 'rover', timeLimit: 120 },
    ],
    rewardCash: 30000, rewardRep: 100,
  },
  {
    id: 'm25', act: 6, actTitle: 'Beyond the Sky', title: 'Crane Falls', cityId: 'moon-tycho-spaceport',
    locationName: 'Tycho Spaceport · The Moon',
    brief: 'Viktor Crane. The AURORA chip. 384,000 km from home. End it.',
    steps: [
      { kind: 'eliminate', ...moon('moon-tycho-spaceport', 0, -20), count: 6, boss: 'Viktor Crane', realm: 'moon', label: 'Defeat Viktor Crane and his crew', say: [V, 'You are a taxi driver! How are you on the MOON?'] },
      { kind: 'goto', ...moon('moon-tycho-spaceport', -2, -34), realm: 'moon', label: 'Recover the AURORA chip', vehicle: 'foot' },
      { kind: 'goto', x: -2, z: 446, realm: 'moon', label: 'Board the return rocket', vehicle: 'rocket', say: [D, 'You did it. Come home.'] },
      { kind: 'space', realm: 'earth', label: 'Fly home to Earth' },
    ],
    rewardCash: 60000, rewardRep: 150,
  },
  {
    id: 'm26', act: 6, actTitle: 'Beyond the Sky', title: 'Homecoming', cityId: 'accra',
    locationName: 'Black Star Square · Accra',
    brief: 'All of Accra is waiting for you.',
    steps: [
      { kind: 'goto', ...ACCRA_BLACKSTAR, label: 'Drive to Black Star Square', vehicle: 'any', say: [E, 'My son! You went to the Moon! Come, come, everybody is waiting!'] },
      { kind: 'goto', ...SPACEPORT, label: 'Hand the chip to Dr. Owusu at the spaceport', vehicle: 'any', say: [D, 'Ghana goes to the Moon next year. Because of you.'] },
    ],
    rewardCash: 100000, rewardRep: 200,
  },
];

export const CAMPAIGN_LENGTH = CAMPAIGN.length;

/** Free-roam side jobs after the story: taxi fares, races and deliveries in cities worldwide. */
const SIDE_CITIES = ['accra', 'kumasi', 'lagos', 'cairo', 'dubai', 'paris', 'london', 'new-york', 'tokyo', 'rio', 'sydney', 'mumbai', 'nairobi', 'cape-town'];

export function getCampaignMission(level: number): CampaignMission {
  const lvl = Math.max(1, Math.floor(level));
  if (lvl <= CAMPAIGN.length) return CAMPAIGN[lvl - 1];
  const n = lvl - CAMPAIGN.length;
  const cid = SIDE_CITIES[n % SIDE_CITIES.length];
  const c = city(cid);
  const kind = n % 3;
  const r = (k: number) => ({ x: c.x + Math.sin(n * 1.7 + k) * 160, z: c.z + Math.cos(n * 2.3 + k) * 160 });
  if (kind === 0) {
    return {
      id: `side-${lvl}`, act: 7, actTitle: 'Legend Jobs', title: `${c.name} Taxi Fare`, cityId: cid, locationName: c.name,
      brief: 'A VIP needs a ride across town. Fast.',
      steps: [
        { kind: 'steal', ...r(0), vehicle: 'taxi', label: 'Get in the taxi' },
        { kind: 'goto', ...r(2), label: 'Pick up the VIP', vehicle: 'marked', timeLimit: 60 },
        { kind: 'goto', ...r(4), label: 'Drop them off', vehicle: 'marked', timeLimit: 60 },
      ],
      rewardCash: 3000 + n * 150, rewardRep: 25,
    };
  }
  if (kind === 1) {
    return {
      id: `side-${lvl}`, act: 7, actTitle: 'Legend Jobs', title: `${c.name} Street Race`, cityId: cid, locationName: c.name,
      brief: 'The local crew wants a race.',
      steps: [
        { kind: 'steal', ...r(0), vehicle: n % 2 ? 'cheetah' : 'superbike', label: 'Get to the start' },
        { kind: 'goto', ...r(1), label: 'Checkpoint 1', vehicle: 'marked', timeLimit: 30 },
        { kind: 'goto', ...r(3), label: 'Checkpoint 2', vehicle: 'marked', timeLimit: 30 },
        { kind: 'goto', ...r(5), label: 'Finish', vehicle: 'marked', timeLimit: 30 },
      ],
      rewardCash: 4500 + n * 200, rewardRep: 35,
    };
  }
  return {
    id: `side-${lvl}`, act: 7, actTitle: 'Legend Jobs', title: `${c.name} Repo Job`, cityId: cid, locationName: c.name,
    brief: 'A loan shark\'s car needs repossessing. He won\'t give it up quietly.',
    steps: [
      { kind: 'steal', ...r(0), vehicle: 'banshee', wanted: 2, label: 'Steal the marked car' },
      { kind: 'lose-wanted', stars: 2, label: 'Lose the police' },
      { kind: 'goto', ...r(3), label: 'Deliver it to the lot', vehicle: 'marked' },
    ],
    rewardCash: 5000 + n * 200, rewardRep: 35,
  };
}

/** Where a step happens (for waypoints and the map), or null for steps that have no place. */
export function stepTarget(step: MissionStep): { x: number; z: number } | null {
  if (step.kind === 'lose-wanted' || step.kind === 'space') return null;
  return { x: step.x, z: step.z };
}

const ACT_RANKS = ['Street Driver', 'Accra Wheelman', 'Gold Coast Runner', 'Sahara Pilot', 'Old World Outlaw', 'New World Legend', 'Spacefarer', 'Black Star Legend'];
export function campaignRank(level: number): string {
  const m = getCampaignMission(level);
  return ACT_RANKS[Math.min(ACT_RANKS.length - 1, m.act)];
}

// "Black Star Odyssey" — the story campaign.
//
// A taxi fare goes wrong and drags the player round the whole planet and off it. Every mission is a
// chain of set pieces run by the mission director: races against real rivals, convoys to blow up,
// sieges, dogfights, boat battles, eruptions, meteor showers, saucers on the Moon.

import { CANYONS, PEAKS, toCarved } from './biomes';
import { geoToWorld, relocateCorePoint } from './earthGeo';
import { CITY_PLANS, highwayRoute } from './roadNet';
import { isInWaterAt, MOON_CITIES, WORLD_CITIES } from './worldLogic';
import type { VehicleKind, WorldRealm } from './types';

/** What the player must be riding for a step to count. 'marked' = the vehicle this mission gave you. */
export type StepVehicle = 'any' | 'foot' | 'car' | 'bike' | 'boat' | 'aircraft' | 'rocket' | 'rover' | 'ufo' | 'marked';
export type Pt = { x: number; z: number };
export type AirPt = Pt & { alt?: number };
export type Barrage = 'meteors' | 'missiles' | 'lava';

/** People who come after you while a step is on. */
export interface Hunters {
  vehicle: VehicleKind;
  /** On you at the same time. */
  count: number;
  /** How many there are in all (default: twice the count). */
  total?: number;
}

interface StepBase {
  label: string;
  /** Radio / phone line that plays when the step starts. */
  say?: [speaker: string, line: string];
  realm?: WorldRealm;
  /** Seconds to finish this step, or it has to be tried again. */
  timeLimit?: number;
  hunters?: Hunters;
  /** What is falling out of the sky. */
  barrage?: Barrage;
  weather?: 'clear' | 'rain' | 'storm';
  /** Hour of the day, 0 to 24. */
  hour?: number;
  /** Start the step sitting in this vehicle (in the air when alt is given). */
  mount?: { vehicle: VehicleKind; x: number; z: number; alt?: number; heading?: number; color?: number };
}

export type MissionStep =
  | (StepBase & { kind: 'goto'; x: number; z: number; radius?: number; vehicle?: StepVehicle; landed?: boolean })
  | (StepBase & { kind: 'steal'; x: number; z: number; vehicle: VehicleKind; color?: number; wanted?: number })
  | (StepBase & { kind: 'eliminate'; x: number; z: number; count: number; boss?: string })
  /** Stop someone who is running for it. */
  | (StepBase & { kind: 'chase'; x: number; z: number; vehicle: VehicleKind; path?: Pt[] })
  | (StepBase & { kind: 'lose-wanted'; stars: number })
  | (StepBase & { kind: 'space'; realm: WorldRealm })
  /** Finish first. The path is a closed circuit unless laps is 0. */
  | (StepBase & { kind: 'race'; x: number; z: number; path: AirPt[]; laps: number; vehicle: VehicleKind; rivals: number; rivalVehicle?: VehicleKind })
  /** Hold a place against waves. */
  | (StepBase & { kind: 'defend'; x: number; z: number; waves: number; count: number; boss?: string })
  | (StepBase & { kind: 'survive'; x: number; z: number; seconds: number })
  /** Shoot down or blow up everyone after you. */
  | (StepBase & { kind: 'fight'; x: number; z: number; hunters: Hunters })
  /** Blow things up; with a path they are a convoy on the move. */
  | (StepBase & { kind: 'destroy'; x: number; z: number; targets: Pt[]; vehicle: VehicleKind; what: string; path?: Pt[] })
  | (StepBase & { kind: 'collect'; x: number; z: number; points: AirPt[]; item: 'crate' | 'bomb' | 'person' | 'ring' | 'beacon'; vehicle?: StepVehicle; inOrder?: boolean })
  /** Follow without being noticed. */
  | (StepBase & { kind: 'tail'; x: number; z: number; vehicle: VehicleKind; seconds: number; path?: Pt[] })
  /** Keep a friendly vehicle alive all the way along the path. */
  | (StepBase & { kind: 'escort'; x: number; z: number; vehicle: VehicleKind; path: Pt[] });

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
const at = (id: string, dx = 0, dz = 0): Pt => {
  const c = city(id);
  return { x: c.x + dx, z: c.z + dz };
};
/** In front of a city's landmark (Eiffel Tower, Big Ben, ...). */
const landmark = (id: string) => at(id, 49, 12);
/** Hand-built Accra district points, written in authoring coordinates. */
const core = (x: number, z: number): Pt => relocateCorePoint(x, z);
const moon = (id: string, dx = 0, dz = 0): Pt => {
  const c = MOON_CITIES.find((m) => m.id === id)!;
  return { x: c.x + dx, z: c.z + dz };
};
/** Points spaced round a circle. */
const around = (c: Pt, r: number, n: number, turn = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * Math.PI * 2;
    return { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
  });
const openWater = (x: number, z: number, m: number) => {
  if (!isInWaterAt(x, z)) return false;
  for (let k = 0; k < 8; k++) {
    const s = Math.sin(k * 0.7854);
    const c = Math.cos(k * 0.7854);
    if (!isInWaterAt(x + s * m, z + c * m) || !isInWaterAt(x + s * m * 0.5, z + c * m * 0.5)) return false;
  }
  return true;
};
/** The nearest stretch of open water to a city. */
const harbourCache = new Map<string, Pt>();
export function harbour(id: string, margin = 70): Pt {
  const key = `${id}:${margin}`;
  const hit = harbourCache.get(key);
  if (hit) return hit;
  const c = city(id);
  for (let r = 200; r < 9000; r += 60) {
    const n = Math.min(64, 12 + Math.floor(r / 90));
    for (let k = 0; k < n; k++) {
      const x = c.x + Math.sin((k / n) * 6.283) * r;
      const z = c.z + Math.cos((k / n) * 6.283) * r;
      if (openWater(x, z, margin)) {
        const p = { x, z };
        harbourCache.set(key, p);
        return p;
      }
    }
  }
  throw new Error(`campaign: no open water near ${id}`);
}
/** A circuit on the water round a harbour. */
const seaCircuit = (id: string, r = 210): Pt[] => {
  const h = harbour(id, r + 30);
  return around(h, r, 8);
};
const midway = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
/** The town's ring street, as evenly spaced corners. */
export function cityCircuit(id: string): Pt[] {
  const plan = CITY_PLANS.get(id);
  const c = city(id);
  if (!plan) return around(c, 170, 10);
  return plan.loop.map(([x, z]) => ({ x, z }));
}
/** A piece of the real highway between two cities, starting `skip` metres out and `len` metres long. */
export function highwayPiece(from: string, to: string, skip: number, len: number): Pt[] {
  const a = city(from);
  const b = city(to);
  const route = highwayRoute(a.x, a.z, b.x, b.z, 400) ?? [];
  const pts: Pt[] = [{ x: a.x, z: a.z }, ...route, { x: b.x, z: b.z }];
  const out: Pt[] = [];
  let run = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i];
    const q = pts[i + 1];
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    const n = Math.max(1, Math.ceil(d / 60));
    for (let k = 0; k < n; k++) {
      const s = run + (d * k) / n;
      if (s >= skip && s <= skip + len) out.push(midway(p, q, k / n));
    }
    run += d;
    if (run > skip + len) break;
  }
  return out.length > 1 ? out : [at(from), at(to)];
}
/** A loop over open country. */
const wildLoop = (c: Pt, r: number): Pt[] =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const k = r * (0.75 + 0.25 * Math.sin(i * 2.3) + 0.12 * Math.sin(i * 5.1));
    return { x: c.x + Math.sin(a) * k, z: c.z + Math.cos(a) * k };
  });
const canyonLine = (name: string) => toCarved(CANYONS.find((c) => c.name === name)!);
/** Rings down the middle of a canyon. */
const canyonRings = (name: string, n: number, alt: number): AirPt[] => {
  const l = canyonLine(name);
  return Array.from({ length: n }, (_, i) => {
    const t = 0.1 + (i / (n - 1)) * 0.8;
    return { x: l.x1 + (l.x2 - l.x1) * t, z: l.z1 + (l.z2 - l.z1) * t, alt: alt + (i % 2) * 8 };
  });
};
const canyonMount = (name: string, alt: number) => {
  const l = canyonLine(name);
  const heading = Math.atan2(l.x2 - l.x1, l.z2 - l.z1);
  return { x: l.x1 - Math.sin(heading) * 260, z: l.z1 - Math.cos(heading) * 260, alt, heading };
};
const peak = (name: string): Pt => {
  const p = PEAKS.find((q) => q.name === name)!;
  return geoToWorld(p.lat, p.lon);
};
/** Rings winding up round a mountain. */
const peakRings = (name: string, r: number, n: number, from: number, step: number): AirPt[] =>
  around(peak(name), r, n).map((p, i) => ({ ...p, alt: from + i * step }));
const face = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, b.z - a.z);

const ACCRA_MAKOLA = core(-75, 76);
const ACCRA_OSU = core(-10, 118);
const ACCRA_BLACKSTAR = core(112, 0);
const KOTOKA_APRON = core(462, 30);
const SPACEPORT = core(575, -245);

const K = 'Kojo · Mechanic';
const E = 'Auntie Esi · Makola';
const D = 'Dr. Owusu · Space Agency';
const V = 'Viktor Crane · Meridian';
const M = 'Maya · Pilot';
const P = 'Police radio';

// ---------------------------------------------------------------- the story
const ACT1 = 'The Wrong Passenger';
const ACT2 = 'Sand and Thunder';
const ACT3 = 'Rising Sun';
const ACT4 = 'The Old World Burns';
const ACT5 = 'New World';
const ACT6 = 'Beyond the Sky';

export const CAMPAIGN: CampaignMission[] = [
  // ======================= ACT I
  {
    id: 'm1', act: 1, actTitle: ACT1, title: 'The Wrong Passenger', cityId: 'accra', locationName: 'Accra, Ghana',
    brief: 'One taxi fare to the airport. The passenger is a rocket scientist, and two carloads of gunmen want her back.',
    steps: [
      { kind: 'steal', x: ACCRA_MAKOLA.x + 10, z: ACCRA_MAKOLA.z + 6, vehicle: 'taxi', hour: 16, label: 'Get in the taxi', say: [K, 'Easy job. Pick up a lady in Osu, take her to the airport. What can go wrong?'] },
      { kind: 'goto', ...ACCRA_OSU, label: 'Pick up the passenger in Osu', vehicle: 'marked' },
      { kind: 'goto', ...ACCRA_BLACKSTAR, label: 'Drive to Black Star Square', vehicle: 'marked', say: [D, 'Drive. Don\'t look back. Please, just drive!'], hunters: { vehicle: 'cruiser', count: 1, total: 2 } },
      { kind: 'goto', ...KOTOKA_APRON, label: 'Get her to the airport alive', vehicle: 'marked', timeLimit: 200, hunters: { vehicle: 'cruiser', count: 2, total: 5 }, say: [K, 'Who is shooting at my TAXI? Lean out and shoot back!'] },
    ],
    rewardCash: 2500, rewardRep: 25,
  },
  {
    id: 'm2', act: 1, actTitle: ACT1, title: 'Highway Robbery', cityId: 'accra', locationName: 'Accra to Kumasi highway',
    brief: 'Dr. Owusu\'s stolen AURORA core is on the road north in an armed convoy. Catch it on a superbike and take it apart.',
    steps: (() => {
      const road = highwayPiece('accra', 'kumasi', 1500, 6000);
      const start = road[0];
      return [
        { kind: 'steal', x: start.x + 6, z: start.z + 6, vehicle: 'superbike', hour: 7, label: 'Take the superbike', say: [D, 'AURORA can steer an asteroid. In the wrong hands it is the worst weapon ever built.'] },
        { kind: 'destroy', x: road[4].x, z: road[4].z, targets: [road[4], road[5], road[6], road[7]], path: road.slice(4), vehicle: 'trotro', what: 'trucks', label: 'Destroy the convoy', hunters: { vehicle: 'cruiser', count: 2, total: 6 }, say: [K, 'Four trucks. Pull alongside and light them up!'] },
        { kind: 'fight', x: road[10].x, z: road[10].z, hunters: { vehicle: 'superbike', count: 3, total: 5 }, label: 'Finish off the bikers', say: [V, 'A taxi driver stopped my convoy? Find out who he is. Then bury him.'] },
      ] as MissionStep[];
    })(),
    rewardCash: 4000, rewardRep: 30,
  },
  {
    id: 'm3', act: 1, actTitle: ACT1, title: 'Harbour on Fire', cityId: 'tema', locationName: 'Tema, Ghana',
    brief: 'Crane\'s fuel depot sits on the docks at Tema. Blow every tanker, shake the police, and leave by sea in a storm.',
    steps: [
      { kind: 'goto', ...at('tema', 30, 30), label: 'Slip into the depot', vehicle: 'any', hour: 22, weather: 'storm', say: [K, 'Six tankers, one bomb each. Or shoot them from far away. FAR away.'] },
      { kind: 'destroy', ...at('tema'), targets: [...around(at('tema'), 95, 3, 0.6), ...around(at('tema'), 60, 3, 1.6)], vehicle: 'trotro', what: 'fuel tankers', label: 'Blow up the fuel tankers' },
      { kind: 'lose-wanted', stars: 3, label: 'Lose the police', say: [P, 'All units, the harbour is on fire. Suspect is armed.'] },
      { kind: 'fight', ...harbour('tema'), mount: { vehicle: 'boat', ...harbour('tema') }, hunters: { vehicle: 'boat', count: 3, total: 5 }, label: 'Sink the speedboats chasing you', say: [M, 'I\'m Maya. I fly for whoever pays me. Survive this and we should talk.'] },
    ],
    rewardCash: 6000, rewardRep: 40,
  },
  {
    id: 'm4', act: 1, actTitle: ACT1, title: 'Lagos Midnight Grand Prix', cityId: 'lagos', locationName: 'Lagos, Nigeria',
    brief: 'Five of the fastest drivers in West Africa, three laps of the city, no rules. First place meets Crane\'s fixer.',
    steps: [
      { kind: 'race', ...at('lagos'), path: cityCircuit('lagos'), laps: 3, vehicle: 'cheetah', rivals: 5, rivalVehicle: 'banshee', hour: 0, label: 'Win the race', say: [K, 'Second place is for people who brake.'] },
      { kind: 'chase', ...at('lagos', 20, 20), vehicle: 'banshee', label: 'The fixer is running. Stop his car', hunters: { vehicle: 'superbike', count: 2, total: 4 } },
    ],
    rewardCash: 9000, rewardRep: 50,
  },
  {
    id: 'm5', act: 1, actTitle: ACT1, title: 'Thunder on the Savanna', cityId: 'nairobi', locationName: 'Great Rift Valley, Kenya',
    brief: 'The fixer sold the core to poachers in the Rift Valley. Run them down across open country as a storm rolls in.',
    steps: (() => {
      const c = at('nairobi', -900, 700);
      return [
        { kind: 'chase', ...c, mount: { vehicle: 'cruiser', x: c.x + 40, z: c.z + 210 }, vehicle: 'cruiser', path: wildLoop(c, 300), hour: 17, weather: 'storm', label: 'Run down the poachers', hunters: { vehicle: 'cruiser', count: 2, total: 5 }, say: [M, 'No roads out here. Just elephants, lightning and men with rifles.'] },
        { kind: 'collect', ...c, points: around(c, 180, 5, 0.4), item: 'person', vehicle: 'any', label: 'Free the captured rangers', timeLimit: 200, hunters: { vehicle: 'cruiser', count: 1, total: 3 } },
        { kind: 'defend', ...c, waves: 2, count: 4, label: 'Hold the camp until the rangers are safe' },
      ] as MissionStep[];
    })(),
    rewardCash: 11000, rewardRep: 55,
  },

  // ======================= ACT II
  {
    id: 'm6', act: 2, actTitle: ACT2, title: 'Siege of Giza', cityId: 'giza', locationName: 'Pyramids of Giza, Egypt',
    brief: 'It was a trap. Crane\'s private army closes in on the Pyramids from every side, led by a man called the Jackal.',
    steps: [
      { kind: 'goto', ...landmark('giza'), label: 'Meet the seller at the Pyramids', vehicle: 'any', hour: 18, say: [V, 'You came all this way to die in the sand. Kill them.'] },
      { kind: 'defend', ...landmark('giza'), waves: 3, count: 5, boss: 'The Jackal', label: 'Survive the siege' },
      { kind: 'goto', ...at('cairo'), mount: { vehicle: 'cruiser', ...at('giza', 60, 60) }, label: 'Break out to Cairo', vehicle: 'marked', timeLimit: 220, hunters: { vehicle: 'cruiser', count: 3, total: 9 }, barrage: 'missiles', say: [M, 'Rockets! Weave! Don\'t drive in a straight line!'] },
    ],
    rewardCash: 14000, rewardRep: 60,
  },
  {
    id: 'm7', act: 2, actTitle: ACT2, title: 'Gorge Runner', cityId: 'livingstone', locationName: 'Batoka Gorge, Zambezi',
    brief: 'Maya teaches you to fly the only way she knows: low, fast, between canyon walls, with people shooting.',
    steps: (() => {
      const m = canyonMount('Batoka Gorge', 55);
      return [
        { kind: 'collect', x: m.x, z: m.z, mount: { vehicle: 'airplane', ...m }, points: canyonRings('Batoka Gorge', 8, 26), item: 'ring', vehicle: 'aircraft', inOrder: true, hour: 9, label: 'Fly through the gorge', say: [M, 'Hold up to climb, down to dive. Hit the rings. Miss a wall, that\'s a bonus.'] },
        { kind: 'fight', x: m.x, z: m.z, hunters: { vehicle: 'airplane', count: 2, total: 3 }, label: 'Shoot down the fighters', say: [M, 'Company! Your guns fire where the nose points. Get behind them!'] },
      ] as MissionStep[];
    })(),
    rewardCash: 13000, rewardRep: 60,
  },
  {
    id: 'm8', act: 2, actTitle: ACT2, title: 'All the Gold in Dubai', cityId: 'dubai', locationName: 'Dubai, UAE',
    brief: 'Crane pays his army with gold. Steal his golden supercar with the ledger inside, and outrun a whole city.',
    steps: [
      { kind: 'steal', ...at('dubai', 15, 40), vehicle: 'cheetah', color: 0xd4af37, wanted: 4, hour: 20, label: 'Steal the golden car', say: [K, 'Solid gold! If you scratch it I will cry.'] },
      { kind: 'goto', ...landmark('dubai'), label: 'Race past the Burj Khalifa', vehicle: 'marked', hunters: { vehicle: 'interceptor', count: 2, total: 6 }, timeLimit: 60 },
      { kind: 'lose-wanted', stars: 4, label: 'Lose four stars' },
      { kind: 'race', ...at('dubai'), path: cityCircuit('dubai'), laps: 1, vehicle: 'cheetah', rivals: 4, rivalVehicle: 'cheetah', label: 'Beat Crane\'s drivers to the exit', say: [V, 'One lap. You win, you keep the car. You lose, you lose everything.'] },
    ],
    rewardCash: 22000, rewardRep: 70,
  },
  {
    id: 'm9', act: 2, actTitle: ACT2, title: 'Monsoon', cityId: 'mumbai', locationName: 'Mumbai, India',
    brief: 'The ledger names a banker in Mumbai. Follow his car through the monsoon without being seen, then take him.',
    steps: [
      { kind: 'tail', ...at('mumbai'), mount: { vehicle: 'sedan', ...at('mumbai', 6, 60) }, vehicle: 'taxi', seconds: 45, hour: 19, weather: 'storm', label: 'Follow the banker\'s taxi', say: [D, 'Not too close. If he sees you, he burns the codes.'] },
      { kind: 'chase', ...at('mumbai'), vehicle: 'taxi', label: 'He has seen you. Stop him!', hunters: { vehicle: 'superbike', count: 2, total: 5 } },
      { kind: 'lose-wanted', stars: 3, label: 'Lose the police' },
    ],
    rewardCash: 16000, rewardRep: 65,
  },

  // ======================= ACT III
  {
    id: 'm10', act: 3, actTitle: ACT3, title: 'Roof of the World', cityId: 'kathmandu', locationName: 'Mount Everest, Nepal',
    brief: 'A radio mast on Everest guides Crane\'s satellites. Fly a circle round the highest mountain on Earth and fight for it.',
    steps: (() => {
      const rings = peakRings('Mount Everest', 760, 8, 60, 16);
      const start = around(peak('Mount Everest'), 1000, 8, -0.7)[0];
      return [
        { kind: 'collect', ...start, mount: { vehicle: 'airplane', ...start, alt: 90, heading: face(start, rings[0]) }, points: rings, item: 'ring', vehicle: 'aircraft', inOrder: true, hour: 6, label: 'Climb round Everest', say: [M, 'Thin air. The wings want to stall. Keep the speed up.'] },
        { kind: 'fight', ...peak('Mount Everest'), hunters: { vehicle: 'airplane', count: 3, total: 5 }, label: 'Win the sky over Everest', say: [V, 'Nobody has ever beaten my pilots at nine thousand metres.'] },
      ] as MissionStep[];
    })(),
    rewardCash: 22000, rewardRep: 75,
  },
  {
    id: 'm11', act: 3, actTitle: ACT3, title: 'Ring of Fire', cityId: 'yogyakarta', locationName: 'Mount Merapi, Indonesia',
    brief: 'Crane tests AURORA and wakes a volcano. Get the villagers out while the mountain comes down around you.',
    steps: (() => {
      const c = peak('Mount Merapi');
      const spots = around(c, 460, 6, 0.3);
      const out = around(c, 1000, 6, 0.3)[4];
      return [
        { kind: 'collect', ...c, mount: { vehicle: 'cruiser', ...around(c, 560, 6, 0.1)[0], heading: face(around(c, 560, 6, 0.1)[0], spots[0]) }, points: spots, item: 'person', vehicle: 'any', timeLimit: 260, barrage: 'lava', hour: 21, label: 'Rescue the villagers', say: [D, 'He is testing it. He did this. Get those people out!'] },
        { kind: 'goto', ...out, label: 'Outrun the eruption', vehicle: 'any', barrage: 'lava', timeLimit: 100, hunters: { vehicle: 'cruiser', count: 1, total: 3 }, radius: 25 },
      ] as MissionStep[];
    })(),
    rewardCash: 24000, rewardRep: 80,
  },
  {
    id: 'm12', act: 3, actTitle: ACT3, title: 'Neon Run', cityId: 'tokyo', locationName: 'Tokyo, Japan',
    brief: 'Three laps of Tokyo at midnight in the rain, against five street legends. The winner gets a map of Crane\'s fleet.',
    steps: [
      { kind: 'race', ...at('tokyo'), path: cityCircuit('tokyo'), laps: 3, vehicle: 'cheetah', rivals: 5, rivalVehicle: 'cheetah', hour: 1, weather: 'rain', label: 'Win the midnight race', say: [K, 'Tokyo! In the rain! Turn the steering wheel with respect!'] },
      { kind: 'fight', ...at('tokyo'), hunters: { vehicle: 'superbike', count: 3, total: 7 }, label: 'Fight off the bike gang', say: [V, 'Congratulations. Your prize is on its way. Two wheels each.'] },
      { kind: 'lose-wanted', stars: 3, label: 'Vanish into the city' },
    ],
    rewardCash: 26000, rewardRep: 80,
  },
  {
    id: 'm13', act: 3, actTitle: ACT3, title: 'Ghost Fleet', cityId: 'hong-kong', locationName: 'South China Sea',
    brief: 'Crane\'s ships carry the parts of his launcher. Take a speedboat into the middle of the fleet and sink it.',
    steps: (() => {
      const h = harbour('hong-kong', 240);
      return [
        { kind: 'destroy', ...h, mount: { vehicle: 'boat', x: h.x, z: h.z + 190, heading: Math.PI }, targets: around(h, 130, 3, 0.5), vehicle: 'ship', what: 'ships', hour: 5, label: 'Sink the three ships', hunters: { vehicle: 'boat', count: 2, total: 5 }, say: [M, 'Big, slow, full of rocket fuel. My favourite kind of ship.'] },
        { kind: 'race', ...h, path: around(h, 190, 8), laps: 2, vehicle: 'boat', rivals: 3, rivalVehicle: 'boat', label: 'Beat the crew to the escape channel' },
      ] as MissionStep[];
    })(),
    rewardCash: 28000, rewardRep: 85,
  },
  {
    id: 'm14', act: 3, actTitle: ACT3, title: 'Iron Rain', cityId: 'beijing', locationName: 'Beijing, China',
    brief: 'Crane locks his missiles on the control room that can jam AURORA. Hold it for ninety seconds under fire.',
    steps: [
      { kind: 'goto', ...landmark('beijing'), label: 'Get to the control room', vehicle: 'any', hour: 14 },
      { kind: 'defend', ...landmark('beijing'), waves: 2, count: 5, barrage: 'missiles', label: 'Hold the control room', say: [D, 'I need time! Keep them off me!'] },
      { kind: 'survive', ...landmark('beijing'), seconds: 60, barrage: 'missiles', hunters: { vehicle: 'cruiser', count: 2, total: 6 }, label: 'Stay alive while she jams the signal' },
    ],
    rewardCash: 30000, rewardRep: 90,
  },

  // ======================= ACT IV
  {
    id: 'm15', act: 4, actTitle: ACT4, title: 'Roman Gladiators', cityId: 'rome', locationName: 'Colosseum, Rome',
    brief: 'The vault courier rides through Rome with four bodyguards. Fight in the shadow of the Colosseum, then ride him down.',
    steps: [
      { kind: 'eliminate', ...landmark('rome'), count: 5, boss: 'Il Toro', hour: 11, label: 'Defeat Il Toro at the Colosseum', say: [V, 'My man in Rome weighs a hundred and forty kilos. Enjoy.'] },
      { kind: 'chase', ...at('rome'), mount: { vehicle: 'superbike', ...at('rome', 6, 40) }, vehicle: 'superbike', label: 'Ride down the courier', hunters: { vehicle: 'superbike', count: 2, total: 6 } },
    ],
    rewardCash: 26000, rewardRep: 80,
  },
  {
    id: 'm16', act: 4, actTitle: ACT4, title: 'Five Bombs in Paris', cityId: 'paris', locationName: 'Paris, France',
    brief: 'Five bombs are ticking across Paris, one of them under the Eiffel Tower. You have less than four minutes.',
    steps: (() => {
      const ring = cityCircuit('paris');
      const n = ring.length;
      const pick = (t: number) => ring[Math.floor(t * n) % n];
      return [
        { kind: 'collect', ...at('paris'), mount: { vehicle: 'banshee', ...at('paris', 6, 50) }, points: [pick(0.1), pick(0.32), pick(0.55), pick(0.8), landmark('paris')], item: 'bomb', vehicle: 'any', timeLimit: 230, hour: 21, hunters: { vehicle: 'cruiser', count: 1, total: 4 }, label: 'Defuse the five bombs', say: [V, 'Five gifts for Paris. Tick, tick, tick.'] },
        { kind: 'eliminate', ...landmark('paris'), count: 5, boss: 'The Bombmaker', label: 'Catch the Bombmaker' },
        { kind: 'lose-wanted', stars: 4, label: 'Escape Paris', say: [P, 'Interpol to all units: they are still at the tower.'] },
      ] as MissionStep[];
    })(),
    rewardCash: 32000, rewardRep: 95,
  },
  {
    id: 'm17', act: 4, actTitle: ACT4, title: 'Where Eagles Fall', cityId: 'zurich', locationName: 'Matterhorn, Swiss Alps',
    brief: 'Crane\'s jet is leaving the Alps with AURORA on board. Thread the peaks, break through his escort, bring it down.',
    steps: (() => {
      const c = peak('Matterhorn');
      const start = around(c, 900, 6, 2.2)[0];
      const rings = peakRings('Matterhorn', 430, 6, 50, 14);
      return [
        { kind: 'race', ...start, path: rings, laps: 1, vehicle: 'airplane', rivals: 3, rivalVehicle: 'airplane', hour: 8, label: 'Beat his pilots round the Matterhorn', say: [M, 'Whoever is first round the mountain gets the clean shot.'] },
        { kind: 'chase', ...c, vehicle: 'jetliner', path: around(c, 780, 12), label: 'Bring down Crane\'s jet', hunters: { vehicle: 'airplane', count: 2, total: 4 }, say: [V, 'You are shooting at MY plane? Do you know what it cost?'] },
      ] as MissionStep[];
    })(),
    rewardCash: 34000, rewardRep: 95,
  },
  {
    id: 'm18', act: 4, actTitle: ACT4, title: 'London Is Closed', cityId: 'london', locationName: 'Westminster, London',
    brief: 'Crane escaped. His banker has not. Tail him from Big Ben in the rain, and leave a city in lockdown behind you.',
    steps: [
      { kind: 'tail', ...at('london'), mount: { vehicle: 'sedan', ...at('london', 6, 60) }, vehicle: 'taxi', seconds: 50, hour: 23, weather: 'rain', label: 'Follow the black cab', say: [D, 'He is meeting Crane\'s launch director. Let him lead you there.'] },
      { kind: 'eliminate', ...landmark('london'), count: 6, boss: 'The Launch Director', label: 'Break up the meeting under Big Ben' },
      { kind: 'survive', ...at('london'), mount: { vehicle: 'cheetah', ...at('london', 10, 40) }, seconds: 75, hunters: { vehicle: 'interceptor', count: 3, total: 12 }, label: 'Outlast the lockdown', say: [P, 'London is closed. Nobody gets out.'] },
    ],
    rewardCash: 36000, rewardRep: 100,
  },

  // ======================= ACT V
  {
    id: 'm19', act: 5, actTitle: ACT5, title: 'Hurricane Landing', cityId: 'new-york', locationName: 'Atlantic Ocean, off New York',
    brief: 'A passenger jet, a hurricane, and fighters on both wings. Two hundred people on board. Bring them down safely.',
    steps: (() => {
      const h = harbour('new-york', 240);
      const c = at('new-york');
      const far = midway(c, h, Math.max(2.2, 2600 / Math.max(1, Math.hypot(h.x - c.x, h.z - c.z))));
      return [
        { kind: 'survive', ...far, mount: { vehicle: 'jetliner', ...far, alt: 190, heading: face(far, c) }, seconds: 45, weather: 'storm', hour: 4, hunters: { vehicle: 'airplane', count: 2, total: 5 }, label: 'Survive the hurricane', say: [M, 'This thing has guns? Kojo! What did you do to a passenger jet?'] },
        { kind: 'goto', x: c.x, z: c.z, radius: 900, landed: true, vehicle: 'aircraft', weather: 'storm', label: 'Land the jet by New York', say: [M, 'Any flat ground. Ease off, press Land, and pray.'] },
        { kind: 'goto', ...landmark('new-york'), label: 'Get to the Statue of Liberty', vehicle: 'any' },
      ] as MissionStep[];
    })(),
    rewardCash: 38000, rewardRep: 100,
  },
  {
    id: 'm20', act: 5, actTitle: ACT5, title: 'Canyon of No Return', cityId: 'las-vegas', locationName: 'Grand Canyon, USA',
    brief: 'Radar covers everything above the rim. So fly the whole Grand Canyon below it, with fighters on your tail.',
    steps: (() => {
      const m = canyonMount('Grand Canyon', 80);
      return [
        { kind: 'collect', x: m.x, z: m.z, mount: { vehicle: 'airplane', ...m }, points: canyonRings('Grand Canyon', 12, 30), item: 'ring', vehicle: 'aircraft', inOrder: true, hour: 18, hunters: { vehicle: 'airplane', count: 2, total: 4 }, label: 'Fly the Grand Canyon', say: [M, 'Ninety metres of rock on each side. Don\'t sneeze.'] },
        { kind: 'fight', x: m.x, z: m.z, hunters: { vehicle: 'airplane', count: 2, total: 3 }, label: 'Turn and fight' },
      ] as MissionStep[];
    })(),
    rewardCash: 36000, rewardRep: 100,
  },
  {
    id: 'm21', act: 5, actTitle: ACT5, title: 'Heart of the Amazon', cityId: 'manaus', locationName: 'Amazon River, Brazil',
    brief: 'Crane builds his rocket engines deep in the jungle. Go up the river by boat, find the parts, and burn the camp.',
    steps: (() => {
      const h = harbour('manaus', 18);
      const camp = at('manaus', 420, -420);
      return [
        { kind: 'fight', ...h, mount: { vehicle: 'boat', ...h }, hunters: { vehicle: 'boat', count: 2, total: 5 }, hour: 6, weather: 'rain', label: 'Clear the river patrol', say: [K, 'Crocodiles! Piranhas! Men with guns! I am staying in the hotel.'] },
        { kind: 'destroy', ...camp, targets: around(camp, 70, 4, 0.8), vehicle: 'trotro', what: 'engine trucks', label: 'Burn the jungle camp', hunters: { vehicle: 'cruiser', count: 1, total: 3 } },
        { kind: 'eliminate', ...camp, count: 5, boss: 'The Colonel', label: 'Defeat the Colonel' },
      ] as MissionStep[];
    })(),
    rewardCash: 40000, rewardRep: 105,
  },
  {
    id: 'm22', act: 5, actTitle: ACT5, title: 'Carnival of Bullets', cityId: 'rio', locationName: 'Rio de Janeiro, Brazil',
    brief: 'Dr. Owusu drives AURORA\'s twin across Rio in a minibus. Everyone wants it. You are the escort.',
    steps: [
      { kind: 'escort', ...at('rio'), mount: { vehicle: 'banshee', ...at('rio', 6, 46) }, vehicle: 'trotro', path: [...cityCircuit('rio'), cityCircuit('rio')[0]], hour: 19, hunters: { vehicle: 'superbike', count: 2, total: 9 }, label: 'Protect the minibus', say: [D, 'I have never driven a bus. Or anything. Stay close!'] },
      { kind: 'defend', ...landmark('rio'), waves: 3, count: 5, boss: 'Rei do Morro', label: 'Make a stand at Christ the Redeemer' },
    ],
    rewardCash: 42000, rewardRep: 110,
  },
  {
    id: 'm23', act: 5, actTitle: ACT5, title: 'Countdown at the Cape', cityId: 'cape-canaveral', locationName: 'Cape Canaveral, USA',
    brief: 'Crane has launched. The only other rocket on Earth is on the next pad, and it is being shelled.',
    steps: [
      { kind: 'destroy', ...at('cape-canaveral'), mount: { vehicle: 'cruiser', ...at('cape-canaveral', -60, 150) }, targets: around(at('cape-canaveral'), 120, 4, 0.8), vehicle: 'interceptor', what: 'missile cars', barrage: 'missiles', hour: 5, label: 'Destroy the missile cars', say: [V, 'See you in orbit, driver. Or not.'] },
      { kind: 'defend', ...at('cape-canaveral', 35, 30), waves: 2, count: 5, label: 'Protect the rocket while it fuels' },
      { kind: 'goto', ...at('cape-canaveral', 35, 15), label: 'Board the rocket', vehicle: 'rocket', timeLimit: 90, say: [D, 'Get in and hold the launch button. You will dock with the space station.'] },
      { kind: 'space', realm: 'iss', label: 'Ride the rocket into orbit' },
    ],
    rewardCash: 50000, rewardRep: 120,
  },

  // ======================= ACT VI
  {
    id: 'm24', act: 6, actTitle: ACT6, title: 'Four Hundred Kilometres Up', cityId: 'iss', locationName: 'International Space Station',
    brief: 'Crane\'s crew has taken the station. No gravity, no way out, and they are coming through both ends of the module.',
    steps: [
      { kind: 'defend', x: 0, z: -4, waves: 2, count: 3, realm: 'iss', label: 'Take back the station', say: [D, 'Careful what you hit. There is only one wall between you and space.'] },
      { kind: 'goto', x: 0, z: 6.8, radius: 3, realm: 'iss', label: 'Get to the airlock and use it', vehicle: 'foot' },
      { kind: 'space', realm: 'moon', label: 'Fly to the Moon', say: [V, 'Follow me, then. It is a lovely place to be buried.'] },
    ],
    rewardCash: 50000, rewardRep: 120,
  },
  {
    id: 'm25', act: 6, actTitle: ACT6, title: 'Meteor Run', cityId: 'moon-tranquility', locationName: 'Sea of Tranquility, the Moon',
    brief: 'Crane pulls rocks out of the sky and drops them on you. Cross the Moon in a rover while it is being bombed.',
    steps: [
      { kind: 'goto', ...moon('moon-artemis'), realm: 'moon', mount: { vehicle: 'rover', ...moon('moon-tranquility', 12, 14), heading: face(moon('moon-tranquility'), moon('moon-artemis')) }, label: 'Drive to Artemis dome', vehicle: 'rover', barrage: 'meteors', timeLimit: 150, say: [D, 'Rocks that size at that speed... don\'t stop. Whatever you do, don\'t stop.'] },
      { kind: 'goto', ...moon('moon-xenon'), realm: 'moon', label: 'Cross the basin to Xenon', vehicle: 'rover', barrage: 'meteors', hunters: { vehicle: 'ufo', count: 2, total: 4 }, timeLimit: 200, say: [M, 'Er. Those are flying saucers. Nobody told me about flying saucers.'] },
      { kind: 'defend', ...moon('moon-xenon', 0, 30), realm: 'moon', waves: 2, count: 4, label: 'Defend Xenon with the locals' },
    ],
    rewardCash: 60000, rewardRep: 130,
  },
  {
    id: 'm26', act: 6, actTitle: ACT6, title: 'Saucer War', cityId: 'moon-xenon', locationName: 'Xenon, the Moon',
    brief: 'The people of Xenon lend you a flying saucer. Crane has six. It is the first battle ever fought over the Moon.',
    steps: [
      { kind: 'race', ...moon('moon-xenon'), realm: 'moon', path: around({ x: 120, z: -60 }, 420, 8).map((p) => ({ ...p, alt: 30 })), laps: 1, vehicle: 'ufo', rivals: 2, rivalVehicle: 'ufo', label: 'Prove you can fly it', say: [M, 'Alien steering. No wings, no rules. I am so jealous.'] },
      { kind: 'fight', x: 120, z: -60, realm: 'moon', hunters: { vehicle: 'ufo', count: 3, total: 6 }, label: 'Win the saucer battle', say: [V, 'All ships. Swat that thing out of my sky.'] },
    ],
    rewardCash: 70000, rewardRep: 140,
  },
  {
    id: 'm27', act: 6, actTitle: ACT6, title: 'Crane Falls', cityId: 'moon-tycho-spaceport', locationName: 'Tycho Spaceport, the Moon',
    brief: 'Viktor Crane, his last men, and AURORA, already aimed at Earth. 384,000 kilometres from home. End it.',
    steps: [
      { kind: 'defend', ...moon('moon-tycho-spaceport', 0, -20), realm: 'moon', waves: 2, count: 4, label: 'Break through his guards', say: [V, 'You are a TAXI DRIVER! How are you on the MOON?'] },
      { kind: 'eliminate', ...moon('moon-tycho-spaceport', 0, -20), count: 4, boss: 'Viktor Crane', realm: 'moon', barrage: 'meteors', label: 'Defeat Viktor Crane' },
      { kind: 'goto', ...moon('moon-tycho-spaceport', -2, -34), realm: 'moon', label: 'Take back AURORA', vehicle: 'foot', say: [D, 'No... he already fired it. There is a swarm on its way to Earth. Come home. NOW.'] },
      { kind: 'goto', x: -2, z: 446, realm: 'moon', label: 'Run to the rocket', vehicle: 'rocket', timeLimit: 90, barrage: 'meteors' },
      { kind: 'space', realm: 'earth', label: 'Race the meteors home' },
    ],
    rewardCash: 90000, rewardRep: 160,
  },
  {
    id: 'm28', act: 6, actTitle: ACT6, title: 'The Sky Is Falling', cityId: 'accra', locationName: 'Accra, Ghana',
    brief: 'The swarm is here. Switch on four AURORA beacons across a city under fire and turn the sky around.',
    steps: [
      { kind: 'collect', ...ACCRA_BLACKSTAR, mount: { vehicle: 'cheetah', x: ACCRA_BLACKSTAR.x - 8, z: ACCRA_BLACKSTAR.z + 8 }, points: [ACCRA_OSU, ACCRA_MAKOLA, core(-148, 6), KOTOKA_APRON], item: 'beacon', vehicle: 'any', barrage: 'meteors', hour: 20, timeLimit: 260, label: 'Switch on the four beacons', say: [E, 'My son! The sky is on fire! Tell me you know how to fix it!'] },
      { kind: 'defend', ...SPACEPORT, waves: 3, count: 5, boss: 'Crane\'s Last General', barrage: 'meteors', label: 'Protect the control room', say: [D, 'Ninety seconds to turn them all. Don\'t let anyone through that door!'] },
      { kind: 'goto', ...ACCRA_BLACKSTAR, label: 'Drive home to Black Star Square', vehicle: 'any', hour: 6, weather: 'clear', say: [K, 'They are turning! They are all turning! ...So who is paying for my taxi?'] },
    ],
    rewardCash: 250000, rewardRep: 300,
  },
];

export const CAMPAIGN_LENGTH = CAMPAIGN.length;

// ---------------------------------------------------------------- jobs after the story
/** Big jobs all over the world once the story is done. */
const SIDE_CITIES = [
  'sydney', 'moscow', 'cape-town', 'istanbul', 'los-angeles', 'bangkok', 'madrid', 'mexico-city', 'seoul', 'casablanca', 'toronto', 'singapore',
  'buenos-aires', 'athens', 'shanghai', 'johannesburg', 'san-francisco', 'new-delhi', 'berlin', 'havana', 'jakarta', 'chicago', 'marrakech', 'melbourne',
  'lima', 'stockholm', 'dakar', 'miami', 'osaka', 'reykjavik', 'bogota', 'tehran', 'barcelona', 'honolulu', 'addis-ababa', 'vancouver', 'ho-chi-minh',
];
const SIDE_SEA = ['sydney', 'cape-town', 'miami', 'singapore', 'barcelona', 'honolulu', 'dakar', 'havana', 'lisbon', 'vancouver'];
const SIDE_PEAKS: Array<[string, string]> = [
  ['Mount Kilimanjaro', 'Tanzania'], ['Mount Fuji', 'Japan'], ['Aconcagua', 'Argentina'], ['Denali', 'Alaska'], ['K2', 'Karakoram'], ['Mont Blanc', 'France'], ['Table Mountain', 'South Africa'],
];
const SIDE_VOLCANOES: Array<[string, string]> = [
  ['Mount Etna', 'Italy'], ['Kilauea', 'Hawaii'], ['Popocatépetl', 'Mexico'], ['Cotopaxi', 'Ecuador'], ['Nyiragongo', 'DR Congo'], ['Vesuvius', 'Italy'],
];

const sideCache = new Map<number, CampaignMission>();
function sideMission(lvl: number): CampaignMission {
  const n = lvl - CAMPAIGN.length - 1;
  const kind = n % 12;
  const round = Math.floor(n / 12);
  const cid = SIDE_CITIES[(n * 5 + round) % SIDE_CITIES.length];
  const c = city(cid);
  const here = at(cid);
  const harder = Math.min(3, round);
  const hour = (n * 7) % 24;
  const base = { id: `side-${lvl}`, act: 7, actTitle: 'Legend Jobs', cityId: cid, locationName: `${c.name}, ${c.country ?? ''}`.replace(/, $/, ''), rewardCash: 12000 + n * 900, rewardRep: 45 + n };
  switch (kind) {
    case 0:
      return { ...base, title: `${c.name} Grand Prix`, brief: 'The best drivers in the city, three laps, one winner.', steps: [
        { kind: 'race', ...here, path: cityCircuit(cid), laps: 3, vehicle: 'cheetah', rivals: 4 + Math.min(1, harder), rivalVehicle: 'cheetah', hour, label: 'Win the race' },
      ] };
    case 1:
      return { ...base, title: `Convoy out of ${c.name}`, brief: 'Three armoured trucks and their escort are leaving town. They should not arrive.', steps: (() => {
        const loop = cityCircuit(cid);
        return [{ kind: 'destroy', ...loop[0], mount: { vehicle: 'superbike', ...at(cid, 6, 40) }, targets: loop.slice(0, 3), path: [...loop, ...loop, ...loop], vehicle: 'trotro', what: 'trucks', hour, hunters: { vehicle: 'cruiser', count: 2, total: 5 + harder }, label: 'Destroy the convoy' }, { kind: 'lose-wanted', stars: 3, label: 'Lose the police' }] as MissionStep[];
      })() };
    case 2: {
      const s = SIDE_SEA[(n + round) % SIDE_SEA.length];
      const cc = city(s);
      const sea = seaCircuit(s);
      return { ...base, cityId: s, locationName: `Off ${cc.name}, ${cc.country ?? ''}`, title: `${cc.name} Powerboat Cup`, brief: 'Two laps in open water. Mind the wake, and the people shooting afterwards.', steps: [
        { kind: 'race', ...sea[0], path: sea, laps: 2, vehicle: 'boat', rivals: 4, rivalVehicle: 'boat', hour, label: 'Win the boat race' },
        { kind: 'fight', ...sea[0], hunters: { vehicle: 'boat', count: 2, total: 4 + harder }, label: 'Fight off the bad losers' },
      ] };
    }
    case 3:
      return { ...base, title: `${c.name} Bomb Squad`, brief: 'Bombs all over the city and nobody else fast enough.', steps: [
        { kind: 'collect', ...here, mount: { vehicle: 'banshee', ...at(cid, 6, 50) }, points: cityCircuit(cid).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 5)) === 0).slice(0, 5), item: 'bomb', vehicle: 'any', timeLimit: 190 - harder * 10, hour, label: 'Defuse the bombs' },
      ] };
    case 4: {
      const [name, land] = SIDE_PEAKS[round % SIDE_PEAKS.length];
      const p = PEAKS.find((q) => q.name === name)!;
      const rings = peakRings(name, p.r * 0.85, 7, 45, 14);
      return { ...base, cityId: cid, locationName: `${name}, ${land}`, title: `Air Race: ${name}`, brief: 'Rings round a mountain, rivals on both wings.', steps: [
        { kind: 'race', ...rings[0], path: rings, laps: 1, vehicle: 'airplane', rivals: 3, rivalVehicle: 'airplane', hour: 8 + (n % 9), label: `Win the race round ${name}` },
        { kind: 'fight', ...rings[0], hunters: { vehicle: 'airplane', count: 2, total: 3 + harder }, label: 'Win the dogfight' },
      ] };
    }
    case 5:
      return { ...base, title: `Siege of ${c.name}`, brief: 'A gang wants the city. Hold the landmark until they give up.', steps: [
        { kind: 'defend', ...landmark(cid), waves: 3 + Math.min(1, harder), count: 5, boss: 'The Gang Leader', hour, label: 'Hold your ground' },
      ] };
    case 6:
      return { ...base, title: `Shadow over ${c.name}`, brief: 'Follow the courier unseen, then stop him.', steps: [
        { kind: 'tail', ...here, mount: { vehicle: 'sedan', ...at(cid, 6, 60) }, vehicle: 'sedan', seconds: 45, hour, weather: n % 2 ? 'rain' : 'clear', label: 'Follow the courier' },
        { kind: 'chase', ...here, vehicle: 'banshee', label: 'Stop the courier', hunters: { vehicle: 'superbike', count: 2, total: 4 + harder } },
      ] };
    case 7: {
      const [name, land] = SIDE_VOLCANOES[round % SIDE_VOLCANOES.length];
      const p = PEAKS.find((q) => q.name === name)!;
      const top = peak(name);
      // on dry land, however close the sea is
      const spots = around(top, p.r * 1.12, 5, 0.3).map((q) => {
        let r = q;
        for (let k = 0; k < 6 && isInWaterAt(r.x, r.z); k++) r = midway(r, top, 0.15);
        return r;
      });
      return { ...base, locationName: `${name}, ${land}`, title: `${name} Erupts`, brief: 'People are stranded on the slopes and the mountain is coming apart.', steps: [
        { kind: 'collect', ...peak(name), mount: { vehicle: 'cruiser', x: spots[0].x + 60, z: spots[0].z + 60 }, points: spots, item: 'person', vehicle: 'any', barrage: 'lava', timeLimit: 280, hour: 20, label: 'Rescue everyone' },
      ] };
    }
    case 8:
      return { ...base, title: `${c.name} Meteor Night`, brief: 'A stray swarm is coming down on the city. Switch on the beacons.', steps: [
        { kind: 'collect', ...here, mount: { vehicle: 'cheetah', ...at(cid, 6, 40) }, points: cityCircuit(cid).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 4)) === 0).slice(0, 4), item: 'beacon', vehicle: 'any', barrage: 'meteors', timeLimit: 200, hour: 22, label: 'Switch on the beacons' },
        { kind: 'survive', ...here, seconds: 30, barrage: 'meteors', label: 'Ride out the last of it' },
      ] };
    case 9:
      return { ...base, title: `${c.name} VIP`, brief: 'A witness crosses town in a minibus. Bring them through.', steps: [
        { kind: 'escort', ...here, mount: { vehicle: 'banshee', ...at(cid, 6, 46) }, vehicle: 'trotro', path: [...cityCircuit(cid), cityCircuit(cid)[0]], hour, hunters: { vehicle: 'superbike', count: 2, total: 7 + harder }, label: 'Protect the minibus' },
      ] };
    case 10: {
      const s = SIDE_SEA[(n * 3 + round) % SIDE_SEA.length];
      const cc = city(s);
      const h = harbour(s, 200);
      return { ...base, cityId: s, locationName: `Off ${cc.name}, ${cc.country ?? ''}`, title: `Smugglers of ${cc.name}`, brief: 'Two smuggling ships, a ring of guard boats, and you.', steps: [
        { kind: 'destroy', ...h, mount: { vehicle: 'boat', x: h.x, z: h.z + 150, heading: Math.PI }, targets: around(h, 90, 2, 0.7), vehicle: 'ship', what: 'ships', hour, hunters: { vehicle: 'boat', count: 2, total: 5 + harder }, label: 'Sink the smugglers' },
      ] };
    }
    default:
      return { ...base, title: `Get Out of ${c.name}`, brief: 'The car is stolen, the city is awake, and every siren is for you.', steps: [
        { kind: 'steal', ...at(cid, 12, 34), vehicle: 'banshee', color: 0x111827, wanted: 4, hour, label: 'Steal the marked car' },
        { kind: 'survive', ...here, seconds: 60 + harder * 10, hunters: { vehicle: 'interceptor', count: 3, total: 12 }, label: 'Keep moving' },
        { kind: 'lose-wanted', stars: 3, label: 'Lose the police' },
      ] };
  }
}

export function getCampaignMission(level: number): CampaignMission {
  const lvl = Math.max(1, Math.floor(level));
  if (lvl <= CAMPAIGN.length) return CAMPAIGN[lvl - 1];
  let m = sideCache.get(lvl);
  if (!m) sideCache.set(lvl, (m = sideMission(lvl)));
  return m;
}

/** Where a step happens (for waypoints and the map), or null for steps that have no place. */
export function stepTarget(step: MissionStep): Pt | null {
  if (step.kind === 'lose-wanted' || step.kind === 'space') return null;
  return { x: step.x, z: step.z };
}

/** A fair time for a mission, in seconds: what the time medal is measured against. */
export function parTime(m: CampaignMission): number {
  let t = 20;
  let from: Pt | null = null;
  const speedOf = (st: MissionStep) => {
    const v = 'vehicle' in st ? st.vehicle : undefined;
    return v === 'aircraft' ? 55 : v === 'boat' ? 15 : v === 'foot' ? 4 : v === 'rover' ? 18 : 14;
  };
  const length = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);
  for (const st of m.steps) {
    const to = stepTarget(st);
    switch (st.kind) {
      case 'goto': t += from && to ? 12 + (Math.hypot(to.x - from.x, to.z - from.z) * 1.35) / speedOf(st) : 25; if (st.landed) t += 30; break;
      case 'steal': t += 20; break;
      case 'eliminate': t += 20 + st.count * 9 + (st.boss ? 20 : 0); break;
      case 'chase': t += 70; break;
      case 'lose-wanted': t += 20 + st.stars * 12; break;
      case 'space': t += 110; break;
      case 'race': t += 15 + (length([...st.path, st.path[0]]) * Math.max(1, st.laps)) / (st.vehicle === 'boat' ? 17 : st.vehicle === 'airplane' || st.vehicle === 'ufo' ? 55 : 22); break;
      case 'defend': t += 15 + st.waves * (12 + st.count * 7); break;
      case 'survive': t += st.seconds + 5; break;
      case 'fight': t += 25 + (st.hunters.total ?? st.hunters.count * 2) * 16; break;
      case 'destroy': t += 30 + st.targets.length * 16; break;
      case 'collect': t += 15 + (length([{ x: st.x, z: st.z }, ...st.points]) * 1.35) / (st.item === 'ring' ? 52 : 15); break;
      case 'tail': t += st.seconds + 12; break;
      case 'escort': t += 15 + length(st.path) / 11; break;
    }
    if (to) from = to;
  }
  return Math.round(t / 5) * 5;
}

const ACT_RANKS = ['Street Driver', 'Getaway Driver', 'Most Wanted', 'Desert Fox', 'Night Racer', 'World Famous', 'Spacefarer', 'Legend'];
export function campaignRank(level: number): string {
  const m = getCampaignMission(level);
  return ACT_RANKS[Math.min(ACT_RANKS.length - 1, m.act)];
}

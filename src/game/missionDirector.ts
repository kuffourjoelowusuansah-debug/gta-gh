// Runs the set pieces of a mission: rival racers, getaway cars, convoys, gunmen in cars, boats,
// planes and saucers, waves of attackers, falling meteors, things to collect and people to protect.
//
// The engine owns the world. It hands the director the few things it may touch (MissionHost) and
// asks it every step how the current objective is going.

import * as THREE from 'three';
import type { AirPt, MissionStep, Pt } from './campaign';
import { cityCircuit } from './campaign';
import type { Fx } from './fx';
import { roadsWithin, WORLD_CITIES } from './worldLogic';
import type { ScriptedRole, VehicleKind, VehicleState, WorldRealm } from './types';

export interface MissionHost {
  realm: () => WorldRealm;
  player: { x: number; y: number; z: number; heading: number; speed: number };
  driven: () => VehicleState | null;
  vehicle: (id: string | null) => VehicleState | null;
  groundY: (x: number, z: number) => number;
  inWater: (x: number, z: number) => boolean;
  /** True when a car-sized thing fits here. */
  isClear: (x: number, z: number, r: number) => boolean;
  spawnVehicle: (kind: VehicleKind, x: number, z: number, o: { role: ScriptedRole; color?: number; heading?: number; y?: number; driver?: boolean; health?: number }) => VehicleState;
  removeVehicle: (id: string) => void;
  /** Put the player at the controls of a vehicle. */
  seat: (v: VehicleState) => void;
  spawnEnemies: (x: number, z: number, count: number, boss: string | undefined, spread: number) => void;
  enemiesLeft: () => number;
  boss: () => { name: string; hp: number; maxHp: number } | null;
  shoot: (x: number, y: number, z: number, tx: number, ty: number, tz: number, speed: number, dmg: number, spread: number) => void;
  /** An explosion that hurts whoever is near it. */
  blast: (x: number, y: number, z: number, power: number, playerDamage: number) => void;
  drive: (v: VehicleState, throttle: number, steer: number, dt: number) => void;
  float: (v: VehicleState, steer: number, dt: number) => void;
  banner: (text: string, seconds?: number) => void;
  chime: () => void;
  add: (o: THREE.Object3D) => void;
  fx: Fx;
}

export type Verdict = 'on' | 'done' | { fail: string };

interface Follower {
  path: AirPt[];
  closed: boolean;
  idx: number;
  lane: number;
  /** Corners passed in all. */
  passed: number;
  finished: boolean;
}

interface HunterState {
  fire: number;
  burst: number;
  stuck: number;
  orbit: number;
  dead: number;
}

interface Falling {
  x: number;
  z: number;
  t: number;
  mesh: THREE.Object3D;
  ring: THREE.Mesh;
  fromX: number;
  fromZ: number;
}

const HUNTER_COLORS = [0x111827, 0x7f1d1d, 0x1f2937, 0x3f3f46];
const RIVAL_COLORS = [0x1d4ed8, 0xf59e0b, 0x16a34a, 0xdb2777, 0xe5e7eb];
const _v = new THREE.Vector3();

const wrap = (a: number) => {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const turn = (from: number, to: number, max: number) => from + THREE.MathUtils.clamp(wrap(to - from), -max, max);
const damp = THREE.MathUtils.damp;
const isAir = (v: VehicleState) => Boolean(v.spec.isAircraft || v.spec.spacecraftRole === 'ufo');
const alive = (v: VehicleState | null | undefined): v is VehicleState & { live?: true } => Boolean(v && !v.destroyed && (!v.hasDriver || !v.driverEliminated));

/** Even corners no more than `gap` apart, so long straights still have checkpoints. */
export function resample(path: AirPt[], gap: number, closed: boolean): AirPt[] {
  const out: AirPt[] = [];
  const n = closed ? path.length : path.length - 1;
  for (let i = 0; i < n; i++) {
    const a = path[i];
    const b = path[(i + 1) % path.length];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const k = Math.max(1, Math.round(d / gap));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, alt: a.alt === undefined ? undefined : a.alt + ((b.alt ?? a.alt) - a.alt) * t });
    }
  }
  if (!closed) out.push(path[path.length - 1]);
  return out;
}

export class MissionDirector {
  private st: MissionStep | null = null;
  private followers = new Map<string, Follower>();
  private hunters = new Map<string, HunterState>();
  private owned = new Set<string>();
  private huntersLeft = 0;
  private hunterTimer = 0;
  private downed = 0;
  private time = 0;
  private mainId: string | null = null;
  // race
  private gates: AirPt[] = [];
  private gate = 0;
  private gateTotal = 0;
  private countdown = 0;
  private place = 1;
  private finishedRivals = 0;
  // waves
  private wave = 0;
  private waveWait = 0;
  private awayFor = 0;
  // collect
  private items: Array<{ p: AirPt; mesh: THREE.Object3D; got: boolean; y: number }> = [];
  private marker: THREE.Object3D | null = null;
  // tail
  private suspicion = 0;
  // barrage
  private falling: Falling[] = [];
  private barrageTimer = 0;
  private blasts: Array<{ t: number; x: number; y: number; z: number; p: number }> = [];
  private targetIds: string[] = [];
  private bossHalf = false;
  private seed = 1;

  constructor(private host: MissionHost) {}

  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** Everything the last step put in the world goes, except a vehicle the player is sitting in. */
  clear() {
    for (const id of this.owned) {
      const v = this.host.vehicle(id);
      if (v?.isPlayerDriven) {
        v.scripted = 'marked';
        continue;
      }
      this.host.removeVehicle(id);
    }
    this.owned.clear();
    this.followers.clear();
    this.hunters.clear();
    this.targetIds = [];
    this.mainId = null;
    for (const it of this.items) dispose(it.mesh);
    this.items = [];
    if (this.marker) dispose(this.marker);
    this.marker = null;
    for (const f of this.falling) {
      dispose(f.mesh);
      dispose(f.ring);
    }
    this.falling = [];
    this.blasts = [];
    this.st = null;
  }

  // ------------------------------------------------------------ starting a step
  begin(st: MissionStep) {
    this.clear();
    this.st = st;
    this.seed = 1 + Math.floor(Math.abs(('x' in st ? st.x : 3) * 7 + st.label.length * 131)) % 2147483000;
    this.time = 0;
    this.downed = 0;
    this.hunterTimer = 3;
    this.barrageTimer = 2.5;
    this.wave = 0;
    this.waveWait = 0;
    this.awayFor = 0;
    this.suspicion = 0;
    this.bossHalf = false;
    this.countdown = 0;
    const h = st.kind === 'fight' ? st.hunters : st.hunters;
    this.huntersLeft = h ? h.total ?? h.count * 2 : 0;

    if (st.mount) {
      const m = st.mount;
      const g = this.host.inWater(m.x, m.z) ? 0 : this.host.groundY(m.x, m.z);
      const v = this.host.spawnVehicle(m.vehicle, m.x, m.z, { role: 'marked', color: m.color, heading: m.heading ?? ('x' in st ? Math.atan2(st.x - m.x, st.z - m.z) : 0), y: m.alt === undefined ? undefined : g + m.alt, health: 420 });
      if (m.alt !== undefined) v.speed = v.spec.spacecraftRole === 'ufo' ? 20 : v.spec.maxSpeed * 0.62;
      this.host.seat(v);
    }

    switch (st.kind) {
      case 'race':
        this.startRace(st);
        break;
      case 'chase': {
        const path = st.path ?? this.localLoop(st);
        const f = this.follow(resample(path, 70, true), true, st);
        // a head start, so there is something to chase
        const me = this.host.player;
        let best = f.idx;
        for (let k = 0; k < f.path.length; k++) {
          const d = Math.hypot(f.path[k].x - me.x, f.path[k].z - me.z);
          if (d > 45 && d < 110) best = k;
        }
        const p = f.path[best];
        f.idx = (best + 1) % f.path.length;
        const v = this.spawn(st.vehicle, p, 'runner', 0x7f1d1d, this.aim(p, f), st.vehicle === 'jetliner' ? 700 : 420, true);
        if (st.vehicle === 'jetliner' || st.vehicle === 'airplane') v.y = this.host.groundY(p.x, p.z) + 130;
        this.followers.set(v.id, f);
        this.mainId = v.id;
        break;
      }
      case 'tail': {
        const f = this.follow(resample(st.path ?? this.localLoop(st), 60, true), true, st);
        const p = f.path[f.idx];
        f.idx = (f.idx + 1) % f.path.length;
        const v = this.spawn(st.vehicle, p, 'runner', undefined, this.aim(p, f), 420, true);
        this.followers.set(v.id, f);
        this.mainId = v.id;
        break;
      }
      case 'escort': {
        const f = this.follow(resample(st.path, 60, false), false, st);
        f.idx = 1;
        const p = f.path[0];
        const v = this.spawn(st.vehicle, p, 'ally', 0xf8fafc, this.aim(p, f), 600, true);
        this.followers.set(v.id, f);
        this.mainId = v.id;
        break;
      }
      case 'destroy': {
        const path = st.path ? resample(st.path, 60, false) : null;
        st.targets.forEach((t, i) => {
          const water = st.vehicle === 'ship' || st.vehicle === 'boat';
          const p = path || water ? t : this.clearSpot(t.x, t.z, 0, 30) ?? t;
          const v = this.spawn(st.vehicle, p, 'target', path ? 0x3f4a3c : 0xb45309, path ? this.aimAt(p, path[Math.min(path.length - 1, 1)]) : i, st.vehicle === 'ship' ? 420 : 210, Boolean(path));
          this.targetIds.push(v.id);
          if (path) {
            const f = this.follow(path, false, p);
            f.idx = Math.min(path.length - 1, f.idx + 1);
            this.followers.set(v.id, f);
          }
        });
        break;
      }
      case 'collect': {
        for (const p of st.points) {
          const g = this.host.inWater(p.x, p.z) ? 0 : this.host.groundY(p.x, p.z);
          const q = p.alt === undefined && st.item !== 'ring' ? { ...p, ...(this.clearSpot(p.x, p.z, 0, 26) ?? p) } : p;
          const mesh = itemMesh(st.item);
          const y = p.alt !== undefined ? g + p.alt : this.host.inWater(q.x, q.z) ? 0 : this.host.groundY(q.x, q.z);
          mesh.position.set(q.x, y, q.z);
          this.host.add(mesh);
          this.items.push({ p: q, mesh, got: false, y });
        }
        if (st.item === 'ring') this.faceRings(st.points);
        break;
      }
      case 'defend':
        this.waveWait = 2.5;
        break;
    }
  }

  private faceRings(pts: AirPt[]) {
    this.items.forEach((it, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      it.mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    });
  }

  private startRace(st: Extract<MissionStep, { kind: 'race' }>) {
    const air = st.vehicle === 'airplane' || st.vehicle === 'ufo';
    const closed = true;
    this.gates = resample(st.path, air ? 600 : st.vehicle === 'boat' ? 170 : 110, closed);
    const start = this.gates[0];
    const next = this.gates[1];
    const heading = Math.atan2(next.x - start.x, next.z - start.z);
    const g = (x: number, z: number) => (this.host.inWater(x, z) ? 0 : this.host.groundY(x, z));
    const grid = (i: number) => {
      const side = i % 2 ? 1 : -1;
      const wide = air ? 26 : st.vehicle === 'boat' ? 6 : 2.7;
      const back = Math.floor(i / 2) * (air ? 46 : 9);
      return { x: start.x + Math.cos(heading) * side * wide - Math.sin(heading) * back, z: start.z - Math.sin(heading) * side * wide - Math.cos(heading) * back };
    };
    // you start at the back of the grid: more people to pass
    const mine = grid(st.rivals);
    const you = this.host.spawnVehicle(st.vehicle, mine.x, mine.z, { role: 'marked', color: 0xdc2626, heading, y: air ? g(mine.x, mine.z) + (start.alt ?? 60) : undefined, health: 420 });
    this.host.seat(you);
    const path = resample(this.gates, air ? 220 : 55, true);
    for (let i = 0; i < st.rivals; i++) {
      const p = grid(i);
      const v = this.spawn(st.rivalVehicle ?? st.vehicle, p, 'rival', RIVAL_COLORS[i % RIVAL_COLORS.length], heading, 420, true);
      if (air) v.y = g(p.x, p.z) + (start.alt ?? 60);
      this.followers.set(v.id, { path, closed: true, idx: 1, lane: (i % 2 ? 1 : -1) * (air ? 18 : 2.4), passed: 0, finished: false });
    }
    this.gate = 1;
    this.gateTotal = this.gates.length * Math.max(1, st.laps);
    this.finishedRivals = 0;
    this.place = st.rivals + 1;
    this.countdown = 3.6;
    this.marker = air ? itemMesh('ring') : gateMesh(st.vehicle === 'boat' ? 15 : 9);
    this.host.add(this.marker);
    this.placeMarker();
  }

  private placeMarker() {
    if (!this.marker) return;
    const p = this.gates[this.gate % this.gates.length];
    const q = this.gates[(this.gate + 1) % this.gates.length];
    const g = this.host.inWater(p.x, p.z) ? 0 : this.host.groundY(p.x, p.z);
    this.marker.position.set(p.x, g + (p.alt ?? 0), p.z);
    this.marker.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  }

  // ------------------------------------------------------------ helpers
  private localLoop(p: Pt): Pt[] {
    if (this.host.realm() === 'earth') {
      let best: { id: string; x: number; z: number } | null = null;
      let bd = 700;
      for (const c of WORLD_CITIES) {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      if (best) return cityCircuit(best.id);
    }
    return Array.from({ length: 12 }, (_, i) => ({ x: p.x + Math.sin((i / 12) * 6.283) * 200, z: p.z + Math.cos((i / 12) * 6.283) * 200 }));
  }

  /** A path, joined at the corner nearest to a point. */
  private follow(path: AirPt[], closed: boolean, near: Pt): Follower {
    let idx = 0;
    let bd = Infinity;
    path.forEach((q, i) => {
      const d = Math.hypot(q.x - near.x, q.z - near.z);
      if (d < bd) {
        bd = d;
        idx = i;
      }
    });
    return { path, closed, idx, lane: 2.4, passed: 0, finished: false };
  }
  private aim(p: Pt, f: Follower) {
    return this.aimAt(p, f.path[f.idx]);
  }
  private aimAt(p: Pt, q: Pt) {
    return Math.atan2(q.x - p.x, q.z - p.z);
  }

  private spawn(kind: VehicleKind, p: Pt, role: ScriptedRole, color: number | undefined, heading: number, health: number, driver = false) {
    const v = this.host.spawnVehicle(kind, p.x, p.z, { role, color, heading, health, driver });
    this.owned.add(v.id);
    return v;
  }

  /** Somewhere a car fits, between rMin and rMax of a point. */
  private clearSpot(x: number, z: number, rMin: number, rMax: number, water = false): Pt | null {
    if (rMin === 0 && this.host.isClear(x, z, 2.6) && this.host.inWater(x, z) === water) return { x, z };
    // the street first
    if (!water && this.host.realm() === 'earth') {
      const roads = roadsWithin(x, z, rMax).slice(0, 40);
      for (let i = 0; i < roads.length; i++) {
        const r = roads[Math.floor(this.rnd() * roads.length)];
        const t = this.rnd();
        const q = { x: r.x1 + (r.x2 - r.x1) * t, z: r.z1 + (r.z2 - r.z1) * t };
        const d = Math.hypot(q.x - x, q.z - z);
        if (d >= rMin && d <= rMax && this.host.isClear(q.x, q.z, 2.6) && !this.host.inWater(q.x, q.z)) return q;
      }
    }
    for (let i = 0; i < 40; i++) {
      const a = this.rnd() * 6.283;
      const r = rMin + this.rnd() * (rMax - rMin);
      const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      if (this.host.isClear(q.x, q.z, 2.6) && this.host.inWater(q.x, q.z) === water) return q;
    }
    return null;
  }

  // ------------------------------------------------------------ each step of the clock
  update(dt: number): Verdict {
    const st = this.st;
    if (!st) return 'on';
    this.time += dt;
    this.stepHunterSpawns(dt);
    this.stepBarrage(dt);
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t -= dt;
      if (b.t <= 0) {
        this.blasts.splice(i, 1);
        this.host.blast(b.x, b.y, b.z, b.p, 18);
      }
    }
    const P = this.host.player;
    const me = this.host.driven();

    switch (st.kind) {
      case 'race': {
        if (this.countdown > 0) {
          const before = Math.ceil(this.countdown);
          this.countdown -= dt;
          if (me) {
            me.speed = st.vehicle === 'airplane' ? me.spec.maxSpeed * 0.6 : 0;
            me.lateralVel = 0;
            if (st.vehicle === 'airplane') {
              // hold formation until the start
              me.x -= Math.sin(me.heading) * me.speed * dt;
              me.z -= Math.cos(me.heading) * me.speed * dt;
            }
          }
          const now = Math.ceil(this.countdown);
          if (now !== before) {
            this.host.chime();
            this.host.banner(now > 0 && now <= 3 ? String(now) : 'GO', 0.8);
          }
          return 'on';
        }
        const p = this.gates[this.gate % this.gates.length];
        const g = this.host.inWater(p.x, p.z) ? 0 : this.host.groundY(p.x, p.z);
        const r = st.vehicle === 'airplane' ? 46 : st.vehicle === 'ufo' ? 34 : st.vehicle === 'boat' ? 26 : 17;
        if (Math.hypot(P.x - p.x, P.z - p.z) < r && (p.alt === undefined || Math.abs(P.y - g - p.alt) < 60)) {
          this.gate++;
          this.host.chime();
          this.placeMarker();
          if (this.gate > this.gateTotal) return this.finishedRivals === 0 ? 'done' : { fail: 'YOU LOST THE RACE' };
          if (this.gate === this.gateTotal) this.host.banner('LAST CORNER', 1.4);
          else if ((this.gate - 1) % this.gates.length === 0) this.host.banner(`LAP ${Math.floor((this.gate - 1) / this.gates.length) + 1}`, 1.6);
        }
        const mine = this.playerProgress();
        this.place = 1;
        for (const [id, f] of this.followers) {
          const v = this.host.vehicle(id);
          if (!alive(v)) continue;
          if (this.rivalProgress(v, f) > mine) this.place++;
        }
        if (this.finishedRivals > 0) return { fail: 'YOU LOST THE RACE' };
        return 'on';
      }
      case 'chase': {
        const v = this.host.vehicle(this.mainId);
        if (!alive(v) || v.isPlayerDriven) return 'done';
        const d = Math.hypot(v.x - P.x, v.z - P.z);
        this.awayFor = d > (isAir(v) ? 2600 : 520) ? this.awayFor + dt : 0;
        if (v.health < 150 && Math.random() < 0.5) this.host.fx.emit('smoke', v.x, v.y + 1, v.z, 0, 3, 0, { size: 0.8, grow: 2.4, life: 1.8, color: 0x26221f, alpha: 0.6, heat: 0.4 });
        return this.awayFor > 9 ? { fail: 'THEY GOT AWAY' } : 'on';
      }
      case 'tail': {
        const v = this.host.vehicle(this.mainId);
        if (!alive(v)) return { fail: 'YOU WERE ONLY MEANT TO FOLLOW' };
        const d = Math.hypot(v.x - P.x, v.z - P.z);
        const rate = d < 17 ? 0.34 : d > 170 ? 0.22 : d > 120 ? 0.08 : -0.12;
        this.suspicion = THREE.MathUtils.clamp(this.suspicion + rate * dt, 0, 1);
        if (this.suspicion >= 1) return { fail: d < 60 ? 'HE SAW YOU' : 'YOU LOST HIM' };
        return this.time >= st.seconds ? 'done' : 'on';
      }
      case 'escort': {
        const v = this.host.vehicle(this.mainId);
        if (!alive(v)) return { fail: 'YOU LOST THE ONE YOU WERE PROTECTING' };
        const f = this.followers.get(v.id);
        return f?.finished ? 'done' : 'on';
      }
      case 'destroy': {
        const left = this.targetIds.filter((id) => alive(this.host.vehicle(id)));
        if (st.path && left.every((id) => this.followers.get(id)?.finished)) return left.length ? { fail: 'THE CONVOY GOT THROUGH' } : 'done';
        return left.length ? 'on' : 'done';
      }
      case 'fight':
        return this.huntersLeft === 0 && this.liveHunters() === 0 ? 'done' : 'on';
      case 'survive':
        return this.time >= st.seconds ? 'done' : 'on';
      case 'collect':
        return this.stepCollect(st, dt, P, me);
      case 'defend': {
        if (this.waveWait > 0) {
          // nobody attacks an empty camp: the first wave waits until you get there
          if (this.wave > 0 || Math.hypot(P.x - st.x, P.z - st.z) < 80) this.waveWait -= dt;
          if (this.waveWait <= 0) {
            this.wave++;
            const last = this.wave === st.waves;
            this.host.spawnEnemies(st.x, st.z, st.count, last ? st.boss : undefined, this.host.realm() === 'iss' ? 5 : 40);
            this.host.banner(last && st.boss ? `${st.boss.toUpperCase()} IS HERE` : st.waves > 1 ? `WAVE ${this.wave} OF ${st.waves}` : 'HERE THEY COME', 2.2);
            this.host.chime();
          }
          return 'on';
        }
        this.awayFor = Math.hypot(P.x - st.x, P.z - st.z) > 150 ? this.awayFor + dt : 0;
        if (this.awayFor > 1 && this.awayFor < 1 + dt * 1.5) this.host.banner('GO BACK AND DEFEND IT', 3);
        if (this.awayFor > 14) return { fail: 'YOU LEFT YOUR POST' };
        if (this.host.enemiesLeft() > 0) return 'on';
        if (this.wave >= st.waves) return 'done';
        this.waveWait = 4;
        return 'on';
      }
      case 'eliminate': {
        // a boss calls for help when it goes badly
        const b = this.host.boss();
        if (b && !this.bossHalf && b.hp < b.maxHp * 0.5) {
          this.bossHalf = true;
          this.host.spawnEnemies(st.x, st.z, 3, undefined, this.host.realm() === 'iss' ? 5 : 32);
          this.host.banner(`${b.name.toUpperCase()} CALLS FOR HELP`, 2.4);
        }
        return 'on';
      }
      default:
        return 'on';
    }
  }

  private stepCollect(st: Extract<MissionStep, { kind: 'collect' }>, dt: number, P: MissionHost['player'], me: VehicleState | null): Verdict {
    let left = 0;
    let first = true;
    for (const it of this.items) {
      if (it.got) continue;
      left++;
      const isNext = !st.inOrder || first;
      if (st.item === 'ring') {
        setGlow(it.mesh, isNext && first ? 1 : 0.32);
      } else if (st.item === 'person') {
        it.mesh.rotation.y = Math.atan2(P.x - it.p.x, P.z - it.p.z);
      } else {
        const top = it.mesh.getObjectByName('spin');
        if (top) top.rotation.y += dt * 1.6;
      }
      const reach = st.item === 'ring' ? 30 : me ? (me.spec.isWatercraft ? 13 : 8) : 3.2;
      const d = Math.hypot(P.x - it.p.x, P.z - it.p.z);
      const okY = st.item !== 'ring' || Math.abs(P.y - it.y) < 34;
      if (isNext && d < reach && okY) {
        it.got = true;
        left--;
        this.host.chime();
        dispose(it.mesh);
        const got = this.items.filter((q) => q.got).length;
        const word = { ring: 'RING', bomb: 'BOMB DEFUSED', person: 'SAFE', crate: 'CRATE', beacon: 'BEACON ON' }[st.item];
        this.host.banner(`${word} ${got} OF ${this.items.length}`, 1.4);
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * 6.283;
          this.host.fx.emit('spark', it.p.x, it.y + 1.5, it.p.z, Math.cos(a) * 9, 5, Math.sin(a) * 9, { size: 0.1, grow: 0, life: 0.6, color: 0xbff7d8, alpha: 1 });
        }
      }
      first = false;
    }
    return left === 0 ? 'done' : 'on';
  }

  private playerProgress() {
    const p = this.gates[this.gate % this.gates.length];
    const q = this.gates[(this.gate - 1 + this.gates.length) % this.gates.length];
    const seg = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    const d = Math.hypot(this.host.player.x - p.x, this.host.player.z - p.z);
    return (this.gate - THREE.MathUtils.clamp(d / seg, 0, 1.2)) / this.gates.length;
  }
  private rivalProgress(v: VehicleState, f: Follower) {
    const p = f.path[f.idx];
    const q = f.path[(f.idx - 1 + f.path.length) % f.path.length];
    const seg = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    return (f.passed + 1 - THREE.MathUtils.clamp(Math.hypot(v.x - p.x, v.z - p.z) / seg, 0, 1.2)) / f.path.length;
  }

  // ------------------------------------------------------------ driving everyone else
  /** Moves one scripted vehicle. Called for each of them by the engine's vehicle step. */
  stepVehicle(v: VehicleState, dt: number) {
    switch (v.scripted) {
      case 'hunter':
        this.stepHunter(v, dt);
        return;
      case 'rival':
      case 'runner':
      case 'ally': {
        const f = this.followers.get(v.id);
        if (f) this.stepFollower(v, f, dt);
        return;
      }
      case 'target': {
        const f = this.followers.get(v.id);
        if (f) this.stepFollower(v, f, dt);
        else if (v.spec.isWatercraft) this.host.float(v, 0, dt);
        return;
      }
      default:
        if (v.spec.isWatercraft) this.host.float(v, 0, dt);
    }
  }

  private stepFollower(v: VehicleState, f: Follower, dt: number) {
    const st = this.st;
    const P = this.host.player;
    const d = Math.hypot(P.x - v.x, P.z - v.z);
    const air = isAir(v);
    const max = v.spec.maxSpeed;
    let want = max * 0.6;
    if (v.scripted === 'rival') {
      if (this.countdown > 0) return;
      // they race you, not the clock: easing off ahead, digging in behind
      const lead = (this.rivalProgress(v, f) - this.playerProgress()) * f.path.length;
      const nerve = 0.03 * ((v.id.charCodeAt(v.id.length - 1) % 5) - 2);
      want = max * (air ? 0.74 : v.spec.isWatercraft ? 0.86 : 0.66) * (1 + nerve + THREE.MathUtils.clamp(-lead * 0.045, -0.24, 0.26));
    } else if (v.scripted === 'runner') {
      if (st?.kind === 'tail') want = 11 + Math.sin(this.time * 0.4) * 2.5;
      else if (air) want = THREE.MathUtils.lerp(62, 42, THREE.MathUtils.clamp((d - 150) / 700, 0, 1));
      else want = THREE.MathUtils.lerp(29, 14, THREE.MathUtils.clamp((d - 40) / 130, 0, 1));
      if (st?.kind !== 'tail' && v.health < 160) want *= 0.8;
    } else if (v.scripted === 'ally') {
      // waits for you if you fall behind
      want = d > 95 ? 0 : 12.5;
    } else {
      want = f.finished ? 0 : d < 60 ? 17 : 13;
    }

    const p = f.path[f.idx];
    const q = f.path[(f.idx - 1 + f.path.length) % f.path.length];
    const seg = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    // keep to one side of the line
    const tx = p.x + ((p.z - q.z) / seg) * f.lane;
    const tz = p.z - ((p.x - q.x) / seg) * f.lane;
    const near = Math.hypot(tx - v.x, tz - v.z);
    if (near < (air ? 70 : Math.max(9, Math.abs(v.speed) * 0.45)) && !f.finished) {
      f.passed++;
      if (!f.closed && f.idx >= f.path.length - 1) f.finished = true;
      else f.idx = (f.idx + 1) % f.path.length;
      if (v.scripted === 'rival' && st?.kind === 'race' && f.passed >= f.path.length * Math.max(1, st.laps)) this.finishedRivals++;
    }
    const to = Math.atan2(tx - v.x, tz - v.z);
    const off = Math.abs(wrap(to - v.heading));
    if (!air) want *= 1 - Math.min(0.5, off * 0.45);
    if (f.finished) want = 0;
    v.speed = damp(v.speed, want, want < v.speed ? 1.8 : air ? 0.7 : 0.9, dt);
    const h0 = v.heading;
    v.heading = turn(v.heading, to, (air ? 0.75 : v.spec.isWatercraft ? 1.5 : 2.3) * dt * Math.min(1, 0.25 + Math.abs(v.speed) / 12));
    const yawRate = wrap(v.heading - h0) / Math.max(dt, 0.001);
    v.steerAngle = damp(v.steerAngle, THREE.MathUtils.clamp(yawRate * 0.5, -0.5, 0.5), 8, dt);
    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z += Math.cos(v.heading) * v.speed * dt;
    v.wheelSpin += (v.speed * dt) / 0.35;
    v.lateralVel = 0;
    if (air) {
      const g = Math.max(0, this.host.groundY(v.x, v.z));
      const ahead = Math.max(0, this.host.groundY(v.x + Math.sin(v.heading) * 90, v.z + Math.cos(v.heading) * 90));
      const alt = Math.max(g + (p.alt ?? 120), ahead + 28);
      const y0 = v.y;
      v.y = damp(v.y, alt, 0.9, dt);
      v.pitchAngle = damp(v.pitchAngle, THREE.MathUtils.clamp(-(v.y - y0) / Math.max(dt, 0.001) / 70, -0.4, 0.4), 3, dt);
      v.rollAngle = damp(v.rollAngle, THREE.MathUtils.clamp(-yawRate * 1.1, -0.9, 0.9), 2.5, dt);
    } else if (v.spec.isWatercraft) this.host.float(v, 0, dt);
  }

  private liveHunters() {
    let n = 0;
    for (const id of this.hunters.keys()) if (alive(this.host.vehicle(id))) n++;
    return n;
  }

  private stepHunterSpawns(dt: number) {
    const st = this.st!;
    // tidy up the ones you dealt with
    for (const [id, h] of this.hunters) {
      const v = this.host.vehicle(id);
      if (!v) {
        this.hunters.delete(id);
        continue;
      }
      if (alive(v)) continue;
      if (h.dead === 0) {
        this.downed++;
        v.scripted = undefined;
        this.hunterTimer = Math.max(this.hunterTimer, 2.2);
      }
      h.dead += dt;
      const d = Math.hypot(v.x - this.host.player.x, v.z - this.host.player.z);
      if (!v.isPlayerDriven && (h.dead > 25 || (h.dead > 6 && d > 160))) {
        this.host.removeVehicle(id);
        this.owned.delete(id);
        this.hunters.delete(id);
      }
    }
    const h = st.hunters;
    if (!h || this.huntersLeft <= 0) return;
    this.hunterTimer -= dt;
    if (this.hunterTimer > 0 || this.liveHunters() >= h.count) return;
    const P = this.host.player;
    const me = this.host.driven();
    const back = (me?.heading ?? P.heading) + Math.PI;
    const air = h.vehicle === 'airplane' || h.vehicle === 'ufo';
    const boat = h.vehicle === 'boat';
    let p: Pt | null = null;
    if (air) {
      const a = back + (this.rnd() - 0.5) * 1.6;
      p = { x: P.x + Math.sin(a) * (h.vehicle === 'ufo' ? 190 : 420), z: P.z + Math.cos(a) * (h.vehicle === 'ufo' ? 190 : 420) };
    } else {
      p = this.clearSpot(P.x, P.z, boat ? 90 : 60, boat ? 170 : 130, boat);
      if (!p && boat) p = this.clearSpot(P.x, P.z, 25, 90, true);
    }
    if (!p) {
      this.hunterTimer = 1.5;
      return;
    }
    this.huntersLeft--;
    this.hunterTimer = 1.6;
    const heading = Math.atan2(P.x - p.x, P.z - p.z);
    const police = h.vehicle === 'interceptor';
    const v = this.spawn(h.vehicle, p, 'hunter', police ? undefined : HUNTER_COLORS[this.downed % HUNTER_COLORS.length], heading, h.vehicle === 'airplane' || h.vehicle === 'ufo' ? 110 : h.vehicle === 'superbike' ? 80 : 150, !air);
    if (air) {
      v.y = Math.max(P.y + 20, this.host.groundY(p.x, p.z) + 40);
      v.speed = h.vehicle === 'ufo' ? 14 : 55;
    } else v.speed = boat ? 14 : 16;
    this.hunters.set(v.id, { fire: 1.5 + this.rnd() * 1.5, burst: 0, stuck: 0, orbit: this.rnd() * 6.283, dead: 0 });
  }

  /** Who the gunmen are after: whoever you protect, when you protect someone. */
  private prey(): { x: number; y: number; z: number; speed: number; heading: number; v: VehicleState | null; isAlly: boolean } {
    if (this.st?.kind === 'escort' && Math.sin(this.time * 0.35) > -0.35) {
      const a = this.host.vehicle(this.mainId);
      if (alive(a)) return { x: a.x, y: a.y, z: a.z, speed: a.speed, heading: a.heading, v: a, isAlly: true };
    }
    const me = this.host.driven();
    const P = this.host.player;
    return { x: P.x, y: P.y, z: P.z, speed: me?.speed ?? 0, heading: me?.heading ?? P.heading, v: me, isAlly: false };
  }

  private stepHunter(v: VehicleState, dt: number) {
    const h = this.hunters.get(v.id);
    if (!h) return;
    const T = this.prey();
    const dx = T.x - v.x;
    const dz = T.z - v.z;
    const d = Math.hypot(dx, dz);
    h.orbit += dt * 0.5;
    const plane = v.spec.isAircraft && v.spec.spacecraftRole !== 'ufo';

    if (plane) {
      // they swoop through your sights, then swing round behind for a shot
      const phase = (h.orbit * 0.8) % 6.283;
      const ahead = phase < 3.6 ? 190 : -150;
      const side = Math.sin(h.orbit * 1.7) * 85;
      const gx = T.x + Math.sin(T.heading) * ahead + Math.cos(T.heading) * side;
      const gz = T.z + Math.cos(T.heading) * ahead - Math.sin(T.heading) * side;
      const to = Math.atan2(gx - v.x, gz - v.z);
      const gd = Math.hypot(gx - v.x, gz - v.z);
      const h0 = v.heading;
      v.heading = turn(v.heading, to, 1.15 * dt);
      const yawRate = wrap(v.heading - h0) / Math.max(dt, 0.001);
      v.speed = damp(v.speed, THREE.MathUtils.clamp(Math.max(38, Math.abs(T.speed)) * (gd > 260 ? 1.35 : 1), 40, 96), 1.1, dt);
      v.x += Math.sin(v.heading) * v.speed * dt;
      v.z += Math.cos(v.heading) * v.speed * dt;
      const floor = Math.max(0, this.host.groundY(v.x, v.z), this.host.groundY(v.x + Math.sin(v.heading) * 80, v.z + Math.cos(v.heading) * 80)) + 22;
      const y0 = v.y;
      v.y = damp(v.y, Math.max(floor, T.y + Math.sin(h.orbit * 1.1) * 14), 1.1, dt);
      v.pitchAngle = damp(v.pitchAngle, THREE.MathUtils.clamp(-(v.y - y0) / Math.max(dt, 0.001) / 60, -0.5, 0.5), 3, dt);
      v.rollAngle = damp(v.rollAngle, THREE.MathUtils.clamp(-yawRate * 0.95, -1.1, 1.1), 3, dt);
      if (v.health < 60) this.host.fx.emit('smoke', v.x, v.y + 0.6, v.z, 0, 0.5, 0, { size: 0.9, grow: 2.6, life: 2.4, color: 0x2a2623, alpha: 0.65, heat: 0.2 });
    } else if (v.spec.spacecraftRole === 'ufo') {
      const a = h.orbit * 1.1;
      const gx = T.x + Math.sin(a) * 60;
      const gz = T.z + Math.cos(a) * 60;
      const to = Math.atan2(gx - v.x, gz - v.z);
      const gd = Math.hypot(gx - v.x, gz - v.z);
      v.speed = damp(v.speed, Math.min(58, 8 + gd * 0.75), 1.6, dt);
      const vx = Math.sin(to) * v.speed * dt;
      const vz = Math.cos(to) * v.speed * dt;
      v.x += vx;
      v.z += vz;
      v.heading = turn(v.heading, Math.atan2(dx, dz), 3 * dt);
      const flying = T.y - this.host.groundY(T.x, T.z) > 6;
      v.y = damp(v.y, Math.max(this.host.groundY(v.x, v.z) + 9, flying ? T.y + Math.sin(a * 1.7) * 10 : T.y + 12 + Math.sin(a * 2) * 3), 1.6, dt);
      v.rollAngle = damp(v.rollAngle, Math.sin(a * 2) * 0.25, 3, dt);
    } else if (v.spec.isWatercraft) {
      const a = h.orbit;
      const gx = T.x + Math.sin(a) * 24;
      const gz = T.z + Math.cos(a) * 24;
      const to = Math.atan2(gx - v.x, gz - v.z);
      v.heading = turn(v.heading, to, 1.25 * dt);
      v.speed = damp(v.speed, d > 60 ? 25 : 17, 0.9, dt);
      const nx = v.x + Math.sin(v.heading) * v.speed * dt;
      const nz = v.z + Math.cos(v.heading) * v.speed * dt;
      const lead = 9;
      if (this.host.inWater(nx + Math.sin(v.heading) * lead, nz + Math.cos(v.heading) * lead)) {
        v.x = nx;
        v.z = nz;
        h.stuck = 0;
      } else {
        // the bank is close: come about
        v.speed = damp(v.speed, 3, 4, dt);
        v.heading += 1.8 * dt;
        h.stuck += dt;
      }
      this.host.float(v, 0, dt);
    } else {
      // Beside you, not into the back of you
      const side = Math.sin(h.orbit) > 0 ? 3.4 : -3.4;
      const gx = T.x + Math.cos(T.heading) * side + Math.sin(T.heading) * (d > 25 ? 10 : 2);
      const gz = T.z - Math.sin(T.heading) * side + Math.cos(T.heading) * (d > 25 ? 10 : 2);
      const diff = wrap(Math.atan2(gx - v.x, gz - v.z) - v.heading);
      const cap = Math.max(17, Math.abs(T.speed) + (d > 45 ? 10 : 3));
      const onFoot = !T.v;
      const stop = onFoot && d < 22;
      this.host.drive(v, stop ? (v.speed > 2 ? -0.8 : 0) : v.speed < cap ? 1 : -0.2, THREE.MathUtils.clamp(diff * 2.2, -1, 1), dt);
      h.stuck = !stop && Math.abs(v.speed) < 2.5 ? h.stuck + dt : 0;
    }

    // lost or stuck out of sight: come back in from another street
    if (!isAir(v) && (h.stuck > 3 || d > 330)) {
      const water = Boolean(v.spec.isWatercraft);
      const q = d > 45 ? this.clearSpot(T.x, T.z, 60, 130, water) : null;
      h.stuck = 0;
      if (q) {
        v.x = q.x;
        v.z = q.z;
        v.y = water ? -0.36 : this.host.groundY(q.x, q.z);
        v.heading = Math.atan2(T.x - q.x, T.z - q.z);
        v.speed = 14;
      }
    }

    // guns
    h.fire -= dt;
    const range = plane ? 330 : v.spec.spacecraftRole === 'ufo' ? 130 : 68;
    if (h.fire <= 0 && d < range) {
      const facing = Math.abs(wrap(Math.atan2(dx, dz) - v.heading));
      if (plane && facing > 0.5) {
        h.fire = 0.15;
        return;
      }
      if (h.burst <= 0) h.burst = plane ? 5 : 3;
      h.burst--;
      h.fire = h.burst > 0 ? 0.13 : (T.v ? 1.5 : 2.8) + this.rnd() * 1.3;
      const sp = plane ? 230 : 110;
      const lead = d / sp;
      const tx = T.x + Math.sin(T.heading) * T.speed * lead;
      const tz = T.z + Math.cos(T.heading) * T.speed * lead;
      _v.set(dx, 0, dz).normalize();
      this.host.shoot(v.x + _v.x * 2.6, v.y + (plane ? 0.6 : 1.15), v.z + _v.z * 2.6, tx, T.y + (T.v ? 0.8 : 1.2), tz, sp, plane ? 9 : 7, plane ? 0.035 : T.v ? 0.06 : 0.09);
      if (T.isAlly && T.v && Math.random() < 0.5) T.v.health = Math.max(0, T.v.health - 5);
    }
  }

  // ------------------------------------------------------------ the sky
  private stepBarrage(dt: number) {
    const st = this.st!;
    const P = this.host.player;
    if (st.barrage && this.countdown <= 0) {
      this.barrageTimer -= dt;
      if (this.barrageTimer <= 0 && this.falling.length < 7) {
        this.barrageTimer = (st.barrage === 'missiles' ? 1.25 : 0.95) + this.rnd() * 0.8;
        const me = this.host.driven();
        const sp = me ? me.speed : P.speed;
        const hd = me ? me.heading : P.heading;
        // near where you will be, rarely right on you
        const a = this.rnd() * 6.283;
        const r = 9 + this.rnd() * 38;
        const x = P.x + Math.sin(hd) * sp * 1.9 + Math.sin(a) * r;
        const z = P.z + Math.cos(hd) * sp * 1.9 + Math.cos(a) * r;
        const y = this.host.groundY(x, z);
        const mesh = fallingMesh(st.barrage);
        const ring = new THREE.Mesh(RING_GEO, RING_MAT);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, Math.max(0, y) + 0.4, z);
        const b = this.rnd() * 6.283;
        this.host.add(mesh);
        this.host.add(ring);
        this.falling.push({ x, z, t: 1.9, mesh, ring, fromX: Math.sin(b) * 90, fromZ: Math.cos(b) * 90 });
      }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t -= dt;
      const y = Math.max(0, this.host.groundY(f.x, f.z));
      const u = Math.max(0, f.t / 1.9);
      const px = f.x + f.fromX * u;
      const pz = f.z + f.fromZ * u;
      const py = y + 150 * u;
      f.mesh.position.set(px, py, pz);
      f.mesh.rotation.x += dt * 3;
      f.mesh.rotation.z += dt * 2;
      if (st.barrage === 'missiles') f.mesh.lookAt(f.x, y, f.z);
      f.ring.scale.setScalar(0.35 + (1 - u) * 0.65);
      const air = this.host.realm() !== 'moon';
      this.host.fx.emit('fire', px, py, pz, f.fromX * 0.1, 8, f.fromZ * 0.1, { size: 1.5, grow: 2.4, life: 0.35, alpha: 0.95 });
      if (air) this.host.fx.emit('smoke', px, py, pz, 0, 2, 0, { size: 1.4, grow: 2.2, life: 1.9, color: 0x4a423c, alpha: 0.5, heat: 0.5 });
      if (f.t <= 0) {
        dispose(f.mesh);
        dispose(f.ring);
        this.falling.splice(i, 1);
        this.host.blast(f.x, y, f.z, 1.7, 30);
      }
    }
  }

  /** The engine tells us a target blew up: tankers and ships go up in stages. */
  onDestroyed(v: VehicleState) {
    if (v.scripted !== 'target') return;
    const big = v.spec.kind === 'ship';
    for (let k = 0; k < (big ? 5 : 3); k++) {
      this.blasts.push({ t: 0.25 + k * 0.32, x: v.x + (Math.random() - 0.5) * (big ? 9 : 5), y: v.y + 1 + Math.random() * 3, z: v.z + (Math.random() - 0.5) * (big ? 9 : 5), p: big ? 3 : 1.8 });
    }
  }

  // ------------------------------------------------------------ what the HUD shows
  target(): Pt | null {
    const st = this.st;
    if (!st) return null;
    const P = this.host.player;
    const nearest = (list: Pt[]) => list.reduce<Pt | null>((b, q) => (!b || Math.hypot(q.x - P.x, q.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? q : b), null);
    switch (st.kind) {
      case 'race':
        return this.gates.length ? this.gates[this.gate % this.gates.length] : null;
      case 'chase':
      case 'tail':
      case 'escort': {
        const v = this.host.vehicle(this.mainId);
        return v ? { x: v.x, z: v.z } : null;
      }
      case 'destroy':
        return nearest(this.targetIds.map((id) => this.host.vehicle(id)).filter(alive));
      case 'fight':
        return nearest([...this.hunters.keys()].map((id) => this.host.vehicle(id)).filter(alive));
      case 'collect': {
        const left = this.items.filter((i) => !i.got);
        return st.inOrder ? left[0]?.p ?? null : nearest(left.map((i) => i.p));
      }
      default:
        return null;
    }
  }

  /** Vehicles the player's guns should be drawn to. */
  isFoe(v: VehicleState) {
    if (!alive(v)) return false;
    return v.scripted === 'hunter' || v.scripted === 'target' || (v.scripted === 'runner' && this.st?.kind === 'chase');
  }

  hud(): { counter?: string; bar?: { label: string; pct: number; good?: boolean }; secondsLeft?: number } {
    const st = this.st;
    if (!st) return {};
    const pct = (v: VehicleState | null) => (v ? Math.max(0, Math.round((v.health / (v.maxHealth ?? 130)) * 100)) : 0);
    switch (st.kind) {
      case 'race': {
        const laps = Math.max(1, st.laps);
        const lap = Math.min(laps, Math.floor((this.gate - 1) / Math.max(1, this.gates.length)) + 1);
        const nth = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][this.place] ?? `${this.place}th`;
        return { counter: laps > 1 ? `${nth} of ${st.rivals + 1}, lap ${lap} of ${laps}` : `${nth} of ${st.rivals + 1}, gate ${Math.min(this.gate, this.gateTotal)} of ${this.gateTotal}` };
      }
      case 'chase':
        return { bar: { label: 'Getaway', pct: pct(this.host.vehicle(this.mainId)) } };
      case 'tail':
        return { bar: { label: 'Suspicion', pct: Math.round(this.suspicion * 100) }, secondsLeft: Math.max(0, st.seconds - this.time) };
      case 'escort': {
        const f = this.mainId ? this.followers.get(this.mainId) : null;
        return { bar: { label: 'Protect', pct: pct(this.host.vehicle(this.mainId)), good: true }, counter: f ? `${Math.round((f.idx / Math.max(1, f.path.length - 1)) * 100)}% of the way` : undefined };
      }
      case 'destroy': {
        const left = this.targetIds.filter((id) => alive(this.host.vehicle(id))).length;
        return { counter: `${this.targetIds.length - left} of ${this.targetIds.length} ${st.what}` };
      }
      case 'fight': {
        const all = st.hunters.total ?? st.hunters.count * 2;
        return { counter: `${Math.min(all, this.downed)} of ${all} down` };
      }
      case 'collect': {
        const word = { ring: 'rings', bomb: 'bombs', person: 'rescued', crate: 'crates', beacon: 'beacons' }[st.item];
        return { counter: `${this.items.filter((i) => i.got).length} of ${this.items.length} ${word}` };
      }
      case 'defend': {
        const b = this.host.boss();
        const left = this.host.enemiesLeft();
        return { counter: `Wave ${Math.max(1, this.wave)} of ${st.waves}${left ? `, ${left} left` : ''}`, bar: b ? { label: b.name, pct: Math.round((b.hp / b.maxHp) * 100) } : undefined };
      }
      case 'eliminate': {
        const b = this.host.boss();
        return { counter: `${this.host.enemiesLeft()} left`, bar: b ? { label: b.name, pct: Math.round((b.hp / b.maxHp) * 100) } : undefined };
      }
      case 'survive':
        return { secondsLeft: Math.max(0, st.seconds - this.time) };
      default:
        return {};
    }
  }
}

// ---------------------------------------------------------------- things to see
const RING_GEO = new THREE.RingGeometry(6.2, 7.4, 36);
const RING_MAT = new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
const ROCK_GEO = (() => {
  const g = new THREE.IcosahedronGeometry(1.7, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const k = 1 + Math.sin(_v.x * 3.1 + _v.y * 2.3) * 0.13 + Math.sin(_v.z * 4.7 + _v.x) * 0.1;
    p.setXYZ(i, _v.x * k, _v.y * k, _v.z * k);
  }
  g.computeVertexNormals();
  return g;
})();
const ROCK_MAT = new THREE.MeshStandardMaterial({ color: 0x2b211c, roughness: 1, emissive: 0xff4a10, emissiveIntensity: 0.7 });
const LAVA_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1210, roughness: 1, emissive: 0xff5a14, emissiveIntensity: 2.2 });
const MISSILE_GEO = (() => {
  const g = new THREE.LatheGeometry([[0, 2.3], [0.18, 2], [0.32, 1.5], [0.34, -1.6], [0.26, -1.9], [0, -1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
  g.rotateX(Math.PI / 2);
  return g;
})();
const MISSILE_MAT = new THREE.MeshStandardMaterial({ color: 0xd9dcd6, roughness: 0.45, metalness: 0.4 });

function fallingMesh(kind: 'meteors' | 'missiles' | 'lava') {
  if (kind === 'missiles') return new THREE.Mesh(MISSILE_GEO, MISSILE_MAT);
  return new THREE.Mesh(ROCK_GEO, kind === 'lava' ? LAVA_MAT : ROCK_MAT);
}

const tagMats = new Map<string, THREE.SpriteMaterial>();
/** A pointer over a vehicle that matters, the same size on screen however far away it is. */
export function missionTag(who: 'foe' | 'friend' | 'rival'): THREE.Sprite {
  let mat = tagMats.get(who);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.beginPath();
    g.moveTo(8, 12);
    g.lineTo(56, 12);
    g.lineTo(32, 54);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 9;
    g.strokeStyle = '#0f2029';
    g.stroke();
    g.fillStyle = { foe: '#ff5f42', friend: '#35e39b', rival: '#ffc928' }[who];
    g.fill();
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, transparent: true, fog: false, toneMapped: false });
    tagMats.set(who, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(0.034);
  s.center.set(0.5, 0.1);
  s.renderOrder = 20;
  return s;
}

const glow = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false });

function beam(color: number, r: number, h: number) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.2, h, 20, 1, true), glow(color, 0.2));
  m.position.y = h / 2;
  return m;
}

function gateMesh(half: number) {
  const g = new THREE.Group();
  const post = new THREE.CylinderGeometry(0.22, 0.3, 7, 14);
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2f5f4, roughness: 0.4, emissive: 0x12c27a, emissiveIntensity: 0.9 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(post, mat);
    m.position.set(s * half, 3.5, 0);
    g.add(m);
    const b = beam(0x35e39b, 0.9, 40);
    b.position.x = s * half;
    g.add(b);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 1, 0.24), mat);
  bar.position.y = 7;
  g.add(bar);
  return g;
}

function itemMesh(kind: 'crate' | 'bomb' | 'person' | 'ring' | 'beacon'): THREE.Object3D {
  const g = new THREE.Group();
  if (kind === 'ring') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(25, 1.1, 14, 64), glow(0x35e39b, 0.9));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(23, 0.35, 8, 64), glow(0xffffff, 0.8));
    g.add(outer, inner);
    return g;
  }
  const spin = new THREE.Group();
  spin.name = 'spin';
  if (kind === 'person') {
    // a flare on the ground marks them; the figure itself is a simple silhouette under a blanket
    const cloth = new THREE.MeshStandardMaterial({ color: 0xd96f2b, roughness: 0.95 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 1.5], [0.12, 1.48], [0.25, 1.36], [0.3, 1.1], [0.29, 0.6], [0.36, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24), cloth);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), skin);
    head.scale.set(0.88, 1.12, 0.96);
    head.position.y = 1.64;
    body.castShadow = head.castShadow = true;
    g.add(body, head, beam(0xffc928, 1.4, 60));
    return g;
  }
  if (kind === 'bomb') {
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 8, 20), new THREE.MeshStandardMaterial({ color: 0x2f3b34, roughness: 0.5, metalness: 0.5 }));
    shell.rotation.z = Math.PI / 2;
    shell.position.y = 0.45;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff2a12 }));
    lamp.position.y = 1;
    spin.add(shell, lamp);
    g.add(spin, beam(0xff4a2a, 2, 70));
    return g;
  }
  if (kind === 'beacon') {
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9d2d6, roughness: 0.35, metalness: 0.7 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.45, 5, 16), metal);
    mast.position.y = 2.5;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 12, 0, 6.283, 0, 1.1), metal);
    dish.rotation.x = -2.2;
    dish.position.y = 5;
    spin.add(dish);
    mast.castShadow = true;
    g.add(mast, spin, beam(0x5fc8ff, 1.6, 110));
    return g;
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1, 1.3), new THREE.MeshStandardMaterial({ color: 0x5b6b3a, roughness: 0.8 }));
  box.position.y = 0.6;
  spin.add(box);
  g.add(spin, beam(0x35e39b, 1.6, 60));
  return g;
}

function setGlow(o: THREE.Object3D, k: number) {
  o.traverse((m) => {
    const mat = (m as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (mat && mat.transparent) mat.opacity = k * 0.9;
  });
}

const SHARED = new Set<unknown>([RING_GEO, RING_MAT, ROCK_GEO, ROCK_MAT, LAVA_MAT, MISSILE_GEO, MISSILE_MAT]);
function dispose(o: THREE.Object3D) {
  o.removeFromParent();
  o.traverse((m) => {
    const me = m as THREE.Mesh;
    if (!me.isMesh) return;
    if (!SHARED.has(me.geometry)) me.geometry.dispose();
    const mats = Array.isArray(me.material) ? me.material : [me.material];
    for (const x of mats) if (!SHARED.has(x)) x.dispose();
  });
}

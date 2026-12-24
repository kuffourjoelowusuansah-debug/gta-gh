import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY_FOOTPRINT_HALF, landFactorAt, relocateCorePoint } from './earthGeo';
import { createVehicleMesh } from './models';
import { VEHICLE_SPECS, WORLD_CITIES, groundHeightAt } from './worldLogic';

/**
 * Airline travel: every major city has an airport. Book a ticket at the departures desk and a
 * real jet takes you and its other passengers there: takeoff roll, climb through the clouds,
 * cruise, descent and landing at the other end.
 */

export interface Airport {
  id: string;
  name: string;
  city: string;
  country: string;
  /** Runway start (planes take off from here) and direction. */
  x: number;
  z: number;
  heading: number;
  length: number;
  /** Departures desk, where you book. */
  deskX: number;
  deskZ: number;
  /** Generated airports get a terminal; Ghana's real ones already have theirs. */
  generated: boolean;
}

const GHANA_AIRPORTS: Array<{ id: string; name: string; city: string; a: [number, number]; b: [number, number]; desk: [number, number] }> = [
  { id: 'air-accra', name: 'Kotoka International Airport', city: 'Accra', a: [480, -290], b: [480, 200], desk: [446, 0] },
  { id: 'air-kumasi', name: 'Kumasi Airport', city: 'Kumasi', a: [-560, 80], b: [-560, 430], desk: [-530, 120] },
  { id: 'air-tamale', name: 'Tamale International Airport', city: 'Tamale', a: [-260, -700], b: [-260, -320], desk: [-228, -560] },
];

let AIRPORTS: Airport[] | null = null;

export function allAirports(): Airport[] {
  if (AIRPORTS) return AIRPORTS;
  const out: Airport[] = [];
  for (const g of GHANA_AIRPORTS) {
    const a = relocateCorePoint(g.a[0], g.a[1]);
    const b = relocateCorePoint(g.b[0], g.b[1]);
    const d = relocateCorePoint(g.desk[0], g.desk[1]);
    out.push({
      id: g.id,
      name: g.name,
      city: g.city,
      country: 'Ghana',
      x: a.x,
      z: a.z,
      heading: Math.atan2(b.x - a.x, b.z - a.z),
      length: Math.hypot(b.x - a.x, b.z - a.z),
      deskX: d.x,
      deskZ: d.z,
      generated: false,
    });
  }
  const seen = new Set<string>();
  for (const c of WORLD_CITIES) {
    if ((c.country ?? 'Ghana') === 'Ghana' || c.isSpaceport || seen.has(c.id)) continue;
    seen.add(c.id);
    // a runway just outside town, on flat dry land
    const off = CITY_FOOTPRINT_HALF + 260;
    const tries: Array<[number, number]> = [
      [0, off],
      [0, -off],
      [off, 0],
      [-off, 0],
      [off, off],
      [-off, -off],
    ];
    for (const [ox, oz] of tries) {
      const cx = c.x + ox;
      const cz = c.z + oz;
      const alongX = Math.abs(oz) >= Math.abs(ox);
      const dx = alongX ? 1 : 0;
      const dz = alongX ? 0 : 1;
      const L = 900;
      let ok = true;
      for (let t = -0.5; t <= 0.5; t += 0.125) {
        if (landFactorAt(cx + dx * L * t, cz + dz * L * t) < 0.97) ok = false;
      }
      if (!ok) continue;
      const sx = cx - dx * L * 0.5;
      const sz = cz - dz * L * 0.5;
      const side = alongX ? Math.sign(oz) : Math.sign(ox);
      out.push({
        id: `air-${c.id}`,
        name: `${c.name} International Airport`,
        city: c.name,
        country: c.country ?? '',
        x: sx,
        z: sz,
        heading: Math.atan2(dx, dz),
        length: L,
        // the terminal sits on the town side of the runway
        deskX: cx - (alongX ? 0 : side * 70),
        deskZ: cz - (alongX ? side * 70 : 0),
        generated: true,
      });
      break;
    }
  }
  AIRPORTS = out;
  return out;
}

export function nearestAirportDesk(x: number, z: number, r: number): Airport | null {
  let best: Airport | null = null;
  let bestD = r;
  for (const a of allAirports()) {
    const d = Math.hypot(a.deskX - x, a.deskZ - z);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

export function airportById(id: string) {
  return allAirports().find((a) => a.id === id) ?? null;
}

/** Real-world distance in km (the game world is 2 km per degree, real is 111 km). */
export function flightKm(a: Airport, b: Airport) {
  return (Math.hypot(b.x - a.x, b.z - a.z) / 2000) * 111;
}

/** Economy fare in cedis. */
export function flightPrice(a: Airport, b: Airport) {
  return Math.round(180 + flightKm(a, b) * 0.09);
}

// ------------------------------------------------------------------------------- scenery

function colored(g: THREE.BufferGeometry, color: number) {
  const ng = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = ng.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (ng.attributes.uv) ng.deleteAttribute('uv');
  return ng;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rot: number, color: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  g.rotateY(rot);
  g.translate(x, y, z);
  return colored(g, color);
}

function signTex(text: string, sub: string) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 78);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(sub.toUpperCase().slice(0, 30), 256, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Runways, terminals and the glowing departures marker for airports near the player. */
export class AirportScenery {
  group = new THREE.Group();
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.8 });
  private markerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  private built = new Map<string, THREE.Group>();
  markers: THREE.Mesh[] = [];

  update(px: number, pz: number) {
    for (const a of allAirports()) {
      const d = Math.hypot(a.deskX - px, a.deskZ - pz);
      const g = this.built.get(a.id);
      if (d < 1400 && !g) this.build(a);
      else if (d > 1700 && g) {
        g.removeFromParent();
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            if (m.material !== this.mat && m.material !== this.glassMat && m.material !== this.markerMat) {
              const mm = m.material as THREE.MeshStandardMaterial;
              mm.map?.dispose();
              mm.dispose();
            }
          }
        });
        this.built.delete(a.id);
        this.markers = this.markers.filter((m) => m.parent);
      }
    }
  }

  /** Pulse the departure markers. */
  animate(t: number) {
    for (const m of this.markers) {
      m.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
      m.rotation.z = t * 0.6;
    }
  }

  private build(a: Airport) {
    const g = new THREE.Group();
    const geos: THREE.BufferGeometry[] = [];
    const fx = Math.sin(a.heading);
    const fz = Math.cos(a.heading);
    if (a.generated) {
      // runway as draped tiles with centre-line dashes and threshold stripes
      const tile = 25;
      for (let s = 0; s < a.length; s += tile) {
        const x = a.x + fx * (s + tile / 2);
        const z = a.z + fz * (s + tile / 2);
        const y = groundHeightAt(x, z) + 0.06;
        geos.push(box(45, 0.12, tile + 0.4, x, y - 0.1, z, a.heading, 0x2b2f36));
        if ((s / tile) % 2 === 0) geos.push(box(0.9, 0.02, tile * 0.55, x, y + 0.03, z, a.heading, 0xf8fafc));
        for (const side of [-1, 1]) {
          const ex = x + Math.cos(a.heading) * side * 21.5;
          const ez = z - Math.sin(a.heading) * side * 21.5;
          geos.push(box(0.6, 0.02, tile, ex, y + 0.03, ez, a.heading, 0xf8fafc));
        }
      }
      for (const end of [0, a.length - 12]) {
        for (let k = -4; k <= 4; k++) {
          if (k === 0) continue;
          const x = a.x + fx * (end + 6) + Math.cos(a.heading) * k * 4.2;
          const z = a.z + fz * (end + 6) - Math.sin(a.heading) * k * 4.2;
          geos.push(box(1.6, 0.02, 10, x, groundHeightAt(x, z) + 0.1, z, a.heading, 0xf8fafc));
        }
      }
      // terminal: long low hall with a glass front, plus a control tower
      const ty = groundHeightAt(a.deskX, a.deskZ);
      const tAng = a.heading;
      const backX = a.deskX + (a.deskX - (a.x + fx * a.length * 0.5)) * 0.35;
      const backZ = a.deskZ + (a.deskZ - (a.z + fz * a.length * 0.5)) * 0.35;
      const hx = (a.deskX + backX) / 2;
      const hz = (a.deskZ + backZ) / 2;
      geos.push(box(16, 9, 110, hx, ty - 0.3, hz, tAng, 0xe5e7eb));
      geos.push(box(18, 0.8, 114, hx, ty + 8.7, hz, tAng, 0x94a3b8));
      const tw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 100), this.glassMat);
      tw.position.set(hx + (a.deskX - hx) * 0.98, ty + 4, hz + (a.deskZ - hz) * 0.98);
      tw.rotation.y = tAng;
      g.add(tw);
      const towerX = hx + fx * 70;
      const towerZ = hz + fz * 70;
      geos.push(box(4, 30, 4, towerX, ty, towerZ, 0, 0xd1d5db));
      geos.push(box(8, 4, 8, towerX, ty + 30, towerZ, 0, 0x1f2937));
      geos.push(box(9, 0.6, 9, towerX, ty + 34, towerZ, 0, 0xe5e7eb));
      // apron
      geos.push(box(60, 0.1, 120, (hx + a.x + fx * a.length * 0.5) / 2, ty - 0.02, (hz + a.z + fz * a.length * 0.5) / 2, tAng, 0x52525b));
    }
    if (geos.length) {
      const m = new THREE.Mesh(mergeGeometries(geos, false)!, this.mat);
      m.receiveShadow = true;
      m.castShadow = true;
      g.add(m);
      for (const x of geos) x.dispose();
    }
    // departures desk: glowing ring + sign
    const dy = groundHeightAt(a.deskX, a.deskZ);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 32), this.markerMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(a.deskX, dy + 0.08, a.deskZ);
    g.add(ring);
    this.markers.push(ring);
    const tex = signTex('✈ DEPARTURES', a.name);
    if (tex) {
      const sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), sm);
      sign.position.set(a.deskX, dy + 4.2, a.deskZ);
      sign.rotation.y = a.heading + Math.PI / 2;
      g.add(sign);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.3, 0.2), this.mat);
      pole.position.set(a.deskX, dy + 1.6, a.deskZ);
      g.add(pole);
    }
    this.group.add(g);
    this.built.set(a.id, g);
  }
}

// ------------------------------------------------------------------------------- the flight

export type AirStage = 'boarding' | 'takeoff' | 'climb' | 'cruise' | 'descent' | 'landing' | 'arrived';

const PLANE_SCALE = 3.6;
const CRUISE_ALT = 720;
const CLOUD_ALT = 430;

/** A full-size airliner with a passenger cabin you can sit in. */
function buildAirliner(shadowTex: THREE.CanvasTexture): { root: THREE.Group; cabin: THREE.Group; seatCam: THREE.Vector3 } {
  const root = new THREE.Group();
  const rig = createVehicleMesh({ ...VEHICLE_SPECS.jetliner, accentColor: 0x1d4ed8 }, shadowTex, false);
  rig.driverHead.visible = false;
  // the livery stripes and window bands cut through the cabin; hide them when sitting inside
  const blockers: THREE.Object3D[] = [];
  rig.group.traverse((o) => {
    const m = o as THREE.Mesh;
    const p = (m.geometry as THREE.BoxGeometry | undefined)?.parameters as { width?: number } | undefined;
    if (m.isMesh && p?.width && p.width >= 2.1 && p.width <= 2.4 && m.position.y > 1.3 && m.position.y < 2.2) blockers.push(m);
  });
  root.userData.blockers = blockers;
  rig.group.scale.setScalar(PLANE_SCALE);
  root.add(rig.group);
  // cabin inside the fuselage (fuselage axis at y = 1.85 * scale, radius ~1.0 * scale)
  const cabin = new THREE.Group();
  const cy = 1.85 * PLANE_SCALE;
  const floorY = cy - 1.55;
  const geos: THREE.BufferGeometry[] = [];
  const halfW = 2.75;
  const z0 = -11;
  const z1 = 12;
  geos.push(box(halfW * 2, 0.1, z1 - z0, 0, floorY - 0.1, (z0 + z1) / 2, 0, 0x334155)); // floor
  geos.push(box(0.9, 0.02, z1 - z0, 0, floorY, (z0 + z1) / 2, 0, 0x7f1d1d)); // aisle carpet
  geos.push(box(halfW * 2, 0.12, z1 - z0, 0, floorY + 2.45, (z0 + z1) / 2, 0, 0xf1f5f9)); // ceiling
  // side walls with window openings, overhead bins
  for (const side of [-1, 1]) {
    for (let z = z0; z < z1; z += 0.9) {
      geos.push(box(0.12, 0.85, 0.9, side * halfW, floorY, z + 0.45, 0, 0xe2e8f0));
      geos.push(box(0.12, 1.0, 0.9, side * halfW, floorY + 1.45, z + 0.45, 0, 0xe2e8f0));
      geos.push(box(0.12, 0.6, 0.38, side * halfW, floorY + 0.85, z + 0.19, 0, 0xe2e8f0));
    }
    geos.push(box(0.9, 0.55, z1 - z0, side * (halfW - 0.5), floorY + 1.85, (z0 + z1) / 2, 0, 0xcbd5e1));
  }
  // seats 3-3 with passengers
  const skins = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x5c3a21, 0xffdbac, 0x3b2219];
  const shirts = [0x1e3a8a, 0x991b1b, 0x065f46, 0x374151, 0xf59e0b, 0x7c3aed, 0xf8fafc, 0x0f172a, 0xbe185d];
  const hairs = [0x111111, 0x2b1d12, 0x5a3825, 0xd4b483, 0x1c1917];
  let k = 0;
  for (let z = z0 + 1.5; z < z1 - 2; z += 1.0) {
    for (const x of [-2.1, -1.55, -1.0, 1.0, 1.55, 2.1]) {
      geos.push(box(0.5, 0.45, 0.5, x, floorY, z, 0, 0x1e3a8a));
      geos.push(box(0.5, 0.75, 0.12, x, floorY + 0.45, z - 0.25, 0, 0x1e40af));
      k++;
      // the player's seat (left window, a few rows back) stays empty
      if (Math.abs(z - (z0 + 6.5)) < 0.3 && x < 0) continue;
      if ((k * 7) % 10 < 2) continue; // a few empty seats
      const skin = skins[(k * 3) % skins.length];
      geos.push(box(0.42, 0.55, 0.26, x, floorY + 0.45, z - 0.1, 0, shirts[(k * 5) % shirts.length]));
      geos.push(box(0.24, 0.27, 0.24, x, floorY + 1.02, z - 0.1, 0, skin));
      geos.push(box(0.26, 0.1, 0.26, x, floorY + 1.27, z - 0.12, 0, hairs[(k * 7) % hairs.length]));
    }
  }
  const cabinMesh = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  for (const g of geos) g.dispose();
  cabin.add(cabinMesh);
  const light = new THREE.PointLight(0xfff7e6, 1.2, 30, 1.5);
  light.position.set(0, floorY + 2.2, 0);
  cabin.add(light);
  cabin.visible = false;
  root.add(cabin);
  return { root, cabin, seatCam: new THREE.Vector3(-1.95, floorY + 1.15, z0 + 6.5) };
}

/** A sea of clouds below the cruising plane. */
function buildCloudDeck(): THREE.Mesh {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let tex: THREE.Texture | null = null;
  if (c) {
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e9eef5';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 8 + Math.random() * 30;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(160,175,195,0.12)';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 26, 0, Math.PI * 2);
      ctx.fill();
    }
    tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex, fog: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
}

export interface AirTripState {
  stage: AirStage;
  label: string;
  from: Airport;
  to: Airport;
  flightNo: string;
  altitudeFt: number;
  speedKmh: number;
  progress: number;
  remainingSec: number;
  /** 0..1 white-out while passing through the cloud deck. */
  fade: number;
  view: 'outside' | 'cabin';
  /** Where the world should be streamed around (null while above the clouds). */
  streamAt: { x: number; z: number } | null;
}

export class AirlineFlight {
  root: THREE.Group;
  private cabin: THREE.Group;
  private seatCam: THREE.Vector3;
  private clouds: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch = 0;
  speed = 0;
  private t = 0;
  private cruiseT = 0;
  private cruiseDur: number;
  private approachX: number;
  private approachZ: number;
  state: AirTripState;

  constructor(
    scene: THREE.Scene,
    from: Airport,
    to: Airport,
    shadowTex: THREE.CanvasTexture,
  ) {
    const plane = buildAirliner(shadowTex);
    this.root = plane.root;
    this.cabin = plane.cabin;
    this.seatCam = plane.seatCam;
    this.clouds = buildCloudDeck();
    scene.add(this.root, this.clouds);
    this.x = from.x + Math.sin(from.heading) * 20;
    this.z = from.z + Math.cos(from.heading) * 20;
    this.y = groundHeightAt(this.x, this.z);
    this.heading = from.heading;
    const km = flightKm(from, to);
    this.cruiseDur = THREE.MathUtils.clamp(km / 260, 14, 42);
    // final approach starts 2.6 km out, lined up with the destination runway
    this.approachX = to.x - Math.sin(to.heading) * 2600;
    this.approachZ = to.z - Math.cos(to.heading) * 2600;
    this.state = {
      stage: 'boarding',
      label: 'BOARDING · PLEASE FASTEN YOUR SEATBELT',
      from,
      to,
      flightNo: `GA ${100 + ((from.id.length * 37 + to.id.length * 11 + to.city.charCodeAt(0)) % 880)}`,
      altitudeFt: 0,
      speedKmh: 0,
      progress: 0,
      remainingSec: 0,
      fade: 0,
      view: 'cabin',
      streamAt: { x: this.x, z: this.z },
    };
    this.sync();
  }

  toggleView() {
    this.state.view = this.state.view === 'cabin' ? 'outside' : 'cabin';
  }

  private total() {
    return 4 + 16 + 10 + this.cruiseDur + 9 + 25;
  }

  update(dt: number) {
    const s = this.state;
    this.t += dt;
    const from = s.from;
    const to = s.to;
    s.fade = 0;
    switch (s.stage) {
      case 'boarding':
        s.label = 'BOARDING · PLEASE FASTEN YOUR SEATBELT';
        if (this.t > 4) this.next('takeoff');
        break;
      case 'takeoff': {
        // roll down the runway, rotate at ~260 km/h and lift off
        this.speed = Math.min(95, this.speed + 7.5 * dt);
        this.x += Math.sin(this.heading) * this.speed * dt;
        this.z += Math.cos(this.heading) * this.speed * dt;
        const g = groundHeightAt(this.x, this.z);
        const lift = Math.max(0, this.speed - 72) * 0.55;
        this.y = Math.max(g, this.y + lift * dt);
        this.pitch = THREE.MathUtils.damp(this.pitch, this.speed > 70 ? 0.18 : 0, 3, dt);
        s.label = this.speed < 72 ? 'TAKEOFF ROLL' : 'ROTATE · LIFTOFF';
        if (this.t > 16) this.next('climb');
        break;
      }
      case 'climb': {
        this.speed = Math.min(230, this.speed + 14 * dt);
        this.y += 42 * dt;
        this.x += Math.sin(this.heading) * this.speed * dt;
        this.z += Math.cos(this.heading) * this.speed * dt;
        // turn toward the destination
        const want = Math.atan2(to.x - this.x, to.z - this.z);
        this.heading = dampAngle(this.heading, want, 0.35, dt);
        this.pitch = THREE.MathUtils.damp(this.pitch, 0.14, 2, dt);
        s.label = 'CLIMBING · SEATBELT SIGN ON';
        const k = this.t / 10;
        s.fade = Math.max(0, (k - 0.7) / 0.3);
        if (this.t > 10) this.next('cruise');
        break;
      }
      case 'cruise': {
        this.cruiseT += dt;
        const k = Math.min(1, this.cruiseT / this.cruiseDur);
        // fly the straight line between the two climbs, above the clouds
        const sx = this.cruiseFrom.x;
        const sz = this.cruiseFrom.z;
        this.x = sx + (this.approachX - sx) * k;
        this.z = sz + (this.approachZ - sz) * k;
        this.y = CRUISE_ALT;
        this.heading = Math.atan2(this.approachX - sx, this.approachZ - sz);
        this.pitch = THREE.MathUtils.damp(this.pitch, 0, 1, dt);
        this.speed = 250;
        s.label = k < 0.1 ? 'CRUISING · SEATBELT SIGN OFF' : k > 0.9 ? 'BEGINNING DESCENT' : 'CRUISING ABOVE THE CLOUDS';
        s.fade = Math.max(0, 1 - this.t / 1.2) + Math.max(0, (k - 0.93) / 0.07);
        if (k >= 1) this.next('descent');
        break;
      }
      case 'descent': {
        // drop out of the clouds lined up with the runway
        const k = Math.min(1, this.t / 9);
        this.heading = to.heading;
        this.speed = 250 - 140 * k;
        this.x += Math.sin(this.heading) * this.speed * dt * 0.38;
        this.z += Math.cos(this.heading) * this.speed * dt * 0.38;
        const g = groundHeightAt(to.x, to.z);
        this.y = g + 380 - 260 * k;
        this.pitch = -0.06;
        s.label = 'DESCENDING · FASTEN SEATBELTS';
        s.fade = Math.max(0, 1 - this.t / 1.4);
        if (this.t > 9) {
          this.glideFrom = { x: this.x, z: this.z, y: this.y };
          this.next('landing');
        }
        break;
      }
      case 'landing': {
        // glide down onto the threshold, flare, touch down and brake
        const tdX = to.x + Math.sin(to.heading) * 80;
        const tdZ = to.z + Math.cos(to.heading) * 80;
        const gTd = groundHeightAt(tdX, tdZ);
        const gf = this.glideFrom!;
        const glideDur = 18;
        if (this.t < glideDur) {
          const k = this.t / glideDur;
          this.x = gf.x + (tdX - gf.x) * k;
          this.z = gf.z + (tdZ - gf.z) * k;
          const e = 1 - (1 - k) * (1 - k) * 0 - 0; // linear glide slope
          this.y = gf.y + (gTd - gf.y) * Math.pow(k, 0.85) * e;
          this.speed = 110 - 30 * k;
          this.pitch = k > 0.85 ? 0.1 : -0.05;
          s.label = k < 0.85 ? 'FINAL APPROACH' : 'FLARE · TOUCHDOWN';
        } else {
          this.speed = Math.max(0, this.speed - 16 * dt);
          this.x += Math.sin(this.heading) * this.speed * dt;
          this.z += Math.cos(this.heading) * this.speed * dt;
          this.y = groundHeightAt(this.x, this.z);
          this.pitch = THREE.MathUtils.damp(this.pitch, 0, 4, dt);
          s.label = this.speed > 5 ? 'REVERSE THRUST · BRAKING' : `WELCOME TO ${to.city.toUpperCase()}`;
          if (this.speed <= 0 && this.t > glideDur + 2) this.next('arrived');
        }
        break;
      }
      case 'arrived':
        s.label = `WELCOME TO ${to.city.toUpperCase()}, ${to.country.toUpperCase()}`;
        break;
    }
    s.fade = Math.min(1, s.fade);
    const above = s.stage === 'cruise' || (s.stage === 'climb' && this.t > 8) || (s.stage === 'descent' && this.t < 1);
    s.streamAt = above ? null : { x: this.x, z: this.z };
    this.clouds.visible = s.stage === 'cruise';
    this.clouds.position.set(this.x, CLOUD_ALT, this.z);
    const m = this.clouds.material as THREE.MeshBasicMaterial;
    if (m.map) m.map.offset.set(this.x / 640, -this.z / 640);
    s.altitudeFt = Math.round(Math.max(0, this.y - groundHeightAt(this.x, this.z)) * (s.stage === 'cruise' ? 50 : 3.28));
    if (s.stage === 'cruise') s.altitudeFt = 36000;
    s.speedKmh = Math.round(this.speed * (s.stage === 'cruise' ? 3.6 : 3.6));
    if (s.stage === 'cruise') s.speedKmh = 880;
    const elapsed = this.elapsedTotal();
    s.progress = Math.min(1, elapsed / this.total());
    s.remainingSec = Math.max(0, Math.round(this.total() - elapsed));
    this.sync();
  }

  private stageStart = { boarding: 0, takeoff: 4, climb: 20, cruise: 30, descent: 0, landing: 0, arrived: 0 } as Record<AirStage, number>;
  private elapsedTotal() {
    const s = this.state.stage;
    if (s === 'boarding' || s === 'takeoff' || s === 'climb') return this.stageStart[s] + this.t;
    if (s === 'cruise') return 30 + this.t;
    if (s === 'descent') return 30 + this.cruiseDur + this.t;
    if (s === 'landing') return 39 + this.cruiseDur + this.t;
    return this.total();
  }

  private cruiseFrom = { x: 0, z: 0 };
  private glideFrom: { x: number; z: number; y: number } | null = null;

  private next(st: AirStage) {
    if (st === 'cruise') this.cruiseFrom = { x: this.x, z: this.z };
    if (st === 'descent') {
      this.x = this.approachX;
      this.z = this.approachZ;
    }
    this.state.stage = st;
    this.t = 0;
  }

  private sync() {
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, 0, 0);
    this.root.rotateY(this.heading);
    this.root.rotateX(-this.pitch);
    this.cabin.visible = this.state.view === 'cabin';
    for (const b of this.root.userData.blockers as THREE.Object3D[]) b.visible = !this.cabin.visible;
  }

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  /** Put the camera in the passenger seat looking out of the window, or outside chasing the jet. */
  placeCamera(camera: THREE.PerspectiveCamera, yawOffset: number, elapsed: number) {
    this.root.updateMatrixWorld(true);
    if (this.state.view === 'cabin') {
      this.camPos.copy(this.seatCam).applyMatrix4(this.root.matrixWorld);
      // look out of the left-hand window and a little forward; drag to look around the cabin
      const yaw = -Math.PI / 2 + 0.22 + yawOffset;
      const look = new THREE.Vector3(this.seatCam.x + Math.sin(yaw) * 4, this.seatCam.y - 0.35, this.seatCam.z + Math.cos(yaw) * 4)
        .applyMatrix4(this.root.matrixWorld);
      camera.position.copy(this.camPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      if (camera.fov !== 70) {
        camera.fov = 70;
        camera.updateProjectionMatrix();
      }
      camera.near = 0.05;
    } else {
      const ang = this.heading + Math.PI + yawOffset;
      const dist = this.state.stage === 'boarding' ? 70 : 95;
      this.camPos.set(this.x + Math.sin(ang) * dist, this.y + 24 + Math.sin(elapsed * 0.2) * 2, this.z + Math.cos(ang) * dist);
      const gy = groundHeightAt(this.camPos.x, this.camPos.z) + 3;
      if (this.camPos.y < gy) this.camPos.y = gy;
      camera.position.copy(this.camPos);
      this.camLook.set(this.x, this.y + 6, this.z);
      camera.lookAt(this.camLook);
      camera.near = 0.5;
    }
    camera.updateProjectionMatrix();
  }

  dispose() {
    this.root.removeFromParent();
    this.clouds.removeFromParent();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    (this.clouds.material as THREE.MeshBasicMaterial).map?.dispose();
    this.clouds.geometry.dispose();
  }
}

function dampAngle(a: number, b: number, lambda: number, dt: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}

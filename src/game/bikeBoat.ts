import * as THREE from 'three';
import { gripAt, type RiderSeat } from './models';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleSpec } from './types';

/**
 * Motorcycles and boats built from curved parts (tube frames, torus tyres, shaped tanks,
 * lofted hulls) instead of stacked boxes. Both builders add their meshes to the given
 * groups and return the moving parts the engine animates.
 */

export interface BuiltParts {
  seat?: RiderSeat;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  taillightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  driverHead: THREE.Group;
  propeller?: THREE.Group;
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Bake the static single-material meshes directly under `parent` into one mesh per
 * material, so a detailed bike or boat costs a handful of draw calls instead of ~100.
 */
export function mergeStaticMeshes(parent: THREE.Object3D, keep: Set<THREE.Object3D>) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...parent.children]) {
    const m = child as THREE.Mesh;
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material) || m.children.length > 0) continue;
    const g = m.geometry;
    if (!g.attributes.uv || !g.attributes.normal) continue;
    m.updateMatrix();
    const baked = g.clone().applyMatrix4(m.matrix);
    if (m.matrix.determinant() < 0) continue;
    const list = buckets.get(m.material) ?? [];
    list.push(baked);
    buckets.set(m.material, list);
    parent.remove(m);
    g.dispose();
  }
  for (const [mat, list] of buckets) {
    const mixed = list.some((g) => !g.index);
    const ready = mixed ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
    for (const g of ready) {
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      }
      g.clearGroups();
    }
    const merged = ready.length === 1 ? ready[0] : mergeGeometries(ready, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    parent.add(mesh);
  }
}

function tube(points: THREE.Vector3[], radius: number, mat: THREE.Material, radial = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), radius, radial, closed);
  return new THREE.Mesh(geo, mat);
}

function ellipsoid(rx: number, ry: number, rz: number, mat: THREE.Material, segW = 18, segH = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, segW, segH), mat);
  m.scale.set(rx, ry, rz);
  return m;
}

/** A spoked / alloy wheel spinning about the x axis, centred on the group origin. */
function makeWheel(
  r: number,
  tyreW: number,
  sport: boolean,
  mats: { tyre: THREE.Material; rim: THREE.Material; disc: THREE.Material; hub: THREE.Material },
  withDisc: boolean,
) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - tyreW * 0.5, tyreW * 0.5, 10, 30), mats.tyre);
  tyre.rotation.y = Math.PI / 2;
  tyre.scale.set(1, 1, 1.15);
  g.add(tyre);
  const rimR = r - tyreW * 0.98;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.016, 6, 30), mats.rim);
  rim.rotation.y = Math.PI / 2;
  g.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, tyreW * 1.1, 12), mats.hub);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  if (sport) {
    // five split alloy spokes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const off of [-0.09, 0.09]) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, rimR - 0.04, 0.026), mats.rim);
        const aa = a + off;
        spoke.position.set(0, Math.cos(aa) * (rimR * 0.5 + 0.02), Math.sin(aa) * (rimR * 0.5 + 0.02));
        spoke.rotation.x = aa;
        g.add(spoke);
      }
    }
  } else {
    // laced wire spokes, alternating sides of the hub
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const s = tube(
        [v3(side * 0.035, Math.cos(a + 0.25) * 0.045, Math.sin(a + 0.25) * 0.045), v3(0, Math.cos(a) * rimR, Math.sin(a) * rimR)],
        0.004,
        mats.rim,
        4,
      );
      g.add(s);
    }
  }
  if (withDisc) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.008, 24), mats.disc);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = tyreW * 0.42;
    g.add(disc);
  }
  return g;
}

export function buildMotorcycle(spec: VehicleSpec, root: THREE.Group, chassis: THREE.Group): BuiltParts {
  const sport = spec.kind === 'superbike';
  const halfL = spec.length * 0.5;
  const wheelR = sport ? 0.31 : 0.3;
  const tyreW = sport ? 0.16 : 0.1;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: 0.55,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: sport ? 0x1f2329 : 0xcfd6de,
    metalness: 0.85,
    roughness: sport ? 0.35 : 0.2,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e9f0, metalness: 0.95, roughness: 0.1 });
  const frameMat = new THREE.MeshStandardMaterial({
    color: sport ? 0x2b2f36 : spec.accentColor,
    metalness: 0.6,
    roughness: 0.35,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.6, metalness: 0.2 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x5b626c, metalness: 0.75, roughness: 0.38 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0xa3a9b1, metalness: 0.9, roughness: 0.3 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb7d6,
    metalness: 0.1,
    roughness: 0.05,
    transparent: true,
    opacity: 0.45,
  });
  const wheelMats = { tyre: tyreMat, rim: rimMat, disc: discMat, hub: engineMat };

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const zF = halfL * 0.72;
  const zR = -halfL * 0.72;

  // ---- front end: raked steering axis, steer pivot, telescopic fork, wheel
  const rake = sport ? 0.42 : 0.48;
  const headY = sport ? 0.86 : 0.92;
  const L = (headY - wheelR) / Math.cos(rake);
  const headZ = zF - L * Math.sin(rake);
  const rakeGroup = new THREE.Group();
  rakeGroup.position.set(0, headY, headZ);
  rakeGroup.rotation.x = -rake;
  root.add(rakeGroup);
  const steer = new THREE.Group();
  rakeGroup.add(steer);
  frontSteerPivots.push(steer);

  const forkW = 0.105;
  for (const s of [-1, 1]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, L * 0.55, 10), sport ? new THREE.MeshStandardMaterial({ color: 0xc8a23a, metalness: 0.85, roughness: 0.25 }) : chromeMat);
    upper.position.set(s * forkW, -L * 0.3, 0);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, L * 0.5, 10), sport ? blackMat : engineMat);
    lower.position.set(s * forkW, -L * 0.72, 0);
    steer.add(upper, lower);
  }
  // triple clamps
  for (const y of [0.02, -0.12]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(forkW * 2 + 0.09, 0.035, 0.07), engineMat);
    clamp.position.set(0, y, 0);
    steer.add(clamp);
  }
  // handlebars (clip-ons for the superbike, wide bars for the okada)
  if (sport) {
    for (const s of [-1, 1]) {
      const bar = tube([v3(s * 0.1, -0.02, 0), v3(s * 0.22, -0.04, -0.06), v3(s * 0.33, -0.03, -0.1)], 0.016, blackMat, 6);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), seatMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(s * 0.32, -0.03, -0.1);
      steer.add(bar, grip);
    }
  } else {
    const bar = tube(
      [v3(-0.38, 0.16, -0.12), v3(-0.25, 0.14, -0.06), v3(0, 0.1, 0), v3(0.25, 0.14, -0.06), v3(0.38, 0.16, -0.12)],
      0.014,
      chromeMat,
      6,
    );
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), chromeMat);
    riser.position.set(0, 0.06, 0);
    steer.add(bar, riser);
    for (const s of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.11, 8), seatMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(s * 0.36, 0.16, -0.11);
      const lever = tube([v3(s * 0.22, 0.15, -0.05), v3(s * 0.32, 0.13, 0.0)], 0.006, chromeMat, 4);
      // mirror on a stalk
      const stalk = tube([v3(s * 0.26, 0.15, -0.07), v3(s * 0.3, 0.32, -0.05)], 0.006, chromeMat, 4);
      const mirror = ellipsoid(0.055, 0.04, 0.012, blackMat, 10, 6);
      mirror.position.set(s * 0.31, 0.35, -0.05);
      steer.add(grip, lever, stalk, mirror);
    }
  }

  // headlight in the steering group (okada) or fairing (superbike)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7ed,
    emissiveIntensity: 2.4,
    roughness: 0.1,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  if (!sport) {
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.12, 16), chromeMat);
    bucket.rotation.x = Math.PI / 2 - rake;
    bucket.position.set(0, -0.06, 0.1);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.088, 18), headlightMat);
    lens.position.set(0, -0.06 + Math.sin(rake) * 0.0, 0.165);
    lens.rotation.x = -rake * 0.0;
    steer.add(bucket, lens);
    headlightMeshes.push(lens);
    // small cowl over the gauges
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14), blackMat);
    gauge.position.set(0, 0.08, -0.02);
    steer.add(gauge);
  }

  // front wheel and mudguard at the bottom of the fork
  const frontHub = new THREE.Group();
  frontHub.position.set(0, -L, 0);
  frontHub.rotation.x = rake; // undo the rake so the wheel stays upright
  steer.add(frontHub);
  const frontSpin = makeWheel(wheelR, tyreW, sport, wheelMats, true);
  frontHub.add(frontSpin);
  wheels.push(frontSpin);
  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelR + 0.035, wheelR + 0.035, tyreW + 0.04, 20, 1, true, sport ? 0.75 : 0.6, sport ? 1.5 : 1.7),
    sport ? paintMat : chromeMat,
  );
  fender.rotation.z = Math.PI / 2;
  fender.material.side = THREE.DoubleSide;
  frontHub.add(fender);
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.06), sport ? new THREE.MeshStandardMaterial({ color: 0xd4202c, roughness: 0.4 }) : engineMat);
  caliper.position.set(tyreW * 0.42 + 0.02, wheelR * 0.42, -wheelR * 0.25);
  frontHub.add(caliper);

  // ---- rear wheel, swingarm, shock
  const rearSpin = makeWheel(wheelR, tyreW * (sport ? 1.25 : 1.05), sport, wheelMats, sport);
  rearSpin.position.set(0, wheelR, zR);
  root.add(rearSpin);
  wheels.push(rearSpin);
  const pivotZ = sport ? -0.12 : -0.08;
  const pivotY = 0.42;
  for (const s of [-1, 1]) {
    if (sport && s < 0) continue;
    const arm = tube([v3(s * 0.09, pivotY, pivotZ), v3(s * 0.095, (pivotY + wheelR) / 2, (pivotZ + zR) / 2), v3(s * 0.1, wheelR, zR)], sport ? 0.035 : 0.022, sport ? engineMat : frameMat, 8);
    chassis.add(arm);
  }
  if (sport) {
    // single-sided swingarm needs a hub on the left too
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14), engineMat);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.set(0.1, wheelR, zR);
    chassis.add(hubCap);
  }
  const rearFender = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelR + 0.04, wheelR + 0.04, tyreW + 0.05, 18, 1, true, Math.PI / 2 - 0.1, 1.35),
    sport ? blackMat : chromeMat,
  );
  rearFender.rotation.z = Math.PI / 2;
  rearFender.position.set(0, wheelR, zR);
  (rearFender.material as THREE.Material).side = THREE.DoubleSide;
  chassis.add(rearFender);
  // chain
  const chain = tube([v3(-0.1, wheelR + 0.08, zR), v3(-0.09, 0.42, pivotZ + 0.06), v3(-0.1, wheelR - 0.06, zR + 0.04)], 0.008, blackMat, 4);
  chassis.add(chain);
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 18), engineMat);
  sprocket.rotation.z = Math.PI / 2;
  sprocket.position.set(-0.105, wheelR, zR);
  chassis.add(sprocket);
  // shocks
  for (const s of sport ? [0] : [-1, 1]) {
    const shock = tube([v3(s * 0.11, wheelR + 0.08, zR + 0.12), v3(s * 0.11, 0.78, -0.42)], 0.02, sport ? new THREE.MeshStandardMaterial({ color: 0xc8a23a, metalness: 0.7, roughness: 0.3 }) : chromeMat, 8);
    const spring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 4, 8), chromeMat);
    spring.position.set(s * 0.11, 0.6, -0.36);
    chassis.add(shock, spring);
  }

  // ---- frame
  if (sport) {
    // twin-spar aluminium beams from the headstock to the swingarm pivot
    for (const s of [-1, 1]) {
      const spar = tube([v3(0, headY + 0.02, headZ - 0.02), v3(s * 0.15, 0.78, headZ - 0.25), v3(s * 0.16, 0.66, -0.0), v3(s * 0.1, pivotY + 0.02, pivotZ)], 0.032, frameMat, 8);
      chassis.add(spar);
    }
  } else {
    const backbone = tube([v3(0, headY, headZ - 0.03), v3(0, 0.82, headZ - 0.25), v3(0, 0.72, -0.12), v3(0, 0.78, -0.55), v3(0, 0.8, -0.85)], 0.026, frameMat, 8);
    const down = tube([v3(0, headY - 0.1, headZ - 0.02), v3(0, 0.45, headZ - 0.08), v3(0, 0.2, -0.0), v3(0, 0.3, pivotZ - 0.1), v3(0, pivotY, pivotZ)], 0.022, frameMat, 8);
    chassis.add(backbone, down);
    for (const s of [-1, 1]) {
      const rail = tube([v3(s * 0.08, 0.48, pivotZ), v3(s * 0.1, 0.74, -0.6), v3(s * 0.1, 0.78, -0.92)], 0.014, frameMat, 6);
      chassis.add(rail);
    }
    // rear luggage rack + crash bar (very common on commuter okadas)
    const rack = tube([v3(-0.13, 0.82, -0.72), v3(-0.13, 0.84, -1.02), v3(0.13, 0.84, -1.02), v3(0.13, 0.82, -0.72)], 0.012, chromeMat, 5);
    chassis.add(rack);
    for (const s of [-1, 1]) {
      chassis.add(tube([v3(s * 0.06, 0.62, headZ - 0.05), v3(s * 0.24, 0.5, headZ - 0.12), v3(s * 0.22, 0.3, -0.05), v3(s * 0.06, 0.22, 0.0)], 0.014, chromeMat, 5));
    }
  }

  // ---- engine
  const crank = ellipsoid(0.15, 0.13, 0.2, engineMat);
  crank.position.set(0, 0.34, 0.0);
  chassis.add(crank);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), sport ? blackMat : chromeMat);
  cover.rotation.z = Math.PI / 2;
  cover.position.set(0.15, 0.32, 0.02);
  chassis.add(cover);
  const cylTilt = sport ? -0.35 : -0.25;
  const cyl = new THREE.Group();
  cyl.position.set(0, 0.46, 0.12);
  cyl.rotation.x = cylTilt;
  for (let i = 0; i < (sport ? 4 : 6); i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(sport ? 0.32 : 0.2, 0.014, sport ? 0.2 : 0.17), engineMat);
    fin.position.y = i * 0.035;
    cyl.add(fin);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(sport ? 0.3 : 0.17, 0.07, sport ? 0.18 : 0.15), blackMat);
  head.position.y = (sport ? 4 : 6) * 0.035 + 0.02;
  cyl.add(head);
  chassis.add(cyl);

  // exhaust: header pipe round the engine into a muffler
  const exhaustMat = sport ? new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.92, roughness: 0.2 }) : chromeMat;
  const header = tube(
    sport
      ? [v3(0, 0.5, 0.26), v3(0.06, 0.24, 0.3), v3(0.12, 0.14, 0.05), v3(0.18, 0.24, -0.32), v3(0.2, 0.36, -0.52)]
      : [v3(0, 0.46, 0.24), v3(0.02, 0.26, 0.3), v3(0.1, 0.16, 0.08), v3(0.17, 0.2, -0.25), v3(0.19, 0.28, -0.55)],
    0.022,
    exhaustMat,
    8,
  );
  chassis.add(header);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(sport ? 0.06 : 0.048, sport ? 0.07 : 0.055, sport ? 0.4 : 0.48, 14), exhaustMat);
  muffler.rotation.x = Math.PI / 2 + (sport ? -0.35 : -0.12);
  muffler.position.set(sport ? 0.2 : 0.19, sport ? 0.42 : 0.31, sport ? -0.68 : -0.78);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), blackMat);
  tip.rotation.x = muffler.rotation.x;
  tip.position.copy(muffler.position).add(v3(0, sport ? 0.08 : 0.03, -(sport ? 0.2 : 0.25)));
  chassis.add(muffler, tip);

  // ---- tank, seat, side panels, tail
  const tank = ellipsoid(sport ? 0.17 : 0.15, sport ? 0.13 : 0.12, sport ? 0.27 : 0.25, paintMat, 22, 14);
  tank.position.set(0, sport ? 0.87 : 0.88, sport ? 0.12 : 0.16);
  tank.rotation.x = sport ? -0.12 : -0.06;
  chassis.add(tank);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), chromeMat);
  cap.position.set(0, tank.position.y + (sport ? 0.13 : 0.12), tank.position.z + 0.05);
  chassis.add(cap);

  if (sport) {
    const seat = ellipsoid(0.13, 0.05, 0.22, seatMat);
    seat.position.set(0, 0.86, -0.28);
    seat.rotation.x = 0.1;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.62, 4, 1), paintMat);
    tail.rotation.x = -Math.PI / 2 - 0.18;
    tail.rotation.y = Math.PI / 4;
    tail.scale.set(1, 1, 0.55);
    tail.position.set(0, 0.92, -0.66);
    const pillion = ellipsoid(0.09, 0.035, 0.12, seatMat);
    pillion.position.set(0, 0.97, -0.56);
    chassis.add(seat, tail, pillion);
    // full fairing: nose, belly pan and side panels
    const nose = ellipsoid(0.2, 0.2, 0.36, paintMat, 22, 14);
    nose.position.set(0, 0.84, headZ + 0.12);
    nose.rotation.x = -0.35;
    const belly = ellipsoid(0.19, 0.13, 0.42, paintMat, 18, 10);
    belly.position.set(0, 0.32, 0.05);
    const sideL = ellipsoid(0.03, 0.22, 0.36, paintMat, 10, 10);
    sideL.position.set(0.2, 0.58, 0.18);
    sideL.rotation.x = -0.35;
    const sideR = sideL.clone();
    sideR.position.x = -0.2;
    sideR.rotation.copy(sideL.rotation);
    const screen = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), glassMat);
    screen.scale.set(0.15, 0.24, 0.18);
    screen.position.set(0, 0.98, headZ + 0.06);
    screen.rotation.x = 0.95;
    chassis.add(nose, belly, sideL, sideR, screen);
    // twin slit headlights and accent stripes
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.04), headlightMat);
      lamp.position.set(s * 0.075, 0.82, headZ + 0.45);
      lamp.rotation.z = s * 0.25;
      chassis.add(lamp);
      headlightMeshes.push(lamp);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.04, 0.44), new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.4 }));
      stripe.position.set(s * 0.232, 0.58, 0.18);
      stripe.rotation.x = -0.35;
      chassis.add(stripe);
      const mirror = ellipsoid(0.05, 0.03, 0.02, paintMat, 10, 6);
      mirror.position.set(s * 0.25, 0.98, headZ + 0.05);
      chassis.add(mirror);
    }
  } else {
    const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.62, 6, 12), seatMat);
    seat.rotation.x = Math.PI / 2;
    seat.scale.set(1.25, 1, 0.55);
    seat.position.set(0, 0.88, -0.42);
    chassis.add(seat);
    for (const s of [-1, 1]) {
      chassis.add(tube([v3(s * 0.12, 0.86, -0.08), v3(s * 0.13, 0.86, -0.42), v3(s * 0.12, 0.86, -0.76)], 0.006, chromeMat, 4));
    }
    for (const s of [-1, 1]) {
      const panel = ellipsoid(0.02, 0.1, 0.17, paintMat, 10, 8);
      panel.position.set(s * 0.13, 0.66, -0.28);
      chassis.add(panel);
    }
    const tailCowl = ellipsoid(0.1, 0.06, 0.16, paintMat, 14, 8);
    tailCowl.position.set(0, 0.78, -0.88);
    chassis.add(tailCowl);
    // foot pegs for the passenger
    for (const s of [-1, 1]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), blackMat);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(s * 0.2, 0.34, -0.42);
      chassis.add(peg);
    }
  }
  // rider foot pegs
  for (const s of [-1, 1]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), blackMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(s * 0.19, sport ? 0.42 : 0.3, sport ? -0.2 : 0.02);
    chassis.add(peg);
  }

  // ---- lights and plate
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(sport ? 0.12 : 0.1, 0.045, 0.04), taillightMat);
  tailLamp.position.set(0, sport ? 0.96 : 0.82, sport ? -0.95 : -1.02);
  chassis.add(tailLamp);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.01), new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.5 }));
  plate.position.set(0, sport ? 0.74 : 0.68, sport ? -0.98 : -1.05);
  plate.rotation.x = 0.25;
  chassis.add(plate);
  const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.8 });
  for (const s of [-1, 1]) {
    const ind = ellipsoid(0.022, 0.018, 0.03, indicatorMat, 8, 6);
    ind.position.set(s * 0.13, sport ? 0.88 : 0.8, sport ? -0.9 : -0.98);
    chassis.add(ind);
  }

  // ---- seated rider (shown when someone else is riding)
  const driverHead = buildSeatedRider(spec.isPolice ? 0x1e3a8a : spec.bodyColor, sport, true);
  driverHead.position.set(0, sport ? 0.86 : 0.9, sport ? -0.22 : -0.3);
  chassis.add(driverHead);

  const keep = new Set<THREE.Object3D>([driverHead, ...headlightMeshes]);
  mergeStaticMeshes(chassis, keep);
  mergeStaticMeshes(steer, keep);
  for (const w of wheels) mergeStaticMeshes(w, keep);
  const seat: RiderSeat = sport
    ? { hip: v3(0, 0.99, -0.34), lean: 0.62, foot: v3(0.2, 0.5, -0.24), astride: true, grips: [1, -1].map((s) => gripAt(steer, s * 0.32, -0.02, -0.1)) }
    : { hip: v3(0, 1.02, -0.36), lean: 0.1, foot: v3(0.21, 0.39, 0.0), astride: true, grips: [1, -1].map((s) => gripAt(steer, s * 0.35, 0.17, -0.11)) };
  return { wheels, frontSteerPivots, headlightMeshes, taillightMat, paintMat, driverHead, seat };
}

/** A rounded seated rider/pilot figure (torso, helmet or head, arms forward, legs). */
export function buildSeatedRider(shirt: number, crouched: boolean, helmet: boolean) {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
  const lean = crouched ? 0.75 : 0.18;
  const torso = new THREE.Group();
  torso.rotation.x = lean;
  g.add(torso);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 12), shirtMat);
  chest.scale.set(1.15, 1, 0.75);
  chest.position.y = 0.28;
  torso.add(chest);
  const headG = new THREE.Group();
  headG.position.y = 0.66;
  headG.rotation.x = -lean * 0.8;
  torso.add(headG);
  if (helmet) {
    const shell = ellipsoid(0.135, 0.145, 0.15, new THREE.MeshPhysicalMaterial({ color: 0x111827, roughness: 0.25, clearcoat: 1 }), 18, 12);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 10, -0.9, 1.8, 1.0, 0.75),
      new THREE.MeshPhysicalMaterial({ color: 0x0b1220, metalness: 0.6, roughness: 0.05 }),
    );
    visor.rotation.y = Math.PI / 2;
    visor.scale.set(1.02, 1.02, 1.02);
    headG.add(shell, visor);
  } else {
    const head = ellipsoid(0.1, 0.12, 0.11, skinMat, 16, 12);
    headG.add(head);
  }
  for (const s of [-1, 1]) {
    // arm reaching forward to the bars
    const arm = tube([v3(s * 0.2, 0.46, 0), v3(s * 0.26, 0.3, 0.2), v3(s * 0.3, 0.26 - lean * 0.15, 0.42)], 0.045, shirtMat, 8);
    torso.add(arm);
    const hand = ellipsoid(0.04, 0.03, 0.05, skinMat, 8, 6);
    hand.position.set(s * 0.3, 0.26 - lean * 0.15, 0.45);
    torso.add(hand);
    // thigh forward, shin down to the peg
    const leg = tube([v3(s * 0.11, 0.02, 0), v3(s * 0.17, -0.02, 0.28), v3(s * 0.19, -0.48, crouched ? 0.06 : 0.3)], 0.065, pantsMat, 8);
    g.add(leg);
    const boot = ellipsoid(0.05, 0.045, 0.11, new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.7 }), 10, 6);
    boot.position.set(s * 0.19, -0.52, crouched ? 0.1 : 0.36);
    g.add(boot);
  }
  mergeStaticMeshes(torso, new Set([headG]));
  mergeStaticMeshes(g, new Set([torso]));
  return g;
}

// ------------------------------------------------------------------ boats

interface HullOpts {
  length: number;
  beam: number;
  depth: number;
  /** extra height of the sheer line at the bow */
  sheerRise: number;
  /** V-shape of the bottom (rise per metre out from the keel) */
  deadrise: number;
  /** how wide the transom is relative to the max beam */
  transom: number;
  /** y of the keel (below the waterline) */
  keelY: number;
  waterlineY: number;
}

/**
 * A smooth lofted hull: cross-sections from transom to stem, a V bottom that rises toward
 * the bow, a flared topside and a sheer line that sweeps up forward. Material groups:
 * 0 topsides, 1 antifouling bottom, 2 boot stripe, 3 transom.
 */
export function buildHullGeometry(o: HullOpts) {
  const NZ = 26;
  const NS = 7; // points per side from keel to sheer
  const halfL = o.length / 2;
  const sec: THREE.Vector3[][] = [];
  for (let i = 0; i <= NZ; i++) {
    const t = i / NZ; // 0 stern → 1 bow
    const z = -halfL + t * o.length;
    const b =
      (o.beam / 2) *
      (t < 0.5 ? o.transom + (1 - o.transom) * Math.sin((t / 0.5) * Math.PI * 0.5) : Math.pow(Math.cos(((t - 0.5) / 0.5) * Math.PI * 0.5), 0.75));
    const sheer = o.keelY + o.depth + o.sheerRise * t * t;
    const keelLift = t > 0.62 ? Math.pow((t - 0.62) / 0.38, 1.8) * o.depth * 0.75 : 0;
    const keel = o.keelY + keelLift;
    const row: THREE.Vector3[] = [];
    for (let j = -NS; j <= NS; j++) {
      const u = Math.abs(j) / NS;
      const side = Math.sign(j);
      let x: number;
      let y: number;
      if (u <= 0.5) {
        // bottom: keel to chine
        const k = u / 0.5;
        x = b * 0.88 * k;
        y = keel + o.deadrise * x * (1 + t * 0.6);
      } else {
        // topside: chine up to the flared sheer
        const k = (u - 0.5) / 0.5;
        const chineY = keel + o.deadrise * b * 0.88 * (1 + t * 0.6);
        x = b * (0.88 + 0.12 * Math.sin(k * Math.PI * 0.5));
        y = chineY + (sheer - chineY) * k;
      }
      row.push(new THREE.Vector3(side * x, y, z));
    }
    sec.push(row);
  }
  const groups: number[][] = [[], [], [], []];
  const pos: number[] = [];
  const push = (g: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const base = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    groups[g].push(base, base + 1, base + 2);
  };
  const band = (y: number) => (y < o.waterlineY ? 1 : y < o.waterlineY + 0.09 ? 2 : 0);
  for (let i = 0; i < NZ; i++) {
    for (let j = 0; j < 2 * NS; j++) {
      const a = sec[i][j];
      const b = sec[i][j + 1];
      const c = sec[i + 1][j + 1];
      const d = sec[i + 1][j];
      const g = band((a.y + b.y + c.y + d.y) / 4);
      // outward winding
      push(g, a, c, b);
      push(g, a, d, c);
    }
  }
  // transom
  const tr = sec[0];
  const mid = new THREE.Vector3(0, (tr[0].y + tr[NS].y) / 2, tr[0].z);
  for (let j = 0; j < 2 * NS; j++) push(3, mid, tr[j], tr[j + 1]);
  // order indices by group
  const index: number[] = [];
  const geo = new THREE.BufferGeometry();
  let start = 0;
  groups.forEach((list, gi) => {
    index.push(...list);
    geo.addGroup(start, list.length, gi);
    start += list.length;
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geometry: geo, sections: sec, sheerAt: (t: number) => sec[Math.round(Math.min(1, Math.max(0, t)) * NZ)][2 * NS] };
}

/** Flat deck panel following the sheer line between two hull stations. */
function deckBetween(sections: THREE.Vector3[][], from: number, to: number, drop: number, mat: THREE.Material) {
  const NZ = sections.length - 1;
  const i0 = Math.round(from * NZ);
  const i1 = Math.round(to * NZ);
  const pos: number[] = [];
  for (let i = i0; i < i1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    const pa = a[a.length - 1];
    const sa = a[0];
    const pb = b[b.length - 1];
    const sb = b[0];
    const y1 = Math.min(pa.y, sa.y) - drop;
    const y2 = Math.min(pb.y, sb.y) - drop;
    const shrink = 0.985;
    pos.push(sa.x * shrink, y1, sa.z, pa.x * shrink, y1, pa.z, pb.x * shrink, y2, pb.z);
    pos.push(sa.x * shrink, y1, sa.z, pb.x * shrink, y2, pb.z, sb.x * shrink, y2, sb.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  (m.material as THREE.Material).side = THREE.DoubleSide;
  return m;
}

function railAlongSheer(sections: THREE.Vector3[][], from: number, to: number, height: number, mat: THREE.Material, posts = 6) {
  const g = new THREE.Group();
  const NZ = sections.length - 1;
  for (const side of [0, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = Math.round(from * NZ); i <= Math.round(to * NZ); i++) {
      const row = sections[i];
      const p = row[side === 0 ? 0 : row.length - 1];
      pts.push(new THREE.Vector3(p.x * 0.95, p.y + height, p.z));
    }
    if (pts.length < 2) continue;
    g.add(tube(pts, 0.022, mat, 6));
    for (let k = 0; k < posts; k++) {
      const p = pts[Math.round((k / Math.max(1, posts - 1)) * (pts.length - 1))];
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, height, 6), mat);
      post.position.set(p.x, p.y - height / 2, p.z);
      g.add(post);
    }
  }
  return g;
}

export function buildBoat(spec: VehicleSpec, root: THREE.Group, chassis: THREE.Group): BuiltParts {
  const isShip = spec.kind === 'ship';
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: 0.15,
    roughness: 0.28,
    clearcoat: 0.9,
    side: THREE.DoubleSide,
  });
  const bottomMat = new THREE.MeshStandardMaterial({ color: isShip ? 0x7f1d1d : 0x1e293b, roughness: 0.7, side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.45, side: THREE.DoubleSide });
  const transomMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5, side: THREE.DoubleSide });
  const deckMat = new THREE.MeshStandardMaterial({ color: isShip ? 0x9ca3af : 0xc9a27a, roughness: 0.82 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdfe5ec, metalness: 0.92, roughness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b2236,
    metalness: 0.5,
    roughness: 0.06,
    transparent: true,
    opacity: 0.82,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xf1e7d0, roughness: 0.7 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ed, emissiveIntensity: 2.4 });
  const headlightMeshes: THREE.Mesh[] = [];
  let propeller: THREE.Group | undefined;

  const L = spec.length;
  const W = spec.width;
  const halfL = L / 2;

  if (isShip) {
    const hull = buildHullGeometry({
      length: L,
      beam: W,
      depth: 1.55,
      sheerRise: 0.45,
      deadrise: 0.18,
      transom: 0.82,
      keelY: -0.35,
      waterlineY: 0.12,
    });
    chassis.add(new THREE.Mesh(hull.geometry, [paintMat, bottomMat, stripeMat, paintMat]));
    chassis.add(deckBetween(hull.sections, 0, 0.97, 0.06, deckMat));
    chassis.add(railAlongSheer(hull.sections, 0.02, 0.92, 0.55, whiteMat, 9));

    const deckY = -0.35 + 1.55 - 0.06;
    // two-tier superstructure with rounded front and window bands
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(W * 0.36, L * 0.38, 6, 16), whiteMat);
    lower.rotation.x = Math.PI / 2;
    lower.scale.set(1, 1, 1.0);
    lower.position.set(0, deckY + 0.55, -0.6);
    lower.scale.z = 1.1 / (W * 0.72);
    chassis.add(lower);
    const band = new THREE.Mesh(new THREE.CapsuleGeometry(W * 0.365, L * 0.38, 6, 16), glassMat);
    band.rotation.x = Math.PI / 2;
    band.scale.z = 0.32 / (W * 0.73);
    band.position.set(0, deckY + 0.68, -0.6);
    chassis.add(band);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(W * 0.3, L * 0.2, 6, 16), whiteMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.z = 0.85 / (W * 0.6);
    upper.position.set(0, deckY + 1.5, -0.2);
    chassis.add(upper);
    const bridgeGlass = new THREE.Mesh(new THREE.CapsuleGeometry(W * 0.305, L * 0.2, 6, 16), glassMat);
    bridgeGlass.rotation.x = Math.PI / 2;
    bridgeGlass.scale.z = 0.3 / (W * 0.61);
    bridgeGlass.position.set(0, deckY + 1.62, -0.2);
    chassis.add(bridgeGlass);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.06, L * 0.36), darkMat);
    roof.position.set(0, deckY + 1.96, -0.2);
    chassis.add(roof);
    // funnel with company band
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.3, 18), paintMat);
    funnel.scale.z = 1.5;
    funnel.rotation.x = -0.12;
    funnel.position.set(0, deckY + 2.45, -1.9);
    const fBand = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.24, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 }));
    fBand.scale.z = 1.5;
    fBand.rotation.x = -0.12;
    fBand.position.set(0, deckY + 2.62, -1.92);
    const fTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 18), darkMat);
    fTop.scale.z = 1.5;
    fTop.position.set(0, deckY + 3.1, -1.98);
    chassis.add(funnel, fBand, fTop);
    // mast with radar and lights
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.6, 8), whiteMat);
    mast.position.set(0, deckY + 2.75, 0.3);
    const radar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.1), darkMat);
    radar.position.set(0, deckY + 3.25, 0.3);
    const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), headlightMat);
    mastLight.position.set(0, deckY + 3.58, 0.3);
    chassis.add(mast, radar, mastLight);
    // orange lifeboats on davits either side
    for (const s of [-1, 1]) {
      const lb = buildHullGeometry({ length: 1.7, beam: 0.62, depth: 0.42, sheerRise: 0.06, deadrise: 0.3, transom: 0.4, keelY: 0, waterlineY: -1 });
      const lbMesh = new THREE.Mesh(lb.geometry, new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, side: THREE.DoubleSide }));
      lbMesh.position.set(s * (W * 0.4), deckY + 1.15, -1.2);
      const cover = ellipsoid(0.28, 0.16, 0.8, new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }), 14, 8);
      cover.position.set(s * (W * 0.4), deckY + 1.55, -1.2);
      chassis.add(lbMesh, cover);
      for (const dz of [-0.75, 0.75]) {
        const davit = tube([v3(s * W * 0.33, deckY, -1.2 + dz), v3(s * W * 0.36, deckY + 1.4, -1.2 + dz), v3(s * W * 0.42, deckY + 1.75, -1.2 + dz)], 0.03, whiteMat, 6);
        chassis.add(davit);
      }
    }
    // anchor hawse and bow name panel
    for (const s of [-1, 1]) {
      const hawse = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), darkMat);
      const p = hull.sheerAt(0.88);
      hawse.position.set(s * (Math.abs(p.x) + 0.02), p.y - 0.35, p.z);
      hawse.rotation.y = s * Math.PI / 2;
      chassis.add(hawse);
    }
    const searchLight = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 14), headlightMat);
    searchLight.rotation.x = Math.PI / 2;
    searchLight.position.set(0, deckY + 2.02, 0.75);
    chassis.add(searchLight);
    headlightMeshes.push(searchLight);
    propeller = new THREE.Group();
    propeller.position.set(0, -0.15, -halfL + 0.15);
    for (let i = 0; i < 4; i++) {
      const blade = ellipsoid(0.2, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.9, roughness: 0.3 }), 8, 6);
      blade.rotation.z = (i * Math.PI) / 2;
      blade.position.set(Math.cos((i * Math.PI) / 2) * 0.16, Math.sin((i * Math.PI) / 2) * 0.16, 0);
      propeller.add(blade);
    }
    chassis.add(propeller);
  } else {
    // ---- sport runabout / speedboat
    const depth = 0.88;
    const hull = buildHullGeometry({
      length: L,
      beam: W,
      depth,
      sheerRise: 0.22,
      deadrise: 0.38,
      transom: 0.86,
      keelY: -0.22,
      waterlineY: 0.08,
    });
    chassis.add(new THREE.Mesh(hull.geometry, [paintMat, bottomMat, stripeMat, transomMat]));
    // foredeck and cockpit floor
    chassis.add(deckBetween(hull.sections, 0.58, 0.99, 0.01, paintMat));
    const floor = deckBetween(hull.sections, 0.04, 0.6, 0.48, deckMat);
    chassis.add(floor);
    const sheerY = -0.22 + depth;
    // rub rail along the gunwale
    const NZ = hull.sections.length - 1;
    for (const side of [0, 1]) {
      const pts = hull.sections.slice(0, NZ).map((row) => {
        const p = row[side === 0 ? 0 : row.length - 1];
        return new THREE.Vector3(p.x * 1.005, p.y - 0.02, p.z);
      });
      chassis.add(tube(pts, 0.028, chromeMat, 6));
    }
    // bow rail
    chassis.add(railAlongSheer(hull.sections, 0.66, 0.95, 0.3, chromeMat, 4));
    // centre console with a wraparound windscreen
    const consoleZ = -halfL + L * 0.56;
    const consoleBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.36, 6, 14), whiteMat);
    consoleBody.rotation.z = Math.PI / 2;
    consoleBody.scale.set(1.3, 1, 0.75);
    consoleBody.position.set(0, sheerY - 0.12, consoleZ);
    chassis.add(consoleBody);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.3), darkMat);
    dash.position.set(0, sheerY + 0.16, consoleZ - 0.05);
    dash.rotation.x = -0.4;
    chassis.add(dash);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 6, 18), darkMat);
    wheel.position.set(-0.18, sheerY + 0.26, consoleZ - 0.2);
    wheel.rotation.x = -0.6;
    chassis.add(wheel);
    const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.4, 24, 1, true, -1.2, 2.4), glassMat);
    screen.material.side = THREE.DoubleSide;
    screen.position.set(0, sheerY + 0.35, consoleZ - 0.35);
    screen.scale.z = 0.7;
    chassis.add(screen);
    const screenFrame = tube(
      Array.from({ length: 11 }, (_, k) => {
        const a = -1.2 + (k / 10) * 2.4;
        return new THREE.Vector3(Math.sin(a) * 0.62, sheerY + 0.55, consoleZ - 0.35 + Math.cos(a) * 0.62 * 0.7);
      }),
      0.014,
      chromeMat,
      5,
    );
    chassis.add(screenFrame);
    // bucket seats behind the console and a rear bench
    for (const s of [-1, 1]) {
      const cushion = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.18, 4, 10), seatMat);
      cushion.rotation.z = Math.PI / 2;
      cushion.scale.set(0.7, 1, 1);
      cushion.position.set(s * 0.34, sheerY - 0.25, consoleZ - 0.9);
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.2, 4, 10), seatMat);
      back.rotation.z = Math.PI / 2;
      back.rotation.x = 0.25;
      back.scale.set(0.45, 1, 1);
      back.position.set(s * 0.34, sheerY + 0.05, consoleZ - 1.08);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 8), chromeMat);
      ped.position.set(s * 0.34, sheerY - 0.45, consoleZ - 0.9);
      chassis.add(cushion, back, ped);
    }
    const bench = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, W * 0.62, 4, 12), seatMat);
    bench.rotation.z = Math.PI / 2;
    bench.scale.set(0.6, 1, 1);
    bench.position.set(0, sheerY - 0.24, -halfL + 0.55);
    chassis.add(bench);
    // outboard motor on the transom
    const ob = new THREE.Group();
    ob.position.set(0, sheerY - 0.05, -halfL - 0.16);
    const cowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.22, 6, 14), new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.3, clearcoat: 1 }));
    cowl.scale.set(0.85, 1, 1.05);
    cowl.position.y = 0.2;
    const cowlStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.203, 0.05, 6, 14), stripeMat);
    cowlStripe.scale.set(0.86, 1, 1.06);
    cowlStripe.position.y = 0.12;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.75, 0.2), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }));
    leg.position.set(0, -0.35, -0.02);
    const cav = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.36), darkMat);
    cav.position.set(0, -0.6, 0.02);
    const gearcase = ellipsoid(0.06, 0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }), 10, 8);
    gearcase.position.set(0, -0.72, 0.02);
    ob.add(cowl, cowlStripe, leg, cav, gearcase);
    chassis.add(ob);
    propeller = new THREE.Group();
    propeller.position.set(0, sheerY - 0.77, -halfL - 0.32);
    for (let i = 0; i < 3; i++) {
      const blade = ellipsoid(0.12, 0.045, 0.012, new THREE.MeshStandardMaterial({ color: 0xa8b0bb, metalness: 0.9, roughness: 0.25 }), 8, 6);
      const a = (i * Math.PI * 2) / 3;
      blade.rotation.z = a;
      blade.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
      propeller.add(blade);
    }
    chassis.add(propeller);
    // navigation lights: green starboard, red port, white stern pole
    const bowP = hull.sheerAt(0.95);
    const nav = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), headlightMat);
    nav.position.set(0, bowP.y + 0.04, bowP.z - 0.12);
    chassis.add(nav);
    headlightMeshes.push(nav);
    for (const [s, c] of [[1, 0x22c55e], [-1, 0xef4444]] as const) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 }));
      l.position.set(s * 0.16, bowP.y + 0.04, bowP.z - 0.2);
      chassis.add(l);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 6), chromeMat);
    pole.position.set(0.5, sheerY + 0.4, -halfL + 0.3);
    chassis.add(pole);
  }

  const taillightMat = new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 1.4 });
  const driverHead = buildSeatedRider(0xf59e0b, false, false);
  if (isShip) driverHead.position.set(0, -0.35 + 1.55 + 1.2, 0.2);
  else driverHead.position.set(-0.18, -0.22 + 0.88 - 0.1, -halfL + L * 0.56 - 0.85);
  chassis.add(driverHead);
  const keep = new Set<THREE.Object3D>([driverHead, ...headlightMeshes]);
  if (propeller) keep.add(propeller);
  mergeStaticMeshes(chassis, keep);
  if (propeller) mergeStaticMeshes(propeller, new Set());
  void root;
  // you stand at the wheel; the ferry's is indoors
  const deck = -0.22 + 0.88;
  const con = -halfL + L * 0.56;
  const seat: RiderSeat | undefined = isShip
    ? undefined
    : { hip: v3(-0.18, deck + 0.28, con - 0.52), lean: 0.08, foot: v3(-0.06, deck - 0.52, con - 0.5), grips: [1, -1].map((s) => gripAt(chassis, -0.18 + s * 0.12, deck + 0.27, con - 0.21)) };
  return { wheels: [], frontSteerPivots: [], headlightMeshes, taillightMat, paintMat, driverHead, propeller, seat };
}

import * as THREE from 'three';

/**
 * Sculpted car bodies: a smooth surface lofted through cross-sections along the car, so a
 * vehicle has a rounded nose and tail, sides that bulge and tuck in towards the glass, a raked
 * windscreen and rear window, wheel arches cut into the flanks, and real window/pillar areas.
 *
 * Car space: +Z forward, +X right, +Y up, origin on the ground under the middle of the car.
 */

export type CarStyle = 'sedan' | 'sport' | 'suv' | 'van';

export interface CarShapeParams {
  style: CarStyle;
  length: number;
  width: number;
  height: number;
  groundClearance: number;
  wheelRadius: number;
  /** Wheel centre z positions (front, rear). */
  wheelZ: [number, number];
  /** Optional livery colour painted onto the body (vertex colours), or null for plain paint. */
  livery?: (x: number, y: number, z: number, belt: number) => number | null;
}

export interface CarBody {
  /** Groups: 0 paint, 1 glass, 2 black trim, 3 livery (vertex colours). */
  geometry: THREE.BufferGeometry;
  belt: (z: number) => number;
  top: (z: number) => number;
  halfWidth: (z: number) => number;
  /** z where glass starts at the front (windscreen base) and ends at the back. */
  windscreenZ: number;
  rearGlassZ: number;
  roofFrontZ: number;
  roofRearZ: number;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

interface StyleDef {
  /** Belt line (top of doors / hood / deck) at the nose, cowl, mid, deck and tail, as height above clearance. */
  beltNose: number;
  beltCowl: number;
  beltDeck: number;
  beltTail: number;
  /** Fractions of half length (u = z / halfL): windscreen base, roof front, roof rear, rear glass base. */
  wsBase: number;
  roofFront: number;
  roofRear: number;
  rearBase: number;
  tumblehome: number;
  /** How much the plan view rounds off at the ends (0 square .. 0.3 very round). */
  endRound: number;
}

const STYLES: Record<CarStyle, StyleDef> = {
  sedan: { beltNose: 0.42, beltCowl: 0.56, beltDeck: 0.6, beltTail: 0.55, wsBase: 0.34, roofFront: 0.06, roofRear: -0.4, rearBase: -0.66, tumblehome: 0.17, endRound: 0.16 },
  sport: { beltNose: 0.3, beltCowl: 0.46, beltDeck: 0.5, beltTail: 0.48, wsBase: 0.26, roofFront: -0.06, roofRear: -0.3, rearBase: -0.8, tumblehome: 0.2, endRound: 0.2 },
  suv: { beltNose: 0.62, beltCowl: 0.74, beltDeck: 0.76, beltTail: 0.74, wsBase: 0.46, roofFront: 0.3, roofRear: -0.86, rearBase: -0.95, tumblehome: 0.1, endRound: 0.12 },
  van: { beltNose: 0.66, beltCowl: 0.84, beltDeck: 0.86, beltTail: 0.86, wsBase: 0.84, roofFront: 0.66, roofRear: -0.96, rearBase: -0.99, tumblehome: 0.05, endRound: 0.08 },
};

export function buildCarBody(p: CarShapeParams): CarBody {
  const s = STYLES[p.style];
  const halfL = p.length / 2;
  const halfW = p.width / 2;
  const gc = p.groundClearance;
  const roofY = p.height;

  const belt = (z: number) => {
    const u = z / halfL;
    let b: number;
    if (u > s.wsBase) b = s.beltCowl + (s.beltNose - s.beltCowl) * smooth((u - s.wsBase) / (1 - s.wsBase)) ** 0.8;
    else if (u > s.rearBase) b = s.beltCowl + (s.beltDeck - s.beltCowl) * smooth((s.wsBase - u) / (s.wsBase - s.rearBase));
    else b = s.beltDeck + (s.beltTail - s.beltDeck) * smooth((s.rearBase - u) / (1 + s.rearBase));
    return gc + b;
  };
  const cabin = (z: number) => {
    const u = z / halfL;
    if (u >= s.wsBase || u <= s.rearBase) return 0;
    if (u > s.roofFront) return smooth((s.wsBase - u) / (s.wsBase - s.roofFront));
    if (u < s.roofRear) return smooth((u - s.rearBase) / (s.roofRear - s.rearBase));
    return 1;
  };
  const top = (z: number) => {
    const b = belt(z);
    const c = cabin(z);
    const u = z / halfL;
    // gentle roof arc front to back
    const arc = c * 0.03 * (1 - ((u - (s.roofFront + s.roofRear) / 2) / ((s.roofFront - s.roofRear) / 2 + 1e-3)) ** 2);
    return b + (roofY - b) * c + Math.max(0, arc) + (1 - c) * 0.035;
  };
  const halfWidth = (z: number) => {
    const t = Math.max(0, (Math.abs(z) / halfL - 0.72) / 0.28);
    return halfW * (1 - s.endRound * t * t);
  };

  // ---- stations: dense near the ends so noses and tails round off smoothly
  const N = 44;
  const zs: number[] = [];
  for (let i = 0; i < N; i++) zs.push(-halfL + (p.length * (1 - Math.cos((Math.PI * i) / (N - 1)))) / 2);
  // extra stations around each wheel so arches are clean
  for (const wz of p.wheelZ) for (let k = -4; k <= 4; k++) zs.push(wz + (k / 4) * (p.wheelRadius + 0.1));
  zs.sort((a, b) => a - b);

  // Section control points (right half) and the material of the segment that follows each one.
  // 0 paint, 1 glass, 2 trim, 3 livery
  const SUB = 3;
  type Pt = [number, number];
  const ringsPos: number[][] = [];
  const ringsMat: number[][] = [];
  const archR = p.wheelRadius + 0.08;
  const archTop = (z: number) => {
    let y = -Infinity;
    for (const wz of p.wheelZ) {
      const dz = z - wz;
      if (Math.abs(dz) < archR) y = Math.max(y, p.wheelRadius + Math.sqrt(archR * archR - dz * dz));
    }
    return y;
  };

  for (const z of zs) {
    const w = halfWidth(z);
    const b = belt(z);
    const t = top(z);
    const c = cabin(z);
    const u = z / halfL;
    const yb = gc + 0.02 * (Math.abs(u) > 0.88 ? (Math.abs(u) - 0.88) / 0.12 : 0) * 4;
    const wr = w * (1 - 0.07 - s.tumblehome * c);
    const ctrl: Pt[] = [
      [0, yb],
      [w * 0.86, yb],
      [w * 0.985, yb + 0.1],
      [w, yb + (b - yb) * 0.5],
      [w * 0.975, b - 0.03],
      [w * 0.935, b + 0.012],
      [wr, b + (t - b) * 0.9],
      [wr * 0.9, t - 0.005 * c],
      [0, t + 0.012],
    ];
    // arches: lift the lower flank above each wheel
    const at = archTop(z);
    if (at > -Infinity) {
      for (let k = 0; k <= 3; k++) {
        const lim = ctrl[4][1] - 0.04;
        if (ctrl[k][1] < at) ctrl[k][1] = Math.min(lim, k === 3 ? Math.max(ctrl[k][1], at + 0.02) : at);
      }
      ctrl[1][0] = Math.min(ctrl[1][0], w * 0.97);
    }
    const sideGlass = c > 0.55;
    const inPillarB = Math.abs(u - (s.roofFront + s.roofRear) / 2) < 0.03 && p.style !== 'van';
    const steepTop = c > 0.04 && c < 0.985;
    const segMat = [
      2, // underside
      2, // rocker / sill
      0,
      0,
      0, // shoulder → belt crease
      sideGlass ? (inPillarB ? 2 : 1) : 0, // side window
      0, // roof rail / A and C pillars
      steepTop && p.style !== 'van' ? 1 : steepTop && u > 0 ? 1 : steepTop && u < 0 ? 1 : 0, // windscreen / rear window / roof
    ];
    // Catmull-Rom through control points
    const pts: Pt[] = [];
    const mats: number[] = [];
    for (let k = 0; k < ctrl.length - 1; k++) {
      const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(ctrl.length - 1, k + 2)];
      for (let j = 0; j < SUB; j++) {
        const tt = j / SUB;
        const t2 = tt * tt, t3 = t2 * tt;
        const cr = (a: number, bb: number, cc: number, d: number) =>
          0.5 * (2 * bb + (-a + cc) * tt + (2 * a - 5 * bb + 4 * cc - d) * t2 + (-a + 3 * bb - 3 * cc + d) * t3);
        pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
        mats.push(segMat[k]);
      }
    }
    pts.push(ctrl[ctrl.length - 1]);
    mats.push(segMat[segMat.length - 1]);

    // full ring: right half bottom → top, then left half top → bottom
    const ring: number[] = [];
    const rmat: number[] = [];
    for (let k = 0; k < pts.length; k++) {
      ring.push(pts[k][0], pts[k][1], z);
      rmat.push(mats[k]);
    }
    for (let k = pts.length - 2; k >= 1; k--) {
      ring.push(-pts[k][0], pts[k][1], z);
      rmat.push(mats[k - 1]);
    }
    // livery override
    if (p.livery) {
      for (let k = 0; k < rmat.length; k++) {
        if (rmat[k] !== 0) continue;
        const x = ring[k * 3], y = ring[k * 3 + 1];
        if (p.livery(x, y, z, b) !== null) rmat[k] = 3;
      }
    }
    ringsPos.push(ring);
    ringsMat.push(rmat);
  }

  const R = ringsPos[0].length / 3;
  const positions: number[] = [];
  const colors: number[] = [];
  for (const ring of ringsPos) {
    for (let k = 0; k < R; k++) {
      const x = ring[k * 3], y = ring[k * 3 + 1], z = ring[k * 3 + 2];
      positions.push(x, y, z);
      const lc = p.livery ? p.livery(x, y, z, belt(z)) : null;
      const col = new THREE.Color(lc ?? 0xffffff);
      colors.push(col.r, col.g, col.b);
    }
  }
  const byMat: number[][] = [[], [], [], []];
  for (let i = 0; i < ringsPos.length - 1; i++) {
    for (let k = 0; k < R; k++) {
      const k2 = (k + 1) % R;
      const a = i * R + k, b2 = i * R + k2, c = (i + 1) * R + k, d = (i + 1) * R + k2;
      const m = ringsMat[i][k];
      byMat[m].push(a, b2, c, b2, d, c);
    }
  }
  // end caps (nose dark lower grille area handled by separate meshes)
  for (const [ri, flip] of [[0, true], [ringsPos.length - 1, false]] as Array<[number, boolean]>) {
    const ring = ringsPos[ri];
    let cy = 0;
    for (let k = 0; k < R; k++) cy += ring[k * 3 + 1];
    cy /= R;
    const centre = positions.length / 3;
    positions.push(0, cy, ring[2]);
    colors.push(1, 1, 1);
    for (let k = 0; k < R; k++) {
      const a = ri * R + k, b2 = ri * R + ((k + 1) % R);
      if (flip) byMat[0].push(centre, b2, a);
      else byMat[0].push(centre, a, b2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const index: number[] = [];
  byMat.forEach((list, m) => {
    geometry.addGroup(index.length, list.length, m);
    for (const v of list) index.push(v);
  });
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  return {
    geometry,
    belt,
    top,
    halfWidth,
    windscreenZ: s.wsBase * halfL,
    rearGlassZ: s.rearBase * halfL,
    roofFrontZ: s.roofFront * halfL,
    roofRearZ: s.roofRear * halfL,
  };
}

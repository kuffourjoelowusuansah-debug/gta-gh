import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bordersNear, type BorderSeg } from './borders';
import { landFactorAt, toCoreSource } from './earthGeo';
import { roadsWithin, groundHeightAt, type SpatialIndex, addCollidersToIndex, removeCollidersFromIndex } from './worldLogic';
import type { BuildingCollider } from './types';

/**
 * What you see where two countries meet: a line of white border pillars across the land and,
 * where a road crosses, a customs checkpoint with booths, barrier arms, flags and a welcome sign.
 */

const RANGE = 650;

function boxGeo(w: number, h: number, d: number, x: number, y: number, z: number, rotY: number, color: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  g.rotateY(rotY);
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** A bold colour for a country's flag stripes (stable per name). */
function flagColors(name: string): [number, number, number] {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const pal = [0xce1126, 0x006b3f, 0xfcd116, 0x002395, 0xffffff, 0x000000, 0xef7d00, 0x0072c6, 0x009e49, 0x8d1b3d];
  return [pal[h % pal.length], pal[(h >> 4) % pal.length], pal[(h >> 8) % pal.length]];
}

function signTexture(lines: string[]): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0b3d91';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(lines[0], 256, 70);
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(lines[1].toUpperCase().slice(0, 18), 256, 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function segIntersect(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number) {
  const r1x = bx - ax;
  const r1z = bz - az;
  const r2x = dx - cx;
  const r2z = dz - cz;
  const den = r1x * r2z - r1z * r2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * r2z - (cz - az) * r2x) / den;
  const u = ((cx - ax) * r1z - (cz - az) * r1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: ax + r1x * t, z: az + r1z * t, t };
}

export class BorderScenery {
  group = new THREE.Group();
  private lastX = 1e12;
  private lastZ = 1e12;
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  private colliders: BuildingCollider[] = [];
  private signs: THREE.Material[] = [];

  constructor(private getIndex: () => SpatialIndex) {
    this.group.name = 'border-scenery';
  }

  /** Rebuild when the player has moved a fair way. */
  update(px: number, pz: number, force = false) {
    if (!force && Math.hypot(px - this.lastX, pz - this.lastZ) < 220) return;
    this.lastX = px;
    this.lastZ = pz;
    this.clear();
    if (toCoreSource(px, pz)) return;
    const segs = bordersNear(px, pz, RANGE);
    if (!segs.length) return;
    const geos: THREE.BufferGeometry[] = [];
    for (const s of segs) this.addPillars(s, px, pz, geos);
    // checkpoints where roads cross
    const done: Array<{ x: number; z: number }> = [];
    const roads = roadsWithin(px, pz, RANGE).filter((r) => r.name.endsWith('Highway'));
    for (const s of segs) {
      for (const r of roads) {
        if (Math.max(r.x1, r.x2) < Math.min(s.x1, s.x2) || Math.min(r.x1, r.x2) > Math.max(s.x1, s.x2)) continue;
        if (Math.max(r.z1, r.z2) < Math.min(s.z1, s.z2) || Math.min(r.z1, r.z2) > Math.max(s.z1, s.z2)) continue;
        const hit = segIntersect(r.x1, r.z1, r.x2, r.z2, s.x1, s.z1, s.x2, s.z2);
        if (!hit || Math.hypot(hit.x - px, hit.z - pz) > RANGE) continue;
        if (done.some((d) => Math.hypot(d.x - hit.x, d.z - hit.z) < 60)) continue;
        if (landFactorAt(hit.x, hit.z) < 0.9) continue; // no customs post on a lake causeway
        done.push(hit);
        this.addCheckpoint(hit.x, hit.z, Math.atan2(r.x2 - r.x1, r.z2 - r.z1), r.width ?? 12, s, r, geos);
      }
    }
    if (geos.length) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        const m = new THREE.Mesh(merged, this.mat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.group.add(m);
      }
    }
    if (this.colliders.length) addCollidersToIndex(this.getIndex(), this.colliders, []);
  }

  private addPillars(s: BorderSeg, px: number, pz: number, geos: THREE.BufferGeometry[]) {
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const step = 28;
    const ang = Math.atan2(dx, dz);
    for (let d = (Math.ceil((len * 0.5) / step) * step) % step; d < len; d += step) {
      const x = s.x1 + (dx * d) / len;
      const z = s.z1 + (dz * d) / len;
      if (Math.abs(x - px) > RANGE || Math.abs(z - pz) > RANGE) continue;
      if (landFactorAt(x, z) < 0.9) continue;
      const y = groundHeightAt(x, z);
      geos.push(boxGeo(0.32, 1.1, 0.32, x, y - 0.1, z, ang, 0xf5f5f4));
      geos.push(boxGeo(0.36, 0.22, 0.36, x, y + 1.0, z, ang, 0xb91c1c));
      // painted line on the ground between pillars
      geos.push(boxGeo(0.18, 0.06, step * 0.6, x + (dx / len) * step * 0.5, groundHeightAt(x + (dx / len) * step * 0.5, z + (dz / len) * step * 0.5) + 0.02, z + (dz / len) * step * 0.5, ang, 0xfacc15));
    }
  }

  private addCheckpoint(
    x: number,
    z: number,
    roadAng: number,
    width: number,
    s: BorderSeg,
    road: { x1: number; z1: number; x2: number; z2: number },
    geos: THREE.BufferGeometry[],
  ) {
    const y = groundHeightAt(x, z);
    const fx = Math.sin(roadAng);
    const fz = Math.cos(roadAng);
    const sx = Math.cos(roadAng);
    const sz = -Math.sin(roadAng);
    const half = width / 2;
    // booths on both shoulders, a canopy across the road, barrier arms raised
    for (const side of [-1, 1]) {
      const bx = x + sx * (half + 2.6) * side;
      const bz = z + sz * (half + 2.6) * side;
      geos.push(boxGeo(2.6, 2.7, 3.2, bx, y, bz, roadAng, 0xf8fafc));
      geos.push(boxGeo(3.0, 0.25, 3.6, bx, y + 2.7, bz, roadAng, 0x1e3a8a));
      geos.push(boxGeo(2.65, 0.9, 1.2, bx, y + 1.1, bz + 0.01, roadAng, 0x7dd3fc)); // windows band
      this.colliders.push({
        id: `border-booth-${Math.round(bx)}-${Math.round(bz)}`,
        minX: bx - 1.7,
        maxX: bx + 1.7,
        minZ: bz - 1.7,
        maxZ: bz + 1.7,
        height: 3,
        style: 'diner',
        color: 0xf8fafc,
        accentColor: 0x1e3a8a,
      } as BuildingCollider);
      // barrier: post + raised striped arm (open, so traffic keeps flowing)
      const px2 = x + sx * (half + 0.6) * side + fx * 6 * side;
      const pz2 = z + sz * (half + 0.6) * side + fz * 6 * side;
      geos.push(boxGeo(0.35, 1.1, 0.35, px2, y, pz2, roadAng, 0x334155));
      for (let k = 0; k < 5; k++) {
        const g = boxGeo(0.14, 0.9, 0.14, 0, 0, 0, 0, k % 2 ? 0xffffff : 0xdc2626);
        g.rotateZ(side * 0.35);
        g.translate(0, 0, 0);
        g.rotateY(roadAng);
        g.translate(px2 - sx * side * (0.2 + k * 0.32), y + 1.05 + k * 0.82, pz2 - sz * side * (0.2 + k * 0.32));
        geos.push(g);
      }
      // flag pole with the country's colours on each side of the line
      const country = side < 0 ? s.a : s.b;
      const [c1, c2, c3] = flagColors(country);
      const fpx = x + sx * (half + 6) * side + fx * 3 * side;
      const fpz = z + sz * (half + 6) * side + fz * 3 * side;
      geos.push(boxGeo(0.12, 7, 0.12, fpx, y, fpz, roadAng, 0xd1d5db));
      geos.push(boxGeo(0.05, 0.4, 1.8, fpx, y + 6.4, fpz + 0.0, roadAng + Math.PI / 2, c1));
      geos.push(boxGeo(0.05, 0.4, 1.8, fpx, y + 6.0, fpz, roadAng + Math.PI / 2, c2));
      geos.push(boxGeo(0.05, 0.4, 1.8, fpx, y + 5.6, fpz, roadAng + Math.PI / 2, c3));
    }
    geos.push(boxGeo(width + 9, 0.35, 5, x, y + 5.2, z, roadAng, 0x1e293b));
    for (const side of [-1, 1]) {
      geos.push(boxGeo(0.4, 5.2, 0.4, x + sx * (half + 4.4) * side, y, z + sz * (half + 4.4) * side, roadAng, 0x475569));
    }
    // welcome signs facing traffic from each direction
    const dirToA = this.sideOf(s, road.x1, road.z1);
    for (const dir of [1, -1]) {
      // drivers heading in `dir` along the road are entering this country:
      const entering = (dir > 0) === (dirToA > 0) ? s.b : s.a;
      const tex = signTexture(['WELCOME TO', entering]);
      if (!tex) continue;
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
      this.signs.push(mat);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.3), mat);
      sign.position.set(x - fx * dir * 0.2, y + 6.6, z - fz * dir * 0.2);
      sign.rotation.y = roadAng + (dir > 0 ? Math.PI : 0);
      this.group.add(sign);
    }
  }

  /** +1 when the point is on the left of the border (country a), -1 on the right. */
  private sideOf(s: BorderSeg, x: number, z: number) {
    return (s.x2 - s.x1) * (z - s.z1) - (s.z2 - s.z1) * (x - s.x1) > 0 ? 1 : -1;
  }

  clear() {
    if (this.colliders.length) removeCollidersFromIndex(this.getIndex(), this.colliders, []);
    this.colliders = [];
    for (const c of [...this.group.children]) {
      c.removeFromParent();
      const m = c as THREE.Mesh;
      m.geometry?.dispose();
    }
    for (const m of this.signs) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
    this.signs = [];
  }
}

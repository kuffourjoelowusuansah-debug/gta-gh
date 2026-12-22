import * as THREE from 'three';
import { mergeStaticMeshes } from './bikeBoat';

/**
 * Firearm models. Convention (matches the character rig's weapon group): +z is the muzzle
 * direction, +y the top of the gun, and the firing hand's palm sits at about
 * (0, -0.035, 0.03). SUPPORT_POINTS gives where the other hand holds each gun.
 */

/** Where the firing hand's palm holds each gun (centre of the pistol grip). */
export const GRIP_POINTS: Record<'pistol' | 'smg' | 'shotgun' | 'rifle' | 'bomb', THREE.Vector3> = {
  pistol: new THREE.Vector3(0, -0.055, -0.006),
  smg: new THREE.Vector3(0, -0.06, -0.006),
  shotgun: new THREE.Vector3(0, -0.055, -0.085),
  rifle: new THREE.Vector3(0, -0.055, -0.018),
  bomb: new THREE.Vector3(0, -0.02, 0.1),
};

/** Back end of the stock, which goes into the shoulder when aiming. */
export const BUTT_POINTS: Record<'pistol' | 'smg' | 'shotgun' | 'rifle', THREE.Vector3> = {
  pistol: new THREE.Vector3(0, 0, -0.03),
  smg: new THREE.Vector3(0, 0.0, -0.265),
  shotgun: new THREE.Vector3(0, -0.02, -0.405),
  rifle: new THREE.Vector3(0, 0.0, -0.28),
};

export const SUPPORT_POINTS: Record<'pistol' | 'smg' | 'shotgun' | 'rifle', THREE.Vector3> = {
  pistol: new THREE.Vector3(-0.045, -0.055, 0.02),
  smg: new THREE.Vector3(0, -0.05, 0.24),
  shotgun: new THREE.Vector3(0, -0.035, 0.33),
  rifle: new THREE.Vector3(0, -0.04, 0.3),
};

interface GunMats {
  steel: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  bore: THREE.MeshStandardMaterial;
  sight: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
}

export function makeGunMats(): GunMats {
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.85, roughness: 0.32 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.1, roughness: 0.72 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.55, metalness: 0.05 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x4b525b, metalness: 0.9, roughness: 0.25 }),
    bore: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
    sight: new THREE.MeshStandardMaterial({ color: 0xf5f5f0, emissive: 0x9fffb0, emissiveIntensity: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1c3a4a, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.75 }),
  };
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.x = rx;
  return m;
}

/** cylinder along z */
function rod(r: number, len: number, mat: THREE.Material, x: number, y: number, z: number, seg = 12, r2 = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

/** extruded side profile (in the y-z plane) of thickness w, centred on x = 0 */
function profile(points: Array<[number, number]>, w: number, mat: THREE.Material, bevel = 0.004) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => (i === 0 ? shape.moveTo(z, y) : shape.lineTo(z, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: w - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 4,
  });
  // shape x → z, shape y → y, extrusion → x
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  geo.translate((w - bevel * 2) / 2, 0, 0);
  return new THREE.Mesh(geo, mat);
}

function triggerGroup(m: GunMats, z: number, y: number) {
  const g: THREE.Object3D[] = [];
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 16, Math.PI * 1.2), m.polymer);
  guard.rotation.y = Math.PI / 2;
  guard.rotation.x = Math.PI * 0.9;
  guard.position.set(0, y, z);
  const trig = box(0.008, 0.026, 0.008, m.metal, 0, y - 0.004, z - 0.002, 0.35);
  g.push(guard, trig);
  return g;
}

function finish(group: THREE.Group) {
  mergeStaticMeshes(group, new Set());
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return group;
}

export function buildPistol(m: GunMats) {
  const g = new THREE.Group();
  // slide with rear serrations, ejection port, sights and muzzle
  g.add(box(0.03, 0.034, 0.19, m.steel, 0, 0.022, 0.075));
  for (let i = 0; i < 6; i++) g.add(box(0.031, 0.026, 0.003, m.bore, 0, 0.024, -0.008 + i * 0.007));
  g.add(box(0.031, 0.012, 0.03, m.bore, 0.0, 0.03, 0.09));
  g.add(box(0.006, 0.008, 0.008, m.sight, 0, 0.043, 0.163));
  g.add(box(0.022, 0.008, 0.008, m.steel, 0, 0.043, -0.012));
  g.add(rod(0.0075, 0.004, m.bore, 0, 0.018, 0.171, 10));
  // polymer frame, dust-cover rail, grip with texture panel and magazine base
  g.add(profile([[-0.02, 0.006], [0.155, 0.006], [0.155, -0.006], [0.05, -0.008], [0.03, -0.012], [0.025, -0.014], [-0.022, -0.005]], 0.028, m.polymer));
  const grip = profile([[-0.03, 0.0], [0.03, 0.0], [0.018, -0.115], [-0.038, -0.11], [-0.04, -0.02]], 0.029, m.polymer, 0.006);
  g.add(grip);
  g.add(box(0.031, 0.06, 0.035, m.bore, 0, -0.06, -0.006, 0.18));
  g.add(box(0.032, 0.012, 0.06, m.steel, 0, -0.117, -0.01, 0.12));
  for (const p of triggerGroup(m, 0.045, -0.018)) g.add(p);
  return finish(g);
}

export function buildSmg(m: GunMats) {
  const g = new THREE.Group();
  // receiver and top rail
  g.add(profile([[-0.06, 0.05], [0.24, 0.05], [0.26, 0.03], [0.26, -0.015], [-0.06, -0.015]], 0.05, m.steel));
  for (let i = 0; i < 9; i++) g.add(box(0.03, 0.008, 0.012, m.metal, 0, 0.055, -0.04 + i * 0.03));
  // ventilated barrel shroud and suppressor-style muzzle
  g.add(rod(0.02, 0.12, m.steel, 0, 0.02, 0.31, 14));
  for (let i = 0; i < 4; i++) g.add(rod(0.0215, 0.012, m.bore, 0, 0.02, 0.27 + i * 0.026, 14));
  g.add(rod(0.011, 0.02, m.bore, 0, 0.02, 0.375, 10));
  // pistol grip, trigger guard, magazine (in the grip-forward well) and folding stock
  g.add(profile([[-0.03, -0.012], [0.03, -0.012], [0.015, -0.11], [-0.04, -0.105]], 0.034, m.polymer, 0.006));
  for (const p of triggerGroup(m, 0.05, -0.03)) g.add(p);
  g.add(box(0.026, 0.15, 0.034, m.steel, 0, -0.085, 0.12, -0.12));
  g.add(box(0.03, 0.012, 0.04, m.polymer, 0, -0.16, 0.13, -0.12));
  // short vertical foregrip
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.075, 10), m.polymer));
  g.children[g.children.length - 1].position.set(0, -0.05, 0.24);
  const stock = profile([[-0.06, 0.035], [-0.24, 0.025], [-0.26, 0.04], [-0.27, -0.05], [-0.25, -0.06], [-0.24, 0.0], [-0.06, 0.005]], 0.016, m.polymer, 0.003);
  g.add(stock);
  // sights
  g.add(box(0.012, 0.03, 0.012, m.metal, 0, 0.07, 0.235));
  g.add(box(0.022, 0.025, 0.012, m.metal, 0, 0.068, -0.03));
  return finish(g);
}

export function buildShotgun(m: GunMats) {
  const g = new THREE.Group();
  // receiver with loading port
  g.add(profile([[-0.08, 0.04], [0.14, 0.04], [0.15, 0.02], [0.15, -0.025], [-0.08, -0.03]], 0.046, m.steel));
  g.add(box(0.047, 0.016, 0.07, m.bore, 0, -0.024, 0.06));
  // barrel above the magazine tube, bead sight, muzzle
  g.add(rod(0.012, 0.5, m.steel, 0, 0.024, 0.39, 14));
  g.add(rod(0.0135, 0.42, m.metal, 0, -0.008, 0.35, 14));
  g.add(rod(0.008, 0.004, m.bore, 0, 0.024, 0.641, 10));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), m.sight));
  g.children[g.children.length - 1].position.set(0, 0.04, 0.63);
  // grooved wooden pump
  g.add(rod(0.024, 0.17, m.wood, 0, -0.004, 0.4, 16));
  for (let i = 0; i < 7; i++) g.add(rod(0.0245, 0.006, m.bore, 0, -0.004, 0.33 + i * 0.022, 16));
  // wooden stock with pistol-grip wrist and rubber butt pad
  g.add(profile([[-0.07, 0.03], [-0.38, 0.02], [-0.4, 0.035], [-0.41, -0.085], [-0.36, -0.08], [-0.14, -0.03], [-0.09, -0.07], [-0.05, -0.065], [-0.06, -0.02]], 0.04, m.wood, 0.008));
  g.add(box(0.044, 0.125, 0.014, m.polymer, 0, -0.025, -0.41, 0));
  for (const p of triggerGroup(m, 0.0, -0.035)) g.add(p);
  return finish(g);
}

export function buildRifle(m: GunMats) {
  const g = new THREE.Group();
  // upper receiver with picatinny rail
  g.add(box(0.034, 0.045, 0.2, m.steel, 0, 0.03, 0.06));
  for (let i = 0; i < 12; i++) g.add(box(0.024, 0.007, 0.01, m.metal, 0, 0.056, -0.03 + i * 0.016));
  // lower receiver with magazine well
  g.add(profile([[-0.04, 0.008], [0.16, 0.008], [0.16, -0.015], [0.12, -0.035], [0.05, -0.03], [-0.04, -0.02]], 0.032, m.steel));
  // long free-float handguard with vent slots
  g.add(rod(0.023, 0.28, m.polymer, 0, 0.028, 0.3, 8));
  for (let i = 0; i < 6; i++) g.add(box(0.047, 0.008, 0.02, m.bore, 0, 0.028, 0.2 + i * 0.04));
  for (let i = 0; i < 14; i++) g.add(box(0.02, 0.006, 0.01, m.metal, 0, 0.054, 0.18 + i * 0.019));
  // barrel, gas block, flash hider
  g.add(rod(0.008, 0.2, m.steel, 0, 0.028, 0.53, 10));
  g.add(box(0.02, 0.02, 0.02, m.steel, 0, 0.035, 0.46));
  g.add(rod(0.012, 0.045, m.steel, 0, 0.028, 0.645, 8));
  for (let i = 0; i < 4; i++) g.add(box(0.026, 0.003, 0.03, m.bore, 0, 0.028, 0.645, (i * Math.PI) / 4));
  // curved magazine
  const mag = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 4, 10, 0.42), m.steel);
  mag.scale.set(1, 1, 1);
  mag.rotation.y = -Math.PI / 2;
  mag.position.set(0, -0.31, 0.04);
  const magBody = box(0.024, 0.16, 0.06, m.steel, 0, -0.1, 0.115, -0.22);
  g.add(magBody, box(0.026, 0.012, 0.064, m.polymer, 0, -0.18, 0.135, -0.22));
  void mag;
  // pistol grip, trigger guard, charging handle, forward assist
  g.add(profile([[-0.03, -0.012], [0.02, -0.012], [0.0, -0.1], [-0.048, -0.095]], 0.03, m.polymer, 0.006));
  for (const p of triggerGroup(m, 0.04, -0.03)) g.add(p);
  g.add(box(0.05, 0.008, 0.015, m.steel, 0, 0.05, -0.03));
  g.add(rod(0.007, 0.03, m.steel, 0.022, 0.035, 0.0, 8));
  // buffer tube and adjustable stock
  g.add(rod(0.016, 0.16, m.steel, 0, 0.025, -0.11, 12));
  g.add(profile([[-0.1, 0.055], [-0.27, 0.05], [-0.28, -0.07], [-0.24, -0.075], [-0.15, -0.005], [-0.1, 0.0]], 0.038, m.polymer, 0.006));
  g.add(box(0.04, 0.13, 0.014, m.bore, 0, -0.01, -0.285));
  // red-dot optic
  g.add(rod(0.02, 0.07, m.steel, 0, 0.085, 0.09, 14));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.016, 14), m.glass));
  g.children[g.children.length - 1].position.set(0, 0.085, 0.126);
  g.add(box(0.024, 0.02, 0.05, m.steel, 0, 0.065, 0.09));
  // vertical foregrip under the handguard
  const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.07, 10), m.polymer);
  fg.position.set(0, -0.025, 0.3);
  g.add(fg);
  return finish(g);
}

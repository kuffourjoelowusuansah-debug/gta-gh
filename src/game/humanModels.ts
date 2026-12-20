import * as THREE from 'three';
import type { CharacterRig } from './models';

/**
 * Realistic skinned human bodies built from the MakeHuman base mesh (CC0) by
 * scripts/build-human-models.mjs.
 *
 * File layout (little endian): u32 header length, JSON header, then 4-byte aligned arrays:
 * position f32×3, colour u8×3, joints u8×4, weights u8×4 (normalised) and, per LOD and per
 * clothing class, a u16 index list.
 *
 * The game still animates its jointed rig (hips, torso, head, legs, arms). A body attached
 * here hides the rig's block meshes and copies those joint rotations onto its skeleton every
 * time it is drawn, so walking, aiming, swimming, melee and death poses all carry over.
 */

type Gender = 'male' | 'female';
type Detail = 'hi' | 'lo';

interface Header {
  version: number;
  gender: Gender;
  height: number;
  classes: string[];
  vertexCount: number;
  bones: Array<{ name: string; parent: number; head: [number, number, number] }>;
  position: { offset: number; length: number };
  color: { offset: number; length: number };
  joints: { offset: number; length: number };
  weights: { offset: number; length: number };
  lods: Record<Detail, Array<{ offset: number; length: number }>>;
}

interface Template {
  header: Header;
  geometry: Record<Detail, THREE.BufferGeometry>;
  /** Classes present in each LOD's groups, in group order. */
  groupClasses: Record<Detail, string[]>;
}

const templates: Partial<Record<Gender, Template>> = {};
let loading: Promise<void> | null = null;
let failed = false;
const pending: Array<{ rig: CharacterRig; opts: BodyOptions }> = [];

export interface BodyOptions {
  female: boolean;
  detail?: Detail;
  longSleeves?: boolean;
  shoeColor?: number;
  /** Height multiplier relative to the model's own height. */
  height?: number;
  /** Checked again when the models finish loading; true skips the upgrade. */
  skip?: () => boolean;
}

function baseUrl(): string {
  try {
    return (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

async function loadTemplate(gender: Gender): Promise<Template> {
  const res = await fetch(`${baseUrl()}models/human-${gender}.bin`);
  if (!res.ok) throw new Error(`human-${gender}.bin: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const view = new DataView(buf);
  const hlen = view.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hlen))) as Header;
  const data = 4 + hlen;
  const f32 = (e: { offset: number; length: number }) => new Float32Array(buf, data + e.offset, e.length);
  const u8 = (e: { offset: number; length: number }) => new Uint8Array(buf, data + e.offset, e.length);
  const u16 = (e: { offset: number; length: number }) => new Uint16Array(buf, data + e.offset, e.length);

  const position = new THREE.BufferAttribute(f32(header.position), 3);
  const color = new THREE.BufferAttribute(u8(header.color), 3, true);
  const skinIndex = new THREE.BufferAttribute(u8(header.joints), 4);
  const skinWeight = new THREE.BufferAttribute(u8(header.weights), 4, true);

  const geometry = {} as Record<Detail, THREE.BufferGeometry>;
  const groupClasses = {} as Record<Detail, string[]>;
  for (const detail of ['hi', 'lo'] as Detail[]) {
    const lists = header.lods[detail].map(u16);
    const total = lists.reduce((a, l) => a + l.length, 0);
    const index = new Uint16Array(total);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', position);
    g.setAttribute('color', color);
    g.setAttribute('skinIndex', skinIndex);
    g.setAttribute('skinWeight', skinWeight);
    let at = 0;
    groupClasses[detail] = [];
    lists.forEach((l, cls) => {
      if (l.length === 0) return;
      index.set(l, at);
      g.addGroup(at, l.length, groupClasses[detail].length);
      groupClasses[detail].push(header.classes[cls]);
      at += l.length;
    });
    g.setIndex(new THREE.BufferAttribute(index, 1));
    geometry[detail] = g;
  }
  // Per-vertex clothing class so one material can tint skin, clothes and hair in one draw.
  const cls = new Float32Array(header.vertexCount);
  header.lods.hi.forEach((e, c) => {
    for (const i of u16(e)) cls[i] = c;
  });
  header.lods.lo.forEach((e, c) => {
    for (const i of u16(e)) cls[i] = c;
  });
  const clsAttr = new THREE.BufferAttribute(cls, 1);
  geometry.hi.setAttribute('bodyClass', clsAttr);
  geometry.lo.setAttribute('bodyClass', clsAttr);
  // Smooth normals per LOD (each LOD references its own subset of the shared vertices).
  geometry.hi.computeVertexNormals();
  geometry.lo.computeVertexNormals();
  const sphere = new THREE.Sphere(new THREE.Vector3(0, header.height * 0.5, 0), header.height * 0.75);
  geometry.hi.boundingSphere = sphere;
  geometry.lo.boundingSphere = sphere.clone();
  return { header, geometry, groupClasses };
}

/** Start loading both bodies (safe to call many times). */
export function loadHumanModels(): Promise<void> {
  if (!loading) {
    loading = Promise.all([loadTemplate('male'), loadTemplate('female')])
      .then(([m, f]) => {
        templates.male = m;
        templates.female = f;
        for (const p of pending.splice(0)) attachNow(p.rig, p.opts);
      })
      .catch((err) => {
        failed = true;
        pending.length = 0;
        console.warn('Realistic bodies unavailable, keeping simple rigs:', err);
      });
  }
  return loading;
}

/** Give a rig a realistic body now, or as soon as the models have loaded. */
export function attachRealisticBody(rig: CharacterRig, opts: BodyOptions) {
  if (failed || typeof window === 'undefined' || typeof fetch === 'undefined') return;
  if (templates.male && templates.female) attachNow(rig, opts);
  else {
    pending.push({ rig, opts });
    void loadHumanModels();
  }
}

export interface RealisticBody {
  mesh: THREE.SkinnedMesh;
  /** Re-hide the rig's block meshes after something toggled their visibility. */
  hideBlocks: () => void;
  setEnabled: (on: boolean) => void;
}

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function attachNow(rig: CharacterRig, opts: BodyOptions) {
  const existing = (rig as CharacterRig & { realBody?: RealisticBody }).realBody;
  if (existing || opts.skip?.()) return;
  const tpl = templates[opts.female ? 'female' : 'male'];
  if (!tpl) return;
  const detail = opts.detail ?? 'lo';
  const { header } = tpl;

  // ---- skeleton (identity rest rotations, so character space = bone space)
  const bones = header.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    return bone;
  });
  header.bones.forEach((b, i) => {
    const p = b.parent >= 0 ? header.bones[b.parent].head : [0, 0, 0];
    bones[i].position.set(b.head[0] - p[0], b.head[1] - p[1], b.head[2] - p[2]);
    if (b.parent >= 0) bones[b.parent].add(bones[i]);
  });
  const rootBone = bones[header.bones.findIndex((b) => b.parent < 0)];

  // ---- one material per body: class tints chosen per vertex in the shader (one draw call)
  // class order matches the build script: skin, top, forearm, bottom, shoes, hair, eye, lash
  const tints = Array.from({ length: 8 }, () => new THREE.Color(1, 1, 1));
  tints[4].setHex(opts.shoeColor ?? 0x2a211c);
  tints[7].setHex(0x0b0908);
  const longSleeves = opts.longSleeves ?? true;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTints = { value: tints };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bodyClass;\nuniform vec3 uTints[8];\nvarying vec3 vTint;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvTint = uTints[int(bodyClass + 0.5)];');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  material.customProgramCacheKey = () => 'realistic-body-v1';

  const mesh = new THREE.SkinnedMesh(tpl.geometry[detail], material);
  mesh.name = 'realistic-body';
  mesh.castShadow = detail === 'hi';
  mesh.add(rootBone);
  mesh.bind(new THREE.Skeleton(bones));

  // Model is already life size; undo the rig's own height scaling, apply the requested one.
  const rigScale = rig.group.scale.y || 1;
  const want = opts.height ?? 1;
  mesh.scale.setScalar(want / rigScale);
  rig.group.add(mesh);

  // ---- which bone follows which rig joint
  const idx = (n: string) => header.bones.findIndex((b) => b.name === n);
  const side = (n: string) => Math.sign(header.bones[idx(n)].head[0]);
  // The rig's "right" arm/leg sits on +x; pick the MakeHuman side that is also on +x.
  const plusX = side('upperarm01.L') > 0 ? 'L' : 'R';
  const minusX = plusX === 'L' ? 'R' : 'L';

  const H = (n: string) => {
    const i = idx(n);
    const h = header.bones[i >= 0 ? i : 0].head;
    return new THREE.Vector3(h[0], h[1], h[2]);
  };
  const armOffset = (s: string) => {
    const a = H(`upperarm01.${s}`);
    const from = H(`lowerarm01.${s}`).sub(a).normalize();
    const to = new THREE.Vector3(Math.sign(a.x) * 0.1, -1, 0.03).normalize();
    return new THREE.Quaternion().setFromUnitVectors(from, to);
  };
  // Hand frame at rest: finger direction, palm normal (the side the fingers curl to).
  const handFrame = (s: string) => {
    const w = H(`wrist.${s}`);
    const fingerDir = H(`finger3-1.${s}`).sub(w).normalize();
    const across = H(`finger5-1.${s}`).sub(H(`finger2-1.${s}`)).normalize();
    const palm = new THREE.Vector3().crossVectors(fingerDir, across).normalize();
    const thumbSide = H(`finger1-2.${s}`).sub(w).dot(palm);
    if (thumbSide < 0) palm.negate();
    return { w, fingerDir, palm, mid: w.clone().lerp(H(`finger3-1.${s}`), 0.55) };
  };
  // Forearm: point straight down the arm (elbow straight in the rig's neutral pose),
  // then twist so the palm faces the thigh, like a relaxed standing person.
  const foreOffset = (s: string) => {
    const sx = Math.sign(H(`upperarm01.${s}`).x);
    const from = H(`wrist.${s}`).sub(H(`lowerarm01.${s}`)).normalize();
    const down = new THREE.Vector3(sx * 0.04, -1, 0).normalize();
    const swing = new THREE.Quaternion().setFromUnitVectors(from, down);
    const palm = handFrame(s).palm.applyQuaternion(swing);
    const want = new THREE.Vector3(-sx, 0, -0.25);
    const proj = (v: THREE.Vector3) => v.clone().addScaledVector(down, -v.dot(down)).normalize();
    const p0 = proj(palm);
    const p1 = proj(want);
    const ang = Math.atan2(new THREE.Vector3().crossVectors(p0, p1).dot(down), p0.dot(p1));
    return new THREE.Quaternion().setFromAxisAngle(down, ang).multiply(swing);
  };
  const offPlus = armOffset(plusX);
  const offMinus = armOffset(minusX);
  const foreOffPlus = foreOffset(plusX);
  const foreOffMinus = foreOffset(minusX);

  // Finger curls, in rest space (bones have identity rest rotations).
  const RELAX = [0.28, 0.42, 0.3];
  const GRIP = [1.25, 1.45, 1.0];
  const fingerBones: Array<{ i: number; plus: boolean; relax: THREE.Quaternion; grip: THREE.Quaternion }> = [];
  for (const s of [plusX, minusX]) {
    const hf = handFrame(s);
    for (let f = 1; f <= 5; f++) {
      for (let j = 1; j <= 3; j++) {
        const i = idx(`finger${f}-${j}.${s}`);
        if (i < 0) continue;
        let axis: THREE.Vector3;
        let r: number;
        let g: number;
        if (f === 1) {
          if (j === 1) continue;
          const td = H(`finger1-3.${s}`).sub(H(`finger1-1.${s}`)).normalize();
          axis = new THREE.Vector3().crossVectors(td, hf.palm).normalize();
          r = 0.15;
          g = j === 2 ? 0.55 : 0.7;
        } else {
          const nextName = j < 3 ? `finger${f}-${j + 1}.${s}` : `finger${f}-${j}.${s}`;
          const dir = j < 3 ? H(nextName).sub(H(`finger${f}-${j}.${s}`)).normalize() : hf.fingerDir.clone();
          axis = new THREE.Vector3().crossVectors(dir, hf.palm).normalize();
          r = RELAX[j - 1] * (1 + (f - 2) * 0.12);
          g = GRIP[j - 1];
        }
        fingerBones.push({
          i,
          plus: s === plusX,
          relax: new THREE.Quaternion().setFromAxisAngle(axis, r),
          grip: new THREE.Quaternion().setFromAxisAngle(axis, g),
        });
      }
    }
  }
  const fingerCurl: Array<THREE.Quaternion | null> = new Array(header.bones.length).fill(null);
  const handPlus = handFrame(plusX);
  // Point in the palm where a weapon handle sits, as an offset from the wrist bone.
  const palmGrip = handPlus.mid.clone().addScaledVector(handPlus.palm, 0.034).sub(handPlus.w);
  const weaponGripPoint = new THREE.Vector3(0, -0.035, 0.03);

  const nB = bones.length;
  const mapped: Array<(() => THREE.Quaternion) | null> = new Array(nB).fill(null);
  const qHips = new THREE.Quaternion();
  const qTorso = new THREE.Quaternion();
  const qHead = new THREE.Quaternion();
  const qLeg = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  const qShin = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  const qArm = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  const qFore = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  const set = (name: string, q: THREE.Quaternion) => {
    const i = idx(name);
    if (i >= 0) mapped[i] = () => q;
  };
  set('root', qHips);
  set('spine03', qTorso);
  set('neck01', qHead);
  set(`upperleg01.${plusX}`, qLeg.plus);
  set(`lowerleg01.${plusX}`, qShin.plus);
  set(`upperleg01.${minusX}`, qLeg.minus);
  set(`lowerleg01.${minusX}`, qShin.minus);
  const qShoulder = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  set(`shoulder01.${plusX}`, qShoulder.plus);
  set(`shoulder01.${minusX}`, qShoulder.minus);
  set(`upperarm01.${plusX}`, qArm.plus);
  set(`lowerarm01.${plusX}`, qFore.plus);
  set(`upperarm01.${minusX}`, qArm.minus);
  set(`lowerarm01.${minusX}`, qFore.minus);

  const charQ = Array.from({ length: nB }, () => new THREE.Quaternion());
  const parentIdx = header.bones.map((b) => b.parent);
  const wristPlus = bones[idx(`wrist.${plusX}`)];

  // ---- hide the block meshes (weapon, markers and ground shadow stay)
  const keep = new Set<THREE.Object3D>();
  rig.weaponGroup.traverse((o) => keep.add(o));
  const blocks: THREE.Object3D[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !keep.has(o)) blocks.push(o);
  });
  let enabled = true;
  const hideBlocks = () => {
    if (!enabled) return;
    for (const b of blocks) b.visible = false;
  };
  hideBlocks();

  const shirtSrc = rig.shirtMat.color;
  const pantsSrc = rig.pantsMat.color;
  const skinSrc = rig.skinMat.color;
  const hairSrc = rig.hairMat.color;
  let lastFrame = -1;

  mesh.onBeforeRender = (renderer) => {
    const frame = renderer.info.render.frame;
    if (frame === lastFrame) return;
    lastFrame = frame;
    hideBlocks();

    tints[0].copy(skinSrc);
    tints[1].copy(shirtSrc);
    tints[2].copy(longSleeves ? shirtSrc : skinSrc);
    tints[3].copy(pantsSrc);
    tints[5].copy(hairSrc);

    qHips.copy(rig.hips.quaternion);
    qTorso.copy(qHips).multiply(rig.torso.quaternion);
    qHead.copy(qTorso).multiply(rig.headGroup.quaternion);
    qLeg.plus.copy(qHips).multiply(rig.rightLeg.quaternion);
    qShin.plus.copy(qLeg.plus).multiply(rig.rightShin.quaternion);
    qLeg.minus.copy(qHips).multiply(rig.leftLeg.quaternion);
    qShin.minus.copy(qLeg.minus).multiply(rig.leftShin.quaternion);
    qArm.plus.copy(qTorso).multiply(rig.rightArm.quaternion);
    qFore.plus.copy(qArm.plus).multiply(rig.rightForearm.quaternion);
    qArm.minus.copy(qTorso).multiply(rig.leftArm.quaternion);
    qFore.minus.copy(qArm.minus).multiply(rig.leftForearm.quaternion);
    // A-pose → arms hanging: offset applied in character space after the joint swing
    qArm.plus.multiply(offPlus);
    qFore.plus.multiply(foreOffPlus);
    qArm.minus.multiply(offMinus);
    qFore.minus.multiply(foreOffMinus);

    // Let the shoulder take a share of the arm swing so the deltoid doesn't crease.
    for (const k of ['plus', 'minus'] as const) {
      _q.copy(qTorso).invert().multiply(qArm[k]);
      qShoulder[k].copy(qTorso).multiply(_q2.identity().slerp(_q, 0.35));
    }

    const armed = rig.weaponGroup.visible;
    for (const fb of fingerBones) {
      fingerCurl[fb.i] = fb.plus && armed ? fb.grip : fb.relax;
    }

    for (let i = 0; i < nB; i++) {
      const p = parentIdx[i];
      const pq = p >= 0 ? charQ[p] : _q2.identity();
      const m = mapped[i];
      if (m) charQ[i].copy(m());
      else charQ[i].copy(pq);
      const c = fingerCurl[i];
      if (c) charQ[i].multiply(c);
      bones[i].quaternion.copy(_q.copy(pq).invert().multiply(charQ[i]));
    }

    mesh.position.y = (rig.hips.position.y - 0.92) / (mesh.scale.y || 1);
    mesh.updateMatrixWorld(true);

    // Keep the weapon in the body's hand
    if (armed) {
      _v.copy(palmGrip);
      wristPlus.localToWorld(_v);
      rig.rightForearm.worldToLocal(_v);
      rig.weaponGroup.position.copy(_v).sub(_v2.copy(weaponGripPoint).applyQuaternion(rig.weaponGroup.quaternion));
      rig.weaponGroup.updateMatrixWorld(true);
    }
  };

  const body: RealisticBody = {
    mesh,
    hideBlocks,
    setEnabled: (on: boolean) => {
      enabled = on;
      mesh.visible = on;
      if (on) hideBlocks();
      else for (const b of blocks) b.visible = true;
    },
  };
  (rig as CharacterRig & { realBody?: RealisticBody }).realBody = body;
}

export function realisticBodyOf(rig: CharacterRig): RealisticBody | undefined {
  return (rig as CharacterRig & { realBody?: RealisticBody }).realBody;
}

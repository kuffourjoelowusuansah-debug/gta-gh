import * as THREE from 'three';
import type { CharacterRig } from './models';
import { BUTT_POINTS, GRIP_POINTS, SUPPORT_POINTS } from './weaponModels';
import { kenteRegionOn, makeSurfaceUniforms, patchBodyShader, patternForColor } from './bodyShader';
import { ownsBones } from './perf';
import { SKIN_TONES } from './skinTones';
import type { BodyLandmarks } from './bodyShader';

/**
 * Realistic skinned people built from the MakeHuman base mesh (CC0) by
 * scripts/build-human-models.mjs: different men and women, each with their own face, age, build,
 * hair and clothes.
 *
 * people.bin (little endian): u32 count, one u32 byte length per person, then the people. Each is
 * u32 header length, JSON header, then 4-byte aligned arrays: position i16×3 (tenths of a
 * millimetre), colour u8×3, joints u8×4, weights u8×4 (normalised) and, per LOD and per class, a
 * u16 index list. A person is only unpacked when somebody first wears that body.
 *
 * The game still animates its jointed rig (hips, torso, head, legs, arms). A body attached
 * here hides the rig's block meshes and copies those joint rotations onto its skeleton every
 * time it is drawn, so walking, aiming, swimming, melee and death poses all carry over.
 */

type Detail = 'hi' | 'lo';
interface Span {
  offset: number;
  length: number;
}

interface Header {
  id: string;
  /** One of the two playable characters. */
  lead: boolean;
  gender: 'male' | 'female';
  height: number;
  /** 0 young adult .. 1 old. */
  age: number;
  beard: number;
  grey: boolean;
  straight: boolean;
  gear: 'cap' | 'beanie' | 'kufi' | 'wrap' | 'hijab' | 'headcloth' | null;
  top: string;
  bottom: string;
  /** Which skin tones suit this person (positions in SKIN_TONES), and where they live if not everywhere. */
  skin: [number, number];
  only: string[] | null;
  classes: string[];
  vertexCount: number;
  bones: Array<{ name: string; parent: number; head: [number, number, number] }>;
  position: Span;
  color: Span;
  joints: Span;
  weights: Span;
  lods: Partial<Record<Detail, Span[]>>;
}

interface Template {
  header: Header;
  buf: ArrayBuffer;
  /** Where this person's arrays start in the file. */
  data: number;
  unpacked?: { geometry: Record<Detail, THREE.BufferGeometry>; marks: BodyLandmarks };
}

let people: Template[] = [];
let loading: Promise<void> | null = null;
let failed = false;
const pending = new Map<CharacterRig, BodyOptions>();

export interface BodyOptions {
  female: boolean;
  detail?: Detail;
  shoeColor?: number;
  /** A particular person, by id. */
  body?: string;
  /** Same number, same person. */
  seed?: number;
  /** Where they are from; decides who fits. */
  culture?: string;
  /** Civilians can be anybody; uniformed and tough people wear something practical. */
  role?: 'civilian' | 'uniform' | 'tough';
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

async function loadPeople(): Promise<Template[]> {
  const res = await fetch(`${baseUrl()}models/people.bin`);
  if (!res.ok) throw new Error(`people.bin: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const view = new DataView(buf);
  const count = view.getUint32(0, true);
  const out: Template[] = [];
  let at = 4 + count * 4;
  for (let i = 0; i < count; i++) {
    const hlen = view.getUint32(at, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, at + 4, hlen))) as Header;
    out.push({ header, buf, data: at + 4 + hlen });
    at += view.getUint32(4 + i * 4, true);
  }
  return out;
}

function unpack(t: Template) {
  if (t.unpacked) return t.unpacked;
  const { header, buf, data } = t;
  const u8 = (e: Span) => new Uint8Array(buf, data + e.offset, e.length);
  const u16 = (e: Span) => new Uint16Array(buf, data + e.offset, e.length);
  const packed = new Int16Array(buf, data + header.position.offset, header.position.length);
  const posArr = new Float32Array(packed.length);
  for (let i = 0; i < packed.length; i++) posArr[i] = packed[i] / 10000;

  // Per-vertex class so one material can tint skin, clothes and hair in one draw.
  const cls = new Uint8Array(header.vertexCount);
  for (const lists of Object.values(header.lods)) lists!.forEach((e, c) => u16(e).forEach((i) => (cls[i] = c)));
  const shared: Array<[string, THREE.BufferAttribute]> = [
    ['position', new THREE.BufferAttribute(posArr, 3)],
    ['color', new THREE.BufferAttribute(u8(header.color), 3, true)],
    ['skinIndex', new THREE.BufferAttribute(u8(header.joints), 4)],
    ['skinWeight', new THREE.BufferAttribute(u8(header.weights), 4, true)],
    ['bodyClass', new THREE.BufferAttribute(cls, 1)],
  ];
  const make = (spans: Span[]) => {
    const index = new Uint16Array(spans.reduce((a, e) => a + e.length, 0));
    let at = 0;
    for (const e of spans) {
      index.set(u16(e), at);
      at += e.length;
    }
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of shared) g.setAttribute(name, attr);
    g.setIndex(new THREE.BufferAttribute(index, 1));
    // Smooth normals per LOD (each LOD uses its own subset of the shared vertices).
    g.computeVertexNormals();
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, header.height * 0.5, 0), header.height * 0.75);
    return g;
  };
  const lo = make(header.lods.lo!);
  const geometry = { lo, hi: header.lods.hi ? make(header.lods.hi) : lo };

  // Face and body landmarks for the procedural surface shader.
  const eyeL = new THREE.Vector3();
  const eyeR = new THREE.Vector3();
  let nL = 0;
  let nR = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < header.vertexCount; i++) {
    if (cls[i] !== 6) continue;
    v.fromArray(posArr, i * 3);
    if (v.x > 0) {
      eyeL.add(v);
      nL++;
    } else {
      eyeR.add(v);
      nR++;
    }
  }
  eyeL.divideScalar(Math.max(1, nL));
  eyeR.divideScalar(Math.max(1, nR));
  const noseTip = new THREE.Vector3(0, eyeL.y - 0.04, -1);
  for (let i = 0; i < header.vertexCount; i++) {
    if (cls[i] !== 0) continue;
    v.fromArray(posArr, i * 3);
    if (Math.abs(v.x) < 0.015 && v.y < eyeL.y - 0.01 && v.y > eyeL.y - 0.07 && v.z > noseTip.z) noseTip.copy(v);
  }
  const boneY = (n: string, fallback: number) => header.bones.find((b) => b.name === n)?.head[1] ?? fallback;
  const marks: BodyLandmarks = {
    eyeL,
    eyeR,
    noseTip,
    neckY: boneY('neck01', header.height * 0.83),
    hipY: boneY('root', header.height * 0.53),
    kneeY: boneY('lowerleg01.L', header.height * 0.28),
  };
  t.unpacked = { geometry, marks };
  return t.unpacked;
}

/** The person whose body suits these wishes. */
function choose(opts: BodyOptions, skin: THREE.Color): Template | undefined {
  if (opts.body) {
    const named = people.find((t) => t.header.id === opts.body);
    if (named) return named;
  }
  const same = people.filter((t) => (t.header.gender === 'female') === opts.female);
  if (opts.detail === 'hi') return same.find((t) => t.header.lead);
  const crowd = same.filter((t) => !t.header.lead);
  let tone = 0;
  let best = 9;
  SKIN_TONES.forEach((hex, i) => {
    _col.setHex(hex);
    const d = Math.abs(_col.r - skin.r) + Math.abs(_col.g - skin.g) + Math.abs(_col.b - skin.b);
    if (d < best) {
      best = d;
      tone = i;
    }
  });
  const role = opts.role ?? 'civilian';
  const fits = ({ header: h }: Template) => {
    if (tone < h.skin[0] || tone > h.skin[1]) return false;
    if (role === 'civilian') return !h.only || h.only.includes(opts.culture ?? '');
    if (h.age > 0.6 || /robe|skirt/.test(h.bottom)) return false;
    return role === 'tough' ? !h.only : !h.gear && /shirt|jacket|tee/.test(h.top) && h.bottom !== 'shorts';
  };
  // people who only live around here are twice as likely to be met here
  const list = crowd.filter(fits).flatMap((t) => (t.header.only ? [t, t] : [t]));
  const from = list.length ? list : crowd.filter((t) => !t.header.only);
  return from[Math.floor((opts.seed ?? Math.random()) * from.length) % from.length];
}

/** Start loading the people (safe to call many times). */
export function loadHumanModels(): Promise<void> {
  if (!loading) {
    loading = loadPeople()
      .then((list) => {
        people = list;
        for (const [rig, opts] of pending) attachNow(rig, opts);
        pending.clear();
      })
      .catch((err) => {
        failed = true;
        pending.clear();
        console.warn('Realistic bodies unavailable, keeping simple rigs:', err);
      });
  }
  return loading;
}

/** Give a rig a realistic body now, or as soon as the models have loaded. */
export function attachRealisticBody(rig: CharacterRig, opts: BodyOptions) {
  if (failed || typeof window === 'undefined' || typeof fetch === 'undefined') return;
  if (people.length) attachNow(rig, opts);
  else {
    pending.set(rig, opts);
    void loadHumanModels();
  }
}

/** Turn somebody in the crowd into somebody else, e.g. when they turn up in another country. */
export function changeBody(rig: CharacterRig, opts: BodyOptions) {
  const body = realisticBodyOf(rig);
  if (body) {
    // the same person again only needs new colours, which are read from the rig every frame
    if (choose(opts, rig.skinMat.color)?.header.id === body.id) return;
    body.remove();
  }
  attachRealisticBody(rig, opts);
}

export interface RealisticBody {
  /** Which person this is. */
  id: string;
  female: boolean;
  /** Take the body off again and free what it used. */
  remove: () => void;
  mesh: THREE.SkinnedMesh;
  /** Re-hide the rig's block meshes after something toggled their visibility. */
  hideBlocks: () => void;
  setEnabled: (on: boolean) => void;
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const [_t, _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k] = Array.from({ length: 12 }, () => new THREE.Vector3());
const _q3 = new THREE.Quaternion();
const _q4 = new THREE.Quaternion();
const _q5 = new THREE.Quaternion();
const _q6 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _s1 = new THREE.Vector3();
const _eul = new THREE.Euler();
const _hsl = { h: 0, s: 0, l: 0 };

const _col = new THREE.Color();
const GREYS = [0x6b7280, 0x9ca3af, 0xd1d5db];
const INNERS = [0xf5f5f4, 0xf5f5f4, 0x1f2937, 0x9ca3af, 0x111827, 0xd6c7a1];
/** Hats, wraps and scarves come in the colours they are really worn in. */
const GEAR_COLOURS: Record<string, number[]> = {
  cap: [0x111827, 0xb91c1c, 0x1e3a8a, 0xf5f5f4, 0x14532d, 0xca8a04],
  beanie: [0x1f2937, 0x374151, 0x7f1d1d, 0x14532d, 0xca8a04],
  kufi: [0xf5f5f4, 0x111827, 0x7f1d1d, 0x1e3a8a, 0xd6c7a1],
  wrap: [0xca8a04, 0xb91c1c, 0x1d4ed8, 0x0f766e, 0xc2410c, 0x6b21a8, 0xdb2777],
  hijab: [0x1f2937, 0xd6c7a1, 0x7a8ea3, 0x7f1d1d, 0x5b6b4f, 0xc9a0a0, 0xf0ece4, 0x111111],
  headcloth: [0xf5f5f4, 0xf5f5f4, 0xe8d9c0, 0xb4534b],
};
const SKIRTS = [0x1f2937, 0x7f1d1d, 0x1e3a8a, 0xca8a04, 0x0f766e, 0x6b21a8, 0xd6c7a1, 0xb45309, 0x111827, 0x4b5563];
const ROBES = [0xf5f5f4, 0xf5f5f4, 0xe7e0d0, 0xcfc3a8, 0x8d949c];
/** The weapon's resting turn in the hand, kept from before any body moved it. */
const restingWeapon = new WeakMap<CharacterRig, THREE.Quaternion>();

const NOTHING = new THREE.BufferGeometry();

function attachNow(rig: CharacterRig, opts: BodyOptions) {
  const existing = (rig as CharacterRig & { realBody?: RealisticBody }).realBody;
  if (existing || opts.skip?.()) return;
  const tpl = choose(opts, rig.skinMat.color);
  if (!tpl) return;
  const detail = opts.detail ?? 'lo';
  const { header } = tpl;
  const { geometry, marks } = unpack(tpl);
  const seed = opts.seed ?? Math.random();
  /** A steady choice for this person. */
  const pick = <T>(list: T[], salt: number) => list[Math.floor((seed * 7919 * salt) % list.length)];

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
  // class order matches the build script: skin, top, inner, bottom, shoes, hair, eye, dark, gear
  const tints = Array.from({ length: 9 }, () => new THREE.Color(1, 1, 1));
  tints[2].setHex(pick(INNERS, 3));
  tints[4].setHex(opts.shoeColor ?? 0x2a211c);
  tints[7].setHex(0x0b0908);
  if (header.gear) tints[8].setHex(pick(GEAR_COLOURS[header.gear], 5));
  const robe = header.id === 'm-thobe' ? new THREE.Color(pick(ROBES, 11)) : null;
  const skirt = /skirt/.test(header.bottom) ? new THREE.Color(pick(SKIRTS, 17)) : null;
  const grey = header.grey ? new THREE.Color(pick(GREYS, 13)) : null;
  // skin has a soft sheen, cotton and denim are matte, shoes and eyes are glossier
  const roughByClass = [0.5, 0.86, 0.86, 0.9, 0.42, header.straight ? 0.45 : 0.62, 0.12, 0.6, 0.86];
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const surface = makeSurfaceUniforms(marks);
  if (detail === 'lo') material.defines = { BODY_LITE: '' };
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTints = { value: tints };
    sh.uniforms.uRough = { value: roughByClass };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float bodyClass;\nuniform vec3 uTints[9];\nuniform float uRough[9];\nvarying vec3 vTint;\nvarying float vRough;',
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\nvTint = uTints[int(bodyClass + 0.5)];\nvRough = uRough[int(bodyClass + 0.5)];');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vRough;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRough;');
    patchBodyShader(sh, surface);
  };
  material.customProgramCacheKey = () => `realistic-body-v4-${detail}`;

  const mesh = new THREE.SkinnedMesh(geometry[detail], material);
  mesh.name = 'realistic-body';
  mesh.castShadow = detail === 'hi';
  mesh.add(rootBone);
  mesh.bind(new THREE.Skeleton(bones));

  // Model is already life size; undo the rig's own height scaling, apply the requested one.
  const rigScale = rig.group.scale.y || 1;
  const want = header.lead ? 1 : 0.97 + ((seed * 613) % 1) * 0.06;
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
  // index finger rests along the trigger guard, half bent
  const TRIGGER = [0.55, 0.75, 0.35];
  // closed fist: knuckles fully rolled, fingertips tucked into the palm
  const FIST = [1.55, 1.75, 1.35];
  const fingerBones: Array<{
    i: number;
    plus: boolean;
    relax: THREE.Quaternion;
    grip: THREE.Quaternion;
    trigger: THREE.Quaternion;
    support: THREE.Quaternion;
    fist: THREE.Quaternion;
    cur: THREE.Quaternion;
  }> = [];
  for (const s of [plusX, minusX]) {
    const hf = handFrame(s);
    for (let f = 1; f <= 5; f++) {
      for (let j = 1; j <= 3; j++) {
        const i = idx(`finger${f}-${j}.${s}`);
        if (i < 0) continue;
        let axis: THREE.Vector3;
        let r: number;
        let g: number;
        let tg: number;
        let fs: number;
        if (f === 1 && j === 1) {
          // thumb base swings across the palm in a fist (no change otherwise)
          const td0 = H(`finger1-2.${s}`).sub(H(`finger1-1.${s}`)).normalize();
          const ax = new THREE.Vector3().crossVectors(td0, hf.fingerDir).normalize();
          const id = new THREE.Quaternion();
          fingerBones.push({
            i,
            plus: s === plusX,
            relax: id,
            grip: id,
            trigger: id,
            support: id,
            fist: new THREE.Quaternion().setFromAxisAngle(ax, 0.55),
            cur: new THREE.Quaternion(),
          });
          continue;
        }
        if (f === 1) {
          const td = H(`finger1-3.${s}`).sub(H(`finger1-1.${s}`)).normalize();
          axis = new THREE.Vector3().crossVectors(td, hf.palm).normalize();
          r = 0.15;
          g = j === 2 ? 0.55 : 0.7;
          tg = g;
          // thumb folds across the index and middle fingers
          fs = j === 2 ? 0.95 : 1.05;
        } else {
          const nextName = j < 3 ? `finger${f}-${j + 1}.${s}` : `finger${f}-${j}.${s}`;
          const dir = j < 3 ? H(nextName).sub(H(`finger${f}-${j}.${s}`)).normalize() : hf.fingerDir.clone();
          axis = new THREE.Vector3().crossVectors(dir, hf.palm).normalize();
          r = RELAX[j - 1] * (1 + (f - 2) * 0.12);
          g = GRIP[j - 1];
          tg = f === 2 ? TRIGGER[j - 1] : g;
          fs = FIST[j - 1];
        }
        fingerBones.push({
          i,
          plus: s === plusX,
          relax: new THREE.Quaternion().setFromAxisAngle(axis, r),
          grip: new THREE.Quaternion().setFromAxisAngle(axis, g),
          trigger: new THREE.Quaternion().setFromAxisAngle(axis, tg),
          support: new THREE.Quaternion().setFromAxisAngle(axis, g * 0.72),
          fist: new THREE.Quaternion().setFromAxisAngle(axis, fs),
          cur: new THREE.Quaternion(),
        });
      }
    }
  }
  const fingerCurl: Array<THREE.Quaternion | null> = new Array(header.bones.length).fill(null);
  const handPlus = handFrame(plusX);
  // Point in the palm where a weapon handle sits, as an offset from the wrist bone.
  const palmGrip = handPlus.mid.clone().addScaledVector(handPlus.palm, 0.034).sub(handPlus.w);
  const handMinus = handFrame(minusX);
  const palmSupport = handMinus.mid.clone().addScaledVector(handMinus.palm, 0.03).sub(handMinus.w);
  const restHead = header.bones.map((b) => new THREE.Vector3(b.head[0], b.head[1], b.head[2]));
  const pos = restHead.map((v) => v.clone());
  const iUpperM = idx(`upperarm01.${minusX}`);
  const iForeM = idx(`lowerarm01.${minusX}`);
  const iWristM = idx(`wrist.${minusX}`);
  const iUpperP = idx(`upperarm01.${plusX}`);
  const iForeP = idx(`lowerarm01.${plusX}`);
  const iWristP = idx(`wrist.${plusX}`);
  const sideMinus = Math.sign(restHead[iUpperM].x) || -1;
  const sidePlus = -sideMinus;
  const defaultWeaponQ = restingWeapon.get(rig) ?? rig.weaponGroup.quaternion.clone();
  restingWeapon.set(rig, defaultWeaponQ);
  const rTarget = new THREE.Vector3();
  const rAxis = new THREE.Vector3();
  const lTarget = new THREE.Vector3();
  const lAxis = new THREE.Vector3();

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
  // Feet stay closer to level than the shin, so the sole plants instead of the toe digging in.
  const qFoot = { plus: new THREE.Quaternion(), minus: new THREE.Quaternion() };
  set(`foot.${plusX}`, qFoot.plus);
  set(`foot.${minusX}`, qFoot.minus);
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
  {
    const hip = H(`upperleg01.${plusX}`);
    const knee = H(`lowerleg01.${plusX}`);
    const ankle = H(`foot.${plusX}`);
    rig.legShape = {
      thigh: Math.hypot(hip.y - knee.y, hip.z - knee.z),
      shin: Math.hypot(knee.y - ankle.y, knee.z - ankle.z),
      ankle: Math.max(0.05, ankle.y),
      ball: 0.13 * (hip.y / 0.92),
      thighRest: Math.atan2(knee.z - hip.z, hip.y - knee.y),
      shinRest: Math.atan2(ankle.z - knee.z, knee.y - ankle.y),
    };
    rig.palm = (out, turn) => {
      wristPlus.localToWorld(out.copy(palmGrip));
      wristPlus.getWorldQuaternion(turn);
    };
  }

  // ---- hide the block meshes (weapon, markers and ground shadow stay)
  const keep = new Set<THREE.Object3D>();
  rig.weaponGroup.traverse((o) => keep.add(o));
  const blocks: THREE.Object3D[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !keep.has(o)) blocks.push(o);
  });
  let enabled = true;
  let beardFlag = false;
  const hideBlocks = () => {
    if (!enabled) return;
    if (rig.beardMesh.visible && !opts.female) beardFlag = true;
    for (const b of blocks) b.visible = false;
  };
  hideBlocks();

  const shirtSrc = rig.shirtMat.color;
  const pantsSrc = rig.pantsMat.color;
  const skinSrc = rig.skinMat.color;
  const hairSrc = rig.hairMat.color;
  let lastFrame = -1;
  let lastShirt = -1;
  // light stubble on some men; a full beard when the outfit asks for one
  surface.uSeed.value = seed * 100;
  surface.uFemale.value = opts.female ? 1 : 0;
  surface.uStraight.value = header.straight ? 1 : 0;
  if (!opts.female) surface.uBeard.value = header.beard ? Math.min(0.85, 0.35 + header.beard * 0.5) : (seed * 17) % 1 < 0.35 ? 0.35 : 0;

  // The blocks are never drawn again, and nothing needs to look through them or the bones each frame.
  const loose = blocks
    .filter((b) => {
      let used = false;
      b.traverse((o) => (used ||= o !== b && (keep.has(o) || o === rig.weaponGroup)));
      return !used;
    })
    .map((b) => ({ b, parent: b.parent! }));
  const stowBlocks = (away: boolean) => {
    if (away) for (const { b } of loose) b.removeFromParent();
    else for (const { b, parent } of loose) if (parent) parent.add(b);
  };
  stowBlocks(true);
  // Only the player can turn into an alien, which still wears the old body. Everyone else's is thrown away for good.
  if (detail === 'lo') {
    const joints = new Set<THREE.Object3D>([
      rig.hips, rig.torso, rig.headGroup, rig.leftLeg, rig.rightLeg, rig.leftShin, rig.rightShin,
      rig.leftArm, rig.rightArm, rig.leftForearm, rig.rightForearm, rig.weaponGroup,
    ]);
    for (const j of [...joints]) for (let o = j.parent; o && o !== rig.group; o = o.parent) joints.add(o);
    const scrap = blocks.filter((b) => !joints.has(b));
    for (const j of joints) {
      if (j === rig.weaponGroup) continue;
      for (const c of [...j.children]) if (!joints.has(c)) c.removeFromParent();
    }
    for (const b of scrap) {
      b.removeFromParent();
      (b as THREE.Mesh).geometry = NOTHING;
    }
    blocks.length = 0;
    loose.length = 0;
  }
  mesh.children.length = 0; // the root bone keeps the mesh as its parent
  const moveBones = () => {
    mesh.updateMatrixWorld(true);
    rootBone.updateMatrixWorld(true);
  };

  // The renderer refreshes bones before calling us; we place them ourselves and refresh them once, below.
  ownsBones(mesh);
  const skeleton = mesh.skeleton;
  // Bones are handed to the graphics chip measured from the body itself, not from the middle of the map:
  // see recentre.ts. 'detached' means exactly that.
  mesh.bindMode = THREE.DetachedBindMode;
  const refreshBones = () => {
    _inv.copy(mesh.matrixWorld).invert();
    for (let i = 0; i < nB; i++) {
      _m1.multiplyMatrices(_inv, bones[i].matrixWorld).multiply(skeleton.boneInverses[i]).toArray(skeleton.boneMatrices!, i * 16);
    }
    if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
  };
  skeleton.update = () => {};
  let poseFrame = -100;
  const phase = Math.floor(Math.random() * 4);

  // otherwise it would be measured from every vertex and bone, person by person, on first sight
  mesh.boundingSphere = geometry[detail].boundingSphere!;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const frame = renderer.info.render.frame;
    if (frame === lastFrame) return;
    lastFrame = frame;
    if (detail === 'lo') {
      // an unarmed passer-by has nothing left to draw on the jointed rig
      const holding = rig.weaponGroup.visible && rig.heldWeapon !== 'fists';
      rig.hips.visible = holding;
      const e = mesh.matrixWorld.elements;
      const c = camera.matrixWorld.elements;
      const d = Math.hypot(e[12] - c[12], e[14] - c[14]);
      // beyond 60 m a stride is a few pixels: every second frame is plenty
      mesh.castShadow = d < 32;
      const every = d < 60 || holding ? 1 : 2;
      if (frame - poseFrame < 8 && (frame + phase) % every !== 0) return;
      poseFrame = frame;
    }
    hideBlocks();

    tints[0].copy(skinSrc);
    tints[1].copy(robe ?? shirtSrc);
    tints[3].copy(skirt ?? pantsSrc);
    tints[5].copy(grey ?? hairSrc);
    const shirtHex = shirtSrc.getHex();
    const shirtKey = shirtHex * 2 + (kenteRegionOn() ? 1 : 0);
    if (shirtKey !== lastShirt) {
      lastShirt = shirtKey;
      const pattern = robe ? 0 : patternForColor(shirtHex);
      // stripes and two-tone sports tops make no sense on a robe or a jacket
      surface.uPattern.value = (pattern === 4 && header.bottom === 'robe') || (header.top === 'jacket' && (pattern === 1 || pattern === 4)) ? 0 : pattern;
      // second colour: the outfit's accent, or a contrasting shade of the shirt
      const acc = rig.accentMat.color;
      const diff = Math.abs(acc.r - shirtSrc.r) + Math.abs(acc.g - shirtSrc.g) + Math.abs(acc.b - shirtSrc.b);
      if (diff > 0.35) surface.uPat2.value.copy(acc);
      else surface.uPat2.value.copy(shirtSrc).offsetHSL(0, 0, shirtSrc.getHSL(_hsl).l > 0.5 ? -0.35 : 0.35);
    }
    if (beardFlag) surface.uBeard.value = 1;
    surface.uBrow.value.copy(tints[5]).multiplyScalar(0.55);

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

    if (rig.footPitch) {
      qFoot.plus.copy(qHips).multiply(_q.setFromAxisAngle(X_AXIS, rig.footPitch.right));
      qFoot.minus.copy(qHips).multiply(_q.setFromAxisAngle(X_AXIS, rig.footPitch.left));
    } else {
      qFoot.plus.copy(qHips).slerp(qShin.plus, 0.3);
      qFoot.minus.copy(qHips).slerp(qShin.minus, 0.3);
    }

    const held = rig.heldWeapon;
    const armed = rig.weaponGroup.visible;
    const gun = armed && (held === 'pistol' || held === 'smg' || held === 'shotgun' || held === 'rifle');
    const longGun = gun && held !== 'pistol';
    // the off hand supports a long gun always, and a pistol while it is raised
    const support = gun && !rig.reach && (longGun || rig.rightArm.rotation.x < -1.0);
    const clench = !gun ? THREE.MathUtils.clamp(rig.fistClench ?? 0, 0, 1) : 0;
    for (const fb of fingerBones) {
      if (!gun && (!armed || held === 'fists')) {
        // empty hands: relaxed, closing into a fist when fighting
        fingerCurl[fb.i] = clench > 0.01 ? fb.cur.slerpQuaternions(fb.relax, fb.fist, clench) : fb.relax;
        continue;
      }
      fingerCurl[fb.i] = fb.plus
        ? armed
          ? gun
            ? fb.trigger
            : fb.grip
          : fb.relax
        : support
          ? fb.support
          : fb.relax;
    }

    solveBones();

    mesh.position.y = (rig.hips.position.y - 0.92) * (mesh.scale.y || 1);
    moveBones();

    // Weapon hold. Long guns (and a raised pistol) are placed against the body first, then
    // both arms reach for them; otherwise the gun simply sits in the right hand.
    const raised = rig.rightArm.rotation.x < -0.9;
    const mode: 'hand' | 'shoulder' | 'lowReady' | 'pistolAim' = !gun || rig.reach
      ? 'hand'
      : longGun
        ? raised
          ? 'shoulder'
          : 'lowReady'
        : raised
          ? 'pistolAim'
          : 'hand';
    const gp = GRIP_POINTS[held as keyof typeof GRIP_POINTS] ?? GRIP_POINTS.pistol;
    if (armed && mode === 'hand') {
      rig.weaponGroup.quaternion.copy(defaultWeaponQ);
      rig.weaponGroup.scale.setScalar(1);
      _v.copy(palmGrip);
      wristPlus.localToWorld(_v);
      rig.rightForearm.worldToLocal(_v);
      rig.weaponGroup.position.copy(_v).sub(_v2.copy(gp).applyQuaternion(rig.weaponGroup.quaternion));
      rig.weaponGroup.updateMatrixWorld(true);
    } else if (armed) {
      const k = held as 'pistol' | 'smg' | 'shotgun' | 'rifle';
      const shR = pos[iUpperP];
      const shL = pos[iUpperM];
      // gun orientation in body space (+z forward): level when aiming, angled down and across at low ready
      if (mode === 'lowReady') _q3.setFromEuler(_eul.set(0.6, -0.32, 0, 'YXZ'));
      else _q3.identity();
      const gunPos = _t;
      if (mode === 'shoulder') {
        // butt of the stock in the shoulder pocket
        gunPos.copy(BUTT_POINTS[k]).applyQuaternion(_q3).negate().add(_v.copy(shR).add(_v2.set(-sidePlus * 0.07, -0.02, 0.05)));
      } else if (mode === 'lowReady') {
        gunPos.copy(gp).applyQuaternion(_q3).negate().add(_v.copy(shR).add(_v2.set(-sidePlus * 0.1, -0.4, 0.2)));
      } else {
        // pistol pushed out in front of the chest
        _v.copy(shR).lerp(shL, 0.42).add(_v2.set(0, -0.06, 0.46));
        gunPos.copy(gp).applyQuaternion(_q3).negate().add(_v);
      }
      // body space → forearm space (the weapon group's parent)
      _m1.compose(gunPos, _q3, _s1.setScalar(1 / (mesh.scale.x || 1)));
      _m2.multiplyMatrices(mesh.matrixWorld, _m1);
      rig.rightForearm.updateWorldMatrix(true, false);
      _m1.copy(rig.rightForearm.matrixWorld).invert().multiply(_m2);
      _m1.decompose(rig.weaponGroup.position, rig.weaponGroup.quaternion, rig.weaponGroup.scale);
      rig.weaponGroup.updateMatrixWorld(true);

      // hand targets in body space
      const toBody = (local: THREE.Vector3, out: THREE.Vector3) => {
        out.copy(local);
        rig.weaponGroup.localToWorld(out);
        return mesh.worldToLocal(out);
      };
      toBody(_v.copy(gp).add(_v2.set(0.012, 0, 0)), rTarget);
      toBody(_v.copy(gp).add(_v2.set(-0.06, 0, 0)), rAxis);
      const sp = SUPPORT_POINTS[k];
      toBody(sp, lTarget);
      if (k === 'pistol') toBody(_v.set(0, sp.y, sp.z), lAxis);
      else toBody(_v.set(0, 0.03, sp.z), lAxis);
      for (let iter = 0; iter < 3; iter++) {
        solveArmIK(true, rTarget, rAxis);
        solveArmIK(false, lTarget, lAxis);
        solveBones();
      }
      moveBones();
    }
    if (rig.reach) {
      const { left, right } = rig.reach;
      if (right) mesh.worldToLocal(rTarget.copy(right));
      if (left) mesh.worldToLocal(lTarget.copy(left));
      // palms down over the bar
      rAxis.copy(rTarget).add(_v2.set(0, -0.06, 0.02));
      lAxis.copy(lTarget).add(_v2.set(0, -0.06, 0.02));
      for (let iter = 0; iter < 3; iter++) {
        if (right) solveArmIK(true, rTarget, rAxis);
        if (left) solveArmIK(false, lTarget, lAxis);
        solveBones();
      }
      moveBones();
    }
    // The renderer refreshed the bone matrices before calling us; refresh them again so this
    // frame shows this frame's pose (otherwise the body lags a frame and pops in posed late).
    refreshBones();
  };

  function solveBones() {
    for (let i = 0; i < nB; i++) {
      const p = parentIdx[i];
      const pq = p >= 0 ? charQ[p] : _q2.identity();
      const m = mapped[i];
      if (m) charQ[i].copy(m());
      else charQ[i].copy(pq);
      const c = fingerCurl[i];
      if (c) charQ[i].multiply(c);
      bones[i].quaternion.copy(_q.copy(pq).invert().multiply(charQ[i]));
      if (p >= 0) pos[i].copy(restHead[i]).sub(restHead[p]).applyQuaternion(charQ[p]).add(pos[p]);
    }
  }

  function solveArmIK(plus: boolean, target: THREE.Vector3, axisPt: THREE.Vector3) {
    const iU = plus ? iUpperP : iUpperM;
    const iF = plus ? iForeP : iForeM;
    const iW = plus ? iWristP : iWristM;
    const k = plus ? 'plus' : 'minus';
    const sideSign = plus ? sidePlus : sideMinus;
    const S = pos[iU];
    const E = pos[iF];
    const W = pos[iW];
    // where the wrist must go so the palm (at its current offset) lands on the target
    const palmOff = _b.copy(plus ? palmGrip : palmSupport).applyQuaternion(charQ[iW]);
    const Tw = _c.copy(target).sub(palmOff);
    const a = E.distanceTo(S);
    const b = W.distanceTo(E);
    const toT = _d.copy(Tw).sub(S);
    let d = toT.length();
    if (d < 1e-4) return;
    const dir = toT.divideScalar(d);
    d = THREE.MathUtils.clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    // elbows hang down and a little out
    const pole = _e.set(sideSign * 0.6, -1, -0.35);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    const Enew = _f.copy(S).addScaledVector(dir, a * cosA).addScaledVector(pole, a * sinA);
    const q1 = _q4.setFromUnitVectors(_g.copy(E).sub(S).normalize(), _h.copy(Enew).sub(S).normalize());
    const foreDir = _g.copy(W).sub(E).normalize().applyQuaternion(q1);
    const want = _h.copy(S).addScaledVector(dir, d).sub(Enew).normalize();
    const q2 = _q5.setFromUnitVectors(foreDir, want);
    // twist the forearm about its own axis so the palm faces the gun
    const hf = plus ? handPlus : handMinus;
    const palmN = _i.copy(hf.palm).applyQuaternion(charQ[iW]).applyQuaternion(q1).applyQuaternion(q2);
    const toAxis = _j.copy(axisPt).sub(target);
    palmN.addScaledVector(want, -palmN.dot(want));
    toAxis.addScaledVector(want, -toAxis.dot(want));
    let twist = 0;
    if (palmN.lengthSq() > 1e-6 && toAxis.lengthSq() > 1e-6) {
      palmN.normalize();
      toAxis.normalize();
      twist = Math.atan2(_k.crossVectors(palmN, toAxis).dot(want), palmN.dot(toAxis));
    }
    const q3 = _q6.setFromAxisAngle(want, twist * 0.9);
    qArm[k].premultiply(q1);
    qFore[k].premultiply(q1).premultiply(q2).premultiply(q3);
  }

  const body: RealisticBody = {
    id: header.id,
    female: header.gender === 'female',
    mesh,
    remove: () => {
      mesh.removeFromParent();
      skeleton.dispose();
      material.dispose();
      delete (rig as CharacterRig & { realBody?: RealisticBody }).realBody;
    },
    hideBlocks,
    setEnabled: (on: boolean) => {
      enabled = on;
      stowBlocks(on);
      rig.hips.visible = true;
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

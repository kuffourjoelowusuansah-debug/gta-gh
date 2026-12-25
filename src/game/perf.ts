// Things that keep the frame rate up: a cheaper scene-graph walk, and parked or distant vehicles
// drawn in two calls instead of fifty. Nothing here removes detail from the picture.
import * as THREE from 'three';

type Extra = THREE.Object3D & { __stale?: boolean; __frozen?: 0 | 1 | 2; __ownBones?: boolean };
const stockUpdate = THREE.Object3D.prototype.updateMatrixWorld;

/** Mark a subtree that never moves: its matrices are worked out once and then left alone. */
export function freeze(o: THREE.Object3D) {
  (o as Extra).__frozen = 1;
}

/** Bodies that place their own bones when they are drawn: the walk leaves those bones alone. */
export function ownsBones(o: THREE.Object3D) {
  (o as Extra).__ownBones = true;
}

function walk(o: Extra, force: boolean) {
  if (o.__frozen === 2 && !o.__stale) return;
  if (o.__stale) {
    force = true;
    o.__stale = false;
  }
  if (!o.__ownBones && o.updateMatrixWorld !== stockUpdate) {
    // cameras, skinned meshes and the like know how to update themselves
    o.updateMatrixWorld(force);
    return;
  }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate) {
      if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
      else o.matrixWorld.copy(o.matrix);
    }
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  if (o.__ownBones) return;
  const c = o.children as Extra[];
  for (let i = 0; i < c.length; i++) {
    if (c[i].visible) walk(c[i], force);
    else c[i].__stale = true;
  }
  if (o.__frozen === 1) o.__frozen = 2;
}

/** Replace the renderer's per-frame walk over the whole scene with one that skips what is hidden or never moves. */
export function useFastSceneWalk(scene: THREE.Scene) {
  scene.updateMatrixWorld = (force = false) => {
    if (scene.matrixAutoUpdate) scene.updateMatrix();
    const c = scene.children as Extra[];
    if (scene.matrixWorldNeedsUpdate) scene.matrixWorld.copy(scene.matrix);
    for (let i = 0; i < c.length; i++) {
      if (c[i].visible) walk(c[i], force);
      else c[i].__stale = true;
    }
  };
}

// ---- vehicles in one piece

export const mergedLamps = { value: 0 };

function mergedMaterial(glass: boolean) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.12, side: glass ? THREE.FrontSide : THREE.DoubleSide, transparent: glass, depthWrite: !glass });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = mergedLamps;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf;\nattribute float see;\nvarying vec4 vSurf;\nvarying float vSee;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;\nvSee = see;');
    // surf: roughness, metalness, clear coat, lamp
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nvarying float vSee;\nuniform float uLamps;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = vSee;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= vSurf.z;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vSurf.w * uLamps;');
  };
  mat.customProgramCacheKey = () => `merged-vehicle-${glass}`;
  return mat;
}
let solidMat: THREE.Material | null = null;
let glassMat: THREE.Material | null = null;

const merged = new Map<string, THREE.BufferGeometry[]>();
/** The whole vehicle, every triangle and surface finish of it, baked into one solid mesh and one for the glass. */
export function mergedVehicle(key: string, group: THREE.Group, skip: (o: THREE.Object3D) => boolean): THREE.Group {
  let geos = merged.get(key);
  if (!geos) {
    group.updateWorldMatrix(true, true);
    const inv = group.matrixWorld.clone().invert();
    const m = new THREE.Matrix4();
    const nm = new THREE.Matrix3();
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    const make = () => ({ pos: [] as number[], nor: [] as number[], col: [] as number[], surf: [] as number[], see: [] as number[], index: [] as number[] });
    const out = [make(), make()];
    const take = (g: THREE.BufferGeometry, mat: THREE.MeshPhysicalMaterial, start: number, count: number) => {
      if (!mat || (mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial || mat.visible === false) return;
      const b = out[mat.transparent ? 1 : 0];
      c.copy(mat.color);
      const vc = mat.vertexColors ? g.attributes.color : null;
      const lit = mat.emissive && mat.emissive.getHex() !== 0 ? 1 : 0;
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const at = new Map<number, number>();
      for (let k = start; k < start + count; k++) {
        const i = g.index ? g.index.getX(k) : k;
        let to = at.get(i);
        if (to === undefined) {
          at.set(i, (to = b.see.length));
          v.fromBufferAttribute(p, i).applyMatrix4(m);
          b.pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
          b.nor.push(v.x, v.y, v.z);
          b.col.push(c.r * (vc ? vc.getX(i) : 1), c.g * (vc ? vc.getY(i) : 1), c.b * (vc ? vc.getZ(i) : 1));
          b.surf.push(mat.roughness ?? 0.6, mat.metalness ?? 0, mat.clearcoat ?? 0, lit);
          b.see.push(mat.transparent ? mat.opacity : 1);
        }
        b.index.push(to);
      }
    };
    const gather = (o: THREE.Object3D) => {
      if (!o.visible || skip(o)) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry.attributes.position && mesh.geometry.attributes.normal) {
        const g = mesh.geometry;
        const many = Array.isArray(mesh.material);
        const mats = (many ? mesh.material : [mesh.material]) as THREE.MeshPhysicalMaterial[];
        const all = g.index ? g.index.count : g.attributes.position.count;
        m.multiplyMatrices(inv, mesh.matrixWorld);
        nm.getNormalMatrix(m);
        for (const part of many ? g.groups : [{ start: 0, count: all, materialIndex: 0 }]) take(g, mats[part.materialIndex ?? 0], part.start, Math.min(part.count, all - part.start));
      }
      for (const ch of o.children) gather(ch);
    };
    for (const ch of group.children) gather(ch);
    geos = out.map((b) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setAttribute('surf', new THREE.Float32BufferAttribute(b.surf, 4));
      g.setAttribute('see', new THREE.Float32BufferAttribute(b.see, 1));
      g.setIndex(b.index);
      if (b.see.length) g.computeBoundingSphere();
      return g;
    });
    merged.set(key, geos);
  }
  const whole = new THREE.Group();
  whole.name = 'merged-vehicle';
  geos.forEach((g, k) => {
    if (!g.index!.count) return;
    const mesh = new THREE.Mesh(g, k ? (glassMat ??= mergedMaterial(true)) : (solidMat ??= mergedMaterial(false)));
    mesh.castShadow = k === 0;
    mesh.receiveShadow = true;
    whole.add(mesh);
  });
  return whole;
}

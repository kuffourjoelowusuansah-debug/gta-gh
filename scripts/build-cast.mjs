// Pictures of the people who talk in the story, taken of the game's own characters.
// Run scripts/build-human-models.mjs once (it leaves detailed copies in the cache), start the dev
// server (npx vite --port 3000), then: node scripts/build-cast.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

// id: [female, skin, hair colour, hair style, top, accent, beard, sunglasses, heavy, backdrop]
const F = true;
const M = false;
const CAST = {
  kwame: [M, 0x6f4329, 0x111827, 'short', 0xe11d48, 0xfacc15, 0, 0, 1, 0x3d6b73],
  abena: [F, 0x845032, 0x1a120b, 'braids', 0xd97706, 0xfde047, 0, 0, 1, 0x3d6b73],
  kojo: [M, 0x4a2c1d, 0x9ca3af, 'buzz', 0x2f5d8a, 0x1b2f45, 1, 0, 1.1, 0xb06a3b],
  esi: [F, 0x5c3a24, 0x6b7280, 'bun', 0xb4235a, 0xffc928, 0, 0, 1.12, 0xc9912f],
  owusu: [F, 0x6f4329, 0x16110d, 'short', 0xe8edf0, 0x7cc8f2, 0, 0, 0.95, 0x2d5f8a],
  maya: [F, 0xb57b4f, 0x2b1a10, 'ponytail', 0x4f5a32, 0x2a2f1a, 0, 0, 0.96, 0x6d8c9c],
  crane: [M, 0xf3d1b8, 0xd1d5db, 'short', 0x14161a, 0x8b1e1e, 0, 0, 1, 0x4a2226],
  Silas: [M, 0x3b2219, 0x0b0b0b, 'bald', 0xf5f5f4, 0xd4af37, 1, 0, 1, 0x4b3b63],
  'Ranger Achieng': [F, 0x3b2219, 0x0b0b0b, 'buzz', 0x6b6a3a, 0x3d3c20, 0, 0, 1, 0x9a7b45],
  'Mr. Rao': [M, 0x8d5524, 0x6b7280, 'short', 0xcfd6dd, 0x5b6b7a, 0, 0, 1.05, 0x3f5560],
  'Village head Sari': [F, 0xa0673f, 0x16110d, 'bun', 0x0f766e, 0xfde68a, 0, 0, 1, 0x6e3f35],
  Haruka: [F, 0xf1c27d, 0x0b0b0b, 'long', 0x1f2937, 0xff5f42, 0, 0, 0.94, 0x39406b],
  'Professor Lin': [M, 0xeac09a, 0xd1d5db, 'short', 0x5b4636, 0x2b211b, 0, 0, 0.96, 0x7a5a4a],
  'Il Toro': [M, 0xd8a47f, 0x0b0b0b, 'bald', 0x7f1d1d, 0x111111, 1, 0, 1.2, 0x8a7350],
  'The Bombmaker': [M, 0xffdbac, 0x7c2d12, 'short', 0x3f3f46, 0x111827, 0, 0, 0.92, 0x37435e],
  'The Launch Director': [M, 0xf3d1b8, 0x4a2f1b, 'short', 0x1e3a8a, 0x0b1a3a, 0, 0, 1.04, 0x3a444c],
  'Engineer Reyes': [F, 0xc68642, 0x2b1a10, 'ponytail', 0xea580c, 0xf5f5f4, 0, 0, 1, 0x4a6b78],
  'Guide Iara': [F, 0xa0673f, 0x0b0b0b, 'long', 0x059669, 0xfde68a, 0, 0, 0.95, 0x2f5a3c],
  'The Colonel': [M, 0xb57b4f, 0x6b7280, 'buzz', 0x3d4a2a, 0x8b1e1e, 1, 0, 1.1, 0x3d4d33],
  'Rei do Morro': [M, 0x7d4a2b, 0xc8a165, 'buzz', 0xfde047, 0x14532d, 0, 0, 1, 0x7a3d6a],
  'Commander Sato': [F, 0xeac09a, 0x16110d, 'short', 0x1e3a8a, 0xf5f5f4, 0, 0, 0.96, 0x23395c],
  'The Gang Leader': [M, 0xc68642, 0x0b0b0b, 'bald', 0x111827, 0x991b1b, 1, 0, 1.12, 0x54323a],
  Nadia: [F, 0xb57b4f, 0x2b1a10, 'long', 0x93c5fd, 0x1e3a8a, 0, 0, 1, 0x5a6f7a],
  Tomas: [M, 0xf1c27d, 0x7a5230, 'short', 0x14532d, 0x0b2417, 1, 0, 1.04, 0x6f7c5a],
  Amara: [F, 0x4a2c1d, 0x0b0b0b, 'afro', 0xf9a8d4, 0x7f1d1d, 0, 0, 1, 0x7a5a6a],
  Lee: [M, 0xeac09a, 0x0b0b0b, 'short', 0x374151, 0x9ca3af, 0, 0, 0.95, 0x50707a],
  Farah: [F, 0xc68642, 0x16110d, 'bun', 0x7f1d1d, 0xd6c7a1, 0, 0, 1, 0x8a7350],
  Mateo: [M, 0xa0673f, 0x16110d, 'short', 0xf5f5f4, 0xb91c1c, 0, 0, 1, 0x6a5a8a],
  Ingrid: [F, 0xffdbac, 0xc8a165, 'ponytail', 0x1f2937, 0x7cc8f2, 0, 0, 1, 0x5f7f8c],
  Sunil: [M, 0x7d4a2b, 0x0b0b0b, 'short', 0xca8a04, 0x5b3a05, 1, 0, 1, 0x4a5f52],
  Rosa: [F, 0xd8a47f, 0x7c2d12, 'long', 0x0f766e, 0x083b37, 0, 0, 1.06, 0x9a6a55],
  Yusuf: [M, 0x5c3a24, 0x9ca3af, 'buzz', 0xd6c7a1, 0x5b4636, 1, 0, 1, 0x5c5f7a],
  Claire: [F, 0xf3d1b8, 0xd1d5db, 'short', 0x4b5563, 0xf5f5f4, 0, 0, 1, 0x7a7f6a],
  'Elder of Xenon': [M, 0x79b89a, 0x79b89a, 'bald', 0xd9e2ea, 0x7cc8f2, 0, 0, 0.9, 0x1d2350],
  Anton: [M, 0xffdbac, 0xa6814f, 'short', 0x111827, 0x374151, 0, 0, 1.1, 0x5a4a44],
};

// what they wear on their heads or faces
const EXTRAS = {
  kojo: 'cap:27445e', maya: 'headset:20262b', 'Ranger Achieng': 'hat:5a5a30', 'Mr. Rao': 'glasses:3a2a1a', 'The Bombmaker': 'goggles:8a5a2a', 'The Launch Director': 'glasses:9aa3ad',
  'Engineer Reyes': 'hard:f5f5f4', 'Guide Iara': 'band:e2553a', 'The Colonel': 'beret:7a1420', 'Rei do Morro': 'shades', 'Commander Sato': 'headset:e8edf0', 'The Gang Leader': 'shades', Silas: 'shades', 'Elder of Xenon': 'alien',
};
// whose body each of them has (see scripts/build-human-models.mjs), and a number that picks scarf and shirt colours
const BODY = {
  kwame: ['kwame', 0], abena: ['abena', 0], kojo: ['m-stocky', 0.2], esi: ['f-wrap', 0.31], owusu: ['f-office', 0.4], maya: ['f-pony', 0.52], crane: ['m-silver', 0.61], Silas: ['m-bald', 0.1],
  'Ranger Achieng': ['f-crop', 0.2], 'Mr. Rao': ['m-silver', 0.35], 'Village head Sari': ['f-hijab', 0.44], Haruka: ['f-bob', 0.5], 'Professor Lin': ['m-grandad', 0.6], 'Il Toro': ['m-bald', 0.7],
  'The Bombmaker': ['m-swept', 0.8], 'The Launch Director': ['m-bear', 0.9], 'Engineer Reyes': ['f-pony', 0.15], 'Guide Iara': ['f-long', 0.25], 'The Colonel': ['m-stocky', 0.33], 'Rei do Morro': ['m-twists', 0.45],
  'Commander Sato': ['f-granny', 0.55], 'The Gang Leader': ['m-bald', 0.65], Nadia: ['f-braids', 0.75], Tomas: ['m-wavy', 0.85], Amara: ['f-afro', 0.95], Lee: ['m-fringe', 0.12], Farah: ['f-hijab', 0.62], Mateo: ['m-cap', 0.32],
  Ingrid: ['f-waves', 0.42], Sunil: ['m-wavy', 0.57], Rosa: ['f-curvy', 0.66], Yusuf: ['m-elder', 0.77], Claire: ['f-silver', 0.88], 'Elder of Xenon': ['m-bald', 0.99], Anton: ['m-beanie', 0.22],
};
const only = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log(String(e).slice(0, 300)));
await p.route('**/cast.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
await p.route('**/models/people.bin', (r) => r.fulfill({ path: 'node_modules/.cache/makehuman/people-hi.bin' }));
await p.goto('http://127.0.0.1:3000/cast.html');
const list = Object.entries(CAST).filter(([id]) => !only.length || only.includes(id));
const out = await p.evaluate(async ([list, EXTRAS, BODY]) => {
  const [THREE, models, human] = await Promise.all([import('/node_modules/.vite/deps/three.js'), import('/src/game/models.ts'), import('/src/game/humanModels.ts')]);
  await human.loadHumanModels();
  const surf = await import('/src/game/bodyShader.ts');
  surf.setKenteRegion?.(false);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(640, 640);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.1;
  const small = document.createElement('canvas');
  small.width = small.height = 288;
  const c = small.getContext('2d');
  c.imageSmoothingQuality = 'high';
  const blank = new THREE.CanvasTexture(document.createElement('canvas'));
  const done = {};
  for (const [id, [female, skin, hair, , top, accent, beard, shades, , back]] of list) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(back);
    scene.add(new THREE.HemisphereLight(0xe8f1ff, 0x5a4636, 1.25));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
    key.position.set(1.6, 2.6, 2.4);
    const rim = new THREE.DirectionalLight(0xbfe0ff, 2.2);
    rim.position.set(-2.2, 2.4, -2);
    scene.add(key, rim);
    const rig = models.createCharacterMesh(blank, top, 0x1f2937, skin, hair, Boolean(shades), accent, { female, hasBeard: Boolean(beard), detail: 'hi', height: 1, body: BODY[id][0], seed: BODY[id][1] });
    rig.setWeapon('fists');
    scene.add(rig.group);
    rig.headGroup.rotation.set(0.02, -0.12, 0.03);
    rig.torso.rotation.y = 0.28;
    await new Promise((f) => setTimeout(f, 30));
    const extras = EXTRAS[id] ?? '';
    const alien = extras === 'alien';
    let mesh = null;
    for (let k = 0; k < 100 && !mesh; k++) {
      await new Promise((f) => setTimeout(f, 30));
      rig.group.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    }
    if (!mesh) throw new Error('no body');
    mesh.geometry = mesh.geometry.clone();
    const pos = mesh.geometry.attributes.position.clone();
    mesh.geometry.setAttribute('position', pos);
    const cls = mesh.geometry.attributes.bodyClass;
    let hy = 0;
    mesh.skeleton.bones.forEach((o) => { if (o.name === 'head') { let q = o; hy = 0; while (q && q.isBone) { hy += q.position.y; q = q.parent; } } });
    const sx = alien ? 1.1 : 1;
    const sy = alien ? 1.22 : 1;
    const jaw = alien ? -0.28 : 0;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const chin = hy + 0.01;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const hair = Math.round(cls.getX(i)) === 5;
      if (hair && alien) {
        // tucked out of sight inside the neck
        pos.setXYZ(i, 0, hy - 0.02, 0);
        continue;
      }
      const w = THREE.MathUtils.smoothstep(v.y, hy - 0.05, hy + 0.05);
      if (!w || Math.abs(v.x) > 0.2) continue;
      const low = 1 - THREE.MathUtils.smoothstep(v.y, hy + 0.02, hy + 0.12);
      v.x *= 1 + (sx * (1 + jaw * low) - 1) * w;
      v.y = hy + (v.y - hy) * (1 + (sy - 1) * w);
      pos.setXYZ(i, v.x, v.y, v.z);
      if (v.y > chin && !hair) box.expandByPoint(v);
    }
    mesh.geometry.computeVertexNormals();
    if (/cap|hat|hard|beret/.test(extras)) for (let i = 0; i < pos.count; i++) if (Math.round(cls.getX(i)) === 5) box.max.y = Math.max(box.max.y, pos.getY(i));
    box.min.multiplyScalar(mesh.scale.x);
    box.max.multiplyScalar(mesh.scale.x);
    const gear = new THREE.Group();
    const mid = box.getCenter(new THREE.Vector3());
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    gear.position.copy(mid);
    gear.rotation.y = 0.16;
    scene.add(gear);
    const mat = (hex, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, side: THREE.DoubleSide });
    const add = (g, m, x = 0, yy = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, yy, z); gear.add(q); return q; };
    // a shell over the top of the head, from the crown down to an angle
    const shell = (m, down, grow = 1.08) => { const q = add(new THREE.SphereGeometry(1, 40, 24, 0, 6.2832, 0, down), m, 0, 0, -0.012); q.scale.set(0.088 * grow, half.y * 1.1 * grow, 0.112 * grow); return q; };
    for (const e of extras.split(' ')) {
      const [what, hex] = e.split(':');
      const col = parseInt(hex ?? '111111', 16);
      if (what === 'cap' || what === 'capback' || what === 'hard' || what === 'hat') {
        const m = mat(col, what === 'hard' ? 0.35 : 0.85);
        shell(m, 1.35, 1.2);
        const wide = what === 'hat';
        const brim = add(new THREE.CylinderGeometry(wide ? 0.175 : 0.105, wide ? 0.185 : 0.108, 0.008, 40, 1, false, wide || what === 'hard' ? 0 : -1.5708, wide || what === 'hard' ? 6.2832 : 3.1416), m, 0, half.y * 0.24, what === 'capback' ? -0.05 : wide || what === 'hard' ? 0 : 0.055);
        if (what === 'capback') brim.scale.z = -1;
        brim.rotation.x = wide ? 0 : what === 'capback' ? -0.12 : 0.14;
      } else if (what === 'beanie' || what === 'kufi') {
        shell(mat(col, 0.95), what === 'kufi' ? 1.25 : 1.5, 1.2);
      } else if (what === 'beret') {
        const q = add(new THREE.SphereGeometry(1, 32, 16), mat(col, 0.95), 0.02, half.y * 0.86, -0.01);
        q.scale.set(0.12, 0.04, 0.13);
        q.rotation.z = -0.22;
        shell(mat(col, 0.95), 1.15, 1.1);
      } else if (what === 'wrap') {
        const m = mat(col, 0.9);
        shell(m, 1.45, 1.2);
        for (let k = 0; k < 4; k++) { const q = add(new THREE.TorusGeometry(0.078 - k * 0.008, 0.024, 10, 36), m, 0.005 * k, half.y * (0.42 + k * 0.2), -0.02); q.rotation.set(1.4 + (k % 2) * 0.14, (k % 2 ? 0.12 : -0.12), 0); q.scale.set(1, 1.2, 1); }
        const knot = add(new THREE.SphereGeometry(0.034, 16, 12), m, 0.035, half.y * 0.8, 0.09); knot.scale.set(1.3, 0.9, 0.8);
      } else if (what === 'scarf') {
        const m = mat(col, 0.9);
        const q = add(new THREE.SphereGeometry(1, 48, 32, 2.25, 4.93), m, 0, 0, -0.012);
        q.scale.set(0.108, half.y * 1.17, 0.13);
        const neck = add(new THREE.TorusGeometry(0.068, 0.03, 14, 40), m, 0, -half.y * 1.5, -0.03); neck.rotation.x = 1.4;
        shell(m, 1.2, 1.17);
      } else if (what === 'band') {
        const q = add(new THREE.TorusGeometry(0.094, 0.009, 8, 48), mat(col), 0, half.y * 0.3, -0.012); q.rotation.x = 1.5; q.scale.set(1, 1.22, 1.2);
      } else if (what === 'headset') {
        const m = mat(col, 0.45);
        const arc = add(new THREE.TorusGeometry(0.102, 0.009, 8, 32, 3.1416), m, 0, half.y * 0.15, -0.015); arc.scale.y = half.y * 9.6;
        for (const q of [-1, 1]) { const cup = add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 24), m, q * 0.1, 0, -0.012); cup.rotation.z = 1.5708; }
        const boom = add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 8), m, 0.082, -0.052, 0.05); boom.rotation.set(1.1, 0, 0.35);
      } else if (what === 'glasses' || what === 'shades' || what === 'goggles') {
        const dark = what === 'shades';
        const m = mat(dark ? 0x0b0b0b : col, 0.4, 0.3);
        const eyeY = -0.036;
        const z = half.z + 0.001;
        for (const q of [-1, 1]) {
          const rim2 = add(new THREE.TorusGeometry(0.0225, what === 'goggles' ? 0.008 : 0.0028, 8, 32), m, q * 0.0325, eyeY, z);
          rim2.scale.x = 1.15;
          if (dark || what === 'goggles') { const lens = add(new THREE.CircleGeometry(0.0225, 28), mat(dark ? 0x101418 : 0x2a4a3a, 0.12, 0.5), q * 0.0325, eyeY, z + 0.001); lens.scale.x = 1.15; }
          const armBar = add(new THREE.BoxGeometry(0.003, 0.004, 0.1), m, q * 0.0745, eyeY + 0.004, z - 0.058); armBar.rotation.y = q * -0.22;
        }
        add(new THREE.BoxGeometry(0.016, 0.0035, 0.004), m, 0, eyeY + 0.006, z);
      } else if (what === 'alien') {
        const m = mat(0x05070c, 0.08, 0.3);
        for (const q of [-1, 1]) { const eye = add(new THREE.SphereGeometry(1, 28, 20), m, q * 0.036, -0.034, half.z * 0.86); eye.scale.set(0.027, 0.018, 0.016); eye.rotation.z = q * 0.4; }
      }
    }
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    cam.fov = alien ? 18.5 : 16;
    cam.updateProjectionMatrix();
    cam.position.set(mid.x + 0.3, mid.y + 0.03, mid.z + 1.75);
    cam.lookAt(mid.x, mid.y - 0.035, mid.z);
    for (let k = 0; k < 3; k++) r.render(scene, cam);
    c.drawImage(r.domElement, 0, 0, 288, 288);
    done[id] = small.toDataURL('image/webp', 0.8);
    rig.group.removeFromParent();
  }
  return done;
}, [list, EXTRAS, BODY]);
mkdirSync('src/assets/cast', { recursive: true });
let total = 0;
for (const [id, url] of Object.entries(out)) {
  const buf = Buffer.from(url.split(',')[1], 'base64');
  total += buf.length;
  writeFileSync(`src/assets/cast/${id.toLowerCase().replace(/[^a-z]+/g, '-')}.webp`, buf);
}
console.log(Object.keys(out).length, 'pictures', Math.round(total / 1024), 'KB');
await b.close();

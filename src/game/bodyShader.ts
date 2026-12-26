import * as THREE from 'three';

/**
 * Procedural surface detail for the skinned bodies: skin pores and blotching, face shading
 * (eye sockets, oily T-zone, stubble), knitted tops with creases and prints, denim twill with
 * fading, leather shoes with rubber soles, and coily hair.
 *
 * Everything is evaluated on the rest-pose position, so the patterns stay glued to the body
 * while it moves. No image textures are needed.
 */

export interface BodyLandmarks {
  eyeL: THREE.Vector3;
  eyeR: THREE.Vector3;
  noseTip: THREE.Vector3;
  neckY: number;
  hipY: number;
  kneeY: number;
}

export interface BodySurfaceUniforms {
  uEyeL: { value: THREE.Vector3 };
  uEyeR: { value: THREE.Vector3 };
  uNose: { value: THREE.Vector3 };
  uLevels: { value: THREE.Vector3 }; // neck, hip, knee heights
  uBeard: { value: number };
  uPattern: { value: number };
  uPat2: { value: THREE.Color };
  uSeed: { value: number };
  uBrow: { value: THREE.Color };
  uFemale: { value: number };
  uStraight: { value: number };
}

export function makeSurfaceUniforms(m: BodyLandmarks): BodySurfaceUniforms {
  return {
    uEyeL: { value: m.eyeL.clone() },
    uEyeR: { value: m.eyeR.clone() },
    uNose: { value: m.noseTip.clone() },
    uLevels: { value: new THREE.Vector3(m.neckY, m.hipY, m.kneeY) },
    uBeard: { value: 0 },
    uPattern: { value: 0 },
    uPat2: { value: new THREE.Color(1, 1, 1) },
    uSeed: { value: 0 },
    uBrow: { value: new THREE.Color(0.05, 0.04, 0.035) },
    uFemale: { value: 0 },
    uStraight: { value: 0 },
  };
}

const VERT_DECL = /* glsl */ `
varying vec3 vRest;
varying vec3 vRestN;
varying float vClass;
`;

const VERT_MAIN = /* glsl */ `
vRest = position;
vRestN = normal;
vClass = bodyClass;
`;

const FRAG_DECL = /* glsl */ `
varying vec3 vRest;
varying vec3 vRestN;
varying float vClass;
uniform vec3 uEyeL;
uniform vec3 uEyeR;
uniform vec3 uNose;
uniform vec3 uLevels;
uniform float uBeard;
uniform float uPattern;
uniform vec3 uPat2;
uniform float uSeed;
uniform vec3 uBrow;
uniform float uFemale;
uniform float uStraight;
float bodyH = 0.0;
float bodyRough = 0.6;

float bHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float bNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(bHash(i), bHash(i + vec3(1, 0, 0)), f.x), mix(bHash(i + vec3(0, 1, 0)), bHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bHash(i + vec3(0, 0, 1)), bHash(i + vec3(1, 0, 1)), f.x), mix(bHash(i + vec3(0, 1, 1)), bHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float bFbm(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 3; i++) { s += a * bNoise(p); p *= 2.07; a *= 0.5; }
  return s;
}
// fade a pattern of the given spatial frequency (cycles per metre) out before it aliases
float bAA(float freq, float fw) { return clamp(1.0 - fw * freq * 1.6, 0.0, 1.0); }

vec3 bBump(vec3 surfPos, vec3 surfNorm, float h, float scale) {
  vec3 sx = dFdx(surfPos);
  vec3 sy = dFdy(surfPos);
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1);
  vec2 dh = vec2(dFdx(h), dFdy(h)) * scale;
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}

vec3 kenteColor(vec3 p, vec3 base, vec3 alt) {
  // woven strips: alternating warp blocks with weft bands, gold / green / red / black
  float strip = floor((p.x + p.z * 0.4) * 9.0);
  float band = fract(p.y * 7.0 + mod(strip, 2.0) * 0.5);
  vec3 gold = vec3(0.86, 0.62, 0.12);
  vec3 green = vec3(0.05, 0.42, 0.2);
  vec3 red = vec3(0.66, 0.1, 0.08);
  vec3 c = band < 0.25 ? gold : band < 0.45 ? base : band < 0.6 ? green : band < 0.8 ? gold : red;
  float thin = step(0.92, fract(p.y * 42.0));
  c = mix(c, vec3(0.04), thin * 0.8);
  return mix(c, alt, 0.12);
}
`;

const FRAG_SURFACE = /* glsl */ `
{
  int cls = int(vClass + 0.5);
  vec3 P = vRest;
  vec3 Nr = normalize(vRestN);
  float fw = length(fwidth(P)) + 1e-6;
  vec3 col = diffuseColor.rgb;
  float neckY = uLevels.x;
  float hipY = uLevels.y;
  float kneeY = uLevels.z;
  bodyRough = vRough;
  if (cls == 0) {
    // ---- skin
    float mott = bFbm(P * 24.0 + uSeed) - 0.5;
    float pores = bNoise(P * 950.0) * bAA(950.0, fw);
    col *= 1.0 + mott * 0.14 - (pores - 0.5) * 0.05;
    bodyH = pores * 0.12;
    bool head = P.y > neckY;
    if (head) {
      float front = smoothstep(uNose.z - 0.075, uNose.z - 0.03, P.z);
      // oilier forehead and nose, matte cheeks
      float tzone = front * (smoothstep(0.03, 0.0, abs(P.x)) * smoothstep(uNose.y - 0.03, uNose.y + 0.01, P.y)
        + smoothstep(uEyeL.y + 0.02, uEyeL.y + 0.05, P.y));
      bodyRough = mix(vRough, 0.34, clamp(tzone, 0.0, 1.0) * 0.8);
      // soft shadowing around the eye sockets and under the brow
      float de = min(distance(P, uEyeL), distance(P, uEyeR));
      col *= 1.0 - 0.08 * smoothstep(0.034, 0.02, de) * smoothstep(0.012, 0.02, de) * step(P.y, uEyeL.y + 0.006);
      // eyebrows: a tapered arc of fine hairs above each eye
      {
        vec3 E = P.x > 0.0 ? uEyeL : uEyeR;
        float rr = 0.0125;
        float out_ = (P.x - E.x) * sign(E.x) / (1.7 * rr);
        float ex = clamp(out_, -1.0, 1.0);
        float arcY = rr * (1.62 + 0.3 * (1.0 - ex * ex) - 0.25 * max(ex, 0.0));
        float th = rr * mix(0.32, 0.14, smoothstep(-1.0, 1.0, ex)) * (uFemale > 0.5 ? 0.7 : 1.0);
        float browMask = smoothstep(th, th * 0.35, abs(P.y - E.y - arcY))
          * smoothstep(1.0, 0.82, abs(out_)) * step(E.z - 0.012, P.z);
        float hairs = bNoise(vec3(P.x * 900.0, P.y * 3800.0, uSeed));
        col = mix(col, uBrow, browMask * (0.55 + 0.4 * hairs));
        bodyH += browMask * hairs * 0.5;
      }
      // warmth on the cheeks, nose and ears
      float cheek = smoothstep(0.05, 0.0, abs(abs(P.x) - 0.042)) * smoothstep(0.035, 0.0, abs(P.y - (uNose.y - 0.005))) * front;
      col *= mix(vec3(1.0), vec3(1.08, 0.97, 0.95), clamp(cheek + smoothstep(0.02, 0.0, distance(P.xy, uNose.xy)) * front, 0.0, 1.0));
      // nasolabial fold and philtrum shading
      float mouthY = uNose.y - 0.032;
      float fold = smoothstep(0.004, 0.0, abs(abs(P.x) - (0.018 + (uNose.y - P.y) * 0.6))) * step(mouthY - 0.01, P.y) * step(P.y, uNose.y - 0.005);
      col *= 1.0 - fold * 0.12 * front;
      // stubble / beard on the jaw, chin and upper lip
      if (uBeard > 0.0) {
        float lipGap = smoothstep(0.01, 0.022, abs(P.y - mouthY)) + smoothstep(0.022, 0.04, abs(P.x));
        float jaw = smoothstep(uNose.y - 0.008, uNose.y - 0.025, P.y) * smoothstep(neckY - 0.01, neckY + 0.04, P.y)
          * smoothstep(uNose.z - 0.15, uNose.z - 0.075, P.z) * clamp(lipGap, 0.0, 1.0);
        float dots = step(0.52, bNoise(P * 1500.0 + uSeed)) * bAA(700.0, fw) + (1.0 - bAA(700.0, fw)) * 0.45;
        col *= 1.0 - jaw * uBeard * (0.18 + dots * 0.42);
        bodyH += jaw * dots * uBeard * 0.4;
      }
    }
  } else if (cls == 1 || cls == 2 || cls == 8) {
    // ---- knitted top, the shirt under a jacket, hats and scarves
    float knit = (sin(P.y * 1400.0) * 0.5 + 0.5) * bAA(1400.0, fw);
    float rib = (sin((P.x + P.z) * 900.0) * 0.5 + 0.5) * bAA(900.0, fw);
    float creases = bFbm(P * vec3(7.0, 16.0, 7.0) + uSeed);
    // fabric bunches at the waist, elbows and armpits
    float bunch = smoothstep(0.12, 0.0, abs(P.y - (hipY + 0.07))) + smoothstep(0.1, 0.0, abs(abs(P.x) - 0.3) + abs(P.y - (neckY - 0.33)) * 0.6);
    bodyH = knit * 0.25 + rib * 0.15 + creases * (0.9 + bunch * 0.9);
    col *= 0.9 + creases * 0.18 + knit * 0.04;
    vec3 alt = uPat2;
    if (cls != 1) {
      // plain cloth
    } else if (uPattern > 0.5 && uPattern < 1.5) {
      // horizontal stripes
      col = mix(col, alt * (0.9 + creases * 0.18), step(0.55, fract(P.y * 11.0)));
    } else if (uPattern > 1.5 && uPattern < 2.5) {
      // plaid check
      float a = step(0.5, fract(P.y * 9.0));
      float b = step(0.5, fract((P.x + P.z * 0.5) * 9.0));
      float t = step(0.85, fract(P.y * 36.0)) + step(0.85, fract((P.x + P.z * 0.5) * 36.0));
      col = mix(col, alt * (0.9 + creases * 0.18), (a + b) * 0.3);
      col = mix(col, col * 0.55, clamp(t, 0.0, 1.0) * 0.4);
    } else if (uPattern > 2.5 && uPattern < 3.5) {
      col = kenteColor(P, col, alt) * (0.9 + creases * 0.18);
    } else if (uPattern > 3.5) {
      // colour-blocked yoke across the shoulders (two-tone sports top)
      float yoke = smoothstep(neckY - 0.2, neckY - 0.18, P.y);
      float piping = smoothstep(0.006, 0.0, abs(P.y - (neckY - 0.19)));
      col = mix(col, alt * (0.9 + creases * 0.18), yoke);
      col = mix(col, vec3(0.92), piping * 0.7);
    }
  } else if (cls == 3) {
    // ---- denim / trousers: diagonal twill, vertical slub, worn thighs and knees
    float twill = (sin((P.y + P.x * 0.7 + P.z * 0.7) * 2300.0) * 0.5 + 0.5) * bAA(2300.0, fw);
    float slub = bNoise(P * vec3(40.0, 260.0, 40.0) + uSeed);
    float creases = bFbm(P * vec3(8.0, 18.0, 8.0) + uSeed * 1.7);
    float thigh = smoothstep(kneeY + 0.02, hipY - 0.05, P.y) * smoothstep(hipY + 0.02, hipY - 0.12, P.y);
    float knee = smoothstep(0.08, 0.0, abs(P.y - kneeY));
    float wear = clamp((thigh * 0.6 + knee * 0.55) * max(Nr.z, 0.0) + creases * 0.15, 0.0, 1.0);
    // honeycomb behind the knees, whiskers at the hips
    float whisk = smoothstep(0.05, 0.0, abs(P.y - (hipY - 0.1))) * step(0.0, P.z) * (sin(P.x * 70.0 + P.y * 30.0) * 0.5 + 0.5);
    col *= 0.88 + slub * 0.16 + twill * 0.05;
    col = mix(col, col * 1.45 + 0.04, wear * 0.45 + whisk * 0.18);
    bodyH = twill * 0.3 + creases * (0.8 + knee * 0.8);
    // stitched side seam in tan thread
    float seam = smoothstep(0.004, 0.0, abs(P.z - 0.0)) * step(0.06, abs(P.x)) * step(P.y, hipY);
    col = mix(col, vec3(0.75, 0.55, 0.28), seam * step(0.5, fract(P.y * 160.0)) * bAA(160.0, fw) * 0.7);
  } else if (cls == 4) {
    // ---- shoes: leather grain, rubber sole with tread, laces on top
    float grain = bNoise(P * 700.0) * bAA(700.0, fw);
    col *= 0.92 + grain * 0.14;
    bodyH = grain * 0.4;
    float sole = smoothstep(0.03, 0.022, P.y);
    col = mix(col, vec3(0.92, 0.9, 0.86), sole);
    bodyRough = mix(vRough, 0.75, sole);
    float tread = step(0.5, fract(P.z * 90.0)) * bAA(90.0, fw);
    bodyH += sole * tread * 0.6;
    float top = smoothstep(0.55, 0.85, Nr.y) * step(0.045, P.y) * smoothstep(0.03, 0.0, abs(abs(P.x) - 0.1));
    float laces = step(0.6, fract(P.z * 70.0)) * bAA(70.0, fw);
    col = mix(col, vec3(0.95), top * laces * 0.8);
  } else if (cls == 5) {
    // ---- hair: tight coils, or long fine strands
    vec3 fine = uStraight > 0.5 ? vec3(900.0, 45.0, 900.0) : vec3(900.0);
    vec3 lock_ = uStraight > 0.5 ? vec3(170.0, 14.0, 170.0) : vec3(160.0);
    float coil = bNoise(P * fine) * bAA(900.0, fw);
    float clump = bNoise(P * lock_ + uSeed);
    col *= 0.7 + clump * 0.45 + coil * 0.15;
    bodyH = coil * 0.6 + clump * 0.5;
  } else if (cls == 6) {
    bodyRough = 0.06;
  }
  diffuseColor.rgb = col;
}
`;

const FRAG_NORMAL = /* glsl */ `
#ifndef BODY_LITE
normal = bBump(-vViewPosition, normal, bodyH, 0.0011);
#endif
`;

/** Patch a MeshStandardMaterial shader so it draws the procedural body surface. */
export function patchBodyShader(sh: THREE.WebGLProgramParametersWithUniforms, u: BodySurfaceUniforms) {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAG_DECL}`)
    .replace('diffuseColor.rgb *= vTint;', `diffuseColor.rgb *= vTint;\n${FRAG_SURFACE}`)
    .replace('roughnessFactor = vRough;', 'roughnessFactor = bodyRough;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`);
}

/** Shirt pattern chosen from the shirt colour: mostly plain, some stripes, checks, kente and two-tone tops. */
let kenteRegion = true;
/** Kente cloth is only worn in West Africa; elsewhere that slot becomes a plain top. */
export function setKenteRegion(on: boolean) {
  kenteRegion = on;
}
export function kenteRegionOn() {
  return kenteRegion;
}
export function patternForColor(hex: number): number {
  const h = ((hex * 2654435761) >>> 0) % 13;
  const p = h < 6 ? 0 : h < 8 ? 1 : h < 10 ? 2 : h < 11 ? 3 : 4;
  return p === 3 && !kenteRegion ? 0 : p;
}

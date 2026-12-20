// Continuous rocket flights between Earth, the ISS and the Moon.
//
// The trip is one unbroken journey: the rocket lifts off from its pad in the
// open world, climbs through the sky, then hands over (behind a cloud layer on
// Earth) to this space scene, where it flies a real trajectory around a
// to-scale Earth and Moon (1 unit = 1 km), and finally hands back to the
// destination's open world for a powered landing on the pad.
import * as THREE from 'three';
import type { WorldTextureSet } from './textures';

export const R_EARTH = 6371;
export const R_MOON = 1737;
export const ISS_ALT = 408;
/** Real Earth–Moon distance (km). */
export const MOON_DISTANCE = 384400;
export const MOON_CENTER = new THREE.Vector3(-0.42, 0.33, -0.845).normalize().multiplyScalar(MOON_DISTANCE);
/** Direction towards the Sun (far-scene light). */
export const SUN_DIR = new THREE.Vector3(0.55, 0.25, 0.8).normalize();

export type FlightBody = 'earth' | 'iss' | 'moon';

/** Kotoka spaceport, Accra (all Earth returns land here). */
export const EARTH_LANDING_LATLON: [number, number] = [5.605, -0.167];

/** Unit vector for a latitude/longitude on THREE.SphereGeometry's equirectangular UV layout. */
export function geoDirection(lat: number, lon: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const la = THREE.MathUtils.degToRad(lat);
  return out.set(-Math.cos(phi) * Math.cos(la), Math.sin(la), Math.sin(phi) * Math.cos(la)).normalize();
}

/** Local east unit vector at a surface direction. */
function eastAt(up: THREE.Vector3): THREE.Vector3 {
  const e = new THREE.Vector3(0, 1, 0).cross(up);
  if (e.lengthSq() < 1e-6) e.set(1, 0, 0);
  return e.normalize();
}

export interface FlightSegment {
  label: string;
  duration: number;
  /** Main engine firing (flame on). */
  burn: boolean;
  /** Holding the warp key speeds this segment up. */
  warp: boolean;
  /** Nose follows the velocity (prograde) or points against it (landing / re-entry). */
  orient: 'prograde' | 'retro';
  /** Re-entry plasma glow. */
  plasma?: (t: number) => number;
  /** Pull the camera back for a wider shot. */
  wide?: boolean;
  pos: (t: number, out: THREE.Vector3) => THREE.Vector3;
  /** Speed shown on telemetry (km/s). */
  speed: (t: number) => number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function bezier(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return out.set(
    p0.x * a + p1.x * b + p2.x * c + p3.x * d,
    p0.y * a + p1.y * b + p2.y * c + p3.y * d,
    p0.z * a + p1.z * b + p2.z * c + p3.z * d,
  );
}

/** Keep a path point outside both bodies (paths are drawn, not integrated). */
function keepOutside(out: THREE.Vector3, minEarthAlt: number, minMoonAlt: number) {
  const r = out.length();
  if (r < R_EARTH + minEarthAlt) out.multiplyScalar((R_EARTH + minEarthAlt) / r);
  const dm = out.clone().sub(MOON_CENTER);
  const rm = dm.length();
  if (rm < R_MOON + minMoonAlt) out.copy(MOON_CENTER).addScaledVector(dm, (R_MOON + minMoonAlt) / rm);
  return out;
}

/** Fixed geometry every trip shares: ISS orbit and the Moon landing site (facing Earth). */
export function flightGeometry() {
  const ghanaUp = geoDirection(EARTH_LANDING_LATLON[0], EARTH_LANDING_LATLON[1]);
  const ghanaEast = eastAt(ghanaUp);
  const issTheta = 0.3;
  const orbitPoint = (theta: number, alt: number, out = new THREE.Vector3()) =>
    out
      .copy(ghanaUp)
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(ghanaEast, Math.sin(theta))
      .normalize()
      .multiplyScalar(R_EARTH + alt);
  const issPos = orbitPoint(issTheta, ISS_ALT);
  const issPrograde = new THREE.Vector3()
    .copy(ghanaUp)
    .multiplyScalar(-Math.sin(issTheta))
    .addScaledVector(ghanaEast, Math.cos(issTheta))
    .normalize();
  const issUp = issPos.clone().normalize();
  // Docking port faces prograde; the capsule arrives from behind
  const issDock = issPos.clone().addScaledVector(issPrograde, -0.052);

  // Moon landing site: on the Earth-facing hemisphere so Earth hangs in the lunar sky
  const toEarth = MOON_CENTER.clone().negate().normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(toEarth).normalize();
  const moonSiteUp = toEarth.clone().multiplyScalar(Math.cos(0.75)).addScaledVector(side, Math.sin(0.75)).normalize();
  const moonSiteTan = new THREE.Vector3().crossVectors(moonSiteUp, new THREE.Vector3(0, 1, 0)).normalize();
  const moonSite = MOON_CENTER.clone().addScaledVector(moonSiteUp, R_MOON);
  return { ghanaUp, ghanaEast, orbitPoint, issPos, issPrograde, issUp, issDock, moonSiteUp, moonSiteTan, moonSite };
}

export type FlightGeometry = ReturnType<typeof flightGeometry>;

/** Altitude (km) at which the open-world climb hands over to the space scene. */
export const HANDOVER_ALT_EARTH = 12;
export const HANDOVER_ALT_MOON = 2;

/**
 * Build the space segments for a trip. Launch from Earth starts at the handover
 * altitude above the launch site; Moon landings end at the handover altitude
 * above the landing site, where the open-world landing takes over.
 */
export function planFlight(from: FlightBody, to: FlightBody, launchLatLon: [number, number], g: FlightGeometry): FlightSegment[] {
  const segs: FlightSegment[] = [];
  const tmp = new THREE.Vector3();

  // ----- Departure -----
  let depEnd: THREE.Vector3;
  let depTangent: THREE.Vector3;
  if (from === 'earth') {
    const up = geoDirection(launchLatLon[0], launchLatLon[1]);
    const east = eastAt(up);
    const thetaMax = 0.24;
    const ascent = (t: number, out: THREE.Vector3) => {
      const h = HANDOVER_ALT_EARTH + (ISS_ALT - 8 - HANDOVER_ALT_EARTH) * Math.pow(t, 1.45);
      const th = thetaMax * Math.pow(t, 1.9);
      return out.copy(up).multiplyScalar(Math.cos(th)).addScaledVector(east, Math.sin(th)).normalize().multiplyScalar(R_EARTH + h);
    };
    const labels = ['MAX-Q · THROTTLE UP', 'STAGE SEPARATION', 'SECOND STAGE BURN', 'ORBIT INSERTION'];
    const cuts = [0, 0.22, 0.34, 0.86, 1];
    for (let i = 0; i < 4; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      segs.push({
        label: labels[i],
        duration: 24 * (b - a),
        burn: i !== 1,
        warp: false,
        orient: 'prograde',
        pos: (t, out) => ascent(a + (b - a) * t, out),
        speed: (t) => 0.45 + 7.21 * Math.pow(a + (b - a) * t, 1.25),
      });
    }
    depEnd = ascent(1, new THREE.Vector3());
    depTangent = ascent(1, new THREE.Vector3()).sub(ascent(0.995, tmp)).normalize();
  } else if (from === 'iss') {
    const start = g.issDock.clone();
    const end = g.issDock.clone().addScaledVector(g.issPrograde, -1.2).addScaledVector(g.issUp, -0.4);
    segs.push({
      label: 'UNDOCKING FROM ISS',
      duration: 8,
      burn: false,
      warp: false,
      orient: 'prograde',
      pos: (t, out) => {
        out.lerpVectors(start, end, smooth(t));
        return out;
      },
      speed: () => 7.66,
    });
    depEnd = end;
    depTangent = g.issPrograde.clone();
  } else {
    // Lunar ascent to a low lunar orbit point, heading away from the site
    const p0 = g.moonSite.clone().addScaledVector(g.moonSiteUp, HANDOVER_ALT_MOON);
    const a = -0.45;
    const radial = g.moonSiteUp.clone().multiplyScalar(Math.cos(a)).addScaledVector(g.moonSiteTan, -Math.sin(a)).normalize();
    const lo = MOON_CENTER.clone().addScaledVector(radial, R_MOON + 110);
    const tan = g.moonSiteUp.clone().multiplyScalar(Math.sin(a)).addScaledVector(g.moonSiteTan, Math.cos(a)).normalize();
    // Moving in +moonSiteTan direction
    const p1 = g.moonSiteUp.clone().multiplyScalar(60).add(p0);
    const p2 = lo.clone().addScaledVector(tan, -260);
    segs.push({
      label: 'LUNAR ASCENT',
      duration: 14,
      burn: true,
      warp: false,
      orient: 'prograde',
      pos: (t, out) => keepOutside(bezier(p0, p1, p2, lo, Math.pow(t, 1.3), out), 0, 0.5),
      speed: (t) => 0.1 + 1.55 * t,
    });
    depEnd = lo;
    depTangent = tan;
  }

  // ----- Cruise + arrival -----
  if (to === 'iss') {
    const approach = g.issDock.clone().addScaledVector(g.issPrograde, -2.2);
    const startDir = depEnd.clone().normalize();
    const endDir = approach.clone().normalize();
    const startR = depEnd.length();
    const endR = approach.length();
    if (from === 'moon') {
      const p1 = depEnd.clone().addScaledVector(depTangent, 42000);
      const p2 = approach.clone().addScaledVector(g.issPrograde, -60000);
      segs.push({
        label: 'TRANS-EARTH COAST',
        duration: 22,
        burn: false,
        warp: true,
        wide: true,
        orient: 'prograde',
        pos: (t, out) => keepOutside(bezier(depEnd, p1, p2, approach, easeInOut(t), out), 150, 60),
        speed: (t) => 1.6 + 9.4 * Math.pow(t, 3),
      });
    } else {
      // Phasing orbit: follow the curve of the Earth up to the station
      const q0 = new THREE.Quaternion();
      const qFull = new THREE.Quaternion().setFromUnitVectors(startDir, endDir);
      segs.push({
        label: 'PHASING ORBIT · CHASING ISS',
        duration: 12,
        burn: false,
        warp: true,
        orient: 'prograde',
        pos: (t, out) => {
          const s = smooth(t);
          const q = q0.clone().slerp(qFull, s);
          return out.copy(startDir).applyQuaternion(q).multiplyScalar(THREE.MathUtils.lerp(startR, endR, s));
        },
        speed: () => 7.66,
      });
    }
    segs.push({
      label: 'FINAL APPROACH · DOCKING',
      duration: 12,
      burn: false,
      warp: false,
      orient: 'prograde',
      pos: (t, out) => out.lerpVectors(approach, g.issDock, 1 - Math.pow(1 - t, 2.2)),
      speed: () => 7.66,
    });
    return segs;
  }

  if (to === 'moon') {
    const a = 0.5;
    const radial = g.moonSiteUp.clone().multiplyScalar(Math.cos(a)).addScaledVector(g.moonSiteTan, -Math.sin(a)).normalize();
    const lo = MOON_CENTER.clone().addScaledVector(radial, R_MOON + 110);
    // Travel direction at the orbit point, sweeping towards the landing site
    const tan = g.moonSiteUp.clone().multiplyScalar(Math.sin(a)).addScaledVector(g.moonSiteTan, Math.cos(a)).normalize();
    const p1 = depEnd.clone().addScaledVector(depTangent, 90000);
    const p2 = lo.clone().addScaledVector(tan, -45000);
    segs.push({
      label: 'TRANS-LUNAR INJECTION',
      duration: 6,
      burn: true,
      warp: false,
      orient: 'prograde',
      pos: (t, out) => keepOutside(bezier(depEnd, p1, p2, lo, 0.012 * t * t, out), 150, 60),
      speed: (t) => 7.7 + 3.1 * t,
    });
    segs.push({
      label: 'TRANS-LUNAR COAST',
      duration: 24,
      burn: false,
      warp: true,
      wide: true,
      orient: 'prograde',
      pos: (t, out) => {
        const u = 0.012 + 0.988 * easeInOut(t);
        return keepOutside(bezier(depEnd, p1, p2, lo, u, out), 150, 60);
      },
      speed: (t) => 10.8 - 9.6 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) + 0.8 * Math.pow(t, 4),
    });
    const site = g.moonSite.clone().addScaledVector(g.moonSiteUp, HANDOVER_ALT_MOON);
    const d1 = lo.clone().addScaledVector(tan, 320);
    const d2 = site.clone().addScaledVector(g.moonSiteUp, 45);
    segs.push({
      label: 'LUNAR ORBIT INSERTION',
      duration: 6,
      burn: true,
      warp: false,
      orient: 'retro',
      pos: (t, out) => keepOutside(bezier(lo, d1, d2, site, 0.08 * t, out), 0, 1),
      speed: (t) => 2.3 - 0.7 * t,
    });
    segs.push({
      label: 'POWERED DESCENT',
      duration: 16,
      burn: true,
      warp: false,
      orient: 'retro',
      pos: (t, out) => keepOutside(bezier(lo, d1, d2, site, 0.08 + 0.92 * (1 - Math.pow(1 - t, 1.8)), out), 0, 1),
      speed: (t) => 1.6 * Math.pow(1 - t, 1.5) + 0.05,
    });
    return segs;
  }

  // to === 'earth': re-enter over the Gulf of Guinea and glide to Accra
  const thEntry = -0.42;
  const entryAlt = 120;
  const reentry = (t: number, out: THREE.Vector3) => {
    const th = thEntry * Math.pow(1 - t, 1.25);
    const h = HANDOVER_ALT_EARTH + (entryAlt - HANDOVER_ALT_EARTH) * Math.pow(1 - t, 1.6);
    return out
      .copy(g.ghanaUp)
      .multiplyScalar(Math.cos(th))
      .addScaledVector(g.ghanaEast, Math.sin(th))
      .normalize()
      .multiplyScalar(R_EARTH + h);
  };
  const entry = reentry(0, new THREE.Vector3());
  const entryTan = reentry(0.002, new THREE.Vector3()).sub(entry).normalize();

  if (from === 'iss') {
    // Deorbit: one sweep around the planet, dropping from the station to the entry interface
    const th0 = 0.3;
    const th1 = Math.PI * 2 + thEntry;
    const undockOffset = depEnd.clone().sub(g.orbitPoint(th0, ISS_ALT - 0.4));
    segs.push({
      label: 'DEORBIT BURN',
      duration: 6,
      burn: true,
      warp: false,
      orient: 'retro',
      pos: (t, out) => {
        // Blend from the undocking point onto the deorbit arc
        g.orbitPoint(th0 + 0.02 * t * t, ISS_ALT - 0.4 - 2 * t, out);
        return out.addScaledVector(undockOffset, 1 - smooth(t));
      },
      speed: (t) => 7.66 - 0.1 * t,
    });
    segs.push({
      label: 'COASTING TO ENTRY INTERFACE',
      duration: 16,
      burn: false,
      warp: true,
      wide: true,
      orient: 'retro',
      pos: (t, out) => {
        return g.orbitPoint(th0 + 0.02 + (th1 - th0 - 0.02) * smooth(t), THREE.MathUtils.lerp(ISS_ALT - 2.4, entryAlt, smooth(t)), out);
      },
      speed: (t) => 7.56 + 0.2 * t,
    });
  } else {
    const p1 = depEnd.clone().addScaledVector(depTangent, 40000);
    const p2 = entry.clone().addScaledVector(entryTan, -70000);
    segs.push({
      label: 'TRANS-EARTH INJECTION',
      duration: 5,
      burn: true,
      warp: false,
      orient: 'prograde',
      pos: (t, out) => keepOutside(bezier(depEnd, p1, p2, entry, 0.012 * t * t, out), 130, 60),
      speed: (t) => 1.65 + 0.8 * t,
    });
    segs.push({
      label: 'TRANS-EARTH COAST',
      duration: 24,
      burn: false,
      warp: true,
      wide: true,
      orient: 'retro',
      pos: (t, out) => keepOutside(bezier(depEnd, p1, p2, entry, 0.012 + 0.988 * easeInOut(t), out), 118, 60),
      speed: (t) => 2.4 - 1.2 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) + 9.8 * Math.pow(t, 3),
    });
  }
  segs.push({
    label: 'ATMOSPHERIC RE-ENTRY',
    duration: 16,
    burn: false,
    warp: false,
    orient: 'retro',
    plasma: (t) => (t < 0.7 ? Math.sin(Math.min(1, t / 0.15) * Math.PI * 0.5) * (1 - Math.max(0, t - 0.45) / 0.25) : 0),
    pos: (t, out) => reentry(Math.min(0.92, t * 0.92), out),
    speed: (t) => 7.8 * Math.pow(1 - t, 1.6) + 0.35,
  });
  segs.push({
    label: 'LANDING BURN',
    duration: 6,
    burn: true,
    warp: false,
    orient: 'retro',
    pos: (t, out) => reentry(0.92 + 0.08 * t, out),
    speed: (t) => 0.35 - 0.15 * t,
  });
  return segs;
}

// ---------------------------------------------------------------------------
// Space scene
// ---------------------------------------------------------------------------

function makeGlowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** International Space Station (metres, scaled to km by the caller). */
export function createIssExterior(textures: WorldTextureSet): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, map: textures.issMetalMap, roughness: 0.45, metalness: 0.5 });
  const truss = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.5, metalness: 0.7 });
  const solar = new THREE.MeshStandardMaterial({ color: 0xb45309, map: textures.solarPanelMap, roughness: 0.35, metalness: 0.6, emissive: 0x3b1d04, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  const radiator = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6, side: THREE.DoubleSide });
  // Integrated truss along X (≈109 m)
  const trussMesh = new THREE.Mesh(new THREE.BoxGeometry(108, 2.6, 2.6), truss);
  g.add(trussMesh);
  // Pressurised modules along Z (docking port at +Z)
  const modules: Array<[number, number, number]> = [
    [0, 8, 4.4], // Unity / Node
    [14, 16, 4.2], // Destiny lab
    [-12, 14, 4.2], // Zarya
    [-28, 13, 4.1], // Zvezda
    [26, 7, 4.4], // Harmony node + docking adapter
  ];
  for (const [z, len, dia] of modules) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2, dia / 2, len, 20), hull);
    m.rotation.x = Math.PI / 2;
    m.position.set(0, -3.2, z);
    g.add(m);
  }
  for (const side of [-1, 1]) {
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 11, 18), hull);
    lab.rotation.z = Math.PI / 2;
    lab.position.set(side * 8, -3.2, 26);
    g.add(lab);
  }
  const port = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.18, 8, 20), truss);
  port.position.set(0, -3.2, 30);
  g.add(port);
  // Eight solar array wings (≈35 m x 12 m each)
  for (const sx of [-1, 1]) {
    for (const off of [0, 1]) {
      const x = sx * (40 + off * 14);
      for (const sz of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 34), solar);
        wing.rotation.x = Math.PI / 2;
        wing.position.set(x, 0, sz * 18.5);
        g.add(wing);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 72, 6), truss);
      mast.rotation.x = Math.PI / 2;
      mast.position.set(x, 0, 0);
      g.add(mast);
    }
  }
  for (const sx of [-1, 1]) {
    const rad = new THREE.Mesh(new THREE.PlaneGeometry(13, 4), radiator);
    rad.position.set(sx * 18, 0, -7);
    rad.rotation.x = -Math.PI / 2;
    g.add(rad);
  }
  return g;
}

export interface SpaceScene {
  farScene: THREE.Scene;
  nearScene: THREE.Scene;
  farCam: THREE.PerspectiveCamera;
  nearCam: THREE.PerspectiveCamera;
  earth: THREE.Mesh;
  clouds: THREE.Mesh;
  atmosphere: THREE.Mesh;
  moon: THREE.Mesh;
  iss: THREE.Group;
  sun: THREE.Sprite;
  stars: THREE.Points;
  craft: THREE.Group;
  plasma: THREE.Mesh;
  trail: THREE.Line;
  trailPositions: Float32Array;
  trailCount: number;
  skyColor: THREE.Color;
  dispose: () => void;
}

/** Build the to-scale planetary scene (far pass) and the spacecraft scene (near pass). */
export function createSpaceScene(textures: WorldTextureSet, craftModel: THREE.Object3D, softwareGl: boolean): SpaceScene {
  const farScene = new THREE.Scene();
  farScene.background = new THREE.Color(0x000000);
  const nearScene = new THREE.Scene();
  const farCam = new THREE.PerspectiveCamera(60, 1, 0.5, 2_000_000);
  const nearCam = new THREE.PerspectiveCamera(60, 1, 0.0008, 60);

  const sunLightFar = new THREE.DirectionalLight(0xffffff, 2.6);
  sunLightFar.position.copy(SUN_DIR);
  farScene.add(sunLightFar, new THREE.AmbientLight(0x1c2a40, 0.22));
  const sunLightNear = new THREE.DirectionalLight(0xfff7e8, 2.8);
  sunLightNear.position.copy(SUN_DIR);
  nearScene.add(sunLightNear, new THREE.HemisphereLight(0x9cc3ff, 0x101820, 0.7), new THREE.AmbientLight(0xffffff, 0.35));

  const seg = softwareGl ? 64 : 128;
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(R_EARTH, seg, seg / 2),
    new THREE.MeshStandardMaterial({ map: textures.earthSurfaceMap, roughness: 0.82, metalness: 0.0 }),
  );
  farScene.add(earth);
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(R_EARTH + 9, seg, seg / 2),
    new THREE.MeshStandardMaterial({ map: textures.earthCloudsMap, transparent: true, opacity: 0.85, depthWrite: false, roughness: 1 }),
  );
  farScene.add(clouds);
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(R_EARTH * 1.014, 96, 48),
    new THREE.ShaderMaterial({
      uniforms: { glowColor: { value: new THREE.Color(0x6aa8ff) } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 glowColor; varying vec3 vN; varying vec3 vV;
        void main(){ float rim = 1.0 - abs(dot(vN, vV)); float i = pow(rim, 5.0) * 1.2; gl_FragColor = vec4(glowColor * i, i); }`,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  farScene.add(atmosphere);

  const moonTex = textures.moonSurfaceMap.clone();
  moonTex.repeat.set(8, 4);
  moonTex.needsUpdate = true;
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(R_MOON, 96, 48),
    new THREE.MeshStandardMaterial({ map: moonTex, bumpMap: textures.moonBumpMap, color: 0xbfbfbf, roughness: 0.95 }),
  );
  moon.position.copy(MOON_CENTER);
  farScene.add(moon);

  const sun = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: makeGlowTexture('rgba(255,250,235,1)', 'rgba(255,220,150,0)'), depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  farScene.add(sun);

  const starCount = softwareGl ? 1800 : 5000;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(1_500_000);
    starPos.set([v.x, v.y, v.z], i * 3);
    const b = 0.45 + Math.random() * 0.55;
    const tint = Math.random();
    starCol.set([b * (tint > 0.85 ? 1 : 0.85), b * 0.9, b * (tint < 0.2 ? 1 : 0.95)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }),
  );
  stars.frustumCulled = false;
  farScene.add(stars);

  const iss = createIssExterior(textures);
  iss.scale.setScalar(0.001);
  nearScene.add(iss);

  const craft = new THREE.Group();
  craftModel.scale.setScalar(0.001);
  craft.add(craftModel);
  nearScene.add(craft);
  const plasma = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0, depthWrite: false }),
  );
  plasma.scale.set(1, 2.2, 1);
  // White-hot core of the shock layer; shares the outer glow's opacity
  const plasmaCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.0075, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 1, depthWrite: false }),
  );
  plasmaCore.position.y = -0.006;
  plasmaCore.onBeforeRender = () => {
    (plasmaCore.material as THREE.MeshBasicMaterial).opacity = (plasma.material as THREE.MeshBasicMaterial).opacity * 1.2;
  };
  plasma.add(plasmaCore);
  craft.add(plasma);

  const trailMax = 400;
  const trailPositions = new Float32Array(trailMax * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.55 }));
  trail.frustumCulled = false;
  farScene.add(trail);

  return {
    farScene,
    nearScene,
    farCam,
    nearCam,
    earth,
    clouds,
    atmosphere,
    moon,
    iss,
    sun,
    stars,
    craft,
    plasma,
    trail,
    trailPositions,
    trailCount: 0,
    skyColor: new THREE.Color(),
    dispose: () => {
      farScene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite) {
          o.geometry?.dispose();
          const m = o.material as THREE.Material | THREE.Material[];
          (Array.isArray(m) ? m : [m]).forEach((mm) => mm.dispose());
        }
      });
      moonTex.dispose();
    },
  };
}

const _sky = new THREE.Color();
const SKY_LOW = new THREE.Color(0x5b9be0);
const SKY_HIGH = new THREE.Color(0x0a1830);
const BLACK = new THREE.Color(0x000000);

/** Place cameras, sky colour, sun, stars and trail for the current craft state. */
export function updateSpaceScene(
  s: SpaceScene,
  craftPos: THREE.Vector3,
  nose: THREE.Vector3,
  camOffset: THREE.Vector3,
  camUp: THREE.Vector3,
  fov: number,
  aspect: number,
  elapsed: number,
) {
  s.craft.position.copy(craftPos);
  s.craft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nose);

  const camPos = craftPos.clone().add(camOffset);
  for (const cam of [s.farCam, s.nearCam]) {
    cam.position.copy(camPos);
    cam.up.copy(camUp);
    cam.lookAt(craftPos.clone().addScaledVector(nose, 0.009));
    cam.fov = fov;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
  }

  // Sky: blue near the ground, fading to black above ~70 km
  const altE = camPos.length() - R_EARTH;
  if (altE < 90) {
    const k = THREE.MathUtils.clamp(altE / 70, 0, 1);
    _sky.copy(SKY_LOW).lerp(SKY_HIGH, Math.min(1, k * 1.6)).lerp(BLACK, Math.max(0, k * 1.4 - 0.4));
  } else {
    _sky.copy(BLACK);
  }
  (s.farScene.background as THREE.Color).copy(_sky);
  s.atmosphere.visible = altE > 60;
  (s.stars.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp((altE - 25) / 60, 0, 1);

  s.stars.position.copy(camPos);
  s.sun.position.copy(camPos).addScaledVector(SUN_DIR, 900_000);
  s.sun.scale.setScalar(52_000);
  s.clouds.rotation.y = elapsed * 0.0018;

  // Near plane scales with distance to the closest surface for depth precision
  const altM = camPos.distanceTo(MOON_CENTER) - R_MOON;
  const nearest = Math.max(0.05, Math.min(altE, altM));
  s.farCam.near = THREE.MathUtils.clamp(nearest * 0.25, 0.05, 2000);
  s.farCam.updateProjectionMatrix();
}

/** Append the craft position to the exhaust/contrail line (low altitude only). */
export function pushTrail(s: SpaceScene, p: THREE.Vector3) {
  const max = s.trailPositions.length / 3;
  if (s.trailCount >= max) {
    s.trailPositions.copyWithin(0, 3);
    s.trailCount = max - 1;
  }
  s.trailPositions.set([p.x, p.y, p.z], s.trailCount * 3);
  s.trailCount++;
  const geo = s.trail.geometry as THREE.BufferGeometry;
  (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  geo.setDrawRange(0, s.trailCount);
}

export function resetTrail(s: SpaceScene) {
  s.trailCount = 0;
  (s.trail.geometry as THREE.BufferGeometry).setDrawRange(0, 0);
}

/** Render far (planets) then near (spacecraft) with a depth clear in between. */
export function renderSpaceScene(renderer: THREE.WebGLRenderer, s: SpaceScene) {
  const prevAuto = renderer.autoClear;
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.autoClear = false;
  renderer.clear();
  renderer.render(s.farScene, s.farCam);
  renderer.clearDepth();
  renderer.render(s.nearScene, s.nearCam);
  renderer.autoClear = prevAuto;
  renderer.shadowMap.enabled = prevShadow;
}

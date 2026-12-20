// Equirectangular planet textures drawn from the real continent outlines in earthGeo.
// x = (lon + 180) / 360 * W, y = (90 - lat) / 180 * H  (matches THREE.SphereGeometry UVs).
import { LANDMASSES_LONLAT } from './earthGeo';

type LonLat = [number, number];

// Coarse real biome regions [lon, lat] painted over the land.
// prettier-ignore
const DESERTS: LonLat[][] = [
  [[-16, 28], [-8, 32], [0, 33], [10, 32], [20, 31], [30, 31], [34, 28], [36, 22], [33, 16], [24, 15], [14, 14.5], [4, 15.5], [-6, 16], [-16, 17]], // Sahara
  [[35, 30], [42, 31], [48, 29.5], [56, 25], [58, 20], [52, 16], [45, 14], [40, 17], [37, 23]], // Arabia
  [[44, 36], [52, 37], [62, 35], [66, 30], [62, 26], [56, 27], [50, 30], [46, 33]], // Iran
  [[68, 29], [74, 29.5], [74, 25], [70, 24]], // Thar
  [[52, 45], [62, 46], [75, 46], [90, 46], [105, 44.5], [111, 42], [106, 38], [95, 37], [80, 37], [64, 38], [55, 40]], // Central Asia & Gobi
  [[12, -17], [20, -18], [25, -21], [25, -26], [21, -30], [16, -29], [14, -24]], // Kalahari / Namib
  [[115, -21], [123, -18], [132, -17], [140, -21], [143, -26], [139, -31], [130, -31], [122, -33], [115, -28]], // Australian outback
  [[-120, 38], [-110, 38], [-103, 33], [-101, 28], [-104, 24], [-109, 25], [-115, 29], [-118, 33]], // US Southwest & Sonora
  [[-71.5, -17], [-69, -17], [-69.5, -27], [-71, -28]], // Atacama
  [[-71, -40], [-65, -40], [-66, -48], [-69, -51], [-72, -48]], // Patagonia steppe
];

// prettier-ignore
const RAINFORESTS: LonLat[][] = [
  [[-78, 4], [-66, 5], [-54, 3], [-48, -1], [-46, -6], [-52, -10], [-63, -12], [-72, -10], [-77, -4]], // Amazon
  [[9, 4], [18, 4.5], [29, 3], [30, -2], [27, -6], [18, -5], [12, -3]], // Congo
  [[-8, 9], [-2, 7.5], [2, 7], [8, 6.5], [5, 5.2], [-4, 5.3], [-8, 5]], // West African forest
  [[95, 6], [118, 7], [140, -2], [150, -6], [140, -9], [120, -8], [105, -7], [96, 3]], // Indonesia & New Guinea
];

function toXY(lon: number, lat: number, w: number, h: number): [number, number] {
  return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
}

function tracePolygon(ctx: CanvasRenderingContext2D, pts: LonLat[], w: number, h: number) {
  ctx.beginPath();
  pts.forEach(([lon, lat], i) => {
    const [x, y] = toXY(lon, lat, w, h);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Planet surface (no clouds) with real continents, deserts, forests, ice caps and ocean shelves. */
export function drawEarthSurface(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Deep ocean, slightly lighter in the tropics
  const ocean = ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, '#0b2545');
  ocean.addColorStop(0.3, '#0f3460');
  ocean.addColorStop(0.5, '#124a7a');
  ocean.addColorStop(0.7, '#0f3460');
  ocean.addColorStop(1, '#0b2545');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  const s = w / 2048;
  // Soft layers are painted on a small canvas and scaled up: smooth edges without costly blur filters
  const lw = Math.max(64, Math.round(w / 6));
  const lh = Math.max(32, Math.round(h / 6));
  const soft = (paint: (c: CanvasRenderingContext2D, cw: number, chh: number) => void) => {
    const c = document.createElement('canvas');
    c.width = lw;
    c.height = lh;
    const cctx = c.getContext('2d')!;
    paint(cctx, lw, lh);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, 0, w, h);
  };
  // Continental shelves: soft turquoise halo around every coast
  soft((c, cw, chh) => {
    c.strokeStyle = 'rgba(56, 152, 190, 0.6)';
    c.lineWidth = 2.2;
    c.lineJoin = 'round';
    for (const l of LANDMASSES_LONLAT) {
      tracePolygon(c, l.pts, cw, chh);
      c.stroke();
    }
  });

  // Land base colour: temperate green
  ctx.fillStyle = '#3f6b2f';
  for (const l of LANDMASSES_LONLAT) {
    tracePolygon(ctx, l.pts, w, h);
    ctx.fill();
  }

  // Clip everything else to land
  ctx.save();
  ctx.beginPath();
  for (const l of LANDMASSES_LONLAT) {
    l.pts.forEach(([lon, lat], i) => {
      const [x, y] = toXY(lon, lat, w, h);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
  ctx.clip();

  // Latitude tint: savanna in the subtropics, boreal forest and tundra in the far north
  const lat = ctx.createLinearGradient(0, 0, 0, h);
  lat.addColorStop(0.0, 'rgba(230, 235, 240, 0.95)');
  lat.addColorStop(0.1, 'rgba(140, 135, 115, 0.85)'); // tundra ~72N
  lat.addColorStop(0.18, 'rgba(36, 70, 40, 0.7)'); // boreal ~58N
  lat.addColorStop(0.3, 'rgba(70, 110, 50, 0.3)');
  lat.addColorStop(0.38, 'rgba(160, 140, 80, 0.35)'); // subtropics
  lat.addColorStop(0.5, 'rgba(40, 95, 35, 0.25)');
  lat.addColorStop(0.62, 'rgba(160, 140, 80, 0.35)');
  lat.addColorStop(0.75, 'rgba(70, 110, 50, 0.3)');
  lat.addColorStop(1, 'rgba(230, 235, 240, 0.95)');
  ctx.fillStyle = lat;
  ctx.fillRect(0, 0, w, h);

  soft((c, cw, chh) => {
    c.fillStyle = '#c9a66b';
    for (const d of DESERTS) {
      tracePolygon(c, d, cw, chh);
      c.fill();
    }
    c.fillStyle = '#1f4d1d';
    for (const f of RAINFORESTS) {
      tracePolygon(c, f, cw, chh);
      c.fill();
    }
  });

  // Fine terrain speckle so the land is not flat colour
  const r = rng(77);
  for (let i = 0; i < 26000 * s * s; i++) {
    const x = r() * w;
    const y = r() * h;
    const v = r();
    ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.05 + r() * 0.08})` : `rgba(255,240,200,${0.03 + r() * 0.06})`;
    ctx.fillRect(x, y, 2 * s + r() * 3 * s, 2 * s + r() * 2 * s);
  }
  ctx.restore();

  // Greenland ice sheet
  const greenland = LANDMASSES_LONLAT.find((l) => l.name === 'Greenland');
  if (greenland) {
    ctx.fillStyle = 'rgba(240, 245, 250, 0.92)';
    tracePolygon(ctx, greenland.pts, w, h);
    ctx.fill();
  }

  // Antarctica & Arctic sea ice with ragged edges
  const r2 = rng(19);
  ctx.fillStyle = '#eef3f7';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let lon = -180; lon <= 180; lon += 4) {
    const la = -67 - Math.sin(lon * 0.05) * 3 - r2() * 2.5 + (lon > -80 && lon < -55 ? 4 : 0);
    const [x, y] = toXY(lon, la, w, h);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(225, 235, 242, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let lon = -180; lon <= 180; lon += 4) {
    const la = 81 + Math.sin(lon * 0.07) * 2 - r2() * 2;
    const [x, y] = toXY(lon, la, w, h);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();
}

/** Transparent cloud layer: tropical convection, mid-latitude storm bands and scattered cumulus. */
export function drawEarthClouds(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 5) {
  ctx.clearRect(0, 0, w, h);
  const r = rng(seed);
  const s = w / 2048;
  const band = (latC: number, spread: number, count: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      const lon = -180 + r() * 360;
      const la = latC + (r() - 0.5) * spread;
      const [x, y] = toXY(lon, la, w, h);
      const rx = (12 + r() * 60) * s;
      const ry = (4 + r() * 16) * s;
      ctx.fillStyle = `rgba(255,255,255,${(alpha * (0.4 + r() * 0.6)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (r() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  ctx.save();
  band(6, 14, 200, 0.3); // ITCZ
  band(50, 22, 360, 0.34); // northern storm track
  band(-50, 22, 420, 0.38); // southern ocean
  band(25, 40, 160, 0.2);
  band(-25, 40, 160, 0.2);
  band(72, 10, 160, 0.35);
  // Spiral storm systems
  for (let k = 0; k < 9; k++) {
    const lon = -180 + r() * 360;
    const la = (r() < 0.5 ? 1 : -1) * (35 + r() * 20);
    const [cx, cy] = toXY(lon, la, w, h);
    for (let a = 0; a < 26; a++) {
      const ang = a * 0.45;
      const rad = (4 + a * 2.4) * s;
      ctx.fillStyle = `rgba(255,255,255,${(0.5 - a * 0.015).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.6, 10 * s, 4 * s, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

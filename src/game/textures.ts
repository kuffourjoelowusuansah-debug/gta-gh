import * as THREE from 'three';

export interface WorldTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  runwayMap: THREE.CanvasTexture;
  skyscraperMap: THREE.CanvasTexture;
  skyscraperEmissive: THREE.CanvasTexture;
  skyscraperBump: THREE.CanvasTexture;
  artDecoMap: THREE.CanvasTexture;
  artDecoBump: THREE.CanvasTexture;
  woodDeckMap: THREE.CanvasTexture;
  palmBarkMap: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  crosswalkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  redrockMap: THREE.CanvasTexture;
  containerMap: THREE.CanvasTexture;
  pineBarkMap: THREE.CanvasTexture;
  kenteMap: THREE.CanvasTexture;
  moonSurfaceMap: THREE.CanvasTexture;
  moonBumpMap: THREE.CanvasTexture;
  solarPanelMap: THREE.CanvasTexture;
  earthGlobeMap: THREE.CanvasTexture;
  issMetalMap: THREE.CanvasTexture;
  /** Residential facade: 4 bays x 4 floors (one tile = 12 m wide x 12 m tall). Neutral, tint with material colour. */
  facadeMap: THREE.CanvasTexture;
  facadeEmissive: THREE.CanvasTexture;
  facadeBump: THREE.CanvasTexture;
  /** Ground-floor shopfronts: 4 shop units per tile (one tile = 24 m wide x 4.5 m tall). */
  shopfrontMap: THREE.CanvasTexture;
  shopfrontEmissive: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAniso: number,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldTextures(maxAniso: number): WorldTextureSet {
  // 1. High-detail Coastal Asphalt
  const [aspC, aspCtx] = makeCanvas(512, 512);
  aspCtx.fillStyle = '#20242d';
  aspCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 24 + Math.floor(Math.random() * 28);
    aspCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    aspCtx.fillRect(x, y, 1.8, 1.8);
  }
  aspCtx.fillStyle = 'rgba(10, 12, 18, 0.32)';
  aspCtx.fillRect(96, 0, 58, 512);
  aspCtx.fillRect(358, 0, 58, 512);
  aspCtx.strokeStyle = 'rgba(12, 14, 20, 0.5)';
  aspCtx.lineWidth = 1.5;
  for (let c = 0; c < 6; c++) {
    aspCtx.beginPath();
    const sx = 60 + c * 74;
    aspCtx.moveTo(sx, (c * 83) % 512);
    aspCtx.bezierCurveTo(sx + 18, 140, sx - 16, 300, sx + 8, 500);
    aspCtx.stroke();
  }
  aspCtx.fillStyle = '#e5e7eb';
  aspCtx.fillRect(16, 0, 7, 512);
  aspCtx.fillRect(489, 0, 7, 512);
  aspCtx.fillStyle = 'rgba(229, 231, 235, 0.55)';
  for (let y = 12; y < 512; y += 64) {
    aspCtx.fillRect(132, y, 4, 28);
    aspCtx.fillRect(376, y, 4, 28);
  }
  aspCtx.fillStyle = '#f59e0b';
  aspCtx.fillRect(247, 0, 6, 512);
  aspCtx.fillRect(259, 0, 6, 512);
  const asphaltMap = configureTex(new THREE.CanvasTexture(aspC), true, maxAniso, 1, 14);

  const [bumpC, bumpCtx] = makeCanvas(256, 256);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 80 + Math.floor(Math.random() * 96);
    bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    bumpCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = configureTex(new THREE.CanvasTexture(bumpC), false, maxAniso, 5, 28);

  // 1b. Organic Earth / Grass / Pebble Terrain Map & Bump
  const [terC, terCtx] = makeCanvas(512, 512);
  const [terBC, terBCtx] = makeCanvas(512, 512);
  terCtx.fillStyle = '#dad4c8';
  terCtx.fillRect(0, 0, 512, 512);
  terBCtx.fillStyle = '#808080';
  terBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 14 + Math.random() * 34;
    const warm = i % 2 === 0;
    const g = terCtx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, warm ? 'rgba(186, 174, 150, 0.22)' : 'rgba(148, 166, 134, 0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    terCtx.fillStyle = g;
    terCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 178 + Math.floor(Math.random() * 64);
    terCtx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.48)`;
    terCtx.fillRect(x, y, 2.2, 2.2);
    const bv = 95 + Math.floor(Math.random() * 82);
    terBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    terBCtx.fillRect(x, y, 2, 2);
  }
  const terrainMap = configureTex(new THREE.CanvasTexture(terC), true, maxAniso, 48, 48);
  const terrainBump = configureTex(new THREE.CanvasTexture(terBC), false, maxAniso, 48, 48);

  // 1c. Seamless Periodic Tangent-Space Water Normal Map
  const wnSize = 256;
  const [wnC, wnCtx] = makeCanvas(wnSize, wnSize);
  const wnImg = wnCtx.createImageData(wnSize, wnSize);
  const wnData = wnImg.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < wnSize; y++) {
    const v = y / wnSize;
    for (let x = 0; x < wnSize; x++) {
      const u = x / wnSize;
      // Periodic multi-wave height gradient (dx, dy)
      const dx =
        0.26 * Math.cos(twoPi * (u * 3 + v * 2)) +
        0.18 * Math.cos(twoPi * (u * 5 - v * 4) + 1.1) +
        0.14 * Math.sin(twoPi * (u * 9 + v * 6) + 0.7);
      const dy =
        0.26 * Math.cos(twoPi * (u * 2 - v * 3) + 0.4) +
        0.18 * Math.sin(twoPi * (u * 4 + v * 5) + 2.2) +
        0.14 * Math.cos(twoPi * (u * 7 - v * 8) + 1.6);
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * wnSize + x) * 4;
      wnData[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 3] = 255;
    }
  }
  wnCtx.putImageData(wnImg, 0, 0);
  const waterNormalMap = configureTex(new THREE.CanvasTexture(wnC), false, maxAniso, 10, 320);

  // 1d. Fine Masonry / Stucco Bump Map
  const [stC, stCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#808080';
  stCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    stCtx.fillStyle = 'rgba(40,40,40,0.32)';
    stCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 6500; i++) {
    const v = 96 + Math.floor(Math.random() * 68);
    stCtx.fillStyle = `rgb(${v},${v},${v})`;
    stCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const stuccoBump = configureTex(new THREE.CanvasTexture(stC), false, maxAniso, 3, 2);

  // 1e. Airport Runway Tarmac with Threshold Piano Keys, Tire Skid Marks & Centerline
  const [rwC, rwCtx] = makeCanvas(512, 512);
  rwCtx.fillStyle = '#252a34';
  rwCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    rwCtx.fillStyle = 'rgba(15, 18, 26, 0.28)';
    rwCtx.fillRect(0, y, 512, 1.5);
  }
  for (let i = 0; i < 9000; i++) {
    const v = 30 + Math.floor(Math.random() * 26);
    rwCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rwCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Rubber touchdown streaks near centerlanes
  for (let s = 0; s < 16; s++) {
    rwCtx.fillStyle = 'rgba(10, 12, 16, 0.35)';
    const sx = 175 + Math.random() * 162;
    rwCtx.fillRect(sx, Math.random() * 512, 6, 48 + Math.random() * 60);
  }
  // Solid outer white runway boundary lines
  rwCtx.fillStyle = '#f8fafc';
  rwCtx.fillRect(22, 0, 10, 512);
  rwCtx.fillRect(480, 0, 10, 512);
  // Crisp dashed white runway centerline
  for (let y = 18; y < 512; y += 78) {
    rwCtx.fillRect(249, y, 14, 46);
  }
  // Touchdown zone aiming bars
  for (const bx of [136, 356]) {
    rwCtx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    rwCtx.fillRect(bx, 56, 20, 120);
    rwCtx.fillRect(bx, 336, 20, 120);
  }
  const runwayMap = configureTex(new THREE.CanvasTexture(rwC), true, maxAniso, 1, 1);

  // 2. Limestone Sidewalk
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#cec7bb';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 185 + Math.floor(Math.random() * 38);
    swCtx.fillStyle = `rgba(${v},${v - 5},${v - 11},0.42)`;
    swCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(92, 84, 74, 0.45)';
  swCtx.lineWidth = 2.5;
  for (let g = 0; g <= 256; g += 64) {
    swCtx.beginPath();
    swCtx.moveTo(g, 0);
    swCtx.lineTo(g, 256);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, g);
    swCtx.lineTo(256, g);
    swCtx.stroke();
  }
  const sidewalkMap = configureTex(new THREE.CanvasTexture(swC), true, maxAniso, 40, 40);

  // 3. Golden Beach Sand
  const [sandC, sandCtx] = makeCanvas(256, 256);
  sandCtx.fillStyle = '#e7cfa2';
  sandCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.16) * 6;
    sandCtx.fillStyle = wave > 0 ? 'rgba(255,244,218,0.25)' : 'rgba(198,168,122,0.22)';
    sandCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 3600; i++) {
    const v = 205 + Math.floor(Math.random() * 44);
    sandCtx.fillStyle = `rgba(${v},${v - 22},${v - 56},0.35)`;
    sandCtx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  const sandMap = configureTex(new THREE.CanvasTexture(sandC), true, maxAniso, 18, 36);

  // 4. Downtown Skyscraper Curtain-Wall Glass
  const [skyC, skyCtx] = makeCanvas(512, 512);
  const [skyEmC, skyEmCtx] = makeCanvas(512, 512);
  const [skyBC, skyBCtx] = makeCanvas(512, 512);
  skyCtx.fillStyle = '#182232';
  skyCtx.fillRect(0, 0, 512, 512);
  skyEmCtx.fillStyle = '#000000';
  skyEmCtx.fillRect(0, 0, 512, 512);
  skyBCtx.fillStyle = '#d8d8d8';
  skyBCtx.fillRect(0, 0, 512, 512);

  const cols = 10;
  const rows = 18;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      const x0 = c * cw + 4;
      const y0 = r * ch + 4;
      const pw = cw - 8;
      const ph = ch - 7;

      const glassGrad = skyCtx.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
      if (lit > 0.62) {
        glassGrad.addColorStop(0, '#93c5fd');
        glassGrad.addColorStop(0.55, '#3b82f6');
        glassGrad.addColorStop(1, '#1e3a5f');
        skyEmCtx.fillStyle = lit > 0.86 ? '#fde68a' : lit > 0.74 ? '#bae6fd' : '#60a5fa';
        skyEmCtx.fillRect(x0 + 2, y0 + 2, pw - 4, ph - 4);
      } else {
        glassGrad.addColorStop(0, '#3b506b');
        glassGrad.addColorStop(0.5, '#1e293b');
        glassGrad.addColorStop(1, '#0f172a');
      }
      skyCtx.fillStyle = glassGrad;
      skyCtx.fillRect(x0, y0, pw, ph);

      if (lit > 0.35) {
        skyCtx.fillStyle = 'rgba(255,255,255,0.14)';
        skyCtx.fillRect(x0, y0, pw, ph * 0.25);
      }

      skyBCtx.fillStyle = '#484848';
      skyBCtx.fillRect(x0, y0, pw, ph);
    }
    skyCtx.fillStyle = '#0f172a';
    skyCtx.fillRect(0, r * ch, 512, 4);
    skyBCtx.fillStyle = '#ffffff';
    skyBCtx.fillRect(0, r * ch, 512, 4);
  }
  const skyscraperMap = configureTex(new THREE.CanvasTexture(skyC), true, maxAniso, 2, 3);
  const skyscraperEmissive = configureTex(new THREE.CanvasTexture(skyEmC), true, maxAniso, 2, 3);
  const skyscraperBump = configureTex(new THREE.CanvasTexture(skyBC), false, maxAniso, 2, 3);

  // 5. Art Deco Limestone Stucco
  const [adC, adCtx] = makeCanvas(512, 512);
  const [adBC, adBCtx] = makeCanvas(512, 512);
  adCtx.fillStyle = '#f2ede4';
  adCtx.fillRect(0, 0, 512, 512);
  adBCtx.fillStyle = '#b4b4b4';
  adBCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4000; i++) {
    const shade = 224 + Math.floor(Math.random() * 26);
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    adCtx.fillStyle = `rgba(${shade},${shade - 3},${shade - 8},0.35)`;
    adCtx.fillRect(rx, ry, 2, 2);
    const bv = 160 + Math.floor(Math.random() * 40);
    adBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    adBCtx.fillRect(rx, ry, 2, 2);
  }

  const adCols = 6;
  const adRows = 5;
  const acw = 512 / adCols;
  const ach = 512 / adRows;
  for (let r = 0; r < adRows; r++) {
    adCtx.fillStyle = '#ffffff';
    adCtx.fillRect(0, r * ach + 2, 512, 6);
    adCtx.fillStyle = 'rgba(0,0,0,0.14)';
    adCtx.fillRect(0, r * ach + 8, 512, 4);
    adBCtx.fillStyle = '#ffffff';
    adBCtx.fillRect(0, r * ach + 2, 512, 7);

    for (let c = 0; c < adCols; c++) {
      const wx = c * acw + 15;
      const wy = r * ach + 18;
      const ww = acw - 30;
      const wh = ach - 28;
      adCtx.fillStyle = '#263244';
      adCtx.fillRect(wx, wy, ww, wh);
      const wg = adCtx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wg.addColorStop(0, '#38bdf8');
      wg.addColorStop(0.55, '#1e3a5f');
      wg.addColorStop(1, '#0f172a');
      adCtx.fillStyle = wg;
      adCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      adCtx.fillStyle = 'rgba(255,255,255,0.22)';
      adCtx.fillRect(wx + 5, wy + 5, ww * 0.35, wh - 10);
      adCtx.fillStyle = '#e2e8f0';
      adCtx.fillRect(wx + ww / 2 - 1.5, wy + 3, 3, wh - 6);
      adCtx.fillRect(wx + 3, wy + wh / 2 - 1.5, ww - 6, 3);

      adBCtx.fillStyle = '#383838';
      adBCtx.fillRect(wx, wy, ww, wh);
    }
  }
  const artDecoMap = configureTex(new THREE.CanvasTexture(adC), true, maxAniso, 2, 1);
  const artDecoBump = configureTex(new THREE.CanvasTexture(adBC), false, maxAniso, 2, 1);

  // 6. Pier Wood Planks
  const [wdC, wdCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#8b6844';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const tint = 128 + Math.floor(Math.random() * 34);
    wdCtx.fillStyle = `rgb(${tint},${Math.floor(tint * 0.77)},${Math.floor(tint * 0.53)})`;
    wdCtx.fillRect(0, y + 1, 256, 14);
    wdCtx.fillStyle = '#4e3720';
    wdCtx.fillRect(0, y, 256, 1.5);
  }
  const woodDeckMap = configureTex(new THREE.CanvasTexture(wdC), true, maxAniso, 3, 12);

  // 7. Ringed Palm Bark
  const [pbC, pbCtx] = makeCanvas(128, 256);
  pbCtx.fillStyle = '#6f533c';
  pbCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 14) {
    pbCtx.fillStyle = '#4a3524';
    pbCtx.fillRect(0, y, 128, 4);
    pbCtx.fillStyle = '#8a6b50';
    pbCtx.fillRect(0, y + 5, 128, 3);
  }
  const palmBarkMap = configureTex(new THREE.CanvasTexture(pbC), true, maxAniso, 1, 5);

  // 8. Terracotta Roof
  const [tcC, tcCtx] = makeCanvas(256, 256);
  tcCtx.fillStyle = '#a84722';
  tcCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const shade = 150 + Math.floor(Math.random() * 35);
      tcCtx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.43)}, ${Math.floor(shade * 0.22)})`;
      tcCtx.fillRect(c * 32 + 2, r * 32 + 2, 28, 28);
      tcCtx.fillStyle = 'rgba(40,12,4,0.35)';
      tcCtx.fillRect(c * 32, r * 32, 32, 3);
    }
  }
  const terracottaMap = configureTex(new THREE.CanvasTexture(tcC), true, maxAniso, 3, 3);

  // 9. Crosswalk Stripes
  const [cwC, cwCtx] = makeCanvas(256, 128);
  cwCtx.clearRect(0, 0, 256, 128);
  cwCtx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  for (let x = 10; x < 248; x += 36) {
    cwCtx.fillRect(x, 12, 20, 104);
  }
  const crosswalkMap = new THREE.CanvasTexture(cwC);
  crosswalkMap.colorSpace = THREE.SRGBColorSpace;
  crosswalkMap.anisotropy = maxAniso;
  crosswalkMap.needsUpdate = true;

  // 10. Radial Contact Shadow Disc
  const [csC, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  contactShadowMap.needsUpdate = true;

  // 11. Redrock Sandstone Strata Texture (for canyon mesas)
  const [rrC, rrCtx] = makeCanvas(256, 256);
  rrCtx.fillStyle = '#b45309';
  rrCtx.fillRect(0, 0, 256, 256);
  const strataPalette = ['#9a3412', '#c2410c', '#d97706', '#7c2d12', '#b45309'];
  for (let y = 0; y < 256; y += 12) {
    rrCtx.fillStyle = strataPalette[(y / 12) % strataPalette.length];
    rrCtx.fillRect(0, y, 256, 11);
  }
  for (let i = 0; i < 3000; i++) {
    const shade = 120 + Math.floor(Math.random() * 60);
    rrCtx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.45)}, 20, 0.25)`;
    rrCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const redrockMap = configureTex(new THREE.CanvasTexture(rrC), true, maxAniso, 2, 2);

  // 12. Corrugated Shipping Container Texture
  const [ctC, ctCtx] = makeCanvas(256, 128);
  ctCtx.fillStyle = '#e2e8f0';
  ctCtx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 12) {
    ctCtx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctCtx.fillRect(x, 0, 4, 128);
    ctCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctCtx.fillRect(x + 4, 0, 4, 128);
  }
  const containerMap = configureTex(new THREE.CanvasTexture(ctC), true, maxAniso, 2, 1);

  // 13. Alpine Pine Bark
  const [pnC, pnCtx] = makeCanvas(128, 256);
  pnCtx.fillStyle = '#4a3222';
  pnCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 600; i++) {
    pnCtx.fillStyle = i % 2 === 0 ? '#362317' : '#5e422e';
    pnCtx.fillRect(Math.random() * 128, Math.random() * 256, 3, 18);
  }
  const pineBarkMap = configureTex(new THREE.CanvasTexture(pnC), true, maxAniso, 1, 3);

  // 14. Ghanaian Kente Cloth Pattern (gold, crimson, emerald, ebony geometric stripes)
  const [ktC, ktCtx] = makeCanvas(256, 256);
  ktCtx.fillStyle = '#d97706';
  ktCtx.fillRect(0, 0, 256, 256);
  const kenteColors = ['#facc15', '#dc2626', '#15803d', '#111827', '#f59e0b'];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const c1 = kenteColors[(row + col) % kenteColors.length];
      const c2 = kenteColors[(row * 2 + col + 2) % kenteColors.length];
      const x0 = col * 32;
      const y0 = row * 32;
      ktCtx.fillStyle = c1;
      ktCtx.fillRect(x0, y0, 32, 32);
      ktCtx.fillStyle = c2;
      for (let s = 0; s < 32; s += 8) {
        if ((row + col) % 2 === 0) ktCtx.fillRect(x0 + s, y0, 4, 32);
        else ktCtx.fillRect(x0, y0 + s, 32, 4);
      }
      ktCtx.fillStyle = 'rgba(17, 24, 39, 0.35)';
      ktCtx.strokeRect(x0 + 1, y0 + 1, 30, 30);
    }
  }
  const kenteMap = configureTex(new THREE.CanvasTexture(ktC), true, maxAniso, 2, 2);

  // 13. Lunar Regolith & Crater Surface + Bump
  const [moonC, moonCtx] = makeCanvas(512, 512);
  const [moonBC, moonBCtx] = makeCanvas(512, 512);
  moonCtx.fillStyle = '#9ca3af';
  moonCtx.fillRect(0, 0, 512, 512);
  moonBCtx.fillStyle = '#808080';
  moonBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const rad = 8 + Math.random() * 34;
    const g = moonCtx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
    g.addColorStop(0, 'rgba(62, 68, 78, 0.55)');
    g.addColorStop(0.7, 'rgba(107, 114, 128, 0.35)');
    g.addColorStop(0.88, 'rgba(209, 213, 219, 0.45)');
    g.addColorStop(1, 'rgba(156, 163, 175, 0)');
    moonCtx.fillStyle = g;
    moonCtx.beginPath();
    moonCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    moonCtx.fill();

    const bg = moonBCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
    bg.addColorStop(0, '#383838');
    bg.addColorStop(0.85, '#c8c8c8');
    bg.addColorStop(1, '#808080');
    moonBCtx.fillStyle = bg;
    moonBCtx.beginPath();
    moonBCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    moonBCtx.fill();
  }
  for (let i = 0; i < 6000; i++) {
    const v = 115 + Math.floor(Math.random() * 68);
    moonCtx.fillStyle = `rgb(${v},${v},${v + 3})`;
    moonCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const moonSurfaceMap = configureTex(new THREE.CanvasTexture(moonC), true, maxAniso, 16, 16);
  const moonBumpMap = configureTex(new THREE.CanvasTexture(moonBC), false, maxAniso, 16, 16);

  // 14. ISS Golden / Photovoltaic Solar Array Texture
  const [solC, solCtx] = makeCanvas(256, 256);
  solCtx.fillStyle = '#0c2340';
  solCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 32) {
      solCtx.fillStyle = (x + y) % 48 === 0 ? '#163c6b' : '#112f56';
      solCtx.fillRect(x + 2, y + 2, 28, 12);
      solCtx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      solCtx.fillRect(x + 15, y + 2, 1, 12);
    }
  }
  solCtx.strokeStyle = '#d97706';
  solCtx.lineWidth = 3;
  solCtx.strokeRect(2, 2, 252, 252);
  const solarPanelMap = configureTex(new THREE.CanvasTexture(solC), true, maxAniso, 4, 2);

  // 15. Orbital Planet Earth Texture (Oceans, Continents, Swirling Clouds)
  const [ethC, ethCtx] = makeCanvas(1024, 512);
  const oceanGrad = ethCtx.createLinearGradient(0, 0, 0, 512);
  oceanGrad.addColorStop(0, '#1e40af');
  oceanGrad.addColorStop(0.5, '#0369a1');
  oceanGrad.addColorStop(1, '#1e3a8a');
  ethCtx.fillStyle = oceanGrad;
  ethCtx.fillRect(0, 0, 1024, 512);
  // Continents blobs (Africa, Americas, Eurasia, Australia)
  const drawLand = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    ethCtx.fillStyle = col;
    ethCtx.beginPath();
    ethCtx.ellipse(cx, cy, rx, ry, 0.18, 0, Math.PI * 2);
    ethCtx.fill();
  };
  drawLand(530, 270, 82, 115, '#15803d'); // Africa
  drawLand(525, 195, 72, 42, '#ca8a04'); // Sahara
  drawLand(520, 125, 95, 48, '#166534'); // Europe
  drawLand(740, 160, 145, 78, '#166534'); // Asia
  drawLand(840, 355, 58, 42, '#b45309'); // Australia
  drawLand(250, 165, 95, 68, '#15803d'); // North America
  drawLand(305, 325, 54, 90, '#166534'); // South America
  // Polar ice caps
  ethCtx.fillStyle = '#f8fafc';
  ethCtx.fillRect(0, 0, 1024, 34);
  ethCtx.fillRect(0, 476, 1024, 36);
  // Swirling white cloud bands
  for (let i = 0; i < 160; i++) {
    const cx = Math.random() * 1024;
    const cy = 35 + Math.random() * 440;
    const rx = 20 + Math.random() * 68;
    const ry = 5 + Math.random() * 14;
    ethCtx.fillStyle = `rgba(255, 255, 255, ${(0.22 + Math.random() * 0.34).toFixed(2)})`;
    ethCtx.beginPath();
    ethCtx.ellipse(cx, cy, rx, ry, (Math.random() - 0.5) * 0.4, 0, Math.PI * 2);
    ethCtx.fill();
  }
  const earthGlobeMap = configureTex(new THREE.CanvasTexture(ethC), true, maxAniso, 1, 1);

  // 16. ISS / Spacecraft Titanium Hull Plating
  const [issC, issCtx] = makeCanvas(256, 256);
  issCtx.fillStyle = '#d1d5db';
  issCtx.fillRect(0, 0, 256, 256);
  issCtx.strokeStyle = '#64748b';
  issCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      issCtx.fillStyle = (x + y) % 128 === 0 ? '#e2e8f0' : '#cbd5e1';
      issCtx.fillRect(x + 2, y + 2, 60, 60);
      issCtx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }
  const issMetalMap = configureTex(new THREE.CanvasTexture(issC), true, maxAniso, 3, 3);

  // Residential facade (rendered, then tinted per building by material colour)
  const [facC, facCtx] = makeCanvas(512, 512);
  const [facEmC, facEmCtx] = makeCanvas(512, 512);
  const [facBC, facBCtx] = makeCanvas(512, 512);
  facCtx.fillStyle = '#efefef';
  facCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const g = 220 + Math.floor(Math.random() * 30);
    facCtx.fillStyle = `rgba(${g},${g},${g},0.5)`;
    facCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  facEmCtx.fillStyle = '#000000';
  facEmCtx.fillRect(0, 0, 512, 512);
  facBCtx.fillStyle = '#9a9a9a';
  facBCtx.fillRect(0, 0, 512, 512);
  const bay = 128;
  for (let fl = 0; fl < 4; fl++) {
    const y = fl * 128;
    // floor slab line
    facCtx.fillStyle = 'rgba(90,90,90,0.35)';
    facCtx.fillRect(0, y + 124, 512, 4);
    for (let b = 0; b < 4; b++) {
      const x = b * bay;
      const wx = x + 30;
      const wy = y + 26;
      const ww = 68;
      const wh = 74;
      // stone surround + sill
      facCtx.fillStyle = '#d6d3d1';
      facCtx.fillRect(wx - 7, wy - 7, ww + 14, wh + 14);
      facCtx.fillStyle = '#a8a29e';
      facCtx.fillRect(wx - 10, wy + wh + 4, ww + 20, 7);
      // glass
      const lit = Math.random();
      const grad = facCtx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (lit > 0.7) {
        grad.addColorStop(0, '#fde68a');
        grad.addColorStop(1, '#b45309');
      } else {
        grad.addColorStop(0, '#5b6b7e');
        grad.addColorStop(0.6, '#253244');
        grad.addColorStop(1, '#111827');
      }
      facCtx.fillStyle = grad;
      facCtx.fillRect(wx, wy, ww, wh);
      // curtains in some windows
      if (Math.random() > 0.55) {
        facCtx.fillStyle = ['rgba(250,250,240,0.55)', 'rgba(180,83,9,0.4)', 'rgba(30,64,175,0.35)'][Math.floor(Math.random() * 3)];
        facCtx.fillRect(wx, wy, ww * 0.32, wh);
        facCtx.fillRect(wx + ww * 0.68, wy, ww * 0.32, wh);
      }
      // mullions
      facCtx.fillStyle = '#f5f5f4';
      facCtx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      facCtx.fillRect(wx, wy + wh * 0.38, ww, 4);
      if (lit > 0.7) {
        facEmCtx.fillStyle = lit > 0.9 ? '#fef3c7' : '#f59e0b';
        facEmCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      }
      facBCtx.fillStyle = '#3a3a3a';
      facBCtx.fillRect(wx, wy, ww, wh);
      facBCtx.fillStyle = '#d0d0d0';
      facBCtx.fillRect(wx - 10, wy + wh + 4, ww + 20, 7);
    }
  }
  const facadeMap = configureTex(new THREE.CanvasTexture(facC), true, maxAniso);
  const facadeEmissive = configureTex(new THREE.CanvasTexture(facEmC), true, maxAniso);
  const facadeBump = configureTex(new THREE.CanvasTexture(facBC), false, maxAniso);

  // Ground-floor shopfronts
  const [shopC, shopCtx] = makeCanvas(1024, 192);
  const [shopEmC, shopEmCtx] = makeCanvas(1024, 192);
  shopEmCtx.fillStyle = '#000000';
  shopEmCtx.fillRect(0, 0, 1024, 192);
  const signColors = ['#b91c1c', '#1d4ed8', '#047857', '#7c2d12', '#6d28d9', '#0f766e', '#a16207', '#be185d'];
  for (let u = 0; u < 4; u++) {
    const x = u * 256;
    shopCtx.fillStyle = '#3f3f46';
    shopCtx.fillRect(x, 0, 256, 192);
    const sign = signColors[Math.floor(Math.random() * signColors.length)];
    shopCtx.fillStyle = sign;
    shopCtx.fillRect(x + 8, 8, 240, 40);
    shopCtx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 6; k++) shopCtx.fillRect(x + 40 + k * 30, 20, 20, 16);
    shopEmCtx.fillStyle = sign;
    shopEmCtx.fillRect(x + 8, 8, 240, 40);
    const glass = shopCtx.createLinearGradient(x, 56, x, 184);
    glass.addColorStop(0, '#fef3c7');
    glass.addColorStop(0.35, '#a8a29e');
    glass.addColorStop(1, '#44403c');
    shopCtx.fillStyle = glass;
    shopCtx.fillRect(x + 14, 58, 150, 126);
    shopCtx.fillStyle = '#78350f';
    shopCtx.fillRect(x + 176, 70, 64, 114);
    shopCtx.fillStyle = '#e7e5e4';
    shopCtx.fillRect(x + 186, 80, 44, 60);
    shopCtx.fillStyle = '#d4d4d8';
    shopCtx.fillRect(x + 87, 58, 4, 126);
    // goods silhouettes in the window
    for (let k = 0; k < 5; k++) {
      shopCtx.fillStyle = signColors[(u + k) % signColors.length];
      shopCtx.fillRect(x + 22 + k * 28, 150 - Math.random() * 30, 18, 34);
    }
    shopEmCtx.fillStyle = '#7c5a2a';
    shopEmCtx.fillRect(x + 14, 58, 150, 126);
  }
  const shopfrontMap = configureTex(new THREE.CanvasTexture(shopC), true, maxAniso);
  const shopfrontEmissive = configureTex(new THREE.CanvasTexture(shopEmC), true, maxAniso);

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    sandMap,
    terrainMap,
    terrainBump,
    waterNormalMap,
    stuccoBump,
    runwayMap,
    skyscraperMap,
    skyscraperEmissive,
    skyscraperBump,
    artDecoMap,
    artDecoBump,
    woodDeckMap,
    palmBarkMap,
    terracottaMap,
    crosswalkMap,
    contactShadowMap,
    redrockMap,
    containerMap,
    pineBarkMap,
    kenteMap,
    moonSurfaceMap,
    moonBumpMap,
    solarPanelMap,
    earthGlobeMap,
    issMetalMap,
    facadeMap,
    facadeEmissive,
    facadeBump,
    shopfrontMap,
    shopfrontEmissive,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      sidewalkMap.dispose();
      sandMap.dispose();
      terrainMap.dispose();
      terrainBump.dispose();
      waterNormalMap.dispose();
      stuccoBump.dispose();
      runwayMap.dispose();
      skyscraperMap.dispose();
      skyscraperEmissive.dispose();
      skyscraperBump.dispose();
      artDecoMap.dispose();
      artDecoBump.dispose();
      woodDeckMap.dispose();
      palmBarkMap.dispose();
      terracottaMap.dispose();
      crosswalkMap.dispose();
      contactShadowMap.dispose();
      redrockMap.dispose();
      containerMap.dispose();
      pineBarkMap.dispose();
      kenteMap.dispose();
      moonSurfaceMap.dispose();
      moonBumpMap.dispose();
      solarPanelMap.dispose();
      earthGlobeMap.dispose();
      issMetalMap.dispose();
      facadeMap.dispose();
      facadeEmissive.dispose();
      facadeBump.dispose();
      shopfrontMap.dispose();
      shopfrontEmissive.dispose();
    },
  };
}

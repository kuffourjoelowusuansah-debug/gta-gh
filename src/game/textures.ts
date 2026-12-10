import * as THREE from 'three';

export interface WorldTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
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

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    sandMap,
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
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      sidewalkMap.dispose();
      sandMap.dispose();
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
    },
  };
}

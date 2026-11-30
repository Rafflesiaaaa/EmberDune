import { EmberTH, type SpotTheme } from './pixelArt';

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
  color: string;
}

interface PropEntry {
  cv: HTMLCanvasElement;
  ax: number;
  fy: number;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const stripCache = new Map<string, HTMLCanvasElement>();
const propCache = new Map<string, PropEntry>();

const weatherPool: WeatherParticle[] = [];
let weatherSpot = '';

function mkCvs(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [cv, ctx];
}

function px(c: CanvasRenderingContext2D, col: string, x: number, y: number, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hexMix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function hash1(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function themeOf(spotId: string, terrId: string): SpotTheme {
  return EmberTH[spotId] || EmberTH[terrId] || EmberTH.bal_1;
}

export function getHorizonY(h: number): number {
  return Math.round(Math.max(54, Math.min(108, h * 0.19)));
}

// ---------------------------------------------------------------------------
// 1. Dithered Pixel Sky, Celestial Body & Dual Parallax Silhouettes
// ---------------------------------------------------------------------------
function getSkyStrip(spotId: string, theme: SpotTheme, horizonH: number): HTMLCanvasElement {
  const key = `sky_${spotId}_${horizonH}`;
  const hit = stripCache.get(key);
  if (hit) return hit;

  const W = 256;
  const [cv, c] = mkCvs(W, horizonH);
  const stops = theme.sky;

  for (let y = 0; y < horizonH; y++) {
    const f = (y / Math.max(1, horizonH - 1)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(f));
    const t = f - i;
    for (let x = 0; x < W; x++) {
      px(c, t > dither(x, y) ? stops[i + 1] : stops[i], x, y, 1, 1);
    }
  }

  // Soft pixel cloud bands
  const cloudCol = hexMix(stops[Math.min(2, stops.length - 1)], '#ffffff', 0.16);
  for (let n = 0; n < 7; n++) {
    const cx = Math.floor(hash1(n * 31 + horizonH) * W);
    const cy = Math.floor(horizonH * (0.2 + hash1(n * 17 + 3) * 0.42));
    const len = 18 + Math.floor(hash1(n * 43 + 7) * 28);
    for (let dx = 0; dx < len; dx++) {
      const tx = (cx + dx) % W;
      if (dither(tx, cy) < 0.48) px(c, cloudCol, tx, cy, 1, 1);
      if (dx > 3 && dx < len - 3 && dither(tx, cy + 1) < 0.35) px(c, cloudCol, tx, cy + 1, 1, 1);
    }
  }

  stripCache.set(key, cv);
  return cv;
}

function getParallaxStrip(
  spotId: string,
  theme: SpotTheme,
  horizonH: number,
  layer: 'far' | 'mid',
): HTMLCanvasElement {
  const key = `px_${spotId}_${horizonH}_${layer}`;
  const hit = stripCache.get(key);
  if (hit) return hit;

  const W = 512;
  const [cv, c] = mkCvs(W, horizonH);
  const prop = theme.prop;
  const baseCol =
    layer === 'far'
      ? theme.far
      : hexMix(theme.far, theme.gA, 0.45);
  const rimCol =
    layer === 'far'
      ? hexMix(theme.far, theme.sky[theme.sky.length - 1], 0.32)
      : hexMix(baseCol, theme.cel[0], 0.22);

  // Seamless periodic ridge height function (period = 512px)
  const ridgeY = (x: number): number => {
    const u = (x / W) * Math.PI * 2;
    if (layer === 'far') {
      const amp = prop === 'crag' || prop === 'mesa' || prop === 'pine' ? 0.34 : prop === 'dune' ? 0.24 : 0.28;
      const wave =
        Math.sin(u * 2 + 0.7) * 0.42 +
        Math.sin(u * 5 + 1.9) * 0.28 +
        Math.cos(u * 9 + 0.4) * 0.16 +
        (prop === 'crag' || prop === 'mesa' ? Math.abs(Math.sin(u * 7)) * 0.25 : 0);
      return Math.round(horizonH * (0.58 - (wave * 0.5 + 0.3) * amp));
    }
    const base = prop === 'dune' ? 0.76 : prop === 'lake' ? 0.8 : 0.72;
    const wave = Math.sin(u * 3 + 2.1) * 0.12 + Math.cos(u * 7 + 1.1) * 0.08;
    return Math.round(horizonH * (base - wave));
  };

  for (let x = 0; x < W; x++) {
    const ry = Math.max(8, Math.min(horizonH - 2, ridgeY(x)));
    px(c, baseCol, x, ry, 1, horizonH - ry);
    px(c, rimCol, x, ry, 1, 1);
  }

  // Mid-layer biome landmarks
  if (layer === 'mid') {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const lx = Math.round(((i + 0.35 + hash1(i * 19 + prop.length) * 0.35) / count) * W) % W;
      const ly = ridgeY(lx);

      if (prop === 'castle' || prop === 'garrison') {
        const tw = 16 + (i % 3) * 6;
        const th = 14 + (i % 2) * 8;
        px(c, baseCol, lx - tw / 2, ly - th, tw, th + 6);
        px(c, rimCol, lx - tw / 2, ly - th, tw, 1);
        for (let b = -tw / 2; b < tw / 2; b += 4) {
          px(c, baseCol, lx + b, ly - th - 3, 2, 3);
        }
        if (i % 2 === 0) px(c, '#991b1b', lx, ly - th - 9, 1, 6);
      } else if (prop === 'abbey' || prop === 'grave') {
        const spH = 16 + (i % 3) * 6;
        px(c, baseCol, lx - 5, ly - 10, 10, 14);
        for (let r = 0; r < spH; r++) {
          const w = Math.max(1, Math.round((1 - r / spH) * 8));
          px(c, baseCol, lx - w / 2, ly - 10 - r, w, 1);
        }
        if (prop === 'abbey' && i % 2 === 0) px(c, '#fb7185', lx - 1, ly - 7, 2, 3);
      } else if (prop === 'pine') {
        for (let t = 0; t < 2; t++) {
          const ox = lx + t * 9 - 4;
          const oy = ridgeY((ox + W) % W);
          for (let r = 0; r < 16; r++) {
            const w = Math.max(1, Math.round((r / 16) * 11));
            px(c, baseCol, ox - w / 2, oy - 16 + r, w, 1);
          }
        }
      } else if (prop === 'mesa' || prop === 'mine') {
        const mw = 22 + (i % 3) * 8;
        const mh = 12 + (i % 2) * 8;
        px(c, baseCol, lx - mw / 2, ly - mh, mw, mh + 6);
        px(c, rimCol, lx - mw / 2, ly - mh, mw, 1);
        if (prop === 'mine' && i % 2 === 1) {
          px(c, baseCol, lx - 2, ly - mh - 9, 4, 9);
          px(c, '#f97316', lx - 1, ly - mh - 10, 2, 2);
        }
      } else if (prop === 'aakman') {
        px(c, baseCol, lx - 4, ly - 22, 8, 22);
        px(c, '#5fd6c4', lx - 1, ly - 17, 2, 8);
        if (i % 2 === 0) {
          px(c, baseCol, lx + 9, ly - 26, 4, 9);
          px(c, '#5fd6c4', lx + 10, ly - 22, 2, 2);
        }
      } else if (prop === 'camp' || prop === 'meadow' || prop === 'swamp') {
        px(c, baseCol, lx - 1, ly - 11, 2, 12);
        px(c, baseCol, lx - 7, ly - 15, 14, 6);
        px(c, rimCol, lx - 5, ly - 15, 8, 1);
      } else if (prop === 'palisade') {
        for (let s = -10; s <= 10; s += 3) {
          px(c, baseCol, lx + s, ly - 10 - (Math.abs(s) % 2) * 2, 2, 12);
        }
      }
    }
  }

  stripCache.set(key, cv);
  return cv;
}

export function drawRoamBackdrop(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  time: number,
  spotId: string,
  terrId: string,
  isBossFight: boolean,
): number {
  const theme = themeOf(spotId, terrId);
  const horizonY = getHorizonY(h);

  // Sky strip
  const sky = getSkyStrip(spotId, theme, horizonY);
  const drift = Math.floor(time * 4) % sky.width;
  for (let x = -drift; x < w; x += sky.width) {
    c.drawImage(sky, x, 0);
  }

  // Twinkling stars in nocturnal/twilight zones
  if (theme.star) {
    for (let i = 0; i < 24; i++) {
      const sx = Math.round((hash1(i * 71 + 5) * (w + 40) - camX * 0.02 + w * 4) % w);
      const sy = Math.round(4 + hash1(i * 43 + 11) * (horizonY * 0.52));
      const tw = Math.sin(time * 2.1 + i * 1.9);
      if (tw > 0.25) {
        px(c, tw > 0.78 ? '#ffffff' : '#cbd5e1', sx, sy, i % 7 === 0 ? 2 : 1, 1);
      }
    }
  }

  // Celestial orb (sun / misty moon / crescent)
  const cx = Math.round(w * 0.78 - ((camX * 0.015) % 80));
  const cy = Math.round(horizonY * 0.36);
  const [celCol, celKind] = theme.cel;
  const r = celKind === 1 ? 11 : 9;
  c.save();
  c.globalAlpha = 0.22;
  c.fillStyle = celCol;
  c.fillRect(cx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2);
  c.globalAlpha = 0.92;
  for (let dy = -r; dy <= r; dy++) {
    const span = Math.floor(Math.sqrt(r * r - dy * dy));
    c.fillRect(cx - span, cy + dy, span * 2, 1);
  }
  if (celKind === 2) {
    c.fillStyle = theme.sky[0];
    const cr = r - 2;
    for (let dy = -cr; dy <= cr; dy++) {
      const span = Math.floor(Math.sqrt(cr * cr - dy * dy));
      c.fillRect(cx + 4 - span, cy - 2 + dy, span * 2, 1);
    }
  }
  c.restore();

  // Boss storm darkening
  if (isBossFight) {
    c.fillStyle = 'rgba(127,29,29,0.22)';
    c.fillRect(0, 0, w, horizonY);
  }

  // Far & Mid Parallax silhouettes
  const far = getParallaxStrip(spotId, theme, horizonY, 'far');
  const farOff = ((Math.round(camX * 0.08) % far.width) + far.width) % far.width;
  for (let x = -farOff; x < w; x += far.width) {
    c.drawImage(far, x, 0);
  }

  const mid = getParallaxStrip(spotId, theme, horizonY, 'mid');
  const midOff = ((Math.round(camX * 0.18) % mid.width) + mid.width) % mid.width;
  for (let x = -midOff; x < w; x += mid.width) {
    c.drawImage(mid, x, 0);
  }

  // Subtle horizon mist bank along the skyline seam
  const fogHex = typeof theme.fog === 'string' ? theme.fog : theme.sky[theme.sky.length - 1];
  const mist = c.createLinearGradient(0, horizonY - 14, 0, horizonY + 12);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(0.55, `${fogHex}40`);
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mist;
  c.fillRect(0, horizonY - 14, w, 26);

  return horizonY;
}

// ---------------------------------------------------------------------------
// 2. Seamless World-Space Organic Terrain (Bayer Dithering, Trails & Pools)
// ---------------------------------------------------------------------------
const CHUNK_WX = 240;
const CHUNK_WY = 300;
const TERRAIN_TILT = 0.62;
const TEX_SIZE = 3;
const CHUNK_TW = CHUNK_WX / TEX_SIZE; // 80 texels -> 240px screen width
const CHUNK_TH = Math.round((CHUNK_WY * TERRAIN_TILT) / TEX_SIZE); // 62 texels -> 186px screen height
const CHUNK_PX_W = CHUNK_WX; // 240
const CHUNK_PX_H = Math.round(CHUNK_WY * TERRAIN_TILT); // 186 exact integer
const MAX_TERRAIN_CHUNKS = 56;

interface TerrainGlint {
  tx: number;
  ty: number;
  col: string;
  phase: number;
}

interface TerrainChunk {
  cv: HTMLCanvasElement;
  glints: TerrainGlint[];
}

interface GroundProfile {
  ramp: [string, string, string, string, string];
  roadEdge: string;
  roadCore: string;
  roadTrack: string;
  roadStyle: 'dirt' | 'cobble' | 'mud' | 'gravel' | 'sand' | 'rune';
  poolKind: 'none' | 'water' | 'marsh' | 'lava' | 'mana' | 'ice';
  poolDeep: string;
  poolMid: string;
  poolRim: string;
  poolGlint: string;
  poolThresh: number;
  foliageDark: string;
  foliageMain: string;
  foliageBright: string;
  flowerCols: string[];
  surfaceKind: 'turf' | 'crag' | 'ruin' | 'swamp' | 'pine' | 'lake' | 'mesa' | 'mine' | 'dune' | 'aakman';
}

const terrainChunkCache = new Map<string, TerrainChunk>();
const terrainProfileCache = new Map<string, GroundProfile>();

export function resetTerrainChunks(): void {
  terrainChunkCache.clear();
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hash2d(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fy;
}

function fbm2(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise2(x * freq, y * freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function getGroundProfile(spotId: string, terrId: string, pal: string[]): GroundProfile {
  const key = `${spotId}_${pal[2]}`;
  const hit = terrainProfileCache.get(key);
  if (hit) return hit;

  const theme = themeOf(spotId, terrId);
  const p = theme.prop;
  const g0 = theme.gA;
  const g1 = theme.gB || g0;

  let ramp: [string, string, string, string, string] = [
    hexMix(g0, '#090b10', 0.36),
    hexMix(g0, '#0b0e14', 0.16),
    g0,
    hexMix(g0, g1, 0.5),
    hexMix(g1, '#d9f99d', 0.12),
  ];
  let roadEdge = '#3f2e1e';
  let roadCore = '#6e5236';
  let roadTrack = '#523b25';
  let roadStyle: GroundProfile['roadStyle'] = 'dirt';
  let poolKind: GroundProfile['poolKind'] = 'water';
  let poolDeep = '#102a43';
  let poolMid = '#1d4e78';
  let poolRim = '#2b3a2e';
  let poolGlint = '#93c5fd';
  let poolThresh = 0.31;
  let foliageDark = hexMix(g0, '#071209', 0.45);
  let foliageMain = hexMix(g1, '#4ade80', 0.18);
  let foliageBright = hexMix(g1, '#bef264', 0.3);
  let flowerCols = ['#fde047', '#f8fafc', '#fb923c'];
  let surfaceKind: GroundProfile['surfaceKind'] = 'turf';

  if (p === 'meadow') {
    ramp = [
      hexMix(g0, '#07140d', 0.38),
      hexMix(g0, '#0c1c12', 0.16),
      g0,
      hexMix(g0, g1, 0.54),
      hexMix(g1, '#bef264', 0.15),
    ];
    roadEdge = '#4a3522';
    roadCore = '#7c5c3b';
    roadTrack = '#5c422a';
    poolDeep = '#123856';
    poolMid = '#225d88';
    poolRim = '#314429';
    poolGlint = '#bae6fd';
    poolThresh = 0.31;
    flowerCols = ['#fde047', '#f8fafc', '#fb7185'];
  } else if (p === 'crag' || p === 'palisade') {
    surfaceKind = 'crag';
    ramp = [
      hexMix(g0, '#0b0c10', 0.4),
      hexMix(g0, '#14151a', 0.18),
      g0,
      hexMix(g0, g1, 0.52),
      hexMix(g1, '#cbd5e1', 0.14),
    ];
    roadEdge = '#2d2825';
    roadCore = '#574c44';
    roadTrack = '#3d3530';
    roadStyle = p === 'palisade' ? 'mud' : 'gravel';
    poolKind = p === 'palisade' ? 'marsh' : 'water';
    poolDeep = p === 'palisade' ? '#132a24' : '#132c44';
    poolMid = p === 'palisade' ? '#1f453a' : '#244c6e';
    poolRim = '#2a2a28';
    poolGlint = p === 'palisade' ? '#6ee7b7' : '#93c5fd';
    poolThresh = 0.295;
    foliageMain = p === 'palisade' ? '#4b5a42' : '#576f40';
    foliageBright = '#84a955';
    flowerCols = ['#cbd5e1', '#d6d3d1', '#a3e635'];
  } else if (p === 'castle' || p === 'garrison' || p === 'abbey' || p === 'grave') {
    surfaceKind = 'ruin';
    ramp = [
      hexMix(g0, '#080912', 0.42),
      hexMix(g0, '#111320', 0.18),
      g0,
      hexMix(g0, g1, 0.5),
      hexMix(g1, '#cbd5e1', 0.16),
    ];
    roadStyle = 'cobble';
    roadEdge = hexMix(g0, '#07080e', 0.5);
    roadCore = hexMix(g1, '#94a3b8', 0.22);
    roadTrack = hexMix(g0, g1, 0.35);
    poolKind = p === 'abbey' ? 'marsh' : 'water';
    poolDeep = p === 'abbey' ? '#241226' : '#11223d';
    poolMid = p === 'abbey' ? '#3d1c3d' : '#1f3b66';
    poolRim = hexMix(g0, '#05060b', 0.55);
    poolGlint = p === 'abbey' ? '#fda4af' : p === 'grave' ? '#c4b5fd' : '#93c5fd';
    poolThresh = 0.26;
    foliageDark = p === 'abbey' ? '#1f121e' : '#14201b';
    foliageMain = p === 'abbey' ? '#4a2434' : p === 'grave' ? '#364152' : '#3d5a42';
    foliageBright = p === 'abbey' ? '#881337' : p === 'grave' ? '#64748b' : '#65a30d';
    flowerCols = p === 'abbey' ? ['#fb7185', '#fda4af'] : p === 'grave' ? ['#a78bfa', '#94a3b8'] : ['#94a3b8', '#cbd5e1'];
  } else if (p === 'swamp') {
    surfaceKind = 'swamp';
    ramp = [
      '#0b1917',
      '#122723',
      g0,
      hexMix(g0, g1, 0.55),
      hexMix(g1, '#4d7c6f', 0.28),
    ];
    roadStyle = 'mud';
    roadEdge = '#1b2620';
    roadCore = '#3c3a2d';
    roadTrack = '#292a22';
    poolKind = 'marsh';
    poolDeep = '#092420';
    poolMid = '#124037';
    poolRim = '#1f3b2e';
    poolGlint = '#5eead4';
    poolThresh = 0.36;
    foliageDark = '#0b1f18';
    foliageMain = '#28664e';
    foliageBright = '#4ade80';
    flowerCols = ['#6ee7b7', '#a7f3d0', '#fde047'];
  } else if (p === 'pine') {
    surfaceKind = 'pine';
    ramp = [
      '#0b161a',
      '#122227',
      g0,
      hexMix(g0, g1, 0.55),
      hexMix(g1, '#64748b', 0.22),
    ];
    roadStyle = 'gravel';
    roadEdge = '#1d2228';
    roadCore = '#43464b';
    roadTrack = '#2d3138';
    poolKind = 'water';
    poolDeep = '#0f2942';
    poolMid = '#1c4669';
    poolRim = '#26383a';
    poolGlint = '#bae6fd';
    poolThresh = 0.31;
    foliageDark = '#0d1e1c';
    foliageMain = '#27534a';
    foliageBright = '#4d8a73';
    flowerCols = ['#93c5fd', '#cbd5e1', '#86efac'];
  } else if (p === 'lake') {
    surfaceKind = 'lake';
    // Deep sapphire/slate shore so bright blue/white VFX remain legible
    ramp = [
      '#0b1a30',
      '#112846',
      '#17375c',
      '#214c78',
      '#2e6294',
    ];
    roadStyle = 'cobble';
    roadEdge = '#142742';
    roadCore = '#335275';
    roadTrack = '#243c59';
    poolKind = 'ice';
    poolDeep = '#0e365c';
    poolMid = '#1d5b8c';
    poolRim = '#427aa1';
    poolGlint = '#e0f2fe';
    poolThresh = 0.36;
    foliageDark = '#0d2238';
    foliageMain = '#285e8a';
    foliageBright = '#7dd3fc';
    flowerCols = ['#bae6fd', '#e0f2fe'];
  } else if (p === 'mesa' || p === 'mine') {
    surfaceKind = p === 'mine' ? 'mine' : 'mesa';
    ramp = [
      hexMix(g0, '#0c0606', 0.42),
      hexMix(g0, '#180c0a', 0.18),
      g0,
      hexMix(g0, g1, 0.54),
      hexMix(g1, '#d97706', 0.16),
    ];
    roadStyle = 'gravel';
    roadEdge = '#241412';
    roadCore = p === 'mine' ? '#4a3634' : '#693c28';
    roadTrack = p === 'mine' ? '#332424' : '#4a291c';
    poolKind = 'lava';
    poolDeep = '#9a3412';
    poolMid = '#ea580c';
    poolRim = '#1c1111';
    poolGlint = '#fde047';
    poolThresh = p === 'mine' ? 0.295 : 0.275;
    foliageDark = '#211311';
    foliageMain = p === 'mine' ? '#57423f' : '#7c432b';
    foliageBright = p === 'mine' ? '#fb923c' : '#b45309';
    flowerCols = ['#fb923c', '#f59e0b'];
  } else if (p === 'camp' || p === 'dune') {
    surfaceKind = 'dune';
    // Warm desert ochre toned below bright gold loot/skills
    ramp = [
      hexMix(g0, '#1e1208', 0.34),
      hexMix(g0, '#2a1a0c', 0.15),
      hexMix(g0, '#000000', 0.06),
      hexMix(g0, g1, 0.48),
      hexMix(g1, '#fde68a', 0.12),
    ];
    roadStyle = 'sand';
    roadEdge = '#4d361d';
    roadCore = '#8a6539';
    roadTrack = '#694a28';
    poolKind = p === 'camp' ? 'water' : 'none';
    poolDeep = '#134252';
    poolMid = '#1f6475';
    poolRim = '#4f4a28';
    poolGlint = '#99f6e4';
    poolThresh = 0.27;
    foliageDark = '#3e2d16';
    foliageMain = '#6f6b2e';
    foliageBright = '#a3a142';
    flowerCols = ['#d97706', '#fde68a'];
  } else if (p === 'aakman') {
    surfaceKind = 'aakman';
    ramp = [
      '#1c1524',
      '#2c2236',
      '#3c2e47',
      '#4f3e59',
      '#64516e',
    ];
    roadStyle = 'rune';
    roadEdge = '#17101f';
    roadCore = '#4b3b5c';
    roadTrack = '#2d9d8f';
    poolKind = 'mana';
    poolDeep = '#0f4f4c';
    poolMid = '#1d8a81';
    poolRim = '#140e1c';
    poolGlint = '#99f6e4';
    poolThresh = 0.285;
    foliageDark = '#1a1322';
    foliageMain = '#2c7a72';
    foliageBright = '#5fd6c4';
    flowerCols = ['#5fd6c4', '#99f6e4'];
  }

  const prof: GroundProfile = {
    ramp,
    roadEdge,
    roadCore,
    roadTrack,
    roadStyle,
    poolKind,
    poolDeep,
    poolMid,
    poolRim,
    poolGlint,
    poolThresh,
    foliageDark,
    foliageMain,
    foliageBright,
    flowerCols,
    surfaceKind,
  };
  terrainProfileCache.set(key, prof);
  return prof;
}

function roadMetrics(wx: number, wy: number, seed: number): { dist: number; halfW: number; rut: number } {
  const ph1 = ((seed & 1023) / 1023) * Math.PI * 2;
  const ph2 = (((seed >>> 10) & 1023) / 1023) * Math.PI * 2;
  const warp = (fbm2(wx * 0.0085, wy * 0.0085, seed + 17, 2) - 0.5) * 28;

  // Primary East-West winding trade road
  const roadY =
    Math.sin(wx * 0.0022 + ph1) * 185 +
    Math.cos(wx * 0.0056 + ph2) * 70 +
    54;
  const dy1 = Math.abs(wy - roadY + warp * 0.65);

  // Secondary North-South meandering footpath
  const roadX =
    Math.sin(wy * 0.0026 + ph2) * 170 +
    Math.cos(wy * 0.0064 + ph1) * 60 -
    95;
  const dx2 = Math.abs(wx - roadX - warp * 0.65);

  const isMain = dy1 <= dx2 * 1.15;
  const dist = isMain ? dy1 : dx2;
  const halfW = isMain ? 24 : 17;
  const rutTarget = isMain ? 9.5 : 6.5;
  const rut = Math.abs(dist - rutTarget) < 2.2 ? 1 : 0;
  return { dist, halfW, rut };
}

function buildTerrainChunk(
  cx: number,
  cy: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): TerrainChunk {
  const [cv, c] = mkCvs(CHUNK_TW, CHUNK_TH);
  const img = c.createImageData(CHUNK_TW, CHUNK_TH);
  const data = img.data;
  const prof = getGroundProfile(spotId, terrId, pal);

  const rampRgb = prof.ramp.map(hexRgb);
  const roadEdgeRgb = hexRgb(prof.roadEdge);
  const roadCoreRgb = hexRgb(prof.roadCore);
  const roadTrackRgb = hexRgb(prof.roadTrack);
  const poolDeepRgb = hexRgb(prof.poolDeep);
  const poolMidRgb = hexRgb(prof.poolMid);
  const poolRimRgb = hexRgb(prof.poolRim);
  const folDarkRgb = hexRgb(prof.foliageDark);
  const folMainRgb = hexRgb(prof.foliageMain);
  const folBrightRgb = hexRgb(prof.foliageBright);
  const flowerRgbs = prof.flowerCols.map(hexRgb);

  const glints: TerrainGlint[] = [];
  const foliageSpots: Array<{ tx: number; ty: number; kind: number; seed: number }> = [];

  const setPx = (tx: number, ty: number, rgb: [number, number, number]): void => {
    if (tx < 0 || ty < 0 || tx >= CHUNK_TW || ty >= CHUNK_TH) return;
    const idx = (ty * CHUNK_TW + tx) * 4;
    data[idx] = rgb[0];
    data[idx + 1] = rgb[1];
    data[idx + 2] = rgb[2];
    data[idx + 3] = 255;
  };

  for (let ty = 0; ty < CHUNK_TH; ty++) {
    const wy = cy * CHUNK_WY + (ty + 0.5) * (CHUNK_WY / CHUNK_TH);
    const gy = cy * CHUNK_TH + ty;
    for (let tx = 0; tx < CHUNK_TW; tx++) {
      const wx = cx * CHUNK_WX + (tx + 0.5) * TEX_SIZE;
      const gx = cx * CHUNK_TW + tx;
      const dit = dither(gx, gy);

      // Continuous world-space fields
      const elev = fbm2(wx * 0.0046, wy * 0.0046, seed + 101, 3);
      const moist = fbm2(wx * 0.0092 + 37.1, wy * 0.0092 - 19.4, seed + 211, 2);
      const detail = valueNoise2(wx * 0.044, wy * 0.044, seed + 307);
      const road = roadMetrics(wx, wy, seed);

      // Keep roads dry by pushing elevation basin upward near road
      const roadGuard = road.dist < road.halfW + 16 ? (1 - road.dist / (road.halfW + 16)) * 0.35 : 0;
      const basin = elev + roadGuard;

      let rgb: [number, number, number];
      let allowFoliage = true;

      // 1. Organic Shallow Pools / Marshes / Lava Fissures / Mana Basins
      if (prof.poolKind !== 'none' && basin < prof.poolThresh) {
        allowFoliage = false;
        const depth = (prof.poolThresh - basin) / Math.max(0.05, prof.poolThresh);
        const ripple = Math.sin(wx * 0.09 + wy * 0.07 + moist * 6);
        if (depth < 0.085) {
          rgb = dit < 0.65 ? poolRimRgb : rampRgb[0];
        } else if (depth < 0.24) {
          const blend = (depth - 0.085) / 0.155;
          rgb = blend + (ripple > 0.72 ? 0.15 : 0) > dit ? poolMidRgb : poolRimRgb;
        } else {
          const blend = Math.min(1, (depth - 0.24) / 0.28);
          rgb = blend > dit ? poolDeepRgb : poolMidRgb;
          if (glints.length < 12 && hash2d(gx, gy, seed + 613) > 0.986) {
            glints.push({
              tx,
              ty,
              col: prof.poolGlint,
              phase: hash2d(gx + 5, gy - 3, seed + 701) * Math.PI * 2,
            });
          }
        }
        setPx(tx, ty, rgb);
        continue;
      }

      // 2. Winding Biome Trails & Roads
      const roadFrac = Math.max(0, 1 - Math.max(0, road.dist - road.halfW * 0.65) / (road.halfW * 0.65));
      if (roadFrac > 0.05 && roadFrac > dit * 0.92) {
        allowFoliage = false;
        if (prof.roadStyle === 'cobble' || prof.roadStyle === 'rune') {
          const row = Math.floor(wy / 16);
          const col = Math.floor((wx + (row & 1) * 9) / 18);
          const localY = ((wy % 16) + 16) % 16;
          const localX = (((wx + (row & 1) * 9) % 18) + 18) % 18;
          const isMortar = localX < 2.6 || localY < 2.4;
          if (isMortar) {
            rgb = roadEdgeRgb;
            if (prof.roadStyle === 'rune' && detail > 0.64 && ((row + col) % 3 === 0)) {
              rgb = roadTrackRgb;
            }
          } else {
            const stoneTone = hash2d(col, row, seed + 449);
            rgb = stoneTone > dit * 0.85 ? roadCoreRgb : roadTrackRgb;
          }
        } else {
          if (roadFrac < 0.34) {
            rgb = roadEdgeRgb;
          } else if (road.rut && detail > 0.35) {
            rgb = roadTrackRgb;
          } else {
            rgb = detail > dit * 0.88 ? roadCoreRgb : roadTrackRgb;
          }
          if (hash2d(gx, gy, seed + 521) > 0.968) {
            rgb = rampRgb[0];
          }
        }
        setPx(tx, ty, rgb);
        continue;
      }

      // 3. Seamless 5-Tone Bayer-Dithered Biome Ground Patches
      let tone = elev * 0.54 + moist * 0.34 + detail * 0.12;

      if (prof.surfaceKind === 'dune') {
        const wave = Math.sin(wx * 0.038 + wy * 0.022 + elev * 7.5);
        tone += wave * 0.12;
      } else if (prof.surfaceKind === 'ruin') {
        if (moist < 0.47) {
          const rx = Math.floor(wx / 22);
          const ry = Math.floor(wy / 20);
          const lx = ((wx % 22) + 22) % 22;
          const ly = ((wy % 20) + 20) % 20;
          if ((lx < 2.2 || ly < 2.1) && hash2d(rx, ry, seed + 809) > 0.25) {
            tone = 0.04;
          } else {
            tone = Math.min(0.88, tone + 0.16);
          }
        }
      } else if (prof.surfaceKind === 'aakman') {
        const ax = ((wx % 28) + 28) % 28;
        const ay = ((wy % 28) + 28) % 28;
        if (ax < 2.2 || ay < 2.2) {
          if (moist > 0.58 && detail > 0.52) {
            setPx(tx, ty, folBrightRgb);
            if (glints.length < 10 && hash2d(gx, gy, seed + 881) > 0.94) {
              glints.push({ tx, ty, col: prof.poolGlint, phase: (gx + gy) * 0.4 });
            }
            continue;
          }
          tone = 0.05;
        }
      } else if (prof.surfaceKind === 'mesa' || prof.surfaceKind === 'mine') {
        const strata = Math.sin(wy * 0.032 + elev * 8);
        tone += strata * 0.08;
        if (detail < 0.14 && moist < 0.44) tone = 0.04;
      }

      const clamped = Math.max(0, Math.min(0.999, tone));
      const scaled = clamped * 4;
      const idx0 = Math.min(3, Math.floor(scaled));
      const frac = scaled - idx0;
      rgb = rampRgb[frac > dit ? idx0 + 1 : idx0];
      setPx(tx, ty, rgb);

      // Record clustered ground foliage / micro-detail candidates
      if (allowFoliage) {
        const cluster = fbm2(wx * 0.025 - 11.2, wy * 0.025 + 7.4, seed + 409, 2);
        const h = hash2d(gx, gy, seed + 503);
        const density =
          prof.surfaceKind === 'turf' || prof.surfaceKind === 'swamp' || prof.surfaceKind === 'pine'
            ? 0.87
            : prof.surfaceKind === 'dune' || prof.surfaceKind === 'aakman'
              ? 0.945
              : 0.91;
        if (cluster > 0.52 && h > density) {
          foliageSpots.push({ tx, ty, kind: Math.floor(h * 1000), seed: Math.floor(cluster * 100) });
        }
      }
    }
  }

  // 4. Clustered Ground Foliage & Surface Accents Pass
  for (let i = 0; i < foliageSpots.length; i++) {
    const f = foliageSpots[i];
    if (prof.surfaceKind === 'turf' || prof.surfaceKind === 'swamp' || prof.surfaceKind === 'pine') {
      // Multi-texel grass / reed tuft
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx, f.ty - 1, folMainRgb);
      if (f.kind % 3 !== 0) {
        setPx(f.tx + 1, f.ty, folDarkRgb);
        setPx(f.tx + 1, f.ty - 1, f.kind % 5 === 0 ? folBrightRgb : folMainRgb);
      }
      if (f.kind % 11 === 0 && flowerRgbs.length > 0) {
        setPx(f.tx, f.ty - 2, flowerRgbs[f.seed % flowerRgbs.length]);
      }
    } else if (prof.surfaceKind === 'dune') {
      // Sparse desert scrub & pebbles
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx, f.ty - 1, f.kind % 4 === 0 ? folBrightRgb : folMainRgb);
      if (f.kind % 2 === 0) setPx(f.tx + 1, f.ty, folMainRgb);
    } else if (prof.surfaceKind === 'mesa' || prof.surfaceKind === 'mine' || prof.surfaceKind === 'crag') {
      // Pebbles, rubble chips & scorched embers
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx + 1, f.ty, folMainRgb);
      if (prof.surfaceKind === 'mine' && f.kind % 9 === 0) {
        setPx(f.tx, f.ty - 1, flowerRgbs[0]);
      } else if (f.kind % 6 === 0) {
        setPx(f.tx, f.ty - 1, folBrightRgb);
      }
    } else if (prof.surfaceKind === 'ruin') {
      // Moss & weathered masonry chips
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx, f.ty - 1, folMainRgb);
      if (f.kind % 8 === 0 && flowerRgbs.length > 0) {
        setPx(f.tx + 1, f.ty - 1, flowerRgbs[f.seed % flowerRgbs.length]);
      }
    } else if (prof.surfaceKind === 'lake') {
      // Shore reeds & frost crystals
      setPx(f.tx, f.ty, folMainRgb);
      setPx(f.tx, f.ty - 1, folBrightRgb);
    } else if (prof.surfaceKind === 'aakman') {
      // Glowing rune node speck
      setPx(f.tx, f.ty, folMainRgb);
      if (f.kind % 3 === 0) setPx(f.tx + 1, f.ty, folBrightRgb);
    }
  }

  c.putImageData(img, 0, 0);
  return { cv, glints };
}

function getTerrainChunk(
  cx: number,
  cy: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): TerrainChunk {
  const key = `${spotId}_${seed}_${cx}_${cy}`;
  const hit = terrainChunkCache.get(key);
  if (hit) {
    // Refresh LRU order
    terrainChunkCache.delete(key);
    terrainChunkCache.set(key, hit);
    return hit;
  }

  const chunk = buildTerrainChunk(cx, cy, spotId, terrId, pal, seed);
  terrainChunkCache.set(key, chunk);
  if (terrainChunkCache.size > MAX_TERRAIN_CHUNKS) {
    const oldest = terrainChunkCache.keys().next().value;
    if (oldest !== undefined) terrainChunkCache.delete(oldest);
  }
  return chunk;
}

export function drawOrganicTerrain(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  camX: number,
  camY: number,
  time: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): void {
  const prof = getGroundProfile(spotId, terrId, pal);
  c.fillStyle = prof.ramp[1];
  c.fillRect(0, horizonY, w, h - horizonY);

  const baseX = Math.round(w * 0.5 - camX);
  const baseY = Math.round(h * 0.56 - camY * TERRAIN_TILT);

  const startCx = Math.floor(-baseX / CHUNK_PX_W) - 1;
  const endCx = Math.ceil((w - baseX) / CHUNK_PX_W);
  const startCy = Math.floor((horizonY - baseY) / CHUNK_PX_H) - 1;
  const endCy = Math.ceil((h - baseY) / CHUNK_PX_H);

  c.save();
  c.beginPath();
  c.rect(0, horizonY, w, h - horizonY);
  c.clip();
  c.imageSmoothingEnabled = false;

  for (let cy = startCy; cy <= endCy; cy++) {
    const sy = baseY + cy * CHUNK_PX_H;
    for (let cx = startCx; cx <= endCx; cx++) {
      const sx = baseX + cx * CHUNK_PX_W;
      const chunk = getTerrainChunk(cx, cy, spotId, terrId, pal, seed);
      c.drawImage(chunk.cv, sx, sy, CHUNK_PX_W, CHUNK_PX_H);

      // Subtle animated shimmer glints over shallow water, magma & mana basins
      if (chunk.glints.length > 0) {
        for (let i = 0; i < chunk.glints.length; i++) {
          const g = chunk.glints[i];
          const pulse = Math.sin(time * 2.6 + g.phase);
          if (pulse > 0.35) {
            c.globalAlpha = 0.3 + pulse * 0.45;
            c.fillStyle = g.col;
            c.fillRect(sx + g.tx * TEX_SIZE, sy + g.ty * TEX_SIZE, TEX_SIZE, TEX_SIZE);
          }
        }
        c.globalAlpha = 1;
      }
    }
  }

  c.restore();
}

// ---------------------------------------------------------------------------
// 3. 45 Custom Pixel Props (3 Variants x 15 Grind Spots)
// ---------------------------------------------------------------------------
function outlineSprite(cv: HTMLCanvasElement, c: CanvasRenderingContext2D, ol = '#0e0b16'): void {
  const W = cv.width;
  const H = cv.height;
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  const solid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 20;

  c.fillStyle = ol;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        c.fillRect(x, y, 1, 1);
      }
    }
  }
}

function buildPropSprite(propType: string, kind: number, theme: SpotTheme): PropEntry {
  const key = `prop_${propType}_${kind}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  const W = 32;
  const H = 36;
  const [cv, c] = mkCvs(W, H);
  const k = kind % 3;

  const trunk = '#4a3121';
  const trunkH = '#6b4730';
  const stoneD = '#334155';
  const stoneM = '#475569';
  const stoneH = '#94a3b8';

  if (propType === 'meadow') {
    if (k === 0) {
      // Coastal oak
      px(c, trunk, 14, 19, 4, 13);
      px(c, trunkH, 15, 20, 1, 10);
      px(c, '#1e4d2b', 6, 9, 20, 12);
      px(c, '#2e7d32', 8, 6, 16, 12);
      px(c, '#65a30d', 10, 7, 9, 6);
      px(c, '#a3e635', 11, 8, 4, 2);
    } else if (k === 1) {
      // Wildflower stone boulder
      px(c, stoneD, 8, 22, 16, 10);
      px(c, stoneM, 9, 19, 13, 10);
      px(c, stoneH, 11, 20, 6, 3);
      px(c, '#4d7c0f', 7, 29, 18, 3);
      px(c, '#fde047', 10, 29, 2, 2);
      px(c, '#fb7185', 20, 30, 2, 2);
    } else {
      // Wooden supply crate & wheat bundle
      px(c, '#78350f', 9, 21, 10, 11);
      px(c, '#b45309', 10, 22, 8, 9);
      px(c, '#451a03', 10, 26, 8, 1);
      px(c, '#eab308', 18, 23, 6, 9);
      px(c, '#fde047', 19, 24, 3, 6);
    }
  } else if (propType === 'crag') {
    if (k === 0) {
      // Jagged crag rock
      px(c, '#3f3f46', 8, 16, 16, 16);
      px(c, '#52525b', 10, 11, 11, 16);
      px(c, '#71717a', 12, 12, 5, 7);
      px(c, '#a1a1aa', 13, 12, 2, 3);
    } else if (k === 1) {
      // Windblown mountain scrub
      px(c, trunk, 14, 21, 3, 11);
      px(c, '#3f6212', 8, 15, 15, 8);
      px(c, '#65a30d', 10, 14, 9, 5);
    } else {
      // Stone cairn / totem
      px(c, '#52525b', 10, 25, 12, 7);
      px(c, '#71717a', 12, 19, 8, 6);
      px(c, '#a1a1aa', 14, 14, 4, 5);
      px(c, '#f97316', 15, 16, 2, 2);
    }
  } else if (propType === 'castle') {
    if (k === 0) {
      // Shattered castle column
      px(c, stoneD, 10, 12, 12, 20);
      px(c, stoneM, 11, 13, 8, 18);
      px(c, stoneH, 12, 13, 3, 16);
      px(c, stoneD, 8, 29, 16, 3);
    } else if (k === 1) {
      // Tattered Cron banner
      px(c, '#78350f', 15, 6, 2, 26);
      px(c, '#991b1b', 17, 8, 8, 14);
      px(c, '#dc2626', 18, 9, 5, 10);
      px(c, '#fbbf24', 19, 12, 3, 4);
    } else {
      // Lit iron brazier
      px(c, '#1e293b', 11, 20, 10, 12);
      px(c, '#475569', 10, 18, 12, 3);
      px(c, '#ea580c', 12, 12, 8, 6);
      px(c, '#fde047', 14, 13, 4, 4);
    }
  } else if (propType === 'swamp') {
    if (k === 0) {
      // Weeping marsh willow
      px(c, '#36261b', 14, 18, 4, 14);
      px(c, '#14532d', 6, 8, 20, 12);
      px(c, '#166534', 9, 6, 14, 9);
      px(c, '#22c55e', 7, 16, 2, 9);
      px(c, '#22c55e', 23, 16, 2, 8);
    } else if (k === 1) {
      // Glowing marsh reeds
      px(c, '#15803d', 11, 17, 2, 15);
      px(c, '#15803d', 16, 14, 2, 18);
      px(c, '#166534', 20, 18, 2, 14);
      px(c, '#78350f', 16, 12, 2, 4);
      px(c, '#6ee7b7', 11, 15, 2, 2);
    } else {
      // Sunken mossy idol
      px(c, '#1e3a2f', 10, 14, 12, 18);
      px(c, '#2d5a47', 11, 15, 9, 15);
      px(c, '#6ee7b7', 13, 19, 2, 2);
      px(c, '#6ee7b7', 17, 19, 2, 2);
    }
  } else if (propType === 'abbey') {
    if (k === 0) {
      // Broken gothic arch
      px(c, '#292524', 8, 10, 4, 22);
      px(c, '#292524', 20, 10, 4, 22);
      px(c, '#44403c', 9, 8, 14, 4);
      px(c, '#78716c', 10, 9, 8, 2);
    } else if (k === 1) {
      // Crimson cultist candle altar
      px(c, '#292524', 10, 21, 12, 11);
      px(c, '#57534e', 11, 19, 10, 3);
      px(c, '#f8fafc', 13, 14, 2, 5);
      px(c, '#f8fafc', 17, 15, 2, 4);
      px(c, '#f43f5e', 13, 11, 2, 3);
      px(c, '#fb7185', 17, 12, 2, 3);
    } else {
      // Iron monastery lantern post
      px(c, '#1c1917', 15, 9, 2, 23);
      px(c, '#44403c', 12, 9, 6, 2);
      px(c, '#be123c', 11, 11, 4, 5);
      px(c, '#fda4af', 12, 12, 2, 3);
    }
  } else if (propType === 'palisade') {
    if (k === 0) {
      // Spiked wooden barricade
      for (let i = 0; i < 4; i++) {
        px(c, '#573b26', 8 + i * 4, 15 + (i % 2) * 2, 3, 17);
        px(c, '#7c5335', 9 + i * 4, 16 + (i % 2) * 2, 1, 14);
      }
      px(c, '#3f2a1b', 7, 23, 18, 3);
    } else if (k === 1) {
      // Bandit barrel stack
      px(c, '#78350f', 9, 22, 7, 10);
      px(c, '#92400e', 17, 22, 7, 10);
      px(c, '#b45309', 13, 14, 7, 9);
      px(c, '#475569', 9, 25, 7, 1);
      px(c, '#475569', 13, 17, 7, 1);
    } else {
      // Watch stake & skull
      px(c, '#573b26', 15, 12, 2, 20);
      px(c, '#e2e8f0', 13, 8, 6, 5);
      px(c, '#0f172a', 14, 10, 1, 1);
      px(c, '#0f172a', 17, 10, 1, 1);
    }
  } else if (propType === 'pine') {
    if (k === 0) {
      // Layered Nordic pine
      px(c, trunk, 14, 24, 4, 8);
      for (let tier = 0; tier < 3; tier++) {
        const y0 = 6 + tier * 6;
        const w0 = 8 + tier * 4;
        px(c, '#134e4a', 16 - w0 / 2, y0, w0, 7);
        px(c, '#0f766e', 16 - w0 / 2 + 2, y0, w0 - 5, 4);
      }
    } else if (k === 1) {
      // Mossy rune boulder
      px(c, stoneD, 8, 19, 16, 13);
      px(c, stoneM, 9, 18, 13, 11);
      px(c, '#15803d', 9, 18, 10, 4);
      px(c, '#7dd3fc', 14, 23, 3, 4);
    } else {
      // Mansha shield rack
      px(c, trunk, 11, 18, 2, 14);
      px(c, trunk, 19, 18, 2, 14);
      px(c, '#78350f', 10, 14, 12, 10);
      px(c, '#b45309', 12, 16, 8, 6);
      px(c, '#93c5fd', 15, 18, 2, 2);
    }
  } else if (propType === 'lake') {
    if (k === 0) {
      // Wooden dock pilings & rope
      px(c, '#5c3d28', 9, 16, 4, 16);
      px(c, '#5c3d28', 19, 18, 4, 14);
      px(c, '#a16207', 12, 21, 8, 2);
      px(c, '#854d0e', 10, 16, 2, 14);
    } else if (k === 1) {
      // Glowing reed & lantern
      px(c, '#0f766e', 11, 15, 2, 17);
      px(c, '#0d9488', 15, 13, 2, 19);
      px(c, '#38bdf8', 18, 19, 4, 5);
      px(c, '#e0f2fe', 19, 20, 2, 3);
    } else {
      // Tidepool rock with starfish/lily
      px(c, '#1e3a8a', 7, 23, 18, 8);
      px(c, '#38bdf8', 9, 25, 12, 4);
      px(c, '#4ade80', 12, 24, 5, 3);
      px(c, '#f472b6', 14, 24, 2, 2);
    }
  } else if (propType === 'grave') {
    if (k === 0) {
      // Gnarled dead witch tree
      px(c, '#2e253b', 14, 15, 4, 17);
      px(c, '#2e253b', 9, 12, 6, 3);
      px(c, '#2e253b', 17, 10, 6, 3);
      px(c, '#4c3d63', 15, 16, 1, 14);
    } else if (k === 1) {
      // Crooked tombstone
      px(c, '#3f3b52', 11, 16, 10, 16);
      px(c, '#5b5675', 12, 14, 8, 15);
      px(c, '#c4b5fd', 15, 18, 2, 6);
      px(c, '#c4b5fd', 13, 20, 6, 2);
    } else {
      // Floating violet soul lantern
      px(c, '#1e1b2e', 14, 18, 4, 14);
      px(c, '#7c3aed', 12, 10, 8, 7);
      px(c, '#e9d5ff', 14, 12, 4, 3);
    }
  } else if (propType === 'mesa') {
    if (k === 0) {
      // Red sandstone spire
      px(c, '#7c2d12', 10, 12, 12, 20);
      px(c, '#9a3412', 12, 7, 8, 20);
      px(c, '#c2410c', 13, 8, 4, 10);
    } else if (k === 1) {
      // Obsidian boulder with magma fissure
      px(c, '#1c1917', 8, 19, 16, 13);
      px(c, '#292524', 10, 17, 11, 12);
      px(c, '#f97316', 13, 21, 5, 2);
      px(c, '#fde047', 14, 21, 2, 1);
    } else {
      // Scorched dry shrub
      px(c, '#451a03', 15, 23, 2, 9);
      px(c, '#78350f', 10, 18, 12, 6);
      px(c, '#92400e', 12, 17, 6, 3);
    }
  } else if (propType === 'garrison') {
    if (k === 0) {
      // Sausan iron cannon
      px(c, '#78350f', 9, 25, 14, 6);
      px(c, '#1e293b', 10, 19, 13, 6);
      px(c, '#475569', 12, 20, 8, 2);
      px(c, '#0f172a', 8, 26, 4, 6);
    } else if (k === 1) {
      // Armored canvas war tent
      px(c, '#7f1d1d', 6, 15, 20, 17);
      px(c, '#991b1b', 9, 11, 14, 17);
      px(c, '#1c1917', 14, 21, 4, 11);
      px(c, '#fbbf24', 15, 9, 2, 3);
    } else {
      // Iron war standard
      px(c, '#334155', 15, 7, 2, 25);
      px(c, '#991b1b', 17, 8, 9, 11);
      px(c, '#fdba74', 19, 11, 4, 4);
    }
  } else if (propType === 'mine') {
    if (k === 0) {
      // Timber mine frame
      px(c, '#451a03', 8, 12, 3, 20);
      px(c, '#451a03', 21, 12, 3, 20);
      px(c, '#78350f', 7, 10, 18, 4);
      px(c, '#fb923c', 15, 14, 2, 3);
    } else if (k === 1) {
      // Ore cart with glowing amber ore
      px(c, '#334155', 8, 20, 16, 9);
      px(c, '#1e293b', 10, 29, 3, 3);
      px(c, '#1e293b', 19, 29, 3, 3);
      px(c, '#ea580c', 10, 16, 12, 4);
      px(c, '#fde047', 13, 15, 5, 3);
    } else {
      // Smoldering slag mound
      px(c, '#292524', 7, 21, 18, 11);
      px(c, '#44403c', 10, 18, 12, 10);
      px(c, '#f97316', 13, 20, 5, 3);
      px(c, '#fde047', 15, 20, 2, 2);
    }
  } else if (propType === 'camp') {
    if (k === 0) {
      // Oasis date palm
      px(c, '#78350f', 14, 14, 4, 18);
      px(c, '#92400e', 15, 15, 2, 14);
      px(c, '#15803d', 6, 9, 20, 6);
      px(c, '#4ade80', 9, 7, 14, 4);
    } else if (k === 1) {
      // Desert campfire
      px(c, '#78350f', 10, 27, 12, 4);
      px(c, '#ea580c', 12, 19, 8, 8);
      px(c, '#fde047', 14, 21, 4, 5);
    } else {
      // Spice amphorae & rug
      px(c, '#9f1239', 8, 27, 16, 5);
      px(c, '#b45309', 10, 19, 5, 9);
      px(c, '#d97706', 17, 21, 5, 7);
    }
  } else if (propType === 'dune') {
    if (k === 0) {
      // Desert thorn cactus
      px(c, '#3f6212', 14, 10, 4, 22);
      px(c, '#65a30d', 15, 11, 2, 18);
      px(c, '#3f6212', 9, 15, 5, 3);
      px(c, '#3f6212', 9, 11, 3, 6);
      px(c, '#3f6212', 18, 17, 5, 3);
      px(c, '#3f6212', 20, 13, 3, 6);
    } else if (k === 1) {
      // Wind-carved sandstone rib
      px(c, '#9a6b3b', 9, 15, 14, 17);
      px(c, '#c28e54', 11, 11, 10, 17);
      px(c, '#fde68a', 12, 12, 5, 4);
    } else {
      // Half-buried desert column
      px(c, '#785a3a', 11, 16, 10, 16);
      px(c, '#a67b46', 12, 17, 7, 13);
      px(c, '#4b3b52', 13, 21, 5, 3);
    }
  } else {
    // aakman
    if (k === 0) {
      // Floating Aakman crystal obelisk
      px(c, '#3b2d54', 11, 25, 10, 7);
      px(c, '#1e1b4b', 12, 7, 8, 15);
      px(c, '#2dd4bf', 14, 9, 4, 11);
      px(c, '#e0f2fe', 15, 11, 2, 5);
    } else if (k === 1) {
      // Carved ancient rune pillar
      px(c, '#33294a', 10, 10, 12, 22);
      px(c, '#4b3b6b', 11, 11, 9, 19);
      px(c, '#5fd6c4', 14, 14, 4, 2);
      px(c, '#5fd6c4', 15, 16, 2, 8);
    } else {
      // Ancient power conduit orb
      px(c, '#33294a', 11, 20, 10, 12);
      px(c, '#0d9488', 11, 10, 10, 9);
      px(c, '#5fd6c4', 13, 12, 6, 5);
      px(c, '#ffffff', 15, 13, 2, 2);
    }
  }

  // Fallback tint reference so `theme` param is always meaningful if customized
  if (!propType && theme.far) px(c, theme.far, 14, 28, 4, 4);

  outlineSprite(cv, c);

  const entry: PropEntry = { cv, ax: Math.round(W * 0.5), fy: H - 2 };
  propCache.set(key, entry);
  return entry;
}

export function drawBiomeProp(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  spotId: string,
  terrId: string,
  kind: number,
): void {
  const theme = themeOf(spotId, terrId);
  const entry = buildPropSprite(theme.prop, kind, theme);
  const scale = 2;

  c.save();
  c.imageSmoothingEnabled = false;
  c.fillStyle = 'rgba(0,0,0,0.34)';
  c.beginPath();
  c.ellipse(Math.round(sx), Math.round(sy + 2), 14, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.drawImage(
    entry.cv,
    Math.round(sx - entry.ax * scale),
    Math.round(sy - entry.fy * scale),
    entry.cv.width * scale,
    entry.cv.height * scale,
  );
  c.restore();
}

// ---------------------------------------------------------------------------
// 4. Subtle Atmospheric Biome Weather Particles
// ---------------------------------------------------------------------------
function makeWeatherParticle(
  prop: string,
  w: number,
  h: number,
  horizonY: number,
  randomY: boolean,
): WeatherParticle {
  const px = Math.random() * w;
  const py = randomY ? horizonY + Math.random() * (h - horizonY) : h + 6;
  const phase = Math.random() * Math.PI * 2;

  if (prop === 'castle' || prop === 'abbey' || prop === 'mesa' || prop === 'mine') {
    return {
      x: px,
      y: randomY ? horizonY + Math.random() * (h - horizonY) : h - 4,
      vx: -8 + Math.random() * 18,
      vy: -(16 + Math.random() * 24),
      size: Math.random() < 0.35 ? 3 : 2,
      phase,
      alpha: 0.45,
      color: prop === 'abbey' ? '#fda4af' : '#fb923c',
    };
  }
  if (prop === 'lake' || prop === 'pine') {
    return {
      x: px,
      y: randomY ? Math.random() * h : horizonY,
      vx: -14 - Math.random() * 14,
      vy: 34 + Math.random() * 28,
      size: 2,
      phase,
      alpha: 0.3,
      color: prop === 'lake' ? '#bae6fd' : '#e2e8f0',
    };
  }
  if (prop === 'crag' || prop === 'palisade' || prop === 'garrison' || prop === 'dune') {
    return {
      x: randomY ? px : -8,
      y: horizonY + Math.random() * (h - horizonY),
      vx: 55 + Math.random() * 45,
      vy: 4 + Math.random() * 8,
      size: 2,
      phase,
      alpha: 0.28,
      color: prop === 'dune' ? '#fde68a' : '#d6d3d1',
    };
  }
  if (prop === 'grave' || prop === 'aakman') {
    return {
      x: px,
      y: py,
      vx: -6 + Math.random() * 12,
      vy: -(10 + Math.random() * 14),
      size: Math.random() < 0.3 ? 3 : 2,
      phase,
      alpha: 0.46,
      color: prop === 'aakman' ? '#5fd6c4' : '#c4b5fd',
    };
  }
  // Fireflies: meadow, swamp, camp
  return {
    x: px,
    y: horizonY + 12 + Math.random() * Math.max(40, h - horizonY - 20),
    vx: -10 + Math.random() * 20,
    vy: -6 + Math.random() * 12,
    size: 2,
    phase,
    alpha: 0.52,
    color: prop === 'swamp' ? '#6ee7b7' : '#fde047',
  };
}

export function resetBiomeWeather(): void {
  weatherPool.length = 0;
  weatherSpot = '';
}

export function stepBiomeWeather(
  dt: number,
  w: number,
  h: number,
  spotId: string,
  terrId: string,
): void {
  const theme = themeOf(spotId, terrId);
  const targetCount = theme.prop === 'dune' || theme.prop === 'lake' ? 28 : 22;
  const horizonY = getHorizonY(h);

  if (weatherSpot !== spotId) {
    weatherSpot = spotId;
    weatherPool.length = 0;
  }
  while (weatherPool.length < targetCount) {
    weatherPool.push(makeWeatherParticle(theme.prop, w, h, horizonY, true));
  }

  for (let i = 0; i < weatherPool.length; i++) {
    const p = weatherPool[i];
    p.phase += dt * 2.4;
    const sway = theme.prop === 'meadow' || theme.prop === 'swamp' || theme.prop === 'camp'
      ? Math.sin(p.phase) * 14
      : Math.sin(p.phase) * 5;
    p.x += (p.vx + sway) * dt;
    p.y += p.vy * dt;

    if (p.x < -12 || p.x > w + 12 || p.y < horizonY - 4 || p.y > h + 12) {
      weatherPool[i] = makeWeatherParticle(theme.prop, w, h, horizonY, false);
    }
  }
}

export function drawBiomeWeather(c: CanvasRenderingContext2D, time: number): void {
  if (!weatherPool.length) return;
  c.save();
  for (const p of weatherPool) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 3.1 + p.phase);
    c.globalAlpha = p.alpha * pulse;
    c.fillStyle = p.color;
    c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  c.restore();
}

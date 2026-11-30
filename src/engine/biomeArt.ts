import { getPropSprite, type PropTier } from './biomeProps';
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

export interface WorldPropItem {
  wx: number;
  wy: number;
  tier: PropTier;
  variant: number;
  flipX: boolean;
  scale: number;
  propType: string;
  spotId: string;
  terrId: string;
}

export interface PropCellData {
  scatter: WorldPropItem[];
  tall: WorldPropItem[];
}

export interface TerrainSample {
  isRoad: boolean;
  isRoadShoulder: boolean;
  isPool: boolean;
  isShore: boolean;
  roadDist: number;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const stripCache = new Map<string, HTMLCanvasElement>();
const gradientCache = new Map<string, CanvasGradient>();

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

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

function getMistRibbonStrip(spotId: string, theme: SpotTheme, horizonH: number): HTMLCanvasElement {
  const key = `mistrib_${spotId}_${horizonH}`;
  const hit = stripCache.get(key);
  if (hit) return hit;

  const W = 256;
  const H = 18;
  const [cv, c] = mkCvs(W, H);
  const fogCol = typeof theme.fog === 'string' ? theme.fog : theme.sky[theme.sky.length - 1];

  for (let y = 0; y < H; y++) {
    const edgeFade = 1 - Math.abs((y / (H - 1)) * 2 - 1);
    for (let x = 0; x < W; x++) {
      const wave =
        0.5 +
        0.3 * Math.sin((x / W) * Math.PI * 4 + y * 0.4) +
        0.2 * Math.cos((x / W) * Math.PI * 8 - y * 0.25);
      if (wave * edgeFade > dither(x, y) * 1.15) {
        c.globalAlpha = 0.22 * edgeFade;
        px(c, fogCol, x, y, 1, 1);
      }
    }
  }
  c.globalAlpha = 1;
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
      : hexMix(theme.far, theme.gA, 0.48);
  const darkCol = hexMix(baseCol, '#070810', 0.28);
  const rimCol =
    layer === 'far'
      ? hexMix(theme.far, theme.sky[theme.sky.length - 1], 0.34)
      : hexMix(baseCol, theme.cel[0], 0.26);

  const ridgeY = (x: number): number => {
    const u = (x / W) * Math.PI * 2;
    if (layer === 'far') {
      if (prop === 'meadow' || prop === 'lake') {
        // Gentle coastal bluffs / Kaia basin hills sloping down to water views
        const bluff = Math.sin(u * 2 + 0.5) * 0.35 + Math.cos(u * 4 + 1.2) * 0.2;
        return Math.round(horizonH * (0.64 - (bluff * 0.5 + 0.25) * 0.24));
      }
      if (prop === 'mesa' || prop === 'camp') {
        // Stepped flat-top sandstone mesas
        const raw = Math.sin(u * 3 + 0.8) * 0.45 + Math.cos(u * 6 + 2.1) * 0.25;
        const stepped = Math.round(raw * 4) / 4;
        return Math.round(horizonH * (0.54 - (stepped * 0.5 + 0.28) * 0.34));
      }
      if (prop === 'dune') {
        // Sweeping asymmetric Valencia sand dunes & canyon flanks
        const dWave = Math.sin(u * 2 + 0.3) * 0.5 + Math.sin(u * 4 + 1.5) * 0.22;
        return Math.round(horizonH * (0.6 - (dWave * 0.5 + 0.25) * 0.28));
      }
      if (prop === 'aakman') {
        // Subterranean carved chamber vaults & stepped monolith tops
        const chamber = Math.round((Math.sin(u * 4 + 0.4) * 0.5 + Math.cos(u * 8) * 0.2) * 3) / 3;
        return Math.round(horizonH * (0.52 - (chamber * 0.4 + 0.3) * 0.3));
      }
      const amp = prop === 'crag' || prop === 'pine' || prop === 'castle' ? 0.35 : 0.26;
      const wave =
        Math.sin(u * 2 + 0.7) * 0.42 +
        Math.sin(u * 5 + 1.9) * 0.28 +
        Math.cos(u * 9 + 0.4) * 0.16 +
        (prop === 'crag' || prop === 'castle' ? Math.abs(Math.sin(u * 7)) * 0.22 : 0);
      return Math.round(horizonH * (0.57 - (wave * 0.5 + 0.3) * amp));
    }
    const base = prop === 'dune' ? 0.78 : prop === 'lake' ? 0.84 : prop === 'meadow' ? 0.76 : 0.72;
    const wave = Math.sin(u * 3 + 2.1) * 0.1 + Math.cos(u * 7 + 1.1) * 0.06;
    return Math.round(horizonH * (base - wave));
  };

  for (let x = 0; x < W; x++) {
    const ry = Math.max(8, Math.min(horizonH - 2, ridgeY(x)));
    px(c, baseCol, x, ry, 1, horizonH - ry);
    px(c, rimCol, x, ry, 1, 1);
  }

  // Far-layer regional coastal sea / lake bands & distant citadel silhouettes
  if (layer === 'far') {
    if (prop === 'meadow' || prop === 'castle' || prop === 'lake' || prop === 'garrison') {
      const seaH = prop === 'lake' ? 7 : 5;
      const seaY = horizonH - seaH;
      const seaDeep =
        prop === 'lake'
          ? '#0f4c5c'
          : prop === 'castle'
            ? '#16243d'
            : prop === 'garrison'
              ? '#3b242c'
              : '#1b5886';
      const seaTop =
        prop === 'lake'
          ? '#2dd4bf'
          : prop === 'castle'
            ? '#475569'
            : prop === 'garrison'
              ? '#9a4d3f'
              : '#5294cc';
      px(c, seaDeep, 0, seaY, W, seaH);
      px(c, seaTop, 0, seaY, W, 1);
    }
    if (prop === 'pine') {
      // Distant Calpheon cathedral spires peeking through highland peaks
      for (let i = 0; i < 4; i++) {
        const sx = (i * 128 + 44) % W;
        const sy = ridgeY(sx);
        px(c, darkCol, sx - 5, sy - 10, 10, 12);
        px(c, darkCol, sx - 2, sy - 18, 4, 8);
        px(c, rimCol, sx, sy - 22, 1, 4);
      }
    } else if (prop === 'castle') {
      // Distant ruined Cron keep on the headland
      const kx = 160;
      const ky = ridgeY(kx);
      px(c, darkCol, kx - 14, ky - 16, 28, 18);
      px(c, darkCol, kx - 12, ky - 24, 9, 10);
      px(c, darkCol, kx + 4, ky - 21, 8, 7);
      px(c, '#fb923c', kx - 8, ky - 14, 2, 2);
    } else if (prop === 'aakman') {
      // Distant stepped subterranean Aakman monolith silhouettes
      for (let i = 0; i < 5; i++) {
        const ax = (i * 102 + 28) % W;
        const ay = ridgeY(ax);
        px(c, darkCol, ax - 6, ay - 16, 12, 18);
        px(c, '#2dd4bf', ax - 1, ay - 12, 2, 7);
      }
    }
  }

  if (layer === 'mid') {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const lx = Math.round(((i + 0.35 + hash1(i * 19 + prop.length) * 0.35) / count) * W) % W;
      const ly = ridgeY(lx);

      if (prop === 'meadow') {
        if (i % 3 === 0) {
          // Iconic Velia hillside windmill
          px(c, baseCol, lx - 5, ly - 18, 10, 20);
          px(c, rimCol, lx - 4, ly - 20, 8, 3);
          px(c, '#fef08a', lx - 1, ly - 10, 2, 3);
          const sailCol = hexMix(rimCol, '#fef3c7', 0.45);
          for (let s = -8; s <= 8; s++) {
            px(c, sailCol, lx + s, ly - 17 + s, 2, 1);
            px(c, sailCol, lx + s, ly - 17 - s, 2, 1);
          }
        } else if (i % 3 === 1) {
          // Velia coastal cottage with pitched timber roof
          px(c, baseCol, lx - 8, ly - 9, 16, 11);
          px(c, darkCol, lx - 10, ly - 13, 20, 5);
          px(c, rimCol, lx - 8, ly - 13, 16, 1);
          px(c, '#fde047', lx - 4, ly - 6, 2, 2);
          px(c, '#fde047', lx + 2, ly - 6, 2, 2);
        } else {
          // Broad Balenos oak silhouette
          px(c, baseCol, lx - 1, ly - 10, 2, 12);
          px(c, baseCol, lx - 8, ly - 16, 16, 8);
          px(c, rimCol, lx - 6, ly - 16, 10, 1);
        }
      } else if (prop === 'crag') {
        if (i % 3 === 0) {
          // Balenos stone watchtower beacon
          px(c, baseCol, lx - 5, ly - 19, 10, 21);
          px(c, darkCol, lx - 6, ly - 21, 12, 3);
          px(c, '#f97316', lx - 2, ly - 24, 4, 3);
          px(c, '#fde047', lx - 1, ly - 25, 2, 2);
        } else {
          // Stepped Wolf Hills granite peak
          const pw = 18 + (i % 3) * 6;
          const ph = 14 + (i % 2) * 7;
          px(c, baseCol, lx - pw / 2, ly - ph, pw, ph + 4);
          px(c, rimCol, lx - pw / 2 + 2, ly - ph, pw - 4, 2);
        }
      } else if (prop === 'castle' || prop === 'garrison') {
        const tw = 16 + (i % 3) * 6;
        const th = 14 + (i % 2) * 9;
        px(c, baseCol, lx - tw / 2, ly - th, tw, th + 6);
        px(c, rimCol, lx - tw / 2, ly - th, tw, 1);
        for (let b = -tw / 2; b < tw / 2; b += 4) {
          px(c, baseCol, lx + b, ly - th - 3, 2, 3);
        }
        if (prop === 'castle' && i % 3 === 1) {
          // Jagged ruined gap + glowing brazier
          px(c, '#ea580c', lx - 1, ly - th - 2, 2, 2);
        }
        if (i % 2 === 0) {
          px(c, '#991b1b', lx, ly - th - 9, 1, 6);
          px(c, '#dc2626', lx + 1, ly - th - 9, 4, 3);
        }
        if (prop === 'garrison' && i % 2 === 1) {
          // Sausan rampart cannon silhouette
          px(c, darkCol, lx - 4, ly - th - 3, 8, 3);
        }
      } else if (prop === 'abbey' || prop === 'grave') {
        const spH = 16 + (i % 3) * 6;
        px(c, baseCol, lx - 6, ly - 11, 12, 14);
        for (let r = 0; r < spH; r++) {
          const w = Math.max(1, Math.round((1 - r / spH) * 9));
          px(c, baseCol, lx - w / 2, ly - 11 - r, w, 1);
        }
        if (prop === 'abbey') {
          px(c, '#f43f5e', lx - 1, ly - 8, 2, 4);
          if (i % 2 === 0) px(c, '#fda4af', lx - 4, ly - 6, 1, 2);
        } else {
          // Hexe crooked witch tree next to chapel
          px(c, darkCol, lx + 9, ly - 13, 2, 13);
          px(c, darkCol, lx + 6, ly - 11, 4, 2);
          px(c, '#c4b5fd', lx, ly - 7, 2, 2);
        }
      } else if (prop === 'pine') {
        for (let t = 0; t < 3; t++) {
          const ox = lx + t * 8 - 8;
          const oy = ridgeY((ox + W) % W);
          const hTree = 14 + ((i + t) % 3) * 4;
          for (let r = 0; r < hTree; r++) {
            const w = Math.max(1, Math.round((r / hTree) * 11));
            px(c, t === 1 ? darkCol : baseCol, ox - w / 2, oy - hTree + r, w, 1);
          }
        }
      } else if (prop === 'lake') {
        if (i % 3 === 0) {
          // Lake Kaia Catfishman wooden stilt hut & lantern
          px(c, darkCol, lx - 7, ly - 11, 14, 7);
          px(c, baseCol, lx - 9, ly - 15, 18, 5);
          px(c, darkCol, lx - 5, ly - 4, 2, 7);
          px(c, darkCol, lx + 3, ly - 4, 2, 7);
          px(c, '#fef08a', lx, ly - 8, 2, 2);
        } else {
          // Kaia reed islet & rounded lakeside rock
          px(c, baseCol, lx - 8, ly - 5, 16, 7);
          px(c, rimCol, lx - 6, ly - 5, 11, 1);
          px(c, '#15803d', lx - 4, ly - 10, 1, 5);
          px(c, '#15803d', lx + 2, ly - 11, 1, 6);
          px(c, '#166534', lx + 5, ly - 9, 1, 4);
        }
      } else if (prop === 'mesa' || prop === 'mine') {
        const mw = 22 + (i % 3) * 8;
        const mh = 12 + (i % 2) * 8;
        px(c, baseCol, lx - mw / 2, ly - mh, mw, mh + 6);
        px(c, rimCol, lx - mw / 2, ly - mh, mw, 1);
        if (prop === 'mine') {
          if (i % 2 === 0) {
            // Timber mine headframe A-frame
            px(c, darkCol, lx - 6, ly - mh - 12, 2, 12);
            px(c, darkCol, lx + 4, ly - mh - 12, 2, 12);
            px(c, rimCol, lx - 7, ly - mh - 13, 14, 2);
            px(c, '#fb923c', lx - 1, ly - mh - 9, 2, 2);
          } else {
            // Smelting furnace smokestack
            px(c, darkCol, lx - 2, ly - mh - 11, 4, 11);
            px(c, '#f97316', lx - 1, ly - mh - 12, 2, 2);
          }
        }
      } else if (prop === 'aakman') {
        px(c, baseCol, lx - 4, ly - 24, 8, 26);
        px(c, '#2dd4bf', lx - 1, ly - 19, 2, 10);
        if (i % 2 === 0) {
          px(c, baseCol, lx + 9, ly - 27, 5, 10);
          px(c, '#5fd6c4', lx + 11, ly - 23, 2, 3);
        }
      } else if (prop === 'camp') {
        if (i % 2 === 0) {
          // Bashim desert nomad awning & canyon wall
          px(c, baseCol, lx - 9, ly - 10, 18, 12);
          px(c, '#b45309', lx - 10, ly - 13, 20, 4);
          px(c, '#fbbf24', lx - 8, ly - 13, 16, 1);
        } else {
          // Oasis palm silhouette
          px(c, darkCol, lx - 1, ly - 13, 2, 14);
          px(c, baseCol, lx - 7, ly - 17, 14, 5);
          px(c, rimCol, lx - 5, ly - 17, 9, 1);
        }
      } else if (prop === 'dune') {
        if (i % 2 === 0) {
          // Gahaz sandstone watchtower & canyon pillar
          px(c, baseCol, lx - 5, ly - 18, 10, 20);
          px(c, darkCol, lx - 6, ly - 20, 12, 3);
          px(c, '#fbbf24', lx - 1, ly - 14, 2, 3);
        } else {
          // Canyon sandstone arch
          px(c, baseCol, lx - 8, ly - 12, 4, 13);
          px(c, baseCol, lx + 4, ly - 12, 4, 13);
          px(c, rimCol, lx - 8, ly - 14, 16, 3);
        }
      } else if (prop === 'swamp') {
        // Bog cypress & sunken Fogan monolith
        px(c, darkCol, lx - 2, ly - 14, 4, 15);
        px(c, baseCol, lx - 10, ly - 19, 20, 7);
        px(c, '#4ade80', lx - 7, ly - 12, 1, 6);
        px(c, '#4ade80', lx + 6, ly - 12, 1, 5);
      } else if (prop === 'palisade') {
        for (let s = -10; s <= 10; s += 3) {
          px(c, baseCol, lx + s, ly - 11 - (Math.abs(s) % 2) * 2, 2, 13);
        }
        if (i % 2 === 0) px(c, '#f97316', lx - 1, ly - 15, 2, 3);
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
  const prop = theme.prop;

  const sky = getSkyStrip(spotId, theme, horizonY);
  const drift = Math.floor(time * 4) % sky.width;
  for (let x = -drift; x < w; x += sky.width) {
    c.drawImage(sky, x, 0);
  }

  if (theme.star) {
    for (let i = 0; i < 26; i++) {
      const sx = Math.round((hash1(i * 71 + 5) * (w + 40) - camX * 0.02 + w * 4) % w);
      const sy = Math.round(4 + hash1(i * 43 + 11) * (horizonY * 0.54));
      const tw = Math.sin(time * 2.1 + i * 1.9);
      if (tw > 0.22) {
        px(c, tw > 0.78 ? '#ffffff' : '#cbd5e1', sx, sy, i % 7 === 0 ? 2 : 1, 1);
      }
    }
  }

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

  if (isBossFight) {
    c.fillStyle = 'rgba(127,29,29,0.22)';
    c.fillRect(0, 0, w, horizonY);
  }

  const far = getParallaxStrip(spotId, theme, horizonY, 'far');
  const farOff = ((Math.round(camX * 0.08) % far.width) + far.width) % far.width;
  for (let x = -farOff; x < w; x += far.width) {
    c.drawImage(far, x, 0);
  }

  // Subtle animated coastal / lake water shimmer glints along far water band
  if (prop === 'meadow' || prop === 'castle' || prop === 'lake' || prop === 'garrison') {
    const glintCol = prop === 'lake' ? '#99f6e4' : prop === 'garrison' ? '#fed7aa' : '#e0f2fe';
    const bandY = horizonY - (prop === 'lake' ? 4 : 3);
    c.fillStyle = glintCol;
    for (let i = 0; i < 12; i++) {
      const pulse = Math.sin(time * 2.8 + i * 1.7);
      if (pulse > 0.35) {
        const gx = Math.round(((i * 67 + time * 8 - camX * 0.1) % w + w) % w);
        c.globalAlpha = 0.28 + pulse * 0.35;
        c.fillRect(gx, bandY + (i % 2) * 2, 3, 1);
      }
    }
    c.globalAlpha = 1;
  }

  const mid = getParallaxStrip(spotId, theme, horizonY, 'mid');
  const midOff = ((Math.round(camX * 0.18) % mid.width) + mid.width) % mid.width;
  for (let x = -midOff; x < w; x += mid.width) {
    c.drawImage(mid, x, 0);
  }

  // Rolling horizon mist ribbon for foggy BDO biomes (swamp, pine, grave, lake, aakman)
  if (prop === 'swamp' || prop === 'pine' || prop === 'grave' || prop === 'lake' || prop === 'aakman') {
    const rib = getMistRibbonStrip(spotId, theme, horizonY);
    const ribOff = ((Math.round(camX * 0.24 + time * 9) % rib.width) + rib.width) % rib.width;
    for (let x = -ribOff; x < w; x += rib.width) {
      c.drawImage(rib, x, horizonY - 11);
    }
  }

  // Rising horizon embers/sparks over Cron Castle, Bloody Monastery, and Abandoned Iron Mine
  if (prop === 'castle' || prop === 'abbey' || prop === 'mine') {
    c.fillStyle = prop === 'abbey' ? '#fda4af' : '#fb923c';
    for (let i = 0; i < 8; i++) {
      const cycle = (time * 0.45 + i * 0.37) % 1;
      const ex = Math.round(((i * 89 + Math.sin(time * 2 + i) * 6 - camX * 0.18) % w + w) % w);
      const ey = Math.round(horizonY - 3 - cycle * 16);
      c.globalAlpha = (1 - cycle) * 0.65;
      c.fillRect(ex, ey, 2, 2);
    }
    c.globalAlpha = 1;
  }

  const mistKey = `mist_${spotId}_${horizonY}`;
  let mist = gradientCache.get(mistKey);
  if (!mist) {
    const fogHex = typeof theme.fog === 'string' ? theme.fog : theme.sky[theme.sky.length - 1];
    mist = c.createLinearGradient(0, horizonY - 14, 0, horizonY + 12);
    mist.addColorStop(0, 'rgba(0,0,0,0)');
    mist.addColorStop(0.55, `${fogHex}40`);
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    gradientCache.set(mistKey, mist);
  }
  c.fillStyle = mist;
  c.fillRect(0, horizonY - 14, w, 26);

  return horizonY;
}

export function drawHorizonHaze(
  c: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  spotId: string,
  terrId: string,
): void {
  const key = `haze_${spotId}_${horizonY}`;
  let haze = gradientCache.get(key);
  if (!haze) {
    const theme = themeOf(spotId, terrId);
    const fogCol = typeof theme.fog === 'string' ? theme.fog : theme.sky[theme.sky.length - 1];
    haze = c.createLinearGradient(0, horizonY, 0, horizonY + 26);
    haze.addColorStop(0, `${fogCol}55`);
    haze.addColorStop(1, 'rgba(0,0,0,0)');
    gradientCache.set(key, haze);
  }
  c.fillStyle = haze;
  c.fillRect(0, horizonY, w, 26);
}

// ---------------------------------------------------------------------------
// 2. Seamless World-Space Organic Terrain & Shared Terrain Sampler
// ---------------------------------------------------------------------------
const CHUNK_WX = 240;
const CHUNK_WY = 300;
const TERRAIN_TILT = 0.62;
const TEX_SIZE = 3;
const CHUNK_TW = CHUNK_WX / TEX_SIZE; // 80 texels -> 240px screen width
const CHUNK_TH = Math.round((CHUNK_WY * TERRAIN_TILT) / TEX_SIZE); // 62 texels -> 186px screen height
const CHUNK_PX_W = CHUNK_WX;
const CHUNK_PX_H = Math.round(CHUNK_WY * TERRAIN_TILT); // 186
const MAX_TERRAIN_CHUNKS = 140;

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
  roadStyle: 'none' | 'dirt' | 'cobble' | 'mud' | 'gravel' | 'sand' | 'rune';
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

function valueNoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const dx = x - ix;
  const dy = y - iy;
  const fx = dx * dx * (3 - 2 * dx);
  const fy = dy * dy * (3 - 2 * dy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c + (d - c) * fx - (a + (b - a) * fx)) * fy;
}

function fbm2Fast(x: number, y: number, seed: number): number {
  const n1 = valueNoise2(x, y, seed);
  const n2 = valueNoise2(x * 2.03, y * 2.03, seed + 97);
  return n1 * 0.667 + n2 * 0.333;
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
  let roadStyle: GroundProfile['roadStyle'] = 'none';
  let poolKind: GroundProfile['poolKind'] = 'none';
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
    // Grass Beetle Plains: Velia coastal farmstead trail, dry grassy meadows
    ramp = [
      hexMix(g0, '#07140d', 0.38),
      hexMix(g0, '#0c1c12', 0.16),
      g0,
      hexMix(g0, g1, 0.54),
      hexMix(g1, '#bef264', 0.15),
    ];
    roadStyle = 'dirt';
    roadEdge = '#4a3522';
    roadCore = '#7c5c3b';
    roadTrack = '#5c422a';
    poolKind = 'none';
    flowerCols = ['#fde047', '#f8fafc', '#fb7185'];
  } else if (p === 'crag' || p === 'palisade') {
    // Wolf Hills & Biraghi Den: unbroken rugged foothills / bandit canyon
    surfaceKind = 'crag';
    ramp = [
      hexMix(g0, '#0b0c10', 0.4),
      hexMix(g0, '#14151a', 0.18),
      g0,
      hexMix(g0, g1, 0.52),
      hexMix(g1, '#cbd5e1', 0.14),
    ];
    roadStyle = 'none';
    poolKind = 'none';
    foliageMain = p === 'palisade' ? '#4b5a42' : '#576f40';
    foliageBright = '#84a955';
    flowerCols = ['#cbd5e1', '#d6d3d1', '#a3e635'];
  } else if (p === 'castle' || p === 'garrison' || p === 'abbey' || p === 'grave') {
    // Cron Castle & Sausan Garrison keep stone causeways; Bloody Monastery & Hexe stay unbroken
    surfaceKind = 'ruin';
    ramp = [
      hexMix(g0, '#080912', 0.42),
      hexMix(g0, '#111320', 0.18),
      g0,
      hexMix(g0, g1, 0.5),
      hexMix(g1, '#cbd5e1', 0.16),
    ];
    roadStyle = p === 'castle' || p === 'garrison' ? 'cobble' : 'none';
    roadEdge = hexMix(g0, '#07080e', 0.5);
    roadCore = hexMix(g1, '#94a3b8', 0.22);
    roadTrack = hexMix(g0, g1, 0.35);
    poolKind = 'none';
    foliageDark = p === 'abbey' ? '#1f121e' : '#14201b';
    foliageMain = p === 'abbey' ? '#4a2434' : p === 'grave' ? '#364152' : '#3d5a42';
    foliageBright = p === 'abbey' ? '#881337' : p === 'grave' ? '#64748b' : '#65a30d';
    flowerCols = p === 'abbey' ? ['#fb7185', '#fda4af'] : p === 'grave' ? ['#a78bfa', '#94a3b8'] : ['#94a3b8', '#cbd5e1'];
  } else if (p === 'swamp') {
    // Southern Swamp: murky Glish Fogan marshes without artificial roads
    surfaceKind = 'swamp';
    ramp = ['#0b1917', '#122723', g0, hexMix(g0, g1, 0.55), hexMix(g1, '#4d7c6f', 0.28)];
    roadStyle = 'none';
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
    // Mansha Forest: unbroken deep Calpheon forest floor
    surfaceKind = 'pine';
    ramp = ['#0b161a', '#122227', g0, hexMix(g0, g1, 0.55), hexMix(g1, '#64748b', 0.22)];
    roadStyle = 'none';
    poolKind = 'none';
    foliageDark = '#0d1e1c';
    foliageMain = '#27534a';
    foliageBright = '#4d8a73';
    flowerCols = ['#93c5fd', '#cbd5e1', '#86efac'];
  } else if (p === 'lake') {
    // Lake Kaia: authentic turquoise shallows & mossy shores without roads
    surfaceKind = 'lake';
    ramp = [
      hexMix(g0, '#071412', 0.38),
      hexMix(g0, '#0d1f1c', 0.18),
      g0,
      hexMix(g0, g1, 0.54),
      hexMix(g1, '#a7f3d0', 0.16),
    ];
    roadStyle = 'none';
    poolKind = 'water';
    poolDeep = '#0f4c5c';
    poolMid = '#1d7887';
    poolRim = '#2e594d';
    poolGlint = '#5eead4';
    poolThresh = 0.37;
    foliageDark = '#0f2b24';
    foliageMain = '#1f6e52';
    foliageBright = '#4ade80';
    flowerCols = ['#f472b6', '#fef08a', '#5eead4'];
  } else if (p === 'mesa' || p === 'mine') {
    // Helms Post & Abandoned Iron Mine: dry stratified canyon / cinder floor
    surfaceKind = p === 'mine' ? 'mine' : 'mesa';
    ramp = [
      hexMix(g0, '#0c0606', 0.42),
      hexMix(g0, '#180c0a', 0.18),
      g0,
      hexMix(g0, g1, 0.54),
      hexMix(g1, '#d97706', 0.16),
    ];
    roadStyle = 'none';
    poolKind = 'none';
    poolMid = '#ea580c';
    foliageDark = '#211311';
    foliageMain = p === 'mine' ? '#57423f' : '#7c432b';
    foliageBright = p === 'mine' ? '#fb923c' : '#b45309';
    flowerCols = ['#fb923c', '#f59e0b'];
  } else if (p === 'camp' || p === 'dune') {
    // Bashim Base & Gahaz Bandit's Lair: dry Valencia canyon & desert sand
    surfaceKind = 'dune';
    ramp = [
      hexMix(g0, '#1e1208', 0.34),
      hexMix(g0, '#2a1a0c', 0.15),
      hexMix(g0, '#000000', 0.06),
      hexMix(g0, g1, 0.48),
      hexMix(g1, '#fde68a', 0.12),
    ];
    roadStyle = 'none';
    poolKind = 'none';
    foliageDark = '#3e2d16';
    foliageMain = '#6f6b2e';
    foliageBright = '#a3a142';
    flowerCols = ['#d97706', '#fde68a'];
  } else if (p === 'aakman') {
    // Aakman Temple Ruins: ancient carved corridor walkways without mana rivers
    surfaceKind = 'aakman';
    ramp = ['#1c1524', '#2c2236', '#3c2e47', '#4f3e59', '#64516e'];
    roadStyle = 'rune';
    roadEdge = '#17101f';
    roadCore = '#4b3b5c';
    roadTrack = '#2d9d8f';
    poolKind = 'none';
    poolGlint = '#99f6e4';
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
  const warp = (valueNoise2(wx * 0.0085, wy * 0.0085, seed + 17) - 0.5) * 18;

  // Natural east-west trail/causeway meandering inside the battleground lane
  const roadY = Math.sin(wx * 0.0022 + ph1) * 58 + Math.cos(wx * 0.0056 + ph2) * 26 + 8;
  const dist = Math.abs(wy - roadY + warp * 0.55);
  const halfW = 22;
  const rut = Math.abs(dist - 8.5) < 2.1 ? 1 : 0;
  return { dist, halfW, rut };
}

export function sampleTerrainAt(
  wx: number,
  wy: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): TerrainSample {
  const prof = getGroundProfile(spotId, terrId, pal);
  const elev = fbm2Fast(wx * 0.0046, wy * 0.0046, seed + 101);
  const hasRoad = prof.roadStyle !== 'none';
  const road = hasRoad ? roadMetrics(wx, wy, seed) : { dist: 9999, halfW: 0, rut: 0 };
  const roadGuard = hasRoad && road.dist < road.halfW + 16 ? (1 - road.dist / (road.halfW + 16)) * 0.35 : 0;
  const basin = elev + roadGuard;

  const isRoad = hasRoad && road.dist < road.halfW * 1.18;
  const isRoadShoulder = hasRoad && !isRoad && road.dist >= road.halfW * 1.18 && road.dist < road.halfW + 26;
  const isPool = prof.poolKind !== 'none' && basin < prof.poolThresh + 0.022;
  const isShore = prof.poolKind !== 'none' && !isPool && basin < prof.poolThresh + 0.088;

  return {
    isRoad,
    isRoadShoulder,
    isPool,
    isShore,
    roadDist: road.dist,
  };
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

  const wyStep = CHUNK_WY / CHUNK_TH;
  const baseWy = cy * CHUNK_WY;
  const baseWx = cx * CHUNK_WX;
  const baseGy = cy * CHUNK_TH;
  const baseGx = cx * CHUNK_TW;

  for (let ty = 0; ty < CHUNK_TH; ty++) {
    const wy = baseWy + (ty + 0.5) * wyStep;
    const gy = baseGy + ty;
    for (let tx = 0; tx < CHUNK_TW; tx++) {
      const wx = baseWx + (tx + 0.5) * TEX_SIZE;
      const gx = baseGx + tx;
      const dit = dither(gx, gy);

      const elev = fbm2Fast(wx * 0.0046, wy * 0.0046, seed + 101);
      const moist = valueNoise2(wx * 0.0092 + 37.1, wy * 0.0092 - 19.4, seed + 211);
      const detail = valueNoise2(wx * 0.044, wy * 0.044, seed + 307);
      const hasRoad = prof.roadStyle !== 'none';
      const road = hasRoad ? roadMetrics(wx, wy, seed) : { dist: 9999, halfW: 0, rut: 0 };

      const roadGuard = hasRoad && road.dist < road.halfW + 16 ? (1 - road.dist / (road.halfW + 16)) * 0.35 : 0;
      const basin = elev + roadGuard;

      let rgb: [number, number, number];
      let allowFoliage = true;

      if (prof.poolKind !== 'none' && basin < prof.poolThresh) {
        allowFoliage = false;
        const depth = (prof.poolThresh - basin) / Math.max(0.05, prof.poolThresh);
        const ripple = Math.sin(wx * 0.09 + wy * 0.07 + moist * 6);
        if (depth < 0.085) {
          rgb = dit < 0.65 ? poolRimRgb : rampRgb[0];
        } else if (depth < 0.24) {
          const blend = (depth - 0.085) / 0.155;
          rgb = blend + (ripple > 0.72 ? 0.15 : 0) > dit ? poolMidRgb : poolRimRgb;
          // Lake Kaia shallow lilypad accents
          if (prof.surfaceKind === 'lake' && hash2d(gx, gy, seed + 677) > 0.965) {
            rgb = folMainRgb;
          }
        } else {
          const blend = Math.min(1, (depth - 0.24) / 0.28);
          rgb = blend > dit ? poolDeepRgb : poolMidRgb;
          if (glints.length < 10 && hash2d(gx, gy, seed + 613) > 0.987) {
            glints.push({
              tx,
              ty,
              col: prof.poolGlint,
              phase: hash2d(gx + 5, gy - 3, seed + 701) * Math.PI * 2,
            });
          }
        }
        const idx = (ty * CHUNK_TW + tx) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
        continue;
      }

      const roadFrac = hasRoad ? Math.max(0, 1 - Math.max(0, road.dist - road.halfW * 0.65) / (road.halfW * 0.65)) : 0;
      if (hasRoad && roadFrac > 0.05 && roadFrac > dit * 0.92) {
        allowFoliage = false;
        if (prof.roadStyle === 'cobble' || prof.roadStyle === 'rune') {
          const row = Math.floor(wy / 16);
          const col = Math.floor((wx + (row & 1) * 9) / 18);
          const localY = ((wy % 16) + 16) % 16;
          const localX = (((wx + (row & 1) * 9) % 18) + 18) % 18;
          if (localX < 2.6 || localY < 2.4) {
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
        const idx = (ty * CHUNK_TW + tx) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
        continue;
      }

      let tone = elev * 0.54 + moist * 0.34 + detail * 0.12;

      if (prof.surfaceKind === 'dune') {
        tone += Math.sin(wx * 0.038 + wy * 0.022 + elev * 7.5) * 0.12;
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
            const idx = (ty * CHUNK_TW + tx) * 4;
            data[idx] = folBrightRgb[0];
            data[idx + 1] = folBrightRgb[1];
            data[idx + 2] = folBrightRgb[2];
            data[idx + 3] = 255;
            if (glints.length < 10 && hash2d(gx, gy, seed + 881) > 0.94) {
              glints.push({ tx, ty, col: prof.poolGlint, phase: (gx + gy) * 0.4 });
            }
            continue;
          }
          tone = 0.05;
        }
      } else if (prof.surfaceKind === 'mesa' || prof.surfaceKind === 'mine') {
        tone += Math.sin(wy * 0.032 + elev * 8) * 0.08;
        if (detail < 0.14 && moist < 0.44) tone = 0.04;
        // Glowing molten slag crack specks in Abandoned Iron Mine
        if (prof.surfaceKind === 'mine' && detail < 0.095 && moist > 0.62) {
          const idx = (ty * CHUNK_TW + tx) * 4;
          data[idx] = poolMidRgb[0];
          data[idx + 1] = poolMidRgb[1];
          data[idx + 2] = poolMidRgb[2];
          data[idx + 3] = 255;
          continue;
        }
      }

      const clamped = tone < 0 ? 0 : tone > 0.999 ? 0.999 : tone;
      const scaled = clamped * 4;
      const idx0 = scaled < 3 ? (scaled | 0) : 3;
      const frac = scaled - idx0;
      rgb = rampRgb[frac > dit ? idx0 + 1 : idx0];
      const idx = (ty * CHUNK_TW + tx) * 4;
      data[idx] = rgb[0];
      data[idx + 1] = rgb[1];
      data[idx + 2] = rgb[2];
      data[idx + 3] = 255;

      if (allowFoliage) {
        const cluster = moist * 0.65 + detail * 0.35;
        const h = hash2d(gx, gy, seed + 503);
        const density =
          prof.surfaceKind === 'turf' ||
          prof.surfaceKind === 'swamp' ||
          prof.surfaceKind === 'pine' ||
          prof.surfaceKind === 'lake'
            ? 0.87
            : prof.surfaceKind === 'dune' || prof.surfaceKind === 'aakman'
              ? 0.945
              : 0.91;
        if (cluster > 0.52 && h > density) {
          foliageSpots.push({ tx, ty, kind: (h * 1000) | 0, seed: (cluster * 100) | 0 });
        }
      }
    }
  }

  for (let i = 0; i < foliageSpots.length; i++) {
    const f = foliageSpots[i];
    if (
      prof.surfaceKind === 'turf' ||
      prof.surfaceKind === 'swamp' ||
      prof.surfaceKind === 'pine' ||
      prof.surfaceKind === 'lake'
    ) {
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
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx, f.ty - 1, f.kind % 4 === 0 ? folBrightRgb : folMainRgb);
      if (f.kind % 2 === 0) setPx(f.tx + 1, f.ty, folMainRgb);
    } else if (prof.surfaceKind === 'mesa' || prof.surfaceKind === 'mine' || prof.surfaceKind === 'crag') {
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx + 1, f.ty, folMainRgb);
      if (prof.surfaceKind === 'mine' && f.kind % 9 === 0) {
        setPx(f.tx, f.ty - 1, flowerRgbs[0]);
      } else if (f.kind % 6 === 0) {
        setPx(f.tx, f.ty - 1, folBrightRgb);
      }
    } else if (prof.surfaceKind === 'ruin') {
      setPx(f.tx, f.ty, folDarkRgb);
      setPx(f.tx, f.ty - 1, folMainRgb);
      if (f.kind % 8 === 0 && flowerRgbs.length > 0) {
        setPx(f.tx + 1, f.ty - 1, flowerRgbs[f.seed % flowerRgbs.length]);
      }
    } else if (prof.surfaceKind === 'aakman') {
      setPx(f.tx, f.ty, folMainRgb);
      if (f.kind % 3 === 0) setPx(f.tx + 1, f.ty, folBrightRgb);
    }
  }

  c.putImageData(img, 0, 0);
  return { cv, glints };
}

function getCachedChunkOnly(key: string): TerrainChunk | undefined {
  const hit = terrainChunkCache.get(key);
  if (hit) {
    terrainChunkCache.delete(key);
    terrainChunkCache.set(key, hit);
  }
  return hit;
}

function storeChunk(key: string, chunk: TerrainChunk): void {
  terrainChunkCache.set(key, chunk);
  if (terrainChunkCache.size > MAX_TERRAIN_CHUNKS) {
    const oldest = terrainChunkCache.keys().next().value;
    if (oldest !== undefined) terrainChunkCache.delete(oldest);
  }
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

  const startCx = Math.floor(-baseX / CHUNK_PX_W);
  const endCx = Math.ceil((w - baseX) / CHUNK_PX_W);
  const startCy = Math.floor((horizonY - baseY) / CHUNK_PX_H);
  const endCy = Math.ceil((h - baseY) / CHUNK_PX_H);

  // Per-frame chunk build budget to prevent scroll/warp frame hitches
  const isInitialSpotFill = terrainChunkCache.size < 8;
  const maxNewChunks = isInitialSpotFill ? 12 : 2;
  let builtThisFrame = 0;

  // Collect missing chunks so center-screen chunks build first
  const pending: Array<{ cx: number; cy: number; key: string; dist: number }> = [];
  const centerScreenX = w * 0.5;
  const centerScreenY = (horizonY + h) * 0.5;

  for (let cy = startCy; cy <= endCy; cy++) {
    const sy = baseY + cy * CHUNK_PX_H;
    for (let cx = startCx; cx <= endCx; cx++) {
      const sx = baseX + cx * CHUNK_PX_W;
      const key = `${spotId}_${seed}_${cx}_${cy}`;
      if (!terrainChunkCache.has(key)) {
        const dx = sx + CHUNK_PX_W * 0.5 - centerScreenX;
        const dy = sy + CHUNK_PX_H * 0.5 - centerScreenY;
        pending.push({ cx, cy, key, dist: dx * dx + dy * dy });
      }
    }
  }

  if (pending.length > 0) {
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && builtThisFrame < maxNewChunks; i++) {
      const p = pending[i];
      storeChunk(p.key, buildTerrainChunk(p.cx, p.cy, spotId, terrId, pal, seed));
      builtThisFrame++;
    }
  }

  c.save();
  c.beginPath();
  c.rect(0, horizonY, w, h - horizonY);
  c.clip();
  c.imageSmoothingEnabled = false;

  for (let cy = startCy; cy <= endCy; cy++) {
    const sy = baseY + cy * CHUNK_PX_H;
    for (let cx = startCx; cx <= endCx; cx++) {
      const sx = baseX + cx * CHUNK_PX_W;
      const key = `${spotId}_${seed}_${cx}_${cy}`;
      const chunk = getCachedChunkOnly(key);
      if (!chunk) continue;
      c.drawImage(chunk.cv, sx, sy, CHUNK_PX_W, CHUNK_PX_H);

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
// 3. Terrain-Aware Multi-Tier Prop Clusters, Shore/Roadside & Landmarks
// ---------------------------------------------------------------------------
export const PROP_CELL = 260;
const MAX_PROP_CELLS = 180;
const propCellCache = new Map<string, PropCellData>();

export function resetBiomeProps(): void {
  propCellCache.clear();
}

function cellHashSeed(cx: number, cy: number, seed: number): number {
  let h = Math.imul(cx | 0, 73856093) ^ Math.imul(cy | 0, 19349663) ^ Math.imul(seed | 0, 83492791);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

function buildPropCell(
  cx: number,
  cy: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): PropCellData {
  const theme = themeOf(spotId, terrId);
  const propType = theme.prop;
  const hSeed = cellHashSeed(cx, cy, seed ^ 0x4b1d);
  const rng = mulberry32(hSeed);

  const ox = cx * PROP_CELL;
  const oy = cy * PROP_CELL;
  const scatter: WorldPropItem[] = [];
  const tall: WorldPropItem[] = [];

  const pushScatter = (wx: number, wy: number) => {
    const s = sampleTerrainAt(wx, wy, spotId, terrId, pal, seed);
    if (s.isPool || s.isRoad) return;
    scatter.push({
      wx,
      wy,
      tier: 'scatter',
      variant: (rng() * 4) | 0,
      flipX: rng() < 0.5,
      scale: 0.85 + rng() * 0.3,
      propType,
      spotId,
      terrId,
    });
  };

  // Landmark spacing gate: at most 1 landmark per 2x2 meta-region (~11% of cells)
  const isLandmarkGate = ((cx & 1) === 0 && (cy & 1) === 0) && rng() < 0.42;
  const roleRoll = rng();

  if (isLandmarkGate) {
    // Try placing a rare focal landmark on dry off-road terrain
    for (let attempt = 0; attempt < 4; attempt++) {
      const lx = ox + 46 + rng() * (PROP_CELL - 92);
      const ly = oy + 46 + rng() * (PROP_CELL - 92);
      const samp = sampleTerrainAt(lx, ly, spotId, terrId, pal, seed);
      if (!samp.isRoad && !samp.isPool) {
        tall.push({
          wx: lx,
          wy: ly,
          tier: 'landmark',
          variant: (rng() * 2) | 0,
          flipX: rng() < 0.5,
          scale: 0.94 + rng() * 0.14,
          propType,
          spotId,
          terrId,
        });
        // Surround landmark with 2-3 smaller companion accents
        const compCount = 2 + ((rng() * 2) | 0);
        for (let i = 0; i < compCount; i++) {
          const ang = (i / compCount) * Math.PI * 2 + rng() * 0.9;
          const dist = 36 + rng() * 28;
          const ax = lx + Math.cos(ang) * dist;
          const ay = ly + Math.sin(ang) * dist;
          const as = sampleTerrainAt(ax, ay, spotId, terrId, pal, seed);
          if (!as.isRoad && !as.isPool) {
            tall.push({
              wx: ax,
              wy: ay,
              tier: 'companion',
              variant: (rng() * 3) | 0,
              flipX: rng() < 0.5,
              scale: 0.86 + rng() * 0.24,
              propType,
              spotId,
              terrId,
            });
          }
        }
        break;
      }
    }
  } else if (roleRoll < 0.48) {
    // Natural multi-object cluster (1-2 primaries + 2-3 companions)
    const cxWorld = ox + 40 + rng() * (PROP_CELL - 80);
    const cyWorld = oy + 40 + rng() * (PROP_CELL - 80);
    const centerSample = sampleTerrainAt(cxWorld, cyWorld, spotId, terrId, pal, seed);

    if (!centerSample.isRoad && !centerSample.isPool) {
      const mainVar = (rng() * 4) | 0;
      tall.push({
        wx: cxWorld,
        wy: cyWorld,
        tier: 'primary',
        variant: mainVar,
        flipX: rng() < 0.5,
        scale: 0.9 + rng() * 0.26,
        propType,
        spotId,
        terrId,
      });

      // Occasional second primary slightly offset (e.g., twin trees or rock shelf)
      if (rng() < 0.42) {
        const ang2 = rng() * Math.PI * 2;
        const d2 = 28 + rng() * 26;
        const px2 = cxWorld + Math.cos(ang2) * d2;
        const py2 = cyWorld + Math.sin(ang2) * d2;
        const s2 = sampleTerrainAt(px2, py2, spotId, terrId, pal, seed);
        if (!s2.isRoad && !s2.isPool) {
          tall.push({
            wx: px2,
            wy: py2,
            tier: 'primary',
            variant: (mainVar + 1 + ((rng() * 3) | 0)) % 4,
            flipX: rng() < 0.5,
            scale: 0.78 + rng() * 0.2,
            propType,
            spotId,
            terrId,
          });
        }
      }

      // 2-3 companion bushes/boulders/crates tucked around the cluster
      const compCount = 2 + ((rng() * 2) | 0);
      for (let i = 0; i < compCount; i++) {
        const ang = (i / compCount) * Math.PI * 2 + rng() * 1.1;
        const dist = 24 + rng() * 34;
        const ax = cxWorld + Math.cos(ang) * dist;
        const ay = cyWorld + Math.sin(ang) * dist;
        const as = sampleTerrainAt(ax, ay, spotId, terrId, pal, seed);
        if (!as.isRoad && !as.isPool) {
          tall.push({
            wx: ax,
            wy: ay,
            tier: 'companion',
            variant: (rng() * 3) | 0,
            flipX: rng() < 0.5,
            scale: 0.85 + rng() * 0.25,
            propType,
            spotId,
            terrId,
          });
        }
      }
    }
  }

  // Contextual edge probing (roadside details, shoreline reeds/stones, and ground scatter)
  const edgeProbes = 5;
  let placedRoadside = 0;
  let placedShore = 0;
  for (let i = 0; i < edgeProbes; i++) {
    const pxW = ox + 16 + rng() * (PROP_CELL - 32);
    const pyW = oy + 16 + rng() * (PROP_CELL - 32);
    const s = sampleTerrainAt(pxW, pyW, spotId, terrId, pal, seed);
    if (s.isRoadShoulder && placedRoadside < 1 && rng() < 0.68) {
      tall.push({
        wx: pxW,
        wy: pyW,
        tier: 'roadside',
        variant: (rng() * 2) | 0,
        flipX: rng() < 0.5,
        scale: 0.9 + rng() * 0.16,
        propType,
        spotId,
        terrId,
      });
      placedRoadside++;
    } else if (s.isShore && placedShore < 2 && rng() < 0.72) {
      tall.push({
        wx: pxW,
        wy: pyW,
        tier: 'shore',
        variant: (rng() * 2) | 0,
        flipX: rng() < 0.5,
        scale: 0.86 + rng() * 0.22,
        propType,
        spotId,
        terrId,
      });
      placedShore++;
    } else {
      pushScatter(pxW, pyW);
    }
  }

  // Always add 2-3 ambient ground scatter micro-details in non-road/non-pool spots
  const extraScatter = 2 + ((rng() * 2) | 0);
  for (let i = 0; i < extraScatter; i++) {
    pushScatter(ox + 18 + rng() * (PROP_CELL - 36), oy + 18 + rng() * (PROP_CELL - 36));
  }

  return { scatter, tall };
}

export function getPropCellItems(
  cx: number,
  cy: number,
  spotId: string,
  terrId: string,
  pal: string[],
  seed: number,
): PropCellData {
  const key = `${spotId}_${seed}_${cx}_${cy}`;
  const hit = propCellCache.get(key);
  if (hit) {
    propCellCache.delete(key);
    propCellCache.set(key, hit);
    return hit;
  }
  const cell = buildPropCell(cx, cy, spotId, terrId, pal, seed);
  propCellCache.set(key, cell);
  if (propCellCache.size > MAX_PROP_CELLS) {
    const oldest = propCellCache.keys().next().value;
    if (oldest !== undefined) propCellCache.delete(oldest);
  }
  return cell;
}

export function drawWorldPropItem(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  item: WorldPropItem,
): void {
  const theme = themeOf(item.spotId, item.terrId);
  const entry = getPropSprite(item.propType, item.tier, item.variant, theme);
  const scale = entry.baseScale * item.scale;
  const dw = Math.round(entry.cv.width * scale);
  const dh = Math.round(entry.cv.height * scale);
  const ox = Math.round(entry.ax * scale);
  const oy = Math.round(entry.fy * scale);

  if (entry.hasShadow) {
    const sw = item.tier === 'landmark' ? 24 : item.tier === 'primary' ? 15 : 10;
    const sh = Math.max(4, Math.round(sw * 0.4));
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath();
    c.ellipse(Math.round(sx), Math.round(sy + 2), Math.round(sw * item.scale), sh, 0, 0, Math.PI * 2);
    c.fill();
  }

  if (item.flipX) {
    c.save();
    c.translate(Math.round(sx), Math.round(sy));
    c.scale(-1, 1);
    c.drawImage(entry.cv, -ox, -oy, dw, dh);
    c.restore();
  } else {
    c.drawImage(entry.cv, Math.round(sx - ox), Math.round(sy - oy), dw, dh);
  }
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
  drawWorldPropItem(c, sx, sy, {
    wx: 0,
    wy: 0,
    tier: 'primary',
    variant: kind % 4,
    flipX: false,
    scale: 1,
    propType: theme.prop,
    spotId,
    terrId,
  });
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
  if (prop === 'pine') {
    return {
      x: px,
      y: randomY ? Math.random() * h : horizonY,
      vx: -14 - Math.random() * 14,
      vy: 30 + Math.random() * 24,
      size: 2,
      phase,
      alpha: 0.28,
      color: '#e2e8f0',
    };
  }
  if (prop === 'lake') {
    return {
      x: px,
      y: horizonY + 12 + Math.random() * Math.max(40, h - horizonY - 20),
      vx: -8 + Math.random() * 16,
      vy: -5 + Math.random() * 10,
      size: 2,
      phase,
      alpha: 0.44,
      color: Math.random() < 0.5 ? '#5eead4' : '#fef08a',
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
  const targetCount = theme.prop === 'dune' ? 24 : 18;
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
    const sway = theme.prop === 'meadow' || theme.prop === 'swamp' || theme.prop === 'camp' || theme.prop === 'lake'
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
  for (let i = 0; i < weatherPool.length; i++) {
    const p = weatherPool[i];
    const pulse = 0.55 + 0.45 * Math.sin(time * 3.1 + p.phase);
    c.globalAlpha = p.alpha * pulse;
    c.fillStyle = p.color;
    c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  c.restore();
}

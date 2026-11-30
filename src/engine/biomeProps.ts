import type { SpotTheme } from './pixelArt';

export type PropTier = 'landmark' | 'primary' | 'companion' | 'shore' | 'roadside' | 'scatter';

export interface PropEntry {
  cv: HTMLCanvasElement;
  ax: number;
  fy: number;
  baseScale: number;
  hasShadow: boolean;
}

const propCache = new Map<string, PropEntry>();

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

function outlineSpriteFast(cv: HTMLCanvasElement, c: CanvasRenderingContext2D, r = 14, g = 11, b = 22): void {
  const W = cv.width;
  const H = cv.height;
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    mask[i] = d[i * 4 + 3] > 20 ? 1 : 0;
  }
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (mask[idx]) continue;
      if (
        (x > 0 && mask[idx - 1]) ||
        (x < W - 1 && mask[idx + 1]) ||
        (y > 0 && mask[idx - W]) ||
        (y < H - 1 && mask[idx + W])
      ) {
        const p = idx * 4;
        d[p] = r;
        d[p + 1] = g;
        d[p + 2] = b;
        d[p + 3] = 255;
      }
    }
  }
  c.putImageData(img, 0, 0);
}

// Shared palette helpers
const TRUNK_D = '#4a3121';
const TRUNK_M = '#6b4730';
const STONE_D = '#334155';
const STONE_M = '#475569';
const STONE_H = '#94a3b8';

function drawLandmark(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 2;
  if (propType === 'meadow') {
    if (k === 0) {
      // Velia wooden grain windmill & stone base
      px(c, '#475569', 16, 36, 20, 14);
      px(c, '#78350f', 18, 20, 16, 17);
      px(c, '#92400e', 20, 22, 12, 13);
      px(c, '#b45309', 16, 15, 20, 6);
      px(c, '#fbbf24', 24, 27, 4, 5);
      // Windmill sail cross
      px(c, '#d6d3d1', 10, 8, 32, 2);
      px(c, '#d6d3d1', 25, 4, 2, 26);
      px(c, '#f5f5f4', 12, 10, 6, 4);
      px(c, '#f5f5f4', 34, 10, 6, 4);
    } else {
      // Olvia/Velia farmstead stone well & scarecrow
      px(c, STONE_D, 14, 34, 22, 15);
      px(c, STONE_M, 16, 36, 18, 10);
      px(c, '#0e7490', 18, 37, 14, 4);
      px(c, '#78350f', 16, 18, 3, 17);
      px(c, '#78350f', 31, 18, 3, 17);
      px(c, '#92400e', 13, 14, 24, 5);
      px(c, '#d97706', 40, 28, 3, 21);
      px(c, '#ca8a04', 37, 25, 9, 4);
    }
  } else if (propType === 'crag') {
    if (k === 0) {
      // Steel Imp scrap-iron camp tent & forge fire
      px(c, '#451a03', 8, 22, 3, 28);
      px(c, '#78350f', 10, 18, 26, 28);
      px(c, '#52525b', 14, 22, 18, 12);
      px(c, '#1c1917', 17, 34, 10, 14);
      px(c, '#ea580c', 36, 39, 8, 7);
      px(c, '#fde047', 38, 40, 4, 4);
    } else {
      // Balenos Wolf Hills ruined granite watchtower base
      px(c, '#27272a', 10, 22, 32, 28);
      px(c, '#3f3f46', 12, 14, 26, 22);
      px(c, '#52525b', 14, 16, 10, 18);
      px(c, '#a1a1aa', 16, 16, 4, 10);
      px(c, '#78350f', 30, 10, 3, 26);
      px(c, '#dc2626', 33, 12, 8, 7);
    }
  } else if (propType === 'castle') {
    if (k === 0) {
      // Ruined Cron Castle bastion gate with red rebel banner
      px(c, STONE_D, 6, 16, 14, 34);
      px(c, STONE_D, 32, 18, 14, 32);
      px(c, STONE_D, 16, 14, 20, 11);
      px(c, STONE_M, 8, 18, 10, 29);
      px(c, STONE_M, 34, 20, 10, 27);
      px(c, STONE_H, 10, 18, 3, 24);
      px(c, '#991b1b', 19, 25, 5, 15);
      px(c, '#fbbf24', 20, 27, 3, 3);
      px(c, '#475569', 8, 12, 4, 4);
      px(c, '#475569', 15, 10, 4, 4);
      px(c, '#475569', 34, 14, 4, 4);
    } else {
      // Shattered Cron Castle obelisk & lit iron brazier
      px(c, STONE_D, 14, 36, 24, 14);
      px(c, STONE_M, 16, 38, 20, 10);
      px(c, STONE_M, 20, 12, 12, 24);
      px(c, STONE_H, 22, 14, 4, 18);
      px(c, '#991b1b', 22, 19, 8, 4);
      px(c, '#ea580c', 15, 32, 5, 5);
      px(c, '#fde047', 16, 33, 3, 3);
    }
  } else if (propType === 'swamp') {
    if (k === 0) {
      // Swamp Fogan stilt mud-hut with reed roof & lantern
      px(c, '#3b2416', 12, 34, 4, 16);
      px(c, '#3b2416', 36, 34, 4, 16);
      px(c, '#5c4028', 10, 20, 32, 16);
      px(c, '#3f6212', 7, 13, 38, 10);
      px(c, '#65a30d', 11, 10, 30, 5);
      px(c, '#1c1917', 21, 25, 10, 11);
      px(c, '#6ee7b7', 13, 25, 4, 4);
    } else {
      // Marsh Naga carved water-serpent shrine stone
      px(c, '#163029', 12, 34, 28, 16);
      px(c, '#21473c', 18, 12, 16, 24);
      px(c, '#2d5a47', 20, 14, 12, 18);
      px(c, '#6ee7b7', 22, 18, 3, 3);
      px(c, '#6ee7b7', 27, 18, 3, 3);
      px(c, '#15803d', 14, 30, 8, 5);
    }
  } else if (propType === 'abbey') {
    if (k === 0) {
      // Broken Serendia gothic lancet arch with crimson glass
      px(c, '#292524', 8, 12, 10, 38);
      px(c, '#292524', 34, 12, 10, 38);
      px(c, '#44403c', 12, 8, 28, 10);
      px(c, '#7f1d1d', 20, 16, 12, 12);
      px(c, '#f43f5e', 23, 19, 6, 6);
      px(c, '#78716c', 10, 14, 4, 32);
    } else {
      // Kzarka cultist blood-ritual altar dais
      px(c, '#292524', 10, 40, 32, 10);
      px(c, '#44403c', 14, 34, 24, 6);
      px(c, '#9f1239', 18, 32, 16, 4);
      px(c, '#1c1917', 16, 18, 2, 16);
      px(c, '#1c1917', 34, 18, 2, 16);
      px(c, '#f43f5e', 15, 13, 4, 5);
      px(c, '#f43f5e', 33, 13, 4, 5);
      px(c, '#fda4af', 25, 24, 3, 4);
    }
  } else if (propType === 'palisade') {
    if (k === 0) {
      // Biraghi Bandit spiked timber watchtower
      px(c, '#452b1a', 12, 18, 5, 32);
      px(c, '#452b1a', 35, 18, 5, 32);
      px(c, '#6b4226', 10, 16, 32, 6);
      px(c, '#573b26', 12, 8, 4, 10);
      px(c, '#573b26', 24, 7, 4, 11);
      px(c, '#573b26', 36, 8, 4, 10);
      px(c, '#f97316', 24, 23, 4, 5);
    } else {
      // Raided Serendia merchant caravan cart & loot chests
      px(c, '#573b26', 10, 28, 30, 14);
      px(c, '#7c5335', 12, 24, 24, 6);
      px(c, '#3f2a1b', 13, 38, 10, 10);
      px(c, '#3f2a1b', 31, 38, 10, 10);
      px(c, '#b45309', 16, 20, 8, 6);
      px(c, '#fbbf24', 18, 21, 3, 2);
      px(c, '#e2e8f0', 26, 20, 10, 5);
    }
  } else if (propType === 'pine') {
    if (k === 0) {
      // Mansha Goblin timber-and-mud hut with boar tusks
      px(c, '#3b2416', 10, 26, 32, 22);
      px(c, '#5c3a24', 12, 28, 28, 18);
      px(c, '#14532d', 8, 14, 36, 14);
      px(c, '#15803d', 14, 10, 24, 8);
      px(c, '#1c1917', 21, 34, 10, 14);
      px(c, '#e7e5e4', 13, 24, 4, 5);
      px(c, '#e7e5e4', 35, 24, 4, 5);
    } else {
      // Mansha wooden war-drum & skull totem shrine
      px(c, TRUNK_D, 14, 22, 5, 28);
      px(c, TRUNK_D, 33, 22, 5, 28);
      px(c, '#78350f', 17, 26, 18, 14);
      px(c, '#b45309', 19, 28, 14, 10);
      px(c, '#e2e8f0', 22, 12, 8, 8);
      px(c, '#0f172a', 24, 15, 1, 2);
      px(c, '#0f172a', 27, 15, 1, 2);
      px(c, '#dc2626', 12, 18, 3, 9);
      px(c, '#dc2626', 37, 18, 3, 9);
    }
  } else if (propType === 'lake') {
    if (k === 0) {
      // Catfishman weathered wooden pier & hanging fish rack
      px(c, '#4a3121', 7, 31, 38, 5);
      px(c, '#784c30', 9, 32, 34, 2);
      px(c, '#3b2416', 10, 22, 4, 26);
      px(c, '#3b2416', 24, 26, 4, 22);
      px(c, '#3b2416', 38, 22, 4, 26);
      px(c, '#5c3d28', 10, 14, 32, 3);
      px(c, '#94a3b8', 18, 17, 3, 7);
      px(c, '#94a3b8', 29, 17, 3, 7);
      px(c, '#f59e0b', 10, 19, 4, 4);
      px(c, '#fef08a', 11, 20, 2, 2);
    } else {
      // Mossy Kaia lakeside lotus stone shrine
      px(c, '#243b38', 12, 33, 28, 15);
      px(c, '#375953', 14, 15, 8, 23);
      px(c, '#375953', 30, 15, 8, 23);
      px(c, '#15803d', 13, 14, 9, 4);
      px(c, '#15803d', 30, 14, 9, 4);
      px(c, '#0f766e', 18, 36, 16, 8);
      px(c, '#5eead4', 22, 38, 8, 4);
      px(c, '#f472b6', 24, 34, 4, 3);
      px(c, '#2dd4bf', 24, 18, 4, 6);
    }
  } else if (propType === 'grave') {
    if (k === 0) {
      // Hexe Marie cursed witch cauldron & bone fetish poles
      px(c, '#1e1b2e', 17, 31, 18, 14);
      px(c, '#334155', 19, 29, 14, 4);
      px(c, '#7c3aed', 20, 26, 12, 4);
      px(c, '#c4b5fd', 23, 22, 5, 4);
      px(c, '#3b2416', 11, 14, 3, 34);
      px(c, '#3b2416', 38, 14, 3, 34);
      px(c, '#e2e8f0', 10, 11, 5, 5);
      px(c, '#e2e8f0', 37, 11, 5, 5);
    } else {
      // Ruined skeletal witch crypt altar with violet soul fire
      px(c, '#2e253b', 12, 36, 28, 14);
      px(c, '#3f3b52', 18, 14, 16, 24);
      px(c, '#5b5675', 21, 10, 10, 22);
      px(c, '#c4b5fd', 24, 18, 4, 10);
      px(c, '#f5d0fe', 25, 20, 2, 5);
      px(c, '#e2e8f0', 14, 43, 4, 4);
    }
  } else if (propType === 'mesa') {
    if (k === 0) {
      // Towering red sandstone mesa arch with Helms banner
      px(c, '#7c2d12', 8, 16, 10, 34);
      px(c, '#7c2d12', 34, 16, 10, 34);
      px(c, '#9a3412', 10, 8, 32, 12);
      px(c, '#c2410c', 14, 10, 22, 6);
      px(c, '#fb923c', 16, 10, 10, 2);
      px(c, '#475569', 25, 20, 2, 16);
      px(c, '#b91c1c', 22, 22, 8, 10);
    } else {
      // Helms dwarven-forged stone anvil & iron barricade
      px(c, '#44403c', 10, 36, 32, 14);
      px(c, '#292524', 18, 22, 16, 14);
      px(c, '#64748b', 14, 18, 24, 6);
      px(c, '#94a3b8', 17, 18, 14, 2);
      px(c, '#ea580c', 12, 30, 4, 5);
    }
  } else if (propType === 'garrison') {
    if (k === 0) {
      // Sausan commander armored war pavilion
      px(c, '#7f1d1d', 8, 20, 36, 28);
      px(c, '#991b1b', 14, 10, 24, 14);
      px(c, '#1c1917', 21, 31, 10, 17);
      px(c, '#fbbf24', 25, 6, 2, 6);
      px(c, '#475569', 10, 40, 32, 4);
    } else {
      // Sausan fortified stone siege bastion & banner
      px(c, '#334155', 10, 32, 32, 18);
      px(c, '#475569', 12, 26, 28, 8);
      px(c, '#1e293b', 18, 16, 16, 12);
      px(c, '#94a3b8', 20, 17, 10, 4);
      px(c, '#991b1b', 38, 14, 6, 14);
    }
  } else if (propType === 'mine') {
    if (k === 0) {
      // Timber mine shaft entrance & iron ore rails
      px(c, '#1c1917', 12, 16, 28, 34);
      px(c, '#451a03', 8, 14, 6, 36);
      px(c, '#451a03', 38, 14, 6, 36);
      px(c, '#78350f', 6, 10, 40, 6);
      px(c, '#64748b', 18, 42, 3, 8);
      px(c, '#64748b', 31, 42, 3, 8);
      px(c, '#fb923c', 24, 17, 4, 4);
    } else {
      // Mediah iron smelting furnace & slag anvil
      px(c, '#292524', 12, 24, 28, 26);
      px(c, '#44403c', 18, 10, 16, 16);
      px(c, '#ea580c', 20, 32, 12, 12);
      px(c, '#fde047', 23, 35, 6, 6);
      px(c, '#f97316', 24, 7, 4, 4);
    }
  } else if (propType === 'camp') {
    if (k === 0) {
      // Bashim red-clay tribal tent & brass war horn
      px(c, '#7c2d12', 10, 26, 32, 22);
      px(c, '#b45309', 14, 16, 24, 12);
      px(c, '#fbbf24', 16, 15, 20, 3);
      px(c, '#1c1917', 21, 34, 10, 14);
      px(c, '#d97706', 8, 20, 4, 26);
    } else {
      // Bashim carved sandstone centaur-banner arch
      px(c, '#9a6b3b', 10, 18, 8, 32);
      px(c, '#9a6b3b', 34, 18, 8, 32);
      px(c, '#c28e54', 8, 12, 36, 8);
      px(c, '#9f1239', 20, 20, 12, 14);
      px(c, '#fbbf24', 24, 23, 4, 6);
    }
  } else if (propType === 'dune') {
    if (k === 0) {
      // Gahaz Bandit canyon sandstone watchtower & black flag
      px(c, '#785a3a', 14, 20, 24, 30);
      px(c, '#9a6b3b', 16, 14, 20, 18);
      px(c, '#c28e54', 18, 15, 10, 6);
      px(c, '#1c1917', 22, 34, 8, 16);
      px(c, '#451a03', 34, 8, 3, 24);
      px(c, '#991b1b', 37, 9, 9, 8);
    } else {
      // Raided Valencia trade caravan wagon & silk chests
      px(c, '#573b26', 10, 28, 30, 14);
      px(c, '#9a6b3b', 12, 24, 24, 6);
      px(c, '#3f2a1b', 13, 38, 10, 10);
      px(c, '#3f2a1b', 31, 38, 10, 10);
      px(c, '#9f1239', 16, 18, 10, 7);
      px(c, '#fbbf24', 27, 20, 7, 6);
    }
  } else {
    // aakman
    if (k === 0) {
      // Towering Aakman glowing cyan-teal dimensional portal gate
      px(c, '#2e2544', 8, 12, 10, 38);
      px(c, '#2e2544', 34, 12, 10, 38);
      px(c, '#4b3b6b', 12, 8, 28, 9);
      px(c, '#0f766e', 18, 17, 16, 30);
      px(c, '#2dd4bf', 20, 19, 12, 26);
      px(c, '#ccfbf1', 23, 24, 6, 16);
    } else {
      // Levitating fractured Aakman cube-monolith on carved dais
      px(c, '#2e2544', 14, 40, 24, 10);
      px(c, '#3b2d54', 19, 10, 14, 24);
      px(c, '#4b3b6b', 21, 12, 10, 18);
      px(c, '#5fd6c4', 24, 16, 4, 10);
      px(c, '#5fd6c4', 20, 36, 12, 2);
      px(c, '#ffffff', 25, 19, 2, 4);
    }
  }
}

function drawPrimary(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 4;
  if (propType === 'meadow') {
    if (k === 0) {
      // Broad Balenos oak
      px(c, TRUNK_D, 15, 21, 4, 15);
      px(c, TRUNK_M, 16, 22, 1, 12);
      px(c, '#1e4d2b', 6, 9, 22, 14);
      px(c, '#2e7d32', 8, 6, 18, 13);
      px(c, '#65a30d', 10, 7, 10, 6);
      px(c, '#a3e635', 12, 8, 4, 2);
    } else if (k === 1) {
      // Wooden Velia farm cart & hay
      px(c, '#573b26', 7, 21, 20, 10);
      px(c, '#ca8a04', 9, 17, 14, 6);
      px(c, '#facc15', 11, 18, 8, 3);
      px(c, '#3f2a1b', 9, 29, 6, 7);
      px(c, '#3f2a1b', 19, 29, 6, 7);
    } else if (k === 2) {
      // Balenos dry-stone field wall & olive bush
      px(c, STONE_D, 6, 23, 22, 13);
      px(c, STONE_M, 8, 19, 18, 13);
      px(c, STONE_H, 10, 20, 8, 4);
      px(c, '#3f6212', 18, 16, 9, 7);
    } else {
      // Olvia/Velia grape barrels & wooden farm crate
      px(c, '#78350f', 7, 22, 8, 14);
      px(c, '#92400e', 17, 22, 9, 14);
      px(c, '#475569', 7, 26, 8, 1);
      px(c, '#b45309', 18, 24, 7, 10);
      px(c, '#ca8a04', 11, 16, 8, 7);
    }
  } else if (propType === 'crag') {
    if (k === 0) {
      // Jagged Wolf Hills granite spire
      px(c, '#3f3f46', 9, 16, 16, 20);
      px(c, '#52525b', 11, 9, 11, 21);
      px(c, '#71717a', 13, 10, 5, 10);
      px(c, '#a1a1aa', 14, 11, 2, 4);
    } else if (k === 1) {
      // Steel Imp spiked weapon rack & stolen iron crate
      px(c, '#451a03', 10, 13, 2, 23);
      px(c, '#451a03', 22, 13, 2, 23);
      px(c, '#78350f', 9, 18, 16, 3);
      px(c, '#94a3b8', 13, 10, 2, 18);
      px(c, '#94a3b8', 19, 11, 2, 17);
      px(c, '#52525b', 12, 27, 10, 9);
    } else if (k === 2) {
      // Rocky wolf-den boulder shelf
      px(c, '#27272a', 6, 20, 22, 16);
      px(c, '#52525b', 8, 15, 18, 13);
      px(c, '#09090b', 13, 25, 8, 11);
      px(c, '#94a3b8', 10, 16, 10, 3);
    } else {
      // Windblown Balenos highland pine
      px(c, TRUNK_D, 15, 22, 4, 14);
      px(c, '#365314', 7, 12, 19, 11);
      px(c, '#4d7c0f', 11, 9, 13, 8);
      px(c, '#84cc16', 14, 10, 6, 3);
    }
  } else if (propType === 'castle') {
    if (k === 0) {
      // Shattered fluted Cron column
      px(c, STONE_D, 11, 11, 12, 25);
      px(c, STONE_M, 12, 12, 8, 22);
      px(c, STONE_H, 13, 12, 3, 18);
      px(c, STONE_D, 8, 32, 18, 4);
    } else if (k === 1) {
      // Tattered Rebel Soldier war banner
      px(c, '#78350f', 16, 5, 2, 31);
      px(c, '#991b1b', 18, 7, 9, 16);
      px(c, '#dc2626', 19, 8, 6, 12);
      px(c, '#fbbf24', 20, 12, 3, 4);
    } else if (k === 2) {
      // Lit iron Cron brazier
      px(c, '#1e293b', 11, 22, 12, 14);
      px(c, '#475569', 10, 19, 14, 4);
      px(c, '#ea580c', 12, 12, 10, 7);
      px(c, '#fde047', 15, 14, 4, 4);
    } else {
      // Rebel Soldier wooden barricade & shields
      px(c, '#573b26', 6, 20, 22, 16);
      px(c, '#78350f', 8, 17, 18, 5);
      px(c, '#475569', 10, 22, 6, 11);
      px(c, '#991b1b', 18, 22, 6, 11);
    }
  } else if (propType === 'swamp') {
    if (k === 0) {
      // Gnarled bog cypress with hanging moss
      px(c, '#36261b', 15, 20, 4, 16);
      px(c, '#14532d', 6, 8, 22, 14);
      px(c, '#166534', 9, 6, 16, 10);
      px(c, '#22c55e', 7, 18, 2, 11);
      px(c, '#22c55e', 25, 18, 2, 10);
    } else if (k === 1) {
      // Swamp Fogan wooden reed totem & shield
      px(c, '#451a03', 14, 12, 6, 24);
      px(c, '#78350f', 15, 14, 4, 18);
      px(c, '#6ee7b7', 16, 16, 2, 2);
      px(c, '#15803d', 9, 18, 6, 8);
      px(c, '#fde047', 11, 21, 2, 2);
    } else if (k === 2) {
      // Marsh Naga stone-spear banner post
      px(c, '#1e3a2f', 14, 10, 4, 26);
      px(c, '#0f766e', 18, 12, 8, 14);
      px(c, '#5eead4', 20, 15, 3, 5);
    } else {
      // Sunken bog cypress stump & cattail reeds
      px(c, '#291d16', 11, 24, 12, 12);
      px(c, '#443022', 13, 22, 8, 4);
      px(c, '#15803d', 8, 14, 2, 20);
      px(c, '#78350f', 8, 12, 2, 4);
      px(c, '#166534', 23, 16, 2, 18);
    }
  } else if (propType === 'abbey') {
    if (k === 0) {
      // Broken Serendia monastery arch pillar
      px(c, '#292524', 9, 10, 5, 26);
      px(c, '#292524', 20, 10, 5, 26);
      px(c, '#44403c', 10, 8, 14, 5);
      px(c, '#78716c', 11, 9, 8, 2);
    } else if (k === 1) {
      // Crimson Zealot banner & skull standard
      px(c, '#1c1917', 16, 6, 2, 30);
      px(c, '#881337', 18, 8, 9, 17);
      px(c, '#e2e8f0', 15, 4, 4, 4);
      px(c, '#fb7185', 20, 13, 4, 5);
    } else if (k === 2) {
      // Cultist iron candelabra lantern post
      px(c, '#1c1917', 16, 8, 2, 28);
      px(c, '#44403c', 12, 8, 7, 2);
      px(c, '#be123c', 11, 10, 5, 6);
      px(c, '#fda4af', 12, 11, 3, 4);
    } else {
      // Weathered stone gargoyle pedestal
      px(c, '#292524', 11, 20, 12, 16);
      px(c, '#44403c', 12, 12, 10, 9);
      px(c, '#be123c', 14, 15, 2, 2);
      px(c, '#be123c', 18, 15, 2, 2);
    }
  } else if (propType === 'palisade') {
    if (k === 0) {
      // Spiked Biraghi wooden barricade
      for (let i = 0; i < 4; i++) {
        px(c, '#573b26', 8 + i * 5, 14 + (i % 2) * 3, 3, 22);
        px(c, '#7c5335', 9 + i * 5, 15 + (i % 2) * 3, 1, 18);
      }
      px(c, '#3f2a1b', 7, 25, 20, 3);
    } else if (k === 1) {
      // Bandit stolen barrel & strongbox stack
      px(c, '#78350f', 8, 24, 8, 12);
      px(c, '#92400e', 18, 24, 8, 12);
      px(c, '#b45309', 13, 15, 8, 10);
      px(c, '#fbbf24', 16, 19, 2, 2);
      px(c, '#475569', 8, 28, 8, 1);
    } else if (k === 2) {
      // Bandit watch stake & warning skull
      px(c, '#573b26', 16, 12, 2, 24);
      px(c, '#e2e8f0', 14, 7, 6, 6);
      px(c, '#0f172a', 15, 9, 1, 1);
      px(c, '#0f172a', 18, 9, 1, 1);
    } else {
      // Torn bandit camp lean-to tent
      px(c, '#573b26', 8, 18, 2, 18);
      px(c, '#78350f', 9, 16, 17, 16);
      px(c, '#92400e', 11, 18, 12, 10);
      px(c, '#1c1917', 16, 26, 6, 10);
    }
  } else if (propType === 'pine') {
    if (k === 0) {
      // Layered Calpheon highland spruce
      px(c, TRUNK_D, 15, 27, 4, 9);
      for (let tier = 0; tier < 3; tier++) {
        const y0 = 6 + tier * 7;
        const w0 = 9 + tier * 5;
        px(c, '#134e4a', 17 - w0 / 2, y0, w0, 8);
        px(c, '#0f766e', 19 - w0 / 2, y0, w0 - 5, 5);
      }
    } else if (k === 1) {
      // Mansha spiked log snare trap barricade
      px(c, TRUNK_D, 6, 24, 22, 6);
      px(c, '#78350f', 8, 25, 18, 3);
      px(c, '#e7e5e4', 9, 18, 2, 7);
      px(c, '#e7e5e4', 16, 17, 2, 8);
      px(c, '#e7e5e4', 23, 18, 2, 7);
    } else if (k === 2) {
      // Mossy Calpheon forest boulder
      px(c, STONE_D, 8, 20, 18, 16);
      px(c, STONE_M, 9, 18, 14, 13);
      px(c, '#15803d', 9, 18, 11, 4);
      px(c, '#4ade80', 11, 17, 5, 2);
    } else {
      // Mansha javelin & wooden shield rack
      px(c, TRUNK_D, 11, 16, 2, 20);
      px(c, TRUNK_D, 21, 16, 2, 20);
      px(c, '#78350f', 10, 18, 14, 10);
      px(c, '#b45309', 12, 20, 10, 6);
      px(c, '#cbd5e1', 15, 8, 2, 12);
      px(c, '#cbd5e1', 19, 9, 2, 11);
    }
  } else if (propType === 'lake') {
    if (k === 0) {
      // Catfishman wooden dock pilings & net rope
      px(c, '#5c3d28', 10, 15, 4, 21);
      px(c, '#5c3d28', 20, 18, 4, 18);
      px(c, '#a16207', 13, 21, 8, 2);
      px(c, '#854d0e', 11, 16, 2, 16);
      px(c, '#15803d', 10, 32, 4, 3);
    } else if (k === 1) {
      // Tall lakeside cattails & lantern post
      px(c, '#15803d', 10, 14, 2, 22);
      px(c, '#166534', 14, 11, 2, 25);
      px(c, '#78350f', 14, 10, 2, 4);
      px(c, '#5c3d28', 19, 18, 2, 18);
      px(c, '#f59e0b', 18, 14, 5, 5);
      px(c, '#fef08a', 19, 15, 3, 3);
    } else if (k === 2) {
      // Mossy lakeside limestone boulder & lotus
      px(c, '#293d3a', 7, 23, 20, 13);
      px(c, '#42615b', 9, 20, 14, 11);
      px(c, '#15803d', 10, 20, 10, 4);
      px(c, '#4ade80', 12, 19, 5, 2);
      px(c, '#f472b6', 22, 31, 3, 3);
    } else {
      // Catfishman wooden totem & reed clump
      px(c, '#4a3121', 13, 12, 8, 24);
      px(c, '#784c30', 14, 13, 6, 19);
      px(c, '#2dd4bf', 15, 16, 2, 2);
      px(c, '#2dd4bf', 18, 16, 2, 2);
      px(c, '#15803d', 9, 24, 3, 12);
    }
  } else if (propType === 'grave') {
    if (k === 0) {
      // Gnarled dead Calpheon witchwood tree with charm
      px(c, '#2e253b', 15, 15, 4, 21);
      px(c, '#2e253b', 9, 12, 7, 3);
      px(c, '#2e253b', 18, 10, 7, 3);
      px(c, '#4c3d63', 16, 16, 1, 16);
      px(c, '#c4b5fd', 10, 15, 2, 4);
    } else if (k === 1) {
      // Crooked Hexe wooden scarecrow totem
      px(c, '#451a03', 16, 11, 2, 25);
      px(c, '#451a03', 9, 16, 16, 2);
      px(c, '#5b5675', 14, 8, 6, 6);
      px(c, '#7c3aed', 15, 10, 1, 1);
      px(c, '#7c3aed', 18, 10, 1, 1);
      px(c, '#3f2a1b', 13, 18, 8, 10);
    } else if (k === 2) {
      // Mossy Hexe Sanctuary gravestone
      px(c, '#3f3b52', 11, 17, 12, 19);
      px(c, '#5b5675', 12, 14, 10, 17);
      px(c, '#c4b5fd', 16, 19, 2, 7);
      px(c, '#c4b5fd', 14, 21, 6, 2);
    } else {
      // Bone & skull fetish pile
      px(c, '#2e253b', 8, 25, 18, 11);
      px(c, '#e2e8f0', 11, 21, 5, 5);
      px(c, '#cbd5e1', 18, 22, 5, 4);
      px(c, '#a855f7', 15, 17, 3, 4);
    }
  } else if (propType === 'mesa') {
    if (k === 0) {
      // Helms Post red sandstone spire
      px(c, '#7c2d12', 10, 12, 14, 24);
      px(c, '#9a3412', 12, 6, 10, 24);
      px(c, '#c2410c', 13, 8, 5, 12);
    } else if (k === 1) {
      // Helms rusted iron mace & shield rack
      px(c, '#451a03', 10, 13, 2, 23);
      px(c, '#451a03', 22, 13, 2, 23);
      px(c, '#78350f', 9, 17, 16, 2);
      px(c, '#64748b', 13, 19, 6, 11);
      px(c, '#94a3b8', 19, 14, 3, 14);
    } else if (k === 2) {
      // Fractured Helms Golem quarry stone monolith
      px(c, '#292524', 9, 16, 16, 20);
      px(c, '#57534e', 11, 13, 12, 18);
      px(c, '#ea580c', 14, 19, 2, 2);
      px(c, '#ea580c', 18, 19, 2, 2);
    } else {
      // Stratified canyon hoodoo & timber beam
      px(c, '#7c2d12', 12, 26, 10, 10);
      px(c, '#9a3412', 14, 16, 6, 10);
      px(c, '#c2410c', 10, 11, 14, 6);
    }
  } else if (propType === 'garrison') {
    if (k === 0) {
      // Sausan heavy iron cannon
      px(c, '#78350f', 9, 27, 16, 7);
      px(c, '#1e293b', 10, 20, 15, 7);
      px(c, '#475569', 12, 21, 9, 2);
      px(c, '#0f172a', 8, 29, 5, 6);
    } else if (k === 1) {
      // Sausan armored canvas war tent
      px(c, '#7f1d1d', 6, 16, 22, 20);
      px(c, '#991b1b', 9, 11, 16, 19);
      px(c, '#1c1917', 15, 23, 4, 13);
      px(c, '#fbbf24', 16, 9, 2, 3);
    } else if (k === 2) {
      // Iron Sausan war standard
      px(c, '#334155', 16, 6, 2, 30);
      px(c, '#991b1b', 18, 7, 10, 12);
      px(c, '#fdba74', 20, 10, 4, 5);
    } else {
      // Barricade shield wall
      px(c, '#334155', 7, 18, 20, 18);
      px(c, '#475569', 9, 20, 16, 12);
      px(c, '#991b1b', 14, 22, 6, 8);
    }
  } else if (propType === 'mine') {
    if (k === 0) {
      // Timber mine support frame
      px(c, '#451a03', 8, 12, 4, 24);
      px(c, '#451a03', 22, 12, 4, 24);
      px(c, '#78350f', 7, 10, 20, 4);
      px(c, '#fb923c', 16, 14, 2, 4);
    } else if (k === 1) {
      // Ore cart with glowing iron/amber ore
      px(c, '#334155', 8, 22, 18, 10);
      px(c, '#1e293b', 10, 32, 3, 4);
      px(c, '#1e293b', 21, 32, 3, 4);
      px(c, '#ea580c', 10, 17, 14, 5);
      px(c, '#fde047', 14, 16, 5, 3);
    } else if (k === 2) {
      // Rhutum spiked iron quarry barricade
      px(c, '#292524', 7, 22, 20, 14);
      px(c, '#64748b', 9, 14, 3, 12);
      px(c, '#64748b', 16, 13, 3, 13);
      px(c, '#64748b', 22, 15, 3, 11);
    } else {
      // Dark iron & amber ore vein boulder
      px(c, '#292524', 10, 26, 14, 10);
      px(c, '#ea580c', 12, 14, 5, 14);
      px(c, '#f97316', 18, 11, 5, 17);
      px(c, '#fde047', 19, 13, 2, 7);
    }
  } else if (propType === 'camp') {
    if (k === 0) {
      // Bashim brass spear & shield rack
      px(c, '#78350f', 10, 14, 2, 22);
      px(c, '#78350f', 22, 14, 2, 22);
      px(c, '#b45309', 9, 18, 16, 2);
      px(c, '#fbbf24', 13, 19, 7, 10);
      px(c, '#d97706', 19, 10, 2, 18);
    } else if (k === 1) {
      // Bashim desert campfire & brass pot
      px(c, '#78350f', 10, 30, 14, 5);
      px(c, '#ea580c', 12, 21, 10, 9);
      px(c, '#fde047', 15, 23, 4, 5);
    } else if (k === 2) {
      // Bashim carved sandstone pillar with tribal band
      px(c, '#9a6b3b', 11, 12, 12, 24);
      px(c, '#c28e54', 13, 14, 8, 18);
      px(c, '#9f1239', 12, 19, 10, 3);
      px(c, '#fbbf24', 15, 15, 4, 2);
    } else {
      // Bashim tribal war standard
      px(c, '#78350f', 16, 8, 2, 28);
      px(c, '#9f1239', 18, 10, 8, 13);
      px(c, '#fbbf24', 20, 13, 3, 4);
    }
  } else if (propType === 'dune') {
    if (k === 0) {
      // Gahaz tattered crimson-black bandit tent
      px(c, '#451a03', 8, 16, 2, 20);
      px(c, '#7f1d1d', 9, 14, 18, 18);
      px(c, '#1c1917', 16, 24, 7, 12);
      px(c, '#fbbf24', 14, 15, 6, 2);
    } else if (k === 1) {
      // Wind-carved Valencia canyon sandstone rib
      px(c, '#9a6b3b', 9, 16, 16, 20);
      px(c, '#c28e54', 11, 11, 12, 20);
      px(c, '#fde68a', 13, 12, 5, 4);
    } else if (k === 2) {
      // Gahaz curved blade & shield rack
      px(c, '#451a03', 10, 15, 2, 21);
      px(c, '#451a03', 22, 15, 2, 21);
      px(c, '#78350f', 9, 19, 16, 2);
      px(c, '#e2e8f0', 14, 11, 2, 14);
      px(c, '#991b1b', 17, 20, 5, 9);
    } else {
      // Stolen Valencia trade crates & water casks
      px(c, '#78350f', 8, 22, 9, 14);
      px(c, '#9a6b3b', 18, 24, 9, 12);
      px(c, '#9f1239', 12, 15, 9, 8);
      px(c, '#fbbf24', 15, 17, 3, 3);
    }
  } else {
    // aakman
    if (k === 0) {
      // Floating Aakman crystal obelisk
      px(c, '#3b2d54', 11, 28, 12, 8);
      px(c, '#1e1b4b', 12, 7, 10, 17);
      px(c, '#2dd4bf', 15, 9, 4, 13);
      px(c, '#e0f2fe', 16, 11, 2, 6);
    } else if (k === 1) {
      // Carved ancient rune pillar
      px(c, '#33294a', 10, 10, 14, 26);
      px(c, '#4b3b6b', 11, 11, 10, 22);
      px(c, '#5fd6c4', 15, 14, 4, 2);
      px(c, '#5fd6c4', 16, 16, 2, 10);
    } else if (k === 2) {
      // Ancient power conduit orb
      px(c, '#33294a', 11, 22, 12, 14);
      px(c, '#0d9488', 11, 11, 12, 10);
      px(c, '#5fd6c4', 14, 13, 6, 5);
      px(c, '#ffffff', 16, 14, 2, 2);
    } else {
      // Broken Aakman blackstone dais
      px(c, '#2e2544', 8, 24, 18, 12);
      px(c, '#4b3b6b', 11, 16, 12, 10);
      px(c, '#2dd4bf', 14, 19, 6, 2);
    }
  }
}

function drawCompanion(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 3;
  if (propType === 'meadow' || propType === 'swamp' || propType === 'pine') {
    const dark = propType === 'swamp' ? '#14532d' : propType === 'pine' ? '#0f3f3c' : '#1e4d2b';
    const mid = propType === 'swamp' ? '#22c55e' : propType === 'pine' ? '#0f766e' : '#4d7c0f';
    const hi = propType === 'swamp' ? '#6ee7b7' : propType === 'pine' ? '#2dd4bf' : '#a3e635';
    if (k === 0) {
      // Leafy shrub
      px(c, dark, 5, 11, 12, 9);
      px(c, mid, 7, 9, 8, 8);
      px(c, hi, 9, 10, 4, 3);
    } else if (k === 1) {
      // Cut stump
      px(c, TRUNK_D, 7, 13, 8, 7);
      px(c, '#b45309', 8, 12, 6, 3);
      px(c, mid, 6, 18, 4, 3);
    } else {
      // Mossy small rock
      px(c, STONE_D, 6, 14, 10, 7);
      px(c, STONE_M, 7, 12, 7, 6);
      px(c, mid, 7, 12, 5, 2);
    }
  } else if (propType === 'castle' || propType === 'abbey' || propType === 'grave') {
    if (k === 0) {
      // Ruined stone rubble pile
      px(c, '#334155', 5, 14, 12, 7);
      px(c, '#475569', 7, 11, 7, 6);
      px(c, '#94a3b8', 9, 12, 3, 2);
    } else if (k === 1) {
      // Small grave / memorial marker
      px(c, '#3f3b52', 8, 10, 6, 11);
      px(c, '#64748b', 9, 11, 4, 8);
      px(c, propType === 'abbey' ? '#f43f5e' : propType === 'grave' ? '#c4b5fd' : '#fbbf24', 10, 13, 2, 2);
    } else {
      // Iron skull / lantern urn
      px(c, '#1e293b', 8, 13, 6, 8);
      px(c, propType === 'abbey' ? '#fb7185' : propType === 'grave' ? '#a855f7' : '#f97316', 9, 9, 4, 4);
    }
  } else if (propType === 'palisade' || propType === 'garrison' || propType === 'mine') {
    if (k === 0) {
      // Single supply barrel
      px(c, '#78350f', 7, 11, 8, 10);
      px(c, '#b45309', 8, 12, 6, 7);
      px(c, '#475569', 7, 15, 8, 1);
    } else if (k === 1) {
      // Small wooden crate
      px(c, '#573b26', 6, 12, 10, 9);
      px(c, '#92400e', 7, 13, 8, 7);
      px(c, '#451a03', 7, 16, 8, 1);
    } else {
      // Ore/rubble chunk
      px(c, '#292524', 6, 14, 10, 7);
      px(c, propType === 'mine' ? '#f97316' : '#64748b', 9, 12, 4, 4);
    }
  } else if (propType === 'camp' || propType === 'dune') {
    if (k === 0) {
      // Desert scrub bush
      px(c, '#3f6212', 6, 12, 10, 8);
      px(c, '#84a955', 8, 10, 6, 5);
    } else if (k === 1) {
      // Clay jar
      px(c, '#9a3412', 8, 12, 6, 9);
      px(c, '#d97706', 9, 10, 4, 3);
    } else {
      // Sandstone rock
      px(c, '#785a3a', 6, 14, 10, 7);
      px(c, '#c28e54', 7, 12, 7, 5);
    }
  } else if (propType === 'aakman') {
    if (k === 0) {
      // Small teal rune shard
      px(c, '#33294a', 8, 14, 6, 7);
      px(c, '#2dd4bf', 9, 8, 4, 7);
      px(c, '#e0f2fe', 10, 10, 2, 3);
    } else if (k === 1) {
      // Broken ancient stone cube
      px(c, '#2e2544', 6, 13, 10, 8);
      px(c, '#5fd6c4', 9, 15, 4, 2);
    } else {
      // Floating glowing mote pedestal
      px(c, '#3b2d54', 8, 14, 6, 7);
      px(c, '#5fd6c4', 9, 9, 4, 3);
    }
  } else {
    // crag / mesa / lake
    if (k === 0) {
      px(c, propType === 'mesa' ? '#7c2d12' : propType === 'lake' ? '#293d3a' : '#334155', 6, 13, 10, 8);
      px(c, propType === 'mesa' ? '#c2410c' : propType === 'lake' ? '#15803d' : '#64748b', 8, 11, 6, 5);
    } else if (k === 1) {
      px(c, propType === 'lake' ? '#5c3d28' : '#52525b', 8, 11, 6, 10);
      px(c, propType === 'lake' ? '#a16207' : '#94a3b8', 9, 12, 4, 4);
    } else {
      px(c, propType === 'lake' ? '#166534' : '#475569', 7, 14, 9, 7);
      px(c, propType === 'mesa' ? '#b45309' : propType === 'lake' ? '#f472b6' : '#84cc16', 9, 12, 4, 3);
    }
  }
}

function drawShore(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 2;
  if (propType === 'mesa' || propType === 'mine') {
    if (k === 0) {
      // Helms / Mine iron-vein quarry rock
      px(c, '#292524', 7, 17, 10, 6);
      px(c, '#57534e', 9, 12, 5, 7);
      px(c, '#b45309', 10, 14, 3, 2);
    } else {
      // Weathered sandstone & iron rubble
      px(c, '#44403c', 6, 15, 12, 8);
      px(c, '#78350f', 9, 16, 6, 3);
    }
  } else if (propType === 'lake') {
    if (k === 0) {
      // Kaia tall reeds & blooming pink lotus
      px(c, '#15803d', 8, 9, 2, 14);
      px(c, '#166534', 12, 7, 2, 16);
      px(c, '#22c55e', 15, 11, 2, 12);
      px(c, '#78350f', 12, 6, 2, 4);
      px(c, '#f472b6', 15, 17, 3, 3);
    } else {
      // Mossy Kaia shoreline boulder
      px(c, '#243b38', 6, 16, 12, 7);
      px(c, '#42615b', 7, 14, 9, 6);
      px(c, '#15803d', 8, 14, 6, 3);
      px(c, '#5eead4', 13, 19, 3, 2);
    }
  } else if (propType === 'aakman') {
    if (k === 0) {
      // Mana basin crystal cluster
      px(c, '#0d9488', 9, 11, 4, 11);
      px(c, '#5fd6c4', 14, 13, 3, 9);
      px(c, '#ffffff', 10, 12, 2, 3);
    } else {
      // Ancient basin rim stone
      px(c, '#2e2544', 6, 16, 12, 7);
      px(c, '#2dd4bf', 8, 17, 7, 2);
    }
  } else {
    // Cattails / marsh reeds & mossy shore boulder
    if (k === 0) {
      px(c, '#15803d', 8, 10, 2, 13);
      px(c, '#166534', 12, 8, 2, 15);
      px(c, '#15803d', 15, 12, 2, 11);
      px(c, '#78350f', 12, 7, 2, 4);
      if (propType === 'swamp') px(c, '#6ee7b7', 8, 9, 2, 2);
    } else {
      px(c, STONE_D, 6, 16, 12, 7);
      px(c, STONE_M, 7, 14, 9, 6);
      px(c, '#15803d', 7, 14, 6, 3);
    }
  }
}

function drawRoadside(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 2;
  if (propType === 'meadow' || propType === 'pine' || propType === 'lake' || propType === 'camp') {
    if (k === 0) {
      // Wooden directional signpost
      px(c, TRUNK_D, 11, 7, 2, 18);
      px(c, '#92400e', 6, 9, 11, 4);
      px(c, '#b45309', 7, 15, 10, 3);
    } else {
      // Warm road lantern post
      px(c, '#1e293b', 11, 8, 2, 17);
      px(c, '#475569', 9, 8, 6, 2);
      px(c, '#f59e0b', 13, 10, 4, 4);
      px(c, '#fef08a', 14, 11, 2, 2);
    }
  } else if (propType === 'castle' || propType === 'abbey' || propType === 'grave' || propType === 'garrison') {
    if (k === 0) {
      // Stone mile-marker / lantern bollard
      px(c, STONE_D, 9, 12, 6, 13);
      px(c, STONE_M, 10, 11, 4, 11);
      px(c, propType === 'grave' ? '#a855f7' : propType === 'abbey' ? '#f43f5e' : '#fb923c', 11, 13, 2, 3);
    } else {
      // Iron torch sconce
      px(c, '#1c1917', 11, 10, 2, 15);
      px(c, '#ea580c', 10, 6, 4, 4);
      px(c, '#fde047', 11, 7, 2, 2);
    }
  } else if (propType === 'aakman') {
    if (k === 0) {
      // Rune waystone
      px(c, '#2e2544', 9, 11, 6, 14);
      px(c, '#5fd6c4', 11, 14, 2, 6);
    } else {
      // Floating guide prism
      px(c, '#33294a', 10, 18, 4, 7);
      px(c, '#2dd4bf', 10, 9, 4, 6);
    }
  } else {
    // crag / swamp / palisade / mesa / mine / dune
    if (k === 0) {
      // Road torch / warning stake
      px(c, '#573b26', 11, 9, 2, 16);
      px(c, '#f97316', 10, 6, 4, 4);
      px(c, '#fde047', 11, 7, 2, 2);
    } else {
      // Roadside supply crate & stone
      px(c, '#78350f', 7, 15, 7, 8);
      px(c, '#b45309', 8, 16, 5, 5);
      px(c, '#475569', 14, 18, 4, 5);
    }
  }
}

function drawScatter(c: CanvasRenderingContext2D, propType: string, v: number): void {
  const k = v % 4;
  if (propType === 'meadow' || propType === 'swamp' || propType === 'pine') {
    const g1 = propType === 'swamp' ? '#15803d' : propType === 'pine' ? '#0f766e' : '#3f6212';
    const g2 = propType === 'swamp' ? '#4ade80' : propType === 'pine' ? '#2dd4bf' : '#84cc16';
    if (k === 0) {
      // Grass tuft
      px(c, g1, 4, 7, 6, 3);
      px(c, g2, 5, 5, 2, 3);
      px(c, g2, 8, 6, 2, 2);
    } else if (k === 1) {
      // Wildflower / mushroom patch
      px(c, g1, 4, 7, 6, 3);
      px(c, propType === 'swamp' ? '#6ee7b7' : '#fde047', 5, 5, 2, 2);
      px(c, propType === 'pine' ? '#93c5fd' : '#fb7185', 8, 6, 2, 2);
    } else if (k === 2) {
      // Pebble trio
      px(c, '#334155', 4, 7, 4, 3);
      px(c, '#64748b', 5, 6, 2, 2);
      px(c, '#475569', 9, 8, 2, 2);
    } else {
      // Fallen twig & clover
      px(c, TRUNK_D, 4, 8, 6, 2);
      px(c, g2, 7, 6, 3, 2);
    }
  } else if (propType === 'castle' || propType === 'abbey' || propType === 'grave') {
    if (k === 0) {
      px(c, '#334155', 4, 7, 5, 3);
      px(c, '#64748b', 5, 6, 3, 2);
    } else if (k === 1) {
      px(c, '#475569', 3, 8, 7, 2);
      px(c, propType === 'abbey' ? '#fb7185' : propType === 'grave' ? '#c4b5fd' : '#4d7c0f', 6, 6, 2, 2);
    } else if (k === 2) {
      px(c, '#1e293b', 5, 7, 4, 3);
      px(c, '#94a3b8', 6, 6, 2, 1);
    } else {
      // Bone / masonry shard
      px(c, '#cbd5e1', 4, 8, 5, 2);
      px(c, '#475569', 9, 7, 2, 2);
    }
  } else if (propType === 'dune' || propType === 'camp') {
    if (k === 0) {
      // Sandstone pebbles
      px(c, '#785a3a', 4, 8, 5, 2);
      px(c, '#fde68a', 5, 7, 2, 1);
    } else if (k === 1) {
      // Dry desert scrub tuft
      px(c, '#713f12', 4, 8, 6, 2);
      px(c, '#854d0e', 5, 6, 4, 2);
    } else if (k === 2) {
      // Broken clay shard
      px(c, '#9a3412', 4, 7, 4, 3);
      px(c, '#d97706', 8, 8, 2, 2);
    } else {
      // Bleached desert bone fragment
      px(c, '#d6d3d1', 5, 8, 4, 2);
    }
  } else if (propType === 'aakman') {
    if (k === 0 || k === 2) {
      px(c, '#33294a', 4, 7, 5, 3);
      px(c, '#5fd6c4', 6, 7, 2, 2);
    } else {
      px(c, '#4b3b6b', 4, 8, 6, 2);
      px(c, '#99f6e4', 5, 6, 2, 2);
    }
  } else {
    // crag / palisade / lake / mesa / garrison / mine
    if (k === 0) {
      px(c, propType === 'lake' ? '#166534' : '#292524', 4, 7, 5, 3);
      px(c, propType === 'lake' ? '#4ade80' : '#57534e', 5, 6, 3, 2);
    } else if (k === 1) {
      px(c, propType === 'lake' ? '#f472b6' : propType === 'mesa' ? '#b45309' : propType === 'mine' ? '#d97706' : '#64748b', 5, 7, 3, 3);
    } else if (k === 2) {
      px(c, propType === 'lake' ? '#375953' : '#44403c', 3, 8, 7, 2);
    } else {
      px(c, propType === 'lake' ? '#15803d' : '#52525b', 5, 7, 4, 3);
      px(c, propType === 'lake' ? '#5eead4' : '#a1a1aa', 6, 6, 2, 1);
    }
  }
}

export function getPropSprite(
  propType: string,
  tier: PropTier,
  variant: number,
  _theme: SpotTheme,
): PropEntry {
  const key = `${propType}_${tier}_${variant}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  let W = 34;
  let H = 40;
  let baseScale = 1.9;
  let hasShadow = true;

  if (tier === 'landmark') {
    W = 52;
    H = 56;
    baseScale = 1.85;
  } else if (tier === 'primary') {
    W = 34;
    H = 40;
    baseScale = 1.9;
  } else if (tier === 'companion') {
    W = 22;
    H = 24;
    baseScale = 1.75;
  } else if (tier === 'shore' || tier === 'roadside') {
    W = 24;
    H = 28;
    baseScale = 1.8;
  } else {
    W = 14;
    H = 12;
    baseScale = 1.65;
    hasShadow = false;
  }

  const [cv, c] = mkCvs(W, H);
  if (tier === 'landmark') drawLandmark(c, propType, variant);
  else if (tier === 'primary') drawPrimary(c, propType, variant);
  else if (tier === 'companion') drawCompanion(c, propType, variant);
  else if (tier === 'shore') drawShore(c, propType, variant);
  else if (tier === 'roadside') drawRoadside(c, propType, variant);
  else drawScatter(c, propType, variant);

  if (tier === 'scatter') {
    outlineSpriteFast(cv, c, 12, 10, 18);
  } else {
    outlineSpriteFast(cv, c, 14, 11, 22);
  }

  const entry: PropEntry = {
    cv,
    ax: Math.round(W * 0.5),
    fy: tier === 'scatter' ? H - 2 : H - 4,
    baseScale,
    hasShadow,
  };
  propCache.set(key, entry);
  return entry;
}

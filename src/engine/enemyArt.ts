import type { EnemyRole } from '../types/game';

interface ToneRamp {
  d2: string;
  d1: string;
  m: string;
  l1: string;
  l2: string;
}

function R(x: CanvasRenderingContext2D, c: string, a: number, b: number, w = 1, h = 1): void {
  x.fillStyle = c;
  x.fillRect(a | 0, b | 0, w | 0, h | 0);
}

function L(
  x: CanvasRenderingContext2D,
  c: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t = 1,
): void {
  x0 |= 0;
  y0 |= 0;
  x1 |= 0;
  y1 |= 0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    R(x, c, x0, y0, t, t);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}

function disc(x: CanvasRenderingContext2D, c: string, cx: number, cy: number, r: number): void {
  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      if (i * i + j * j <= r * r + r * 0.5) R(x, c, cx + i, cy + j, 1, 1);
    }
  }
}

function DR(x: CanvasRenderingContext2D, c1: string, c2: string, ax: number, ay: number, w: number, h: number): void {
  R(x, c1, ax, ay, w, h);
  x.fillStyle = c2;
  for (let j = 0; j < h; j++) {
    for (let i = j & 1; i < w; i += 2) {
      x.fillRect(ax + i, ay + j, 1, 1);
    }
  }
}

function pal(hex: string): ToneRamp {
  const clean = hex.startsWith('#') ? hex : '#64748b';
  const n = parseInt(clean.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const cl = (v: number) => Math.max(0, Math.min(255, v | 0));
  const c = (rr: number, gg: number, bb: number) => `rgb(${cl(rr)},${cl(gg)},${cl(bb)})`;
  return {
    d2: c(r * 0.46, g * 0.43, b * 0.54 + 8),
    d1: c(r * 0.72, g * 0.69, b * 0.78 + 5),
    m: clean,
    l1: c(r * 1.18 + 14, g * 1.15 + 10, b * 1.08 + 4),
    l2: c(r * 1.38 + 26, g * 1.33 + 22, b * 1.2 + 10),
  };
}

function drawRoleWeapon(
  x: CanvasRenderingContext2D,
  role: EnemyRole,
  hx: number,
  hy: number,
  ox: number,
  oy: number,
  atk: boolean,
  accent: string,
  metal = '#cbd5e1',
  wood = '#78350f',
): void {
  if (role === 'archer') {
    const bx = hx + 2;
    const by = hy - 2;
    L(x, wood, bx - 1, by - 14, bx + 4, by - 5, 2);
    L(x, wood, bx + 4, by - 5, bx + 4, by + 5, 2);
    L(x, wood, bx + 4, by + 5, bx - 1, by + 14, 2);
    L(x, '#e2e8f0', bx - 1, by - 14, atk ? bx - 5 : bx - 1, by, 1);
    L(x, '#e2e8f0', atk ? bx - 5 : bx - 1, by, bx - 1, by + 14, 1);
    if (atk) {
      L(x, '#fde68a', bx - 5, by, bx + 16, by, 2);
      R(x, accent, bx + 14, by - 1, 4, 3);
    }
    return;
  }

  if (role === 'caster') {
    const sx = atk ? hx + 7 : hx + 3;
    const sy = atk ? hy - 18 : hy - 22;
    L(x, wood, hx - 1, hy + 10, sx, sy, 2);
    disc(x, accent, sx, sy - 2, atk ? 4 : 3);
    R(x, '#ffffff', sx - 1, sy - 3, 2, 2);
    return;
  }

  if (role === 'bruiser') {
    // Heavy shield on off-hand + massive maul/axe on main hand
    DR(x, '#334155', '#475569', ox - 3, oy - 8, 8, 13);
    R(x, accent, ox - 1, oy - 4, 4, 5);
    const tx = atk ? hx + 14 : hx + 5;
    const ty = atk ? hy + 2 : hy - 18;
    L(x, wood, hx, hy, tx, ty, 2);
    R(x, metal, tx - 3, ty - 4, 7, 7);
    R(x, accent, tx - 1, ty - 2, 3, 3);
    return;
  }

  if (role === 'charger') {
    // Dual forward blades/claws
    const tx = atk ? hx + 16 : hx + 9;
    const ty = atk ? hy - 1 : hy - 10;
    L(x, metal, hx, hy, tx, ty, 2);
    L(x, '#ffffff', hx + 1, hy, tx, ty, 1);
    L(x, metal, ox, oy, ox + (atk ? 11 : 6), oy - (atk ? 3 : 9), 2);
    return;
  }

  // Skirmisher: curved blade or spear
  const tx = atk ? hx + 14 : hx + 7;
  const ty = atk ? hy - 3 : hy - 15;
  L(x, metal, hx, hy, tx, ty, 2);
  R(x, accent, hx - 1, hy - 1, 3, 3);
}

function drawHumanoidFrame(
  x: CanvasRenderingContext2D,
  opts: {
    skin: string;
    armor: string;
    pants: string;
    boots: string;
    accent: string;
    f: number;
    p: number;
    bulk?: number;
    cape?: string | null;
    eye?: string;
    headFn: (x: CanvasRenderingContext2D, lx: number, dy: number) => void;
    role: EnemyRole;
    atk: boolean;
    customWeapon?: (x: CanvasRenderingContext2D, hx: number, hy: number, ox: number, oy: number) => void;
  },
): void {
  const { skin, armor, pants, boots, accent, f, p, role, atk } = opts;
  const bulk = opts.bulk || 0;
  const ar = pal(armor);
  const pn = pal(pants);
  const bt = pal(boots);
  const lx = p === 1 ? -2 : p >= 2 ? 3 : 0;
  const dy = p === 1 ? 1 : p >= 2 ? 2 : 0;
  const legSpread = p >= 2 ? 4 : f ? 2 : 0;

  if (opts.cape) {
    const cp = pal(opts.cape);
    DR(x, cp.d2, cp.d1, 13 + lx - bulk, 20 + dy, 9 + bulk, 24);
    R(x, cp.m, 15 + lx - bulk, 22 + dy, 5, 16);
  }

  // Back leg & Front leg
  R(x, pn.d2, 21 - legSpread, 39 + dy, 5 + (bulk >> 1), 11);
  R(x, bt.d2, 20 - legSpread, 49 + dy, 6 + (bulk >> 1), 12);
  R(x, '#09090b', 19 - legSpread, 60 + dy, 7 + (bulk >> 1), 3);

  R(x, pn.d1, 29 + legSpread, 39 + dy, 5 + (bulk >> 1), 11);
  R(x, bt.m, 29 + legSpread, 49 + dy, 6 + (bulk >> 1), 12);
  R(x, '#09090b', 29 + legSpread, 60 + dy, 8 + (bulk >> 1), 3);

  // Torso
  const tw = 16 + bulk * 2;
  const tx = 20 + lx - bulk;
  DR(x, ar.d1, ar.m, tx, 22 + dy, tw, 18);
  R(x, ar.l1, tx + 2, 23 + dy, Math.max(4, tw - 6), 6);
  R(x, '#1c1917', tx, 36 + dy, tw, 3);
  R(x, accent, 26 + lx, 36 + dy, 4, 3);

  // Pauldrons for bruisers/chargers
  if (role === 'bruiser' || role === 'charger' || bulk > 0) {
    R(x, ar.d2, tx - 3, 20 + dy, 6, 7);
    R(x, ar.l1, tx - 2, 21 + dy, 4, 3);
    R(x, ar.d2, tx + tw - 3, 20 + dy, 6, 7);
    R(x, accent, tx + tw - 2, 21 + dy, 4, 2);
  }

  // Off-hand arm
  const ox = 17 + lx - bulk;
  const oy = atk && role === 'charger' ? 28 + dy : 34 + dy;
  R(x, ar.d2, ox, 23 + dy, 4, 8);
  R(x, skin, ox, oy - 2, 4, 4);

  // Head
  opts.headFn(x, lx, dy);

  // Front weapon arm
  let hx = 36 + lx + bulk;
  let hy = 33 + dy;
  if (p === 1) {
    R(x, ar.m, 30 + lx + bulk, 21 + dy, 5, 5);
    R(x, skin, 26 + lx + bulk, 17 + dy, 4, 4);
    hx = 27 + lx + bulk;
    hy = 18 + dy;
  } else if (p >= 2) {
    R(x, ar.m, 34 + lx + bulk, 23 + dy, 6, 4);
    R(x, ar.l1, 39 + lx + bulk, 23 + dy, 5, 4);
    R(x, skin, 43 + lx + bulk, 23 + dy, 4, 4);
    hx = 45 + lx + bulk;
    hy = 24 + dy;
  } else {
    R(x, ar.m, 34 + lx + bulk, 23 + dy, 4, 8);
    R(x, skin, hx - 1, hy - 2, 4, 4);
  }

  if (opts.customWeapon) {
    opts.customWeapon(x, hx, hy, ox + 1, oy);
  } else {
    drawRoleWeapon(x, role, hx, hy, ox + 1, oy, atk, accent);
  }
}

export interface EnemySpriteParams {
  arch: string;
  role: EnemyRole;
  color: string;
  accent: string;
  f: number;
  p: number;
  a: number;
}

export function getEnemyLungeDist(arch: string, role: EnemyRole): number {
  if (role === 'archer' || role === 'caster') return 8;
  if (role === 'charger' || arch === 'wolf' || arch === 'fox' || arch === 'boar' || arch === 'centaur' || arch === 'bone_wolf') {
    return 36;
  }
  if (arch === 'beetle' || arch === 'bee') return 30;
  if (role === 'bruiser' || arch === 'golem' || arch === 'golem_aakman') return 16;
  return 24;
}

export function drawFactionEnemySprite(x: CanvasRenderingContext2D, o: EnemySpriteParams): void {
  const { arch, role, color, accent, f, p, a } = o;
  const atk = a > 0;
  const rp = pal(color);

  switch (arch) {
    case 'beetle': {
      // Grass Beetle: domed segmented Balenos carapace + mandibles
      DR(x, rp.d1, rp.m, 11, 34, 30, 14);
      R(x, rp.d2, 11, 44, 30, 5);
      R(x, rp.m, 14, 30, 24, 11);
      R(x, rp.l1, 18, 31, 14, 4);
      R(x, accent, 22, 32, 8, 2);
      R(x, rp.d2, 23, 30, 1, 15);
      R(x, rp.d2, 31, 30, 1, 15);
      R(x, rp.d1, 38, 36, 10, 9);
      R(x, '#f43f5e', 43, 38, 3, 2);
      L(x, '#1c1917', 47, 42, atk ? 53 : 51, 39, 2);
      L(x, '#1c1917', 47, 44, atk ? 53 : 51, 46, 2);
      for (let i = 0; i < 3; i++) L(x, '#1c1917', 16 + i * 8, 48, 13 + i * 8 - ((i + f) % 2) * 2, 60, 2);
      return;
    }

    case 'bee': {
      // Parasitic Bee: hovering striped wasp body + buzzing translucent wings
      const hover = f ? -2 : 1;
      DR(x, '#bae6fd', '#e0f2fe', 16, 18 + hover, 15, 9);
      DR(x, '#e0f2fe', '#ffffff', 23, 15 - hover, 12, 8);
      DR(x, rp.d1, rp.m, 14, 30 + hover, 22, 11);
      R(x, '#1c1917', 17, 30 + hover, 3, 11);
      R(x, '#1c1917', 24, 30 + hover, 3, 11);
      R(x, '#1c1917', 31, 30 + hover, 3, 11);
      R(x, rp.l1, 34, 28 + hover, 10, 9);
      R(x, '#ef4444', 39, 30 + hover, 4, 3);
      L(x, '#1c1917', 14, 36 + hover, atk ? 6 : 9, 39 + hover, 2);
      if (atk) R(x, accent, 5, 38 + hover, 4, 3);
      return;
    }

    case 'crab': {
      // Stoneback Crab: mossy boulder shell + twin snapping claws
      DR(x, '#44403c', '#78716c', 12, 27, 32, 18);
      R(x, '#a8a29e', 16, 29, 16, 6);
      R(x, '#4d7c0f', 15, 27, 10, 4);
      R(x, '#84cc16', 17, 27, 5, 2);
      R(x, rp.d1, 14, 44, 28, 7);
      R(x, '#ef4444', 34, 43, 3, 3);
      R(x, '#ef4444', 40, 43, 3, 3);
      for (let i = 0; i < 4; i++) L(x, '#9a3412', 14 + i * 7, 50, 10 + i * 8 + (f ? 1 : -1), 61, 2);
      // Heavy snapping pincer
      const cx = atk ? 48 : 44;
      disc(x, '#ea580c', cx, 39, 5);
      R(x, accent, cx + 2, 36, 4, 2);
      R(x, accent, cx + 2, 41, 4, 2);
      return;
    }

    case 'hedgehog': {
      // Grass Hedgehog: bristling dorsal quills + compact snout
      DR(x, rp.d2, rp.d1, 13, 34, 28, 17);
      for (let i = 0; i < 6; i++) {
        L(x, '#d6d3d1', 15 + i * 4, 36, 11 + i * 4, 25 + (i % 2) * 3, 2);
      }
      R(x, '#d6d3d1', 35, 39, 12, 10);
      R(x, '#1c1917', 45, 42, 3, 3);
      R(x, accent, 39, 41, 2, 2);
      R(x, '#44403c', 17 - f * 2, 51, 5, 10);
      R(x, '#44403c', 33 + f * 2, 51, 5, 10);
      return;
    }

    case 'fox':
    case 'wolf':
    case 'bone_wolf': {
      const isFox = arch === 'fox';
      const isBone = arch === 'bone_wolf';
      const o = f ? 3 : 0;
      DR(x, rp.d1, rp.m, 10, 34, 28, 12);
      if (isBone) {
        for (let i = 0; i < 4; i++) R(x, '#475569', 15 + i * 5, 36, 2, 9);
      } else {
        R(x, rp.l1, 15, 34, 15, 4);
      }
      R(x, rp.d2, 10, 44, 26, 4);
      R(x, rp.m, 33, 22, 13, 13);
      R(x, rp.d1, 43, 27, 9, 6);
      R(x, '#0f172a', 50, 27, 3, 3);
      R(x, rp.d1, 34, 15, 4, 8);
      R(x, rp.m, 40, 16, 4, 7);
      R(x, isBone ? '#34d399' : '#f43f5e', 41, 26, 3, 2);
      R(x, '#fff', 41, 26, 1, 1);
      R(x, rp.d2, 13 + o, 46, 4, 15);
      R(x, rp.d1, 19 - o, 48, 4, 14);
      R(x, rp.d1, 30 + o, 46, 4, 15);
      R(x, rp.m, 35 - o, 48, 4, 14);
      L(x, isFox ? '#fed7aa' : rp.m, 10, 34, 3, atk ? 20 : 28, isFox ? 4 : 3);
      if (atk) R(x, '#fff', 46, 33, 4, 3);
      return;
    }

    case 'boar': {
      // Wild Mansha Boar: stocky bristled back + ivory tusks
      const o = f ? 2 : 0;
      DR(x, rp.d2, rp.d1, 10, 31, 31, 17);
      R(x, rp.m, 14, 28, 22, 6);
      R(x, rp.m, 37, 31, 12, 13);
      R(x, '#fca5a5', 47, 36, 4, 5);
      L(x, '#fef3c7', 43, 41, 51, 35, 2);
      R(x, '#ef4444', 41, 34, 3, 2);
      R(x, rp.d2, 14 + o, 48, 5, 13);
      R(x, rp.d1, 21 - o, 48, 5, 13);
      R(x, rp.d2, 31 + o, 48, 5, 13);
      R(x, rp.d1, 37 - o, 48, 5, 13);
      return;
    }

    case 'imp': {
      // Steel Imp & Altar Imp: horned goblinoid with large pointed ears
      DR(x, rp.d2, rp.d1, 10, 22, 9, 5);
      DR(x, rp.d2, rp.d1, 37, 22, 9, 5);
      R(x, rp.m, 20, 17, 16, 14);
      R(x, rp.l1, 22, 18, 8, 4);
      R(x, '#fde68a', 20, 10, 3, 8);
      R(x, '#fde68a', 33, 10, 3, 8);
      R(x, '#facc15', 26, 23, 3, 2);
      R(x, '#facc15', 31, 23, 3, 2);
      DR(x, rp.d1, rp.m, 20, 31, 16, 15);
      R(x, '#451a03', 20, 42, 16, 4);
      R(x, accent, 26, 42, 4, 4);
      R(x, rp.d2, 21 - f * 2, 46, 5, 15);
      R(x, rp.d2, 30 + f * 2, 47, 5, 15);
      drawRoleWeapon(x, role, atk ? 42 : 36, 36, 18, 36, atk, accent, '#cbd5e1', '#78350f');
      return;
    }

    case 'rebel': {
      // Cron Castle Rebels: steel sallet/kettle helm & crimson surcoat
      drawHumanoidFrame(x, {
        skin: '#eab38f',
        armor: color,
        pants: '#1f2937',
        boots: '#0f172a',
        accent,
        f,
        p,
        bulk: role === 'bruiser' ? 1 : 0,
        cape: role === 'bruiser' ? '#7f1d1d' : null,
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#475569', '#94a3b8', 21 + lx, 4 + dy, 14, 13);
          R(gx, '#e2e8f0', 23 + lx, 5 + dy, 7, 3);
          R(gx, '#0f172a', 25 + lx, 11 + dy, 9, 2);
          R(gx, accent, 26 + lx, 2 + dy, 4, 3);
        },
      });
      return;
    }

    case 'fogan': {
      // Swamp Fogan: bulbous frog-crest head, bloated throat sac, amphibious spear/staff
      DR(x, rp.d1, rp.m, 18, 13, 20, 15);
      R(x, rp.l1, 22, 10, 12, 4);
      R(x, '#bef264', 24, 24, 10, 5);
      R(x, '#fde047', 29, 17, 4, 4);
      R(x, '#0f172a', 31, 18, 2, 2);
      DR(x, rp.d1, rp.m, 18, 28, 20, 18);
      R(x, '#bef264', 24, 30, 8, 12);
      R(x, rp.d2, 20 - f * 2, 46, 5, 14);
      R(x, rp.d2, 31 + f * 2, 47, 5, 14);
      drawRoleWeapon(x, role, atk ? 43 : 37, 36, 17, 36, atk, accent, '#e2e8f0', '#a16207');
      return;
    }

    case 'naga': {
      // Marsh Naga: cobra-like hood crest & heavy serrated marsh blade/axe
      R(x, rp.d2, 18, 8, 20, 18);
      R(x, rp.m, 21, 10, 14, 15);
      R(x, accent, 26, 7, 4, 5);
      R(x, '#fde047', 26, 16, 3, 2);
      R(x, '#fde047', 31, 16, 3, 2);
      R(x, '#ef4444', 32, 22, 4, 2);
      DR(x, rp.d1, rp.m, 19, 26, 18, 20);
      R(x, '#a3e635', 24, 29, 8, 13);
      R(x, rp.d2, 21 - f * 2, 46, 5, 15);
      R(x, rp.d2, 30 + f * 2, 47, 5, 15);
      drawRoleWeapon(x, role, atk ? 42 : 36, 36, 17, 35, atk, accent, '#cbd5e1', '#451a03');
      return;
    }

    case 'cultist':
    case 'cultist_giant': {
      const isGiant = arch === 'cultist_giant';
      drawHumanoidFrame(x, {
        skin: '#d6a68a',
        armor: color,
        pants: '#1c1917',
        boots: '#09090b',
        accent,
        f,
        p,
        bulk: isGiant ? 2 : role === 'bruiser' ? 1 : 0,
        cape: '#4c0519',
        role,
        atk,
        headFn: (gx, lx, dy) => {
          // Pointed crimson cultist hood & bone mask
          R(gx, '#4c0519', 20 + lx, 3 + dy, 16, 14);
          R(gx, '#881337', 23 + lx, 0 + dy, 10, 4);
          R(gx, '#e2e8f0', 25 + lx, 9 + dy, 8, 7);
          R(gx, '#f43f5e', 26 + lx, 11 + dy, 2, 2);
          R(gx, '#f43f5e', 30 + lx, 11 + dy, 2, 2);
        },
      });
      return;
    }

    case 'bandit': {
      drawHumanoidFrame(x, {
        skin: '#eab38f',
        armor: color,
        pants: '#292524',
        boots: '#1c1917',
        accent,
        f,
        p,
        bulk: role === 'bruiser' ? 1 : 0,
        cape: role === 'caster' ? '#3b0764' : '#451a03',
        role,
        atk,
        headFn: (gx, lx, dy) => {
          R(gx, rp.d2, 21 + lx, 4 + dy, 14, 12);
          R(gx, '#eab38f', 24 + lx, 9 + dy, 9, 6);
          R(gx, '#991b1b', 22 + lx, 12 + dy, 11, 4);
          R(gx, '#facc15', 26 + lx, 10 + dy, 2, 2);
          R(gx, '#facc15', 30 + lx, 10 + dy, 2, 2);
        },
      });
      return;
    }

    case 'mansha': {
      // Mansha forest goblin-ogres: fur mantle + boar-tusk headdress
      R(x, '#573b26', 16, 27, 24, 7);
      R(x, rp.m, 19, 14, 18, 14);
      R(x, '#f5f5f4', 18, 12, 3, 5);
      R(x, '#f5f5f4', 35, 12, 3, 5);
      R(x, '#facc15', 24, 19, 3, 2);
      R(x, '#facc15', 30, 19, 3, 2);
      DR(x, rp.d1, rp.m, 19, 31, 18, 15);
      R(x, '#78350f', 19, 41, 18, 4);
      R(x, rp.d2, 20 - f * 2, 46, 5, 15);
      R(x, rp.d2, 31 + f * 2, 47, 5, 15);
      drawRoleWeapon(x, role, atk ? 43 : 37, 36, 17, 36, atk, accent, '#a8a29e', '#78350f');
      return;
    }

    case 'catfish':
    case 'catfish_fat': {
      const isFat = arch === 'catfish_fat';
      const w = isFat ? 26 : 18;
      const sx = 28 - (w >> 1);
      DR(x, rp.d1, rp.m, 19, 11, 18, 15);
      R(x, accent, 25, 7, 6, 5);
      R(x, '#fde047', 23, 16, 3, 3);
      R(x, '#fde047', 31, 16, 3, 3);
      // Catfish whiskers
      L(x, '#cbd5e1', 21, 22, 13, 25, 1);
      L(x, '#cbd5e1', 35, 22, 43, 25, 1);
      DR(x, rp.d1, rp.m, sx, 26, w, 21);
      R(x, '#fde68a', sx + 4, 29, w - 8, 14);
      R(x, rp.d2, 20 - f * 2, 47, 5, 14);
      R(x, rp.d2, 31 + f * 2, 48, 5, 14);
      drawRoleWeapon(x, role, atk ? 44 : 38, 36, 16, 36, atk, accent, '#cbd5e1', '#78350f');
      return;
    }

    case 'otter': {
      // Sleek Lake Kaia Otter Marauder
      DR(x, rp.d1, rp.m, 20, 14, 16, 14);
      R(x, '#fde68a', 23, 19, 10, 7);
      R(x, '#0f172a', 27, 20, 3, 2);
      R(x, '#38bdf8', 24, 17, 2, 2);
      R(x, '#38bdf8', 30, 17, 2, 2);
      DR(x, rp.d1, rp.m, 20, 28, 16, 18);
      L(x, rp.d2, 20, 42, 10, 50, 4);
      R(x, rp.d2, 21 - f * 2, 46, 5, 14);
      R(x, rp.d2, 30 + f * 2, 47, 5, 14);
      drawRoleWeapon(x, role, atk ? 42 : 36, 36, 18, 36, atk, accent, '#e2e8f0', '#78350f');
      return;
    }

    case 'bone':
    case 'bone_orc': {
      const isOrc = arch === 'bone_orc';
      const headW = isOrc ? 18 : 14;
      const hx0 = 28 - (headW >> 1);
      R(x, rp.m, hx0, 7, headW, 13);
      R(x, rp.l1, hx0 + 2, 8, headW - 6, 4);
      if (isOrc) {
        R(x, '#fef3c7', hx0 - 1, 16, 3, 4);
        R(x, '#fef3c7', hx0 + headW - 2, 16, 3, 4);
      }
      R(x, '#0f172a', 24, 11, 3, 4);
      R(x, '#0f172a', 30, 11, 3, 4);
      R(x, accent, 25, 12, 2, 2);
      R(x, accent, 31, 12, 2, 2);
      R(x, rp.d2, 26, 21, 4, 23);
      for (let i = 0; i < 4; i++) {
        R(x, rp.m, 20 - (isOrc ? 2 : 0), 23 + i * 4, 16 + (isOrc ? 4 : 0), 2);
      }
      R(x, rp.d1, 22, 40, 12, 4);
      R(x, rp.m, 22 - f * 2, 44, 4, 18);
      R(x, rp.m, 30 + f * 2, 45, 4, 18);
      drawRoleWeapon(x, role, atk ? 42 : 36, 35, 18, 35, atk, accent, '#cbd5e1', '#57534e');
      return;
    }

    case 'helms': {
      // Helms Clan: heavy iron dwarven plate & horned greathelms
      drawHumanoidFrame(x, {
        skin: '#d6a68a',
        armor: color,
        pants: '#292524',
        boots: '#44403c',
        accent,
        f,
        p,
        bulk: 2,
        cape: null,
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#44403c', '#78716c', 19 + lx, 5 + dy, 18, 14);
          L(gx, '#e7e5e4', 20 + lx, 7 + dy, 13 + lx, 1 + dy, 2);
          L(gx, '#e7e5e4', 36 + lx, 7 + dy, 43 + lx, 1 + dy, 2);
          R(gx, accent, 24 + lx, 11 + dy, 9, 3);
        },
      });
      return;
    }

    case 'golem':
    case 'golem_aakman': {
      const isAak = arch === 'golem_aakman';
      DR(x, rp.d1, rp.m, 12, 20, 32, 25);
      R(x, rp.l1, 15, 21, 18, 5);
      R(x, rp.m, 19, 7, 18, 13);
      R(x, accent, 23, 12, 4, 3);
      R(x, accent, 31, 12, 4, 3);
      disc(x, accent, 28, 32, 4);
      R(x, '#ffffff', 27, 31, 2, 2);
      DR(x, rp.m, rp.d1, 5, 21, 8, 23);
      DR(x, rp.m, rp.d1, 43, atk ? 27 : 21, 9, atk ? 15 : 23);
      R(x, rp.d2, 15 - f * 2, 45, 10, 16);
      R(x, rp.d2, 31 + f * 2, 46, 10, 16);
      if (isAak) {
        R(x, '#2dd4bf', 14, 24, 28, 2);
      }
      return;
    }

    case 'sausan': {
      // Sausan Garrison: polished dark iron armor + crimson plumes + sniper rifles/hand cannons
      drawHumanoidFrame(x, {
        skin: '#eab38f',
        armor: color,
        pants: '#1e293b',
        boots: '#0f172a',
        accent,
        f,
        p,
        bulk: role === 'bruiser' ? 2 : 0,
        cape: role === 'bruiser' ? '#991b1b' : '#334155',
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#334155', '#64748b', 21 + lx, 4 + dy, 14, 13);
          R(gx, accent, 24 + lx, 1 + dy, 7, 3);
          R(gx, '#0f172a', 24 + lx, 10 + dy, 9, 2);
        },
        customWeapon:
          role === 'caster'
            ? (gx, hx, hy) => {
                // Sausan Cannoneer shoulder hand-cannon
                R(gx, '#1e293b', hx - 6, hy - 10, 18, 7);
                R(gx, '#64748b', hx - 4, hy - 9, 14, 3);
                R(gx, '#fb923c', hx + 11, hy - 9, 4, 5);
                if (atk) disc(gx, '#fde047', hx + 16, hy - 7, 3);
              }
            : role === 'archer'
              ? (gx, hx, hy) => {
                  // Sausan Sniper musket
                  L(gx, '#78350f', hx - 4, hy, hx + 18, hy - 3, 2);
                  L(gx, '#cbd5e1', hx + 4, hy - 2, hx + 20, hy - 4, 1);
                  if (atk) R(gx, '#fde047', hx + 20, hy - 5, 4, 3);
                }
              : undefined,
      });
      return;
    }

    case 'rhutum': {
      // Rhutum Mine Brutes: hulking blue-gray ogrekin with iron shackles & heavy picks/mauls
      drawHumanoidFrame(x, {
        skin: '#94a3b8',
        armor: color,
        pants: '#1c1917',
        boots: '#292524',
        accent,
        f,
        p,
        bulk: 2,
        cape: null,
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#475569', '#64748b', 19 + lx, 5 + dy, 18, 14);
          R(gx, '#fef3c7', 21 + lx, 15 + dy, 3, 4);
          R(gx, '#fef3c7', 33 + lx, 15 + dy, 3, 4);
          R(gx, accent, 24 + lx, 11 + dy, 3, 2);
          R(gx, accent, 30 + lx, 11 + dy, 3, 2);
        },
      });
      return;
    }

    case 'bashim': {
      // Bashim Tribe: Valencia red-clay & brass warrior armor + crested desert masks
      drawHumanoidFrame(x, {
        skin: '#c28e54',
        armor: color,
        pants: '#451a03',
        boots: '#78350f',
        accent,
        f,
        p,
        bulk: role === 'bruiser' ? 1 : 0,
        cape: '#991b1b',
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#b45309', '#fbbf24', 21 + lx, 4 + dy, 14, 13);
          R(gx, '#dc2626', 25 + lx, 0 + dy, 6, 4);
          R(gx, '#0f172a', 25 + lx, 10 + dy, 8, 2);
        },
      });
      return;
    }

    case 'centaur': {
      // Centaur Lancer: four-legged desert horse lower body + armored Bashim torso & brass lance
      const o = f ? 2 : 0;
      DR(x, '#7c2d12', '#9a3412', 11, 35, 28, 12);
      R(x, '#b45309', 13, 35, 24, 4);
      R(x, '#451a03', 13 + o, 47, 4, 15);
      R(x, '#451a03', 19 - o, 47, 4, 15);
      R(x, '#451a03', 30 + o, 47, 4, 15);
      R(x, '#451a03', 36 - o, 47, 4, 15);
      R(x, '#c28e54', 25, 19, 13, 17);
      R(x, '#fbbf24', 25, 23, 13, 5);
      R(x, '#b45309', 26, 7, 11, 12);
      R(x, '#dc2626', 28, 4, 6, 4);
      L(x, '#d97706', 26, 28, atk ? 54 : 50, atk ? 26 : 16, 2);
      R(x, '#fef08a', atk ? 52 : 49, atk ? 24 : 14, 4, 4);
      return;
    }

    case 'gahaz': {
      // Gahaz Bandits: black-crimson Valencia desert headscarves, scimitars & Jezail rifles
      drawHumanoidFrame(x, {
        skin: '#d49d76',
        armor: color,
        pants: '#18181b',
        boots: '#292524',
        accent,
        f,
        p,
        bulk: role === 'bruiser' ? 1 : 0,
        cape: '#7f1d1d',
        role,
        atk,
        headFn: (gx, lx, dy) => {
          R(gx, '#18181b', 20 + lx, 3 + dy, 16, 13);
          R(gx, '#be123c', 21 + lx, 6 + dy, 14, 3);
          R(gx, accent, 25 + lx, 5 + dy, 4, 2);
          R(gx, '#facc15', 25 + lx, 11 + dy, 3, 2);
          R(gx, '#facc15', 30 + lx, 11 + dy, 3, 2);
        },
        customWeapon:
          role === 'archer'
            ? (gx, hx, hy) => {
                L(gx, '#78350f', hx - 4, hy, hx + 19, hy - 3, 2);
                R(gx, '#fbbf24', hx + 16, hy - 4, 4, 2);
                if (atk) R(gx, '#fde047', hx + 20, hy - 5, 4, 3);
              }
            : undefined,
      });
      return;
    }

    case 'shade': {
      // Shadow Knight / Shadow of Gahaz: billowing void-armored revenant
      for (let i = 0; i < 36; i++) {
        const w = 16 + (i >> 1);
        const sx = 19 - (i >> 2);
        R(x, i % 5 < 2 ? rp.d2 : rp.d1, sx, 20 + i, w, 1);
        if (i < 26) R(x, rp.m, sx + 2, 20 + i, Math.max(4, w - 8), 1);
      }
      R(x, rp.m, 20, 8, 16, 14);
      R(x, '#0b0714', 23, 12, 10, 8);
      R(x, accent, 25, 15, 3, 2);
      R(x, accent, 31, 15, 3, 2);
      L(x, '#cbd5e1', 36, 38, atk ? 53 : 43, atk ? 32 : 20, 2);
      R(x, accent, atk ? 50 : 41, atk ? 31 : 19, 3, 3);
      return;
    }

    case 'aakman':
    case 'aakman_air': {
      // Aakman Punisher / Watcher / Airman: levitating obsidian-bronze ancient guardian with glowing teal runes
      const isAir = arch === 'aakman_air';
      const hov = f ? -2 : 1;
      if (isAir) {
        L(x, '#2dd4bf', 15, 22 + hov, 7, 13 + hov, 2);
        L(x, '#2dd4bf', 41, 22 + hov, 49, 13 + hov, 2);
      }
      DR(x, '#1e1b4b', color, 18, 22 + hov, 20, 22);
      R(x, '#b45309', 18, 22 + hov, 20, 3);
      R(x, '#b45309', 18, 41 + hov, 20, 3);
      disc(x, accent, 28, 32 + hov, 4);
      R(x, '#ffffff', 27, 31 + hov, 2, 2);
      R(x, '#33294a', 21, 8 + hov, 14, 13);
      R(x, accent, 24, 13 + hov, 8, 3);
      R(x, '#33294a', 20 - f, 46 + hov, 5, isAir ? 10 : 14);
      R(x, '#33294a', 31 + f, 46 + hov, 5, isAir ? 10 : 14);
      drawRoleWeapon(x, role, atk ? 43 : 38, 34 + hov, 17, 34 + hov, atk, accent, '#5fd6c4', '#33294a');
      return;
    }

    default: {
      // Fallback soldier/guard
      drawHumanoidFrame(x, {
        skin: '#eab38f',
        armor: color,
        pants: '#1f2937',
        boots: '#111827',
        accent,
        f,
        p,
        role,
        atk,
        headFn: (gx, lx, dy) => {
          DR(gx, '#475569', '#94a3b8', 21 + lx, 4 + dy, 14, 13);
          R(gx, '#1e293b', 25 + lx, 11 + dy, 9, 2);
        },
      });
    }
  }
}

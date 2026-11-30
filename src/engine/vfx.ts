import type {
  ClassId,
  RoamVfx,
  VfxCastContext,
  VfxCastTarget,
  VfxParticle,
} from '../types/game';
import { drawStickmanCharacter } from './pixelArt';

const TILT = 0.62;
const MAX_VFX = 48;
const MAX_PARTICLES = 260;

export type ScreenProjectFn = (wx: number, wy: number) => [number, number];

export interface VfxSpawnContext {
  playerX: number;
  playerY: number;
  playerFace: 1 | -1;
  classId: ClassId;
  accentHex: string;
}

export interface VfxPool {
  vfxs: RoamVfx[];
  particles: VfxParticle[];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function snap2(v: number): number {
  return Math.round(v * 0.5) * 2;
}

function drawPixelDot(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  size: number,
  color: string,
  coreColor?: string,
): void {
  const px = snap2(sx);
  const py = snap2(sy);
  const s = Math.max(2, snap2(size));
  const half = s * 0.5;
  c.fillStyle = color;
  c.fillRect(px - half, py - half, s, s);
  if (coreColor && s >= 4) {
    c.fillStyle = coreColor;
    c.fillRect(px - 1, py - 1, 2, 2);
  }
}

function drawTiltedEllipse(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rx: number,
  ry: number,
  fill: string | null,
  stroke?: string | null,
  lw = 2,
): void {
  c.save();
  c.translate(sx, sy);
  c.scale(1, ry / Math.max(1, rx));
  c.beginPath();
  c.arc(0, 0, Math.max(1, rx), 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
  c.restore();
}

function drawTiltedRune(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  rot: number,
  strokeColor: string,
  fillAlphaColor: string,
  opts: {
    sides?: number;
    innerRing?: boolean;
    crossTicks?: boolean;
    doubleRim?: boolean;
    lw?: number;
  } = {},
): void {
  const r = Math.max(8, radius);
  const ry = r * TILT;
  const sides = opts.sides ?? 4;
  const lw = opts.lw ?? 1.75;

  drawTiltedEllipse(c, sx, sy, r, ry, fillAlphaColor, strokeColor, lw);

  if (opts.doubleRim) {
    drawTiltedEllipse(c, sx, sy, r * 0.82, ry * 0.82, null, strokeColor, Math.max(1, lw * 0.7));
  }
  if (opts.innerRing) {
    drawTiltedEllipse(c, sx, sy, r * 0.52, ry * 0.52, null, strokeColor, 1.2);
  }

  // Inscribed geometric polygon projected onto tilted plane
  c.save();
  c.strokeStyle = strokeColor;
  c.lineWidth = 1.25;
  c.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = sx + Math.cos(a) * r * 0.78;
    const py = sy + Math.sin(a) * ry * 0.78;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.stroke();

  if (opts.crossTicks) {
    for (let i = 0; i < 4; i++) {
      const a = rot + i * (Math.PI * 0.5);
      const x0 = sx + Math.cos(a) * (r * 0.86);
      const y0 = sy + Math.sin(a) * (ry * 0.86);
      const x1 = sx + Math.cos(a) * (r * 1.12);
      const y1 = sy + Math.sin(a) * (ry * 1.12);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      drawPixelDot(c, x1, y1, 4, strokeColor, '#ffffff');
    }
  }
  c.restore();
}

function drawJaggedBolt(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segments: number,
  jitter: number,
  seed: number,
  outerColor: string,
  innerColor: string,
  width = 3,
): void {
  const pts: Array<[number, number]> = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const osc = Math.sin(seed * 13.7 + i * 4.9) * jitter * (1 - Math.abs(t - 0.5) * 0.4);
    pts.push([snap2(x0 + dx * t + nx * osc), snap2(y0 + dy * t + ny * osc)]);
  }
  pts.push([x1, y1]);

  c.save();
  c.lineCap = 'square';
  c.lineJoin = 'miter';
  c.strokeStyle = outerColor;
  c.lineWidth = width + 2;
  c.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
  c.stroke();

  c.strokeStyle = innerColor;
  c.lineWidth = Math.max(1.5, width * 0.55);
  c.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
  c.stroke();
  c.restore();
}

function drawPixelSlashArc(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAng: number,
  endAng: number,
  outerColor: string,
  coreColor: string,
  thickness = 5,
  tiltAng = 0,
): void {
  const steps = 14;
  c.save();
  c.translate(cx, cy);
  if (tiltAng !== 0) c.rotate(tiltAng);

  // Outer tapered crescent ribbon
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = startAng + (endAng - startAng) * u;
    const w = Math.sin(u * Math.PI) * thickness;
    const px = Math.cos(a) * (rx + w * 0.5);
    const py = Math.sin(a) * (ry + w * 0.5);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const a = startAng + (endAng - startAng) * u;
    const w = Math.sin(u * Math.PI) * thickness;
    const px = Math.cos(a) * (rx - w * 0.65);
    const py = Math.sin(a) * (ry - w * 0.65);
    c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = outerColor;
  c.fill();

  // Sharp pixel core line along leading rim
  c.beginPath();
  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    const a = startAng + (endAng - startAng) * u;
    const px = Math.cos(a) * (rx + thickness * 0.15);
    const py = Math.sin(a) * (ry + thickness * 0.15);
    if (i === 1) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.strokeStyle = coreColor;
  c.lineWidth = Math.max(1.5, thickness * 0.36);
  c.stroke();

  // Tip pixel glint
  const tipA = endAng;
  drawPixelDot(c, Math.cos(tipA) * rx, Math.sin(tipA) * ry, 4, outerColor, '#ffffff');
  c.restore();
}

function drawShuriken(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  rot: number,
  color: string,
): void {
  c.save();
  c.translate(snap2(sx), snap2(sy));
  c.rotate(rot);
  c.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI * 0.5);
    c.beginPath();
    c.moveTo(0, -2);
    c.lineTo(radius, -2);
    c.lineTo(radius * 0.45, 2);
    c.lineTo(0, 2);
    c.closePath();
    c.fill();
  }
  c.fillStyle = '#f8fafc';
  c.fillRect(-2, -2, 4, 4);
  c.restore();
}

function drawFeatherArrow(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ang: number,
  len: number,
  trailLen: number,
  color: string,
  coreColor: string,
): void {
  c.save();
  c.translate(sx, sy);
  c.rotate(ang);

  // Tapered energy wake behind bolt
  if (trailLen > 2) {
    const grad = c.createLinearGradient(-trailLen, 0, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, color);
    c.strokeStyle = grad;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-trailLen, 0);
    c.lineTo(0, 0);
    c.stroke();
  }

  // Pixel shaft
  c.fillStyle = color;
  c.fillRect(-len * 0.5, -2, len, 4);
  c.fillStyle = coreColor;
  c.fillRect(-len * 0.35, -1, len * 0.85, 2);

  // Broad arrow head
  c.fillStyle = coreColor;
  c.fillRect(len * 0.5 - 2, -3, 4, 6);
  c.fillRect(len * 0.5 + 2, -1, 4, 2);
  c.restore();
}

function resolveVfxDuration(ctx: VfxCastContext): number {
  const sid = ctx.skillId || '';
  if (ctx.type === 'cataclysm' || ctx.type === 'grave_lava' || ctx.type === 'serpent_sura') {
    return 0.72;
  }
  if (ctx.type === 'echo_clones' || ctx.type === 'greatbow_blast') {
    return 0.7;
  }
  if (ctx.type === 'meteor' || ctx.type === 'arrow_rain' || sid === 'wz_b4') {
    return 0.62;
  }
  if (ctx.type === 'heal_aura') return 0.65;
  if (ctx.type === 'spiral_gold' || ctx.type === 'cross_red' || ctx.type === 'behead_crimson') {
    return 0.54;
  }
  return 0.45;
}

function getThemeColors(v: RoamVfx): { primary: string; secondary: string; core: string; glowFill: string } {
  const sid = v.skillId || '';
  // Elemental overrides for Wizard frost/hydro
  if (sid === 'wz_c2' || sid === 'wz_b4') {
    return {
      primary: '#38bdf8',
      secondary: '#bae6fd',
      core: '#f0f9ff',
      glowFill: 'rgba(56,189,248,0.16)',
    };
  }
  if (sid === 'wz_k1' || sid === 'wz_k3') {
    return {
      primary: '#0ea5e9',
      secondary: '#67e8f9',
      core: '#ecfeff',
      glowFill: 'rgba(14,165,233,0.17)',
    };
  }
  if (v.type === 'cataclysm') {
    return {
      primary: '#f97316',
      secondary: '#38bdf8',
      core: '#fffbeb',
      glowFill: 'rgba(249,115,22,0.16)',
    };
  }
  if (v.type === 'fireball' || v.type === 'meteor' || v.type === 'grave_lava') {
    return {
      primary: '#f97316',
      secondary: '#fbbf24',
      core: '#fffbeb',
      glowFill: 'rgba(249,115,22,0.16)',
    };
  }
  if (v.type === 'lightning') {
    return {
      primary: '#38bdf8',
      secondary: '#e0f2fe',
      core: '#ffffff',
      glowFill: 'rgba(56,189,248,0.14)',
    };
  }
  if (v.type === 'heal_aura') {
    return {
      primary: '#10b981',
      secondary: '#fde68a',
      core: '#ecfdf5',
      glowFill: 'rgba(16,185,129,0.16)',
    };
  }
  if (v.type === 'slash_red' || v.type === 'cross_red') {
    return {
      primary: v.useAap ? '#fb923c' : '#fb7185',
      secondary: v.useAap ? '#fbbf24' : '#f43f5e',
      core: '#fff1f2',
      glowFill: v.useAap ? 'rgba(251,146,60,0.16)' : 'rgba(244,63,94,0.15)',
    };
  }
  if (v.type === 'behead_crimson') {
    return {
      primary: '#ef4444',
      secondary: v.useAap ? '#fbbf24' : '#a855f7',
      core: '#fef2f2',
      glowFill: 'rgba(239,68,68,0.15)',
    };
  }
  if (v.type === 'slash_purple' || v.type === 'shadow_stomp' || v.type === 'serpent_sura') {
    return {
      primary: '#a855f7',
      secondary: v.useAap ? '#f43f5e' : '#e879f9',
      core: '#faf5ff',
      glowFill: 'rgba(168,85,247,0.15)',
    };
  }
  if (
    v.type === 'punch_gold' ||
    v.type === 'wolf_dash' ||
    v.type === 'spiral_gold' ||
    v.type === 'echo_clones'
  ) {
    return {
      primary: '#f59e0b',
      secondary: '#fde047',
      core: '#fffbeb',
      glowFill: 'rgba(245,158,11,0.16)',
    };
  }
  if (
    v.type === 'arrow_beam' ||
    v.type === 'arrow_fan' ||
    v.type === 'arrow_rain' ||
    v.type === 'greatbow_blast'
  ) {
    return {
      primary: v.classId === 'wizard' ? '#38bdf8' : '#10b981',
      secondary: v.useAap ? '#fbbf24' : v.classId === 'wizard' ? '#bae6fd' : '#6ee7b7',
      core: '#f0fdf4',
      glowFill: v.useAap ? 'rgba(251,191,36,0.15)' : 'rgba(16,185,129,0.14)',
    };
  }
  if (v.type === 'slam_earth') {
    return {
      primary: v.useAap ? '#f59e0b' : v.color || '#d97706',
      secondary: '#fde68a',
      core: '#fef3c7',
      glowFill: 'rgba(217,119,6,0.15)',
    };
  }
  return {
    primary: v.color || '#fbbf24',
    secondary: '#fde68a',
    core: '#ffffff',
    glowFill: 'rgba(251,191,36,0.14)',
  };
}

export function spawnParticles(
  pool: VfxPool,
  x: number,
  y: number,
  count: number,
  opts: {
    color: string;
    coreColor?: string;
    speedMin?: number;
    speedMax?: number;
    z?: number;
    vzMin?: number;
    vzMax?: number;
    gravity?: number;
    size?: number;
    durMin?: number;
    durMax?: number;
    kind?: VfxParticle['kind'];
    spreadAngle?: number;
    baseAngle?: number;
  },
): void {
  const sMin = opts.speedMin ?? 40;
  const sMax = opts.speedMax ?? 135;
  const spread = opts.spreadAngle ?? Math.PI * 2;
  const baseA = opts.baseAngle ?? 0;

  for (let i = 0; i < count; i++) {
    if (pool.particles.length >= MAX_PARTICLES) {
      pool.particles.shift();
    }
    const a = baseA + (Math.random() - 0.5) * spread;
    const spd = sMin + Math.random() * (sMax - sMin);
    const dMin = opts.durMin ?? 0.22;
    const dMax = opts.durMax ?? 0.45;
    pool.particles.push({
      x,
      y,
      z: opts.z ?? 6,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: (opts.vzMin ?? 35) + Math.random() * ((opts.vzMax ?? 110) - (opts.vzMin ?? 35)),
      size: opts.size ?? (Math.random() < 0.45 ? 4 : 2),
      color: opts.color,
      coreColor: opts.coreColor ?? '#ffffff',
      t: 0,
      dur: dMin + Math.random() * (dMax - dMin),
      gravity: opts.gravity ?? 260,
      kind: opts.kind ?? 'pixel',
    });
  }
}

export function spawnRichVfx(
  pool: VfxPool,
  typeOrCtx: string | VfxCastContext,
  color: string | undefined,
  ctx: VfxSpawnContext,
  overrideX?: number,
  overrideY?: number,
  overrideDir?: number,
  overrideDur?: number,
): void {
  if (pool.vfxs.length >= MAX_VFX) {
    pool.vfxs.shift();
  }

  const c: VfxCastContext =
    typeof typeOrCtx === 'string'
      ? { type: typeOrCtx, color: color || ctx.accentHex || '#fbbf24' }
      : typeOrCtx;

  const wx = overrideX ?? ctx.playerX;
  const wy = overrideY ?? ctx.playerY;
  const dir = overrideDir ?? ctx.playerFace ?? 1;
  const tx = c.targetX ?? wx + dir * 72;
  const ty = c.targetY ?? wy;
  const targets: VfxCastTarget[] =
    c.targets && c.targets.length > 0 ? c.targets : [{ x: tx, y: ty }];
  const dur = overrideDur ?? resolveVfxDuration(c);

  const vfx: RoamVfx = {
    type: c.type,
    skillId: c.skillId,
    classId: c.classId ?? ctx.classId,
    x: wx,
    y: wy,
    targetX: tx,
    targetY: ty,
    targets,
    color: c.color || ctx.accentHex || '#fbbf24',
    t: 0,
    dur,
    seed: Math.random() * 6.28,
    dir: tx >= wx ? (tx === wx ? dir : 1) : -1,
    isAoe: c.isAoe,
    useAap: c.useAap,
    hasFlow: c.hasFlow,
    twistKind: c.twistKind,
    chainCount: c.chainCount,
    step: c.step,
    hadCrit: c.hadCrit,
  };

  pool.vfxs.push(vfx);

  // Immediate crisp pixel-core bursts tailored to skill family
  const pal = getThemeColors(vfx);
  const impactX = tx;
  const impactY = ty;
  const aimAng = Math.atan2(ty - wy, tx - wx);

  if (c.type === 'hit_spark') {
    spawnParticles(pool, wx, wy, 4, {
      color: vfx.color,
      coreColor: '#ffffff',
      speedMin: 35,
      speedMax: 85,
      z: 10,
      durMin: 0.16,
      durMax: 0.28,
      size: 2,
    });
    return;
  }

  if (c.type === 'shadow_stomp') {
    // Vanish smoke burst at caster + impact burst at target
    spawnParticles(pool, wx, wy, 7, {
      color: '#6b21a8',
      coreColor: '#cbd5e1',
      speedMin: 25,
      speedMax: 75,
      z: 8,
      gravity: 40,
      vzMin: 20,
      vzMax: 55,
      size: 4,
      kind: 'smoke',
    });
    spawnParticles(pool, impactX, impactY, 8, {
      color: pal.primary,
      coreColor: pal.core,
      speedMin: 55,
      speedMax: 130,
      z: 6,
      size: 4,
    });
    return;
  }

  if (c.type === 'heal_aura') {
    spawnParticles(pool, wx, wy, 10, {
      color: '#34d399',
      coreColor: '#fde68a',
      speedMin: 18,
      speedMax: 55,
      z: 4,
      gravity: -90,
      vzMin: 40,
      vzMax: 95,
      size: 4,
      durMin: 0.35,
      durMax: 0.65,
      kind: 'ember',
    });
    return;
  }

  if (c.type === 'slam_earth' || c.type === 'grave_lava') {
    const count = c.type === 'grave_lava' ? 14 : 9;
    spawnParticles(pool, impactX, impactY, count, {
      color: c.type === 'grave_lava' ? '#f97316' : pal.primary,
      coreColor: c.type === 'grave_lava' ? '#fde047' : '#a8a29e',
      speedMin: 50,
      speedMax: 145,
      z: 2,
      vzMin: 90,
      vzMax: 185,
      gravity: 340,
      size: 4,
      kind: 'shard',
    });
    return;
  }

  if (c.type === 'lightning') {
    for (const tgt of targets.slice(0, 4)) {
      spawnParticles(pool, tgt.x, tgt.y, 5, {
        color: pal.primary,
        coreColor: '#ffffff',
        speedMin: 60,
        speedMax: 145,
        z: 12,
        gravity: 160,
        size: 3,
      });
    }
    return;
  }

  if (c.type === 'meteor' || c.type === 'arrow_rain' || c.type === 'cataclysm') {
    const burstTargetCount = Math.min(3, targets.length);
    for (let i = 0; i < burstTargetCount; i++) {
      spawnParticles(pool, targets[i].x, targets[i].y, 6, {
        color: pal.primary,
        coreColor: pal.core,
        speedMin: 50,
        speedMax: 140,
        z: 8,
        size: 4,
      });
    }
    return;
  }

  if (c.type === 'echo_clones' || c.type === 'serpent_sura' || c.type === 'greatbow_blast') {
    spawnParticles(pool, impactX, impactY, 14, {
      color: pal.primary,
      coreColor: pal.core,
      speedMin: 75,
      speedMax: 175,
      z: 12,
      size: 4,
      durMin: 0.25,
      durMax: 0.5,
    });
    return;
  }

  // Directional melee / ranged splash burst
  spawnParticles(pool, impactX, impactY, c.hasFlow ? 9 : 6, {
    color: pal.primary,
    coreColor: pal.core,
    speedMin: 55,
    speedMax: 135,
    z: 12,
    size: c.hadCrit ? 4 : 2,
    baseAngle: aimAng,
    spreadAngle: c.isAoe ? Math.PI * 2 : Math.PI * 1.15,
  });
}

export function stepVfxPool(pool: VfxPool, dt: number): void {
  for (let i = pool.vfxs.length - 1; i >= 0; i--) {
    pool.vfxs[i].t += dt;
    if (pool.vfxs[i].t >= pool.vfxs[i].dur) {
      pool.vfxs.splice(i, 1);
    }
  }

  for (let i = pool.particles.length - 1; i >= 0; i--) {
    const pt = pool.particles[i];
    pt.t += dt;
    if (pt.t >= pt.dur) {
      pool.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vz -= pt.gravity * dt;
    pt.z = Math.max(0, pt.z + pt.vz * dt);
    if (pt.z === 0 && pt.vz < 0) {
      pt.vz = -pt.vz * 0.25;
      pt.vx *= 0.65;
      pt.vy *= 0.65;
    }
  }
}

/**
 * Pass 1: Tilted Ground Runes, Fissures, Water Ripples, and Sanctuary Circles.
 * Rendered beneath shadows and actors so silhouettes always stay clear.
 */
export function drawVfxGroundPass(
  c: CanvasRenderingContext2D,
  pool: VfxPool,
  w2s: ScreenProjectFn,
): void {
  for (const v of pool.vfxs) {
    if (v.type === 'hit_spark') continue;
    const k = clamp(v.t / v.dur, 0, 1);
    const fade = k < 0.72 ? 1 : (1 - k) / 0.28;
    const pal = getThemeColors(v);
    const tx = v.targetX ?? v.x + v.dir * 52;
    const ty = v.targetY ?? v.y;
    const [cx, cy] = w2s(v.x, v.y);
    const [tsx, tsy] = w2s(tx, ty);
    const isPrime = v.twistKind === 'succession';
    const isAwk = v.useAap || v.twistKind === 'awakening';

    c.save();
    c.globalAlpha = fade;

    if (v.type === 'heal_aura' || v.type === 'lvl') {
      const r = 38 + Math.sin(k * Math.PI) * 14;
      drawTiltedRune(c, cx, cy + 3, r, v.seed + k * 2.2, pal.primary, pal.glowFill, {
        sides: 6,
        innerRing: true,
        crossTicks: true,
        doubleRim: true,
      });
      // Sanctuary inner cross on ground plane
      c.strokeStyle = pal.secondary;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - r * 0.45, cy + 3);
      c.lineTo(cx + r * 0.45, cy + 3);
      c.moveTo(cx, cy + 3 - r * TILT * 0.45);
      c.lineTo(cx, cy + 3 + r * TILT * 0.45);
      c.stroke();
    } else if (v.type === 'awk_transform') {
      const r = 56 * (0.35 + k * 0.85);
      drawTiltedRune(c, cx, cy + 2, r, v.seed - k * 3.1, v.color, 'rgba(139,92,246,0.16)', {
        sides: 6,
        innerRing: true,
        doubleRim: true,
        crossTicks: true,
        lw: 2.2,
      });
    } else if (v.type === 'grave_lava') {
      const r = 64 * (0.5 + k * 0.55);
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed + k * 1.4, '#fbbf24', 'rgba(220,38,38,0.2)', {
        sides: 4,
        doubleRim: true,
        crossTicks: true,
        lw: 2.4,
      });
      // Magma fissure radial cracks
      for (let i = 0; i < 6; i++) {
        const a = v.seed + (i / 6) * Math.PI * 2;
        const len = r * (0.55 + 0.4 * Math.min(1, k * 2));
        drawJaggedBolt(
          c,
          tsx,
          tsy + 2,
          tsx + Math.cos(a) * len,
          tsy + 2 + Math.sin(a) * len * TILT,
          3,
          6,
          v.seed + i,
          '#f97316',
          '#fef08a',
          2,
        );
      }
    } else if (v.type === 'cataclysm') {
      const r = 68 * (0.45 + k * 0.65);
      // Outer crimson-orange fire rune rotating CW
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed + k * 2.8, '#f97316', 'rgba(249,115,22,0.16)', {
        sides: 6,
        crossTicks: true,
        lw: 2.2,
      });
      // Inner hydro-cyan rune rotating CCW
      drawTiltedRune(c, tsx, tsy + 2, r * 0.66, -v.seed - k * 3.4, '#38bdf8', 'rgba(56,189,248,0.14)', {
        sides: 4,
        innerRing: true,
        lw: 1.8,
      });
    } else if (v.type === 'slam_earth') {
      const rx = v.skillId === 'w_c4' || v.skillId === 'wz_c4' || v.isAoe ? 52 : 34;
      const r = rx * (0.45 + k * 0.65);
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed, pal.primary, pal.glowFill, {
        sides: 5,
        doubleRim: isPrime || isAwk,
        lw: 2,
      });
      // Ground shatter cracks
      c.strokeStyle = pal.secondary;
      c.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = v.seed + i * 1.26;
        c.beginPath();
        c.moveTo(tsx + Math.cos(a) * 6, tsy + 2 + Math.sin(a) * 4);
        c.lineTo(tsx + Math.cos(a) * r * 0.85, tsy + 2 + Math.sin(a) * r * TILT * 0.85);
        c.stroke();
      }
    } else if (
      v.type === 'meteor' ||
      v.type === 'arrow_rain' ||
      v.type === 'greatbow_blast' ||
      v.type === 'spiral_gold' ||
      v.type === 'echo_clones' ||
      v.type === 'serpent_sura'
    ) {
      const r = (v.isAoe ? 54 : 38) * (0.55 + Math.sin(k * Math.PI * 0.65) * 0.5);
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed + k * 2.1, pal.primary, pal.glowFill, {
        sides: v.type === 'arrow_rain' || v.type === 'greatbow_blast' ? 3 : 6,
        innerRing: true,
        doubleRim: isPrime || isAwk,
        crossTicks: v.type === 'greatbow_blast' || v.type === 'serpent_sura',
        lw: 2,
      });
    } else if (v.type === 'shadow_stomp') {
      const r = 42 * (0.5 + k * 0.55);
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed - k * 2.5, '#a855f7', 'rgba(88,28,135,0.2)', {
        sides: 4,
        innerRing: true,
        lw: 1.8,
      });
    } else if (v.type === 'lightning') {
      const r = v.skillId === 'wz_k1' ? 38 : v.skillId === 'wz_b3' ? 46 : 30;
      drawTiltedRune(c, tsx, tsy + 2, r * (0.5 + k * 0.55), v.seed + k * 2.4, pal.primary, pal.glowFill, {
        sides: v.skillId === 'wz_k1' ? 6 : 4,
        innerRing: v.skillId === 'wz_a3' || v.skillId === 'wz_b3',
        doubleRim: isPrime || isAwk,
        lw: 1.8,
      });
    } else if (v.skillId === 'wz_c2' || v.skillId === 'wz_b4' || v.skillId === 'wz_k3') {
      // Frost / Hydro ground ripple
      const r = 36 * (0.4 + k * 0.8);
      drawTiltedRune(c, tsx, tsy + 2, r, v.seed + k * 1.5, pal.primary, pal.glowFill, {
        sides: 6,
        doubleRim: true,
        lw: 1.8,
      });
    } else if (isPrime || isAwk || v.isAoe) {
      // Subtle caster sigil for Prime/Awakening/AoE directional casts
      const r = isAwk ? 28 : 22;
      drawTiltedEllipse(c, cx, cy + 3, r, r * TILT, pal.glowFill, pal.secondary, 1.3);
    }

    c.restore();
  }
}

/**
 * Pass 3 Helper: Collect Y-sorted actor-plane VFX (Echo Spirit clones, Shadow Doppelgangers, Great Sword plunge).
 */
export function collectVfxActorDrawables(
  c: CanvasRenderingContext2D,
  pool: VfxPool,
  w2s: ScreenProjectFn,
  out: Array<{ y: number; fn: () => void }>,
): void {
  for (const v of pool.vfxs) {
    const k = clamp(v.t / v.dur, 0, 1);
    const fade = k < 0.72 ? 1 : (1 - k) / 0.28;
    const tx = v.targetX ?? v.x + v.dir * 48;
    const ty = v.targetY ?? v.y;

    if (v.type === 'echo_clones') {
      const cloneOffsets: Array<[number, number, 1 | -1]> = [
        [-32, -8, 1],
        [32, 6, -1],
      ];
      cloneOffsets.forEach(([ox, oy, f], idx) => {
        const cyWorld = ty + oy;
        const cxWorld = tx + ox;
        out.push({
          y: cyWorld,
          fn: () => {
            const [sx, sy] = w2s(cxWorld, cyWorld);
            const lunge = Math.sin(Math.min(1, k * 2.2) * Math.PI) * 14 * f;
            c.save();
            c.globalAlpha = fade * 0.72;
            c.translate(sx + lunge, sy);
            if (f < 0) c.scale(-1, 1);
            drawStickmanCharacter(c, 0, 0, {
              isPlayer: true,
              classId: 'striker',
              isAwakened: true,
              isSuccession: false,
              phase: k * 8 + idx * 1.7,
              attackProgress: clamp(k * 1.8 - idx * 0.15, 0, 1),
              moveSpeed: 0,
              poseKind: 'earth_breaker',
              hitFlash: 0,
              isClone: true,
            });
            c.restore();
          },
        });
      });
    } else if (v.type === 'shadow_stomp' && (v.hasFlow || v.skillId === 'n_a3')) {
      out.push({
        y: ty - 2,
        fn: () => {
          const [sx, sy] = w2s(tx - v.dir * 20, ty - 2);
          c.save();
          c.globalAlpha = fade * 0.65;
          c.translate(sx, sy);
          if (v.dir < 0) c.scale(-1, 1);
          drawStickmanCharacter(c, 0, 0, {
            isPlayer: true,
            classId: 'ninja',
            isAwakened: !!v.useAap,
            isSuccession: v.twistKind === 'succession',
            phase: k * 9,
            attackProgress: clamp(k * 2, 0, 1),
            moveSpeed: 0,
            poseKind: 'vanish_drop',
            hitFlash: 0,
            isClone: true,
          });
          c.restore();
        },
      });
    } else if (v.type === 'grave_lava') {
      // Giant spectral Great Sword plunging down onto the target center
      out.push({
        y: ty + 1,
        fn: () => {
          const [sx, sy] = w2s(tx, ty);
          const drop = k < 0.25 ? (1 - k / 0.25) * 85 : 0;
          const by = sy - drop;
          c.save();
          c.globalAlpha = fade;
          // Blade silhouette
          c.fillStyle = '#1c1917';
          c.fillRect(sx - 6, by - 68, 12, 54);
          c.fillStyle = '#f97316';
          c.fillRect(sx - 4, by - 66, 8, 50);
          c.fillStyle = '#fffbeb';
          c.fillRect(sx - 1, by - 64, 2, 48);
          // Crossguard & hilt
          c.fillStyle = '#fbbf24';
          c.fillRect(sx - 12, by - 72, 24, 5);
          c.fillStyle = '#78350f';
          c.fillRect(sx - 2, by - 84, 4, 12);
          c.restore();
        },
      });
    }
  }
}

/**
 * Pass 4 & 5: Aerial Projectiles, Lightning Forks, Slashes, Beams & Snapped Pixel Core Bursts.
 */
export function drawVfxAerialPass(
  c: CanvasRenderingContext2D,
  pool: VfxPool,
  w2s: ScreenProjectFn,
): void {
  // Pass 4: Skill-specific aerial effects & directional trails
  for (const v of pool.vfxs) {
    if (v.type === 'hit_spark' || v.type === 'awk_transform') continue;
    const k = clamp(v.t / v.dur, 0, 1);
    const fade = k < 0.7 ? 1 : (1 - k) / 0.3;
    const pal = getThemeColors(v);
    const sid = v.skillId || '';
    const tx = v.targetX ?? v.x + v.dir * 64;
    const ty = v.targetY ?? v.y;
    const [cx, cy] = w2s(v.x, v.y);
    const [tsx, tsy] = w2s(tx, ty);
    const aimAng = Math.atan2(tsy - (cy - 14), tsx - cx);
    const targets = v.targets && v.targets.length > 0 ? v.targets : [{ x: tx, y: ty }];

    c.save();
    c.globalAlpha = fade;

    // ------------------------------------------------------------------
    // WARRIOR & NINJA SLASHES / CROSSES / BEHEADING
    // ------------------------------------------------------------------
    if (v.type === 'slash_red' || v.type === 'slash_purple') {
      if (sid === 'n_c1') {
        // Shuriken Throw: spinning 4-point pixel shurikens flying toward pack
        const count = v.hasFlow ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const tgt = targets[i % targets.length];
          const [gx, gy] = w2s(tgt.x, tgt.y);
          const spread = (i - (count - 1) * 0.5) * 14;
          const fly = clamp(k * 1.75 - i * 0.08, 0, 1);
          const px = cx + (gx - cx) * fly;
          const py = cy - 16 + (gy - 12 + spread - (cy - 16)) * fly;
          c.strokeStyle = 'rgba(168,85,247,0.45)';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(px - Math.cos(aimAng) * 22, py - Math.sin(aimAng) * 22);
          c.lineTo(px, py);
          c.stroke();
          drawShuriken(c, px, py, 7, k * 18 + i * 1.3, pal.primary);
        }
      } else if (sid === 'w_a4' || sid === 'n_b3' || sid === 'n_k3') {
        // 360 Spin / Blade Spin / Seamless multi-arc whirlwind
        const r = (sid === 'n_k3' ? 44 : 36) + k * 12;
        const spin = v.seed + k * 9 * v.dir;
        drawPixelSlashArc(c, cx, cy - 12, r, r * TILT, spin, spin + 2.7, pal.primary, pal.core, 6);
        drawPixelSlashArc(
          c,
          cx,
          cy - 12,
          r * 0.88,
          r * 0.88 * TILT,
          spin + Math.PI,
          spin + Math.PI + 2.5,
          pal.secondary,
          pal.core,
          4,
        );
      } else if (sid === 'n_k1') {
        // Murderous Intent: lightning-fast iaijutsu flash line connecting caster to target
        c.strokeStyle = pal.primary;
        c.lineWidth = 4 * (1 - k * 0.5);
        c.beginPath();
        c.moveTo(cx, cy - 16);
        c.lineTo(tsx, tsy - 14);
        c.stroke();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx, cy - 16);
        c.lineTo(tsx, tsy - 14);
        c.stroke();
        drawPixelSlashArc(c, tsx, tsy - 14, 28, 22, -0.7, 1.4, pal.secondary, '#ffffff', 5);
      } else if (sid === 'w_c1') {
        // Charging Thrust: explosive horizontal piercing steel lance
        const len = 34 + k * 22;
        c.fillStyle = pal.primary;
        c.beginPath();
        c.moveTo(cx + v.dir * 8, cy - 20);
        c.lineTo(cx + v.dir * (12 + len), cy - 14);
        c.lineTo(cx + v.dir * 8, cy - 8);
        c.closePath();
        c.fill();
        c.fillStyle = pal.core;
        c.fillRect(cx + (v.dir > 0 ? 10 : -len), cy - 15, len, 2);
      } else {
        // Standard crisp directional blade crescent(s)
        const baseA = v.dir > 0 ? -1.15 : Math.PI - 1.15;
        const arcW = 2.15;
        const rad = (v.isAoe ? 34 : 26) + k * 12;
        drawPixelSlashArc(
          c,
          cx + v.dir * 12,
          cy - 15,
          rad,
          rad * 0.82,
          baseA + k * 0.45 * v.dir,
          baseA + arcW + k * 0.45 * v.dir,
          pal.primary,
          pal.core,
          6,
        );
        if (sid === 'n_a1' || sid === 'n_b1' || v.hasFlow) {
          drawPixelSlashArc(
            c,
            cx + v.dir * 14,
            cy - 13,
            rad * 0.82,
            rad * 0.72,
            baseA - 0.3,
            baseA + 1.6,
            pal.secondary,
            pal.core,
            4,
            0.35 * v.dir,
          );
        }
      }
    } else if (v.type === 'cross_red') {
      // Intersecting X-slash scars directly over target pack
      const size = (v.isAoe ? 32 : 24) + k * 8;
      const drawX = (ox: number, oy: number, sc: number) => {
        drawPixelSlashArc(c, ox, oy - 14, sc, sc * 0.45, -2.4, -0.5, pal.primary, pal.core, 6, 0.72);
        drawPixelSlashArc(c, ox, oy - 14, sc, sc * 0.45, -2.4, -0.5, pal.secondary, pal.core, 6, -0.72);
      };
      drawX(tsx, tsy, size);
      if (sid === 'w_c3' || v.hasFlow) {
        drawX(tsx + v.dir * 14, tsy - 8, size * 0.78);
      }
    } else if (v.type === 'behead_crimson') {
      if (sid === 'n_b2') {
        // Heart Aiming: pinpoint thrust lance + ruby core burst
        c.strokeStyle = pal.primary;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(cx, cy - 16);
        c.lineTo(tsx, tsy - 14);
        c.stroke();
        drawPixelDot(c, tsx, tsy - 14, 10 * (1 - k * 0.4), pal.primary, '#ffffff');
      } else {
        // Wide lethal crimson eclipse crescent across targets
        const rad = (v.isAoe ? 42 : 30) + k * 14;
        const a0 = v.dir > 0 ? -1.4 : Math.PI - 1.4;
        drawPixelSlashArc(c, tsx, tsy - 12, rad, rad * 0.65, a0, a0 + 2.5, pal.primary, pal.core, 7);
        if (sid === 'n_c4' || sid === 'n_k2' || v.hasFlow) {
          drawPixelSlashArc(
            c,
            tsx,
            tsy - 12,
            rad * 0.76,
            rad * 0.5,
            a0 + 0.5,
            a0 + 2.7,
            pal.secondary,
            '#ffffff',
            4,
            -0.3,
          );
        }
      }
    } else if (v.type === 'serpent_sura') {
      // Six Sura Katanas: coiling dragon S-ribbon + staggered blade cuts across targets
      c.strokeStyle = '#a855f7';
      c.lineWidth = 5;
      c.beginPath();
      for (let i = 0; i <= 18; i++) {
        const u = i / 18;
        const px = cx + (tsx - cx) * u + Math.sin(u * Math.PI * 3 + k * 8) * 22;
        const py = cy - 14 + (tsy - cy) * u - Math.sin(u * Math.PI) * 26;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
      c.strokeStyle = '#faf5ff';
      c.lineWidth = 1.5;
      c.stroke();

      for (let i = 0; i < 6; i++) {
        const tgt = targets[i % targets.length];
        const [gx, gy] = w2s(tgt.x, tgt.y);
        const phase = clamp(k * 2.2 - i * 0.14, 0, 1);
        if (phase > 0 && phase < 1) {
          const ang = v.seed + i * 1.05;
          drawPixelSlashArc(
            c,
            gx,
            gy - 14,
            24,
            12,
            -1.1,
            1.1,
            i % 2 === 0 ? '#f43f5e' : '#c084fc',
            '#ffffff',
            4,
            ang,
          );
        }
      }
    } else if (v.type === 'shadow_stomp') {
      if (sid === 'n_c3') {
        // Ninjutsu: Shackles kunai bind lines radiating into targets
        for (let i = 0; i < Math.min(5, targets.length); i++) {
          const [gx, gy] = w2s(targets[i].x, targets[i].y);
          c.strokeStyle = '#a855f7';
          c.lineWidth = 2;
          c.setLineDash([4, 3]);
          c.beginPath();
          c.moveTo(cx, cy - 16);
          c.lineTo(gx, gy - 10);
          c.stroke();
          c.setLineDash([]);
          drawPixelDot(c, gx, gy - 10, 6, '#e879f9', '#ffffff');
        }
      } else {
        // Plunging vertical violet impact pillar on target
        const pillarH = 44 * (1 - k * 0.5);
        c.fillStyle = 'rgba(168,85,247,0.35)';
        c.fillRect(tsx - 6, tsy - pillarH, 12, pillarH);
        c.fillStyle = '#faf5ff';
        c.fillRect(tsx - 2, tsy - pillarH, 4, pillarH);
      }
    }
    // ------------------------------------------------------------------
    // WARRIOR & WIZARD & STRIKER EARTH SLAMS / LAVA
    // ------------------------------------------------------------------
    else if (v.type === 'slam_earth') {
      if (sid === 'w_a2' || sid === 'w_c2') {
        // Shield Charge / Shield Strike fortified golden shield arc
        drawPixelSlashArc(
          c,
          cx + v.dir * 18,
          cy - 14,
          20 + k * 8,
          22 + k * 6,
          v.dir > 0 ? -0.9 : Math.PI - 0.9,
          v.dir > 0 ? 0.9 : Math.PI + 0.9,
          '#fbbf24',
          '#fffbeb',
          6,
        );
      } else if (sid === 'wz_a2' || sid === 'wz_c4') {
        // Earth's Response / Earthquake jagged stone spikes popping under pack
        const rise = Math.sin(k * Math.PI) * 26;
        for (let i = 0; i < Math.min(4, targets.length); i++) {
          const [gx, gy] = w2s(targets[i].x, targets[i].y);
          c.fillStyle = '#57534e';
          c.beginPath();
          c.moveTo(gx - 7, gy);
          c.lineTo(gx, gy - rise - 8);
          c.lineTo(gx + 7, gy);
          c.closePath();
          c.fill();
          c.fillStyle = '#fbbf24';
          c.fillRect(gx - 1, gy - rise - 6, 2, Math.max(4, rise * 0.6));
        }
      } else {
        // Vertical shockwave ring + upward rubble blocks
        const r = 24 + k * 28;
        drawTiltedEllipse(c, tsx, tsy - k * 6, r, r * TILT, null, pal.secondary, 2.2);
      }
    } else if (v.type === 'grave_lava') {
      // Rising magma geysers around Great Sword impact
      for (let i = 0; i < 4; i++) {
        const ox = Math.cos(v.seed + i * 1.57) * 22;
        const oy = Math.sin(v.seed + i * 1.57) * 12;
        const h = Math.sin(k * Math.PI) * 34;
        c.fillStyle = '#f97316';
        c.fillRect(tsx + ox - 3, tsy + oy - h, 6, h);
        c.fillStyle = '#fef08a';
        c.fillRect(tsx + ox - 1, tsy + oy - h, 2, h);
      }
    }
    // ------------------------------------------------------------------
    // WIZARD PROJECTILES, LIGHTNING, METEORS, BLIZZARD, HEAL, CATACLYSM
    // ------------------------------------------------------------------
    else if (v.type === 'fireball') {
      const flight = clamp(k / 0.55, 0, 1);
      const px = cx + (tsx - cx) * flight;
      const py = cy - 16 + (tsy - 12 - (cy - 16)) * flight;
      if (k < 0.6) {
        // Trailing wake ribbon
        c.strokeStyle = pal.primary;
        c.lineWidth = sid === 'wz_k3' ? 8 : 5;
        c.beginPath();
        c.moveTo(cx + (px - cx) * 0.45, cy - 16 + (py - (cy - 16)) * 0.45);
        c.lineTo(px, py);
        c.stroke();

        const orbR = sid === 'wz_k3' ? 12 : 7;
        c.fillStyle = pal.primary;
        c.beginPath();
        c.arc(px, py, orbR, 0, Math.PI * 2);
        c.fill();
        drawPixelDot(c, px, py, orbR, pal.secondary, pal.core);
      } else {
        // Impact explosion ring
        const exK = (k - 0.55) / 0.45;
        const exR = (sid === 'wz_k3' ? 40 : 28) * (0.4 + exK * 0.8);
        drawTiltedEllipse(c, tsx, tsy - 10, exR, exR * 0.82, pal.glowFill, pal.secondary, 2.2);
      }
    } else if (v.type === 'lightning') {
      if (sid === 'wz_k1') {
        // Aqua Jail Explosion: contracting sapphire prison bars + splash crown
        const colR = 26 * (1 - k * 0.45);
        for (let i = 0; i < Math.min(4, targets.length); i++) {
          const [gx, gy] = w2s(targets[i].x, targets[i].y);
          drawTiltedEllipse(c, gx, gy - 12, colR, colR * 0.7, pal.glowFill, pal.secondary, 2);
          c.fillStyle = pal.core;
          c.fillRect(gx - 2, gy - 34 * (1 - k * 0.4), 4, 24);
        }
      } else {
        // Sky-to-ground primary bolt
        drawJaggedBolt(c, tsx + Math.sin(v.seed) * 14, tsy - 135, tsx, tsy - 6, 7, 11, v.seed, pal.primary, '#ffffff', sid === 'wz_b3' ? 4.5 : 3);
        // Chain arcs between hit mobs on Lightning Chain / Residual / Storm
        if ((sid === 'wz_b2' || sid === 'wz_a3' || sid === 'wz_b3' || v.isAoe) && targets.length > 1) {
          let prevX = tsx;
          let prevY = tsy - 12;
          for (let i = 1; i < Math.min(5, targets.length); i++) {
            const [nx, ny] = w2s(targets[i].x, targets[i].y);
            drawJaggedBolt(c, prevX, prevY, nx, ny - 12, 4, 7, v.seed + i, pal.primary, '#ffffff', 2.2);
            prevX = nx;
            prevY = ny - 12;
          }
        }
      }
    } else if (v.type === 'meteor') {
      if (sid === 'wz_b4') {
        // Blizzard: 7 diagonal falling pixel ice spears
        for (let i = 0; i < 7; i++) {
          const tgt = targets[i % targets.length];
          const [gx, gy] = w2s(tgt.x, tgt.y);
          const ox = Math.sin(v.seed + i * 2.1) * 26;
          const oy = Math.cos(v.seed + i * 1.7) * 14;
          const drop = clamp(k * 1.9 - i * 0.08, 0, 1);
          const sx0 = gx + ox + 28 * (1 - drop);
          const sy0 = gy + oy - 95 * (1 - drop);
          drawFeatherArrow(c, sx0, sy0, 1.9, 14, 18, '#38bdf8', '#f0f9ff');
        }
      } else {
        // Blazing meteors / Bolide of Destruction
        const count = sid === 'wz_k2' ? 2 : 4;
        for (let i = 0; i < count; i++) {
          const tgt = targets[i % targets.length];
          const [gx, gy] = w2s(tgt.x, tgt.y);
          const ox = i === 0 ? 0 : Math.cos(v.seed + i * 2.1) * 24;
          const oy = i === 0 ? 0 : Math.sin(v.seed + i * 2.1) * 12;
          const fall = clamp(k * 1.8 - i * 0.12, 0, 1);
          const mx = gx + ox - 44 * (1 - fall);
          const my = gy + oy - 110 * (1 - fall);
          if (fall < 0.96) {
            c.strokeStyle = '#f97316';
            c.lineWidth = sid === 'wz_k2' ? 8 : 5;
            c.beginPath();
            c.moveTo(mx - 14, my - 34);
            c.lineTo(mx, my);
            c.stroke();
            drawPixelDot(c, mx, my, sid === 'wz_k2' ? 14 : 9, '#f97316', '#fffbeb');
          } else {
            const shockR = (sid === 'wz_k2' ? 38 : 24) * (1 - (1 - k) * 0.4);
            drawTiltedEllipse(c, gx + ox, gy + oy, shockR, shockR * TILT, null, '#fbbf24', 2);
          }
        }
      }
    } else if (v.type === 'heal_aura') {
      // Ascending sanctuary light ribbons around Wizard
      for (let i = 0; i < 4; i++) {
        const ox = (i - 1.5) * 12;
        const h = 28 + k * 24;
        c.fillStyle = i % 2 === 0 ? '#34d399' : '#fde68a';
        c.fillRect(cx + ox - 1, cy - 8 - h, 2, 16);
      }
    } else if (v.type === 'cataclysm') {
      // Godr Sphera hydro + flame converging vortex arcs
      const spin = k * 8;
      const r = 46 * (1 - k * 0.35);
      drawPixelSlashArc(c, tsx, tsy - 14, r, r * 0.72, spin, spin + 2.4, '#f97316', '#fffbeb', 6);
      drawPixelSlashArc(c, tsx, tsy - 14, r, r * 0.72, spin + Math.PI, spin + Math.PI + 2.4, '#38bdf8', '#f0f9ff', 6);
      if (k > 0.45) {
        const blastR = ((k - 0.45) / 0.55) * 62;
        drawTiltedEllipse(c, tsx, tsy - 12, blastR, blastR * TILT, null, '#fffbeb', 2.4);
      }
    }
    // ------------------------------------------------------------------
    // STRIKER GAUNTLET, WOLF DASH, SPIRAL, ECHO CLONES
    // ------------------------------------------------------------------
    else if (v.type === 'punch_gold') {
      if (sid === 's_b3') {
        // Fist Fury: 5 rapid staggered golden impact bursts
        for (let i = 0; i < 5; i++) {
          const ox = v.dir * (16 + ((i * 11) % 24));
          const oy = -18 + ((i * 9) % 18) - 6;
          const p = clamp(k * 2.4 - i * 0.16, 0, 1);
          if (p > 0 && p < 1) {
            drawPixelDot(c, cx + ox, cy + oy, 10 * (1 - p * 0.4), '#f59e0b', '#fffbeb');
          }
        }
      } else {
        // Directional shock-cone burst + crisp uppercut / axe-kick arc
        const coneLen = 28 + k * 14;
        c.strokeStyle = pal.primary;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(cx + v.dir * 10, cy - 16);
        c.lineTo(cx + v.dir * (10 + coneLen), cy - 22);
        c.moveTo(cx + v.dir * 10, cy - 12);
        c.lineTo(cx + v.dir * (10 + coneLen), cy - 6);
        c.stroke();
        drawPixelDot(c, tsx, tsy - 14, 12 * (1 - k * 0.4), pal.primary, '#ffffff');
      }
    } else if (v.type === 'wolf_dash') {
      // Triple golden beast-claw slash marks + dash speed lines
      const slant = v.dir * 0.35;
      for (let i = -1; i <= 1; i++) {
        drawPixelSlashArc(
          c,
          tsx,
          tsy - 14 + i * 6,
          26,
          12,
          -1.0,
          1.0,
          i === 0 ? '#fde047' : '#f59e0b',
          '#fffbeb',
          4,
          slant,
        );
      }
      c.strokeStyle = 'rgba(251,191,36,0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx, cy - 16);
      c.lineTo(tsx, tsy - 16);
      c.stroke();
    } else if (v.type === 'spiral_gold') {
      if (sid === 's_k2') {
        // Spiral Cannon horizontal drill rings toward target
        for (let i = 0; i < 4; i++) {
          const u = i / 3;
          const rx = cx + (tsx - cx) * u;
          const ry = cy - 14 + (tsy - cy) * u;
          const r = 10 + i * 4;
          drawTiltedEllipse(c, rx, ry, r * 0.45, r, null, i % 2 === 0 ? '#fbbf24' : '#fffbeb', 2.2);
        }
      } else {
        // Spinning golden chi cyclone ribbons around pack
        const r = 34 + k * 14;
        const spin = k * 11;
        drawPixelSlashArc(c, tsx, tsy - 14, r, r * TILT, spin, spin + 2.8, '#f59e0b', '#fffbeb', 6);
        drawPixelSlashArc(c, tsx, tsy - 26, r * 0.72, r * 0.42, -spin, -spin + 2.5, '#fde047', '#ffffff', 4);
      }
    } else if (v.type === 'echo_clones') {
      // Converging golden shockwaves from flanking clones to center
      const ringR = 18 + k * 44;
      drawTiltedEllipse(c, tsx, tsy - 14, ringR, ringR * TILT, null, '#fde047', 2.6);
      drawPixelDot(c, tsx, tsy - 14, 14 * (1 - k * 0.35), '#f59e0b', '#ffffff');
    }
    // ------------------------------------------------------------------
    // ARCHER & WIZARD BEAMS, FANS, ARROW RAIN, GREATBOW BLAST
    // ------------------------------------------------------------------
    else if (v.type === 'arrow_beam') {
      const beamW = sid === 'a_a4' || sid === 'a_c4' || sid === 'a_k1' ? 7 : 4;
      const dist = Math.hypot(tsx - cx, tsy - 14 - (cy - 16));
      const extend = Math.max(dist + (v.isAoe ? 42 : 12), 70);
      const ex = cx + Math.cos(aimAng) * extend;
      const ey = cy - 16 + Math.sin(aimAng) * extend;

      // Recoil ring at bow/staff
      drawTiltedEllipse(c, cx + Math.cos(aimAng) * 14, cy - 16 + Math.sin(aimAng) * 14, 6, 12, null, pal.secondary, 1.8);

      // Luminous energy lance
      c.strokeStyle = pal.primary;
      c.lineWidth = beamW * (1 - k * 0.45);
      c.beginPath();
      c.moveTo(cx + Math.cos(aimAng) * 12, cy - 16 + Math.sin(aimAng) * 12);
      c.lineTo(ex, ey);
      c.stroke();

      c.strokeStyle = '#ffffff';
      c.lineWidth = Math.max(1.5, beamW * 0.38);
      c.stroke();

      drawPixelDot(c, tsx, tsy - 14, beamW + 4, pal.secondary, '#ffffff');
      if (sid === 'a_c1' || sid === 'a_c4') {
        const ringR = 16 + k * 24;
        drawTiltedEllipse(c, tsx, tsy + 2, ringR, ringR * TILT, null, pal.secondary, 1.8);
      }
    } else if (v.type === 'arrow_fan') {
      const count = sid === 'a_k2' ? 7 : sid === 'a_b3' || sid === 'a_c3' ? 5 : sid === 'a_b2' ? 3 : 2;
      const arcSpread = count >= 7 ? 0.95 : count >= 5 ? 0.72 : 0.38;
      const flight = clamp(k * 1.85, 0, 1);
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1) - 0.5;
        const a = aimAng + u * arcSpread;
        const dist = 24 + flight * 145;
        const ax = cx + Math.cos(a) * dist;
        const ay = cy - 16 + Math.sin(a) * dist;
        drawFeatherArrow(c, ax, ay, a, 14, 24, pal.primary, pal.core);
      }
    } else if (v.type === 'arrow_rain') {
      const shafts = sid === 'a_k3' || sid === 'a_b4' ? 8 : 6;
      for (let i = 0; i < shafts; i++) {
        const tgt = targets[i % targets.length];
        const [gx, gy] = w2s(tgt.x, tgt.y);
        const ox = Math.sin(v.seed + i * 2.4) * 28;
        const oy = Math.cos(v.seed + i * 1.9) * 15;
        const drop = clamp(k * 1.95 - i * 0.07, 0, 1);
        const px = gx + ox - 18 * (1 - drop);
        const py = gy + oy - 98 * (1 - drop);
        drawFeatherArrow(c, px, py, 1.38, 16, 22, pal.primary, pal.core);
      }
    } else if (v.type === 'greatbow_blast') {
      // Charge bow sigil -> blazing solar lance -> expanding target ring
      drawTiltedEllipse(c, cx + Math.cos(aimAng) * 16, cy - 16 + Math.sin(aimAng) * 16, 9, 18, null, '#fde047', 2.2);
      c.strokeStyle = '#34d399';
      c.lineWidth = 9 * (1 - k * 0.4);
      c.beginPath();
      c.moveTo(cx + Math.cos(aimAng) * 16, cy - 16 + Math.sin(aimAng) * 16);
      c.lineTo(tsx + Math.cos(aimAng) * 32, tsy - 14 + Math.sin(aimAng) * 32);
      c.stroke();
      c.strokeStyle = '#fffbeb';
      c.lineWidth = 3.5;
      c.stroke();

      const blastR = 18 + k * 48;
      drawTiltedEllipse(c, tsx, tsy - 12, blastR, blastR * TILT, null, '#fbbf24', 2.4);
    } else if (v.type === 'lvl') {
      // Golden ascending level-up light column
      const h = 68 * Math.sin(k * Math.PI);
      c.fillStyle = 'rgba(251,191,36,0.22)';
      c.fillRect(cx - 12, cy - h, 24, h);
      c.fillStyle = '#fef08a';
      c.fillRect(cx - 2, cy - h - 8, 4, h);
    }

    // Subtle Flow bonus diamond spark on impact
    if (v.hasFlow && k > 0.18 && k < 0.65) {
      drawPixelDot(c, tsx + v.dir * 8, tsy - 22, 6, pal.secondary, '#ffffff');
    }

    c.restore();
  }

  // Pass 5: Snapped Pixel Core Particles
  for (const pt of pool.particles) {
    const k = clamp(pt.t / pt.dur, 0, 1);
    const fade = 1 - k * k;
    const [sx, sy] = w2s(pt.x, pt.y);
    c.save();
    c.globalAlpha = pt.kind === 'smoke' ? fade * 0.55 : fade;
    const drawSize = pt.kind === 'smoke' ? pt.size + k * 4 : Math.max(2, pt.size * (1 - k * 0.45));
    drawPixelDot(c, sx, sy - pt.z, drawSize, pt.color, pt.coreColor);
    c.restore();
  }
}

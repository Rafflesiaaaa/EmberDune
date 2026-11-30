export const STORAGE_KEY = 'bdo_ragnarok_idle_save_v1';
export const PREF_KEY = 'emberdune_menu_prefs_v1';
export const AUDIO_KEY = 'emberdune_audio_v1';
export const AUTOBOSS_KEY = 'emberdune_autoboss';
export const WIN_POS_KEY = 'emberdune_ui_win';

export const MAX_OFFLINE_SECONDS = 12 * 3600;
export const SPOT_BOSS_KILLS = 100;

export function formatNum(n: number): string {
  const num = Number(n) || 0;
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return Math.floor(num).toLocaleString('en-US');
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function rng(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

export function hash2(ix: number, iy: number, seed = 1337): number {
  let h = Math.imul(ix ^ seed, 374761393) + Math.imul(iy ^ (seed * 3), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function cleanMap<T extends Record<string, any>>(
  obj: unknown,
  allowedKeys?: string[],
): T {
  const out: Record<string, any> = {};
  if (!obj || typeof obj !== 'object') return out as T;
  const allow = allowedKeys ? new Set(allowedKeys) : null;
  for (const [k, v] of Object.entries(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (allow && !allow.has(k)) continue;
    out[k] = v;
  }
  return out as T;
}

export function escapeHtml(str: string): string {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

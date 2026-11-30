import type { ClassId, SkillConfig } from '../types/game';

export interface SfxBus {
  ctx: AudioContext;
  out: GainNode;
  noiseBuf: AudioBuffer | null;
}

export interface SkillCastAudioMeta {
  hasFlow: boolean;
  chainCount: number;
  classId: ClassId;
}

type SfxLayer =
  | {
      kind: 'sub';
      at: number; // ms offset
      f0: number;
      f1: number;
      dur: number;
      gain: number;
      wave?: OscillatorType;
      click?: number;
    }
  | {
      kind: 'sweep';
      at: number;
      dur: number;
      gain: number;
      filter: BiquadFilterType;
      f0: number;
      f1: number;
      q?: number;
      noise?: number; // 0..1 noise mix (default 1)
      oscWave?: OscillatorType;
      oscF0?: number;
      oscF1?: number;
      oscGain?: number;
    }
  | {
      kind: 'ring';
      at: number;
      freq: number;
      ratios: number[];
      dur: number;
      gain: number;
      wave?: OscillatorType;
      slide?: number;
    }
  | {
      kind: 'zap';
      at: number;
      f0: number;
      f1: number;
      dur: number;
      gain: number;
      rate?: number;
      depth?: number;
    }
  | {
      kind: 'twang';
      at: number;
      freq: number;
      dur: number;
      gain: number;
      airFreq?: number;
    }
  | {
      kind: 'crackle';
      at: number;
      count: number;
      spreadMs: number;
      fMin: number;
      fMax: number;
      q?: number;
      gain: number;
      ping?: boolean;
    }
  | {
      kind: 'chord';
      at: number;
      freqs: number[];
      dur: number;
      gain: number;
      wave?: OscillatorType;
      staggerMs?: number;
    };

type SkillRecipe = SfxLayer[];

const recentCombatCasts: number[] = [];
const lastSkillTimes: Record<string, number> = {};
const activeVoiceEnds: number[] = [];
const MAX_ACTIVE_VOICES = 28;

function clampFreq(ctx: AudioContext, hz: number): number {
  const maxHz = Math.max(4000, Math.min(18000, ctx.sampleRate * 0.44));
  return Math.max(30, Math.min(maxHz, hz));
}

function trackVoice(ctx: AudioContext, startTime: number, durSec: number): boolean {
  const now = ctx.currentTime;
  while (activeVoiceEnds.length && activeVoiceEnds[0] <= now) {
    activeVoiceEnds.shift();
  }
  if (activeVoiceEnds.length >= MAX_ACTIVE_VOICES) return false;
  activeVoiceEnds.push(startTime + durSec + 0.04);
  if (activeVoiceEnds.length > 1) {
    activeVoiceEnds.sort((a, b) => a - b);
  }
  return true;
}

function renderSub(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'sub' }>,
  pitch: number,
  gainScale: number,
): void {
  const { ctx, out } = bus;
  if (!trackVoice(ctx, t, layer.dur)) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = layer.wave || 'triangle';
  const f0 = clampFreq(ctx, layer.f0 * pitch);
  const f1 = clampFreq(ctx, layer.f1 * pitch);
  const v = Math.max(0.002, layer.gain * gainScale);

  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + Math.max(0.02, layer.dur));

  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(v, t + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + layer.dur);

  osc.connect(amp);
  amp.connect(out);
  osc.start(t);
  osc.stop(t + layer.dur + 0.02);

  if (layer.click && layer.click > 0 && trackVoice(ctx, t, 0.025)) {
    const ck = ctx.createOscillator();
    const ca = ctx.createGain();
    ck.type = 'square';
    ck.frequency.setValueAtTime(clampFreq(ctx, f0 * 3.1), t);
    ck.frequency.exponentialRampToValueAtTime(clampFreq(ctx, f1 * 1.4), t + 0.022);
    ca.gain.setValueAtTime(0.0001, t);
    ca.gain.linearRampToValueAtTime(layer.click * gainScale, t + 0.002);
    ca.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
    ck.connect(ca);
    ca.connect(out);
    ck.start(t);
    ck.stop(t + 0.03);
  }
}

function renderSweep(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'sweep' }>,
  pitch: number,
  gainScale: number,
): void {
  const { ctx, out, noiseBuf } = bus;
  const noiseMix = layer.noise ?? 1;
  const dur = Math.max(0.03, layer.dur);

  if (noiseMix > 0 && noiseBuf && trackVoice(ctx, t, dur)) {
    const src = ctx.createBufferSource();
    const flt = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    src.buffer = noiseBuf;
    flt.type = layer.filter;
    flt.Q.value = Math.max(0.4, Math.min(14, layer.q ?? 2.2));
    flt.frequency.setValueAtTime(clampFreq(ctx, layer.f0 * pitch), t);
    flt.frequency.exponentialRampToValueAtTime(clampFreq(ctx, layer.f1 * pitch), t + dur);

    const v = Math.max(0.002, layer.gain * noiseMix * gainScale);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(v, t + Math.min(0.012, dur * 0.2));
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(flt);
    flt.connect(amp);
    amp.connect(out);
    src.start(t, Math.random() * 0.45);
    src.stop(t + dur + 0.02);
  }

  if (layer.oscWave && layer.oscF0 && trackVoice(ctx, t, dur)) {
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = layer.oscWave;
    osc.frequency.setValueAtTime(clampFreq(ctx, layer.oscF0 * pitch), t);
    osc.frequency.exponentialRampToValueAtTime(
      clampFreq(ctx, (layer.oscF1 ?? layer.oscF0 * 0.7) * pitch),
      t + dur,
    );
    flt.type = 'lowpass';
    flt.Q.value = Math.max(0.7, Math.min(8, (layer.q ?? 2) * 0.8));
    flt.frequency.setValueAtTime(clampFreq(ctx, layer.f0 * pitch), t);
    flt.frequency.exponentialRampToValueAtTime(clampFreq(ctx, layer.f1 * pitch), t + dur);

    const ov = Math.max(0.002, (layer.oscGain ?? layer.gain * 0.65) * gainScale);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(ov, t + 0.007);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(flt);
    flt.connect(amp);
    amp.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

function renderRing(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'ring' }>,
  pitch: number,
  gainScale: number,
): void {
  const { ctx, out } = bus;
  const dur = Math.max(0.03, layer.dur);
  const count = layer.ratios.length;
  layer.ratios.forEach((ratio, idx) => {
    const pDur = dur * (idx === 0 ? 1 : Math.max(0.45, 0.9 - idx * 0.14));
    if (!trackVoice(ctx, t, pDur)) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = layer.wave || (idx === 0 ? 'triangle' : 'sine');
    const f0 = clampFreq(ctx, layer.freq * ratio * pitch);
    osc.frequency.setValueAtTime(f0, t);
    if (layer.slide && layer.slide !== 1) {
      osc.frequency.exponentialRampToValueAtTime(clampFreq(ctx, f0 * layer.slide), t + pDur);
    }
    const v = Math.max(0.001, (layer.gain / Math.max(1, count * 0.72)) * (idx === 0 ? 1 : 0.62) * gainScale);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + pDur);

    osc.connect(amp);
    amp.connect(out);
    osc.start(t);
    osc.stop(t + pDur + 0.02);
  });
}

function renderZap(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'zap' }>,
  pitch: number,
  gainScale: number,
): void {
  const dur = Math.max(0.03, layer.dur);
  const { ctx, out } = bus;
  if (!trackVoice(ctx, t, dur)) return;
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const flt = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  carrier.type = 'sawtooth';
  carrier.frequency.setValueAtTime(clampFreq(ctx, layer.f0 * pitch), t);
  carrier.frequency.exponentialRampToValueAtTime(clampFreq(ctx, layer.f1 * pitch), t + dur);

  mod.type = 'square';
  mod.frequency.setValueAtTime(layer.rate ?? 42, t);
  modGain.gain.setValueAtTime(layer.depth ?? 190, t);

  flt.type = 'bandpass';
  flt.frequency.setValueAtTime(clampFreq(ctx, (layer.f0 + layer.f1) * 0.9 * pitch), t);
  flt.Q.value = 1.6;

  const v = Math.max(0.002, layer.gain * gainScale);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(v, t + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(flt);
  flt.connect(amp);
  amp.connect(out);

  mod.start(t);
  carrier.start(t);
  mod.stop(t + dur + 0.02);
  carrier.stop(t + dur + 0.02);
}

function renderTwang(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'twang' }>,
  pitch: number,
  gainScale: number,
): void {
  const dur = Math.max(0.04, layer.dur);
  const { ctx, out, noiseBuf } = bus;
  if (!trackVoice(ctx, t, dur)) return;
  const osc = ctx.createOscillator();
  const flt = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  const f = clampFreq(ctx, layer.freq * pitch);
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(clampFreq(ctx, f * 1.18), t);
  osc.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.035, dur * 0.45));
  osc.frequency.exponentialRampToValueAtTime(clampFreq(ctx, f * 0.94), t + dur);

  flt.type = 'lowpass';
  flt.Q.value = 3.4;
  flt.frequency.setValueAtTime(clampFreq(ctx, f * 6.5), t);
  flt.frequency.exponentialRampToValueAtTime(clampFreq(ctx, f * 2.1), t + dur);

  const v = Math.max(0.002, layer.gain * gainScale);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(v, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(flt);
  flt.connect(amp);
  amp.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);

  if (noiseBuf && trackVoice(ctx, t, 0.06)) {
    const src = ctx.createBufferSource();
    const nf = ctx.createBiquadFilter();
    const na = ctx.createGain();
    src.buffer = noiseBuf;
    nf.type = 'bandpass';
    nf.Q.value = 3.2;
    const af = clampFreq(ctx, (layer.airFreq ?? 2600) * pitch);
    nf.frequency.setValueAtTime(af, t);
    nf.frequency.exponentialRampToValueAtTime(clampFreq(ctx, af * 1.65), t + 0.055);
    na.gain.setValueAtTime(0.0001, t);
    na.gain.linearRampToValueAtTime(v * 0.65, t + 0.004);
    na.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(nf);
    nf.connect(na);
    na.connect(out);
    src.start(t, Math.random() * 0.4);
    src.stop(t + 0.075);
  }
}

function renderCrackle(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'crackle' }>,
  pitch: number,
  gainScale: number,
  denseMode: boolean,
): void {
  const { ctx, out, noiseBuf } = bus;
  const count = denseMode ? Math.max(2, Math.ceil(layer.count * 0.6)) : layer.count;
  const stepSec = (layer.spreadMs / 1000) / Math.max(1, count);

  for (let i = 0; i < count; i++) {
    const gt = t + i * stepSec;
    const dur = 0.032 + (i % 2) * 0.014;
    const freq = clampFreq(
      ctx,
      (layer.fMin + ((layer.fMax - layer.fMin) * (i + 0.5)) / count + (Math.random() - 0.5) * 180) * pitch,
    );

    if (layer.ping) {
      if (!trackVoice(ctx, gt, dur + 0.02)) continue;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, gt);
      osc.frequency.exponentialRampToValueAtTime(clampFreq(ctx, freq * 0.72), gt + dur + 0.015);
      amp.gain.setValueAtTime(0.0001, gt);
      amp.gain.linearRampToValueAtTime(layer.gain * gainScale, gt + 0.003);
      amp.gain.exponentialRampToValueAtTime(0.0001, gt + dur + 0.02);
      osc.connect(amp);
      amp.connect(out);
      osc.start(gt);
      osc.stop(gt + dur + 0.03);
    } else if (noiseBuf && trackVoice(ctx, gt, dur)) {
      const src = ctx.createBufferSource();
      const flt = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      src.buffer = noiseBuf;
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(freq, gt);
      flt.Q.value = layer.q ?? 3.5;
      amp.gain.setValueAtTime(0.0001, gt);
      amp.gain.linearRampToValueAtTime(layer.gain * gainScale, gt + 0.002);
      amp.gain.exponentialRampToValueAtTime(0.0001, gt + dur);
      src.connect(flt);
      flt.connect(amp);
      amp.connect(out);
      src.start(gt, Math.random() * 0.5);
      src.stop(gt + dur + 0.015);
    }
  }
}

function renderChord(
  bus: SfxBus,
  t: number,
  layer: Extract<SfxLayer, { kind: 'chord' }>,
  pitch: number,
  gainScale: number,
): void {
  const { ctx, out } = bus;
  const dur = Math.max(0.05, layer.dur);
  const stagger = (layer.staggerMs ?? 0) / 1000;
  layer.freqs.forEach((rawF, idx) => {
    const nt = t + idx * stagger;
    if (!trackVoice(ctx, nt, dur)) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = layer.wave || 'triangle';
    osc.frequency.setValueAtTime(clampFreq(ctx, rawF * pitch), nt);
    const v = Math.max(0.002, (layer.gain / Math.max(1, layer.freqs.length * 0.65)) * gainScale);
    amp.gain.setValueAtTime(0.0001, nt);
    amp.gain.linearRampToValueAtTime(v, nt + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, nt + dur);
    osc.connect(amp);
    amp.connect(out);
    osc.start(nt);
    osc.stop(nt + dur + 0.03);
  });
}

function playLayer(
  bus: SfxBus,
  baseTime: number,
  layer: SfxLayer,
  pitch: number,
  gainScale: number,
  denseMode: boolean,
): void {
  const t = baseTime + Math.max(0, layer.at) / 1000;
  switch (layer.kind) {
    case 'sub':
      renderSub(bus, t, layer, pitch, gainScale);
      break;
    case 'sweep':
      renderSweep(bus, t, layer, pitch, gainScale);
      break;
    case 'ring':
      renderRing(bus, t, layer, pitch, gainScale);
      break;
    case 'zap':
      renderZap(bus, t, layer, pitch, gainScale);
      break;
    case 'twang':
      renderTwang(bus, t, layer, pitch, gainScale);
      break;
    case 'crackle':
      renderCrackle(bus, t, layer, pitch, gainScale, denseMode);
      break;
    case 'chord':
      renderChord(bus, t, layer, pitch, gainScale);
      break;
  }
}

// =====================================================================
// All 80 Skill Recipes Across 5 Classes (A / B / C / Awakening x 4 Steps)
// =====================================================================
const SKILL_RECIPES: Record<string, SkillRecipe> = {
  // ---------------- WARRIOR (Longsword, Shield & Great Sword) ----------------
  w_a1: [
    // Slash
    { kind: 'sweep', at: 0, dur: 0.09, gain: 0.14, filter: 'bandpass', f0: 2100, f1: 720, q: 2.2, oscWave: 'sawtooth', oscF0: 320, oscF1: 140, oscGain: 0.07 },
    { kind: 'ring', at: 28, freq: 920, ratios: [1, 1.56], dur: 0.09, gain: 0.09, slide: 0.88 },
    { kind: 'sub', at: 32, f0: 145, f1: 58, dur: 0.09, gain: 0.13 },
  ],
  w_a2: [
    // Shield Charge
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.12, filter: 'lowpass', f0: 420, f1: 1100, q: 1.8 },
    { kind: 'sub', at: 45, f0: 130, f1: 42, dur: 0.16, gain: 0.21, click: 0.08 },
    { kind: 'ring', at: 48, freq: 480, ratios: [1, 1.41, 2.24], dur: 0.17, gain: 0.12, wave: 'triangle', slide: 0.94 },
  ],
  w_a3: [
    // Ground Roar
    { kind: 'sub', at: 0, f0: 98, f1: 38, dur: 0.28, gain: 0.22, wave: 'sawtooth' },
    { kind: 'sweep', at: 25, dur: 0.24, gain: 0.16, filter: 'bandpass', f0: 360, f1: 140, q: 2.4, oscWave: 'sawtooth', oscF0: 190, oscF1: 85, oscGain: 0.1 },
    { kind: 'crackle', at: 75, count: 4, spreadMs: 110, fMin: 280, fMax: 850, q: 2.2, gain: 0.08 },
  ],
  w_a4: [
    // Spinning Slash
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.14, filter: 'bandpass', f0: 850, f1: 2400, q: 2.6, oscWave: 'sawtooth', oscF0: 260, oscF1: 420, oscGain: 0.07 },
    { kind: 'ring', at: 45, freq: 1120, ratios: [1, 1.48, 2.3], dur: 0.12, gain: 0.11 },
    { kind: 'sweep', at: 105, dur: 0.14, gain: 0.16, filter: 'bandpass', f0: 2500, f1: 680, q: 2.4, oscWave: 'sawtooth', oscF0: 380, oscF1: 130, oscGain: 0.09 },
    { kind: 'sub', at: 115, f0: 140, f1: 46, dur: 0.15, gain: 0.18 },
  ],
  w_b1: [
    // Forward Slash
    { kind: 'sweep', at: 0, dur: 0.07, gain: 0.11, filter: 'highpass', f0: 900, f1: 2200, q: 1.5 },
    { kind: 'sweep', at: 32, dur: 0.1, gain: 0.14, filter: 'bandpass', f0: 1850, f1: 540, q: 2.3, oscWave: 'triangle', oscF0: 310, oscF1: 120, oscGain: 0.08 },
    { kind: 'sub', at: 38, f0: 150, f1: 55, dur: 0.1, gain: 0.14 },
  ],
  w_b2: [
    // Heavy Strike
    { kind: 'sweep', at: 0, dur: 0.07, gain: 0.08, filter: 'bandpass', f0: 450, f1: 1200, q: 2.2 },
    { kind: 'sub', at: 65, f0: 142, f1: 36, dur: 0.21, gain: 0.24, click: 0.09 },
    { kind: 'ring', at: 68, freq: 620, ratios: [1, 1.52, 2.48], dur: 0.18, gain: 0.12, slide: 0.85 },
  ],
  w_b3: [
    // Ground Smash
    { kind: 'sub', at: 20, f0: 115, f1: 34, dur: 0.26, gain: 0.24, click: 0.08 },
    { kind: 'sweep', at: 25, dur: 0.2, gain: 0.17, filter: 'lowpass', f0: 950, f1: 180, q: 1.9 },
    { kind: 'crackle', at: 65, count: 5, spreadMs: 130, fMin: 240, fMax: 1100, q: 2.4, gain: 0.09 },
  ],
  w_b4: [
    // Scars of Dusk
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.14, filter: 'bandpass', f0: 1200, f1: 2800, q: 2.8, oscWave: 'sawtooth', oscF0: 360, oscF1: 620, oscGain: 0.08 },
    { kind: 'ring', at: 35, freq: 1280, ratios: [1, 1.61], dur: 0.12, gain: 0.1 },
    { kind: 'sweep', at: 105, dur: 0.14, gain: 0.16, filter: 'bandpass', f0: 2700, f1: 580, q: 2.8, oscWave: 'sawtooth', oscF0: 540, oscF1: 140, oscGain: 0.1 },
    { kind: 'sub', at: 110, f0: 138, f1: 40, dur: 0.18, gain: 0.2 },
  ],
  w_c1: [
    // Charging Thrust
    { kind: 'sweep', at: 0, dur: 0.09, gain: 0.13, filter: 'bandpass', f0: 650, f1: 2900, q: 3.1, oscWave: 'triangle', oscF0: 290, oscF1: 580, oscGain: 0.07 },
    { kind: 'ring', at: 45, freq: 1480, ratios: [1, 1.38], dur: 0.1, gain: 0.1, slide: 0.9 },
    { kind: 'sub', at: 46, f0: 160, f1: 54, dur: 0.1, gain: 0.14 },
  ],
  w_c2: [
    // Shield Strike
    { kind: 'sub', at: 15, f0: 145, f1: 45, dur: 0.16, gain: 0.2, click: 0.1 },
    { kind: 'ring', at: 18, freq: 410, ratios: [1, 1.44, 2.08], dur: 0.2, gain: 0.13, wave: 'square', slide: 0.95 },
    { kind: 'sweep', at: 20, dur: 0.1, gain: 0.11, filter: 'bandpass', f0: 1300, f1: 520, q: 2.0 },
  ],
  w_c3: [
    // Frenzied Strikes
    { kind: 'sweep', at: 0, dur: 0.07, gain: 0.12, filter: 'bandpass', f0: 1600, f1: 700, q: 2.5 },
    { kind: 'sweep', at: 65, dur: 0.07, gain: 0.13, filter: 'bandpass', f0: 1950, f1: 820, q: 2.6 },
    { kind: 'sweep', at: 130, dur: 0.11, gain: 0.15, filter: 'bandpass', f0: 2400, f1: 620, q: 2.6, oscWave: 'sawtooth', oscF0: 380, oscF1: 150, oscGain: 0.08 },
    { kind: 'ring', at: 140, freq: 1180, ratios: [1, 1.5], dur: 0.12, gain: 0.1 },
  ],
  w_c4: [
    // Seismic Strike
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.1, filter: 'bandpass', f0: 1600, f1: 420, q: 2.2 },
    { kind: 'sub', at: 60, f0: 110, f1: 32, dur: 0.3, gain: 0.26, wave: 'sawtooth', click: 0.09 },
    { kind: 'ring', at: 64, freq: 520, ratios: [1, 1.33, 2.15], dur: 0.22, gain: 0.12, slide: 0.82 },
    { kind: 'crackle', at: 95, count: 5, spreadMs: 140, fMin: 220, fMax: 950, q: 2.0, gain: 0.09 },
  ],
  w_k1: [
    // Solar Flare [Awk]
    { kind: 'sweep', at: 0, dur: 0.12, gain: 0.15, filter: 'bandpass', f0: 680, f1: 2200, q: 2.6, oscWave: 'sawtooth', oscF0: 210, oscF1: 340, oscGain: 0.09 },
    { kind: 'sub', at: 50, f0: 120, f1: 38, dur: 0.2, gain: 0.22 },
    { kind: 'ring', at: 52, freq: 740, ratios: [1, 1.5, 2.25], dur: 0.22, gain: 0.13, slide: 0.9 },
  ],
  w_k2: [
    // Grave Digging [Awk]
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.1, filter: 'lowpass', f0: 900, f1: 280, q: 2.0 },
    { kind: 'sub', at: 58, f0: 105, f1: 32, dur: 0.28, gain: 0.26, click: 0.1 },
    { kind: 'sweep', at: 65, dur: 0.24, gain: 0.16, filter: 'lowpass', f0: 1200, f1: 220, q: 2.6, oscWave: 'sawtooth', oscF0: 180, oscF1: 68, oscGain: 0.1 },
    { kind: 'ring', at: 62, freq: 560, ratios: [1, 1.48, 2.62], dur: 0.22, gain: 0.12 },
  ],
  w_k3: [
    // Merciless [Awk]
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.14, filter: 'bandpass', f0: 1450, f1: 340, q: 2.8, oscWave: 'sawtooth', oscF0: 260, oscF1: 95, oscGain: 0.1 },
    { kind: 'sub', at: 52, f0: 125, f1: 35, dur: 0.24, gain: 0.24, click: 0.09 },
    { kind: 'ring', at: 56, freq: 640, ratios: [1, 1.58, 2.75], dur: 0.25, gain: 0.14, slide: 0.88 },
  ],
  w_k4: [
    // Reckless Blow [Awk Finisher]
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.11, filter: 'bandpass', f0: 320, f1: 1100, q: 3.2, oscWave: 'sawtooth', oscF0: 140, oscF1: 260, oscGain: 0.08 },
    { kind: 'sub', at: 80, f0: 100, f1: 30, dur: 0.34, gain: 0.27, wave: 'sawtooth', click: 0.11 },
    { kind: 'sweep', at: 82, dur: 0.28, gain: 0.19, filter: 'lowpass', f0: 1800, f1: 180, q: 2.3 },
    { kind: 'ring', at: 85, freq: 490, ratios: [1, 1.5, 2.32], dur: 0.28, gain: 0.14, slide: 0.84 },
  ],

  // ---------------- WIZARD (Staff & Godr Sphera) ----------------
  wz_a1: [
    // Fireball
    { kind: 'sweep', at: 0, dur: 0.12, gain: 0.14, filter: 'bandpass', f0: 420, f1: 1650, q: 2.4, oscWave: 'triangle', oscF0: 240, oscF1: 480, oscGain: 0.08 },
    { kind: 'sub', at: 65, f0: 135, f1: 48, dur: 0.16, gain: 0.18 },
    { kind: 'sweep', at: 66, dur: 0.15, gain: 0.15, filter: 'lowpass', f0: 1350, f1: 280, q: 1.8 },
  ],
  wz_a2: [
    // Earth's Response
    { kind: 'sub', at: 0, f0: 95, f1: 35, dur: 0.24, gain: 0.22 },
    { kind: 'crackle', at: 35, count: 5, spreadMs: 135, fMin: 260, fMax: 920, q: 2.8, gain: 0.1 },
    { kind: 'sweep', at: 45, dur: 0.18, gain: 0.13, filter: 'bandpass', f0: 280, f1: 880, q: 2.2 },
  ],
  wz_a3: [
    // Residual Lightning
    { kind: 'zap', at: 0, f0: 1150, f1: 420, dur: 0.11, gain: 0.12, rate: 52, depth: 260 },
    { kind: 'crackle', at: 35, count: 4, spreadMs: 120, fMin: 1800, fMax: 4200, q: 3.6, gain: 0.09 },
    { kind: 'zap', at: 105, f0: 1450, f1: 520, dur: 0.12, gain: 0.1, rate: 64, depth: 310 },
  ],
  wz_a4: [
    // Meteor Shower
    { kind: 'sweep', at: 0, dur: 0.14, gain: 0.11, filter: 'bandpass', f0: 2600, f1: 440, q: 3.4, oscWave: 'sine', oscF0: 1250, oscF1: 240, oscGain: 0.07 },
    { kind: 'sub', at: 85, f0: 112, f1: 34, dur: 0.25, gain: 0.24 },
    { kind: 'sweep', at: 88, dur: 0.22, gain: 0.16, filter: 'lowpass', f0: 1400, f1: 190, q: 1.8 },
    { kind: 'sub', at: 195, f0: 104, f1: 36, dur: 0.2, gain: 0.17 },
  ],
  wz_b1: [
    // Lightning
    { kind: 'zap', at: 0, f0: 1650, f1: 380, dur: 0.13, gain: 0.14, rate: 68, depth: 340 },
    { kind: 'sweep', at: 10, dur: 0.09, gain: 0.14, filter: 'highpass', f0: 2200, f1: 4800, q: 1.8 },
    { kind: 'sub', at: 28, f0: 130, f1: 45, dur: 0.14, gain: 0.15 },
  ],
  wz_b2: [
    // Lightning Chain
    { kind: 'zap', at: 0, f0: 1350, f1: 680, dur: 0.08, gain: 0.12, rate: 56, depth: 240 },
    { kind: 'zap', at: 72, f0: 1680, f1: 820, dur: 0.08, gain: 0.11, rate: 64, depth: 280 },
    { kind: 'zap', at: 144, f0: 2050, f1: 960, dur: 0.1, gain: 0.1, rate: 72, depth: 320 },
  ],
  wz_b3: [
    // Lightning Storm
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.11, filter: 'lowpass', f0: 450, f1: 1200, q: 2.0 },
    { kind: 'zap', at: 45, f0: 1850, f1: 320, dur: 0.18, gain: 0.15, rate: 75, depth: 380 },
    { kind: 'sub', at: 55, f0: 115, f1: 36, dur: 0.24, gain: 0.22 },
    { kind: 'crackle', at: 85, count: 4, spreadMs: 125, fMin: 2100, fMax: 4800, q: 3.4, gain: 0.08 },
  ],
  wz_b4: [
    // Blizzard
    { kind: 'sweep', at: 0, dur: 0.28, gain: 0.15, filter: 'bandpass', f0: 900, f1: 2800, q: 2.5 },
    { kind: 'crackle', at: 45, count: 6, spreadMs: 180, fMin: 1800, fMax: 3900, q: 3.0, gain: 0.09, ping: true },
    { kind: 'chord', at: 60, freqs: [1046, 1318, 1760], dur: 0.24, gain: 0.09, wave: 'sine', staggerMs: 22 },
  ],
  wz_c1: [
    // Magic Arrow
    { kind: 'chord', at: 0, freqs: [880, 1320], dur: 0.09, gain: 0.1, wave: 'triangle', staggerMs: 16 },
    { kind: 'sweep', at: 14, dur: 0.09, gain: 0.11, filter: 'bandpass', f0: 1400, f1: 3200, q: 3.2, oscWave: 'sine', oscF0: 760, oscF1: 1380, oscGain: 0.07 },
  ],
  wz_c2: [
    // Freeze
    { kind: 'chord', at: 0, freqs: [1174, 1568, 2349], dur: 0.22, gain: 0.11, wave: 'sine', staggerMs: 18 },
    { kind: 'crackle', at: 45, count: 4, spreadMs: 90, fMin: 2400, fMax: 4600, q: 4.5, gain: 0.09 },
    { kind: 'ring', at: 75, freq: 1860, ratios: [1, 1.5], dur: 0.14, gain: 0.08, slide: 0.96 },
  ],
  wz_c3: [
    // Healing Lighthouse
    { kind: 'chord', at: 0, freqs: [523.25, 659.25, 783.99, 1046.5], dur: 0.34, gain: 0.14, wave: 'triangle', staggerMs: 36 },
    { kind: 'sweep', at: 15, dur: 0.22, gain: 0.09, filter: 'bandpass', f0: 1200, f1: 3400, q: 2.8 },
    { kind: 'ring', at: 120, freq: 1568, ratios: [1, 1.5], dur: 0.22, gain: 0.08 },
  ],
  wz_c4: [
    // Earthquake
    { kind: 'sub', at: 0, f0: 88, f1: 28, dur: 0.32, gain: 0.25, wave: 'sawtooth' },
    { kind: 'sweep', at: 20, dur: 0.26, gain: 0.16, filter: 'lowpass', f0: 680, f1: 140, q: 2.5 },
    { kind: 'sub', at: 135, f0: 96, f1: 32, dur: 0.22, gain: 0.19, click: 0.07 },
  ],
  wz_k1: [
    // Aqua Jail Explosion [Awk]
    { kind: 'sweep', at: 0, dur: 0.14, gain: 0.13, filter: 'bandpass', f0: 380, f1: 1850, q: 5.5, oscWave: 'sine', oscF0: 320, oscF1: 720, oscGain: 0.07 },
    { kind: 'sub', at: 78, f0: 140, f1: 46, dur: 0.18, gain: 0.2 },
    { kind: 'crackle', at: 82, count: 5, spreadMs: 110, fMin: 900, fMax: 2400, q: 5.2, gain: 0.1, ping: true },
  ],
  wz_k2: [
    // Bolide of Destruction [Awk]
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.12, filter: 'lowpass', f0: 360, f1: 1400, q: 2.4, oscWave: 'sawtooth', oscF0: 180, oscF1: 320, oscGain: 0.08 },
    { kind: 'sub', at: 72, f0: 108, f1: 32, dur: 0.28, gain: 0.25, click: 0.09 },
    { kind: 'sweep', at: 75, dur: 0.22, gain: 0.17, filter: 'lowpass', f0: 1600, f1: 210, q: 2.0 },
  ],
  wz_k3: [
    // Water Sphere [Awk]
    { kind: 'sweep', at: 0, dur: 0.18, gain: 0.14, filter: 'bandpass', f0: 520, f1: 1450, q: 6.0, oscWave: 'triangle', oscF0: 290, oscF1: 420, oscGain: 0.08 },
    { kind: 'sub', at: 95, f0: 128, f1: 42, dur: 0.2, gain: 0.21 },
    { kind: 'crackle', at: 100, count: 4, spreadMs: 95, fMin: 1100, fMax: 2600, q: 4.5, gain: 0.09, ping: true },
  ],
  wz_k4: [
    // Cataclysm [Awk Finisher]
    { kind: 'chord', at: 0, freqs: [392, 587, 880], dur: 0.14, gain: 0.11, wave: 'sawtooth', staggerMs: 18 },
    { kind: 'sub', at: 80, f0: 96, f1: 29, dur: 0.34, gain: 0.27, click: 0.1 },
    { kind: 'zap', at: 84, f0: 1550, f1: 290, dur: 0.2, gain: 0.13, rate: 58, depth: 320 },
    { kind: 'sweep', at: 86, dur: 0.28, gain: 0.17, filter: 'bandpass', f0: 2200, f1: 320, q: 2.4 },
  ],

  // ---------------- NINJA (Shortsword, Shuriken & 6 Sura Katanas) ----------------
  n_a1: [
    // Fox Claw
    { kind: 'sweep', at: 0, dur: 0.06, gain: 0.13, filter: 'highpass', f0: 1800, f1: 4200, q: 2.4 },
    { kind: 'ring', at: 12, freq: 1620, ratios: [1, 1.5], dur: 0.07, gain: 0.09, slide: 0.85 },
    { kind: 'sweep', at: 62, dur: 0.07, gain: 0.14, filter: 'highpass', f0: 2100, f1: 4600, q: 2.6 },
    { kind: 'ring', at: 72, freq: 1840, ratios: [1, 1.5], dur: 0.08, gain: 0.09, slide: 0.84 },
  ],
  n_a2: [
    // Ankle Cutter
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.13, filter: 'bandpass', f0: 1100, f1: 2600, q: 3.2, oscWave: 'triangle', oscF0: 420, oscF1: 210, oscGain: 0.07 },
    { kind: 'sub', at: 48, f0: 155, f1: 60, dur: 0.09, gain: 0.14 },
    { kind: 'ring', at: 50, freq: 1450, ratios: [1, 1.62], dur: 0.1, gain: 0.09 },
  ],
  n_a3: [
    // Shadow Stomp
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.11, filter: 'bandpass', f0: 2400, f1: 480, q: 2.4 },
    { kind: 'sub', at: 75, f0: 138, f1: 40, dur: 0.19, gain: 0.22, click: 0.08 },
    { kind: 'sweep', at: 80, dur: 0.14, gain: 0.13, filter: 'lowpass', f0: 1100, f1: 240, q: 2.0 },
  ],
  n_a4: [
    // Beheading the Dead
    { kind: 'ring', at: 0, freq: 2150, ratios: [1, 1.41, 2.3], dur: 0.08, gain: 0.1, wave: 'sine' },
    { kind: 'sweep', at: 55, dur: 0.12, gain: 0.16, filter: 'highpass', f0: 1500, f1: 4800, q: 3.2, oscWave: 'sawtooth', oscF0: 620, oscF1: 180, oscGain: 0.09 },
    { kind: 'sub', at: 62, f0: 145, f1: 44, dur: 0.17, gain: 0.2 },
    { kind: 'ring', at: 120, freq: 1920, ratios: [1, 1.5], dur: 0.14, gain: 0.08, slide: 0.92 },
  ],
  n_b1: [
    // Fatal Blow
    { kind: 'sweep', at: 0, dur: 0.06, gain: 0.11, filter: 'bandpass', f0: 950, f1: 3100, q: 2.8 },
    { kind: 'ring', at: 35, freq: 1720, ratios: [1, 1.48], dur: 0.07, gain: 0.1, slide: 0.86 },
    { kind: 'sub', at: 38, f0: 162, f1: 58, dur: 0.09, gain: 0.14 },
  ],
  n_b2: [
    // Heart Aiming
    { kind: 'sweep', at: 0, dur: 0.05, gain: 0.09, filter: 'highpass', f0: 2400, f1: 4800, q: 3.5 },
    { kind: 'ring', at: 48, freq: 2350, ratios: [1, 1.5, 2.1], dur: 0.14, gain: 0.12, slide: 0.93 },
    { kind: 'sub', at: 50, f0: 175, f1: 52, dur: 0.12, gain: 0.16 },
  ],
  n_b3: [
    // Blade Spin
    { kind: 'sweep', at: 0, dur: 0.19, gain: 0.14, filter: 'bandpass', f0: 1200, f1: 3400, q: 3.0 },
    { kind: 'crackle', at: 15, count: 5, spreadMs: 165, fMin: 1500, fMax: 2900, q: 3.5, gain: 0.1, ping: true },
  ],
  n_b4: [
    // Black Moonlight
    { kind: 'sweep', at: 0, dur: 0.14, gain: 0.14, filter: 'bandpass', f0: 720, f1: 2600, q: 3.4, oscWave: 'triangle', oscF0: 360, oscF1: 680, oscGain: 0.08 },
    { kind: 'ring', at: 65, freq: 1680, ratios: [1, 1.5, 2.42], dur: 0.2, gain: 0.13, slide: 0.88 },
    { kind: 'sub', at: 72, f0: 132, f1: 42, dur: 0.16, gain: 0.18 },
  ],
  n_c1: [
    // Shuriken Throw
    { kind: 'crackle', at: 0, count: 3, spreadMs: 105, fMin: 1850, fMax: 2700, q: 4.0, gain: 0.11, ping: true },
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.11, filter: 'highpass', f0: 2100, f1: 4500, q: 2.2 },
  ],
  n_c2: [
    // Floor Sweeping
    { kind: 'sweep', at: 0, dur: 0.1, gain: 0.13, filter: 'bandpass', f0: 950, f1: 420, q: 2.2 },
    { kind: 'sweep', at: 55, dur: 0.12, gain: 0.12, filter: 'lowpass', f0: 1200, f1: 280, q: 1.8 },
    { kind: 'sub', at: 58, f0: 140, f1: 55, dur: 0.1, gain: 0.14 },
  ],
  n_c3: [
    // Ninjutsu: Shackles
    { kind: 'ring', at: 0, freq: 1580, ratios: [1, 1.82], dur: 0.09, gain: 0.1 },
    { kind: 'ring', at: 65, freq: 1940, ratios: [1, 1.78], dur: 0.11, gain: 0.1 },
    { kind: 'sub', at: 95, f0: 138, f1: 48, dur: 0.14, gain: 0.17 },
  ],
  n_c4: [
    // Smokescreen Assault
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.13, filter: 'lowpass', f0: 1450, f1: 320, q: 1.8 },
    { kind: 'crackle', at: 40, count: 4, spreadMs: 135, fMin: 1650, fMax: 2800, q: 3.2, gain: 0.1, ping: true },
    { kind: 'sub', at: 125, f0: 148, f1: 44, dur: 0.16, gain: 0.19 },
  ],
  n_k1: [
    // Murderous Intent [Awk]
    { kind: 'sweep', at: 0, dur: 0.07, gain: 0.14, filter: 'highpass', f0: 1900, f1: 5200, q: 2.8 },
    { kind: 'ring', at: 32, freq: 2280, ratios: [1, 1.5, 2.65], dur: 0.15, gain: 0.13, slide: 0.9 },
    { kind: 'sub', at: 36, f0: 150, f1: 46, dur: 0.14, gain: 0.18 },
  ],
  n_k2: [
    // Drastic Measure [Awk]
    { kind: 'ring', at: 0, freq: 1980, ratios: [1, 1.52], dur: 0.08, gain: 0.09 },
    { kind: 'sweep', at: 60, dur: 0.13, gain: 0.16, filter: 'bandpass', f0: 2600, f1: 640, q: 3.0, oscWave: 'sawtooth', oscF0: 520, oscF1: 160, oscGain: 0.09 },
    { kind: 'sub', at: 64, f0: 132, f1: 38, dur: 0.2, gain: 0.22 },
  ],
  n_k3: [
    // Seamless [Awk]
    { kind: 'crackle', at: 0, count: 6, spreadMs: 190, fMin: 1450, fMax: 3100, q: 3.4, gain: 0.11, ping: true },
    { kind: 'sweep', at: 30, dur: 0.18, gain: 0.13, filter: 'highpass', f0: 1800, f1: 4600, q: 2.4 },
    { kind: 'sub', at: 150, f0: 145, f1: 46, dur: 0.15, gain: 0.18 },
  ],
  n_k4: [
    // Serpent Ascension [Awk Finisher]
    { kind: 'sweep', at: 0, dur: 0.15, gain: 0.14, filter: 'bandpass', f0: 520, f1: 2900, q: 3.4, oscWave: 'sawtooth', oscF0: 280, oscF1: 640, oscGain: 0.09 },
    { kind: 'crackle', at: 55, count: 6, spreadMs: 145, fMin: 1650, fMax: 3250, q: 3.6, gain: 0.1, ping: true },
    { kind: 'ring', at: 145, freq: 2120, ratios: [1, 1.5, 2.38], dur: 0.24, gain: 0.14, slide: 0.87 },
    { kind: 'sub', at: 150, f0: 120, f1: 34, dur: 0.25, gain: 0.24, click: 0.09 },
  ],

  // ---------------- STRIKER (Gauntlet & Echo Spirit Gardbrace) ----------------
  s_a1: [
    // Adamantine
    { kind: 'sweep', at: 0, dur: 0.05, gain: 0.1, filter: 'bandpass', f0: 650, f1: 1400, q: 2.0 },
    { kind: 'sub', at: 24, f0: 168, f1: 48, dur: 0.12, gain: 0.22, click: 0.09 },
  ],
  s_a2: [
    // Crimson Fang
    { kind: 'sub', at: 0, f0: 160, f1: 58, dur: 0.09, gain: 0.16, click: 0.07 },
    { kind: 'sweep', at: 55, dur: 0.11, gain: 0.14, filter: 'bandpass', f0: 520, f1: 1900, q: 2.4, oscWave: 'sawtooth', oscF0: 210, oscF1: 440, oscGain: 0.08 },
    { kind: 'sub', at: 72, f0: 180, f1: 44, dur: 0.16, gain: 0.22 },
  ],
  s_a3: [
    // Wolf's Hunger
    { kind: 'sweep', at: 0, dur: 0.09, gain: 0.13, filter: 'bandpass', f0: 420, f1: 1600, q: 2.6, oscWave: 'sawtooth', oscF0: 190, oscF1: 310, oscGain: 0.08 },
    { kind: 'sub', at: 52, f0: 150, f1: 42, dur: 0.16, gain: 0.21, click: 0.08 },
    { kind: 'sub', at: 115, f0: 165, f1: 46, dur: 0.14, gain: 0.18, click: 0.07 },
  ],
  s_a4: [
    // Roaring Tiger
    { kind: 'sweep', at: 0, dur: 0.16, gain: 0.15, filter: 'bandpass', f0: 340, f1: 1200, q: 2.8, oscWave: 'sawtooth', oscF0: 165, oscF1: 95, oscGain: 0.11 },
    { kind: 'sub', at: 68, f0: 122, f1: 34, dur: 0.26, gain: 0.25, click: 0.1 },
    { kind: 'ring', at: 74, freq: 580, ratios: [1, 1.5, 2.1], dur: 0.22, gain: 0.11 },
  ],
  s_b1: [
    // Knee Hammer
    { kind: 'sweep', at: 0, dur: 0.06, gain: 0.11, filter: 'bandpass', f0: 700, f1: 1800, q: 2.0 },
    { kind: 'sub', at: 26, f0: 175, f1: 50, dur: 0.12, gain: 0.21, click: 0.1 },
  ],
  s_b2: [
    // Twisted Collision
    { kind: 'sweep', at: 0, dur: 0.1, gain: 0.13, filter: 'bandpass', f0: 480, f1: 1950, q: 3.0 },
    { kind: 'sub', at: 58, f0: 160, f1: 45, dur: 0.17, gain: 0.22, click: 0.08 },
    { kind: 'ring', at: 64, freq: 720, ratios: [1, 1.48], dur: 0.14, gain: 0.09 },
  ],
  s_b3: [
    // Fist Fury
    { kind: 'sub', at: 0, f0: 170, f1: 58, dur: 0.07, gain: 0.15, click: 0.07 },
    { kind: 'sub', at: 52, f0: 182, f1: 60, dur: 0.07, gain: 0.15, click: 0.07 },
    { kind: 'sub', at: 104, f0: 194, f1: 62, dur: 0.07, gain: 0.16, click: 0.08 },
    { kind: 'sub', at: 158, f0: 152, f1: 42, dur: 0.16, gain: 0.22, click: 0.09 },
  ],
  s_b4: [
    // Hidden Claw
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.12, filter: 'bandpass', f0: 950, f1: 2400, q: 2.5 },
    { kind: 'sub', at: 32, f0: 165, f1: 52, dur: 0.12, gain: 0.18 },
    { kind: 'sub', at: 112, f0: 118, f1: 36, dur: 0.22, gain: 0.23, click: 0.08 },
    { kind: 'sweep', at: 115, dur: 0.16, gain: 0.14, filter: 'lowpass', f0: 1400, f1: 220, q: 2.2 },
  ],
  s_c1: [
    // Somersault
    { kind: 'sweep', at: 0, dur: 0.09, gain: 0.13, filter: 'bandpass', f0: 1400, f1: 480, q: 2.2 },
    { kind: 'sub', at: 46, f0: 162, f1: 46, dur: 0.14, gain: 0.21, click: 0.09 },
  ],
  s_c2: [
    // Triple Flying Kick
    { kind: 'sub', at: 0, f0: 168, f1: 58, dur: 0.07, gain: 0.15, click: 0.07 },
    { kind: 'sub', at: 62, f0: 185, f1: 62, dur: 0.07, gain: 0.16, click: 0.08 },
    { kind: 'sweep', at: 110, dur: 0.08, gain: 0.12, filter: 'bandpass', f0: 900, f1: 2200, q: 2.4 },
    { kind: 'sub', at: 126, f0: 150, f1: 42, dur: 0.16, gain: 0.21, click: 0.09 },
  ],
  s_c3: [
    // Raging Hammer
    { kind: 'sweep', at: 0, dur: 0.07, gain: 0.1, filter: 'bandpass', f0: 500, f1: 1200, q: 2.0 },
    { kind: 'sub', at: 58, f0: 115, f1: 34, dur: 0.26, gain: 0.25, click: 0.1 },
    { kind: 'crackle', at: 72, count: 4, spreadMs: 115, fMin: 260, fMax: 900, q: 2.2, gain: 0.09 },
  ],
  s_c4: [
    // Ferocious Assault
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.13, filter: 'bandpass', f0: 2100, f1: 460, q: 2.6, oscWave: 'triangle', oscF0: 680, oscF1: 180, oscGain: 0.07 },
    { kind: 'sub', at: 75, f0: 110, f1: 32, dur: 0.28, gain: 0.26, click: 0.11 },
    { kind: 'ring', at: 80, freq: 520, ratios: [1, 1.5, 2.2], dur: 0.2, gain: 0.11 },
  ],
  s_k1: [
    // Skull Crusher [Awk]
    { kind: 'sweep', at: 0, dur: 0.08, gain: 0.11, filter: 'bandpass', f0: 900, f1: 340, q: 2.2 },
    { kind: 'sub', at: 52, f0: 118, f1: 35, dur: 0.24, gain: 0.25, click: 0.1 },
    { kind: 'ring', at: 56, freq: 560, ratios: [1, 1.52, 2.38], dur: 0.24, gain: 0.13, slide: 0.92 },
  ],
  s_k2: [
    // Spiral Cannon [Awk]
    { kind: 'sweep', at: 0, dur: 0.16, gain: 0.15, filter: 'bandpass', f0: 450, f1: 2400, q: 3.4, oscWave: 'sawtooth', oscF0: 220, oscF1: 460, oscGain: 0.09 },
    { kind: 'sub', at: 88, f0: 132, f1: 40, dur: 0.2, gain: 0.22 },
    { kind: 'ring', at: 92, freq: 680, ratios: [1, 1.5], dur: 0.18, gain: 0.11 },
  ],
  s_k3: [
    // Rampaging Predator [Awk]
    { kind: 'sweep', at: 0, dur: 0.12, gain: 0.14, filter: 'bandpass', f0: 380, f1: 1450, q: 2.8, oscWave: 'sawtooth', oscF0: 185, oscF1: 110, oscGain: 0.1 },
    { kind: 'sub', at: 55, f0: 142, f1: 42, dur: 0.16, gain: 0.22, click: 0.09 },
    { kind: 'sub', at: 120, f0: 130, f1: 36, dur: 0.2, gain: 0.23, click: 0.09 },
    { kind: 'ring', at: 124, freq: 620, ratios: [1, 1.5, 2.25], dur: 0.2, gain: 0.11 },
  ],
  s_k4: [
    // Endless Explosion [Awk Finisher]
    { kind: 'ring', at: 0, freq: 440, ratios: [1, 1.5, 2.26], dur: 0.28, gain: 0.14, wave: 'triangle' },
    { kind: 'sub', at: 48, f0: 148, f1: 46, dur: 0.1, gain: 0.18, click: 0.08 },
    { kind: 'sub', at: 105, f0: 162, f1: 48, dur: 0.1, gain: 0.19, click: 0.08 },
    { kind: 'sub', at: 165, f0: 108, f1: 30, dur: 0.3, gain: 0.26, click: 0.11 },
    { kind: 'sweep', at: 168, dur: 0.22, gain: 0.16, filter: 'lowpass', f0: 1600, f1: 220, q: 2.1 },
  ],

  // ---------------- ARCHER (Crossbow & Radiant Greatbow) ----------------
  a_a1: [
    // Bolt of Radiance
    { kind: 'twang', at: 0, freq: 340, dur: 0.1, gain: 0.15, airFreq: 2800 },
    { kind: 'ring', at: 26, freq: 1520, ratios: [1, 1.5], dur: 0.09, gain: 0.08, wave: 'sine', slide: 1.08 },
  ],
  a_a2: [
    // Glide
    { kind: 'sweep', at: 0, dur: 0.1, gain: 0.11, filter: 'bandpass', f0: 1200, f1: 2800, q: 2.0 },
    { kind: 'twang', at: 28, freq: 380, dur: 0.08, gain: 0.13, airFreq: 3100 },
    { kind: 'twang', at: 88, freq: 420, dur: 0.08, gain: 0.13, airFreq: 3300 },
  ],
  a_a3: [
    // Meteor Dive
    { kind: 'sweep', at: 0, dur: 0.09, gain: 0.11, filter: 'bandpass', f0: 900, f1: 2600, q: 2.2 },
    { kind: 'crackle', at: 55, count: 6, spreadMs: 170, fMin: 1600, fMax: 3200, q: 3.2, gain: 0.11, ping: true },
    { kind: 'sub', at: 95, f0: 138, f1: 48, dur: 0.14, gain: 0.16 },
  ],
  a_a4: [
    // Piercing Light
    { kind: 'chord', at: 0, freqs: [659, 988], dur: 0.11, gain: 0.09, wave: 'sine' },
    { kind: 'twang', at: 45, freq: 290, dur: 0.14, gain: 0.17, airFreq: 3400 },
    { kind: 'sweep', at: 52, dur: 0.16, gain: 0.14, filter: 'bandpass', f0: 1800, f1: 4400, q: 3.6, oscWave: 'triangle', oscF0: 980, oscF1: 1640, oscGain: 0.09 },
  ],
  a_b1: [
    // Righteous Smite
    { kind: 'twang', at: 0, freq: 390, dur: 0.09, gain: 0.15, airFreq: 3200 },
    { kind: 'ring', at: 24, freq: 1760, ratios: [1, 1.5], dur: 0.09, gain: 0.09, wave: 'sine' },
  ],
  a_b2: [
    // Zephyr Leap
    { kind: 'sweep', at: 0, dur: 0.11, gain: 0.12, filter: 'bandpass', f0: 850, f1: 3100, q: 2.6 },
    { kind: 'twang', at: 45, freq: 360, dur: 0.11, gain: 0.15, airFreq: 3400 },
    { kind: 'sub', at: 52, f0: 145, f1: 54, dur: 0.1, gain: 0.13 },
  ],
  a_b3: [
    // Winged Strike
    { kind: 'twang', at: 0, freq: 350, dur: 0.08, gain: 0.13, airFreq: 2900 },
    { kind: 'twang', at: 42, freq: 410, dur: 0.08, gain: 0.12, airFreq: 3200 },
    { kind: 'twang', at: 84, freq: 470, dur: 0.09, gain: 0.12, airFreq: 3500 },
  ],
  a_b4: [
    // Verdure Clout
    { kind: 'chord', at: 0, freqs: [784, 1175, 1568], dur: 0.18, gain: 0.11, wave: 'sine', staggerMs: 18 },
    { kind: 'sub', at: 65, f0: 130, f1: 42, dur: 0.2, gain: 0.2 },
    { kind: 'sweep', at: 68, dur: 0.18, gain: 0.14, filter: 'bandpass', f0: 1600, f1: 520, q: 2.2 },
  ],
  a_c1: [
    // Earth Shatter
    { kind: 'twang', at: 0, freq: 265, dur: 0.12, gain: 0.16, airFreq: 2400 },
    { kind: 'sub', at: 45, f0: 132, f1: 40, dur: 0.18, gain: 0.2, click: 0.08 },
  ],
  a_c2: [
    // Storm of Light
    { kind: 'sweep', at: 0, dur: 0.2, gain: 0.11, filter: 'bandpass', f0: 1200, f1: 3200, q: 2.2 },
    { kind: 'crackle', at: 25, count: 7, spreadMs: 195, fMin: 1700, fMax: 3500, q: 3.4, gain: 0.1, ping: true },
  ],
  a_c3: [
    // Winged Retribution
    { kind: 'sweep', at: 0, dur: 0.1, gain: 0.11, filter: 'highpass', f0: 1400, f1: 3600, q: 2.4 },
    { kind: 'twang', at: 32, freq: 370, dur: 0.08, gain: 0.13, airFreq: 3100 },
    { kind: 'twang', at: 78, freq: 430, dur: 0.08, gain: 0.13, airFreq: 3400 },
    { kind: 'ring', at: 105, freq: 1680, ratios: [1, 1.5], dur: 0.12, gain: 0.09 },
  ],
  a_c4: [
    // Spear of Sylvia
    { kind: 'chord', at: 0, freqs: [587, 880, 1318], dur: 0.18, gain: 0.11, wave: 'triangle', staggerMs: 20 },
    { kind: 'twang', at: 58, freq: 260, dur: 0.15, gain: 0.17, airFreq: 3600 },
    { kind: 'sub', at: 64, f0: 124, f1: 38, dur: 0.22, gain: 0.21 },
    { kind: 'ring', at: 70, freq: 1480, ratios: [1, 1.5, 2.0], dur: 0.22, gain: 0.1 },
  ],
  a_k1: [
    // Luthraghon's Call [Awk]
    { kind: 'twang', at: 0, freq: 245, dur: 0.14, gain: 0.17, airFreq: 3000 },
    { kind: 'sub', at: 38, f0: 135, f1: 42, dur: 0.18, gain: 0.2 },
    { kind: 'ring', at: 42, freq: 1320, ratios: [1, 1.5], dur: 0.18, gain: 0.11, slide: 0.94 },
  ],
  a_k2: [
    // Full Bloom [Awk]
    { kind: 'twang', at: 0, freq: 310, dur: 0.1, gain: 0.14, airFreq: 3100 },
    { kind: 'crackle', at: 32, count: 6, spreadMs: 145, fMin: 1850, fMax: 3400, q: 3.6, gain: 0.11, ping: true },
    { kind: 'chord', at: 65, freqs: [1046, 1568], dur: 0.18, gain: 0.09, wave: 'sine' },
  ],
  a_k3: [
    // Uproot [Awk]
    { kind: 'twang', at: 0, freq: 250, dur: 0.11, gain: 0.15, airFreq: 2800 },
    { kind: 'sub', at: 55, f0: 112, f1: 34, dur: 0.25, gain: 0.24, click: 0.09 },
    { kind: 'crackle', at: 65, count: 5, spreadMs: 130, fMin: 420, fMax: 1900, q: 2.5, gain: 0.1 },
  ],
  a_k4: [
    // Radiant Explosion [Awk Finisher]
    { kind: 'chord', at: 0, freqs: [523, 784, 1175], dur: 0.16, gain: 0.12, wave: 'triangle', staggerMs: 22 },
    { kind: 'twang', at: 72, freq: 220, dur: 0.16, gain: 0.18, airFreq: 3800 },
    { kind: 'sub', at: 80, f0: 102, f1: 30, dur: 0.32, gain: 0.26, click: 0.1 },
    { kind: 'sweep', at: 82, dur: 0.26, gain: 0.17, filter: 'bandpass', f0: 2600, f1: 420, q: 2.4 },
    { kind: 'ring', at: 90, freq: 1568, ratios: [1, 1.5, 2.0], dur: 0.26, gain: 0.11 },
  ],
};

// Class-specific fallback & basic attack recipes
const BASIC_ATTACK_RECIPES: Record<ClassId, SkillRecipe> = {
  warrior: [
    { kind: 'sweep', at: 0, dur: 0.065, gain: 0.11, filter: 'bandpass', f0: 1650, f1: 680, q: 2.0 },
    { kind: 'sub', at: 18, f0: 155, f1: 62, dur: 0.075, gain: 0.12 },
  ],
  wizard: [
    { kind: 'sweep', at: 0, dur: 0.075, gain: 0.1, filter: 'bandpass', f0: 780, f1: 1900, q: 2.5, oscWave: 'sine', oscF0: 540, oscF1: 880, oscGain: 0.06 },
  ],
  ninja: [
    { kind: 'sweep', at: 0, dur: 0.05, gain: 0.1, filter: 'highpass', f0: 2100, f1: 4200, q: 2.2 },
    { kind: 'ring', at: 10, freq: 1760, ratios: [1, 1.5], dur: 0.055, gain: 0.07 },
  ],
  striker: [
    { kind: 'sub', at: 12, f0: 172, f1: 56, dur: 0.075, gain: 0.14, click: 0.06 },
    { kind: 'sweep', at: 0, dur: 0.045, gain: 0.08, filter: 'bandpass', f0: 850, f1: 1500, q: 1.8 },
  ],
  archer: [
    { kind: 'twang', at: 0, freq: 370, dur: 0.07, gain: 0.11, airFreq: 2900 },
  ],
};

function playFlowAccent(
  bus: SfxBus,
  baseTime: number,
  classId: ClassId,
  chainCount: number,
  pitch: number,
  gainScale: number,
): void {
  const t = baseTime + 0.135;
  const rise = 1 + Math.min(3, chainCount) * 0.045;
  const p = pitch * rise;
  switch (classId) {
    case 'warrior':
      renderRing(bus, t, { kind: 'ring', at: 0, freq: 1180, ratios: [1, 1.5], dur: 0.11, gain: 0.09, slide: 0.9 }, p, gainScale);
      renderSub(bus, t, { kind: 'sub', at: 0, f0: 145, f1: 52, dur: 0.09, gain: 0.12 }, p, gainScale);
      break;
    case 'wizard':
      renderChord(bus, t, { kind: 'chord', at: 0, freqs: [880, 1320], dur: 0.13, gain: 0.09, wave: 'sine', staggerMs: 14 }, p, gainScale);
      break;
    case 'ninja':
      renderRing(bus, t, { kind: 'ring', at: 0, freq: 2150, ratios: [1, 1.5], dur: 0.09, gain: 0.09, slide: 0.88 }, p, gainScale);
      break;
    case 'striker':
      renderSub(bus, t, { kind: 'sub', at: 0, f0: 185, f1: 48, dur: 0.1, gain: 0.15, click: 0.07 }, p, gainScale);
      break;
    case 'archer':
      renderTwang(bus, t, { kind: 'twang', at: 0, freq: 440, dur: 0.08, gain: 0.11, airFreq: 3400 }, p, gainScale);
      break;
  }
}

export function playSkillSfx(
  bus: SfxBus,
  skill: SkillConfig,
  meta: SkillCastAudioMeta,
): void {
  const now = bus.ctx.currentTime;

  // Per-skill gate (prevents stacked triggers inside 65ms)
  if (now - (lastSkillTimes[skill.id] || 0) < 0.065) return;
  lastSkillTimes[skill.id] = now;

  // Track recent casts over 240ms to scale density & prevent compressor pumping
  while (recentCombatCasts.length && now - recentCombatCasts[0] > 0.24) {
    recentCombatCasts.shift();
  }
  recentCombatCasts.push(now);
  const denseMode = recentCombatCasts.length >= 3;
  const gainScale = denseMode ? 0.74 : recentCombatCasts.length === 2 ? 0.88 : 1;

  // Subtle +/- 5% organic pitch jitter
  const basePitch = 0.95 + Math.random() * 0.1;
  const isSuccession = skill.twistKind === 'succession';
  const isAwkTwist = skill.twistKind === 'awakening' || (!!skill.useAap && !skill.isAwakening);
  const pitch = isSuccession ? basePitch * 1.04 : isAwkTwist ? basePitch * 0.96 : basePitch;

  const recipe = SKILL_RECIPES[skill.id] || BASIC_ATTACK_RECIPES[meta.classId] || BASIC_ATTACK_RECIPES.warrior;

  for (const layer of recipe) {
    playLayer(bus, now, layer, pitch, gainScale, denseMode);
  }

  // Awakening Twist resonance layer for non-awakening skills transformed at Lv 56+
  if (isAwkTwist) {
    renderSub(
      bus,
      now + 0.045,
      { kind: 'sub', at: 0, f0: 112, f1: 35, dur: 0.2, gain: 0.14 },
      pitch,
      gainScale,
    );
    renderRing(
      bus,
      now + 0.055,
      { kind: 'ring', at: 0, freq: 860, ratios: [1, 1.5], dur: 0.17, gain: 0.08, slide: 0.94 },
      pitch,
      gainScale,
    );
  } else if (isSuccession) {
    renderChord(
      bus,
      now + 0.045,
      { kind: 'chord', at: 0, freqs: [1046, 1568], dur: 0.13, gain: 0.065, wave: 'sine', staggerMs: 12 },
      pitch,
      gainScale,
    );
  }

  if (meta.hasFlow) {
    playFlowAccent(bus, now, meta.classId, meta.chainCount, pitch, gainScale);
  }
}

export function playBasicAttackSfx(bus: SfxBus, classId: ClassId): void {
  const now = bus.ctx.currentTime;
  const key = `basic_${classId}`;
  if (now - (lastSkillTimes[key] || 0) < 0.095) return;
  lastSkillTimes[key] = now;

  while (recentCombatCasts.length && now - recentCombatCasts[0] > 0.24) {
    recentCombatCasts.shift();
  }
  recentCombatCasts.push(now);
  const denseMode = recentCombatCasts.length >= 3;
  const gainScale = denseMode ? 0.72 : 0.92;
  const pitch = 0.94 + Math.random() * 0.12;

  const recipe = BASIC_ATTACK_RECIPES[classId] || BASIC_ATTACK_RECIPES.warrior;
  for (const layer of recipe) {
    playLayer(bus, now, layer, pitch, gainScale, denseMode);
  }
}

import { gameState, runtime } from '../state/store';
import { TERRITORIES_CONFIG } from '../data/world';

export interface BgmTrackState {
  key: string;
  trackName: string;
  spotId: string;
  step: number;
  nextT: number;
}

interface BgmBus {
  ctx: AudioContext;
  out: GainNode;
  warm: BiquadFilterNode;
  echoIn: GainNode;
}

interface ArrangementDef {
  bpm: number;
  rootMidi: number;
  // 8 bars of root offsets (semitones from rootMidi), 1 chord per 8 eighth-notes (16 steps = 2 bars? No: step = 16th/8th)
  // Step duration = 30 / bpm (8th note). 64 steps = 8 bars of 4/4 (8 eighth-notes per bar)!
  chords: Array<{ root: number; triad: number[] }>;
  bassPattern: Array<number | null>; // 16-step repeating pattern (values = chord tone idx 0/1/2 or 12 for octave, null = rest)
  arpPattern: Array<number | null>; // 16-step arp pattern (index into chord triad + octave offsets)
  melodyA: Array<number | null>; // 32-step A-section melody (scale/semitone offsets from rootMidi, null = rest)
  melodyB: Array<number | null>; // 32-step B-section melody
  drums: {
    style: 'none' | 'folk' | 'march' | 'mystic' | 'war' | 'desert' | 'boss';
  };
  leadWave: OscillatorType;
  arpWave: OscillatorType;
  padMix: number;
  leadMix: number;
  arpMix: number;
  bassMix: number;
  echoSend: number;
}

let bgmBus: BgmBus | null = null;
const activeNodes = { count: 0 };

const midiHz = (n: number): number => 440 * 2 ** ((n - 69) / 12);

function ensureBgmBus(ctx: AudioContext, bgmG: GainNode): BgmBus {
  if (bgmBus && bgmBus.ctx === ctx) return bgmBus;

  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 4600;
  warm.Q.value = 0.6;
  warm.connect(bgmG);

  // Subtle stereo-warmth damped echo bus
  const echoIn = ctx.createGain();
  echoIn.gain.value = 0.24;
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.24;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 1750;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;

  echoIn.connect(delay);
  delay.connect(damp);
  damp.connect(warm);
  damp.connect(fb);
  fb.connect(delay);

  bgmBus = { ctx, out: bgmG, warm, echoIn };
  return bgmBus;
}

function bgmTone(
  bus: BgmBus,
  t: number,
  hz: number,
  dur: number,
  wave: OscillatorType,
  gain: number,
  opts: {
    attack?: number;
    cutoff?: number;
    echo?: number;
    slide?: number;
    detune?: number;
  } = {},
): void {
  if (activeNodes.count > 36) return;
  activeNodes.count += 1;
  const { ctx, warm, echoIn } = bus;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const atk = Math.min(dur * 0.4, opts.attack ?? 0.012);

  osc.type = wave;
  osc.frequency.setValueAtTime(Math.max(28, hz), t);
  if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
  if (opts.slide) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, hz * opts.slide), t + dur);
  }

  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(Math.max(0.001, gain), t + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.02, dur));

  if (opts.cutoff) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(12000, opts.cutoff), t);
    flt.Q.value = 0.85;
    osc.connect(flt);
    flt.connect(amp);
  } else {
    osc.connect(amp);
  }

  amp.connect(warm);
  if (opts.echo && opts.echo > 0) {
    const es = ctx.createGain();
    es.gain.value = opts.echo;
    amp.connect(es);
    es.connect(echoIn);
  }

  osc.onended = () => {
    activeNodes.count = Math.max(0, activeNodes.count - 1);
  };
  osc.start(t);
  osc.stop(t + dur + 0.04);
}

function bgmNoise(
  bus: BgmBus,
  noiseBuf: AudioBuffer | null,
  t: number,
  dur: number,
  gain: number,
  freq: number,
  filterType: BiquadFilterType = 'highpass',
): void {
  if (!noiseBuf || activeNodes.count > 36) return;
  activeNodes.count += 1;
  const { ctx, warm } = bus;
  const src = ctx.createBufferSource();
  const flt = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  src.buffer = noiseBuf;
  flt.type = filterType;
  flt.frequency.value = freq;
  flt.Q.value = 1.2;

  amp.gain.setValueAtTime(Math.max(0.0005, gain), t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(flt);
  flt.connect(amp);
  amp.connect(warm);

  src.onended = () => {
    activeNodes.count = Math.max(0, activeNodes.count - 1);
  };
  src.start(t, Math.random() * 0.45);
  src.stop(t + dur + 0.02);
}

// ---------------------------------------------------------------------------
// 7 Composed Multi-Section RPG Soundtracks (64 eighth-note steps = 8 bars)
// ---------------------------------------------------------------------------
const ARRANGEMENTS: Record<string, ArrangementDef> = {
  // Nocturnal Campfire Ballad (A Dorian/Minor9)
  menu: {
    bpm: 72,
    rootMidi: 57, // A3
    chords: [
      { root: 0, triad: [0, 3, 7, 14] }, // Am9
      { root: -4, triad: [0, 4, 7, 11] }, // Fmaj7
      { root: -2, triad: [0, 4, 7, 14] }, // Gadd9
      { root: -5, triad: [0, 3, 7, 10] }, // Em7
      { root: 0, triad: [0, 3, 7, 14] },
      { root: 3, triad: [0, 4, 7, 11] }, // Cmaj7
      { root: -2, triad: [0, 4, 7, 10] }, // G7
      { root: -5, triad: [0, 3, 7, 10] },
    ],
    bassPattern: [0, null, null, null, 2, null, 0, null, 0, null, null, null, 2, null, null, null],
    arpPattern: [0, 1, 2, 3, 2, 1, 0, 2, 0, 1, 2, 3, 1, 2, 3, 2],
    melodyA: [
      12, null, 14, null, 15, null, null, 14, 12, null, 10, null, 7, null, null, null,
      8, null, 10, null, 12, null, 15, null, 14, null, null, null, 12, null, null, null,
    ],
    melodyB: [
      19, null, 17, null, 15, null, 14, null, 12, null, 14, null, 15, null, null, null,
      14, null, 12, null, 10, null, 7, null, 10, null, 12, null, null, null, null, null,
    ],
    drums: { style: 'none' },
    leadWave: 'triangle',
    arpWave: 'sine',
    padMix: 0.065,
    leadMix: 0.075,
    arpMix: 0.048,
    bassMix: 0.14,
    echoSend: 0.55,
  },

  // Balenos: Sunlit Coastal Adventure (D Dorian / Bright Folk March)
  balenos: {
    bpm: 106,
    rootMidi: 57, // A3
    chords: [
      { root: 0, triad: [0, 3, 7] }, // Am
      { root: -2, triad: [0, 4, 7] }, // G
      { root: -4, triad: [0, 4, 7] }, // F
      { root: -2, triad: [0, 4, 7] }, // G
      { root: 0, triad: [0, 3, 7] }, // Am
      { root: 3, triad: [0, 4, 7] }, // C
      { root: -2, triad: [0, 4, 7] }, // G
      { root: -5, triad: [0, 4, 7] }, // E/Em
    ],
    bassPattern: [0, null, 0, null, 2, null, 0, null, 0, null, 1, null, 2, null, 12, null],
    arpPattern: [0, 2, 1, 2, 0, 2, 3, 2, 0, 2, 1, 2, 0, 1, 2, 3],
    melodyA: [
      12, null, 14, 15, 19, null, 17, 15, 14, null, 12, null, 10, null, 12, null,
      12, null, 14, 15, 19, null, 22, null, 20, 19, 17, 15, 14, null, null, null,
    ],
    melodyB: [
      24, null, 22, 19, 17, null, 15, 14, 15, null, 19, null, 14, null, null, null,
      12, 14, 15, 17, 19, null, 15, 14, 12, null, 10, null, 12, null, null, null,
    ],
    drums: { style: 'folk' },
    leadWave: 'triangle',
    arpWave: 'triangle',
    padMix: 0.045,
    leadMix: 0.082,
    arpMix: 0.042,
    bassMix: 0.16,
    echoSend: 0.35,
  },

  // Serendia: Foggy Marsh & Bloody Monastery (E Harmonic Minor)
  serendia: {
    bpm: 90,
    rootMidi: 52, // E3
    chords: [
      { root: 0, triad: [0, 3, 7] }, // Em
      { root: 1, triad: [0, 4, 7] }, // F (Phrygian color)
      { root: -2, triad: [0, 3, 7] }, // Dm
      { root: 0, triad: [0, 3, 7] }, // Em
      { root: 0, triad: [0, 3, 7] }, // Em
      { root: 5, triad: [0, 3, 7] }, // Am
      { root: -4, triad: [0, 4, 7] }, // C
      { root: -5, triad: [0, 4, 7] }, // B
    ],
    bassPattern: [0, null, null, 0, null, 2, null, null, 0, null, null, 1, 2, null, 0, null],
    arpPattern: [0, 2, 1, 3, 2, 1, 0, 2, 0, 2, 1, 3, 2, 3, 1, 2],
    melodyA: [
      12, null, null, 13, 15, null, 13, null, 12, null, 10, null, 12, null, null, null,
      15, null, 17, null, 19, null, 17, 15, 13, null, 12, null, 11, null, null, null,
    ],
    melodyB: [
      19, null, 20, null, 19, null, 15, null, 17, null, 15, null, 13, null, 12, null,
      15, null, 13, 12, 11, null, 12, null, 15, null, 13, null, 12, null, null, null,
    ],
    drums: { style: 'mystic' },
    leadWave: 'sine',
    arpWave: 'triangle',
    padMix: 0.068,
    leadMix: 0.082,
    arpMix: 0.044,
    bassMix: 0.16,
    echoSend: 0.52,
  },

  // Calpheon: Twilight Woods & Hexe Sanctuary (G Minor Baroque)
  calpheon: {
    bpm: 98,
    rootMidi: 55, // G3
    chords: [
      { root: 0, triad: [0, 3, 7] }, // Gm
      { root: -2, triad: [0, 4, 7] }, // F
      { root: 3, triad: [0, 4, 7] }, // Bb
      { root: -4, triad: [0, 4, 7] }, // Eb
      { root: 0, triad: [0, 3, 7] }, // Gm
      { root: 5, triad: [0, 3, 7] }, // Cm
      { root: -5, triad: [0, 4, 7] }, // D
      { root: 0, triad: [0, 3, 7] }, // Gm
    ],
    bassPattern: [0, null, 12, null, 0, null, 2, null, 0, null, 12, null, 2, null, 1, null],
    arpPattern: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, 3, 2],
    melodyA: [
      19, null, 15, 17, 19, null, 22, null, 20, null, 19, 17, 15, null, 14, null,
      15, null, 17, null, 19, null, 14, null, 15, null, 12, null, 14, null, null, null,
    ],
    melodyB: [
      22, null, 24, null, 22, 20, 19, null, 17, null, 19, 17, 15, null, 14, null,
      12, 14, 15, 17, 19, null, 17, 15, 14, null, 11, null, 12, null, null, null,
    ],
    drums: { style: 'march' },
    leadWave: 'square',
    arpWave: 'triangle',
    padMix: 0.055,
    leadMix: 0.055,
    arpMix: 0.048,
    bassMix: 0.16,
    echoSend: 0.42,
  },

  // Mediah: Scorched Mesas & Iron Garrison (F Phrygian War Groove)
  mediah: {
    bpm: 120,
    rootMidi: 53, // F3
    chords: [
      { root: 0, triad: [0, 3, 7] }, // Fm
      { root: 1, triad: [0, 4, 7] }, // Gb
      { root: -2, triad: [0, 3, 7] }, // Ebm
      { root: 1, triad: [0, 4, 7] }, // Gb
      { root: 0, triad: [0, 3, 7] }, // Fm
      { root: 5, triad: [0, 3, 7] }, // Bbm
      { root: 3, triad: [0, 4, 7] }, // Ab
      { root: -2, triad: [0, 4, 7] }, // Eb
    ],
    bassPattern: [0, 0, null, 0, 0, null, 2, null, 0, 0, null, 0, 12, null, 2, 1],
    arpPattern: [0, null, 2, 0, 3, null, 2, 0, 0, 2, 3, 2, 0, 2, 3, 2],
    melodyA: [
      12, null, 12, 13, 15, null, 13, 12, 10, null, 12, null, 13, null, 12, null,
      15, null, 15, 17, 19, null, 17, 15, 13, null, 15, 13, 12, null, null, null,
    ],
    melodyB: [
      19, null, 20, null, 19, 17, 15, null, 13, 15, 17, null, 15, null, 13, null,
      12, 13, 15, 17, 19, null, 22, null, 20, null, 19, 17, 15, null, null, null,
    ],
    drums: { style: 'war' },
    leadWave: 'sawtooth',
    arpWave: 'square',
    padMix: 0.042,
    leadMix: 0.06,
    arpMix: 0.036,
    bassMix: 0.19,
    echoSend: 0.3,
  },

  // Valencia: Starlit Dunes & Aakman Ruins (D Hijaz / Double Harmonic)
  valencia: {
    bpm: 110,
    rootMidi: 50, // D3
    chords: [
      { root: 0, triad: [0, 4, 7] }, // D (Hijaz tonic)
      { root: 1, triad: [0, 4, 7] }, // Eb
      { root: 5, triad: [0, 3, 7] }, // Gm
      { root: 1, triad: [0, 4, 7] }, // Eb
      { root: 0, triad: [0, 4, 7] }, // D
      { root: -2, triad: [0, 3, 7] }, // Cm
      { root: 1, triad: [0, 4, 7] }, // Eb
      { root: 0, triad: [0, 4, 7] }, // D
    ],
    bassPattern: [0, null, null, 0, 2, null, 0, null, 0, null, 2, null, 1, null, 0, null],
    arpPattern: [0, 1, 2, 1, 0, 2, 3, 2, 0, 1, 2, 3, 2, 1, 0, 2],
    melodyA: [
      12, null, 13, 16, 17, null, 16, 13, 12, null, 16, null, 17, null, 19, null,
      20, null, 19, 17, 16, null, 17, 16, 13, null, 16, 13, 12, null, null, null,
    ],
    melodyB: [
      24, null, 20, 19, 17, null, 19, 20, 24, null, 25, 24, 20, null, 19, null,
      17, 19, 20, null, 17, 16, 13, null, 16, null, 13, 12, 12, null, null, null,
    ],
    drums: { style: 'desert' },
    leadWave: 'triangle',
    arpWave: 'triangle',
    padMix: 0.056,
    leadMix: 0.082,
    arpMix: 0.052,
    bassMix: 0.16,
    echoSend: 0.48,
  },

  // Dark Rift Boss Encounter (C Minor High-Energy)
  boss: {
    bpm: 144,
    rootMidi: 48, // C3
    chords: [
      { root: 0, triad: [0, 3, 7] }, // Cm
      { root: 8, triad: [0, 4, 7] }, // Ab
      { root: 10, triad: [0, 4, 7] }, // Bb
      { root: 7, triad: [0, 4, 7] }, // G
      { root: 0, triad: [0, 3, 7] }, // Cm
      { root: 5, triad: [0, 3, 7] }, // Fm
      { root: 8, triad: [0, 4, 7] }, // Ab
      { root: 7, triad: [0, 4, 7] }, // G
    ],
    bassPattern: [0, 0, 12, 0, 0, 12, 0, 2, 0, 0, 12, 0, 0, 2, 1, 0],
    arpPattern: [0, 2, 3, 2, 0, 2, 3, 2, 0, 1, 2, 3, 2, 1, 2, 3],
    melodyA: [
      12, null, 15, null, 19, null, 18, 17, 15, null, 14, null, 15, null, 12, null,
      15, 17, 19, null, 20, null, 19, 17, 15, null, 14, null, 11, null, null, null,
    ],
    melodyB: [
      24, null, 22, 20, 19, null, 15, null, 17, null, 19, 20, 19, null, 14, null,
      20, null, 19, 17, 15, null, 14, 15, 19, null, 23, null, 24, null, null, null,
    ],
    drums: { style: 'boss' },
    leadWave: 'sawtooth',
    arpWave: 'square',
    padMix: 0.048,
    leadMix: 0.068,
    arpMix: 0.042,
    bassMix: 0.2,
    echoSend: 0.34,
  },
};

function getSpotNuance(spotId: string) {
  switch (spotId) {
    case 'bal_3': // Cron Castle: martial snare + brighter lead
      return { leadShift: 0, extraSnare: true, chimeOctave: false, softPad: false };
    case 'ser_2': // Bloody Monastery: gothic chime octave
      return { leadShift: 0, extraSnare: false, chimeOctave: true, softPad: true };
    case 'cal_2': // Lake Kaia: rippling glassy arp
      return { leadShift: 0, extraSnare: false, chimeOctave: true, softPad: true };
    case 'cal_3': // Hexe Sanctuary: eerie music-box bell lead
      return { leadShift: 12, extraSnare: false, chimeOctave: true, softPad: true };
    case 'med_2': // Sausan Garrison: marching snare accent
      return { leadShift: 0, extraSnare: true, chimeOctave: false, softPad: false };
    case 'med_3': // Abandoned Iron Mine: lower heavy lead
      return { leadShift: -12, extraSnare: false, chimeOctave: false, softPad: false };
    case 'val_3': // Aakman Temple: crystalline ancient chime
      return { leadShift: 0, extraSnare: false, chimeOctave: true, softPad: true };
    default:
      return { leadShift: 0, extraSnare: false, chimeOctave: false, softPad: false };
  }
}

function playDrums(
  bus: BgmBus,
  noiseBuf: AudioBuffer | null,
  t: number,
  barStep: number,
  barIdx: number,
  style: ArrangementDef['drums']['style'],
  extraSnare: boolean,
): void {
  if (style === 'none') return;

  const isFill = barIdx % 4 === 3 && barStep >= 6;

  if (style === 'folk') {
    if (barStep === 0 || barStep === 4) bgmTone(bus, t, 118, 0.11, 'sine', 0.22, { slide: 0.36, attack: 0.004 });
    if (barStep === 2 || barStep === 6 || (extraSnare && barStep === 7)) {
      bgmNoise(bus, noiseBuf, t, 0.065, 0.065, 1900, 'bandpass');
    }
    if (barStep % 2 === 1) bgmNoise(bus, noiseBuf, t, 0.025, 0.032, 6500);
  } else if (style === 'mystic') {
    if (barStep === 0 || barStep === 5) bgmTone(bus, t, 96, 0.16, 'sine', 0.2, { slide: 0.4, attack: 0.006 });
    if (barStep === 4) bgmNoise(bus, noiseBuf, t, 0.08, 0.045, 1300, 'bandpass');
    if (barStep % 2 === 0) bgmNoise(bus, noiseBuf, t, 0.02, 0.02, 5800);
  } else if (style === 'march') {
    if (barStep === 0 || barStep === 4) bgmTone(bus, t, 124, 0.12, 'sine', 0.23, { slide: 0.34, attack: 0.004 });
    if (barStep === 2 || barStep === 6 || isFill) {
      bgmNoise(bus, noiseBuf, t, 0.07, 0.06, 2100, 'bandpass');
    }
    bgmNoise(bus, noiseBuf, t, 0.022, barStep % 2 === 0 ? 0.032 : 0.02, 7000);
  } else if (style === 'war') {
    if (barStep === 0 || barStep === 3 || barStep === 4) {
      bgmTone(bus, t, 132, 0.12, 'sine', 0.28, { slide: 0.3, attack: 0.003 });
    }
    if (barStep === 2 || barStep === 6 || (extraSnare && barStep === 5) || isFill) {
      bgmNoise(bus, noiseBuf, t, 0.085, 0.085, 1750, 'bandpass');
      bgmTone(bus, t, 195, 0.06, 'triangle', 0.08, { slide: 0.65, attack: 0.003 });
    }
    if (barStep % 2 === 1) bgmNoise(bus, noiseBuf, t, 0.025, 0.04, 6200);
  } else if (style === 'desert') {
    // Frame-drum groove (dum-tek-tek-dum-tek)
    if (barStep === 0 || barStep === 4) bgmTone(bus, t, 114, 0.13, 'sine', 0.24, { slide: 0.42, attack: 0.004 });
    if (barStep === 2 || barStep === 5 || barStep === 6) {
      bgmTone(bus, t, 240, 0.06, 'triangle', 0.09, { slide: 0.72, attack: 0.003 });
      bgmNoise(bus, noiseBuf, t, 0.045, 0.04, 2900, 'bandpass');
    }
    if (barStep % 2 === 1) bgmNoise(bus, noiseBuf, t, 0.02, 0.026, 7400);
  } else if (style === 'boss') {
    if (barStep === 0 || barStep === 3 || barStep === 4 || barStep === 6) {
      bgmTone(bus, t, 138, 0.11, 'sine', 0.3, { slide: 0.28, attack: 0.003 });
    }
    if (barStep === 2 || barStep === 6 || isFill) {
      bgmNoise(bus, noiseBuf, t, 0.08, 0.095, 2200, 'bandpass');
      bgmTone(bus, t, 210, 0.055, 'triangle', 0.09, { slide: 0.6, attack: 0.003 });
    }
    bgmNoise(bus, noiseBuf, t, 0.022, barStep % 2 === 0 ? 0.045 : 0.028, 7200);
  }
}

export function resolveDesiredBgmTrack(): { trackName: string; spotId: string } {
  const menuEl = document.getElementById('em-menu');
  if (menuEl && !menuEl.hidden) {
    return { trackName: 'menu', spotId: 'menu' };
  }
  const terr = TERRITORIES_CONFIG[gameState.territoryIndex];
  const spot = terr?.spots[gameState.spotIndex];
  const spotId = spot?.id || terr?.id || 'bal_1';
  if (runtime.isBossFight) {
    return { trackName: 'boss', spotId };
  }
  const trackName = terr && ARRANGEMENTS[terr.id] ? terr.id : 'balenos';
  return { trackName, spotId };
}

export function getBgmStepDuration(trackName: string): number {
  const arr = ARRANGEMENTS[trackName] || ARRANGEMENTS.balenos;
  return 30 / arr.bpm;
}

export function playComposedBgmStep(
  ctx: AudioContext,
  bgmG: GainNode,
  noiseBuf: AudioBuffer | null,
  trackName: string,
  spotId: string,
  step: number,
  t: number,
): void {
  const arr = ARRANGEMENTS[trackName] || ARRANGEMENTS.balenos;
  const bus = ensureBgmBus(ctx, bgmG);
  const nuance = getSpotNuance(spotId);
  const len = 30 / arr.bpm; // 1 eighth-note

  const s64 = ((step % 64) + 64) % 64;
  const barIdx = s64 >> 3; // 0..7
  const barStep = s64 & 7; // 0..7
  const patStep = s64 & 15; // 0..15

  const chord = arr.chords[barIdx % arr.chords.length];
  const chordBase = arr.rootMidi + chord.root;

  // 1. Warm sustained pad on bar downbeat (plus rich 5th/octave shimmer)
  if (barStep === 0 && arr.padMix > 0) {
    const padDur = len * 7.8;
    const padGain = nuance.softPad ? arr.padMix * 1.15 : arr.padMix;
    chord.triad.slice(0, 3).forEach((semi, idx) => {
      bgmTone(bus, t, midiHz(chordBase + 12 + semi), padDur, 'triangle', padGain * (idx === 0 ? 1 : 0.78), {
        attack: 0.14,
        cutoff: 1650,
        echo: arr.echoSend * 0.35,
      });
    });
  }

  // 2. Rhythmic bassline
  const bassSlot = arr.bassPattern[patStep];
  if (bassSlot !== null && bassSlot !== undefined) {
    const bassOffset = bassSlot === 12 ? 12 : (chord.triad[bassSlot] ?? 0);
    const bassMidi = chordBase - 12 + bassOffset;
    bgmTone(bus, t, midiHz(bassMidi), len * 0.92, 'triangle', arr.bassMix, {
      attack: 0.008,
      cutoff: 720,
    });
  }

  // 3. Plucked arpeggiator / accompaniment pattern
  const arpSlot = arr.arpPattern[patStep];
  if (arpSlot !== null && arpSlot !== undefined) {
    const toneIdx = arpSlot % chord.triad.length;
    const oct = arpSlot >= chord.triad.length ? 12 : 0;
    const arpMidi = chordBase + 12 + chord.triad[toneIdx] + oct;
    bgmTone(bus, t, midiHz(arpMidi), len * 0.85, arr.arpWave, arr.arpMix, {
      attack: 0.006,
      cutoff: 2400,
      echo: arr.echoSend,
    });
  }

  // 4. Composed A/B Section Lead Melody (bars 0..3 = A, bars 4..7 = B)
  const melArr = barIdx < 4 ? arr.melodyA : arr.melodyB;
  const melSemi = melArr[s64 & 31];
  if (melSemi !== null && melSemi !== undefined) {
    // Check sustain length by counting consecutive nulls up to 3 steps
    let sustainSteps = 1;
    for (let k = 1; k <= 3; k++) {
      const nextIdx = (s64 & 31) + k;
      if (nextIdx < 32 && melArr[nextIdx] === null) sustainSteps += 1;
      else break;
    }
    const melMidi = arr.rootMidi + 12 + melSemi + nuance.leadShift;
    const wave: OscillatorType = nuance.chimeOctave && trackName !== 'boss' ? 'sine' : arr.leadWave;
    bgmTone(bus, t, midiHz(melMidi), len * (0.65 + sustainSteps * 0.45), wave, arr.leadMix, {
      attack: 0.015,
      cutoff: wave === 'sawtooth' || wave === 'square' ? 2800 : 4200,
      echo: arr.echoSend,
      detune: 2,
    });
    if (nuance.chimeOctave && s64 % 2 === 0) {
      bgmTone(bus, t + 0.015, midiHz(melMidi + 12), len * 1.1, 'sine', arr.leadMix * 0.42, {
        attack: 0.01,
        echo: arr.echoSend * 0.9,
      });
    }
  }

  // 5. Percussion Groove
  playDrums(bus, noiseBuf, t, barStep, barIdx, arr.drums.style, nuance.extraSnare);
}

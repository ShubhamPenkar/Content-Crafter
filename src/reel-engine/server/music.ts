import fs from 'fs';
import path from 'path';
import { MusicStyle } from '../types';
import { dirs } from './env';
import { writeWav } from './wav';

/**
 * Royalty-free backing tracks and sound effects, generated once and cached.
 * Drop your own .mp3/.wav/.m4a files in media/music to use those instead.
 */
const RATE = 44100;
const VERSION = 'v1';
const TRACK_BARS = 48;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Deterministic noise so the cached output is reproducible. */
function noiseSource(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
}

interface StyleSpec {
  bpm: number;
  swing: number;
  chords: number[][];
  bass: number[];
  cutoff: number;
  kicks: number[];
  snares: number[];
  hats: number[];
  pluck: boolean;
}

const STYLES: Record<string, StyleSpec> = {
  upbeat: {
    bpm: 112, swing: 0,
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 66]],
    bass: [33, 29, 36, 31], cutoff: 2400,
    kicks: [0, 4, 8, 12], snares: [4, 12], hats: [2, 6, 10, 14], pluck: true,
  },
  lofi: {
    bpm: 84, swing: 0.16,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65]],
    bass: [29, 28, 26, 31], cutoff: 1100,
    kicks: [0, 7, 10], snares: [4, 12], hats: [0, 2, 4, 6, 8, 10, 12, 14], pluck: false,
  },
};

function renderTrack(spec: StyleSpec): [Float32Array, Float32Array] {
  const step = 60 / spec.bpm / 4;
  const bar = step * 16;
  const n = Math.ceil(TRACK_BARS * bar * RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const duck = new Float32Array(n).fill(1);
  const noise = noiseSource(7);
  const at = (b: number, s: number) => Math.round((b * bar + s * step + (s % 2 ? step * spec.swing : 0)) * RATE);

  const drums = new Float32Array(n);
  for (let b = 0; b < TRACK_BARS; b++) {
    // Short intro without drums, then a small drop-out every 8 bars.
    const drop = b % 8 === 7;
    if (b >= 1) {
      for (const s of spec.kicks) {
        if (drop && s >= 8) continue;
        const o = at(b, s);
        let phase = 0;
        for (let i = 0; i < RATE * 0.28 && o + i < n; i++) {
          const t = i / RATE;
          phase += (2 * Math.PI * (46 + 110 * Math.exp(-t * 38))) / RATE;
          drums[o + i] += Math.sin(phase) * Math.exp(-t * 13) * 0.85 + (i < 90 ? noise() * 0.12 : 0);
        }
        for (let i = 0; i < RATE * 0.24 && o + i < n; i++) duck[o + i] = Math.min(duck[o + i], 0.35 + 0.65 * (i / (RATE * 0.24)) ** 0.7);
      }
      for (const s of spec.snares) {
        const o = at(b, s);
        let hp = 0;
        let prev = 0;
        for (let i = 0; i < RATE * 0.22 && o + i < n; i++) {
          const t = i / RATE;
          const x = noise();
          hp = 0.82 * (hp + x - prev);
          prev = x;
          // Three quick bursts make it read as a clap rather than a hiss.
          const burst = t < 0.026 ? (t % 0.011 < 0.005 ? 1 : 0.25) : 1;
          drums[o + i] += hp * burst * Math.exp(-t * 22) * 0.3 + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 34) * 0.2;
        }
      }
    }
    for (const s of spec.hats) {
      const o = at(b, s);
      let hp = 0;
      let prev = 0;
      const level = s % 4 === 2 ? 0.1 : 0.06;
      for (let i = 0; i < RATE * 0.06 && o + i < n; i++) {
        const x = noise();
        hp = 0.35 * (hp + x - prev);
        prev = x;
        drums[o + i] += hp * Math.exp((-i / RATE) * 75) * level * 2;
      }
    }
  }

  // Detuned saw pads through a two-pole lowpass that opens slightly over each bar.
  for (const side of [0, 1]) {
    const out = side ? right : left;
    let l1 = 0;
    let l2 = 0;
    const phases = new Float64Array(8);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const b = Math.floor(t / bar);
      const inBar = (t % bar) / bar;
      const chord = spec.chords[b % 4];
      let x = 0;
      for (let v = 0; v < 8; v++) {
        const detune = (v < 4 ? 1 : -1) * 0.0022 * (side ? 1 : -1);
        phases[v] = (phases[v] + (hz(chord[v % 4]) * (1 + detune)) / RATE) % 1;
        x += phases[v] * 2 - 1;
      }
      const fc = spec.cutoff * (0.55 + 0.45 * Math.sin(Math.PI * inBar));
      const a = 1 - Math.exp((-2 * Math.PI * fc) / RATE);
      l1 += a * (x * 0.028 - l1);
      l2 += a * (l1 - l2);
      const edge = Math.min(1, inBar * 60, (1 - inBar) * 60);
      out[i] += l2 * edge * duck[i];
    }
  }

  // Bass follows the chord root with a short octave pickup.
  for (let b = 1; b < TRACK_BARS; b++) {
    for (const [s, len, oct] of [[0, 6, 0], [6, 2, 0], [8, 5, 0], [14, 2, 12]]) {
      const o = at(b, s);
      const f = hz(spec.bass[b % 4] + 12 + oct);
      const dur = len * step;
      for (let i = 0; i < dur * RATE && o + i < n; i++) {
        const t = i / RATE;
        const e = Math.min(1, t * 200) * Math.min(1, (dur - t) * 60) * Math.exp(-t * 1.6);
        const y = Math.tanh(Math.sin(2 * Math.PI * f * t) * 1.7) * e * 0.2 * duck[o + i];
        left[o + i] += y;
        right[o + i] += y;
      }
    }
  }

  // A sparse plucked arpeggio with a ping-pong echo.
  if (spec.pluck) {
    const pattern = [0, 3, 6, 10, 12];
    for (let b = 2; b < TRACK_BARS; b++) {
      pattern.forEach((s, k) => {
        const f = hz(spec.chords[b % 4][(k + b) % 4] + 12);
        for (let echo = 0; echo < 4; echo++) {
          const o = at(b, s) + Math.round(echo * step * 3 * RATE);
          const g = 0.07 * 0.45 ** echo;
          const pan = echo % 2 ? 0.8 : 0.2;
          for (let i = 0; i < RATE * 0.35 && o + i < n; i++) {
            const t = i / RATE;
            const y = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 20)) * Math.exp(-t * 11) * Math.min(1, t * 700) * g;
            left[o + i] += y * (1 - pan) * 1.6;
            right[o + i] += y * pan * 1.6;
          }
        }
      });
    }
  }

  let peak = 0;
  for (let i = 0; i < n; i++) {
    left[i] = Math.tanh((left[i] + drums[i] * 0.55) * 1.3);
    right[i] = Math.tanh((right[i] + drums[i] * 0.55) * 1.3);
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  for (let i = 0; i < n; i++) {
    left[i] *= 0.85 / peak;
    right[i] *= 0.85 / peak;
  }
  return [left, right];
}

function renderSfx(): void {
  const noise = noiseSource(11);
  const make = (name: string, seconds: number, fn: (t: number, p: number) => number) => {
    const file = path.join(dirs.generated, `${name}-${VERSION}.wav`);
    if (fs.existsSync(file)) return;
    const out = new Float32Array(Math.round(seconds * RATE));
    for (let i = 0; i < out.length; i++) out[i] = fn(i / RATE, i / out.length);
    writeWav(file, [out], RATE);
  };
  let a = 0;
  let b = 0;
  make('whoosh', 0.42, (_t, p) => {
    const fc = 300 + 3800 * Math.sin(Math.PI * p) ** 2;
    const k = 1 - Math.exp((-2 * Math.PI * fc) / RATE);
    a += k * (noise() - a);
    b += k * 0.25 * (a - b);
    return (a - b) * Math.sin(Math.PI * p) ** 2.2 * 0.8;
  });
  let ph = 0;
  make('pop', 0.12, (t) => {
    ph += (2 * Math.PI * (380 + 620 * Math.exp(-t * 60))) / RATE;
    return Math.sin(ph) * Math.exp(-t * 42) * 0.7;
  });
  let ph2 = 0;
  make('impact', 0.9, (t) => {
    ph2 += (2 * Math.PI * (38 + 90 * Math.exp(-t * 18))) / RATE;
    return (Math.sin(ph2) * Math.exp(-t * 5) + noise() * Math.exp(-t * 30) * 0.25) * 0.8;
  });
}

export function listTracks(): string[] {
  return fs.readdirSync(dirs.music).filter((f) => /\.(mp3|wav|m4a|aac)$/i.test(f));
}

export function ensureSfx(): void {
  renderSfx();
}

export function resolveMusic(style: MusicStyle): string | undefined {
  if (style === 'none') return undefined;
  if (STYLES[style]) {
    const name = `music-${style}-${VERSION}.wav`;
    const file = path.join(dirs.generated, name);
    if (!fs.existsSync(file)) writeWav(file, renderTrack(STYLES[style]), RATE);
    return `/media/generated/${name}`;
  }
  return listTracks().includes(style) ? `/media/music/${encodeURIComponent(style)}` : undefined;
}

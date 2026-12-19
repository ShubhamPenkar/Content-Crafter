import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env as hfEnv } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { phonemize } from 'phonemizer';
import { Word } from '../types';
import { dirs } from './env';
import { writeWav } from './wav';

hfEnv.cacheDir = dirs.models;

let model: Promise<KokoroTTS> | null = null;
function getModel(): Promise<KokoroTTS> {
  model ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }).catch((e) => {
    model = null; // allow a retry after a failed download
    throw e;
  });
  return model;
}

const HOP = 0.01; // seconds per loudness window

function loudness(audio: Float32Array, rate: number): number[] {
  const size = Math.round(rate * HOP);
  const out: number[] = [];
  for (let i = 0; i < audio.length; i += size) {
    let sum = 0;
    const end = Math.min(audio.length, i + size);
    for (let j = i; j < end; j++) sum += audio[j] * audio[j];
    out.push(Math.sqrt(sum / (end - i)));
  }
  return out;
}

/** Pauses of 70ms or more, as [start, end] in seconds. */
function findPauses(levels: number[], floor: number): [number, number][] {
  const pauses: [number, number][] = [];
  let from = -1;
  levels.forEach((l, i) => {
    if (l < floor && from < 0) from = i;
    if (l >= floor && from >= 0) {
      if (i - from >= 7) pauses.push([from * HOP, i * HOP]);
      from = -1;
    }
  });
  return pauses;
}

async function weigh(word: string): Promise<number> {
  try {
    const ipa = (await phonemize(word, 'en-us')).join('');
    const symbols = ipa.replace(/[ˈˌ\s]/g, '');
    return 1 + symbols.length + (ipa.match(/ː/g)?.length ?? 0) * 0.5;
  } catch {
    return 1 + word.length * 0.8;
  }
}

/**
 * Kokoro doesn't return timings. Words are spread by phoneme count, then pinned to the
 * real pauses in the audio at punctuation, which keeps captions in step with the voice.
 */
async function timeWords(text: string, levels: number[], floor: number, total: number): Promise<Word[]> {
  const tokens = text.split(/\s+/).filter(Boolean);
  const weights = await Promise.all(tokens.map(weigh));
  const pauses = findPauses(levels, floor);

  const sum = weights.reduce((a, b) => a + b, 0);
  const segments: { from: number; to: number; start: number; end: number }[] = [];
  let segFrom = 0;
  let segStart = 0;
  let acc = 0;
  let minPause = 0;
  tokens.forEach((tok, i) => {
    acc += weights[i];
    if (i === tokens.length - 1 || !/[,.;:!?—–]$/.test(tok)) return;
    const guess = (acc / sum) * total;
    const candidates = pauses.map((p, idx) => ({ p, idx })).filter(({ idx, p }) => idx >= minPause && Math.abs((p[0] + p[1]) / 2 - guess) < 0.6);
    if (!candidates.length) return;
    const best = candidates.reduce((a, b) => (b.p[1] - b.p[0] > a.p[1] - a.p[0] ? b : a));
    segments.push({ from: segFrom, to: i + 1, start: segStart, end: best.p[0] });
    segFrom = i + 1;
    segStart = best.p[1];
    minPause = best.idx + 1;
  });
  segments.push({ from: segFrom, to: tokens.length, start: segStart, end: total });

  const words: Word[] = [];
  for (const seg of segments) {
    const segSum = weights.slice(seg.from, seg.to).reduce((a, b) => a + b, 0);
    let t = seg.start;
    for (let i = seg.from; i < seg.to; i++) {
      const len = (weights[i] / segSum) * (seg.end - seg.start);
      words.push({ text: tokens[i], start: t, end: t + len });
      t += len;
    }
  }
  return words;
}

export interface VoiceResult {
  url: string;
  hash: string;
  duration: number;
  words: Word[];
}

export async function speak(text: string, voice: string, speed: number): Promise<VoiceResult> {
  const hash = crypto.createHash('sha1').update(`v1|${voice}|${speed}|${text}`).digest('hex').slice(0, 16);
  const wav = path.join(dirs.voice, `${hash}.wav`);
  const meta = path.join(dirs.voice, `${hash}.json`);
  if (fs.existsSync(wav) && fs.existsSync(meta)) return JSON.parse(fs.readFileSync(meta, 'utf-8'));

  const tts = await getModel();
  const out = await tts.generate(text, { voice: voice as any, speed });
  const rate = out.sampling_rate;
  const raw = out.audio as Float32Array;

  // Trim the model's leading and trailing silence so cuts stay tight.
  const levels = loudness(raw, rate);
  const peak = levels.reduce((a, b) => Math.max(a, b), 0);
  const floor = peak * 0.06;
  const first = Math.max(0, levels.findIndex((l) => l > floor) - 3);
  let last = levels.length - 1;
  while (last > first && levels[last] <= floor) last--;
  last = Math.min(levels.length, last + 7);
  const size = Math.round(rate * HOP);
  const audio = raw.slice(first * size, Math.min(raw.length, last * size));
  const gain = 0.9 / Math.max(0.05, audio.reduce((a, b) => Math.max(a, Math.abs(b)), 0));
  for (let i = 0; i < audio.length; i++) audio[i] *= gain;

  const duration = audio.length / rate;
  writeWav(wav, [audio], rate);
  const result: VoiceResult = {
    url: `/media/voice/${hash}.wav`,
    hash,
    duration,
    words: await timeWords(text, levels.slice(first, last), floor, duration),
  };
  fs.writeFileSync(meta, JSON.stringify(result));
  return result;
}

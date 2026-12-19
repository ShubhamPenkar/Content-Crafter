import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Brand, Clip, Reel, ReelMode, Shot } from '../types';
import { dirs, UserError } from './env';
import { hasFootageKey, pickClips } from './footage';
import { ensureSfx, resolveMusic } from './music';
import { createPlan } from './shotList';
import { speak } from './voice';

const reels = new Map<string, Reel>();
const reelFile = (id: string) => path.join(dirs.reels, `${id}.json`);
const MAX_CLIP_SECONDS = 2.8;
const GAP = 0.1;

export function save(reel: Reel): void {
  reels.set(reel.id, reel);
  const tmp = `${reelFile(reel.id)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(reel, null, 2));
  fs.renameSync(tmp, reelFile(reel.id));
}

export function load(id: string): Reel | undefined {
  if (!/^reel-[a-f0-9-]+$/.test(id)) return undefined;
  if (!reels.has(id) && fs.existsSync(reelFile(id))) {
    const reel: Reel = JSON.parse(fs.readFileSync(reelFile(id), 'utf-8'));
    // Work that was running when the server stopped will never finish.
    if (reel.status.stage !== 'ready' && reel.status.stage !== 'error') {
      const usable = reel.duration > 0;
      reel.status = usable
        ? { stage: 'ready', progress: 1, message: 'Ready' }
        : { stage: 'error', progress: 0, message: 'Interrupted', error: 'The server restarted before this reel finished. Create it again.' };
    }
    reels.set(id, reel);
  }
  return reels.get(id);
}

/** Recomputes start times. Every cut is placed on a whole frame. */
export function layout(reel: Reel): void {
  let t = 0;
  for (const shot of reel.shots) {
    shot.start = t;
    t += shot.duration;
  }
  reel.duration = t;
}

const toFrames = (s: number) => Math.ceil(s * 30) / 30;

async function voiceShot(reel: Reel, shot: Shot): Promise<void> {
  const v = await speak(shot.line, reel.voice, reel.speed);
  shot.voiceUrl = v.url;
  shot.voiceHash = v.hash;
  shot.words = v.words;
  // The last shot holds so the call to action can be read.
  shot.duration = toFrames(v.duration + (shot.layout === 'cta' ? 1.4 : GAP));
}

const usedClips = (reel: Reel) => new Set(reel.shots.flatMap((s) => s.clips.map((c) => c.id)));

async function footShot(reel: Reel, shot: Shot, used: Set<string>): Promise<void> {
  const count = shot.duration > MAX_CLIP_SECONDS ? 2 : 1;
  shot.clips = await pickClips([...shot.searches, reel.topic], count, used);
}

export interface CreateInput {
  mode: ReelMode;
  topic: string;
  script: string;
  brand: Brand;
  voice: string;
  speed: number;
  captionStyle: Reel['captionStyle'];
  music: Reel['music'];
}

export function createReel(input: CreateInput): Reel {
  const reel: Reel = {
    id: `reel-${crypto.randomUUID()}`,
    mode: input.mode,
    topic: input.topic,
    title: input.topic,
    postCaption: '',
    hashtags: [],
    brand: input.brand,
    voice: input.voice,
    speed: input.speed,
    captionStyle: input.captionStyle,
    music: input.music,
    shots: [],
    duration: 0,
    status: { stage: 'script', progress: 0.02, message: 'Writing the storyboard' },
    warnings: [],
    createdAt: new Date().toISOString(),
  };
  save(reel);
  void build(reel, input.script);
  return reel;
}

export function fail(reel: Reel, error: unknown): void {
  console.error(`[reels] ${reel.id}:`, error);
  const message = error instanceof Error ? error.message : String(error);
  reel.status = { stage: 'error', progress: 0, message: 'Failed', error: message.slice(0, 500) };
  save(reel);
}

async function build(reel: Reel, script: string): Promise<void> {
  const step = (stage: Reel['status']['stage'], progress: number, message: string) => {
    reel.status = { stage, progress, message };
    save(reel);
  };
  try {
    const plan = await createPlan(reel.topic, script, reel.brand);
    Object.assign(reel, plan);

    for (const [i, shot] of reel.shots.entries()) {
      step('voice', 0.12 + 0.38 * (i / reel.shots.length), `Recording voiceover ${i + 1} of ${reel.shots.length}`);
      await voiceShot(reel, shot);
    }
    layout(reel);

    if (reel.mode === 'animated') {
      // Scenes are drawn, so there is nothing to download.
    } else if (hasFootageKey()) {
      const used = new Set<string>();
      let done = 0;
      const queue = [...reel.shots];
      step('footage', 0.5, 'Finding footage');
      await Promise.all(
        Array.from({ length: 3 }, async () => {
          for (let shot = queue.shift(); shot; shot = queue.shift()) {
            await footShot(reel, shot, used);
            step('footage', 0.5 + 0.42 * (++done / reel.shots.length), `Finding footage ${done} of ${reel.shots.length}`);
          }
        })
      );
      const missing = reel.shots.filter((s) => !s.clips.length).length;
      if (missing) reel.warnings.push(`${missing} shot(s) have no footage. Search for or upload a clip.`);
    } else {
      reel.warnings.push('No PIXABAY_API_KEY in .env, so shots have no footage yet. Add the key, or upload your own clips.');
    }

    step('music', 0.95, 'Mixing music');
    ensureSfx();
    reel.musicUrl = resolveMusic(reel.music);
    step('ready', 1, 'Ready');
  } catch (e) {
    fail(reel, e);
  }
}

/** Re-records only lines whose text, voice or speed changed. */
export async function revoice(reel: Reel): Promise<void> {
  for (const shot of reel.shots) await voiceShot(reel, shot);
  layout(reel);
}

export async function fillMissingFootage(reel: Reel): Promise<void> {
  const used = usedClips(reel);
  for (const shot of reel.shots) if (!shot.clips.length) await footShot(reel, shot, used);
  const missing = reel.shots.filter((s) => !s.clips.length).length;
  reel.warnings = missing ? [`${missing} shot(s) have no footage. Search for or upload a clip.`] : [];
}

export function setClip(reel: Reel, shotId: string, clip: Clip): void {
  const shot = reel.shots.find((s) => s.id === shotId);
  if (!shot) throw new UserError('That shot no longer exists.');
  shot.clips = [clip];
  if (reel.shots.every((s) => s.clips.length)) reel.warnings = [];
}

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Brand, Clip, Reel, ReelMode, ReelSummary, Shot, visualOf } from '../types';
import { dirs, UserError } from './env';
import { grabFrame } from './ffmpeg';
import { fetchClipById, hasFootageKey, pickClips } from './footage';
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

const isWorking = (reel: Reel) => reel.status.stage !== 'ready' && reel.status.stage !== 'error';

/** Newest first. A damaged file is skipped instead of hiding the rest. */
export function listReels(): ReelSummary[] {
  const all = fs.readdirSync(dirs.reels).flatMap((f) => {
    if (!f.endsWith('.json')) return [];
    try {
      return load(f.slice(0, -5)) ?? [];
    } catch (e) {
      console.warn(`[reels] could not read ${f}:`, (e as Error).message);
      return [];
    }
  });
  return all
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      id: r.id,
      title: r.title,
      mode: new Set(r.shots.map((s) => visualOf(r, s))).size > 1 ? 'mixed' : r.shots[0] ? visualOf(r, r.shots[0]) : r.mode ?? 'footage',
      duration: r.duration,
      createdAt: r.createdAt,
      stage: r.status.stage,
      message: r.status.message,
      exportUrl: r.exportUrl,
      exportStale: r.exportStale,
      cover: r.duration > 0 && visualOf(r, r.shots[0]) === 'animated' ? { ...r, shots: r.shots.slice(0, 1).map((s) => ({ ...s, voiceUrl: undefined })), duration: r.shots[0].duration, musicUrl: undefined } : undefined,
    }));
}

const exportsOf = (id: string) => fs.readdirSync(dirs.exports).filter((f) => f.startsWith(`${id}-`));

export function duplicateReel(reel: Reel): Reel {
  const copy: Reel = {
    ...structuredClone(reel),
    id: `reel-${crypto.randomUUID()}`,
    title: `${reel.title.replace(/ \(copy\)$/, '')} (copy)`,
    createdAt: new Date().toISOString(),
    exportUrl: undefined,
    exportStale: undefined,
    status: { stage: 'ready', progress: 1, message: 'Ready' },
  };
  save(copy);
  return copy;
}

/** Removes the reel and its exports. Clips and voice files are shared between reels, so they stay. */
export function deleteReel(reel: Reel): void {
  if (isWorking(reel)) throw new UserError('This reel is still being worked on. Delete it when it finishes.');
  fs.rmSync(reelFile(reel.id), { force: true });
  for (const f of exportsOf(reel.id)) fs.rmSync(path.join(dirs.exports, f), { force: true });
  fs.rmSync(path.join(dirs.covers, `${reel.id}.jpg`), { force: true });
  reels.delete(reel.id);
}

/** A still for the library: from the export when there is one, otherwise from the first clip. */
export async function coverImage(reel: Reel): Promise<string | undefined> {
  const url = reel.exportUrl ?? reel.shots[0]?.clips[0]?.url;
  if (!url) return undefined;
  const source = path.join(dirs[reel.exportUrl ? 'exports' : 'clips'], path.basename(url));
  if (!fs.existsSync(source)) return undefined;
  const file = path.join(dirs.covers, `${reel.id}.jpg`);
  if (!fs.existsSync(file) || fs.statSync(file).mtimeMs < fs.statSync(source).mtimeMs) await grabFrame(source, file);
  return file;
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
  /** Cover text that came with a chosen script. */
  headline?: string;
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
  void build(reel, input.script, input.headline);
  return reel;
}

export function fail(reel: Reel, error: unknown): void {
  console.error(`[reels] ${reel.id}:`, error);
  const message = error instanceof Error ? error.message : String(error);
  reel.status = { stage: 'error', progress: 0, message: 'Failed', error: message.slice(0, 500) };
  save(reel);
}

async function build(reel: Reel, script: string, headline?: string): Promise<void> {
  const step = (stage: Reel['status']['stage'], progress: number, message: string) => {
    reel.status = { stage, progress, message };
    save(reel);
  };
  try {
    const plan = await createPlan(reel.topic, script, reel.brand);
    Object.assign(reel, plan);
    if (headline) reel.shots[0].headline = headline;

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

const lacksFootage = (reel: Reel) => reel.shots.filter((s) => visualOf(reel, s) === 'footage' && !s.clips.length);

/** Fetches wide versions of a shot's clips, for clips that were saved already cropped. */
export async function widenClips(reel: Reel, shotId: string): Promise<void> {
  const shot = reel.shots.find((s) => s.id === shotId);
  if (!shot) throw new UserError('That shot no longer exists.');
  shot.clips = await Promise.all(shot.clips.map(async (c) => ((c.width && c.height) || c.source === 'upload' ? c : { ...(await fetchClipById(c.id)), focusX: c.focusX })));
}

export async function fillMissingFootage(reel: Reel): Promise<void> {
  const used = usedClips(reel);
  for (const shot of lacksFootage(reel)) await footShot(reel, shot, used);
  const missing = lacksFootage(reel).length;
  reel.warnings = missing ? [`${missing} shot(s) have no footage. Search for or upload a clip.`] : [];
}

export function setClip(reel: Reel, shotId: string, clip: Clip): void {
  const shot = reel.shots.find((s) => s.id === shotId);
  if (!shot) throw new UserError('That shot no longer exists.');
  shot.clips = [clip];
  if (!lacksFootage(reel).length) reel.warnings = [];
}

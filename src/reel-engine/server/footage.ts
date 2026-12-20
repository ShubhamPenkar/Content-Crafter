import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import { Clip, ClipCandidate } from '../types';
import { dirs, getKey, UserError } from './env';
import { ClipInfo, conformClip } from './ffmpeg';

/** One stock clip, whichever site it came from. */
interface StockVideo {
  /** "pexels-123" or "pixabay-123" */
  id: string;
  source: 'pexels' | 'pixabay';
  duration: number;
  /** Words describing the clip. Pexels gives none, so its page address is used. */
  tags: string;
  thumbnail: string;
  credit: string;
  pageUrl: string;
  files: { link: string; width: number; height: number; bytes?: number }[];
}

interface Provider {
  site: string;
  keyName: string;
  hosts: RegExp;
  search(key: string, query: string): Promise<StockVideo[]>;
  byId(key: string, id: string): Promise<StockVideo | undefined>;
}

export async function getJson(site: string, keyName: string, url: string, headers: Record<string, string> = {}): Promise<any> {
  const res = await fetch(url, { headers });
  // Pixabay answers 400 for a bad key, with the reason as plain text.
  const badKey = res.status === 401 || res.status === 403 || (res.status === 400 && /key/i.test(await res.clone().text()));
  if (badKey) throw new UserError(`${site} rejected ${keyName} in .env. Check that it was pasted in full.`);
  if (res.status === 429) throw new UserError(`The ${site} request limit was reached. Try again in a little while.`);
  if (!res.ok) throw new Error(`${site} returned HTTP ${res.status}`);
  return res.json();
}

const fromPexels = (v: any): StockVideo => ({
  id: `pexels-${v.id}`,
  source: 'pexels',
  duration: v.duration,
  tags: v.url.split('/video/').pop() ?? '',
  thumbnail: v.image,
  credit: v.user.name,
  pageUrl: v.url,
  files: v.video_files
    .filter((f: any) => f.file_type === 'video/mp4' && f.width && f.height)
    .map((f: any) => ({ link: f.link, width: f.width, height: f.height })),
});

const fromPixabay = (v: any): StockVideo => ({
  id: `pixabay-${v.id}`,
  source: 'pixabay',
  duration: v.duration,
  tags: v.tags,
  thumbnail: v.videos.small?.thumbnail || v.videos.tiny?.thumbnail || '',
  credit: v.user,
  pageUrl: v.pageURL,
  files: Object.values<any>(v.videos)
    .filter((f) => f.url && f.width && f.height)
    .map((f) => ({ link: f.url, width: f.width, height: f.height, bytes: f.size })),
});

const providers: Record<StockVideo['source'], Provider> = {
  pexels: {
    site: 'Pexels',
    keyName: 'PEXELS_API_KEY',
    hosts: /(^|\.)pexels\.com$/,
    async search(key, q) {
      const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&orientation=portrait&size=medium&per_page=20`;
      return (await getJson(this.site, this.keyName, url, { Authorization: key })).videos.map(fromPexels);
    },
    async byId(key, id) {
      return fromPexels(await getJson(this.site, this.keyName, `https://api.pexels.com/videos/videos/${id}`, { Authorization: key }));
    },
  },
  pixabay: {
    site: 'Pixabay',
    keyName: 'PIXABAY_API_KEY',
    hosts: /(^|\.)pixabay\.com$/,
    async search(key, q) {
      const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q.slice(0, 100))}&video_type=film&safesearch=true&per_page=100`;
      return (await getJson(this.site, this.keyName, url)).hits.map(fromPixabay);
    },
    async byId(key, id) {
      const data = await getJson(this.site, this.keyName, `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&id=${id}`);
      return data.hits[0] && fromPixabay(data.hits[0]);
    },
  },
};

const activeProviders = () =>
  Object.values(providers).flatMap((p) => {
    const key = getKey(p.keyName);
    return key ? [{ p, key }] : [];
  });
export const hasFootageKey = () => activeProviders().length > 0;

const DAY = 24 * 60 * 60 * 1000; // Pixabay requires results to be cached for 24 hours.

async function searchProvider(p: Provider, key: string, q: string): Promise<StockVideo[]> {
  const name = crypto.createHash('sha1').update(`2|${p.site}|${q}`).digest('hex').slice(0, 20);
  const file = path.join(dirs.searches, `${name}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < DAY) return JSON.parse(fs.readFileSync(file, 'utf-8'));
  const found = await p.search(key, q);
  fs.writeFileSync(file, JSON.stringify(found));
  return found;
}

const isPortrait = (v: StockVideo) => v.files.some((f) => f.height > f.width);

const stem = (w: string) => w.replace(/(ing|ed|es|s|e)$/, '');
const stems = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stem));
const NATURE = stems('animal wildlife bird wolf insect mammal pet dog cat rabbit forest landscape mountain waterfall tree flower eclipse sky');
const PEOPLE = stems('woman man people person girl boy friends hand team crowd couple');
const UNUSABLE = /green.?screen|chroma|animation|template|motion.graphic|overlay|outro|clip.?art|intro\b|render/i;

/**
 * Stock sites match loosely ("packing boxes" finds a pack of wolves), so clips are judged by their own tags.
 * 0 means the clip does not show what was asked for.
 */
function relevance(video: StockVideo, query: string, rank: number): number {
  const wanted = [...stems(query)];
  const tags = stems(video.tags);
  if (UNUSABLE.test(video.tags)) return 0;
  const hits = wanted.filter((w) => tags.has(w)).length;
  if (!hits || hits < Math.ceil(wanted.length * 0.6)) return 0;
  const any = (set: Set<string>) => [...set].some((t) => tags.has(t));
  if (any(NATURE) && !wanted.some((w) => NATURE.has(w)) && !any(PEOPLE)) return 0;
  return 10 * (hits / wanted.length) + (any(PEOPLE) ? 3 : 0) - (any(NATURE) ? 3 : 0) + (isPortrait(video) ? 2 : 0) - rank / 25;
}

/** Best matches first. `strict` leaves out clips that do not match, otherwise they go last. */
async function search(query: string, strict = false): Promise<StockVideo[]> {
  const q = query.trim().toLowerCase();
  const active = activeProviders();
  if (!active.length) throw new UserError('Add PIXABAY_API_KEY to the .env file to search stock footage.');
  const results = await Promise.allSettled(active.map(({ p, key }) => searchProvider(p, key, q)));
  const found = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const failed = results.find((r) => r.status === 'rejected');
  if (!found.length && failed) throw (failed as PromiseRejectedResult).reason;
  return found
    .filter((v) => v.duration >= 3 && v.files.length)
    .map((v, i) => ({ v, score: relevance(v, q, i) }))
    .filter((x) => !strict || x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.v);
}

export async function findCandidates(query: string): Promise<ClipCandidate[]> {
  return (await search(query)).slice(0, 40).map((v) => ({
    id: v.id,
    thumbnail: v.thumbnail,
    durationSec: v.duration,
    credit: v.credit,
    creditUrl: v.pageUrl,
  }));
}

const MAX_BYTES = 150 * 1024 * 1024;

/** Smallest file that stays sharp once cropped to 9:16 (1440p landscape is enough), otherwise the sharpest one available. */
function bestFile(video: StockVideo) {
  const files = video.files.filter((f) => !f.bytes || f.bytes <= MAX_BYTES);
  const sharpness = (f: { width: number; height: number }) => Math.min(f.width / 1080, f.height / 1920);
  const bySize = [...files].sort((a, b) => sharpness(a) - sharpness(b));
  return bySize.find((f) => sharpness(f) >= 0.7) ?? bySize[bySize.length - 1];
}

const inFlight = new Map<string, Promise<Clip>>();

/** Downloads and conforms a clip once, then reuses it. */
async function fetchClip(video: StockVideo): Promise<Clip> {
  const name = video.id;
  const running = inFlight.get(name);
  if (running) return running;
  const job = (async (): Promise<Clip> => {
    const file = path.join(dirs.clips, `${name}.mp4`);
    const meta = path.join(dirs.clips, `${name}.json`);
    if (fs.existsSync(file) && fs.existsSync(meta)) {
      const saved: Clip = JSON.parse(fs.readFileSync(meta, 'utf-8'));
      // Older downloads were cropped for good, so those are fetched again.
      if (saved.width && saved.height) return saved;
    }

    const best = bestFile(video);
    if (!best || !providers[video.source].hosts.test(new URL(best.link).hostname)) throw new Error('No usable file for this clip');

    const tmp = path.join(dirs.clips, `${name}.${crypto.randomUUID()}.tmp.mp4`);
    const part = path.join(dirs.clips, `${name}.${crypto.randomUUID()}.part.mp4`);
    try {
      const res = await fetch(best.link);
      if (!res.ok || !res.body) throw new Error(`Clip download failed (HTTP ${res.status})`);
      await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(tmp));
      const info = await conformClip(tmp, part);
      fs.renameSync(part, file);
      const clip: Clip = { id: name, url: `/media/clips/${name}.mp4`, ...info, source: video.source, credit: video.credit, creditUrl: video.pageUrl };
      fs.writeFileSync(meta, JSON.stringify(clip));
      return clip;
    } finally {
      fs.rmSync(tmp, { force: true });
      fs.rmSync(part, { force: true });
    }
  })().finally(() => inFlight.delete(name));
  inFlight.set(name, job);
  return job;
}

/** `clipId` looks like "pixabay-123". */
export async function fetchClipById(clipId: string): Promise<Clip> {
  const [source, id] = clipId.split('-') as [StockVideo['source'], string];
  const p = providers[source];
  const key = getKey(p.keyName);
  if (!key) throw new UserError(`Add ${p.keyName} to the .env file to use this clip.`);
  const video = await p.byId(key, id);
  if (!video) throw new UserError('That clip is no longer available.');
  return fetchClip(video);
}

/** Picks fresh clips for a shot. `used` stops the same footage appearing twice in a reel. */
export async function pickClips(searches: string[], count: number, used: Set<string>): Promise<Clip[]> {
  const clips: Clip[] = [];
  for (const query of searches) {
    for (const video of await search(query, true)) {
      if (clips.length >= count) return clips;
      if (used.has(video.id)) continue;
      used.add(video.id);
      try {
        clips.push(await fetchClip(video));
      } catch (e) {
        if (e instanceof UserError) throw e;
        console.warn(`[reels] skipping clip ${video.id}:`, (e as Error).message);
      }
    }
  }
  return clips;
}

export async function importUpload(source: string): Promise<Clip> {
  const name = `upload-${crypto.randomUUID()}`;
  const file = path.join(dirs.clips, `${name}.mp4`);
  let info: ClipInfo;
  try {
    info = await conformClip(source, file, 20);
  } catch (e) {
    fs.rmSync(file, { force: true });
    if (e instanceof UserError) throw e;
    console.warn('[reels] upload rejected:', (e as Error).message);
    throw new UserError('That file could not be read as a video. Try an MP4 or MOV.');
  }
  return { id: name, url: `/media/clips/${name}.mp4`, ...info, source: 'upload' };
}

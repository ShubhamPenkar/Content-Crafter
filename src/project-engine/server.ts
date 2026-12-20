import { downloadZip } from 'client-zip';
import crypto from 'crypto';
import type { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import * as yauzl from 'yauzl';
import { z } from 'zod';
import { addPosts, loadPosts, PostShape } from '../calendar/server';
import { SCENE_IDS } from '../reel-engine/scenes';
import { dirs, MEDIA_DIR, UserError } from '../reel-engine/server/env';
import { BrandInput, wrap } from '../reel-engine/server/http';
import { ensureSfx, resolveMusic } from '../reel-engine/server/music';
import { listReels, load, save } from '../reel-engine/server/pipeline';
import { Reel, VOICES } from '../reel-engine/types';

/**
 * A .jodoco file is a zip: project.json, plus every photo, clip, voice and music file it uses.
 * Finished videos are left out, because they can be exported again.
 */
const FORMAT = 'jodoco-project';
const VERSION = 1;
const MAX_FILE = 2 * 1024 ** 3;
const MAX_MANIFEST = 50 * 1024 ** 2;
const MAX_ENTRIES = 5000;
const BAD_FILE = 'This is not a JodoCo project file, or it is damaged. Ask for it to be saved again.';

/** The only names that are read from or written to each media folder. */
const FOLDERS = {
  clips: /^[\w-]+\.mp4$/,
  voice: /^[\w-]+\.wav$/,
  photos: /^[\w-]+\.(jpg|png|webp)$/,
  music: /^[^.<>:"/\\|?*\x00-\x1f][^<>:"/\\|?*\x00-\x1f]{0,180}\.(mp3|wav|m4a|aac)$/i,
};
type Folder = keyof typeof FOLDERS;
interface MediaFile { folder: Folder; name: string }

function parseMedia(value: string, prefix: string): MediaFile | null {
  if (!value.startsWith(prefix)) return null;
  const [folder, name, ...rest] = value.slice(prefix.length).split('/');
  if (rest.length || !name || !Object.hasOwn(FOLDERS, folder)) return null;
  return FOLDERS[folder as Folder].test(name) ? { folder: folder as Folder, name } : null;
}
function mediaFromUrl(url: string): MediaFile | null {
  try {
    return parseMedia(decodeURIComponent(url), '/media/');
  } catch {
    return null;
  }
}
const urlOf = (m: MediaFile) => `/media/${m.folder}/${encodeURIComponent(m.name)}`;
const diskPath = (m: MediaFile) => path.join(dirs[m.folder], m.name);

/** Copies a value, passing every media address in it through `fn`. */
function mapMedia<T>(value: T, fn: (m: MediaFile) => string | undefined): T {
  if (typeof value === 'string') {
    const m = mediaFromUrl(value);
    return (m ? fn(m) : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => mapMedia(v, fn)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapMedia(v, fn)])) as T;
  return value;
}
function mediaIn(value: unknown): MediaFile[] {
  const found = new Map<string, MediaFile>();
  mapMedia(value, (m) => {
    found.set(urlOf(m), m);
    return undefined;
  });
  return [...found.values()];
}

// What a file may contain. Optional parts that don't fit are dropped, so an old backup still opens.
const str = (max: number) => z.string().max(max);
const maybe = <T extends z.ZodType>(type: T) => type.optional().catch(undefined);
const num = z.number().min(0).max(100_000);
const https = str(1000).regex(/^https:\/\//);
const picture = z.string().regex(/^(\/(?!\/)|data:image\/)/);
const BrandShape = BrandInput.extend({ name: str(40) });

const ReelShape = z.object({
  id: str(100),
  mode: maybe(z.enum(['footage', 'animated'])),
  topic: str(500),
  title: str(500),
  postCaption: str(5000).catch(''),
  hashtags: z.array(str(200)).max(100).catch([]),
  brand: BrandShape,
  voice: z.enum(VOICES.map((v) => v.id) as [string, ...string[]]).catch('af_bella'),
  speed: z.number().min(0.8).max(1.4).catch(1.1),
  captionStyle: z.enum(['pop', 'box', 'clean']).catch('pop'),
  music: str(200),
  musicUrl: maybe(str(1000)),
  shots: z.array(z.object({
    id: str(100),
    line: str(1000),
    layout: z.enum(['hook', 'broll', 'stat', 'list', 'cta']),
    headline: maybe(str(300)),
    stat: maybe(z.object({ value: str(100), label: str(300) })),
    items: maybe(z.array(str(300)).max(20)),
    emphasis: z.array(str(100)).max(50).catch([]),
    searches: z.array(str(200)).max(20).catch([]),
    clips: z.array(z.object({
      id: str(100),
      url: str(300),
      durationSec: num,
      source: z.enum(['pexels', 'pixabay', 'upload']),
      width: maybe(num),
      height: maybe(num),
      focusX: maybe(z.number().min(0).max(1)),
      credit: maybe(str(200)),
      creditUrl: maybe(https),
    })).max(4),
    visual: maybe(z.enum(['footage', 'animated'])),
    scene: maybe(z.enum(SCENE_IDS)),
    voiceUrl: maybe(str(300)),
    voiceHash: maybe(str(100)),
    words: z.array(z.object({ text: str(200), start: num, end: num })).max(1000),
    start: num,
    duration: z.number().positive().max(600),
  })).min(1).max(100),
  duration: z.number().positive().max(3600),
  warnings: z.array(str(500)).max(50).catch([]),
  createdAt: z.string().max(40).refine((d) => !Number.isNaN(Date.parse(d))).catch(() => new Date().toISOString()),
});

const ProjectShape = z.looseObject({
  name: str(300),
  topic: str(2000),
  originalScript: str(50_000),
  reelId: maybe(str(100)),
  brandKit: maybe(BrandShape),
  reelProject: z.looseObject({ scenes: z.array(z.looseObject({})).max(200) }),
  carouselProject: z.looseObject({
    slides: z.array(z.looseObject({
      id: str(200),
      template: z.enum(['hook', 'problem_tension', 'insight', 'example_evidence', 'framework_takeaway', 'outcome_shift', 'cta']),
      headline: str(1000),
      body: maybe(str(5000)),
      supportingBullets: maybe(z.array(str(1000)).max(50)),
      scene: maybe(z.enum([...SCENE_IDS, 'none'])),
      bg: maybe(z.enum(['deep', 'accent', 'paper', 'alt', 'alt2'])),
      visualUrl: maybe(picture),
      photoCredit: maybe(str(200)),
      photoCreditUrl: maybe(https),
    })).max(50),
  }),
  assets: z.array(z.looseObject({ id: str(200), name: str(500), type: str(50), url: z.string() })).max(1000).catch([]),
});
const Manifest = z.object({
  format: z.literal(FORMAT),
  version: z.number(),
  projects: z.array(ProjectShape).max(500),
  reels: z.array(ReelShape).max(1000),
  /** Only in a full backup. */
  posts: z.array(PostShape).max(5000).default([]),
});

const usable = (r: Reel) => r.duration > 0 && ['ready', 'error', 'rendering'].includes(r.status.stage);

/** Reads the zip. Media goes to `folder`, under numbered names, until everything has been checked. */
async function unpack(file: string, folder: string): Promise<{ manifest: unknown; media: Map<string, string> }> {
  const zip = await new Promise<yauzl.ZipFile>((ok, no) => yauzl.open(file, { lazyEntries: true, autoClose: false }, (e, z) => (e ? no(e) : ok(z))));
  try {
    if (zip.entryCount > MAX_ENTRIES) throw new Error('too many entries');
    const open = (entry: yauzl.Entry) => new Promise<Readable>((ok, no) => zip.openReadStream(entry, (e, s) => (e ? no(e) : ok(s))));
    const media = new Map<string, string>();
    let manifest: unknown;
    let total = 0;
    await new Promise<void>((ok, no) => {
      zip.on('error', no);
      zip.on('end', ok);
      zip.on('entry', (entry: yauzl.Entry) => {
        void (async () => {
          total += entry.uncompressedSize;
          if (total > MAX_FILE) throw new Error('too large when unpacked');
          const item = parseMedia(entry.fileName, 'media/');
          if (entry.fileName === 'project.json') {
            if (entry.uncompressedSize > MAX_MANIFEST) throw new Error('project.json is too large');
            const chunks: Buffer[] = [];
            for await (const c of await open(entry)) chunks.push(c as Buffer);
            manifest = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
          } else if (item) {
            const target = path.join(folder, String(media.size));
            media.set(urlOf(item), target);
            await pipeline(await open(entry), fs.createWriteStream(target));
          }
          zip.readEntry();
        })().catch(no);
      });
      zip.readEntry();
    });
    return { manifest, media };
  } finally {
    zip.close();
  }
}

/** Moves a file into place. A different file with the same name is kept, and the new one gets another name. */
function place(m: MediaFile, source: string): MediaFile {
  const data = fs.readFileSync(source);
  const same = (p: string) => fs.statSync(p).size === data.length && fs.readFileSync(p).equals(data);
  let target = m;
  if (fs.existsSync(diskPath(m)) && !same(diskPath(m))) {
    const { name, ext } = path.parse(m.name);
    target = { ...m, name: `${name}-${crypto.createHash('sha1').update(data).digest('hex').slice(0, 10)}${ext}` };
  }
  if (!fs.existsSync(diskPath(target))) fs.copyFileSync(source, diskPath(target));
  return target;
}

function restore(raw: unknown, media: Map<string, string>) {
  const head = z.object({ format: z.literal(FORMAT), version: z.number() }).safeParse(raw);
  if (!head.success) throw new UserError(BAD_FILE);
  if (head.data.version > VERSION) throw new UserError('This file was saved by a newer version of the app. Update yours, then try again.');
  const parsed = Manifest.safeParse(raw);
  if (!parsed.success) {
    console.warn('[projects] file rejected:', parsed.error.issues.slice(0, 5));
    throw new UserError(BAD_FILE);
  }

  const placed = new Map<string, string | undefined>();
  let missing = 0;
  for (const m of mediaIn(parsed.data)) {
    const url = urlOf(m);
    const source = media.get(url);
    if (source) placed.set(url, urlOf(place(m, source)));
    else if (fs.existsSync(diskPath(m))) placed.set(url, url);
    else {
      placed.set(url, undefined);
      missing++;
    }
  }
  const { projects, reels, posts } = mapMedia(parsed.data, (m) => placed.get(urlOf(m)));

  ensureSfx();
  const newIds = new Map<string, string>();
  for (const r of reels) {
    const id = `reel-${crypto.randomUUID()}`;
    newIds.set(r.id, id);
    const own = r.musicUrl ? mediaFromUrl(r.musicUrl) : null;
    const music = own?.folder === 'music' ? own.name : r.music;
    save({
      ...r,
      id,
      music,
      musicUrl: resolveMusic(music),
      shots: r.shots.map((s) => ({
        ...s,
        voiceUrl: s.voiceUrl && mediaFromUrl(s.voiceUrl)?.folder === 'voice' ? s.voiceUrl : undefined,
        clips: s.clips.filter((c) => c.url && mediaFromUrl(c.url)?.folder === 'clips'),
      })),
      status: { stage: 'ready', progress: 1, message: 'Ready' },
    } as Reel);
  }
  for (const p of projects) {
    const id = `project-${crypto.randomUUID()}`;
    if (typeof p.id === 'string') newIds.set(p.id, id);
    p.id = id;
  }
  const planned = addPosts(posts.map((p) => ({ ...p, reelId: p.reelId && newIds.get(p.reelId), projectId: p.projectId && newIds.get(p.projectId) })));
  return {
    projects: projects.map((p) => ({
      ...p,
      reelId: p.reelId ? newIds.get(p.reelId) : undefined,
      // Temporary browser addresses only work in the tab that made them.
      assets: p.assets.filter((a) => a.url && !a.url.startsWith('blob:')),
    })),
    reels: reels.length,
    posts: planned,
    missing,
  };
}

export function projectRoutes(router: Router): void {
  router.post('/api/projects/export', wrap(async (req, res) => {
    const { projects, allReels } = z.object({ projects: z.array(z.looseObject({ reelId: z.string().optional() })).max(500), allReels: z.boolean().default(false) }).parse(req.body);
    const wanted = new Set(projects.flatMap((p) => p.reelId ?? []));
    if (allReels) listReels().forEach((r) => wanted.add(r.id));
    const reels: Reel[] = [];
    let missing = 0;
    for (const id of wanted) {
      const reel = load(id);
      if (reel && usable(reel)) reels.push({ ...reel, exportUrl: undefined, exportStale: undefined });
      else if (reel && reel.status.stage !== 'error' && !allReels) throw new UserError('The reel in this project is still being made. Try again when it finishes.');
      else missing++;
    }
    const manifest = JSON.stringify({ format: FORMAT, version: VERSION, savedAt: new Date().toISOString(), projects, reels, posts: allReels ? loadPosts() : undefined });
    const files = mediaIn(JSON.parse(manifest)).filter((m) => {
      if (fs.existsSync(diskPath(m))) return true;
      missing++;
      return false;
    });
    async function* entries() {
      yield { name: 'project.json', input: manifest };
      // Opened one at a time, as the zip reaches them.
      for (const m of files) yield { name: `media/${m.folder}/${m.name}`, input: fs.createReadStream(diskPath(m)), lastModified: new Date() };
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Missing', String(missing));
    await pipeline(Readable.fromWeb(downloadZip(entries()).body as any), res);
  }));

  router.put('/api/projects/import', wrap(async (req, res) => {
    const folder = fs.mkdtempSync(path.join(MEDIA_DIR, 'opening-'));
    try {
      const file = path.join(folder, 'upload.zip');
      let size = 0;
      await pipeline(
        req,
        async function* (source) {
          for await (const chunk of source) {
            size += chunk.length;
            if (size > MAX_FILE) throw new UserError('Project files can be up to 2 GB.');
            yield chunk;
          }
        },
        fs.createWriteStream(file)
      );
      const { manifest, media } = await unpack(file, folder).catch((e) => {
        console.warn('[projects] could not read file:', (e as Error).message);
        throw new UserError(BAD_FILE);
      });
      res.status(201).json(restore(manifest, media));
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  }));
}

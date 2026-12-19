import crypto from 'crypto';
import express, { NextFunction, Request, Response, Router } from 'express';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import PQueue from 'p-queue';
import { z } from 'zod';
import { DEFAULT_BRAND, Reel, VOICES } from '../types';
import { SCENE_IDS } from '../scenes';
import { dirs, getKey, MEDIA_DIR, UserError } from './env';
import { fetchClipById, findCandidates, hasFootageKey, importUpload } from './footage';
import { listTracks, resolveMusic } from './music';
import { coverImage, createReel, deleteReel, duplicateReel, fail, fillMissingFootage, listReels, load, revoice, save, setClip, widenClips } from './pipeline';
import { renderReel } from './render';
import { writeScripts } from './writer';

const renderQueue = new PQueue({ concurrency: 1 });
const MAX_UPLOAD = 300 * 1024 * 1024;

const BrandInput = z.object({
  name: z.string().trim().min(1).max(40),
  handle: z.string().trim().max(40),
  logoUrl: z.string().max(3_000_000).regex(/^(\/(?!\/)|data:image\/|$)/, 'Upload the logo instead of linking to it'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  font: z.enum(['Montserrat', 'Anton', 'Poppins']),
  cta: z.string().trim().max(40),
});
const Look = {
  mode: z.enum(['footage', 'animated']),
  voice: z.enum(VOICES.map((v) => v.id) as [string, ...string[]]),
  speed: z.number().min(0.8).max(1.4),
  captionStyle: z.enum(['pop', 'box', 'clean']),
  music: z.string().max(200),
};
const CreateInput = z.object({
  topic: z.string().trim().min(3).max(200),
  script: z.string().trim().max(3000).default(''),
  headline: z.string().trim().max(80).optional(),
  brand: BrandInput.default(DEFAULT_BRAND),
  mode: Look.mode.default('footage'),
  voice: Look.voice.default('af_heart'),
  speed: Look.speed.default(1.1),
  captionStyle: Look.captionStyle.default('pop'),
  music: Look.music.default('upbeat'),
});
const PatchInput = z.object({
  brand: BrandInput,
  ...Look,
  shots: z.array(z.object({ id: z.string(), line: z.string().trim().min(1).max(200), headline: z.string().max(80).optional(), scene: z.enum(SCENE_IDS).nullable().optional(), visual: z.enum(['footage', 'animated']).optional(), focus: z.array(z.number().min(0).max(1)).max(4).optional() })),
}).partial();

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
const wrap = (fn: Handler) => async (req: Request, res: Response, _next: NextFunction) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (res.headersSent) return;
    if (e instanceof z.ZodError) return res.status(400).json({ error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (e instanceof UserError) return res.status(400).json({ error: e.message });
    console.error('[reels]', e);
    res.status(500).json({ error: e instanceof Error ? e.message : 'Something went wrong' });
  }
};

function getReel(req: Request, mustBeIdle = false): Reel {
  const reel = load(req.params.id);
  if (!reel) throw new UserError('Reel not found.');
  if (mustBeIdle && !(reel.status.stage === 'ready' || (reel.status.stage === 'error' && reel.duration > 0))) {
    throw new UserError('This reel is still being worked on. Try again when it finishes.');
  }
  return reel;
}

function touched(reel: Reel): Reel {
  reel.exportStale = true;
  reel.status = { stage: 'ready', progress: 1, message: 'Ready' };
  save(reel);
  return reel;
}

export function reelRoutes(port: number): Router {
  const router = express.Router();
  // Only the output folders are public. The rest of media/ (reel data, models) is not.
  for (const d of ['clips', 'voice', 'music', 'generated', 'exports']) {
    router.use(`/media/${d}`, express.static(path.join(MEDIA_DIR, d), { setHeaders: (res) => res.setHeader('Access-Control-Allow-Origin', '*') }));
  }
  // Stops Vite's dev server from serving the private ones out of the project folder.
  router.use('/media', (_req, res) => void res.sendStatus(404));

  router.get('/api/reels/setup', wrap((_req, res) => {
    res.json({ footage: hasFootageKey(), writer: Boolean(getKey('GEMINI_API_KEY')), tracks: listTracks() });
  }));

  router.get('/api/reels/footage', wrap(async (req, res) => {
    const q = z.string().trim().min(2).max(100).parse(req.query.q);
    res.json(await findCandidates(q));
  }));

  router.post('/api/reels/scripts', wrap(async (req, res) => {
    const { topic, notes, brand } = z
      .object({ topic: z.string().trim().min(3).max(200), notes: z.string().trim().max(2000).default(''), brand: BrandInput.default(DEFAULT_BRAND) })
      .parse(req.body);
    res.json(await writeScripts(topic, notes, brand as any));
  }));

  router.get('/api/reels', wrap((_req, res) => res.json(listReels())));
  router.post('/api/reels', wrap((req, res) => res.status(201).json(createReel(CreateInput.parse(req.body) as any))));
  router.get('/api/reels/:id', wrap((req, res) => res.json(getReel(req))));

  router.get('/api/reels/:id/cover.jpg', wrap(async (req, res) => {
    const file = await coverImage(getReel(req));
    if (!file) return res.sendStatus(404);
    res.sendFile(file, { dotfiles: 'allow' });
  }));
  router.post('/api/reels/:id/duplicate', wrap((req, res) => res.status(201).json(duplicateReel(getReel(req, true)))));
  router.delete('/api/reels/:id', wrap((req, res) => {
    deleteReel(getReel(req));
    res.json({ ok: true });
  }));

  router.patch('/api/reels/:id', wrap(async (req, res) => {
    const reel = getReel(req, true);
    const { shots, ...patch } = PatchInput.parse(req.body);
    const needsVoice =
      shots?.some((s) => reel.shots.some((r) => r.id === s.id && r.line !== s.line)) ||
      (patch.voice && patch.voice !== reel.voice) ||
      (patch.speed && patch.speed !== reel.speed);
    Object.assign(reel, patch);
    for (const s of shots ?? []) {
      const shot = reel.shots.find((r) => r.id === s.id);
      if (!shot) continue;
      shot.line = s.line;
      if (s.headline !== undefined) shot.headline = s.headline;
      // null goes back to choosing the picture automatically.
      if (s.scene !== undefined) shot.scene = s.scene ?? undefined;
      if (s.visual) shot.visual = s.visual === (reel.mode ?? 'footage') ? undefined : s.visual;
      if (s.focus) shot.clips = shot.clips.map((c, i) => ({ ...c, focusX: s.focus![i] ?? c.focusX }));
      const digits = (t: string) => t.replace(/\D/g, '');
      if (shot.stat && !digits(s.line).includes(digits(shot.stat.value))) {
        shot.layout = 'broll';
        shot.stat = undefined;
      }
    }
    if (patch.music) reel.musicUrl = resolveMusic(patch.music);
    if (needsVoice) {
      reel.status = { stage: 'voice', progress: 0.5, message: 'Re-recording voiceover' };
      try {
        await revoice(reel);
      } catch (e) {
        fail(reel, e);
        throw e;
      }
    }
    // A shot switched to footage gets a clip straight away.
    if (shots?.some((s) => s.visual === 'footage') && hasFootageKey()) {
      reel.status = { stage: 'footage', progress: 0.5, message: 'Finding footage' };
      try {
        await fillMissingFootage(reel);
      } catch (e) {
        touched(reel);
        throw e;
      }
    }
    res.json(touched(reel));
  }));

  router.post('/api/reels/:id/footage', wrap(async (req, res) => {
    const reel = getReel(req, true);
    reel.status = { stage: 'footage', progress: 0.5, message: 'Finding footage' };
    try {
      await fillMissingFootage(reel);
    } finally {
      touched(reel);
    }
    res.json(reel);
  }));

  router.post('/api/reels/:id/shots/:shot/widen', wrap(async (req, res) => {
    const reel = getReel(req, true);
    await widenClips(reel, req.params.shot);
    save(reel);
    res.json(reel);
  }));

  router.post('/api/reels/:id/shots/:shot/clip', wrap(async (req, res) => {
    const reel = getReel(req, true);
    const id = z.string().regex(/^(pexels|pixabay)-\d+$/).parse(req.body?.clipId);
    setClip(reel, req.params.shot, await fetchClipById(id));
    res.json(touched(reel));
  }));

  router.put('/api/reels/:id/shots/:shot/clip', wrap(async (req, res) => {
    const reel = getReel(req, true);
    if (Number(req.headers['content-length'] ?? 0) > MAX_UPLOAD) throw new UserError('Clips can be up to 300 MB.');
    const tmp = path.join(dirs.clips, `${crypto.randomUUID()}.tmp`);
    try {
      let size = 0;
      await pipeline(
        req,
        async function* (source) {
          for await (const chunk of source) {
            size += chunk.length;
            if (size > MAX_UPLOAD) throw new UserError('Clips can be up to 300 MB.');
            yield chunk;
          }
        },
        fs.createWriteStream(tmp)
      );
      setClip(reel, req.params.shot, await importUpload(tmp));
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    res.json(touched(reel));
  }));

  router.post('/api/reels/:id/export', wrap((req, res) => {
    const reel = getReel(req, true);
    reel.status = { stage: 'rendering', progress: 0, message: 'Preparing the renderer' };
    save(reel);
    void renderQueue.add(async () => {
      try {
        reel.exportUrl = await renderReel(reel, `http://localhost:${port}`, (p) => {
          reel.status = { stage: 'rendering', progress: p, message: `Rendering ${Math.round(p * 100)}%` };
        });
        reel.exportStale = false;
        reel.status = { stage: 'ready', progress: 1, message: 'Ready' };
        save(reel);
      } catch (e) {
        fail(reel, e);
      }
    });
    res.status(202).json(reel);
  }));

  return router;
}

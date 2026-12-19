import crypto from 'crypto';
import express, { Router } from 'express';
import fs from 'fs';
import path from 'path';
import PQueue from 'p-queue';
import { z } from 'zod';
import { SCENE_IDS } from '../reel-engine/scenes';
import { dirs, getKey, UserError } from '../reel-engine/server/env';
import { getJson } from '../reel-engine/server/footage';
import { BrandInput, wrap } from '../reel-engine/server/http';
import { renderSlide } from '../reel-engine/server/render';
import type { PhotoResult } from './api';

const queue = new PQueue({ concurrency: 1 });
const DAY = 24 * 60 * 60 * 1000; // Pixabay requires results to be cached for 24 hours.

type FoundPhoto = PhotoResult & { large: string };

async function searchPhotos(query: string): Promise<FoundPhoto[]> {
  const key = getKey('PIXABAY_API_KEY');
  if (!key) throw new UserError('Add PIXABAY_API_KEY to the .env file to search photos.');
  const file = path.join(dirs.searches, `${crypto.createHash('sha1').update(`photo|${query}`).digest('hex').slice(0, 20)}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < DAY) return JSON.parse(fs.readFileSync(file, 'utf-8'));
  const url = `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&image_type=photo&orientation=vertical&safesearch=true&per_page=60`;
  const found: FoundPhoto[] = (await getJson('Pixabay', 'PIXABAY_API_KEY', url)).hits.map((h: any) => ({ id: h.id, thumbnail: h.webformatURL, large: h.largeImageURL, credit: h.user, creditUrl: h.pageURL }));
  fs.writeFileSync(file, JSON.stringify(found));
  return found;
}

function imageType(b: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.subarray(1, 4).toString('latin1') === 'PNG') return 'png';
  return b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : null;
}

const SlideInput = z.object({
  slide: z.looseObject({
    template: z.string(),
    headline: z.string().trim().min(1, 'This slide needs a headline').max(300),
    body: z.string().max(1200).optional(),
    supportingBullets: z.array(z.string().max(400)).max(12).optional(),
    // Only pictures stored by this app, so the renderer never opens other addresses.
    visualUrl: z.string().regex(/^\/(?!\/)/, 'Add the picture again').optional(),
  }),
  index: z.number().int().min(0).max(19),
  total: z.number().int().min(1).max(20),
  brand: BrandInput,
  picture: z.enum(SCENE_IDS).optional(),
});
const Query = z.string().trim().toLowerCase().min(2).max(100);

export function carouselRoutes(router: Router, port: number): void {
  router.post('/api/carousels/slide', wrap(async (req, res) => {
    const props = SlideInput.parse(req.body);
    const png = await queue.add(() => renderSlide({ ...props, baseUrl: `http://localhost:${port}` }));
    res.type('png').send(png);
  }));

  router.get('/api/photos', wrap(async (req, res) => {
    res.json((await searchPhotos(Query.parse(req.query.q))).map(({ large: _large, ...photo }) => photo));
  }));

  router.post('/api/photos/use', wrap(async (req, res) => {
    const { q, id } = z.object({ q: Query, id: z.number().int() }).parse(req.body);
    const photo = (await searchPhotos(q)).find((p) => p.id === id);
    if (!photo) throw new UserError('That photo is no longer available. Search again.');
    const name = `pixabay-${id}.jpg`;
    const file = path.join(dirs.photos, name);
    if (!fs.existsSync(file)) {
      const url = new URL(photo.large);
      if (url.protocol !== 'https:' || !/(^|\.)pixabay\.com$/.test(url.hostname)) throw new UserError('That photo could not be downloaded.');
      const got = await fetch(url);
      const data = Buffer.from(await got.arrayBuffer());
      if (!got.ok || !imageType(data)) throw new UserError('That photo could not be downloaded. Try another one.');
      fs.writeFileSync(file, data);
    }
    res.json({ url: `/media/photos/${name}` });
  }));

  router.put('/api/photos', express.raw({ type: () => true, limit: '15mb' }), wrap((req, res) => {
    const type = Buffer.isBuffer(req.body) ? imageType(req.body) : null;
    if (!type) throw new UserError('That file could not be read as a picture. Try a JPG or PNG.');
    const name = `upload-${crypto.randomUUID()}.${type}`;
    fs.writeFileSync(path.join(dirs.photos, name), req.body);
    res.status(201).json({ url: `/media/photos/${name}` });
  }));
}

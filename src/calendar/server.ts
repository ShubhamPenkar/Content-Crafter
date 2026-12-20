import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { MEDIA_DIR, UserError } from '../reel-engine/server/env';
import { wrap } from '../reel-engine/server/http';
import type { PlannedPost } from './types';

const FILE = path.join(MEDIA_DIR, 'calendar.json');
const MAX_POSTS = 5000;

const isDay = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d);
};
export const PostShape = z.object({
  id: z.string().regex(/^post-[\w-]{1,80}$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isDay, 'is not a real date'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  kind: z.enum(['reel', 'carousel', 'other']),
  title: z.string().trim().min(1).max(200),
  caption: z.string().max(5000),
  status: z.enum(['idea', 'ready', 'posted']),
  reelId: z.string().max(100).optional(),
  projectId: z.string().max(200).optional(),
});

export function loadPosts(): PlannedPost[] {
  if (!fs.existsSync(FILE)) return [];
  try {
    return z.array(PostShape).parse(JSON.parse(fs.readFileSync(FILE, 'utf-8')));
  } catch (e) {
    // Never carry on with an empty list, or the next save would wipe the plan.
    console.error('[calendar]', e);
    throw new UserError('The calendar file (media/calendar.json) is damaged, so it was left alone.');
  }
}

function savePosts(posts: PlannedPost[]): void {
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(posts, null, 2));
  fs.renameSync(tmp, FILE);
}

/** Adds posts from a backup. Ones that are already here are kept as they are. Returns how many were new. */
export function addPosts(incoming: PlannedPost[]): number {
  if (!incoming.length) return 0;
  const posts = loadPosts();
  const known = new Set(posts.map((p) => p.id));
  const fresh = incoming.filter((p) => !known.has(p.id)).slice(0, MAX_POSTS - posts.length);
  if (fresh.length) savePosts([...posts, ...fresh]);
  return fresh.length;
}

export function calendarRoutes(router: Router): void {
  router.get('/api/calendar', wrap((_req, res) => res.json(loadPosts())));
  router.put('/api/calendar/:id', wrap((req, res) => {
    const post = PostShape.parse({ ...req.body, id: req.params.id });
    const posts = loadPosts().filter((p) => p.id !== post.id);
    if (posts.length >= MAX_POSTS) throw new UserError('The calendar is full. Delete some old posts first.');
    savePosts([...posts, post]);
    res.json(post);
  }));
  router.delete('/api/calendar/:id', wrap((req, res) => {
    savePosts(loadPosts().filter((p) => p.id !== req.params.id));
    res.json({ ok: true });
  }));
}

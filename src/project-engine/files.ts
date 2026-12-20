import { saveFile } from '../carousel-engine/api';
import type { JodoCoProject } from './types';

async function call(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init).catch(() => {
    throw new Error('The app is not responding. Check that it is still running.');
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Something went wrong (${res.status})`);
  return res;
}

const slug = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

/** Downloads projects with their pictures and reels. Returns how many parts could not be found. */
export async function saveProjectFile(projects: JodoCoProject[], everything = false): Promise<number> {
  const res = await call('/api/projects/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projects, allReels: everything }) });
  const data = await res.blob().catch(() => {
    throw new Error('The file could not be finished. Try again.');
  });
  saveFile(data, `${everything ? `jodoco-backup-${new Date().toLocaleDateString('en-CA')}` : slug(projects[0].name)}.jodoco`);
  return Number(res.headers.get('X-Missing') ?? 0);
}

export interface OpenedFile {
  projects: JodoCoProject[];
  reels: number;
  /** Calendar posts that were not here yet. */
  posts: number;
  missing: number;
}
export const openProjectFile = async (file: File): Promise<OpenedFile> =>
  (await call('/api/projects/import', { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: file })).json();

import { Brand, ClipCandidate, Reel, ReelSummary, ScriptIdea } from '../types';

export async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error || `The server returned an error (HTTP ${res.status}).`);
  return body as T;
}
export const json = (method: string, body: unknown = {}): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export interface Setup {
  footage: boolean;
  writer: boolean;
  tracks: string[];
}

export const api = {
  setup: () => call<Setup>('/api/reels/setup'),
  list: () => call<ReelSummary[]>('/api/reels'),
  duplicate: (id: string) => call<Reel>(`/api/reels/${id}/duplicate`, json('POST')),
  remove: (id: string) => call<{ ok: true }>(`/api/reels/${id}`, { method: 'DELETE' }),
  scripts: (topic: string, notes: string, brand: Brand) => call<ScriptIdea[]>('/api/reels/scripts', json('POST', { topic, notes, brand })),
  create: (input: unknown) => call<Reel>('/api/reels', json('POST', input)),
  get: (id: string) => call<Reel>(`/api/reels/${id}`),
  patch: (id: string, patch: unknown) => call<Reel>(`/api/reels/${id}`, json('PATCH', patch)),
  fillFootage: (id: string) => call<Reel>(`/api/reels/${id}/footage`, json('POST')),
  export: (id: string) => call<Reel>(`/api/reels/${id}/export`, json('POST')),
  musicUrl: (music: string) => (music === 'none' ? undefined : `/api/music/${encodeURIComponent(music)}`),
  addMusic: (file: File) => call<{ name: string }>(`/api/music?name=${encodeURIComponent(file.name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file }),
  removeMusic: (name: string) => call<{ ok: true }>(`/api/music/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  search: (q: string) => call<ClipCandidate[]>(`/api/reels/footage?q=${encodeURIComponent(q)}`),
  widen: (id: string, shot: string) => call<Reel>(`/api/reels/${id}/shots/${shot}/widen`, json('POST')),
  useClip: (id: string, shot: string, clipId: string) => call<Reel>(`/api/reels/${id}/shots/${shot}/clip`, json('POST', { clipId })),
  upload: (id: string, shot: string, file: File) =>
    call<Reel>(`/api/reels/${id}/shots/${shot}/clip`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file }),
};

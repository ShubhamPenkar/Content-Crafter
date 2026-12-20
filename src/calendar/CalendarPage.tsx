import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Film, GalleryHorizontal, Loader2, Plus, StickyNote } from 'lucide-react';
import type { JodoCoProject } from '../project-engine/types';
import type { ReelSummary } from '../reel-engine/types';
import { api, call, json } from '../reel-engine/ui/api';
import { iconButton, Notice, PageHeader, primary, secondary } from '../ui/kit';
import { message, PostEditor, STATUSES } from './PostEditor';
import type { PlannedPost, PostDraft } from './types';

interface Props {
  projects: JodoCoProject[];
  /** A post to start with, when "Add to calendar" was used on a reel or carousel. */
  draft: PostDraft | null;
  onDraftUsed: () => void;
  onOpenReel: (id: string) => void;
  onOpenCarousel: (projectId: string) => void;
}

const ICONS = { reel: Film, carousel: GalleryHorizontal, other: StickyNote };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const clock = (time: string) => new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const byTime = (a: PlannedPost, b: PlannedPost) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title);
const isLate = (p: PlannedPost, today: string) => p.status !== 'posted' && p.date < today;
const thisMonth = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1);

/** Every day shown for a month, from Monday to Sunday. */
function monthDays(month: Date): Date[] {
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(y, m, 1 - lead + i));
}

const look = (p: PlannedPost, today: string) =>
  isLate(p, today) ? 'bg-rose-50 border-rose-300' : { idea: 'bg-white border-dashed border-ink/40', ready: 'bg-lilac-soft border-lilac', posted: 'bg-mint-soft border-mint' }[p.status];
const stateOf = (p: PlannedPost, today: string) => (isLate(p, today) ? 'Not posted yet' : STATUSES.find((s) => s.id === p.status)!.label);

const PostChip: React.FC<{ post: PlannedPost; today: string; roomy?: boolean; onOpen: () => void }> = ({ post, today, roomy, onOpen }) => {
  const Icon = post.status === 'posted' ? Check : ICONS[post.kind];
  return (
    <button
      draggable={!roomy}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', post.id); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={onOpen}
      aria-label={`${post.title}, ${stateOf(post, today)}${post.time ? `, ${clock(post.time)}` : ''}`}
      className={`w-full flex items-start gap-1.5 text-left rounded-lg border text-ink cursor-pointer hover:border-ink ${roomy ? 'p-3 text-sm' : 'px-2 py-1.5 text-xs'} ${look(post, today)}`}
    >
      <Icon className={`${roomy ? 'w-4 h-4' : 'w-3.5 h-3.5'} mt-px shrink-0`} />
      <span className="min-w-0">
        <span className={`font-semibold break-words ${roomy ? 'block' : 'line-clamp-2'}`}>{post.title}</span>
        {(roomy || post.time) && <span className="block text-ink/75">{[post.time && clock(post.time), roomy && stateOf(post, today)].filter(Boolean).join(' · ')}</span>}
      </span>
    </button>
  );
};

export const CalendarPage: React.FC<Props> = ({ projects, draft, onDraftUsed, onOpenReel, onOpenCarousel }) => {
  const today = iso(new Date());
  const [posts, setPosts] = useState<PlannedPost[] | null>(null);
  const [reels, setReels] = useState<ReelSummary[]>([]);
  const [month, setMonth] = useState(thisMonth);
  const [editing, setEditing] = useState<{ post: PlannedPost; isNew: boolean } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<PlannedPost[]>('/api/calendar').then(setPosts).catch((e) => setError(message(e)));
    api.list().then((all) => setReels(all.filter((r) => r.duration > 0))).catch(() => undefined);
  }, []);

  const start = (from: PostDraft = {}) =>
    setEditing({ isNew: true, post: { date: today, kind: 'reel', title: '', caption: '', status: 'idea', ...from, id: `post-${crypto.randomUUID()}` } });
  const open = (post: PlannedPost) => setEditing({ post, isNew: false });
  useEffect(() => {
    if (!draft) return;
    start(draft);
    onDraftUsed();
  }, [draft]);

  const store = async (post: PlannedPost) => {
    const saved = await call<PlannedPost>(`/api/calendar/${post.id}`, json('PUT', post));
    setPosts((all) => [...(all ?? []).filter((p) => p.id !== saved.id), saved]);
  };
  const remove = async (id: string) => {
    await call(`/api/calendar/${id}`, { method: 'DELETE' });
    setPosts((all) => (all ?? []).filter((p) => p.id !== id));
  };
  const move = (id: string, date: string) => {
    const post = posts?.find((p) => p.id === id);
    if (!post || post.date === date) return;
    setError(null);
    store({ ...post, date }).catch((e) => setError(message(e)));
  };

  const days = monthDays(month);
  const sorted = [...(posts ?? [])].sort(byTime);
  const onDay = (day: string) => sorted.filter((p) => p.date === day);
  const late = sorted.filter((p) => isLate(p, today));
  const next = sorted.find((p) => p.status !== 'posted' && p.date >= today);
  const busyDays = days.filter((d) => d.getMonth() === month.getMonth()).map(iso).filter((d) => onDay(d).length);
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const link = 'underline cursor-pointer text-left';

  return (
    <div>
      <PageHeader title="Calendar">
        <button className={primary} disabled={!posts} onClick={() => start()}><Plus className="w-4 h-4" /> Plan a post</button>
      </PageHeader>
      {error && <div className="mb-5"><Notice tone="error">{error}</Notice></div>}

      {(next || late.length > 0) && (
        <div className="mb-5 space-y-1 text-sm text-ink">
          {next && (
            <p>
              <span className="font-bold">Next up:</span> <button className={link} onClick={() => open(next)}>{next.title}</button>, {next.date === today ? 'today' : longDay(next.date)}
              {next.time ? ` at ${clock(next.time)}` : ''}
            </p>
          )}
          {late.length > 0 && (
            <p className="text-rose-900">
              <span className="font-bold">Not posted yet:</span> <button className={link} onClick={() => open(late[0])}>{late[0].title}</button>, planned for {longDay(late[0].date)}
              {late.length > 1 ? `, and ${late.length - 1} more` : ''}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <button className={iconButton} onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="w-4 h-4" /></button>
        <button className={iconButton} onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="w-4 h-4" /></button>
        <h2 className="text-lg font-bold text-ink ml-1" aria-live="polite">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
        <button className={`${secondary} ml-auto`} onClick={() => setMonth(thisMonth())}>Today</button>
      </div>

      {!posts && !error && <Loader2 className="w-6 h-6 animate-spin text-ink mx-auto my-16" aria-label="Loading the calendar" />}

      {/* The whole month, where there is room for it. */}
      {posts && (
        <div className="hidden md:block border border-line rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 bg-wash border-b border-line">
            {days.slice(0, 7).map((d) => <div key={d.getDay()} className="px-2 py-2 text-xs font-semibold text-ink/75">{d.toLocaleDateString(undefined, { weekday: 'short' })}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-px bg-line">
            {days.map((d) => {
              const day = iso(d);
              const outside = d.getMonth() !== month.getMonth();
              return (
                <div
                  key={day}
                  className={`group min-h-28 p-1.5 min-w-0 ${over === day ? 'bg-coral-soft' : outside ? 'bg-wash' : 'bg-white'}`}
                  onDragOver={(e) => { e.preventDefault(); if (over !== day) setOver(day); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                  onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), day); }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`grid place-items-center min-w-6 h-6 px-1 rounded-full text-xs font-semibold ${day === today ? 'bg-ink text-white' : outside ? 'text-ink/60' : 'text-ink'}`}>{d.getDate()}</span>
                    <button
                      className="w-6 h-6 grid place-items-center rounded-md text-ink hover:bg-lilac-soft opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                      onClick={() => start({ date: day })}
                      aria-label={`Plan a post for ${longDay(day)}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-1">{onDay(day).map((p) => <PostChip key={p.id} post={p} today={today} onOpen={() => open(p)} />)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* A list of the busy days on phones. */}
      {posts && (
        <div className="md:hidden space-y-5">
          {busyDays.length === 0 && <p className="text-sm text-ink/75 py-8 text-center">Nothing planned this month.</p>}
          {busyDays.map((day) => (
            <section key={day} aria-label={longDay(day)}>
              <h3 className="text-sm font-bold text-ink mb-2">{day === today ? 'Today' : longDay(day)}</h3>
              <div className="space-y-2">{onDay(day).map((p) => <PostChip key={p.id} roomy post={p} today={today} onOpen={() => open(p)} />)}</div>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <PostEditor
          key={editing.post.id}
          {...editing}
          reels={reels}
          projects={projects}
          onClose={() => setEditing(null)}
          onSave={store}
          onDelete={remove}
          onOpenReel={onOpenReel}
          onOpenCarousel={onOpenCarousel}
        />
      )}
    </div>
  );
};

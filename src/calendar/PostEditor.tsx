import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Film, GalleryHorizontal, Loader2, Trash2, X } from 'lucide-react';
import type { JodoCoProject } from '../project-engine/types';
import type { ReelSummary } from '../reel-engine/types';
import { api } from '../reel-engine/ui/api';
import { Choice, Field, iconButton, input, Notice, primary, secondary } from '../ui/kit';
import type { PlannedPost, PostKind, PostStatus } from './types';

const KINDS: { id: PostKind; label: string }[] = [{ id: 'reel', label: 'Reel' }, { id: 'carousel', label: 'Carousel' }, { id: 'other', label: 'Other' }];
export const STATUSES: { id: PostStatus; label: string }[] = [{ id: 'idea', label: 'Idea' }, { id: 'ready', label: 'Ready' }, { id: 'posted', label: 'Posted' }];
/** Instagram's own limit. */
const CAPTION_LIMIT = 2200;

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

interface Props {
  post: PlannedPost;
  isNew: boolean;
  reels: ReelSummary[];
  projects: JodoCoProject[];
  onClose: () => void;
  onSave: (post: PlannedPost) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenReel: (id: string) => void;
  onOpenCarousel: (projectId: string) => void;
}

export const PostEditor: React.FC<Props> = ({ post: initial, isNew, reels, projects, onClose, onSave, onDelete, onOpenReel, onOpenCarousel }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [post, setPost] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Text that came from the chosen reel. Choosing another may replace it, but never words the user typed.
  const filled = useRef(isNew ? { title: initial.title, caption: initial.caption } : { title: '', caption: '' });
  const chosen = useRef(initial.reelId);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const set = (patch: Partial<PlannedPost>) => setPost((p) => ({ ...p, ...patch }));
  const fill = (title: string, caption: string) => {
    const before = filled.current;
    filled.current = { title, caption };
    setPost((p) => ({ ...p, title: !p.title || p.title === before.title ? title : p.title, caption: !p.caption || p.caption === before.caption ? caption : p.caption }));
  };
  const pickReel = (id: string) => {
    chosen.current = id || undefined;
    set({ reelId: id || undefined });
    if (!id) return;
    api
      .get(id)
      .then((r) => chosen.current === id && fill(r.title.slice(0, 200), `${r.postCaption}\n\n${r.hashtags.join(' ')}`.trim()))
      .catch((e) => setError(message(e)));
  };
  const pickProject = (id: string) => {
    set({ projectId: id || undefined });
    const picked = projects.find((p) => p.id === id);
    if (picked) fill((picked.carouselProject.slides[0]?.headline || picked.name).slice(0, 200), '');
  };
  const pickKind = (kind: PostKind) => {
    chosen.current = undefined;
    set({ kind, reelId: undefined, projectId: undefined });
  };

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      onClose();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  const copy = () =>
    navigator.clipboard.writeText(post.caption).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => setError('The caption could not be copied. Select the text and copy it yourself.')
    );

  const reel = reels.find((r) => r.id === post.reelId);
  const project = projects.find((p) => p.id === post.projectId);
  const extra = post.caption.length - CAPTION_LIMIT;

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="post-heading" className="m-auto w-[min(560px,calc(100vw-2rem))] max-h-[90vh] rounded-2xl bg-white text-ink p-0 backdrop:bg-ink/50">
      <form className="p-5 space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => onSave({ ...post, title: post.title.trim() })); }}>
        <div className="flex items-center justify-between">
          <h2 id="post-heading" className="text-lg font-bold">{isNew ? 'Plan a post' : 'Planned post'}</h2>
          <button type="button" className={iconButton} onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}

        <Field title="Type"><Choice name="post-kind" value={post.kind} options={KINDS} onChange={pickKind} /></Field>
        {post.kind === 'reel' && (
          <Field title="Reel">
            <select aria-label="Reel" className={input} value={post.reelId ?? ''} onChange={(e) => pickReel(e.target.value)}>
              <option value="">Not made yet</option>
              {post.reelId && !reel && <option value={post.reelId}>This reel is no longer here</option>}
              {reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </Field>
        )}
        {post.kind === 'carousel' && (
          <Field title="Carousel from project">
            <select aria-label="Carousel from project" className={input} value={post.projectId ?? ''} onChange={(e) => pickProject(e.target.value)}>
              <option value="">Not made yet</option>
              {post.projectId && !project && <option value={post.projectId}>This project is no longer here</option>}
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        )}
        <Field title="Title"><input aria-label="Title" className={input} required maxLength={200} value={post.title} onChange={(e) => set({ title: e.target.value })} placeholder="What is this post about?" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field title="Date"><input aria-label="Date" type="date" className={input} required value={post.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field title="Time (optional)"><input aria-label="Time (optional)" type="time" className={input} value={post.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} /></Field>
        </div>
        <Field title="Status"><Choice name="post-status" value={post.status} options={STATUSES} onChange={(status) => set({ status })} /></Field>
        <Field title="Caption">
          <textarea aria-label="Caption" className={`${input} min-h-32`} maxLength={5000} value={post.caption} onChange={(e) => set({ caption: e.target.value })} />
          <div className="flex items-start justify-between gap-3 mt-1.5">
            <p className={`text-xs ${extra > 0 ? 'text-rose-800 font-semibold' : 'text-ink/75'}`}>
              {extra > 0 ? `${extra} characters over Instagram's limit of ${CAPTION_LIMIT}` : `${post.caption.length} of ${CAPTION_LIMIT} characters`}
            </p>
            <button type="button" className={secondary} disabled={!post.caption.trim()} onClick={copy}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy caption'}
            </button>
          </div>
        </Field>

        {(reel || project) && (
          <div className="flex flex-wrap gap-2">
            {reel && <button type="button" className={secondary} onClick={() => onOpenReel(reel.id)}><Film className="w-4 h-4" /> Open reel</button>}
            {reel?.exportUrl && (
              <a className={secondary} href={reel.exportUrl} download={`${reel.title.replace(/[^\w]+/g, '-').toLowerCase()}.mp4`}>
                <Download className="w-4 h-4" /> {reel.exportStale ? 'Download last export (older version)' : 'Download MP4'}
              </a>
            )}
            {project && <button type="button" className={secondary} onClick={() => onOpenCarousel(project.id)}><GalleryHorizontal className="w-4 h-4" /> Open carousel</button>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-line">
          <button className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} {isNew ? 'Add to calendar' : 'Save'}</button>
          {!isNew && !confirming && <button type="button" className={`${secondary} ml-auto`} disabled={busy} onClick={() => setConfirming(true)}><Trash2 className="w-4 h-4" /> Delete</button>}
          {confirming && (
            <>
              <button type="button" className={`${secondary} ml-auto !bg-rose-700 !text-white !border-rose-700`} disabled={busy} onClick={() => run(() => onDelete(post.id))}>Delete this post</button>
              <button type="button" className={secondary} autoFocus onClick={() => setConfirming(false)}>Keep it</button>
            </>
          )}
        </div>
      </form>
    </dialog>
  );
};

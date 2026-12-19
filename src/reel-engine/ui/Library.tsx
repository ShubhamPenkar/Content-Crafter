import React, { useEffect, useState } from 'react';
import { Thumbnail } from '@remotion/player';
import { AlertTriangle, Copy, Download, Film, Loader2, Plus, Trash2 } from 'lucide-react';
import { ReelComposition, reelFrames } from '../composition/ReelComposition';
import { REEL_FPS, REEL_HEIGHT, REEL_WIDTH, ReelSummary } from '../types';
import { api } from './api';

const action = 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E0D9CC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1A2B48] hover:bg-[#FAF7F2] disabled:opacity-50 cursor-pointer transition-colors';
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

/** Animated covers are drawn live. Footage covers are a still image made by the server. */
const Cover: React.FC<{ reel: ReelSummary }> = ({ reel }) => {
  const [broken, setBroken] = useState(false);
  if (reel.cover) {
    return (
      <Thumbnail
        component={ReelComposition as any}
        inputProps={{ reel: reel.cover, baseUrl: '' }}
        frameToDisplay={6}
        durationInFrames={reelFrames(reel.cover)}
        fps={REEL_FPS}
        compositionWidth={REEL_WIDTH}
        compositionHeight={REEL_HEIGHT}
        style={{ width: '100%', height: '100%' }}
      />
    );
  }
  if (reel.stage === 'ready' && !broken) {
    return <img src={`/api/reels/${reel.id}/cover.jpg?v=${encodeURIComponent(reel.exportUrl ?? '')}`} alt="" loading="lazy" className="w-full h-full object-cover" onError={() => setBroken(true)} />;
  }
  return <div className="w-full h-full grid place-items-center text-white/60"><Film className="w-8 h-8" /></div>;
};

export const Library: React.FC<{ openId?: string; onOpen: (id: string) => void; onNew: () => void; onDeleted: (id: string) => void }> = ({ openId, onOpen, onNew, onDeleted }) => {
  const [reels, setReels] = useState<ReelSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = () => api.list().then(setReels).catch((e) => setError(e.message));
  useEffect(() => void refresh(), []);

  // Keep progress current while something is being made.
  const working = reels?.some((r) => r.stage !== 'ready' && r.stage !== 'error');
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, [working]);

  const act = async (id: string, job: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      await job();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  return (
    <section aria-label="My reels">
      {error && (
        <div role="alert" className="flex gap-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 p-3.5 text-sm mb-4">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {!reels && !error && <Loader2 className="w-6 h-6 animate-spin text-[#1A2B48] mx-auto my-16" aria-label="Loading reels" />}
      {reels?.length === 0 && (
        <div className="text-center py-16">
          <p className="font-bold text-[#1A2B48] mb-4">No reels yet.</p>
          <button className={action} onClick={onNew}><Plus className="w-3.5 h-3.5" /> New reel</button>
        </div>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
        {reels?.map((r) => {
          const making = r.stage !== 'ready' && r.stage !== 'error';
          return (
            <li key={r.id} className={`flex flex-col bg-white border rounded-2xl overflow-hidden ${r.id === openId ? 'border-[#1A2B48] ring-2 ring-[#1A2B48]/20' : 'border-[#EAE6DF]'}`}>
              <button className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A2B48]" onClick={() => onOpen(r.id)} aria-label={`Open ${r.title}`}>
                <span className="relative block aspect-[9/16] bg-[#101014] overflow-hidden pointer-events-none">
                  <Cover reel={r} />
                  {making && <span className="absolute inset-0 bg-black/60 text-white grid place-items-center text-xs font-bold text-center p-3"><span><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />{r.message}</span></span>}
                </span>
                <span className="block px-3 pt-3">
                  <span className="text-sm font-bold text-[#1A2B48] line-clamp-2">{r.title}</span>
                  <span className="block text-xs text-[#1A2B48]/70 mt-1">
                    {r.stage === 'error' ? 'Failed' : `${{ animated: 'Animated', footage: 'Footage', mixed: 'Mixed' }[r.mode]} · ${Math.round(r.duration)}s`}
                  </span>
                  <span className="block text-xs text-[#1A2B48]/70">{when(r.createdAt)}</span>
                </span>
              </button>
              <div className="p-3 mt-auto">
                {confirming === r.id ? (
                  <div role="alertdialog" aria-label={`Delete ${r.title}?`}>
                    <p className="text-xs text-[#1A2B48] mb-2">Delete this reel and its exported videos? This can't be undone.</p>
                    <div className="flex gap-2">
                      <button className={`${action} !bg-rose-700 !text-white !border-rose-700`} disabled={busy === r.id} onClick={() => act(r.id, async () => { await api.remove(r.id); onDeleted(r.id); })}>Delete</button>
                      <button className={action} autoFocus onClick={() => setConfirming(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {r.exportUrl && <a className={action} href={r.exportUrl} download aria-label={`Download ${r.title}`} title={r.exportStale ? 'Download the last export (older version)' : 'Download MP4'}><Download className="w-3.5 h-3.5" /></a>}
                    <button className={action} disabled={making || r.stage === 'error' || busy === r.id} onClick={() => act(r.id, () => api.duplicate(r.id))} aria-label={`Duplicate ${r.title}`} title="Duplicate"><Copy className="w-3.5 h-3.5" /></button>
                    <button className={action} disabled={making || busy === r.id} onClick={() => setConfirming(r.id)} aria-label={`Delete ${r.title}`} title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import { AlertTriangle, Check, Copy, Download, Film, LayoutGrid, Loader2, Plus, RefreshCw, Search, Shapes, Upload, Wand2, X } from 'lucide-react';
import { ReelComposition, reelFrames } from '../composition/ReelComposition';
import { pickScenes, SceneId, SCENES } from '../scenes';
import { Brand, Clip, ClipCandidate, DEFAULT_BRAND, Reel, REEL_FPS, REEL_HEIGHT, REEL_WIDTH, ReelMode, ScriptIdea, Shot, visualOf, VOICES } from '../types';
import { api, Setup } from './api';
import { Library } from './Library';


interface Props {
  topic: string;
  script: string;
  reelId?: string;
  brand?: Brand;
  onReelChange: (id: string | undefined) => void;
  onBrandChange: (brand: Brand) => void;
}

const card = 'bg-white border border-[#EAE6DF] rounded-2xl p-5';
const label = 'block text-xs font-bold text-[#1A2B48] mb-1.5';
const input =
  'w-full rounded-xl border border-[#E0D9CC] bg-white px-3 py-2 text-sm text-[#1A2B48] placeholder:text-[#1A2B48]/40 focus:outline-none focus:ring-2 focus:ring-[#FF8C73]/50 disabled:opacity-60';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A2B48] px-5 py-3 text-sm font-bold text-white hover:bg-[#253D66] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors';
const secondary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E0D9CC] bg-white px-3 py-1.5 text-xs font-bold text-[#1A2B48] hover:bg-[#FAF7F2] disabled:opacity-50 cursor-pointer transition-colors';

const siteName = (s: string) => (s === 'pixabay' ? 'Pixabay' : 'Pexels');
const isWorking = (r: Reel | null) => Boolean(r && r.status.stage !== 'ready' && r.status.stage !== 'error');
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const ReelStudio: React.FC<Props> = ({ topic: initialTopic, script: initialScript, reelId, brand: savedBrand, onReelChange, onBrandChange }) => {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [reel, setReel] = useState<Reel | null>(null);
  const [topic, setTopic] = useState(initialTopic);
  const [script, setScript] = useState(initialScript);
  const [brand, setBrand] = useState<Brand>(savedBrand ?? DEFAULT_BRAND);
  const [look, setLook] = useState({ mode: 'footage' as ReelMode, voice: 'af_bella', speed: 1.1, captionStyle: 'pop', music: 'upbeat' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeShot, setActiveShot] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(!reelId);
  const [showLibrary, setShowLibrary] = useState(false);
  const [notes, setNotes] = useState('');
  const [ideas, setIdeas] = useState<ScriptIdea[] | null>(null);
  const [writing, setWriting] = useState(false);
  const player = useRef<PlayerRef>(null);

  useEffect(() => {
    const check = () => api.setup().then(setSetup).catch((e) => setError(message(e)));
    void check();
    // Picks up a key added to .env as soon as the user comes back to this window.
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);

  useEffect(() => {
    if (!reelId) return;
    let live = true;
    api
      .get(reelId)
      .then((r) => {
        if (!live) return;
        setReel(r);
        setBrand(r.brand);
        setLook({ mode: r.mode ?? 'footage', voice: r.voice, speed: r.speed, captionStyle: r.captionStyle, music: r.music });
      })
      .catch(() => live && setShowForm(true));
    return () => {
      live = false;
    };
  }, [reelId]);

  // Poll while the server is working.
  const working = isWorking(reel);
  useEffect(() => {
    if (!reel || !working || busy) return;
    const timer = setInterval(() => api.get(reel.id).then(setReel).catch((e) => setError(message(e))), 1000);
    return () => clearInterval(timer);
  }, [reel?.id, working, busy]);

  const run = useCallback(async (job: () => Promise<Reel>) => {
    setBusy(true);
    setError(null);
    try {
      const next = await job();
      setReel(next);
      return next;
    } catch (e) {
      setError(message(e));
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const changeBrand = (patch: Partial<Brand>) => {
    const next = { ...brand, ...patch };
    setBrand(next);
    onBrandChange(next);
  };

  const create = async () => {
    const next = await run(() => api.create({ topic, script, headline: ideas?.find((i) => i.script === script)?.headline, brand, ...look }));
    if (next) {
      onReelChange(next.id);
      setShowForm(false);
      setActiveShot(null);
    }
  };

  const write = async () => {
    setWriting(true);
    setError(null);
    try {
      setIdeas(await api.scripts(topic, notes, brand));
    } catch (e) {
      setError(message(e));
    } finally {
      setWriting(false);
    }
  };

  const startNew = () => {
    setTopic('');
    setScript('');
    setNotes('');
    setIdeas(null);
    setError(null);
    setShowForm(true);
    setShowLibrary(false);
  };
  const openReel = (id: string) => {
    if (id !== reel?.id) {
      setReel(null);
      setActiveShot(null);
      onReelChange(id);
    }
    setError(null);
    setShowForm(false);
    setShowLibrary(false);
  };

  const ready = reel && reel.duration > 0 && (reel.status.stage === 'ready' || reel.status.stage === 'rendering' || reel.status.stage === 'error');
  const lookChanged =
    reel && (JSON.stringify(brand) !== JSON.stringify(reel.brand) || look.mode !== (reel.mode ?? 'footage') || look.voice !== reel.voice || look.speed !== reel.speed || look.captionStyle !== reel.captionStyle || look.music !== reel.music);
  const inputProps = useMemo(() => (reel ? { reel: { ...reel, brand, mode: look.mode, captionStyle: look.captionStyle as Reel['captionStyle'] }, baseUrl: '' } : null), [reel, brand, look.mode, look.captionStyle]);
  const animated = look.mode === 'animated';
  const scenes = useMemo(() => (reel ? pickScenes(reel.shots, look.mode) : []), [reel, look.mode]);

  const loadLogo = (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) return setError('Logos can be up to 2 MB.');
    const reader = new FileReader();
    reader.onload = () => changeBrand({ logoUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const bar = (
    <div className="flex items-center justify-between gap-3 mb-5">
      <button className={`${secondary} !text-sm !px-4 !py-2`} onClick={() => setShowLibrary(!showLibrary)}>
        {showLibrary ? <><X className="w-4 h-4" /> Close my reels</> : <><LayoutGrid className="w-4 h-4" /> My reels</>}
      </button>
      <button className={`${secondary} !text-sm !px-4 !py-2`} onClick={startNew}><Plus className="w-4 h-4" /> New reel</button>
    </div>
  );
  if (showLibrary) {
    return (
      <div>
        {bar}
        <Library
          openId={reel?.id}
          onOpen={openReel}
          onNew={startNew}
          onDeleted={(id) => {
            if (id !== reel?.id) return;
            setReel(null);
            setShowForm(true);
            onReelChange(undefined);
          }}
        />
      </div>
    );
  }

  return (
    <div>
    {bar}
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,380px)_1fr] gap-6 items-start">
      {/* Preview */}
      <div className="lg:sticky lg:top-24 space-y-4">
        <div className="relative mx-auto w-full max-w-[380px] aspect-[9/16] rounded-[28px] overflow-hidden bg-[#101014] shadow-xl">
          {ready && inputProps ? (
            <Player
              ref={player}
              component={ReelComposition as any}
              inputProps={inputProps}
              durationInFrames={reelFrames(reel)}
              fps={REEL_FPS}
              compositionWidth={REEL_WIDTH}
              compositionHeight={REEL_HEIGHT}
              style={{ width: '100%', height: '100%' }}
              controls
              acknowledgeRemotionLicense
              numberOfSharedAudioTags={8}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 text-white">
              {working ? (
                <>
                  <Loader2 className="w-8 h-8 animate-spin mb-4" />
                  <p className="font-bold">{reel!.status.message}</p>
                  <Bar value={reel!.status.progress} />
                </>
              ) : (
                <>
                  <Film className="w-8 h-8 mb-4 opacity-60" />
                  <p className="text-sm text-white/70">Your reel will play here.</p>
                </>
              )}
            </div>
          )}
        </div>

        {ready && (
          <div className="max-w-[380px] mx-auto space-y-2">
            {reel.status.stage === 'rendering' ? (
              <div className={card}>
                <p className="text-sm font-bold text-[#1A2B48]">{reel.status.message}</p>
                <Bar value={reel.status.progress} dark />
              </div>
            ) : (
              <button className={`${primary} w-full`} disabled={busy || Boolean(lookChanged)} onClick={() => run(() => api.export(reel.id))}>
                <Film className="w-4 h-4" /> {reel.exportUrl ? 'Export again' : 'Export MP4'}
              </button>
            )}
            {reel.exportUrl && reel.status.stage !== 'rendering' && (
              <a className={`${secondary} w-full py-3`} href={reel.exportUrl} download={`${reel.title.replace(/[^\w]+/g, '-').toLowerCase()}.mp4`}>
                <Download className="w-4 h-4" /> {reel.exportStale ? 'Download last export (older version)' : 'Download MP4'}
              </a>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="space-y-5 min-w-0">
        {(error || reel?.status.error) && (
          <Notice tone="error">{error || reel?.status.error}</Notice>
        )}
        {setup && !setup.footage && !animated && (
          <Notice>
            Stock footage is off. Add a free <code>PIXABAY_API_KEY</code> to the <code>.env</code> file, then reload this page. You can also upload your own clips.
          </Notice>
        )}
        {ready && setup?.footage && reel.shots.some((s) => visualOf(reel, s) === 'footage' && !s.clips.length) && (
          <Notice>
            Some shots have no footage.{' '}
            <button className="underline font-bold cursor-pointer" disabled={busy} onClick={() => run(() => api.fillFootage(reel.id))}>
              {busy ? 'Finding footage…' : 'Find footage for them'}
            </button>
          </Notice>
        )}

        {showForm ? (
          <section className={card}>
            <h2 className="text-lg font-black text-[#1A2B48] mb-4">New reel</h2>
            <StylePicker value={look.mode} onChange={(mode) => setLook({ ...look, mode })} />
            <label className={`${label} mt-4`} htmlFor="reel-topic">Topic</label>
            <input id="reel-topic" className={input} value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} placeholder="Why your cafe's reels get no views" />
            {setup?.writer && <div className="mt-4 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] p-4">
              <label className={label} htmlFor="reel-notes">Details to include <span className="font-medium text-[#1A2B48]/70">(optional)</span></label>
              <textarea id="reel-notes" className={input} rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Offer, prices, location, who it's for. Only facts you give here are used." />
              <button className={`${secondary} mt-3 !text-sm !px-4 !py-2`} disabled={writing || topic.trim().length < 3} onClick={write}>
                {writing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} {writing ? 'Writing three versions' : ideas ? 'Write three more' : 'Write it for me'}
              </button>
              {ideas && (
                <fieldset className="mt-4 space-y-2">
                  <legend className={label}>Pick an opening</legend>
                  {ideas.map((idea) => (
                    <label key={idea.hook} className={`block rounded-xl border-2 p-3 cursor-pointer bg-white text-[#1A2B48] focus-within:ring-2 focus-within:ring-[#1A2B48]/40 ${script === idea.script ? 'border-[#1A2B48]' : 'border-[#E0D9CC]'}`}>
                      <input type="radio" name="script-idea" className="sr-only" checked={script === idea.script} onChange={() => setScript(idea.script)} />
                      <span className="block text-xs text-[#1A2B48]/70">{idea.angle}</span>
                      <span className="block text-sm font-bold">{idea.hook}</span>
                    </label>
                  ))}
                </fieldset>
              )}
            </div>}
            <label className={`${label} mt-4`} htmlFor="reel-script">
              Script {setup?.writer ? <span className="font-medium text-[#1A2B48]/60">(optional, written for you if empty)</span> : null}
            </label>
            <textarea id="reel-script" className={`${input} min-h-36`} value={script} maxLength={3000} onChange={(e) => setScript(e.target.value)} placeholder="Short, spoken sentences. 60 to 90 words is ideal." />
            <div className="flex items-center gap-3 mt-4">
              <button className={primary} disabled={busy || working || topic.trim().length < 3 || (!script.trim() && setup?.writer === false)} onClick={create}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} Create reel
              </button>
              {reel && (
                <button className={secondary} onClick={() => setShowForm(false)}>Cancel</button>
              )}
            </div>
          </section>
        ) : (
          <div className={`${card} flex items-center justify-between gap-4`}>
            <div className="min-w-0">
              <h2 className="text-lg font-black text-[#1A2B48] truncate">{reel?.title}</h2>
              {ready && <p className="text-xs text-[#1A2B48]/60">{reel.duration.toFixed(0)} seconds · {reel.shots.length} shots</p>}
            </div>
            <button className={secondary} disabled={working} onClick={() => { setIdeas(null); setTopic(reel.topic); setScript(reel.shots.map((x) => x.line).join(' ') || script); setShowForm(true); }}><RefreshCw className="w-3.5 h-3.5" /> New version</button>
          </div>
        )}

        <section className={card}>
          <h3 className="text-sm font-black text-[#1A2B48] mb-4">Brand and style</h3>
          {!showForm && <div className="mb-4"><StylePicker value={look.mode} onChange={(mode) => setLook({ ...look, mode })} /></div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field title="Brand name"><input className={input} value={brand.name} maxLength={40} onChange={(e) => changeBrand({ name: e.target.value })} /></Field>
            <Field title="Handle"><input className={input} value={brand.handle} maxLength={40} onChange={(e) => changeBrand({ handle: e.target.value })} /></Field>
            <Field title="Call to action"><input className={input} value={brand.cta} maxLength={40} onChange={(e) => changeBrand({ cta: e.target.value })} /></Field>
            <Field title="Accent colour">
              <input type="color" className="h-10 w-full rounded-xl border border-[#E0D9CC] bg-white p-1 cursor-pointer" value={brand.accent} onChange={(e) => changeBrand({ accent: e.target.value })} />
            </Field>
            <Field title="Font">
              <select className={input} value={brand.font} onChange={(e) => changeBrand({ font: e.target.value as Brand['font'] })}>
                <option>Montserrat</option><option>Anton</option><option>Poppins</option>
              </select>
            </Field>
            <Field title="Captions">
              <select className={input} value={look.captionStyle} onChange={(e) => setLook({ ...look, captionStyle: e.target.value })}>
                <option value="pop">Bold pop</option><option value="box">Highlighted word</option><option value="clean">Clean subtitles</option>
              </select>
            </Field>
            <Field title="Voice">
              <select className={input} value={look.voice} onChange={(e) => setLook({ ...look, voice: e.target.value })}>
                {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </Field>
            <Field title={`Voice speed: ${look.speed.toFixed(2)}×`}>
              <input type="range" min={0.8} max={1.4} step={0.05} className="w-full mt-2 accent-[#1A2B48]" value={look.speed} onChange={(e) => setLook({ ...look, speed: Number(e.target.value) })} />
            </Field>
            <Field title="Music">
              <select className={input} value={look.music} onChange={(e) => setLook({ ...look, music: e.target.value })}>
                <option value="upbeat">Upbeat</option><option value="lofi">Lo-fi</option><option value="none">None (add audio in Instagram)</option>
                {setup?.tracks.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field title="Logo">
              <div className="flex items-center gap-2">
                {brand.logoUrl && <img src={brand.logoUrl} alt="Current logo" className="h-10 max-w-24 object-contain rounded-lg border border-[#EAE6DF] bg-white p-1" />}
                <label className={secondary}>
                  <Upload className="w-3.5 h-3.5" /> Upload
                  <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => loadLogo(e.target.files?.[0])} />
                </label>
                {brand.logoUrl && <button className={secondary} onClick={() => changeBrand({ logoUrl: '' })}>Remove</button>}
              </div>
            </Field>
          </div>
          {ready && lookChanged && (
            <button className={`${primary} mt-5`} disabled={busy || working} onClick={() => run(() => api.patch(reel.id, { brand, ...look }))}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} {busy ? 'Applying' : 'Apply to reel'}
            </button>
          )}
        </section>

        {ready && (
          <section className={card}>
            <h3 className="text-sm font-black text-[#1A2B48] mb-3">Shots</h3>
            <ul className="divide-y divide-[#F0EBE1]">
              {reel.shots.map((shot, i) => (
                <ShotRow
                  key={`${shot.id}-${shot.voiceHash}`}
                  shot={shot}
                  open={activeShot === shot.id}
                  disabled={busy || working}
                  canSearch={Boolean(setup?.footage)}
                  busy={busy}
                  visual={visualOf({ mode: look.mode }, shot)}
                  autoScene={scenes[i]?.id}
                  onChange={(patch) => run(() => api.patch(reel.id, { shots: [{ id: shot.id, line: shot.line, ...patch }] }))}
                  onWiden={() => run(() => api.widen(reel.id, shot.id))}
                  onToggle={() => {
                    setActiveShot(activeShot === shot.id ? null : shot.id);
                    player.current?.seekTo(Math.round(shot.start * REEL_FPS) + 6);
                  }}
                  onSave={(line, headline) => run(() => api.patch(reel.id, { shots: [{ id: shot.id, line, headline }] }))}
                  onPick={(clipId) => run(() => api.useClip(reel.id, shot.id, clipId))}
                  onUpload={(file) => run(() => api.upload(reel.id, shot.id, file))}
                />
              ))}
            </ul>
          </section>
        )}

        {ready && <PostText reel={reel} />}
      </div>
    </div>
    </div>
  );
};

const Bar: React.FC<{ value: number; dark?: boolean }> = ({ value, dark }) => (
  <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${dark ? 'bg-[#EAE6DF]' : 'bg-white/20'}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
    <div className="h-full rounded-full bg-[#FF8C73] transition-[width] duration-500" style={{ width: `${Math.max(3, value * 100)}%` }} />
  </div>
);

const Notice: React.FC<{ tone?: 'error'; children: React.ReactNode }> = ({ tone, children }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-2.5 rounded-xl border p-3.5 text-sm ${tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
    <div className="min-w-0 break-words">{children}</div>
  </div>
);

const Field: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div role="group" aria-label={title}>
    <span className={label}>{title}</span>
    {children}
  </div>
);

const STYLES: { id: ReelMode; title: string; text: string; icon: React.ReactNode }[] = [
  { id: 'footage', title: 'Footage', text: 'Real video clips', icon: <Film className="w-5 h-5" /> },
  { id: 'animated', title: 'Animated', text: 'Moving illustrations in your brand colours', icon: <Shapes className="w-5 h-5" /> },
];
const StylePicker: React.FC<{ value: ReelMode; onChange: (mode: ReelMode) => void }> = ({ value, onChange }) => (
  <fieldset>
    <legend className={label}>Reel style</legend>
    <div className="grid grid-cols-2 gap-3">
      {STYLES.map((s) => (
        <label key={s.id} className={`flex items-start gap-3 rounded-xl border-2 p-3 cursor-pointer text-[#1A2B48] focus-within:ring-2 focus-within:ring-[#1A2B48]/40 ${value === s.id ? 'border-[#1A2B48] bg-[#FFF4F0]' : 'border-[#E0D9CC] bg-white'}`}>
          <input type="radio" name="reel-style" className="sr-only" checked={value === s.id} onChange={() => onChange(s.id)} />
          <span className="shrink-0 mt-0.5">{s.icon}</span>
          <span><span className="block text-sm font-bold">{s.title}</span><span className="block text-xs text-[#1A2B48]/70">{s.text}</span></span>
        </label>
      ))}
    </div>
  </fieldset>
);

const isWide = (c: Clip) => Boolean(c.width && c.height && c.width / c.height > 0.6);

/** Shows the whole clip with the part that ends up in the reel. Drag on it, or use the slider. */
const Framing: React.FC<{ clip: Clip; disabled: boolean; onSave: (x: number) => void }> = ({ clip, disabled, onSave }) => {
  const [x, setX] = useState(clip.focusX ?? 0.5);
  const box = useRef<HTMLDivElement>(null);
  const ratio = clip.width! / clip.height!;
  const kept = 9 / 16 / ratio;
  const drag = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const next = Math.min(1, Math.max(0, ((clientX - r.left) / r.width - kept / 2) / (1 - kept)));
    setX(next);
    return next;
  };
  return (
    <div className="w-72 max-w-full">
      <div
        ref={box}
        className={`relative rounded-lg overflow-hidden bg-[#101014] touch-none select-none ${disabled ? 'opacity-60' : 'cursor-ew-resize'}`}
        style={{ aspectRatio: ratio }}
        onPointerDown={(e) => { if (disabled) return; e.currentTarget.setPointerCapture(e.pointerId); drag(e.clientX); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e.clientX); }}
        onPointerUp={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) onSave(drag(e.clientX)); }}
      >
        <video src={`${clip.url}#t=1`} muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
        <div className="absolute inset-y-0 border-2 border-white rounded-sm pointer-events-none" style={{ width: `${kept * 100}%`, left: `${x * (1 - kept) * 100}%`, boxShadow: '0 0 0 999px rgba(0,0,0,.55)' }} />
      </div>
      <input
        type="range" min={0} max={1} step={0.02} value={x} disabled={disabled} aria-label="What stays in frame, from left to right" className="w-full mt-2 accent-[#1A2B48]"
        onChange={(e) => setX(Number(e.target.value))}
        onPointerUp={(e) => onSave(Number(e.currentTarget.value))}
        onKeyUp={(e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') onSave(Number(e.currentTarget.value)); }}
      />
    </div>
  );
};

const ShotRow: React.FC<{
  shot: Shot;
  open: boolean;
  disabled: boolean;
  canSearch: boolean;
  busy: boolean;
  visual: ReelMode;
  /** The picture chosen automatically. */
  autoScene?: SceneId;
  onChange: (patch: { scene?: SceneId | null; visual?: ReelMode; focus?: number[] }) => void;
  onWiden: () => void;
  onToggle: () => void;
  onSave: (line: string, headline?: string) => void;
  onPick: (clipId: string) => void;
  onUpload: (file: File) => void;
}> = ({ shot, open, disabled, canSearch, busy, visual, autoScene, onChange, onWiden, onToggle, onSave, onPick, onUpload }) => {
  const [line, setLine] = useState(shot.line);
  const [headline, setHeadline] = useState(shot.headline ?? '');
  const [query, setQuery] = useState(shot.searches[0] ?? '');
  const [results, setResults] = useState<ClipCandidate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const hasHeadline = shot.layout === 'hook' || shot.layout === 'cta';
  const changed = line.trim() !== shot.line || (hasHeadline && headline !== (shot.headline ?? ''));
  const credit = shot.clips.filter((c) => c.credit);

  const search = async () => {
    setSearching(true);
    setSearchError(null);
    try {
      setResults(await api.search(query));
    } catch (e) {
      setSearchError(message(e));
    } finally {
      setSearching(false);
    }
  };

  return (
    <li className="py-3">
      <button className="w-full flex items-start gap-3 text-left cursor-pointer" onClick={onToggle} aria-expanded={open}>
        <span className="text-xs font-mono text-[#1A2B48]/50 w-10 shrink-0 pt-0.5">{shot.start.toFixed(1)}s</span>
        <span className="text-sm font-semibold text-[#1A2B48] flex-1">{shot.line}</span>
        {visual === 'footage' && !shot.clips.length && <span className="text-[11px] font-bold text-amber-800 bg-amber-100 rounded-full px-2 py-0.5 shrink-0">No footage</span>}
      </button>
      {open && (
        <div className="mt-3 sm:ml-13 space-y-4">
          <div>
            <label className={label}>Spoken line</label>
            <textarea className={input} rows={2} maxLength={200} value={line} disabled={disabled} onChange={(e) => setLine(e.target.value)} />
          </div>
          {hasHeadline && (
            <div>
              <label className={label}>On-screen headline</label>
              <input className={input} maxLength={80} value={headline} disabled={disabled} onChange={(e) => setHeadline(e.target.value)} />
            </div>
          )}
          {changed && (
            <button className={secondary} disabled={disabled || !line.trim()} onClick={() => onSave(line.trim(), hasHeadline ? headline : undefined)}>
              {disabled ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Save text
            </button>
          )}
          <fieldset disabled={disabled}>
            <legend className={label}>This shot shows</legend>
            <div className="inline-flex rounded-lg border border-[#E0D9CC] overflow-hidden">
              {STYLES.map((s) => (
                <label key={s.id} className={`px-3 py-1.5 text-xs font-bold cursor-pointer focus-within:ring-2 focus-within:ring-inset focus-within:ring-[#FF8C73] ${visual === s.id ? 'bg-[#1A2B48] text-white' : 'bg-white text-[#1A2B48] hover:bg-[#FAF7F2]'}`}>
                  <input type="radio" name={`visual-${shot.id}`} className="sr-only" checked={visual === s.id} onChange={() => onChange({ visual: s.id })} />
                  {s.title}
                </label>
              ))}
            </div>
            {busy && <Loader2 className="inline w-4 h-4 animate-spin ml-3" aria-label="Updating" />}
          </fieldset>
          {visual === 'animated' && shot.layout !== 'cta' && shot.layout !== 'stat' && shot.layout !== 'list' && (
            <div>
              <label className={label} htmlFor={`scene-${shot.id}`}>Picture</label>
              <select id={`scene-${shot.id}`} className={input} disabled={disabled} value={shot.scene ?? ''} onChange={(e) => onChange({ scene: (e.target.value || null) as SceneId | null })}>
                <option value="">Automatic{shot.scene ? '' : ` (${SCENES.find((s) => s.id === autoScene)?.label})`}</option>
                {SCENES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
          )}
          {visual === 'footage' && shot.clips.some((c) => isWide(c)) && (
            <div>
              <span className={label}>Framing</span>
              <div className="flex flex-wrap gap-4">
                {shot.clips.map((c, i) => isWide(c) && (
                  <Framing key={c.id} clip={c} disabled={disabled} onSave={(x) => onChange({ focus: shot.clips.map((k, n) => (n === i ? x : k.focusX ?? 0.5)) })} />
                ))}
              </div>
            </div>
          )}
          {visual === 'footage' && canSearch && shot.clips.some((c) => !(c.width && c.height) && c.source !== 'upload') && (
            <button className={secondary} disabled={disabled} onClick={onWiden}>{busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Adjust framing</button>
          )}
          {visual === 'footage' && <div>
            <label className={label}>Footage</label>
            <div className="flex flex-wrap gap-2">
              {canSearch && (
                <form className="flex gap-2 flex-1 min-w-56" onSubmit={(e) => { e.preventDefault(); void search(); }}>
                  <input className={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="barista pouring milk" />
                  <button className={secondary} disabled={searching || query.trim().length < 2}>
                    {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Search
                  </button>
                </form>
              )}
              <label className={`${secondary} ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
                <Upload className="w-3.5 h-3.5" /> Upload clip
                <input type="file" accept="video/*" className="sr-only" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ''; }} />
              </label>
            </div>
            {searchError && <p className="text-xs text-rose-700 mt-2">{searchError}</p>}
            {results && (
              <div className="mt-3">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-xs text-[#1A2B48]/60">
                    {results.length ? <>Videos from {[...new Set<string>(results.map((r) => r.id.split('-')[0]))].map((s, i) => <React.Fragment key={s}>{i ? ' and ' : ''}<a className="underline" href={`https://${s}.com`} target="_blank" rel="noreferrer">{siteName(s)}</a></React.Fragment>)}</> : 'No clips found. Try simpler words.'}
                  </p>
                  <button aria-label="Close results" className="cursor-pointer p-1" onClick={() => setResults(null)}><X className="w-4 h-4" /></button>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-72 overflow-y-auto">
                  {results.map((r) => (
                    <button key={r.id} disabled={disabled} onClick={() => onPick(r.id)} title={`${r.durationSec}s by ${r.credit}`} className="aspect-[9/16] rounded-lg overflow-hidden border-2 border-transparent hover:border-[#FF8C73] disabled:opacity-50 cursor-pointer">
                      <img src={r.thumbnail} alt={`Clip by ${r.credit}`} loading="lazy" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {credit.length > 0 && (
              <p className="text-[11px] text-[#1A2B48]/60 mt-2">
                Footage by {credit.map((c, i) => <React.Fragment key={c.id}>{i ? ', ' : ''}<a className="underline" href={c.creditUrl} target="_blank" rel="noreferrer">{c.credit} ({siteName(c.source)})</a></React.Fragment>)}
              </p>
            )}
          </div>}
        </div>
      )}
    </li>
  );
};

const PostText: React.FC<{ reel: Reel }> = ({ reel }) => {
  const [copied, setCopied] = useState(false);
  const text = `${reel.postCaption}\n\n${reel.hashtags.join(' ')}`.trim();
  return (
    <section className={card}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-black text-[#1A2B48]">Post caption</h3>
        <button className={secondary} onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="text-sm text-[#1A2B48]/80 whitespace-pre-line">{text}</p>
    </section>
  );
};

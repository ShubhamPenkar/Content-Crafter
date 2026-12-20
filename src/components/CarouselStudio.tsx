import React, { useMemo, useRef, useState } from 'react';
import { downloadZip } from 'client-zip';
import { ArrowLeft, ArrowRight, CalendarPlus, Copy, Download, Loader2, Plus, Search, Trash2, Undo2, Upload, X } from 'lucide-react';
import { carouselApi, PhotoResult, saveFile, toPdf } from '../carousel-engine/api';
import { blankSlide, hasList, hasPicture, layoutOf, LAYOUTS, MAX_SLIDES, newId, photoOf, pickPictures, renumber, slidesFromText } from '../carousel-engine/slides';
import { SlideThumb } from '../carousel-engine/SlideThumb';
import type { CarouselProject, CarouselSlide } from '../carousel-engine/types';
import { paletteFor, SceneBg } from '../reel-engine/composition/palette';
import { SCENES } from '../reel-engine/scenes';
import type { Brand } from '../reel-engine/types';
import { card, Choice, Field, iconButton, input, label, Notice, PageHeader, primary, secondary } from '../ui/kit';

interface Props {
  project: CarouselProject;
  brand: Brand;
  /** Words from the rest of the project, to start a carousel from. */
  script: string;
  onChange: (project: CarouselProject) => void;
  onPlan: () => void;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const BACKGROUNDS: { id: SceneBg; label: string }[] = [
  { id: 'deep', label: 'Dark' },
  { id: 'paper', label: 'Light' },
  { id: 'accent', label: 'Accent' },
  { id: 'alt', label: 'Second colour' },
  { id: 'alt2', label: 'Third colour' },
];

export const CarouselStudio: React.FC<Props> = ({ project, brand, script, onChange, onPlan }) => {
  const [selected, setSelected] = useState(0);
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Earlier versions for Undo. Steady typing in one field counts as a single step.
  const [past, setPast] = useState<CarouselProject[]>([]);
  const lastEdit = useRef({ key: '', time: 0 });

  const slides = project.slides;
  const at = Math.min(selected, slides.length - 1);
  const slide = slides[at];
  const pictures = useMemo(() => pickPictures(slides), [slides]);
  const props = (i: number) => ({ slide: slides[i], index: i, total: slides.length, brand, picture: pictures[i] });

  const store = (next: CarouselSlide[], extra: Partial<CarouselProject> = {}) =>
    onChange({ ...project, ...extra, slides: renumber(next), version: (project.version ?? 1) + 1, updatedAt: new Date().toISOString() });
  const remember = (key = '') => {
    const time = Date.now();
    const typing = key !== '' && key === lastEdit.current.key && time - lastEdit.current.time < 1500;
    lastEdit.current = { key, time };
    if (!typing) setPast((p) => [...p.slice(-49), project]);
  };
  const restructure = (next: CarouselSlide[], select: number, extra?: Partial<CarouselProject>) => {
    remember();
    store(next, extra);
    setSelected(select);
  };
  const edit = (patch: Partial<CarouselSlide>) => {
    remember(`${at} ${Object.keys(patch)}`);
    store(slides.map((s, i) => (i === at ? { ...s, ...patch } : s)));
  };
  const insertAfter = (s: CarouselSlide) => restructure([...slides.slice(0, at + 1), s, ...slides.slice(at + 1)], at + 1);
  const move = (by: number) => {
    const next = [...slides];
    const [taken] = next.splice(at, 1);
    next.splice(at + by, 0, taken);
    restructure(next, at + by);
  };
  const undo = () => {
    const last = past[past.length - 1];
    setPast(past.slice(0, -1));
    lastEdit.current = { key: '', time: 0 };
    onChange(last);
    setSelected(Math.min(at, last.slides.length - 1));
    setError(null);
  };

  const create = (topic: string, text: string) => {
    const next = slidesFromText(topic, text, brand.cta);
    const extra = next.length - MAX_SLIDES;
    restructure(extra > 0 ? [...next.slice(0, MAX_SLIDES - 1), next[next.length - 1]] : next, 0, { title: topic, topic });
    setError(extra > 0 ? `Instagram allows ${MAX_SLIDES} slides, so the last ${extra} of yours were left out. Click Undo to go back and shorten the text.` : null);
    setCreating(false);
  };

  const download = async (kind: 'zip' | 'pdf' | 'one') => {
    setError(null);
    const name = project.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'carousel';
    const wanted = kind === 'one' ? [at] : slides.map((_, i) => i);
    const images: Blob[] = [];
    try {
      for (const i of wanted) {
        setProgress(wanted.length > 1 ? `Making slide ${i + 1} of ${wanted.length}` : `Making slide ${i + 1}`);
        const p = props(i);
        const photo = photoOf(p.slide);
        // Pictures from older projects live in the browser only, so they are stored first.
        const visualUrl = photo && !photo.startsWith('/') ? await carouselApi.upload(await (await fetch(photo)).blob()) : photo;
        images.push(await carouselApi.render({ ...p, slide: { ...p.slide, visualUrl } }));
      }
      const file = (i: number) => `${name}-${String(i + 1).padStart(2, '0')}.png`;
      if (kind === 'one') saveFile(images[0], file(at));
      else if (kind === 'pdf') saveFile(await toPdf(images), `${name}.pdf`);
      else saveFile(await downloadZip(images.map((b, i) => ({ name: file(i), input: b }))).blob(), `${name}.zip`);
    } catch (e) {
      setError(message(e));
    } finally {
      setProgress(null);
    }
  };

  const untitled = slides.findIndex((s) => !s.headline.trim());

  return (
    <div>
      <PageHeader title="Carousel">
        {past.length > 0 && !creating && <button className={secondary} onClick={undo}><Undo2 className="w-4 h-4" /> Undo</button>}
        {!creating && <button className={secondary} onClick={onPlan}><CalendarPlus className="w-4 h-4" /> Add to calendar</button>}
        {!creating && <button className={secondary} onClick={() => setCreating(true)}><Plus className="w-4 h-4" /> New carousel</button>}
      </PageHeader>
      {error && <div className="mb-5"><Notice tone="error">{error}</Notice></div>}

      {creating ? (
        <NewCarousel topic={project.topic} script={script} onCancel={() => setCreating(false)} onCreate={create} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,400px)_minmax(0,1fr)] gap-8 items-start">
          <div className="lg:sticky lg:top-8 w-full max-w-[400px] mx-auto">
            <div className="aspect-[4/5] rounded-xl overflow-hidden bg-ink"><SlideThumb {...props(at)} /></div>
            <div className="flex items-center justify-between mt-3">
              <button className={iconButton} disabled={at === 0} onClick={() => setSelected(at - 1)} aria-label="Previous slide"><ArrowLeft className="w-4 h-4" /></button>
              <span className="text-sm font-semibold text-ink">{at + 1} of {slides.length}</span>
              <button className={iconButton} disabled={at === slides.length - 1} onClick={() => setSelected(at + 1)} aria-label="Next slide"><ArrowRight className="w-4 h-4" /></button>
            </div>
            <div className="mt-5">
              {progress ? (
                <p role="status" className="flex items-center justify-center gap-2 text-sm font-semibold text-ink py-2.5"><Loader2 className="w-4 h-4 animate-spin" /> {progress}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button className={`${primary} col-span-2`} disabled={untitled >= 0} onClick={() => download('zip')}><Download className="w-4 h-4" /> Download all slides</button>
                  <button className={secondary} disabled={untitled >= 0} onClick={() => download('pdf')}>PDF for LinkedIn</button>
                  <button className={secondary} disabled={!slide.headline.trim()} onClick={() => download('one')}>This slide only</button>
                </div>
              )}
              {untitled >= 0 && <p className="text-sm text-rose-800 mt-2">Slide {untitled + 1} needs a headline before you can download.</p>}
            </div>
          </div>

          <div className="min-w-0 space-y-5">
            <ol className="flex gap-3 overflow-x-auto p-1 pb-3" aria-label="Slides">
              {slides.map((s, i) => (
                <li key={s.id} className="shrink-0 w-24">
                  <button
                    onClick={() => setSelected(i)}
                    aria-label={`Slide ${i + 1}: ${s.headline}`}
                    aria-current={i === at || undefined}
                    className={`block w-full aspect-[4/5] rounded-lg overflow-hidden cursor-pointer ${i === at ? 'ring-3 ring-ink' : 'ring-1 ring-line hover:ring-2 hover:ring-lilac'}`}
                  >
                    <span className="block w-full h-full pointer-events-none"><SlideThumb {...props(i)} /></span>
                  </button>
                </li>
              ))}
              <li className="shrink-0 w-24">
                <button
                  className="w-full aspect-[4/5] rounded-lg border-2 border-dashed border-lilac text-ink grid place-items-center cursor-pointer hover:bg-lilac-soft disabled:opacity-40"
                  disabled={slides.length >= MAX_SLIDES}
                  onClick={() => insertAfter(blankSlide())}
                  aria-label="Add a slide after this one"
                  title="Add a slide after this one"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </li>
            </ol>

            <section className={card} key={slide.id} aria-label={`Edit slide ${at + 1}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h2 className="text-lg font-bold text-ink">Slide {at + 1}</h2>
                <div className="flex gap-2">
                  <button className={iconButton} disabled={at === 0} onClick={() => move(-1)} aria-label="Move slide left" title="Move left"><ArrowLeft className="w-4 h-4" /></button>
                  <button className={iconButton} disabled={at === slides.length - 1} onClick={() => move(1)} aria-label="Move slide right" title="Move right"><ArrowRight className="w-4 h-4" /></button>
                  <button className={iconButton} disabled={slides.length >= MAX_SLIDES} onClick={() => insertAfter({ ...slide, id: newId() })} aria-label="Duplicate slide" title="Duplicate"><Copy className="w-4 h-4" /></button>
                  <button className={iconButton} disabled={slides.length === 1} onClick={() => restructure(slides.filter((_, i) => i !== at), Math.max(0, at - 1))} aria-label="Delete slide" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              <SlideEditor slide={slide} autoPicture={pictures[at]} brand={brand} onEdit={edit} onError={setError} />
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

const NewCarousel: React.FC<{ topic: string; script: string; onCancel: () => void; onCreate: (topic: string, text: string) => void }> = ({ topic: projectTopic, script, onCancel, onCreate }) => {
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  return (
    <section className={`${card} max-w-2xl`}>
      <label className={label} htmlFor="carousel-topic">Cover headline</label>
      <input id="carousel-topic" className={input} value={topic} maxLength={120} onChange={(e) => setTopic(e.target.value)} placeholder="Why your cafe's reels get no views" />
      <label className={`${label} mt-4`} htmlFor="carousel-text">What it should say</label>
      <textarea
        id="carousel-text"
        className={`${input} min-h-56`}
        value={text}
        maxLength={6000}
        onChange={(e) => setText(e.target.value)}
        placeholder={'You post the menu\nNobody shares a price list.\n\nFilm these instead\n- The first pour\n- The regular at 8am\n- The last pastry'}
      />
      <p className="text-sm text-ink/75 mt-2">Leave an empty line between slides. The first line of each is its headline, and lines starting with a dash become a list. A cover and an end card are added for you.</p>
      {script.trim() && !text && (
        <button className={`${secondary} mt-3`} onClick={() => { setText(script.trim()); if (!topic) setTopic(projectTopic.slice(0, 120)); }}>Use this project's script</button>
      )}
      <div className="flex gap-2 mt-5">
        <button className={primary} disabled={topic.trim().length < 3 || !text.trim()} onClick={() => onCreate(topic.trim(), text)}>Create carousel</button>
        <button className={secondary} onClick={onCancel}>Cancel</button>
      </div>
      <p className="text-sm text-ink/75 mt-3">This replaces the carousel in this project. You can undo it until you leave this page.</p>
    </section>
  );
};

const NO_PHOTO = { visualUrl: undefined, visualAssetId: undefined, visualAssetType: undefined, photoCredit: undefined, photoCreditUrl: undefined };

const SlideEditor: React.FC<{ slide: CarouselSlide; autoPicture?: string; brand: Brand; onEdit: (patch: Partial<CarouselSlide>) => void; onError: (m: string | null) => void }> = ({ slide, autoPicture, brand, onEdit, onError }) => {
  const layout = layoutOf(slide);
  const photo = photoOf(slide);
  const drawable = hasPicture(slide);
  const palette = paletteFor(brand.accent);
  const [choosingPhoto, setChoosingPhoto] = useState(Boolean(photo));
  const picture = photo || choosingPhoto ? 'photo' : drawable && slide.scene !== 'none' ? 'drawing' : 'none';
  const sides = layout === 'outcome_shift';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className={label} htmlFor="slide-layout">Layout</label>
          <select id="slide-layout" className={input} value={layout} onChange={(e) => onEdit({ template: e.target.value as CarouselSlide['template'] })}>
            {LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
        {!photo && (
          <Field title="Background">
            <div className="flex flex-wrap items-center gap-2.5">
              {BACKGROUNDS.map((b) => (
                <button key={b.id} aria-label={b.label} title={b.label} aria-pressed={slide.bg === b.id} onClick={() => onEdit({ bg: b.id })} className={`w-9 h-9 rounded-full border border-ink/30 cursor-pointer ${slide.bg === b.id ? 'ring-2 ring-offset-2 ring-ink' : ''}`} style={{ background: palette[b.id] }} />
              ))}
              {slide.bg && <button className="text-sm underline text-ink cursor-pointer" onClick={() => onEdit({ bg: undefined })}>Automatic</button>}
            </div>
          </Field>
        )}
      </div>

      {layout === 'example_evidence' && (
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className={label} htmlFor="slide-number">Number</label>
            <input id="slide-number" className={input} maxLength={12} value={slide.visualHighlight?.metricNumber ?? ''} onChange={(e) => onEdit({ visualHighlight: { ...slide.visualHighlight, metricNumber: e.target.value } })} placeholder="40%" />
          </div>
          <div>
            <label className={label} htmlFor="slide-number-label">What it counts</label>
            <input id="slide-number-label" className={input} maxLength={80} value={slide.visualHighlight?.metricLabel ?? ''} onChange={(e) => onEdit({ visualHighlight: { ...slide.visualHighlight, metricLabel: e.target.value } })} />
          </div>
        </div>
      )}
      <div>
        <label className={label} htmlFor="slide-headline">Headline</label>
        <textarea id="slide-headline" className={input} rows={2} maxLength={160} value={slide.headline} onChange={(e) => onEdit({ headline: e.target.value.replace(/\n/g, ' ') })} />
      </div>
      <div>
        <label className={label} htmlFor="slide-text">Text</label>
        <textarea id="slide-text" className={input} rows={3} maxLength={500} value={slide.body ?? ''} onChange={(e) => onEdit({ body: e.target.value })} />
      </div>
      {hasList(slide) && (
        <div>
          <label className={label} htmlFor="slide-list">{sides ? 'The two sides, one per line' : 'List, one item per line'}</label>
          <textarea
            id="slide-list"
            className={input}
            rows={4}
            maxLength={1200}
            value={(slide.supportingBullets ?? []).join('\n')}
            onChange={(e) => onEdit({ supportingBullets: e.target.value.split('\n').slice(0, 8) })}
            placeholder={sides ? 'An ad: Talks about the product\nA creator: Shows it in real life' : 'Pick one creator\nGive them a brief'}
          />
          {layout !== 'example_evidence' && <p className="text-sm text-ink/75 mt-1.5">Put a colon after the first few words to make them bold.</p>}
        </div>
      )}
      {layout === 'cta' && (
        <div>
          <label className={label} htmlFor="slide-cta">Button text</label>
          <input id="slide-cta" className={input} maxLength={40} value={slide.ctaText ?? brand.cta} onChange={(e) => onEdit({ ctaText: e.target.value })} />
        </div>
      )}

      <Field title="Picture">
        <Choice
          name={`picture-${slide.id}`}
          value={picture}
          options={[...(drawable ? [{ id: 'drawing' as const, label: 'Illustration' }] : []), { id: 'photo' as const, label: 'Photo' }, { id: 'none' as const, label: 'None' }]}
          onChange={(v) => {
            setChoosingPhoto(v === 'photo');
            if (v !== 'photo') onEdit({ ...NO_PHOTO, scene: v === 'none' && drawable ? 'none' : undefined });
          }}
        />
      </Field>
      {picture === 'drawing' && (
        <select aria-label="Illustration" className={input} value={slide.scene ?? ''} onChange={(e) => onEdit({ scene: (e.target.value || undefined) as CarouselSlide['scene'] })}>
          <option value="">Automatic{slide.scene ? '' : ` (${SCENES.find((s) => s.id === autoPicture)?.label ?? 'nothing matches these words'})`}</option>
          {SCENES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      )}
      {picture === 'photo' && (
        <PhotoPicker slide={slide} onError={onError} onPick={(url, by) => onEdit({ ...NO_PHOTO, visualUrl: url, visualAssetType: 'image', photoCredit: by?.credit, photoCreditUrl: by?.creditUrl })} />
      )}
    </div>
  );
};

const PhotoPicker: React.FC<{ slide: CarouselSlide; onPick: (url: string, by?: PhotoResult) => void; onError: (m: string | null) => void }> = ({ slide, onPick, onError }) => {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ q: string; photos: PhotoResult[] } | null>(null);
  const [busy, setBusy] = useState(false);
  // Text may be edited while a photo downloads, so always use the newest handler.
  const pick = useRef(onPick);
  pick.current = onPick;

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    onError(null);
    try {
      await job();
    } catch (e) {
      onError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const search = async () => {
    const q = query.trim();
    setFound({ q, photos: await carouselApi.searchPhotos(q) });
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <form className="flex gap-2 flex-1 min-w-56" onSubmit={(e) => { e.preventDefault(); void run(search); }}>
          <input aria-label="Search photos" className={input} value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} placeholder="barista pouring coffee" />
          <button className={secondary} disabled={busy || query.trim().length < 2}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Search</button>
        </form>
        <label className={`${secondary} focus-within:ring-2 focus-within:ring-lilac ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          <Upload className="w-4 h-4" /> Upload
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(async () => pick.current(await carouselApi.upload(file)));
            }}
          />
        </label>
      </div>
      {found && (
        <div className="mt-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-ink/75">{found.photos.length ? <>Photos from <a className="underline" href="https://pixabay.com" target="_blank" rel="noreferrer">Pixabay</a></> : 'No photos found. Try simpler words.'}</p>
            <button className="p-1 cursor-pointer text-ink" aria-label="Close results" onClick={() => setFound(null)}><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2 max-h-80 overflow-y-auto p-1">
            {found.photos.map((p) => (
              <button key={p.id} disabled={busy} aria-label={`Use photo by ${p.credit}`} onClick={() => run(async () => pick.current(await carouselApi.usePhoto(found.q, p.id), p))} className="aspect-[4/5] rounded-lg overflow-hidden cursor-pointer hover:ring-3 ring-coral disabled:opacity-50">
                <img src={p.thumbnail} alt="" loading="lazy" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
      {slide.photoCredit && <p className="text-sm text-ink/75 mt-2">Photo by <a className="underline" href={slide.photoCreditUrl} target="_blank" rel="noreferrer">{slide.photoCredit} (Pixabay)</a></p>}
    </div>
  );
};

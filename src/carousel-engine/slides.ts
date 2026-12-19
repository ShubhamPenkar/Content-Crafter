import { SceneId, SCENES } from '../reel-engine/scenes';
import type { CarouselSlide, CarouselSlideTemplate } from './types';

export const MAX_SLIDES = 20; // Instagram's limit

/** `problem_tension` is an older name for the text layout and draws the same way. */
export const LAYOUTS: { id: CarouselSlideTemplate; label: string }[] = [
  { id: 'hook', label: 'Cover' },
  { id: 'insight', label: 'Text' },
  { id: 'example_evidence', label: 'Big number' },
  { id: 'framework_takeaway', label: 'List' },
  { id: 'outcome_shift', label: 'Side by side' },
  { id: 'cta', label: 'End card' },
];
export const layoutOf = (s: CarouselSlide): CarouselSlideTemplate => (s.template === 'problem_tension' ? 'insight' : s.template);
/** Layouts that leave room for a drawn picture. */
export const hasPicture = (s: CarouselSlide) => ['hook', 'insight'].includes(layoutOf(s));
/** Layouts that show the slide's list. */
export const hasList = (s: CarouselSlide) => ['example_evidence', 'framework_takeaway', 'outcome_shift'].includes(layoutOf(s));
export const photoOf = (s: CarouselSlide) => (s.visualUrl && s.visualAssetType !== 'video' ? s.visualUrl : undefined);

export const newId = () => `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const renumber = (slides: CarouselSlide[]) => slides.map((s, i) => (s.slideNumber === i + 1 ? s : { ...s, slideNumber: i + 1 }));

/** The picture for each slide. Prefers ones this carousel has not used yet. */
export function pickPictures(slides: CarouselSlide[]): (SceneId | undefined)[] {
  const used = new Set<string>(slides.flatMap((s) => (s.scene ? [s.scene] : [])));
  return slides.map((s) => {
    if (!hasPicture(s) || s.scene === 'none' || photoOf(s)) return undefined;
    if (s.scene) return s.scene;
    const words = `${s.headline} ${s.body ?? ''}`.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const pick = SCENES.find((x) => !used.has(x.id) && words.some((w) => x.match.test(w)));
    if (pick) used.add(pick.id);
    return pick?.id;
  });
}

const BULLET = /^(?:[-•*–]|\d{1,2}[.)])\s+/;
/** Splits after . ! or ? when a space follows, so "3.5" and "jodoco.com" stay whole. */
const sentences = (t: string) => t.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
// A figure worth showing large: money, a percentage or a multiple.
const FIGURE = /[$€£₹]\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|m|bn|cr|lakh)\b)?|\d[\d,]*(?:\.\d+)?(?:\s?%|\s?(?:x|k|m)\b)/i;

function toSlide(headline: string, body: string, bullets: string[]): CarouselSlide {
  const slide: CarouselSlide = { id: newId(), slideNumber: 0, template: 'insight', headline: headline.replace(/[.:]$/, ''), body: body || undefined };
  if (bullets.length) return { ...slide, template: 'framework_takeaway', supportingBullets: bullets };
  const figure = headline.match(FIGURE)?.[0].trim();
  return figure ? { ...slide, template: 'example_evidence', visualHighlight: { metricNumber: figure } } : slide;
}

/** Splits pasted text into slides. Blank lines mark slides; without them, every sentence or two becomes one. The wording is never changed. */
export function slidesFromText(topic: string, text: string, cta: string): CarouselSlide[] {
  const blocks = text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length);
  let middle: CarouselSlide[];
  if (blocks.length > 1 || blocks[0]?.some((l) => BULLET.test(l))) {
    middle = blocks.map((lines) => {
      const bullets = lines.filter((l) => BULLET.test(l)).map((l) => l.replace(BULLET, ''));
      const plain = lines.filter((l) => !BULLET.test(l));
      if (plain.length > 1) return toSlide(plain[0], plain.slice(1).join('\n'), bullets);
      const [first = topic, ...rest] = sentences(plain[0] ?? '');
      return toSlide(first, rest.join(' '), bullets);
    });
  } else {
    const all = sentences((blocks[0] ?? []).join(' '));
    // Short sentences read better in pairs, and everything has to fit between the cover and the end card.
    const per = Math.max(all.length > 6 ? 2 : 1, Math.ceil(all.length / (MAX_SLIDES - 2)));
    middle = [];
    for (let i = 0; i < all.length; i += per) middle.push(toSlide(all[i], all.slice(i + 1, i + per).join(' '), []));
  }
  return renumber([
    { id: newId(), slideNumber: 1, template: 'hook', headline: topic },
    ...middle,
    { id: newId(), slideNumber: 0, template: 'cta', headline: 'Want to know more?', ctaText: cta },
  ]);
}

export const blankSlide = (): CarouselSlide => ({ id: newId(), slideNumber: 0, template: 'insight', headline: 'New slide' });

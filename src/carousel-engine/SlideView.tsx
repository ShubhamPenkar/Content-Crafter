import React, { useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, getRemotionEnvironment, Img } from 'remotion';
import { Backdrop } from '../reel-engine/composition/Animated';
import { Art } from '../reel-engine/composition/Art';
import { backgrounds, paletteFor, SceneBg } from '../reel-engine/composition/palette';
import { fontFor, inkOn } from '../reel-engine/composition/theme';
import type { SceneId } from '../reel-engine/scenes';
import type { Brand } from '../reel-engine/types';
import { layoutOf, photoOf } from './slides';
import type { CarouselSlide } from './types';

export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;
const PAD = 84;
const TEXT_WIDTH = SLIDE_WIDTH - 2 * PAD;
/** Height of the line that runs through every slide. */
const THREAD = 1238;
const AREA = THREAD - 60 - PAD;

export interface SlideViewProps {
  slide: CarouselSlide;
  index: number;
  total: number;
  brand: Brand;
  picture?: SceneId;
  /** Set when rendering on the server, where addresses need a host. */
  baseUrl?: string;
}

/** Shrinks its text (through --k) until it fits, so long copy is never cut off. */
const Fit: React.FC<{ max: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ max, style, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [handle] = useState(() => delayRender('Fitting text'));
  useLayoutEffect(() => {
    const el = ref.current!;
    let fontsReady = false;
    let live = true;
    const fit = () => {
      // The page can still be without a size here; the observer calls again once it has one.
      if (!live || el.clientWidth < TEXT_WIDTH - 1) return;
      for (let k = 1; k > 0.35; k -= 0.025) {
        el.style.setProperty('--k', String(k));
        if (el.scrollHeight <= max + 1 && el.scrollWidth <= el.clientWidth + 1) break;
      }
      if (fontsReady) continueRender(handle);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    fit();
    void document.fonts.ready.then(() => {
      fontsReady = true;
      fit();
    });
    return () => {
      live = false;
      observer.disconnect();
    };
  });
  return <div ref={ref} style={style}>{children}</div>;
};
const px = (n: number) => `calc(${n}px * var(--k, 1))`;

/** "A creator: Shows it in real life" becomes a bold start and the rest. */
function lead(text: string): [string, string] {
  const m = text.match(/^([^:—]{2,40})(?::|\s—)\s+(.+)$/);
  return m ? [m[1], m[2]] : ['', text];
}

export const SlideView: React.FC<SlideViewProps> = ({ slide, index, total, brand, picture, baseUrl = '' }) => {
  const c = paletteFor(brand.accent);
  const f = fontFor(brand.font);
  const bg: SceneBg = slide.bg ?? backgrounds(total)[index];
  const layout = layoutOf(slide);
  const photo = photoOf(slide);
  const resolve = (u: string) => (u.startsWith('/') ? baseUrl + u : u);
  const ink = photo || bg === 'deep' ? '#FFFFFF' : bg === 'accent' ? inkOn(brand.accent) : c.ink;
  // A colour that stands out on this background, and the text that goes on it.
  const pop = photo || bg === 'deep' || bg === 'paper' ? c.accent : bg === 'accent' ? c.sun : '#FFFFFF';
  const onPop = pop === c.accent ? inkOn(brand.accent) : c.ink;
  const bullets = (slide.supportingBullets ?? []).filter((b) => b.trim());
  const number = slide.visualHighlight?.metricNumber?.trim();
  const numberLabel = slide.visualHighlight?.metricLabel?.trim();

  const title = (size: number): React.CSSProperties => ({
    fontFamily: f.family, fontWeight: f.weight, letterSpacing: f.tracking, fontSize: px(size * f.scale), lineHeight: 1.08, textWrap: 'balance', overflowWrap: 'break-word',
  });
  const text: React.CSSProperties = { fontFamily: f.family, fontWeight: 700, fontSize: px(44), lineHeight: 1.36, letterSpacing: '-0.01em', overflowWrap: 'break-word', whiteSpace: 'pre-line', textWrap: 'balance' };
  const column: React.CSSProperties = { position: 'absolute', left: PAD, right: PAD, top: PAD, height: AREA, display: 'flex', flexDirection: 'column' };
  const body = slide.body?.trim() ? <div style={{ ...text, marginTop: px(34) }}>{slide.body.trim()}</div> : null;
  const plainList = (items: string[]) => items.map((b, i) => <div key={i} style={{ ...text, marginTop: px(22) }}>{b}</div>);

  // Tilted text reaches a little past its box, so the margin keeps it from counting as too wide.
  const coverTitle = (
    <div style={{ ...title(104), marginRight: 30, lineHeight: 1.34, transform: 'rotate(-1.5deg)', transformOrigin: 'left' }}>
      <span style={{ background: '#fff', color: '#0B0B0F', padding: '0.05em 0.22em', borderRadius: 18, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{slide.headline}</span>
    </div>
  );

  const content = () => {
    if (layout === 'cta') {
      const button = slide.ctaText ?? brand.cta;
      return (
        <Fit max={AREA} style={{ ...column, justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          {brand.logoUrl ? (
            <div style={{ background: '#fff', borderRadius: 44, padding: '36px 52px' }}>
              <Img src={resolve(brand.logoUrl)} style={{ display: 'block', maxWidth: 500, height: 190, objectFit: 'contain' }} />
            </div>
          ) : (
            <div style={title(110)}>{brand.name}</div>
          )}
          <div style={{ ...title(84), marginTop: px(72) }}>{slide.headline}</div>
          {body}
          {button && <div style={{ ...title(58), marginTop: px(64), background: brand.accent, color: inkOn(brand.accent), borderRadius: 999, padding: `${px(28)} ${px(60)}` }}>{button}</div>}
        </Fit>
      );
    }
    if (photo) {
      return (
        <Fit max={AREA} style={{ ...column, top: undefined, height: 'auto', bottom: SLIDE_HEIGHT - THREAD + 64 }}>
          {layout === 'hook' ? coverTitle : (
            <>
              {layout === 'example_evidence' && number ? <div style={{ ...title(230), color: pop, lineHeight: 1 }}>{number}</div> : null}
              {layout === 'example_evidence' && numberLabel ? <div style={text}>{numberLabel}</div> : null}
              <div style={title(86)}>{slide.headline}</div>
            </>
          )}
          {body}
          {layout === 'hook' || layout === 'insight' ? null : plainList(bullets)}
        </Fit>
      );
    }
    if (layout === 'example_evidence') {
      return (
        <Fit max={AREA} style={{ ...column, justifyContent: 'center' }}>
          {number && <div style={{ ...title(Math.min(400, 1500 / Math.max(number.length, 3))), lineHeight: 0.95, color: pop }}>{number}</div>}
          {numberLabel && <div style={{ ...text, marginTop: px(20) }}>{numberLabel}</div>}
          <div style={{ ...title(82), marginTop: number ? px(52) : 0 }}>{slide.headline}</div>
          {body}
          {plainList(bullets)}
        </Fit>
      );
    }
    if (layout === 'framework_takeaway') {
      return (
        <Fit max={AREA} style={{ ...column, justifyContent: 'center' }}>
          <div style={title(96)}>{slide.headline}</div>
          {body}
          <div style={{ marginTop: px(60), display: 'grid', gap: px(38) }}>
            {bullets.map((b, i) => {
              const [head, rest] = lead(b);
              return (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: `${px(96)} minmax(0, 1fr)`, gap: px(32), alignItems: 'center' }}>
                  <div style={{ ...title(48), width: px(96), height: px(96), borderRadius: '50%', display: 'grid', placeItems: 'center', background: pop, color: onPop, letterSpacing: 0 }}>{i + 1}</div>
                  <div style={{ ...text, fontSize: px(48), lineHeight: 1.25 }}>
                    {head && <div style={{ ...title(54), marginBottom: px(6) }}>{head}</div>}
                    {rest}
                  </div>
                </div>
              );
            })}
          </div>
        </Fit>
      );
    }
    if (layout === 'outcome_shift') {
      return (
        <Fit max={AREA} style={{ ...column, justifyContent: 'center' }}>
          <div style={title(96)}>{slide.headline}</div>
          {body}
          <div style={{ marginTop: px(60), display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 28 }}>
            {bullets.slice(0, 2).map((b, i) => {
              const [head, rest] = lead(b);
              // The second side is the one being argued for.
              const strong = i === 1;
              const fill = strong ? (bg === 'accent' ? c.deep : brand.accent) : '#fff';
              return (
                <div key={i} style={{ background: fill, color: strong ? (bg === 'accent' ? '#fff' : inkOn(brand.accent)) : c.ink, borderRadius: 40, padding: px(44), minHeight: px(440) }}>
                  {head && <div style={{ ...title(60), marginBottom: px(26) }}>{head}</div>}
                  <div style={text}>{rest}</div>
                </div>
              );
            })}
          </div>
          {plainList(bullets.slice(2))}
        </Fit>
      );
    }
    const words = (
      <>
        {layout === 'hook' ? coverTitle : <div style={title(picture ? 92 : 120)}>{slide.headline}</div>}
        {body}
      </>
    );
    if (!picture) return <Fit max={AREA} style={{ ...column, justifyContent: 'center' }}>{words}</Fit>;
    return (
      <div style={column}>
        <Fit max={AREA * 0.54} style={{ flexShrink: 0 }}>{words}</Fit>
        <div style={{ flex: 1, minHeight: 0, paddingTop: 44 }}>
          <svg viewBox="-450 -450 900 900" width="100%" height="100%" style={{ overflow: 'visible' }}>
            <Art id={picture} f={66} fps={30} hit={18} c={c} bg={c[bg]} word={slide.headline.split(' ')[0]} font={f} />
          </svg>
        </div>
      </div>
    );
  };

  const middle = SLIDE_WIDTH / 2;
  return (
    <AbsoluteFill style={{ background: c[bg], color: ink, overflow: 'hidden' }}>
      {photo ? (
        <AbsoluteFill>
          {/* A missing photo must stop an export, but not the preview. */}
          <Img src={resolve(photo)} onError={getRemotionEnvironment().isRendering ? undefined : () => {}} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <AbsoluteFill style={{ background: layout === 'cta' ? 'rgba(0,0,0,.6)' : 'linear-gradient(180deg, rgba(0,0,0,.12) 0%, rgba(0,0,0,.2) 35%, rgba(0,0,0,.84) 100%)' }} />
        </AbsoluteFill>
      ) : (
        <div style={{ position: 'absolute', left: 0, top: 0, width: SLIDE_WIDTH, height: 1920 }}><Backdrop kind={(index + 1) % 4} color={c[bg]} mark={bg === 'deep' ? '#FFFFFF' : c.ink} /></div>
      )}
      {content()}
      {/* Starts at the cover's dot, crosses every edge, and ends on the last slide. */}
      <svg viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`} style={{ position: 'absolute', inset: 0 }}>
        <line x1={index === 0 ? middle : 0} x2={index === total - 1 ? middle : SLIDE_WIDTH} y1={THREAD} y2={THREAD} stroke={ink} strokeWidth={6} />
        <circle cx={middle} cy={THREAD} r={34} fill={pop} stroke={ink} strokeWidth={6} />
        <text x={middle} y={THREAD + 11} textAnchor="middle" fontFamily={f.family} fontWeight={f.weight} fontSize={32} fill={onPop}>{index + 1}</text>
      </svg>
      {brand.handle && <div style={{ position: 'absolute', left: PAD, top: THREAD + 28, fontFamily: f.family, fontWeight: 700, fontSize: 32 }}>{brand.handle}</div>}
      {index === 0 && total > 1 && <div style={{ position: 'absolute', right: PAD, top: THREAD + 28, fontFamily: f.family, fontWeight: 700, fontSize: 32 }}>Swipe</div>}
    </AbsoluteFill>
  );
};

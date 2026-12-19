import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Brand, Shot } from '../types';
import { fontFor, inkOn, SAFE } from './theme';

const usePop = (delay = 0, damping = 13) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness: 210, mass: 0.6 } });
};

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + ' ' + word).length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const HookLine: React.FC<{ text: string; i: number; size: number; brand: Brand }> = ({ text, i, size, brand }) => {
  // Fully visible on frame 0 because that frame is the cover image in the feed.
  const p = usePop(i * 2 - 6);
  const f = fontFor(brand.font);
  const tinted = i % 2 === 1;
  return (
    <div
      style={{
        transform: `rotate(-1.5deg) scale(${0.9 + 0.1 * p})`,
        background: tinted ? brand.accent : '#fff',
        color: tinted ? inkOn(brand.accent) : '#0B0B0F',
        fontFamily: f.family,
        fontWeight: f.weight,
        fontSize: size,
        letterSpacing: f.tracking,
        lineHeight: 1.1,
        padding: `${size * 0.1}px ${size * 0.26}px`,
        borderRadius: 18,
        marginTop: i ? -6 : 0,
        boxShadow: '0 14px 40px rgba(0,0,0,.35)',
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
};

/** Shared with the animated scenes, which draw underneath the headline. */
export function hookLayout(text: string, font: Brand['font'], animated = false) {
  // Widen the lines until everything fits in four; never drop words.
  let width = 14;
  while (wrap(text, width).length > 4) width++;
  const lines = wrap(text, width);
  const longest = Math.max(...lines.map((l) => l.length), 8);
  const size = Math.min(112, 1380 / longest) * (font === 'Anton' ? 1.15 : 1);
  // Animated covers need the headline higher, to leave room for the picture.
  const top = SAFE.top + (animated ? 10 : 130);
  return { lines, size, top, bottom: text ? top + lines.length * size * 1.3 : 265 };
}

export const Hook: React.FC<{ shot: Shot; brand: Brand; animated?: boolean }> = ({ shot, brand, animated }) => {
  const { lines, size, top } = hookLayout(shot.headline || '', brand.font, animated);
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: top }}>
      {lines.map((l, i) => (
        <HookLine key={i} text={l} i={i} size={size} brand={brand} />
      ))}
    </AbsoluteFill>
  );
};

export const Stat: React.FC<{ shot: Shot; brand: Brand }> = ({ shot, brand }) => {
  const frame = useCurrentFrame();
  const p = usePop(2);
  const f = fontFor(brand.font);
  const value = shot.stat?.value ?? '';
  const m = value.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  const target = m ? parseFloat(m[2].replace(/,/g, '')) : NaN;
  const decimals = m?.[2].split('.')[1]?.length ?? 0;
  const k = interpolate(frame, [2, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - (1 - x) ** 3 });
  const n = target * k;
  const text = m ? `${m[1]}${m[2].includes(',') ? Math.round(n).toLocaleString('en-US') : n.toFixed(decimals)}${m[3]}` : value;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 420, background: 'rgba(0,0,0,.32)' }}>
      <div
        style={{
          fontFamily: f.family, fontWeight: f.weight, letterSpacing: f.tracking, lineHeight: 1,
          fontSize: Math.min(380, 1500 / Math.max(value.length, 3)), color: brand.accent,
          transform: `scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 1.5), filter: 'drop-shadow(0 12px 30px rgba(0,0,0,.5))',
        }}
      >
        {text}
      </div>
      {shot.stat?.label ? (
        <div style={{ fontFamily: f.family, fontWeight: 700, fontSize: 54, color: '#fff', marginTop: 18, textAlign: 'center', maxWidth: 820, opacity: p, textShadow: '0 4px 18px rgba(0,0,0,.6)' }}>
          {shot.stat.label}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const ListItem: React.FC<{ text: string; i: number; at: number; brand: Brand }> = ({ text, i, at, brand }) => {
  const p = usePop(at);
  const f = fontFor(brand.font);
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 28, background: 'rgba(12,12,16,.78)', borderRadius: 30, padding: '26px 36px', width: 820,
        transform: `translateX(${(1 - p) * -120}px)`, opacity: Math.min(1, p * 1.4),
      }}
    >
      <div style={{ width: 70, height: 70, borderRadius: 22, background: brand.accent, color: inkOn(brand.accent), display: 'grid', placeItems: 'center', fontFamily: f.family, fontWeight: f.weight, fontSize: 42, flexShrink: 0 }}>
        {i + 1}
      </div>
      <div style={{ fontFamily: f.family, fontWeight: 700, fontSize: 52, color: '#fff', lineHeight: 1.15 }}>{text}</div>
    </div>
  );
};

export const List: React.FC<{ shot: Shot; brand: Brand }> = ({ shot, brand }) => {
  const { fps } = useVideoConfig();
  const items = shot.items ?? [];
  const span = (shot.duration * 0.7 * fps) / Math.max(items.length, 1);
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: SAFE.top + 130, gap: 22 }}>
      {items.map((t, i) => (
        <ListItem key={i} text={t} i={i} at={Math.round(i * span)} brand={brand} />
      ))}
    </AbsoluteFill>
  );
};

export const Cta: React.FC<{ shot: Shot; brand: Brand; resolve: (u: string) => string }> = ({ shot, brand, resolve }) => {
  const frame = useCurrentFrame();
  const logo = usePop(0);
  const button = usePop(7);
  const f = fontFor(brand.font);
  const text = shot.headline || brand.cta;
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: SAFE.top + 170, background: `rgba(0,0,0,${interpolate(frame, [0, 10], [0, 0.48], { extrapolateRight: 'clamp' })})` }}>
      {brand.logoUrl ? (
        <div style={{ background: '#fff', borderRadius: 48, padding: '40px 56px', transform: `scale(${logo})`, boxShadow: '0 24px 70px rgba(0,0,0,.4)' }}>
          <Img src={resolve(brand.logoUrl)} style={{ display: 'block', maxWidth: 520, height: 210, objectFit: 'contain' }} />
        </div>
      ) : (
        <div style={{ fontFamily: f.family, fontWeight: f.weight, fontSize: 130, color: '#fff', transform: `scale(${logo})`, letterSpacing: f.tracking }}>{brand.name}</div>
      )}
      <div
        style={{
          marginTop: 52, background: brand.accent, color: inkOn(brand.accent), fontFamily: f.family, fontWeight: f.weight,
          fontSize: Math.min(76, 1250 / Math.max(text.length, 10)), letterSpacing: f.tracking, padding: '30px 60px', borderRadius: 999,
          transform: `scale(${button * (1 + 0.025 * Math.sin(frame / 5))})`, boxShadow: '0 16px 50px rgba(0,0,0,.4)', whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
      {brand.handle ? <div style={{ marginTop: 34, fontFamily: f.family, fontWeight: 700, fontSize: 46, color: '#fff', opacity: button }}>{brand.handle}</div> : null}
    </AbsoluteFill>
  );
};

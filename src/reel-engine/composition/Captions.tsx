import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionStyle, FontChoice, Word } from '../types';
import { fontFor, inkOn, SAFE } from './theme';

const DANGLERS = new Set('a an the of to in on at by for from with and or but so if as is are my your our his her their'.split(' '));

/** Groups words into phrases of up to 3 words, breaking at punctuation and never ending on a word like "the". */
export function toPhrases(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    // Filler words never stand alone on screen.
    if (next && !/[.,!?;:—–]$/.test(w.text) && cur.every((x) => DANGLERS.has(x.text.toLowerCase()))) return;
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0);
    if (!next || /[.,!?;:—–]$/.test(w.text) || cur.length >= 3 || chars + next.text.length > 17) {
      const carry: Word[] = [];
      while (next && cur.length > 1 && DANGLERS.has(cur[cur.length - 1].text.toLowerCase())) carry.unshift(cur.pop()!);
      out.push(cur);
      cur = carry;
    }
  });
  return out;
}

const bare = (t: string) => t.toLowerCase().replace(/[^a-z0-9%$]/g, '');
const shown = (t: string) => t.replace(/[.,;:—–]+$/, '');

export const Captions: React.FC<{
  words: Word[];
  emphasis: string[];
  accent: string;
  font: FontChoice;
  look: CaptionStyle;
  low?: boolean;
  /** Text colour for plain subtitles on a flat background. Over footage they are white with a shadow. */
  ink?: string;
}> = ({ words, emphasis, accent, font, look, low, ink }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const phrases = toPhrases(words);
  const index = phrases.findIndex((p, i) => now >= p[0].start - 0.04 && now < (phrases[i + 1]?.[0].start ?? Infinity) - 0.04);
  if (index < 0) return null;
  const phrase = phrases[index];
  const f = fontFor(font);

  const longest = Math.max(...phrase.map((w) => shown(w.text).length));
  const clean = look === 'clean';
  const size = Math.min(clean ? 64 : 104, (clean ? 1000 : 1180) / Math.max(longest, 7)) * f.scale;
  const enter = spring({ frame: frame - Math.round((phrase[0].start - 0.04) * fps), fps, config: { damping: 14, stiffness: 260, mass: 0.5 } });

  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: low ? SAFE.bottom : SAFE.bottom + 150 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          columnGap: size * 0.32,
          rowGap: size * 0.04,
          maxWidth: 1080 - SAFE.side * 2,
          fontFamily: f.family,
          fontWeight: f.weight,
          fontSize: size,
          lineHeight: 1.08,
          letterSpacing: f.tracking,
          textTransform: clean ? 'none' : 'uppercase',
          transform: clean ? undefined : `scale(${0.82 + 0.18 * enter})`,
        }}
      >
        {phrase.map((w, i) => {
          const active = now >= w.start && (now < w.end || i === phrase.length - 1);
          const key = emphasis.includes(bare(w.text));
          const said = now >= w.start - 0.04;
          const base: React.CSSProperties = { display: 'inline-block', color: '#fff', whiteSpace: 'pre' };
          if (look === 'box') {
            Object.assign(base, {
              padding: `0 ${size * 0.16}px`,
              margin: `0 ${-size * 0.08}px`,
              borderRadius: size * 0.18,
              backgroundColor: active ? accent : 'transparent',
              color: active ? inkOn(accent) : ink ?? '#fff',
              textShadow: active || ink ? 'none' : '0 4px 18px rgba(0,0,0,.65), 0 0 3px rgba(0,0,0,.8)',
            });
          } else if (look === 'pop') {
            Object.assign(base, {
              color: key || active ? accent : '#fff',
              transform: `scale(${active ? 1.06 : 1})`,
              // paint-order draws the stroke behind the fill, so letters keep their weight.
              WebkitTextStroke: `${size * 0.13}px #0B0B0F`,
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.45))',
            });
          } else {
            Object.assign(base, { opacity: said ? 1 : 0.45, color: ink ?? (key && said ? accent : '#fff'), textShadow: ink ? undefined : '0 2px 14px rgba(0,0,0,.75)' });
          }
          return (
            <span key={i} style={base}>
              {shown(w.text)}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

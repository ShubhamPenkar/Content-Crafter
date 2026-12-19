import React from 'react';
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { pickScenes, ScenePick } from '../scenes';
import { Brand, REEL_HEIGHT, REEL_WIDTH, Shot } from '../types';
import { Art } from './Art';
import { hookLayout } from './Overlays';
import { backgrounds, Palette, SceneBg } from './palette';
import { fontFor } from './theme';

const IN = 11;
const ease = (p: number) => 1 - (1 - p) ** 3;

/** Wipes a layer in. The kind changes from shot to shot. */
function wipe(kind: number, p: number): React.CSSProperties {
  if (p >= 1) return {};
  if (kind === 0) return { transform: `translateX(${(1 - p) * 100}%)` };
  if (kind === 1) return { clipPath: `circle(${p * 78}% at 50% 42%)` };
  if (kind === 2) return { transform: `translateY(${(1 - p) * 100}%)` };
  return { clipPath: `polygon(0 0, ${p * 140}% 0, ${p * 140 - 40}% 100%, 0 100%)` };
}

const Backdrop: React.FC<{ kind: number; color: string; mark: string }> = ({ kind, color, mark }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: color }}>
      <svg viewBox={`0 0 ${REEL_WIDTH} ${REEL_HEIGHT}`} width="100%" height="100%">
        <g opacity={0.09} fill={mark}>
          {kind === 0 && (
            <g transform={`translate(540 740) rotate(${f * 0.35})`}>
              {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0 L-190 -1500 H190 Z" transform={`rotate(${i * 30})`} />)}
            </g>
          )}
          {kind === 1 &&
            Array.from({ length: 96 }, (_, i) => {
              const row = Math.floor(i / 8);
              return <circle key={i} cx={(i % 8) * 160 + (row % 2) * 80 - ((f * 0.8) % 160)} cy={row * 170 + 40} r={17 + 6 * Math.sin(f / 14 + i)} />;
            })}
          {kind === 2 && (
            <>
              <circle cx={150 + Math.sin(f / 40) * 60} cy={360} r={330} />
              <circle cx={980} cy={1500 + Math.cos(f / 36) * 60} r={430} />
            </>
          )}
          {kind === 3 && Array.from({ length: 16 }, (_, i) => <rect key={i} x={-900 + i * 200 + ((f * 1.6) % 200)} y={-300} width={76} height={2600} transform="rotate(24 540 960)" />)}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** Number in the middle of a ring that fills as it counts up. */
const StatArt: React.FC<{ shot: Shot; brand: Brand; c: Palette; bg: SceneBg }> = ({ shot, brand, c, bg }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const font = fontFor(brand.font);
  const value = shot.stat?.value ?? '';
  const label = shot.stat?.label;
  const m = value.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  const k = interpolate(f, [4, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const target = m ? parseFloat(m[2].replace(/,/g, '')) : 0;
  const shown = m?.[2].includes(',') ? Math.round(target * k).toLocaleString('en-US') : (target * k).toFixed(m?.[2].split('.')[1]?.length ?? 0);
  const full = m && m[3].trim().startsWith('%') ? Math.min(100, target) / 100 : 1;
  const p = spring({ frame: f, fps, config: { damping: 11, stiffness: 190, mass: 0.6 } });
  return (
    <g transform={`scale(${p})`}>
      <circle r={370} fill="#fff" stroke={c.ink} strokeWidth={10} />
      <circle r={315} fill="none" stroke={c.ink} strokeOpacity={0.12} strokeWidth={60} />
      <circle r={315} fill="none" stroke={bg === 'accent' ? c.alt : c.accent} strokeWidth={60} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - full * k} transform="rotate(-90)" />
      <text y={label ? 40 : 70} textAnchor="middle" fontFamily={font.family} fontWeight={font.weight} fontSize={Math.min(210, 720 / Math.max(value.length, 3))} letterSpacing="-0.03em" fill={c.ink}>
        {m ? `${m[1]}${shown}${m[3]}` : value}
      </text>
      {label ? <text y={120} textAnchor="middle" fontFamily={font.family} fontWeight={700} fontSize={Math.min(46, 820 / label.length)} fill={c.ink}>{label}</text> : null}
    </g>
  );
};

const Scene: React.FC<{ shot: Shot; brand: Brand; pick: ScenePick; bg: SceneBg; index: number; frames: number; c: Palette }> = ({ shot, brand, pick, bg, index, frames, c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const first = index === 0;
  const kind = index % 4;
  const enter = (from: number) => (first ? 1 : ease(interpolate(frame, [from, from + IN], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  // The picture fills the space between the headline (if any) and the captions.
  const hook = shot.layout === 'hook';
  const top = hook ? hookLayout(shot.headline || '', brand.font, true).bottom + 25 : 250;
  const bottom = hook ? 1185 : 1095;
  const size = Math.min(860, bottom - top);
  const bare = (t: string) => t.replace(/[^\p{L}\p{N}%$'’-]/gu, '');
  const key = shot.words.find((w) => shot.emphasis.includes(w.text.toLowerCase().replace(/[^a-z0-9%$]/g, '')))?.text ?? shot.words[shot.words.length - 1]?.text ?? brand.name;
  // The cover frame must already show the finished picture, so the first shot starts a little way in.
  const skip = first ? 12 : -2;
  return (
    <>
      <AbsoluteFill style={{ ...wipe(kind, enter(-3)), backgroundColor: bg === 'accent' ? c.sun : c.accent }} />
      <AbsoluteFill style={wipe(kind, enter(0))}>
        <Backdrop kind={(index + 1) % 4} color={c[bg]} mark={bg === 'deep' ? '#FFFFFF' : c.ink} />
        {shot.layout === 'cta' || shot.layout === 'list' ? null : (
          <svg
            viewBox="-450 -450 900 900"
            style={{
              position: 'absolute', overflow: 'visible', width: size, height: size, left: (REEL_WIDTH - size) / 2, top: top + (bottom - top - size) / 2, transformOrigin: '50% 100%',
              transform: `scale(${interpolate(frame, [0, frames], [1, 1.06])})`,
            }}
          >
            {shot.layout === 'stat' ? (
              <StatArt shot={shot} brand={brand} c={c} bg={bg} />
            ) : (
              <Art id={pick.id} f={frame + skip} fps={fps} hit={Math.round(pick.at * fps) + Math.max(0, skip)} c={c} bg={c[bg]} word={bare(key)} font={fontFor(brand.font)} />
            )}
          </svg>
        )}
      </AbsoluteFill>
    </>
  );
};

export const Animated: React.FC<{ shots: Shot[]; brand: Brand; palette: Palette }> = ({ shots, brand, palette }) => {
  const { fps } = useVideoConfig();
  const picks = pickScenes(shots);
  const bgs = backgrounds(shots.length);
  return (
    <AbsoluteFill style={{ backgroundColor: palette.deep }}>
      {shots.map((shot, i) => {
        const from = Math.round(shot.start * fps);
        const frames = Math.round((shot.start + shot.duration) * fps) - from;
        // Each scene stays underneath while the next one wipes over it.
        const tail = i < shots.length - 1 ? IN : 0;
        return (
          <Sequence key={shot.id} from={from} durationInFrames={frames + tail}>
            <Scene shot={shot} brand={brand} pick={picks[i]} bg={bgs[i]} index={i} frames={frames + tail} c={palette} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

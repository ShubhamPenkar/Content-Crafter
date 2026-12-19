import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, useVideoConfig } from 'remotion';
import { Reel, REEL_FPS } from '../types';
import { pickScenes } from '../scenes';
import { Animated } from './Animated';
import { Captions } from './Captions';
import { Footage, toCuts } from './Footage';
import { Cta, Hook, List, Stat } from './Overlays';
import { backgrounds, paletteFor } from './palette';

export interface ReelProps {
  reel: Reel;
  /** Empty in the browser preview; the server's address when rendering. */
  baseUrl: string;
}

export const reelFrames = (reel: Reel) => Math.max(30, Math.round(reel.duration * REEL_FPS));

const SFX = '/media/generated';

export const ReelComposition: React.FC<ReelProps> = ({ reel, baseUrl }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const { brand } = reel;
  const resolve = (url: string) => (url.startsWith('/') ? baseUrl + url : url);
  const animated = reel.mode === 'animated';
  const cuts = useMemo(() => toCuts(animated ? reel.shots.map((s) => ({ ...s, clips: [] })) : reel.shots, fps), [animated, reel.shots, fps]);
  const scenes = useMemo(() => (animated ? pickScenes(reel.shots) : []), [animated, reel.shots]);
  const palette = paletteFor(brand.accent);
  const bgs = backgrounds(reel.shots.length);
  const ctaStart = Math.round((reel.shots[reel.shots.length - 1]?.start ?? 0) * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {animated ? (
        <Animated shots={reel.shots} brand={brand} palette={palette} />
      ) : (
        <>
          <Footage cuts={cuts} accent={brand.accent} resolve={resolve} />
          {/* Keeps text readable over bright footage. */}
          <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.34) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 48%, rgba(0,0,0,.62) 100%)' }} />
        </>
      )}

      {reel.shots.map((shot, i) => {
        const from = Math.round(shot.start * fps);
        const frames = Math.round((shot.start + shot.duration) * fps) - from;
        const hit = Math.round((scenes[i]?.at ?? 0) * fps);
        // The highlight has to stand out from the scene behind it.
        const accent = animated && bgs[i] === 'accent' ? palette.sun : brand.accent;
        const ink = animated ? (bgs[i] === 'deep' ? '#FFFFFF' : palette.ink) : undefined;
        return (
          <Sequence key={shot.id} from={from} durationInFrames={frames} premountFor={30}>
            {shot.layout === 'hook' && <Hook shot={shot} brand={brand} animated={animated} />}
            {shot.layout === 'stat' && !animated && <Stat shot={shot} brand={brand} />}
            {shot.layout === 'list' && <List shot={shot} brand={brand} />}
            {shot.layout === 'cta' && <Cta shot={shot} brand={brand} resolve={resolve} />}
            <Captions words={shot.words} emphasis={shot.emphasis} accent={accent} ink={ink} font={brand.font} look={reel.captionStyle} low={shot.layout === 'cta' || shot.layout === 'list'} />
            {shot.voiceUrl ? <Audio src={resolve(shot.voiceUrl)} /> : null}
            {shot.layout === 'stat' ? <Audio src={resolve(`${SFX}/impact-v1.wav`)} volume={0.5} /> : null}
            {shot.layout === 'cta' ? <Audio src={resolve(`${SFX}/pop-v1.wav`)} volume={0.5} /> : null}
            {animated && i > 0 && i % 2 === 0 && (shot.layout === 'broll' || shot.layout === 'list') ? (
              <Sequence from={Math.min(hit, frames - 8)}>
                <Audio src={resolve(`${SFX}/pop-v1.wav`)} volume={0.28} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}

      {/* Whooshes lead the cut slightly, and only on every other one. */}
      {cuts.slice(1).map((cut, i) =>
        i % 2 === 0 ? (
          <Sequence key={`w${cut.from}`} from={Math.max(0, cut.from - 5)} durationInFrames={14}>
            <Audio src={resolve(`${SFX}/whoosh-v1.wav`)} volume={0.22} />
          </Sequence>
        ) : null
      )}

      {reel.musicUrl ? (
        <Audio
          loop
          src={resolve(reel.musicUrl)}
          volume={(f) =>
            interpolate(f, [0, 8, ctaStart, durationInFrames - 30, durationInFrames - 1], [0, 0.13, 0.13, 0.26, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          }
        />
      ) : null}
    </AbsoluteFill>
  );
};

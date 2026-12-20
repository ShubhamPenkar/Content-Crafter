import React from 'react';
import { AbsoluteFill, interpolate, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { Clip, Shot } from '../types';

type Move = 'zoom' | 'left' | 'up';
/** Keeps text readable over bright footage. */
const Scrim: React.FC = () => (
  <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.34) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 48%, rgba(0,0,0,.62) 100%)' }} />
);

const EASE = (p: number) => 1 - (1 - p) ** 4;

const ClipLayer: React.FC<{ clip: Clip; src: string; frames: number; index: number; isFirst: boolean }> = ({ clip, src, frames, index, isFirst }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Skip the opening moments of stock clips, which are often settling camera moves.
  const spare = clip.durationSec - frames / fps;
  const offset = Math.max(0, Math.min(spare - 0.1, 1));
  const speed = spare < 0 ? Math.max(0.5, clip.durationSec / (frames / fps)) * 0.98 : 1;

  const intro = isFirst ? 1 : EASE(interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' }));
  const move: Move = (['zoom', 'left', 'zoom', 'up'] as Move[])[index % 4];
  const drift = interpolate(frame, [0, frames], index % 2 ? [1.12, 1.03] : [1.03, 1.12]);
  const punch = move === 'zoom' ? 1 + (1 - intro) * 0.22 : 1;
  const x = move === 'left' ? (1 - intro) * 100 : 0;
  const y = move === 'up' ? (1 - intro) * 100 : 0;
  const blur = (1 - intro) * 14;

  return (
    <AbsoluteFill style={{ transform: `translate(${x}%, ${y}%) scale(${drift * punch})`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
      <OffthreadVideo
        src={src}
        startFrom={Math.round(offset * fps)}
        playbackRate={speed}
        muted
        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${(clip.focusX ?? 0.5) * 100}% 50%`, filter: 'contrast(1.06) saturate(1.08)' }}
      />
      <Scrim />
    </AbsoluteFill>
  );
};

/** Shown only when a shot has no clip, so the reel still previews. */
const Backdrop: React.FC<{ accent: string; index: number }> = ({ accent, index }) => {
  const frame = useCurrentFrame();
  const a = index * 70 + frame * 0.5;
  return (
    <AbsoluteFill style={{ backgroundColor: '#101014' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 40% at ${50 + 25 * Math.sin(a / 40)}% ${35 + 12 * Math.cos(a / 33)}%, ${accent}99, transparent 70%), radial-gradient(70% 45% at ${45 - 25 * Math.sin(a / 36)}% 85%, ${accent}44, transparent 70%)`,
        }}
      />
    </AbsoluteFill>
  );
};

export interface Cut {
  from: number;
  frames: number;
  clip?: Clip;
  shot: Shot;
}

/** Splits shots into cuts. A long shot switches clip at the nearest word boundary. */
export function toCuts(shots: Shot[], fps: number): Cut[] {
  return shots.flatMap((shot) => {
    const from = Math.round(shot.start * fps);
    const frames = Math.round((shot.start + shot.duration) * fps) - from;
    if (shot.clips.length < 2 || shot.words.length < 4) return [{ from, frames, clip: shot.clips[0], shot }];
    const mid = shot.words.reduce((best, w) => (Math.abs(w.start - shot.duration / 2) < Math.abs(best - shot.duration / 2) ? w.start : best), 0);
    const split = Math.min(frames - 12, Math.max(12, Math.round(mid * fps)));
    return [
      { from, frames: split, clip: shot.clips[0], shot },
      { from: from + split, frames: frames - split, clip: shot.clips[1], shot },
    ];
  });
}

/** One cut. `index` varies the camera move, and the last cut of the reel has no tail. */
export const FootageCut: React.FC<{ cut: Cut; index: number; isLast: boolean; accent: string; resolve: (url: string) => string }> = ({ cut, index, isLast, accent, resolve }) => {
  // Hold each clip briefly under the next one so sliding cuts never reveal black.
  const frames = cut.frames + (isLast ? 0 : 11);
  return (
    <Sequence from={cut.from} durationInFrames={frames} premountFor={45}>
      {cut.clip ? <ClipLayer clip={cut.clip} src={resolve(cut.clip.url)} frames={frames} index={index} isFirst={index === 0} /> : <Backdrop accent={accent} index={index} />}
    </Sequence>
  );
};

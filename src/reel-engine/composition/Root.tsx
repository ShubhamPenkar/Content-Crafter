import React from 'react';
import { Composition } from 'remotion';
import { REEL_FPS, REEL_HEIGHT, REEL_WIDTH } from '../types';
import { ReelComposition, ReelProps, reelFrames } from './ReelComposition';

export const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={ReelComposition as unknown as React.FC<Record<string, unknown>>}
    width={REEL_WIDTH}
    height={REEL_HEIGHT}
    fps={REEL_FPS}
    durationInFrames={30}
    defaultProps={{}}
    calculateMetadata={({ props }) => ({ durationInFrames: reelFrames((props as unknown as ReelProps).reel) })}
  />
);

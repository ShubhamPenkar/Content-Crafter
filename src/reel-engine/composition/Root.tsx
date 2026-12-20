import React from 'react';
import { Composition, Still } from 'remotion';
import { SLIDE_HEIGHT, SLIDE_WIDTH, SlideView } from '../../carousel-engine/SlideView';
import { REEL_FPS, REEL_HEIGHT, REEL_WIDTH } from '../types';
import { ReelComposition, ReelProps, reelFrames } from './ReelComposition';

export const Root: React.FC = () => (
  <>
  <Still id="Slide" component={SlideView as unknown as React.FC<Record<string, unknown>>} width={SLIDE_WIDTH} height={SLIDE_HEIGHT} defaultProps={{}} />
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
  </>
);

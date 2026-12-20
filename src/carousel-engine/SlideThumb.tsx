import React, { memo } from 'react';
import { Thumbnail } from '@remotion/player';
import { SLIDE_HEIGHT, SLIDE_WIDTH, SlideView, SlideViewProps } from './SlideView';

/** Draws a slide at any size, with the same component the downloaded picture comes from. */
export const SlideThumb = memo((props: SlideViewProps) => (
  <Thumbnail
    component={SlideView as any}
    inputProps={props}
    frameToDisplay={0}
    durationInFrames={1}
    fps={30}
    compositionWidth={SLIDE_WIDTH}
    compositionHeight={SLIDE_HEIGHT}
    style={{ width: '100%', height: '100%' }}
  />
));

import { CarouselProject } from './types';
import { CAROUSEL_SPEC } from './spec';

/** Sample carousel. It makes no factual claims, so nobody posts a made-up figure by accident. */
export const KNOWN_CAROUSEL_FIXTURE: CarouselProject = {
  id: 'fixture-carousel-1',
  title: 'Nobody follows an ad',
  topic: 'Why people skip your ads',
  hookAngle: 'Ads against creators',
  dimensions: CAROUSEL_SPEC.dimensions,
  branding: CAROUSEL_SPEC.branding,
  version: 1,
  createdAt: '2026-12-19T08:00:00.000Z',
  updatedAt: '2026-12-19T08:00:00.000Z',
  slides: [
    { id: 'sample-1', slideNumber: 1, template: 'hook', headline: 'Nobody follows an ad', scene: 'feed' },
    { id: 'sample-2', slideNumber: 2, template: 'insight', headline: 'They scroll straight past it', body: "A banner asks for attention. It hasn't earned any.", scene: 'skip' },
    { id: 'sample-3', slideNumber: 3, template: 'insight', headline: 'But they stop for creators', body: 'They already follow them. They already listen.', scene: 'creator' },
    { id: 'sample-4', slideNumber: 4, template: 'outcome_shift', headline: 'Same product, two ways to show it', supportingBullets: ['An ad: Tells people what to buy', 'A creator: Shows it in real life'] },
    { id: 'sample-5', slideNumber: 5, template: 'framework_takeaway', headline: 'How to start', supportingBullets: ['Pick one creator your customers already follow', 'Give them a clear brief, not a script', 'Let them show it their own way'] },
    { id: 'sample-6', slideNumber: 6, template: 'insight', headline: 'Everyone gets something', body: 'The creator gets paid. Your brand gets noticed.', scene: 'join' },
    { id: 'sample-7', slideNumber: 7, template: 'cta', headline: 'Ready to find your creator?', ctaText: "Let's Jodo" },
  ],
};

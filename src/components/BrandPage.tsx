import React, { useState } from 'react';
import { SlideThumb } from '../carousel-engine/SlideThumb';
import type { CarouselSlide } from '../carousel-engine/types';
import type { Brand } from '../reel-engine/types';
import { BrandFields, card, Notice, PageHeader } from '../ui/kit';

const SAMPLES: CarouselSlide[] = [
  { id: 'brand-1', slideNumber: 1, template: 'hook', headline: 'This is your cover', scene: 'shop' },
  { id: 'brand-2', slideNumber: 2, template: 'framework_takeaway', headline: 'Your lists', supportingBullets: ['Use your font', 'Use your colours'] },
  { id: 'brand-3', slideNumber: 3, template: 'cta', headline: 'Your end card' },
];

export const BrandPage: React.FC<{ brand: Brand; onChange: (brand: Brand) => void }> = ({ brand, onChange }) => {
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <PageHeader title="Brand" />
      {error && <div className="mb-5"><Notice tone="error">{error}</Notice></div>}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 items-start">
        <section className={card}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <BrandFields brand={brand} onError={setError} onChange={(patch) => { setError(null); onChange({ ...brand, ...patch }); }} />
          </div>
          <p className="text-sm text-ink/75 mt-5">Used for this project's carousel and new reels. A reel you already made keeps its look until you press Apply to reel.</p>
        </section>
        <div className="grid grid-cols-3 gap-3" aria-label="Preview">
          {SAMPLES.map((slide, i) => (
            <div key={slide.id} className="aspect-[4/5] rounded-lg overflow-hidden bg-ink">
              <SlideThumb slide={slide} index={i} total={SAMPLES.length} brand={brand} picture={slide.scene === 'shop' ? 'shop' : undefined} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

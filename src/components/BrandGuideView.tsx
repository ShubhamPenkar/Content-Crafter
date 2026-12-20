import React, { useState } from 'react';
import { JodoCoLogo } from './JodoCoLogo';
import { JODOCO_CANONICAL_BRAND } from '../brand/brandAssets';
import { Sparkles, Check, Copy, Heart, Layers, Download, ShieldCheck } from 'lucide-react';

export const BrandGuideView: React.FC = () => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const colors = [
    { name: 'Warm Cream (Canvas)', hex: JODOCO_CANONICAL_BRAND.palette.creamBase, text: 'text-ink' },
    { name: 'Peach Coral (Segment J & Antennae)', hex: JODOCO_CANONICAL_BRAND.palette.segmentJ, text: 'text-ink' },
    { name: 'Soft Apricot (Segment O)', hex: JODOCO_CANONICAL_BRAND.palette.segmentO1, text: 'text-ink' },
    { name: 'Pastel Lavender (Segment D)', hex: JODOCO_CANONICAL_BRAND.palette.segmentD, text: 'text-ink' },
    { name: 'Pastel Lilac (Segment O)', hex: JODOCO_CANONICAL_BRAND.palette.segmentO2, text: 'text-ink' },
    { name: 'Aqua Mint (Segment C)', hex: JODOCO_CANONICAL_BRAND.palette.segmentC, text: 'text-ink' },
    { name: 'Pale Mint (Segment O)', hex: JODOCO_CANONICAL_BRAND.palette.segmentO3, text: 'text-ink' },
    { name: 'Deep Navy (Primary Text)', hex: JODOCO_CANONICAL_BRAND.palette.primaryNavy, text: 'text-white' },
    { name: 'Coral Accent (Highlighter)', hex: JODOCO_CANONICAL_BRAND.palette.coralAccent, text: 'text-ink' },
  ];

  const handleCopy = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 2000);
  };

  return (
    <div className="w-full space-y-6 text-ink">
      {/* Brand Identity Hero Header */}
      <div className="bg-white border border-line p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-soft/30 text-ink text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-coral-ink" />
            Brand Identity Specification
          </div>
          <h2 className="text-2xl font-bold text-ink font-heading">
            JodoCo — Modern Creator Marketing
          </h2>
          <p className="text-sm text-ink/80 max-w-xl leading-relaxed">
            The name comes from the Hindi word <strong className="text-coral-ink">"Jodo" (जोड़ो)</strong>, meaning <strong className="text-ink">"to connect"</strong>. JodoCo serves as the trusted bridge connecting ambitious brands with authentic creators.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-wash border border-line shadow-sm shrink-0 flex flex-col items-center gap-3">
          <JodoCoLogo size="lg" variant="full" />
          <div className="flex items-center gap-2 pt-1 border-t border-line w-full justify-center text-xs">
            <a
              href={JODOCO_CANONICAL_BRAND.assets.logoPng}
              download="jodoco_logo_canonical.png"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-line text-ink font-bold hover:bg-lilac-soft transition-colors"
            >
              <Download className="w-3 h-3 text-coral-ink" /> PNG
            </a>
            <a
              href={JODOCO_CANONICAL_BRAND.assets.logoSvg}
              download="jodoco_logo_canonical.svg"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-line text-ink font-bold hover:bg-lilac-soft transition-colors"
            >
              <Download className="w-3 h-3 text-lilac" /> SVG
            </a>
          </div>
        </div>
      </div>

      {/* Brand Personality & Design Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Brand Persona */}
        <div className="bg-white border border-line p-5 rounded-2xl space-y-3 shadow-sm">
          <h3 className="text-base font-bold text-ink flex items-center gap-2 font-heading">
            <Heart className="w-4 h-4 text-coral-ink" /> Brand Personality
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {['Young & Energetic', 'Smart & Strategic', 'Friendly & Approachable', 'Creative & Modern', 'Subtly Playful', 'Professional Craft'].map((trait, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-xl bg-wash border border-line">
                <span className="w-1.5 h-1.5 rounded-full bg-mint" />
                <span className="font-semibold text-ink">{trait}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Visual Language Principles */}
        <div className="bg-white border border-line p-5 rounded-2xl space-y-3 shadow-sm">
          <h3 className="text-base font-bold text-ink flex items-center gap-2 font-heading">
            <Layers className="w-4 h-4 text-lilac" /> Visual Rules & Aesthetics
          </h3>
          <ul className="text-xs text-ink/80 space-y-2">
            <li className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5" />
              <span><strong>Warm Pastel Canvas:</strong> Off-white cream background with soft organic blobs.</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5" />
              <span><strong>Connector Lines:</strong> Signature dotted lines symbolizing seamless brand-creator bridges.</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5" />
              <span><strong>Anti-Corporate Motion:</strong> Clean animated illustrations, generous whitespace, avoiding stock video clichés.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Color Palette Swatches */}
      <div className="bg-white border border-line p-5 rounded-2xl space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-ink font-heading">
            Official Pastel Color Palette
          </h3>
          <span className="text-xs text-ink/70">Click any swatch to copy Hex code</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {colors.map((c) => (
            <button
              key={c.hex}
              onClick={() => handleCopy(c.hex)}
              className="p-3 rounded-2xl border border-line bg-wash hover:bg-lilac-soft transition-all text-left group cursor-pointer shadow-2xs"
            >
              <div
                className="w-full h-14 rounded-xl shadow-xs mb-2.5 flex items-center justify-center font-bold text-xs border border-black/5"
                style={{ backgroundColor: c.hex }}
              >
                <span className={c.text}>{c.hex}</span>
              </div>
              <p className="text-xs font-bold text-ink truncate">{c.name}</p>
              <div className="flex items-center justify-between mt-1 text-xs text-ink/70">
                <span className="font-mono">{c.hex}</span>
                {copiedHex === c.hex ? (
                  <span className="text-ink font-bold flex items-center gap-0.5">
                    <Check className="w-3 h-3 text-coral-ink" /> Copied
                  </span>
                ) : (
                  <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-ink" />
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

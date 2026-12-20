import React from 'react';
import { AlertTriangle, Check, Upload } from 'lucide-react';
import type { Brand } from '../reel-engine/types';

/** Shared look for every screen. The colours are named in src/index.css. */
export const card = 'bg-white border border-line rounded-2xl p-5';
export const label = 'block text-sm font-semibold text-ink mb-1.5';
export const input =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/60 focus:outline-none focus:border-ink focus:ring-2 focus:ring-lilac/60 disabled:opacity-60';
export const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-coral px-5 py-2.5 text-sm font-bold text-ink hover:bg-coral-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors';
export const secondary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:bg-lilac-soft disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors';
export const iconButton =
  'inline-flex items-center justify-center rounded-lg border border-line bg-white w-9 h-9 text-ink hover:bg-lilac-soft disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors';

export const Field: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div role="group" aria-label={title}>
    <span className={label}>{title}</span>
    {children}
  </div>
);

export const Notice: React.FC<{ tone?: 'error' | 'success'; children: React.ReactNode }> = ({ tone, children }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-2.5 rounded-lg border p-3.5 text-sm ${tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900' : tone === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
    {tone === 'success' ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
    <div className="min-w-0 break-words">{children}</div>
  </div>
);

export const PageHeader: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
    <h1 className="text-3xl font-bold text-ink">{title}</h1>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

/** A row of options where exactly one is on. */
export function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { id: T; label: string }[]; onChange: (id: T) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-line overflow-hidden">
      {options.map((o) => (
        <label key={o.id} className={`px-3 py-2 text-sm font-semibold cursor-pointer focus-within:ring-2 focus-within:ring-inset focus-within:ring-coral ${value === o.id ? 'bg-ink text-white' : 'bg-white text-ink hover:bg-lilac-soft'}`}>
          <input type="radio" name={name} className="sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** Used on the Brand page and beside each reel. */
export const BrandFields: React.FC<{ brand: Brand; onChange: (patch: Partial<Brand>) => void; onError: (message: string) => void }> = ({ brand, onChange, onError }) => {
  const loadLogo = (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) return onError('Logos can be up to 2 MB.');
    const reader = new FileReader();
    reader.onload = () => onChange({ logoUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };
  return (
    <>
      <Field title="Brand name"><input aria-label="Brand name" className={input} value={brand.name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} /></Field>
      <Field title="Handle"><input aria-label="Handle" className={input} value={brand.handle} maxLength={40} onChange={(e) => onChange({ handle: e.target.value })} /></Field>
      <Field title="Call to action"><input aria-label="Call to action" className={input} value={brand.cta} maxLength={40} onChange={(e) => onChange({ cta: e.target.value })} /></Field>
      <Field title="Accent colour">
        <input aria-label="Accent colour" type="color" className="h-10 w-full rounded-lg border border-line bg-white p-1 cursor-pointer" value={brand.accent} onChange={(e) => onChange({ accent: e.target.value })} />
      </Field>
      <Field title="Font">
        <select aria-label="Font" className={input} value={brand.font} onChange={(e) => onChange({ font: e.target.value as Brand['font'] })}>
          <option>Montserrat</option><option>Anton</option><option>Poppins</option>
        </select>
      </Field>
      <Field title="Logo">
        <div className="flex flex-wrap items-center gap-2">
          {brand.logoUrl && <img src={brand.logoUrl} alt="Current logo" className="h-10 max-w-24 object-contain rounded-lg border border-line bg-white p-1" />}
          <label className={`${secondary} focus-within:ring-2 focus-within:ring-lilac`}>
            <Upload className="w-4 h-4" /> Upload
            <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => loadLogo(e.target.files?.[0])} />
          </label>
          {brand.logoUrl && <button className={secondary} onClick={() => onChange({ logoUrl: '' })}>Remove</button>}
        </div>
      </Field>
    </>
  );
};

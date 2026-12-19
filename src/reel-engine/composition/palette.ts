/** Scene colours, all worked out from the brand's accent so any brand gets a matching set. */
export interface Palette {
  accent: string;
  deep: string;
  paper: string;
  alt: string;
  alt2: string;
  sun: string;
  ink: string;
}
export type SceneBg = 'deep' | 'accent' | 'paper' | 'alt' | 'alt2';

function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return 350; // Grey brands get navy, teal and lilac around them.
  return 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
}
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h % 360)}, ${s}%, ${l}%)`;

export function paletteFor(accent: string): Palette {
  const h = hueOf(accent);
  return {
    accent,
    deep: hsl(h + 230, 42, 17),
    paper: hsl(h + 28, 75, 95),
    alt: hsl(h + 155, 52, 62),
    alt2: hsl(h + 245, 70, 76),
    sun: hsl(44, 96, 64),
    ink: hsl(h + 230, 45, 10),
  };
}

export function backgrounds(count: number): SceneBg[] {
  const cycle: SceneBg[] = ['deep', 'paper', 'accent', 'alt2', 'paper', 'alt'];
  return Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return 'deep';
    const bg = cycle[i % cycle.length];
    return i === count - 2 && bg === 'deep' ? 'accent' : bg;
  });
}

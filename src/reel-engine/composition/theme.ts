import { loadFont as loadAnton } from '@remotion/google-fonts/Anton';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { FontChoice } from '../types';

const fonts: Record<FontChoice, { family: string; weight: number; scale: number; tracking: string }> = {
  Montserrat: { family: loadMontserrat('normal', { weights: ['700', '900'], subsets: ['latin', 'latin-ext'] }).fontFamily, weight: 900, scale: 1, tracking: '-0.035em' },
  Anton: { family: loadAnton('normal', { weights: ['400'], subsets: ['latin', 'latin-ext'] }).fontFamily, weight: 400, scale: 1.28, tracking: '0' },
  Poppins: { family: loadPoppins('normal', { weights: ['600', '800'], subsets: ['latin', 'latin-ext'] }).fontFamily, weight: 800, scale: 0.98, tracking: '-0.03em' },
};
export const fontFor = (f: FontChoice) => fonts[f] ?? fonts.Montserrat;

/** Black or white, whichever reads better on the accent colour. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#0B0B0F' : '#FFFFFF';
}

/** Instagram covers the bottom with its caption and the right edge with buttons. */
export const SAFE = { top: 250, bottom: 420, side: 90 };

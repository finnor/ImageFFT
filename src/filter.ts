import type { Spectrum } from './spectrum.js';

/** Frequency filter applied by {@link filterSpectrum}. */
export type FilterMode = 'none' | 'lowpass' | 'highpass';

/**
 * Returns a copy of the spectrum with a circular ideal filter applied.
 * Cutoff is a fraction of the largest radial frequency. High-pass keeps DC so
 * the reconstructed image retains its average brightness.
 *
 * Frequencies above Nyquist are mapped to negative values, so distances are
 * measured from DC in the unshifted layout.
 *
 * @param src - Spectrum to filter; not modified.
 * @param mode - `'none'` (returns `src` itself), `'lowpass'`, or `'highpass'`.
 * @param cutoff - Radius as a fraction in `(0, 1]` of the corner frequency distance.
 * @returns The filtered spectrum.
 */
export function filterSpectrum(src: Spectrum, mode: FilterMode, cutoff: number): Spectrum {
  if (mode === 'none') return src;
  const { width, height, channels } = src;
  const radius = cutoff * Math.hypot(width / 2, height / 2);
  const re = src.re.map((a) => Float64Array.from(a));
  const im = src.im.map((a) => Float64Array.from(a));
  for (let y = 0; y < height; y++) {
    const fy = y <= height / 2 ? y : y - height;
    for (let x = 0; x < width; x++) {
      const fx = x <= width / 2 ? x : x - width;
      const d = Math.hypot(fx, fy);
      const keep = mode === 'lowpass' ? d <= radius : d > radius || d === 0;
      if (!keep) {
        const p = y * width + x;
        for (let c = 0; c < channels; c++) re[c][p] = im[c][p] = 0;
      }
    }
  }
  return { width, height, channels, re, im };
}

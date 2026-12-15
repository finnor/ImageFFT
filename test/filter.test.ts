import { describe, expect, it } from 'vitest';
import { filterSpectrum } from '../src/filter.js';
import { imageToSpectrum, spectrumToImage, type RawImage } from '../src/spectrum.js';

/** 16x16 grayscale checkerboard: a flat mean plus only the highest (Nyquist) frequency. */
function checkerboard(): RawImage {
  const size = 16;
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) data[y * size + x] = (x + y) % 2 ? 200 : 50;
  return { width: size, height: size, channels: 1, data };
}

describe('filterSpectrum', () => {
  it('returns the input unchanged for mode none', () => {
    const spectrum = imageToSpectrum(checkerboard());
    expect(filterSpectrum(spectrum, 'none', 0.5)).toBe(spectrum);
  });

  it('low-pass removes high frequencies and keeps the mean', () => {
    const spectrum = imageToSpectrum(checkerboard());
    const before = Float64Array.from(spectrum.re[0]);
    const out = spectrumToImage(filterSpectrum(spectrum, 'lowpass', 0.5));
    expect(new Set(out.data)).toEqual(new Set([125]));
    expect(spectrum.re[0]).toEqual(before);
  });

  it('high-pass keeps DC and the high frequencies', () => {
    const image = checkerboard();
    const out = spectrumToImage(filterSpectrum(imageToSpectrum(image), 'highpass', 0.5));
    expect(out.data).toEqual(image.data);
  });

  it('high-pass at full cutoff leaves only the mean', () => {
    const out = spectrumToImage(filterSpectrum(imageToSpectrum(checkerboard()), 'highpass', 1));
    expect(new Set(out.data)).toEqual(new Set([125]));
  });
});

import { fft2d } from './fft.js';

/** Raw interleaved 8-bit pixel data (e.g. RGB or RGBA), row-major. */
export interface RawImage {
  /** Image width in pixels. */
  width: number;
  /** Image height in pixels. */
  height: number;
  /** Samples per pixel: 1 = gray, 2 = gray + alpha, 3 = RGB, 4 = RGBA. */
  channels: number;
  /** `width * height * channels` bytes; pixel `p` channel `c` is at `p * channels + c`. */
  data: Uint8Array;
}

/** Complex 2D spectrum per channel. DC component is at index 0 (unshifted). */
export interface Spectrum {
  /** Width of the source image (number of horizontal frequencies). */
  width: number;
  /** Height of the source image (number of vertical frequencies). */
  height: number;
  /** Number of channels; one complex plane per channel. */
  channels: number;
  /** Real parts, one row-major `width * height` plane per channel. */
  re: Float64Array[];
  /** Imaginary parts, same layout as {@link Spectrum.re}. */
  im: Float64Array[];
}

/**
 * Converts an image to the frequency domain with a forward 2D FFT on each channel.
 *
 * The result is unnormalized and unshifted (DC at index 0). Pass it to
 * {@link spectrumToImage} to get back the original pixels exactly.
 *
 * @param image - Source pixels.
 * @returns A new spectrum with the same dimensions and channel count.
 * @throws If `image.data` length does not equal `width * height * channels`.
 */
export function imageToSpectrum(image: RawImage): Spectrum {
  const { width, height, channels, data } = image;
  const size = width * height;
  if (data.length !== size * channels) {
    throw new Error('Image data length does not match width * height * channels');
  }

  const re: Float64Array[] = [];
  const im: Float64Array[] = [];
  for (let c = 0; c < channels; c++) {
    const r = new Float64Array(size);
    const i = new Float64Array(size);
    for (let p = 0; p < size; p++) r[p] = data[p * channels + c];
    fft2d(r, i, width, height, false);
    re.push(r);
    im.push(i);
  }
  return { width, height, channels, re, im };
}

/**
 * Converts a spectrum back to an image with an inverse 2D FFT on each channel.
 *
 * The real part of the result is rounded and clamped to `[0, 255]`, and the
 * imaginary part is discarded. That part is zero (within rounding error) for
 * spectra produced by {@link imageToSpectrum}. The input spectrum is not modified.
 *
 * @param spectrum - Frequency-domain data, possibly edited (e.g. filtered).
 * @returns A new 8-bit image.
 */
export function spectrumToImage(spectrum: Spectrum): RawImage {
  const { width, height, channels } = spectrum;
  const size = width * height;
  const data = new Uint8Array(size * channels);

  for (let c = 0; c < channels; c++) {
    const r = Float64Array.from(spectrum.re[c]);
    const i = Float64Array.from(spectrum.im[c]);
    fft2d(r, i, width, height, true);
    for (let p = 0; p < size; p++) {
      data[p * channels + c] = Math.min(255, Math.max(0, Math.round(r[p])));
    }
  }
  return { width, height, channels, data };
}

/** Which component of the spectrum {@link visualizeSpectrum} renders. */
export type VisualizationMode = 'magnitude' | 'phase';

/**
 * Renders a spectrum as a viewable image with the DC component shifted to the
 * center. Magnitude uses log(1 + |F|) normalized per channel; phase maps
 * [-pi, pi] to [0, 255]. An alpha channel (4th, or 2nd in gray+alpha) is dropped.
 *
 * The output is for display only: it can't be inverted back into the image.
 *
 * @param spectrum - Spectrum to render.
 * @param mode - `'magnitude'` (default) or `'phase'`.
 * @returns A new 8-bit image with 1 or 3 channels.
 */
export function visualizeSpectrum(
  spectrum: Spectrum,
  mode: VisualizationMode = 'magnitude',
): RawImage {
  const { width, height } = spectrum;
  const hasAlpha = spectrum.channels === 2 || spectrum.channels === 4;
  const channels = hasAlpha ? spectrum.channels - 1 : spectrum.channels;
  const size = width * height;
  const data = new Uint8Array(size * channels);
  const shiftX = Math.floor(width / 2);
  const shiftY = Math.floor(height / 2);
  const values = new Float64Array(size);

  for (let c = 0; c < channels; c++) {
    const re = spectrum.re[c];
    const im = spectrum.im[c];
    let min = Infinity;
    let max = -Infinity;
    for (let p = 0; p < size; p++) {
      const v =
        mode === 'magnitude' ? Math.log1p(Math.hypot(re[p], im[p])) : Math.atan2(im[p], re[p]);
      values[p] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (mode === 'phase') {
      min = -Math.PI;
      max = Math.PI;
    }
    const scale = max > min ? 255 / (max - min) : 0;

    for (let y = 0; y < height; y++) {
      const dy = (y + shiftY) % height;
      for (let x = 0; x < width; x++) {
        const dx = (x + shiftX) % width;
        data[(dy * width + dx) * channels + c] = Math.round((values[y * width + x] - min) * scale);
      }
    }
  }
  return { width, height, channels, data };
}

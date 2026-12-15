/**
 * Browser-safe entry point (`image-fft/core`): everything except the Node-only
 * file helpers, so it can be bundled for the web without pulling in `sharp`.
 *
 * @example
 * ```ts
 * import { imageToSpectrum, filterSpectrum, spectrumToImage } from 'image-fft/core';
 *
 * const blurred = spectrumToImage(filterSpectrum(imageToSpectrum(image), 'lowpass', 0.1));
 * ```
 *
 * @packageDocumentation
 */
export { fft1d, fft2d } from './fft.js';
export {
  imageToSpectrum,
  spectrumToImage,
  visualizeSpectrum,
  type RawImage,
  type Spectrum,
  type VisualizationMode,
} from './spectrum.js';
export { filterSpectrum, type FilterMode } from './filter.js';
export { encodeSpectrum, decodeSpectrum, type Precision } from './format.js';

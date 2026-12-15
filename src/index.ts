/**
 * Convert images to the spectral (frequency) domain and back with the 2D FFT.
 *
 * The core modules ({@link fft2d}, {@link imageToSpectrum}, {@link encodeSpectrum}, ...)
 * work in Node and the browser, and are also available without the Node-only file
 * helpers from `image-fft/core`. The file helpers ({@link readImage}, {@link writeImage},
 * {@link readSpectrum}, {@link writeSpectrum}) need Node and `sharp`.
 *
 * @example
 * ```ts
 * import { readImage, imageToSpectrum, spectrumToImage, writeImage } from 'image-fft';
 *
 * const spectrum = imageToSpectrum(await readImage('photo.png'));
 * await writeImage(spectrumToImage(spectrum), 'roundtrip.png');
 * ```
 *
 * @packageDocumentation
 */
export * from './core.js';
export { readImage, writeImage, readSpectrum, writeSpectrum, type ReadImageOptions } from './io.js';

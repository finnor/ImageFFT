import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { decodeSpectrum, encodeSpectrum, type Precision } from './format.js';
import type { RawImage, Spectrum } from './spectrum.js';

/** Options for {@link readImage}. */
export interface ReadImageOptions {
  /** Convert to single-channel grayscale before returning. */
  grayscale?: boolean;
}

/**
 * Decodes an image file into raw pixels using `sharp` (Node only).
 *
 * Supports any format `sharp` can read (PNG, JPEG, WebP, AVIF, TIFF, GIF, ...).
 * The channel count matches the file (e.g. 3 for JPEG, 4 for PNG with alpha)
 * unless `grayscale` is set.
 *
 * @param path - Path to the image file.
 * @param options - Decoding options.
 * @returns The decoded 8-bit image.
 */
export async function readImage(path: string, options: ReadImageOptions = {}): Promise<RawImage> {
  let pipeline = sharp(path);
  if (options.grayscale) pipeline = pipeline.grayscale();
  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  return {
    width: info.width,
    height: info.height,
    channels: info.channels,
    data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
  };
}

/**
 * Encodes raw pixels to an image file using `sharp` (Node only).
 *
 * @param image - Pixels to write; must have 1–4 channels.
 * @param path - Destination; the format is inferred from the extension (`.png`, `.jpg`, ...).
 * @throws If the channel count is outside 1–4.
 */
export async function writeImage(image: RawImage, path: string): Promise<void> {
  const { width, height, channels, data } = image;
  if (channels < 1 || channels > 4) throw new Error(`Unsupported channel count ${channels}`);
  await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width, height, channels: channels as 1 | 2 | 3 | 4 },
  }).toFile(path);
}

/**
 * Reads and decodes a `.spec` file.
 *
 * @param path - Path to the `.spec` file.
 * @returns The decoded spectrum.
 * @throws See {@link decodeSpectrum}.
 */
export async function readSpectrum(path: string): Promise<Spectrum> {
  return decodeSpectrum(await readFile(path));
}

/**
 * Encodes a spectrum and writes it to a `.spec` file.
 *
 * @param spectrum - Spectrum to save.
 * @param path - Destination file path.
 * @param precision - Store values as float64 (default, lossless) or float32.
 */
export async function writeSpectrum(
  spectrum: Spectrum,
  path: string,
  precision: Precision = 64,
): Promise<void> {
  await writeFile(path, encodeSpectrum(spectrum, precision));
}

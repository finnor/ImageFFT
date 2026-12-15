import type { Spectrum } from './spectrum.js';

/**
 * `.spec` binary format (little-endian):
 *
 *   offset  size  field
 *   0       4     magic "SPEC"
 *   4       4     version (uint32, currently 1)
 *   8       4     width (uint32)
 *   12      4     height (uint32)
 *   16      4     channels (uint32)
 *   20      4     precision (uint32: 64 = float64, 32 = float32)
 *   24      ...   for each channel: re[width*height], then im[width*height]
 */

/** ASCII identifier at the start of every `.spec` file. */
const MAGIC = 'SPEC';
/** Current `.spec` format version written by {@link encodeSpectrum}. */
const VERSION = 1;
/** Size of the fixed header in bytes. */
const HEADER_SIZE = 24;

/** Floating-point bits per stored value: 64 is lossless, 32 halves the file size. */
export type Precision = 32 | 64;

/**
 * Serializes a spectrum to the `.spec` binary format.
 *
 * Works in both Node and the browser (no `Buffer` dependency).
 *
 * @param spectrum - Spectrum to encode.
 * @param precision - Store values as float64 (default, exact) or float32.
 * @returns The encoded bytes.
 */
export function encodeSpectrum(spectrum: Spectrum, precision: Precision = 64): Uint8Array {
  const { width, height, channels } = spectrum;
  const size = width * height;
  const bytes = precision / 8;
  const out = new Uint8Array(HEADER_SIZE + channels * 2 * size * bytes);
  const view = new DataView(out.buffer);

  for (let i = 0; i < MAGIC.length; i++) out[i] = MAGIC.charCodeAt(i);
  view.setUint32(4, VERSION, true);
  view.setUint32(8, width, true);
  view.setUint32(12, height, true);
  view.setUint32(16, channels, true);
  view.setUint32(20, precision, true);

  let off = HEADER_SIZE;
  for (let c = 0; c < channels; c++) {
    for (const arr of [spectrum.re[c], spectrum.im[c]]) {
      for (let p = 0; p < size; p++, off += bytes) {
        if (precision === 64) view.setFloat64(off, arr[p], true);
        else view.setFloat32(off, arr[p], true);
      }
    }
  }
  return out;
}

/**
 * Parses a `.spec` file produced by {@link encodeSpectrum}.
 *
 * Float32 data is widened to float64 in the returned spectrum.
 *
 * @param buf - The file contents. A Node `Buffer` also works.
 * @returns The decoded spectrum.
 * @throws If the magic bytes, version, or precision are invalid, or the byte
 *   length doesn't match the header.
 */
export function decodeSpectrum(buf: Uint8Array): Spectrum {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.length < HEADER_SIZE || String.fromCharCode(...buf.subarray(0, 4)) !== MAGIC) {
    throw new Error('Not a .spec file (bad magic)');
  }
  const version = view.getUint32(4, true);
  if (version !== VERSION) throw new Error(`Unsupported .spec version ${version}`);
  const width = view.getUint32(8, true);
  const height = view.getUint32(12, true);
  const channels = view.getUint32(16, true);
  const precision = view.getUint32(20, true);
  if (precision !== 32 && precision !== 64) throw new Error(`Unsupported precision ${precision}`);

  const size = width * height;
  const bytes = precision / 8;
  const expected = HEADER_SIZE + channels * 2 * size * bytes;
  if (buf.length !== expected) {
    throw new Error(`Corrupt .spec file: expected ${expected} bytes, got ${buf.length}`);
  }

  const re: Float64Array[] = [];
  const im: Float64Array[] = [];
  let off = HEADER_SIZE;
  for (let c = 0; c < channels; c++) {
    const pair = [new Float64Array(size), new Float64Array(size)];
    for (const arr of pair) {
      for (let p = 0; p < size; p++, off += bytes) {
        arr[p] = precision === 64 ? view.getFloat64(off, true) : view.getFloat32(off, true);
      }
    }
    re.push(pair[0]);
    im.push(pair[1]);
  }
  return { width, height, channels, re, im };
}

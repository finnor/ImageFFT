import { describe, expect, it } from 'vitest';
import { decodeSpectrum, encodeSpectrum } from '../src/format.js';
import {
  imageToSpectrum,
  spectrumToImage,
  visualizeSpectrum,
  type RawImage,
} from '../src/spectrum.js';

/** Creates an image filled with uniformly random byte values. */
function randomImage(width: number, height: number, channels: number): RawImage {
  const data = new Uint8Array(width * height * channels);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(Math.random() * 256);
  return { width, height, channels, data };
}

describe('image <-> spectrum', () => {
  it('round-trips RGBA pixels exactly', () => {
    const image = randomImage(13, 9, 4);
    const back = spectrumToImage(imageToSpectrum(image));
    expect(back).toEqual(image);
  });

  it('round-trips exactly through the float64 .spec format', () => {
    const image = randomImage(16, 5, 3);
    const decoded = decodeSpectrum(encodeSpectrum(imageToSpectrum(image), 64));
    expect(spectrumToImage(decoded).data).toEqual(image.data);
  });

  it('round-trips through float32 .spec within 1 level', () => {
    const image = randomImage(32, 32, 1);
    const decoded = decodeSpectrum(encodeSpectrum(imageToSpectrum(image), 32));
    const back = spectrumToImage(decoded).data;
    back.forEach((v, i) => expect(Math.abs(v - image.data[i])).toBeLessThanOrEqual(1));
  });

  it('rejects invalid .spec data', () => {
    expect(() => decodeSpectrum(Buffer.from('nope'))).toThrow(/bad magic/);
    const buf = encodeSpectrum(imageToSpectrum(randomImage(4, 4, 1)));
    expect(() => decodeSpectrum(buf.subarray(0, buf.length - 1))).toThrow(/Corrupt/);
  });
});

describe('visualizeSpectrum', () => {
  it('centers DC and drops alpha', () => {
    const image: RawImage = {
      width: 8,
      height: 6,
      channels: 4,
      data: new Uint8Array(8 * 6 * 4).fill(200),
    };
    const vis = visualizeSpectrum(imageToSpectrum(image));
    expect(vis.channels).toBe(3);
    // A constant image has energy only at DC, which is shifted to (w/2, h/2).
    expect(vis.data[(3 * 8 + 4) * 3]).toBe(255);
    expect(vis.data[0]).toBe(0);
  });
});

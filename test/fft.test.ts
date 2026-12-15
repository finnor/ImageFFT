import { describe, expect, it } from 'vitest';
import { fft1d, fft2d } from '../src/fft.js';

/** Reference O(n²) forward DFT used to check {@link fft1d}. Returns `[re, im]`. */
function naiveDft(re: number[], im: number[]): [number[], number[]] {
  const n = re.length;
  const outRe = Array.from({ length: n }, () => 0);
  const outIm = Array.from({ length: n }, () => 0);
  for (let k = 0; k < n; k++) {
    for (let t = 0; t < n; t++) {
      const a = (-2 * Math.PI * k * t) / n;
      outRe[k] += re[t] * Math.cos(a) - im[t] * Math.sin(a);
      outIm[k] += re[t] * Math.sin(a) + im[t] * Math.cos(a);
    }
  }
  return [outRe, outIm];
}

/** Returns `n` uniform random values in `[-1, 1)`. */
const random = (n: number) => Array.from({ length: n }, () => Math.random() * 2 - 1);

describe('fft1d', () => {
  it.each([1, 2, 8, 64, 3, 5, 12, 100, 127])('matches naive DFT and inverts for n=%i', (n) => {
    const xr = random(n);
    const xi = random(n);
    const re = Float64Array.from(xr);
    const im = Float64Array.from(xi);
    fft1d(re, im);
    const [er, ei] = naiveDft(xr, xi);
    for (let k = 0; k < n; k++) {
      expect(re[k]).toBeCloseTo(er[k], 8);
      expect(im[k]).toBeCloseTo(ei[k], 8);
    }
    fft1d(re, im, true);
    for (let k = 0; k < n; k++) {
      expect(re[k]).toBeCloseTo(xr[k], 10);
      expect(im[k]).toBeCloseTo(xi[k], 10);
    }
  });
});

describe('fft2d', () => {
  it('puts the sum at DC and round-trips a non-square, non-power-of-two grid', () => {
    const w = 7;
    const h = 10;
    const src = random(w * h);
    const re = Float64Array.from(src);
    const im = new Float64Array(w * h);
    fft2d(re, im, w, h);
    expect(re[0]).toBeCloseTo(
      src.reduce((a, b) => a + b, 0),
      10,
    );
    fft2d(re, im, w, h, true);
    src.forEach((v, i) => {
      expect(re[i]).toBeCloseTo(v, 10);
      expect(im[i]).toBeCloseTo(0, 10);
    });
  });
});

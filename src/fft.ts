/**
 * In-place 1D complex FFT supporting arbitrary lengths.
 * Power-of-two lengths use iterative radix-2 Cooley–Tukey; other lengths use
 * Bluestein's chirp-z algorithm (which itself runs on padded radix-2 FFTs).
 *
 * The forward transform is unnormalized; the inverse transform divides by n,
 * so `inverse(forward(x)) === x`.
 */

/** Returns `true` if `n` is a positive power of two. */
const isPowerOfTwo = (n: number): boolean => n > 0 && (n & (n - 1)) === 0;

/** Returns the smallest power of two that is greater than or equal to `n`. */
const nextPowerOfTwo = (n: number): number => {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
};

/**
 * Iterative radix-2 Cooley–Tukey FFT, computed in place.
 *
 * Does not normalize; callers handle the `1/n` scaling of the inverse.
 *
 * @param re - Real parts; length must be a power of two.
 * @param im - Imaginary parts; same length as `re`.
 * @param inverse - Use the `+i` twiddle sign (inverse transform) instead of `-i`.
 */
function radix2(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  if (n <= 1) return;

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (sign * 2 * Math.PI) / len;
    const wRe = Math.cos(angle);
    const wIm = Math.sin(angle);
    for (let start = 0; start < n; start += len) {
      let cRe = 1;
      let cIm = 0;
      for (let k = 0; k < half; k++) {
        const a = start + k;
        const b = a + half;
        const tRe = re[b] * cRe - im[b] * cIm;
        const tIm = re[b] * cIm + im[b] * cRe;
        re[b] = re[a] - tRe;
        im[b] = im[a] - tIm;
        re[a] += tRe;
        im[a] += tIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
}

/**
 * Bluestein (chirp-z) FFT for arbitrary lengths, computed in place.
 *
 * It rewrites the length-`n` DFT as a convolution with a chirp sequence. The
 * convolution is evaluated with power-of-two FFTs of length `m >= 2n - 1`, so the
 * cost is O(n log n) for any `n`. Does not normalize, like {@link radix2}.
 *
 * @param re - Real parts (any length).
 * @param im - Imaginary parts; same length as `re`.
 * @param inverse - Compute the (unnormalized) inverse transform.
 */
function bluestein(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  const m = nextPowerOfTwo(2 * n - 1);
  const sign = inverse ? 1 : -1;

  // Chirp w[k] = exp(sign * i*pi*k^2/n); k^2 taken mod 2n to keep angles accurate.
  const cRe = new Float64Array(n);
  const cIm = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const k2 = (k * k) % (2 * n);
    const angle = (sign * Math.PI * k2) / n;
    cRe[k] = Math.cos(angle);
    cIm[k] = Math.sin(angle);
  }

  const aRe = new Float64Array(m);
  const aIm = new Float64Array(m);
  for (let k = 0; k < n; k++) {
    aRe[k] = re[k] * cRe[k] - im[k] * cIm[k];
    aIm[k] = re[k] * cIm[k] + im[k] * cRe[k];
  }

  const bRe = new Float64Array(m);
  const bIm = new Float64Array(m);
  bRe[0] = cRe[0];
  bIm[0] = -cIm[0];
  for (let k = 1; k < n; k++) {
    bRe[k] = bRe[m - k] = cRe[k];
    bIm[k] = bIm[m - k] = -cIm[k];
  }

  radix2(aRe, aIm, false);
  radix2(bRe, bIm, false);
  for (let i = 0; i < m; i++) {
    const r = aRe[i] * bRe[i] - aIm[i] * bIm[i];
    aIm[i] = aRe[i] * bIm[i] + aIm[i] * bRe[i];
    aRe[i] = r;
  }
  radix2(aRe, aIm, true);

  for (let k = 0; k < n; k++) {
    const r = aRe[k] / m;
    const i = aIm[k] / m;
    re[k] = r * cRe[k] - i * cIm[k];
    im[k] = r * cIm[k] + i * cRe[k];
  }
}

/**
 * Computes the 1D discrete Fourier transform of complex data, in place.
 *
 * Uses radix-2 for power-of-two lengths and Bluestein otherwise. The forward
 * transform is unnormalized; the inverse divides by `n`, so a forward pass
 * followed by an inverse pass returns the original data.
 *
 * @param re - Real parts; overwritten with the result.
 * @param im - Imaginary parts; overwritten with the result.
 * @param inverse - Compute the inverse transform instead of the forward one.
 * @throws If `re` and `im` have different lengths.
 *
 * @example
 * ```ts
 * const re = Float64Array.of(1, 2, 3);
 * const im = new Float64Array(3);
 * fft1d(re, im);       // forward
 * fft1d(re, im, true); // back to [1, 2, 3]
 * ```
 */
export function fft1d(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (im.length !== n) throw new Error('re and im must have the same length');
  if (n <= 1) return;

  if (isPowerOfTwo(n)) radix2(re, im, inverse);
  else bluestein(re, im, inverse);

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/**
 * Computes the 2D discrete Fourier transform of row-major complex data, in place.
 *
 * Applies {@link fft1d} to every row, then to every column. Normalization
 * follows {@link fft1d}, so the inverse divides by `width * height` in total.
 * The zero-frequency (DC) term ends up at index 0.
 *
 * @param re - Real parts, `width * height` values in row-major order.
 * @param im - Imaginary parts, same layout as `re`.
 * @param width - Number of columns.
 * @param height - Number of rows.
 * @param inverse - Compute the inverse transform instead of the forward one.
 * @throws If either buffer's length is not `width * height`.
 */
export function fft2d(
  re: Float64Array,
  im: Float64Array,
  width: number,
  height: number,
  inverse = false,
): void {
  if (re.length !== width * height || im.length !== width * height) {
    throw new Error('Buffer size does not match width * height');
  }

  const rowRe = new Float64Array(width);
  const rowIm = new Float64Array(width);
  for (let y = 0; y < height; y++) {
    const off = y * width;
    rowRe.set(re.subarray(off, off + width));
    rowIm.set(im.subarray(off, off + width));
    fft1d(rowRe, rowIm, inverse);
    re.set(rowRe, off);
    im.set(rowIm, off);
  }

  const colRe = new Float64Array(height);
  const colIm = new Float64Array(height);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      colRe[y] = re[y * width + x];
      colIm[y] = im[y * width + x];
    }
    fft1d(colRe, colIm, inverse);
    for (let y = 0; y < height; y++) {
      re[y * width + x] = colRe[y];
      im[y * width + x] = colIm[y];
    }
  }
}

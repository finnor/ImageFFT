/**
 * Browser demo for image-fft.
 *
 * Loads an image (Starry Night by default), runs a forward FFT, and shows the
 * log-magnitude and phase. It can apply a low-pass or high-pass filter in the
 * frequency domain and rebuilds the image with an inverse FFT. It can also save
 * and load `.spec` files. All processing runs on the main thread.
 */
import {
  decodeSpectrum,
  encodeSpectrum,
  filterSpectrum,
  imageToSpectrum,
  spectrumToImage,
  visualizeSpectrum,
  type FilterMode,
  type RawImage,
  type Spectrum,
} from '../src/core.js';

/** Returns the element with the given id, typed as `T`. */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const imageInput = $<HTMLInputElement>('imageInput');
const specInput = $<HTMLInputElement>('specInput');
const maxSizeSelect = $<HTMLSelectElement>('maxSize');
const grayCheckbox = $<HTMLInputElement>('gray');
const filterSelect = $<HTMLSelectElement>('filterMode');
const cutoffInput = $<HTMLInputElement>('cutoff');
const cutoffLabel = $<HTMLSpanElement>('cutoffLabel');
const downloadSpecBtn = $<HTMLButtonElement>('downloadSpec');
const downloadImageBtn = $<HTMLButtonElement>('downloadImage');
const statusEl = $<HTMLDivElement>('status');
const canvases = {
  original: $<HTMLCanvasElement>('original'),
  magnitude: $<HTMLCanvasElement>('magnitude'),
  phase: $<HTMLCanvasElement>('phase'),
  reconstructed: $<HTMLCanvasElement>('reconstructed'),
};

/** The currently loaded image, kept so it can be rasterized again when size or grayscale changes. */
let source: ImageBitmap | HTMLCanvasElement | null = null;
/** Unfiltered spectrum of the current image or loaded `.spec` file. */
let spectrum: Spectrum | null = null;

/** Shows a message in the status bar, styled as an error if `isError` is true. */
function setStatus(message: string, isError = false): void {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

/** Lets the browser paint the status message before blocking on FFT work. */
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/**
 * Draws an image source to an offscreen canvas and extracts its pixels.
 *
 * @param src - Decoded image to read.
 * @param maxSize - Downscale so the longest side is at most this many pixels (never upscales).
 * @param gray - Return 1-channel luma (Rec. 601 weights) instead of 3-channel RGB.
 * @returns Pixels without alpha, ready for {@link imageToSpectrum}.
 */
function rasterize(src: ImageBitmap | HTMLCanvasElement, maxSize: number, gray: boolean): RawImage {
  const scale = Math.min(1, maxSize / Math.max(src.width, src.height));
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  ctx.drawImage(src, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;

  const channels = gray ? 1 : 3;
  const data = new Uint8Array(width * height * channels);
  for (let p = 0; p < width * height; p++) {
    const r = rgba[p * 4];
    const g = rgba[p * 4 + 1];
    const b = rgba[p * 4 + 2];
    if (gray) data[p] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    else data.set([r, g, b], p * 3);
  }
  return { width, height, channels, data };
}

/**
 * Paints a {@link RawImage} onto a canvas, resizing the canvas to match.
 *
 * Gray images are expanded to RGB, and images without alpha are drawn opaque.
 *
 * @param canvas - Target canvas.
 * @param image - Pixels to draw, or `null` to clear the canvas.
 */
function draw(canvas: HTMLCanvasElement, image: RawImage | null): void {
  const ctx = canvas.getContext('2d')!;
  if (!image) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const { width, height, channels, data } = image;
  canvas.width = width;
  canvas.height = height;
  const out = ctx.createImageData(width, height);
  const gray = channels <= 2;
  for (let p = 0; p < width * height; p++) {
    const i = p * channels;
    out.data[p * 4] = data[i];
    out.data[p * 4 + 1] = gray ? data[i] : data[i + 1];
    out.data[p * 4 + 2] = gray ? data[i] : data[i + 2];
    out.data[p * 4 + 3] = channels === 2 ? data[i + 1] : channels === 4 ? data[i + 3] : 255;
  }
  ctx.putImageData(out, 0, 0);
}

/**
 * Applies the current filter to {@link spectrum} and redraws the magnitude, phase,
 * and reconstructed views. Does nothing if no spectrum is loaded.
 */
async function render(): Promise<void> {
  if (!spectrum) return;
  setStatus('Running inverse FFT…');
  await nextFrame();
  const t0 = performance.now();
  const filtered = filterSpectrum(
    spectrum,
    filterSelect.value as FilterMode,
    Number(cutoffInput.value) / 100,
  );
  draw(canvases.magnitude, visualizeSpectrum(filtered, 'magnitude'));
  draw(canvases.phase, visualizeSpectrum(filtered, 'phase'));
  draw(canvases.reconstructed, spectrumToImage(filtered));
  const { width, height, channels } = spectrum;
  const ms = (performance.now() - t0).toFixed(0);
  setStatus(`${width}×${height}, ${channels} channel(s) — filter + inverse FFT in ${ms} ms`);
}

/**
 * Rasterizes {@link source} with the current size and grayscale settings,
 * runs the forward FFT, then calls {@link render}. Errors are shown in the status bar.
 */
async function processSource(): Promise<void> {
  if (!source) return;
  try {
    const image = rasterize(source, Number(maxSizeSelect.value), grayCheckbox.checked);
    draw(canvases.original, image);
    setStatus('Running forward FFT…');
    await nextFrame();
    const t0 = performance.now();
    spectrum = imageToSpectrum(image);
    const forwardMs = performance.now() - t0;
    downloadSpecBtn.disabled = downloadImageBtn.disabled = false;
    await render();
    setStatus(`${statusEl.textContent} (forward FFT ${forwardMs.toFixed(0)} ms)`);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

/**
 * Fetches the bundled Starry Night image (from `public/`) and processes it.
 * Uses Vite's `BASE_URL` so it works when the site is hosted under a sub-path.
 */
async function loadDefaultImage(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}starry-night.jpg`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    source = await createImageBitmap(await res.blob());
    await processSource();
  } catch (err) {
    setStatus(`Could not load default image: ${err instanceof Error ? err.message : err}`, true);
  }
}

/**
 * Starts a browser download of `blob` saved as `name`.
 *
 * @param blob - File contents.
 * @param name - Suggested file name.
 */
function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

imageInput.addEventListener('change', async () => {
  const file = imageInput.files?.[0];
  if (!file) return;
  try {
    source = await createImageBitmap(file);
    await processSource();
  } catch (err) {
    setStatus(`Could not load image: ${err instanceof Error ? err.message : err}`, true);
  }
});

specInput.addEventListener('change', async () => {
  const file = specInput.files?.[0];
  if (!file) return;
  try {
    spectrum = decodeSpectrum(new Uint8Array(await file.arrayBuffer()));
    source = null;
    draw(canvases.original, null);
    downloadSpecBtn.disabled = downloadImageBtn.disabled = false;
    await render();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
});

maxSizeSelect.addEventListener('change', processSource);
grayCheckbox.addEventListener('change', processSource);
filterSelect.addEventListener('change', render);
cutoffInput.addEventListener('input', () => {
  cutoffLabel.textContent = `${cutoffInput.value}%`;
});
cutoffInput.addEventListener('change', render);

downloadSpecBtn.addEventListener('click', () => {
  if (spectrum)
    download(new Blob([encodeSpectrum(spectrum) as Uint8Array<ArrayBuffer>]), 'image.spec');
});
downloadImageBtn.addEventListener('click', () => {
  canvases.reconstructed.toBlob((blob) => blob && download(blob, 'reconstructed.png'), 'image/png');
});

loadDefaultImage();

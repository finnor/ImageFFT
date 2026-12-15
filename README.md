# image-fft

Convert images to the spectral (frequency) domain and back with the 2D FFT. TypeScript library + CLI.

- Per-channel transforms (grayscale, RGB, RGBA)
- Arbitrary image sizes (radix-2 FFT, Bluestein for non-power-of-two lengths)
- Lossless round-trip through a `.spec` binary file (complex float64, optional float32)
- Log-magnitude and phase visualizations (DC centered)

## Setup

```sh
npm install
npm run build        # production build: library -> dist/, demo -> dist-demo/
```

`npm run build:lib` and `npm run build:demo` build each part on its own.

## CLI

```sh
# image -> spectrum (+ optional previews)
node dist/cli.js forward photo.png photo.spec --magnitude mag.png --phase phase.png

# spectrum -> image
node dist/cli.js inverse photo.spec restored.png

# render a preview from an existing spectrum
node dist/cli.js preview photo.spec mag.png --mode magnitude
```

Options: `--gray` (convert to grayscale first) and `--precision 32|64` (default 64, which is lossless). During development, use `npm run cli -- <args>` to run from source.

When installed from npm (`npm install -g image-fft`, or `npx image-fft ...`), the CLI is available as `image-fft`, e.g. `image-fft forward photo.png photo.spec`.

> PNG previews contain only magnitude **or** phase, so you can't invert them back to an image. Use the `.spec` file for inversion.

## Browser demo

[`index.html`](./index.html) is an interactive example ([`demo/main.ts`](./demo/main.ts)). It shows the original image, the log-magnitude spectrum, the phase, and the image rebuilt by the inverse FFT. It also has low-pass/high-pass filtering and can save or load `.spec` files.

```sh
npm run dev          # dev server with hot reload
npm run build:demo   # production build in dist-demo/
npm run preview      # serve the production build locally
```

`dist-demo/` is a self-contained static site with relative asset paths, so you can deploy it to any static host (GitHub Pages, Netlify, S3, etc.), including under a sub-path. It must be served over HTTP; opening `index.html` directly from disk will not work.

The FFT, spectrum, filter, and `.spec` modules don't depend on Node, so they run in the browser unchanged. Only `io.ts` (which uses `sharp`) is Node-only.

## Library

```ts
import { readImage, imageToSpectrum, spectrumToImage, writeImage } from 'image-fft';

const spectrum = imageToSpectrum(await readImage('photo.png'));
// ...edit spectrum.re[c] / spectrum.im[c] (e.g. low-pass filter)...
await writeImage(spectrumToImage(spectrum), 'out.png');
```

### In the browser

Import from `image-fft/core` in browser code. It has everything except the Node-only file helpers (`readImage`, `writeImage`, `readSpectrum`, `writeSpectrum`), so bundlers never pull in `sharp`:

```ts
import { imageToSpectrum, filterSpectrum, spectrumToImage } from 'image-fft/core';

// image: { width, height, channels, data } from e.g. canvas getImageData
const blurred = spectrumToImage(filterSpectrum(imageToSpectrum(image), 'lowpass', 0.1));
```

`filterSpectrum(spectrum, mode, cutoff)` applies an ideal circular `'lowpass'` or `'highpass'` filter (`'none'` returns the input). `cutoff` is a fraction of the largest radial frequency, and high-pass keeps DC so the average brightness is preserved.

## `.spec` format

Little-endian. 24-byte header: `"SPEC"`, version (u32), width, height, channels, precision (32/64). After that, each channel stores `re[w*h]` followed by `im[w*h]`, in row-major order with DC at index 0 (unshifted).

## Tests

```sh
npm test
npm run test:coverage   # with V8 coverage report (HTML in coverage/)
```

## CI / releases

GitHub Actions workflows in [`.github/workflows`](./.github/workflows):

- **CI** (pull requests): lint, format check, and typecheck; tests on Node 22, 24, and 26; coverage report.
- **Build** (pushes and PRs to `master`): `npm run build`, uploading `dist/` and `dist-demo/` as artifacts.
- **Release** (GitHub release published): checks that the tag (e.g. `v1.2.3`) matches `package.json`, runs all checks, builds, and publishes to npm through trusted publishing. Pre-releases are published under the `next` tag.

## Code quality and pre-commit hooks

Pre-commit hooks use [Husky](https://typicode.github.io/husky/) and are installed automatically by `npm install` (through the `prepare` script). Each commit runs:

1. **lint-staged** on staged files only: [oxlint](https://oxc.rs/docs/guide/usage/linter) (`--fix`, warnings fail the commit) and [Prettier](https://prettier.io/) (`--write`). Fixes are staged automatically.
2. `npm run typecheck` for the library and the demo.
3. `npm test`.

The same checks can be run manually:

```sh
npm run lint          # oxlint (lint:fix to auto-fix)
npm run format:check  # prettier (format to rewrite)
```

oxlint is used instead of ESLint because typescript-eslint doesn't support TypeScript 7 yet. Use `git commit --no-verify` to bypass the hook in an emergency.

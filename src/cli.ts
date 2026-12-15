#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readImage, readSpectrum, writeImage, writeSpectrum } from './io.js';
import { imageToSpectrum, spectrumToImage, visualizeSpectrum } from './spectrum.js';

/** Help text printed for `--help`, no arguments, or usage errors. */
const USAGE = `Usage:
  image-fft forward <image> <out.spec> [--gray] [--precision 32|64]
                    [--magnitude <mag.png>] [--phase <phase.png>]
      Convert an image to the spectral domain (2D FFT per channel).

  image-fft inverse <in.spec> <image>
      Convert a .spec spectrum back into an image (inverse 2D FFT).

  image-fft preview <in.spec> <out.png> [--mode magnitude|phase]
      Render a viewable, center-shifted visualization of a .spec file.

Options:
  --gray            Convert the input image to grayscale first
  --precision N     Store spectrum as float64 (default, lossless) or float32
  --magnitude FILE  Also write a log-magnitude visualization
  --phase FILE      Also write a phase visualization
  --mode MODE       Visualization mode for preview (default: magnitude)
  -h, --help        Show this help`;

/**
 * Entry point for the `image-fft` CLI.
 *
 * @param argv - Command-line arguments without the `node` and script path.
 * @throws On unknown commands, missing arguments, invalid options, or I/O errors.
 *   The caller prints the message and exits with code 1.
 */
async function main(argv: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      gray: { type: 'boolean', default: false },
      precision: { type: 'string', default: '64' },
      magnitude: { type: 'string' },
      phase: { type: 'string' },
      mode: { type: 'string', default: 'magnitude' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  const [command, input, output] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return;
  }
  if (!input || !output) throw new Error(`Missing arguments.\n\n${USAGE}`);

  switch (command) {
    case 'forward': {
      const precision = Number(values.precision);
      if (precision !== 32 && precision !== 64) throw new Error('--precision must be 32 or 64');
      const image = await readImage(input, { grayscale: values.gray });
      const spectrum = imageToSpectrum(image);
      await writeSpectrum(spectrum, output, precision);
      if (values.magnitude)
        await writeImage(visualizeSpectrum(spectrum, 'magnitude'), values.magnitude);
      if (values.phase) await writeImage(visualizeSpectrum(spectrum, 'phase'), values.phase);
      console.log(`Wrote ${output} (${image.width}x${image.height}, ${image.channels} channel(s))`);
      break;
    }
    case 'inverse': {
      const spectrum = await readSpectrum(input);
      await writeImage(spectrumToImage(spectrum), output);
      console.log(`Wrote ${output} (${spectrum.width}x${spectrum.height})`);
      break;
    }
    case 'preview': {
      const mode = values.mode;
      if (mode !== 'magnitude' && mode !== 'phase')
        throw new Error('--mode must be magnitude or phase');
      await writeImage(visualizeSpectrum(await readSpectrum(input), mode), output);
      console.log(`Wrote ${output}`);
      break;
    }
    default:
      throw new Error(`Unknown command "${command}".\n\n${USAGE}`);
  }
}

main(process.argv.slice(2)).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

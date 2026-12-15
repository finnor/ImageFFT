import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset URLs so the build can be hosted from any sub-path (e.g. GitHub Pages).
  base: './',
  build: {
    outDir: 'dist-demo',
    emptyOutDir: true,
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'text-summary', 'html'],
    },
  },
});

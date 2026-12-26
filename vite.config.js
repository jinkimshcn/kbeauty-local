import { defineConfig } from 'vite';

// Relative base: built asset URLs are "./assets/...", so the same dist/ works
// when served from the domain root (local preview) and from a GitHub Pages
// project subpath such as /kbeauty-local/.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
    // Avoid the modulepreload polyfill's same-origin fetch(), which CSP connect-src 'none' would block.
    modulePreload: { polyfill: false },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});

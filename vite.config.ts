import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base keeps every asset working on GitHub Pages project sites,
// custom domains and local preview without changing the build.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});

import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// A static build: `npm run build` writes a self-contained site to dist/. Asset URLs are relative,
// so it works from any folder, such as the GitHub Pages project path /visualizers/.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: { target: 'es2022' },
});

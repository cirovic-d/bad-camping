import { defineConfig } from 'vite';
import { GAME_TITLE } from './src/config.js';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { host: '127.0.0.1' },
  plugins: [{ name: 'title', transformIndexHtml: (html) => html.replaceAll('%TITLE%', GAME_TITLE) }],
});

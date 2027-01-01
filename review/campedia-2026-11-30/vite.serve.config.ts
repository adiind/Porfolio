import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  cacheDir: '/tmp/campedia-2026-11-30-vite',
  build: {
    rollupOptions: {
      input: fileURLToPath(new URL('./index.html', import.meta.url)),
    },
  },
});

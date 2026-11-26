import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Alles (JS + CSS) wird in dist/index.html eingebettet. Dadurch läuft die
// Seite auch per Doppelklick (file://) ohne Webserver. config.js und
// assets/fotos werden aus /public unverändert daneben kopiert und bleiben editierbar.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 2000 },
});

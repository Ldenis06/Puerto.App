import { readFileSync,writeFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    // GitHub Pages publishes this project below /Puerto.App/.
    // BASE_PATH keeps local development at / and lets the deployment set that
    // public path without hard-coding a GitHub account name.
    base: process.env.BASE_PATH ?? '/',
    build: { rollupOptions: { input: ['index.html', 'turnos.html'] } },
    plugins: [react(), tailwindcss(), {
      name:'puerto-offline',
      apply:'build',
      writeBundle(options,bundle){
        const target=path.join(options.dir!, 'sw.js');
        const assets=Object.keys(bundle).filter(name=>name.startsWith('assets/'));
        const worker=readFileSync('public/sw.js','utf8').replace('[/* PRECACHE */]',JSON.stringify(assets));
        writeFileSync(target,worker);
      }
    }],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

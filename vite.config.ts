import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages serves project sites below /<repository-name>/.
  // Local development and other root-domain hosts keep the normal / base.
  base: process.env.GITHUB_PAGES === 'true' ? '/Blackglass/' : '/',
  plugins: [react()],
  server: { host: '0.0.0.0' },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
      },
    },
  },
});

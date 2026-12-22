import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0' },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        lab: 'lab.html',
        admin: 'admin.html',
        modern: 'modern.html',
      },
    },
  },
});

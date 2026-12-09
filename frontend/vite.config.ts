import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiPort = process.env.API_PORT ?? '8000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    open: process.env.ACCOUNTABLE_OPEN !== '0',
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
});

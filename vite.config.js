import { defineConfig } from 'vite';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import react from '@vitejs/plugin-react';

// Read base path from environment variable, default to production path
const base = process.env.VITE_BASE_PATH || '/';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    ViteImageOptimizer({
      png: {
        quality: 100,
      },
      jpg: {
        quality: 80,
      },
      tiff: {
        quality: 80,
      },
    }),
  ],
  base: base,
  test: {
    environment: 'node',
  },
  server: {
    port: 5173,
    host: true,
    // Add CORS handling for development
    cors: true,
    // Proxy configuration to avoid CORS issues with Mapbox
    proxy: {
      '/mapbox-api': {
        target: 'https://api.mapbox.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/mapbox-api/, ''),
      },
    },
  },
  optimizeDeps: {
    // Ensure mapbox-gl is properly pre-bundled
    include: ['mapbox-gl'],
  },
});

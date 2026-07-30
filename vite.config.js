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
  build: {
    rollupOptions: {
      output: {
        // Split the big third-party libs out of the entry chunk so they cache
        // independently of app code — a src/ change no longer invalidates all of them.
        manualChunks: {
          'vendor-mapbox': ['mapbox-gl', '@mapbox/mapbox-gl-draw'],
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-mui': [
            '@mui/material',
            '@mui/icons-material',
            '@emotion/react',
            '@emotion/styled',
          ],
          'vendor-d3': ['d3', 'd3-scale-chromatic'],
          'vendor-turf': ['@turf/area', '@turf/bbox', '@turf/boolean-intersects'],
        },
      },
    },
  },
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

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
        // Matched by path: the object form also pulls shared helpers into these
        // chunks, which made every page load Mapbox.
        manualChunks: (id) => {
          // Rollup's CommonJS interop and Vite's preload helpers, needed by every page
          if (id.includes('commonjsHelpers') || id.includes('vite/preload-helper')) {
            return 'vendor-react';
          }
          const match = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id);
          if (!match) return undefined;
          const pkg = match[1];
          // Mapbox's ESM build loads its optional modules on demand; only its
          // entry and core go in the vendor chunk
          if (pkg === 'mapbox-gl') {
            return /\/esm\/(mapbox-gl|core|shared)\.js$/.test(id) ? 'vendor-mapbox' : undefined;
          }
          if (pkg.startsWith('@mapbox/')) return 'vendor-mapbox';
          if (/^(react|react-dom|react-router|react-router-dom|scheduler)$/.test(pkg)) {
            return 'vendor-react';
          }
          if (pkg.startsWith('@mui/') || pkg.startsWith('@emotion/')) return 'vendor-mui';
          if (pkg === 'd3' || pkg.startsWith('d3-')) return 'vendor-d3';
          if (pkg.startsWith('@turf/')) return 'vendor-turf';
          return undefined;
        },
      },
    },
  },
  // Mapbox's ESM worker imports its shared chunk, so it must be a module worker
  worker: { format: 'es' },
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
    include: ['mapbox-gl/esm'],
  },
});

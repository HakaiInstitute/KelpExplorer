import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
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
    rolldownOptions: {
      output: {
        // Split the big third-party libs out of the entry chunk so they cache
        // independently of app code — a src/ change no longer invalidates all of them.
        // Higher priority claims a module first.
        codeSplitting: {
          groups: [
            {
              // Mapbox's ESM build loads its optional modules on demand; only its
              // entry and core go in the vendor chunk
              name: 'vendor-mapbox',
              test: /node_modules[\\/](mapbox-gl[\\/]dist[\\/]esm[\\/](mapbox-gl|core|shared)\.js$|@mapbox[\\/])/,
              priority: 20,
            },
            {
              // Also Vite's preload helper, which every page needs; left unclaimed
              // it lands in vendor-mapbox and drags that onto every page
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]|vite\/preload-helper/,
              priority: 30,
            },
            { name: 'vendor-mui', test: /node_modules[\\/]@(mui|emotion)[\\/]/, priority: 10 },
            { name: 'vendor-d3', test: /node_modules[\\/]d3(-[^\\/]+)?[\\/]/, priority: 10 },
            { name: 'vendor-turf', test: /node_modules[\\/]@turf[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  // Mapbox's ESM worker imports its shared chunk, so it must be a module worker
  worker: { format: 'es' },
  test: {
    environment: 'node',
    exclude: [...configDefaults.exclude, '.claude/worktrees/**'],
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

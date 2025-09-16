import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/kelp-explorer/', // Replace 'kelp-explorer' with your repo name if different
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
})

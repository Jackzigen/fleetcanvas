import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@xyflow')) return 'xyflow';
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/lucide-react')) {
            return 'motion';
          }
          return undefined;
        }
      }
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true
      },
      '/events': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true
      },
      '/ws': {
        target: 'ws://127.0.0.1:4321',
        ws: true,
        changeOrigin: true
      }
    }
  }
});

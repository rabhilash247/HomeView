import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  // Pre-bundle the 3D stack up front so opening Community Share never triggers a
  // mid-session dep re-optimisation (which makes Safari fail with
  // "Importing a module script failed" for the lazily-loaded 3D scene chunk).
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      '@react-three/drei',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
    ],
  },
  server: {
    port: 1803,
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
  },
});

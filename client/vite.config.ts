/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'offline.html'],
      manifest: {
        name: 'GateFlow — Visitor Management',
        short_name: 'GateFlow',
        description: 'Smarter visitor experiences. Safer workplaces.',
        theme_color: '#174C34',
        background_color: '#F7F7F3',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Register visitor', url: '/app/visitors/new' },
          { name: 'Reception desk', url: '/app/desk' },
          { name: 'Entrance kiosk', url: '/kiosk' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Heavy, rarely-needed chunks are cached on first use instead of precached.
        globIgnores: ['**/three-*.js', '**/jspdf*.js', '**/html2canvas*.js', '**/purify.es-*.js', '**/SecurityEmblemScene-*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/(three|jspdf|html2canvas|purify|SecurityEmblemScene)/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'gateflow-lazy-chunks', expiration: { maxEntries: 20, maxAgeSeconds: 30 * 86400 } },
          },
          {
            // API calls are never served from cache for writes; reads use network-first.
            urlPattern: ({ url, request }) => url.pathname.startsWith('/api/') && request.method === 'GET',
            handler: 'NetworkFirst',
            options: { cacheName: 'gateflow-api', networkTimeoutSeconds: 6, expiration: { maxEntries: 80, maxAgeSeconds: 300 } },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } },
  },
  build: {
    // three.js is ~1 MB but only lazy-loaded on the login brand panel (desktop, WebGL, motion allowed)
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          mui: ['@mui/material', '@emotion/react', '@emotion/styled'],
          charts: ['recharts'],
          three: ['three', '@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});

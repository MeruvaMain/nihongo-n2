/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  root: 'app',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Nihongo N2 – 60 phút mỗi ngày',
        short_name: 'N2',
        description: 'Lộ trình N2 29 tuần, 60 phút mỗi ngày',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#111318',
        theme_color: '#c2410c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json}'],
        // ~1.800 hình nét KanjiVG: không tải trước, lưu dần khi mở (dùng được offline sau lần xem đầu)
        globIgnores: ['kanjivg/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [{ urlPattern: /\/kanjivg\/.*\.svg$/, handler: 'CacheFirst', options: { cacheName: 'kanjivg', expiration: { maxEntries: 2500 } } }],
        navigateFallback: 'index.html'
      }
    })
  ],
  test: { root: '.', include: ['app/src/**/*.test.ts', 'scripts/**/*.test.ts'] }
});

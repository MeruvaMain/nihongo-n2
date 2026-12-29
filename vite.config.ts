/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Hàng rào của trình duyệt (CSP): chỉ chạy mã của chính app, chỉ gửi dữ liệu về app và đúng dự án Supabase của app.
 * Lỡ có mã lạ lọt vào trang thì cũng không gửi được dữ liệu người dùng đi nơi khác.
 */
function csp(cloud = ''): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    `connect-src 'self' ${cloud && new URL(cloud).origin}`.trim(),
    "form-action 'none'",
    "base-uri 'none'"
  ].join('; ');
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
  };
}

/** Mọi thứ trong bản dựng đều công khai, nên chỉ nhận Publishable key. Lỡ dán Secret key thì dừng, không dựng. */
function publicKeyOnly(key = '') {
  if (key.trim() && !key.trim().startsWith('sb_publishable_')) throw new Error('VITE_SUPABASE_KEY trong .env không phải Publishable key (sb_publishable_…). Dừng để không làm lộ key bí mật.');
}

export default defineConfig(({ mode }) => {
  publicKeyOnly(loadEnv(mode, '.').VITE_SUPABASE_KEY);
  return {
  root: 'app',
  envDir: '..', // .env nằm ở thư mục gốc
  base: './',
  build: { outDir: '../dist', emptyOutDir: true },
  plugins: [
    csp(loadEnv(mode, '.').VITE_SUPABASE_URL),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Nihongo N3 → N1',
        short_name: 'N2',
        description: 'Học tiếng Nhật từ N3 tới N1 hoặc tiếng Trung HSK 1, mỗi ngày 15 phút',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#111318',
        theme_color: '#c2410c',
        // giữ biểu tượng app để mở nhanh
        shortcuts: [
          { name: 'Tiếng Nhật', url: './#/ja', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Tiếng Trung', url: './#/zh', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] }
        ],
        // Android: bôi đen chữ ở app khác → Chia sẻ → app này để tra
        share_target: { action: './', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json}', 'scenes/*-{s,map}.webp'],
        // ~1.800 hình nét KanjiVG: không tải trước, lưu dần khi mở (dùng được offline sau lần xem đầu)
        globIgnores: ['kanjivg/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          // ảnh nét của khung cảnh: xem lần đầu thì lưu lại, ảnh nhỏ đã tải trước nên mất mạng vẫn có cảnh
          { urlPattern: /\/scenes\/.*\.webp$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'scenes' } },
          { urlPattern: /\/kanjivg\/.*\.svg$/, handler: 'CacheFirst', options: { cacheName: 'kanjivg', expiration: { maxEntries: 2500 } } },
          // từ điển Trung–Anh ~3 MB: chỉ tải khi mở trang Tra từ, sau đó dùng được khi mất mạng
          { urlPattern: /\/data\/zh\/dict\.txt$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'zh-dict' } }
        ],
        navigateFallback: 'index.html'
      }
    })
  ],
  test: { root: '.', include: ['app/src/**/*.test.ts', 'scripts/**/*.test.ts'] }
};
});

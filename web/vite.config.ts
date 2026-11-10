import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import solid from 'vite-plugin-solid';

const APP_NAME = process.env.VITE_APP_NAME ?? 'Pick a Flick';

export default defineConfig({
  plugins: [
    solid(),
    VitePWA({
      registerType: 'autoUpdate',
      // The icons in public/ are not hashed, so name them for precaching.
      includeAssets: ['favicon.ico', 'favicon.svg', 'favicon-*.png', 'apple-touch-icon.png'],
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'Pick a movie together: everyone votes until you all agree.',
        start_url: '/',
        display: 'standalone',
        // The icon's own background, so the splash screen matches it.
        background_color: '#131415',
        theme_color: '#06060a',
        icons: [
          { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Never cache the API: Sessions are live.
        navigateFallbackDenylist: [/^\/api\//],
        // The Japanese and Korean font stylesheets load only for those
        // languages, so they are cached on use instead of precached.
        globIgnores: ['**/fonts-*.css'],
        // Fonts (files per script) and artwork (a file per screen, format and
        // size): keep the ones a device has used, so the app works offline
        // without precaching every variant. A Japanese or Korean page uses
        // dozens of font slices, so fonts get their own cache and can't push
        // the artwork out.
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(fonts-.+\.css|.+\.woff2?)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 200 } },
          },
          {
            urlPattern: /\/assets\/.+\.(avif|webp)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
  server: {
    // UI labels live in /locales at the repo root, shared with the iOS app.
    fs: { allow: ['.', '../locales'] },
    // In production nginx (web/nginx.conf) sends /api/* to the API; locally Vite does the same.
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['test/setup.ts'],
  },
});

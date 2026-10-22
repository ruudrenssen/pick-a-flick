import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import solid from 'vite-plugin-solid';

const APP_NAME = process.env.VITE_APP_NAME ?? 'Pick a Flick';

export default defineConfig({
  plugins: [
    solid(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'Pick a movie together: everyone votes until you all agree.',
        start_url: '/',
        display: 'standalone',
        background_color: '#06060a',
        theme_color: '#06060a',
        // Icons arrive with the artwork.
        icons: [],
      },
      workbox: {
        // Never cache the API: Sessions are live.
        navigateFallbackDenylist: [/^\/api\//],
        // Fonts (a file per script) and artwork (a file per screen, format and
        // size): keep the ones a device has used, so the app works offline
        // without precaching every variant.
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.+\.(woff2?|avif|webp)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
  server: {
    // In production Caddy sends /api/* to the API; locally Vite does the same.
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

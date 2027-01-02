import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

const isGhPages = process.env.DEPLOY_TARGET === 'gh-pages';
const base = isGhPages ? '/project-kaizen-fitness/' : '/';

function ghPages404Plugin(): Plugin {
  return {
    name: 'gh-pages-404',
    apply: 'build',
    closeBundle() {
      if (!isGhPages) return;
      const distDir = resolve(import.meta.dirname, 'dist');
      const indexFile = resolve(distDir, 'index.html');
      const notFoundFile = resolve(distDir, '404.html');
      if (existsSync(indexFile)) {
        copyFileSync(indexFile, notFoundFile);
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'Kaizen — Fitness & Workout Planner',
        short_name: 'Kaizen',
        description: 'Offline-first fitness, workout planner, and body tracker',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#07140d',
        background_color: '#07140d',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Keep precache lean: exclude the ~18MB exercise GIF library and cache at runtime instead
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        globIgnores: ['exercises/**'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/exercises\/.*\.gif$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'kaizen-exercise-gifs',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'kaizen-map-tiles',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
    ghPages404Plugin(),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});

// @ts-check
import { defineConfig } from 'astro/config';
import AstroPWA from '@vite-pwa/astro';

// Sajt se objavljuje na GitHub Pages: https://markodjuric2003.github.io/Srpski-pesnici/
// Ako se repozitorijum zove drugačije, promeni BAZA ispod (i ništa drugo).
const BAZA = '/Srpski-pesnici';

export default defineConfig({
  site: 'https://markodjuric2003.github.io',
  base: BAZA,
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  devToolbar: {
    enabled: false,
  },
  integrations: [
    // PWA: sajt može da se instalira na telefon i radi bez interneta.
    AstroPWA({
      base: BAZA + '/',
      scope: BAZA + '/',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: BAZA + '/',
        name: 'Српска поезија од барока до авангарде',
        short_name: 'Српска поезија',
        description: 'Песници, песме, временска линија, мапа и квиз о српској поезији од барока до авангарде.',
        lang: 'sr-Cyrl',
        dir: 'ltr',
        start_url: BAZA + '/',
        scope: BAZA + '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#fbf7ee',
        theme_color: '#fbf7ee',
        categories: ['education', 'books'],
        icons: [
          { src: 'ikonica-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikonica-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'ikonica-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Sve strane, podaci (pretraga, kviz) i fontovi se čuvaju za rad bez interneta.
        globPatterns: ['**/*.{html,js,css,json,svg,png,woff2,webmanifest}'],
        // Fontovi samo za ćirilicu i latinicu (bez grčkog, vijetnamskog i sl.).
        globIgnores: ['**/*{greek,vietnamese,math,symbols}*'],
        // Strane sa filterima u adresi (?tema=…) su iste strane, pa se parametri zanemaruju pri traženju u kešu.
        ignoreURLParametersMatching: [/.*/],
        // Strana koja nije sačuvana, a nema interneta → poruka „Нема интернета“.
        navigateFallback: BAZA + '/van-mreze/index.html',
        navigateFallbackDenylist: [/\/podaci\//],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Pločice mape (OpenStreetMap): čuvaju se one koje su već viđene.
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mapa-plocice',
              expiration: { maxEntries: 600, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});

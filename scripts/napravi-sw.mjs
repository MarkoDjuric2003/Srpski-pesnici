/**
 * Service worker za rad bez interneta (PWA), pravi se posle `astro build` (Workbox).
 * Čuva sve strane (HTML), podatke za pretragu i kviz, skripte, stilove, ikonice i fontove za ćirilicu i latinicu.
 * Pločice mape se čuvaju tek kad se vide (najviše 600, 30 dana).
 */
import { generateSW } from 'workbox-build';

const BAZA = '/Srpski-pesnici';

const { count, size, warnings } = await generateSW({
  globDirectory: 'dist',
  swDest: 'dist/sw.js',
  globPatterns: ['**/*.{html,js,css,json,svg,png,woff2,webmanifest}'],
  globIgnores: ['sw.js', 'workbox-*.js', '**/*{greek,vietnamese,math,symbols}*'],
  // „pesme/index.html“ odgovara i adresi „/pesme/“, a parametri (?tema=…) se zanemaruju.
  directoryIndex: 'index.html',
  ignoreURLParametersMatching: [/.*/],
  // Strana koja nije sačuvana, a nema interneta → „Страница није доступна“.
  navigateFallback: `${BAZA}/van-mreze/index.html`,
  navigateFallbackDenylist: [/\/podaci\//],
  maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
  cleanupOutdatedCaches: true,
  skipWaiting: true,
  clientsClaim: true,
  inlineWorkboxRuntime: true,
  sourcemap: false,
  mode: 'production',
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Terrain_Base\//,
      handler: 'CacheFirst',
      options: {
        cacheName: 'mapa-plocice',
        expiration: { maxEntries: 600, maxAgeSeconds: 30 * 24 * 60 * 60 },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
  ],
});
for (const w of warnings) console.warn('Workbox:', w);
console.log(`Service worker: ${count} фајлова, ${(size / 1024 / 1024).toFixed(1)} MB за рад без интернета.`);

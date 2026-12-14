// @ts-check
import { defineConfig } from 'astro/config';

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
});

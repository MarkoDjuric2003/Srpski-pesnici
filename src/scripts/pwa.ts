/** Registracija service worker-a (PWA): sajt se čuva na uređaju i radi bez interneta; nova verzija se preuzima sama. */
import { registerSW } from 'virtual:pwa-register';

// Registracija posle učitavanja strane (ne takmiči se sa prvim prikazom).
if ('serviceWorker' in navigator) registerSW({ immediate: false });

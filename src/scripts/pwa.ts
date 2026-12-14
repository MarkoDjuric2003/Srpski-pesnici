/**
 * Registracija service worker-a (PWA): sajt se čuva na uređaju i radi bez interneta.
 * Registruje se posle učitavanja strane, da ne usporava prvi prikaz. Nova verzija se preuzima sama.
 */
if ('serviceWorker' in navigator) {
  const baza = (import.meta.env.BASE_URL ?? '/').replace(/\/?$/, '/');
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(baza + 'sw.js', { scope: baza }).catch(() => {
      /* npr. privatni režim ili pregledač bez podrške: sajt radi i bez toga */
    });
  });
}

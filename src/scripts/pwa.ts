/**
 * Registracija service worker-a (PWA): sajt se čuva na uređaju i radi bez interneta.
 * Registruje se posle učitavanja strane, da ne usporava prvi prikaz. Nova verzija se preuzima sama.
 * Kad stigne nova verzija sajta, strana se jednom sama osveži, da se odmah vidi novo (a ne tek pri sledećoj poseti).
 */
if ('serviceWorker' in navigator) {
  const baza = (import.meta.env.BASE_URL ?? '/').replace(/\/?$/, '/');
  // Ako je stranu već kontrolisao stari service worker, promena kontrolora znači da je stigla nova verzija.
  const imaoStari = Boolean(navigator.serviceWorker.controller);
  let osvezeno = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!imaoStari || osvezeno) return;
    osvezeno = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(baza + 'sw.js', { scope: baza })
      .then((r) => r.update())
      .catch(() => {
        /* npr. privatni režim ili pregledač bez podrške: sajt radi i bez toga */
      });
  });
}

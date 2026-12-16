/**
 * Otkrivanje pri skrolovanju: kad deo strane prvi put dođe na ekran,
 * linija ispod naslova se iscrta, mrlja boje se razlije, a stihovi se pojave jedan po jedan.
 * Skriva se samo ono što postoji pri učitavanju; ko je u sistemu uključio „smanji pokrete“
 * vidi sve odmah, bez efekata.
 */
const CILJEVI = ['main h2:not(.bez-crte)', '.strofa', '.mrlja', '.crtez', 'main .kartica', '[data-otkrij]'].join(',');

function pokreni(): void {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const posmatrac = new IntersectionObserver(
    (unosi) => {
      for (const u of unosi) {
        if (!u.isIntersecting) continue;
        u.target.classList.add('vidljivo');
        posmatrac.unobserve(u.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  for (const el of document.querySelectorAll<HTMLElement | SVGElement>(CILJEVI)) {
    // Kartica u kartici: otkriva se samo spoljna.
    if (el.matches('main .kartica') && el.parentElement?.closest('.kartica')) continue;
    if (el.classList.contains('strofa')) {
      el.querySelectorAll<HTMLElement>('.stih').forEach((s, i) => s.style.setProperty('--i', String(Math.min(i, 12))));
    }
    el.classList.add('ceka');
    posmatrac.observe(el);
  }
}

pokreni();

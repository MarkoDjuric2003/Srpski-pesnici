/**
 * Prelaz između strana: pamti gde je kliknuto i kakva je odredišna strana,
 * pa nova strana (vidi skriptu u <head> u Osnova.astro) zna odakle da se razlije
 * i koji prelaz da pusti. Na klik na vezu ostaje i mala kap mastila.
 */
function vrstaPrelaza(putanja: string): string {
  const baza = document.documentElement.dataset.baza ?? '/';
  const p = putanja.startsWith(baza) ? putanja.slice(baza.length - (baza.endsWith('/') ? 1 : 0)) : putanja;
  if (/^\/pesme\/[^/]+\/[^/]+\/?$/.test(p)) return 'list';
  if (/^\/linija\/?$/.test(p)) return 'cetkica';
  return 'kap';
}

const mirno = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | SVGAElement | null;
  if (!a) return;
  const href = a instanceof SVGAElement ? a.href.baseVal : a.href;
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || (a as HTMLAnchorElement).target === '_blank' || a.hasAttribute('download')) return;
  if (url.pathname === location.pathname && url.hash) return;
  try {
    sessionStorage.setItem(
      'prelaz',
      JSON.stringify({ x: (e.clientX / innerWidth) * 100, y: (e.clientY / innerHeight) * 100, v: vrstaPrelaza(url.pathname), t: Date.now() }),
    );
  } catch {
    /* privatni režim: prelaz ide iz sredine */
  }
  if (!mirno && e.clientX) {
    const kap = document.createElement('span');
    kap.className = 'kap-mastila';
    kap.style.left = `${e.clientX}px`;
    kap.style.top = `${e.clientY}px`;
    document.body.append(kap);
    setTimeout(() => kap.remove(), 900);
  }
});

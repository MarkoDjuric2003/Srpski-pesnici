/**
 * Prekidač pisma u pregledaču.
 * Stranice su napravljene ćirilicom; kad korisnik izabere LAT, preslovljavaju se
 * tekstualni čvorovi i neki atributi. Izbor se pamti u localStorage („pismo“).
 * Sadržaj koji se kasnije doda (ostrva, rezultati pretrage) preslovljava se automatski.
 */
import { uLatinicu, imaCirilice } from '../lib/pismo';

type Pismo = 'cir' | 'lat';

const KLJUC = 'pismo';
const ATRIBUTI = ['placeholder', 'aria-label', 'title', 'alt'] as const;
const PRESKOCI = 'script, style, noscript, textarea, code, pre[data-pismo-izvorno], [data-pismo-izvorno]';

/** Originalni (ćirilični) tekst svakog čvora koji je preslovljen, i latinica koju smo upisali. */
const originali = new WeakMap<Text, { cir: string; lat: string }>();
const preslovljeniCvorovi = new Set<Text>();

function ucitajPismo(): Pismo {
  try {
    return localStorage.getItem(KLJUC) === 'lat' ? 'lat' : 'cir';
  } catch {
    return 'cir';
  }
}

function sacuvajPismo(p: Pismo): void {
  try {
    localStorage.setItem(KLJUC, p);
  } catch {
    /* privatni režim: izbor važi samo za ovu stranicu */
  }
}

let trenutno: Pismo = ucitajPismo();

function preskoci(el: Element | null): boolean {
  return !!el && !!el.closest(PRESKOCI);
}

function preslovi(cvor: Text): void {
  const postojeci = originali.get(cvor);
  if (postojeci && cvor.data === postojeci.lat) return; // već preslovljen
  const tekst = cvor.data;
  if (!imaCirilice(tekst)) return;
  if (preskoci(cvor.parentElement)) return;
  const lat = uLatinicu(tekst);
  originali.set(cvor, { cir: tekst, lat });
  preslovljeniCvorovi.add(cvor);
  cvor.data = lat;
}

function vrati(cvor: Text): void {
  const o = originali.get(cvor);
  if (o && cvor.data === o.lat) cvor.data = o.cir;
  originali.delete(cvor);
  preslovljeniCvorovi.delete(cvor);
}

function presloviAtribute(el: Element, ka: Pismo): void {
  if (preskoci(el)) return;
  for (const a of ATRIBUTI) {
    const sacuvan = el.getAttribute(`data-cir-${a}`);
    if (ka === 'lat') {
      const v = el.getAttribute(a);
      if (v && imaCirilice(v)) {
        el.setAttribute(`data-cir-${a}`, v);
        el.setAttribute(a, uLatinicu(v));
      }
    } else if (sacuvan !== null) {
      el.setAttribute(a, sacuvan);
      el.removeAttribute(`data-cir-${a}`);
    }
  }
}

function obradiStablo(koren: Node, ka: Pismo): void {
  if (koren.nodeType === Node.TEXT_NODE) {
    if (ka === 'lat') preslovi(koren as Text);
    return;
  }
  if (!(koren instanceof Element || koren instanceof Document || koren instanceof DocumentFragment)) return;
  const setac = document.createTreeWalker(koren, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  if (koren instanceof Element) presloviAtribute(koren, ka);
  let n: Node | null;
  while ((n = setac.nextNode())) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (ka === 'lat') preslovi(n as Text);
    } else {
      presloviAtribute(n as Element, ka);
    }
  }
}

let naslovCir = document.title;

function primeni(ka: Pismo): void {
  posmatrac.disconnect();
  if (ka === 'lat') {
    obradiStablo(document.body, 'lat');
    naslovCir = document.title;
    document.title = uLatinicu(naslovCir);
    document.documentElement.lang = 'sr-Latn';
  } else {
    for (const c of Array.from(preslovljeniCvorovi)) vrati(c);
    obradiStablo(document.body, 'cir');
    if (imaCirilice(naslovCir)) document.title = naslovCir;
    document.documentElement.lang = 'sr-Cyrl';
  }
  document.documentElement.dataset.pismo = ka;
  for (const dugme of document.querySelectorAll<HTMLButtonElement>('[data-pismo-izbor]')) {
    dugme.setAttribute('aria-pressed', String(dugme.dataset.pismoIzbor === ka));
  }
  posmatraj();
  document.dispatchEvent(new CustomEvent('pismo:promena', { detail: { pismo: ka } }));
}

const posmatrac = new MutationObserver((promene) => {
  if (trenutno !== 'lat') return;
  posmatrac.disconnect();
  for (const p of promene) {
    if (p.type === 'characterData') {
      preslovi(p.target as Text);
    } else if (p.type === 'attributes') {
      presloviAtribute(p.target as Element, 'lat');
    } else {
      p.addedNodes.forEach((n) => obradiStablo(n, 'lat'));
    }
  }
  posmatraj();
});

function posmatraj(): void {
  posmatrac.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATRIBUTI],
  });
}

/** Za ostrva: trenutno pismo i funkcija za tekst koji se ne ubacuje u DOM (npr. SVG title). */
declare global {
  interface Window {
    pismo: { trenutno: () => Pismo; tekst: (s: string) => string };
  }
}
window.pismo = {
  trenutno: () => trenutno,
  tekst: (s: string) => (trenutno === 'lat' ? uLatinicu(s) : s),
};

document.addEventListener('click', (e) => {
  const dugme = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-pismo-izbor]');
  if (!dugme) return;
  const ka = dugme.dataset.pismoIzbor === 'lat' ? 'lat' : 'cir';
  if (ka === trenutno) return;
  trenutno = ka;
  sacuvajPismo(ka);
  primeni(ka);
});

// Promena u drugoj kartici pregledača.
window.addEventListener('storage', (e) => {
  if (e.key !== KLJUC) return;
  const ka = ucitajPismo();
  if (ka !== trenutno) {
    trenutno = ka;
    primeni(ka);
  }
});

primeni(trenutno);
document.documentElement.classList.remove('pismo-ceka');

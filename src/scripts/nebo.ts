/**
 * Nebo pesnika: fenjer prati miš i budi zvezde u blizini, sazvežđe najbliže zvezde zasvetli,
 * a klik na zvezdu otvara karticu sa stihom (drugi klik vodi na stranicu pesnika).
 */
interface PodaciZvezde {
  i: string;
  g: string;
  e: string;
  n: number;
  h: string;
  p: { href: string; naslov: string; stihovi: string[] } | null;
}

const nebo = document.querySelector<HTMLElement>('[data-nebo]');
if (nebo) pokreni(nebo);

function esc(t: string): string {
  return t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function pokreni(nebo: HTMLElement) {
  const podaci = JSON.parse(document.getElementById('nebo-podaci')!.textContent!) as Record<string, PodaciZvezde>;
  const zvezde = [...nebo.querySelectorAll<SVGAElement>('.zvezda')];
  const linije = [...nebo.querySelectorAll<SVGPathElement>('.nebo__linije path')];
  const natpisi = [...nebo.querySelectorAll<SVGTextElement>('.nebo__natpisi text')];
  const oblaci = [...nebo.querySelectorAll<SVGSVGElement>('.nebo__oblak')];
  const svetlo = nebo.querySelector<HTMLElement>('.nebo__svetlo')!;
  const kartica = nebo.querySelector<HTMLElement>('#nebo-kartica')!;
  const mirno = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let izabrana: SVGAElement | null = null;

  if (!mirno) nebo.classList.add('pali');
  pokreniTelefon(nebo);

  function osvetliEpohu(epoha: string | null) {
    for (const l of linije) l.classList.toggle('svetli', l.dataset.epoha === epoha);
    for (const t of natpisi) t.classList.toggle('svetli', t.dataset.epoha === epoha);
    oblaci.forEach((o) => (o.style.opacity = epoha && o.dataset.epoha === epoha ? '0.38' : ''));
  }

  // Fenjer: samo za miš (na dodir nema lebdenja).
  let ceka = false;
  nebo.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || ceka) return;
    ceka = true;
    requestAnimationFrame(() => {
      ceka = false;
      const okvir = nebo.getBoundingClientRect();
      svetlo.style.setProperty('--mx', `${e.clientX - okvir.left}px`);
      svetlo.style.setProperty('--my', `${e.clientY - okvir.top}px`);
      let najbliza: SVGAElement | null = null;
      let min = Infinity;
      for (const z of zvezde) {
        const r = z.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY);
        z.classList.toggle('blizu', d < 110);
        if (d < min) {
          min = d;
          najbliza = z;
        }
      }
      if (!izabrana) osvetliEpohu(najbliza && min < 220 ? najbliza.dataset.epoha! : null);
    });
  });
  nebo.addEventListener('pointerleave', () => {
    svetlo.style.removeProperty('--mx');
    svetlo.style.removeProperty('--my');
    zvezde.forEach((z) => z.classList.remove('blizu'));
    if (!izabrana) osvetliEpohu(null);
  });

  function zatvori() {
    izabrana?.classList.remove('izabrana');
    izabrana = null;
    kartica.hidden = true;
    osvetliEpohu(null);
  }

  function otvori(z: SVGAElement) {
    const d = podaci[z.dataset.id!];
    if (!d) return;
    izabrana?.classList.remove('izabrana');
    izabrana = z;
    z.classList.add('izabrana');
    osvetliEpohu(z.dataset.epoha!);
    const stih = d.p?.stihovi.length ? `<p class="nk-stih">${d.p.stihovi.map(esc).join('<br>')}</p>` : '';
    kartica.innerHTML = `
      <button type="button" class="nk-zatvori" aria-label="Затвори">×</button>
      <h2>${esc(d.i)}</h2>
      <p class="nk-opis">${esc(d.g)} · ${esc(d.e.toLowerCase())}${d.n ? ` · ${d.n} ${d.n === 1 ? 'песма' : d.n < 5 ? 'песме' : 'песама'}` : ''}</p>
      ${stih}
      <p class="nk-veze"><a href="${d.h}">О песнику</a>${d.p ? `<a href="${d.p.href}">„${esc(d.p.naslov)}“</a>` : ''}</p>`;
    kartica.hidden = false;
    kartica.querySelector('.nk-zatvori')!.addEventListener('click', zatvori);
  }

  for (const z of zvezde) {
    z.addEventListener('click', (e) => {
      // Prvi klik otvara karticu, drugi (na istu zvezdu) vodi na stranicu pesnika.
      if (izabrana === z) return;
      e.preventDefault();
      otvori(z);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && izabrana) zatvori();
  });
  document.addEventListener('click', (e) => {
    if (izabrana && !(e.target as Element).closest('.zvezda, #nebo-kartica')) zatvori();
  });
}

/** Telefon: jedno sazvežđe po ekranu; prevlačenje, strelice i zvezdice ispod vode na drugu epohu. */
function pokreniTelefon(nebo: HTMLElement) {
  const traka = nebo.querySelector<HTMLElement>('.nt__traka');
  const nav = nebo.querySelector<HTMLElement>('.nt__nav');
  if (!traka || !nav) return;
  const strane = [...traka.querySelectorAll<HTMLElement>('.nt__strana')];
  const tacke = [...nav.querySelectorAll<HTMLButtonElement>('[data-na]')];
  const [pre, posle] = ['pre', 'posle'].map((x) => nav.querySelector<HTMLButtonElement>(`[data-smer="${x}"]`)!);
  let sada = -1;

  function oznaci(i: number) {
    if (i === sada) return;
    sada = i;
    strane.forEach((s, k) => {
      s.classList.toggle('aktivna', k === i);
      s.inert = k !== i;
    });
    tacke.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    pre.style.visibility = i > 0 ? '' : 'hidden';
    posle.style.visibility = i < strane.length - 1 ? '' : 'hidden';
  }
  const idi = (i: number, ponasanje: ScrollBehavior = 'smooth') => {
    const s = strane[Math.max(0, Math.min(strane.length - 1, i))];
    traka.scrollTo({ left: s.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : ponasanje });
  };
  const izmeri = () => traka.clientWidth && oznaci(Math.round(traka.scrollLeft / traka.clientWidth));

  traka.addEventListener('scroll', izmeri, { passive: true });
  tacke.forEach((t, i) => t.addEventListener('click', () => idi(i)));
  pre.addEventListener('click', () => idi(sada - 1));
  posle.addEventListener('click', () => idi(sada + 1));

  // Počinje se od romantizma: ima najviše pesnika, a vidi se da postoji i pre i posle.
  const pocetna = Math.max(0, strane.findIndex((s) => s.dataset.epoha === 'romantizam'));
  // Na računaru je sakriveno (širina 0); ako se prozor suzi, namesti se tada.
  let sirina = 0;
  new ResizeObserver(() => {
    if (!traka.clientWidth || traka.clientWidth === sirina) return;
    sirina = traka.clientWidth;
    idi(sada < 0 ? pocetna : sada, 'instant');
    izmeri();
  }).observe(traka);
}

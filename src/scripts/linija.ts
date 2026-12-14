/**
 * Vremenska linija: svaki pesnik je traka od rođenja do smrti u boji epohe.
 * Redovi bez preklapanja (rasporediURedove), zum i pomeranje po x osi (d3-zoom),
 * šrafiran nesiguran početak/kraj, kartica pesnika na klik, filteri po epohi, temi i raspoloženju.
 * Stanje (epohe, teme, raspoloženja, vidljivi raspon godina) se čuva u URL-u.
 */
import { scaleLinear, type ScaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { podaci, uKlijent, esc } from './podaci';
import { rasporediURedove } from '../lib/pesnici';
import { izParametara, uParametre, filtrirajPesnike, type Filteri } from '../lib/filteri';
import type { KPesnik } from '../lib/tipovi';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN = 1580;
const MAX = 1960;
const VISINA_REDA = 25;
const VISINA_TRAKE = 19;
const VRH = 34; // prostor za osu
const SIRINA_SRAFURE = 9; // godina

const koren = document.querySelector<HTMLElement>('.linija');
if (koren) pokreni(koren);

function pokreni(koren: HTMLElement) {
  const d = podaci();
  const okvir = koren.querySelector<HTMLElement>('#svg-okvir')!;
  const kartica = koren.querySelector<HTMLElement>('#kartica')!;
  const raspon = koren.querySelector<HTMLElement>('#raspon')!;
  const prikazano = koren.querySelector<HTMLElement>('#prikazano')!;
  const trakaEpoha = koren.querySelector<HTMLElement>('#traka-epoha')!;
  const vezaMapa = koren.querySelector<HTMLAnchorElement>('#veza-mapa')!;
  const vezaPesme = koren.querySelector<HTMLAnchorElement>('#veza-pesme')!;

  const pocetni = izParametara(location.search);
  let f: Pick<Filteri, 'epoha' | 'tema' | 'rasp' | 'od' | 'do'> = {
    epoha: pocetni.epoha,
    tema: pocetni.tema,
    rasp: pocetni.rasp,
    od: null,
    do: null,
  };
  let izabran: string | null = null;

  const pesnici = d.pesnici;
  const redovi = rasporediURedove(
    pesnici.map((p) => ({ od: p.od, do: Math.max(p.do, p.od + 16) })),
    3,
  );
  const brojRedova = Math.max(...redovi) + 1;
  const visina = VRH + brojRedova * VISINA_REDA + 8;

  /* ---------- SVG ---------- */

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Песници од 1580. до 1960. године');
  svg.style.height = `${visina}px`;
  const defs = el('defs', svg);
  for (const e of d.epohe) {
    const pat = el('pattern', defs, {
      id: `srafura-${e.id}`,
      width: '6',
      height: '6',
      patternUnits: 'userSpaceOnUse',
      patternTransform: 'rotate(45)',
    });
    el('rect', pat, { width: '6', height: '6', fill: svetlo(e.boja, 0.18) });
    el('line', pat, { x1: '0', y1: '0', x2: '0', y2: '6', stroke: e.boja, 'stroke-width': '2.4' });
  }
  const gOsa = el('g', svg, { class: 'osa' });
  const gTrake = el('g', svg, { class: 'trake' });
  okvir.appendChild(svg);

  interface Traka {
    p: KPesnik;
    g: SVGGElement;
    pozadina: SVGRectElement;
    pocetak: SVGRectElement | null;
    kraj: SVGRectElement | null;
    oznaka: SVGRectElement;
    ime: SVGTextElement;
    y: number;
  }
  const trake: Traka[] = pesnici.map((p, i) => {
    const boja = d.epohaPo.get(p.e)!.boja;
    const y = VRH + redovi[i] * VISINA_REDA;
    const g = el('g', gTrake, {
      class: 'traka',
      tabindex: '0',
      role: 'button',
      'data-id': p.id,
      'aria-label': `${p.ime}, ${p.odT}–${p.doT}, ${d.epohaPo.get(p.e)!.naziv.toLowerCase()}`,
    }) as SVGGElement;
    const pozadina = el('rect', g, { class: 'traka__pozadina', y: String(y), height: String(VISINA_TRAKE), rx: '2', fill: svetlo(boja, 0.22) }) as SVGRectElement;
    const pocetak = p.odP ? (el('rect', g, { y: String(y), height: String(VISINA_TRAKE), fill: `url(#srafura-${p.e})` }) as SVGRectElement) : null;
    const kraj = p.doP ? (el('rect', g, { y: String(y), height: String(VISINA_TRAKE), fill: `url(#srafura-${p.e})` }) as SVGRectElement) : null;
    const oznaka = el('rect', g, { y: String(y), height: String(VISINA_TRAKE), width: '4', fill: boja }) as SVGRectElement;
    const ime = el('text', g, { class: 'traka__ime', y: String(y + VISINA_TRAKE / 2 + 4.5) }) as SVGTextElement;
    ime.textContent = p.kratko;
    const naslov = el('title', g);
    naslov.textContent = `${p.ime} (${p.odT}–${p.doT})`;
    return { p, g, pozadina, pocetak, kraj, oznaka, ime, y };
  });

  /* ---------- Skala i zum ---------- */

  let sirina = okvir.clientWidth || 900;
  const x0: ScaleLinear<number, number> = scaleLinear().domain([MIN, MAX]);
  let x = x0.copy();
  let transform: ZoomTransform = zoomIdentity;

  function crtaj() {
    x = transform.rescaleX(x0);
    const [a, b] = x.domain();
    // Osa
    gOsa.replaceChildren();
    const korak = b - a > 200 ? 50 : b - a > 80 ? 25 : b - a > 30 ? 10 : 5;
    for (let g = Math.ceil(a / korak) * korak; g <= b; g += korak) {
      const xx = x(g);
      const glavna = g % 100 === 0 || (b - a <= 200 && g % 50 === 0) || b - a <= 80;
      el('line', gOsa, { x1: String(xx), x2: String(xx), y1: String(VRH - 6), y2: String(visina), class: glavna ? 'osa__glavna' : '' });
      if (glavna || korak <= 10) {
        const t = el('text', gOsa, { x: String(xx), y: '16', 'text-anchor': 'middle' });
        t.textContent = String(g);
      }
    }
    // Trake
    for (const t of trake) {
      const x1 = x(t.p.od);
      const x2 = x(t.p.do);
      const w = Math.max(x2 - x1, 3);
      t.pozadina.setAttribute('x', String(x1));
      t.pozadina.setAttribute('width', String(w));
      t.oznaka.setAttribute('x', String(x1));
      const sw = Math.min(x(t.p.od + SIRINA_SRAFURE) - x1, w / 2);
      if (t.pocetak) {
        t.pocetak.setAttribute('x', String(x1));
        t.pocetak.setAttribute('width', String(sw));
      }
      if (t.kraj) {
        t.kraj.setAttribute('x', String(x1 + w - sw));
        t.kraj.setAttribute('width', String(sw));
      }
      t.ime.setAttribute('x', String(x1 + 8));
    }
    // Raspon i traka epoha
    raspon.textContent = `${Math.round(Math.max(a, MIN))} — ${Math.round(Math.min(b, MAX))}`;
    trakaEpoha.innerHTML = d.epohe
      .map((e) => {
        const l = Math.max(0, (e.od - a) / (b - a));
        const r = Math.min(1, (e.do - a) / (b - a));
        if (r <= 0 || l >= 1) return '';
        return `<span style="left:${(l * 100).toFixed(2)}%;width:${((r - l) * 100).toFixed(2)}%;background:${e.boja}"></span>`;
      })
      .join('');
    postaviKarticu();
  }

  const zum: ZoomBehavior<HTMLElement, unknown> = zoom<HTMLElement, unknown>()
    .scaleExtent([1, 14])
    .filter((ev: Event) => {
      if (ev.type === 'wheel') return (ev as WheelEvent).ctrlKey || (ev as WheelEvent).metaKey;
      if (ev.type === 'dblclick') return false;
      // Jednim prstom se stranica pomera kao i obično; zum i pomeranje linije sa dva prsta.
      if (ev.type === 'touchstart') return (ev as TouchEvent).touches.length >= 2;
      return !(ev as MouseEvent).button;
    })
    .on('zoom', (ev: { transform: ZoomTransform }) => {
      transform = ev.transform;
      crtaj();
      zakaziUpis();
    });

  function postaviOpseg() {
    sirina = okvir.clientWidth || sirina;
    x0.range([0, sirina]);
    zum.extent([
      [0, 0],
      [sirina, visina],
    ]).translateExtent([
      [0, 0],
      [sirina, visina],
    ]);
  }
  postaviOpseg();
  const izbor = select(okvir);
  izbor.call(zum);

  // Početni raspon iz URL-a (npr. dolazak sa mape ili deljeni link)
  if (pocetni.od !== null || pocetni.do !== null) {
    const a = pocetni.od ?? MIN;
    const b = pocetni.do ?? MAX;
    if (b - a >= 10) {
      const k = Math.min(14, (MAX - MIN) / (b - a));
      const t = zoomIdentity.scale(k).translate(-x0(a), 0);
      izbor.call(zum.transform, t);
    }
  }
  crtaj();

  new ResizeObserver(() => {
    const stara = sirina;
    postaviOpseg();
    if (Math.abs(stara - sirina) > 1) crtaj();
  }).observe(okvir);

  koren.querySelectorAll<HTMLButtonElement>('[data-zum]').forEach((b) =>
    b.addEventListener('click', () => {
      const z = b.dataset.zum;
      if (z === 'sve') izbor.call(zum.transform, zoomIdentity);
      else izbor.call(zum.scaleBy, z === 'vise' ? 1.6 : 1 / 1.6);
    }),
  );

  /* ---------- Filteri ---------- */

  function primeni() {
    const vidljivi = new Set(filtrirajPesnike(pesnici, d.pesme, { ...f, od: null, do: null }).map((p) => p.id));
    for (const t of trake) {
      const da = vidljivi.has(t.p.id);
      t.g.classList.toggle('prigusena', !da);
      t.g.setAttribute('tabindex', da ? '0' : '-1');
      t.g.setAttribute('aria-hidden', da ? 'false' : 'true');
    }
    prikazano.textContent = `приказано ${vidljivi.size} од ${pesnici.length} песника`;
    // Spisak po epohama (telefon): sakrij redove i prazne epohe
    koren.querySelectorAll<HTMLElement>('.epoha-odeljak').forEach((sek) => {
      let ima = false;
      sek.querySelectorAll<HTMLLIElement>('li[data-pesnik]').forEach((li) => {
        const da = vidljivi.has(li.dataset.pesnik!);
        li.hidden = !da;
        ima ||= da;
      });
      sek.hidden = !ima;
    });
    koren.querySelectorAll<HTMLElement>('fieldset[data-grupa]').forEach((fs) => {
      const g = fs.dataset.grupa as 'epoha' | 'tema' | 'rasp';
      fs.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => b.setAttribute('aria-pressed', String(f[g].includes(b.dataset.id!))));
    });
    if (izabran && !vidljivi.has(izabran)) zatvoriKarticu();
    azurirajVeze();
  }

  function vidljiviRaspon(): { od: number | null; do: number | null } {
    const [a, b] = x.domain();
    if (transform.k <= 1.01) return { od: null, do: null };
    return { od: Math.round(Math.max(a, MIN)), do: Math.round(Math.min(b, MAX)) };
  }

  function azurirajVeze() {
    const r = vidljiviRaspon();
    vezaMapa.href = uKlijent('/mapa/') + uParametre({ epoha: f.epoha, od: r.od, do: r.do });
    vezaPesme.href = uKlijent('/pesme/') + uParametre({ epoha: f.epoha, tema: f.tema, rasp: f.rasp, od: r.od, do: r.do });
    history.replaceState(null, '', location.pathname + uParametre({ ...f, ...r }));
  }
  let tajmer = 0;
  function zakaziUpis() {
    clearTimeout(tajmer);
    tajmer = window.setTimeout(azurirajVeze, 200);
  }

  koren.addEventListener('click', (e) => {
    const t = e.target as Element;
    const dug = t.closest<HTMLButtonElement>('fieldset[data-grupa] button[data-id]');
    if (dug) {
      const g = dug.closest<HTMLElement>('fieldset')!.dataset.grupa as 'epoha' | 'tema' | 'rasp';
      const id = dug.dataset.id!;
      f = { ...f, [g]: f[g].includes(id) ? f[g].filter((x) => x !== id) : [...f[g], id] };
      primeni();
      return;
    }
    const jos = t.closest<HTMLButtonElement>('.cip--jos');
    if (jos) {
      const fs = jos.closest('fieldset')!;
      const otv = fs.classList.toggle('otvorena');
      jos.setAttribute('aria-expanded', String(otv));
      jos.textContent = otv ? 'мање' : `још ${fs.querySelectorAll('.cip--skriven').length}`;
      return;
    }
    const traka = t.closest<SVGGElement>('.traka');
    if (traka) {
      otvoriKarticu(traka.dataset.id!);
      return;
    }
    if (t.closest('.kp-zatvori')) zatvoriKarticu();
    else if (!t.closest('#kartica') && izabran) zatvoriKarticu();
  });

  okvir.addEventListener('keydown', (e) => {
    const traka = (e.target as Element).closest<SVGGElement>('.traka');
    if (traka && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      otvoriKarticu(traka.dataset.id!);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && izabran) {
      const id = izabran;
      zatvoriKarticu();
      trake.find((t) => t.p.id === id)?.g.focus();
    }
  });

  /* ---------- Kartica pesnika ---------- */

  function otvoriKarticu(id: string) {
    const p = d.pesnikPo.get(id);
    if (!p) return;
    if (izabran) trakaZa(izabran)?.g.classList.remove('izabrana');
    izabran = id;
    const t = trakaZa(id)!;
    t.g.classList.add('izabrana');
    t.pozadina.setAttribute('fill', tamno(d.epohaPo.get(p.e)!.boja, 0.3));
    const e = d.epohaPo.get(p.e)!;
    const mesto = (m: string | null, n: boolean) => (m ? d.mestoPo.get(m)!.naziv + (n ? ' (?)' : '') : 'место непознато');
    const pesme = d.pesme.filter((s) => s.p === id);
    kartica.style.setProperty('--boja-epohe', e.boja);
    kartica.innerHTML = `
      <button type="button" class="kp-zatvori" aria-label="Затвори">×</button>
      <div class="kp-glava">
        <div class="kp-portret" aria-hidden="true">${esc(p.ini)}</div>
        <div>
          <h2 id="kartica-ime">${esc(p.ime)}</h2>
          <p class="kp-zivot">${esc(p.odT)}, ${esc(mesto(p.mr, p.mrN))} — ${esc(p.doT)}, ${esc(mesto(p.ms, p.msN))}</p>
          <span class="kp-epoha">${esc(e.naziv)}</span>
        </div>
      </div>
      <div class="kp-pesme">
        ${
          pesme.length
            ? `<p>Песме у апликацији</p>${pesme
                .slice(0, 4)
                .map((s) => `<a href="${uKlijent(`/pesme/${s.k}/`)}">„${esc(s.n)}“</a>`)
                .join(' · ')}${pesme.length > 4 ? ` · <span>још ${pesme.length - 4}</span>` : ''}`
            : '<p>Још нема песама у апликацији.</p>'
        }
      </div>
      <div class="kp-dugmad">
        <a class="dugme dugme--glavno" href="${uKlijent(`/pesnici/${p.id}/`)}">Отвори песника</a>
        <a class="dugme" href="${uKlijent('/mapa/')}?pesnik=${p.id}">На мапи</a>
      </div>`;
    kartica.hidden = false;
    postaviKarticu();
    kartica.querySelector<HTMLElement>('.kp-zatvori')?.focus({ preventScroll: true });
  }

  function zatvoriKarticu() {
    if (!izabran) return;
    const t = trakaZa(izabran);
    if (t) {
      t.g.classList.remove('izabrana');
      t.pozadina.setAttribute('fill', svetlo(d.epohaPo.get(t.p.e)!.boja, 0.22));
    }
    izabran = null;
    kartica.hidden = true;
  }

  function postaviKarticu() {
    if (!izabran || kartica.hidden) return;
    const t = trakaZa(izabran)!;
    const sir = kartica.offsetWidth || 360;
    const vis = kartica.offsetHeight || 220;
    const x1 = x(t.p.od);
    let levo = Math.min(Math.max(x1 - 40, 0), sirina - sir);
    let gore = t.y + VISINA_TRAKE + 10;
    if (gore + vis > visina && t.y - vis - 10 > 0) gore = t.y - vis - 10;
    kartica.style.left = `${Math.max(0, levo)}px`;
    kartica.style.top = `${okvir.offsetTop + gore}px`;
  }

  function trakaZa(id: string) {
    return trake.find((t) => t.p.id === id);
  }

  koren.dataset.spremno = '';
  primeni();
}

/* ---------- Pomoćno ---------- */

function el(ime: string, roditelj: Element, atributi: Record<string, string> = {}): SVGElement {
  const e = document.createElementNS(SVG_NS, ime);
  for (const [k, v] of Object.entries(atributi)) if (v !== '') e.setAttribute(k, v);
  roditelj.appendChild(e);
  return e;
}

/** Tamnija nijansa boje epohe (mešanje sa mastilom #2A2420), za beli tekst sa kontrastom bar 4,5:1. */
function tamno(hex: string, udeo: number): string {
  const c = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  const mastilo = [0x2a, 0x24, 0x20];
  const m = [c(1), c(3), c(5)].map((v, i) => Math.round(v + (mastilo[i] - v) * udeo));
  return `rgb(${m.join(',')})`;
}

/** Svetlija nijansa boje epohe (mešanje sa papirom #FBF7EE). */
function svetlo(hex: string, udeo: number): string {
  const c = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  const papir = [0xfb, 0xf7, 0xee];
  const m = [c(1), c(3), c(5)].map((v, i) => Math.round(papir[i] + (v - papir[i]) * udeo));
  return `rgb(${m.join(',')})`;
}

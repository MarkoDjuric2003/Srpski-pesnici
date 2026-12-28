/**
 * Vremenska linija „Lupa“: čitalac bira koje epohe gleda (ostale nestaju) i koji komad vremena,
 * a svaki pesnik je linija svog života, od rođenja do smrti.
 * Stanje je u URL-u: ?epoha=barok,romantizam&od=1600&do=1850 (isti parametri kao mapa).
 */
import { napraviSkalu, promeniIzbor, type Skala } from '../lib/lupa.ts';
import { godineZivota } from '../lib/zivoti.ts';
import { izParametara, uParametre } from '../lib/filteri.ts';
import { brojPesnika, obeStrane, zaboraviMere, type Epoha, type PesnikKartice as Pesnik } from './zivoti.ts';

/** Najkraći period koji može da se izabere. */
const NAJMANJE = 10;

const koren = document.querySelector<HTMLElement>('.lupa');
if (koren) pokreni(koren);

function pokreni(koren: HTMLElement) {
  const { epohe, pesnici } = JSON.parse(document.getElementById('podaci-linija')!.textContent!) as { epohe: Epoha[]; pesnici: Pesnik[] };
  const poId = new Map(epohe.map((e) => [e.id, e]));
  const redosled = epohe.map((e) => e.id);
  const $ = <T extends Element = HTMLElement>(s: string) => koren.querySelector<T>(s)!;
  const prikaz = $('.lupa__prikaz');
  const traka = $('.lupa__traka');
  const prozor = $('.lupa__prozor');
  const ruke = [...koren.querySelectorAll<HTMLElement>('.lupa__ruka')];
  const niti = [...koren.querySelectorAll<HTMLElement>('.lupa__nit')];
  const senke = [...koren.querySelectorAll<HTMLElement>('.lupa__senka')];
  const cipovi = [...koren.querySelectorAll<HTMLButtonElement>('[data-epoha]')];
  const veze = [...koren.querySelectorAll<HTMLAnchorElement>('[data-veza]')];
  const baza = (document.documentElement.dataset.baza ?? '').replace(/\/$/, '');
  const karton = $<HTMLDialogElement>('dialog');

  const pocetno = izParametara(location.search);
  let izbor = redosled.filter((id) => pocetno.epoha.includes(id));
  if (izbor.length === redosled.length) izbor = [];
  let vidljivi: Pesnik[] = [];
  let skala: Skala;
  /** Prozor u godinama. */
  let a = 0;
  let b = 0;
  const sklonjeno = new Set<string>();

  const uProzoru = () => vidljivi.filter((p) => p.od <= b && p.do >= a);
  const telefon = () => prikaz.clientWidth < 720;

  /* ---------- Izbor epoha ---------- */

  function postaviIzbor(novi: string[], od?: number | null, doG?: number | null) {
    izbor = novi;
    vidljivi = izbor.length ? pesnici.filter((p) => izbor.includes(p.e)) : pesnici;
    skala = napraviSkalu(godineZivota(vidljivi), { prag: 20, rub: 2, prekid: telefon() ? 0.09 : 0.06 });
    a = od != null ? Math.min(Math.max(od, skala.min), skala.max - NAJMANJE) : skala.min;
    b = doG != null ? Math.max(Math.min(doG, skala.max), a + NAJMANJE) : skala.max;
    for (const c of cipovi) {
      const ukljucen = izbor.includes(c.dataset.epoha!);
      c.setAttribute('aria-pressed', String(ukljucen));
      c.classList.toggle('sklonjena', izbor.length > 0 && !ukljucen);
    }
    $('[data-sve]').setAttribute('aria-pressed', String(izbor.length === 0));
    nacrtajTraku();
    osvezi();
  }

  /** Brda: koliko je pesnika živo svake godine; samo izabrane epohe, sa prekidima umesto praznog vremena. */
  function nacrtajTraku() {
    const po = (izbor.length ? izbor : redosled).map((id) => poId.get(id)!);
    const gustina = (id: string, g: number) => vidljivi.reduce((s, p) => (p.e === id ? s + 1 / (1 + Math.exp((p.od - g) / 2)) - 1 / (1 + Math.exp((p.do - g) / 2)) : s), 0);
    const godine = (d: { od: number; do: number }) => Array.from({ length: d.do - d.od + 1 }, (_, i) => d.od + i);
    const vrh = Math.max(...po.flatMap((e) => skala.delovi.flatMap((d) => godine(d).map((g) => gustina(e.id, g)))));
    let svg = '';
    for (const e of po)
      for (const d of skala.delovi) {
        const tacke = godine(d).map((g) => [skala.uX(g) * 1000, 100 - (gustina(e.id, g) / vrh) * 90]);
        if (tacke.every(([, y]) => y! > 99)) continue;
        const t = tacke.map(([x, y]) => `${x!.toFixed(1)} ${y!.toFixed(1)}`).join(' L');
        svg += `<path d="M${tacke[0]![0]!.toFixed(1)} 100 L${t} L${tacke.at(-1)![0]!.toFixed(1)} 100Z" fill="${e.boja}"/>`;
      }
    $('.lupa__brda').innerHTML = svg;
    $('.lupa__prekidi').innerHTML = skala.prekidi
      .map((p) => `<span style="left:${p.x0 * 100}%;width:${(p.x1 - p.x0) * 100}%" title="${p.godina} година без песника"></span>`)
      .join('');
  }

  /* ---------- Prikaz ---------- */

  function osvezi() {
    const W = traka.clientWidth;
    const [x0, x1] = [skala.uX(a) * W, skala.uX(b) * W];
    niti[0]!.style.left = `${x0}px`;
    niti[1]!.style.left = `${x1}px`;
    prozor.style.left = `${x0}px`;
    prozor.style.width = `${x1 - x0}px`;
    senke[0]!.style.width = `${x0}px`;
    senke[1]!.style.left = `${x1}px`;
    // Ručke stoje sa spoljnih strana prozora, pa se ne preklope ni kad je prozor uzak.
    const s = ruke[0]!.offsetWidth;
    const viri = 24;
    const leva = Math.min(Math.max(x0 - s, -viri), W + viri - 2 * s);
    const desna = Math.max(Math.min(x1, W + viri - s), leva + s);
    ruke[0]!.style.left = `${leva}px`;
    ruke[1]!.style.left = `${desna}px`;
    [a, b].forEach((g, i) => {
      ruke[i]!.textContent = String(g);
      ruke[i]!.setAttribute('aria-valuenow', String(g));
      ruke[i]!.setAttribute('aria-valuemin', String(skala.min));
      ruke[i]!.setAttribute('aria-valuemax', String(skala.max));
    });
    const ceo = a <= skala.min && b >= skala.max;
    $<HTMLButtonElement>('[data-pomak="dalje"]').disabled = ceo;
    $<HTMLButtonElement>('[data-pomak="levo"]').disabled = a <= skala.min;
    $<HTMLButtonElement>('[data-pomak="desno"]').disabled = b >= skala.max;
    $<HTMLButtonElement>('[data-pomak="blize"]').disabled = b - a <= NAJMANJE + 2;

    const lista = uProzoru();
    $('.lupa__stanje').textContent = `Живели између ${a}. и ${b}. године: ${brojPesnika(lista.length)}`;
    if (lista.length) obeStrane({ kont: prikaz, lista, epohe, a, b, sklonjeno });
    else prikaz.innerHTML = '<p class="lupa__prazno">У овом периоду на сајту нема песника. Прошири прозор.</p>';

    const upit = uParametre({ epoha: izbor, od: ceo ? null : a, do: ceo ? null : b });
    for (const v of veze) v.href = baza + v.dataset.veza! + upit;
    clearTimeout(cekaUrl);
    cekaUrl = window.setTimeout(() => history.replaceState(history.state, '', location.pathname + upit + location.hash), 250);
  }
  let cekaUrl = 0;

  const boja = (p: Pesnik) => poId.get(p.e)!.boja;

  /* ---------- Upravljanje ---------- */

  for (const c of cipovi) c.addEventListener('click', () => postaviIzbor(promeniIzbor(izbor, c.dataset.epoha!, redosled)));
  $('[data-sve]').addEventListener('click', () => postaviIzbor([]));

  function pomeri(i: 0 | 1, g: number) {
    if (i === 0) a = Math.max(skala.min, Math.min(g, b - NAJMANJE));
    else b = Math.min(skala.max, Math.max(g, a + NAJMANJE));
    osvezi();
  }
  /** Prozor između dva položaja na traci (0–1). */
  function naPolozaj(x0: number, x1: number) {
    const s = Math.min(1, x1 - x0);
    const p = Math.max(0, Math.min(1 - s, x0));
    a = skala.uGodinu(p);
    b = Math.max(a + NAJMANJE, skala.uGodinu(p + s));
    if (b > skala.max) [a, b] = [skala.max - NAJMANJE, skala.max];
    osvezi();
  }

  function vuci(el: HTMLElement, pocni: () => (dx: number) => void) {
    let x = 0;
    let korak: ((dx: number) => void) | null = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      x = e.clientX;
      korak = pocni();
    });
    el.addEventListener('pointermove', (e) => korak?.((e.clientX - x) / traka.clientWidth));
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => (korak = null));
  }
  ([0, 1] as const).forEach((i) => {
    for (const el of [ruke[i]!, niti[i]!])
      vuci(el, () => {
        const x = skala.uX(i ? b : a);
        return (dx) => pomeri(i, skala.uGodinu(x + dx));
      });
    ruke[i]!.addEventListener('keydown', (e) => {
      const k = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 } as Record<string, number>)[e.key];
      if (!k) return;
      e.preventDefault();
      // Kroz prekid se prelazi jednim korakom.
      let g = (i ? b : a) + k;
      const deo = skala.delovi.some((d) => g >= d.od && g <= d.do);
      if (!deo) g = k > 0 ? (skala.delovi.find((d) => d.od > g)?.od ?? skala.max) : (skala.delovi.findLast((d) => d.do < g)?.do ?? skala.min);
      pomeri(i, g);
    });
  });
  vuci(prozor, () => {
    const [x0, x1] = [skala.uX(a), skala.uX(b)];
    return (dx) => naPolozaj(x0 + dx, x1 + dx);
  });

  koren.addEventListener('click', (e) => {
    const meta = e.target as Element;
    const pomak = meta.closest<HTMLElement>('[data-pomak]')?.dataset.pomak;
    if (pomak) {
      const [x0, x1] = [skala.uX(a), skala.uX(b)];
      const s = x1 - x0;
      if (pomak === 'blize') naPolozaj(x0 + s * 0.2, x1 - s * 0.2);
      if (pomak === 'dalje') naPolozaj(x0 - s * 0.35, x1 + s * 0.35);
      if (pomak === 'levo') naPolozaj(x0 - s * 0.6, x1 - s * 0.6);
      if (pomak === 'desno') naPolozaj(x0 + s * 0.6, x1 + s * 0.6);
      return;
    }
    const sklopi = meta.closest<HTMLElement>('.lupa__prikaz [data-sklopi]')?.dataset.sklopi;
    if (sklopi) {
      if (!sklonjeno.delete(sklopi)) sklonjeno.add(sklopi);
      osvezi();
      return;
    }
    if (meta === karton || meta.closest('[data-zatvori]')) return karton.close();
    const v = meta.closest<HTMLElement>('[data-pesnik]');
    if (!v || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const p = pesnici.find((x) => x.id === v.dataset.pesnik)!;
    karton.style.setProperty('--boja-epohe', boja(p));
    $('.karton__ime').textContent = p.ime;
    $('.karton__opis').textContent = [p.z, poId.get(p.e)!.naziv, p.pr, p.n].filter(Boolean).join(' · ');
    $('.karton__bio').textContent = p.bio;
    $<HTMLAnchorElement>('.karton__veza').href = p.href;
    karton.showModal();
  });

  let staraSirina = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === staraSirina) return;
    staraSirina = innerWidth;
    osvezi();
  });

  koren.classList.add('spremna');
  postaviIzbor(izbor, pocetno.od, pocetno.do);
  document.fonts?.ready.then(() => {
    zaboraviMere();
    osvezi();
  });
}

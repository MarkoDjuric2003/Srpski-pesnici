/**
 * Vremenska linija „Lupa“: čitalac bira koje epohe gleda (ostale nestaju) i koji komad vremena,
 * a prikaz se prilagođava: mrlje epoha → imena → kartice.
 * Stanje je u URL-u: ?epoha=barok,romantizam&od=1600&do=1850 (isti parametri kao mapa).
 */
import { napraviSkalu, promeniIzbor, uRedove, type Skala } from '../lib/lupa.ts';
import { izParametara, uParametre } from '../lib/filteri.ts';

interface Pesnik {
  id: string;
  ime: string;
  k: string;
  od: number;
  z: string;
  e: string;
  pr: string;
  bio: string;
  n: string;
  href: string;
}
interface Epoha {
  id: string;
  naziv: string;
  boja: string;
  od: number;
  do: number;
}

/** Najviše pesnika koji se prikazuju kao kartice, i najviše imena kad su uključene sve epohe. */
const KARTICA = 8;
const IMENA = 26;
const RED = 48;
/** Širina prekida na osi: dovoljno da ime pre prekida stane, a crte prekida stoje uz sledeći deo. */
const PREKID = 200;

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

  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const uProzoru = () => vidljivi.filter((p) => p.od >= a && p.od <= b);
  const brojPesnika = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'песник' : 'песника'}`;
  const telefon = () => prikaz.clientWidth < 720;

  /* ---------- Izbor epoha ---------- */

  function postaviIzbor(novi: string[], od?: number | null, doG?: number | null) {
    izbor = novi;
    vidljivi = izbor.length ? pesnici.filter((p) => izbor.includes(p.e)) : pesnici;
    skala = napraviSkalu(vidljivi.map((p) => p.od), { prekid: telefon() ? 0.09 : 0.06 });
    a = od != null ? Math.min(Math.max(od, skala.min), skala.max - 4) : skala.min;
    b = doG != null ? Math.max(Math.min(doG, skala.max), a + 4) : skala.max;
    for (const c of cipovi) {
      const ukljucen = izbor.includes(c.dataset.epoha!);
      c.setAttribute('aria-pressed', String(ukljucen));
      c.classList.toggle('sklonjena', izbor.length > 0 && !ukljucen);
    }
    $('[data-sve]').setAttribute('aria-pressed', String(izbor.length === 0));
    nacrtajTraku();
    osvezi();
  }

  /** Brda gustine: samo izabrane epohe, sa prekidima umesto praznog vremena. */
  function nacrtajTraku() {
    const po = (izbor.length ? izbor : redosled).map((id) => poId.get(id)!);
    const gustina = (id: string, g: number) => vidljivi.reduce((s, p) => (p.e === id ? s + Math.exp(-((p.od - g) ** 2) / 50) : s), 0);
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
    $<HTMLButtonElement>('[data-pomak="blize"]').disabled = b - a <= 6;

    const lista = uProzoru();
    $('.lupa__stanje').textContent = `Рођени од ${a}. до ${b}. године: ${brojPesnika(lista.length)}`;
    const uprozorene = new Set(lista.map((p) => p.e));
    if (!lista.length) prikaz.innerHTML = '<p class="lupa__prazno">У овом периоду на сајту нема песника. Прошири прозор.</p>';
    else if (lista.length <= KARTICA) prikaz.innerHTML = `<div class="lupa__kartice">${lista.map(kartica).join('')}</div>`;
    else if (!izbor.length && lista.length > IMENA && uprozorene.size > 2) mrlje(lista);
    else if (telefon() || !imenaNaOsi(lista)) imenaPoDecenijama(lista);

    const upit = uParametre({ epoha: izbor, od: ceo ? null : a, do: ceo ? null : b });
    for (const v of veze) v.href = baza + v.dataset.veza! + upit;
    clearTimeout(cekaUrl);
    cekaUrl = window.setTimeout(() => history.replaceState(history.state, '', location.pathname + upit + location.hash), 250);
  }
  let cekaUrl = 0;

  const boja = (p: Pesnik) => poId.get(p.e)!.boja;
  const veza = (p: Pesnik, klasa: string, stil: string, unutra: string) =>
    `<a class="${klasa}" href="${p.href}" data-pesnik="${p.id}" style="--boja-epohe:${boja(p)};${stil}">${unutra}</a>`;
  const kartica = (p: Pesnik) =>
    veza(
      p,
      'lupa__kartica',
      '',
      `<b>${p.od}</b><strong>${esc(p.ime)}</strong><small>${p.z}</small><small>${esc([poId.get(p.e)!.naziv, p.pr, p.n].filter(Boolean).join(' · '))}</small>`,
    );

  function mrlje(lista: Pesnik[]) {
    const W = prikaz.clientWidth;
    const uska = telefon();
    const st = epohe
      .map((e) => ({ e, l: lista.filter((p) => p.e === e.id) }))
      .filter((x) => x.l.length)
      .map(({ e, l }) => {
        const w = Math.max(uska ? 148 : 176, 80 + Math.sqrt(l.length) * 28);
        const sredina = skala.uX(l.reduce((s, p) => s + p.od, 0) / l.length);
        const x = (sredina - skala.uX(a)) / (skala.uX(b) - skala.uX(a));
        return { e, n: l.length, w, h: w * 0.72, x: Math.max(0, Math.min(W - w, x * W - w / 2)) };
      });
    const dugme = (m: (typeof st)[number], stil: string) =>
      `<button type="button" class="lupa__mrlja" data-samo="${m.e.id}" style="--boja-epohe:${m.e.boja};width:${m.w}px;height:${m.h}px;${stil}"><b>${m.e.naziv}</b><small>${brojPesnika(m.n)}</small></button>`;
    if (uska) {
      prikaz.innerHTML = `<div class="lupa__mrlje-uske">${st.map((m) => dugme(m, '')).join('')}</div>`;
      return;
    }
    const { broj, red } = uRedove(st);
    const vrh: number[] = [0];
    for (let r = 0; r < broj; r++) vrh[r + 1] = vrh[r]! + Math.max(...st.filter((_, i) => red[i] === r).map((m) => m.h)) + 4;
    prikaz.innerHTML = `<div class="lupa__osa" style="height:${vrh[broj]}px">${st
      .map((m, i) => dugme(m, `position:absolute;left:${m.x}px;top:${vrh[red[i]!]! + (vrh[red[i]! + 1]! - 4 - vrh[red[i]!]! - m.h) / 2}px`))
      .join('')}</div>`;
  }

  const platno = document.createElement('canvas').getContext('2d')!;
  const sirina = (p: Pesnik) => {
    platno.font = '500 18px "EB Garamond", Georgia, serif';
    const ime = platno.measureText(p.k).width;
    platno.font = '15px "EB Garamond", Georgia, serif';
    return Math.ceil(Math.max(ime, platno.measureText(p.z).width)) + 34;
  };

  /** Imena na pravoj osi. Vraća false ako bi prikaz postao previsok (onda idu grupe po decenijama). */
  function imenaNaOsi(lista: Pesnik[]): boolean {
    const W = prikaz.clientWidth;
    const sk = napraviSkalu(lista.map((p) => p.od), { rub: 1, najmanje: 6, prekid: PREKID / W });
    const korisno = W - Math.max(...lista.map(sirina));
    const st = lista.map((p) => ({ x: sk.uX(p.od) * korisno, w: sirina(p) }));
    const { broj, red } = uRedove(st);
    if (broj * RED > 560) return false;
    let osa = '';
    for (const d of sk.delovi) {
      const poGodini = ((d.x1 - d.x0) * korisno) / (d.do - d.od);
      const korak = [1, 2, 5, 10, 20, 50].find((k) => k * poGodini >= 58) ?? 50;
      for (let g = Math.ceil(d.od / korak) * korak; g <= d.do; g += korak) osa += `<span class="lupa__crta" style="left:${sk.uX(g) * korisno}px"><i>${g}</i></span>`;
    }
    for (const p of sk.prekidi) osa += `<span class="lupa__prekid" style="left:${p.x1 * korisno - 16}px"><i>${p.godina} год.</i></span>`;
    prikaz.innerHTML = `<div class="lupa__osa" style="height:${broj * RED + 44}px">${osa}${lista
      .map((p, i) => veza(p, 'lupa__ime', `left:${st[i]!.x}px;top:${red[i]! * RED + 4}px`, `<span>${esc(p.k)}</span><small>${p.z}</small>`))
      .join('')}</div>`;
    return true;
  }

  function imenaPoDecenijama(lista: Pesnik[]) {
    let html = '';
    let kraj: number | null = null;
    for (const e of epohe) {
      const l = lista.filter((p) => p.e === e.id);
      if (!l.length) continue;
      if (kraj !== null && l[0]!.od - kraj > 25) html += `<p class="lupa__pauza"><span>${l[0]!.od - kraj} година без песника у овом избору</span></p>`;
      kraj = Math.max(kraj ?? 0, l.at(-1)!.od);
      const dec = new Map<number, Pesnik[]>();
      for (const p of l) {
        const d = Math.floor(p.od / 10) * 10;
        dec.set(d, [...(dec.get(d) ?? []), p]);
      }
      html += `<section class="lupa__grupa" style="--boja-epohe:${e.boja}"><h2 class="bez-crte">${e.naziv}</h2><p>${e.od}–${e.do} · ${brojPesnika(l.length)}</p>${[...dec]
        .map(
          ([d, q]) =>
            `<div class="lupa__decenija"><h3>${d}-те</h3><div>${q.map((p) => veza(p, 'lupa__listic', '', `<span>${esc(p.k)}</span> <small>${p.od}</small>`)).join('')}</div></div>`,
        )
        .join('')}</section>`;
    }
    prikaz.innerHTML = html;
  }

  /* ---------- Upravljanje ---------- */

  for (const c of cipovi) c.addEventListener('click', () => postaviIzbor(promeniIzbor(izbor, c.dataset.epoha!, redosled)));
  $('[data-sve]').addEventListener('click', () => postaviIzbor([]));

  function pomeri(i: 0 | 1, g: number) {
    if (i === 0) a = Math.max(skala.min, Math.min(g, b - 4));
    else b = Math.min(skala.max, Math.max(g, a + 4));
    osvezi();
  }
  /** Prozor između dva položaja na traci (0–1). */
  function naPolozaj(x0: number, x1: number) {
    const s = Math.min(1, x1 - x0);
    const p = Math.max(0, Math.min(1 - s, x0));
    a = skala.uGodinu(p);
    b = Math.max(a + 4, skala.uGodinu(p + s));
    if (b > skala.max) [a, b] = [skala.max - 4, skala.max];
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
    const samo = meta.closest<HTMLElement>('[data-samo]')?.dataset.samo;
    if (samo) return postaviIzbor([samo]);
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
  document.fonts?.ready.then(osvezi);
}

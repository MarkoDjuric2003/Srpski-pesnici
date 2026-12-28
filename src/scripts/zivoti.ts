/** Crtanje života kao linija: tri načina (obe strane, po epohama, vreme teče). */
import { napraviSkalu, type Skala } from '../lib/lupa.ts';
import { godineZivota, podeliStrane, uSlobodneRedove } from '../lib/zivoti.ts';

export interface Pesnik {
  id: string;
  ime: string;
  k: string;
  od: number;
  do: number;
  z: string;
  e: string;
  pr: string;
  bio: string;
  n: string;
  href: string;
}
export interface Epoha {
  id: string;
  naziv: string;
  boja: string;
  od: number;
  do: number;
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const brojPesnika = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'песник' : 'песника'}`;

const platno = document.createElement('canvas').getContext('2d')!;
const mere = new Map<string, number>();
/** Širina teksta; meri se ono pismo koje se vidi (latinica je šira ili uža od ćirilice). */
function meri(t: string, font: string): number {
  const k = font + t;
  let w = mere.get(k);
  if (w === undefined) {
    platno.font = `${font} "EB Garamond", Georgia, serif`;
    w = Math.ceil(platno.measureText(t).width);
    mere.set(k, w);
  }
  return w;
}
export const zaboraviMere = () => mere.clear();

const RED = 27;
const REZERVA = 10;

export interface Red {
  p: Pesnik;
  x: number;
  w: number;
  l0: number;
  l1: number;
  ime: number;
  datum: boolean;
  odsecenL: boolean;
  odsecenD: boolean;
}

/** Položaj jednog života: linija od rođenja do smrti i ime iznad nje. */
function polozaj(p: Pesnik, X: (g: number) => number, W: number, a: number, b: number): Red {
  const l0 = X(Math.max(p.od, a));
  const l1 = Math.max(l0 + 6, X(Math.min(p.do, b)));
  const wi = meri(p.k, '500 17px') + 14;
  const wd = meri(p.z, '14px') + 8;
  const datum = l1 - l0 >= wi + wd;
  const ime = Math.max(0, Math.min(l0, W - wi));
  return { p, l0, l1, ime, datum, x: Math.min(l0, ime), w: Math.max(l1, ime + wi) - Math.min(l0, ime) + REZERVA, odsecenL: p.od < a, odsecenD: p.do > b };
}

function linija(r: Red, y: number, boja: string, istaknut = false): string {
  const klase = ['zivot', r.odsecenL && 'zivot--pre', r.odsecenD && 'zivot--posle', istaknut && 'zivot--ja'].filter(Boolean).join(' ');
  return `<a class="${klase}" href="${r.p.href}" data-pesnik="${r.p.id}" title="${esc(r.p.ime)}, ${r.p.z}" style="--boja-epohe:${boja};left:${r.x.toFixed(1)}px;top:${y}px;width:${(r.w - REZERVA).toFixed(1)}px"><span class="zivot__ime" style="left:${(r.ime - r.x).toFixed(1)}px">${esc(r.p.k)}${r.datum ? ` <small>${r.p.z}</small>` : ''}</span><i style="left:${(r.l0 - r.x).toFixed(1)}px;width:${(r.l1 - r.l0).toFixed(1)}px"></i></a>`;
}

function podeoci(sk: Skala, W: number): { g: number; x: number }[] {
  const izlaz: { g: number; x: number }[] = [];
  for (const d of sk.delovi) {
    const poGodini = ((d.x1 - d.x0) * W) / (d.do - d.od);
    const korak = [5, 10, 20, 50, 100].find((k) => k * poGodini >= 54) ?? 100;
    for (let g = Math.ceil(d.od / korak) * korak; g <= d.do; g += korak) {
      const x = sk.uX(g) * W;
      if (x <= W - 72) izlaz.push({ g, x });
    }
  }
  return izlaz;
}
const crte = (sk: Skala, W: number) =>
  podeoci(sk, W).map((t) => `<span class="zivoti__crta" style="left:${t.x}px"></span>`).join('') +
  sk.prekidi.map((p) => `<span class="zivoti__rez" style="left:${((p.x0 + p.x1) / 2) * W}px"></span>`).join('');
const osa = (sk: Skala, W: number) =>
  `<div class="zivoti__osa">${podeoci(sk, W).map((t) => `<b style="left:${t.x}px">${t.g}</b>`).join('')}</div>`;

export interface Opcije {
  kont: HTMLElement;
  lista: Pesnik[];
  epohe: Epoha[];
  a: number;
  b: number;
  /** Sklonjene strane („gore“, „dole“) ili epohe (njihov id). */
  sklonjeno: Set<string>;
  /** Pesnik čija je strana (mala linija). */
  ja?: string;
}

const pripremi = (o: Opcije) => {
  const W = o.kont.clientWidth;
  const sk = napraviSkalu(godineZivota(o.lista, o.a, o.b), { rub: 1, najmanje: 10, prag: 20, prekid: Math.min(0.08, 40 / W) });
  return { W, sk, X: (g: number) => sk.uX(g) * (W - 4), boje: new Map(o.epohe.map((e) => [e.id, e])) };
};

/** 1. Obe strane: glavna linija je u sredini, životi teku iznad i ispod nje. */
export function obeStrane(o: Opcije) {
  const { W, sk, X, boje } = pripremi(o);
  let { gore, dole } = podeliStrane(o.lista);
  const ja = o.lista.find((p) => p.id === o.ja);
  if (ja) {
    gore = o.lista.filter((p) => p !== ja && p.od <= ja.od);
    dole = o.lista.filter((p) => p !== ja && p.od > ja.od);
  }
  const strana = (id: 'gore' | 'dole', l: Pesnik[]) => {
    const nazivi = ja ? (id === 'gore' ? 'Старији' : 'Млађи') : [...new Set(l.map((p) => p.e))].map((e) => boje.get(e)!.naziv).join(', ');
    const skl = o.sklonjeno.has(id);
    const glava = l.length
      ? `<button type="button" class="zivoti__sklopi" data-sklopi="${id}" aria-expanded="${!skl}"><b>${nazivi}</b> <small>${brojPesnika(l.length)}</small> <u>${skl ? 'прикажи' : 'склони'}</u></button>`
      : '';
    if (skl || !l.length) return { glava, polje: '' };
    const r = l.map((p) => polozaj(p, X, W, o.a, o.b));
    const { broj, red } = uSlobodneRedove(r);
    const y = (i: number) => (id === 'gore' ? broj - 1 - red[i]! : red[i]!) * RED;
    return { glava, polje: `<div class="zivoti__polje" style="height:${broj * RED + 4}px">${crte(sk, W - 4)}${r.map((x, i) => linija(x, y(i), boje.get(x.p.e)!.boja)).join('')}</div>` };
  };
  const g = strana('gore', gore);
  const d = strana('dole', dole);
  const jaRed = ja ? `<div class="zivoti__polje zivoti__polje--ja" style="height:${RED + 14}px">${linija(polozaj(ja, X, W, o.a, o.b), 4, boje.get(ja.e)!.boja, true)}</div>` : '';
  o.kont.innerHTML = g.glava + g.polje + jaRed + osa(sk, W - 4) + d.polje + d.glava;
}

/** 2. Po epohama: svaka epoha je svoj pojas koji se sklapa u tanku traku. */
export function poEpohama(o: Opcije) {
  const { W, sk, X, boje } = pripremi(o);
  let html = `<div class="zivoti__lepi">${osa(sk, W - 4)}</div>`;
  for (const e of o.epohe) {
    const l = o.lista.filter((p) => p.e === e.id);
    if (!l.length) continue;
    const skl = o.sklonjeno.has(e.id);
    html += `<section class="zivoti__epoha" style="--boja-epohe:${boje.get(e.id)!.boja}"><button type="button" class="zivoti__sklopi" data-sklopi="${e.id}" aria-expanded="${!skl}"><b>${e.naziv}</b> <small>${brojPesnika(l.length)}</small> <u>${skl ? 'прикажи' : 'склони'}</u></button>`;
    const r = l.map((p) => polozaj(p, X, W, o.a, o.b));
    if (skl) {
      const { broj, red } = uSlobodneRedove(r.map((x) => ({ x: x.l0, w: x.l1 - x.l0 + 2 })));
      const h = Math.min(4, 40 / broj);
      html += `<div class="zivoti__polje zivoti__polje--tanko" style="height:${broj * h + 6}px">${r.map((x, i) => `<i style="left:${x.l0}px;width:${x.l1 - x.l0}px;top:${red[i]! * h + 2}px;height:${Math.max(1.5, h - 1)}px"></i>`).join('')}</div>`;
    } else {
      const { broj, red } = uSlobodneRedove(r);
      html += `<div class="zivoti__polje" style="height:${broj * RED + 4}px">${crte(sk, W - 4)}${r.map((x, i) => linija(x, red[i]! * RED, e.boja, x.p.id === o.ja)).join('')}</div>`;
    }
    html += '</section>';
  }
  o.kont.innerHTML = html;
}

/**
 * 3. Vreme teče: pero stoji desno na „sadašnjoj“ godini, a životi se ispisuju dok vreme prolazi.
 * Ko umre, njegova linija stane i odlazi ulevo; red se oslobodi za sledećeg.
 */
export class VremeTece {
  private redovi = new Map<string, number>();
  private el = new Map<string, HTMLElement>();
  private polje: HTMLElement;
  private godina: HTMLElement;
  private broj: HTMLElement;
  constructor(
    private kont: HTMLElement,
    private epohe: Epoha[],
    private ja?: string,
  ) {
    kont.innerHTML = `<div class="tok"><div class="tok__glava"><output class="tok__godina"></output><span class="tok__broj"></span></div><div class="tok__polje"></div></div>`;
    this.polje = kont.querySelector('.tok__polje')!;
    this.godina = kont.querySelector('.tok__godina')!;
    this.broj = kont.querySelector('.tok__broj')!;
  }
  uKontejneru(k: HTMLElement) {
    return k === this.kont && k.contains(this.polje);
  }
  ocisti() {
    this.redovi.clear();
    this.el.clear();
    this.polje.innerHTML = '';
  }
  /** x0 i x1 su položaji na skali (0–1); x1 je „sada“. */
  crtaj(lista: Pesnik[], skala: Skala, x0: number, x1: number) {
    const W = this.polje.clientWidth;
    const pero = W - 14;
    const X = (g: number) => ((skala.uX(g) - x0) / (x1 - x0)) * pero;
    const sada = skala.uGodinu(x1);
    this.godina.textContent = String(sada);
    const zivi = lista.filter((p) => p.od <= sada && p.do >= sada);
    this.broj.textContent = `${zivi.length === 1 ? 'жив је' : 'живих је'} ${brojPesnika(zivi.length)}`;
    // Pokojnik ostaje dok mu linija ne ode ulevo za petinu širine.
    const vidi = lista.filter((p) => p.od <= sada && X(p.do) > pero * 0.8);
    const jesu = new Set(vidi.map((p) => p.id));
    for (const [id, e] of this.el)
      if (!jesu.has(id)) {
        e.remove();
        this.el.delete(id);
        this.redovi.delete(id);
      }
    const zauzeti = new Set(this.redovi.values());
    for (const p of [...vidi].sort((q, r) => Number(r.id === this.ja) - Number(q.id === this.ja) || q.od - r.od)) {
      if (!this.redovi.has(p.id)) {
        let r = 0;
        while (zauzeti.has(r)) r++;
        zauzeti.add(r);
        this.redovi.set(p.id, r);
        const boja = this.epohe.find((e) => e.id === p.e)!.boja;
        this.polje.insertAdjacentHTML('beforeend', `<a class="zivot${p.id === this.ja ? ' zivot--ja' : ''}" href="${p.href}" data-pesnik="${p.id}" title="${esc(p.ime)}, ${p.z}" style="--boja-epohe:${boja};left:0;width:100%"><span class="zivot__ime">${esc(p.k)} <small></small></span><i></i></a>`);
        this.el.set(p.id, this.polje.lastElementChild as HTMLElement);
      }
      const e = this.el.get(p.id)!;
      const l0 = Math.max(0, X(p.od));
      const l1 = Math.min(pero, X(p.do));
      const mrtav = p.do < sada;
      const [ime, crta] = [e.firstElementChild as HTMLElement, e.lastElementChild as HTMLElement];
      const small = ime.lastElementChild!;
      const t = mrtav ? `† ${p.do}` : `${sada - p.od} год.`;
      if (small.textContent !== t) small.textContent = t;
      e.style.top = `${this.redovi.get(p.id)! * RED}px`;
      e.classList.toggle('zivot--mrtav', mrtav);
      e.classList.toggle('zivot--posle', !mrtav);
      e.classList.toggle('zivot--pre', X(p.od) < 0);
      crta.style.left = `${l0}px`;
      crta.style.width = `${Math.max(3, l1 - l0)}px`;
      ime.style.left = `${Math.max(0, Math.min(l0, W - meri(p.k, '500 17px') - 74))}px`;
    }
    this.polje.style.height = `${(Math.max(5, ...this.redovi.values()) + 1) * RED + 6}px`;
  }
}

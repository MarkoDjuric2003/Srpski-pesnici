/** Crtanje života kao linija iznad i ispod glavne linije (vremenska linija i „U svom vremenu“ kod pesnika). */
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
  href: string;
}
/** Podaci za karticu na vremenskoj liniji. */
export interface PesnikKartice extends Pesnik {
  pr: string;
  bio: string;
  n: string;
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

function podeoci(sk: Skala, W: number, od = 14, do_ = W - 72): { g: number; x: number }[] {
  const izlaz: { g: number; x: number }[] = [];
  for (const d of sk.delovi) {
    const poGodini = ((d.x1 - d.x0) * W) / (d.do - d.od);
    const korak = [5, 10, 20, 50, 100].find((k) => k * poGodini >= 54) ?? 100;
    for (let g = Math.ceil(d.od / korak) * korak; g <= d.do; g += korak) {
      const x = sk.uX(g) * W;
      if (x >= od && x <= do_) izlaz.push({ g, x });
    }
  }
  return izlaz;
}
const crte = (sk: Skala, W: number, od?: number, do_?: number) =>
  podeoci(sk, W, od, do_).map((t) => `<span class="zivoti__crta" style="left:${t.x}px"></span>`).join('') +
  sk.prekidi.map((p) => `<span class="zivoti__rez" style="left:${((p.x0 + p.x1) / 2) * W}px"></span>`).join('');
const osa = (sk: Skala, W: number) =>
  `<div class="zivoti__osa">${podeoci(sk, W).map((t) => `<b style="left:${t.x}px">${t.g}</b>`).join('')}</div>`;

export interface Opcije {
  kont: HTMLElement;
  lista: Pesnik[];
  epohe: Epoha[];
  a: number;
  b: number;
  /** Sklonjene strane („gore“, „dole“). */
  sklonjeno: Set<string>;
  /** Pesnik čija je strana (mala linija). */
  ja?: string;
}

const pripremi = (o: Opcije) => {
  const W = o.kont.clientWidth;
  const sk = napraviSkalu(godineZivota(o.lista, o.a, o.b), { rub: 1, najmanje: 10, prag: 20, prekid: Math.min(0.08, 40 / W) });
  return { W, sk, X: (g: number) => sk.uX(g) * (W - 4), boje: new Map(o.epohe.map((e) => [e.id, e])) };
};

/** Glavna linija je u sredini, životi teku iznad i ispod nje. */
export function obeStrane(o: Opcije) {
  const { W, sk, X, boje } = pripremi(o);
  let { gore, dole } = podeliStrane(o.lista);
  const ja = o.lista.find((p) => p.id === o.ja);
  if (ja) {
    gore = o.lista.filter((p) => p !== ja && p.od <= ja.od);
    dole = o.lista.filter((p) => p !== ja && p.od > ja.od);
  }
  const jednaEpoha = new Set(o.lista.map((p) => p.e)).size === 1;
  const strana = (id: 'gore' | 'dole', l: Pesnik[]) => {
    const nazivi = ja ? (id === 'gore' ? 'Старији' : 'Млађи') : [...new Set(l.map((p) => p.e))].map((e) => boje.get(e)!.naziv).join(', ') + (jednaEpoha ? (id === 'gore' ? ' (горе)' : ' (доле)') : '');
    const skl = o.sklonjeno.has(id);
    const glava = l.length
      ? `<button type="button" class="zivoti__sklopi" data-sklopi="${id}" aria-expanded="${!skl}"><b>${nazivi}</b> <small>${brojPesnika(l.length)}</small> <span class="dugme">${skl ? 'Прикажи' : 'Склони'}</span></button>`
      : '';
    if (skl || !l.length) return { glava, polje: '' };
    const r = l.map((p) => polozaj(p, X, W, o.a, o.b));
    const { broj, red } = uSlobodneRedove(r);
    const y = (i: number) => (id === 'gore' ? broj - 1 - red[i]! : red[i]!) * RED;
    return { glava, polje: `<div class="zivoti__polje" style="height:${broj * RED + 4}px">${crte(sk, W - 4)}${r.map((x, i) => linija(x, y(i), boje.get(x.p.e)!.boja)).join('')}</div>` };
  };
  const g = strana('gore', gore);
  const d = strana('dole', dole);
  const jaRed = ja ? `<div class="zivoti__polje zivoti__polje--ja" style="height:${RED + 18}px">${linija(polozaj(ja, X, W, o.a, o.b), 4, boje.get(ja.e)!.boja, true)}</div>` : '';
  o.kont.innerHTML = g.glava + g.polje + jaRed + osa(sk, W - 4) + d.polje + d.glava;
}

/** Širina jednog natpisa godine na potezu. */
const GODINA = 46;

/** Godine na potezu: svaka je na sredini svoje crte; uz krajeve se pomeri unutra, a ako nema mesta, izostaje. */
function godineNaPotezu(sk: Skala, W: number): string {
  const rub = Math.max(8, W * 0.025);
  let kraj = 0;
  const natpisi = podeoci(sk, W, 4, W - 14).flatMap(({ g, x }) => {
    const levo = Math.max(rub, Math.min(W - rub - GODINA, x - GODINA / 2));
    if (Math.abs(levo + GODINA / 2 - x) > GODINA / 2 || levo < kraj) return [];
    kraj = levo + GODINA + 2;
    return `<b style="left:${levo.toFixed(1)}px">${g}</b>`;
  });
  return `<div class="zivoti__osa zivoti__osa--dno">${natpisi.join('')}</div>`;
}

/** Svi životi su iznad, najstariji na vrhu; glavna linija sa godinama je posebno (zalepljena za dno ekrana). */
export function iznadOse(o: Omit<Opcije, 'sklonjeno' | 'ja'> & { godine: HTMLElement }) {
  const { W, sk, X, boje } = pripremi({ ...o, sklonjeno: new Set() });
  const r = [...o.lista].sort((x, y) => x.od - y.od).map((p) => polozaj(p, X, W, o.a, o.b));
  const { broj, red } = uSlobodneRedove(r);
  o.kont.innerHTML = `<div class="zivoti__polje" style="height:${broj * RED + 6}px">${crte(sk, W - 4, 4, W - 14)}${r.map((x, i) => linija(x, red[i]! * RED, boje.get(x.p.e)!.boja)).join('')}</div>`;
  o.godine.innerHTML = godineNaPotezu(sk, W - 4);
}

/**
 * Filteri i deljeno stanje prikaza (pretraga, vremenska linija, mapa).
 * Stanje živi u URL parametrima, pa link može da se podeli:
 *   ?q=…&epoha=romantizam,realizam&tema=ljubav&rasp=setno&vrsta=…&pesnik=…
 * Raspon godina (&od=1840&do=1880) koristi samo vremenska linija.
 * Bez zavisnosti od pregledača, da bi moglo da se testira.
 */
import { normalizuj } from './pismo.ts';
import type { KPesma, KPesnik } from './tipovi.ts';

export interface Filteri {
  q: string;
  epoha: string[];
  vrsta: string[];
  tema: string[];
  rasp: string[];
  pesnik: string[];
  od: number | null;
  do: number | null;
}

export const LISTE = ['epoha', 'vrsta', 'tema', 'rasp', 'pesnik'] as const;
export type ListaFiltera = (typeof LISTE)[number];

export function prazniFilteri(): Filteri {
  return { q: '', epoha: [], vrsta: [], tema: [], rasp: [], pesnik: [], od: null, do: null };
}

/** Ukinute oznake (28. 12. 2026) i njihove zamene, da stari linkovi i dalje rade. */
const ZAMENE: Partial<Record<ListaFiltera, Record<string, string>>> = {
  tema: {
    'porodica-i-dom': 'dom-i-zavicaj',
    'zavicaj-i-tudjina': 'dom-i-zavicaj',
    'mladost-i-drustvo': 'mladost-i-veselje',
  },
  rasp: { pesimisticno: 'tuzno' },
};

const ID = /^[a-z0-9-]+$/;

/** Čita filtere iz URL parametara (nepoznate vrednosti se odbacuju kasnije, pri primeni). */
export function izParametara(search: string | URLSearchParams): Filteri {
  const p = typeof search === 'string' ? new URLSearchParams(search) : search;
  const f = prazniFilteri();
  f.q = (p.get('q') ?? '').slice(0, 100);
  for (const k of LISTE) {
    const vrednosti = (p.get(k) ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => ID.test(s))
      .map((s) => ZAMENE[k]?.[s] ?? s);
    f[k] = [...new Set(vrednosti)];
  }
  const broj = (s: string | null) => {
    if (!s || !/^\d{3,4}$/.test(s)) return null;
    return Number(s);
  };
  f.od = broj(p.get('od'));
  f.do = broj(p.get('do'));
  if (f.od !== null && f.do !== null && f.od > f.do) [f.od, f.do] = [f.do, f.od];
  return f;
}

/** Pravi upit „?a=b&…“ (prazan string ako nema filtera). Redosled ključeva je stalan. */
export function uParametre(f: Partial<Filteri>): string {
  const p = new URLSearchParams();
  if (f.q && f.q.trim()) p.set('q', f.q.trim());
  for (const k of LISTE) {
    const v = f[k];
    if (v && v.length) p.set(k, v.join(','));
  }
  if (f.od != null) p.set('od', String(f.od));
  if (f.do != null) p.set('do', String(f.do));
  const s = p.toString().replace(/%2C/g, ',');
  return s ? '?' + s : '';
}

/** Da li je pesnik živeo u rasponu [od, do] (preklapanje života sa rasponom). */
export function uRasponu(p: Pick<KPesnik, 'od' | 'do'>, od: number | null, doG: number | null): boolean {
  if (od !== null && p.do < od) return false;
  if (doG !== null && p.od > doG) return false;
  return true;
}

/** Pesnik prolazi filter epohe ako mu je glavna ili druga epoha izabrana. */
export function pesnikUEpohama(p: Pick<KPesnik, 'e' | 'e2'>, epohe: string[]): boolean {
  return epohe.length === 0 || epohe.includes(p.e) || (p.e2 !== null && epohe.includes(p.e2));
}

const nekiOd = (izabrano: string[], vrednosti: string[]) => izabrano.length === 0 || vrednosti.some((v) => izabrano.includes(v));

/**
 * Primena filtera (bez teksta upita) na pesme.
 * Unutar iste grupe važi „ili“ (Љубав или Природа), između grupa „и“.
 */
export function filtrirajPesme(pesme: KPesma[], pesnici: Map<string, KPesnik>, f: Filteri): KPesma[] {
  return pesme.filter((s) => {
    if (!pesnici.has(s.p)) return false;
    if (f.epoha.length && !f.epoha.includes(s.e)) return false;
    if (!nekiOd(f.vrsta, [s.v, ...s.sv])) return false;
    if (!nekiOd(f.tema, s.t)) return false;
    if (!nekiOd(f.rasp, s.ra)) return false;
    if (!nekiOd(f.pesnik, [s.p])) return false;
    return true;
  });
}

/** Pesnici koji prolaze filtere epohe, raspona i (ako su zadate) teme/raspoloženja svojih pesama. */
export function filtrirajPesnike(pesnici: KPesnik[], pesme: KPesma[], f: Pick<Filteri, 'epoha' | 'tema' | 'rasp' | 'od' | 'do'>): KPesnik[] {
  const imaPesmu = (id: string) =>
    pesme.some((s) => s.p === id && nekiOd(f.tema, s.t) && nekiOd(f.rasp, s.ra));
  return pesnici.filter(
    (p) =>
      pesnikUEpohama(p, f.epoha) &&
      uRasponu(p, f.od, f.do) &&
      (f.tema.length === 0 && f.rasp.length === 0 ? true : imaPesmu(p.id)),
  );
}

/* ---------- Pretraga teksta ---------- */

export interface DokumentPretrage {
  k: string;
  /** Normalizovani naslov, ime pesnika i stihovi (latinica bez dijakritika, mala slova). */
  naslov: string;
  pesnik: string;
  stihovi: string[];
}

export interface Pogodak {
  k: string;
  /** Veći je bolji. */
  poeni: number;
  /** Indeks stiha u kome je pogodak (ako je pogodak u tekstu). */
  stih: number | null;
}

/** Reči upita, normalizovane (bar 1 znak). */
export function reciUpita(q: string): string[] {
  return normalizuj(q)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Tačna pretraga: svaka reč upita mora da se pojavi (kao deo reči) u naslovu, imenu pesnika ili stihovima.
 * Bodovi: naslov > pesnik > stih; ceo upit kao niz u stihu donosi dodatne bodove.
 */
export function trazi(dokumenti: DokumentPretrage[], q: string): Pogodak[] {
  const reci = reciUpita(q);
  if (reci.length === 0) return [];
  const ceo = reci.join(' ');
  const izlaz: Pogodak[] = [];
  for (const d of dokumenti) {
    const sve = `${d.naslov} ${d.pesnik} ${d.stihovi.join(' ')}`;
    if (!reci.every((r) => sve.includes(r))) continue;
    let poeni = 0;
    let stih: number | null = null;
    for (const r of reci) {
      if (d.naslov.includes(r)) poeni += d.naslov.split(/\s+/).some((w) => w.startsWith(r)) ? 6 : 4;
      else if (d.pesnik.includes(r)) poeni += d.pesnik.split(/\s+/).some((w) => w.startsWith(r)) ? 5 : 3;
      else poeni += 1;
    }
    if (d.naslov.includes(ceo)) poeni += 5;
    const iCeo = d.stihovi.findIndex((s) => s.includes(ceo));
    if (iCeo >= 0) {
      stih = iCeo;
      if (reci.length > 1) poeni += 3;
    } else if (!reci.every((r) => d.naslov.includes(r) || d.pesnik.includes(r))) {
      stih = d.stihovi.findIndex((s) => reci.some((r) => s.includes(r)));
      if (stih < 0) stih = null;
    }
    izlaz.push({ k: d.k, poeni, stih });
  }
  return izlaz.sort((a, b) => b.poeni - a.poeni || a.k.localeCompare(b.k));
}

/** Normalizovani stihovi teksta pesme (prazni redovi se izostavljaju). */
export function stihoviZaPretragu(telo: string): { izvorni: string[]; norm: string[] } {
  const izvorni = telo.split('\n').map((s) => s.trim()).filter(Boolean);
  return { izvorni, norm: izvorni.map(normalizuj) };
}

/* ---------- Slične pesme ---------- */

/** Slične pesme: zajedničke teme (2 boda), raspoloženje kraja (2), drugo raspoloženje (1), ista glavna vrsta (1). */
export function slicnePesme(pesma: KPesma, sve: KPesma[], koliko = 4): KPesma[] {
  return sve
    .filter((s) => s.k !== pesma.k && s.p !== pesma.p)
    .map((s) => {
      let b = 0;
      b += 2 * s.t.filter((t) => pesma.t.includes(t)).length;
      if (s.ra[0] === pesma.ra[0]) b += 2;
      else if (s.ra.some((r) => pesma.ra.includes(r))) b += 1;
      if (s.v === pesma.v) b += 1;
      return { s, b };
    })
    .filter((x) => x.b >= 3)
    .sort((a, b) => b.b - a.b || a.s.k.localeCompare(b.s.k))
    .slice(0, koliko)
    .map((x) => x.s);
}

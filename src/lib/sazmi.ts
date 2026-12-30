/**
 * Sažet zapis podataka koji se šalju stranama (manji fajlovi, isti podaci posle raspakivanja).
 * `sazmi…` se zove pri build-u, `raspakuj…` u pregledaču; tests/sazmi.test.ts proverava da je sve isto.
 */
import type { KPodaci, KPesma } from './tipovi';

/** Pesma: [ime u putanji, naslov, godina, epoha, rod, vrsta, sporedne, teme, raspoloženja, mesta, znaci]; reči su brojevi iz rečnika. */
type Red = [string, string, number | null, number, number, number, number[], number[], number[], number[], number];
export interface SazetiPodaci extends Omit<KPodaci, 'pesme'> {
  reci: string[];
  /** Pesme po pesniku. */
  pesme: [string, Red[]][];
}

export function sazmiPodatke(d: KPodaci): SazetiPodaci {
  const reci: string[] = [];
  const broj = new Map<string, number>();
  const r = (s: string) => {
    if (!broj.has(s)) broj.set(s, reci.push(s) - 1);
    return broj.get(s)!;
  };
  const pesme: SazetiPodaci['pesme'] = [];
  for (const s of d.pesme) {
    if (pesme.at(-1)?.[0] !== s.p) pesme.push([s.p, []]);
    pesme.at(-1)![1].push([
      s.k.slice(s.p.length + 1), s.n, s.g, r(s.e), r(s.r), r(s.v), s.sv.map(r), s.t.map(r), s.ra.map(r), s.m.map(r), (s.ok ? 1 : 0) + (s.bt ? 2 : 0),
    ]);
  }
  return { ...d, reci, pesme };
}

export function raspakujPodatke({ reci, pesme, ...d }: SazetiPodaci): KPodaci {
  const r = (i: number) => reci[i];
  return {
    ...d,
    pesme: pesme.flatMap(([p, redovi]) =>
      redovi.map(([k, n, g, e, rod, v, sv, t, ra, m, z]): KPesma => ({
        k: `${p}/${k}`, p, n, g, e: r(e), r: r(rod), v: r(v), sv: sv.map(r), t: t.map(r), ra: ra.map(r), ok: (z & 1) > 0, bt: (z & 2) > 0, m: m.map(r),
      })),
    ),
  };
}

/* ---------- Pesma dana ---------- */

export interface Kandidat {
  k: string;
  n: string;
  p: string;
  g: string;
  e: string;
  b: string;
  s: string[];
  o: string[];
}
/** Sve pesme dana, bez samih stihova: umesto stiha stoji njegov redni broj u stihovi.json (od 1), a 0 je razmak. */
export interface SazetiDani {
  /** Pesnik i epoha: [p, g, e, b]. */
  ko: [string, string, string, string][];
  oznake: string[];
  /** [naslov, ko, oznake, stihovi], istim redom kao ključevi. */
  pesme: [string, number, number[], number[]][];
}

export function sazmiDane(lista: Kandidat[], stihovi: Record<string, string[]>): SazetiDani {
  const ko = new Map<string, number>();
  const oz = new Map<string, number>();
  const r = (m: Map<string, number>, s: string) => {
    if (!m.has(s)) m.set(s, m.size);
    return m.get(s)!;
  };
  const pesme = lista.map((x): SazetiDani['pesme'][number] => {
    let od = 0;
    const s = x.s.map((red) => {
      if (!red) return 0;
      const i = stihovi[x.k].indexOf(red, od);
      if (i < 0) throw new Error(`Песма дана: нема стиха у ${x.k}`);
      od = i + 1;
      return od;
    });
    return [x.n, r(ko, JSON.stringify([x.p, x.g, x.e, x.b])), x.o.map((o) => r(oz, o)), s];
  });
  return { ko: [...ko.keys()].map((x) => JSON.parse(x)), oznake: [...oz.keys()], pesme };
}

export function raspakujDan(d: SazetiDani, i: number, k: string, stihovi: Record<string, string[]>): Kandidat {
  const [n, ko, o, s] = d.pesme[i];
  const [p, g, e, b] = d.ko[ko];
  return { k, n, p, g, e, b, s: s.map((x) => (x ? stihovi[k][x - 1] : '')), o: o.map((x) => d.oznake[x]) };
}

/** Ključevi „pesnik/pesma“, grupisani po pesniku. */
export function sazmiKljuceve(kljucevi: string[]): [string, string][] {
  const iz: [string, string][] = [];
  for (const k of kljucevi) {
    const [p, s] = k.split('/');
    if (iz.at(-1)?.[0] === p) iz.at(-1)![1] += ` ${s}`;
    else iz.push([p, s]);
  }
  return iz;
}
export const raspakujKljuceve = (l: [string, string][]) => l.flatMap(([p, s]) => s.split(' ').map((x) => `${p}/${x}`));

/* ---------- „U svom vremenu“ na strani pesnika ---------- */

interface Zivot {
  id: string;
  ime: string;
  k: string;
  od: number;
  do: number;
  z: string;
  e: string;
  href: string;
}
/** [id, ime, od, do, epoha, kratko ime?, život?]; kratko ime i „1876–1938“ se izostavljaju kad slede iz ostalog. */
export type SazetZivot = [string, string, number, number, number, (string | 0)?, string?];

const poslednjaRec = (ime: string) => ime.slice(ime.lastIndexOf(' ') + 1);
export function sazmiZivot(p: Zivot, epohe: { id: string }[]): SazetZivot {
  const k = p.k === poslednjaRec(p.ime) ? 0 : p.k;
  const z = p.z === `${p.od}–${p.do}` ? '' : p.z;
  const e = epohe.findIndex((x) => x.id === p.e);
  return [p.id, p.ime, p.od, p.do, e, ...(z ? ([k, z] as const) : k ? ([k] as const) : ([] as const))];
}
export function raspakujZivot([id, ime, od, d, e, k, z]: SazetZivot, epohe: { id: string }[], veza: (id: string) => string): Zivot {
  return { id, ime, k: k || poslednjaRec(ime), od, do: d, z: z ?? `${od}–${d}`, e: epohe[e].id, href: veza(id) };
}

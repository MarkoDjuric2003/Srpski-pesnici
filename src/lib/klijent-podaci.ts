/** Pravi sažete podatke za ostrva (pri build-u). */
import { getCollection } from 'astro:content';
import { ucitajOsnovu } from './podaci';
import { godinaTekst, kratkaImena } from './pesnici';
import { inicijali } from './pismo';
import type { KPodaci, KPesma, KMesto } from './tipovi';
import pol from '../data/pol.json';
import { veraPesnika } from './vera';

/** Ključ pesme „pesnik/pesma“ (isti kao putanja stranice /pesme/pesnik/pesma/). */
export const kljucPesme = (e: { data: { id: string; pesnik: { id: string } } }) => `${e.data.pesnik.id}/${e.data.id}`;

/** Prvi neprazan stih teksta pesme. */
export function prviStih(telo: string | undefined): string {
  return (telo ?? '').split('\n').map((s) => s.trim()).find(Boolean) ?? '';
}

let kes: Promise<KPodaci> | null = null;

export function klijentPodaci(): Promise<KPodaci> {
  kes ??= napravi();
  return kes;
}

async function napravi(): Promise<KPodaci> {
  const { epohe, redEpoha, mesta, pesnici } = await ucitajOsnovu();
  const [rodovi, vrste, teme, raspolozenja, pesme] = await Promise.all([
    getCollection('rodovi'),
    getCollection('vrste'),
    getCollection('teme'),
    getCollection('raspolozenja'),
    getCollection('pesme'),
  ]);
  const kratka = kratkaImena(pesnici);
  const epohaPesnika = new Map(pesnici.map((p) => [p.id, p.epohaId]));

  const kPesme: KPesma[] = pesme
    .map((e) => ({
      k: kljucPesme(e),
      p: e.data.pesnik.id,
      n: e.data.naslov,
      g: e.data.godina,
      e: e.data.epoha_pesme?.id ?? epohaPesnika.get(e.data.pesnik.id)!,
      r: e.data.rod.id,
      v: e.data.glavna_vrsta.id,
      sv: e.data.sporedne_vrste.map((x) => x.id),
      t: e.data.teme.map((x) => x.id),
      ra: e.data.raspolozenja.map((x) => x.id),
      ok: e.data.status === 'provereno',
      bt: e.data.bez_teksta,
      m: e.data.mesta_u_pesmi.map((x) => x.id),
    }))
    .sort((a, b) => a.k.localeCompare(b.k));

  // Samo mesta koja se negde koriste.
  const koriscena = new Set<string>();
  for (const p of pesnici) {
    if (p.mestoRodjenja) koriscena.add(p.mestoRodjenja.id);
    if (p.mestoSmrti) koriscena.add(p.mestoSmrti.id);
  }
  for (const p of kPesme) p.m.forEach((m) => koriscena.add(m));
  const kMesta: KMesto[] = [...mesta.entries()]
    .filter(([id]) => koriscena.has(id))
    .map(([id, m]) => ({
      id,
      naziv: m.naziv,
      ...(m.odrednica ? { odrednica: m.odrednica } : {}),
      lat: m.lat,
      lon: m.lon,
      ...(m.priblizno ? { priblizno: true } : {}),
    }));

  const stavka = (x: { id: string; data: { naziv: string; kratko?: string } }) => ({
    id: x.id,
    naziv: x.data.naziv,
    kratko: x.data.kratko ?? x.data.naziv,
  });

  return {
    epohe: redEpoha.map((id) => ({ id, ...epohe.get(id)! })),
    rodovi: rodovi.filter((r) => r.data.u_sajtu).map(stavka),
    vrste: vrste.filter((v) => kPesme.some((p) => p.v === v.id || p.sv.includes(v.id))).map((v) => ({ ...stavka(v), rod: v.data.rod.id })),
    teme: teme.map(stavka),
    raspolozenja: raspolozenja.map(stavka),
    mesta: kMesta,
    pesnici: pesnici.map((p) => ({
      id: p.id,
      ime: p.ime,
      kratko: kratka.get(p.id) ?? p.ime,
      ini: inicijali(p.ime),
      od: p.rodjen.godina,
      do: p.umro.godina,
      odP: p.rodjen.priblizno,
      doP: p.umro.priblizno,
      odT: godinaTekst(p.rodjen),
      doT: godinaTekst(p.umro),
      e: p.epohaId,
      e2: p.epoha2Id,
      mr: p.mestoRodjenja?.id ?? null,
      ms: p.mestoSmrti?.id ?? null,
      mrN: !!p.mesto_rodjenja_nesigurno,
      msN: !!p.mesto_smrti_nesigurno,
      ...(p.pravac ? { pr: p.pravac } : {}),
      ...(pol.zene.includes(p.id) ? { z: true } : {}),
      ...(veraPesnika(p.id) ? { v: veraPesnika(p.id)! } : {}),
    })),
    pesme: kPesme,
  };
}

/** JSON bezbedan za umetanje u <script type="application/json">. */
export function jsonZaSkriptu(v: unknown): string {
  return JSON.stringify(v).replace(/</g, '\\u003c');
}

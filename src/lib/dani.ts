/** Kandidati za „песму дана“ (pri build-u): samo pesme sa tekstom; redosled po ključu je stalan, da izbor zavisi samo od datuma. */
import { getCollection } from 'astro:content';
import { ucitajOsnovu } from './podaci';
import { kljucPesme } from './klijent-podaci';
import { pocetakPesme } from './pesma-dana';
import type { Kandidat } from './sazmi';

export async function kandidatiZaDan(): Promise<Kandidat[]> {
  const [{ pesnici, epohe }, svePesme, vrste, teme, raspolozenja] = await Promise.all([
    ucitajOsnovu(),
    getCollection('pesme'),
    getCollection('vrste'),
    getCollection('teme'),
    getCollection('raspolozenja'),
  ]);
  const kratko = (l: { id: string; data: { naziv: string; kratko?: string } }[]) => new Map(l.map((x) => [x.id, x.data.kratko ?? x.data.naziv]));
  const kV = kratko(vrste);
  const kT = kratko(teme);
  const kR = kratko(raspolozenja);
  const pesnikPo = new Map(pesnici.map((p) => [p.id, p]));
  return svePesme
    .filter((e) => !e.data.bez_teksta)
    .map((e) => {
      const p = pesnikPo.get(e.data.pesnik.id)!;
      const ep = e.data.epoha_pesme ? epohe.get(e.data.epoha_pesme.id)! : p.epohaPodaci;
      return {
        k: kljucPesme(e),
        n: e.data.naslov,
        p: p.ime,
        g: `${p.rodjen.tekst ?? p.rodjen.godina}–${p.umro.tekst ?? p.umro.godina}`,
        e: ep.naziv.toLowerCase(),
        b: ep.boja,
        s: pocetakPesme(e.body ?? ''),
        o: [kV.get(e.data.glavna_vrsta.id)!, kT.get(e.data.teme[0].id)!, kR.get(e.data.raspolozenja[0].id)!],
      };
    })
    .sort((a, b) => a.k.localeCompare(b.k));
}

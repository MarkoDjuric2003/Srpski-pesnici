/** Učitavanje kolekcija sa razrešenim vezama (koristi se samo pri build-u). */
import { getCollection } from 'astro:content';

export async function ucitajOsnovu() {
  const [epoheLista, mestaLista, pesniciLista] = await Promise.all([
    getCollection('epohe'),
    getCollection('mesta'),
    getCollection('pesnici'),
  ]);
  const epohe = new Map(epoheLista.map((e) => [e.id, e.data]));
  const redEpoha = epoheLista.map((e) => e.id);
  const mesta = new Map(mestaLista.map((m) => [m.id, m.data]));

  const pesnici = pesniciLista
    .map((p) => {
      const d = p.data;
      const epoha = epohe.get(d.epoha.id)!;
      const epoha2 = d.epoha2 ? epohe.get(d.epoha2.id)! : null;
      return {
        id: p.id,
        ...d,
        epohaId: d.epoha.id,
        epoha2Id: d.epoha2?.id ?? null,
        epohaPodaci: epoha,
        epoha2Podaci: epoha2,
        mestoRodjenja: d.mesto_rodjenja ? { id: d.mesto_rodjenja.id, ...mesta.get(d.mesto_rodjenja.id)! } : null,
        mestoSmrti: d.mesto_smrti ? { id: d.mesto_smrti.id, ...mesta.get(d.mesto_smrti.id)! } : null,
      };
    })
    .sort((a, b) => a.rodjen.godina - b.rodjen.godina || a.prezime_za_sortiranje.localeCompare(b.prezime_za_sortiranje, 'sr') || a.id.localeCompare(b.id));

  return { epohe, redEpoha, mesta, pesnici };
}

export type Pesnik = Awaited<ReturnType<typeof ucitajOsnovu>>['pesnici'][number];

/** Čita prave podatke sajta bez Astro-a, u obliku koji kviz očekuje. */
import { readdirSync, readFileSync } from 'node:fs';
import { procitajPesmu } from '../../scripts/lib/frontmatter.mjs';
import { godinaTekst, kratkaImena } from '../../src/lib/pesnici.ts';
import type { KPodaci } from '../../src/lib/tipovi.ts';

const src = new URL('../../src/', import.meta.url);
const json = (put: string) => JSON.parse(readFileSync(new URL(put, src), 'utf8'));

export function ucitajZaKviz(): { podaci: KPodaci; strofe: Record<string, string[][]> } {
  const sirovi = readdirSync(new URL('content/pesnici/', src)).map((f) => json(`content/pesnici/${f}`));
  const kratka = kratkaImena(sirovi);
  const zene: string[] = json('data/pol.json').zene;
  const strofe: Record<string, string[][]> = {};
  const pesme = [];
  for (const f of readdirSync(new URL('content/pesme/', src), { recursive: true }) as string[]) {
    if (!f.endsWith('.md')) continue;
    const { podaci: p, telo } = procitajPesmu(readFileSync(new URL(`content/pesme/${f}`, src), 'utf8')) as { podaci: Record<string, string>; telo: string };
    const k = `${p.pesnik}/${p.id}`;
    pesme.push({ k, p: p.pesnik, n: p.naslov });
    strofe[k] = telo.replace(/\r/g, '').split(/\n\s*\n/).map((s) => s.split('\n').map((r) => r.trim()).filter(Boolean)).filter((s) => s.length);
  }
  pesme.sort((a, b) => a.k.localeCompare(b.k));
  const pesnici = sirovi.map((p) => ({
    id: p.id, ime: p.ime, kratko: kratka.get(p.id)!, ini: '', od: p.rodjen.godina, do: p.umro.godina, odP: p.rodjen.priblizno, doP: p.umro.priblizno,
    odT: godinaTekst(p.rodjen), doT: godinaTekst(p.umro), e: p.epoha, e2: p.epoha2 ?? null, mr: p.mesto_rodjenja ?? null, ms: p.mesto_smrti ?? null,
    mrN: !!p.mesto_rodjenja_nesigurno, msN: !!p.mesto_smrti_nesigurno, ...(zene.includes(p.id) ? { z: true } : {}),
  }));
  return { podaci: { epohe: json('data/epohe.json'), mesta: json('data/mesta.json'), pesnici, pesme, rodovi: [], vrste: [], teme: [], raspolozenja: [] } as unknown as KPodaci, strofe };
}

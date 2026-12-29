#!/usr/bin/env node
/**
 * Upisuje mesta koja se pominju u pesmama:
 *   scripts/mesta-iz-pesama.json   mesta (koordinate)          → src/data/mesta.json
 *   scripts/mesta-po-pesmi.json    "pesnik/pesma": [id mesta]  → mesta_u_pesmi u src/content/pesme
 * Isti spisak čita i napravi-pesme.mjs, pa oznake preživljavaju ponovno pravljenje pesama.
 *
 *   node scripts/obelezi-mesta.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KOREN = new URL('..', import.meta.url).pathname;
const citaj = (f) => JSON.parse(readFileSync(join(KOREN, f), 'utf8'));

const iz = citaj('scripts/mesta-iz-pesama.json');
const nova = new Set(iz.map((m) => m.id));
const mesta = [...citaj('src/data/mesta.json').filter((m) => !nova.has(m.id)), ...iz].sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'));
writeFileSync(join(KOREN, 'src/data/mesta.json'), JSON.stringify(mesta, null, 2) + '\n');

const postoji = new Set(mesta.map((m) => m.id));
let upisano = 0;
for (const [kljuc, lista] of Object.entries(citaj('scripts/mesta-po-pesmi.json'))) {
  const nepoznata = lista.filter((id) => !postoji.has(id));
  if (nepoznata.length) throw new Error(`${kljuc}: nepoznata mesta ${nepoznata.join(', ')}`);
  const put = join(KOREN, 'src/content/pesme', `${kljuc}.md`);
  if (!existsSync(put)) {
    console.warn(`Nema pesme ${kljuc}`);
    continue;
  }
  const staro = readFileSync(put, 'utf8');
  const novo = staro.replace(/^mesta_u_pesmi: .*$/m, () => `mesta_u_pesmi: ${JSON.stringify(lista)}`);
  if (novo !== staro) {
    writeFileSync(put, novo);
    upisano++;
  }
}
console.log(`Mesta: ${mesta.length}; pesama izmenjeno: ${upisano}`);

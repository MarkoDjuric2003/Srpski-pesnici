#!/usr/bin/env node
/**
 * npm run proveri — provera podataka pre svakog commita.
 *
 * Zod šeme proverava `astro sync` (u package.json pre ove skripte).
 * Ova skripta proverava ono što šeme ne mogu: veze između fajlova, brojeve i pravila klasifikacije.
 * Greška (✗) zaustavlja proveru; upozorenje (!) samo se ispisuje i ide u izveštaj.
 *
 * Faza 0: podataka još nema, pa se proverava samo struktura. Provere podataka se dodaju u fazama 1–3.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const KOREN = new URL('..', import.meta.url).pathname;
const greske = [];
const upozorenja = [];

const greska = (poruka) => greske.push(poruka);
const upozori = (poruka) => upozorenja.push(poruka);

/** Svi fajlovi sa datim nastavkom u folderu (rekurzivno). */
function fajlovi(folder, nastavak) {
  const pun = join(KOREN, folder);
  if (!existsSync(pun)) return [];
  const izlaz = [];
  for (const ime of readdirSync(pun)) {
    const putanja = join(pun, ime);
    if (statSync(putanja).isDirectory()) izlaz.push(...fajlovi(relative(KOREN, putanja), nastavak));
    else if (ime.endsWith(nastavak)) izlaz.push(putanja);
  }
  return izlaz;
}

function citajJson(putanja) {
  try {
    return JSON.parse(readFileSync(putanja, 'utf8'));
  } catch (e) {
    greska(`${relative(KOREN, putanja)}: nije ispravan JSON (${e.message})`);
    return null;
  }
}

// ── Struktura projekta ─────────────────────────────────────────────
for (const obavezno of ['src/layouts/Osnova.astro', 'src/lib/pismo.ts', 'src/styles/tokeni.css', 'README.md']) {
  if (!existsSync(join(KOREN, obavezno))) greska(`nedostaje ${obavezno}`);
}

// ── Svi JSON fajlovi moraju biti ispravni ──────────────────────────
const jsonFajlovi = [...fajlovi('src/data', '.json'), ...fajlovi('src/content', '.json')];
for (const f of jsonFajlovi) citajJson(f);

// ── Ispis ───────────────────────────────────────────────────────────
const brojPesnika = fajlovi('src/content/pesnici', '.json').length;
const brojPesama = fajlovi('src/content/pesme', '.md').length;
console.log(`Провера: ${jsonFajlovi.length} JSON фајлова, ${brojPesnika} песника, ${brojPesama} песама.`);

for (const u of upozorenja) console.log(`  ! ${u}`);
for (const g of greske) console.error(`  ✗ ${g}`);

if (greske.length > 0) {
  console.error(`\nПровера НИЈЕ прошла: ${greske.length} грешака, ${upozorenja.length} упозорења.`);
  process.exit(1);
}
console.log(`Провера је прошла (${upozorenja.length} упозорења).`);

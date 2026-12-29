#!/usr/bin/env node
/**
 * npm run proveri — provera podataka pre svakog commita.
 *
 * Zod šeme (src/content.config.ts) proverava `astro sync`, koji se pokreće pre ove skripte.
 * Ova skripta proverava ono što šeme ne mogu: veze između fajlova, brojeve i pravila.
 * Greška (✗) zaustavlja proveru; upozorenje (!) se samo ispisuje.
 *
 * Provere pesama (teme 1–3, raspoloženja 1–2, vrsta pripada rodu…) uključuju se čim postoji prva pesma.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, basename } from 'node:path';

const KOREN = new URL('..', import.meta.url).pathname;
const greske = [];
const upozorenja = [];
const greska = (poruka) => greske.push(poruka);
const upozori = (poruka) => upozorenja.push(poruka);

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
    greska(`${relative(KOREN, putanja)}: није исправан JSON (${e.message})`);
    return null;
  }
}

function lista(putanja) {
  const p = join(KOREN, putanja);
  if (!existsSync(p)) {
    greska(`недостаје ${putanja}`);
    return [];
  }
  const d = citajJson(p);
  if (!Array.isArray(d)) {
    greska(`${putanja}: очекиван је низ`);
    return [];
  }
  return d;
}

function jedinstveni(stavke, opis) {
  const vidjeno = new Set();
  for (const s of stavke) {
    if (!s?.id) greska(`${opis}: ставка без id`);
    else if (vidjeno.has(s.id)) greska(`${opis}: дупли id „${s.id}“`);
    vidjeno.add(s?.id);
  }
  return vidjeno;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ── Struktura ───────────────────────────────────────────────────────
for (const obavezno of ['src/layouts/Osnova.astro', 'src/lib/pismo.ts', 'src/styles/tokeni.css', 'src/content.config.ts', 'README.md']) {
  if (!existsSync(join(KOREN, obavezno))) greska(`недостаје ${obavezno}`);
}
for (const f of [...fajlovi('src/data', '.json'), ...fajlovi('src/content', '.json')]) citajJson(f);

// ── Epohe, mesta, rečnici ──────────────────────────────────────────
const epohe = lista('src/data/epohe.json');
const idEpoha = jedinstveni(epohe, 'епохе');
if (epohe.length !== 7) greska(`епоха треба да буде 7, а има ${epohe.length}`);
for (const e of epohe) if (e.od >= e.do) greska(`епоха ${e.id}: „од“ мора бити пре „до“`);

const mesta = lista('src/data/mesta.json');
const idMesta = jedinstveni(mesta, 'места');
for (const m of mesta) {
  if (!SLUG.test(m.id)) greska(`место ${m.id}: id није исправан slug`);
  if (typeof m.lat !== 'number' || typeof m.lon !== 'number') greska(`место ${m.id} (${m.naziv}): нема координате`);
  else if (Math.abs(m.lat) > 90 || Math.abs(m.lon) > 180) greska(`место ${m.id}: координате ван опсега`);
}

const rodovi = lista('src/data/recnici/rodovi.json');
const vrste = lista('src/data/recnici/vrste.json');
const teme = lista('src/data/recnici/teme.json');
const raspolozenja = lista('src/data/recnici/raspolozenja.json');
const idRodova = jedinstveni(rodovi, 'родови');
const idVrsta = jedinstveni(vrste, 'врсте');
const idTema = jedinstveni(teme, 'теме');
const idRaspolozenja = jedinstveni(raspolozenja, 'расположења');
if (rodovi.length !== 4) greska(`родова треба да буде 4, а има ${rodovi.length}`);
if (teme.length !== 12) greska(`тема треба да буде 12, а има ${teme.length}`);
if (raspolozenja.length !== 8) greska(`расположења треба да буде 8, а има ${raspolozenja.length}`);
const rodVrste = new Map(vrste.map((v) => [v.id, v.rod]));
for (const v of vrste) if (!idRodova.has(v.rod)) greska(`врста ${v.id}: непознат род „${v.rod}“`);
const lirske = vrste.filter((v) => v.rod === 'lirska').length;
if (lirske !== 9) greska(`лирских врста треба да буде 9, а има ${lirske}`);

// ── Pesnici ─────────────────────────────────────────────────────────
const pesnici = fajlovi('src/content/pesnici', '.json').map((f) => ({ f, p: citajJson(f) })).filter((x) => x.p);
const idPesnika = jedinstveni(pesnici.map((x) => x.p), 'песници');
for (const { f, p } of pesnici) {
  const ko = p.ime ?? basename(f);
  if (basename(f, '.json') !== p.id) greska(`${ko}: име фајла (${basename(f)}) и id (${p.id}) се не слажу`);
  if (!SLUG.test(p.id)) greska(`${ko}: id није исправан slug`);
  if (!idEpoha.has(p.epoha)) greska(`${ko}: непозната епоха „${p.epoha}“`);
  if (p.epoha2 !== undefined && !idEpoha.has(p.epoha2)) greska(`${ko}: непозната друга епоха „${p.epoha2}“`);
  if (p.epoha2 === p.epoha) greska(`${ko}: друга епоха је иста као прва`);
  for (const polje of ['mesto_rodjenja', 'mesto_smrti']) {
    if (p[polje] !== null && !idMesta.has(p[polje])) greska(`${ko}: ${polje} „${p[polje]}“ не постоји у mesta.json`);
    if (p[polje] === null) upozori(`${ko}: ${polje} непознато (нема тачке на мапи)`);
  }
  if (!p.rodjen || !p.umro) greska(`${ko}: недостаје година рођења или смрти`);
  else if (p.rodjen.godina >= p.umro.godina) greska(`${ko}: година рођења није пре године смрти`);
  if (!p.biografija?.trim()) greska(`${ko}: нема биографије`);
  else {
    const recenica = (p.biografija.match(/(?<!(?:^|\s)\p{Lu})[.!?](?=\s+[„"]?\p{Lu}|\s*$)/gu) ?? []).length;
    if (recenica < 2) upozori(`${ko}: биографија има ${recenica} реченицу (тражено 2–4)`);
    if (recenica > 4) upozori(`${ko}: биографија има ${recenica} реченица (тражено 2–4)`);
  }
  if (!Array.isArray(p.izvori) || p.izvori.length === 0) greska(`${ko}: нема извора`);
  if (!p.wikidata) upozori(`${ko}: нема Wikidata ID`);
}
// Broj pesnika prati tabelu (63 od 14. 12. 2026, posle dodavanja Nušića).
if (pesnici.length < 60) upozori(`песника има само ${pesnici.length}`);

// ── Pesme ───────────────────────────────────────────────────────────
// Frontmatter pesama je YAML; provera klasifikacije uključuje se sa prvom pesmom (faza 2).
const pesme = fajlovi('src/content/pesme', '.md');
if (pesme.length > 0) {
  const { proveriPesme } = await import('./lib/provera-pesama.mjs');
  proveriPesme({
    pesme,
    KOREN,
    greska,
    upozori,
    idPesnika,
    idRodova,
    idVrsta,
    idTema,
    idRaspolozenja,
    idEpoha,
    idMesta,
    rodVrste,
    rodovi,
    smrtPesnika: new Map(pesnici.map(({ p }) => [p.id, p.umro?.godina])),
  });
}

// ── Ispis ───────────────────────────────────────────────────────────
console.log(
  `Провера: ${epohe.length} епоха, ${mesta.length} места, ${rodovi.length} рода, ${vrste.length} врста, ` +
    `${teme.length} тема, ${raspolozenja.length} расположења, ${pesnici.length} песника, ${pesme.length} песама.`,
);
for (const u of upozorenja) console.log(`  ! ${u}`);
for (const g of greske) console.error(`  ✗ ${g}`);
if (greske.length > 0) {
  console.error(`\nПровера НИЈЕ прошла: ${greske.length} грешака, ${upozorenja.length} упозорења.`);
  process.exit(1);
}
console.log(`Провера је прошла (${upozorenja.length} упозорења).`);

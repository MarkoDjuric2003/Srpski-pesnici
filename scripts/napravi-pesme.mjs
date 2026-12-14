#!/usr/bin/env node
/**
 * Pravi fajlove pesama (src/content/pesme/<pesnik>/<id>.md) iz:
 *   - klasifikacije: scripts/klasifikacija/*.json  (predlozi; niz zapisa po epohi)
 *   - tekstova:      scripts/preuzimanje/tekstovi/<pesnik>/<id>.txt + .json (mašinski preuzeti sa Wikizvornika)
 *
 *   node scripts/napravi-pesme.mjs            pravi samo pesme koje još ne postoje
 *   node scripts/napravi-pesme.mjs --prepisi  prepisuje i postojeće, OSIM onih sa statusom „provereno“
 *
 * Tekst pesme se nikad ne kuca ručno: uzima se doslovno iz preuzetog fajla.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { procitajPesmu, napisiPesmu } from './lib/frontmatter.mjs';

const KOREN = new URL('..', import.meta.url).pathname;
const prepisi = process.argv.includes('--prepisi');
const folderKlas = join(KOREN, 'scripts/klasifikacija');
const NAZIV_IZVORA = { 'sr.wikisource.org': 'Викизворник', 'hr.wikisource.org': 'Wikizvor (хрватски Викизворник)', 'bs.wikisource.org': 'Wikizvor (босански Викизворник)' };

let napravljeno = 0;
let preskoceno = 0;
const problemi = [];

for (const f of readdirSync(folderKlas).filter((x) => x.endsWith('.json')).sort()) {
  const zapisi = JSON.parse(readFileSync(join(folderKlas, f), 'utf8'));
  for (const z of zapisi) {
    const ciljFolder = join(KOREN, 'src/content/pesme', z.pesnik);
    const cilj = join(ciljFolder, `${z.id}.md`);
    if (existsSync(cilj)) {
      const { podaci } = procitajPesmu(readFileSync(cilj, 'utf8'));
      if (!prepisi || podaci.status === 'provereno') {
        preskoceno++;
        continue;
      }
    }
    const izvorId = z.tekst_iz ?? z.id;
    const putMeta = join(KOREN, 'scripts/preuzimanje/tekstovi', z.pesnik, `${izvorId}.json`);
    if (!existsSync(putMeta)) {
      problemi.push(`${z.pesnik}/${z.id}: нема преузетог текста (${izvorId})`);
      continue;
    }
    const meta = JSON.parse(readFileSync(putMeta, 'utf8'));
    let tekst = z.bez_teksta ? '' : readFileSync(join(KOREN, 'scripts/preuzimanje/tekstovi', z.pesnik, `${izvorId}.txt`), 'utf8').trim();
    const imaCirilice = /[Ѐ-ӿ]/.test(tekst);
    const podaci = {
      id: z.id,
      naslov: z.naslov,
      pesnik: z.pesnik,
      godina: z.godina ?? null,
      priblizno: z.priblizno ?? false,
      zbirka: z.zbirka ?? null,
      ciklus: z.ciklus ?? null,
      rod: z.rod,
      glavna_vrsta: z.glavna_vrsta,
      sporedne_vrste: z.sporedne_vrste ?? [],
      teme: z.teme,
      raspolozenja: z.raspolozenja,
      ...(z.epoha_pesme ? { epoha_pesme: z.epoha_pesme } : {}),
      mesta_u_pesmi: z.mesta_u_pesmi ?? [],
      izvor: {
        naziv: NAZIV_IZVORA[meta.sajt] ?? meta.sajt,
        url: z.bez_teksta ? meta.url : meta.trajna_veza,
        pristupljeno: meta.preuzeto,
      },
      status: 'predlog',
      obrazlozenje: z.obrazlozenje,
      ...(z.napomena ? { napomena: z.napomena } : {}),
      pismo: tekst && !imaCirilice ? 'lat' : 'cir',
      bez_teksta: !!z.bez_teksta,
    };
    mkdirSync(ciljFolder, { recursive: true });
    writeFileSync(cilj, napisiPesmu(podaci, tekst));
    napravljeno++;
  }
}

console.log(`Направљено: ${napravljeno}, прескочено (већ постоји): ${preskoceno}.`);
problemi.forEach((p) => console.log('  ! ' + p));
if (problemi.length) process.exitCode = 1;

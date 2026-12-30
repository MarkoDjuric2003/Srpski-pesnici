#!/usr/bin/env node
/**
 * Pravi fajlove pesama (src/content/pesme/<pesnik>/<id>.md) iz:
 *   - klasifikacije: scripts/klasifikacija/*.json  (predlozi; niz zapisa po epohi)
 *   - tekstova:      scripts/preuzimanje/tekstovi/<pesnik>/<id>.txt + .json (mašinski preuzeti sa Wikizvornika;
 *                    izuzetak je Nušićev „Pogreb dva „raba““, izvučen iz PDF-a Fondacije „Nušić“, vidi polje `nacin` u .json)
 *
 *   node scripts/napravi-pesme.mjs            pravi samo pesme koje još ne postoje
 *   node scripts/napravi-pesme.mjs --prepisi  prepisuje i postojeće, OSIM onih sa statusom „provereno“
 *
 * Tekst pesme se nikad ne kuca ručno: uzima se doslovno iz preuzetog fajla.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { procitajPesmu, napisiPesmu } from './lib/frontmatter.mjs';
import { uCirilicu } from './lib/cirilica.mjs';

const KOREN = new URL('..', import.meta.url).pathname;
const prepisi = process.argv.includes('--prepisi');
const folderKlas = join(KOREN, 'scripts/klasifikacija');
const mestaPoPesmi = JSON.parse(readFileSync(join(KOREN, 'scripts/mesta-po-pesmi.json'), 'utf8'));
const NAZIV_IZVORA = { 'sr.wikisource.org': 'Викизворник', 'hr.wikisource.org': 'Wikizvor (хрватски Викизворник)', 'bs.wikisource.org': 'Wikizvor (босански Викизворник)' };

/** Latinična slova koja izgledaju kao ćirilična (homoglifi), u rečima koje su inače ćirilične. */
const HOMOGLIFI = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', J: 'Ј', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', a: 'а', c: 'с', e: 'е', j: 'ј', o: 'о', p: 'р', x: 'х', y: 'у' };
function ispraviHomoglife(tekst) {
  let broj = 0;
  const izlaz = tekst
    .split('\n')
    .map((red) => {
      const cir = (red.match(/[\u0400-\u04FF]/g) ?? []).length;
      const lat = (red.match(/[A-Za-z]/g) ?? []).length;
      return red.replace(/[\p{L}’'ʼ]+/gu, (rec) => {
        const imaCir = /[\u0400-\u04FF]/.test(rec);
        const imaLat = /[A-Za-z]/.test(rec);
        if (!imaLat) return rec;
        const samoHomoglifi = [...rec].every((c) => !/[A-Za-z]/.test(c) || HOMOGLIFI[c]);
        if (!samoHomoglifi) return rec;
        // mešana reč, ili kratka „latinična“ reč (O, A, Ko) u redu koji je pretežno ćiriličan
        if (imaCir || (rec.length <= 2 && cir > lat * 4)) {
          return [...rec].map((c) => {
            if (HOMOGLIFI[c]) {
              broj++;
              return HOMOGLIFI[c];
            }
            return c;
          }).join('');
        }
        return rec;
      });
    })
    .join('\n');
  return { tekst: izlaz, broj };
}

/** Datum ili godina u poslednjem redu (npr. „23. октобар 1886.“, „(1844, јан.)“) se izdvaja iz teksta. */
function izdvojDatum(tekst) {
  const redovi = tekst.split('\n');
  const posl = redovi[redovi.length - 1]?.trim() ?? '';
  const kratakSaGodinom = /\b1[5-9]\d\d\b/.test(posl) && posl.length <= 45 && posl.split(/\s+/).length <= 7 && !/[,;:!?]$/.test(posl);
  if (kratakSaGodinom || (/^\(?\s*(\d{1,2}\.\s*[\p{L}]+\.?\s*)?\d{4}\.?(,\s*[\p{L}.\s]+)?\s*\)?\.?$/u.test(posl) && /\d{4}/.test(posl))) {
    return { tekst: redovi.slice(0, -1).join('\n').trimEnd(), datum: posl };
  }
  return { tekst, datum: null };
}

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
    const beleske = [];
    if (tekst) {
      // Naslov ponovljen kao prvi red, a posle njega prazan red: to je naslov, ne stih.
      const r = tekst.split('\n');
      const cist = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (z.ukloni_kraj === undefined && r.length > 2 && r[1].trim() === '' && (cist(r[0]) === cist(z.naslov) || cist(r[0]) === cist(meta.stranica.replace(/\s*\(.*\)\s*$/, '')))) {
        tekst = r.slice(2).join('\n');
      }
      if (z.ukloni_kraj !== undefined) {
        // Velika dopuna: broj redova na početku (naslov, redni broj) i na kraju (datum, potpis, napomena) koji nisu stihovi.
        const kraj = r.slice(r.length - z.ukloni_kraj).filter((x) => x.trim() && x.trim() !== '-');
        tekst = r.slice(z.ukloni_pocetak, r.length - z.ukloni_kraj).join('\n').trim();
        if (z.ukloni_kraj && kraj.length) beleske.push(`Испод песме у извору: „${kraj.join(' ').replace(/=+/g, '').replace(/\s+/g, ' ').trim()}“.`);
      }
      if (z.izvod) {
        // Samo deo teksta iz izvora (npr. strofa navedena u predgovoru): od reda koji počinje sa `od` do reda koji sadrži `do`.
        const redovi = tekst.split('\n');
        const a = redovi.findIndex((r) => r.trim().startsWith(z.izvod.od));
        const b = a < 0 ? -1 : redovi.findIndex((r, i) => i >= a && r.includes(z.izvod.do));
        if (a < 0 || b < 0) throw new Error(`${z.pesnik}/${z.id}: izvod („${z.izvod.od}“ … „${z.izvod.do}“) nije pronađen`);
        tekst = redovi.slice(a, b + 1).join('\n');
        beleske.push('Пренет је само одломак текста из извора.');
      }
      if (z.odseci_od) {
        const i = tekst.indexOf(z.odseci_od);
        if (i < 0) throw new Error(`${z.pesnik}/${z.id}: odseci_od „${z.odseci_od}“ nije pronađen`);
        beleske.push(`Изостављено испод песме у извору: „${tekst.slice(i).replace(/\s+/g, ' ').trim().slice(0, 120)}“.`);
        tekst = tekst.slice(0, i).trimEnd();
      }
      if (z.ukloni_fusnote) {
        const pre = tekst;
        tekst = tekst.replace(/([!.,;:?»“”\p{L}])\d$/gmu, '$1');
        if (pre !== tekst) beleske.push('Изостављени бројеви фуснота на крају стихова.');
      }
      for (const i of z.ispravke ?? []) {
        const pre = tekst;
        tekst = tekst.replace(new RegExp(i.od.replace('\\A', '^'), i.od.startsWith('\\A') ? 'u' : 'gmu'), i.u);
        if (pre === tekst) throw new Error(`${z.pesnik}/${z.id}: исправка „${i.od}“ није примењена`);
        beleske.push('Изостављене ознаке фуснота или исправљена грешка у преписивању.');
      }
      // Ostaci viki zapisa i pogrešni znaci umesto apostrofa i slova ћ.
      const preViki = tekst;
      tekst = tekst
        .replace(/^<nowiki>([*\s]+)<\/nowiki>$/gmu, '$1')
        .replace(/^<nowiki>[*\s]+<\/nowiki>(?=\S)/gmu, '\n')
        .replace(/[`´]/g, '’')
        .replace(/˝/g, '"')
        .replace(/һ/g, 'ћ')
        .replace(/ү/g, 'у')
        .replace(/∗/g, '*')
        .replace(/\n{3,}/g, '\n\n');
      if (z.ukloni_kraj !== undefined && preViki !== tekst) beleske.push('Технички исправљени знакови из извора.');
      if (z.ukloni_pocetak && z.ukloni_kraj === undefined) {
        const r2 = tekst.split('\n');
        beleske.push(`${z.pocetak_opis || 'Изостављен ' + (z.pocetak_je || 'наслов')} на почетку текста у извору („${r2.slice(0, z.ukloni_pocetak).filter(Boolean).join(' ')}“).`);
        tekst = r2.slice(z.ukloni_pocetak).join('\n').replace(/^\n+/, '');
      }
      const nevidljivi = (tekst.match(/[\u200B\uFEFF\u00AD]/g) || []).length;
      if (nevidljivi) {
        tekst = tekst.replace(/[\u200B\uFEFF\u00AD]/g, '');
        beleske.push(`Уклоњени невидљиви технички знакови из извора (${nevidljivi}).`);
      }
      const h = ispraviHomoglife(tekst);
      tekst = h.tekst;
      if (h.broj) beleske.push(`Технички исправљена латинична слова у ћириличним речима (${h.broj}) (иста слика слова, нпр. латинично O у „Oј“).`);
      const d = izdvojDatum(tekst);
      tekst = d.tekst;
      if (d.datum) beleske.push(`Испод песме у извору: „${d.datum}“.`);
    }
    if (z.napomena) beleske.unshift(z.napomena);
    // Izvor samo latinicom (dubrovački barok): na sajtu ćirilicom; `strano` su delovi koji ostaju latinicom.
    const brCir = (tekst.match(/[Ѐ-ӿ]/g) ?? []).length;
    if (brCir && brCir <= 5 && brCir * 50 < tekst.length) {
      // Latiničan izvor sa pokojim ćiriličnim slovom iste slike (o, k): prvo se vraća latinično slovo.
      const NAZAD = { а: 'a', е: 'e', о: 'o', к: 'k', р: 'p', с: 'c', ј: 'j', О: 'O', К: 'K' };
      const lat = tekst.replace(/[Ѐ-ӿ]/g, (c) => NAZAD[c] ?? c);
      if (!/[Ѐ-ӿ]/.test(lat)) tekst = lat;
    }
    if (tekst && !/[Ѐ-ӿ]/.test(tekst)) tekst = uCirilicu(tekst, z.strano);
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
      mesta_u_pesmi: mestaPoPesmi[`${z.pesnik}/${z.id}`] ?? z.mesta_u_pesmi ?? [],
      izvor: {
        naziv: meta.naziv ?? NAZIV_IZVORA[meta.sajt] ?? meta.sajt,
        url: z.bez_teksta ? meta.url : meta.trajna_veza,
        pristupljeno: meta.preuzeto,
      },
      status: 'predlog',
      obrazlozenje: z.obrazlozenje,
      ...(beleske.length ? { napomena: beleske.join(' ') } : {}),
      pismo: 'cir',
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

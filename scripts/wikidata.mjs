#!/usr/bin/env node
/**
 * Wikidata: ID pesnika i mesta, koordinate mesta (P625) i poređenje sa tabelom.
 *
 *   node scripts/wikidata.mjs            radi iz keša scripts/wikidata-kes.json (bez interneta)
 *   node scripts/wikidata.mjs --osvezi   ponovo preuzima podatke sa Wikidata-e u keš (treba internet)
 *
 * Tabela je glavni izvor: ako se Wikidata ne slaže sa tabelom, u sajt ide podatak iz tabele,
 * a razlika se upisuje u izvestaji/wikidata-poredjenje.md.
 *
 * Pravi: src/data/mesta.json; u src/content/pesnici/*.json upisuje polja `wikidata` i `izvori`.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { normalizuj } from '../src/lib/pismo.ts';

const KOREN = new URL('..', import.meta.url).pathname;
const KES = join(KOREN, 'scripts/wikidata-kes.json');
const FOLDER_PESNIKA = join(KOREN, 'src/content/pesnici');

/** Pesnik → QID, kad pretraga po imenu ne nađe pravu osobu (ručno provereno 14. 12. 2026). */
const RUCNO_PESNICI = {
  'avdo-karabegovic-hasanbegov': 'Q11142409',
  'ivan-bunic-vucic': 'Q1637923',
  'nikola-i-petrovic-njegos': 'Q283255',
  'stevan-m-lukovic': 'Q25460899',
  'svetislav-stefanovic': 'Q12758662',
};

/**
 * Mesta čiji se naziv u tabeli razlikuje od naziva na Wikidata-i, ili koja nisu mesto rođenja/smrti ni kod jednog
 * pesnika na Wikidata-i. Vrednost: [QID, lat, lon, napomena?]. lat/lon = null → uzmi iz keša.
 */
const RUCNO_MESTA = {
  'Егер': ['Q167109', null, null],
  'Липова (Барања)': ['Q1063731', null, null, 'На Википодацима „Липово“ (Мађарска).'],
  'Осат (код Сребренице)': ['Q12756760', 44.06667, 19.39806, 'Осат је област у средњем Подрињу, а не насеље; тачка је средиште области.'],
  'Јонско море (код Крфа)': ['Q37495', 39.6, 19.87, 'Координате острва Крф (Q121378); тачно место није познато.'],
};

// ── Osvežavanje keša (treba internet) ───────────────────────────────
async function osvezi() {
  const api = async (params) => {
    const r = await fetch('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ format: 'json', ...params }), {
      headers: { 'User-Agent': 'SrpskaPoezija/0.1 (https://github.com/MarkoDjuric2003/Srpski-pesnici)' },
    });
    return r.json();
  };
  const stari = JSON.parse(readFileSync(KES, 'utf8'));
  const pesnici = ucitajPesnike();
  const qids = Object.fromEntries(pesnici.map((p) => [p.id, RUCNO_PESNICI[p.id] ?? stari.pesnici[p.id]?.[0]]));
  for (const p of pesnici) {
    if (qids[p.id]) continue;
    const r = await api({ action: 'wbsearchentities', search: p.ime, language: 'sr', uselang: 'sr', type: 'item', limit: '10' });
    qids[p.id] = r.search?.[0]?.id ?? null;
    console.log(`  ? ${p.ime}: nov QID ${qids[p.id]} — proveri ručno`);
  }
  const ent = {};
  const lista = Object.values(qids).filter(Boolean);
  for (let i = 0; i < lista.length; i += 50) {
    const r = await api({ action: 'wbgetentities', ids: lista.slice(i, i + 50).join('|'), props: 'claims|sitelinks', sitefilter: 'srwiki' });
    Object.assign(ent, r.entities);
  }
  const vals = (c) => (c ?? []).map((x) => x.mainsnak?.datavalue?.value?.id).filter(Boolean);
  const dat = (c) => [
    ...new Set(
      (c ?? [])
        .filter((x) => x.mainsnak?.datavalue)
        .map((x) => {
          const v = x.mainsnak.datavalue.value;
          return v.time.slice(1, 5) + (v.precision >= 11 ? v.time.slice(5, 11) : '') + (x.rank === 'preferred' ? '*' : '');
        }),
    ),
  ];
  const novi = { preuzeto: new Date().toISOString().slice(0, 10), pesnici: {}, mesta: {} };
  const mestaQ = new Set(Object.values(RUCNO_MESTA).map((m) => m[0]));
  for (const [id, q] of Object.entries(qids)) {
    if (!q || !ent[q]) continue;
    const e = ent[q];
    const p19 = vals(e.claims?.P19);
    const p20 = vals(e.claims?.P20);
    [...p19, ...p20].forEach((x) => mestaQ.add(x));
    novi.pesnici[id] = [q, e.sitelinks?.srwiki?.title ?? null, dat(e.claims?.P569), dat(e.claims?.P570), p19, p20];
  }
  const mq = [...mestaQ];
  for (let i = 0; i < mq.length; i += 50) {
    const r = await api({ action: 'wbgetentities', ids: mq.slice(i, i + 50).join('|'), props: 'claims|labels', languages: 'sr|en' });
    for (const [q, e] of Object.entries(r.entities)) {
      const k = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      const zaokruzi = (x) => (x == null ? null : Math.round(x * 1e5) / 1e5);
      novi.mesta[q] = [e.labels?.sr?.value ?? e.labels?.en?.value ?? q, zaokruzi(k?.latitude), zaokruzi(k?.longitude)];
    }
  }
  writeFileSync(KES, JSON.stringify(novi));
  console.log(`Кеш освежен: ${Object.keys(novi.pesnici).length} песника, ${Object.keys(novi.mesta).length} места.`);
}

function ucitajPesnike() {
  return readdirSync(FOLDER_PESNIKA)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(FOLDER_PESNIKA, f), 'utf8')));
}

if (process.argv.includes('--osvezi')) await osvezi();

// ── Obrada iz keša ──────────────────────────────────────────────────
const kes = JSON.parse(readFileSync(KES, 'utf8'));
const pesnici = ucitajPesnike();
const mestaTabela = JSON.parse(readFileSync(join(KOREN, 'scripts/mesta-iz-tabele.json'), 'utf8'));
const poIdu = Object.fromEntries(pesnici.map((p) => [p.id, p]));

const razlike = { datumi: [], mesta: [], nesigurno: [], bezPodatka: [] };
const kljuc = (m) => (m.odrednica ? `${m.naziv} (${m.odrednica})` : m.naziv);

// 1) Mesta: tabela → QID i koordinate
const mesta = [];
for (const m of mestaTabela) {
  const k = kljuc(m);
  let qid = null;
  let lat = null;
  let lon = null;
  let napomena;
  let priblizno = false;

  if (RUCNO_MESTA[k]) {
    [qid, lat, lon, napomena] = RUCNO_MESTA[k];
    if (lat != null) priblizno = true;
  } else {
    // Prvo među mestima rođenja/smrti pesnika koji se vezuju za ovo mesto, pa među svim mestima u kešu.
    const kandidati = new Set();
    for (const { pesnik, uloga } of m.pesnici) {
      const w = kes.pesnici[pesnik];
      if (w) (uloga === 'rodjenje' ? w[4] : w[5]).forEach((q) => kandidati.add(q));
    }
    const isto = (q) => kes.mesta[q] && normalizuj(kes.mesta[q][0]) === normalizuj(m.naziv);
    qid = [...kandidati].find(isto) ?? Object.keys(kes.mesta).find(isto) ?? null;
  }
  if (qid && kes.mesta[qid] && lat == null) [, lat, lon] = kes.mesta[qid];
  if (!qid || lat == null) razlike.bezPodatka.push(`Место „${k}“: нема координата на Википодацима`);
  if (priblizno && napomena) razlike.nesigurno.push(`Место „${k}“ (${qid}): ${napomena}`);
  mesta.push({
    id: m.id,
    naziv: m.naziv,
    ...(m.odrednica ? { odrednica: m.odrednica } : {}),
    lat,
    lon,
    wikidata: qid,
    ...(priblizno ? { priblizno: true } : {}),
    ...(napomena ? { napomena } : {}),
  });
}
// Mesta koja se pominju u pesmama (koordinate sa Wikidata-e, preuzete u pregledaču)
const mestaPesme = JSON.parse(readFileSync(join(KOREN, 'scripts/mesta-iz-pesama.json'), 'utf8'));
for (const m of mestaPesme) if (!mesta.some((x) => x.id === m.id)) mesta.push(m);
mesta.sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'));
writeFileSync(join(KOREN, 'src/data/mesta.json'), JSON.stringify(mesta, null, 2) + '\n');
const qidMesta = Object.fromEntries(mesta.map((m) => [m.id, m.wikidata]));

// 2) Pesnici: QID, izvori, poređenje datuma i mesta
const godine = (lista) => [...new Set(lista.map((d) => Number(d.slice(0, 4))))];
const opisDatuma = (lista) => lista.map((d) => d.replace('*', ' (пожељна)')).join(', ');
const nazivMesta = (q) => (kes.mesta[q] ? `${kes.mesta[q][0]} (${q})` : q);

for (const p of pesnici) {
  const w = kes.pesnici[p.id];
  if (!w) {
    razlike.bezPodatka.push(`${p.ime}: није пронађен на Википодацима`);
    continue;
  }
  const [qid, srwiki, rodj, smrt, p19, p20] = w;
  p.wikidata = qid;
  const izvori = new Set(p.izvori ?? []);
  izvori.add(`https://www.wikidata.org/wiki/${qid}`);
  if (srwiki) izvori.add(`https://sr.wikipedia.org/wiki/${encodeURIComponent(srwiki.replace(/ /g, '_'))}`);
  p.izvori = [...izvori];

  for (const [naziv, tab, wd] of [
    ['рођења', p.rodjen, rodj],
    ['смрти', p.umro, smrt],
  ]) {
    if (!tab) continue;
    if (wd.length === 0) {
      razlike.bezPodatka.push(`${p.ime}: година ${naziv} не постоји на Википодацима`);
    } else if (!godine(wd).includes(tab.godina)) {
      razlike.datumi.push(`${p.ime}: година ${naziv} у табели **${tab.tekst ?? tab.godina}**, на Википодацима ${opisDatuma(wd)}`);
    } else if (godine(wd).length > 1) {
      razlike.nesigurno.push(`${p.ime}: Википодаци имају више година ${naziv} (${opisDatuma(wd)}); табела ${tab.godina} је међу њима`);
    }
  }
  for (const [naziv, mestoId, wd, nesig] of [
    ['рођења', p.mesto_rodjenja, p19, p.mesto_rodjenja_nesigurno],
    ['смрти', p.mesto_smrti, p20, p.mesto_smrti_nesigurno],
  ]) {
    const tabQ = mestoId ? qidMesta[mestoId] : null;
    const tabNaziv = mestoId ? mesta.find((m) => m.id === mestoId)?.naziv : '?';
    if (!mestoId && wd.length) {
      razlike.mesta.push(`${p.ime}: место ${naziv} у табели **?**, на Википодацима ${wd.map(nazivMesta).join(', ')}`);
    } else if (mestoId && wd.length === 0) {
      razlike.bezPodatka.push(`${p.ime}: место ${naziv} не постоји на Википодацима (табела: ${tabNaziv})`);
    } else if (mestoId && !wd.includes(tabQ)) {
      razlike.mesta.push(
        `${p.ime}: место ${naziv} у табели **${tabNaziv}${nesig ? ' (?)' : ''}**, на Википодацима ${wd.map(nazivMesta).join(', ')}`,
      );
    }
  }
  writeFileSync(join(FOLDER_PESNIKA, `${p.id}.json`), JSON.stringify(p, null, 2) + '\n');
}

// 3) Izveštaj
const sekcija = (naslov, lista) => `### ${naslov} (${lista.length})\n\n${lista.length ? lista.map((x) => `- ${x}`).join('\n') : '- нема'}\n`;
const md = `## Поређење табеле и Википодатака

Кеш преузет: ${kes.preuzeto}. Табела је главни извор: у сајт иде податак из табеле, а Википодаци служе за координате места и проверу.

${sekcija('Различите године', razlike.datumi)}
${sekcija('Различита места', razlike.mesta)}
${sekcija('Несигурно или приближно', razlike.nesigurno)}
${sekcija('Нема податка на Википодацима', razlike.bezPodatka)}`;
writeFileSync(join(KOREN, 'izvestaji/wikidata-poredjenje.md'), md);

console.log(
  `Википодаци: ${pesnici.filter((p) => p.wikidata).length}/${pesnici.length} песника, ${mesta.filter((m) => m.lat != null).length}/${mesta.length} места са координатама.`,
);
console.log(`Разлике: ${razlike.datumi.length} година, ${razlike.mesta.length} места, ${razlike.nesigurno.length} несигурних, ${razlike.bezPodatka.length} без податка.`);

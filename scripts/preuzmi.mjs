#!/usr/bin/env node
/**
 * Preuzimanje sa Wikizvornika (pokreće se na GitHub Actions, gde ima interneta).
 *
 *   node scripts/preuzmi.mjs
 *
 * Čita scripts/preuzimanje/zahtev.json:
 *   { "katalog": ["*"] | ["milan-rakic", …],                  ← spisak radova po pesniku
 *     "tekstovi": [{ "pesnik", "id", "sajt", "stranica" }] }  ← doslovno preuzimanje izabranih pesama
 *
 * Piše:
 *   scripts/preuzimanje/autori.json                    stranice autora (sa Wikidata-e)
 *   scripts/preuzimanje/katalog/<pesnik>.json          radovi sa brojem stihova, prvim stihom, godinama
 *   scripts/preuzimanje/tekstovi/<pesnik>/<id>.txt     tekst pesme, mašinski izdvojen iz vikiteksta
 *   scripts/preuzimanje/tekstovi/<pesnik>/<id>.json    izvor: stranica, revizija (trajna veza), upozorenja
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { izdvojPesmu, vezeSaOdeljcima, godineUTekstu, kategorije, parametriSablona } from './lib/wikitekst.mjs';

const KOREN = new URL('..', import.meta.url).pathname;
const FOLDER = join(KOREN, 'scripts/preuzimanje');
const UA = 'SrpskaPoezija/0.2 (https://github.com/MarkoDjuric2003/Srpski-pesnici; obrazovni projekat)';
const DANAS = new Date().toISOString().slice(0, 10);
const pauza = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(sajt, params) {
  for (let pokusaj = 1; pokusaj <= 4; pokusaj++) {
    try {
      const r = await fetch(`https://${sajt}/w/api.php`, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ format: 'json', formatversion: '2', ...params }),
      });
      if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      await pauza(150);
      return j;
    } catch (e) {
      if (pokusaj === 4) throw e;
      await pauza(1500 * pokusaj);
    }
  }
}

/** Sadržaj stranica (do 50 odjednom), sa praćenjem preusmerenja. Vraća Map(traženi naslov → {naslov, wt, revid}). */
async function stranice(sajt, naslovi) {
  const izlaz = new Map();
  for (let i = 0; i < naslovi.length; i += 50) {
    const grupa = naslovi.slice(i, i + 50);
    const j = await api(sajt, { action: 'query', prop: 'revisions', rvprop: 'content|ids', rvslots: 'main', redirects: '1', titles: grupa.join('|') });
    const norm = new Map((j.query?.normalized ?? []).map((n) => [n.to, n.from]));
    const preus = new Map((j.query?.redirects ?? []).map((n) => [n.to, n.from]));
    for (const p of j.query?.pages ?? []) {
      if (p.missing || !p.revisions) continue;
      let orig = preus.get(p.title) ?? p.title;
      orig = norm.get(orig) ?? orig;
      const zapis = { naslov: p.title, wt: p.revisions[0].slots.main.content, revid: p.revisions[0].revid };
      izlaz.set(orig, zapis);
      izlaz.set(p.title, zapis);
    }
  }
  return izlaz;
}

function url(sajt, naslov) {
  return `https://${sajt}/wiki/${encodeURIComponent(naslov.replace(/ /g, '_'))}`;
}
function trajnaVeza(sajt, naslov, revid) {
  return `https://${sajt}/w/index.php?title=${encodeURIComponent(naslov.replace(/ /g, '_'))}&oldid=${revid}`;
}

const zahtev = JSON.parse(readFileSync(join(FOLDER, 'zahtev.json'), 'utf8'));
const kes = JSON.parse(readFileSync(join(KOREN, 'scripts/wikidata-kes.json'), 'utf8'));

// ── Stranice autora na Wikizvorniku (sa Wikidata-e) ───────────────
const putAutori = join(FOLDER, 'autori.json');
let autori = existsSync(putAutori) ? JSON.parse(readFileSync(putAutori, 'utf8')) : {};
if (Object.keys(autori).length === 0 || zahtev.osveziAutore) {
  const qids = Object.entries(kes.pesnici).map(([id, w]) => [id, w[0]]);
  const poQ = {};
  for (let i = 0; i < qids.length; i += 50) {
    const r = await fetch(
      'https://www.wikidata.org/w/api.php?' +
        new URLSearchParams({ action: 'wbgetentities', format: 'json', props: 'sitelinks', sitefilter: 'srwikisource|hrwikisource|bswikisource', ids: qids.slice(i, i + 50).map((x) => x[1]).join('|') }),
      { headers: { 'User-Agent': UA } },
    ).then((x) => x.json());
    Object.assign(poQ, r.entities);
  }
  autori = {};
  for (const [id, q] of qids) {
    const s = poQ[q]?.sitelinks ?? {};
    autori[id] = { sr: s.srwikisource?.title ?? null, hr: s.hrwikisource?.title ?? null, bs: s.bswikisource?.title ?? null };
  }
  // Ako Wikidata nema vezu, probaj uobičajeni naziv stranice autora.
  const ime = Object.fromEntries(Object.entries(kes.pesnici).map(([id, w]) => [id, w[1]]));
  for (const [id, a] of Object.entries(autori)) {
    if (a.sr) continue;
    const pesnik = JSON.parse(readFileSync(join(KOREN, 'src/content/pesnici', `${id}.json`), 'utf8'));
    const probe = await stranice('sr.wikisource.org', [`Аутор:${pesnik.ime}`, ...(ime[id] ? [`Аутор:${ime[id]}`] : [])]);
    const nadjen = [...probe.values()][0];
    if (nadjen) a.sr = nadjen.naslov;
  }
  writeFileSync(putAutori, JSON.stringify(autori, null, 2) + '\n');
}

// ── Katalog radova ───────────────────────────────────────────────────
const zaKatalog = zahtev.katalog?.includes('*') ? Object.keys(autori) : (zahtev.katalog ?? []);
mkdirSync(join(FOLDER, 'katalog'), { recursive: true });
for (const pesnik of zaKatalog) {
  const a = autori[pesnik];
  const radovi = [];
  for (const [jezik, sajt] of [
    ['sr', 'sr.wikisource.org'],
    ['hr', 'hr.wikisource.org'],
    ['bs', 'bs.wikisource.org'],
  ]) {
    if (!a?.[jezik]) continue;
    const autorStr = (await stranice(sajt, [a[jezik]])).get(a[jezik]);
    if (!autorStr) {
      console.log(`  ! ${pesnik}: страница аутора „${a[jezik]}“ није пронађена на ${sajt}`);
      continue;
    }
    let red = vezeSaOdeljcima(autorStr.wt, autorStr.naslov).map((v) => ({ ...v, zbirka: null, dubina: 0 }));
    const vidjeno = new Set([autorStr.naslov]);
    let ukupno = 0;
    while (ukupno < 300) {
      red = red.filter((v) => !vidjeno.has(v.stranica));
      if (!red.length) break;
      const grupa = red.slice(0, 50);
      red = red.slice(50);
      grupa.forEach((v) => vidjeno.add(v.stranica));
      const sadrzaj = await stranice(sajt, grupa.map((v) => v.stranica));
      for (const v of grupa) {
        const s = sadrzaj.get(v.stranica);
        if (!s || vidjeno.has('#' + s.naslov)) continue;
        vidjeno.add('#' + s.naslov);
        ukupno++;
        const { tekst, upozorenja, izvor } = izdvojPesmu(s.wt, s.naslov);
        const stihovi = tekst.split('\n').filter((r) => r.trim());
        const prosek = stihovi.length ? tekst.replace(/\n/g, '').length / stihovi.length : 999;
        const veze = vezeSaOdeljcima(s.wt, s.naslov).filter((x) => !/^(Аутор|Autor):/.test(x.stranica));
        const jeZbirka = izvor === 'telo' && veze.length >= 5;
        const jePesma = !jeZbirka && (izvor !== 'telo' || (stihovi.length >= 4 && prosek < 70));
        if (jeZbirka && v.dubina < 2) {
          const zaglavljeZbirke = s.wt.slice(0, 600);
          for (const x of veze) red.push({ ...x, odeljak: v.odeljak, zbirka: s.naslov, zbirkaGodine: godineUTekstu(zaglavljeZbirke), dubina: v.dubina + 1 });
          radovi.push({ sajt, stranica: s.naslov, vrsta: 'збирка', odeljak: v.odeljak, broj_veza: veze.length, godine: godineUTekstu(zaglavljeZbirke) });
          continue;
        }
        const zag = parametriSablona(s.wt, /заглавље|zaglavlje|header/) ?? {};
        const bezPesme = s.wt.replace(/<poem[^>]*>[\s\S]*?<\/poem>/gi, '');
        radovi.push({
          sajt,
          stranica: s.naslov,
          vrsta: jePesma ? 'песма' : 'друго',
          odeljak: v.odeljak || null,
          zbirka: v.zbirka,
          stihova: stihovi.length,
          prvi_stih: stihovi[0]?.slice(0, 80) ?? '',
          godine: [...new Set([...godineUTekstu(Object.values(zag).join(' ')), ...godineUTekstu(bezPesme.slice(0, 800)), ...(v.zbirkaGodine ?? [])])],
          kategorije: kategorije(s.wt).slice(0, 6),
          upozorenja,
        });
      }
    }
  }
  writeFileSync(join(FOLDER, 'katalog', `${pesnik}.json`), JSON.stringify({ pesnik, preuzeto: DANAS, autor: a, radovi }, null, 1) + '\n');
  console.log(`katalog ${pesnik}: ${radovi.filter((r) => r.vrsta === 'песма').length} песама, ${radovi.length} страница`);
}

// ── Tekstovi izabranih pesama ────────────────────────────────────────
const tekstovi = zahtev.tekstovi ?? [];
const poSajtu = new Map();
for (const t of tekstovi) {
  const s = t.sajt ?? 'sr.wikisource.org';
  if (!poSajtu.has(s)) poSajtu.set(s, []);
  poSajtu.get(s).push(t);
}
let uspesno = 0;
const neuspesno = [];
for (const [sajt, lista] of poSajtu) {
  const sadrzaj = await stranice(sajt, [...new Set(lista.map((t) => t.stranica))]);
  for (const t of lista) {
    const s = sadrzaj.get(t.stranica);
    const folder = join(FOLDER, 'tekstovi', t.pesnik);
    mkdirSync(folder, { recursive: true });
    if (!s) {
      neuspesno.push(`${t.pesnik}/${t.id}: страница „${t.stranica}“ не постоји на ${sajt}`);
      continue;
    }
    const { tekst, upozorenja, izvor } = izdvojPesmu(s.wt, s.naslov);
    const zag = parametriSablona(s.wt, /заглавље|zaglavlje|header/) ?? {};
    writeFileSync(join(folder, `${t.id}.txt`), tekst + '\n');
    writeFileSync(
      join(folder, `${t.id}.json`),
      JSON.stringify(
        {
          pesnik: t.pesnik,
          id: t.id,
          sajt,
          stranica: s.naslov,
          revid: s.revid,
          url: url(sajt, s.naslov),
          trajna_veza: trajnaVeza(sajt, s.naslov, s.revid),
          preuzeto: DANAS,
          izvor_teksta: izvor,
          stihova: tekst.split('\n').filter((r) => r.trim()).length,
          godine: godineUTekstu(Object.values(zag).join(' ') + ' ' + s.wt.replace(/<poem[^>]*>[\s\S]*?<\/poem>/gi, '').slice(0, 800)),
          zaglavlje: Object.fromEntries(Object.entries(zag).map(([k, v]) => [k, v.slice(0, 200)])),
          upozorenja,
        },
        null,
        2,
      ) + '\n',
    );
    uspesno++;
  }
}
writeFileSync(join(FOLDER, 'rezultat.json'), JSON.stringify({ preuzeto: new Date().toISOString(), tekstova: uspesno, neuspesno }, null, 2) + '\n');
console.log(`текстова: ${uspesno}, неуспешно: ${neuspesno.length}`);
neuspesno.forEach((n) => console.log('  ! ' + n));

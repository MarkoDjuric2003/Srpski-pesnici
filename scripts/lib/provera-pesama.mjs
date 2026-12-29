/**
 * Provera pesama (poziva je scripts/proveri.mjs čim postoji bar jedna pesma).
 * Pravila iz specifikacije: teme 1–3 (odluka autora 14. 12. 2026; ranije 1–5), raspoloženja 1–2, sporedne vrste ≤ 2, vrsta pripada rodu,
 * samo lirske i lirsko-epske pesme, svaka pesma ima izvor, svaki pesnik ima bar 3 pesme (1–2 = upozorenje).
 */
import { readFileSync } from 'node:fs';
import { relative, basename, dirname } from 'node:path';
import { procitajPesmu } from './frontmatter.mjs';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function proveriPesme(k) {
  const { pesme, KOREN, greska, upozori, idPesnika, idRodova, idVrsta, idTema, idRaspolozenja, idEpoha, idMesta, rodVrste, rodovi, smrtPesnika } = k;
  const poPesniku = new Map([...idPesnika].map((id) => [id, 0]));
  const uSajtu = new Set(rodovi.filter((r) => r.u_sajtu).map((r) => r.id));
  const vidjeno = new Set();
  let predloga = 0;

  for (const f of pesme) {
    const ime = relative(KOREN, f);
    let p;
    let telo;
    try {
      ({ podaci: p, telo } = procitajPesmu(readFileSync(f, 'utf8')));
    } catch (e) {
      greska(`${ime}: ${e.message}`);
      continue;
    }
    const ko = `${ime}`;
    const folderPesnika = basename(dirname(f));
    if (p.id !== basename(f, '.md')) greska(`${ko}: id „${p.id}“ се не слаже са именом фајла`);
    if (!SLUG.test(p.id ?? '')) greska(`${ko}: id није исправан slug`);
    if (p.pesnik !== folderPesnika) greska(`${ko}: песник „${p.pesnik}“ се не слаже са фасциклом „${folderPesnika}“`);
    if (!idPesnika.has(p.pesnik)) greska(`${ko}: непознат песник „${p.pesnik}“`);
    else poPesniku.set(p.pesnik, poPesniku.get(p.pesnik) + 1);
    const kljuc = `${p.pesnik}/${p.id}`;
    if (vidjeno.has(kljuc)) greska(`${ko}: дупли id`);
    vidjeno.add(kljuc);

    if (!idRodova.has(p.rod)) greska(`${ko}: непознат род „${p.rod}“`);
    else if (!uSajtu.has(p.rod)) greska(`${ko}: род „${p.rod}“ не улази у сајт (само лирске и лирско-епске)`);
    if (!idVrsta.has(p.glavna_vrsta)) greska(`${ko}: непозната главна врста „${p.glavna_vrsta}“`);
    else if (rodVrste.get(p.glavna_vrsta) !== p.rod) greska(`${ko}: главна врста „${p.glavna_vrsta}“ не припада роду „${p.rod}“`);
    const sporedne = p.sporedne_vrste ?? [];
    if (!Array.isArray(sporedne) || sporedne.length > 2) greska(`${ko}: споредних врста може бити највише 2`);
    for (const v of sporedne) {
      if (!idVrsta.has(v)) greska(`${ko}: непозната споредна врста „${v}“`);
      if (v === p.glavna_vrsta) greska(`${ko}: споредна врста је иста као главна`);
    }
    const teme = p.teme ?? [];
    if (!Array.isArray(teme) || teme.length < 1 || teme.length > 3) greska(`${ko}: тема мора бити 1–3 (има ${teme.length})`);
    for (const t of teme) if (!idTema.has(t)) greska(`${ko}: непозната тема „${t}“`);
    if (new Set(teme).size !== teme.length) greska(`${ko}: тема се понавља`);
    const rasp = p.raspolozenja ?? [];
    if (!Array.isArray(rasp) || rasp.length < 1 || rasp.length > 2) greska(`${ko}: расположења мора бити 1–2 (има ${rasp.length})`);
    for (const r of rasp) if (!idRaspolozenja.has(r)) greska(`${ko}: непознато расположење „${r}“`);
    if (p.epoha_pesme !== undefined && !idEpoha.has(p.epoha_pesme)) greska(`${ko}: непозната епоха песме „${p.epoha_pesme}“`);
    for (const m of p.mesta_u_pesmi ?? []) if (!idMesta.has(m)) greska(`${ko}: место „${m}“ не постоји у mesta.json`);
    if (!p.izvor?.url || !p.izvor?.naziv) greska(`${ko}: нема извора (izvor.naziv, izvor.url)`);
    if (!['predlog', 'provereno'].includes(p.status)) greska(`${ko}: статус мора бити „predlog“ или „provereno“`);
    if (p.status === 'predlog') predloga++;
    if (!p.obrazlozenje?.trim()) greska(`${ko}: нема образложења`);
    if (!p.bez_teksta && !telo.trim()) greska(`${ko}: нема текста песме`);
    if (p.bez_teksta && telo.trim()) greska(`${ko}: bez_teksta је true, а текст постоји`);
    // Zaštita traje 70 godina posle smrti autora i računa se od 1. januara naredne godine (ZASP, čl. 102 i 106).
    const smrt = smrtPesnika?.get(p.pesnik);
    if (!p.bez_teksta && smrt && new Date().getFullYear() <= smrt + 70) greska(`${ko}: аутор је умро ${smrt}, дело је заштићено до краја ${smrt + 70}. (bez_teksta)`);
  }

  for (const [pesnik, n] of poPesniku) {
    if (n === 0) upozori(`песник ${pesnik}: нема ниједне песме`);
    else if (n < 3) upozori(`песник ${pesnik}: ${n} ${n === 1 ? 'песма' : 'песме'} (тражено бар 3)`);
    else if (n > 5) upozori(`песник ${pesnik}: ${n} песама (тражено 3–5)`);
  }
  console.log(`Песме: ${pesme.length} (предлога: ${predloga}).`);
}

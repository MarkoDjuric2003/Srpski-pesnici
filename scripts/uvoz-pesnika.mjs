#!/usr/bin/env node
/**
 * Uvoz pesnika iz izvori/Srpski_pesnici_spisak.xlsx (list „Песници“).
 *
 *   node scripts/uvoz-pesnika.mjs [putanja.xlsx]
 *
 * Pravi src/content/pesnici/<id>.json i scripts/mesta-iz-tabele.json (spisak mesta za Wikidata).
 * Tabela je glavni izvor: polja iz tabele se uvek prepisuju, a ručno dodata polja
 * (biografija, wikidata, izvori, portret) se čuvaju pri ponovnom uvozu.
 * List „Избачени“ se upisuje u src/data/izbaceni.json (za stranicu „О пројекту“).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { citajXlsx } from './lib/xlsx.mjs';
import { slug } from '../src/lib/pismo.ts';

const KOREN = new URL('..', import.meta.url).pathname;
const ULAZ = process.argv[2] ?? join(KOREN, 'izvori/Srpski_pesnici_spisak.xlsx');
const FOLDER_PESNIKA = join(KOREN, 'src/content/pesnici');

const EPOHE = {
  Барок: 'barok',
  Просветитељство: 'prosvetiteljstvo',
  Класицизам: 'klasicizam',
  Романтизам: 'romantizam',
  Реализам: 'realizam',
  Модерна: 'moderna',
  Авангарда: 'avangarda',
};

/** Prezime za sortiranje: prvo prezime posle imena; izuzeci gde je druga reč ime ili nadimak. */
const PREZIME_IZUZECI = {
  'Јован Стерија Поповић': 'Поповић',
  'Стеван Владислав Каћански': 'Каћански',
  'Гаврил Стефановић Венцловић': 'Венцловић',
};

function prezimeZaSortiranje(ime) {
  if (PREZIME_IZUZECI[ime]) return PREZIME_IZUZECI[ime];
  const reci = ime.split(/\s+/).filter((r) => !/^[IVX]+$/.test(r) && !/^\p{L}\.$/u.test(r));
  return reci[1] ?? reci[0];
}

/** „око 1680“ → {godina: 1680, priblizno: true, tekst: 'око 1680'}; „1824“ → {godina: 1824, priblizno: false}. */
function godina(vrednost, upozorenja, ko) {
  const s = String(vrednost).trim();
  const m = s.match(/(\d{3,4})/);
  if (!m) {
    upozorenja.push(`${ko}: godina „${s}“ nije prepoznata`);
    return null;
  }
  const g = Number(m[1]);
  if (/^\d{3,4}$/.test(s)) return { godina: g, priblizno: false };
  return { godina: g, priblizno: true, tekst: s };
}

/** „Осат (код Сребренице)“ → {naziv: 'Осат', odrednica: 'код Сребренице', nesigurno: false}; „?“ → null. */
function mesto(vrednost) {
  let s = String(vrednost ?? '').trim();
  if (!s || s === '?') return null;
  let nesigurno = false;
  if (/\(\?\)\s*$/.test(s)) {
    nesigurno = true;
    s = s.replace(/\s*\(\?\)\s*$/, '');
  }
  const m = s.match(/^(.*?)\s*\((.+)\)\s*$/);
  const naziv = m ? m[1].trim() : s;
  const odrednica = m ? m[2].trim() : null;
  return { naziv, odrednica, nesigurno };
}

const listovi = citajXlsx(ULAZ);
const pesnici = listovi['Песници'];
const izbaceni = listovi['Избачени'];
if (!pesnici) throw new Error('U tabeli nema lista „Песници“');

const zaglavlje = pesnici[0];
const ocekivano = ['Име и презиме', 'Рођен', 'Место рођења', 'Умро', 'Место смрти', 'Епоха', 'Правац', 'Припада и епохи', 'Напомена'];
ocekivano.forEach((k, i) => {
  if (zaglavlje[i] !== k) throw new Error(`Kolona ${i + 1} treba da bude „${k}“, a jeste „${zaglavlje[i]}“`);
});

mkdirSync(FOLDER_PESNIKA, { recursive: true });
const upozorenja = [];
const mesta = new Map(); // kljuc → {naziv, odrednica, uloge: Set}
const ids = new Set();

function kljucMesta(m) {
  return m.odrednica ? `${m.naziv} (${m.odrednica})` : m.naziv;
}

function idMesta(m) {
  return slug(m.naziv);
}

for (const red of pesnici.slice(1)) {
  const [ime, rodjen, mRodj, umro, mSmrti, epoha, pravac, epoha2, napomena] = red.concat(Array(9).fill('')).slice(0, 9);
  if (!ime) continue;
  const id = slug(ime);
  if (ids.has(id)) throw new Error(`Dupli ID pesnika: ${id}`);
  ids.add(id);

  const e1 = EPOHE[epoha];
  if (!e1) throw new Error(`${ime}: nepoznata epoha „${epoha}“`);
  const e2 = epoha2 ? EPOHE[epoha2] : undefined;
  if (epoha2 && !e2) throw new Error(`${ime}: nepoznata druga epoha „${epoha2}“`);

  const mr = mesto(mRodj);
  const ms = mesto(mSmrti);
  for (const [m, uloga] of [
    [mr, 'rodjenje'],
    [ms, 'smrt'],
  ]) {
    if (!m) continue;
    const k = kljucMesta(m);
    if (!mesta.has(k)) mesta.set(k, { id: idMesta(m), naziv: m.naziv, odrednica: m.odrednica, pesnici: [] });
    mesta.get(k).pesnici.push({ pesnik: id, uloga });
  }

  const putanja = join(FOLDER_PESNIKA, `${id}.json`);
  const stari = existsSync(putanja) ? JSON.parse(readFileSync(putanja, 'utf8')) : {};

  // Kad beleška kaže da godina rođenja nije sigurna (npr. Dositej, Dučić), godina se označava kao približna.
  const rodj = godina(rodjen, upozorenja, ime);
  if (rodj && /година рођења/.test(napomena)) rodj.priblizno = true;

  const zapis = {
    id,
    ime,
    prezime_za_sortiranje: prezimeZaSortiranje(ime),
    rodjen: rodj,
    umro: godina(umro, upozorenja, ime),
    mesto_rodjenja: mr ? idMesta(mr) : null,
    ...(mr?.nesigurno ? { mesto_rodjenja_nesigurno: true } : {}),
    mesto_smrti: ms ? idMesta(ms) : null,
    ...(ms?.nesigurno ? { mesto_smrti_nesigurno: true } : {}),
    epoha: e1,
    ...(e2 ? { epoha2: e2 } : {}),
    ...(pravac ? { pravac } : {}),
    ...(napomena ? { napomena } : {}),
    biografija: stari.biografija ?? '',
    portret: stari.portret ?? null,
    wikidata: stari.wikidata ?? null,
    izvori: stari.izvori ?? [],
  };
  if (!mr) upozorenja.push(`${ime}: mesto rođenja nepoznato („${mRodj}“) — nema tačke na mapi`);
  if (!ms) upozorenja.push(`${ime}: mesto smrti nepoznato („${mSmrti}“) — nema tačke na mapi`);
  writeFileSync(putanja, JSON.stringify(zapis, null, 2) + '\n');
}

// Pesnici koji su izbrisani iz tabele
for (const f of readdirSync(FOLDER_PESNIKA)) {
  if (f.endsWith('.json') && !ids.has(f.replace(/\.json$/, ''))) upozorenja.push(`${f} postoji, a pesnika nema u tabeli (nije obrisan — proveri)`);
}

// Provera sudara ID-jeva mesta (isti naziv, različita odrednica)
const poIdu = new Map();
for (const m of mesta.values()) {
  if (poIdu.has(m.id) && poIdu.get(m.id).odrednica !== m.odrednica) {
    upozorenja.push(`Mesto „${m.naziv}“ se javlja sa različitim odrednicama: „${poIdu.get(m.id).odrednica}“ i „${m.odrednica}“`);
  }
  poIdu.set(m.id, m);
}
writeFileSync(join(KOREN, 'scripts/mesta-iz-tabele.json'), JSON.stringify([...poIdu.values()], null, 2) + '\n');

// List „Избачени“
if (izbaceni) {
  const [, ...redovi] = izbaceni;
  const lista = redovi
    .filter((r) => r[0])
    .map(([ime, rodjen, mRodj, umro, mSmrti, epoha, razlog]) => ({
      ime,
      rodjen: String(rodjen),
      umro: String(umro),
      epoha: EPOHE[epoha] ?? null,
      razlog,
    }));
  mkdirSync(join(KOREN, 'src/data'), { recursive: true });
  writeFileSync(join(KOREN, 'src/data/izbaceni.json'), JSON.stringify(lista, null, 2) + '\n');
}

console.log(`Увезено ${ids.size} песника, ${poIdu.size} места, ${izbaceni ? izbaceni.length - 1 : 0} избачених.`);
for (const u of upozorenja) console.log(`  ! ${u}`);

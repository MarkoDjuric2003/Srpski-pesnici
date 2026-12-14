import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kandidatiStihova, napraviPitanja, izaberiKrug, promesajOdgovore, generator } from '../src/lib/kviz.ts';
import type { KPodaci } from '../src/lib/tipovi.ts';

test('dopuni stih: bira stihove sa bar 4 reči i dovoljno dugom poslednjom reči', () => {
  const k = kandidatiStihova(['Сиво, суморно небо, ни сунца ни звезда,', 'Кратак стих', 'Има 1914 у стиху ово', '„Ој облаци мутна ока“']);
  assert.equal(k.length, 1);
  assert.equal(k[0].rec, 'звезда');
  assert.equal(k[0].navod, 'Сиво, суморно небо, ни сунца ни …,');
});

const pesnik = (id: string, ime: string, od: number, e: string, mr: string) => ({
  id, ime, kratko: ime, ini: '', od, do: od + 50, odP: false, doP: false, odT: String(od), doT: String(od + 50),
  e, e2: null, mr, ms: null, mrN: false, msN: false,
});
const PODACI: KPodaci = {
  epohe: ['barok', 'prosvetiteljstvo', 'romantizam', 'realizam', 'moderna'].map((id, i) => ({ id, naziv: id, boja: '#000000', od: 1600 + i * 60, do: 1660 + i * 60 })),
  rodovi: [],
  vrste: [{ id: 'ljubavna', naziv: 'љубавна', kratko: 'љубавна', rod: 'lirska' }],
  teme: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, naziv: 'Тема ' + id, kratko: id })),
  raspolozenja: ['r1', 'r2', 'r3', 'r4', 'r5'].map((id) => ({ id, naziv: 'Р ' + id, kratko: id })),
  mesta: ['m1', 'm2', 'm3', 'm4', 'm5'].map((id, i) => ({ id, naziv: 'Место ' + id, lat: 44 + i, lon: 20 })),
  pesnici: ['p1', 'p2', 'p3', 'p4', 'p5'].map((id, i) => pesnik(id, 'Песник ' + id, 1800 + i * 10, 'romantizam', 'm' + (i + 1))),
  pesme: ['p1', 'p2', 'p3', 'p4', 'p5'].map((p, i) => ({
    k: `${p}/pesma`, p, n: 'Песма ' + i, g: null, e: 'romantizam', r: 'lirska', v: 'ljubavna', sv: [], t: ['a'], ra: ['r1'], ok: false, bt: false, m: [], s1: '',
  })),
};
const STIHOVI = Object.fromEntries(['први', 'други', 'трећи', 'четврти', 'пети'].map((w, i) => [`p${i + 1}/pesma`, [`Ово је један дугачак ${w}стих`]]));

test('kviz: svi tipovi pitanja, tačan odgovor je među ponuđenima, deterministički', () => {
  const a = napraviPitanja({ podaci: PODACI, stihovi: STIHOVI, rucna: [{ pitanje: 'П?', ponudjeni: ['а', 'б', 'в', 'г'], tacan: 'в', objasnjenje: 'О.' }] });
  const b = napraviPitanja({ podaci: PODACI, stihovi: STIHOVI, rucna: [{ pitanje: 'П?', ponudjeni: ['а', 'б', 'в', 'г'], tacan: 'в', objasnjenje: 'О.' }] });
  assert.deepEqual(a, b);
  const tipovi = new Set(a.map((q) => q.tip));
  for (const t of ['autor', 'epoha', 'rodjen', 'stih', 'tema', 'rasp', 'rucno']) assert.ok(tipovi.has(t as never), t);
  for (const q of a) {
    assert.equal(q.ponudjeni.length, 4, q.id);
    assert.equal(new Set(q.ponudjeni).size, 4, q.id + ': ponuđeni se ne ponavljaju');
    assert.ok(q.tacan >= 0 && q.tacan < 4);
  }
  assert.equal(a.find((q) => q.tip === 'rucno')!.tacan, 2);
  const tema = a.find((q) => q.tip === 'tema')!;
  assert.equal(tema.ponudjeni[tema.tacan], 'Тема a');
  assert.ok(tema.predlog, 'pitanje iz nepoverene klasifikacije je označeno');
});

test('kviz: ručno pitanje sa pogrešnim tačnim odgovorom je greška', () => {
  assert.throws(() => napraviPitanja({ podaci: PODACI, stihovi: {}, rucna: [{ pitanje: 'П?', ponudjeni: ['а', 'б', 'в', 'г'], tacan: 'д', objasnjenje: '' }] }));
});

test('kviz: krug ima različite tipove, mešanje čuva tačan odgovor', () => {
  const sva = napraviPitanja({ podaci: PODACI, stihovi: STIHOVI, rucna: [] });
  const krug = izaberiKrug(sva, 10, generator('x'));
  assert.equal(krug.length, 10);
  assert.ok(new Set(krug.map((q) => q.tip)).size >= 5);
  const q = krug[0];
  const m = promesajOdgovore(q, generator('y'));
  assert.equal(m.ponudjeni[m.tacan], q.ponudjeni[q.tacan]);
});

import { indeksDana, danasISO } from '../src/lib/pesma-dana.ts';

test('pesma dana: ista za isti dan, različita za uzastopne dane, obilazi sve pesme', () => {
  assert.equal(indeksDana('2026-12-14', 171), indeksDana('2026-12-14', 171));
  assert.notEqual(indeksDana('2026-12-14', 171), indeksDana('2026-12-15', 171));
  const vidjeno = new Set<number>();
  const d = new Date(Date.UTC(2027, 0, 1));
  for (let i = 0; i < 171; i++) {
    vidjeno.add(indeksDana(new Date(d.getTime() + i * 86400000).toISOString().slice(0, 10), 171));
  }
  assert.equal(vidjeno.size, 171);
  assert.equal(danasISO(new Date(Date.UTC(2026, 11, 14, 23, 30)), 'Europe/Belgrade'), '2026-12-15', 'posle ponoći po beogradskom vremenu je novi dan');
});

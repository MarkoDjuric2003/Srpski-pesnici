import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bezPoslednje, delovi, dobraStrofa, pripremi, odlomci } from '../src/lib/kviz/priprema.ts';
import { generator, promesaj } from '../src/lib/kviz/slucaj.ts';
import { imaNaslov, imaTragove, napraviBazu, napraviDvoboj, napraviKrug, napraviSpojnice, pesniciZa, smer, TEME, tragovi, udaljenost, uporedi } from '../src/lib/kviz/pitanja.ts';
import { indeksDana, danasISO } from '../src/lib/pesma-dana.ts';
import { ucitajZaKviz } from './pomoc/kviz-podaci.ts';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../src/data/kviz/${f}.json`, import.meta.url), 'utf8'));
const { podaci, strofe } = ucitajZaKviz();
const d = pripremi({ podaci, strofe, poznati: json('poznati'), napamet: json('napamet'), asocijacije: json('asocijacije') });
const b = napraviBazu(d);
const beograd = { n: 'Београд', lat: 44.82, lon: 20.46 };
const mostar = { n: 'Мостар', lat: 43.34, lon: 17.81 };

test('stih bez poslednje reči: interpunkcija ostaje, kratki i stari stihovi otpadaju', () => {
  assert.deepEqual(bezPoslednje('Сиво, суморно небо, ни сунца ни звезда,'), { rec: 'звезда', navod: 'Сиво, суморно небо, ни сунца ни …,' });
  assert.equal(bezPoslednje('Кратак стих'), null);
  assert.equal(bezPoslednje('Сунце и мѣсец се горе састали'), null);
});

test('strofa za slaganje: rima i jedna rečenica', () => {
  const s = ['Један мали вранац окреће га тромо', 'Малаксао давно од тешкога труда,', 'Вуче бедно кљусе сипљиво и хромо,', 'Бич га бије, улар стеже, жуљи руда.'];
  assert.ok(dobraStrofa(s));
  assert.ok(!dobraStrofa([s[0] + '.', ...s.slice(1)]));
  assert.ok(!dobraStrofa(s.slice(1)));
  assert.deepEqual(delovi([Array(14).fill('а')]).map((x) => x.length), [7, 7]);
});

test('krug pitanja: četiri različita odgovora i nijedan netačan nije zapravo tačan', () => {
  const po = new Map(d.pesnici.map((p) => [p.ime, p]));
  for (let i = 0; i < 300; i++) {
    const izbor = i % 3 === 0 ? { vrsta: 'poznati' as const } : i % 3 === 1 ? { vrsta: 'svi' as const } : { vrsta: 'epoha' as const, id: d.epohe[i % d.epohe.length].id };
    const krug = napraviKrug(b, izbor, 10, generator('krug' + i));
    assert.equal(krug.length, 10, JSON.stringify(izbor));
    assert.equal(new Set(krug.map((q) => q.id)).size, 10);
    for (const q of krug) {
      assert.equal(new Set(q.ponudjeni).size, 4, q.id);
      const p = b.po.get(q.p)!;
      const naslov = q.tip === 'autor' ? p.pesme[Number(q.id.split('/')[2])][1] : '';
      for (const x of q.ponudjeni.slice(1)) {
        if (q.tip === 'autor') assert.ok(!imaNaslov(b, naslov, po.get(x)!.id), `${q.pitanje} ${x}`);
        if (q.tip === 'pesma') assert.ok(!imaNaslov(b, x, q.p), `${q.pitanje} ${x}`);
        if (q.tip === 'epoha') assert.notEqual(x, b.epoha.get(p.e2 ?? ''));
        if (q.tip === 'ko-rodjen') assert.notEqual(po.get(x)!.mr!.n, p.mr!.n);
      }
    }
  }
});

test('kviz o pesniku: za svakog pesnika sa sajta ima bar četiri pitanja', () => {
  for (const p of d.pesnici) {
    const krug = napraviKrug(b, { vrsta: 'pesnik', id: p.id }, 10, generator(p.id));
    assert.ok(krug.length >= 4, `${p.ime}: ${krug.length}`);
    assert.ok(krug.every((q) => q.p === p.id));
  }
});

test('spojnice: svaki par je jedini mogući', () => {
  for (const { id } of TEME) {
    for (const nivo of ['poznati', 'svi'] as const) {
      for (let i = 0; i < 40; i++) {
        const l = napraviSpojnice(b, id, pesniciZa(b, { vrsta: nivo }), 8, generator(id + i));
        assert.ok(l.length >= (id === 'epoha' ? 5 : 8), `${id} ${nivo}: ${l.length}`);
        assert.equal(new Set(l.map((x) => x.levo)).size, l.length);
        assert.equal(new Set(l.map((x) => x.desno)).size, l.length);
        if (id === 'pesma') for (const x of l) for (const y of l) if (x !== y) assert.ok(!imaNaslov(b, x.desno, y.p));
      }
    }
  }
});

test('tajni pesnik: pravac, udaljenost i poređenje', () => {
  assert.ok(Math.abs(udaljenost(beograd, mostar) - 270) < 15);
  assert.equal(smer(beograd, mostar).naziv, 'југозапад');
  assert.equal(smer(mostar, beograd).naziv, 'североисток');
  const r = uporedi(b, b.po.get('djura-jaksic')!, b.po.get('milan-rakic')!);
  assert.equal(r.epoha.poruka, 'тражена је каснија');
  assert.equal(r.godina.poruka, 'тражени је млађи');
  assert.ok(uporedi(b, b.po.get('vojislav-ilic')!, b.po.get('milan-rakic')!).mesto.tacno);
});

test('korak po korak: bar pet tragova i nijedan ne odaje ime', () => {
  const svi = d.pesnici.filter((p) => imaTragove(b, p));
  assert.ok(svi.filter((p) => p.poz).length >= 20);
  for (const p of svi) {
    const t = tragovi(b, p, generator(p.id));
    assert.ok(t.length >= 5, p.ime);
    const prezime = p.ime.split(' ').at(-1)!.toLowerCase();
    if (prezime.length > 3) assert.ok(!t.some((x) => x.toLowerCase().includes(prezime)), `${p.ime}: ${t.join(' | ')}`);
  }
});

test('ko je stariji: odgovor se slaže sa godinama, nejasni parovi se preskaču', () => {
  const r = b.po.get('milan-rakic')!;
  const dis = b.po.get('vladislav-petkovic-dis')!;
  assert.equal(napraviDvoboj(r, dis)!.tacan, 0);
  assert.equal(napraviDvoboj(dis, r)!.tacan, 1);
  assert.equal(napraviDvoboj(r, { ...dis, od: r.od + 1 }), null);
});

test('asocijacije: četiri kolone po četiri polja, rešenje nije među poljima', () => {
  assert.ok([1, 2].every((t) => d.asocijacije.filter((a) => a.t === t).length >= 10));
  for (const a of d.asocijacije) {
    assert.equal(a.kolone.length, 4, a.resenje[0]);
    const polja = a.kolone.flatMap((k) => k.polja);
    assert.equal(new Set(polja).size, 16, a.resenje[0]);
    for (const k of a.kolone) for (const r of k.resenje) assert.ok(!k.polja.includes(r), r);
    for (const r of a.resenje) assert.ok(!polja.includes(r), r);
    for (const p of polja) assert.doesNotMatch(p, /[a-z](?=[\u0400-\u04ff])|[\u0400-\u04ff](?=[a-z])/i, p);
  }
});

test('odlomci: kratke strofe se spajaju, duge se seku na kraju rečenice, prema dužini stihova', () => {
  const red = (n: number, duzina: number, tacka: number[] = []) => Array.from({ length: n }, (_, i) => 'а'.repeat(duzina) + (tacka.includes(i + 1) ? '.' : ','));
  assert.deepEqual(odlomci([red(3, 30), red(3, 30)]).map((x) => x.length), [6]);
  assert.deepEqual(odlomci([red(4, 30), red(5, 30), red(6, 30)]).map((x) => x.length), [4, 5, 6]);
  assert.deepEqual(odlomci([red(10, 15, [4, 6, 10])]).map((x) => x.length), [6, 4]);
  assert.deepEqual(odlomci([red(10, 45, [4, 6, 10])]).map((x) => x.length), [4, 6]);
  assert.deepEqual(odlomci([red(12, 30)]), []);
});

test('odlomci za dva pesnika: 4 do 6 stihova, isti stih nema dva autora', () => {
  const vlasnik = new Map<string, string>();
  for (const [p, l] of Object.entries(d.odlomci)) {
    assert.ok(l.length >= 25, `${p}: ${l.length}`);
    for (const [, o] of l) {
      assert.ok(o.length >= 4 && o.length <= 6, o.join(' / '));
      for (const s of o) {
        assert.ok((vlasnik.get(s) ?? p) === p, s);
        vlasnik.set(s, p);
      }
    }
  }
});

test('mešanje sa istim semenom je isto', () => {
  assert.deepEqual(promesaj([1, 2, 3, 4, 5], generator('x')), promesaj([1, 2, 3, 4, 5], generator('x')));
});

test('pesma dana: ista za isti dan, različita za uzastopne dane, obilazi sve pesme', () => {
  assert.equal(indeksDana('2026-12-14', 171), indeksDana('2026-12-14', 171));
  assert.notEqual(indeksDana('2026-12-14', 171), indeksDana('2026-12-15', 171));
  const vidjeno = new Set<number>();
  const prvi = new Date(Date.UTC(2027, 0, 1));
  for (let i = 0; i < 171; i++) vidjeno.add(indeksDana(new Date(prvi.getTime() + i * 86400000).toISOString().slice(0, 10), 171));
  assert.equal(vidjeno.size, 171);
  assert.equal(danasISO(new Date(Date.UTC(2026, 11, 14, 23, 30)), 'Europe/Belgrade'), '2026-12-15', 'posle ponoći po beogradskom vremenu je novi dan');
});

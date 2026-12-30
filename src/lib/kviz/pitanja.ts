/** Pravila igara: pitanja sa četiri odgovora, spojnice, tragovi, poređenja. Bez pristupa strani, da bi moglo da se testira. */
import type { KvMesto, KvPesnik, KvPodaci } from './tipovi.ts';
import { biraj, jedan, promesaj, type Rng } from './slucaj.ts';

export type Tip = 'autor' | 'pesma' | 'epoha' | 'rodjen' | 'umro' | 'godina' | 'stih' | 'ko-rodjen';

export interface Pitanje {
  id: string;
  tip: Tip;
  p: string;
  pitanje: string;
  navod?: string;
  /** Tačan odgovor je prvi; pri prikazu se mešaju. */
  ponudjeni: string[];
  objasnjenje: string;
  veza: string;
}

const isti = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
const rod = (p: KvPesnik, m: string, z: string) => (p.z ? z : m);
export const vezaPesme = (p: KvPesnik, i: number) => `/pesme/${p.id}/${p.pesme[i][0]}/`;
export const vezaPesnika = (p: KvPesnik) => `/pesnici/${p.id}/`;
const zivot = (p: KvPesnik) => `${p.odT}–${p.doT}`;

export interface Baza {
  d: KvPodaci;
  po: Map<string, KvPesnik>;
  epoha: Map<string, string>;
  /** Naslov → pesnici koji imaju pesmu tog naslova. */
  naslovi: Map<string, Set<string>>;
}

export function napraviBazu(d: KvPodaci): Baza {
  const naslovi = new Map<string, Set<string>>();
  for (const p of d.pesnici) for (const [, n] of p.pesme) naslovi.set(isti(n), (naslovi.get(isti(n)) ?? new Set()).add(p.id));
  return { d, po: new Map(d.pesnici.map((p) => [p.id, p])), epoha: new Map(d.epohe.map((e) => [e.id, e.naziv])), naslovi };
}
export const imaNaslov = (b: Baza, naslov: string, p: string) => !!b.naslovi.get(isti(naslov))?.has(p);

/** Pesme o kojima se pita: kod poznatih pesnika samo najpoznatije, osim kad je pesnik izabran. */
const pesmeZaPitanje = (p: KvPesnik, sve: boolean) => {
  const i = p.pesme.map((_, j) => j);
  const poznate = i.filter((j) => p.pesme[j][2]);
  return sve || !poznate.length ? i : poznate;
};

/** Pravi jedno pitanje traženog tipa o pesniku, ili null ako za njega nema podataka. */
export function napraviPitanje(b: Baza, tip: Tip, p: KvPesnik, okolina: KvPesnik[], svePesme: boolean, rng: Rng = Math.random): Pitanje | null {
  const drugi = okolina.filter((x) => x.id !== p.id);
  const blizu = [...drugi].sort((a, c) => Math.abs(a.od - p.od) - Math.abs(c.od - p.od)).slice(0, 14);
  const i = jedan(pesmeZaPitanje(p, svePesme), rng);
  const naslov = p.pesme[i][1];
  const gotovo = (id: string, pitanje: string, ponudjeni: string[], objasnjenje: string, veza: string, navod?: string): Pitanje | null =>
    ponudjeni.length === 4 && new Set(ponudjeni).size === 4 ? { id: `${tip}/${id}`, tip, p: p.id, pitanje, ponudjeni, objasnjenje, veza, ...(navod ? { navod } : {}) } : null;
  const mesta = (koje: 'mr' | 'ms') => {
    const m = p[koje];
    if (!m) return null;
    const tri = biraj(drugi.flatMap((x) => (x[koje] ? [x[koje]!.n] : [])), 3, (n, l) => n !== m.n && !l.includes(n), rng);
    return { m, tri };
  };

  switch (tip) {
    case 'autor': {
      const tri = biraj(blizu, 3, (x) => !imaNaslov(b, naslov, x.id), rng);
      return gotovo(`${p.id}/${i}`, `Ко је написао песму „${naslov}“?`, [p.ime, ...tri.map((x) => x.ime)], `${p.ime} (${zivot(p)}).`, vezaPesme(p, i));
    }
    case 'pesma': {
      const tri = biraj(blizu.map((x) => x.pesme[jedan(pesmeZaPitanje(x, false), rng)][1]), 3, (n, l) => !imaNaslov(b, n, p.id) && !l.some((y) => isti(y) === isti(n)), rng);
      return gotovo(`${p.id}/${i}`, `Коју је од ових песама ${rod(p, 'написао', 'написала')} ${p.ime}?`, [naslov, ...tri], `„${naslov}“ је песма коју је ${rod(p, 'написао', 'написала')} ${p.ime}.`, vezaPesme(p, i));
    }
    case 'epoha': {
      const tri = biraj(b.d.epohe.filter((e) => e.id !== p.e && e.id !== p.e2), 3, () => true, rng);
      return gotovo(p.id, `Којој епохи припада ${p.ime}?`, [b.epoha.get(p.e)!, ...tri.map((e) => e.naziv)], `${p.ime} (${zivot(p)}): ${b.epoha.get(p.e)!.toLowerCase()}${p.e2 ? `, делом и ${b.epoha.get(p.e2)!.toLowerCase()}` : ''}.`, vezaPesnika(p));
    }
    case 'rodjen': {
      const x = mesta('mr');
      return x && gotovo(p.id, `Где је ${rod(p, 'рођен', 'рођена')} ${p.ime}?`, [x.m.n, ...x.tri], `Место рођења: ${x.m.n}, ${p.odT}.`, vezaPesnika(p));
    }
    case 'umro': {
      const x = mesta('ms');
      return x && gotovo(p.id, `Где је ${rod(p, 'умро', 'умрла')} ${p.ime}?`, [x.m.n, ...x.tri], `Место смрти: ${x.m.n}, ${p.doT}.`, vezaPesnika(p));
    }
    case 'godina': {
      if (p.odP) return null;
      const pomaci = biraj([-45, -36, -27, -18, 18, 27, 36, 45], 3, (x, l) => l.every((y) => Math.abs(x - y) >= 9), rng);
      return gotovo(p.id, `Које године је ${rod(p, 'рођен', 'рођена')} ${p.ime}?`, [p.od, ...pomaci.map((x) => p.od + x)].map(String), `${p.ime}: ${zivot(p)}.`, vezaPesnika(p));
    }
    case 'stih': {
      const lista = (b.d.dopuni[p.id] ?? []).filter(([j]) => svePesme || !p.poz || p.pesme[j][2]);
      if (!lista.length) return null;
      const [j, navod, rec, tri] = jedan(lista, rng);
      return gotovo(`${p.id}/${j}/${rec}`, `Допуни стих из песме „${p.pesme[j][1]}“ (${p.ime}):`, [rec, ...tri], `„${navod.replace('…', rec)}“`, vezaPesme(p, j), navod);
    }
    case 'ko-rodjen': {
      if (!p.mr) return null;
      const tri = biraj(drugi, 3, (x) => !!x.mr && x.mr.n !== p.mr!.n, rng);
      return gotovo(p.id, `Ко је рођен у месту ${p.mr.n}?`, [p.ime, ...tri.map((x) => x.ime)], `${p.ime}, ${p.odT}.`, vezaPesnika(p));
    }
  }
}

export type Izbor = { vrsta: 'poznati' | 'svi' } | { vrsta: 'epoha' | 'pesnik'; id: string };

export function pesniciZa(b: Baza, izbor: Izbor): KvPesnik[] {
  switch (izbor.vrsta) {
    case 'poznati':
      return b.d.pesnici.filter((p) => p.poz);
    case 'epoha':
      return b.d.pesnici.filter((p) => p.e === izbor.id);
    case 'pesnik':
      return b.d.pesnici.filter((p) => p.id === izbor.id);
    default:
      return b.d.pesnici;
  }
}

const TIPOVI: Tip[] = ['stih', 'autor', 'pesma', 'epoha', 'rodjen', 'umro', 'godina', 'ko-rodjen'];

/** Krug od najviše `n` pitanja: tipovi se smenjuju, a isti pesnik se ponavlja tek kad mora. */
export function napraviKrug(b: Baza, izbor: Izbor, n: number, rng: Rng = Math.random): Pitanje[] {
  const o = pesniciZa(b, izbor);
  const jednog = izbor.vrsta === 'pesnik';
  const okolina = izbor.vrsta === 'poznati' ? o : b.d.pesnici;
  const tipovi = promesaj(TIPOVI.filter((t) => !((jednog && (t === 'autor' || t === 'ko-rodjen')) || (izbor.vrsta === 'epoha' && t === 'epoha'))), rng);
  const krug: Pitanje[] = [];
  const vidjeni = new Map<string, number>();
  for (let pokusaj = 0; krug.length < n && pokusaj < n * 12; pokusaj++) {
    // Za izabranog pesnika činjenice se brzo potroše, pa ostatak kruga čine stihovi i pesme.
    const tip = tipovi[pokusaj % tipovi.length];
    const najmanje = Math.min(...o.map((p) => vidjeni.get(p.id) ?? 0));
    const p = jedan(o.filter((x) => (vidjeni.get(x.id) ?? 0) === najmanje), rng);
    const q = napraviPitanje(b, tip, p, okolina, jednog || izbor.vrsta === 'svi', rng);
    if (!q || krug.some((x) => x.id === q.id)) {
      if (!jednog && !q) vidjeni.set(p.id, najmanje + 1);
      continue;
    }
    krug.push(q);
    vidjeni.set(p.id, najmanje + 1);
  }
  return krug;
}

/* ---------- Spojnice ---------- */

export type Tema = 'pesma' | 'epoha' | 'rodjen' | 'umro' | 'godina' | 'stih';
export const TEME: { id: Tema; naziv: string; zadatak: string }[] = [
  { id: 'pesma', naziv: 'Песник и песма', zadatak: 'Споји песника са његовом песмом.' },
  { id: 'epoha', naziv: 'Песник и епоха', zadatak: 'Споји епоху са песником.' },
  { id: 'rodjen', naziv: 'Место рођења', zadatak: 'Споји песника са местом рођења.' },
  { id: 'umro', naziv: 'Место смрти', zadatak: 'Споји песника са местом смрти.' },
  { id: 'godina', naziv: 'Година рођења', zadatak: 'Споји песника са годином рођења.' },
  { id: 'stih', naziv: 'Песма и стих', zadatak: 'Споји песму са њеним стихом.' },
];
export interface Spojnica {
  levo: string;
  desno: string;
  p: string;
  veza: string;
}

/** Do `n` parova; svakom levom pojmu odgovara tačno jedan desni. */
export function napraviSpojnice(b: Baza, tema: Tema, pesnici: KvPesnik[], n = 8, rng: Rng = Math.random): Spojnica[] {
  switch (tema) {
    case 'pesma': {
      const k = pesnici.map((p) => ({ p, i: jedan(pesmeZaPitanje(p, false), rng) }));
      return biraj(k, n, (x, l) => l.every((y) => !imaNaslov(b, x.p.pesme[x.i][1], y.p.id) && !imaNaslov(b, y.p.pesme[y.i][1], x.p.id)), rng).map(({ p, i }) => ({
        levo: p.ime, desno: p.pesme[i][1], p: p.id, veza: vezaPesme(p, i),
      }));
    }
    case 'epoha': {
      const izabrani = biraj(pesnici.filter((p) => !p.e2), n, (x, l) => l.every((y) => y.e !== x.e), rng);
      return izabrani.map((p) => ({ levo: b.epoha.get(p.e)!, desno: p.ime, p: p.id, veza: vezaPesnika(p) }));
    }
    case 'rodjen':
    case 'umro': {
      const m = (p: KvPesnik): KvMesto | null => (tema === 'rodjen' ? p.mr : p.ms);
      return biraj(pesnici.filter(m), n, (x, l) => l.every((y) => m(y)!.n !== m(x)!.n), rng).map((p) => ({ levo: p.ime, desno: m(p)!.n, p: p.id, veza: vezaPesnika(p) }));
    }
    case 'godina':
      return biraj(pesnici.filter((p) => !p.odP), n, (x, l) => l.every((y) => Math.abs(y.od - x.od) >= 4), rng).map((p) => ({ levo: p.ime, desno: String(p.od), p: p.id, veza: vezaPesnika(p) }));
    case 'stih': {
      const k = b.d.napamet.flatMap(([id, i, delovi]) => {
        const p = b.po.get(id)!;
        const naslov = isti(p.pesme[i][1]);
        // Stih ne sme da sadrži reč iz naslova, inače se odgovor vidi.
        const kljucne = p.pesme[i][1].split(/\s+/).map(isti).filter((r) => r.length > 3).map((r) => r.slice(0, 4));
        const s = delovi.flat().filter((x) => x.length >= 18 && x.length <= 58 && !isti(x).includes(naslov) && !kljucne.some((r) => isti(x).includes(r)));
        return s.length ? [{ p, i, s: jedan(s, rng) }] : [];
      });
      return biraj(k, n, (x, l) => l.every((y) => y.s !== x.s), rng).map(({ p, i, s }) => ({ levo: p.pesme[i][1], desno: s, p: p.id, veza: vezaPesme(p, i) }));
    }
  }
}

/* ---------- Tajni pesnik ---------- */

export function udaljenost(a: KvMesto, b: KvMesto): number {
  const f = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * f) / 2) ** 2 + Math.cos(a.lat * f) * Math.cos(b.lat * f) * Math.sin(((b.lon - a.lon) * f) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const SMEROVI = ['север', 'североисток', 'исток', 'југоисток', 'југ', 'југозапад', 'запад', 'северозапад'];
/** Strana sveta od `a` ka `b`, u stepenima (0 = sever) i rečju. */
export function smer(a: KvMesto, b: KvMesto): { ugao: number; naziv: string } {
  const f = Math.PI / 180;
  const ugao = ((Math.atan2((b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * f), b.lat - a.lat) / f) + 360) % 360;
  return { ugao, naziv: SMEROVI[Math.round(ugao / 45) % 8] };
}

export interface Poredjenje {
  epoha: { tekst: string; tacno: boolean; poruka: string };
  godina: { tekst: string; tacno: boolean; poruka: string };
  mesto: { tekst: string; tacno: boolean; poruka: string; ugao: number | null };
}
/** Šta igrač sazna kad umesto traženog upiše drugog pesnika. */
export function uporedi(b: Baza, pokusaj: KvPesnik, tajni: KvPesnik): Poredjenje {
  const red = b.d.epohe.map((e) => e.id);
  const razlika = red.indexOf(tajni.e) - red.indexOf(pokusaj.e);
  const g = tajni.od - pokusaj.od;
  const km = pokusaj.mr && tajni.mr ? udaljenost(pokusaj.mr, tajni.mr) : null;
  const istoMesto = !!pokusaj.mr && pokusaj.mr.n === tajni.mr?.n;
  const s = km !== null && !istoMesto ? smer(pokusaj.mr!, tajni.mr!) : null;
  return {
    epoha: { tekst: b.epoha.get(pokusaj.e)!, tacno: razlika === 0, poruka: razlika === 0 ? 'иста епоха' : razlika > 0 ? 'тражена је каснија' : 'тражена је ранија' },
    godina: { tekst: pokusaj.odT, tacno: g === 0, poruka: g === 0 ? 'иста година' : `тражени је ${Math.abs(g) <= 5 ? 'мало ' : ''}${g > 0 ? 'млађи' : 'старији'}` },
    mesto: {
      tekst: pokusaj.mr?.n ?? 'непознато', tacno: istoMesto,
      poruka: istoMesto ? 'исто место' : s ? `још ${km! < 10 ? Math.max(1, Math.round(km!)) : Math.round(km! / 10) * 10} км, ${s.naziv}` : 'не зна се где је рођен',
      ugao: s?.ugao ?? null,
    },
  };
}

/* ---------- Korak po korak ---------- */

const zaTragove = (p: KvPesnik) => !!p.mr && !!p.ms;
export const imaTragove = (b: Baza, p: KvPesnik) => zaTragove(p) && !!b.d.dopuni[p.id]?.length;

/** Tragovi od najtežeg ka najlakšem. */
export function tragovi(b: Baza, p: KvPesnik, rng: Rng = Math.random): string[] {
  const poznate = p.pesme.map((_, i) => i).filter((i) => p.pesme[i][2]);
  const sve = p.pesme.map((_, i) => i);
  const laka = poznate.length ? jedan(poznate, rng) : sve[0];
  const teska = sve.filter((i) => i !== laka && !p.pesme[i][2]);
  const uImenu = p.ime.split(' ').filter((r) => r.length > 3).map((r) => isti(r).slice(0, 5));
  const cist = (s: string) => !uImenu.some((r) => isti(s).includes(r));
  const stihovi = b.d.dopuni[p.id].filter(([, n, r]) => cist(n + r));
  const [, navod, rec] = stihovi.find(([i]) => i === laka) ?? stihovi[0] ?? b.d.dopuni[p.id][0];
  const naslovTeske = teska.filter((i) => cist(p.pesme[i][1]));
  const godina = p.do - p.od;
  return [
    `${rod(p, 'Умро', 'Умрла')} је ${p.doT}. године: ${p.ms!.n}.`,
    `${rod(p, 'Живео', 'Живела')} је око ${godina} година.`,
    `Епоха: ${b.epoha.get(p.e)!.toLowerCase()}.`,
    `Место рођења: ${p.mr!.n}, ${p.odT}.`,
    ...(p.trag ? [p.trag] : []),
    ...(naslovTeske.length ? [`Једна од мање познатих песама: „${p.pesme[jedan(naslovTeske, rng)][1]}“.`] : []),
    `Стих: „${navod.replace('…', rec)}“`,
    ...(cist(p.pesme[laka][1]) ? [`${p.poz ? 'Позната песма' : 'Песма'}: „${p.pesme[laka][1]}“.`] : []),
  ].slice(0, 8);
}

/* ---------- Ko je stariji ---------- */

export interface Dvoboj {
  pitanje: string;
  levo: { id: string; ime: string };
  desno: { id: string; ime: string };
  /** Ponuđeni odgovori: imena, ili „Да“ i „Не“. */
  odgovori: [string, string];
  tacan: 0 | 1;
  objasnjenje: string;
}

/** Jedno poređenje sa pesnikom `a`; `null` ako razlika nije dovoljno jasna. */
export function napraviDvoboj(vrsta: 'stariji' | 'duze' | 'juznije' | 'sret', a: KvPesnik, c: KvPesnik): Dvoboj | null {
  if (a.id === c.id) return null;
  const kraj = { levo: { id: a.id, ime: a.ime }, desno: { id: c.id, ime: c.ime } };
  const nesigurno = a.odP || a.doP || c.odP || c.doP;
  const imena: [string, string] = [a.ime, c.ime];
  if (vrsta === 'stariji') {
    if (Math.abs(a.od - c.od) < (a.odP || c.odP ? 6 : 2)) return null;
    return { ...kraj, pitanje: 'Ко је рођен раније?', odgovori: imena, tacan: a.od < c.od ? 0 : 1, objasnjenje: `${a.ime}: ${a.odT}. ${c.ime}: ${c.odT}.` };
  }
  if (vrsta === 'duze') {
    const x = a.do - a.od;
    const y = c.do - c.od;
    if (nesigurno || Math.abs(x - y) < 6) return null;
    return { ...kraj, pitanje: 'Ко је дуже живео?', odgovori: imena, tacan: x > y ? 0 : 1, objasnjenje: `${a.ime}: око ${x} година. ${c.ime}: око ${y} година.` };
  }
  if (vrsta === 'juznije') {
    if (!a.mr || !c.mr || Math.abs(a.mr.lat - c.mr.lat) < 0.4) return null;
    return { ...kraj, pitanje: 'Ко је рођен јужније?', odgovori: imena, tacan: a.mr.lat < c.mr.lat ? 0 : 1, objasnjenje: `${a.ime}: ${a.mr.n}. ${c.ime}: ${c.mr.n}.` };
  }
  const zajedno = Math.min(a.do, c.do) - Math.max(a.od, c.od);
  if (nesigurno || (zajedno > -2 && zajedno < 16)) return null;
  return {
    ...kraj, pitanje: 'Да ли су могли да се сретну?', odgovori: ['Да', 'Не'], tacan: zajedno > 0 ? 0 : 1,
    objasnjenje: `${a.ime}: ${a.odT}–${a.doT}. ${c.ime}: ${c.odT}–${c.doT}.`,
  };
}

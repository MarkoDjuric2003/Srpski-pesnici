/**
 * Pitanja za kviz, napravljena iz podataka (pri build-u).
 * Tipovi: ko je napisao pesmu, kojoj epohi pripada pesnik, dopuni stih, gde je rođen,
 * koja tema i koje raspoloženje, plus ručna pitanja iz src/data/kviz-rucna.json.
 * Sve je determinističko (isti podaci → ista pitanja); redosled odgovora meša pregledač.
 */
import type { KPodaci, KPesma } from './tipovi.ts';

export type TipPitanja = 'autor' | 'epoha' | 'stih' | 'rodjen' | 'tema' | 'rasp' | 'rucno';

export interface Pitanje {
  id: string;
  tip: TipPitanja;
  /** Epoha na koju se pitanje odnosi (za izbor „по епохи“). */
  e: string | null;
  /** Pesnik na koga se pitanje odnosi (za izbor „по песнику“). */
  p: string | null;
  pitanje: string;
  /** Stih sa izostavljenom rečju (samo za „dopuni stih“). */
  navod?: string;
  /** Ponuđeni odgovori; tačan je na indeksu `tacan`. */
  ponudjeni: string[];
  tacan: number;
  objasnjenje: string;
  /** Putanja ka pesmi ili pesniku (bez osnove sajta), za vezu posle odgovora. */
  veza?: string;
  /** Odgovor zavisi od klasifikacije koja još nije proverena. */
  predlog?: boolean;
}

export interface RucnoPitanje {
  pitanje: string;
  ponudjeni: string[];
  /** Indeks tačnog odgovora (0–3) ili tekst tačnog odgovora. */
  tacan: number | string;
  objasnjenje: string;
  pesnik?: string;
  pesma?: string;
}

/* ---------- Deterministički slučajni brojevi ---------- */

function hes(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generator(seme: string): () => number {
  let a = hes(seme);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function promesaj<T>(niz: T[], rng: () => number): T[] {
  const a = [...niz];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** n različitih elemenata (po ključu), bez onih iz `iskljuci`. */
function izaberi<T>(niz: T[], n: number, rng: () => number, kljuc: (x: T) => string, iskljuci: Set<string>): T[] {
  const izlaz: T[] = [];
  const vidjeno = new Set(iskljuci);
  for (const x of promesaj(niz, rng)) {
    const k = kljuc(x);
    if (vidjeno.has(k)) continue;
    vidjeno.add(k);
    izlaz.push(x);
    if (izlaz.length === n) break;
  }
  return izlaz;
}

const malo = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const veliko = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Stihovi za „dopuni stih“ ---------- */

const SLOVA = /^[\p{L}’'-]+$/u;

interface KandidatStiha {
  stih: string;
  rec: string;
  /** Stih bez poslednje reči, sa „…“ na njenom mestu (interpunkcija posle reči ostaje). */
  navod: string;
}

/** Stihovi pogodni za „dopuni stih“: bar 4 reči, poslednja reč ima bar 4 slova i nema cifara u stihu. */
export function kandidatiStihova(stihovi: string[]): KandidatStiha[] {
  const izlaz: KandidatStiha[] = [];
  for (const s of stihovi) {
    const stih = s.trim();
    if (/\d/.test(stih)) continue;
    const reci = stih.split(/\s+/);
    if (reci.length < 4) continue;
    const poslednja = reci[reci.length - 1];
    const m = poslednja.match(/^([„"«(]*)([\p{L}’'-]+?)([.,;:!?…»“”"')—–-]*)$/u);
    if (!m) continue;
    const rec = m[2];
    if (Array.from(rec).length < 4 || !SLOVA.test(rec) || !/\p{Script=Cyrillic}/u.test(rec)) continue;
    const navod = [...reci.slice(0, -1), `${m[1]}…${m[3]}`].join(' ');
    izlaz.push({ stih, rec, navod });
  }
  return izlaz;
}

/* ---------- Pravljenje pitanja ---------- */

export interface UlazKviza {
  podaci: KPodaci;
  /** Stihovi pesama sa tekstom, ćirilicom (ključ „pesnik/pesma“). */
  stihovi: Record<string, string[]>;
  rucna: RucnoPitanje[];
  /** Delovi stihova koje ne treba nuditi u „dopuni stih“ (npr. reči sa greškom iz izvora, navedene u napomeni). */
  izbegni?: Record<string, string[]>;
}

export function napraviPitanja({ podaci: d, stihovi, rucna, izbegni = {} }: UlazKviza): Pitanje[] {
  const pesnikPo = new Map(d.pesnici.map((p) => [p.id, p]));
  const epohaPo = new Map(d.epohe.map((e) => [e.id, e]));
  const temaPo = new Map(d.teme.map((t) => [t.id, t]));
  const raspPo = new Map(d.raspolozenja.map((r) => [r.id, r]));
  const vrstaPo = new Map(d.vrste.map((v) => [v.id, v]));
  const mestoPo = new Map(d.mesta.map((m) => [m.id, m]));
  const pitanja: Pitanje[] = [];
  const napomenaPredlog = ' (Класификација је предлог и још није проверена.)';

  const opisPesme = (s: KPesma) =>
    `${veliko(vrstaPo.get(s.v)?.naziv ?? '')} песма; ${s.t.length > 1 ? 'теме' : 'тема'}: ${s.t
      .map((t) => malo(temaPo.get(t)!.naziv))
      .join(', ')}; расположење краја: ${raspPo.get(s.ra[0])!.kratko}.`;

  // 1. Ko je napisao pesmu
  for (const s of d.pesme) {
    const rng = generator('autor/' + s.k);
    const p = pesnikPo.get(s.p)!;
    const blizu = [...d.pesnici].filter((x) => x.id !== p.id).sort((a, b) => Math.abs(a.od - p.od) - Math.abs(b.od - p.od)).slice(0, 9);
    const drugi = izaberi(blizu, 3, rng, (x) => x.ime, new Set([p.ime]));
    if (drugi.length < 3) continue;
    pitanja.push({
      id: `autor/${s.k}`,
      tip: 'autor',
      e: s.e,
      p: s.p,
      pitanje: `Ко је написао песму „${s.n}“?`,
      ponudjeni: [p.ime, ...drugi.map((x) => x.ime)],
      tacan: 0,
      objasnjenje: `Аутор песме је ${p.ime} (${p.odT}–${p.doT})${s.g ? `, а песма је из ${s.g}. године` : ''}. ${opisPesme(s)}${s.ok ? '' : napomenaPredlog}`,
      veza: `/pesme/${s.k}/`,
      ...(s.ok ? {} : { predlog: true }),
    });
  }

  // 2. Kojoj epohi pripada pesnik
  const redEpoha = d.epohe.map((e) => e.id);
  for (const p of d.pesnici) {
    const rng = generator('epoha/' + p.id);
    const i = redEpoha.indexOf(p.e);
    const susedne = redEpoha.filter((e) => e !== p.e && e !== p.e2).sort((a, b) => Math.abs(redEpoha.indexOf(a) - i) - Math.abs(redEpoha.indexOf(b) - i)).slice(0, 4);
    const drugi = izaberi(susedne, 3, rng, (x) => x, new Set());
    const e = epohaPo.get(p.e)!;
    pitanja.push({
      id: `epoha/${p.id}`,
      tip: 'epoha',
      e: p.e,
      p: p.id,
      pitanje: `Којој епохи припада ${p.ime}?`,
      ponudjeni: [e.naziv, ...drugi.map((x) => epohaPo.get(x)!.naziv)],
      tacan: 0,
      objasnjenje: `${p.ime} (${p.odT}–${p.doT}) припада епохи: ${e.naziv.toLowerCase()}${p.pr ? ` (правац: ${p.pr})` : ''}${
        p.e2 ? `; делом и: ${epohaPo.get(p.e2)!.naziv.toLowerCase()}` : ''
      }.`,
      veza: `/pesnici/${p.id}/`,
    });
  }

  // 3. Gde je rođen
  const rodna = [...new Map(d.pesnici.filter((p) => p.mr && !p.mrN).map((p) => [p.mr!, mestoPo.get(p.mr!)!])).values()];
  for (const p of d.pesnici) {
    if (!p.mr || p.mrN) continue;
    const m = mestoPo.get(p.mr)!;
    const rng = generator('rodjen/' + p.id);
    const drugi = izaberi(rodna, 3, rng, (x) => x.naziv, new Set([m.naziv]));
    if (drugi.length < 3) continue;
    pitanja.push({
      id: `rodjen/${p.id}`,
      tip: 'rodjen',
      e: p.e,
      p: p.id,
      pitanje: `Где је ${p.z ? 'рођена' : 'рођен'} ${p.ime}?`,
      ponudjeni: [m.naziv, ...drugi.map((x) => x.naziv)],
      tacan: 0,
      objasnjenje: `${p.ime} ${p.z ? 'рођена је' : 'рођен је'} ${p.odT}. године у месту ${m.naziv}${m.odrednica ? ` (${m.odrednica})` : ''}.`,
      veza: `/mapa/?pesnik=${p.id}`,
    });
  }

  // 4. Dopuni stih (samo ćirilični tekstovi)
  const kandidati = new Map<string, KandidatStiha[]>();
  for (const [k, l] of Object.entries(stihovi)) {
    const c = kandidatiStihova(l).filter((x) => !(izbegni[k] ?? []).some((z) => z && x.stih.includes(z)));
    if (c.length) kandidati.set(k, c);
  }
  const sveReci = [...kandidati.entries()].flatMap(([k, l]) => l.map((c) => ({ k, rec: c.rec })));
  for (const s of d.pesme) {
    const lista = kandidati.get(s.k);
    if (!lista) continue;
    const rng = generator('stih/' + s.k);
    const c = lista[Math.floor(rng() * lista.length)];
    const duzina = Array.from(c.rec).length;
    const pocetnoVeliko = c.rec.charAt(0) !== c.rec.charAt(0).toLowerCase();
    const slicne = sveReci.filter(
      (x) =>
        x.k !== s.k &&
        Math.abs(Array.from(x.rec).length - duzina) <= 2 &&
        (x.rec.charAt(0) !== x.rec.charAt(0).toLowerCase()) === pocetnoVeliko,
    );
    const drugi = izaberi(slicne, 3, rng, (x) => x.rec.toLowerCase(), new Set([c.rec.toLowerCase()]));
    if (drugi.length < 3) continue;
    const p = pesnikPo.get(s.p)!;
    pitanja.push({
      id: `stih/${s.k}`,
      tip: 'stih',
      e: s.e,
      p: s.p,
      pitanje: `Допуни стих из песме „${s.n}“ (${p.ime}):`,
      navod: c.navod,
      ponudjeni: [c.rec, ...drugi.map((x) => x.rec)],
      tacan: 0,
      objasnjenje: `Цео стих гласи: „${c.stih}“`,
      veza: `/pesme/${s.k}/`,
    });
  }

  // 5. Tema i 6. raspoloženje
  for (const s of d.pesme) {
    const p = pesnikPo.get(s.p)!;
    const rng = generator('tema/' + s.k);
    const tacna = s.t[Math.floor(rng() * s.t.length)];
    const drugeTeme = izaberi(d.teme.map((t) => t.id), 3, rng, (x) => x, new Set(s.t));
    pitanja.push({
      id: `tema/${s.k}`,
      tip: 'tema',
      e: s.e,
      p: s.p,
      pitanje: `Која од ових тема се јавља у песми „${s.n}“ (${p.ime})?`,
      ponudjeni: [tacna, ...drugeTeme].map((t) => temaPo.get(t)!.naziv),
      tacan: 0,
      objasnjenje: `${s.t.length > 1 ? 'Теме песме су' : 'Тема песме је'}: ${s.t.map((t) => malo(temaPo.get(t)!.naziv)).join(', ')}.${s.ok ? '' : napomenaPredlog}`,
      veza: `/pesme/${s.k}/`,
      ...(s.ok ? {} : { predlog: true }),
    });

    const rng2 = generator('rasp/' + s.k);
    const drugaRasp = izaberi(d.raspolozenja.map((r) => r.id), 3, rng2, (x) => x, new Set(s.ra));
    pitanja.push({
      id: `rasp/${s.k}`,
      tip: 'rasp',
      e: s.e,
      p: s.p,
      pitanje: `Какво је расположење на крају песме „${s.n}“ (${p.ime})?`,
      ponudjeni: [s.ra[0], ...drugaRasp].map((r) => raspPo.get(r)!.kratko),
      tacan: 0,
      objasnjenje: `Расположење краја: ${raspPo.get(s.ra[0])!.kratko}${
        s.ra[1] ? `; песма почиње другачије: ${raspPo.get(s.ra[1])!.kratko}` : ''
      }.${s.ok ? '' : napomenaPredlog}`,
      veza: `/pesme/${s.k}/`,
      ...(s.ok ? {} : { predlog: true }),
    });
  }

  // 7. Ručna pitanja
  rucna.forEach((r, i) => {
    const tacan = typeof r.tacan === 'number' ? r.tacan : r.ponudjeni.indexOf(r.tacan);
    if (tacan < 0 || tacan >= r.ponudjeni.length) throw new Error(`Ручно питање ${i + 1}: тачан одговор није међу понуђенима.`);
    const pesnik = r.pesnik ? pesnikPo.get(r.pesnik) : undefined;
    if (r.pesnik && !pesnik) throw new Error(`Ручно питање ${i + 1}: непознат песник „${r.pesnik}“.`);
    pitanja.push({
      id: `rucno/${i + 1}`,
      tip: 'rucno',
      e: pesnik?.e ?? null,
      p: r.pesnik ?? null,
      pitanje: r.pitanje,
      ponudjeni: r.ponudjeni,
      tacan,
      objasnjenje: r.objasnjenje,
      ...(r.pesma ? { veza: `/pesme/${r.pesma}/` } : r.pesnik ? { veza: `/pesnici/${r.pesnik}/` } : {}),
    });
  });

  return pitanja;
}

/** Bira krug pitanja: što više različitih tipova i pesama, slučajno. */
export function izaberiKrug(pitanja: Pitanje[], n: number, rng: () => number = Math.random): Pitanje[] {
  const poTipu = new Map<string, Pitanje[]>();
  for (const q of promesaj(pitanja, rng)) {
    const l = poTipu.get(q.tip) ?? [];
    l.push(q);
    poTipu.set(q.tip, l);
  }
  const tipovi = promesaj([...poTipu.keys()], rng);
  const krug: Pitanje[] = [];
  const pesme = new Set<string>();
  const kljuc = (q: Pitanje) => q.id.split('/').slice(1).join('/');
  let napredak = true;
  while (krug.length < n && napredak) {
    napredak = false;
    for (const t of tipovi) {
      const l = poTipu.get(t)!;
      let i = l.findIndex((q) => !pesme.has(kljuc(q)));
      if (i < 0) i = l.length ? 0 : -1;
      if (i < 0) continue;
      const [q] = l.splice(i, 1);
      krug.push(q);
      pesme.add(kljuc(q));
      napredak = true;
      if (krug.length === n) break;
    }
  }
  return krug;
}

/** Meša odgovore jednog pitanja i vraća novi indeks tačnog. */
export function promesajOdgovore(q: Pitanje, rng: () => number = Math.random): { ponudjeni: string[]; tacan: number } {
  const red = promesaj(
    q.ponudjeni.map((_, i) => i),
    rng,
  );
  return { ponudjeni: red.map((i) => q.ponudjeni[i]), tacan: red.indexOf(q.tacan) };
}


/** Priprema podataka za kviz pri build-u: bira stihove i strofe iz tekstova pesama. */
import type { KPodaci } from '../tipovi.ts';
import type { Asocijacija, KvDopuni, KvMesto, KvPodaci, PoznatPesnik } from './tipovi.ts';
import { generator, promesaj } from './slucaj.ts';

export interface UlazPripreme {
  podaci: KPodaci;
  /** Strofe svake pesme (ključ „pesnik/pesma“). */
  strofe: Record<string, string[][]>;
  /** Delovi stihova koje ne treba koristiti (greške iz izvora, navedene u napomeni). */
  izbegni?: Record<string, string[]>;
  poznati: PoznatPesnik[];
  napamet: string[];
  asocijacije: Asocijacija[];
}

/** Stari pravopis (pre Vuka) i strana slova: takvi stihovi se ne koriste u igrama. */
const STARO = /[ѣъьыщюяійѳѵїэѡѢЪЬЫЩЮЯІЙѲѴЇЭѠA-Za-z\d]/u;
const reci = (s: string) => s.split(/\s+/).filter(Boolean);
const cista = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}]/gu, '');
const kraj = (s: string, n: number) => Array.from(cista(reci(s).at(-1) ?? '')).slice(-n).join('');
const VOKALI = /[аеиоу]/gu;
const slogova = (s: string) => (cista(s).match(VOKALI) ?? []).length || 1;
export const dobarStih = (s: string) => !STARO.test(s) && /\p{Script=Cyrillic}/u.test(s) && !/[()[\]*]/.test(s);

const rima = (a: string, b: string) => kraj(a, 2).length === 2 && kraj(a, 2) === kraj(b, 2);

/** Strofa čiji se red može izvesti: četiri rimovana stiha jedne rečenice. */
export function dobraStrofa(s: string[]): boolean {
  if (s.length !== 4 || new Set(s.map(cista)).size !== 4) return false;
  if (!s.every((x) => dobarStih(x) && x.length >= 14 && x.length <= 60)) return false;
  if (!/[.!?…]["“”»']*$/.test(s[3]) || s.slice(0, 3).some((x) => /[.!?…]["“”»']*$/.test(x))) return false;
  const [a, b, c, d] = s;
  return (rima(a, c) && rima(b, d)) || (rima(a, d) && rima(b, c)) || (rima(a, b) && rima(c, d));
}

/** Poslednja reč stiha i stih bez nje; interpunkcija posle reči ostaje. */
export function bezPoslednje(stih: string): { rec: string; navod: string } | null {
  const r = reci(stih);
  if (r.length < 4 || !dobarStih(stih)) return null;
  const m = r[r.length - 1].match(/^(\p{L}{4,})([.,;:!?…»“”"')—–-]*)$/u);
  return m ? { rec: m[1], navod: [...r.slice(0, -1), `…${m[2]}`].join(' ') } : null;
}

/** Deli dugačke strofe na delove od najviše osam stihova. */
export function delovi(strofe: string[][]): string[][] {
  return strofe.flatMap((s) => {
    if (s.length <= 8) return [s];
    const n = Math.ceil(s.length / 8);
    const po = Math.ceil(s.length / n);
    return Array.from({ length: n }, (_, i) => s.slice(i * po, (i + 1) * po)).filter((x) => x.length);
  });
}

export function pripremi({ podaci: d, strofe, izbegni = {}, poznati, napamet, asocijacije }: UlazPripreme): KvPodaci {
  const mestoPo = new Map(d.mesta.map((m) => [m.id, m]));
  const poznatPo = new Map(poznati.map((p) => [p.id, p]));
  const mesto = (id: string | null, nesigurno: boolean): KvMesto | null => {
    const m = id && !nesigurno ? mestoPo.get(id) : undefined;
    return m ? { n: m.naziv, lat: m.lat, lon: m.lon } : null;
  };
  const pesmePo = new Map<string, { k: string; n: string }[]>();
  for (const s of d.pesme) pesmePo.set(s.p, [...(pesmePo.get(s.p) ?? []), { k: s.k.slice(s.p.length + 1), n: s.n }]);

  for (const p of poznati) {
    if (!d.pesnici.some((x) => x.id === p.id)) throw new Error(`Квиз: непознат песник „${p.id}“.`);
    for (const k of p.pesme) if (!pesmePo.get(p.id)?.some((x) => x.k === k)) throw new Error(`Квиз: нема песме „${p.id}/${k}“.`);
  }

  const pesnici = d.pesnici
    .filter((p) => pesmePo.has(p.id))
    .map((p) => {
      const poz = poznatPo.get(p.id);
      return {
        id: p.id, ime: p.ime, kratko: p.kratko, od: p.od, do: p.do, odP: p.odP, doP: p.doP, odT: p.odT, doT: p.doT, e: p.e, e2: p.e2,
        mr: mesto(p.mr, p.mrN), ms: mesto(p.ms, p.msN), z: !!p.z, poz: !!poz, trag: poz?.trag ?? null,
        pesme: pesmePo.get(p.id)!.map((x): [string, string, 0 | 1] => [x.k, x.n, poz?.pesme.includes(x.k) ? 1 : 0]),
      };
    });

  /** Upotrebljivi stihovi pesme. */
  const redovi = (k: string) => (strofe[k] ?? []).flat().filter((s) => dobarStih(s) && !(izbegni[k] ?? []).some((z) => z && s.includes(z)));
  // Isti stih kod različitih pesnika ne sme u igre sa jednim tačnim odgovorom.
  const cijiStih = new Map<string, Set<string>>();
  for (const s of d.pesme) for (const r of redovi(s.k)) cijiStih.set(cista(r), (cijiStih.get(cista(r)) ?? new Set()).add(s.p));
  const jedinstven = (s: string) => cijiStih.get(cista(s))?.size === 1;

  // Netačne reči za „dopuni stih“: isti završetak i isti broj slogova, da gramatika ne oda odgovor.
  const poZavrsetku = new Map<string, Set<string>>();
  const kljucReci = (r: string) => `${kraj(r, 2)}/${slogova(r)}`;
  for (const p of pesnici) {
    if (!p.poz && p.pesme.length < 10) continue;
    for (const [k] of p.pesme) {
      for (const r of redovi(`${p.id}/${k}`)) {
        const rec = bezPoslednje(r)?.rec;
        if (rec && rec === rec.toLowerCase()) poZavrsetku.set(kljucReci(rec), (poZavrsetku.get(kljucReci(rec)) ?? new Set()).add(rec));
      }
    }
  }

  const dopuni: KvPodaci['dopuni'] = {};
  const stihovi: KvPodaci['stihovi'] = {};
  const izStrofa: KvPodaci['strofe'] = [];
  for (const p of pesnici) {
    const rng = generator('kviz/' + p.id);
    // Najpoznatije pesme prve, ostale slučajnim redom.
    const red = promesaj(p.pesme.map((_, i) => i), rng).sort((a, b) => p.pesme[b][2] - p.pesme[a][2]);

    const lista: KvDopuni[] = [];
    for (let krug = 0; krug < 3 && lista.length < 10; krug++) {
      for (const i of red) {
        if (lista.length === 10) break;
        for (const s of promesaj(redovi(`${p.id}/${p.pesme[i][0]}`), rng)) {
          const x = bezPoslednje(s);
          if (!x || lista.some((l) => l[2] === x.rec || l[1] === x.navod) || x.rec !== x.rec.toLowerCase()) continue;
          const druge = promesaj([...(poZavrsetku.get(kljucReci(x.rec)) ?? [])], rng).filter((r) => cista(r) !== cista(x.rec));
          const tri = druge.filter((r, j) => druge.findIndex((q) => cista(q) === cista(r)) === j).slice(0, 3);
          if (tri.length < 3) continue;
          lista.push([i, x.navod, x.rec, tri]);
          break;
        }
      }
    }
    if (lista.length) dopuni[p.id] = lista;

    if (p.pesme.length >= 40) {
      const izabrani: [number, string][] = [];
      for (let krug = 0; krug < 4 && izabrani.length < 60; krug++) {
        for (const i of red) {
          if (izabrani.length === 60) break;
          const s = promesaj(redovi(`${p.id}/${p.pesme[i][0]}`), rng).find(
            (x) => x.length >= 24 && x.length <= 62 && reci(x).length >= 4 && /^\p{Lu}/u.test(x) && jedinstven(x) && !izabrani.some((y) => y[1] === x),
          );
          if (s) izabrani.push([i, s]);
        }
      }
      stihovi[p.id] = izabrani;
    }

    if (p.poz || p.pesme.length >= 40) {
      let n = 0;
      for (const i of red) {
        if (n === 16) break;
        const k = `${p.id}/${p.pesme[i][0]}`;
        const dobre = (strofe[k] ?? []).filter((s) => dobraStrofa(s) && s.every((x) => redovi(k).includes(x)));
        if (dobre.length) {
          izStrofa.push([p.id, i, promesaj(dobre, rng)[0]]);
          n++;
        }
      }
    }
  }

  const zaUcenje = napamet.map((k): KvPodaci['napamet'][number] => {
    const [p, s] = k.split('/');
    const i = pesnici.find((x) => x.id === p)?.pesme.findIndex((x) => x[0] === s) ?? -1;
    if (i < 0 || !strofe[k]?.length) throw new Error(`Квиз: нема текста песме „${k}“.`);
    return [p, i, delovi(strofe[k])];
  });

  return { epohe: d.epohe.map(({ id, naziv }) => ({ id, naziv })), pesnici, dopuni, strofe: izStrofa, stihovi, napamet: zaUcenje, asocijacije };
}

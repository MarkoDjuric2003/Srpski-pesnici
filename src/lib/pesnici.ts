/** Pomoćne funkcije za prikaz pesnika (bez zavisnosti, da se mogu testirati). */

export interface Godina {
  godina: number;
  priblizno: boolean;
  tekst?: string;
}

/** „1876“, „око 1680“, „после 1749“; približna godina bez zapisa iz tabele → „око 1871“. */
export function godinaTekst(g: Godina): string {
  return g.tekst ?? (g.priblizno ? `око ${g.godina}` : String(g.godina));
}

/** „1876–1938“ ili „око 1680 – после 1749“. */
export function zivotTekst(rodjen: Godina, umro: Godina): string {
  const a = godinaTekst(rodjen);
  const b = godinaTekst(umro);
  return rodjen.priblizno || umro.priblizno ? `${a} – ${b}` : `${a}–${b}`;
}

export interface MestoZaPrikaz {
  naziv: string;
  odrednica?: string;
}

/** „Заблаће (код Чачка)“, „Нови Сад (?)“, „место непознато“. */
export function mestoTekst(m: MestoZaPrikaz | null | undefined, nesigurno = false): string {
  if (!m) return 'место непознато';
  let t = m.naziv;
  if (m.odrednica) t += ` (${m.odrednica})`;
  if (nesigurno) t += ' (?)';
  return t;
}

/**
 * Kratko ime za vremensku liniju: poslednja reč imena (kao na mokapu: „Змај“, „Дис“, „Шапчанин“).
 * Kad se ponavlja (tri „Илић“), dodaje se inicijal: „Ј. Илић“, „Д. Илић“.
 */
export function kratkaImena(imena: { id: string; ime: string }[]): Map<string, string> {
  const poslednja = (ime: string) => ime.split(/\s+/).filter(Boolean).at(-1) ?? ime;
  const broj = new Map<string, number>();
  for (const { ime } of imena) broj.set(poslednja(ime), (broj.get(poslednja(ime)) ?? 0) + 1);
  const izlaz = new Map<string, string>();
  for (const { id, ime } of imena) {
    const k = poslednja(ime);
    izlaz.set(id, (broj.get(k) ?? 0) > 1 ? `${Array.from(ime)[0]}. ${k}` : k);
  }
  return izlaz;
}

/**
 * Raspoređivanje traka u redove bez preklapanja (pohlepno, po godini rođenja).
 * Vraća indeks reda za svaki element; `razmak` je najmanji broj godina između traka u istom redu.
 */
export function rasporediURedove<T extends { od: number; do: number }>(trake: T[], razmak = 2): number[] {
  const redosled = trake.map((t, i) => ({ t, i })).sort((a, b) => a.t.od - b.t.od || a.t.do - b.t.do);
  const krajReda: number[] = [];
  const red = new Array<number>(trake.length);
  for (const { t, i } of redosled) {
    let r = krajReda.findIndex((kraj) => kraj + razmak <= t.od);
    if (r === -1) {
      r = krajReda.length;
      krajReda.push(t.do);
    } else {
      krajReda[r] = t.do;
    }
    red[i] = r;
  }
  return red;
}

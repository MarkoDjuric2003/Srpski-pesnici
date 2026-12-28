/** Raspored života na vremenskoj liniji (bez zavisnosti od pregledača, da može da se testira). */

export interface Zivot {
  id: string;
  e: string;
  od: number;
  do: number;
}

/** Godine u kojima je bar neko živ, na svakih `korak` godina (za skalu: praznine postaju prekidi). */
export function godineZivota(zivoti: Pick<Zivot, 'od' | 'do'>[], a = -Infinity, b = Infinity, korak = 5): number[] {
  const g = new Set<number>();
  for (const z of zivoti) {
    const [p, k] = [Math.max(z.od, a), Math.min(z.do, b)];
    for (let x = p; x < k; x += korak) g.add(x);
    if (k >= p) g.add(k);
  }
  return [...g];
}

/**
 * Deli pesnike na gornju i donju stranu linije. Cela epoha ide na istu stranu (najveće prve, na stranu
 * gde ima manje istovremenih života). Kad je epoha samo jedna, pesnici idu naizmenično.
 */
export function podeliStrane<T extends Zivot>(zivoti: T[]): { gore: T[]; dole: T[] } {
  const red = [...zivoti].sort((a, b) => a.od - b.od);
  const poEpohi = new Map<string, T[]>();
  for (const z of red) poEpohi.set(z.e, [...(poEpohi.get(z.e) ?? []), z]);
  if (poEpohi.size <= 1) return { gore: red.filter((_, i) => i % 2 === 0), dole: red.filter((_, i) => i % 2 === 1) };
  const strane: T[][] = [[], []];
  const zajedno = (x: T[], y: T[]) => x.reduce((s, p) => s + y.reduce((t, q) => t + Math.max(0, Math.min(p.do, q.do) - Math.max(p.od, q.od)), 0), 0);
  for (const g of [...poEpohi.values()].sort((a, b) => b.length - a.length)) {
    const [u0, u1] = [zajedno(g, strane[0]!), zajedno(g, strane[1]!)];
    strane[u0 < u1 || (u0 === u1 && strane[0]!.length <= strane[1]!.length) ? 0 : 1]!.push(...g);
  }
  const poGodini = (x: T, y: T) => x.od - y.od;
  return { gore: strane[0]!.sort(poGodini), dole: strane[1]!.sort(poGodini) };
}

/** Savremenici poređani po tome koliko su dugo živeli u isto vreme (ista epoha ima prednost). */
export function najbliziSavremenici<T extends Zivot>(ja: T, svi: T[]): T[] {
  const zajedno = (z: T) => Math.min(z.do, ja.do) - Math.max(z.od, ja.od);
  return svi
    .filter((z) => z.id !== ja.id && zajedno(z) >= 0)
    .sort((x, y) => zajedno(y) + (y.e === ja.e ? 15 : 0) - (zajedno(x) + (x.e === ja.e ? 15 : 0)));
}

/** Raspored u redove po datom redosledu: svako ide u prvi red u kome se ni sa kim ne preklapa. */
export function uSlobodneRedove(stavke: { x: number; w: number }[]): { broj: number; red: number[] } {
  const redovi: { x: number; w: number }[][] = [];
  const red = stavke.map((s) => {
    let r = redovi.findIndex((q) => q.every((t) => t.x + t.w <= s.x || s.x + s.w <= t.x));
    if (r < 0) r = redovi.push([]) - 1;
    redovi[r]!.push(s);
    return r;
  });
  return { broj: redovi.length, red };
}

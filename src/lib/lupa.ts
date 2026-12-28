/**
 * Računanje za vremensku liniju „Lupa“ (bez zavisnosti od pregledača, da može da se testira).
 * Prazno vreme bez pesnika se skraćuje u kratak prekid, pa epohe koje nisu susedne stanu jedna do druge.
 */

export interface Deo {
  od: number;
  do: number;
  /** Položaj na traci, od 0 do 1. */
  x0: number;
  x1: number;
}

export interface Skala {
  delovi: Deo[];
  /** Prekidi između delova: `godina` je koliko je godina izostavljeno. */
  prekidi: { x0: number; x1: number; godina: number }[];
  min: number;
  max: number;
  /** Godina → položaj (0–1). */
  uX(godina: number): number;
  /** Položaj (0–1) → godina; u prekidu se vraća bliža ivica. */
  uGodinu(x: number): number;
}

export interface OpcijeSkale {
  /** Praznina duža od ovoga postaje prekid. */
  prag?: number;
  /** Koliko godina vazduha oko prvog i poslednjeg pesnika u delu. */
  rub?: number;
  /** Širina jednog prekida, kao udeo cele trake. */
  prekid?: number;
  /** Najmanja dužina dela u godinama, da i jedan pesnik bude vidljiv. */
  najmanje?: number;
}

export function napraviSkalu(godine: number[], { prag = 25, rub = 3, prekid = 0.06, najmanje = 14 }: OpcijeSkale = {}): Skala {
  const g = [...godine].sort((a, b) => a - b);
  if (g.length === 0) g.push(1800);
  const grupe: [number, number][] = [];
  for (const x of g) {
    const posl = grupe.at(-1);
    if (posl && x - posl[1] <= prag) posl[1] = x;
    else grupe.push([x, x]);
  }
  const rasponi = grupe.map(([a, b]) => {
    const dodatak = Math.max(rub, Math.ceil((najmanje - (b - a)) / 2));
    return [a - dodatak, b + dodatak] as const;
  });
  // Prekidi ne smeju da pojedu više od 40% trake.
  const p = Math.min(prekid, 0.4 / Math.max(1, rasponi.length - 1));
  const ukupno = rasponi.reduce((s, [a, b]) => s + (b - a), 0);
  const slobodno = 1 - p * (rasponi.length - 1);
  const delovi: Deo[] = [];
  const prekidi: Skala['prekidi'] = [];
  let x = 0;
  rasponi.forEach(([a, b], i) => {
    if (i > 0) {
      prekidi.push({ x0: x, x1: x + p, godina: grupe[i]![0] - grupe[i - 1]![1] });
      x += p;
    }
    const sirina = ((b - a) / ukupno) * slobodno;
    delovi.push({ od: a, do: b, x0: x, x1: x + sirina });
    x += sirina;
  });
  delovi.at(-1)!.x1 = 1;
  const prvi = delovi[0]!;
  const zadnji = delovi.at(-1)!;

  return {
    delovi,
    prekidi,
    min: prvi.od,
    max: zadnji.do,
    uX(godina) {
      if (godina <= prvi.od) return 0;
      for (const [i, d] of delovi.entries()) {
        if (godina <= d.do) {
          if (godina >= d.od) return d.x0 + ((godina - d.od) / (d.do - d.od)) * (d.x1 - d.x0);
          const pre = delovi[i - 1]!;
          return pre.x1 + ((godina - pre.do) / (d.od - pre.do)) * (d.x0 - pre.x1);
        }
      }
      return 1;
    },
    uGodinu(x) {
      if (x <= 0) return prvi.od;
      for (const [i, d] of delovi.entries()) {
        if (x <= d.x1) {
          if (x >= d.x0) return Math.round(d.od + ((x - d.x0) / (d.x1 - d.x0)) * (d.do - d.od));
          const pre = delovi[i - 1]!;
          return x - pre.x1 < d.x0 - x ? pre.do : d.od;
        }
      }
      return zadnji.do;
    },
  };
}

/** Raspoređuje natpise u redove tako da se u istom redu nikad ne preklope. Vraća broj redova i red svakog. */
export function uRedove(stavke: { x: number; w: number }[]): { broj: number; red: number[] } {
  const kraj: number[] = [];
  const red = new Array<number>(stavke.length);
  const redosled = stavke.map((s, i) => ({ s, i })).sort((a, b) => a.s.x - b.s.x);
  for (const { s, i } of redosled) {
    let r = kraj.findIndex((k) => k <= s.x);
    if (r < 0) r = kraj.push(0) - 1;
    kraj[r] = s.x + s.w;
    red[i] = r;
  }
  return { broj: kraj.length, red };
}

/** Dodir na epohu: dodaje je ili sklanja iz izbora. Prazan izbor znači „sve epohe“. */
export function promeniIzbor(izbor: string[], id: string, redosled: string[]): string[] {
  const novi = izbor.includes(id) ? izbor.filter((x) => x !== id) : [...izbor, id];
  return novi.length === redosled.length ? [] : redosled.filter((x) => novi.includes(x));
}

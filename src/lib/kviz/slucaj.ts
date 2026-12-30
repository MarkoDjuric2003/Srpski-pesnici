/** Slučajni brojevi i izbor. Sa istim semenom izlaz je uvek isti (build i testovi). */
export type Rng = () => number;

export function generator(seme: string): Rng {
  let a = 2166136261;
  for (let i = 0; i < seme.length; i++) a = Math.imul(a ^ seme.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function promesaj<T>(niz: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...niz];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const jedan = <T>(niz: readonly T[], rng: Rng = Math.random): T => niz[Math.floor(rng() * niz.length)];

/** Do `n` elemenata, redom slučajno, tako da se svaki novi slaže sa već izabranima. */
export function biraj<T>(niz: readonly T[], n: number, slaze: (x: T, dosad: T[]) => boolean, rng: Rng = Math.random): T[] {
  const iz: T[] = [];
  for (const x of promesaj(niz, rng)) {
    if (iz.length === n) break;
    if (slaze(x, iz)) iz.push(x);
  }
  return iz;
}

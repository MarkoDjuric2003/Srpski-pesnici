/** Crtanje zvezda na nebu pesnika (isti oblik na računaru i telefonu). */

/** Stalan broj iz teksta, da raspored bude isti pri svakoj izgradnji. */
export function hes(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
  return h;
}
/** Zvezda: kapljica mastila nepravilnog ruba. */
export function kapljica(r: number, h: number): string {
  let d = '';
  for (let k = 0; k < 8; k++) {
    const u = (k * Math.PI) / 4;
    const rr = r * (0.85 + ((h >>> (k * 3)) % 7) / 20);
    d += `${k ? ' L' : 'M'}${(Math.cos(u) * rr).toFixed(1)} ${(Math.sin(u) * rr).toFixed(1)}`;
  }
  return d + ' Z';
}
/** Zraci perom oko kapljice. */
export function zraci(r: number, h: number): string {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const u = (k * Math.PI) / 3 + ((h % 10) / 30);
    const d1 = r * 1.5;
    const d2 = r * (2.3 + ((h >>> (k * 2)) % 5) / 5);
    d += ` M${(Math.cos(u) * d1).toFixed(1)} ${(Math.sin(u) * d1).toFixed(1)} L${(Math.cos(u) * d2).toFixed(1)} ${(Math.sin(u) * d2).toFixed(1)}`;
  }
  return d;
}
/** Najkraće stablo (Prim): svaka zvezda se veže za najbližu već povezanu, pa su linije sazvežđa kratke. */
export function sazvezdje<T extends { x: number; y: number }>(zvezde: T[]): [T, T][] {
  const veze: [T, T][] = [];
  const u = zvezde.slice(0, 1);
  const van = zvezde.slice(1);
  while (van.length) {
    let best: [number, T] = [0, u[0]];
    let min = Infinity;
    van.forEach((s, i) => {
      for (const t of u) {
        const dd = (t.x - s.x) ** 2 + (t.y - s.y) ** 2;
        if (dd < min) {
          min = dd;
          best = [i, t];
        }
      }
    });
    const [s] = van.splice(best[0], 1);
    veze.push([best[1], s]);
    u.push(s);
  }
  return veze;
}

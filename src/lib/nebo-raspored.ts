/**
 * Raspored zvezda na nebu pesnika (računar). Epohe idu sleva nadesno kroz vreme, ali granice među njima
 * nisu prave: vijugaju, pa se susedna sazvežđa uvlače jedno u drugo. Sve je izračunato iz naziva,
 * da nebo bude isto pri svakoj izgradnji.
 */
import { hes } from './zvezda.ts';

export const SIRINA = 1440;
export const VISINA = 810;
const MARGINA = 48;
/** Razmak između zvezda susednih epoha. */
const RAZMAK = 58;
/** Mesto za naslov „Nebo pesnika“, levo gore. */
const NASLOV = { do: 590, dno: 250 };

export interface Zvezda {
  id: string;
  /** Poluprečnik; velike zvezde traže više mesta. */
  r: number;
}
export interface Polozaj {
  x: number;
  y: number;
}

/** Broj od 0 do 1, stalan za dati tekst. */
const udeo = (t: string) => (hes(hes(t) + t) % 1009) / 1008;
/** Talas između -1 i 1, za svaki naziv drugačiji. */
function talas(t: string): (s: number) => number {
  const [f1, f2] = [udeo(t + 'a') * 6.28, udeo(t + 'b') * 6.28];
  const [k1, k2] = [0.0085 + udeo(t + 'c') * 0.004, 0.019 + udeo(t + 'd') * 0.008];
  return (s) => 0.68 * Math.sin(s * k1 + f1) + 0.32 * Math.sin(s * k2 + f2);
}

/** Epohe redom kroz vreme; u svakoj pesnici redom po rođenju. */
export function rasporedi(epohe: { id: string; zvezde: Zvezda[] }[]): Map<string, Polozaj> {
  const n = epohe.length;
  const osnovniVrh = (x: number) => (x < NASLOV.do ? NASLOV.dno + 12 : 100);
  const dnoNeba = VISINA - 72;

  // Širina prati broj pesnika i raspoloživu visinu, da gustina bude svuda slična.
  const visinaDela = (i: number) => dnoNeba - (i < n / 2 ? NASLOV.dno : 100);
  const tezine = epohe.map((e, i) => Math.max(5, e.zvezde.length) ** 0.8 / visinaDela(i));
  const ukupno = tezine.reduce((a, b) => a + b, 0);
  const slobodno = SIRINA - 2 * MARGINA - RAZMAK * (n - 1);
  const sirine = tezine.map((t) => (t / ukupno) * slobodno);

  // Granica i je levo od epohe i; prva i poslednja su rubovi neba.
  const granice: ((y: number) => number)[] = [];
  let x = MARGINA;
  for (let i = 0; i <= n; i++) {
    const sredina = i === 0 ? MARGINA : i === n ? SIRINA - MARGINA : x - RAZMAK / 2;
    const zamah = i === 0 || i === n ? 0 : Math.min(76, 0.42 * Math.min(sirine[i - 1], sirine[i]) + 14);
    const t = talas('granica' + i);
    granice.push((y) => sredina + zamah * t(y));
    if (i < n) x += sirine[i] + RAZMAK;
  }

  const sve = epohe.flatMap((e, i) => {
    const [vrhTalas, dnoTalas] = [talas('vrh' + e.id), talas('dno' + e.id)];
    const spust = 34 * udeo('spust' + e.id);
    const visina = visinaDela(i);
    const cilj = Math.min(104, Math.sqrt((sirine[i] * visina) / Math.max(1, e.zvezde.length)) * 1.04);
    return e.zvezde.map((z, k) => {
      const u = (s: string) => udeo(z.id + s);
      const y = dnoNeba - visina * (0.04 + 0.92 * u('y'));
      const l = granice[i](y);
      return {
        ...z,
        i,
        cilj,
        x: l + ((k + 0.5) / e.zvezde.length) * (granice[i + 1](y) - l),
        y,
        // Neke zvezde vole gužvu, neke samoću; i ne staju sve na isti rub.
        prostor: 0.74 + 0.42 * u('prostor'),
        uvuci: 24 * u('uvuci'),
        vrh: (xx: number) => osnovniVrh(xx) + spust + 26 * (1 + vrhTalas(xx * 1.6)),
        dno: (xx: number) => dnoNeba - 22 * (1 + dnoTalas(xx * 1.6)),
      };
    });
  });

  const ogranici = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  for (let krug = 0; krug < 600; krug++) {
    for (let i = 0; i < sve.length; i++)
      for (let j = i + 1; j < sve.length; j++) {
        const [p, q] = [sve[i], sve[j]];
        const dx = p.x - q.x || 0.1;
        const dy = p.y - q.y || 0.1;
        const d = Math.hypot(dx, dy);
        const treba =
          p.i === q.i ? Math.max(46, (p.cilj * (p.prostor + q.prostor)) / 2) + (p.r + q.r) * 0.9 : RAZMAK + p.r + q.r;
        if (d >= treba) continue;
        const f = ((treba - d) / d) * 0.25;
        p.x += dx * f;
        q.x -= dx * f;
        p.y += dy * f;
        q.y -= dy * f;
      }
    for (const p of sve) {
      p.x = ogranici(p.x, granice[p.i](p.y) + (p.i ? RAZMAK / 2 : 0) + p.uvuci, granice[p.i + 1](p.y) - (p.i < n - 1 ? RAZMAK / 2 : 0) - p.uvuci);
      p.y = ogranici(p.y, p.vrh(p.x) + p.uvuci, p.dno(p.x) - p.uvuci);
    }
  }
  return new Map(sve.map((p) => [p.id, { x: Math.round(p.x), y: Math.round(p.y) }]));
}

/** Akvarel mrlja oko jedne zvezde: razvučena i nakrivljena, nikad krug. */
export function mrlja(id: string, r: number): string {
  const [ugao, izduzenje] = [udeo(id + 'ugao') * Math.PI, 1.05 + 0.4 * udeo(id + 'duz')];
  const tacke = Array.from({ length: 7 }, (_, k) => {
    const u = (k * 2 * Math.PI) / 7;
    const rr = r * (0.72 + 0.56 * udeo(id + 'm' + k));
    const [a, b] = [Math.cos(u) * rr * izduzenje, (Math.sin(u) * rr) / izduzenje];
    return [a * Math.cos(ugao) - b * Math.sin(ugao), a * Math.sin(ugao) + b * Math.cos(ugao)];
  });
  const sredina = (k: number) => {
    const [p, q] = [tacke[k % 7], tacke[(k + 1) % 7]];
    return `${Math.round((p[0] + q[0]) / 2)} ${Math.round((p[1] + q[1]) / 2)}`;
  };
  return `M${sredina(6)}${tacke.map((t, k) => ` Q${Math.round(t[0])} ${Math.round(t[1])} ${sredina(k)}`).join('')}Z`;
}

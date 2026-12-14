/**
 * Pesma dana: ista za sve čitaoce istog dana (po beogradskom vremenu), bez servera.
 * Dan se pretvara u broj dana od 1. 1. 1970, pa se množi brojem uzajamno prostim sa brojem pesama,
 * tako da se uzastopni dani razlikuju i da se sve pesme obiđu pre ponavljanja.
 */

function nzd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Datum „YYYY-MM-DD“ u zadatoj vremenskoj zoni. */
export function danasISO(datum: Date = new Date(), zona = 'Europe/Belgrade'): string {
  const delovi = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(datum);
  const v = (t: string) => delovi.find((p) => p.type === t)!.value;
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** Indeks pesme dana za datum „YYYY-MM-DD“ i n pesama. */
export function indeksDana(iso: string, n: number): number {
  if (n <= 0) return -1;
  const [g, m, d] = iso.split('-').map(Number);
  const dan = Math.floor(Date.UTC(g, m - 1, d) / 86400000);
  let k = 37;
  while (nzd(k, n) !== 1) k++;
  return (((dan * k + 11) % n) + n) % n;
}

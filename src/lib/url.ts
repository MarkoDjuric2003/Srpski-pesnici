/** Putanja unutar sajta, sa osnovom (/Srpski-pesnici) ispred. u('/mapa/') → '/Srpski-pesnici/mapa/' */
export function u(putanja: string): string {
  const baza = import.meta.env.BASE_URL.replace(/\/$/, '');
  return baza + (putanja.startsWith('/') ? putanja : '/' + putanja);
}

/** Putanja bez osnove, za poređenje aktivne stavke menija. */
export function bezOsnove(pathname: string): string {
  const baza = import.meta.env.BASE_URL.replace(/\/$/, '');
  let p = pathname.startsWith(baza) ? pathname.slice(baza.length) : pathname;
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return p;
}

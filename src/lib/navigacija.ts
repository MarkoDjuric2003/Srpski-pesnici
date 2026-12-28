export type Ikonica = 'pocetna' | 'linija' | 'mapa' | 'pesnici' | 'pretraga' | 'kviz';

export interface StavkaMenija {
  /** Putanja bez osnove sajta. */
  href: string;
  /** Naziv u gornjem meniju (računar). */
  naziv: string;
  /** Kratak naziv u donjoj traci (telefon). */
  kratko: string;
  ikonica: Ikonica;
}

/** Isti redosled na računaru i telefonu (prema mokapima). */
export const MENI: StavkaMenija[] = [
  { href: '/', naziv: 'Почетна', kratko: 'Почетна', ikonica: 'pocetna' },
  { href: '/linija/', naziv: 'Временска линија', kratko: 'Линија', ikonica: 'linija' },
  { href: '/mapa/', naziv: 'Мапа', kratko: 'Мапа', ikonica: 'mapa' },
  { href: '/pesnici/', naziv: 'Песници', kratko: 'Песници', ikonica: 'pesnici' },
  { href: '/pesme/', naziv: 'Песме', kratko: 'Претрага', ikonica: 'pretraga' },
  { href: '/kviz/', naziv: 'Квиз', kratko: 'Квиз', ikonica: 'kviz' },
];

/** Da li je stavka aktivna za datu putanju (bez osnove). */
export function jeAktivna(stavka: StavkaMenija, putanja: string): boolean {
  if (stavka.href === '/') return putanja === '/';
  return putanja.startsWith(stavka.href);
}

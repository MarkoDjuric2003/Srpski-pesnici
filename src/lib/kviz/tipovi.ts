/** Podaci za sve igre na strani /kviz/ (jedan fajl, /podaci/kviz.json). Sve je ćirilicom. */

export interface KvMesto {
  n: string;
  lat: number;
  lon: number;
}

export interface KvPesnik {
  id: string;
  ime: string;
  kratko: string;
  od: number;
  do: number;
  /** Godina nije sigurna. */
  odP: boolean;
  doP: boolean;
  odT: string;
  doT: string;
  /** Epohe: glavna i sporedna. */
  e: string;
  e2: string | null;
  mr: KvMesto | null;
  ms: KvMesto | null;
  /** Pesnikinja. */
  z: boolean;
  /** Poznat pesnik (lakši nivo). */
  poz: boolean;
  /** Trag iz života (za „Korak po korak“). */
  trag: string | null;
  /** Pesme: [ime u putanji, naslov, da li je među najpoznatijima]. */
  pesme: [string, string, 0 | 1][];
}

/** Dopuni stih: [redni broj pesme, stih bez poslednje reči, tačna reč, tri netačne]. */
export type KvDopuni = [number, string, string, string[]];

export interface KvPodaci {
  epohe: { id: string; naziv: string }[];
  pesnici: KvPesnik[];
  dopuni: Record<string, KvDopuni[]>;
  /** Strofe od četiri stiha: [pesnik, redni broj pesme, stihovi]. */
  strofe: [string, number, string[]][];
  /** Odlomci od 4 do 6 stihova za „Čiji je stih“: pesnik → [redni broj pesme, stihovi]. */
  odlomci: Record<string, [number, string[]][]>;
  /** Pesme za učenje napamet: [pesnik, redni broj pesme, delovi za učenje]. */
  napamet: [string, number, string[][]][];
  asocijacije: Asocijacija[];
}

export interface Asocijacija {
  /** 1 = lakša, 2 = teža. */
  t: number;
  resenje: string[];
  kolone: { polja: string[]; resenje: string[] }[];
}

export interface PoznatPesnik {
  id: string;
  pesme: string[];
  trag: string;
}

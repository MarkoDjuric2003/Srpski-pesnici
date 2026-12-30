/**
 * Sažeti podaci koje stranice šalju ostrvima (pretraga, vremenska linija, mapa).
 * Prave se pri build-u (src/lib/klijent-podaci.ts) i upisuju u <script type="application/json">.
 * Svi nazivi su ćirilicom; latinica se pravi u pregledaču.
 */

export interface KEpoha {
  id: string;
  naziv: string;
  boja: string;
  od: number;
  do: number;
}

export interface KStavka {
  id: string;
  naziv: string;
  /** Kratak naziv za oznake (npr. „сетно“, „ноћ и сан“). */
  kratko: string;
}

export interface KVrsta extends KStavka {
  rod: string;
}

export interface KMesto {
  id: string;
  naziv: string;
  odrednica?: string;
  lat: number;
  lon: number;
  priblizno?: boolean;
}

export interface KPesnik {
  id: string;
  ime: string;
  /** Kratko ime za vremensku liniju („Змај“, „Ј. Илић“). */
  kratko: string;
  /** Inicijali za portret („МР“). */
  ini: string;
  od: number;
  do: number;
  /** Godina rođenja / smrti nije sigurna (šrafira se). */
  odP: boolean;
  doP: boolean;
  /** Tekst godine za prikaz („око 1680“, „после 1749“). */
  odT: string;
  doT: string;
  e: string;
  e2: string | null;
  /** Mesto rođenja / smrti (id) i da li je nesigurno. */
  mr: string | null;
  ms: string | null;
  mrN: boolean;
  msN: boolean;
  /** Vera (znak smrti na mapi), samo kad ima izvor. */
  v?: string;
  /** Pravac (npr. „парнасизам“), ako postoji. */
  pr?: string;
  /** Песникиња (za slaganje roda u rečenicama: „рођена“). */
  z?: boolean;
}

export interface KPesma {
  /** Ključ „pesnik/pesma“, isti kao putanja stranice pesme. */
  k: string;
  p: string;
  n: string;
  g: number | null;
  /** Epoha pesme (epoha_pesme ili pesnikova). */
  e: string;
  r: string;
  v: string;
  sv: string[];
  t: string[];
  ra: string[];
  /** Status „provereno“. */
  ok: boolean;
  /** Bez teksta (pravilo 1929). */
  bt: boolean;
  /** Mesta iz pesme. */
  m: string[];
  /** Prvi stih (ne šalje se više na strane; ostavljeno radi testova). */
  s1?: string;
}

export interface KPodaci {
  epohe: KEpoha[];
  rodovi: KStavka[];
  vrste: KVrsta[];
  teme: KStavka[];
  raspolozenja: KStavka[];
  mesta: KMesto[];
  pesnici: KPesnik[];
  pesme: KPesma[];
}

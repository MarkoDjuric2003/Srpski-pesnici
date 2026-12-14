/**
 * Pismo: ćirilica → latinica i normalizacija za pretragu.
 *
 * Sve se na sajtu čuva ćirilicom. Latinica se pravi samo za prikaz.
 * Obrnuto (latinica → ćirilica) se namerno NE radi, jer nije jednoznačno
 * (npr. „nadživeti“ nije „наџивети“).
 *
 * Fajl nema zavisnosti, da bi radio i u pregledaču i u testovima (node --test).
 */

const MALA: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i',
  ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', ћ: 'ć', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š',
  // Stara i ruska slova iz tekstova pre Vuka (privremena tabela, proveriti u fazi 3).
  ѣ: 'e', і: 'i', ї: 'ji', ѵ: 'i', ѳ: 'f', ѡ: 'o', ѕ: 'dz', ꙋ: 'u', ѫ: 'u', ѧ: 'ja',
  ѩ: 'ja', я: 'ja', ю: 'ju', й: 'j', щ: 'št', э: 'e', ы: 'y', ъ: '', ь: '',
};

/** Slova koja u latinici postaju dva znaka: kod njih velika slova zavise od okoline. */
const DVOZNACNA = new Set(['Љ', 'Њ', 'Џ', 'Ї', 'Ѧ', 'Ѩ', 'Я', 'Ю', 'Щ']);

const VELIKA: Record<string, string> = {};
for (const [c, l] of Object.entries(MALA)) {
  const C = c.toUpperCase();
  if (C !== c && l.length > 0) VELIKA[C] = l.charAt(0).toUpperCase() + l.slice(1);
}

function jeSlovo(ch: string | undefined): boolean {
  return ch !== undefined && /\p{L}/u.test(ch);
}

function jeVeliko(ch: string | undefined): boolean {
  return ch !== undefined && jeSlovo(ch) && ch === ch.toUpperCase() && ch !== ch.toLowerCase();
}

/** Preskače kombinujuće znake (akcente) da bi se našlo susedno slovo. */
function susedno(znaci: string[], i: number, korak: 1 | -1): string | undefined {
  let j = i + korak;
  while (j >= 0 && j < znaci.length && /\p{M}/u.test(znaci[j]!)) j += korak;
  return znaci[j];
}

/**
 * Ćirilica → latinica.
 * Љ, Њ, Џ: „Lj“ ispred malog slova („Љубав“ → „Ljubav“), „LJ“ u reči pisanoj
 * velikim slovima („ЉУБАВ“ → „LJUBAV“, „КЊ“ → „KNJ“).
 */
export function uLatinicu(tekst: string): string {
  if (!tekst) return tekst;
  const znaci = Array.from(tekst);
  let izlaz = '';
  for (let i = 0; i < znaci.length; i++) {
    const ch = znaci[i]!;
    const mala = MALA[ch];
    if (mala !== undefined) {
      izlaz += mala;
      continue;
    }
    const velika = VELIKA[ch];
    if (velika !== undefined) {
      if (DVOZNACNA.has(ch)) {
        const sledece = susedno(znaci, i, 1);
        const prethodno = susedno(znaci, i, -1);
        const sveVelikim = jeSlovo(sledece)
          ? jeVeliko(sledece)
          : jeVeliko(prethodno);
        izlaz += sveVelikim ? velika.toUpperCase() : velika;
      } else {
        izlaz += velika;
      }
      continue;
    }
    if (ch === 'Ъ' || ch === 'Ь') continue;
    izlaz += ch;
  }
  return izlaz;
}

/** Da li tekst sadrži bar jedno ćirilično slovo. */
export function imaCirilice(tekst: string): boolean {
  return /[Ѐ-ӿꙀ-ꚟ]/u.test(tekst);
}

/**
 * Normalizacija za pretragu: oba pisma → mala latinica bez dijakritika.
 * „Ђура Јакшић“, „Đura Jakšić“ i „djura jaksic“ daju isto: „djura jaksic“.
 * Interpunkcija i navodnici se uklanjaju, razmaci se sažimaju.
 */
export function normalizuj(tekst: string): string {
  return uLatinicu(tekst)
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/[\s-]+/g, ' ')
    .trim();
}

/**
 * ID (slug): latinica bez dijakritika, mala slova, crtice.
 * „Милан Ракић“ → „milan-rakic“, „Искрена песма“ → „iskrena-pesma“, „Ђура“ → „djura“.
 */
export function slug(tekst: string): string {
  return normalizuj(tekst).replace(/\s+/g, '-');
}

/** Inicijali za okvir portreta: „Милан Ракић“ → „МР“, „Петар II Петровић Његош“ → „ПП“. */
export function inicijali(ime: string): string {
  const reci = ime
    .split(/\s+/)
    .filter((r) => jeSlovo(r[0]) && !/^[IVXLC]+\.?$/.test(r) && !/^\p{L}\.$/u.test(r));
  if (reci.length === 0) return '';
  const prvo = reci[0]!;
  const drugo = reci.length > 1 ? reci[1]! : '';
  return (Array.from(prvo)[0]! + (drugo ? Array.from(drugo)[0]! : '')).toUpperCase();
}

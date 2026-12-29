/**
 * Latinica → ćirilica, za pesme čiji izvor postoji samo latinicom (dubrovački barok).
 * Koristi se samo pri pravljenju fajlova pesama, nikad na sajtu: nj, lj i dž nisu uvek jedno slovo
 * („nadživeti“), pa se rezultat proverava vraćanjem u latinicu, a izuzeci se navode u IZUZECI.
 */
import { uLatinicu } from '../../src/lib/pismo.ts';

const SLOVA = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л',
  m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
};
const DVOSLOVI = { lj: 'љ', nj: 'њ', dž: 'џ' };

/** Počeci reči u kojima su n+j, l+j ili d+ž dva glasa. */
const IZUZECI = /^(nadž|podž|odž|injek|konjug|konjunk|tanjug)/i;

/** Provereni izuzeci: ovde je d+ž (pod + žižati). */
const RAZDVOJENO = { podžižu: 'поджижу' };

const veliko = (c) => c !== c.toLowerCase();

function rec(r) {
  // Rimski broj (XXI) ostaje; samo „I“ je veznik.
  if (/^[IVXLC]{2,}$/.test(r)) return r;
  if (RAZDVOJENO[r]) return RAZDVOJENO[r];
  if (IZUZECI.test(r)) throw new Error(`„${r}“: proveriti da li je dvoslov jedno slovo`);
  let izlaz = '';
  for (let i = 0; i < r.length; i++) {
    const dvoslov = DVOSLOVI[r.slice(i, i + 2).toLowerCase()];
    const c = dvoslov ?? SLOVA[r[i].toLowerCase()];
    if (c) {
      izlaz += veliko(r[i]) ? c.toUpperCase() : c;
      if (dvoslov) i++;
      continue;
    }
    // Samoglasnik sa akcentom (â, ô, á): slovo + kombinujući znak.
    const [osnova, ...znaci] = r[i].normalize('NFD');
    const o = SLOVA[osnova.toLowerCase()];
    if (!o || !znaci.length) throw new Error(`„${r}“: slovo „${r[i]}“ nema ćirilični par`);
    izlaz += (veliko(osnova) ? o.toUpperCase() : o) + znaci.join('');
  }
  return izlaz;
}

/** Preslovljava tekst; delovi iz `strano` (npr. latinski naslov psalma) ostaju kako jesu. */
export function uCirilicu(tekst, strano = []) {
  const izvor = tekst.normalize('NFC');
  const delovi = [];
  let ostatak = izvor;
  for (const s of strano) {
    const i = ostatak.indexOf(s);
    if (i < 0) throw new Error(`strani deo „${s}“ nije pronađen`);
    delovi.push([ostatak.slice(0, i), s]);
    ostatak = ostatak.slice(i + s.length);
  }
  delovi.push([ostatak, '']);
  const izlaz = delovi.map(([t, s]) => t.replace(/\p{Script=Latin}+/gu, rec) + s).join('');
  if (uLatinicu(izlaz).normalize('NFC') !== izvor) throw new Error('povratak u latinicu ne daje isti tekst');
  return izlaz;
}

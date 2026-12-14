/**
 * Minimalni čitač .xlsx fajlova bez spoljnih paketa (xlsx je ZIP sa XML fajlovima).
 * Čita samo tekst i brojeve iz ćelija; dovoljno za tabelu pesnika.
 */
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

function citajZip(putanja) {
  const b = readFileSync(putanja);
  // End of central directory: potpis 0x06054b50, traži se od kraja.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Nije ispravan .xlsx (ZIP) fajl');
  const brojUnosa = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const fajlovi = new Map();
  for (let n = 0; n < brojUnosa; n++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('Oštećen centralni direktorijum ZIP-a');
    const metod = b.readUInt16LE(p + 10);
    const kompVel = b.readUInt32LE(p + 20);
    const duzImena = b.readUInt16LE(p + 28);
    const duzDodatka = b.readUInt16LE(p + 30);
    const duzKomentara = b.readUInt16LE(p + 32);
    const lokalno = b.readUInt32LE(p + 42);
    const ime = b.toString('utf8', p + 46, p + 46 + duzImena);
    const lDuzImena = b.readUInt16LE(lokalno + 26);
    const lDuzDodatka = b.readUInt16LE(lokalno + 28);
    const pocetak = lokalno + 30 + lDuzImena + lDuzDodatka;
    const podaci = b.subarray(pocetak, pocetak + kompVel);
    fajlovi.set(ime, () => (metod === 0 ? podaci : inflateRawSync(podaci)).toString('utf8'));
    p += 46 + duzImena + duzDodatka + duzKomentara;
  }
  return fajlovi;
}

const ENTITETI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function dekodiraj(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITETI[e] ?? m;
  });
}

function tekstIzTagova(xml) {
  let t = '';
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) t += dekodiraj(m[1]);
  return t;
}

function kolonaUBroj(slova) {
  let n = 0;
  for (const c of slova) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Vraća { [imeLista]: string[][] } — redovi kao nizovi vrednosti (prazno = ''). */
export function citajXlsx(putanja) {
  const z = citajZip(putanja);
  const procitaj = (ime) => {
    const f = z.get(ime);
    if (!f) throw new Error(`U .xlsx nema ${ime}`);
    return f();
  };

  const deljeni = [];
  if (z.has('xl/sharedStrings.xml')) {
    for (const m of procitaj('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)) deljeni.push(tekstIzTagova(m[1]));
  }

  const veze = new Map();
  for (const m of procitaj('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)) {
    const id = m[0].match(/\bId="([^"]+)"/)?.[1];
    const meta = m[0].match(/\bTarget="([^"]+)"/)?.[1];
    if (id && meta) veze.set(id, meta.replace(/^\/?xl\//, ''));
  }

  const listovi = {};
  for (const m of procitaj('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)) {
    const ime = dekodiraj(m[0].match(/\bname="([^"]+)"/)[1]);
    const rid = m[0].match(/\br:id="([^"]+)"/)[1];
    const xml = procitaj('xl/' + veze.get(rid));
    const redovi = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const red = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const atr = c[1];
        const unutra = c[2] ?? '';
        const ref = atr.match(/\br="([A-Z]+)\d+"/)?.[1];
        const tip = atr.match(/\bt="([^"]+)"/)?.[1];
        let v = '';
        if (tip === 's') v = deljeni[Number(unutra.match(/<v>([^<]*)<\/v>/)?.[1])] ?? '';
        else if (tip === 'inlineStr') v = tekstIzTagova(unutra);
        else v = dekodiraj(unutra.match(/<v>([^<]*)<\/v>/)?.[1] ?? '');
        const kol = ref ? kolonaUBroj(ref) : red.length;
        while (red.length < kol) red.push('');
        red[kol] = v.trim();
      }
      if (red.some((x) => x !== '')) redovi.push(red);
    }
    listovi[ime] = redovi;
  }
  return listovi;
}

/**
 * Fontovi: ostaju samo .woff2 i samo slova koja se na sajtu mogu pojaviti
 * (oba pisma, sve što piše na stranama, i osnovni latinični znaci). Oblik slova se ne menja.
 */
import fs from 'node:fs';
import path from 'node:path';
import subsetFont from 'subset-font';

const CIR = 'абвгдђежзијклљмнњопрстћуфхцчџш';
const LAT = ['a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š'];

export function potrebnaSlova(tekstovi) {
  const s = new Set();
  const dodaj = (t) => [...t, ...t.normalize('NFC'), ...t.normalize('NFD')].forEach((z) => s.add(z.codePointAt(0)));
  for (let i = 0x20; i < 0x17f; i++) if (i < 0x7f || i > 0x9f) if (i < 0x100) s.add(i);
  dodaj(CIR + CIR.toUpperCase() + LAT.join('') + LAT.join('').toUpperCase() + '„“”‚‘’–—…·•−×→←↑↓');
  const parovi = new Set();
  for (const t of tekstovi) {
    for (const z of new Set(t)) dodaj(z);
    for (const m of t.matchAll(/\p{L}\p{M}+/gu)) parovi.add(m[0]);
  }
  for (const p of parovi) {
    dodaj(p);
    const i = CIR.indexOf(p[0].toLowerCase());
    if (i >= 0) for (const l of [LAT[i], LAT[i].toUpperCase()]) dodaj(l + p.slice(1));
  }
  return s;
}

const uOpsegu = (opseg, k) =>
  !opseg ||
  opseg.split(',').some((d) => {
    const [a, b = a] = d.trim().replace(/^U\+/i, '').split('-');
    return k >= parseInt(a.replace(/\?/g, '0'), 16) && k <= parseInt(b.replace(/\?/g, 'F'), 16);
  });

/** Menja fontove na disku i vraća CSS bez suvišnih izvora. */
export async function smanjiFontove(css, slova, naDisk) {
  const poslovi = [];
  const novi = css.replace(/@font-face\s*\{[^}]*\}/g, (f) => {
    const put = /url\(([^)]+\.woff2)\)/.exec(f)?.[1].replace(/["']/g, '');
    if (!put) return f;
    const opseg = /unicode-range:([^;}]+)/.exec(f)?.[1];
    const tekst = [...slova].filter((k) => uOpsegu(opseg, k));
    // Nema nijednog slova sa sajta: pregledač ovaj font ionako nikad ne bi tražio.
    if (!tekst.length) return '';
    poslovi.push([put, tekst]);
    return f.replace(/,\s*url\([^)]+\.woff\)\s*format\(["']?woff["']?\)/, '');
  });
  await Promise.all(
    poslovi.map(async ([put, tekst]) => {
      const fajl = naDisk(put);
      const pre = fs.readFileSync(fajl);
      const posle = await subsetFont(pre, String.fromCodePoint(...tekst), { targetFormat: 'woff2' });
      if (posle.length < pre.length) fs.writeFileSync(fajl, posle);
    }),
  );
  const ostaju = new Set(poslovi.map(([p]) => path.basename(p)));
  return { css: novi, ostaju };
}

/**
 * Posle `astro build`: smanjuje sve što se objavljuje (dist/) i pravi service worker za rad bez interneta.
 * Izgled, sadržaj i ponašanje strana ostaju isti. Delovi: smanji/html.mjs, smanji/fontovi.mjs, smanji/sw.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { gzipSync } from 'fflate';
import { build } from 'esbuild';
import { kratkaImena, skrati, pravila, napraviSmanjivac } from './smanji/html.mjs';
import { potrebnaSlova, smanjiFontove } from './smanji/fontovi.mjs';

const BAZA = '/Srpski-pesnici';
const DIST = 'dist';
/** Ne čuva se za rad bez interneta: interna strana za proveru klasifikacije. */
const BEZ = new Set(['provera/index.html']);
const PESAMA_U_PAKETU = 60;

const spisak = () =>
  fs
    .readdirSync(DIST, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.relative(DIST, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
    .sort();
const citaj = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const pisi = (f, t) => fs.writeFileSync(path.join(DIST, f), t);
const velicina = () => spisak().reduce((z, f) => z + fs.statSync(path.join(DIST, f)).size, 0);
const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
const pre = velicina();

/* ---------- Strane, stilovi, skripte ---------- */

let svi = spisak();
const html = svi.filter((f) => f.endsWith('.html'));
const css = svi.filter((f) => f.endsWith('.css'));
const js = svi.filter((f) => f.endsWith('.js'));
const strane = new Map(html.map((f) => [f, citaj(f)]));
const stilovi = new Map(css.map((f) => [f, citaj(f)]));
const skripte = new Map(js.map((f) => [f, citaj(f)]));

const imena = kratkaImena([...strane.values(), ...stilovi.values(), ...skripte.values()]);
const uStranama = new Set();
for (const h of strane.values()) for (const m of h.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g)) if (!/application\/json/.test(m[0])) uStranama.add(m[2]);
const smanji = napraviSmanjivac({
  imena,
  po: pravila([...stilovi.values(), ...uStranama].join('\n')),
  skripte: [...skripte.values(), ...uStranama].join('\n'),
});

const slova = potrebnaSlova([...strane.values(), ...svi.filter((f) => f.endsWith('.json')).map(citaj), ...skripte.values(), ...stilovi.values()]);
const ostaju = new Set();
for (const [f, t] of stilovi) {
  const r = await smanjiFontove(t, slova, (put) => path.join(DIST, put.replace(`${BAZA}/`, '')));
  r.ostaju.forEach((x) => ostaju.add(x));
  pisi(f, skrati(r.css, imena));
}
for (const f of svi) if (/\.woff2?$/.test(f) && !ostaju.has(path.basename(f))) fs.rmSync(path.join(DIST, f));
for (const [f, t] of skripte) pisi(f, skrati(t, imena));
for (const [f, t] of strane) pisi(f, skrati(await smanji(t), imena));

/* ---------- Paketi za rad bez interneta ---------- */

svi = spisak().filter((f) => !BEZ.has(f));
const otisak = (b) => crypto.createHash('sha256').update(b).digest('base64url').slice(0, 10);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&#34;').replace(/'/g, '&#39;');
fs.mkdirSync(path.join(DIST, 'p'));
function upisi(tekst) {
  const g = gzipSync(new TextEncoder().encode(tekst), { level: 9, mtime: 0 });
  const h = otisak(g);
  pisi(`p/${h}.bin`, g);
  return h;
}
const paketi = [];
function spakuj(lista, dodatak) {
  const tela = lista.map(citaj);
  if (tela.some((t) => /[\0\x01]/.test(t))) throw new Error(`Nedozvoljen znak: ${lista[0]}`);
  return upisi([lista.join('\n'), ...(dodatak ? tela.map(dodatak) : tela)].join('\0'));
}

// Redosled po putanji bez „/index.html“ (isto poredi i service worker kad traži paket).
const bezKraja = (f) => f.slice(0, -11);
const poPutanji = (a, b) => (bezKraja(a) < bezKraja(b) ? -1 : 1);
const pesme = svi.filter((f) => /^pesme\/.+\/.+\/index\.html$/.test(f)).sort(poPutanji);
const pesnici = svi.filter((f) => /^pesnici\/.+\/index\.html$/.test(f)).sort(poPutanji);
const stihoviTekst = citaj('podaci/stihovi.json');
const stihovi = JSON.parse(stihoviTekst);
const kljuc = (f) => f.slice(6, -11);
const delovi = [];
for (let i = 0; i < pesme.length; i += PESAMA_U_PAKETU) {
  const deo = pesme.slice(i, i + PESAMA_U_PAKETU);
  const saStihovima = deo.map(kljuc).filter((k) => k in stihovi);
  const s = saStihovima.map((k) => `${JSON.stringify(k)}:${JSON.stringify(stihovi[k])}`).join(',');
  delovi.push(...(s ? [s] : []));
  let n = 0;
  const h = spakuj(deo, (t) => {
    const redovi = stihovi[kljuc(deo[n++])];
    if (!redovi?.length) return t;
    let iz = '';
    let od = 0;
    for (const r of redovi) {
      const trazi = `>${esc(r)}</span>`;
      const j = t.indexOf(trazi, od);
      if (j < 0) return t;
      iz += `${t.slice(od, j)}>\x01`;
      od = j + trazi.length - 7;
    }
    return iz + t.slice(od);
  });
  paketi.push({ h, ...(s && { s: upisi(s) }), od: bezKraja(deo[0]), do: bezKraja(deo.at(-1)) });
}
for (let i = 0; i < pesnici.length; i += 50) {
  const deo = pesnici.slice(i, i + 50);
  paketi.push({ h: spakuj(deo), od: bezKraja(deo[0]), do: bezKraja(deo.at(-1)) });
}
const uPaketima = new Set([...pesme, ...pesnici]);
// Pretraga dobija isti fajl sastavljen od delova; ako redosled nije isti, čuva se poseban paket.
if (`{${delovi.join(',')}}` === stihoviTekst) uPaketima.add('podaci/stihovi.json');
else console.warn('stihovi.json: drugi redosled, čuva se posebno.');
const tekstovi = svi.filter((f) => !uPaketima.has(f) && /\.(html|css|js|json|svg|webmanifest)$/.test(f));
const mali = tekstovi.filter((f) => /\.(css|js)$/.test(f));
paketi.unshift({ h: spakuj(mali), n: mali });
for (const f of tekstovi) if (!mali.includes(f)) paketi.push({ h: spakuj([f]), n: [f] });
const fajlovi = svi.filter((f) => !uPaketima.has(f) && !tekstovi.includes(f)).map((f) => [f, otisak(fs.readFileSync(path.join(DIST, f)))]);

await build({
  entryPoints: ['scripts/smanji/sw.js'],
  outfile: path.join(DIST, 'sw.js'),
  bundle: true,
  minify: true,
  charset: 'utf8',
  define: { SPISAK: JSON.stringify({ baza: BAZA, paketi, fajlovi }) },
  logLevel: 'warning',
});

const telefon = [...paketi.flatMap((p) => [p.h, p.s].filter(Boolean)).map((h) => `p/${h}.bin`), ...fajlovi.map(([f]) => f)].reduce(
  (z, f) => z + fs.statSync(path.join(DIST, f)).size,
  0,
);
console.log(`Smanjeno: ${mb(pre)} → ${mb(velicina())}. Za rad bez interneta: ${mb(telefon)} u ${paketi.length + fajlovi.length} delova.`);

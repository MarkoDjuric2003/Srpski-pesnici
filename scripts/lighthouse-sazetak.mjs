/**
 * Sažetak Lighthouse rezultata (JSON fajlovi iz foldera) u Markdown tabelu sa ocenama
 * i spiskom stavki koje nisu prošle (ocena ispod 0,9).
 *   node scripts/lighthouse-sazetak.mjs <folder-sa-json> <izlaz.md>
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [folder, izlaz] = process.argv.slice(2);
const KAT = [
  ['performance', 'Брзина'],
  ['accessibility', 'Приступачност'],
  ['best-practices', 'Добра пракса'],
  ['seo', 'SEO'],
];
/** Do 4 konkretne stavke iz detalja (element, adresa ili faza). */
function detalji(a) {
  const ravno = (l) => l.flatMap((x) => (x && (x.type === 'table' || x.type === 'list') && Array.isArray(x.items) ? ravno(x.items) : [x]));
  const items = ravno(a.details?.items ?? []);
  return items.slice(0, 4).map((x) => {
    const node = x.node ?? x.element;
    const opis = node?.snippet ?? node?.selector ?? x.url ?? x.phase ?? x.label ?? JSON.stringify(x).slice(0, 120);
    const vr = x.timing ?? x.score ?? x.wastedMs ?? x.totalBytes ?? '';
    return `${String(opis).replace(/\s+/g, ' ').slice(0, 160)}${vr !== '' ? ` → ${typeof vr === 'number' ? Math.round(vr * 1000) / 1000 : vr}` : ''}`;
  });
}

const redovi = [];
const lcpDetalji = [];
const problemi = [];
for (const f of readdirSync(folder).filter((x) => x.endsWith('.json')).sort()) {
  let r;
  try {
    r = JSON.parse(readFileSync(join(folder, f), 'utf8'));
  } catch {
    continue;
  }
  const strana = r.finalDisplayedUrl?.replace(/\?lh=\d+$/, '') ?? f;
  const ocena = (k) => (r.categories?.[k]?.score == null ? '—' : Math.round(r.categories[k].score * 100));
  redovi.push(`| ${strana.replace('https://markodjuric2003.github.io', '')} | ${KAT.map(([k]) => ocena(k)).join(' | ')} |`);
  const lcpEl = r.audits['largest-contentful-paint-element'];
  const bajtovi = r.audits['total-byte-weight']?.numericValue;
  lcpDetalji.push(
    `- ${strana.replace('https://markodjuric2003.github.io', '')}: LCP ${r.audits['largest-contentful-paint']?.displayValue ?? '—'}, CLS ${r.audits['cumulative-layout-shift']?.displayValue ?? '—'}, укупно ${bajtovi ? Math.round(bajtovi / 1024) + ' KB' : '—'}`,
    ...(lcpEl ? detalji(lcpEl).map((x) => `  - LCP: ${x}`) : []),
    ...((r.audits['cumulative-layout-shift']?.numericValue ?? 0) > 0.05 && r.audits['layout-shifts'] ? detalji(r.audits['layout-shifts']).map((x) => `  - помак: ${x}`) : []),
  );
  for (const [k, naziv] of KAT) {
    for (const ref of r.categories?.[k]?.auditRefs ?? []) {
      const a = r.audits[ref.id];
      if (!a || a.score === null || a.score >= 0.9 || ref.weight === 0) continue;
      problemi.push(`- ${strana.replace('https://markodjuric2003.github.io', '')} · ${naziv}: ${a.title}${a.displayValue ? ` (${a.displayValue})` : ''}`);
      for (const it of detalji(a)) problemi.push(`  - ${it}`);
    }
  }
}
const tekst = `# Lighthouse — телефон (${new Date().toISOString().slice(0, 10)})

Мерење објављеног сајта као на телефону (Lighthouse 12, симулирана спора мрежа и процесор). Циљ: брзина и приступачност бар 90.

| Страница | ${KAT.map(([, n]) => n).join(' | ')} |
|---|${KAT.map(() => '---').join('|')}|
${redovi.join('\n')}

## Ставке које нису прошле

${problemi.length ? problemi.join('\n') : 'Нема.'}

## Детаљи (LCP елемент и фазе, CLS, величина)

${lcpDetalji.join('\n')}
`;
writeFileSync(izlaz, tekst);
console.log(tekst);

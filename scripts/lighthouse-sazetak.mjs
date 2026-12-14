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
const redovi = [];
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
  for (const [k, naziv] of KAT) {
    for (const ref of r.categories?.[k]?.auditRefs ?? []) {
      const a = r.audits[ref.id];
      if (!a || a.score === null || a.score >= 0.9 || ref.weight === 0) continue;
      problemi.push(`- ${strana.replace('https://markodjuric2003.github.io', '')} · ${naziv}: ${a.title}${a.displayValue ? ` (${a.displayValue})` : ''}`);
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
`;
writeFileSync(izlaz, tekst);
console.log(tekst);

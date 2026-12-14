/**
 * Frontmatter pesama: svaki red je `ključ: <JSON vrednost>`. To je ispravan YAML (JSON je podskup YAML-a),
 * pa ga Astro čita bez problema, a skripte ga čitaju bez YAML paketa.
 */

export function procitajPesmu(sadrzaj) {
  const m = sadrzaj.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('нема frontmatter-а (--- … ---)');
  const podaci = {};
  for (const red of m[1].split(/\r?\n/)) {
    if (!red.trim() || red.trim().startsWith('#')) continue;
    const i = red.indexOf(':');
    if (i < 0) throw new Error(`ред без „:“: ${red}`);
    const kljuc = red.slice(0, i).trim();
    const vrednost = red.slice(i + 1).trim();
    try {
      podaci[kljuc] = JSON.parse(vrednost);
    } catch {
      // dozvoljen i običan YAML string bez navodnika
      podaci[kljuc] = vrednost;
    }
  }
  return { podaci, telo: m[2] };
}

const REDOSLED = [
  'id', 'naslov', 'pesnik', 'godina', 'priblizno', 'zbirka', 'ciklus', 'rod', 'glavna_vrsta', 'sporedne_vrste',
  'teme', 'raspolozenja', 'epoha_pesme', 'mesta_u_pesmi', 'izvor', 'status', 'obrazlozenje', 'napomena', 'pismo', 'bez_teksta',
];

export function napisiPesmu(podaci, telo) {
  const kljucevi = [...REDOSLED.filter((k) => k in podaci), ...Object.keys(podaci).filter((k) => !REDOSLED.includes(k))];
  const redovi = kljucevi.filter((k) => podaci[k] !== undefined).map((k) => `${k}: ${JSON.stringify(podaci[k])}`);
  return `---\n${redovi.join('\n')}\n---\n${telo.replace(/\s+$/, '')}\n`;
}

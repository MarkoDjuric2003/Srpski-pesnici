/**
 * Pretvaranje vikiteksta (Wikizvornik) u čist tekst pesme — bez spoljnih paketa.
 * Tekst se ne „popravlja“: uklanja se samo vikimarkap (veze, šabloni, kurziv, HTML oznake).
 * Sve što nije sigurno uklonjeno prijavljuje se u `upozorenja`.
 */

/** Šabloni čiji se poslednji parametar zadržava kao tekst (centriranje, veličina slova…). */
const SABLONI_SA_TEKSTOM = new Set(
  ['c', 'center', 'centar', 'ц', 'центар', 'small', 'мало', 'big', 'larger', 'smaller', 'uc', 'sc', 'razmaknuto', 'проред', 'размакнуто', 'tooltip', 'дк', 'sic', 'sic2']
    .map((s) => s.toLowerCase()),
);
/** Šabloni koji se tiho uklanjaju (navigacija, kvalitet, zaglavlje…). */
const SABLONI_BEZ_TEKSTA = /^(заглавље|zaglavlje|header|квалитет|kvalitet|навигација|navigacija|рв|rv|lizenz|licenca|лиценца|pd|јв|jv|јавно власништво|ауторска права|razmak|размак|nop|clear|користи|отпремљено|aut|стих|stih|википедија|wikipedia|вики|wiki|commons|остава|сличице|ознака)/i;
/** Šabloni u kojima je ceo tekst pesme (prvi pozicioni parametar). */
const SABLONI_PESME = /поезија|poezija|стихови|stihovi|poem/;

export function dekodirajEntitete(s) {
  const imena = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', shy: '' };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return imena[e.toLowerCase()] ?? m;
  });
}

/** Parametri prvog šablona čije ime odgovara `ime` (regex). Vraća {kljuc: vrednost} i pozicione „1“, „2“… */
export function parametriSablona(wt, ime) {
  const re = new RegExp(`\\{\\{\\s*(?:${ime.source})\\s*([|}])`, 'i');
  const m = re.exec(wt);
  if (!m) return null;
  let i = m.index + 2;
  let dubina = 0;
  let kraj = -1;
  for (let j = m.index; j < wt.length - 1; j++) {
    if (wt[j] === '{' && wt[j + 1] === '{') {
      dubina++;
      j++;
    } else if (wt[j] === '}' && wt[j + 1] === '}') {
      dubina--;
      j++;
      if (dubina === 0) {
        kraj = j - 1;
        break;
      }
    }
  }
  if (kraj < 0) return null;
  const telo = wt.slice(i, kraj);
  const delovi = podeliNaVrhu(telo).slice(1);
  const izlaz = {};
  let poz = 1;
  for (const d of delovi) {
    const eq = d.indexOf('=');
    if (eq > 0 && !/[[{]/.test(d.slice(0, eq))) izlaz[d.slice(0, eq).trim().toLowerCase()] = d.slice(eq + 1).trim();
    else izlaz[String(poz++)] = d.trim();
  }
  return izlaz;
}

/** Deli po „|“ samo na vrhu (ne unutar [[…]] i {{…}}). */
function podeliNaVrhu(s) {
  const delovi = [];
  let tren = '';
  let d1 = 0;
  let d2 = 0;
  for (let i = 0; i < s.length; i++) {
    const dva = s.slice(i, i + 2);
    if (dva === '{{') { d1++; tren += dva; i++; continue; }
    if (dva === '}}') { d1--; tren += dva; i++; continue; }
    if (dva === '[[') { d2++; tren += dva; i++; continue; }
    if (dva === ']]') { d2--; tren += dva; i++; continue; }
    if (s[i] === '|' && d1 === 0 && d2 === 0) { delovi.push(tren); tren = ''; continue; }
    tren += s[i];
  }
  delovi.push(tren);
  return delovi;
}

/** Uklanja šablone iznutra ka spolja; tekstualne zamenjuje poslednjim parametrom. */
function ukloniSablone(s, upozorenja) {
  let prethodno;
  let n = 0;
  do {
    prethodno = s;
    s = s.replace(/\{\{([^{}]*)\}\}/g, (ceo, unutra) => {
      const delovi = podeliNaVrhu(unutra);
      const ime = delovi[0].trim().toLowerCase();
      if (SABLONI_SA_TEKSTOM.has(ime)) {
        const poz = delovi.slice(1).filter((d) => !/^\s*[\w-]+\s*=/.test(d));
        return poz.length ? poz[poz.length - 1] : '';
      }
      if (!SABLONI_BEZ_TEKSTA.test(ime)) upozorenja.add(`уклоњен шаблон {{${ime}}}`);
      return '';
    });
  } while (s !== prethodno && ++n < 20);
  return s;
}

function ocistiBlok(s, upozorenja) {
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  // Oznaka jezičkog pretvarača: -{tekst}- (tekst koji se ne preslovljava)
  s = s.replace(/-\{(?:[a-z-]+;)?([^{}]*?)\}-/g, '$1');
  s = s.replace(/<ref\b[^>]*\/>/gi, '');
  s = s.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, () => {
    upozorenja.add('уклоњена фуснота (<ref>)');
    return '';
  });
  s = s.replace(/<noinclude>[\s\S]*?<\/noinclude>/gi, '');
  s = ukloniSablone(s, upozorenja);
  // Slike i kategorije
  s = s.replace(/\[\[(?:Датотека|Слика|File|Image|Datoteka|Slika|Категорија|Category|Kategorija):[^\]]*(?:\[\[[^\]]*\]\][^\]]*)*\]\]/gi, '');
  // Veze: [[cilj|tekst]] → tekst, [[cilj]] → cilj
  s = s.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, (m, c) => c.replace(/^:?(w|wikt|s|в):/i, ''));
  // Spoljne veze [http://… tekst] → tekst
  s = s.replace(/\[(?:https?:)?\/\/[^\s\]]+\s+([^\]]*)\]/g, '$1');
  // Kurziv i masna slova
  s = s.replace(/'''''|'''|''/g, '');
  // HTML: <br> → novi red, ostale oznake se uklanjaju (sadržaj ostaje)
  s = s.replace(/<br\s*\/?>[ \t]*\n/gi, '\n').replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/?(?:span|div|center|small|big|font|i|b|u|s|sup|sub|p|em|strong|poem|section|blockquote|tt|abbr)\b[^>]*>/gi, '');
  if (/<[a-z/][^>]*>/i.test(s)) upozorenja.add('остала HTML ознака у тексту');
  s = dekodirajEntitete(s);
  // Redovi: uvlačenje („:“ i razmaci) i razmaci na kraju se uklanjaju
  s = s
    .split('\n')
    .map((r) => r.replace(/^[:\s ]+/, '').replace(/[ \t ]+$/, ''))
    .join('\n');
  s = s.trim();
  // Stihovi razdvojeni praznim redom (a strofe sa dva ili više): vraćamo na uobičajeno (stih u redu, prazan red između strofa).
  const praznine = s.match(/\n+/g) ?? [];
  const jednostruke = praznine.filter((x) => x.length === 1).length;
  if (praznine.length >= 6 && jednostruke / praznine.length < 0.2) {
    s = s.replace(/\n{3,}/g, '\u0000').replace(/\n\n/g, '\n').replace(/\u0000/g, '\n\n');
    upozorenja.add('стихови су у извору били раздвојени празним редом (сабијено)');
  }
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  if (/\[\[|\]\]|\{\{|\}\}/.test(s)) upozorenja.add('остао вики-маркап ([[ ]] или {{ }})');
  return s;
}

/**
 * Tekst pesme iz vikiteksta stranice. Uzima sve <poem> blokove; ako ih nema, uzima telo stranice bez zaglavlja.
 * Vraća { tekst, upozorenja: string[], izvor: 'poem' | 'telo' }.
 */
export function izdvojPesmu(wt, naslov = '') {
  const upozorenja = new Set();
  let blokovi = [...wt.matchAll(/<poem[^>]*>([\s\S]*?)<\/poem>/gi)].map((m) => m[1]);
  let izvor = 'poem';
  if (!blokovi.length) {
    blokovi = blokoviSablona(wt, SABLONI_PESME);
    if (blokovi.length) izvor = 'sablon';
  }
  let tekst;
  if (blokovi.length) {
    tekst = blokovi.map((b) => ocistiBlok(b, upozorenja)).filter(Boolean).join('\n\n');
    if (izvor === 'poem') {
      const van = ocistiBlok(wt.replace(/<poem[^>]*>[\s\S]*?<\/poem>/gi, ''), new Set()).replace(/^==.*==$/gm, '').trim();
      if (van.replace(/\s+/g, ' ').length > 40) upozorenja.add('има текста ван <poem> (наслови делова, напомене?)');
    }
  } else {
    izvor = 'telo';
    let telo = wt.replace(/\[\[(?:Категорија|Category|Kategorija):[^\]]*\]\]/gi, '');
    telo = telo.replace(/\n==\s*(Извори|Извор|Izvori|Izvor|Напомене|Napomene|Референце|Литература)\s*==[\s\S]*$/i, '');
    telo = telo.split('\n').filter((r) => !/^;/.test(r)).join('\n');
    tekst = ocistiBlok(telo, upozorenja);
    upozorenja.add('нема <poem>: узето тело странице');
  }
  // Naslov ponovljen u prvom redu
  const redovi = tekst.split('\n');
  const cist = (x) => x.toLowerCase().replace(/\s*\(.*\)\s*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Samo kad stranica nema <poem> ni šablon pesme: tada je prvi red obično naslov ispisan na stranici.
  // (Kod pesama čiji je naslov prvi stih, npr. Bunić, prvi red je stih i ostaje.)
  if (izvor === 'telo' && naslov && redovi.length > 1 && cist(redovi[0]) && cist(redovi[0]) === cist(naslov)) {
    tekst = redovi.slice(1).join('\n').replace(/^\n+/, '');
    upozorenja.add('уклоњен наслов из првог реда');
  }
  return { tekst, upozorenja: [...upozorenja], izvor };
}

/** Prvi pozicioni parametar svih pojava šablona čije ime odgovara regexu (npr. {{Поезија|…}}). */
export function blokoviSablona(wt, imeRe) {
  const izlaz = [];
  let i = 0;
  while ((i = wt.indexOf('{{', i)) >= 0) {
    let dubina = 0;
    let kraj = -1;
    for (let j = i; j < wt.length - 1; j++) {
      if (wt[j] === '{' && wt[j + 1] === '{') { dubina++; j++; }
      else if (wt[j] === '}' && wt[j + 1] === '}') { dubina--; j++; if (dubina === 0) { kraj = j - 1; break; } }
    }
    if (kraj < 0) break;
    const unutra = wt.slice(i + 2, kraj);
    const delovi = podeliNaVrhu(unutra);
    const ime = delovi[0].trim().toLowerCase();
    if (new RegExp(`^(${imeRe.source})$`, 'i').test(ime)) {
      const poz = delovi.slice(1).filter((d) => !/^\s*[\w-]+\s*=/.test(d));
      if (poz.length) izlaz.push(poz[0]);
      i = kraj + 2;
    } else {
      i += 2;
    }
  }
  return izlaz;
}

/** Veze ka stranicama glavnog imenskog prostora, sa naslovom odeljka u kome se nalaze. */
export function vezeSaOdeljcima(wt, trenutnaStranica = '') {
  const izlaz = [];
  let odeljak = '';
  for (const red of wt.split('\n')) {
    const h = red.match(/^(={2,6})\s*(.*?)\s*\1\s*$/);
    if (h) {
      odeljak = h[2].replace(/'''|''/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').trim();
      continue;
    }
    for (const m of red.matchAll(/\[\[([^\]|#]*)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g)) {
      let cilj = m[1].trim();
      if (!cilj) continue;
      if (cilj.startsWith('/')) cilj = trenutnaStranica + cilj.replace(/\/$/, '');
      if (/^:?[^:]{1,25}:/.test(cilj) && !/^\d/.test(cilj)) continue; // drugi imenski prostori i interviki
      izlaz.push({ stranica: cilj.replace(/_/g, ' '), tekst: (m[2] ?? cilj).trim(), odeljak });
    }
  }
  return izlaz;
}

/** Sve četvorocifrene godine 1500–1999 u tekstu (za pomoć pri utvrđivanju godine objave). */
export function godineUTekstu(s) {
  return [...new Set([...(s ?? '').matchAll(/(?<!\d)(1[5-9]\d\d)(?!\d)/g)].map((m) => Number(m[1])))];
}

export function kategorije(wt) {
  return [...wt.matchAll(/\[\[(?:Категорија|Category|Kategorija):([^\]|]*)/gi)].map((m) => m[1].trim());
}

import type { Drhtaj, Motiv } from '../components/Crtez.astro';

/** Motiv crteža po glavnoj temi pesme (kad reči pesme ne daju jasan motiv). */
const PO_TEMI: Record<string, Motiv> = {
  ljubav: 'ruza',
  'otadzbina-i-istorija': 'manastir',
  'rat-i-stradanje': 'mac',
  'priroda-i-godisnja-doba': 'pejzaz',
  'noc-san-i-secanje': 'mesec',
  'smrt-i-prolaznost': 'sat',
  'bog-i-vera': 'sveca',
  'smisao-zivota-i-sudbina': 'kompas',
  'drustvo-i-vlast': 'kruna',
  'porodica-i-dom': 'kuca',
  'zavicaj-i-tudjina': 'ladja',
  'umetnost-i-lepota': 'lira',
  'mladost-i-drustvo': 'grana',
};

/**
 * Reči u pesmi koje biraju motiv (počeci reči, ćirilicom; ekavski i ijekavski).
 * Reč mora da počne ovim slovima; sa „=“ ispred mora biti baš ta reč.
 */
const RECI: Record<Motiv, string[]> = {
  mesec: ['месец', 'месеч', 'мјесец', 'мјесеч', 'звезд', 'звијезд', 'ноћ', 'мрак', 'зор'],
  ruza: ['руж', 'ђул', 'цвет', 'цвијет', 'цвећ', 'цвијећ', 'јасмин', 'зумбул', 'љиљан', 'љубич', 'каранфил'],
  mac: ['мач', 'сабљ', 'бој', 'војск', 'јунак', 'јуна', 'крв', 'барјак', 'рат', 'бојишт', 'копљ', 'топов'],
  sveca: ['свећ', 'свијећ', 'пламен', 'кандил', 'ватр', 'огањ', 'плам', 'молитв', 'бог'],
  gusle: ['гусл', 'гуслар', 'певач', 'пјевач', 'слеп', 'слијеп', 'предањ', 'косов'],
  ptica: ['птиц', 'ласт', 'славуј', 'орао', 'орл', 'соко', 'сокол', 'голуб', 'крил', 'ждрал', 'гавран', 'ластав'],
  kuca: ['кућ', 'дом', 'огњишт', 'мајк', 'мајц', 'кров', 'прозор', 'праг', 'колевк', 'отац', 'оца', 'дете', 'дијете', 'деца', 'дјеца'],
  ladja: ['лађ', 'чамац', 'чамц', 'брод', 'весл', 'једр', 'пристан', 'туђин', 'туђ', 'далек', 'путник', 'сеоб', 'изгнан'],
  jablan: ['јаблан', 'топол', 'шум', 'дрв', 'дрвећ', '=бор', '=борови', 'храст', 'липа', 'липе', 'врб'],
  list: ['лист', 'лишћ', 'јесен', 'увел', 'опал', 'сухо', 'суво'],
  more: ['море', 'мору', 'мором', 'морем', 'талас', 'вал', 'пучин', 'обал', 'жал', 'остров', 'јадран'],
  kruna: ['круна', 'круну', 'краљ', 'цар', 'престо', 'пријесто', 'господар', 'кнез', 'власт', 'деспот', 'роб'],
  manastir: ['манастир', 'цркв', 'крст', 'звон', 'светињ', 'гроб', 'олтар', 'икон', 'задужбин'],
  sat: ['време', 'вријеме', 'час', 'сат', 'пролаз', 'смрт', 'умр', 'вечн', 'вјечн', 'живот', 'старост'],
  lira: ['песм', 'пјесм', 'лир', 'муз', 'пева', 'пјева', 'песник', 'пјесник', 'стих', 'лепот', 'љепот'],
  pejzaz: ['пољ', 'брд', 'брег', 'бријег', 'планин', 'ливад', 'сунц', 'небо', 'небес', 'облак', 'поток', 'река', 'ријека', 'долин'],
  grana: ['гран', 'грањ', 'пролећ', 'пролјећ', '=мај', 'бехар', 'пупољ', 'млад', 'вишњ', 'јабук'],
  pero: ['перо', 'мастил', 'писм', 'слов', 'хартиј', 'писа', 'књиж'],
  knjiga: ['књиг', 'страниц', 'наук', 'школ', 'учи'],
  kompas: ['пут', 'путем', 'стаз', 'судбин', '=свет', '=света', '=свету', 'свијет', 'смисао', 'циљ', 'лута'],
};

const LAT: [string, string][] = [
  ['lj', 'љ'], ['nj', 'њ'], ['dž', 'џ'], ['dj', 'ђ'], ['a', 'а'], ['b', 'б'], ['c', 'ц'], ['č', 'ч'], ['ć', 'ћ'],
  ['d', 'д'], ['đ', 'ђ'], ['e', 'е'], ['f', 'ф'], ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'ј'], ['k', 'к'],
  ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['r', 'р'], ['s', 'с'], ['š', 'ш'], ['t', 'т'],
  ['u', 'у'], ['v', 'в'], ['z', 'з'], ['ž', 'ж'], ['y', 'и'], ['w', 'в'], ['x', 'кс'], ['q', 'к'],
];
function uCirilicu(t: string): string {
  let s = t.toLowerCase();
  for (const [l, c] of LAT) s = s.split(l).join(c);
  return s;
}

/** Mali, stalni broj iz teksta: pri istom broju pogodaka bira se uvek isti motiv. */
function hes(t: string): number {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Motiv crteža za pesmu: najviše pogodaka među rečima pesme i naslova,
 * a tema pesme daje prednost svom motivu. Bez teksta bira se po temi.
 */
export function motivPesme(temaId: string | undefined, tekst = '', naslov = ''): Motiv {
  const poTemi = (temaId && PO_TEMI[temaId]) || 'pero';
  const reci = uCirilicu(`${naslov} ${naslov} ${tekst}`).split(/[^\p{L}]+/u).filter(Boolean);
  if (reci.length === 0) return poTemi;
  const bodovi = new Map<Motiv, number>();
  for (const [motiv, pocetci] of Object.entries(RECI) as [Motiv, string[]][]) {
    let n = 0;
    for (const r of reci) if (pocetci.some((p) => (p[0] === '=' ? r === p.slice(1) : r.startsWith(p)))) n++;
    bodovi.set(motiv, n);
  }
  bodovi.set(poTemi, (bodovi.get(poTemi) ?? 0) + 2);
  const najvise = Math.max(...bodovi.values());
  const najbolji = [...bodovi].filter(([, n]) => n === najvise).map(([m]) => m);
  return najbolji.length === 1 ? najbolji[0] : najbolji[hes(naslov) % najbolji.length];
}

/** Boja, jačina i drhtaj linija po raspoloženju pesme. */
const PO_RASPOLOZENJU: Record<string, { boja: string; jacina: number; drhtaj: Drhtaj }> = {
  vedro: { boja: 'var(--akvarel-oker)', jacina: 0.58, drhtaj: 'mirno' },
  setno: { boja: 'var(--akvarel-plava)', jacina: 0.38, drhtaj: 'obicno' },
  tuzno: { boja: 'var(--akvarel-plava)', jacina: 0.3, drhtaj: 'drhtavo' },
  svecano: { boja: 'var(--akvarel-crvena)', jacina: 0.56, drhtaj: 'mirno' },
  buntovno: { boja: 'var(--akvarel-crvena)', jacina: 0.64, drhtaj: 'drhtavo' },
  misticno: { boja: 'var(--epoha-avangarda)', jacina: 0.46, drhtaj: 'obicno' },
  pesimisticno: { boja: 'var(--priguseno)', jacina: 0.3, drhtaj: 'drhtavo' },
  ironicno: { boja: 'var(--akvarel-oker)', jacina: 0.46, drhtaj: 'obicno' },
  nezno: { boja: 'color-mix(in srgb, var(--akvarel-crvena) 55%, #f2cfc6)', jacina: 0.44, drhtaj: 'mirno' },
};

export function izgledPoRaspolozenju(raspolozenjeId: string | undefined) {
  return (raspolozenjeId && PO_RASPOLOZENJU[raspolozenjeId]) || { boja: 'var(--akvarel-oker)', jacina: 0.45, drhtaj: 'obicno' as Drhtaj };
}

/** Ukrasna linija oko pesme, po njenoj glavnoj vrsti. */
export type Ukras = 'loza' | 'pleter' | 'talas' | 'krst' | 'romb' | 'cikcak' | 'zvezdice';
const UKRAS_PO_VRSTI: Record<string, Ukras> = {
  ljubavna: 'loza',
  romansa: 'loza',
  porodicna: 'loza',
  rodoljubiva: 'pleter',
  ep: 'pleter',
  spev: 'pleter',
  poema: 'pleter',
  pejzazna: 'talas',
  balada: 'talas',
  religiozna: 'krst',
  misaona: 'romb',
  'dramski-spev': 'romb',
  'drama-u-stihu': 'romb',
  satiricna: 'cikcak',
  socijalna: 'cikcak',
  basna: 'cikcak',
  'pesma-za-decu': 'zvezdice',
};
export function ukrasPoVrsti(vrstaId: string | undefined): Ukras {
  return (vrstaId && UKRAS_PO_VRSTI[vrstaId]) || 'romb';
}

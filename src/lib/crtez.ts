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
  'dom-i-zavicaj': 'kuca',
  'umetnost-i-lepota': 'lira',
  'mladost-i-veselje': 'grana',
};

/**
 * Reči u pesmi koje biraju motiv (počeci reči, ćirilicom; ekavski i ijekavski).
 * Reč mora da počne ovim slovima; sa „=“ ispred mora biti baš ta reč.
 */
const RECI: Partial<Record<Motiv, string[]>> = {
  mesec: ['месец', 'месеч', 'мјесец', 'мјесеч', 'звезд', 'звијезд', 'ноћ', 'мрак', 'зор'],
  ruza: ['руж', 'ђул', 'цвет', 'цвијет', 'цвећ', 'цвијећ', 'јасмин', 'зумбул', 'љиљан', 'љубич', 'каранфил'],
  mac: ['мач', 'сабљ', 'бој', 'војск', 'јунак', 'јуна', 'крв', 'барјак', '=рат', '=рата', '=рату', '=ратом', 'ратн', 'ратов', 'бојишт', 'копљ', 'топов'],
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
  grana: ['гран', 'грањ', 'пролећ', 'пролјећ', '=мај', 'бехар', 'пупољ', 'млад', '=вишња', '=вишње', '=вишњу', 'вишњев', 'јабук'],
  pero: ['перо', 'мастил', 'писм', 'слов', 'хартиј', 'писа', 'књиж'],
  knjiga: ['књиг', 'страниц', 'наук', 'школ', 'учи'],
  kompas: ['пут', 'путем', 'стаз', 'судбин', '=свет', '=света', '=свету', 'свијет', 'смисао', 'циљ', 'лута'],
};

/**
 * Ručno izabran motiv za pesmu („pesnik/pesma“): ima prednost nad rečima i temom.
 * Ovde je i ono što reči ne mogu da pogode (npr. „grob“ u ljubavnoj pesmi, „bog“ u izreci).
 */
const RUCNO: Record<string, Motiv> = {
  'aleksa-santic/mi-znamo-sudbu': 'planina',
  'aleksa-santic/o-klasje-moje': 'klasje',
  'aleksa-santic/ostajte-ovdje': 'ladja',
  'aleksa-santic/vece-na-skolju': 'more',
  'avdo-karabegovic-halidbegov/oh-ta-ljubim-te': 'kuca',
  'branislav-nusic/cemane': 'gusle',
  'branko-radicevic/kad-mlidijah-umreti': 'list',
  'branko-radicevic/molitva': 'sveca',
  'branko-radicevic/zelja': 'ptica',
  'danica-markovic/na-bunaru': 'bunar',
  'djordje-rajkovic/kamen-i-crv': 'klasje',
  'djura-jaksic/na-liparu': 'ptica',
  'djura-jaksic/otadzbina': 'planina',
  'djura-jaksic/ponoc': 'mesec',
  'dositej-obradovic/vostani-serbije': 'mac',
  'dragutin-ilic/hram': 'manastir',
  'dusan-vasiljev/septembar': 'list',
  'ignjat-djurdjevic/pjesan-xxii': 'krin',
  'ivan-bunic-vucic/usred-poludna': 'bunar',
  'ivan-gundulic/himna-slobodi': 'ladja',
  'ivan-gundulic/pjesan-sesta': 'sveca',
  'jelena-dimitrijevic/na-moravi': 'reka',
  'jelena-dimitrijevic/pozna-jesen': 'list',
  'jovan-dragasevic/caric': 'ptica',
  'jovan-ducic/jablanovi': 'jablan',
  'jovan-ilic/jedinom': 'sveca',
  'jovan-ilic/zima': 'kuca',
  'jovan-jovanovic-zmaj/evo-njena-maramica': 'kuca',
  'jovan-jovanovic-zmaj/tijo-noci': 'prozor',
  'jovan-subotic/zetelacka': 'klasje',
  'kosta-abrasevic/radnik-na-radu': 'cekic',
  'laza-kostic/santa-maria-della-salute': 'salute',
  'laza-kostic/sinoc': 'mesec',
  'luka-milovanov-georgijevic/na-knjizicu-za-novoljetni-dar': 'knjiga',
  'matija-ban/prvo-vidjenje': 'ruza',
  'milan-kujundzic-aberdar/bog-milosti': 'ruza',
  'milan-rakic/iskrena-pesma': 'ruza',
  'milan-rakic/jefimija': 'manastir',
  'milan-rakic/ocajna-pesma': 'ruza',
  'milan-rakic/simonida': 'manastir',
  'milica-stojadinovic-srpkinja/karadjordju': 'mac',
  'milorad-mitrovic/kraj-mora': 'more',
  'milorad-mitrovic/oblak': 'oblak',
  'milutin-bojic/plava-grobnica': 'ladja',
  'momcilo-nastasijevic/vecernja': 'mesec',
  'nikanor-grujic/siva-maglo': 'oblak',
  'nikola-i-petrovic-njegos/onamo-namo': 'planina',
  'nikola-i-petrovic-njegos/pijmo-vino': 'pehar',
  'osman-djikic/ja-sam-mlado-hercegovce': 'mac',
  'petar-ii-petrovic-njegos/nevo-rjeko': 'reka',
  'petar-ii-petrovic-njegos/noc-skuplja-vijeka': 'mesec',
  'rade-drainac/dah-zemlje': 'ladja',
  'sima-milutinovic-sarajlija/nepoznatoj': 'ruza',
  'stanislav-vinaver/reka': 'reka',
  'stevan-vladislav-kacanski/haj': 'mac',
  'stevan-vladislav-kacanski/moje-srce': 'pehar',
  'stevan-vladislav-kacanski/oj-oblaci-mutna-oka': 'oblak',
  'svetislav-stefanovic/kroz-vardarsku-klisuru': 'reka',
  'svetislav-stefanovic/trijumf-venere': 'ruza',
  'vasilije-zivkovic/cvet': 'krin',
  'vasilije-zivkovic/u-noci': 'prozor',
  'vladislav-petkovic-dis/mozda-spava': 'prozor',
  'vojislav-ilic/sivo-sumorno-nebo': 'oblak',
  'vojislav-ilic/u-poznu-jesen': 'list',
};

/**
 * Pesnici muslimani i katolici: uz njihove pesme se crkva nikad ne bira sama.
 * Može samo ručno (RUCNO), ako pesma zaista govori o pravoslavlju.
 */
export const BEZ_CRKVE = new Set([
  'avdo-karabegovic-halidbegov',
  'avdo-karabegovic-hasanbegov',
  'osman-djikic',
  'ivan-gundulic',
  'ivan-bunic-vucic',
  'ignjat-djurdjevic',
  'junije-palmotic',
  'matija-ban',
  'medo-pucic',
  'omer-beg-sulejmanpasic',
  'dzono-rastic',
  'vlaho-skvadrovic',
  'sibe-milicic',
  'milo-jovovic',
  'alfred-rozencvajg',
]);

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
 * `kljuc` je „pesnik/pesma“: ručni izbor ima prednost, a kod BEZ_CRKVE nema crkve.
 */
export function motivPesme(temaId: string | undefined, tekst = '', naslov = '', kljuc = ''): Motiv {
  if (RUCNO[kljuc]) return RUCNO[kljuc];
  const bezCrkve = BEZ_CRKVE.has(kljuc.split('/')[0]);
  let poTemi: Motiv = (temaId && PO_TEMI[temaId]) || 'pero';
  if (bezCrkve && poTemi === 'manastir') poTemi = 'planina';
  const reci = uCirilicu(`${naslov} ${naslov} ${tekst}`).split(/[^\p{L}]+/u).filter(Boolean);
  if (reci.length === 0) return poTemi;
  const bodovi = new Map<Motiv, number>();
  for (const [motiv, pocetci] of Object.entries(RECI) as [Motiv, string[]][]) {
    if (bezCrkve && motiv === 'manastir') continue;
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
  ironicno: { boja: 'var(--akvarel-oker)', jacina: 0.46, drhtaj: 'obicno' },
  nezno: { boja: 'color-mix(in srgb, var(--akvarel-crvena) 55%, #f2cfc6)', jacina: 0.44, drhtaj: 'mirno' },
};

/**
 * Mračne pesme među „tužnim i mračnim“ (ranije zasebno raspoloženje „pesimistično“):
 * crtež im ostaje prigušen umesto plav.
 */
const MRACNE = new Set([
  'djura-jaksic/ponoc',
  'dragutin-ilic/dockan',
  'gavril-stefanovic-venclovic/crni-bivo-u-srcu',
  'gavril-stefanovic-venclovic/hvatanje-senke',
  'ivan-bunic-vucic/pjesnik-pjesnima',
  'jovan-pacic/pri-koncu-leta-1825',
  'jovan-sterija-popovic/groblje',
  'milan-rakic/ocajna-pesma',
  'sima-milutinovic-sarajlija/razvrat',
  'stevan-m-lukovic/jesenje-jutro',
  'stevan-m-lukovic/za-nestalim-snom',
  'velimir-rajic/zavet',
  'vladislav-petkovic-dis/nirvana',
  'vladislav-petkovic-dis/tamnica',
  'vladislav-petkovic-dis/utopljene-duse',
]);

/** `kljuc` je „pesnik/pesma“. */
export function izgledPoRaspolozenju(raspolozenjeId: string | undefined, kljuc = '') {
  if (raspolozenjeId === 'tuzno' && MRACNE.has(kljuc)) return { ...PO_RASPOLOZENJU.tuzno, boja: 'var(--priguseno)' };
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

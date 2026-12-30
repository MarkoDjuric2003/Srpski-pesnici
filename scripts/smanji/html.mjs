/**
 * Smanjivanje HTML-a, CSS-a i JS-a bez ikakve promene u prikazu:
 * - oznake `data-astro-cid-…` se skraćuju, a skidaju se sa elemenata na koje nijedno pravilo ne može da se odnosi;
 * - brišu se komentari, višestruki razmaci (osim tamo gde se čuvaju) i nepotrebni navodnici;
 * - razmaci između oblika u crtežima (<svg>) se brišu.
 */
import { transform } from 'esbuild';

const CID = /data-astro-cid-([a-z0-9]+)/g;
const CELINE =
  /<!--[\s\S]*?-->|<(script|style|textarea|pre)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1>|<\/?[a-zA-Z!](?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g;
const ATRIBUT = /\s+([^\s=>/]+)(?:=("[^"]*"|'[^']*'|[^\s>]+))?/g;

/** Kratka imena zavise samo od oznake komponente, pa su ista u svakoj izgradnji. */
export function kratkaImena(tekstovi) {
  const sve = new Set();
  for (const t of tekstovi) for (const m of t.matchAll(CID)) sve.add(m[1]);
  for (let n = 2; ; n++) {
    const imena = new Map([...sve].map((c) => [c, `_${c.slice(0, n)}`]));
    if (new Set(imena.values()).size === sve.size) return imena;
  }
}
export const skrati = (t, imena) => t.replace(CID, (_, c) => imena.get(c));

/** Za svaku oznaku: delovi selektora (`p.klasa`) u kojima se pojavljuje. */
export function pravila(css) {
  const po = new Map();
  for (const m of css.matchAll(/([^\s,{}()>+~]*)\[data-astro-cid-([a-z0-9]+)\]([^\s,{}()>+~]*)/g)) {
    const deo = (m[1] + m[3]).replace(/\[[^\]]*\]/g, '');
    const tag = /^[a-z][a-z0-9]*/i.exec(deo)?.[0].toLowerCase() ?? null;
    const klase = [...deo.replace(/::?[\w-]+/g, '').matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
    if (!po.has(m[2])) po.set(m[2], new Map());
    po.get(m[2]).set(`${tag}.${klase.join('.')}`, { tag, klase });
  }
  return po;
}

export function napraviSmanjivac({ imena, po, skripte }) {
  // Klase koje se pominju u skriptama mogu da se dodaju kasnije, pa se za njih oznaka uvek čuva.
  const uSkriptama = new Map();
  const dinamicna = (k) => {
    if (!uSkriptama.has(k)) uSkriptama.set(k, new RegExp(`(?<![\\w-])${k}(?![\\w-])`).test(skripte));
    return uSkriptama.get(k);
  };
  const treba = (cid, tag, klase) => {
    for (const p of po.get(cid)?.values() ?? []) {
      if ((!p.tag || p.tag === tag) && p.klase.every((k) => klase.includes(k) || dinamicna(k))) return true;
    }
    return false;
  };
  const kesSkripti = new Map();
  const skripta = async (s) => {
    const m = /^(<script\b[^>]*>)([\s\S]*)(<\/script>)$/.exec(s);
    const vrsta = /\btype=/.test(m[1]);
    if (vrsta || !m[2].trim()) return m[1] + m[2] + m[3];
    if (!kesSkripti.has(m[2])) kesSkripti.set(m[2], (await transform(m[2], { minify: true, charset: 'utf8' })).code.trim());
    return m[1] + kesSkripti.get(m[2]) + m[3];
  };

  const oznaka = (t) => {
    if (t[1] === '/' || t[1] === '!') return t;
    const tag = /^<([^\s>/]+)/.exec(t)[1];
    const klase = (/\sclass="([^"]*)"/.exec(t)?.[1] ?? '').split(/\s+/);
    const samo = /\/>$/.test(t);
    let iz = `<${tag}`;
    const ostatak = t.slice(tag.length + 1, samo ? -2 : -1);
    let nenavedena = false;
    for (const [, ime, v] of ostatak.matchAll(ATRIBUT)) {
      const cid = /^data-astro-cid-([a-z0-9]+)$/.exec(ime)?.[1];
      if (cid) {
        if (treba(cid, tag.toLowerCase(), klase)) (iz += ` ${imena.get(cid)}`), (nenavedena = false);
        continue;
      }
      // Potrebno samo Internet Explorer-u.
      if (ime === 'focusable') continue;
      const cista = v?.replace(/^(["'])([\s\S]*)\1$/, '$2');
      const bez = cista && !/[\s"'`=<>]/.test(cista);
      iz += ` ${ime}${v === undefined ? '' : bez ? `=${cista}` : `=${v}`}`;
      nenavedena = Boolean(bez);
    }
    return iz + (samo ? (nenavedena ? ' />' : '/>') : '>');
  };

  return async function smanji(html) {
    let iz = '';
    let svg = 0;
    let cuvaj = 0;
    let prazan = null;
    for (const [c, posebna] of html.matchAll(CELINE)) {
      if (c.startsWith('<!--')) continue;
      if (posebna || c[0] !== '<') prazan = null;
      if (posebna) {
        iz += posebna === 'script' ? await skripta(c) : c;
      } else if (c[0] === '<') {
        if (/^<svg\b/.test(c)) svg++;
        else if (c === '</svg>') svg--;
        if (/^<span\b[^>]*\bclass="stih"/.test(c)) cuvaj = 1;
        else if (cuvaj && c === '</span>') cuvaj = 0;
        iz += oznaka(c);
        // U crtežima je <path …/> isto što i <path …></path>.
        if (svg && c[1] !== '/' && iz.endsWith('>') && !iz.endsWith('/>')) prazan = c;
        else {
          const m = svg && c[1] === '/' && prazan ? /^<([^\s>]+)/.exec(prazan)[1] : null;
          if (m && c === `</${m}>`) iz = `${iz.slice(0, -`</${m}>`.length - 1)}${/=[^\s"']+$/.test(iz.slice(0, -`</${m}>`.length - 1)) ? ' ' : ''}/>`;
          prazan = null;
        }
      } else if (cuvaj) iz += c;
      else if (svg && !c.trim()) continue;
      else {
        const t = c.replace(/[ \t\r\n]+/g, ' ');
        iz += t[0] === ' ' && iz.endsWith(' ') && !iz.endsWith('> ') ? t.slice(1) : t;
      }
    }
    return iz.replace(/> +(?=<\/?(?:html|head|body|meta|link|title)\b)/g, '>').trim();
  };
}

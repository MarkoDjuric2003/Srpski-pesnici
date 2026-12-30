/**
 * Rad bez interneta. Ceo sajt se preuzima u paketima (gzip): svaki paket ima više strana,
 * a strana se raspakuje tek kad se otvori. Tako na telefonu zauzima više puta manje mesta.
 * `SPISAK` upisuje scripts/smanji.mjs pri izgradnji.
 */
import { gunzipSync, strFromU8 } from 'fflate';

/* global SPISAK */
const { baza, paketi, fajlovi } = SPISAK;
const KES = 'sajt';
const VRSTE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const adresa = (h) => `${baza}/p/${h}.bin`;
/** Fajlovi koji se ne pakuju (fontovi, ikonice): u kešu su pod adresom sa otiskom. */
const poFajlu = new Map(fajlovi.map(([ime, otisak]) => [ime, `${baza}/${ime}?v=${otisak}`]));
const svi = [...paketi.map((p) => adresa(p.h)), ...paketi.flatMap((p) => (p.s ? [adresa(p.s)] : [])), ...poFajlu.values()];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    (async () => {
      const kes = await caches.open(KES);
      const ima = new Set((await kes.keys()).map((r) => r.url));
      const treba = svi.filter((a) => !ima.has(new URL(a, location.href).href));
      // Što je već preuzeto ostaje sačuvano, pa se prekinuto preuzimanje nastavlja.
      const radnik = async () => {
        for (let a; (a = treba.shift()); ) {
          const o = await fetch(a, { cache: 'no-cache' });
          if (!o.ok) throw new Error(`${a}: ${o.status}`);
          await kes.put(a, o);
        }
      };
      await Promise.all(Array.from({ length: 6 }, radnik));
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== KES) await caches.delete(k);
      const kes = await caches.open(KES);
      const vazi = new Set(svi.map((a) => new URL(a, location.href).href));
      for (const r of await kes.keys()) if (!vazi.has(r.url)) await kes.delete(r);
      await self.clients.claim();
    })(),
  );
});

async function raspakuj(h) {
  const o = await (await caches.open(KES)).match(adresa(h));
  if (!o) throw new Error('нема пакета');
  const b = new Uint8Array(await o.arrayBuffer());
  return strFromU8(b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b);
}

/** Poslednji otvoreni paketi ostaju u memoriji. */
const otvoreni = new Map();
function otvori(p) {
  let o = otvoreni.get(p.h);
  if (!o) {
    o = Promise.all([raspakuj(p.h), p.s ? raspakuj(p.s) : '']).then(([t, s]) => {
      const [imena, ...tela] = t.split('\0');
      return { tela: new Map(imena.split('\n').map((ime, i) => [ime, tela[i]])), stihovi: s ? JSON.parse(`{${s}}`) : null };
    });
    o.catch(() => otvoreni.delete(p.h));
    otvoreni.set(p.h, o);
    if (otvoreni.size > 3) otvoreni.delete(otvoreni.keys().next().value);
  }
  return o;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&#34;').replace(/'/g, '&#39;');

function paketZa(ime) {
  const put = ime.endsWith('/index.html') ? ime.slice(0, -11) : null;
  return paketi.find((p) => (p.n ? p.n.includes(ime) : put !== null && p.od <= put && put <= p.do));
}

async function telo(ime) {
  if (ime === 'podaci/stihovi.json' && !paketZa(ime)) {
    const delovi = await Promise.all(paketi.filter((p) => p.s).map((p) => raspakuj(p.s)));
    return `{${delovi.join(',')}}`;
  }
  const p = paketZa(ime);
  if (!p) return null;
  const { tela, stihovi } = await otvori(p);
  const t = tela.get(ime);
  if (t === undefined) return null;
  // Stihovi su u paketu samo jednom (za pretragu i za stranu pesme); ovde se vraćaju na svoje mesto.
  const redovi = stihovi?.[ime.slice(6, -11)];
  let i = 0;
  return redovi && t.includes('\x01') ? t.replace(/\x01/g, () => esc(redovi[i++])) : t;
}

async function sacuvano(ime) {
  if (poFajlu.has(ime)) return (await caches.open(KES)).match(poFajlu.get(ime));
  const t = await telo(ime);
  return t === null ? null : new Response(t, { headers: { 'Content-Type': `${VRSTE[ime.split('.').pop()] ?? 'text/plain'}; charset=utf-8` } });
}

self.addEventListener('fetch', (e) => {
  const a = new URL(e.request.url);
  if (e.request.method !== 'GET' || a.origin !== location.origin || !a.pathname.startsWith(`${baza}/`)) return;
  let ime = decodeURI(a.pathname.slice(baza.length + 1));
  if (ime.startsWith('p/') || ime === 'sw.js') return;
  if (ime === '' || ime.endsWith('/')) ime += 'index.html';
  e.respondWith(
    (async () => {
      const o = await sacuvano(ime).catch(() => null);
      if (o) return o;
      try {
        return await fetch(e.request);
      } catch (greska) {
        if (e.request.mode !== 'navigate') throw greska;
        if (await sacuvano(`${ime}/index.html`).catch(() => null)) return Response.redirect(`${a.pathname}/${a.search}`);
        return (await sacuvano('van-mreze/index.html')) ?? Response.error();
      }
    })(),
  );
});

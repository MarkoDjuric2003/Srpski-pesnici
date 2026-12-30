/**
 * Mapa (Leaflet, reljef bez granica + naše granice i reke). Tri prikaza: mesta rođenja, mesta smrti, mesta iz pesama.
 * Krug je veći što je više pesnika (pesama); klik otvara spisak; mesta van prikaza su naznačena na ivici.
 * URL: ?prikaz=rodjenje|smrt|pesme&epoha=…&pesnik=…&mesto=…
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { podaci, uKlijent, esc } from './podaci';
import { normalizuj } from '../lib/pismo';
import { izParametara, uParametre, pesnikUEpohama } from '../lib/filteri';
import type { KMesto } from '../lib/tipovi';
import { kartaPesnika } from './pesnik-na-mapi';
import { JEZGRO, oblikMrlje, mrezaStareKarte, podlogaStareKarte, pokaziPrelaskom, prorediOznake, rasporediOznake, uJezgru, ZNAK } from './stara-karta';

type Prikaz = 'rodjenje' | 'smrt' | 'pesme';
const PRIKAZI: Prikaz[] = ['rodjenje', 'smrt', 'pesme'];
// Mesta bliža od ovoliko piksela spajaju se u jednu mrlju.
const SPAJANJE = 22;

const koren = document.querySelector<HTMLElement>('.mapa-strana');
if (koren) pokreni(koren);

interface Stavka {
  /** Pesnik ili pesma. */
  naslov: string;
  href: string;
  epoha: string;
  dodatak?: string;
}
interface MestoNaMapi {
  m: KMesto;
  stavke: Stavka[];
}

/** Epoha koja se najčešće javlja među stavkama mesta. */
function glavnaEpoha(stavke: Stavka[]): string {
  const broj = new Map<string, number>();
  for (const s of stavke) broj.set(s.epoha, (broj.get(s.epoha) ?? 0) + 1);
  return [...broj].sort((a, b) => b[1] - a[1])[0][0];
}

/** Pesma koja pominje dva spojena mesta broji se jednom. */
function bezPonavljanja(stavke: Stavka[]): Stavka[] {
  return [...new Map(stavke.map((s) => [s.href, s])).values()];
}

/** „песма“, „песме“ ili „песама“ uz broj (jednina po potrebi u drugom padežu). */
function oblikPesme(n: number, jednina = 'песма'): string {
  return n % 10 === 1 && n % 100 !== 11 ? jednina : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'песме' : 'песама';
}

function pokreni(koren: HTMLElement) {
  const d = podaci();
  const parametri = new URLSearchParams(location.search);
  const f = izParametara(parametri);
  let prikaz: Prikaz = PRIKAZI.includes(parametri.get('prikaz') as Prikaz) ? (parametri.get('prikaz') as Prikaz) : 'rodjenje';
  let epohe = f.epoha;
  let pesnik = f.pesnik[0] && d.pesnikPo.has(f.pesnik[0]) ? f.pesnik[0] : null;
  let izabrano: string | null = parametri.get('mesto');

  const kontejner = koren.querySelector<HTMLElement>('#mapa')!;
  const spisak = koren.querySelector<HTMLUListElement>('#spisak-mesta')!;
  const spisakNaslov = koren.querySelector<HTMLElement>('#spisak-naslov')!;
  const legenda = koren.querySelector<HTMLElement>('#legenda')!;
  const kartica = koren.querySelector<HTMLElement>('#mesto-kartica')!;
  const vanOkvira = koren.querySelector<HTMLElement>('#van-okvira')!;
  const filterPesnik = koren.querySelector<HTMLElement>('#filter-pesnik')!;

  const mapa = L.map(kontejner, {
    zoomControl: true,
    minZoom: matchMedia('(max-width: 767px)').matches ? 2 : 3,
    maxZoom: 10,
    worldCopyJump: true,
    zoomSnap: 0.25,
    attributionControl: true,
  });
  mapa.attributionControl.setPrefix(false);
  podlogaStareKarte(mapa);
  mapa.fitBounds(JEZGRO);
  mrezaStareKarte(mapa);

  const sloj = L.layerGroup().addTo(mapa);
  let mesta: MestoNaMapi[] = [];
  const markeri = new Map<string, L.Marker>();

  /* ---------- Podaci za prikaz ---------- */

  function izracunaj(): MestoNaMapi[] {
    const grupe = new Map<string, Stavka[]>();
    const dodaj = (mid: string, s: Stavka) => {
      if (!d.mestoPo.has(mid)) return;
      const l = grupe.get(mid) ?? [];
      l.push(s);
      grupe.set(mid, l);
    };
    if (prikaz === 'pesme') {
      for (const s of d.pesme) {
        const p = d.pesnikPo.get(s.p)!;
        if (epohe.length && !epohe.includes(s.e)) continue;
        for (const m of s.m) dodaj(m, { naslov: `„${s.n}“`, href: uKlijent(`/pesme/${s.k}/`), epoha: s.e, dodatak: p.ime });
      }
    } else {
      for (const p of d.pesnici) {
        if (!pesnikUEpohama(p, epohe)) continue;
        const mid = prikaz === 'rodjenje' ? p.mr : p.ms;
        if (mid) dodaj(mid, { naslov: p.ime, href: uKlijent(`/pesnici/${p.id}/`), epoha: p.e, dodatak: prikaz === 'rodjenje' ? p.odT : p.doT });
      }
    }
    return [...grupe.entries()]
      .map(([id, stavke]) => ({ m: d.mestoPo.get(id)!, stavke }))
      .sort((a, b) => b.stavke.length - a.stavke.length || a.m.naziv.localeCompare(b.m.naziv, 'sr'));
  }

  /* ---------- Crtanje ---------- */

  /** Udeo svake epohe među stavkama mesta, od najveće. */
  function udeliEpoha(stavke: Stavka[]): { boja: string; udeo: number }[] {
    const broj = new Map<string, number>();
    for (const s of stavke) broj.set(s.epoha, (broj.get(s.epoha) ?? 0) + 1);
    return [...broj]
      .sort((a, b) => b[1] - a[1])
      .map(([e, n]) => ({ boja: d.epohaPo.get(e)?.boja ?? '#c4a04e', udeo: n / stavke.length }));
  }

  /**
   * Mrlja mesta. Kad je u mestu više epoha, boje se razlivaju jedna u drugu, prema udelu pesnika.
   */
  function mrljaHtml(stavke: Stavka[], r: number, oblik: string, izabran: boolean, natpis: string): string {
    const delovi = udeliEpoha(stavke);
    const glavna = delovi[0].boja;
    const n = stavke.length;
    const broj = n > 1 ? `<b>${natpis}</b>` : '';
    const stil = `--boja-epohe:${glavna};--oblik:${oblik};width:${r}px;height:${Math.round(r * 0.86)}px`;
    if (delovi.length === 1) return `<span class="krug${izabran ? ' izabran' : ''}" style="${stil}">${broj}</span>`;
    // Konusni prelaz sa mekim granicama između boja.
    let ugao = -90;
    const stope: string[] = [];
    for (const x of delovi) {
      const kraj = ugao + x.udeo * 360;
      stope.push(`${x.boja} ${(ugao + 10).toFixed(0)}deg ${(kraj - 10).toFixed(0)}deg`);
      ugao = kraj;
    }
    const v1 = `<span class="kv kv1" style="background:conic-gradient(from 0deg, ${stope.join(',')}, ${delovi[0].boja} 270deg)"></span>`;
    return `<span class="krug vise${izabran ? ' izabran' : ''}" style="${stil}">${v1}${broj}</span>`;
  }

  /**
   * Grupisanje: kad se mapa udalji, mesta bliža od ~22 px (skoro jedno preko drugog) spajaju se u jednu mrlju (veće mesto vodi);
   * pri približavanju se razdvoje. Klik na spojenu mrlju približi mapu na ta mesta.
   */
  function nacrtajMarkere() {
    sloj.clearLayers();
    markeri.clear();
    const z = mapa.getZoom();
    // Mesta iz pesama su gusta i u istom gradu (Калемегдан, Врачар), pa se spajaju na svakom uvećanju.
    const prag = z >= 8 && prikaz !== 'pesme' ? 0 : SPAJANJE;
    const grupe: { vodja: MestoNaMapi; clanovi: MestoNaMapi[]; t: L.Point }[] = [];
    for (const x of mesta) {
      const t = mapa.project([x.m.lat, x.m.lon], z);
      const g = prag ? grupe.find((q) => q.t.distanceTo(t) < prag) : undefined;
      if (g) g.clanovi.push(x);
      else grupe.push({ vodja: x, clanovi: [x], t });
    }
    const max = Math.max(1, ...grupe.map((g) => bezPonavljanja(g.clanovi.flatMap((c) => c.stavke)).length));
    for (const g of [...grupe].reverse()) {
      const stavke = bezPonavljanja(g.clanovi.flatMap((c) => c.stavke));
      const n = stavke.length;
      const r = Math.round(16 + 30 * Math.sqrt(n / max));
      const v = Math.max(r, 28);
      const izabran = g.clanovi.some((c) => c.m.id === izabrano);
      const spojeno = g.clanovi.length > 1;
      const ikona = L.divIcon({
        className: 'mesto-ikona',
        html: mrljaHtml(stavke, r, oblikMrlje(g.vodja.m.id), izabran, String(n)),
        iconSize: [v, v],
        iconAnchor: [v / 2, v / 2],
      });
      const naziv = spojeno ? `${g.vodja.m.naziv} и још ${g.clanovi.length - 1}` : g.vodja.m.naziv;
      const mk = L.marker([g.vodja.m.lat, g.vodja.m.lon], { icon: ikona, keyboard: true, riseOnHover: true });
      // Izabrano mesto se vidi po imenu i kad je spojeno sa većim.
      const izabranClan = g.clanovi.find((c) => c.m.id === izabrano);
      mk.bindTooltip(esc(prikaz === 'pesme' ? (izabranClan ?? g.vodja).m.naziv : naziv), {
        permanent: n >= 2 || izabran || mesta.length <= 12 || (prikaz === 'pesme' && (z >= 7 || mesta.length <= 60)),
        direction: 'right',
        offset: [r / 2, 0],
        className: 'mesto-oznaka',
      });
      mk.on('click', () => {
        // Mesta koja se ni na najvećem uvećanju ne razdvajaju otvaraju zajedničku karticu.
        const susedi = susedna(g.vodja);
        if (spojeno && z < 10 && g.clanovi.some((c) => c !== g.vodja && !susedi.includes(c))) mapa.flyToBounds(L.latLngBounds(g.clanovi.map((c) => [c.m.lat, c.m.lon] as [number, number])).pad(0.6), { maxZoom: 10, duration: 0.8 });
        else izaberi(g.vodja.m.id, false);
      });
      mk.addTo(sloj);
      pokaziPrelaskom(mk);
      // Opis za čitače ekrana (bez title, da ne iskače običan sistemski natpis).
      mk.getElement()?.setAttribute('aria-label', `${naziv}: ${n} ${opisBroja(n)}`);
      for (const c of g.clanovi) markeri.set(c.m.id, mk);
    }
    rasporedi();
  }

  /** Mesta iz pesama: sklanjaju se imena koja se sudaraju; inače se razmiču. */
  function rasporedi() {
    // Izabrano mesto ide prvo, da njegovo ime uvek nađe mesta.
    const redom = [...mesta].sort((a, b) => Number(b.m.id === izabrano) - Number(a.m.id === izabrano));
    const svi = [...new Set(redom.map((x) => markeri.get(x.m.id)!))].filter(Boolean);
    if (prikaz === 'pesme') prorediOznake(mapa, svi);
    else rasporediOznake(mapa, svi, false);
  }

  /** Mesta tako blizu da se ni na najvećem uvećanju ne razdvajaju (npr. Београд, Калемегдан, Скадарлија). */
  function susedna(x: MestoNaMapi): MestoNaMapi[] {
    if (prikaz !== 'pesme') return [];
    const t = mapa.project([x.m.lat, x.m.lon], 10);
    return mesta.filter((y) => y !== x && mapa.project([y.m.lat, y.m.lon], 10).distanceTo(t) < SPAJANJE);
  }
  mapa.on('zoomend', () => {
    if (!pesnik) nacrtajMarkere();
  });

  /* ---------- Jedan pesnik: rođenje, smrt i mesta iz pesama ---------- */

  const telefon = matchMedia('(max-width: 767px)');
  /** Deo karte koji kartica pesnika ne pokriva. */
  function slobodno() {
    const vel = mapa.getSize();
    if (kartica.hidden) return { x0: 0, y0: 0, x1: vel.x, y1: vel.y };
    return telefon.matches ? { x0: 0, y0: 0, x1: vel.x, y1: kartica.offsetTop - 9 } : { x0: 0, y0: 0, x1: kartica.offsetLeft - 9, y1: vel.y };
  }
  const karta = kartaPesnika(mapa, {
    slobodno,
    naKlik: (id) => {
      otvoriKarticu(true);
      oznaciVanOkvira();
      karta.istakni(id);
      oznaciUKartici(id);
    },
  });
  /** Na telefonu je kartica pesnika skupljena (ime i godine), da karta ostane vidljiva. */
  function otvoriKarticu(da: boolean) {
    kartica.classList.toggle('skupljena', !da);
    kartica.querySelector('[data-mesta]')?.setAttribute('aria-expanded', String(da));
  }
  function oznaciUKartici(id: string) {
    kartica.querySelectorAll<HTMLElement>('.pk-lista > li').forEach((li) => {
      const isti = li.dataset.id === id;
      li.classList.toggle('istaknuto', isti);
      if (isti) kartica.scrollTo({ top: li.offsetTop - 70, behavior: 'smooth' });
    });
  }

  function crtajPesnika(prilagodi: boolean) {
    const p = d.pesnikPo.get(pesnik!)!;
    const boja = d.epohaPo.get(p.e)?.boja ?? '#c4a04e';
    sloj.clearLayers();
    markeri.clear();
    type Tacka = { m: KMesto; vrste: Set<'rodjenje' | 'smrt' | 'pesma'>; pesme: { n: string; href: string; g: number | null }[]; red: number };
    const tacke = new Map<string, Tacka>();
    const dodaj = (mid: string | null, vrsta: 'rodjenje' | 'smrt' | 'pesma', red: number, pesma?: { n: string; href: string; g: number | null }) => {
      if (!mid || !d.mestoPo.has(mid)) return;
      const t = tacke.get(mid) ?? { m: d.mestoPo.get(mid)!, vrste: new Set(), pesme: [], red };
      t.vrste.add(vrsta);
      t.red = Math.min(t.red, red);
      if (pesma) t.pesme.push(pesma);
      tacke.set(mid, t);
    };
    dodaj(p.mr, 'rodjenje', 0);
    const pesme = d.pesme.filter((s) => s.p === p.id).sort((a, b) => (a.g ?? 9999) - (b.g ?? 9999));
    pesme.forEach((s, i) => s.m.forEach((m) => dodaj(m, 'pesma', 1 + i, { n: s.n, href: uKlijent(`/pesme/${s.k}/`), g: s.g })));
    dodaj(p.ms, 'smrt', 1000);
    const lista = [...tacke.values()].sort((a, b) => a.red - b.red);
    mesta = lista.map((t) => ({ m: t.m, stavke: [] }));

    const zivot = (t: Tacka) =>
      [t.vrste.has('rodjenje') ? `рођ${p.z ? 'ена' : 'ен'} ${p.odT}` : '', t.vrste.has('smrt') ? `умр${p.z ? 'ла' : 'о'} ${p.doT}` : ''].filter(Boolean).join(', ');
    const uPesmama = (t: Tacka) => (t.pesme.length ? `у ${t.pesme.length === 1 ? '' : t.pesme.length + ' '}${oblikPesme(t.pesme.length, 'песми')}` : '');
    const opis = (t: Tacka) => [zivot(t), uPesmama(t)].filter(Boolean).join(', ');
    // Kartica sa hronikom pesnika
    kartica.innerHTML = `
      <button type="button" class="mk-zatvori" data-ukloni-pesnika aria-label="Затвори">×</button>
      <h2>${esc(p.ime)}</h2>
      <p class="mk-pod">${esc(p.odT)}–${esc(p.doT)} · ${esc((d.epohaPo.get(p.e)?.naziv ?? '').toLowerCase())}</p>
      <button type="button" class="pk-mesta" data-mesta aria-expanded="false">Места <span>(${lista.length})</span></button>
      <ol class="pk-lista">${lista
        .map(
          (t) =>
            `<li data-id="${t.m.id}"><span class="pt-znaci">${[...t.vrste].map((v) => `<span class="pz pz-${v}">${ZNAK[v]}</span>`).join('')}</span><span><strong>${esc(t.m.naziv)}</strong> — ${esc(opis(t))}${
              t.pesme.length ? `<br>${t.pesme.map((s) => `<a href="${s.href}">„${esc(s.n)}“</a>`).join(', ')}` : ''
            }</span></li>`,
        )
        .join('')}</ol>
      <p class="mk-veza"><a href="${uKlijent(`/pesnici/${p.id}/`)}">Страница песника →</a></p>`;
    kartica.hidden = false;
    spisakNaslov.textContent = p.ime;
    legenda.textContent = 'Рођење, смрт и места која песник помиње у песмама.';
    spisak.innerHTML = lista.map((t) => `<li><button type="button" data-tacka="${t.m.id}"><span>${esc(t.m.naziv)}</span><span class="broj">${esc(opis(t))}</span></button></li>`).join('');
    if (prilagodi) otvoriKarticu(false);
    karta.postavi(
      lista.map((t) => ({ id: t.m.id, naziv: t.m.naziv, lat: t.m.lat, lon: t.m.lon, vrste: [...t.vrste], zivot: zivot(t), uPesmama: uPesmama(t), pesama: t.pesme.length })),
      boja,
      prilagodi,
    );
    oznaciVanOkvira();
    upisiUrl();
  }

  function crtaj(prilagodi: boolean) {
    koren.classList.toggle('rezim-pesnik', !!pesnik);
    if (pesnik) {
      crtajPesnika(prilagodi);
      return;
    }
    karta.ocisti();
    kartica.classList.remove('skupljena');
    mesta = izracunaj();
    nacrtajMarkere();
    prikaziSpisak();
    if (izabrano && !mesta.some((x) => x.m.id === izabrano)) izabrano = null;
    prikaziKarticu();
    if (prilagodi) prilagodiPogled();
    oznaciVanOkvira();
    upisiUrl();
  }

  function prilagodiPogled() {
    const sel = izabrano ? mesta.find((x) => x.m.id === izabrano) : null;
    if (sel) {
      mapa.setView([sel.m.lat, sel.m.lon], Math.max(mapa.getZoom(), 7));
      return;
    }
    if (!mesta.length) return;
    // Uvek ceo „jezgro“ okvir; ako su sva mesta van njega (npr. jedan pesnik), okvir oko njih.
    const sva = L.latLngBounds(mesta.map((x) => [x.m.lat, x.m.lon] as [number, number]));
    const blizu = mesta.filter((x) => JEZGRO.contains([x.m.lat, x.m.lon]));
    if (blizu.length === 0) mapa.fitBounds(sva.pad(0.4), { maxZoom: 7 });
    else mapa.fitBounds(JEZGRO);
  }

  function opisBroja(n: number): string {
    if (prikaz === 'pesme') return oblikPesme(n);
    return n % 10 === 1 && n % 100 !== 11 ? 'песник' : 'песника';
  }

  function prikaziSpisak() {
    spisakNaslov.textContent = { rodjenje: 'Места рођења', smrt: 'Места смрти', pesme: 'Места из песама' }[prikaz];
    legenda.textContent =
      prikaz === 'pesme'
        ? 'Величина мрље је број песама које помињу место. Клик на место отвара списак песама.'
        : 'Величина мрље је број песника. Клик на место отвара списак песника.';
    spisak.innerHTML = mesta.length
      ? mesta
          .map(
            (x) =>
              `<li><button type="button" data-mesto="${x.m.id}"${x.m.id === izabrano ? ' aria-current="true"' : ''}><span>${esc(x.m.naziv)}</span><span class="broj">${x.stavke.length}</span></button></li>`,
          )
          .join('')
      : '<li>Нема места за изабране филтере.</li>';
  }

  function prikaziKarticu() {
    const x = izabrano ? mesta.find((y) => y.m.id === izabrano) : null;
    if (!x) {
      kartica.hidden = true;
      return;
    }
    const n = x.stavke.length;
    const pod = {
      rodjenje: `${n} ${opisBroja(n)} рођен${n === 1 ? '' : 'о'} у овом месту`,
      smrt: `${n} ${opisBroja(n)} умр${n === 1 ? 'о' : 'ло'} у овом месту`,
      pesme: `${n} ${opisBroja(n)} ${oblikPesme(n, '') === 'песме' ? 'помињу' : 'помиње'} ово место`,
    }[prikaz];
    const susedi = susedna(x);
    const spisakStavki = (y: MestoNaMapi) => `<ul>${y.stavke
      .map((s) => {
        const e = d.epohaPo.get(s.epoha)!;
        return `<li style="--boja-epohe:${e.boja}"><a href="${s.href}"><span class="tacka" aria-hidden="true"></span><span>${esc(s.naslov)}${
          prikaz === 'pesme' && s.dodatak ? ` <span class="mk-epoha">— ${esc(s.dodatak)}</span>` : ''
        }</span></a><span class="mk-epoha">${esc(e.naziv.toLowerCase())}</span></li>`;
      })
      .join('')}</ul>`;
    kartica.innerHTML = `
      <button type="button" class="mk-zatvori" aria-label="Затвори">×</button>
      <h2>${esc(x.m.naziv)}</h2>
      <p class="mk-pod">${esc(x.m.odrednica ? x.m.odrednica + ' · ' : '')}${esc(pod)}</p>
      ${spisakStavki(x)}
      ${susedi.map((y) => `<h3 class="mk-sused">${esc(y.m.naziv)}</h3>${spisakStavki(y)}`).join('')}
      ${x.m.priblizno ? '<p class="mk-napomena">Тачка на мапи је приближна (област или река).</p>' : ''}`;
    kartica.hidden = false;
  }

  function izaberi(id: string | null, centriraj: boolean) {
    const staro = izabrano;
    izabrano = id;
    for (const k of [staro, id]) {
      const mk = k ? markeri.get(k) : null;
      mk?.getElement()?.querySelector('.krug')?.classList.toggle('izabran', k === izabrano);
    }
    if (id && markeri.has(id)) {
      const mk = markeri.get(id)!;
      if (!mk.isTooltipOpen()) mk.openTooltip();
      if (centriraj) mapa.setView(mk.getLatLng(), Math.max(mapa.getZoom(), 6));
    }
    if (prikaz === 'pesme') rasporedi();
    prikaziSpisak();
    prikaziKarticu();
    upisiUrl();
  }

  /* ---------- Mesta van prikaza ---------- */

  function oznaciVanOkvira() {
    // Mesta iz pesama su brojna: na ivici stoji samo nekoliko dalekih (Рим, Москва, Цариград) sa najviše pesama.
    const gusto = !!pesnik || prikaz === 'pesme';
    const granice = mapa.getBounds();
    // Otvorena kartica na telefonu ostavlja samo usku traku karte, bez mesta za oznake na ivici.
    if (pesnik && telefon.matches && !kartica.hidden && !kartica.classList.contains('skupljena')) {
      vanOkvira.innerHTML = '';
      return;
    }
    // Kod jednog pesnika kartica pokriva deo karte, pa ivica ide uz nju.
    const s0 = pesnik ? slobodno() : null;
    const vel = s0 ? { x: s0.x1, y: s0.y1 } : mapa.getSize();
    const vanVida = new Set(pesnik ? karta.vanVida().map((t) => t.id) : []);
    const cx = vel.x / 2;
    const cy = vel.y / 2;
    const IVICA = 26;
    const postavljeno: { x: number; y: number }[] = [];
    const delovi: string[] = [];
    const najvise = vel.x < 600 ? 3 : 7;
    let bezOznake = 0;
    const mrlje = gusto ? mesta.filter((x) => granice.contains([x.m.lat, x.m.lon])).map((x) => mapa.latLngToContainerPoint([x.m.lat, x.m.lon])) : [];
    // Dugmad za uvećanje (gore levo), kompas (dole levo) i natpis karte (dole desno) su već na ivici.
    const zauzetUgao = (x: number, y: number) => gusto && ((x < 130 && (y < 128 || y > vel.y - 130)) || (x > vel.x - 190 && y > vel.y - 100));
    const smeta = (x: number, y: number) =>
      postavljeno.some((q) => Math.abs(q.x - x) < 120 && Math.abs(q.y - y) < 34) ||
      (gusto && (zauzetUgao(x, y) || mrlje.some((q) => Math.abs(q.x - x) < 62 && Math.abs(q.y - y) < 26)));
    // Rođenje i smrt imaju prednost na ivici.
    const zivotna = pesnik ? d.pesnikPo.get(pesnik)! : null;
    const redom = zivotna ? [...mesta].sort((a, b) => Number([zivotna.mr, zivotna.ms].includes(b.m.id)) - Number([zivotna.mr, zivotna.ms].includes(a.m.id))) : mesta;
    for (const x of redom) {
      if (pesnik) {
        if (!vanVida.has(x.m.id)) continue;
        bezOznake++;
        if (delovi.length >= najvise) continue;
      } else {
        if (gusto && (delovi.length >= najvise || uJezgru(x.m.lat, x.m.lon) || x.stavke.length < 5)) continue;
        if (granice.contains([x.m.lat, x.m.lon])) continue;
      }
      const t = mapa.latLngToContainerPoint([x.m.lat, x.m.lon]);
      const dx = t.x - cx;
      const dy = t.y - cy;
      // Presek zraka od centra ka tački sa ivicom (umanjenom za IVICA)
      const sx = dx === 0 ? Infinity : (cx - IVICA - 40) / Math.abs(dx);
      const sy = dy === 0 ? Infinity : (cy - IVICA) / Math.abs(dy);
      const s = Math.min(sx, sy);
      const px = cx + dx * s;
      const py = cy + dy * s;
      // Ako se preklapa sa već postavljenom oznakom, pomeri je duž ivice.
      let py2 = py;
      for (let i = 0; i < 12 && smeta(px, py2); i++) {
        py2 = py + (i % 2 === 0 ? 1 : -1) * 34 * Math.ceil((i + 1) / 2);
      }
      if (py2 < IVICA || py2 > vel.y - IVICA || (gusto && smeta(px, py2))) continue;
      bezOznake--;
      postavljeno.push({ x: px, y: py2 });
      const ugao = Math.atan2(t.y - py2, t.x - px);
      const strelice = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
      const str = strelice[(Math.round(ugao / (Math.PI / 4)) + 8) % 8];
      delovi.push(
        `<button type="button" data-${pesnik ? 'tacka' : 'mesto'}="${x.m.id}" style="left:${px.toFixed(0)}px;top:${py2.toFixed(0)}px" aria-label="${esc(x.m.naziv)}, ван приказа">${str} ${esc(x.m.naziv)}${zivotna ? (x.m.id === zivotna.mr ? ' · рођење' : x.m.id === zivotna.ms ? ' · смрт' : '') : ` (${x.stavke.length})`}</button>`,
      );
    }
    // Nijedno mesto pesnika ne ostaje prećutano: ona bez oznake na ivici su zbrojena u dugmetu koje udaljava kartu.
    if (pesnik && bezOznake > 0) {
      const y = vel.y - 24;
      const sirina = 170;
      // Na sredini dna, a ako je tu neka oznaka, levo ili desno od nje.
      const oznake = [...kontejner.querySelectorAll('.mesto-ikona, .mapa__kompas')].map((e) => e.getBoundingClientRect());
      const o = vanOkvira.getBoundingClientRect();
      const zauzeto = (x: number) =>
        oznake.some((r) => Math.abs((r.left + r.right) / 2 - o.left - x) < sirina / 2 + 20 && Math.abs((r.top + r.bottom) / 2 - o.top - y) < 36) ||
        postavljeno.some((q) => Math.abs(q.x - x) < sirina / 2 + 50 && Math.abs(q.y - y) < 34);
      const mesta = [cx, sirina / 2 + (telefon.matches ? 14 : 130), vel.x - sirina / 2 - 14];
      const x = mesta.find((m) => !zauzeto(m)) ?? cx;
      delovi.push(`<button type="button" class="jos-mesta" data-sva-mesta style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px">још ${bezOznake} ${bezOznake % 10 === 1 && bezOznake % 100 !== 11 ? 'место' : 'места'} ван приказа</button>`);
    }
    vanOkvira.innerHTML = delovi.join('');
  }
  mapa.on('moveend zoomend resize', oznaciVanOkvira);
  // Imena koja bi prešla preko ivice zavise od pomeraja karte.
  mapa.on('moveend', () => {
    if (prikaz === 'pesme' && !pesnik) rasporedi();
  });

  /* ---------- Kontrole ---------- */

  function uskladiKontrole() {
    koren.querySelectorAll<HTMLButtonElement>('[data-prikaz]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.prikaz === prikaz)));
    koren.querySelectorAll<HTMLButtonElement>('.epoha-cip').forEach((b) => b.setAttribute('aria-pressed', String(epohe.includes(b.dataset.id!))));
    // Pesnik se prikazuje u kartici na mapi (sa dugmetom za zatvaranje), ne posebnom oznakom.
    filterPesnik.hidden = true;
  }

  function upisiUrl() {
    const upit = uParametre({ epoha: epohe, pesnik: pesnik ? [pesnik] : [] });
    const p = new URLSearchParams(upit);
    if (prikaz !== 'rodjenje') p.set('prikaz', prikaz);
    if (izabrano) p.set('mesto', izabrano);
    const s = p.toString().replace(/%2C/g, ',');
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }

  koren.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const pr = t.closest<HTMLButtonElement>('[data-prikaz]');
    if (pr) {
      prikaz = pr.dataset.prikaz as Prikaz;
      izabrano = null;
      if (pesnik) {
        pesnik = null;
        uskladiKontrole();
        crtaj(true);
        return;
      }
      uskladiKontrole();
      crtaj(false);
      return;
    }
    const ep = t.closest<HTMLButtonElement>('.epoha-cip');
    if (ep) {
      const id = ep.dataset.id!;
      epohe = epohe.includes(id) ? epohe.filter((x) => x !== id) : [...epohe, id];
      uskladiKontrole();
      crtaj(false);
      return;
    }
    const m = t.closest<HTMLButtonElement>('[data-mesto]');
    if (m) {
      izaberi(m.dataset.mesto!, true);
      return;
    }
    if (t.closest('.mk-zatvori:not([data-ukloni-pesnika])')) {
      izaberi(null, false);
      return;
    }
    const tk = t.closest<HTMLButtonElement>('[data-tacka]');
    if (tk) {
      karta.pokazi(tk.dataset.tacka!);
      oznaciUKartici(tk.dataset.tacka!);
      return;
    }
    if (t.closest('[data-sva-mesta]')) {
      karta.prikaziSve();
      return;
    }
    if (t.closest('[data-mesta]')) {
      otvoriKarticu(kartica.classList.contains('skupljena'));
      oznaciVanOkvira();
      return;
    }
    const pz = t.closest<HTMLButtonElement>('[data-pesnik]');
    if (pz) {
      pesnik = pz.dataset.pesnik!;
      izabrano = null;
      polje.value = '';
      predlozi.hidden = true;
      uskladiKontrole();
      crtaj(true);
      return;
    }
    if (t.closest('[data-ukloni-pesnika]')) {
      pesnik = null;
      kartica.hidden = true;
      uskladiKontrole();
      crtaj(true);
      return;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && izabrano) izaberi(null, false);
  });

  /* ---------- Pretraga pesnika ---------- */
  const polje = koren.querySelector<HTMLInputElement>('#trazi-pesnika')!;
  const predlozi = koren.querySelector<HTMLUListElement>('#predlozi-pesnika')!;
  const indeks = d.pesnici.map((p) => ({ p, n: normalizuj(p.ime) }));
  polje.addEventListener('input', () => {
    const q = normalizuj(polje.value);
    if (!q) {
      predlozi.hidden = true;
      return;
    }
    const nadjeni = indeks
      .filter((x) => q.split(' ').every((r) => x.n.split(' ').some((w) => w.startsWith(r))) || x.n.includes(q))
      .slice(0, 7);
    predlozi.innerHTML = nadjeni.length
      ? nadjeni.map((x) => `<li><button type="button" data-pesnik="${x.p.id}">${esc(x.p.ime)} <span>${esc(x.p.odT)}–${esc(x.p.doT)}</span></button></li>`).join('')
      : '<li class="nema">Нема песника са тим именом.</li>';
    predlozi.hidden = false;
  });
  /* ---------- Izbor pesnika bez kucanja: klik u polje otvara sve pesnike po epohama ---------- */
  const trazi = koren.querySelector<HTMLElement>('.trazi')!;
  const dugmeP = (p: (typeof d.pesnici)[number]) => `<li><button type="button" data-pesnik="${p.id}">${esc(p.ime)} <span>${esc(p.odT)}–${esc(p.doT)}</span></button></li>`;
  const sviPesnici = d.epohe
    .map((e) => ({ e, ps: d.pesnici.filter((p) => p.e === e.id).sort((a, b) => (a.od ?? 0) - (b.od ?? 0)) }))
    .filter((x) => x.ps.length)
    .map((x) => `<li class="grupa" style="--boja-epohe:${x.e.boja}">${esc(x.e.naziv)}</li>${x.ps.map(dugmeP).join('')}`)
    .join('');
  const otvoriSve = () => {
    if (polje.value.trim()) return;
    predlozi.innerHTML = sviPesnici;
    predlozi.className = 'predlozi svi';
    predlozi.hidden = false;
  };
  polje.addEventListener('focus', otvoriSve);
  polje.addEventListener('click', otvoriSve);
  trazi
    .querySelector('.trazi__strelica')!
    .addEventListener('click', () => (predlozi.hidden ? (polje.focus(), otvoriSve()) : (predlozi.hidden = true)));
  document.addEventListener('click', (e) => {
    if (!trazi.contains(e.target as Node)) predlozi.hidden = true;
  });
  polje.addEventListener('input', () => (predlozi.className = 'predlozi'), { capture: true });

  polje.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      predlozi.querySelector<HTMLButtonElement>('[data-pesnik]')?.click();
    }
  });

  uskladiKontrole();
  crtaj(true);
}

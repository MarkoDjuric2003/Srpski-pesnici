/**
 * Mapa (Leaflet, reljef bez granica + naše granice i reke). Tri prikaza: mesta rođenja, mesta smrti, mesta iz pesama.
 * Krug je veći što je više pesnika (pesama); klik otvara spisak; mesta van prikaza su naznačena na ivici.
 * URL: ?prikaz=rodjenje|smrt|pesme&epoha=…&od=…&do=…&pesnik=…&mesto=…
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { podaci, uKlijent, esc } from './podaci';
import { normalizuj } from '../lib/pismo';
import { izParametara, uParametre, pesnikUEpohama, uRasponu } from '../lib/filteri';
import type { KMesto } from '../lib/tipovi';
import { oblikMrlje, mrezaStareKarte, podlogaStareKarte, rasporediOznake, ZNAK } from './stara-karta';

type Prikaz = 'rodjenje' | 'smrt' | 'pesme';
const PRIKAZI: Prikaz[] = ['rodjenje', 'smrt', 'pesme'];
// Okvir „jezgra“ (Balkan i Panonija); ostala mesta se naznače strelicom na ivici.
const JEZGRO = L.latLngBounds([41.2, 16.2], [46.4, 22.6]);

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

function pokreni(koren: HTMLElement) {
  const d = podaci();
  const parametri = new URLSearchParams(location.search);
  const f = izParametara(parametri);
  let prikaz: Prikaz = PRIKAZI.includes(parametri.get('prikaz') as Prikaz) ? (parametri.get('prikaz') as Prikaz) : 'rodjenje';
  let epohe = f.epoha;
  let od = f.od;
  let doG = f.do;
  let pesnik = f.pesnik[0] && d.pesnikPo.has(f.pesnik[0]) ? f.pesnik[0] : null;
  let izabrano: string | null = parametri.get('mesto');

  const kontejner = koren.querySelector<HTMLElement>('#mapa')!;
  const spisak = koren.querySelector<HTMLUListElement>('#spisak-mesta')!;
  const spisakNaslov = koren.querySelector<HTMLElement>('#spisak-naslov')!;
  const legenda = koren.querySelector<HTMLElement>('#legenda')!;
  const kartica = koren.querySelector<HTMLElement>('#mesto-kartica')!;
  const vanOkvira = koren.querySelector<HTMLElement>('#van-okvira')!;
  const filterPesnik = koren.querySelector<HTMLElement>('#filter-pesnik')!;
  const rasponFilter = koren.querySelector<HTMLElement>('#raspon-filter')!;
  const vezaLinija = koren.querySelector<HTMLAnchorElement>('#veza-linija')!;

  const mapa = L.map(kontejner, {
    zoomControl: true,
    minZoom: 3,
    maxZoom: 12,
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
        if ((od !== null || doG !== null) && !(s.g !== null ? (od === null || s.g >= od) && (doG === null || s.g <= doG) : uRasponu(p, od, doG))) continue;
        for (const m of s.m) dodaj(m, { naslov: `„${s.n}“`, href: uKlijent(`/pesme/${s.k}/`), epoha: s.e, dodatak: p.ime });
      }
    } else {
      for (const p of d.pesnici) {
        if (!pesnikUEpohama(p, epohe) || !uRasponu(p, od, doG)) continue;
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
    const prag = z >= 8 ? 0 : 22;
    const grupe: { vodja: MestoNaMapi; clanovi: MestoNaMapi[]; t: L.Point }[] = [];
    for (const x of mesta) {
      const t = mapa.project([x.m.lat, x.m.lon], z);
      const g = prag ? grupe.find((q) => q.t.distanceTo(t) < prag) : undefined;
      if (g) g.clanovi.push(x);
      else grupe.push({ vodja: x, clanovi: [x], t });
    }
    const max = Math.max(1, ...grupe.map((g) => g.clanovi.reduce((a, c) => a + c.stavke.length, 0)));
    for (const g of [...grupe].reverse()) {
      const stavke = g.clanovi.flatMap((c) => c.stavke);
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
      mk.bindTooltip(esc(naziv), {
        permanent: n >= 2 || izabran || mesta.length <= 12,
        direction: 'right',
        offset: [r / 2, 0],
        className: 'mesto-oznaka',
      });
      mk.on('click', () => {
        if (spojeno) mapa.flyToBounds(L.latLngBounds(g.clanovi.map((c) => [c.m.lat, c.m.lon] as [number, number])).pad(0.6), { maxZoom: 11, duration: 0.8 });
        else izaberi(g.vodja.m.id, false);
      });
      mk.addTo(sloj);
      // Opis za čitače ekrana (bez title, da ne iskače običan sistemski natpis).
      mk.getElement()?.setAttribute('aria-label', `${naziv}: ${n} ${opisBroja(n)}`);
      for (const c of g.clanovi) markeri.set(c.m.id, mk);
    }
    rasporediOznake(mapa, [...new Set(markeri.values())], false);
  }
  mapa.on('zoomend', () => {
    if (!pesnik) nacrtajMarkere();
    else rasporediOznake(mapa, [...new Set(markeri.values())], false);
  });

  /* ---------- Jedan pesnik: rođenje, smrt i mesta iz pesama ---------- */

  const putevi = L.layerGroup().addTo(mapa);

  function crtajPesnika(prilagodi: boolean) {
    const p = d.pesnikPo.get(pesnik!)!;
    const boja = d.epohaPo.get(p.e)?.boja ?? '#c4a04e';
    sloj.clearLayers();
    putevi.clearLayers();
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

    const opis = (t: Tacka) =>
      [t.vrste.has('rodjenje') ? `рођ${p.z ? 'ена' : 'ен'} ${p.odT}` : '', t.vrste.has('smrt') ? `умр${p.z ? 'ла' : 'о'} ${p.doT}` : '', t.pesme.length ? `у ${t.pesme.length === 1 ? 'песми' : t.pesme.length + ' песме'}` : '']
        .filter(Boolean)
        .join(', ');
    lista.forEach((t) => {
      const glavno = t.vrste.has('rodjenje') || t.vrste.has('smrt');
      const r = glavno ? 34 : 24;
      const znaci = [...t.vrste].map((v) => `<span class="pz pz-${v}">${ZNAK[v]}</span>`).join('');
      const ikona = L.divIcon({
        className: 'mesto-ikona',
        html: `<span class="krug pesnik-tacka${glavno ? ' glavno' : ''}" style="--boja-epohe:${boja};--oblik:${oblikMrlje(t.m.id)};width:${r}px;height:${Math.round(r * 0.86)}px"><span class="pt-znaci">${znaci}</span></span>`,
        iconSize: [Math.max(r, 30), Math.max(r, 30)],
        iconAnchor: [Math.max(r, 30) / 2, Math.max(r, 30) / 2],
      });
      const mk = L.marker([t.m.lat, t.m.lon], { icon: ikona, keyboard: true });
      mk.bindTooltip(`${esc(t.m.naziv)} <span class="vrsta">· ${esc(opis(t))}</span>`, { permanent: true, direction: 'right', offset: [r / 2, 0], className: 'mesto-oznaka' });
      mk.addTo(sloj);
      mk.getElement()?.setAttribute('aria-label', `${t.m.naziv}: ${opis(t)}`);
      markeri.set(t.m.id, mk);
    });
    const rod = p.mr ? tacke.get(p.mr) : undefined;
    const sm = p.ms ? tacke.get(p.ms) : undefined;
    // Put života: isprekidana linija od mesta rođenja do mesta smrti.
    if (rod && sm && rod !== sm) L.polyline([[rod.m.lat, rod.m.lon], [sm.m.lat, sm.m.lon]], { className: 'put', interactive: false }).addTo(putevi);
    // Kartica sa hronikom pesnika
    kartica.innerHTML = `
      <button type="button" class="mk-zatvori" data-ukloni-pesnika aria-label="Затвори">×</button>
      <h2>${esc(p.ime)}</h2>
      <p class="mk-pod">${esc(p.odT)}–${esc(p.doT)} · ${esc((d.epohaPo.get(p.e)?.naziv ?? '').toLowerCase())}</p>
      <ol class="pk-lista">${lista
        .map(
          (t) =>
            `<li><span class="pt-znaci">${[...t.vrste].map((v) => `<span class="pz pz-${v}">${ZNAK[v]}</span>`).join('')}</span><span><strong>${esc(t.m.naziv)}</strong> — ${esc(opis(t))}${
              t.pesme.length ? `<br>${t.pesme.map((s) => `<a href="${s.href}">„${esc(s.n)}“</a>`).join(', ')}` : ''
            }</span></li>`,
        )
        .join('')}</ol>
      <p class="mk-veza"><a href="${uKlijent(`/pesnici/${p.id}/`)}">Страница песника →</a></p>`;
    kartica.hidden = false;
    spisakNaslov.textContent = p.ime;
    legenda.textContent = 'Рођење, смрт и места која песник помиње у песмама.';
    spisak.innerHTML = lista.map((t) => `<li><button type="button" data-tacka="${t.m.id}"><span>${esc(t.m.naziv)}</span><span class="broj">${esc(opis(t))}</span></button></li>`).join('');
    vanOkvira.innerHTML = '';
    if (prilagodi && lista.length) {
      const g = L.latLngBounds(lista.map((t) => [t.m.lat, t.m.lon] as [number, number]));
      if (lista.length === 1) mapa.setView(g.getCenter(), 8);
      else mapa.fitBounds(g.pad(0.35), { maxZoom: 9, paddingTopLeft: [0, 0], paddingBottomRight: [innerWidth > 767 ? 400 : 0, 0] });
    }
    rasporediOznake(mapa, [...new Set(markeri.values())], false);
    upisiUrl();
  }

  function crtaj(prilagodi: boolean) {
    koren.classList.toggle('rezim-pesnik', !!pesnik);
    if (pesnik) {
      crtajPesnika(prilagodi);
      return;
    }
    putevi.clearLayers();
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
    const uJezgru = mesta.filter((x) => JEZGRO.contains([x.m.lat, x.m.lon]));
    if (uJezgru.length === 0) mapa.fitBounds(sva.pad(0.4), { maxZoom: 7 });
    else mapa.fitBounds(JEZGRO);
  }

  function opisBroja(n: number): string {
    if (prikaz === 'pesme') return n % 10 === 1 && n % 100 !== 11 ? 'песма' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'песме' : 'песама';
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
      pesme: `${n} ${opisBroja(n)} помиње ово место`,
    }[prikaz];
    kartica.innerHTML = `
      <button type="button" class="mk-zatvori" aria-label="Затвори">×</button>
      <h2>${esc(x.m.naziv)}</h2>
      <p class="mk-pod">${esc(x.m.odrednica ? x.m.odrednica + ' · ' : '')}${esc(pod)}</p>
      <ul>${x.stavke
        .map((s) => {
          const e = d.epohaPo.get(s.epoha)!;
          return `<li style="--boja-epohe:${e.boja}"><a href="${s.href}"><span class="tacka" aria-hidden="true"></span>${esc(s.naslov)}${
            prikaz === 'pesme' && s.dodatak ? ` <span class="mk-epoha">— ${esc(s.dodatak)}</span>` : ''
          }</a><span class="mk-epoha">${esc(e.naziv.toLowerCase())}</span></li>`;
        })
        .join('')}</ul>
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
    prikaziSpisak();
    prikaziKarticu();
    upisiUrl();
  }

  /* ---------- Mesta van prikaza ---------- */

  function oznaciVanOkvira() {
    if (pesnik) return;
    const granice = mapa.getBounds();
    const vel = mapa.getSize();
    const cx = vel.x / 2;
    const cy = vel.y / 2;
    const IVICA = 26;
    const postavljeno: { x: number; y: number }[] = [];
    const delovi: string[] = [];
    for (const x of mesta) {
      if (granice.contains([x.m.lat, x.m.lon])) continue;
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
      for (let i = 0; i < 12 && postavljeno.some((q) => Math.abs(q.x - px) < 120 && Math.abs(q.y - py2) < 34); i++) {
        py2 = py + (i % 2 === 0 ? 1 : -1) * 34 * Math.ceil((i + 1) / 2);
      }
      if (py2 < IVICA || py2 > vel.y - IVICA) continue;
      postavljeno.push({ x: px, y: py2 });
      const ugao = Math.atan2(dy, dx);
      const strelice = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
      const str = strelice[(Math.round(ugao / (Math.PI / 4)) + 8) % 8];
      delovi.push(
        `<button type="button" data-mesto="${x.m.id}" style="left:${px.toFixed(0)}px;top:${py2.toFixed(0)}px" aria-label="${esc(x.m.naziv)}, ван приказа">${str} ${esc(x.m.naziv)} (${x.stavke.length})</button>`,
      );
    }
    vanOkvira.innerHTML = delovi.join('');
  }
  mapa.on('moveend zoomend resize', oznaciVanOkvira);

  /* ---------- Kontrole ---------- */

  function uskladiKontrole() {
    koren.querySelectorAll<HTMLButtonElement>('[data-prikaz]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.prikaz === prikaz)));
    koren.querySelectorAll<HTMLButtonElement>('.epoha-cip').forEach((b) => b.setAttribute('aria-pressed', String(epohe.includes(b.dataset.id!))));
    // Pesnik se prikazuje u kartici na mapi (sa dugmetom za zatvaranje), ne posebnom oznakom.
    filterPesnik.hidden = true;
    if (od !== null || doG !== null) {
      rasponFilter.innerHTML = `${od ?? '…'}–${doG ?? '…'} <button type="button" data-ukloni-raspon aria-label="Уклони распон година">×</button>`;
      rasponFilter.hidden = false;
    } else rasponFilter.hidden = true;
  }

  function upisiUrl() {
    const upit = uParametre({ epoha: epohe, od, do: doG, pesnik: pesnik ? [pesnik] : [] });
    const p = new URLSearchParams(upit);
    if (prikaz !== 'rodjenje') p.set('prikaz', prikaz);
    if (izabrano) p.set('mesto', izabrano);
    const s = p.toString().replace(/%2C/g, ',');
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
    vezaLinija.href = uKlijent('/linija/') + uParametre({ epoha: epohe, od, do: doG });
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
    if (t.closest('.mk-zatvori')) {
      izaberi(null, false);
      return;
    }
    const tk = t.closest<HTMLButtonElement>('[data-tacka]');
    if (tk) {
      const mk = markeri.get(tk.dataset.tacka!);
      if (mk) mapa.setView(mk.getLatLng(), Math.max(mapa.getZoom(), 8));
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
    if (t.closest('[data-ukloni-raspon]')) {
      od = null;
      doG = null;
      uskladiKontrole();
      crtaj(false);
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
  /* ---------- Izbor pesnika bez kucanja (PRIVREMENO tri varijante: ?izbor=a|b|c) ---------- */
  const trazi = koren.querySelector<HTMLElement>('.trazi')!;
  const izbor = new URLSearchParams(location.search).get('izbor') ?? 'a';
  trazi.dataset.izbor = izbor;
  const dugmeP = (p: (typeof d.pesnici)[number]) => `<li><button type="button" data-pesnik="${p.id}">${esc(p.ime)} <span>${esc(p.odT)}–${esc(p.doT)}</span></button></li>`;
  const poEpohama = d.epohe
    .map((e) => ({ e, ps: d.pesnici.filter((p) => p.e === e.id).sort((a, b) => (a.od ?? 0) - (b.od ?? 0)) }))
    .filter((x) => x.ps.length);
  const prezime = (ime: string) => ime.trim().split(/\s+/).pop()!;
  const pokazi = (html: string, klasa: string) => {
    predlozi.innerHTML = html;
    predlozi.className = `predlozi ${klasa}`;
    predlozi.hidden = false;
  };
  if (izbor === 'a') {
    polje.placeholder = 'изабери или упиши име';
    const svi = () =>
      poEpohama.map((x) => `<li class="grupa" style="--boja-epohe:${x.e.boja}">${esc(x.e.naziv)}</li>${x.ps.map(dugmeP).join('')}`).join('');
    const otvori = () => {
      if (!polje.value.trim()) pokazi(svi(), 'svi');
    };
    polje.addEventListener('focus', otvori);
    polje.addEventListener('click', otvori);
    trazi.insertAdjacentHTML('beforeend', '<button type="button" class="trazi__strelica" aria-label="Сви песници" tabindex="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8c2 2.2 3.4 3.6 5 5.2 1.7-1.8 3.2-3.4 5-5.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>');
    trazi.querySelector('.trazi__strelica')!.addEventListener('click', () => (predlozi.hidden ? (polje.focus(), otvori()) : (predlozi.hidden = true)));
  } else if (izbor === 'b') {
    predlozi.insertAdjacentHTML(
      'beforebegin',
      `<div class="izbor-red" role="group" aria-label="Песници по епохама">${poEpohama
        .map((x) => `<button type="button" class="izbor-epoha" data-izbor-epoha="${x.e.id}" style="--boja-epohe:${x.e.boja}">${esc(x.e.naziv)} <small>${x.ps.length}</small></button>`)
        .join('')}</div>`,
    );
  } else {
    const slova = [...new Set(d.pesnici.map((p) => prezime(p.ime)[0].toUpperCase()))].sort((a, b) => a.localeCompare(b, 'sr'));
    predlozi.insertAdjacentHTML(
      'beforebegin',
      `<div class="izbor-red abeceda" role="group" aria-label="Песници по почетном слову презимена">${slova.map((sl) => `<button type="button" class="izbor-slovo" data-izbor-slovo="${sl}">${sl}</button>`).join('')}</div>`,
    );
  }
  trazi.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const ep = t.closest<HTMLButtonElement>('[data-izbor-epoha]');
    const sl = t.closest<HTMLButtonElement>('[data-izbor-slovo]');
    trazi.querySelectorAll('[aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    if (ep) {
      const x = poEpohama.find((y) => y.e.id === ep.dataset.izborEpoha)!;
      ep.setAttribute('aria-pressed', 'true');
      pokazi(x.ps.map(dugmeP).join(''), 'ispod');
    } else if (sl) {
      const ps = d.pesnici.filter((p) => prezime(p.ime)[0].toUpperCase() === sl.dataset.izborSlovo).sort((a, b) => prezime(a.ime).localeCompare(prezime(b.ime), 'sr'));
      sl.setAttribute('aria-pressed', 'true');
      pokazi(ps.map(dugmeP).join(''), 'ispod');
    }
  });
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

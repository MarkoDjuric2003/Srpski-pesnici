/**
 * Mapa (Leaflet + OpenStreetMap). Tri prikaza: mesta rođenja, mesta smrti, mesta iz pesama.
 * Krug je veći što je više pesnika (pesama); klik otvara spisak; mesta van prikaza su naznačena na ivici.
 * URL: ?prikaz=rodjenje|smrt|pesme&epoha=…&od=…&do=…&pesnik=…&mesto=…
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { podaci, uKlijent, esc } from './podaci';
import { izParametara, uParametre, pesnikUEpohama, uRasponu } from '../lib/filteri';
import type { KMesto } from '../lib/tipovi';
import { oblikMrlje, mrezaStareKarte } from './stara-karta';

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
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 12,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapa);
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
        if (pesnik && s.p !== pesnik) continue;
        if (epohe.length && !epohe.includes(s.e)) continue;
        if ((od !== null || doG !== null) && !(s.g !== null ? (od === null || s.g >= od) && (doG === null || s.g <= doG) : uRasponu(p, od, doG))) continue;
        for (const m of s.m) dodaj(m, { naslov: `„${s.n}“`, href: uKlijent(`/pesme/${s.k}/`), epoha: s.e, dodatak: p.ime });
      }
    } else {
      for (const p of d.pesnici) {
        if (pesnik && p.id !== pesnik) continue;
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

  function crtaj(prilagodi: boolean) {
    mesta = izracunaj();
    sloj.clearLayers();
    markeri.clear();
    const max = Math.max(1, ...mesta.map((x) => x.stavke.length));
    for (const x of [...mesta].reverse()) {
      const n = x.stavke.length;
      const r = Math.round(16 + 30 * Math.sqrt(n / max));
      // Akvarel mrlja u boji epohe kojoj pripada najviše pesnika (pesama) iz tog mesta.
      const boja = d.epohaPo.get(glavnaEpoha(x.stavke))?.boja ?? '#c4a04e';
      // Površina za klik je bar 28 px (pristupačnost), a vidljiva mrlja je prečnika r.
      const v = Math.max(r, 28);
      const ikona = L.divIcon({
        className: 'mesto-ikona',
        html: `<span class="krug${x.m.id === izabrano ? ' izabran' : ''}" style="--boja-epohe:${boja};--oblik:${oblikMrlje(x.m.id)};width:${r}px;height:${Math.round(r * 0.86)}px">${n > 1 ? n : ''}</span>`,
        iconSize: [v, v],
        iconAnchor: [v / 2, v / 2],
      });
      const mk = L.marker([x.m.lat, x.m.lon], {
        icon: ikona,
        keyboard: true,
        title: `${x.m.naziv}: ${n} ${opisBroja(n)}`,
        alt: x.m.naziv,
        riseOnHover: true,
      });
      mk.bindTooltip(esc(x.m.naziv), {
        permanent: n >= 2 || x.m.id === izabrano || mesta.length <= 12,
        direction: 'right',
        offset: [r / 2, 0],
        className: 'mesto-oznaka',
      });
      mk.on('click', () => izaberi(x.m.id, false));
      mk.addTo(sloj);
      markeri.set(x.m.id, mk);
    }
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
    if (pesnik || uJezgru.length === 0) mapa.fitBounds(sva.pad(0.4), { maxZoom: 7 });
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
    if (pesnik) {
      const p = d.pesnikPo.get(pesnik)!;
      filterPesnik.innerHTML = `<span>Песник: <a href="${uKlijent(`/pesnici/${p.id}/`)}">${esc(p.ime)}</a></span><button type="button" data-ukloni-pesnika>прикажи све</button>`;
      filterPesnik.hidden = false;
    } else filterPesnik.hidden = true;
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
    if (t.closest('[data-ukloni-pesnika]')) {
      pesnik = null;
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

  uskladiKontrole();
  crtaj(true);
}

/** Zajednički delovi izgleda stare karte (velika mapa i mala mapa na stranici pesnika). */
import L from 'leaflet';
import gradovi from '../data/gradovi-karte.json';

/** Nepravilan oblik mrlje, uvek isti za isto mesto. */
export function oblikMrlje(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const p = (k: number) => 38 + ((h >>> (k * 3)) % 25);
  return `${p(0)}% ${100 - p(0)}% ${p(1)}% ${100 - p(1)}% / ${p(2)}% ${p(3)}% ${100 - p(3)}% ${100 - p(2)}%`;
}

/** Meridijani i paralele kao na staroj štampanoj karti; razmak se menja sa zumom (2°, 5° ili 10°). */
export function mrezaStareKarte(mapa: L.Map) {
  const okno = mapa.createPane('mreza');
  okno.style.zIndex = '260';
  okno.style.pointerEvents = 'none';
  const sloj = L.layerGroup().addTo(mapa);
  const stil = { pane: 'mreza', color: '#5e4c3a', weight: 1, opacity: 0.4, dashArray: '8 5', interactive: false };
  let korak = 0;
  const crtaj = () => {
    const z = mapa.getZoom();
    const k = z >= 7 ? 2 : z >= 5 ? 5 : 10;
    if (k === korak) return;
    korak = k;
    sloj.clearLayers();
    for (let lat = -80; lat <= 80; lat += k) L.polyline([[lat, -180], [lat, 180]], stil).addTo(sloj);
    for (let lon = -180; lon <= 180; lon += k) L.polyline([[-80, lon], [80, lon]], stil).addTo(sloj);
  };
  mapa.on('zoomend', crtaj);
  mapa.whenReady(crtaj);
}

/**
 * Nacrtana podloga (bez pločica): kopno, jezera, reke i granice iz Natural Earth, perom i akvarelom.
 * Granica prema Kosovu i Metohiji je tanka tačkasta administrativna linija; natpisi su samo naši, na srpskom.
 */
export function podlogaStareKarte(mapa: L.Map) {
  mapa.getContainer().classList.add('nacrtana-karta');
  const okno = mapa.createPane('podloga');
  okno.style.zIndex = '250';
  okno.style.pointerEvents = 'none';
  const r = L.svg({ pane: 'podloga', padding: 0.5 });
  mapa.attributionControl.addAttribution('Подлога: Natural Earth');
  type P = { kopno: number[][][]; jezera: number[][][]; granice: number[][]; admin: number[][]; reke: number[][] };
  fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/karta/podloga-2.json`)
    .then((o) => o.json() as Promise<P>)
    .then((k) => {
      // Linija je zapisana kao [x, y, dx, dy, …] u hiljaditim delovima stepena (manji fajl, iste tačke).
      const ll = (l: number[]) => {
        const tacke: [number, number][] = [];
        for (let i = 0, x = 0, y = 0; i < l.length; i += 2) tacke.push([(y += l[i + 1]) / 1000, (x += l[i]) / 1000]);
        return tacke;
      };
      const o = { pane: 'podloga', renderer: r, interactive: false };
      L.polygon(k.kopno.map((p) => p.map(ll)), { ...o, className: 'nk-obala' }).addTo(mapa);
      L.polygon(k.kopno.map((p) => p.map(ll)), { ...o, className: 'nk-kopno' }).addTo(mapa);
      L.polygon(k.jezera.map((p) => p.map(ll)), { ...o, className: 'nk-jezero' }).addTo(mapa);
      L.polyline(k.reke.map(ll), { ...o, className: 'nk-reka' }).addTo(mapa);
      L.polyline(k.granice.map(ll), { ...o, className: 'nk-granica' }).addTo(mapa);
      L.polyline(k.admin.map(ll), { ...o, className: 'nk-admin' }).addTo(mapa);
    });
  nacrtajGradove(mapa);
}

/**
 * Gradovi kao na staroj karti: tačka mastilom i ime na srpskom. Veći gradovi se vide ranije,
 * manji tek pri zumiranju. Ime se sklanja kad je na tom mestu naša oznaka (mrlja sa natpisom).
 */
function nacrtajGradove(mapa: L.Map) {
  const okno = mapa.createPane('gradovi');
  okno.style.zIndex = '390';
  okno.style.pointerEvents = 'none';
  const oznake = (gradovi as [string, number, number, number][]).sort((a, b) => a[3] - b[3]).map(([ime, lat, lon, red]) => ({
    red,
    mk: L.marker([lat, lon], {
      pane: 'gradovi',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: `nk-grad nk-grad--${red}`, html: `<i></i><span>${ime}</span>`, iconSize: [8, 8], iconAnchor: [4, 4] }),
    }),
  }));
  const prag = (red: number) => (red === 1 ? 4 : red === 2 ? 6 : 7);
  const uskladi = () => {
    const z = mapa.getZoom();
    const nase = [
      ...mapa.getContainer().querySelectorAll<HTMLElement>('.leaflet-marker-pane .mesto-ikona, .leaflet-tooltip-pane .mesto-oznaka:not(.skrivena), .leaflet-control'),
      ...document.querySelectorAll<HTMLElement>('#van-okvira > *'),
    ].map((e) => e.getBoundingClientRect());
    for (const g of oznake) {
      if (z < prag(g.red)) {
        g.mk.remove();
        continue;
      }
      if (!mapa.hasLayer(g.mk)) g.mk.addTo(mapa);
      const el = g.mk.getElement()!;
      const t = el.querySelector('i')!.getBoundingClientRect();
      const sudar = (a: DOMRect) => nase.some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
      // Ime desno od tačke; ako je tu zauzeto, probaj levo.
      el.classList.remove('nk-grad--levo');
      let r = el.querySelector('span')!.getBoundingClientRect();
      if (sudar(r)) {
        el.classList.add('nk-grad--levo');
        r = el.querySelector('span')!.getBoundingClientRect();
      }
      const skriven = sudar(r) || sudar(t);
      el.classList.toggle('nk-grad--skriven', skriven);
      // Vidljiv grad zauzima mesto, pa manji grad preko njega ostaje skriven.
      if (!skriven) nase.push(new DOMRect(Math.min(t.left, r.left) - 2, r.top - 2, Math.max(t.right, r.right) - Math.min(t.left, r.left) + 4, r.height + 4));
    }
  };
  // Posle naših oznaka (one se crtaju na isti događaj), zato u sledećem okviru.
  mapa.on('zoomend moveend', () => requestAnimationFrame(uskladi));
  mapa.whenReady(() => setTimeout(uskladi, 300));
  new MutationObserver(() => requestAnimationFrame(uskladi)).observe(mapa.getPane('markerPane')!, { childList: true });
}

/** Vera pesnika, samo kad je potvrđena izvorom (src/data/vera.json). */
export type Vera = 'pravoslavna' | 'katolicka' | 'muslimanska' | 'jevrejska';

/** Znaci perom: rođenje (sunce na istoku), smrt bez poznate vere (nadgrobni kamen), mesto iz pesme (pero). */
export const ZNAK = {
  rodjenje: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M1.6 13.4 C5 13 12 13.8 16.4 13.2 M4.6 13 C4.5 6.9 13.2 6.6 13.4 13 M9 5 L9.1 1.9 M4.8 6.7 L2.7 4.4 M13.2 6.6 L15.4 4.3 M2.8 10.2 L1 9.6 M15.2 10.1 L17 9.5 M5 15.9 C7.6 15.5 10.4 16.2 13 15.8"/></svg>',
  smrt: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.6 14.6 L4.5 7.4 C4.6 1 13.5 0.9 13.5 7.3 L13.6 14.6 M1.8 14.9 C6 14.4 12 15.2 16.4 14.7 M7 7.4 L11.1 7.3 M7 10.4 L11.1 10.3"/></svg>',
  pesma: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 16 L14 3 C16 6 12 12 6 13 Z M3 16 L9 9"/></svg>',
};

const ZNAK_SMRTI: Record<Vera, string> = {
  pravoslavna: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.5 L9.1 16.6 M6.6 4.1 C8 4 10 4.2 11.4 4 M3.6 7.4 C7 7.1 11 7.5 14.4 7.2 M6.3 11.6 L11.8 13.7"/></svg>',
  katolicka: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.6 L9.1 16.6 M4.2 6.2 C7 6 11 6.3 13.9 6"/></svg>',
  muslimanska: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M12.4 2.8 C7.6 0.8 2.6 4.2 2.7 9.1 C2.8 14 7.8 17.2 12.5 15.1 C8.8 14.4 6.7 12 6.7 9 C6.7 6 8.8 3.5 12.4 2.8 Z"/></svg>',
  jevrejska: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.6 L15.4 12.5 L2.7 12.4 Z M9.1 16.5 L2.6 5.6 L15.4 5.5 Z"/></svg>',
};

/** Znak za jednog pesnika: smrt pokazuje veru; bez pouzdanog podatka ostaje nadgrobni kamen. */
export function znakPesnika(vrsta: keyof typeof ZNAK, vera?: string | null): string {
  return (vrsta === 'smrt' && ZNAK_SMRTI[vera as Vera]) || ZNAK[vrsta];
}

/**
 * Stalne oznake (tooltip desno od znaka) se ne smeju preklapati kad su mesta blizu
 * (npr. Газиместан i Грачаница). Pomera ih gore/dole posle svakog zumiranja.
 */
export function rasporediOznake(mapa: L.Map, markeri: L.Marker[], slusaj = true) {
  const rasporedi = () => {
    const stavke = markeri
      .map((mk) => {
        const tt = mk.getTooltip();
        if (!tt || !mk.isTooltipOpen()) return null;
        const x0 = (tt.options as { _x?: number })._x ?? (L.point(tt.options.offset as L.PointExpression).x);
        (tt.options as { _x?: number })._x = x0;
        const p = mapa.latLngToContainerPoint(mk.getLatLng());
        const el = tt.getElement();
        return { tt, x: p.x + x0, y: p.y, s: el ? el.offsetWidth : 120, v: Math.max(19, el ? el.offsetHeight : 0), x0 };
      })
      .filter((s): s is NonNullable<typeof s> => !!s)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const postavljene: { x: number; y: number; s: number; v: number }[] = [];
    for (const st of stavke) {
      let y = st.y;
      for (let i = 0; i < 12; i++) {
        const sudar = postavljene.find((o) => Math.abs(o.y - y) < (o.v + st.v) / 2 && st.x < o.x + o.s && o.x < st.x + st.s);
        if (!sudar) break;
        y = sudar.y + (sudar.v + st.v) / 2;
      }
      postavljene.push({ x: st.x, y, s: st.s, v: st.v });
      st.tt.options.offset = L.point(st.x0, y - st.y);
      st.tt.update();
    }
  };
  if (slusaj) mapa.on('zoomend', rasporedi);
  requestAnimationFrame(rasporedi);
  return rasporedi;
}

/**
 * Za gusto naseljenu kartu: ime ide desno, levo, iznad ili ispod mrlje, gde ne prelazi preko drugog imena
 * ili tuđe mrlje; ako mesta nema, sklanja se. Prednost imaju markeri sa početka spiska.
 * Sklonjeno ime se pokaže prelaskom preko mrlje.
 */
export function prorediOznake(mapa: L.Map, markeri: L.Marker[]) {
  requestAnimationFrame(() => {
    const vel = mapa.getSize();
    /** Leaflet-ov razmak između tačke i natpisa desno od nje. */
    const RAZMAK = 6;
    type Okvir = { x: number; y: number; s: number; v: number };
    const sudar = (a: Okvir, b: Okvir) => a.x < b.x + b.s && b.x < a.x + a.s && a.y < b.y + b.v && b.y < a.y + a.v;
    const stavke = markeri
      .filter((mk) => mapa.hasLayer(mk))
      .map((mk) => {
        const t = mapa.latLngToContainerPoint(mk.getLatLng());
        const k = mk.getElement()?.querySelector<HTMLElement>('.krug');
        const s = k?.offsetWidth ?? 16;
        const v = k?.offsetHeight ?? 14;
        return { mk, t, krug: { x: t.x - s / 2 + 2, y: t.y - v / 2 + 2, s: s - 4, v: v - 4 }, r: s / 2, rv: v / 2 };
      });
    // Dugmad i natpisi preko karte već zauzimaju svoje mesto.
    const k = mapa.getContainer().getBoundingClientRect();
    const zauzeto: Okvir[] = [
      ...mapa.getContainer().querySelectorAll('.leaflet-control'),
      ...document.querySelectorAll('#van-okvira > *, .mapa__kartus'),
    ].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left - k.left, y: r.top - k.top, s: r.width, v: r.height };
    });
    // Najpre se sve pročita, pa tek onda pomera, da pregledač ne računa raspored za svako ime posebno.
    const oznake = stavke.map((st) => {
      const tt = st.mk.isTooltipOpen() ? st.mk.getTooltip() : undefined;
      const el = tt?.getElement();
      return tt && el ? { st, tt, el, s: el.offsetWidth, v: el.offsetHeight } : null;
    });
    for (const o of oznake) {
      if (!o) continue;
      const { st, tt, el, s, v } = o;
      const polozaji: [number, number][] = [
        [st.r, 0],
        [-st.r - s - 2 * RAZMAK, 0],
        ...[0.5, 0.2, 0.8].map((u): [number, number] => [-s * u - RAZMAK, -st.rv - v / 2]),
        ...[0.5, 0.2, 0.8].map((u): [number, number] => [-s * u - RAZMAK, st.rv + v / 2]),
      ];
      const staje = (tolerantno: boolean) => ([dx, dy]: [number, number]) => {
        const m = { x: st.t.x + dx + RAZMAK, y: st.t.y + dy - v / 2 + 1, s, v: v - 2 };
        if (m.x < 2 || m.y < 2 || m.x + m.s > vel.x - 2 || m.y + m.v > vel.y - 2) return false;
        return !zauzeto.some((q) => sudar(m, q)) && !stavke.some((q) => q !== st && !(tolerantno && q.r < st.r * 0.55) && sudar(m, q.krug));
      };
      // Najvažnija mesta (Косово поље) dobijaju ime i kad ono dodirne neku mnogo manju mrlju.
      const slobodno = polozaji.find(staje(false)) ?? (oznake.indexOf(o) < 6 ? polozaji.find(staje(true)) : undefined);
      const [dx, dy] = slobodno ?? polozaji[0];
      tt.options.offset = L.point(dx, dy);
      tt.update();
      el.classList.toggle('skrivena', !slobodno);
      if (slobodno) zauzeto.push({ x: st.t.x + dx + RAZMAK, y: st.t.y + dy - v / 2, s, v });
    }
  });
}

/** Prelazak mišem (ili tastaturom) preko mrlje pokazuje i ime koje je sklonjeno zbog gužve. */
export function pokaziPrelaskom(mk: L.Marker) {
  const oznaci = (da: boolean) => () => mk.getTooltip()?.getElement()?.classList.toggle('pokazana', da);
  mk.on('mouseover', oznaci(true)).on('mouseout', oznaci(false));
  mk.getElement()?.addEventListener('focus', oznaci(true));
  mk.getElement()?.addEventListener('blur', oznaci(false));
}

// Okvir „jezgra“ (Balkan i Panonija), osnovni pogled obe karte.
export const JEZGRO = L.latLngBounds([41.2, 16.2], [46.4, 22.6]);
export const uJezgru = (lat: number, lon: number) => JEZGRO.pad(0.12).contains([lat, lon]);

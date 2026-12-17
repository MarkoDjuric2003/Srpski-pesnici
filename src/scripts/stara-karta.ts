/** Zajednički delovi izgleda stare karte (velika mapa i mala mapa na stranici pesnika). */
import L from 'leaflet';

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
  type P = { kopno: number[][][][]; jezera: number[][][][]; granice: number[][][]; admin: number[][][]; reke: number[][][] };
  fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/karta/podloga.json`)
    .then((o) => o.json() as Promise<P>)
    .then((k) => {
      const ll = (l: number[][]) => l.map(([x, y]) => [y, x] as [number, number]);
      const o = { pane: 'podloga', renderer: r, interactive: false };
      L.polygon(k.kopno.map((p) => p.map(ll)), { ...o, className: 'nk-obala' }).addTo(mapa);
      L.polygon(k.kopno.map((p) => p.map(ll)), { ...o, className: 'nk-kopno' }).addTo(mapa);
      L.polygon(k.jezera.map((p) => p.map(ll)), { ...o, className: 'nk-jezero' }).addTo(mapa);
      L.polyline(k.reke.map(ll), { ...o, className: 'nk-reka' }).addTo(mapa);
      L.polyline(k.granice.map(ll), { ...o, className: 'nk-granica' }).addTo(mapa);
      L.polyline(k.admin.map(ll), { ...o, className: 'nk-admin' }).addTo(mapa);
    });
}

/** Znaci perom: rođenje (izdanak), smrt (krst), mesto iz pesme (pero). */
export const ZNAK = {
  rodjenje: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 16 V8 M9 10 C5 9 4 5 5 3 C8 4 9 7 9 10 M9 8 C12 7 14 4 15 2 C15 6 12 8 9 8"/></svg>',
  smrt: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2 V16 M5 6 H13"/></svg>',
  pesma: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 16 L14 3 C16 6 12 12 6 13 Z M3 16 L9 9"/></svg>',
};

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
        return { tt, x: p.x + x0, y: p.y, s: el ? el.offsetWidth : 120, x0 };
      })
      .filter((s): s is NonNullable<typeof s> => !!s)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const visina = 19;
    const postavljene: { x: number; y: number; s: number }[] = [];
    for (const st of stavke) {
      let y = st.y;
      for (let i = 0; i < 12; i++) {
        const sudar = postavljene.find((o) => Math.abs(o.y - y) < visina && st.x < o.x + o.s && o.x < st.x + st.s);
        if (!sudar) break;
        y = sudar.y + visina;
      }
      postavljene.push({ x: st.x, y, s: st.s });
      st.tt.options.offset = L.point(st.x0, y - st.y);
      st.tt.update();
    }
  };
  if (slusaj) mapa.on('zoomend', rasporedi);
  requestAnimationFrame(rasporedi);
  return rasporedi;
}

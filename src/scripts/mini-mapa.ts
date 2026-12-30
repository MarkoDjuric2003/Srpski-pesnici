/** Mala mapa na stranici pesnika: rođenje, smrt i mesta iz pesama, znacima perom, sa putem života. */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { oblikMrlje, mrezaStareKarte, podlogaStareKarte, pokaziPrelaskom, prorediOznake, rasporediOznake, uJezgru, znakPesnika, type ZNAK } from './stara-karta';

type Vrsta = keyof typeof ZNAK;
interface Tacka {
  naziv: string;
  lat: number;
  lon: number;
  vrste: Vrsta[];
  opis: string[];
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

document.querySelectorAll<HTMLElement>('.mini-mapa[data-tacke]').forEach((el) => {
  const tacke = JSON.parse(el.dataset.tacke!) as Tacka[];
  if (!tacke.length) return;
  // Na telefonu jedan prst lista stranu (karta se uvećava sa dva prsta ili dugmadima).
  const telefon = matchMedia('(max-width: 767px)').matches;
  const mapa = L.map(el, { scrollWheelZoom: false, dragging: !telefon, zoomControl: true, minZoom: 3, maxZoom: 10 });
  mapa.attributionControl.setPrefix(false);
  podlogaStareKarte(mapa);
  mrezaStareKarte(mapa);
  const svi: L.Marker[] = [];
  for (const t of tacke) {
    const glavno = t.vrste.includes('rodjenje') || t.vrste.includes('smrt');
    const r = glavno ? 32 : 24;
    const v = Math.max(r, 30);
    const znaci = t.vrste.map((x) => `<span class="pz">${znakPesnika(x, el.dataset.vera)}</span>`).join('');
    const mk = L.marker([t.lat, t.lon], {
      icon: L.divIcon({
        className: 'mesto-ikona',
        html: `<span class="krug pesnik-tacka" style="--oblik:${oblikMrlje(t.naziv)};width:${r}px;height:${Math.round(r * 0.86)}px"><span class="pt-znaci">${znaci}</span></span>`,
        iconSize: [v, v],
        iconAnchor: [v / 2, v / 2],
      }),
      keyboard: false,
    })
      .bindTooltip(esc(t.naziv) + (glavno || tacke.length <= 6 ? ` <span class="vrsta">· ${esc(t.opis.join(', '))}</span>` : ''), { permanent: true, direction: 'right', offset: [r / 2, 0], className: 'mesto-oznaka' })
      .addTo(mapa);
    mk.getElement()?.setAttribute('aria-label', `${t.naziv}: ${t.opis.join(', ')}`);
    pokaziPrelaskom(mk);
    svi.push(mk);
  }
  // Put života: isprekidana linija od mesta rođenja do mesta smrti.
  const rod = tacke.find((t) => t.vrste.includes('rodjenje'));
  const sm = tacke.find((t) => t.vrste.includes('smrt'));
  if (rod && sm && rod !== sm) L.polyline([[rod.lat, rod.lon], [sm.lat, sm.lon]], { className: 'put', interactive: false }).addTo(mapa);
  // Daleka mesta iz pesama (Пекинг, Нил) ne smeju da smanje kartu toliko da se zavičaj ne vidi.
  const blize = tacke.filter((t) => t.vrste.some((v) => v !== 'pesma') || uJezgru(t.lat, t.lon));
  const okvir = blize.length ? blize : tacke;
  const granice = L.latLngBounds(okvir.map((t) => [t.lat, t.lon] as [number, number]));
  if (telefon) mapa.fitBounds(granice, { maxZoom: 7, paddingTopLeft: [60, 40], paddingBottomRight: [tacke.length <= 6 ? 160 : 70, 50] });
  else if (okvir.length === 1) mapa.setView(granice.getCenter(), 7);
  else mapa.fitBounds(granice.pad(0.35), { maxZoom: 8 });
  if (tacke.length <= 6) rasporediOznake(mapa, svi);
  else {
    // Mnogo mesta: imena koja se sudaraju ostaju skrivena dok se karta ne približi; rođenje i smrt imaju prednost.
    const glavni = (i: number) => (tacke[i].vrste.some((v) => v !== 'pesma') ? 0 : 1);
    const poredjani = svi.map((mk, i) => ({ mk, i })).sort((a, b) => glavni(a.i) - glavni(b.i)).map((x) => x.mk);
    const proredi = () => prorediOznake(mapa, poredjani);
    mapa.on('zoomend moveend', proredi);
    proredi();
  }
});

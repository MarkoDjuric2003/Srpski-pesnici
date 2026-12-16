/** Mala mapa na stranici pesnika: mesto rođenja, smrti i mesta iz pesama. */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { oblikMrlje, mrezaStareKarte } from './stara-karta';

interface Tacka {
  naziv: string;
  lat: number;
  lon: number;
  vrste: string[];
}

document.querySelectorAll<HTMLElement>('.mini-mapa[data-tacke]').forEach((el) => {
  const tacke = JSON.parse(el.dataset.tacke!) as Tacka[];
  if (!tacke.length) return;
  const mapa = L.map(el, { scrollWheelZoom: false, zoomControl: true, minZoom: 3, maxZoom: 11 });
  mapa.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 11,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapa);
  mrezaStareKarte(mapa);
  for (const t of tacke) {
    const glavno = t.vrste.includes('рођење') || t.vrste.includes('смрт');
    const r = glavno ? 24 : 18;
    L.marker([t.lat, t.lon], {
      icon: L.divIcon({ className: 'mesto-ikona', html: `<span class="krug${glavno ? '' : ' krug--pesma'}" style="--oblik:${oblikMrlje(t.naziv)}"></span>`, iconSize: [r, r], iconAnchor: [r / 2, r / 2] }),
      title: `${t.naziv} (${t.vrste.join(', ')})`,
      alt: t.naziv,
      keyboard: false,
    })
      .bindTooltip(`${t.naziv} <span class="vrsta">· ${t.vrste.join(', ')}</span>`, { permanent: glavno, direction: 'right', offset: [r / 2, 0], className: 'mesto-oznaka' })
      .addTo(mapa);
  }
  const granice = L.latLngBounds(tacke.map((t) => [t.lat, t.lon] as [number, number]));
  if (tacke.length === 1) mapa.setView(granice.getCenter(), 7);
  else mapa.fitBounds(granice.pad(0.35), { maxZoom: 8 });
});

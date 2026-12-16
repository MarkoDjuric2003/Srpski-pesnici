/** Zajednički delovi izgleda stare karte (velika mapa i mala mapa na stranici pesnika). */
import L from 'leaflet';

/** Nepravilan oblik mrlje, uvek isti za isto mesto. */
export function oblikMrlje(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const p = (k: number) => 38 + ((h >>> (k * 3)) % 25);
  return `${p(0)}% ${100 - p(0)}% ${p(1)}% ${100 - p(1)}% / ${p(2)}% ${p(3)}% ${100 - p(3)}% ${100 - p(2)}%`;
}

/** Meridijani i paralele na svaka dva stepena, kao na staroj štampanoj karti. */
export function mrezaStareKarte(mapa: L.Map) {
  const okno = mapa.createPane('mreza');
  okno.style.zIndex = '250';
  okno.style.pointerEvents = 'none';
  const stil = { pane: 'mreza', color: '#5e4c3a', weight: 1, opacity: 0.5, dashArray: '8 5', interactive: false };
  for (let lat = 30; lat <= 60; lat += 2) L.polyline([[lat, -10], [lat, 50]], stil).addTo(mapa);
  for (let lon = -10; lon <= 50; lon += 2) L.polyline([[28, lon], [62, lon]], stil).addTo(mapa);
}

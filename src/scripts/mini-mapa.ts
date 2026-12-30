/** Mala mapa na stranici pesnika: rođenje, smrt i mesta iz pesama, znacima perom, sa putem života. */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { kartaPesnika, type TackaPesnika } from './pesnik-na-mapi';
import { mrezaStareKarte, podlogaStareKarte } from './stara-karta';

document.querySelectorAll<HTMLElement>('.mini-mapa[data-tacke]').forEach((el) => {
  const tacke = JSON.parse(el.dataset.tacke!) as TackaPesnika[];
  if (!tacke.length) return;
  // Na telefonu jedan prst lista stranu (karta se uvećava sa dva prsta ili dugmadima).
  const telefon = matchMedia('(max-width: 767px)').matches;
  const mapa = L.map(el, { scrollWheelZoom: false, dragging: !telefon, zoomControl: true, minZoom: telefon ? 2 : 3, maxZoom: 10, zoomSnap: 0.25 });
  mapa.attributionControl.setPrefix(false);
  podlogaStareKarte(mapa);
  mrezaStareKarte(mapa);
  mapa.setView([44, 20], 6);
  const karta = kartaPesnika(mapa, {
    slobodno: () => {
      const v = mapa.getSize();
      return { x0: 0, y0: 0, x1: v.x, y1: v.y };
    },
  });
  karta.postavi(tacke, getComputedStyle(el).getPropertyValue('--boja-epohe').trim() || '#c4a04e', true);

  // Daleka mesta iz pesama (Пекинг, Нил) nisu u početnom pogledu; dugme ih sve pokaže.
  const Jos = L.Control.extend({
    onAdd() {
      const d = L.DomUtil.create('button', 'jos-mesta') as HTMLButtonElement;
      d.type = 'button';
      L.DomEvent.disableClickPropagation(d);
      d.addEventListener('click', () => karta.prikaziSve());
      const uskladi = () => {
        const n = karta.vanVida().length;
        d.hidden = !n;
        d.textContent = `још ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'место' : 'места'} ван приказа`;
      };
      mapa.on('moveend zoomend', uskladi);
      uskladi();
      return d;
    },
  });
  new Jos({ position: 'bottomleft' }).addTo(mapa);
});

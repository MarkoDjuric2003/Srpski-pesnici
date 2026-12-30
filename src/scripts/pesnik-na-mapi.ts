/**
 * Mapa jednog pesnika (velika mapa i mala mapa na strani pesnika).
 *  - Rođenje i smrt su posebne oznake: nikad se ne spajaju sa mestima iz pesama, uvek imaju ime
 *    i između njih ide luk sa strelicom (put života).
 *  - Bliska mesta iz pesama spajaju se u jednu mrlju sa brojem mesta; približavanjem se razdvajaju.
 */
import L from 'leaflet';
import { oblikMrlje, pokaziPrelaskom, prorediOznake, uJezgru, ZNAK } from './stara-karta';

export type Vrsta = keyof typeof ZNAK;
export interface TackaPesnika {
  id: string;
  naziv: string;
  lat: number;
  lon: number;
  vrste: Vrsta[];
  /** „рођен 1813“, „умро 1851“ ili oba. */
  zivot: string;
  /** Opis uz pesme („у 3 песме“); prazno ako ga pesme ne pominju. */
  uPesmama: string;
  /** Broj pesama koje pominju mesto. */
  pesama: number;
}
/** Deo karte koji nije pokriven karticom, u pikselima. */
export interface Slobodno {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Mesta iz pesama bliža od ovoliko piksela spajaju se. */
const SPAJANJE = 46;
/** Rođenje i smrt se na umanjenoj karti razmaknu bar ovoliko, da se put života vidi. */
const RAZMAK_ZIVOTA = 76;
/** Najmanji razmak mrlje iz pesama od znaka rođenja ili smrti. */
const RAZMAK_ZNAKA = 40;
const NAJVECI_ZUM = 10;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const jeZivot = (t: TackaPesnika) => t.vrste.includes('rodjenje') || t.vrste.includes('smrt');

/** Tačka duži a–b najbliža tački p. */
function najblizaNaDuzi(p: L.Point, a: L.Point, b: L.Point): L.Point {
  const d = b.subtract(a);
  const duz = d.x * d.x + d.y * d.y;
  const u = duz ? Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / duz)) : 0;
  return a.add(d.multiplyBy(u));
}

export function kartaPesnika(mapa: L.Map, opcije: { slobodno: () => Slobodno; naKlik?: (id: string) => void }) {
  const putevi = L.layerGroup().addTo(mapa);
  const sloj = L.layerGroup().addTo(mapa);
  let tacke: TackaPesnika[] = [];
  let boja = '#c4a04e';
  let izdvojeno: string | null = null;
  let redom: L.Marker[] = [];
  let zivotni = new Set<L.Marker>();
  let lukPuta: L.LatLng[] = [];

  /** Meko odguruje tačku p od tačke q na najmanji razmak; iz istog mesta kreće u zadatom pravcu. */
  function odgurni(p: L.Point, q: L.Point, razmak: number, pravac: L.Point): L.Point {
    const r = p.distanceTo(q);
    if (r >= razmak) return p;
    const s = r < 1 ? pravac : p.subtract(q).divideBy(r);
    return q.add(s.multiplyBy(razmak));
  }

  function crtaj() {
    sloj.clearLayers();
    putevi.clearLayers();
    redom = [];
    zivotni = new Set();
    lukPuta = [];
    if (!tacke.length) return;
    const z = mapa.getZoom();
    const tacka = (t: TackaPesnika) => mapa.project([t.lat, t.lon], z);

    /* Rođenje i smrt */
    const zivot = tacke.filter(jeZivot).map((t) => ({ t, p: tacka(t) }));
    const rod = zivot.find((x) => x.t.vrste.includes('rodjenje'));
    const smrt = zivot.find((x) => x.t.vrste.includes('smrt'));
    const put = !!rod && !!smrt && rod !== smrt;
    if (put) {
      const r = rod.p.distanceTo(smrt.p);
      // Na karti sveta znaci samo stoje jedan do drugog, da ne odu predaleko od pravog mesta.
      const najmanje = z >= 7 ? RAZMAK_ZIVOTA : z >= 5 ? 60 : 42;
      if (r < najmanje) {
        const sredina = rod.p.add(smrt.p).divideBy(2);
        const s = (r < 1 ? L.point(1, 0) : smrt.p.subtract(rod.p).divideBy(r)).multiplyBy(najmanje / 2);
        rod.p = sredina.subtract(s);
        smrt.p = sredina.add(s);
      }
    }

    /* Mesta iz pesama: vodi ono sa najviše pesama (izdvojeno mesto ima prednost) */
    const grupe: { clanovi: TackaPesnika[]; t: L.Point; p: L.Point }[] = [];
    const izPesama = tacke.filter((t) => t.pesama).sort((a, b) => Number(b.id === izdvojeno) - Number(a.id === izdvojeno) || b.pesama - a.pesama);
    for (const x of izPesama) {
      const t = tacka(x);
      const g = grupe.find((q) => q.t.distanceTo(t) < SPAJANJE);
      if (g) g.clanovi.push(x);
      else grupe.push({ clanovi: [x], t, p: t });
    }
    // Mrlje se sklanjaju sa znakova rođenja i smrti, sa kratkog puta života i jedna sa druge.
    const kratakPut = put && rod.p.distanceTo(smrt.p) < 160;
    for (let krug = 0; krug < 24; krug++) {
      grupe.forEach((g, i) => {
        const ugao = (i * 2.4) + 1.57;
        const pravac = L.point(Math.cos(ugao), Math.sin(ugao));
        grupe.forEach((q) => {
          if (q !== g) g.p = odgurni(g.p, q.p, 34, pravac);
        });
        if (kratakPut) g.p = odgurni(g.p, najblizaNaDuzi(g.p, rod.p, smrt.p), 32, pravac);
        for (const x of zivot) g.p = odgurni(g.p, x.p, RAZMAK_ZNAKA, pravac);
      });
    }

    const oznaka = (p: L.Point, html: string, r: number, ime: string, opis: string, aria: string, ids: string[], naKlik: () => void, zivotna: boolean) => {
      const v = Math.max(r, 32);
      const mk = L.marker(mapa.unproject(p, z), {
        icon: L.divIcon({ className: 'mesto-ikona', html, iconSize: [v, v], iconAnchor: [v / 2, v / 2] }),
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: zivotna ? 1000 : 0,
      });
      mk.bindTooltip(esc(ime) + (opis ? ` <span class="vrsta">· ${esc(opis)}</span>` : ''), { permanent: true, direction: 'right', offset: [r / 2, 0], className: 'mesto-oznaka' });
      mk.on('click', naKlik);
      mk.addTo(sloj);
      pokaziPrelaskom(mk);
      mk.getElement()?.setAttribute('aria-label', aria);
      if (izdvojeno && ids.includes(izdvojeno)) redom.unshift(mk);
      else redom.push(mk);
      if (zivotna) zivotni.add(mk);
    };
    const mrlja = (r: number, klasa: string, id: string, sadrzaj: string) =>
      `<span class="krug pesnik-tacka ${klasa}" style="--boja-epohe:${boja};--oblik:${oblikMrlje(id)};width:${r}px;height:${Math.round(r * 0.88)}px">${sadrzaj}</span>`;

    for (const { t, p } of zivot) {
      const znaci = t.vrste.filter((v) => v !== 'pesma').map((v) => `<span class="pz pz-${v}">${ZNAK[v]}</span>`).join('');
      const r = t.vrste.includes('rodjenje') && t.vrste.includes('smrt') ? 46 : 36;
      oznaka(p, mrlja(r, `glavno${t.id === izdvojeno ? ' izabran' : ''}`, t.id, `<span class="pt-znaci">${znaci}</span>`), r, t.naziv, t.zivot, `${t.naziv}: ${t.zivot}`, [], () => opcije.naKlik?.(t.id), true);
    }

    for (const g of grupe) {
      const n = g.clanovi.length;
      const [vodja] = g.clanovi;
      const nerazdvojivo = razdvajanje(g.clanovi) > NAJVECI_ZUM;
      const r = n > 1 ? Math.min(44, 30 + 2 * n) : 28;
      const sadrzaj = n > 1 ? `<b>${n}</b>` : `<span class="pt-znaci"><span class="pz pz-pesma">${ZNAK.pesma}</span></span>`;
      const svaImena = g.clanovi.map((x) => x.naziv).join(', ');
      const ime = n === 1 || (n === 2 && svaImena.length <= 26) || (n === 3 && nerazdvojivo) ? svaImena : `${vodja.naziv} и још ${n - 1}`;
      // Mesto koje je i zavičaj ima dve oznake, pa uz ovu uvek piše da je iz pesama.
      const opis = n === 1 && (jeZivot(vodja) || tacke.length <= 6) ? vodja.uPesmama : '';
      const ids = g.clanovi.map((x) => x.id);
      oznaka(
        g.p,
        mrlja(r, `${n > 1 ? 'zbir' : ''}${izdvojeno && ids.includes(izdvojeno) ? ' izabran' : ''}`, vodja.id, sadrzaj),
        r,
        ime,
        opis,
        n === 1 ? `${vodja.naziv}: ${vodja.uPesmama}` : `Места из песама: ${g.clanovi.map((x) => x.naziv).join(', ')}`,
        ids,
        () => {
          if (n > 1 && !nerazdvojivo && z < NAJVECI_ZUM) priblizi(g.clanovi);
          else opcije.naKlik?.(vodja.id);
        },
        false,
      );
    }

    if (put) crtajPut(rod.p, smrt.p, z);
    imena();
  }

  /** Zum na kome se bar jedno mesto odvaja od vodećeg. */
  function razdvajanje(clanovi: TackaPesnika[]): number {
    const [a, ...ostali] = clanovi;
    const najdalje = Math.max(0, ...ostali.map((b) => mapa.project([a.lat, a.lon], 0).distanceTo(mapa.project([b.lat, b.lon], 0))));
    return najdalje ? Math.log2(SPAJANJE / najdalje) : Infinity;
  }

  /** Put života: luk od rođenja do smrti, sa svetlom podlogom i strelicom na sredini. */
  function crtajPut(a: L.Point, b: L.Point, z: number) {
    const d = b.subtract(a);
    const duzina = a.distanceTo(b);
    const savijanje = Math.min(duzina * 0.14, 70) * (d.x >= 0 ? -1 : 1);
    const n = L.point(-d.y, d.x).divideBy(duzina);
    // Luk se uvek izvija nagore, od gužve ispod.
    const vrh = a.add(b).divideBy(2).subtract(n.multiplyBy(savijanje * 2 * Math.sign(n.y || 1) * (d.x >= 0 ? -1 : 1)));
    const naLuku = (u: number) => a.multiplyBy((1 - u) ** 2).add(vrh.multiplyBy(2 * u * (1 - u))).add(b.multiplyBy(u * u));
    const luk = Array.from({ length: 33 }, (_, i) => mapa.unproject(naLuku(i / 32), z));
    const linija = (tacke: L.LatLng[], className: string) => L.polyline(tacke, { className, interactive: false, smoothFactor: 0 }).addTo(putevi);
    lukPuta = luk;
    linija(luk, 'put-podloga');
    linija(luk, 'put');
    const s = naLuku(0.5);
    const smer = d.divideBy(duzina);
    const popreko = L.point(-smer.y, smer.x);
    const k = duzina < 110 ? 6 : 9;
    const krilo = (strana: number) => mapa.unproject(s.subtract(smer.multiplyBy(k)).add(popreko.multiplyBy(k * 0.8 * strana)), z);
    linija([krilo(1), mapa.unproject(s.add(smer.multiplyBy(k * 0.7)), z), krilo(-1)], 'put-vrh');
  }

  function imena() {
    if (redom.length) prorediOznake(mapa, [...redom].sort((a, b) => Number(zivotni.has(b)) - Number(zivotni.has(a))), zivotni, lukPuta);
  }

  const okvir = (lista: TackaPesnika[]) => L.latLngBounds(lista.map((t) => [t.lat, t.lon] as [number, number]));
  /** Postavlja kartu tako da okvir stane u slobodan deo (ne ispod kartice). */
  function uSlobodno(b: L.LatLngBounds, najvise: number, animacija: boolean) {
    const s = opcije.slobodno();
    const vel = mapa.getSize();
    const ivica = Math.min(70, (s.x1 - s.x0) * 0.14, (s.y1 - s.y0) * 0.18);
    mapa.fitBounds(b, {
      paddingTopLeft: [s.x0 + ivica, s.y0 + ivica],
      paddingBottomRight: [vel.x - s.x1 + ivica * 1.4, vel.y - s.y1 + ivica],
      maxZoom: najvise,
      animate: animacija,
    });
  }

  function priblizi(lista: TackaPesnika[]) {
    const pre = mapa.getZoom();
    uSlobodno(okvir(lista), NAJVECI_ZUM, false);
    // Približavanje mora bar nešto da razdvoji.
    const treba = Math.min(NAJVECI_ZUM, Math.max(pre + 1, Math.ceil(razdvajanje(lista) * 4) / 4));
    if (mapa.getZoom() < treba) mapa.setZoom(treba, { animate: false });
  }

  const uVidu = (t: TackaPesnika) => {
    const s = opcije.slobodno();
    const p = mapa.latLngToContainerPoint([t.lat, t.lon]);
    return p.x >= s.x0 && p.x <= s.x1 && p.y >= s.y0 && p.y <= s.y1;
  };

  /**
   * Početni pogled: zavičaj, mesto smrti i mesta iz pesama na Balkanu; daleka mesta (Пекинг, Нил) ostaju van.
   * Ako su rođenje i smrt blizu, približi se dokle god većina mesta ostaje u vidu.
   */
  function prilagodi() {
    if (!tacke.length) return;
    const blize = tacke.filter((t) => jeZivot(t) || uJezgru(t.lat, t.lon));
    const lista = blize.length ? blize : tacke;
    uSlobodno(okvir(lista), lista.length === 1 ? 8 : 9, false);
    const zivot = tacke.filter(jeZivot);
    if (zivot.length < 2) return;
    // Preko okeana (Гери, Вашингтон) na telefonu ne staje sve: tada ostaje zavičaj, a smrt je naznačena na ivici.
    if (!zivot.every(uVidu)) {
      uSlobodno(okvir(lista.filter((t) => !t.vrste.includes('smrt') || t.vrste.includes('rodjenje'))), 9, false);
      return;
    }
    const razmak = (z: number) => mapa.project([zivot[0].lat, zivot[0].lon], z).distanceTo(mapa.project([zivot[1].lat, zivot[1].lon], z));
    const osnovni = mapa.getZoom();
    const cilj = Math.min(9, Math.ceil(Math.log2((RAZMAK_ZIVOTA * 1.3) / razmak(0)) * 4) / 4);
    for (let z = cilj; z > osnovni; z -= 0.5) {
      uSlobodno(okvir(zivot), z, false);
      if (lista.filter(uVidu).length >= lista.length * 0.75) return;
    }
    uSlobodno(okvir(lista), 9, false);
  }

  mapa.on('zoomend', crtaj);
  mapa.on('moveend', imena);

  return {
    postavi(nove: TackaPesnika[], novaBoja: string, pogled: boolean) {
      tacke = nove;
      boja = novaBoja;
      izdvojeno = null;
      if (pogled) prilagodi();
      crtaj();
    },
    ocisti() {
      tacke = [];
      crtaj();
    },
    /** Dovodi mesto u vidljivi deo karte i ističe ga. */
    pokazi(id: string) {
      const t = tacke.find((x) => x.id === id);
      if (!t) return;
      izdvojeno = id;
      uSlobodno(okvir([t]), Math.max(mapa.getZoom(), 8), false);
      crtaj();
    },
    istakni(id: string | null) {
      izdvojeno = id;
      crtaj();
    },
    /** Udaljava kartu dok sva mesta ne stanu. */
    prikaziSve() {
      uSlobodno(okvir(tacke), 9, false);
    },
    vanVida: () => tacke.filter((t) => !uVidu(t)),
  };
}

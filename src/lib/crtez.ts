import type { Motiv } from '../components/Crtez.astro';

/** Motiv crteža za pesmu, po njenoj prvoj (glavnoj) temi. */
const PO_TEMI: Record<string, Motiv> = {
  ljubav: 'grana',
  'otadzbina-i-istorija': 'manastir',
  'rat-i-stradanje': 'manastir',
  'priroda-i-godisnja-doba': 'pejzaz',
  'noc-san-i-secanje': 'pejzaz',
  'smrt-i-prolaznost': 'sat',
  'bog-i-vera': 'manastir',
  'smisao-zivota-i-sudbina': 'sat',
  'drustvo-i-vlast': 'pero',
  'porodica-i-dom': 'grana',
  'zavicaj-i-tudjina': 'pejzaz',
  'umetnost-i-lepota': 'lira',
  'mladost-i-drustvo': 'grana',
};

export function motivPesme(temaId: string | undefined): Motiv {
  return (temaId && PO_TEMI[temaId]) || 'pero';
}

# Lighthouse — телефон (2026-12-14)

Мерење објављеног сајта као на телефону (Lighthouse 12, симулирана спора мрежа и процесор). Циљ: брзина и приступачност бар 90.

| Страница | Брзина | Приступачност | Добра пракса | SEO |
|---|---|---|---|---|
| /Srpski-pesnici/kviz/ | 93 | 100 | 100 | 100 |
| /Srpski-pesnici/linija/ | 99 | 100 | 100 | 100 |
| /Srpski-pesnici/mapa/ | 83 | 97 | 96 | 100 |
| /Srpski-pesnici/pesme/milan-rakic/simonida/ | 100 | 100 | 100 | 100 |
| /Srpski-pesnici/pesme/ | 98 | 100 | 100 | 100 |
| /Srpski-pesnici/pesnici/milan-rakic/ | 100 | 100 | 100 | 100 |
| /Srpski-pesnici/ | 100 | 100 | 100 | 100 |
| /Srpski-pesnici/teme/ | 100 | 100 | 100 | 100 |

## Ставке које нису прошле

- /Srpski-pesnici/kviz/ · Брзина: Cumulative Layout Shift (0.164)
  - {"cumulativeLayoutShiftMainFrame":0.1638313383161862,"newEngineResultDiffered":false}
- /Srpski-pesnici/mapa/ · Брзина: Largest Contentful Paint (4.5 s)
- /Srpski-pesnici/mapa/ · Приступачност: Touch targets do not have sufficient size or spacing.
  - <div class="leaflet-marker-icon mesto-ikona leaflet-zoom-animated leaflet-interactive" tabindex="0" role="button" style="margin-left: -14px; margin-top: -14px; 
  - <div class="leaflet-marker-icon mesto-ikona leaflet-zoom-animated leaflet-interactive" tabindex="0" role="button" style="margin-left: -14px; margin-top: -14px; 
  - <div class="leaflet-marker-icon mesto-ikona leaflet-zoom-animated leaflet-interactive" tabindex="0" role="button" style="margin-left: -14px; margin-top: -14px; 
  - <div class="leaflet-marker-icon mesto-ikona leaflet-zoom-animated leaflet-interactive" tabindex="0" role="button" style="margin-left: -14px; margin-top: -14px; 
- /Srpski-pesnici/mapa/ · Добра пракса: Serves images with low resolution
  - <img alt="" src="https://tile.openstreetmap.org/6/34/22.png" class="leaflet-tile leaflet-tile-loaded" style="width: 256px; height: 256px; transform: translate3d
  - <img alt="" src="https://tile.openstreetmap.org/6/34/23.png" class="leaflet-tile leaflet-tile-loaded" style="width: 256px; height: 256px; transform: translate3d
  - <img alt="" src="https://tile.openstreetmap.org/6/34/24.png" class="leaflet-tile leaflet-tile-loaded" style="width: 256px; height: 256px; transform: translate3d
  - <img alt="" src="https://tile.openstreetmap.org/6/35/22.png" class="leaflet-tile leaflet-tile-loaded" style="width: 256px; height: 256px; transform: translate3d

## Детаљи (LCP елемент и фазе, CLS, величина)

- /Srpski-pesnici/kviz/: LCP 0.9 s, CLS 0.164, укупно 182 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/linija/: LCP 1.2 s, CLS 0.054, укупно 209 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/mapa/: LCP 4.5 s, CLS 0.051, укупно 577 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/pesme/milan-rakic/simonida/: LCP 0.8 s, CLS 0.001, укупно 140 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/pesme/: LCP 2.1 s, CLS 0.005, укупно 285 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/pesnici/milan-rakic/: LCP 1.1 s, CLS 0.003, укупно 454 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/: LCP 0.9 s, CLS 0.042, укупно 213 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe
- /Srpski-pesnici/teme/: LCP 1.0 s, CLS 0.03, укупно 212 KB
  - {"type":"table","headings":[{"key":"node","valueType":"node","label":"Element"}],"items":[{"node":{"type":"node","lhId":
  - {"type":"table","headings":[{"key":"phase","valueType":"text","label":"Phase"},{"key":"percent","valueType":"text","labe

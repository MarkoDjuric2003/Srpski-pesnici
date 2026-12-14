# Рад без интернета (PWA) — провера 2026-12-14

Аутоматска провера у Chromium-у (Playwright), на објављеном сајту, као телефон.

| | Провера | Детаљ |
|---|---|---|
| ✔ | Service worker је активан | https://markodjuric2003.github.io/Srpski-pesnici/sw.js |
| ✔ | Сајт сачуван на уређају | 305 фајлова у кешу |
| ✔ | Манифест (инсталација на телефон) | Српска поезија од барока до авангарде; иконица: 3; display: standalone |
| ✔ | Без интернета: страница песме са текстом | /pesme/milan-rakic/simonida/ |
| ✘ | Без интернета: претрага по стиху | /pesme/?q=sumorno — Error: page.goto: net::ERR_INTERNET_DISCONNECTED at https://markodjuric2003.github.io/Srpski-pesnici/pesme/?q=sumorno
Ca |
| ✘ | Без интернета: временска линија | /linija/ — Error: page.goto: Navigation to "https://markodjuric2003.github.io/Srpski-pesnici/linija/" is interrupted by another nav |
| ✘ | Без интернета: квиз (питања учитана) | /kviz/ — Error: page.goto: Navigation to "https://markodjuric2003.github.io/Srpski-pesnici/kviz/" is interrupted by another navig |
| ✘ | Без интернета: списак песника | /pesnici/ — Error: page.goto: Navigation to "https://markodjuric2003.github.io/Srpski-pesnici/pesnici/" is interrupted by another na |
| ✘ | Без интернета: непозната страница → порука | /ne-postoji-ova-strana/ — Error: page.goto: net::ERR_INTERNET_DISCONNECTED at https://markodjuric2003.github.io/Srpski-pesnici/ne-postoji-ova-stra |

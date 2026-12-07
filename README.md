# Портфолио bananomonkey

Сайт-портфолио веб-разработчика: лендинги, сайты для бизнеса и Telegram-боты.
Лендинг от 10 000 ₽, дизайн и разработка без посредников.

- Сайт: <https://bananomonkey.github.io/>
- Telegram: <https://t.me/Sniri>
- GitHub: <https://github.com/bananomonkey>

## Структура

- `index.html` — главная страница;
- `assets/` — стили, скрипты, аватар и превью работ;
- `demos/coffee-flowers/` — сайт кофейни «Кофе & Цветы» (React, статическая сборка);
- `demos/site-03/` — лендинг кофейни «Арома» (HTML/CSS/JS);
- `demos/site-01/` — каталог магазина робототехники (экспорт Next.js);
- `projects/site-02/` — исходники Coffee & Flowers;
- `.nojekyll` — отключает Jekyll на GitHub Pages.

## Локальный просмотр

```bash
python3 -m http.server 8000
```

Открыть <http://localhost:8000/>. Все демо открываются по ссылкам из папок с работами.

## Публикация

GitHub Pages, legacy-деплой из ветки `main`, папка `/`.
Сайт открывается по адресу `https://bananomonkey.github.io/`.

## Проекты

- [Кофе & Цветы](https://bananomonkey.github.io/demos/coffee-flowers/) — сайт кофейни на React;
- [Арома](https://bananomonkey.github.io/demos/site-03/) — лендинг кофейни;
- [Робототехника](https://bananomonkey.github.io/demos/site-01/) — интернет-магазин;
- [telegram-shop-bot](https://github.com/bananomonkey/telegram-shop-bot) — бот для заказов и статусов.

## Благодарности

Лендинг в `demos/site-03/` — адаптация открытого шаблона
[coffee-shop-3_ui](https://github.com/ValentinMadiot/coffee-shop-3_ui)
(HTML/CSS/JS, Swiper, ScrollReveal, Remix Icons).

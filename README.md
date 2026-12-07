# Портфолио bananamonkey

Одностраничный сайт-портфолио DevOps-инженера: инфраструктура, CI/CD,
Kubernetes, observability и несколько живых проектов.

- Сайт: <https://bananamonkey.github.io/portfolio/>
- GitHub: <https://github.com/bananamonkey>

## Структура

- `index.html` — главная страница портфолио;
- `assets/` — стили, скрипты, аватар и обложки проектов;
- `demos/site-01/` — архив интернет-магазина робототехники (статический экспорт Next.js);
- `demos/site-03/` — русская адаптация лендинга кофейни «Арома»;
- `projects/site-02/` — исходники Next.js-проекта Coffee & Flowers;
- `.nojekyll` — отключает Jekyll на GitHub Pages.

## Локальный просмотр

```bash
python3 -m http.server 8000
```

Открыть <http://localhost:8000/>. Демо — по ссылкам из карточек проектов.

## Публикация

GitHub Pages, legacy-деплой из ветки `main`, папка `/`.
Сайт открывается по адресу `https://bananamonkey.github.io/portfolio/`.

## Демо

- `demos/site-03/` — кофейня «Арома», русская версия;
- `demos/site-01/` — каталог робототехники;
- `projects/site-02/` — исходники Coffee & Flowers (Next.js + Prisma).

## Благодарности

Лендинг кофейни в `demos/site-03/` — адаптация открытого шаблона
[coffee-shop-3_ui](https://github.com/ValentinMadiot/coffee-shop-3_ui)
(HTML/CSS/JS, Swiper, ScrollReveal, Remix Icons).

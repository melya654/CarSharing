# AUTOM: прокат і каршерінг авто

Дипломна робота, ВСП Івано-Франківський фаховий коледж, група 31-КН.
Варіант 17 «Автосалон / прокат авто»: каталог авто з фільтром за кількома параметрами і порівнянням, сторінка авто, бронювання, власний REST API.

## Можливості

- Автопарк на 19 авто п'яти класів: економ, комфорт, бізнес, преміум, мінівени (джерела фото: [docs/PHOTO-CREDITS.md](docs/PHOTO-CREDITS.md))
- Каталог з фільтрами (клас, кузов, пальне, КПП, ціна, наявність), пошуком і сортуванням; порівняння до 3 авто
- **Калькулятор вартості**: дати й час «від–до», автоматичний вибір погодинного чи добового тарифу,
  знижки за тривалість (4+ / 10+ / 26+ діб), рання бронь, промокоди
- **Подача авто**: по Івано-Франківську безкоштовно, по області за кілометри від Івано-Франківська (42 грн/км, тариф і відстані в `pricing.json`)
- **Додаткові опції**: дитяче крісло, GPS, водій, повне страхування (менша застава)
- **Заявки зберігаються** з номером AUT-XXXX і статусами «нова → підтверджена → видано → завершена / скасована»;
  сервер сам перераховує ціну і не дає забронювати авто на зайняті дати
- **Статус заявки** за номером і телефоном, «мої заявки» з цього пристрою
- **Відгуки з рейтингом**: тільки після завершеної оренди, з модерацією
- **Умови оренди і FAQ** (вік, документи, застава, страховка, пробіг, скасування)
- Блок довіри, акції, бейджі на картках, кнопка Telegram / Viber
- **Адмінка** з входом за токеном: заявки зі статистикою, автопарк (додати, редагувати, видалити), модерація відгуків
- Telegram-сповіщення адміну про нові заявки (необов'язково)
- PWA, темна і світла тема, доступність (WCAG AA), SEO (JSON-LD Product, AggregateRating, FAQPage)

## Посилання

- Сайт: https://carsharing-green.vercel.app/
- Репозиторій: https://github.com/melya654/CarSharing
- Figma (практика): https://www.figma.com/design/Ly1kO2Aacn6sai12bjHF3c/нп
- Figma (лендінг з практичних): https://www.figma.com/design/21qgQXsHzVqehUcnhd26Uz/melnik-zvit

## Оформлення

- Палітра «Карпати»: хвойний майже чорний фон (у світлій темі пісочний, без чистого білого), панелі пісок і шавлія, смерекова темна панель, мідний акцент для кнопок дії. Без градієнтів, розмиття і неону.
- Шрифти: Unbounded (заголовки) і Commissioner (текст), локальні підмножини з фіксованою товщиною в `client/src/assets/fonts`.
- Великі заокруглені панелі, кнопки-«пігулки», власні прості піктограми (без бібліотек іконок).
- Головна: перший екран з двох панелей, плитки класів авто, підбір авто за кількістю людей і типом поїздки, схема подачі по області, картка офісу з копіюванням адреси.
- Стилі: `index.css` (токени тем), `app.css` (компоненти), `design.css` (оформлення).

## Стек

- Клієнт: React 19, Vite, React Router, CSS custom properties (токени з Figma), mobile-first
- Сервер: Node.js 22.12+, Express 5, cors, dotenv, дані в JSON (fs/promises, атомарний запис)
- Тести: Vitest, React Testing Library (клієнт), node:test (API)
- PWA: manifest, service worker, офлайн-сторінка
- Деплой: Vercel (автодеплой з main)

## Скриншоти

| Головна | Каталог з порівнянням | Порівняння (360 px) |
|---|---|---|
| ![Головна](docs/screenshots/home-1280-dark.png) | ![Каталог](docs/screenshots/catalog-compare.png) | ![Порівняння](docs/screenshots/compare-360-dark.png) |

## Локальний запуск

```bash
# 1. API
cd server
npm install
cp .env.example .env      # задайте ADMIN_TOKEN для адмінки
npm start                 # http://localhost:3000
npm test                  # тести API

# 2. Клієнт (в іншому терміналі)
cd client
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:3000
npm run dev               # http://localhost:5173

# тести і збірка
npm test
npm run build
```

Без `VITE_API_URL` клієнт бере дані з `client/public/*.json`, тому сайт працює і на статичному хостингу. У такому демо-режимі ціна рахується, але заявки не зберігаються (сайт про це пише). Щоб заявки зберігались, задеплойте API (`render.yaml`) і вкажіть його адресу у `VITE_API_URL` на Vercel.

Адмінка: `/admin`, вхід за значенням `ADMIN_TOKEN` з `server/.env`.

## Структура

```
client/                 React-застосунок (Vite)
  src/components/       Header, Footer, Button, ThemeToggle, CarCard, CarList, Filters,
                        CompareBar, Modal, BookingForm, PriceSummary, Rating,
                        TrustBlock, Messengers, Loader
  src/pages/            Home, Catalog, CarDetails, Compare, Contacts, Terms,
                        BookingStatus, Admin, NotFound
  src/hooks/            useFetch, useCompare, useReviews
  src/utils/            filterCars, pricing, validation, useTitle
  src/tests/            тести Vitest
  public/               cars.json, pricing.json, reviews.json, зображення, manifest, sw.js,
                        robots.txt, sitemap.xml
server/                 Express API
  data/                 cars.json, pricing.json, reviews.json, bookings.json (не в git)
  lib/pricing.mjs       розрахунок ціни (копія client/src/utils/pricing.js)
  tests/                тести API
docs/                   TZ, UX, API, AI, AUDIT, Lighthouse-звіти, Postman
index.html, script.js   статична версія з практичних (HTML/CSS/JS)
portfolio-react/        перша React-версія з практичних
```

## Дерево компонентів

```
App
├── Header
│   └── ThemeToggle
├── Routes
│   ├── Home ── CarList ── CarCard
│   ├── Catalog ── Filters, CarList ── CarCard
│   ├── CarDetails
│   ├── Compare
│   ├── Contacts ── BookingForm ── PriceSummary, Modal
│   ├── Terms
│   ├── BookingStatus ── StatusCard, ReviewForm
│   ├── Admin ── Bookings, Cars, Reviews
│   └── NotFound
├── CompareBar
├── Messengers
└── Footer
```

## Документація

- [docs/TZ.md](docs/TZ.md): технічне завдання
- [docs/UX.md](docs/UX.md): персони, user stories, дизайн-система, промпти
- [docs/API.md](docs/API.md): ендпоінти
- [docs/AUDIT.md](docs/AUDIT.md): Lighthouse до/після, чек-лист, тести
- [docs/AI.md](docs/AI.md): як використовував AI

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
// Той самий модуль розрахунку ціни, що й на клієнті (Node 22.12+ вміє require для ES-модулів)
const { calcPrice, checkPromo, overlaps, parseDate } = require('./lib/pricing.mjs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA = name => path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), name);

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

// Логування запитів: метод, адреса, статус і час відповіді
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

// ===== Робота з JSON-файлами =====
async function readJson(name, fallback = []) {
  try {
    return JSON.parse(await fs.readFile(DATA(name), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}
async function writeJson(name, data) {
  // спершу пишемо в тимчасовий файл, потім перейменовуємо, щоб не зіпсувати дані при збої
  const tmp = DATA(name) + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, DATA(name));
}
// Черга записів: два запити не перезапишуть дані один одного
let queue = Promise.resolve();
const exclusive = fn => (queue = queue.then(fn, fn));

const readCars = () => readJson('cars.json');

// ===== Доступ до адмінки: токен у заголовку X-Admin-Token =====
function isAdmin(req) {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return false;
  const given = Buffer.from(String(req.get('x-admin-token') || ''));
  const expected = Buffer.from(token);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
function requireAdmin(req, res, next) {
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'Адмінку вимкнено: на сервері не задано ADMIN_TOKEN' });
  if (!isAdmin(req)) {
    return res.status(401).json({ error: 'Невірний токен адміністратора' });
  }
  next();
}

app.get('/api/admin/check', requireAdmin, (req, res) => res.json({ ok: true }));

// ===== Перевірки =====
const CAR_CLASSES = ['Економ', 'Комфорт', 'Бізнес', 'Преміум', 'Мінівен'];

function validateCar(body = {}, partial = false) {
  const errors = {};
  const need = field => !partial || body[field] !== undefined;
  if (need('title') && String(body.title || '').trim().length < 2) errors.title = 'Назва щонайменше 2 символи';
  if (need('brand') && !String(body.brand || '').trim()) errors.brand = 'Вкажіть марку';
  if (need('year') && !(Number(body.year) >= 1990 && Number(body.year) <= new Date().getFullYear()))
    errors.year = 'Рік від 1990 до поточного';
  if (need('pricePerDay') && !(Number(body.pricePerDay) > 0)) errors.pricePerDay = 'Ціна має бути більшою за 0';
  if (body.pricePerHour !== undefined && body.pricePerHour !== '' && !(Number(body.pricePerHour) > 0))
    errors.pricePerHour = 'Ціна за годину має бути більшою за 0';
  if (need('available') && !(Number.isInteger(Number(body.available)) && Number(body.available) >= 0))
    errors.available = 'Кількість має бути цілим числом від 0';
  if (body.carClass !== undefined && body.carClass !== '' && !CAR_CLASSES.includes(body.carClass))
    errors.carClass = `Клас: ${CAR_CLASSES.join(', ')}`;
  return errors;
}

const NUMERIC = ['year', 'pricePerDay', 'pricePerHour', 'deposit', 'available', 'seats', 'power'];
function normalizeCar(body) {
  const car = { ...body };
  for (const k of NUMERIC) if (car[k] !== undefined && car[k] !== '') car[k] = Number(car[k]);
  for (const k of Object.keys(car)) if (car[k] === '') delete car[k];
  return car;
}

// Клієнтській валідації довіряти не можна, тому все перевіряємо ще раз
function validateCustomer(body = {}) {
  const errors = {};
  if (String(body.name || '').trim().length < 2) errors.name = "Ім'я має містити щонайменше 2 символи";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email || '').trim())) errors.email = 'Некоректний email';
  if (!/^\+380\d{9}$/.test(String(body.phone || '').trim())) errors.phone = 'Телефон у форматі +380XXXXXXXXX';
  if (body.agree !== true) errors.agree = 'Потрібна згода на обробку даних';
  return errors;
}

// Статуси заявки і дозволені переходи між ними
const STATUSES = {
  new: 'Нова',
  confirmed: 'Підтверджена',
  active: 'Авто видано',
  completed: 'Завершена',
  cancelled: 'Скасована',
};
const TRANSITIONS = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['active', 'cancelled'],
  active: ['completed'],
  completed: [],
  cancelled: [],
};
// Заявки, які займають авто на свої дати
const BLOCKING = ['new', 'confirmed', 'active'];

// Чи є вільна машина цієї моделі на ці дати (у моделі може бути кілька однакових авто)
function isFree(car, bookings, start, end, ignoreId) {
  const busy = bookings.filter(b => b.carId === car.id && b.id !== ignoreId && BLOCKING.includes(b.status)
    && overlaps(start, end, b.start, b.end));
  return busy.length < car.available;
}

// Сповіщення адміну в Telegram (якщо задано токен бота і чат)
async function notifyTelegram(text) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!token || !chat) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text }),
    });
  } catch (err) {
    console.error('Telegram недоступний:', err.message);
  }
}

// ===== CRUD для авто =====
app.get('/api/cars', async (req, res, next) => {
  try {
    res.json(await readCars());
  } catch (err) { next(err); }
});

app.get('/api/cars/:id', async (req, res, next) => {
  try {
    const car = (await readCars()).find(c => c.id === Number(req.params.id));
    if (!car) return res.status(404).json({ error: 'Авто не знайдено' });
    res.json(car);
  } catch (err) { next(err); }
});

// Зайняті інтервали авто (без персональних даних), для календаря на сторінці авто
app.get('/api/cars/:id/busy', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const car = (await readCars()).find(c => c.id === id);
    if (!car) return res.status(404).json({ error: 'Авто не знайдено' });
    const now = new Date();
    const busy = (await readJson('bookings.json'))
      .filter(b => b.carId === id && BLOCKING.includes(b.status) && new Date(b.end) > now)
      .map(b => ({ start: b.start, end: b.end }))
      .sort((a, b) => new Date(a.start) - new Date(b.start));
    res.json({ available: car.available, busy });
  } catch (err) { next(err); }
});

app.post('/api/cars', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const errors = validateCar(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ errors });
    const cars = await readCars();
    const car = {
      body: 'Седан', fuel: 'Бензин', transmission: 'Механіка', seats: 5, power: 100,
      image: 'images/skoda-octavia.webp', alt: req.body.title,
      ...normalizeCar(req.body),
      id: Math.max(0, ...cars.map(c => c.id)) + 1,
    };
    cars.push(car);
    await writeJson('cars.json', cars);
    res.status(201).json(car);
  } catch (err) { next(err); }
}));

app.put('/api/cars/:id', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const errors = validateCar(req.body, true);
    if (Object.keys(errors).length) return res.status(400).json({ errors });
    const cars = await readCars();
    const index = cars.findIndex(c => c.id === Number(req.params.id));
    if (index === -1) return res.status(404).json({ error: 'Авто не знайдено' });
    cars[index] = { ...cars[index], ...normalizeCar(req.body), id: cars[index].id };
    await writeJson('cars.json', cars);
    res.json(cars[index]);
  } catch (err) { next(err); }
}));

app.delete('/api/cars/:id', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const cars = await readCars();
    const rest = cars.filter(c => c.id !== Number(req.params.id));
    if (rest.length === cars.length) return res.status(404).json({ error: 'Авто не знайдено' });
    await writeJson('cars.json', rest);
    res.status(204).end();
  } catch (err) { next(err); }
}));

// ===== Тарифи і промокоди =====
// Промокоди не віддаємо списком, тільки перевіряємо по одному
app.get('/api/pricing', async (req, res, next) => {
  try {
    const { promos, ...pricing } = await readJson('pricing.json', {});
    res.json(pricing);
  } catch (err) { next(err); }
});

app.get('/api/promos/:code', async (req, res, next) => {
  try {
    const { promos = [] } = await readJson('pricing.json', {});
    const promo = promos.find(p => p.code === String(req.params.code).trim().toUpperCase());
    if (!promo) return res.status(404).json({ error: 'Промокод не знайдено' });
    const check = checkPromo(promo, { days: Infinity });
    if (!check.ok) return res.status(410).json({ error: check.error });
    res.json(promo);
  } catch (err) { next(err); }
});

// ===== Бронювання =====
app.post('/api/bookings', (req, res, next) => exclusive(async () => {
  try {
    const body = req.body || {};
    const errors = validateCustomer(body);
    const cars = await readCars();
    const car = cars.find(c => c.id === Number(body.carId));
    if (!car) errors.carId = 'Оберіть авто';
    else if (car.available < 1) errors.carId = 'Авто зараз недоступне';

    const pricing = await readJson('pricing.json', {});
    let promo = null;
    if (body.promo) {
      promo = (pricing.promos || []).find(p => p.code === String(body.promo).trim().toUpperCase());
      if (!promo) errors.promo = 'Промокод не знайдено';
    }
    const extras = Array.isArray(body.extras) ? body.extras.map(String) : [];
    let delivery = body.delivery ? String(body.delivery) : null;
    if (delivery && !(pricing.delivery?.places || []).some(p => p.id === delivery)) {
      errors.delivery = 'Оберіть місце подачі зі списку';
      delivery = null;
    }
    const price = car ? calcPrice({ car, start: body.start, end: body.end, extras, delivery, promo, pricing }) : null;
    if (price && !price.ok) errors.dates = price.error;
    if (price?.promoError) errors.promo = price.promoError;

    const bookings = await readJson('bookings.json');
    if (car && price?.ok && !isFree(car, bookings, body.start, body.end)) {
      errors.dates = 'На ці дати авто вже заброньоване. Оберіть інші дати або інше авто';
    }
    if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

    const lastNumber = bookings.reduce((max, b) => Math.max(max, Number(b.id.split('-')[1])), 1000);
    const booking = {
      id: `AUT-${lastNumber + 1}`,
      status: 'new',
      createdAt: new Date().toISOString(),
      carId: car.id,
      carTitle: car.title,
      start: parseDate(body.start).toISOString(),
      end: parseDate(body.end).toISOString(),
      extras,
      delivery: price.delivery,
      promo: promo?.code || null,
      price,
      name: String(body.name).trim(),
      email: String(body.email).trim(),
      phone: String(body.phone).trim(),
      message: String(body.message || '').trim().slice(0, 1000),
    };
    bookings.push(booking);
    await writeJson('bookings.json', bookings);

    notifyTelegram(`🚗 Нова заявка ${booking.id}\n${car.title}\n${new Date(booking.start).toLocaleString('uk-UA')} — ${new Date(booking.end).toLocaleString('uk-UA')}\nПодача: ${price.delivery.name}${price.delivery.km ? ` (${price.delivery.km} км)` : ''}\n${booking.name}, ${booking.phone}\nСума: ${price.total} грн`);
    res.status(201).json({ ok: true, id: booking.id, price });
  } catch (err) { next(err); }
}));

// Статус заявки для клієнта: потрібен номер заявки і телефон, з яким її подали
app.get('/api/bookings/:id/status', async (req, res, next) => {
  try {
    const id = String(req.params.id).trim().toUpperCase();
    const b = (await readJson('bookings.json')).find(x => x.id === id);
    if (!b || b.phone !== String(req.query.phone || '').trim()) {
      return res.status(404).json({ error: 'Заявку з таким номером і телефоном не знайдено' });
    }
    res.json({
      id: b.id, status: b.status, statusText: STATUSES[b.status], carId: b.carId, carTitle: b.carTitle,
      start: b.start, end: b.end, total: b.price.total, deposit: b.price.deposit,
      delivery: b.delivery?.name || null,
    });
  } catch (err) { next(err); }
});

app.get('/api/bookings', requireAdmin, async (req, res, next) => {
  try {
    const bookings = await readJson('bookings.json');
    res.json(bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  } catch (err) { next(err); }
});

app.patch('/api/bookings/:id', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const bookings = await readJson('bookings.json');
    const b = bookings.find(x => x.id === req.params.id);
    if (!b) return res.status(404).json({ error: 'Заявку не знайдено' });
    const next_ = req.body?.status;
    if (!TRANSITIONS[b.status].includes(next_)) {
      return res.status(400).json({ error: `Не можна змінити статус «${STATUSES[b.status]}» на «${STATUSES[next_] || next_}»` });
    }
    b.status = next_;
    b.updatedAt = new Date().toISOString();
    await writeJson('bookings.json', bookings);
    res.json(b);
  } catch (err) { next(err); }
}));

// ===== Відгуки =====
// Публічно віддаємо тільки схвалені; адмін (з токеном і ?all=1) бачить усі
app.get('/api/reviews', async (req, res, next) => {
  try {
    let reviews = await readJson('reviews.json');
    if (!(req.query.all && isAdmin(req))) reviews = reviews.filter(r => r.approved);
    if (req.query.carId) reviews = reviews.filter(r => r.carId === Number(req.query.carId));
    res.json(reviews.sort((a, b) => b.date.localeCompare(a.date)));
  } catch (err) { next(err); }
});

// Залишити відгук може тільки клієнт із завершеною орендою цього авто
app.post('/api/reviews', (req, res, next) => exclusive(async () => {
  try {
    const { bookingId, phone, rating, text } = req.body || {};
    const errors = {};
    const r = Number(rating);
    if (!(Number.isInteger(r) && r >= 1 && r <= 5)) errors.rating = 'Оцінка від 1 до 5';
    if (String(text || '').trim().length < 10) errors.text = 'Відгук щонайменше 10 символів';
    const booking = (await readJson('bookings.json'))
      .find(b => b.id === String(bookingId || '').trim().toUpperCase() && b.phone === String(phone || '').trim());
    if (!booking) errors.bookingId = 'Заявку з таким номером і телефоном не знайдено';
    else if (booking.status !== 'completed') errors.bookingId = 'Відгук можна залишити після завершення оренди';

    const reviews = await readJson('reviews.json');
    if (booking && reviews.some(x => x.bookingId === booking.id)) errors.bookingId = 'Відгук на цю оренду вже є';
    if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

    const review = {
      id: Math.max(0, ...reviews.map(x => x.id)) + 1,
      carId: booking.carId,
      bookingId: booking.id,
      name: booking.name.split(' ')[0],
      rating: r,
      text: String(text).trim().slice(0, 1000),
      date: new Date().toISOString().slice(0, 10),
      approved: false,
    };
    reviews.push(review);
    await writeJson('reviews.json', reviews);
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
}));

app.patch('/api/reviews/:id', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const reviews = await readJson('reviews.json');
    const review = reviews.find(r => r.id === Number(req.params.id));
    if (!review) return res.status(404).json({ error: 'Відгук не знайдено' });
    review.approved = Boolean(req.body?.approved);
    await writeJson('reviews.json', reviews);
    res.json(review);
  } catch (err) { next(err); }
}));

app.delete('/api/reviews/:id', requireAdmin, (req, res, next) => exclusive(async () => {
  try {
    const reviews = await readJson('reviews.json');
    const rest = reviews.filter(r => r.id !== Number(req.params.id));
    if (rest.length === reviews.length) return res.status(404).json({ error: 'Відгук не знайдено' });
    await writeJson('reviews.json', rest);
    res.status(204).end();
  } catch (err) { next(err); }
}));

// 404 для невідомих маршрутів
app.use((req, res) => {
  res.status(404).json({ error: `Маршрут ${req.method} ${req.originalUrl} не знайдено` });
});

// Централізована обробка помилок
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некоректний JSON' });
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Сервер запущено: http://localhost:${PORT}`));
}

module.exports = app;

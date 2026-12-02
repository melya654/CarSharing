// Інтеграційні тести API: node --test tests/
// Кожен запуск працює з копією даних у тимчасовій папці, справжні файли не змінюються.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autom-'));
for (const f of ['cars.json', 'pricing.json', 'reviews.json']) {
  fs.copyFileSync(path.join(__dirname, '..', 'data', f), path.join(tmp, f));
}
process.env.DATA_DIR = tmp;
process.env.ADMIN_TOKEN = 'test-token';
delete process.env.TELEGRAM_BOT_TOKEN;

const app = require('../server');
let server;
let base;

before(() => new Promise(resolve => {
  server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; resolve(); });
}));
after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const api = (url, { method = 'GET', body, admin } = {}) => fetch(base + url, {
  method,
  headers: { 'Content-Type': 'application/json', ...(admin && { 'X-Admin-Token': 'test-token' }) },
  body: body && JSON.stringify(body),
}).then(async res => ({ status: res.status, json: res.status === 204 ? null : await res.json() }));

// Дати відносно сьогодні, щоб тести не застарівали
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };
const KM = require('../data/pricing.json').delivery.pricePerKm;
const customer = { name: 'Андрій', email: 'test@example.com', phone: '+380501112233', agree: true };

test('GET /api/cars повертає список авто', async () => {
  const { status, json } = await api('/api/cars');
  assert.equal(status, 200);
  assert.ok(json.length >= 8);
});

test('автопарк: 19 авто, у кожного клас, ціни і застава', async () => {
  const { json } = await api('/api/cars');
  assert.equal(json.length, 19);
  for (const car of json) {
    assert.ok(['Економ', 'Комфорт', 'Бізнес', 'Преміум', 'Мінівен'].includes(car.carClass), car.title);
    assert.ok(car.pricePerHour > 0 && car.pricePerHour < car.pricePerDay, car.title);
    assert.ok(car.deposit > 0, car.title);
  }
  const bad = await api('/api/cars', { method: 'POST', admin: true,
    body: { title: 'Test', brand: 'X', year: 2020, pricePerDay: 900, available: 1, carClass: 'Люкс' } });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.errors.carClass);
});

test('GET /api/pricing не віддає промокоди', async () => {
  const { json } = await api('/api/pricing');
  assert.ok(json.discounts.length);
  assert.equal(json.promos, undefined);
});

test('промокод перевіряється по одному', async () => {
  assert.equal((await api('/api/promos/first10')).json.percent, 10);
  assert.equal((await api('/api/promos/NOPE')).status, 404);
});

test('без токена не можна видалити авто чи побачити заявки', async () => {
  assert.equal((await api('/api/cars/1', { method: 'DELETE' })).status, 401);
  assert.equal((await api('/api/bookings')).status, 401);
});

test('бронювання: сервер сам рахує ціну і зберігає заявку', async () => {
  const { status, json } = await api('/api/bookings', {
    method: 'POST',
    body: { ...customer, carId: 1, start: day(3), end: day(8), extras: ['gps'], price: 1 },
  });
  assert.equal(status, 201);
  assert.match(json.id, /^AUT-\d+$/);
  // 5 діб × 1650 = 8250, −10% за 4+ доби = 7425, GPS 5 × 100 = 500
  assert.equal(json.price.total, 7925);

  const list = await api('/api/bookings', { admin: true });
  assert.equal(list.json[0].id, json.id);
  assert.equal(list.json[0].status, 'new');
});

test('бронювання: подача по області за кілометри', async () => {
  const { status, json } = await api('/api/bookings', {
    method: 'POST', body: { ...customer, carId: 8, start: day(5), end: day(6), delivery: 'bukovel' },
  });
  assert.equal(status, 201);
  // 1 доба × 1250 + Буковель 100 км × ціна за км
  assert.equal(json.price.total, 1900 + 100 * KM);
  const saved = (await api('/api/bookings', { admin: true })).json.find(b => b.id === json.id);
  assert.equal(saved.delivery.km, 100);

  const bad = await api('/api/bookings', { method: 'POST', body: { ...customer, carId: 8, start: day(7), end: day(8), delivery: 'lviv' } });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.errors.delivery);
});

test('бронювання: перетин дат з іншою заявкою відхиляється', async () => {
  // Mercedes (id 2) є в одному екземплярі
  const first = await api('/api/bookings', { method: 'POST', body: { ...customer, carId: 2, start: day(20), end: day(23) } });
  assert.equal(first.status, 201);
  const second = await api('/api/bookings', { method: 'POST', body: { ...customer, carId: 2, start: day(22), end: day(25) } });
  assert.equal(second.status, 400);
  assert.ok(second.json.errors.dates);
  // впритул після кінця першої оренди можна
  const third = await api('/api/bookings', { method: 'POST', body: { ...customer, carId: 2, start: day(23), end: day(24) } });
  assert.equal(third.status, 201);

  const busy = await api('/api/cars/2/busy');
  assert.equal(busy.json.busy.length, 2);
  assert.equal(busy.json.busy[0].phone, undefined);
});

test('бронювання: помилки валідації', async () => {
  const { status, json } = await api('/api/bookings', {
    method: 'POST', body: { name: 'A', email: 'x', phone: '050', carId: 7, start: day(2), end: day(1), promo: 'NOPE' },
  });
  assert.equal(status, 400);
  for (const key of ['name', 'email', 'phone', 'agree', 'carId', 'promo']) assert.ok(json.errors[key], key);
});

test('статуси: дозволені тільки правильні переходи, відгук після завершення', async () => {
  const { json: b } = await api('/api/bookings', { method: 'POST', body: { ...customer, carId: 5, start: day(30), end: day(32) } });
  const set = status => api(`/api/bookings/${b.id}`, { method: 'PATCH', admin: true, body: { status } });

  assert.equal((await set('completed')).status, 400);
  const review = { bookingId: b.id, phone: customer.phone, rating: 5, text: 'Все сподобалось, рекомендую' };
  assert.equal((await api('/api/reviews', { method: 'POST', body: review })).status, 400);

  for (const s of ['confirmed', 'active', 'completed']) assert.equal((await set(s)).status, 200);

  const status = await api(`/api/bookings/${b.id}/status?phone=${encodeURIComponent(customer.phone)}`);
  assert.equal(status.json.statusText, 'Завершена');
  assert.equal((await api(`/api/bookings/${b.id}/status?phone=%2B380000000000`)).status, 404);

  assert.equal((await api('/api/reviews', { method: 'POST', body: review })).status, 201);
  // відгук з'являється публічно тільки після модерації
  const pending = (await api('/api/reviews?all=1', { admin: true })).json.find(r => r.bookingId === b.id);
  assert.equal(pending.approved, false);
  assert.ok(!(await api('/api/reviews?carId=5')).json.some(r => r.bookingId === b.id));
  await api(`/api/reviews/${pending.id}`, { method: 'PATCH', admin: true, body: { approved: true } });
  assert.ok((await api('/api/reviews?carId=5')).json.some(r => r.bookingId === b.id));
});

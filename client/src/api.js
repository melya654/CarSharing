import { calcPrice } from './utils/pricing';

// Якщо задано VITE_API_URL: працюємо з власним Express-API,
// інакше (статичний деплой) читаємо json з папки public, а заявки не зберігаються (демо-режим).
export const API_URL = import.meta.env.VITE_API_URL || '';
export const DEMO = !API_URL;

export const CARS_URL = API_URL ? `${API_URL}/api/cars` : '/cars.json';
export const PRICING_URL = API_URL ? `${API_URL}/api/pricing` : '/pricing.json';
export const REVIEWS_URL = API_URL ? `${API_URL}/api/reviews` : '/reviews.json';
// запасні дані, якщо сервер не відповідає
export const CARS_FALLBACK = API_URL ? '/cars.json' : undefined;
export const PRICING_FALLBACK = API_URL ? '/pricing.json' : undefined;
export const REVIEWS_FALLBACK = API_URL ? '/reviews.json' : undefined;

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
    body: options.body && JSON.stringify(options.body),
  });
  const json = res.status === 204 ? {} : await res.json().catch(() => ({}));
  // масиви повертаємо в полі data, об'єкти розгортаємо (id, errors, error…)
  return Array.isArray(json) ? { ok: res.ok, status: res.status, data: json } : { ok: res.ok, status: res.status, ...json };
}

// ----- Промокоди -----
export async function getPromo(code) {
  const clean = code.trim().toUpperCase();
  if (DEMO) {
    const pricing = await fetch('/pricing.json').then(r => r.json());
    const promo = (pricing.promos || []).find(p => p.code === clean);
    return promo ? { ok: true, ...promo } : { ok: false, error: 'Промокод не знайдено' };
  }
  return request(`${API_URL}/api/promos/${encodeURIComponent(clean)}`);
}

// ----- Бронювання -----
export async function createBooking(data, { car, pricing, promo }) {
  if (DEMO) {
    // Без сервера рахуємо ціну локально і чесно кажемо, що заявку не збережено
    const price = calcPrice({ car, start: data.start, end: data.end, extras: data.extras, promo, pricing });
    return { ok: price.ok, demo: true, id: 'DEMO', price, errors: price.ok ? undefined : { dates: price.error } };
  }
  return request(`${API_URL}/api/bookings`, { method: 'POST', body: data });
}

export async function getBusy(carId) {
  if (DEMO) return { ok: true, busy: [] };
  return request(`${API_URL}/api/cars/${carId}/busy`);
}

export async function getBookingStatus(id, phone) {
  if (DEMO) return { ok: false, error: 'Статус заявки доступний, коли сайт працює з сервером' };
  return request(`${API_URL}/api/bookings/${encodeURIComponent(id.trim())}/status?phone=${encodeURIComponent(phone.trim())}`);
}

export function sendReview(data) {
  return request(`${API_URL}/api/reviews`, { method: 'POST', body: data });
}

// Номери власних заявок пам'ятаємо в браузері, щоб клієнт не загубив їх
const MY_KEY = 'autom-my-bookings';
export function getMyBookings() {
  try { return JSON.parse(localStorage.getItem(MY_KEY)) || []; } catch { return []; }
}
export function rememberBooking(entry) {
  try { localStorage.setItem(MY_KEY, JSON.stringify([entry, ...getMyBookings()].slice(0, 10))); } catch { /* приватний режим */ }
}

// ----- Адмінка (токен зберігаємо тільки на час сесії вкладки) -----
const TOKEN_KEY = 'autom-admin-token';
export const adminToken = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } },
  set: t => { try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* ігноруємо */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ігноруємо */ } },
};
const admin = (path, options = {}) =>
  request(`${API_URL}${path}`, { ...options, headers: { 'X-Admin-Token': adminToken.get() } });

export const adminApi = {
  check: () => admin('/api/admin/check'),
  bookings: () => admin('/api/bookings'),
  setStatus: (id, status) => admin(`/api/bookings/${id}`, { method: 'PATCH', body: { status } }),
  reviews: () => admin('/api/reviews?all=1'),
  moderate: (id, approved) => admin(`/api/reviews/${id}`, { method: 'PATCH', body: { approved } }),
  deleteReview: id => admin(`/api/reviews/${id}`, { method: 'DELETE' }),
  createCar: car => admin('/api/cars', { method: 'POST', body: car }),
  updateCar: (id, car) => admin(`/api/cars/${id}`, { method: 'PUT', body: car }),
  deleteCar: id => admin(`/api/cars/${id}`, { method: 'DELETE' }),
};

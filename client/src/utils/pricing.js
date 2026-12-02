// Розрахунок вартості оренди.
// Той самий файл лежить на сервері (server/lib/pricing.mjs), щоб ціну не можна було підробити на клієнті.
// Тест src/tests/pricing.test.js перевіряє, що обидві копії однакові.

const HOUR = 3600000;

export function parseDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Знижка за тривалість: беремо найбільший поріг, до якого дотягує кількість діб
export function durationDiscount(days, discounts = []) {
  return discounts
    .filter(d => days >= d.fromDays)
    .reduce((best, d) => (d.percent > best ? d.percent : best), 0);
}

// Чи діє промокод для цієї оренди
export function checkPromo(promo, { days, now = new Date() }) {
  if (!promo) return { ok: false, error: 'Промокод не знайдено' };
  if (promo.validUntil && now > new Date(promo.validUntil + 'T23:59:59')) return { ok: false, error: 'Термін дії промокоду минув' };
  if (promo.minDays && days < promo.minDays) return { ok: false, error: `Промокод діє від ${promo.minDays} діб оренди` };
  return { ok: true };
}

// Два інтервали [aStart, aEnd) і [bStart, bEnd) перетинаються?
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(aEnd) > new Date(bStart);
}

// Подача авто: по місту безкоштовно, по області відстань від Івано-Франківська × ціна за км
export function deliveryCost(placeId, delivery) {
  const places = delivery?.places || [];
  const place = placeId ? places.find(p => p.id === placeId) : places.find(p => p.km === 0);
  if (!place) return null;
  return { id: place.id, name: place.name, km: place.km, pricePerKm: delivery.pricePerKm, cost: place.km * delivery.pricePerKm };
}

/**
 * car: { pricePerDay, pricePerHour, deposit }
 * pricing: { minHours, discounts, extras, earlyBooking, delivery }
 * delivery: id місця подачі з pricing.delivery.places (без нього: місто, безкоштовно)
 * Повертає { ok: false, error } або розкладку ціни.
 */
export function calcPrice({ car, start, end, extras = [], delivery = null, promo = null, pricing, now = new Date() }) {
  const from = parseDate(start);
  const to = parseDate(end);
  if (!car) return { ok: false, error: 'Оберіть авто' };
  const place = pricing.delivery ? deliveryCost(delivery, pricing.delivery) : null;
  if (pricing.delivery && !place) return { ok: false, error: 'Оберіть місце подачі зі списку' };
  if (!from || !to) return { ok: false, error: 'Вкажіть дату і час початку та кінця оренди' };
  if (from < now - 5 * 60000) return { ok: false, error: 'Початок оренди не може бути в минулому' };
  if (to <= from) return { ok: false, error: 'Кінець оренди має бути пізніше за початок' };

  const minHours = pricing.minHours || 1;
  const hours = Math.ceil((to - from) / HOUR);
  if (hours < minHours) return { ok: false, error: `Мінімальна оренда ${minHours} год` };
  const days = Math.ceil(hours / 24);

  // Погодинний тариф має сенс тільки до доби; з двох варіантів беремо дешевший
  const dailyTotal = days * car.pricePerDay;
  const hourlyTotal = car.pricePerHour && hours < 24 ? hours * car.pricePerHour : null;
  const mode = hourlyTotal !== null && hourlyTotal < dailyTotal ? 'hour' : 'day';
  const base = mode === 'hour' ? hourlyTotal : dailyTotal;
  const hint = hourlyTotal !== null && mode === 'day'
    ? `Погодинно вийшло б ${hourlyTotal} грн, тому рахуємо як добу`
    : null;

  const durationPct = mode === 'day' ? durationDiscount(days, pricing.discounts) : 0;
  const durationOff = Math.round(base * durationPct / 100);

  // Додаткова знижка: промокод або рання бронь, діє тільки одна (більша)
  let bonusPct = 0;
  let bonusLabel = null;
  let promoError = null;
  if (promo) {
    const check = checkPromo(promo, { days, now });
    if (check.ok) { bonusPct = promo.percent; bonusLabel = `Промокод ${promo.code}`; }
    else promoError = check.error;
  }
  const early = pricing.earlyBooking;
  if (early && from - now >= early.daysBefore * 24 * HOUR && early.percent > bonusPct) {
    bonusPct = early.percent;
    bonusLabel = `Раннє бронювання (за ${early.daysBefore}+ днів)`;
  }
  const bonusOff = Math.round((base - durationOff) * bonusPct / 100);

  let depositPercent = 100;
  const extraLines = (pricing.extras || [])
    .filter(e => extras.includes(e.id))
    .map(e => {
      const units = e.unit === 'day' ? Math.min(days, e.maxDays || days) : 1;
      if (e.depositPercent) depositPercent = Math.min(depositPercent, e.depositPercent);
      return { id: e.id, name: e.name, cost: e.price * units };
    });
  const extrasTotal = extraLines.reduce((s, e) => s + e.cost, 0);

  return {
    ok: true,
    hours,
    days,
    mode,
    hint,
    base,
    durationPct,
    durationOff,
    bonusPct,
    bonusLabel,
    bonusOff,
    promoError,
    extras: extraLines,
    extrasTotal,
    delivery: place,
    total: base - durationOff - bonusOff + extrasTotal + (place?.cost || 0),
    deposit: Math.round((car.deposit || 0) * depositPercent / 100),
  };
}

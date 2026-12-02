import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcPrice, durationDiscount, overlaps, checkPromo } from '../utils/pricing';
import pricing from '../../public/pricing.json';

const KM = pricing.delivery.pricePerKm;

const car = { pricePerDay: 900, pricePerHour: 150, deposit: 8000 };
const now = new Date('2030-01-01T09:00:00');
const at = (day, hour = 10) => new Date(2030, 0, day, hour);
const price = opts => calcPrice({ car, pricing, now, start: at(2), end: at(3), ...opts });

describe('calcPrice', () => {
  it('одна доба без знижок', () => {
    const p = price();
    expect(p).toMatchObject({ ok: true, days: 1, mode: 'day', base: 900, total: 900, deposit: 8000 });
  });
  it('3 години рахуються погодинно, бо так дешевше', () => {
    const p = price({ end: at(2, 13) });
    expect(p).toMatchObject({ mode: 'hour', hours: 3, base: 450, total: 450 });
  });
  it('8 годин: погодинно дорожче, тому рахуємо добу і показуємо підказку', () => {
    const p = price({ end: at(2, 18) });
    expect(p.mode).toBe('day');
    expect(p.base).toBe(900);
    expect(p.hint).toMatch(/1200/);
  });
  it('неповна доба округлюється вгору', () => {
    expect(price({ end: at(4, 12) }).days).toBe(3);
  });
  it('знижки за тривалість 4+, 10+, 26+ діб', () => {
    expect(price({ end: at(5) }).durationPct).toBe(0);
    expect(price({ end: at(6) })).toMatchObject({ days: 4, durationPct: 10, total: 3240 });
    expect(price({ end: at(12) }).durationPct).toBe(20);
    expect(price({ end: at(28) }).durationPct).toBe(30);
  });
  it('опції: за добу з обмеженням, разово, і менша застава зі страховкою', () => {
    const p = price({ end: at(9), extras: ['child-seat', 'full-protection'] });
    const cost = id => p.extras.find(e => e.id === id).cost;
    expect(cost('child-seat')).toBe(150 * 5); // 7 діб, але платимо макс. 5
    expect(cost('full-protection')).toBe(350 * 7);
    expect(p.deposit).toBe(2400);
  });
  it('подача по місту безкоштовна, за замовчуванням теж місто', () => {
    expect(price().delivery).toMatchObject({ id: 'ivano-frankivsk', km: 0, cost: 0 });
    expect(price({ delivery: 'ivano-frankivsk' }).total).toBe(900);
  });
  it('подача по області: км від Івано-Франківська × ціна за км', () => {
    const p = price({ delivery: 'bukovel' });
    expect(p.delivery).toMatchObject({ km: 100, pricePerKm: KM, cost: 100 * KM });
    expect(p.total).toBe(900 + 100 * KM);
    expect(price({ delivery: 'yaremche' }).delivery.cost).toBe(60 * KM);
  });
  it('подача не потрапляє під знижки', () => {
    const p = price({ end: at(6), delivery: 'kalush', promo: { code: 'FIRST10', percent: 10 } });
    expect(p.total).toBe(3600 - 360 - 324 + 32 * KM);
  });
  it('невідоме місце подачі — помилка', () => {
    expect(price({ delivery: 'lviv' })).toMatchObject({ ok: false });
  });
  it('промокод знижує ціну після знижки за тривалість', () => {
    const p = price({ end: at(6), promo: { code: 'FIRST10', percent: 10 } });
    expect(p.durationOff).toBe(360);
    expect(p.bonusOff).toBe(324);
    expect(p.total).toBe(3600 - 360 - 324);
  });
  it('промокод з мінімальною тривалістю не діє на коротку оренду', () => {
    const p = price({ promo: { code: 'BUKOVEL15', percent: 15, minDays: 7 } });
    expect(p.bonusOff).toBe(0);
    expect(p.promoError).toMatch(/7 діб/);
  });
  it('рання бронь за 14+ днів дає 15%, але не сумується з меншим промокодом', () => {
    const p = price({ start: at(20), end: at(21), promo: { code: 'FIRST10', percent: 10 } });
    expect(p.bonusPct).toBe(15);
    expect(p.bonusLabel).toMatch(/Раннє/);
  });
  it('помилки дат', () => {
    expect(price({ end: at(2, 9) }).ok).toBe(false);
    expect(price({ end: at(2, 11) }).error).toMatch(/Мінімальна оренда/);
    expect(price({ start: new Date(2029, 11, 1) }).error).toMatch(/минулому/);
    expect(price({ start: '' }).ok).toBe(false);
  });
});

describe('допоміжні функції', () => {
  it('durationDiscount бере найбільший досягнутий поріг', () => {
    expect(durationDiscount(15, pricing.discounts)).toBe(20);
  });
  it('overlaps: впритул не перетинається', () => {
    expect(overlaps(at(1), at(3), at(2), at(4))).toBe(true);
    expect(overlaps(at(1), at(3), at(3), at(4))).toBe(false);
  });
  it('checkPromo: прострочений промокод', () => {
    expect(checkPromo({ validUntil: '2029-12-31' }, { days: 1, now }).ok).toBe(false);
  });
});

it('копія модуля на сервері збігається з клієнтською', () => {
  const read = p => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  expect(read('../../../server/lib/pricing.mjs')).toBe(read('../utils/pricing.js'));
  expect(JSON.parse(read('../../../server/data/pricing.json'))).toEqual(pricing);
});

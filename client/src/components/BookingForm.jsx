import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { validateBooking, toLocalInput, formatDateTime, money } from '../utils/validation';
import { calcPrice, overlaps } from '../utils/pricing';
import { createBooking, getBusy, getPromo, rememberBooking } from '../api';
import PriceSummary from './PriceSummary';
import Modal from './Modal';

// Типові дати: завтра 10:00, кінець через добу
function defaultDates() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

const initial = () => ({
  name: '', email: '', phone: '+380', carId: '', ...defaultDates(), delivery: 'ivano-frankivsk', extras: [], message: '', agree: false,
});

export default function BookingForm({ cars = [], pricing, defaultCarId = '', defaultDelivery = '', defaultNote = '' }) {
  // ?delivery=bukovel з мапи на головній: підставляємо місце подачі, якщо воно є в тарифах
  const knownPlace = (pricing?.delivery?.places || []).some(p => p.id === defaultDelivery);
  const [values, setValues] = useState(() => ({
    ...initial(), carId: String(defaultCarId || ''), message: defaultNote || '', ...(knownPlace ? { delivery: defaultDelivery } : {}),
  }));
  const [touched, setTouched] = useState({});
  const [sending, setSending] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [result, setResult] = useState(null);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [busy, setBusy] = useState([]);

  const car = cars.find(c => c.id === Number(values.carId));
  const errors = { ...validateBooking(values), ...serverErrors };
  const isValid = Object.keys(validateBooking(values)).length === 0;

  // Ціну рахуємо при кожній зміні форми (на сервері її перераховують ще раз)
  const price = useMemo(() => {
    if (!car || !pricing || !values.start || !values.end) return null;
    return calcPrice({ car, start: values.start, end: values.end, extras: values.extras, delivery: values.delivery, promo, pricing });
  }, [car, pricing, values.start, values.end, values.extras, values.delivery, promo]);

  // Зайняті дати обраного авто
  useEffect(() => {
    if (!values.carId) { setBusy([]); return; }
    let cancelled = false;
    getBusy(values.carId).then(res => { if (!cancelled) setBusy(res.busy || []); }).catch(() => {});
    return () => { cancelled = true; };
  }, [values.carId]);

  const clashes = values.start && values.end
    ? busy.filter(b => overlaps(new Date(values.start), new Date(values.end), b.start, b.end)).length
    : 0;
  const noFreeCar = car && clashes >= car.available;

  function update(name, value) {
    setValues(v => ({ ...v, [name]: value }));
    setServerErrors(({ [name]: _, dates, ...rest }) => (['start', 'end', 'carId'].includes(name) ? rest : { ...rest, dates }));
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    update(name, type === 'checkbox' ? checked : value);
  }

  function toggleExtra(id) {
    update('extras', values.extras.includes(id) ? values.extras.filter(x => x !== id) : [...values.extras, id]);
  }

  const handleBlur = e => setTouched(t => ({ ...t, [e.target.name]: true }));

  async function applyPromo() {
    if (!promoInput.trim()) return;
    setPromoMsg('Перевіряємо…');
    try {
      const res = await getPromo(promoInput);
      if (res.ok) { setPromo(res); setPromoMsg(`Застосовано: ${res.label || res.code}`); }
      else { setPromo(null); setPromoMsg(res.error || 'Промокод не знайдено'); }
    } catch {
      setPromoMsg('Не вдалося перевірити промокод');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched({ name: true, email: true, phone: true, carId: true, start: true, end: true, agree: true });
    if (!isValid || !price?.ok || noFreeCar) return;

    setSending(true);
    setServerErrors({});
    try {
      const payload = {
        ...values,
        carId: Number(values.carId),
        start: new Date(values.start).toISOString(),
        end: new Date(values.end).toISOString(),
        promo: promo?.code,
      };
      const res = await createBooking(payload, { car, pricing, promo });
      if (!res.ok) {
        setServerErrors(res.errors || { form: res.error || 'Помилка сервера' });
        return;
      }
      if (!res.demo) rememberBooking({ id: res.id, phone: values.phone, carTitle: car.title, start: payload.start });
      setResult({ ...res, carTitle: car.title, phone: values.phone, start: payload.start, end: payload.end });
      setValues(initial());
      setTouched({});
      setPromo(null);
      setPromoInput('');
      setPromoMsg('');
    } catch {
      setServerErrors({ form: 'Сервер недоступний. Спробуйте пізніше або зателефонуйте нам.' });
    } finally {
      setSending(false);
    }
  }

  // Повідомлення під полем показуємо тільки після того, як користувач з ним взаємодіяв
  const err = name => (touched[name] || serverErrors[name]) && errors[name];
  const describe = name => (err(name) ? `${name}-error` : undefined);
  const now = toLocalInput(new Date());

  return (
    <>
      <form className="contact-form" noValidate onSubmit={handleSubmit}>
        <fieldset>
          <legend>Авто і дати</legend>
          <div className="field">
            <label htmlFor="carId">Авто *</label>
            <select id="carId" name="carId" required value={values.carId} onChange={handleChange} onBlur={handleBlur}
              aria-invalid={!!err('carId')} aria-describedby={describe('carId')}>
              <option value="">Оберіть авто</option>
              {cars.map(c => (
                <option key={c.id} value={c.id} disabled={c.available < 1}>
                  {c.title}: {c.pricePerDay} грн/доба{c.pricePerHour ? `, ${c.pricePerHour} грн/год` : ''}{c.available < 1 ? ' (зайнято)' : ''}
                </option>
              ))}
            </select>
            {err('carId') && <p id="carId-error" className="field-error">{errors.carId}</p>}
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="start">Початок оренди *</label>
              <input id="start" name="start" type="datetime-local" required min={now} step="1800"
                value={values.start} onChange={handleChange} onBlur={handleBlur}
                aria-invalid={!!err('start')} aria-describedby={describe('start')} />
              {err('start') && <p id="start-error" className="field-error">{errors.start}</p>}
            </div>
            <div className="field">
              <label htmlFor="end">Кінець оренди *</label>
              <input id="end" name="end" type="datetime-local" required min={values.start || now} step="1800"
                value={values.end} onChange={handleChange} onBlur={handleBlur}
                aria-invalid={!!err('end')} aria-describedby={describe('end')} />
              {err('end') && <p id="end-error" className="field-error">{errors.end}</p>}
            </div>
          </div>
          <p className="meta">Від {pricing?.minHours || 2} годин. До доби рахуємо погодинно, якщо так дешевше.</p>
          {busy.length > 0 && (
            <div className="busy-list">
              <p><strong>Вже заброньовано</strong> (вільних машин цієї моделі: {car?.available}):</p>
              <ul>{busy.map(b => <li key={b.start}>{formatDateTime(b.start)} – {formatDateTime(b.end)}</li>)}</ul>
            </div>
          )}
          {noFreeCar && <p className="field-error" role="alert">На ці дати всі {car.title} зайняті. Оберіть інші дати.</p>}
          {serverErrors.dates && <p className="field-error" role="alert">{serverErrors.dates}</p>}

          {pricing?.delivery && (
            <div className="field">
              <label htmlFor="delivery">Місце подачі</label>
              <select id="delivery" name="delivery" value={values.delivery} onChange={handleChange}
                aria-describedby="delivery-hint" aria-invalid={!!serverErrors.delivery}>
                {pricing.delivery.places.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.km === 0 ? `${p.name}: безкоштовно` : `${p.name}: ${p.km} км, ${money(p.km * pricing.delivery.pricePerKm)}`}
                  </option>
                ))}
              </select>
              <p id="delivery-hint" className="meta">
                По Івано-Франківську безкоштовно. По області {pricing.delivery.pricePerKm} грн за км від Івано-Франківська.
                Точну адресу напишіть у коментарі.
              </p>
              {serverErrors.delivery && <p className="field-error" role="alert">{serverErrors.delivery}</p>}
            </div>
          )}
        </fieldset>

        {pricing?.extras?.length > 0 && (
          <fieldset>
            <legend>Додаткові опції</legend>
            <div className="extras-grid">
              {pricing.extras.map(e => (
                <label key={e.id} className="extra-option">
                  <input type="checkbox" checked={values.extras.includes(e.id)} onChange={() => toggleExtra(e.id)} />
                  <span>{e.name}</span>
                  <span className="meta">
                    {e.price === 0 ? 'безкоштовно' : `${money(e.price)}${e.unit === 'day' ? ' / доба' : ''}`}
                    {e.maxDays ? `, платите макс. ${e.maxDays} діб` : ''}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Ваші дані</legend>
          <div className="field">
            <label htmlFor="name">Ім'я *</label>
            <input id="name" name="name" type="text" autoComplete="name" required minLength="2"
              value={values.name} onChange={handleChange} onBlur={handleBlur}
              aria-invalid={!!err('name')} aria-describedby={describe('name')} />
            {err('name') && <p id="name-error" className="field-error">{errors.name}</p>}
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="email">Email *</label>
              <input id="email" name="email" type="email" autoComplete="email" required
                value={values.email} onChange={handleChange} onBlur={handleBlur}
                aria-invalid={!!err('email')} aria-describedby={describe('email')} />
              {err('email') && <p id="email-error" className="field-error">{errors.email}</p>}
            </div>
            <div className="field">
              <label htmlFor="phone">Телефон *</label>
              <input id="phone" name="phone" type="tel" autoComplete="tel" required pattern="\+380\d{9}"
                value={values.phone} onChange={handleChange} onBlur={handleBlur}
                aria-invalid={!!err('phone')} aria-describedby={describe('phone')} />
              {err('phone') && <p id="phone-error" className="field-error">{errors.phone}</p>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="promo">Промокод</label>
            <div className="promo-row">
              <input id="promo" type="text" value={promoInput} onChange={e => setPromoInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } }}
                aria-describedby="promo-msg" autoComplete="off" />
              <button type="button" className="btn btn-ghost" onClick={applyPromo}>Застосувати</button>
            </div>
            <p id="promo-msg" className={promo ? 'promo-ok' : 'meta'} aria-live="polite">{promoMsg || serverErrors.promo}</p>
          </div>
          <div className="field">
            <label htmlFor="message">Коментар</label>
            <textarea id="message" name="message" rows="3" placeholder="Адреса подачі, побажання"
              value={values.message} onChange={handleChange} />
          </div>
          <div className="field field-check">
            <input id="agree" name="agree" type="checkbox" checked={values.agree} onChange={handleChange} onBlur={handleBlur}
              aria-describedby={describe('agree')} />
            <label htmlFor="agree">Погоджуюсь з <Link to="/terms">умовами оренди</Link> та обробкою персональних даних *</label>
          </div>
          {err('agree') && <p id="agree-error" className="field-error">{errors.agree}</p>}
        </fieldset>

        <PriceSummary price={price} car={car} />

        {serverErrors.form && <p className="field-error" role="alert">{serverErrors.form}</p>}
        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending ? 'Надсилаємо…' : price?.ok ? `Забронювати за ${money(price.total)}` : 'Надіслати заявку'}
        </button>
      </form>

      <Modal open={!!result} title={result?.demo ? 'Демо-режим' : `Заявку ${result?.id} прийнято`} onClose={() => setResult(null)}>
        {result?.demo ? (
          <p>Сайт зараз працює без сервера, тому заявку не збережено. Вартість: {money(result.price.total)}.
            Щоб забронювати, зателефонуйте: <a href="tel:+380501234567">+380 50 123 45 67</a>.</p>
        ) : result && (
          <>
            <p>{result.carTitle}, {formatDateTime(result.start)} – {formatDateTime(result.end)}.</p>
            <p>Сума: <strong>{money(result.price.total)}</strong>, застава {money(result.price.deposit)}.</p>
            <p>Менеджер зателефонує протягом 15 хвилин. Статус можна перевірити за номером <strong>{result.id}</strong>.</p>
            <Link className="btn btn-primary" to={`/booking-status?id=${result.id}`}>Перевірити статус</Link>
          </>
        )}
      </Modal>
    </>
  );
}

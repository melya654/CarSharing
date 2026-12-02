import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useTitle from '../utils/useTitle';
import { DEMO, getBookingStatus, getMyBookings, sendReview } from '../api';
import { formatDateTime, money } from '../utils/validation';
import { useMounted } from '../utils/ssr';
import { Loader } from '../components/Loader';

const STEPS = ['new', 'confirmed', 'active', 'completed'];
const STEP_TEXT = { new: 'Нова', confirmed: 'Підтверджена', active: 'Авто видано', completed: 'Завершена' };

export default function BookingStatus() {
  useTitle('Статус заявки', 'Перевірте статус бронювання авто AUTOM за номером заявки і телефоном.');
  const [params] = useSearchParams();
  const mine = getMyBookings();
  const preset = mine.find(b => b.id === params.get('id'));
  const [id, setId] = useState(params.get('id') || '');
  const [phone, setPhone] = useState(preset?.phone || '+380');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Прийшли з форми бронювання: номер і телефон уже відомі, перевіряємо одразу
  useEffect(() => {
    if (preset) check(null, preset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mounted = useMounted();

  async function check(e, entry) {
    e?.preventDefault();
    const bid = entry?.id || id;
    const tel = entry?.phone || phone;
    if (entry) { setId(entry.id); setPhone(entry.phone); }
    setLoading(true);
    setError('');
    try {
      const res = await getBookingStatus(bid, tel);
      if (res.ok) setResult({ ...res, phone: tel });
      else { setResult(null); setError(res.error); }
    } catch {
      setError('Сервер недоступний. Спробуйте пізніше.');
    } finally {
      setLoading(false);
    }
  }

  // номер з адреси і «мої заявки» з localStorage відомі тільки в браузері
  if (!mounted) {
    return <section className="section"><h1 className="page-title">Статус заявки</h1><Loader /></section>;
  }

  return (
    <section className="section">
      <h1 className="page-title">Статус заявки</h1>
      {DEMO && <p className="notice" role="note">Демо-режим: статус заявки доступний, коли сайт працює з сервером.</p>}

      <div className="contacts-wrap">
        <div>
          <form className="contact-form" onSubmit={check}>
            <div className="field">
              <label htmlFor="booking-id">Номер заявки</label>
              <input id="booking-id" type="text" placeholder="AUT-1001" value={id} onChange={e => setId(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="booking-phone">Телефон, вказаний у заявці</label>
              <input id="booking-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Шукаємо…' : 'Перевірити'}</button>
            {error && <p className="field-error" role="alert">{error}</p>}
          </form>

          {mine.length > 0 && (
            <div className="my-bookings">
              <h2>Мої заявки з цього пристрою</h2>
              <ul>
                {mine.map(b => (
                  <li key={b.id}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => check(null, b)}>{b.id}</button>
                    {' '}{b.carTitle}, {formatDateTime(b.start)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div aria-live="polite">
          {result && <StatusCard booking={result} />}
          {result?.status === 'completed' && <ReviewForm booking={result} />}
        </div>
      </div>
    </section>
  );
}

function StatusCard({ booking }) {
  const current = STEPS.indexOf(booking.status);
  return (
    <article className="price-summary">
      <h2>{booking.id}: {booking.statusText}</h2>
      <p><Link to={`/cars/${booking.carId}`}>{booking.carTitle}</Link></p>
      <p>{formatDateTime(booking.start)} – {formatDateTime(booking.end)}</p>
      {booking.delivery && <p>Подача: {booking.delivery}</p>}
      <p>Сума: <strong>{money(booking.total)}</strong>, застава {money(booking.deposit)}</p>
      {booking.status === 'cancelled' ? (
        <p className="field-error">Заявку скасовано. Якщо це помилка, зателефонуйте: <a href="tel:+380501234567">+380 50 123 45 67</a></p>
      ) : (
        <ol className="status-steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= current ? 'done' : ''} aria-current={i === current ? 'step' : undefined}>{STEP_TEXT[s]}</li>
          ))}
        </ol>
      )}
    </article>
  );
}

function ReviewForm({ booking }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const res = await sendReview({ bookingId: booking.id, phone: booking.phone, rating, text });
    if (res.ok) setSent(true);
    else setErrors(res.errors || { text: res.error });
  }

  if (sent) return <p className="notice">Дякуємо! Відгук з’явиться на сайті після перевірки модератором.</p>;

  return (
    <form className="contact-form review-form" onSubmit={submit} noValidate>
      <h2>Залишити відгук</h2>
      <fieldset className="stars-input">
        <legend>Оцінка</legend>
        {[1, 2, 3, 4, 5].map(n => (
          <label key={n}>
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
            <span aria-hidden="true">{n <= rating ? '★' : '☆'}</span>
            <span className="sr-only">{n} з 5</span>
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="review-text">Відгук</label>
        <textarea id="review-text" rows="4" value={text} onChange={e => setText(e.target.value)}
          aria-invalid={!!errors.text} aria-describedby={errors.text ? 'review-error' : undefined} />
        {errors.text && <p id="review-error" className="field-error">{errors.text}</p>}
        {errors.bookingId && <p className="field-error" role="alert">{errors.bookingId}</p>}
      </div>
      <button type="submit" className="btn btn-primary">Надіслати відгук</button>
    </form>
  );
}

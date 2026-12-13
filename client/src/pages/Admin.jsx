import Glyph from '../components/Glyph';
import { useCallback, useEffect, useState } from 'react';
import useTitle from '../utils/useTitle';
import { DEMO, CARS_URL, adminApi, adminToken } from '../api';
import { formatDateTime, money } from '../utils/validation';
import { Loader, ErrorMessage, Empty } from '../components/Loader';

const STATUS = {
  new: 'Нова', confirmed: 'Підтверджена', active: 'Авто видано', completed: 'Завершена', cancelled: 'Скасована',
};
// Ті самі переходи, що й на сервері
const NEXT = {
  new: ['confirmed', 'cancelled'], confirmed: ['active', 'cancelled'], active: ['completed'], completed: [], cancelled: [],
};
const TABS = [['bookings', 'Заявки'], ['cars', 'Автопарк'], ['reviews', 'Відгуки']];

// Адмінка: вхід за токеном, заявки зі статусами, автопарк, модерація відгуків
export default function Admin() {
  useTitle('Адмінка');
  const [authed, setAuthed] = useState(false);
  // Токен у sessionStorage є тільки в браузері, тому перевірку вмикаємо після монтування:
  // так пререндерена форма входу збігається з першим рендером у браузері.
  const [checking, setChecking] = useState(false);
  const [tab, setTab] = useState('bookings');

  useEffect(() => {
    if (DEMO || !adminToken.get()) return;
    setChecking(true);
    adminApi.check().then(r => setAuthed(r.ok)).catch(() => {}).finally(() => setChecking(false));
  }, []);

  if (DEMO) {
    return (
      <section className="section">
        <h1 className="page-title">Адмінка</h1>
        <p>Адмінка працює тільки з запущеним сервером. Задайте VITE_API_URL у файлі client/.env.</p>
      </section>
    );
  }
  if (checking) return <section className="section"><Loader /></section>;
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
    <section className="section">
      <div className="admin-head">
        <h1 className="page-title">Адмінка</h1>
        <button type="button" className="btn btn-ghost" onClick={() => { adminToken.clear(); setAuthed(false); }}>Вийти</button>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id}
            className={'btn ' + (tab === id ? 'btn-primary' : 'btn-ghost')} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {tab === 'bookings' && <Bookings />}
      {tab === 'cars' && <Cars />}
      {tab === 'reviews' && <Reviews />}
    </section>
  );
}

function Login({ onLogin }) {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    adminToken.set(token.trim());
    const res = await adminApi.check().catch(() => ({ ok: false, error: 'Сервер недоступний' }));
    if (res.ok) onLogin();
    else { adminToken.clear(); setError(res.error || 'Невірний токен'); }
  }

  return (
    <section className="section">
      <h1 className="page-title">Вхід в адмінку</h1>
      <form className="contact-form admin-login" onSubmit={submit}>
        <div className="field">
          <label htmlFor="token">Токен адміністратора</label>
          <input id="token" type="password" autoComplete="current-password" value={token}
            onChange={e => setToken(e.target.value)} aria-describedby={error ? 'token-error' : undefined} />
          {error && <p id="token-error" className="field-error" role="alert">{error}</p>}
        </div>
        <button type="submit" className="btn btn-primary">Увійти</button>
      </form>
    </section>
  );
}

// Простий хук для адмінських списків
function useAdminList(load) {
  const [state, setState] = useState({ data: null, error: null });
  const reload = useCallback(() => {
    load().then(res => setState(res.ok ? { data: res.data, error: null } : { data: null, error: res.error }))
      .catch(() => setState({ data: null, error: 'Сервер недоступний' }));
  }, [load]);
  useEffect(reload, [reload]);
  return { ...state, reload };
}

const loadBookings = () => adminApi.bookings();
const loadReviews = () => adminApi.reviews();

function Bookings() {
  const { data, error, reload } = useAdminList(loadBookings);
  const [filter, setFilter] = useState('all');
  const [msg, setMsg] = useState('');

  if (error) return <ErrorMessage text={error} onRetry={reload} />;
  if (!data) return <Loader />;

  const count = s => data.filter(b => b.status === s).length;
  const revenue = data.filter(b => ['active', 'completed'].includes(b.status)).reduce((s, b) => s + b.price.total, 0);
  const visible = filter === 'all' ? data : data.filter(b => b.status === filter);

  async function change(b, status) {
    const res = await adminApi.setStatus(b.id, status);
    setMsg(res.ok ? `${b.id}: ${STATUS[status]}` : res.error);
    reload();
  }

  return (
    <>
      <div className="stats">
        <div><strong>{count('new')}</strong><span>нових заявок</span></div>
        <div><strong>{count('confirmed') + count('active')}</strong><span>підтверджено / в оренді</span></div>
        <div><strong>{count('completed')}</strong><span>завершено</span></div>
        <div><strong>{money(revenue)}</strong><span>виручка (видані і завершені)</span></div>
      </div>
      <div className="field admin-filter">
        <label htmlFor="status-filter">Статус</label>
        <select id="status-filter" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">Усі ({data.length})</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v} ({count(k)})</option>)}
        </select>
      </div>
      <p role="status" className="meta">{msg}</p>
      {!visible.length ? <Empty text="Заявок немає" /> : (
        <div className="table-wrap">
          <table className="compare-table admin-table">
            <thead><tr><th>Номер</th><th>Авто і дати</th><th>Клієнт</th><th>Сума</th><th>Статус</th></tr></thead>
            <tbody>
              {visible.map(b => (
                <tr key={b.id}>
                  <td><strong>{b.id}</strong><br /><span className="meta">{formatDateTime(b.createdAt)}</span></td>
                  <td>{b.carTitle}<br /><span className="meta">{formatDateTime(b.start)} – {formatDateTime(b.end)}</span>
                    {b.delivery && <><br /><span className="meta">Подача: {b.delivery.name}{b.delivery.km ? `, ${b.delivery.km} км (${money(b.delivery.cost)})` : ''}</span></>}
                    {b.extras.length > 0 && <><br /><span className="meta">Опції: {b.price.extras.map(e => e.name).join(', ')}</span></>}
                    {b.message && <><br /><span className="meta">«{b.message}»</span></>}
                  </td>
                  <td>{b.name}<br /><a href={`tel:${b.phone}`}>{b.phone}</a><br /><span className="meta">{b.email}</span></td>
                  <td>{money(b.price.total)}{b.promo && <><br /><span className="meta">{b.promo}</span></>}</td>
                  <td>
                    <span className={`status status-${b.status}`}>{STATUS[b.status]}</span>
                    <div className="status-actions">
                      {NEXT[b.status].map(s => (
                        <button key={s} type="button" className="btn btn-ghost btn-sm" onClick={() => change(b, s)}>
                          <Glyph name="arrow" size={14} /> {STATUS[s]}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const emptyCar = {
  title: '', brand: '', year: '', pricePerDay: '', pricePerHour: '', deposit: '', available: '1',
  fuel: 'Бензин', transmission: 'Механіка', body: 'Седан', carClass: 'Комфорт', badge: '',
};
const CAR_FIELDS = [
  ['title', 'Модель'], ['brand', 'Марка'], ['year', 'Рік', 'number'], ['pricePerDay', 'Ціна, грн/доба', 'number'],
  ['pricePerHour', 'Ціна, грн/год', 'number'], ['deposit', 'Застава, грн', 'number'], ['available', 'Кількість', 'number'],
  ['carClass', 'Клас: Економ, Комфорт, Бізнес, Преміум або Мінівен'],
  ['badge', 'Бейдж (необов’язково)'],
];

function Cars() {
  const [cars, setCars] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(emptyCar);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');

  const reload = useCallback(() => {
    fetch(CARS_URL).then(r => r.json()).then(setCars).catch(() => setError('Сервер недоступний'));
  }, []);
  useEffect(reload, [reload]);

  const set = e => setForm({ ...form, [e.target.name]: e.target.value });

  async function save(e) {
    e.preventDefault();
    const res = editId ? await adminApi.updateCar(editId, form) : await adminApi.createCar(form);
    if (!res.ok) { setErrors(res.errors || {}); setMsg(res.error || ''); return; }
    setErrors({});
    setMsg(editId ? `Збережено: ${res.title}` : `Додано: ${res.title}`);
    setForm(emptyCar);
    setEditId(null);
    reload();
  }

  function edit(car) {
    setEditId(car.id);
    setErrors({});
    setForm(Object.fromEntries(Object.keys(emptyCar).map(k => [k, car[k] ?? ''])));
  }

  async function remove(car) {
    if (!window.confirm(`Видалити ${car.title}?`)) return;
    const res = await adminApi.deleteCar(car.id);
    setMsg(res.ok ? `Видалено: ${car.title}` : res.error || 'Не вдалося видалити');
    reload();
  }

  if (error) return <ErrorMessage text={error} onRetry={reload} />;

  return (
    <>
      <form className="filters-panel" onSubmit={save} noValidate>
        <h2 className="field-wide">{editId ? `Редагування #${editId}` : 'Нове авто'}</h2>
        {CAR_FIELDS.map(([name, label, type = 'text']) => (
          <div className="field" key={name}>
            <label htmlFor={`a-${name}`}>{label}</label>
            <input id={`a-${name}`} name={name} type={type} value={form[name]} onChange={set}
              aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `a-${name}-err` : undefined} />
            {errors[name] && <p id={`a-${name}-err`} className="field-error">{errors[name]}</p>}
          </div>
        ))}
        <div className="card-actions">
          <button type="submit" className="btn btn-primary">{editId ? 'Зберегти' : 'Додати авто'}</button>
          {editId && <button type="button" className="btn btn-ghost" onClick={() => { setEditId(null); setForm(emptyCar); }}>Скасувати</button>}
        </div>
      </form>
      <p role="status" className="meta">{msg}</p>
      {!cars ? <Loader /> : (
        <div className="table-wrap">
          <table className="compare-table">
            <thead><tr><th>ID</th><th>Авто</th><th>Доба / год</th><th>Застава</th><th>Вільно</th><th>Дії</th></tr></thead>
            <tbody>
              {cars.map(car => (
                <tr key={car.id}>
                  <td>{car.id}</td><td>{car.title}{car.badge && <><br /><span className="meta">{car.badge}</span></>}</td>
                  <td>{car.pricePerDay} / {car.pricePerHour ?? 'немає'}</td><td>{car.deposit ?? 'немає'}</td><td>{car.available}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => edit(car)} aria-label={`Редагувати ${car.title}`}>Редагувати</button>{' '}
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(car)} aria-label={`Видалити ${car.title}`}>Видалити</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Reviews() {
  const { data, error, reload } = useAdminList(loadReviews);
  if (error) return <ErrorMessage text={error} onRetry={reload} />;
  if (!data) return <Loader />;
  if (!data.length) return <Empty text="Відгуків ще немає" />;

  const act = async fn => { await fn(); reload(); };

  return (
    <ul className="reviews-list">
      {[...data].sort((a, b) => a.approved - b.approved).map(r => (
        <li key={r.id}>
          <p><strong>{r.name}</strong> · {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} · авто #{r.carId}
            {r.bookingId && ` · ${r.bookingId}`} · {r.date}</p>
          <p>{r.text}</p>
          <div className="card-actions">
            <span className={`status ${r.approved ? 'status-completed' : 'status-new'}`}>{r.approved ? 'Опубліковано' : 'На модерації'}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(() => adminApi.moderate(r.id, !r.approved))}>
              {r.approved ? 'Приховати' : 'Опублікувати'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => window.confirm('Видалити відгук?') && act(() => adminApi.deleteReview(r.id))}>Видалити</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

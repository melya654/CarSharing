import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import useReviews from '../hooks/useReviews';
import useTitle from '../utils/useTitle';
import { API_URL, CARS_URL, CARS_FALLBACK, getBusy } from '../api';
import { formatDateTime, money } from '../utils/validation';
import Rating from '../components/Rating';
import { Loader, ErrorMessage } from '../components/Loader';
import NotFound from './NotFound';

export default function CarDetails({ compare }) {
  const { id } = useParams();
  // З API беремо одне авто, зі статичного json: весь список і шукаємо потрібне
  const url = API_URL ? `${CARS_URL}/${id}` : CARS_URL;
  const { data, loading, error } = useFetch(url, CARS_FALLBACK);
  const car = Array.isArray(data) ? data.find(c => c.id === Number(id)) : data;
  const { reviews, ratings } = useReviews();
  const carReviews = reviews.filter(r => r.carId === Number(id));
  const rating = ratings[id];
  const [busy, setBusy] = useState([]);

  useEffect(() => {
    getBusy(id).then(res => setBusy(res.busy || [])).catch(() => {});
  }, [id]);

  useTitle(car ? car.title : 'Авто', car && `${car.title}: ${car.year}, ${car.fuel}, від ${car.pricePerDay} грн/доба.`);

  if (loading) return <section className="section"><Loader /></section>;
  if (error && !error.includes('404')) return <section className="section"><ErrorMessage text={error} /></section>;
  if (!car) return <NotFound />;

  const inCompare = compare.ids.includes(car.id);
  const specs = [
    ['Марка', car.brand], ['Клас', car.carClass || 'не вказано'], ['Рік випуску', car.year], ['Кузов', car.body], ['Пальне', car.fuel],
    ['КПП', car.transmission], ['Потужність', `${car.power} к.с.`], ['Місць', car.seats],
    ['Вільно зараз', car.available],
  ];

  // Розмітка Schema.org для сторінки товару (SEO)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: car.title, brand: car.brand,
    offers: { '@type': 'Offer', price: car.pricePerDay, priceCurrency: 'UAH',
      availability: car.available > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
    ...(rating && { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.avg, reviewCount: rating.count } }),
  };

  return (
    <section className="section">
      <nav className="breadcrumbs" aria-label="Хлібні крихти">
        <Link to="/">Головна</Link> / <Link to="/cars">Каталог</Link> / <span>{car.title}</span>
      </nav>
      <article className="details">
        <figure className="card-img">
          <img src={'/' + car.image} alt={car.alt} width="640" height="360" />
          {car.badge && <span className="car-badge">{car.badge}</span>}
          <figcaption className="meta">
            {car.alt}
            {car.photo && (
              <span className="photo-credit">
                {' '}· Фото: {car.photo.author}, {car.photo.license},{' '}
                <a href={car.photo.source} target="_blank" rel="noreferrer">Wikimedia Commons</a> (фон прибрано)
              </span>
            )}
          </figcaption>
        </figure>
        <div>
          <h1 className="page-title">{car.title}</h1>
          {rating && <Rating value={rating.avg} count={rating.count} />}
          <p className="price price-big">від {money(car.pricePerDay)} / доба</p>
          <ul className="price-facts">
            {car.pricePerHour && <li>Погодинно: {money(car.pricePerHour)} / год, від 2 годин</li>}
            <li>Від 4 діб −10%, від 10 діб −20%, від 26 діб −30%</li>
            {car.deposit && <li>Застава: {money(car.deposit)}, повертається після оренди</li>}
            <li>300 км на добу включено, ОСЦПВ включено</li>
          </ul>
          <dl className="specs">
            {specs.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {busy.length > 0 && (
            <div className="busy-list">
              <p><strong>Заброньовано на дати:</strong></p>
              <ul>{busy.slice(0, 5).map(b => <li key={b.start}>{formatDateTime(b.start)} – {formatDateTime(b.end)}</li>)}</ul>
            </div>
          )}
          <div className="card-actions">
            {car.available > 0
              ? <Link className="btn btn-primary" to={`/contacts?car=${car.id}`}>Розрахувати і забронювати</Link>
              : <span className="stock stock-out">Немає в наявності</span>}
            <button type="button" className="btn btn-ghost" onClick={() => compare.toggle(car.id)}>
              {inCompare ? 'У порівнянні' : 'До порівняння'}
            </button>
          </div>
        </div>
      </article>

      <section className="car-reviews" aria-labelledby="car-reviews-title">
        <h2 id="car-reviews-title">Відгуки про {car.title}</h2>
        {carReviews.length ? (
          <ul className="reviews-list">
            {carReviews.map(r => (
              <li key={r.id}>
                <p><strong>{r.name}</strong> · <span role="img" aria-label={`${r.rating} з 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> · <span className="meta">{r.date}</span></p>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
        ) : <p className="meta">Відгуків ще немає. Відгук можна залишити після оренди на сторінці <Link to="/booking-status">«Статус заявки»</Link>.</p>}
      </section>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </section>
  );
}

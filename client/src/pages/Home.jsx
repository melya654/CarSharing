import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import useReviews from '../hooks/useReviews';
import useTitle from '../utils/useTitle';
import { CARS_URL, CARS_FALLBACK } from '../api';
import CarList from '../components/CarList';
import TrustBlock from '../components/TrustBlock';
import Rating from '../components/Rating';
import { Loader, ErrorMessage } from '../components/Loader';

export default function Home({ compare }) {
  useTitle('Прокат і каршерінг авто', 'AUTOM — оренда авто погодинно та подобово в Івано-Франківську і Буковелі. Ціна з усіма опціями до бронювання.');
  const { data, loading, error, reload } = useFetch(CARS_URL, CARS_FALLBACK);
  const { reviews, ratings } = useReviews();
  const popular = (data || []).filter(c => c.available > 0).slice(0, 3);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const carTitle = id => (data || []).find(c => c.id === id)?.title;

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <h1>Авто, коли воно потрібне</h1>
          <p>Від 2 годин до кількох місяців. Оберіть машину, порівняйте характеристики і побачте повну ціну ще до бронювання.</p>
          <div className="hero-actions">
            <Link className="btn btn-primary" to="/cars">Обрати авто</Link>
            <Link className="btn btn-outline" to="/contacts">Розрахувати вартість</Link>
          </div>
          {/* місце під рейтинг резервуємо одразу, щоб сторінка не стрибала (CLS) */}
          <div className="hero-rating">{reviews.length > 0 && <Rating value={avg} count={reviews.length} />}</div>
        </div>
        <img className="hero-img" src="/images/audi-rs7.webp" alt="Audi RS7 — флагман автопарку AUTOM"
          width="640" height="360" fetchPriority="high" />
      </section>

      <section className="section" aria-labelledby="trust-title">
        <h2 id="trust-title" className="sr-only">Чому AUTOM</h2>
        <TrustBlock />
      </section>

      <section className="section" aria-labelledby="steps-title">
        <h2 id="steps-title">Як це працює</h2>
        <ol className="steps-grid">
          <li><strong>1</strong><span>Оберіть авто в каталозі за фільтрами</span></li>
          <li><strong>2</strong><span>Вкажіть дати й опції і побачте повну ціну</span></li>
          <li><strong>3</strong><span>Залиште заявку, менеджер передзвонить за 15 хвилин</span></li>
          <li><strong>4</strong><span>Заберіть авто або замовте подачу</span></li>
        </ol>
      </section>

      <section className="section section-alt" aria-labelledby="popular-title">
        <h2 id="popular-title">Популярні зараз</h2>
        {loading && <Loader />}
        {error && <ErrorMessage text={error} onRetry={reload} />}
        {data && <CarList cars={popular} compare={compare} ratings={ratings} />}
        <p className="center more-link"><Link className="btn btn-ghost" to="/cars">Увесь автопарк →</Link></p>
      </section>

      <section className="section" aria-labelledby="promo-title">
        <h2 id="promo-title">Акції</h2>
        <ul className="promo-grid">
          <li><strong>−10%</strong><span>на першу оренду з промокодом <code>FIRST10</code></span></li>
          <li><strong>−15%</strong><span>якщо бронюєте за 14 днів і раніше</span></li>
          <li><strong>до −30%</strong><span>за тривалу оренду: від 4, 10 і 26 діб</span></li>
        </ul>
        <p className="center more-link"><Link to="/terms">Усі умови і тарифи →</Link></p>
      </section>

      {reviews.length > 0 && (
        <section className="section section-alt" aria-labelledby="reviews-title">
          <h2 id="reviews-title">Відгуки клієнтів</h2>
          <ul className="reviews-list reviews-grid">
            {reviews.slice(0, 3).map(r => (
              <li key={r.id}>
                <p><strong>{r.name}</strong> · <span aria-label={`${r.rating} з 5`}>{'★'.repeat(r.rating)}</span></p>
                <p>{r.text}</p>
                {carTitle(r.carId) && <p className="meta"><Link to={`/cars/${r.carId}`}>{carTitle(r.carId)}</Link></p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

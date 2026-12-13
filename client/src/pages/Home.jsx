import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadAnime, reducedMotion } from '../utils/motion';
import useFetch from '../hooks/useFetch';
import useReviews from '../hooks/useReviews';
import useTitle from '../utils/useTitle';
import { CARS_URL, CARS_FALLBACK, PRICING_URL, PRICING_FALLBACK } from '../api';
import { CAR_CLASSES } from '../utils/filterCars';
import { money } from '../utils/validation';
import CarList from '../components/CarList';
import CarFinder from '../components/CarFinder';
import DeliveryMap from '../components/DeliveryMap';
import AddressCard from '../components/AddressCard';
import Glyph from '../components/Glyph';
import Rating from '../components/Rating';
import { Loader, ErrorMessage } from '../components/Loader';

const CLASS_NOTE = {
  'Економ': 'Для міста і щоденних справ',
  'Комфорт': 'Кросовери, хетчбеки і пікап для Карпат',
  'Бізнес': 'Седани з автоматом для відряджень',
  'Преміум': 'Для подій, фотосесій і далеких поїздок',
  'Мінівен': 'Сім і вісім місць для компанії',
};

export default function Home({ compare }) {
  useTitle('Прокат і каршерінг авто', 'AUTOM: оренда авто погодинно та подобово в Івано-Франківську і по області. Повна ціна з опціями ще до бронювання.');
  const { data, loading, error, reload } = useFetch(CARS_URL, CARS_FALLBACK);
  const { data: pricing } = useFetch(PRICING_URL, PRICING_FALLBACK);
  const { reviews, ratings } = useReviews();
  const cars = data || [];
  const popular = cars.filter(c => c.available > 0 && c.badge).slice(0, 4);
  const cheapest = cars.length ? Math.min(...cars.map(c => c.pricePerDay)) : null;
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const heroCar = cars.find(c => c.image?.includes('audi-rs7'));
  const navigate = useNavigate();
  const fleet = useRef(null);

  // Клік по Audi: авто трохи здає назад і від'їжджає вліво, потім відкривається його сторінка
  function driveOff(e) {
    if (reducedMotion() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const to = e.currentTarget.getAttribute('href');
    const img = e.currentTarget.querySelector('img');
    loadAnime()
      .then(({ animate }) => animate(img, {
        translateX: [0, 14, -560], opacity: [1, 1, 0], duration: 520, ease: 'inQuad', onComplete: () => navigate(to),
      }))
      .catch(() => navigate(to));
  }

  // Плитки автопарку з'являються одна за одною, коли блок уперше доходить до екрана, а «19» рахується від нуля.
  // Якщо блок уже на екрані при завантаженні, нічого не робимо: не ховаємо те, що людина вже бачить.
  useEffect(() => {
    const grid = fleet.current;
    if (!grid || !grid.children.length || reducedMotion() || typeof IntersectionObserver === 'undefined') return;
    if (grid.getBoundingClientRect().top < window.innerHeight) return;
    const tiles = [...grid.children];
    const show = () => tiles.forEach(t => { t.style.opacity = ''; t.style.transform = ''; });
    tiles.forEach(t => { t.style.opacity = '0'; });
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      loadAnime().then(({ animate, stagger }) => {
        animate(tiles, { opacity: [0, 1], translateY: [32, 0], duration: 650, delay: stagger(70), ease: 'outCubic', onComplete: show });
        const num = grid.querySelector('.class-count');
        if (num) {
          const total = Number(num.textContent);
          const obj = { n: 0 };
          num.textContent = '0';
          animate(obj, { n: total, duration: 1100, ease: 'outCubic', onUpdate: () => { num.textContent = Math.round(obj.n); } });
        }
      }).catch(show);
    }, { threshold: 0.15 });
    io.observe(grid);
    return () => { io.disconnect(); show(); };
  }, [cars.length]);
  const carTitle = id => cars.find(c => c.id === id)?.title;

  // Плитка на кожен клас: скільки авто, ціна від і найяскравіше авто класу для фото
  const classes = CAR_CLASSES.map(name => {
    const list = cars.filter(c => c.carClass === name);
    if (!list.length) return null;
    const hero = [...list].sort((a, b) => b.pricePerDay - a.pricePerDay)[0];
    return { name, count: list.length, from: Math.min(...list.map(c => c.pricePerDay)), hero };
  }).filter(Boolean);

  return (
    <>
      <section className="section hero-split" aria-labelledby="hero-title">
        <div className="panel panel-sand hero-copy">
          <span className="chip">Власний автопарк в Івано-Франківську</span>
          <h1 id="hero-title">Авто, коли воно потрібне</h1>
          <p>Від 2 годин до кількох місяців. Оберіть машину, порівняйте характеристики і побачте повну ціну ще до бронювання.</p>
          <div className="hero-actions">
            <Link className="btn btn-dark" to="/cars">Обрати авто</Link>
            <Link className="btn btn-line-dark" to="/contacts">Розрахувати вартість</Link>
          </div>
          {/* місце під рейтинг резервуємо одразу, щоб сторінка не стрибала (CLS) */}
          <div className="hero-rating">{reviews.length > 0 && <Rating value={avg} count={reviews.length} />}</div>
        </div>
        <div className="panel panel-pine hero-visual">
          <Link className="hero-car-link" to={heroCar ? `/cars/${heroCar.id}` : '/cars'} onClick={driveOff}>
            <img className="hero-img" src="/images/audi-rs7.webp" alt="Audi RS7, флагман автопарку AUTOM"
              width="640" height="360" fetchPriority="high" />
          </Link>
        </div>
      </section>

      <section className="info-strip" aria-label="Коротко про сервіс">
        <div className="info-item"><span className="info-icon"><Glyph name="pin" /></span>
          <p><strong>Офіс і видача</strong><span>вул. Незалежності, 1</span></p></div>
        <div className="info-item"><span className="info-icon"><Glyph name="route" /></span>
          <p><strong>Подача по області</strong><span>по місту безкоштовно</span></p></div>
        <div className="info-item"><span className="info-icon"><Glyph name="clock" /></span>
          <p><strong>Від 2 годин</strong><span>до доби рахуємо погодинно</span></p></div>
      </section>

      <section className="section" aria-labelledby="classes-title">
        <div className="section-head">
          <h2 id="classes-title">Автопарк</h2>
        </div>
        {loading && <Loader />}
        {error && <ErrorMessage text={error} onRetry={reload} />}
        <div className="class-grid" ref={fleet}>
          {classes.map((c, i) => (
            <article key={c.name} className={'class-tile ' + (i % 2 ? 'panel-sage' : 'panel-sand')}>
              {/* назва веде в каталог класу (клікабельна вся плитка), фото веде на сторінку цього авто */}
              <Link className="class-name class-link" to={`/cars?class=${encodeURIComponent(c.name)}`}>{c.name}</Link>
              <span className="class-note">{CLASS_NOTE[c.name]}</span>
              <Link className="class-car" to={`/cars/${c.hero.id}`}>
                <img src={'/' + c.hero.image} alt={c.hero.alt} width="400" height="225" loading="lazy" />
                <span className="class-car-name">{c.hero.title}</span>
              </Link>
              <span className="class-chips">
                <span className="chip chip-light">{c.count} авто</span>
                <span className="chip chip-light">від {money(c.from)}</span>
              </span>
            </article>
          ))}
          {cars.length > 0 && (
            <Link to="/cars" className="class-tile panel-pine class-all">
              <span className="class-name">Усі авто</span>
              <span className="class-note">Фільтри за кузовом, пальним, КПП і ціною, порівняння до трьох авто</span>
              <span className="class-count">{cars.length}</span>
              <span className="class-chips"><span className="chip">від {money(cheapest)} за добу</span></span>
            </Link>
          )}
        </div>
      </section>

      {cars.length > 0 && (
        <section className="section" aria-labelledby="finder-title">
          <div className="section-head">
            <h2 id="finder-title">Яке авто підійде</h2>
          </div>
          <CarFinder cars={cars} />
        </section>
      )}

      <section className="section" aria-labelledby="who-title">
        <div className="section-head">
          <h2 id="who-title">Для себе і для бізнесу</h2>
        </div>
        <div className="duo">
          <article className="panel panel-sand">
            <span className="chip">Приватним клієнтам</span>
            <h3>Берете для себе</h3>
            <dl className="rows rows-dark">
              <div><dt>Мінімальна оренда</dt><dd>2 години</dd></div>
              <div><dt>Подача по місту</dt><dd>безкоштовно</dd></div>
              <div><dt>Скасування</dt><dd>за 24 години без оплати</dd></div>
              <div><dt>Перша оренда</dt><dd>−10% з FIRST10</dd></div>
            </dl>
            <Link className="btn btn-dark" to="/contacts">Розрахувати вартість</Link>
          </article>
          <article className="panel panel-pine">
            <span className="chip chip-light">Компаніям</span>
            <h3>Орендуєте для бізнесу</h3>
            <dl className="rows">
              <div><dt>Договір і рахунок</dt><dd>раз на місяць</dd></div>
              <div><dt>Оренда від 26 діб</dt><dd>−30%</dd></div>
              <div><dt>Авто з водієм</dt><dd>для гостей і подій</dd></div>
              <div><dt>Подача</dt><dd>в офіс чи аеропорт</dd></div>
            </dl>
            <Link className="btn btn-light" to="/contacts">Залишити запит</Link>
          </article>
        </div>
        <ol className="steps-row">
          <li><span className="step-num">1</span><p><strong>Оберіть авто</strong><span>у каталозі чи через підбір вище</span></p></li>
          <li><span className="step-num">2</span><p><strong>Вкажіть дати й опції</strong><span>повну ціну видно одразу</span></p></li>
          <li><span className="step-num">3</span><p><strong>Отримайте ключі</strong><span>в офісі або з подачею</span></p></li>
        </ol>
      </section>

      {popular.length > 0 && (
        <section className="section popular" aria-labelledby="popular-title">
          <div className="section-head">
            <h2 id="popular-title">Популярні зараз</h2>
            <p><Link to="/cars">Увесь автопарк</Link></p>
          </div>
          <CarList cars={popular} compare={compare} ratings={ratings} />
        </section>
      )}

      {pricing?.delivery && (
        <section className="section" aria-labelledby="delivery-title">
          <div className="panel panel-sand delivery">
            <div>
              <h2 id="delivery-title">Подаємо по області і в Європу</h2>
              <p>По Івано-Франківську, на вокзал і в аеропорт авто привеземо безкоштовно. За межами міста рахуємо кілометри від офісу: {pricing.delivery.pricePerKm} грн за км в один бік. Оберіть місто або клацніть будь-де на мапі, і ціна порахується сама.</p>
              {pricing.delivery.abroad && (
                <p>У країни Європи веземо лише дорогами, без поромів і перельотів: {pricing.delivery.abroad.pricePerKm} грн за км і {money(pricing.delivery.abroad.fee)} за оформлення виїзду. Росія і Білорусь недоступні.</p>
              )}
              <p><Link to="/terms#delivery">Таблиця відстаней і цін</Link></p>
            </div>
            <DeliveryMap delivery={pricing.delivery} />
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="section" aria-labelledby="reviews-title">
          <div className="section-head">
            <h2 id="reviews-title">Відгуки клієнтів</h2>
            <p>Публікуємо лише відгуки після завершеної оренди.</p>
          </div>
          <ul className="reviews-list reviews-grid">
            {reviews.slice(0, 3).map(r => (
              <li key={r.id}>
                <p><strong>{r.name}</strong> · <span role="img" aria-label={`${r.rating} з 5`}>{'★'.repeat(r.rating)}</span></p>
                <p>{r.text}</p>
                {carTitle(r.carId) && <p className="meta"><Link to={`/cars/${r.carId}`}>{carTitle(r.carId)}</Link></p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section" aria-labelledby="office-title">
        <div className="section-head">
          <h2 id="office-title">Приїжджайте в офіс</h2>
          <p>Тут можна оглянути авто, підписати договір і забрати ключі.</p>
        </div>
        <div className="duo duo-wide">
          <AddressCard />
          <article className="panel panel-sage promo-card">
            <span className="chip chip-light">Акції</span>
            <dl className="rows rows-dark">
              <div><dt>Перша оренда</dt><dd>−10%, код FIRST10</dd></div>
              <div><dt>Бронювання за 14 днів</dt><dd>−15%</dd></div>
              <div><dt>Від 4 / 10 / 26 діб</dt><dd>−10 / 20 / 30%</dd></div>
            </dl>
            <p><Link to="/terms">Усі умови і тарифи</Link></p>
          </article>
        </div>
      </section>
    </>
  );
}

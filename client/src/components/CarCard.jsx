import { Link } from 'react-router-dom';
import Rating from './Rating';

export default function CarCard({ car, rating, inCompare, compareFull, onToggleCompare }) {
  const disabled = !inCompare && compareFull;

  return (
    <article className="card">
      <div className="card-img">
        {/* фото теж веде на сторінку авто; для читачів екрана вистачає посилання в назві */}
        <Link to={`/cars/${car.id}`} tabIndex={-1} aria-hidden="true">
          <img src={'/' + car.image} alt="" width="400" height="225" loading="lazy" />
        </Link>
        {car.badge && <span className="car-badge">{car.badge}</span>}
      </div>
      <div className="card-info">
        <p className="meta">{car.carClass && <span className="car-class">{car.carClass}</span>}{car.body} · {car.year} · {car.fuel}</p>
        <h3><Link to={`/cars/${car.id}`}>{car.title}</Link></h3>
        {rating && <Rating value={rating.avg} count={rating.count} />}
        <p className="meta">{car.transmission} · {car.power} к.с. · {car.seats} місць</p>
        <p className="price">
          від {car.pricePerDay.toLocaleString('uk-UA')} грн / доба
          {car.pricePerHour && <span className="price-hour">або {car.pricePerHour} грн / год</span>}
        </p>
        <p className={car.available > 0 ? 'stock' : 'stock stock-out'}>
          {car.available > 0 ? `Вільно: ${car.available}` : 'Немає в наявності'}
        </p>
        <div className="card-actions">
          <Link className="btn btn-primary" to={`/cars/${car.id}`}>Детальніше</Link>
          <label className={'compare-check' + (disabled ? ' is-disabled' : '')}>
            <input
              type="checkbox"
              checked={inCompare}
              disabled={disabled}
              onChange={() => onToggleCompare(car.id)}
            />
            Порівняти
          </label>
        </div>
      </div>
    </article>
  );
}

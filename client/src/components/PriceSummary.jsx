import { money } from '../utils/validation';
import { useCountUp } from '../utils/motion';

// Сума «доїжджає» до нового значення, коли змінюються дати чи опції
function Total({ value }) {
  return <>{money(useCountUp(value, 500))}</>;
}

const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
export const daysText = n => `${n} ${plural(n, 'доба', 'доби', 'діб')}`;
export const hoursText = n => `${n} ${plural(n, 'година', 'години', 'годин')}`;

// Розкладка ціни: оренда, знижки, опції, разом і застава
export default function PriceSummary({ price, car }) {
  if (!price) return null;
  if (!price.ok) return <p className="price-summary-empty">{price.error}</p>;

  return (
    <div className="price-summary" aria-live="polite">
      <h3>Вартість оренди</h3>
      <dl>
        <div>
          <dt>
            {price.mode === 'hour'
              ? `Погодинно: ${hoursText(price.hours)} × ${money(car.pricePerHour)}`
              : `Подобово: ${daysText(price.days)} × ${money(car.pricePerDay)}`}
          </dt>
          <dd>{money(price.base)}</dd>
        </div>
        {price.durationOff > 0 && (
          <div className="discount"><dt>Знижка за тривалість −{price.durationPct}%</dt><dd>−{money(price.durationOff)}</dd></div>
        )}
        {price.bonusOff > 0 && (
          <div className="discount"><dt>{price.bonusLabel} −{price.bonusPct}%</dt><dd>−{money(price.bonusOff)}</dd></div>
        )}
        {price.delivery && (
          <div>
            <dt>
              Подача: {price.delivery.km
                ? `${price.delivery.name.split(' (')[0]}, ${price.delivery.km} км × ${price.delivery.pricePerKm} грн`
                : 'по Івано-Франківську'}
            </dt>
            <dd>{price.delivery.cost ? money(price.delivery.cost) : 'безкоштовно'}</dd>
          </div>
        )}
        {price.extras.map(e => (
          <div key={e.id}><dt>{e.name}</dt><dd>{e.cost ? money(e.cost) : 'безкоштовно'}</dd></div>
        ))}
        <div className="total"><dt>Разом до сплати</dt><dd><Total value={price.total} /></dd></div>
        <div className="deposit"><dt>Застава (повертається після оренди)</dt><dd>{money(price.deposit)}</dd></div>
      </dl>
      {price.hint && <p className="meta">{price.hint}</p>}
      {price.promoError && <p className="field-error">{price.promoError}</p>}
      <p className="meta">Без прихованих платежів. Безкоштовне скасування за 24 години до початку оренди.</p>
    </div>
  );
}

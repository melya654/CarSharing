import { useState } from 'react';
import { money } from '../utils/validation';

// Схема подачі: пунктирна дуга від Івано-Франківська до обраного населеного пункту з ціною
export default function RouteMap({ delivery }) {
  const places = (delivery?.places || []).filter(p => p.km > 0);
  const [id, setId] = useState('bukovel');
  const place = places.find(p => p.id === id) || places[places.length - 1];
  if (!place) return null;
  const cost = place.km * delivery.pricePerKm;

  return (
    <div className="route">
      <div className="route-map">
        <svg viewBox="0 0 320 130" role="img" aria-label={`Від Івано-Франківська до ${place.name}: ${place.km} км, ${money(cost)}`}>
          <path d="M40 95 Q160 10 280 95" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
          <circle cx="40" cy="95" r="8" className="route-dot" />
          <circle cx="280" cy="95" r="8" className="route-dot" />
          <text x="40" y="122" textAnchor="middle" className="route-label">Івано-Франківськ</text>
          <text x="280" y="122" textAnchor="middle" className="route-label">{place.name}</text>
        </svg>
        <span className="route-chip">{place.km} км · {money(cost)}</span>
      </div>
      <div className="pill-group route-pills" role="group" aria-label="Куди подати авто">
        {places.filter(p => ['halych', 'kalush', 'yaremche', 'kolomyia', 'bukovel', 'verkhovyna'].includes(p.id)).map(p => (
          <button key={p.id} type="button" className={'pill-option' + (p.id === place.id ? ' is-on' : '')}
            aria-pressed={p.id === place.id} onClick={() => setId(p.id)}>{p.name}</button>
        ))}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../utils/validation';

// Схема Івано-Франківської області: населені пункти стоять за реальними координатами.
// Клік по точці бере відстань з таблиці тарифів, клік деінде рахує відстань від офісу
// по прямій × коефіцієнт доріг (приблизно, точну ціну підтверджує менеджер).
const BOX = { lonMin: 23.75, latMax: 49.5, pad: 18, scale: 260, kx: Math.cos(48.8 * Math.PI / 180) };
const W = 400, H = 410;
const MAJOR = ['halych', 'kalush', 'rohatyn', 'dolyna', 'nadvirna', 'kolomyia', 'bukovel', 'verkhovyna', 'sniatyn', 'kosiv', 'horodenka'];
const CITY_KM = 6; // у межах міста подача безкоштовна

const toXY = (lat, lon) => [
  BOX.pad + (lon - BOX.lonMin) * BOX.kx * BOX.scale,
  BOX.pad + (BOX.latMax - lat) * BOX.scale,
];
const toLatLon = (x, y) => [BOX.latMax - (y - BOX.pad) / BOX.scale, BOX.lonMin + (x - BOX.pad) / (BOX.kx * BOX.scale)];
const path = pts => 'M' + pts.map(([lat, lon]) => toXY(lat, lon).map(n => n.toFixed(1)).join(' ')).join(' L');

// Відстань по прямій між двома точками на Землі, км
function haversine(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const MOUNTAINS = path([[49.05, 23.75], [48.86, 24.18], [48.72, 24.42], [48.58, 24.66], [48.46, 24.98], [48.3, 25.3], [48.05, 25.42], [48.05, 23.75]]) + ' Z';
const DNISTER = path([[49.3, 24.08], [49.12, 24.55], [49.13, 24.73], [49.02, 25.0], [48.92, 25.25], [48.8, 25.45], [48.62, 25.75]]);

export default function DeliveryMap({ delivery }) {
  const office = delivery.office || { lat: 48.9226, lon: 24.7111 };
  const factor = delivery.roadFactor || 1.3;
  const places = (delivery.places || []).filter(p => p.lat && p.km > 0);
  const [sel, setSel] = useState({ id: 'bukovel' });
  if (!places.length) return null;

  const place = sel.id ? places.find(p => p.id === sel.id) || places[places.length - 1] : null;
  const point = place ? { lat: place.lat, lon: place.lon } : sel;
  let km, name, exact = true;
  if (place) {
    km = place.km; name = place.name;
  } else {
    const straight = haversine(office, point);
    km = straight < CITY_KM ? 0 : Math.max(5, Math.round(straight * factor / 5) * 5);
    const near = [...places].sort((a, b) => haversine(a, point) - haversine(b, point))[0];
    name = km === 0 ? 'Івано-Франківськ' : `Своя точка, найближче: ${near.name}`;
    exact = false;
  }
  const cost = km * delivery.pricePerKm;

  function pick(e) {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const { x, y } = pt.matrixTransform(svg.getScreenCTM().inverse());
    // поруч з населеним пунктом: беремо його відстань з таблиці
    const hit = places.find(p => { const [px, py] = toXY(p.lat, p.lon); return Math.hypot(px - x, py - y) < 9; });
    if (hit) { setSel({ id: hit.id }); return; }
    const [lat, lon] = toLatLon(x, y);
    setSel({ lat, lon });
  }

  const [ox, oy] = toXY(office.lat, office.lon);
  const [sx, sy] = toXY(point.lat, point.lon);

  return (
    <div className="dmap">
      <div className="dmap-canvas">
        <svg viewBox={`0 0 ${W} ${H}`} onClick={pick} role="img"
          aria-label={`Схема області. Обрано: ${name}, ${km} км, ${km ? money(cost) : 'безкоштовно'}`}>
          <path d={MOUNTAINS} className="dmap-mountains" />
          <text x={toXY(48.16, 23.9)[0]} y={toXY(48.16, 23.9)[1]} className="dmap-area">Карпати</text>
          <path d={DNISTER} className="dmap-river" />
          <text x={toXY(49.2, 24.95)[0]} y={toXY(49.2, 24.95)[1]} className="dmap-area">Дністер</text>
          <line x1={ox} y1={oy} x2={sx} y2={sy} className="dmap-line" />
          {places.map(p => {
            const [x, y] = toXY(p.lat, p.lon);
            const on = place?.id === p.id;
            return (
              <g key={p.id} className={'dmap-place' + (on ? ' is-on' : '')}>
                <circle cx={x} cy={y} r={on ? 7 : 4.5} />
                {(on || MAJOR.includes(p.id)) && <text x={x + 9} y={y + 4}>{p.name}</text>}
              </g>
            );
          })}
          {!place && <rect x={sx - 6} y={sy - 6} width="12" height="12" className="dmap-pin" transform={`rotate(45 ${sx} ${sy})`} />}
          <rect x={ox - 8} y={oy - 8} width="16" height="16" className="dmap-office" />
          <text x={ox + 12} y={oy - 8} className="dmap-office-label">Офіс, Івано-Франківськ</text>
        </svg>
        <span className="route-chip">{km ? `${km} км · ${money(cost)}` : 'безкоштовно'}</span>
      </div>

      <div className="dmap-result" aria-live="polite">
        <p className="dmap-name">{name}</p>
        <p className="meta">
          {km === 0 ? 'По місту подаємо безкоштовно.'
            : exact ? `${km} км від офісу дорогою, ${delivery.pricePerKm} грн за км в один бік.`
              : `Приблизно ${km} км дорогою. Точну ціну підтвердить менеджер після заявки.`}
        </p>
      </div>
      <div className="dmap-controls">
        <label htmlFor="dmap-select">Оберіть населений пункт або клацніть на схемі</label>
        <select id="dmap-select" value={place?.id || ''} onChange={e => setSel({ id: e.target.value })}>
          {!place && <option value="">Своя точка на схемі</option>}
          {places.map(p => <option key={p.id} value={p.id}>{p.name}: {p.km} км, {money(p.km * delivery.pricePerKm)}</option>)}
        </select>
        <Link className="btn btn-dark" to={place ? `/contacts?delivery=${place.id}` : '/contacts'}>Забронювати з подачею</Link>
      </div>
    </div>
  );
}

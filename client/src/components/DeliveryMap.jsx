import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../utils/validation';

// Справжня мапа (OpenStreetMap + Leaflet). Клік по населеному пункту бере відстань з таблиці тарифів,
// клік у будь-яке інше місце ставить точку, а відстань дорогою від офісу рахує сервіс маршрутів OSRM.
// Leaflet вантажимо, лише коли мапа наближається до екрана, щоб не гальмувати першу сторінку.
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const CITY_KM = 6; // у межах міста подача безкоштовна
const PINE = '#2f4a3a', COPPER = '#c8692f', SAND = '#f3ece0';

// Відстань по прямій, км: запасний варіант, якщо сервіс маршрутів недоступний
function haversine(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export default function DeliveryMap({ delivery }) {
  const office = delivery.office || { lat: 48.9226, lon: 24.7111 };
  const factor = delivery.roadFactor || 1.3;
  const places = (delivery.places || []).filter(p => p.lat && p.km > 0);
  const [sel, setSel] = useState({ id: 'bukovel', fit: false });
  const [route, setRoute] = useState(null); // { km, approx, line: [[lat, lon]...] }
  const [ready, setReady] = useState(false);
  const box = useRef(null);
  const leaflet = useRef(null);

  const place = sel.id ? places.find(p => p.id === sel.id) : null;
  const point = place ? { lat: place.lat, lon: place.lon } : sel;

  // 1. Створюємо мапу, коли блок майже на екрані
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let map, cancelled = false;
    const io = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
      if (cancelled) return;
      map = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false })
        .setView([48.72, 24.72], 8);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.marker([office.lat, office.lon], {
        icon: L.divIcon({ className: 'dmap-office-icon', iconSize: [18, 18] }), keyboard: false,
      }).addTo(map).bindTooltip('Офіс AUTOM, Івано-Франківськ');
      for (const p of places) {
        L.circleMarker([p.lat, p.lon], { radius: 6, color: PINE, weight: 2, fillColor: SAND, fillOpacity: 1 })
          .addTo(map)
          .bindTooltip(`${p.name}: ${p.km} км, ${money(p.km * delivery.pricePerKm)}`)
          .on('click', e => { L.DomEvent.stopPropagation(e); setSel({ id: p.id }); });
      }
      map.on('click', e => setSel({ lat: e.latlng.lat, lon: e.latlng.lng }));
      leaflet.current = { L, map, layer: L.layerGroup().addTo(map) };
      setReady(true);
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); map?.remove(); leaflet.current = null; };
  // мапу створюємо один раз, дані тарифів у ній не змінюються
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Рахуємо відстань: з таблиці для населених пунктів, маршрутом OSRM для своєї точки
  useEffect(() => {
    if (!point?.lat) return;
    const straight = haversine(office, point);
    const fallback = { km: straight < CITY_KM ? 0 : Math.max(5, Math.round(straight * factor)), approx: true, line: null };
    if (!place && straight < CITY_KM) { setRoute({ km: 0, approx: false, line: null }); return; }
    const ctrl = new AbortController();
    setRoute(r => ({ ...(r || fallback), loading: true }));
    fetch(`${OSRM}${office.lon},${office.lat};${point.lon},${point.lat}?overview=simplified&geometries=geojson`, { signal: ctrl.signal })
      .then(r => r.json())
      .then(d => {
        const r0 = d.routes?.[0];
        if (!r0) throw new Error('no route');
        const line = r0.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        setRoute(place ? { km: place.km, approx: false, line } : { km: Math.round(r0.distance / 1000), approx: false, line, road: true });
      })
      .catch(e => { if (e.name !== 'AbortError') setRoute(place ? { km: place.km, approx: false, line: null } : fallback); });
    return () => ctrl.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  // 3. Малюємо точку і маршрут
  useEffect(() => {
    const lf = leaflet.current;
    if (!ready || !lf || !point?.lat) return;
    const { L, map, layer } = lf;
    layer.clearLayers();
    const line = route?.line || [[office.lat, office.lon], [point.lat, point.lon]];
    L.polyline(line, { color: PINE, weight: 4, opacity: .85, dashArray: route?.line ? null : '8 8' }).addTo(layer);
    L.circleMarker([point.lat, point.lon], { radius: 9, color: '#1b211d', weight: 2, fillColor: COPPER, fillOpacity: 1, interactive: false }).addTo(layer);
    if (sel.fit) map.fitBounds(L.latLngBounds(line).pad(0.25), { maxZoom: 11 });
  }, [ready, route, sel, point?.lat, point?.lon, office.lat, office.lon]);

  if (!places.length) return null;
  const km = route?.km ?? place?.km ?? 0;
  const cost = km * delivery.pricePerKm;
  const coords = point?.lat ? `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}` : '';
  const name = place ? place.name : km === 0 ? 'Івано-Франківськ' : 'Своя точка на мапі';
  const note = !place && point?.lat ? `Подача на точку з мапи: ${coords}, приблизно ${km} км.` : '';

  return (
    <div className="dmap">
      <div className="dmap-canvas">
        <div ref={box} className="dmap-leaflet" role="region" aria-label="Мапа подачі: клацніть, щоб поставити точку" />
        <span className="route-chip">{route?.loading ? 'рахуємо…' : km ? `${km} км · ${money(cost)}` : 'безкоштовно'}</span>
      </div>

      <div className="dmap-result" aria-live="polite">
        <p className="dmap-name">{name}</p>
        <p className="meta">
          {km === 0 ? 'По місту подаємо безкоштовно.'
            : place ? `${km} км від офісу дорогою, ${delivery.pricePerKm} грн за км в один бік.`
              : route?.road ? `${km} км дорогою від офісу (${coords}). Ціну підтвердить менеджер після заявки.`
                : `Приблизно ${km} км від офісу. Точну ціну підтвердить менеджер після заявки.`}
        </p>
      </div>
      <div className="dmap-controls">
        <label htmlFor="dmap-select">Оберіть населений пункт або клацніть на мапі</label>
        <select id="dmap-select" value={place?.id || ''} onChange={e => setSel({ id: e.target.value, fit: true })}>
          {!place && <option value="">Своя точка на мапі</option>}
          {places.map(p => <option key={p.id} value={p.id}>{p.name}: {p.km} км, {money(p.km * delivery.pricePerKm)}</option>)}
        </select>
        <Link className="btn btn-dark" to={place ? `/contacts?delivery=${place.id}` : '/contacts'} state={note ? { note } : undefined}>
          Забронювати з подачею
        </Link>
      </div>
    </div>
  );
}

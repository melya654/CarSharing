import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../utils/validation';
import { loadAnime, reducedMotion, useCountUp } from '../utils/motion';

// Справжня мапа (OpenStreetMap + Leaflet).
// Населений пункт області: відстань і ціна з таблиці тарифів.
// Своя точка: країну визначає геокодер Nominatim, відстань дорогою рахує OSRM.
// По Україні тариф за км, у країни Європи окремий тариф і збір за виїзд.
// Маршрути з поромом чи поїздом (острови, Британія) не пропонуємо: лише дорогами.
// Leaflet вантажимо, лише коли мапа наближається до екрана, щоб не гальмувати першу сторінку.
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&accept-language=uk';
const CITY_KM = 6; // у межах міста подача безкоштовна
const PINE = '#2f4a3a', COPPER = '#c8692f', SAND = '#f3ece0';
const VIEWS = { region: { center: [48.72, 24.72], zoom: 8 }, europe: { center: [49.5, 15], zoom: 4 } };

// Відстань по прямій, км: запасний варіант, якщо сервіс маршрутів недоступний
function haversine(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const getJson = (url, signal) => fetch(url, { signal }).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))));

// Ціна своєї точки: по Україні тариф за км, за кордоном тариф для Європи плюс збір
function pointCost(route, delivery) {
  if (!route || route.status !== 'ok') return null;
  if (route.abroad) return delivery.abroad.fee + route.km * delivery.abroad.pricePerKm;
  return route.km * delivery.pricePerKm;
}

export default function DeliveryMap({ delivery }) {
  const office = delivery.office || { lat: 48.9226, lon: 24.7111 };
  const factor = delivery.roadFactor || 1.3;
  const abroad = delivery.abroad;
  const places = (delivery.places || []).filter(p => p.lat && p.km > 0);
  const [sel, setSel] = useState({ id: 'bukovel', fit: false });
  const [route, setRoute] = useState(null);
  const [view, setView] = useState('region');
  const [ready, setReady] = useState(false);
  const box = useRef(null);
  const leaflet = useRef(null);
  const drawn = useRef(null);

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
      map = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, minZoom: 3, worldCopyJump: true })
        .setView(VIEWS.region.center, VIEWS.region.zoom);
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
      map.on('click', e => setSel({ lat: e.latlng.lat, lon: L.Util.wrapNum(e.latlng.lng, [-180, 180], true) }));
      leaflet.current = { L, map, layer: L.layerGroup().addTo(map) };
      setReady(true);
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); map?.remove(); leaflet.current = null; };
  // мапу створюємо один раз, дані тарифів у ній не змінюються
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Рахуємо маршрут і ціну
  useEffect(() => {
    if (!point?.lat) return;
    const straight = haversine(office, point);
    if (!place && straight < CITY_KM) { setRoute({ status: 'ok', km: 0, line: null, country: 'Україна' }); return; }
    const ctrl = new AbortController();
    setRoute(r => ({ ...r, status: 'loading' }));
    const routeUrl = `${OSRM}${office.lon},${office.lat};${point.lon},${point.lat}?overview=simplified&geometries=geojson&steps=true`;

    // населений пункт області: ціна з таблиці, маршрут лише для лінії на мапі
    if (place) {
      setRoute({ status: 'ok', km: place.km, line: null, country: 'Україна' });
      getJson(routeUrl, ctrl.signal)
        .then(d => { const r0 = d.routes?.[0]; if (r0) setRoute(r => ({ ...r, line: r0.geometry.coordinates.map(([lo, la]) => [la, lo]) })); })
        .catch(() => {});
      return () => ctrl.abort();
    }

    Promise.all([
      getJson(`${NOMINATIM}&lat=${point.lat}&lon=${point.lon}`, ctrl.signal).catch(() => null),
      getJson(routeUrl, ctrl.signal).catch(e => (e.name === 'AbortError' ? Promise.reject(e) : null)),
    ]).then(([geo, osrm]) => {
      const code = geo?.address?.country_code;
      const country = geo?.address?.country;
      if (geo && !code) return setRoute({ status: 'error', error: 'Тут немає суші. Оберіть точку на землі.' });
      const isUa = code === 'ua' || (!geo && straight < 400);
      if (!geo && !isUa) return setRoute({ status: 'error', error: 'Не вдалося визначити країну. Спробуйте ще раз або зателефонуйте.' });
      if (!isUa && !(abroad && abroad.countries.includes(code))) {
        return setRoute({ status: 'error', country, error: `Подаємо лише по Україні і в країни Європи${country ? `, ${country} не входить` : ''}. Росія і Білорусь недоступні.` });
      }
      const r0 = osrm?.routes?.[0];
      if (!r0) {
        // сервіс маршрутів недоступний: по Україні оцінюємо по прямій, за кордон не рахуємо наосліп
        if (isUa) return setRoute({ status: 'ok', km: Math.max(5, Math.round(straight * factor)), approx: true, line: null, country: 'Україна' });
        return setRoute({ status: 'error', country, error: 'Не вдалося прокласти маршрут дорогами. Зателефонуйте, порахуємо вручну.' });
      }
      const modes = new Set(r0.legs.flatMap(l => l.steps.map(s => s.mode)));
      if ([...modes].some(m => m !== 'driving')) {
        return setRoute({ status: 'error', country, error: `${country ? `${country}: с` : 'С'}юди не доїхати лише дорогами, потрібен пором чи поїзд. Подаємо тільки авто по суші.` });
      }
      const km = Math.round(r0.distance / 1000);
      setRoute({ status: 'ok', km, abroad: !isUa, country: country || 'Україна', road: true, line: r0.geometry.coordinates.map(([lo, la]) => [la, lo]) });
      if (!isUa || km > 250) setSel(s => (s === sel ? { ...s, fit: true } : s));
    }).catch(() => {});
    return () => ctrl.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel.id, sel.lat, sel.lon]);

  // 3. Малюємо точку і маршрут
  useEffect(() => {
    const lf = leaflet.current;
    if (!ready || !lf || !point?.lat) return;
    const { L, map, layer } = lf;
    layer.clearLayers();
    const bad = route?.status === 'error';
    const line = route?.line || [[office.lat, office.lon], [point.lat, point.lon]];
    const poly = bad ? null : L.polyline(line, { color: PINE, weight: 4, opacity: .85, dashArray: route?.line ? null : '8 8' }).addTo(layer);
    L.circleMarker([point.lat, point.lon], {
      radius: 9, color: '#1b211d', weight: 2, fillColor: bad ? '#8a8f87' : COPPER, fillOpacity: 1, interactive: false,
    }).addTo(layer);
    if (sel.fit && !bad) map.fitBounds(L.latLngBounds(line).pad(0.2), { maxZoom: 11, animate: false });
    // Маршрут дорогою «проїжджає» від офісу до точки. Лише раз для кожного нового маршруту.
    if (poly && route?.line && drawn.current !== route.line && !reducedMotion()) {
      drawn.current = route.line;
      const path = poly.getElement();
      let anim;
      loadAnime().then(({ animate, svg }) => {
        if (!path.isConnected) return;
        anim = animate(svg.createDrawable(path), {
          draw: ['0 0', '0 1'], duration: Math.min(1600, 500 + route.km * 2), ease: 'inOutQuad',
          // після анімації прибираємо штрихування, щоб лінія лишалась цілою при масштабуванні мапи
          onComplete: () => { path.style.strokeDasharray = ''; path.style.strokeDashoffset = ''; path.removeAttribute('pathLength'); },
        });
      });
      return () => anim?.pause();
    }
  }, [ready, route, sel, point?.lat, point?.lon, office.lat, office.lon]);

  function showView(name) {
    setView(name);
    const v = VIEWS[name];
    leaflet.current?.map.setView(v.center, v.zoom);
  }

  const loading = route?.status === 'loading';
  const error = route?.status === 'error' ? route.error : null;
  const km = place ? place.km : route?.km ?? 0;
  const cost = place ? place.km * delivery.pricePerKm : pointCost(route, delivery);
  // кілометри і ціна на мапі плавно доходять до нового значення
  const kmShown = useCountUp(km);
  const costShown = useCountUp(cost ?? 0);
  if (!places.length) return null;
  const coords = point?.lat ? `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}` : '';
  const name = place ? place.name
    : route?.status === 'ok' && km === 0 ? 'Івано-Франківськ'
      : route?.country ? `Своя точка: ${route.country}` : 'Своя точка на мапі';
  const note = !place && route?.status === 'ok' && km > 0
    ? `Подача на точку з мапи: ${route.country}, ${coords}, ${route.approx ? 'приблизно ' : ''}${km} км дорогою, орієнтовно ${money(cost)}.` : '';

  let text;
  if (loading) text = 'Рахуємо маршрут дорогами…';
  else if (error) text = error;
  else if (km === 0) text = 'По місту подаємо безкоштовно.';
  else if (place) text = `${km} км від офісу дорогою, ${delivery.pricePerKm} грн за км в один бік.`;
  else if (route?.abroad) text = `${km} км дорогою, ${abroad.pricePerKm} грн за км і ${money(abroad.fee)} за оформлення виїзду. Ціну підтвердить менеджер після заявки.`;
  else if (route?.approx) text = `Приблизно ${km} км від офісу. Точну ціну підтвердить менеджер після заявки.`;
  else text = `${km} км дорогою від офісу (${coords}). Ціну підтвердить менеджер після заявки.`;

  return (
    <div className="dmap">
      {abroad && (
        <div className="pill-group dmap-views" role="group" aria-label="Масштаб мапи">
          <button type="button" className={'pill-option' + (view === 'region' ? ' is-on' : '')} aria-pressed={view === 'region'}
            onClick={() => showView('region')}>Область</button>
          <button type="button" className={'pill-option' + (view === 'europe' ? ' is-on' : '')} aria-pressed={view === 'europe'}
            onClick={() => showView('europe')}>Європа</button>
        </div>
      )}
      <div className="dmap-canvas">
        <div ref={box} className="dmap-leaflet" role="region" aria-label="Мапа подачі: клацніть, щоб поставити точку" />
        <span className="route-chip">{loading ? 'рахуємо…' : error ? 'недоступно' : km ? `${kmShown} км · ${money(costShown)}` : 'безкоштовно'}</span>
      </div>

      <div className="dmap-result" aria-live="polite">
        <p className="dmap-name">{name}</p>
        <p className={'meta' + (error ? ' dmap-error' : '')}>{text}</p>
      </div>
      <div className="dmap-controls">
        <label htmlFor="dmap-select">Оберіть населений пункт або клацніть на мапі{abroad ? ' (можна і в Європі)' : ''}</label>
        <select id="dmap-select" value={place?.id || ''} onChange={e => { setView('region'); setSel({ id: e.target.value, fit: true }); }}>
          {!place && <option value="">Своя точка на мапі</option>}
          {places.map(p => <option key={p.id} value={p.id}>{p.name}: {p.km} км, {money(p.km * delivery.pricePerKm)}</option>)}
        </select>
        {!error && (
          <Link className="btn btn-dark" to={place ? `/contacts?delivery=${place.id}` : '/contacts'} state={note ? { note } : undefined}>
            Забронювати з подачею
          </Link>
        )}
      </div>
    </div>
  );
}

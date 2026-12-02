import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../utils/validation';

// «Яке авто підійде»: кількість людей і тип поїздки → клас, кузов і конкретне авто з автопарку
const PEOPLE = [
  { id: 'two', label: '1–2', seats: 2 },
  { id: 'five', label: '3–5', seats: 5 },
  { id: 'eight', label: '6–8', seats: 7 },
];
const TRIPS = [
  { id: 'city', label: 'Місто', bodies: ['Седан', 'Хетчбек', 'Ліфтбек'], classes: ['Економ', 'Комфорт'], note: 'Компактне авто легше паркувати в центрі.' },
  { id: 'mountains', label: 'Карпати', bodies: ['Кросовер', 'Позашляховик', 'Пікап'], classes: ['Комфорт', 'Преміум'], note: 'Для серпантинів і снігу краще кросовер з більшим кліренсом.' },
  { id: 'business', label: 'Відрядження', bodies: ['Седан', 'Ліфтбек', 'Кросовер'], classes: ['Бізнес', 'Преміум'], note: 'Бізнес-клас з автоматом для зустрічей і довгих переїздів.' },
  { id: 'event', label: 'Подія', bodies: ['Кабріолет', 'Ліфтбек', 'Кросовер'], classes: ['Преміум'], note: 'Для весілля чи фотосесії обирають преміум і кабріолет.' },
];

function pick(cars, people, trip) {
  const fits = cars.filter(c => c.available > 0 && c.seats >= people.seats);
  const score = c => (trip.bodies.includes(c.body) ? 2 : 0) + (trip.classes.includes(c.carClass) ? 2 : 0) + (people.seats >= 7 && c.seats >= 7 ? 3 : 0);
  return [...fits].sort((a, b) => score(b) - score(a) || a.pricePerDay - b.pricePerDay).slice(0, 2);
}

export default function CarFinder({ cars }) {
  const [people, setPeople] = useState(PEOPLE[1]);
  const [trip, setTrip] = useState(TRIPS[0]);
  const result = pick(cars, people, trip);
  const best = result[0];

  return (
    <div className="finder">
      <div className="finder-controls">
        <fieldset className="pill-group">
          <legend>Скільки вас</legend>
          {PEOPLE.map(p => (
            <label key={p.id} className={'pill-option' + (people.id === p.id ? ' is-on' : '')}>
              <input type="radio" name="people" checked={people.id === p.id} onChange={() => setPeople(p)} />
              {p.label}
            </label>
          ))}
        </fieldset>
        <fieldset className="pill-group">
          <legend>Куди їдете</legend>
          {TRIPS.map(t => (
            <label key={t.id} className={'pill-option' + (trip.id === t.id ? ' is-on' : '')}>
              <input type="radio" name="trip" checked={trip.id === t.id} onChange={() => setTrip(t)} />
              {t.label}
            </label>
          ))}
        </fieldset>

        <div className="finder-rows" aria-live="polite">
          <div className="finder-row sand"><span>Клас</span><strong>{best?.carClass || trip.classes[0]}</strong></div>
          <div className="finder-row sage"><span>Кузов</span><strong>{best?.body || trip.bodies[0]}</strong></div>
          {best && <div className="finder-row sand"><span>Ціна</span><strong>від {money(best.pricePerDay)} / доба</strong></div>}
        </div>
        <p className="meta">{trip.note} Сумніваєтесь? Менеджер підкаже по телефону.</p>
      </div>

      <div className="finder-result">
        {best ? (
          <>
            <Link to={`/cars/${best.id}`} tabIndex={-1} aria-hidden="true">
              <img src={'/' + best.image} alt="" width="400" height="225" loading="lazy" />
            </Link>
            <p className="finder-title">{best.title}</p>
            <p className="meta">{best.seats} місць · {best.transmission} · {best.fuel}</p>
            <div className="card-actions">
              <Link className="btn btn-primary" to={`/cars/${best.id}`}>Детальніше</Link>
              {result[1] && <Link className="btn btn-ghost" to={`/cars/${result[1].id}`}>Або {result[1].title}</Link>}
            </div>
          </>
        ) : <p>Для такої компанії зараз немає вільних авто. Зателефонуйте, підберемо варіант.</p>}
      </div>
    </div>
  );
}

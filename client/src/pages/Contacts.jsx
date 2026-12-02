import { useLocation, useSearchParams } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import useTitle from '../utils/useTitle';
import { CARS_URL, CARS_FALLBACK, PRICING_URL, PRICING_FALLBACK, DEMO } from '../api';
import BookingForm from '../components/BookingForm';
import AddressCard from '../components/AddressCard';
import { useMounted } from '../utils/ssr';
import { Loader, ErrorMessage } from '../components/Loader';

export default function Contacts() {
  useTitle('Бронювання та контакти', 'Онлайн-бронювання авто AUTOM з розрахунком вартості, контакти офісу в Івано-Франківську.');
  const [params] = useSearchParams();
  const { state } = useLocation(); // точка з мапи подачі на головній (не в адресі сторінки)
  const cars = useFetch(CARS_URL, CARS_FALLBACK);
  const pricing = useFetch(PRICING_URL, PRICING_FALLBACK);
  const mounted = useMounted();
  // форма залежить від поточної дати і параметрів адреси, тому рендеримо її тільки в браузері
  const ready = mounted && cars.data && pricing.data;

  return (
    <section className="section">
      <h1 className="page-title">Бронювання та контакти</h1>
      {DEMO && (
        <p className="notice" role="note">Демо-режим: сайт працює без сервера, ціну порахуємо, але заявку не буде збережено.</p>
      )}
      <div className="contacts-wrap">
        <div className="contact-info">
          <AddressCard heading="h2" />
          <iframe
            title="Мапа: офіс AUTOM"
            src="https://www.openstreetmap.org/export/embed.html?bbox=24.70%2C48.91%2C24.73%2C48.93&amp;layer=mapnik"
            width="400" height="220" loading="lazy" />
        </div>
        <div>
          {(!ready && !cars.error && !pricing.error) && <Loader />}
          {cars.error && <ErrorMessage text={cars.error} onRetry={cars.reload} />}
          {pricing.error && <ErrorMessage text={pricing.error} onRetry={pricing.reload} />}
          {ready && <BookingForm cars={cars.data} pricing={pricing.data} defaultCarId={params.get('car')} defaultDelivery={params.get('delivery')} defaultNote={state?.note} />}
        </div>
      </div>
    </section>
  );
}

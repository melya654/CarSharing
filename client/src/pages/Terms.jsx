import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import useTitle from '../utils/useTitle';
import { PRICING_URL, PRICING_FALLBACK } from '../api';
import { money } from '../utils/validation';

const CONDITIONS = [
  ['Вік і стаж', 'Від 21 року, водійський стаж від 2 років. Для авто преміум-класу (Audi RS7): від 25 років і стаж від 5 років.'],
  ['Документи', 'Паспорт або ID-картка, посвідчення водія категорії B, ІПН. Іноземцям: закордонний паспорт і міжнародне посвідчення.'],
  ['Застава', 'Блокується на картці або вноситься готівкою при видачі й повертається одразу після огляду авто. Сума вказана на сторінці кожного авто. З опцією «Повне страхування» застава менша на 70%.'],
  ['Страховка', 'Кожне авто має ОСЦПВ. Опція «Повне страхування» покриває пошкодження кузова, скла й шин без франшизи.'],
  ['Пробіг', '300 км на добу включено. Кожен наступний кілометр коштує 5 грн. Для оренди від 10 діб пробіг без обмежень.'],
  ['Пальне', 'Видаємо з повним баком і просимо повернути з повним. Електромобіль: заряд від 80%.'],
  ['Запізнення', 'Перші 59 хвилин безкоштовно, далі погодинна оплата за тарифом авто.'],
  ['Скасування', 'Безкоштовно за 24 години до початку оренди. Пізніше утримуємо вартість однієї доби.'],
  ['Виїзд за кордон', 'Тільки за попереднім погодженням і з «зеленою карткою» (оформлюємо за 1 день).'],
];

const FAQ = [
  ['Як забронювати авто?', 'Оберіть авто в каталозі, вкажіть дати і опції у формі бронювання. Ціну ви побачите одразу. Менеджер зателефонує протягом 15 хвилин, щоб підтвердити.'],
  ['Чи можна взяти авто на кілька годин?', 'Так, від 2 годин. Якщо погодинно виходить дешевше за добу, сайт автоматично порахує за годинним тарифом.'],
  ['Які є знижки?', 'Від 4 діб −10%, від 10 діб −20%, від 26 діб −30%. Бронювання за 14+ днів дає ще −15%, а промокод FIRST10 дає −10% на першу оренду. З двох останніх діє більша знижка.'],
  ['Скільки коштує подача авто?', 'По Івано-Франківську, на вокзал, автовокзал і в аеропорт подаємо безкоштовно. По області рахуємо 12 грн за кілометр від Івано-Франківська дорогою в один бік: наприклад, Яремче (60 км) 720 грн, Буковель (100 км) 1200 грн. Повний список населених пунктів є в таблиці вище і у формі бронювання.'],
  ['Як дізнатися статус заявки?', 'Після бронювання ви отримаєте номер на зразок AUT-1001. Введіть його разом з телефоном на сторінці «Статус заявки».'],
  ['Що робити, якщо сталося ДТП?', 'Зателефонуйте в поліцію (102) і нам (+380 50 123 45 67). Нічого не підписуйте без нашого менеджера.'],
  ['Чи можна залишити відгук?', 'Так, після завершення оренди на сторінці «Статус заявки». Відгук з’явиться на сайті після модерації.'],
];

export default function Terms() {
  useTitle('Умови оренди і FAQ', 'Умови оренди авто AUTOM: вік, документи, застава, страховка, пробіг, знижки і відповіді на часті запитання.');
  const { data: pricing } = useFetch(PRICING_URL, PRICING_FALLBACK);

  // Розмітка Schema.org FAQPage (SEO)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };

  return (
    <section className="section">
      <h1 className="page-title">Умови оренди</h1>

      <dl className="conditions">
        {CONDITIONS.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>

      {pricing && (
        <>
          <h2>Тарифи і опції</h2>
          <div className="table-wrap">
            <table className="compare-table">
              <caption className="sr-only">Знижки за тривалість оренди</caption>
              <thead><tr><th scope="col">Тривалість</th><th scope="col">Знижка</th></tr></thead>
              <tbody>
                <tr><td>2–23 години</td><td>погодинний тариф, якщо він дешевший за добу</td></tr>
                <tr><td>1–{pricing.discounts[0].fromDays - 1} доби</td><td>базова ціна</td></tr>
                {pricing.discounts.map((d, i) => (
                  <tr key={d.fromDays}>
                    <td>{d.fromDays}{pricing.discounts[i + 1] ? `–${pricing.discounts[i + 1].fromDays - 1}` : '+'} діб</td>
                    <td>−{d.percent}%</td>
                  </tr>
                ))}
                {pricing.earlyBooking && (
                  <tr><td>Бронювання за {pricing.earlyBooking.daysBefore}+ днів</td><td>ще −{pricing.earlyBooking.percent}%</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="table-wrap">
            <table className="compare-table">
              <caption className="sr-only">Додаткові опції</caption>
              <thead><tr><th scope="col">Опція</th><th scope="col">Ціна</th></tr></thead>
              <tbody>
                {pricing.extras.map(e => (
                  <tr key={e.id}>
                    <td>{e.name}</td>
                    <td>{e.price === 0 ? 'безкоштовно' : `${money(e.price)}${e.unit === 'day' ? ' / доба' : ' разово'}`}
                      {e.maxDays ? ` (макс. ${e.maxDays} діб)` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pricing.delivery && (
            <>
              <h2 id="delivery">Подача авто</h2>
              <p>По Івано-Франківську безкоштовно. По області {pricing.delivery.pricePerKm} грн за кілометр.
                {' '}{pricing.delivery.note}.</p>
              <div className="table-wrap">
                <table className="compare-table">
                  <caption className="sr-only">Вартість подачі авто по області</caption>
                  <thead><tr><th scope="col">Куди</th><th scope="col">Відстань</th><th scope="col">Ціна подачі</th></tr></thead>
                  <tbody>
                    {pricing.delivery.places.map(p => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        <td>{p.km ? `${p.km} км` : '—'}</td>
                        <td>{p.km ? money(p.km * pricing.delivery.pricePerKm) : 'безкоштовно'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      <h2 id="faq">Часті запитання</h2>
      <div className="faq">
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>

      <p className="center more-link"><Link className="btn btn-primary" to="/cars">Обрати авто</Link></p>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </section>
  );
}

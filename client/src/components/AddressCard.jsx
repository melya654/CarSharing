import { useState } from 'react';

const ADDRESS = 'м. Івано-Франківськ, вул. Незалежності, 1';
const MAP_URL = 'https://www.openstreetmap.org/?mlat=48.9226&mlon=24.7111#map=17/48.9226/24.7111';

// Картка офісу: рядки з даними і кнопки-«пігулки», адресу можна скопіювати
export default function AddressCard({ heading: Heading = 'h3' }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(ADDRESS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* без доступу до буфера просто нічого не робимо */ }
  }

  return (
    <article className="panel panel-pine address-card">
      <span className="chip chip-light">Офіс і видача авто</span>
      <Heading className="address-title">м. Івано-Франківськ,<br />вул. Незалежності, 1</Heading>
      <dl className="rows">
        <div><dt>Телефон</dt><dd><a href="tel:+380501234567">+380 50 123 45 67</a></dd></div>
        <div><dt>Години роботи</dt><dd>щодня 08:00–22:00</dd></div>
        <div><dt>Email</dt><dd><a href="mailto:hello@autom.ua">hello@autom.ua</a></dd></div>
        <div><dt>Telegram</dt><dd><a href="https://t.me/+380501234567" target="_blank" rel="noreferrer">написати</a></dd></div>
      </dl>
      <div className="card-actions">
        <a className="btn btn-light" href={MAP_URL} target="_blank" rel="noreferrer">Відкрити на мапі</a>
        <button type="button" className="btn btn-line" onClick={copy}>{copied ? 'Скопійовано' : 'Скопіювати адресу'}</button>
      </div>
      <p className="sr-only" role="status">{copied ? 'Адресу скопійовано' : ''}</p>
    </article>
  );
}

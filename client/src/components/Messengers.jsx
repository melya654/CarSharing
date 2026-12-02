import { useState } from 'react';

const PHONE = '+380501234567';

// Кнопка зв'язку: Telegram, Viber, дзвінок
export default function Messengers() {
  const [open, setOpen] = useState(false);
  return (
    <div className="messengers">
      {open && (
        <ul id="messengers-list" className="messengers-list">
          <li><a href={`https://t.me/${PHONE}`} target="_blank" rel="noreferrer">Telegram</a></li>
          <li><a href={`viber://chat?number=${encodeURIComponent(PHONE)}`}>Viber</a></li>
          <li><a href={`tel:${PHONE}`}>Зателефонувати</a></li>
        </ul>
      )}
      <button type="button" className="btn btn-primary messengers-toggle" aria-expanded={open} aria-controls="messengers-list"
        aria-label={open ? 'Закрити меню зв’язку' : 'Написати нам'} onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 5h16v11H10l-4 3.5V16H4z" />}
        </svg>
        <span className="messengers-label" aria-hidden="true">{open ? 'Закрити' : 'Написати нам'}</span>
      </button>
    </div>
  );
}

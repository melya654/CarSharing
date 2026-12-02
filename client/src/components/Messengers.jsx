import { useState } from 'react';

const PHONE = '+380501234567';

// Плаваюча кнопка зв'язку: Telegram, Viber, дзвінок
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
        <span aria-hidden="true">{open ? '✕' : '💬'}</span>
        <span className="messengers-label" aria-hidden="true">{open ? 'Закрити' : 'Написати нам'}</span>
      </button>
    </div>
  );
}

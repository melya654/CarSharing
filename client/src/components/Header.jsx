import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

export default function Header({ compareCount }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      {/* Інфосмуга: найважливіше про сервіс одним рядком */}
      <div className="announce">
        <span>Подача по Івано-Франківську безкоштовно</span>
        <span>Офіс: вул. Незалежності, 1</span>
        <span>Щодня 08:00–22:00</span>
        <a href="tel:+380501234567">+380 50 123 45 67</a>
      </div>
      <header className="site-header">
        <div className="header-top">
          <Link className="logo" to="/" aria-label="AUTOM, на головну" onClick={close}>
            <span className="logo-mark" aria-hidden="true">A</span><span className="logo-text">AUTO<span>M</span></span>
          </Link>
          <button
            type="button"
            className="burger"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={open ? 'Закрити меню' : 'Відкрити меню'}
            onClick={() => setOpen(!open)}
          >
            <span /><span /><span />
          </button>
        </div>

        <nav id="main-nav" className={'main-nav' + (open ? ' open' : '')} aria-label="Основна навігація">
          <NavLink to="/" end onClick={close}>Головна</NavLink>
          <NavLink to="/cars" onClick={close}>Каталог</NavLink>
          <NavLink to="/compare" onClick={close}>
            Порівняння{compareCount > 0 && <span className="badge">{compareCount}</span>}
          </NavLink>
          <NavLink to="/terms" onClick={close}>Умови</NavLink>
          {/* На вузькому телефоні кнопки «Забронювати» в шапці немає, тож бронювання стоїть у меню */}
          <NavLink to="/contacts" className="nav-book" onClick={close}>Бронювання</NavLink>
        </nav>

        <div className="header-actions">
          <ThemeToggle />
          <Link className="btn btn-primary" to="/contacts" onClick={close}>Забронювати</Link>
        </div>
      </header>
    </>
  );
}

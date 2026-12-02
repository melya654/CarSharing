import { Link } from 'react-router-dom';
import { CAR_CLASSES } from '../utils/filterCars';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-about">
          <p className="logo"><span className="logo-mark" aria-hidden="true">A</span><span className="logo-text">AUTO<span>M</span></span></p>
          <p>Прокат і каршерінг авто в Івано-Франківську. Погодинно і подобово, з подачею по області.</p>
        </div>
        <nav aria-label="Класи авто">
          <p className="footer-title">Автопарк</p>
          {CAR_CLASSES.map(c => <Link key={c} to={`/cars?class=${encodeURIComponent(c)}`}>{c}</Link>)}
        </nav>
        <nav aria-label="Клієнтам">
          <p className="footer-title">Клієнтам</p>
          <Link to="/terms">Умови оренди</Link>
          <Link to="/terms#faq">Часті запитання</Link>
          <Link to="/compare">Порівняння авто</Link>
          <Link to="/booking-status">Статус заявки</Link>
        </nav>
        <div>
          <p className="footer-title">Контакти</p>
          <p>вул. Незалежності, 1</p>
          <p><a href="tel:+380501234567">+380 50 123 45 67</a></p>
          <p><a href="mailto:hello@autom.ua">hello@autom.ua</a></p>
          <p><a href="https://github.com/melya654/CarSharing" target="_blank" rel="noreferrer">GitHub проєкту</a></p>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} AUTOM. Дипломна робота, група 31-КН.</p>
        <p>Подача авто по Івано-Франківській області</p>
      </div>
    </footer>
  );
}

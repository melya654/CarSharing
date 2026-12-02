import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import CompareBar from './components/CompareBar';
import { Loader } from './components/Loader';
import Messengers from './components/Messengers';
import useCompare from './hooks/useCompare';
import Home from './pages/Home';

// Code splitting: інші сторінки вантажаться тільки при переході на них
const Catalog = lazy(() => import('./pages/Catalog'));
const CarDetails = lazy(() => import('./pages/CarDetails'));
const Compare = lazy(() => import('./pages/Compare'));
const Contacts = lazy(() => import('./pages/Contacts'));
const Terms = lazy(() => import('./pages/Terms'));
const BookingStatus = lazy(() => import('./pages/BookingStatus'));
const Admin = lazy(() => import('./pages/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  const compare = useCompare();
  const { pathname, hash } = useLocation();

  // Нова сторінка відкривається згори (якщо немає якоря на зразок #faq)
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    // сторінка вантажиться ліниво, тому чекаємо, поки з'явиться потрібний блок
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 400);
    return () => clearTimeout(t);
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main">Перейти до вмісту</a>
      <Header compareCount={compare.ids.length} />
      <main id="main">
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/" element={<Home compare={compare} />} />
            <Route path="/cars" element={<Catalog compare={compare} />} />
            <Route path="/cars/:id" element={<CarDetails compare={compare} />} />
            <Route path="/compare" element={<Compare compare={compare} />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/booking-status" element={<BookingStatus />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <CompareBar count={compare.ids.length} onClear={compare.clear} />
      <Messengers />
      <Footer />
    </>
  );
}

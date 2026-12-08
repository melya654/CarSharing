import { Link, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { MAX_COMPARE } from '../hooks/useCompare';
import { loadAnime, reducedMotion } from '../utils/motion';

function Count({ value }) {
  const el = useRef(null);
  const prev = useRef(value);
  useEffect(() => {
    const grew = value > prev.current;
    prev.current = value;
    if (!grew || reducedMotion() || !el.current) return;
    loadAnime().then(({ animate }) => el.current && animate(el.current, { scale: [1, 1.6, 1], duration: 450, ease: 'outBack' }));
  }, [value]);
  return <strong ref={el} className="compare-count">{value}</strong>;
}

// Плаваюча панель внизу екрана, коли вибрано авто для порівняння
export default function CompareBar({ count, onClear }) {
  const { pathname } = useLocation();
  // На самій сторінці порівняння панель не потрібна
  if (count === 0 || pathname === '/compare') return null;
  return (
    <aside className="compare-bar" aria-label="Порівняння">
      <span>
        Обрано для порівняння: <Count value={count} /> з {MAX_COMPARE}
        {count < 2 && ', оберіть ще хоча б одне авто'}
      </span>
      <div className="compare-bar-actions">
        <button type="button" className="btn btn-ghost" onClick={onClear}>Очистити</button>
        {count >= 2 && <Link className="btn btn-primary" to="/compare">Порівняти</Link>}
      </div>
    </aside>
  );
}

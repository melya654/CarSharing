import { startTransition, useEffect, useRef, useState } from 'react';

const KEY = 'compare';
export const MAX_COMPARE = 3;

// Список id авто для порівняння, зберігається в localStorage.
// Читаємо після монтування, щоб перший рендер збігався з пререндереним HTML.
// startTransition: оновлення не перериває «оживлення» сторінки (hydration),
// інакше React викинув би готовий HTML і перемалював сторінку.
export default function useCompare() {
  const [ids, setIds] = useState([]);
  const skipSave = useRef(true);

  useEffect(() => {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* приватний режим */ }
    if (saved.length) startTransition(() => setIds(saved));
  }, []);

  useEffect(() => {
    // перший запуск з порожнім списком нічого не зберігає, щоб не стерти збережене
    if (skipSave.current) { skipSave.current = false; return; }
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* приватний режим */ }
  }, [ids]);

  function toggle(id) {
    setIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= MAX_COMPARE) return prev; // не більше 3 авто
      return [...prev, id];
    });
  }

  return { ids, toggle, clear: () => setIds([]) };
}

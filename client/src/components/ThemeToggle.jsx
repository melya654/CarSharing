import { useEffect, useState } from 'react';

// Тему до першого кадру ставить скрипт у index.html (без спалаху),
// а кнопка підхоплює її після монтування, щоб збігтися з пререндереним HTML.
export default function ThemeToggle() {
  const [theme, setTheme] = useState('dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || 'dark');
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch { /* ignore */ }
  }, [theme, ready]);

  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="btn btn-ghost"
      title="Перемкнути тему"
      onClick={() => setTheme(next)}
    >
      <span aria-hidden="true">◐ </span>{next === 'light' ? 'Світла' : 'Темна'}<span className="hide-tablet"> тема</span>
    </button>
  );
}

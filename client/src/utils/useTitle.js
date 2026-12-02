import { useEffect } from 'react';
import { setServerHead } from './ssr';

// Унікальний title і description для кожного маршруту (SEO).
// Під час пререндеру їх записуємо прямо в HTML сторінки.
export default function useTitle(title, description) {
  setServerHead(title, description);
  useEffect(() => {
    document.title = `${title} | AUTOM`;
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    }
  }, [title, description]);
}

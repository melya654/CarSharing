import { useEffect, useRef, useState } from 'react';
import { getInitialData } from '../utils/ssr';

const TIMEOUT = 5000;

// Власний хук: завантажує дані з url і повертає { data, loading, error, reload }.
// fallbackUrl: запасна адреса, якщо основна не відповіла за 5 с або дала помилку
// (безкоштовний сервер на Render "засинає" і перший запит іде довго).
// Якщо сторінка пререндерена, дані вже є в HTML: показуємо їх одразу
// і тихо оновлюємо з сервера, без стану «Завантаження…».
export default function useFetch(url, fallbackUrl) {
  const [initial] = useState(() => getInitialData(url));
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const prefilled = useRef(initial ? url : null);

  useEffect(() => {
    const controller = new AbortController();
    const silent = prefilled.current === url && version === 0;
    let timedOut = false;
    const timer = fallbackUrl ? setTimeout(() => { timedOut = true; controller.abort(); }, TIMEOUT) : null;
    if (!silent) { setLoading(true); setError(null); }

    const load = (u, signal) => fetch(u, { signal }).then(res => {
      if (!res.ok) throw new Error(`Помилка ${res.status}`);
      return res.json();
    });

    load(url, controller.signal)
      .catch(err => {
        // запит скасовано, бо користувач пішов зі сторінки: нічого не робимо
        if (err.name === 'AbortError' && !timedOut) throw err;
        if (!fallbackUrl) throw err;
        return load(fallbackUrl);
      })
      .then(json => { if (!controller.signal.aborted || timedOut) setData(json); })
      .catch(err => {
        // при тихому оновленні лишаємо пререндерені дані і не показуємо помилку
        if (err.name !== 'AbortError' && !silent) setError(err.message);
      })
      .finally(() => {
        clearTimeout(timer);
        if (!controller.signal.aborted || timedOut) setLoading(false);
      });

    return () => { clearTimeout(timer); timedOut = false; controller.abort(); };
  }, [url, fallbackUrl, version]);

  return { data, loading, error, reload: () => setVersion(v => v + 1) };
}

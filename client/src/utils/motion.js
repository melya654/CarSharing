import { useEffect, useRef, useState } from 'react';

// Рух на сайті (anime.js). Правила:
// - бібліотеку вантажимо окремим файлом лише тоді, коли анімація справді потрібна,
//   тому перший екран і Lighthouse її не чекають;
// - анімуємо тільки transform і opacity: сторінка не «стрибає»;
// - якщо в системі ввімкнено «Зменшити рух», анімацій немає зовсім.
let animePromise;
export const loadAnime = () => (animePromise ||= import('animejs'));

export const reducedMotion = () =>
  typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Число, яке плавно доходить до нового значення (ціна, кілометри, лічильник).
// Перший рендер показує значення одразу: збігається з пререндереним HTML.
export function useCountUp(value, duration = 600) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (value == null || from.current == null || value === from.current || reducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    let anim, cancelled = false;
    const obj = { n: from.current };
    loadAnime().then(({ animate }) => {
      if (cancelled) return;
      anim = animate(obj, {
        n: value, duration, ease: 'outCubic',
        onUpdate: () => setShown(Math.round(obj.n)),
        onComplete: () => setShown(value),
      });
    });
    from.current = value;
    return () => { cancelled = true; anim?.pause(); };
  }, [value, duration]);
  return shown;
}

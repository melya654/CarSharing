import { useEffect, useState } from 'react';

// Пререндер (SSG): під час збірки сторінки рендеряться в HTML разом з даними.
// На сервері дані дає scripts/prerender.mjs через globalThis.__AUTOM_SSR__,
// у браузері ті самі дані лежать у window.__AUTOM_DATA__, щоб перший рендер збігся з HTML.
export const isServer = typeof window === 'undefined';

export function getInitialData(url) {
  if (isServer) return globalThis.__AUTOM_SSR__?.resolve(url) ?? null;
  return window.__AUTOM_DATA__?.[url] ?? null;
}

// Заголовок і опис сторінки, щоб записати їх у пререндерений HTML
export function setServerHead(title, description) {
  if (isServer && globalThis.__AUTOM_SSR__) globalThis.__AUTOM_SSR__.head = { title, description };
}

// false під час пререндеру і першого рендеру в браузері, true після монтування.
// Для частин, що залежать від localStorage, поточної дати чи адреси з параметрами.
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

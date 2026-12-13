// Кілька власних простих піктограм (без бібліотек іконок), колір береться з тексту
const PATHS = {
  // мітка на мапі
  pin: <><path d="M12 21 5.5 11V4h13v7L12 21Z" /><path d="M9.5 7.5h5v3h-5z" /></>,
  // маршрут: дві точки і пунктир між ними
  route: <><path d="M3 15h4v4H3zM17 5h4v4h-4z" /><path d="M7 17h5V7h5" strokeDasharray="2 2.4" /></>,
  // годинник
  clock: <><path d="M4 4h16v16H4z" /><path d="M12 7.5V12h4" /></>,
  // тема: квадрат, права половина залита
  theme: <><path d="M4 4h16v16H4z" /><path d="M12 4h8v16h-8z" fill="currentColor" /></>,
  // закрити / прибрати
  close: <path d="M6 6l12 12M18 6 6 18" />,
  // перехід до наступного статусу
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
};
// Символів на кшталт ◐ або ✕ немає в шрифтах сайту, і Chrome на Windows шукає їх
// по всіх системних шрифтах, що блокує першу розкладку сторінки. Тому іконки лише SVG.

export default function Glyph({ name, size = 22 }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

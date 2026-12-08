import { useEffect, useRef } from 'react';
import CarCard from './CarCard';
import { loadAnime, reducedMotion } from '../utils/motion';
import { Empty } from './Loader';
import { MAX_COMPARE } from '../hooks/useCompare';

export default function CarList({ cars, compare, ratings = {} }) {
  const grid = useRef(null);
  const first = useRef(true);
  const ids = cars.map(c => c.id).join(',');
  // Перший показ не анімуємо (сторінка вже намальована), лише зміну списку після фільтрів
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reducedMotion() || !grid.current) return;
    const cards = [...grid.current.children].slice(0, 12);
    let anim;
    loadAnime().then(({ animate, stagger }) => {
      anim = animate(cards, {
        opacity: [0, 1], translateY: [18, 0], duration: 450, delay: stagger(45), ease: 'outQuad',
        onComplete: () => cards.forEach(c => { c.style.transform = ''; c.style.opacity = ''; }),
      });
    });
    return () => anim?.revert();
  }, [ids]);

  if (!cars.length) return <Empty text="За цими фільтрами авто не знайдено. Спробуйте змінити умови." />;

  return (
    <div className="car-grid" ref={grid}>
      {cars.map(car => (
        <CarCard
          key={car.id}
          car={car}
          rating={ratings[car.id]}
          inCompare={compare.ids.includes(car.id)}
          compareFull={compare.ids.length >= MAX_COMPARE}
          onToggleCompare={compare.toggle}
        />
      ))}
    </div>
  );
}

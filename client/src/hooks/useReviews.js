import { useMemo } from 'react';
import useFetch from './useFetch';
import { REVIEWS_URL, REVIEWS_FALLBACK } from '../api';

// Схвалені відгуки + середній рейтинг для кожного авто
export default function useReviews() {
  const { data, loading, error } = useFetch(REVIEWS_URL, REVIEWS_FALLBACK);

  const ratings = useMemo(() => {
    const map = {};
    for (const r of (data || []).filter(x => x.approved !== false)) {
      const m = (map[r.carId] ||= { sum: 0, count: 0 });
      m.sum += r.rating;
      m.count += 1;
    }
    for (const id in map) map[id].avg = Math.round((map[id].sum / map[id].count) * 10) / 10;
    return map;
  }, [data]);

  return { reviews: (data || []).filter(x => x.approved !== false), ratings, loading, error };
}

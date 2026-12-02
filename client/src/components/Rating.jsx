// Зірки рейтингу; для екранного читача текстом
export default function Rating({ value, count }) {
  if (!count) return null;
  const full = Math.round(value);
  return (
    <p className="rating">
      <span aria-hidden="true">{'★'.repeat(full)}{'☆'.repeat(5 - full)}</span>
      <span className="sr-only">Рейтинг</span> {value.toFixed(1)} <span className="meta">({count} {count === 1 ? 'відгук' : count < 5 ? 'відгуки' : 'відгуків'})</span>
    </p>
  );
}

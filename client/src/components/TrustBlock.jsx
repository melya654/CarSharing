// Блок довіри: що входить у ціну і чого не буде
const ITEMS = [
  ['₴', 'Без прихованих платежів', 'Повну суму з опціями видно до бронювання'],
  ['↩', 'Застава повертається', 'Одразу після огляду авто при поверненні'],
  ['🛡', 'Страховка включена', 'ОСЦПВ у кожному авто, повне страхування як опція'],
  ['📍', 'Подача по місту безкоштовно', 'Івано-Франківськ, вокзал, автовокзал, аеропорт'],
];

export default function TrustBlock() {
  return (
    <ul className="trust-grid">
      {ITEMS.map(([icon, title, text]) => (
        <li key={title}>
          <span className="trust-icon" aria-hidden="true">{icon}</span>
          <strong>{title}</strong>
          <span className="meta">{text}</span>
        </li>
      ))}
    </ul>
  );
}

// Правила валідації форми бронювання (ті самі, що й на сервері)
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^\+380\d{9}$/;

export function validateBooking(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = "Ім'я має містити щонайменше 2 символи";
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Некоректний email';
  if (!PHONE_RE.test(values.phone.trim())) errors.phone = 'Телефон у форматі +380XXXXXXXXX';
  if (!values.carId) errors.carId = 'Оберіть авто';
  if (!values.start) errors.start = 'Вкажіть початок оренди';
  if (!values.end) errors.end = 'Вкажіть кінець оренди';
  if (!values.agree) errors.agree = 'Потрібна згода на обробку даних';
  return errors;
}

// Значення для <input type="datetime-local"> у місцевому часі
export function toLocalInput(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const money = n => `${Math.round(n).toLocaleString('uk-UA')} грн`;

import { describe, it, expect } from 'vitest';
import { validateBooking, toLocalInput } from '../utils/validation';

const good = {
  name: 'Андрій', email: 'andrii@gmail.com', phone: '+380501234567', carId: '1',
  start: '2030-01-10T10:00', end: '2030-01-12T10:00', agree: true,
};

describe('validateBooking', () => {
  it('коректна форма не має помилок', () => {
    expect(validateBooking(good)).toEqual({});
  });
  it("коротке ім'я — помилка", () => {
    expect(validateBooking({ ...good, name: 'А' }).name).toBeDefined();
  });
  it('email без @ — помилка', () => {
    expect(validateBooking({ ...good, email: 'andrii.gmail.com' }).email).toBe('Некоректний email');
  });
  it('телефон не у форматі +380 — помилка', () => {
    expect(validateBooking({ ...good, phone: '0501234567' }).phone).toBeDefined();
    expect(validateBooking({ ...good, phone: '+38050123456' }).phone).toBeDefined();
  });
  it('без згоди, авто і дат — чотири помилки', () => {
    const e = validateBooking({ ...good, agree: false, carId: '', start: '', end: '' });
    expect(Object.keys(e)).toEqual(['carId', 'start', 'end', 'agree']);
  });
  it('toLocalInput дає формат для datetime-local', () => {
    expect(toLocalInput(new Date(2030, 0, 5, 9, 30))).toBe('2030-01-05T09:30');
  });
});

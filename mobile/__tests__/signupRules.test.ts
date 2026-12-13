import { cleanCode, firstName, isPlausibleEmail, isValidName, nameProblem, normalizeName } from '../src/lib/signupRules';

describe('nombre', () => {
  it('compacta espacios como el servidor', () => {
    expect(normalizeName('  María   José  ')).toBe('María José');
  });

  it('acepta nombres con tildes, eñes, apóstrofos y guiones', () => {
    expect(isValidName('Ñuñez')).toBe(true);
    expect(isValidName('María-José O’Brien')).toBe(true);
    expect(isValidName("D'Angelo")).toBe(true);
  });

  it('no marca error mientras está vacío, pero no lo da por válido', () => {
    expect(nameProblem('   ')).toBeNull();
    expect(isValidName('   ')).toBe(false);
  });

  it('rechaza lo mismo que el servidor', () => {
    expect(nameProblem('A')).toBe('Al menos 2 letras');
    expect(nameProblem('Ana123')).not.toBeNull();
    expect(nameProblem('<script>')).not.toBeNull();
    expect(nameProblem('-Ana')).not.toBeNull();
    expect(nameProblem('A'.repeat(61))).not.toBeNull();
  });
});

describe('email', () => {
  it('acepta emails comunes', () => {
    expect(isPlausibleEmail('ana@example.com')).toBe(true);
    expect(isPlausibleEmail('  ana.perez+demo@mail.com.uy ')).toBe(true);
  });

  it('detecta errores de tipeo evidentes', () => {
    expect(isPlausibleEmail('ana')).toBe(false);
    expect(isPlausibleEmail('ana@example')).toBe(false);
    expect(isPlausibleEmail('ana @example.com')).toBe(false);
  });
});

describe('firstName', () => {
  it('toma la primera palabra y tolera cuentas sin nombre', () => {
    expect(firstName(' María José ')).toBe('María');
    expect(firstName('')).toBe('');
    expect(firstName(undefined)).toBe('');
  });
});

describe('cleanCode', () => {
  it('deja solo 6 números aunque se pegue con espacios o guiones', () => {
    expect(cleanCode(' 123 456 ')).toBe('123456');
    expect(cleanCode('123-4567')).toBe('123456');
    expect(cleanCode('abc')).toBe('');
  });
});

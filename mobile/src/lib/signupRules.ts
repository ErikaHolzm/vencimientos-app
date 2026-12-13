/**
 * Validaciones del formulario de registro. Repiten las del servidor (server/src/schemas.ts)
 * para avisar antes de enviar; el servidor es el que manda.
 */

export const MAX_NAME = 60;

/** Saca los espacios de los extremos y deja uno solo entre palabras (igual que el servidor). */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Devuelve el problema del nombre, o null si está bien. Vacío no es error: todavía no lo escribió. */
export function nameProblem(raw: string): string | null {
  const name = normalizeName(raw);
  if (name.length === 0) return null;
  if (name.length < 2) return 'Al menos 2 letras';
  if (name.length > MAX_NAME) return `Hasta ${MAX_NAME} caracteres`;
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u.test(name)) return 'Solo letras, espacios, apóstrofos y guiones';
  return null;
}

export function isValidName(raw: string): boolean {
  return normalizeName(raw).length > 0 && nameProblem(raw) === null;
}

/**
 * Chequeo simple de forma (algo@algo.algo, sin espacios). No intenta ser perfecto:
 * solo evita errores de tipeo evidentes; el servidor hace la validación completa.
 */
export function isPlausibleEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

/** Primer nombre para saludar ("María José" → "María"). */
export function firstName(name: string | null | undefined): string {
  return normalizeName(name ?? '').split(' ')[0] ?? '';
}

export const CODE_LENGTH = 6;

/** Deja solo los números del código (por si se pega con espacios o guiones) y corta en 6. */
export function cleanCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

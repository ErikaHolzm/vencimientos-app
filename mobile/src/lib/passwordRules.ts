export const MIN_PASSWORD = 10;

export interface PasswordCheck {
  key: 'length' | 'lower' | 'upper' | 'number' | 'symbol';
  label: string;
  ok: boolean;
}

/**
 * Reglas para crear o cambiar la contraseña. Son las mismas que valida el servidor
 * (server/src/schemas.ts): el servidor es el que manda, esto solo avisa mientras se escribe.
 */
export function passwordChecks(password: string): PasswordCheck[] {
  return [
    { key: 'length', label: `Al menos ${MIN_PASSWORD} caracteres`, ok: password.length >= MIN_PASSWORD },
    { key: 'lower', label: 'Una letra minúscula', ok: password !== password.toUpperCase() },
    { key: 'upper', label: 'Una letra mayúscula', ok: password !== password.toLowerCase() },
    { key: 'number', label: 'Un número', ok: /[0-9]/.test(password) },
    { key: 'symbol', label: 'Un símbolo (por ejemplo ! ? - _ . @ #)', ok: /[^A-Za-z0-9\sñÑáéíóúüÁÉÍÓÚÜ]/.test(password) },
  ];
}

export function isStrongPassword(password: string): boolean {
  return password.length <= 72 && passwordChecks(password).every((check) => check.ok);
}

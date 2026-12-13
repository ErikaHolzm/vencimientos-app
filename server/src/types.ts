export const CATEGORIES = ['licencia', 'seguro', 'vehiculo', 'documento', 'salud', 'otro'] as const;
export type Category = (typeof CATEGORIES)[number];

export type CodePurpose = 'verify' | 'reset';

/** Código enviado por email (guardado como hash, nunca en texto). */
export interface EmailCode {
  hash: string;
  expiresAt: Date;
  /** Intentos fallidos con este código. */
  attempts: number;
  sentAt: Date;
}

export interface User {
  id: string;
  email: string;
  /** Nombre para mostrar. Las cuentas creadas antes de pedirlo lo tienen vacío. */
  name: string;
  passwordHash: string;
  /** Sube cada vez que se cierra sesión o se cambia la contraseña: invalida los tokens anteriores. */
  tokenVersion: number;
  /** Si confirmó que el email es suyo. Las cuentas anteriores a la verificación cuentan como confirmadas. */
  emailVerified: boolean;
  /** Códigos pendientes (confirmar el email, recuperar la contraseña). */
  codes: Partial<Record<CodePurpose, EmailCode>>;
  createdAt: Date;
}

/** Datos que el usuario puede enviar al crear o editar un recordatorio. */
export interface ReminderInput {
  title: string;
  category: Category;
  /** Fecha de vencimiento en formato AAAA-MM-DD (sin hora ni zona horaria). */
  dueDate: string;
  /** Cuántos días antes del vencimiento se avisa. Ej: [30, 7, 1] */
  remindDaysBefore: number[];
}

export interface Reminder extends ReminderInput {
  id: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

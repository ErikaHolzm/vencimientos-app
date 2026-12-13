import type { CodePurpose, EmailCode, Reminder, ReminderInput, User } from '../types';

export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
}

/**
 * Los repositorios son la única capa que conoce la base de datos.
 * Las rutas dependen de estas interfaces, no de MongoDB: por eso en los tests
 * se usa una versión en memoria y en producción la de MongoDB.
 */
export interface UserRepo {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  /** Crea la cuenta sin confirmar. Lanza DuplicateEmailError si el email ya existe. */
  create(data: NewUser): Promise<User>;
  /** Cambia nombre y contraseña de una cuenta que todavía no confirmó su email (se registró de nuevo). */
  updateUnverified(id: string, data: { name: string; passwordHash: string }): Promise<void>;
  /** Guarda (o borra, con null) el código pendiente de ese tipo. */
  saveCode(id: string, purpose: CodePurpose, code: EmailCode | null): Promise<void>;
  /** Suma un intento fallido al código pendiente. */
  countFailedCode(id: string, purpose: CodePurpose): Promise<void>;
  /** Marca el email como confirmado y borra el código de verificación. Devuelve el usuario actualizado. */
  markEmailVerified(id: string): Promise<User | null>;
  /** Invalida todos los tokens emitidos hasta ahora (cierre de sesión). */
  revokeTokens(id: string): Promise<void>;
  /** Cambia el hash y además invalida los tokens anteriores. Devuelve el usuario actualizado (o null). */
  changePassword(id: string, passwordHash: string): Promise<User | null>;
  /** Devuelve false si no existía. */
  remove(id: string): Promise<boolean>;
}

export interface ReminderRepo {
  /** Siempre filtra por usuario: nadie puede leer recordatorios ajenos. */
  listByUser(userId: string): Promise<Reminder[]>;
  create(userId: string, data: ReminderInput): Promise<Reminder>;
  /** Devuelve null si no existe o si pertenece a otro usuario. */
  update(userId: string, id: string, data: ReminderInput): Promise<Reminder | null>;
  /** Devuelve false si no existe o si pertenece a otro usuario. */
  remove(userId: string, id: string): Promise<boolean>;
  /** Borra todos los recordatorios de un usuario (al eliminar su cuenta). Devuelve cuántos borró. */
  removeAllByUser(userId: string): Promise<number>;
}

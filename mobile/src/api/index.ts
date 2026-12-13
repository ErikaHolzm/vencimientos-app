import type { Reminder, ReminderInput } from '../types';
import { request } from './client';

export interface AccountUser {
  id: string;
  email: string;
  /** Vacío en cuentas creadas antes de pedir el nombre. */
  name: string;
}

interface AuthResponse {
  token: string;
  user: AccountUser;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } }),
  /** Crea la cuenta sin sesión: el servidor manda un código al email para confirmarla. */
  register: (name: string, email: string, password: string) =>
    request<{ verificationRequired: true; email: string }>('/api/auth/register', {
      method: 'POST',
      body: { name, email, password },
    }),
  /** Confirma el email con el código y abre la sesión. */
  verifyEmail: (email: string, code: string) =>
    request<AuthResponse>('/api/auth/verify-email', { method: 'POST', body: { email, code } }),
  resendVerification: (email: string) =>
    request<void>('/api/auth/resend-verification', { method: 'POST', body: { email } }),
  /** Manda un código para cambiar la contraseña (responde igual si el email no existe). */
  forgotPassword: (email: string) => request<void>('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  /** Cambia la contraseña con el código y abre la sesión. */
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<AuthResponse>('/api/auth/reset-password', { method: 'POST', body: { email, code, newPassword } }),
  /** Datos de la cuenta con sesión iniciada. */
  me: async (token: string) => (await request<{ user: AccountUser }>('/api/auth/me', { token })).user,
  /** Invalida el token en el servidor. */
  logout: (token: string) => request<void>('/api/auth/logout', { method: 'POST', token }),
  /** Cambia la contraseña; el servidor cierra las otras sesiones y devuelve un token nuevo. */
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<AuthResponse>('/api/auth/change-password', { method: 'POST', body: { currentPassword, newPassword }, token }),
  /** Borra la cuenta y todos sus recordatorios. */
  deleteAccount: (token: string, password: string) =>
    request<void>('/api/auth/account', { method: 'DELETE', body: { password }, token }),
};

export const remindersApi = {
  list: async (token: string) =>
    (await request<{ reminders: Reminder[] }>('/api/reminders', { token })).reminders,
  create: async (token: string, input: ReminderInput) =>
    (await request<{ reminder: Reminder }>('/api/reminders', { method: 'POST', body: input, token })).reminder,
  update: async (token: string, id: string, input: ReminderInput) =>
    (await request<{ reminder: Reminder }>(`/api/reminders/${id}`, { method: 'PUT', body: input, token })).reminder,
  remove: (token: string, id: string) =>
    request<void>(`/api/reminders/${id}`, { method: 'DELETE', token }),
};

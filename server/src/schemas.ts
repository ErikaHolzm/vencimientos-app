import { z } from 'zod';
import { dueDateBounds } from './dateLimits';
import { CATEGORIES } from './types';

const email = z.string().trim().toLowerCase().email('Email inválido').max(254);

/**
 * Todos los esquemas son .strict(): si llega un campo que no esperamos se rechaza.
 * Así nadie puede "colar" campos extra (mass assignment).
 */
// bcrypt solo usa los primeros 72 bytes: limitamos para no truncar en silencio.
// Las reglas de composición se piden solo al crear o cambiar la contraseña (no al ingresar),
// así las cuentas anteriores siguen pudiendo entrar. La app móvil repite estas mismas reglas
// (mobile/src/lib/passwordRules.ts) para mostrarlas mientras la persona escribe.
const newPassword = z
  .string()
  .min(10, 'La contraseña debe tener al menos 10 caracteres')
  .max(72, 'Máximo 72 caracteres')
  .regex(/\p{Ll}/u, 'La contraseña debe incluir una letra minúscula')
  .regex(/\p{Lu}/u, 'La contraseña debe incluir una letra mayúscula')
  .regex(/[0-9]/, 'La contraseña debe incluir un número')
  .regex(/[^\p{L}\p{N}\s]/u, 'La contraseña debe incluir un símbolo (por ejemplo ! ? - _ . @ #)');

// Nombre para mostrar: letras (con tildes), espacios, apóstrofo, punto y guion. Se compactan los espacios.
const name = z
  .string({ required_error: 'Ingresá tu nombre', invalid_type_error: 'Ingresá tu nombre' })
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(2, 'Ingresá tu nombre (al menos 2 letras)')
      .max(60, 'El nombre puede tener hasta 60 caracteres')
      .regex(/^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u, 'El nombre solo puede tener letras, espacios, apóstrofos y guiones'),
  );

export const registerSchema = z.object({ name, email, password: newPassword }).strict();

const code = z
  .string({ required_error: 'Ingresá el código' })
  .trim()
  .regex(/^\d{6}$/, 'El código tiene 6 números');

export const emailOnlySchema = z.object({ email }).strict();

export const verifyEmailSchema = z.object({ email, code }).strict();

export const resetPasswordSchema = z.object({ email, code, newPassword }).strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Ingresá tu contraseña actual').max(128),
    newPassword,
  })
  .strict()
  .refine((d) => d.currentPassword !== d.newPassword, {
    path: ['newPassword'],
    message: 'La nueva contraseña debe ser distinta de la actual',
  });

export const deleteAccountSchema = z.object({ password: z.string().min(1, 'Ingresá tu contraseña').max(128) }).strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(128),
  })
  .strict();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usá el formato AAAA-MM-DD')
  .refine((s) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number];
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'La fecha no existe');

export const reminderSchema = z
  .object({
    title: z.string().trim().min(1, 'El título es obligatorio').max(120, 'Máximo 120 caracteres'),
    category: z.enum(CATEGORIES),
    dueDate: isoDate.refine(
      (value) => {
        const { min, max } = dueDateBounds();
        return value >= min && value <= max; // AAAA-MM-DD se compara bien como texto
      },
      () => {
        const { min, max } = dueDateBounds();
        return { message: `La fecha debe estar entre ${min} y ${max}` };
      },
    ),
    remindDaysBefore: z
      .array(z.number().int().min(0).max(365))
      .max(6, 'Máximo 6 avisos')
      // Sin repetidos y de mayor a menor (30, 7, 1)
      .transform((days) => [...new Set(days)].sort((a, b) => b - a)),
  })
  .strict();

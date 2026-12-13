import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import type { EmailMessage } from './mailer';
import type { CodePurpose, EmailCode } from './types';

/**
 * Códigos de 6 números que se mandan por email para confirmar la cuenta o recuperar la contraseña.
 * Nunca se guardan en texto: se guarda un HMAC (con el secreto del servidor, el usuario y el propósito),
 * así un código de verificación no sirve para recuperar la contraseña ni para otra cuenta.
 */
export const CODE_TTL_MS = 15 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;
/** Tiempo mínimo entre dos emails del mismo tipo a la misma cuenta (contra el spam). */
export const RESEND_COOLDOWN_MS = 60 * 1000;

export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashCode(secret: string, purpose: CodePurpose, userId: string, code: string): string {
  return createHmac('sha256', secret).update(`${purpose}:${userId}:${code}`).digest('hex');
}

/** True si el código coincide, no venció y no se agotaron los intentos. Compara en tiempo constante. */
export function codeIsValid(stored: EmailCode | undefined, candidateHash: string, now: Date): boolean {
  if (!stored || stored.expiresAt <= now || stored.attempts >= MAX_CODE_ATTEMPTS) return false;
  const a = Buffer.from(stored.hash, 'hex');
  const b = Buffer.from(candidateHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function canResend(stored: EmailCode | undefined, now: Date): boolean {
  return !stored || now.getTime() - stored.sentAt.getTime() >= RESEND_COOLDOWN_MS;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

/** Arma el email con el código. El nombre lo escribió la persona: se escapa antes de ponerlo en el HTML. */
export function codeEmail(purpose: CodePurpose, to: string, name: string, code: string): EmailMessage {
  const greeting = name ? `Hola, ${name.split(' ')[0]}` : 'Hola';
  const minutes = CODE_TTL_MS / 60_000;
  const { subject, intro, outro } =
    purpose === 'verify'
      ? {
          subject: `${code} es tu código para confirmar tu cuenta`,
          intro: 'Para terminar de crear tu cuenta en Vencimientos, ingresá este código en la app:',
          outro: 'Si no creaste una cuenta, ignorá este email.',
        }
      : {
          subject: `${code} es tu código para cambiar la contraseña`,
          intro: 'Pediste cambiar la contraseña de tu cuenta en Vencimientos. Ingresá este código en la app:',
          outro: 'Si no lo pediste, ignorá este email: tu contraseña sigue siendo la misma.',
        };

  const text = `${greeting}:\n\n${intro}\n\n${code}\n\nVence en ${minutes} minutos. ${outro}\n`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#111827;max-width:480px">
<p>${escapeHtml(greeting)}:</p>
<p>${intro}</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0">${code}</p>
<p style="color:#6b7280;font-size:14px">Vence en ${minutes} minutos. ${outro}</p>
</div>`;
  return { to, subject, text, html };
}

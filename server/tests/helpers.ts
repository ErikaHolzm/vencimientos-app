import request from 'supertest';
import { createApp } from '../src/app';
import type { AppConfig } from '../src/config';
import type { EmailMessage, Mailer } from '../src/mailer';
import { InMemoryReminderRepo, InMemoryUserRepo } from '../src/repositories/memory';

export const testConfig: AppConfig = {
  jwtSecret: 't'.repeat(40),
  jwtTtlSeconds: 3600,
  bcryptCost: 4, // bajo a propósito: los tests no necesitan un hash lento
  corsOrigins: [],
  rateLimitEnabled: false,
  trustProxyHops: 0,
};

/** Buzón falso: guarda los emails en vez de mandarlos, para que los tests lean los códigos. */
export class FakeMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  failNext = false;

  async send(message: EmailMessage): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('SMTP caído');
    }
    this.sent.push(message);
  }

  /** Emails mandados a esa dirección. */
  to(email: string): EmailMessage[] {
    return this.sent.filter((m) => m.to === email);
  }
}

const mailers = new WeakMap<object, FakeMailer>();

/** App completa con repositorios en memoria: no necesita MongoDB ni manda emails. */
export function buildApp(overrides: Partial<AppConfig> = {}) {
  const mailer = new FakeMailer();
  const app = createApp({
    users: new InMemoryUserRepo(),
    reminders: new InMemoryReminderRepo(),
    config: { ...testConfig, ...overrides },
    mailer,
  });
  mailers.set(app, mailer);
  return app;
}

/** El buzón falso de una app armada con buildApp. */
export function mailerOf(app: object): FakeMailer {
  const mailer = mailers.get(app);
  if (!mailer) throw new Error('La app no se armó con buildApp');
  return mailer;
}

/** Código del último email mandado a esa dirección. */
export function lastCode(app: object, email: string): string {
  const last = mailerOf(app).to(email).at(-1);
  const code = last?.text.match(/\b(\d{6})\b/)?.[1];
  if (!code) throw new Error(`No hay código para ${email}`);
  return code;
}

export type TestApp = ReturnType<typeof buildApp>;

export const PASSWORD = 'Una-contrasena-larga-123';

/** Registra un usuario, confirma su email con el código y devuelve su token. */
export async function registerUser(app: TestApp, email: string): Promise<string> {
  const res = await request(app).post('/api/auth/register').send({ name: 'Ana', email, password: PASSWORD });
  expect(res.status).toBe(201);
  const verified = await request(app).post('/api/auth/verify-email').send({ email, code: lastCode(app, email) });
  expect(verified.status).toBe(200);
  return verified.body.token as string;
}

/** Fecha AAAA-MM-DD a tantos días de hoy (negativo = pasado). Así los tests no dependen del día en que se corren. */
export function isoDaysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export const validReminder = {
  title: 'Renovar libreta de conducir',
  category: 'licencia',
  dueDate: isoDaysFromNow(60),
  remindDaysBefore: [1, 30, 7],
};

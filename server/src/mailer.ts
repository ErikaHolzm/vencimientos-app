import nodemailer from 'nodemailer';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Quién manda los emails. Las rutas dependen de esta interfaz: en los tests se usa una versión falsa. */
export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

/** Envía por el SMTP de Gmail, con una "contraseña de aplicación" (no la contraseña normal de la cuenta). */
export class GmailMailer implements Mailer {
  private readonly transport;

  constructor(
    private readonly user: string,
    appPassword: string,
  ) {
    this.transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass: appPassword },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: `Vencimientos <${this.user}>`, ...message });
  }
}

/** Para desarrollo local sin Gmail configurado: muestra el email en la consola en vez de mandarlo. */
export class ConsoleMailer implements Mailer {
  async send(message: EmailMessage): Promise<void> {
    console.log(`\n[email de prueba] Para: ${message.to}\nAsunto: ${message.subject}\n${message.text}\n`);
  }
}

/** Gmail si está configurado; si no (desarrollo local), la consola. loadConfig ya exige Gmail en producción. */
export function createMailer(config: { gmail: { user: string; appPassword: string } | null }): Mailer {
  if (config.gmail) return new GmailMailer(config.gmail.user, config.gmail.appPassword);
  console.warn('GMAIL_USER / GMAIL_APP_PASSWORD sin configurar: los códigos se van a mostrar en la consola.');
  return new ConsoleMailer();
}

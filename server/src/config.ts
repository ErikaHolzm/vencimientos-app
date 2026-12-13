import { z } from 'zod';

/** Configuración que necesita la app Express (se puede armar a mano en los tests). */
export interface AppConfig {
  jwtSecret: string;
  jwtTtlSeconds: number;
  bcryptCost: number;
  corsOrigins: string[];
  rateLimitEnabled: boolean;
  /** Cantidad de proxies de confianza delante de la API (0 si no hay ninguno). */
  trustProxyHops: number;
}

export interface ServerConfig extends AppConfig {
  port: number;
  mongoUri: string;
  /** Cuenta de Gmail para mandar los códigos. null = se muestran en la consola (solo fuera de producción). */
  gmail: { user: string; appPassword: string } | null;
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1, 'es obligatorio'),
  JWT_SECRET: z.string().min(32, 'debe tener al menos 32 caracteres'),
  JWT_TTL_SECONDS: z.coerce.number().int().min(60).default(604800),
  CORS_ORIGINS: z.string().optional().default(''),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  GMAIL_USER: z.string().trim().email('debe ser un email').optional().or(z.literal('')),
  // Google muestra la contraseña de aplicación en grupos de 4 con espacios: se aceptan y se quitan.
  GMAIL_APP_PASSWORD: z.string().optional(),
  NODE_ENV: z.string().optional(),
});

/** Lee y valida las variables de entorno. Falla al arrancar si falta algo importante. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuración inválida:\n${detail}`);
  }
  const e = parsed.data;
  const appPassword = (e.GMAIL_APP_PASSWORD ?? '').replace(/\s/g, '');
  const gmail = e.GMAIL_USER && appPassword ? { user: e.GMAIL_USER, appPassword } : null;
  if (!gmail && e.NODE_ENV === 'production') {
    throw new Error(
      'Configuración inválida:\n  - GMAIL_USER y GMAIL_APP_PASSWORD: son obligatorios en producción (se usan para mandar los códigos)',
    );
  }
  return {
    port: e.PORT,
    mongoUri: e.MONGODB_URI,
    gmail,
    jwtSecret: e.JWT_SECRET,
    jwtTtlSeconds: e.JWT_TTL_SECONDS,
    bcryptCost: 12,
    corsOrigins: e.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    rateLimitEnabled: true,
    trustProxyHops: e.TRUST_PROXY,
  };
}

import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type { AppConfig } from '../config';
import { canResend, CODE_TTL_MS, codeEmail, codeIsValid, generateCode, hashCode } from '../emailCodes';
import { DuplicateEmailError, HttpError } from '../errors';
import { asyncHandler, parse } from '../http';
import type { Mailer } from '../mailer';
import { requireAuth } from '../middleware/auth';
import type { ReminderRepo, UserRepo } from '../repositories/types';
import {
  changePasswordSchema,
  deleteAccountSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../schemas';
import type { CodePurpose, User } from '../types';

export function authRouter(users: UserRepo, reminders: ReminderRepo, config: AppConfig, mailer: Mailer): Router {
  const router = Router();
  const auth = requireAuth(config.jwtSecret, users);

  // El token lleva la versión del usuario ("tv"): si cambia (logout, cambio de contraseña), deja de servir.
  const signToken = (user: User): string =>
    jwt.sign({ tv: user.tokenVersion }, config.jwtSecret, {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: config.jwtTtlSeconds,
    });

  /** Datos públicos del usuario: nunca el hash ni la versión de token. */
  const publicUser = (user: User) => ({ id: user.id, email: user.email, name: user.name });
  const session = (user: User) => ({ token: signToken(user), user: publicUser(user) });

  // Hash falso para que "usuario que no existe" tarde lo mismo que "contraseña incorrecta".
  // Sin esto, midiendo el tiempo de respuesta se podría saber qué emails están registrados.
  const dummyHash = bcrypt.hashSync('contrasena-falsa-para-igualar-tiempos', config.bcryptCost);

  /** Carga al usuario autenticado y comprueba su contraseña. 403 (no 401) para no confundirlo con "sesión vencida". */
  const verifiedUser = async (userId: string | undefined, password: string): Promise<User> => {
    const user = userId ? await users.findById(userId) : null;
    if (!user) throw new HttpError(401, 'Autenticación requerida');
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(403, 'La contraseña es incorrecta');
    return user;
  };

  /**
   * Genera un código nuevo, lo guarda (como hash) y lo manda por email.
   * Si ya se mandó uno hace menos de un minuto no manda otro (el anterior sigue sirviendo).
   */
  const sendCode = async (user: User, purpose: CodePurpose): Promise<void> => {
    const now = new Date();
    if (!canResend(user.codes[purpose], now)) return;
    const code = generateCode();
    await users.saveCode(user.id, purpose, {
      hash: hashCode(config.jwtSecret, purpose, user.id, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      attempts: 0,
      sentAt: now,
    });
    try {
      await mailer.send(codeEmail(purpose, user.email, user.name, code));
    } catch (err) {
      console.error(err);
      // Se borra para que el próximo intento pueda mandar otro sin esperar.
      await users.saveCode(user.id, purpose, null);
      throw new HttpError(502, 'No pudimos mandar el email. Probá de nuevo en unos minutos.');
    }
  };

  /** Comprueba el código. Si no coincide, suma un intento fallido (con 5 el código deja de servir). */
  const checkCode = async (user: User | null, purpose: CodePurpose, code: string): Promise<User> => {
    const invalid = new HttpError(400, 'El código es incorrecto o venció. Pedí uno nuevo si hace falta.');
    if (!user) throw invalid;
    if (!codeIsValid(user.codes[purpose], hashCode(config.jwtSecret, purpose, user.id, code), new Date())) {
      if (user.codes[purpose]) await users.countFailedCode(user.id, purpose);
      throw invalid;
    }
    return user;
  };

  // Crea la cuenta sin confirmar y manda un código al email. Recién al confirmarlo se entrega el token.
  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const { name, email, password } = parse(registerSchema, req.body);
      const passwordHash = await bcrypt.hash(password, config.bcryptCost);
      const existing = await users.findByEmail(email);
      let user: User;
      if (existing) {
        if (existing.emailVerified) throw new HttpError(409, 'Ese email ya está registrado');
        // Se registró antes pero nunca confirmó (quizás se equivocó de contraseña): se actualizan sus datos.
        // Quien no tenga acceso al email no puede confirmarla, así que no puede quedarse con la cuenta.
        await users.updateUnverified(existing.id, { name, passwordHash });
        user = { ...existing, name };
      } else {
        try {
          user = await users.create({ email, name, passwordHash });
        } catch (err) {
          if (err instanceof DuplicateEmailError) throw new HttpError(409, 'Ese email ya está registrado');
          throw err;
        }
      }
      await sendCode(user, 'verify');
      res.status(201).json({ verificationRequired: true, email });
    }),
  );

  // Confirma el email con el código y abre la sesión.
  router.post(
    '/verify-email',
    asyncHandler(async (req, res) => {
      const { email, code } = parse(verifyEmailSchema, req.body);
      const found = await users.findByEmail(email);
      const user = await checkCode(found && !found.emailVerified ? found : null, 'verify', code);
      const verified = await users.markEmailVerified(user.id);
      if (!verified) throw new HttpError(400, 'El código es incorrecto o venció. Pedí uno nuevo si hace falta.');
      res.json(session(verified));
    }),
  );

  // Manda otro código de verificación. Responde igual exista o no la cuenta (no revela qué emails están registrados).
  router.post(
    '/resend-verification',
    asyncHandler(async (req, res) => {
      const { email } = parse(emailOnlySchema, req.body);
      const user = await users.findByEmail(email);
      if (user && !user.emailVerified) await sendCode(user, 'verify');
      res.status(204).end();
    }),
  );

  // "Olvidé mi contraseña": manda un código al email. Responde igual exista o no la cuenta.
  router.post(
    '/forgot-password',
    asyncHandler(async (req, res) => {
      const { email } = parse(emailOnlySchema, req.body);
      const user = await users.findByEmail(email);
      if (user) await sendCode(user, 'reset');
      res.status(204).end();
    }),
  );

  // Cambia la contraseña con el código del email. Cierra las demás sesiones y abre una nueva.
  router.post(
    '/reset-password',
    asyncHandler(async (req, res) => {
      const { email, code, newPassword } = parse(resetPasswordSchema, req.body);
      const user = await checkCode(await users.findByEmail(email), 'reset', code);
      await users.saveCode(user.id, 'reset', null); // un código sirve una sola vez
      await users.changePassword(user.id, await bcrypt.hash(newPassword, config.bcryptCost));
      // Si recibió el código, el email es suyo: queda confirmado.
      const updated = await users.markEmailVerified(user.id);
      if (!updated) throw new HttpError(400, 'El código es incorrecto o venció. Pedí uno nuevo si hace falta.');
      res.json(session(updated));
    }),
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const { email, password } = parse(loginSchema, req.body);
      const user = await users.findByEmail(email);
      const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : dummyHash);
      if (!user || !passwordOk) {
        // Mismo mensaje para "no existe" y "contraseña incorrecta".
        throw new HttpError(401, 'Credenciales inválidas');
      }
      if (!user.emailVerified) {
        // La contraseña es correcta pero falta confirmar el email: se manda un código y la app pide escribirlo.
        await sendCode(user, 'verify');
        throw new HttpError(403, 'Falta confirmar tu email. Te mandamos un código.', undefined, 'EMAIL_NOT_VERIFIED');
      }
      res.json(session(user));
    }),
  );

  // Datos de la cuenta con sesión iniciada (la app los usa para saludar y en "Mi cuenta").
  router.get(
    '/me',
    auth,
    asyncHandler(async (req, res) => {
      const user = req.userId ? await users.findById(req.userId) : null;
      if (!user) throw new HttpError(401, 'Autenticación requerida');
      res.json({ user: publicUser(user) });
    }),
  );

  // Cierra sesión de verdad: el token usado (y cualquier otro emitido antes) deja de servir.
  router.post(
    '/logout',
    auth,
    asyncHandler(async (req, res) => {
      if (req.userId) await users.revokeTokens(req.userId);
      res.status(204).end();
    }),
  );

  // Cambia la contraseña, cierra las demás sesiones y devuelve un token nuevo para este dispositivo.
  router.post(
    '/change-password',
    auth,
    asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
      const user = await verifiedUser(req.userId, currentPassword);
      const updated = await users.changePassword(user.id, await bcrypt.hash(newPassword, config.bcryptCost));
      if (!updated) throw new HttpError(401, 'Autenticación requerida');
      res.json(session(updated));
    }),
  );

  // Borra la cuenta y todos sus recordatorios. Pide la contraseña para evitar borrados por accidente o con un token robado.
  router.delete(
    '/account',
    auth,
    asyncHandler(async (req, res) => {
      const { password } = parse(deleteAccountSchema, req.body);
      const user = await verifiedUser(req.userId, password);
      // Primero los recordatorios: si algo falla a medio camino, la cuenta sigue existiendo y se puede reintentar.
      await reminders.removeAllByUser(user.id);
      await users.remove(user.id);
      res.status(204).end();
    }),
  );

  return router;
}

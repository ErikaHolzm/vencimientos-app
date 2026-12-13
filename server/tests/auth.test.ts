import jwt from 'jsonwebtoken';
import request from 'supertest';
import { buildApp, lastCode, mailerOf, PASSWORD, registerUser, testConfig, validReminder } from './helpers';

describe('POST /api/auth/register', () => {
  it('crea la cuenta sin sesión y manda un código de 6 números al email', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'Ana@Example.com', password: PASSWORD });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ verificationRequired: true, email: 'ana@example.com' }); // email en minúsculas
    expect(res.body.token).toBeUndefined();
    const [mail] = mailerOf(app).to('ana@example.com');
    expect(mail?.subject).toMatch(/^\d{6} es tu código/);
    expect(mail?.text).toContain('Hola, Ana');
  });

  it('con el código correcto confirma el email y devuelve la sesión (sin exponer el hash)', async () => {
    const app = buildApp();
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password: PASSWORD });
    const res = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'ana@example.com', code: lastCode(app, 'ana@example.com') });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({ id: expect.any(String), email: 'ana@example.com', name: 'Ana' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|codes|hash/);
  });

  it('rechaza un email repetido con 409 una vez confirmado', async () => {
    const app = buildApp();
    await registerUser(app, 'ana@example.com');
    const res = await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ANA@example.com', password: PASSWORD });

    expect(res.status).toBe(409);
  });

  it('rechaza contraseñas cortas', async () => {
    const res = await request(buildApp()).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password: 'corta' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Datos inválidos');
  });

  it.each([
    ['sin mayúscula', 'una-contrasena-larga-123', 'mayúscula'],
    ['sin minúscula', 'UNA-CONTRASENA-LARGA-123', 'minúscula'],
    ['sin número', 'Una-contrasena-larga-abc', 'número'],
    ['sin símbolo', 'UnaContrasenaLarga123', 'símbolo'],
  ])('rechaza una contraseña %s y dice qué falta', async (_caso, password, falta) => {
    const res = await request(buildApp()).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password });

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain(falta);
  });

  it('acepta una contraseña con mayúscula, minúscula, número y símbolo', async () => {
    const res = await request(buildApp()).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password: 'Abcdefgh1!' });

    expect(res.status).toBe(201);
  });

  it('rechaza un email inválido', async () => {
    const res = await request(buildApp()).post('/api/auth/register').send({ name: 'Ana', email: 'no-es-un-email', password: PASSWORD });

    expect(res.status).toBe(400);
  });

  it('rechaza campos que no esperaba', async () => {
    const res = await request(buildApp())
      .post('/api/auth/register')
      .send({ name: 'Ana', email: 'ana@example.com', password: PASSWORD, isAdmin: true });

    expect(res.status).toBe(400);
  });

  it('guarda el nombre sin espacios de más y lo devuelve', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '  María   José  O’Brien ', email: 'ana@example.com', password: PASSWORD });
    expect(res.status).toBe(201);
    const verified = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: 'ana@example.com', code: lastCode(app, 'ana@example.com') });

    expect(verified.body.user.name).toBe('María José O’Brien');
  });

  it.each([
    ['falta', undefined],
    ['vacío', '   '],
    ['de una letra', 'A'],
    ['con números', 'Ana123'],
    ['con símbolos', '<script>'],
    ['demasiado largo', 'A'.repeat(61)],
  ])('rechaza un nombre que %s', async (_caso, name) => {
    const res = await request(buildApp()).post('/api/auth/register').send({ name, email: 'ana@example.com', password: PASSWORD });

    expect(res.status).toBe(400);
  });

  it('responde 400 ante un JSON roto', async () => {
    const res = await request(buildApp())
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('devuelve un token con credenciales correctas', async () => {
    const app = buildApp();
    await registerUser(app, 'ana@example.com');
    const res = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });

  it('da el mismo error para contraseña incorrecta y para usuario inexistente', async () => {
    const app = buildApp();
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ana@example.com', password: PASSWORD });

    const wrongPassword = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: 'otra-contrasena-x' });
    const unknownUser = await request(app).post('/api/auth/login').send({ email: 'nadie@example.com', password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownUser.body);
  });
});

describe('límite de intentos', () => {
  it('bloquea con 429 después de demasiados intentos de login', async () => {
    const app = buildApp({ rateLimitEnabled: true });
    let last = 0;
    for (let i = 0; i < 25; i++) {
      const res = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: 'x' });
      last = res.status;
    }

    expect(last).toBe(429);
  });
});

describe('rutas generales', () => {
  it('GET /health responde ok', async () => {
    const res = await request(buildApp()).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('una ruta inexistente responde 404 en JSON', async () => {
    const res = await request(buildApp()).get('/api/nada');

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Ruta no encontrada');
  });
});

describe('POST /api/auth/logout', () => {
  it('invalida el token: después de cerrar sesión ya no sirve', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    expect((await request(app).get('/api/reminders').set('Authorization', `Bearer ${token}`)).status).toBe(200);

    const out = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(out.status).toBe(204);

    const after = await request(app).get('/api/reminders').set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(401);
  });

  it('cerrar sesión no afecta a los tokens nuevos (volver a entrar funciona)', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);

    const login = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD });
    const res = await request(app).get('/api/reminders').set('Authorization', `Bearer ${login.body.token as string}`);
    expect(res.status).toBe(200);
  });

  it('exige estar autenticado', async () => {
    expect((await request(buildApp()).post('/api/auth/logout')).status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('devuelve los datos de la cuenta, sin el hash', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: expect.any(String), email: 'ana@example.com', name: 'Ana' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('exige estar autenticado', async () => {
    expect((await request(buildApp()).get('/api/auth/me')).status).toBe(401);
  });
});

describe('POST /api/auth/change-password', () => {
  const NEW_PASSWORD = 'Otra-contrasena-nueva-456';

  it('cambia la contraseña, invalida el token viejo y devuelve uno nuevo que sirve', async () => {
    const app = buildApp();
    const oldToken = await registerUser(app, 'ana@example.com');

    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);

    const withOld = await request(app).get('/api/reminders').set('Authorization', `Bearer ${oldToken}`);
    expect(withOld.status).toBe(401);
    const withNew = await request(app).get('/api/reminders').set('Authorization', `Bearer ${res.body.token as string}`);
    expect(withNew.status).toBe(200);

    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD });
    const newLogin = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: NEW_PASSWORD });
    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  it('rechaza con 403 si la contraseña actual es incorrecta (y no cambia nada)', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');

    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'no-es-la-contrasena', newPassword: NEW_PASSWORD });
    expect(res.status).toBe(403);

    // El token sigue valiendo y la contraseña vieja también.
    expect((await request(app).get('/api/reminders').set('Authorization', `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD })).status).toBe(200);
  });

  it('valida la nueva contraseña (largo y que sea distinta)', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    const change = (body: object) =>
      request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${token}`).send(body);

    expect((await change({ currentPassword: PASSWORD, newPassword: 'corta' })).status).toBe(400);
    expect((await change({ currentPassword: PASSWORD, newPassword: 'otra-contrasena-nueva-456' })).status).toBe(400);
    expect((await change({ currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(400);
    expect((await change({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD, extra: 1 })).status).toBe(400);
  });

  it('exige estar autenticado', async () => {
    const res = await request(buildApp())
      .post('/api/auth/change-password')
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(401);
  });
});

describe('DELETE /api/auth/account', () => {
  it('borra la cuenta y sus recordatorios; no se puede volver a entrar ni usar el token', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    await request(app).post('/api/reminders').set('Authorization', `Bearer ${token}`).send(validReminder);

    const res = await request(app).delete('/api/auth/account').set('Authorization', `Bearer ${token}`).send({ password: PASSWORD });
    expect(res.status).toBe(204);

    expect((await request(app).get('/api/reminders').set('Authorization', `Bearer ${token}`)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD })).status).toBe(401);

    // El email queda libre: se puede registrar de nuevo y arranca sin recordatorios.
    const again = await registerUser(app, 'ana@example.com');
    const list = await request(app).get('/api/reminders').set('Authorization', `Bearer ${again}`);
    expect(list.body.reminders).toEqual([]);
  });

  it('con contraseña incorrecta responde 403 y no borra nada', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');
    await request(app).post('/api/reminders').set('Authorization', `Bearer ${token}`).send(validReminder);

    const res = await request(app).delete('/api/auth/account').set('Authorization', `Bearer ${token}`).send({ password: 'incorrecta' });
    expect(res.status).toBe(403);

    const list = await request(app).get('/api/reminders').set('Authorization', `Bearer ${token}`);
    expect(list.body.reminders).toHaveLength(1);
  });

  it('no toca los datos de otros usuarios', async () => {
    const app = buildApp();
    const ana = await registerUser(app, 'ana@example.com');
    const beto = await registerUser(app, 'beto@example.com');
    await request(app).post('/api/reminders').set('Authorization', `Bearer ${beto}`).send(validReminder);

    await request(app).delete('/api/auth/account').set('Authorization', `Bearer ${ana}`).send({ password: PASSWORD });

    const list = await request(app).get('/api/reminders').set('Authorization', `Bearer ${beto}`);
    expect(list.body.reminders).toHaveLength(1);
  });

  it('exige la contraseña en el cuerpo y estar autenticado', async () => {
    const app = buildApp();
    const token = await registerUser(app, 'ana@example.com');

    expect((await request(app).delete('/api/auth/account').set('Authorization', `Bearer ${token}`).send({})).status).toBe(400);
    expect((await request(app).delete('/api/auth/account').send({ password: PASSWORD })).status).toBe(401);
  });
});

describe('tokens', () => {
  it('rechaza un token firmado correctamente pero sin versión (emitido antes de esta mejora)', async () => {
    const app = buildApp();
    await registerUser(app, 'ana@example.com');
    const user = await request(app).post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD });
    const id = user.body.user.id as string;

    const legacy = jwt.sign({}, testConfig.jwtSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
    const res = await request(app).get('/api/reminders').set('Authorization', `Bearer ${legacy}`);
    expect(res.status).toBe(401);
  });
});

describe('verificación del email', () => {
  const EMAIL = 'ana@example.com';
  const register = (app: ReturnType<typeof buildApp>, password = PASSWORD, name = 'Ana') =>
    request(app).post('/api/auth/register').send({ name, email: EMAIL, password });
  const verify = (app: ReturnType<typeof buildApp>, code: string) =>
    request(app).post('/api/auth/verify-email').send({ email: EMAIL, code });
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('sin confirmar no puede entrar: el login responde 403 EMAIL_NOT_VERIFIED', async () => {
    const app = buildApp();
    await register(app);
    const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('con una contraseña incorrecta no revela que la cuenta está sin confirmar', async () => {
    const app = buildApp();
    await register(app);
    const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'Otra-Clave-999' });

    expect(res.status).toBe(401);
  });

  it('rechaza un código incorrecto y, después de 5 intentos fallidos, también el correcto', async () => {
    const app = buildApp();
    await register(app);
    const code = lastCode(app, EMAIL);

    for (let i = 0; i < 5; i++) expect((await verify(app, wrong(code))).status).toBe(400);
    expect((await verify(app, code)).status).toBe(400);
  });

  it('rechaza un código vencido (15 minutos)', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'] });
    try {
      const app = buildApp();
      await register(app);
      const code = lastCode(app, EMAIL);
      jest.setSystemTime(Date.now() + 15 * 60 * 1000 + 1000);

      expect((await verify(app, code)).status).toBe(400);
    } finally {
      jest.useRealTimers();
    }
  });

  it('un código sirve una sola vez', async () => {
    const app = buildApp();
    await register(app);
    const code = lastCode(app, EMAIL);

    expect((await verify(app, code)).status).toBe(200);
    expect((await verify(app, code)).status).toBe(400);
  });

  it('valida el formato del código', async () => {
    const app = buildApp();
    await register(app);
    expect((await verify(app, '12345')).status).toBe(400);
    expect((await verify(app, 'abcdef')).status).toBe(400);
  });

  it('no manda más de un email por minuto, pero el código anterior sigue sirviendo', async () => {
    const app = buildApp();
    await register(app);
    const code = lastCode(app, EMAIL);
    const resend = await request(app).post('/api/auth/resend-verification').send({ email: EMAIL });

    expect(resend.status).toBe(204);
    expect(mailerOf(app).to(EMAIL)).toHaveLength(1);
    expect((await verify(app, code)).status).toBe(200);
  });

  it('reenviar responde igual aunque el email no exista (no revela cuentas)', async () => {
    const res = await request(buildApp()).post('/api/auth/resend-verification').send({ email: 'nadie@example.com' });
    expect(res.status).toBe(204);
  });

  it('registrarse de nuevo sin haber confirmado actualiza la contraseña y el nombre', async () => {
    const app = buildApp();
    await register(app, 'Primera-Clave-111', 'Ana');
    await register(app, PASSWORD, 'Ana María');
    const res = await verify(app, lastCode(app, EMAIL));

    expect(res.body.user.name).toBe('Ana María');
    const login = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it('si el email no se puede mandar responde 502 y deja pedir otro enseguida', async () => {
    const app = buildApp();
    mailerOf(app).failNext = true;

    expect((await register(app)).status).toBe(502);
    const resend = await request(app).post('/api/auth/resend-verification').send({ email: EMAIL });
    expect(resend.status).toBe(204);
    expect((await verify(app, lastCode(app, EMAIL))).status).toBe(200);
  });

  it('escapa el nombre en el HTML del email', async () => {
    const app = buildApp();
    await register(app, PASSWORD, "D'Angelo");
    expect(mailerOf(app).to(EMAIL)[0]?.html).toContain('D&#39;Angelo');
  });
});

describe('recuperar la contraseña', () => {
  const EMAIL = 'ana@example.com';
  const NEW_PASSWORD = 'Nueva-Clave-456';

  const forgot = (app: ReturnType<typeof buildApp>, email = EMAIL) =>
    request(app).post('/api/auth/forgot-password').send({ email });
  const reset = (app: ReturnType<typeof buildApp>, code: string, newPassword = NEW_PASSWORD) =>
    request(app).post('/api/auth/reset-password').send({ email: EMAIL, code, newPassword });

  it('con el código cambia la contraseña, cierra las otras sesiones y abre una nueva', async () => {
    const app = buildApp();
    const oldToken = await registerUser(app, EMAIL);

    expect((await forgot(app)).status).toBe(204);
    expect(mailerOf(app).to(EMAIL).at(-1)?.subject).toContain('cambiar la contraseña');
    const res = await reset(app, lastCode(app, EMAIL));

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect((await request(app).get('/api/reminders').set('Authorization', `Bearer ${oldToken}`)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: NEW_PASSWORD })).status).toBe(200);
  });

  it('responde igual si el email no existe, y no manda nada', async () => {
    const app = buildApp();
    const res = await forgot(app, 'nadie@example.com');

    expect(res.status).toBe(204);
    expect(mailerOf(app).sent).toHaveLength(0);
  });

  it('el código de verificación no sirve para cambiar la contraseña', async () => {
    const app = buildApp();
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: EMAIL, password: PASSWORD });

    expect((await reset(app, lastCode(app, EMAIL))).status).toBe(400);
  });

  it('el código sirve una sola vez', async () => {
    const app = buildApp();
    await registerUser(app, EMAIL);
    await forgot(app);
    const code = lastCode(app, EMAIL);

    expect((await reset(app, code)).status).toBe(200);
    expect((await reset(app, code, 'Otra-Clave-789')).status).toBe(400);
  });

  it('exige que la contraseña nueva cumpla las reglas', async () => {
    const app = buildApp();
    await registerUser(app, EMAIL);
    await forgot(app);

    expect((await reset(app, lastCode(app, EMAIL), 'debil')).status).toBe(400);
  });

  it('también confirma el email de una cuenta que no lo había confirmado', async () => {
    const app = buildApp();
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: EMAIL, password: PASSWORD });
    await forgot(app);
    const res = await reset(app, lastCode(app, EMAIL));

    expect(res.status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: NEW_PASSWORD })).status).toBe(200);
  });
});

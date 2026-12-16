# Vencimientos

[![CI](https://github.com/ErikaHolzm/vencimientos-app/actions/workflows/ci.yml/badge.svg)](https://github.com/ErikaHolzm/vencimientos-app/actions/workflows/ci.yml)

**[Mi portfolio](https://portfolio-orpin-tau-qbnxwhe0y3.vercel.app)** · **[Demo en línea](https://vencimientos-demo.vercel.app)**

Para probar la demo, creá una cuenta con cualquier email (el registro está abierto). Las notificaciones solo existen en la app del teléfono, no en la versión web.

App móvil para no olvidarte de lo que vence: la libreta de conducir, el seguro del auto, la cédula, el carné de salud. Cargás un recordatorio con su fecha de vencimiento y la app te avisa con notificaciones antes de que venza.

<p align="center">
  <img src="docs/capturas/inicio.jpg" width="23%" alt="Pantalla principal con el próximo vencimiento y la lista" />
  <img src="docs/capturas/detalle-proximo.jpg" width="23%" alt="Detalle de un vencimiento próximo con sus avisos programados" />
  <img src="docs/capturas/detalle-vencido.jpg" width="23%" alt="Detalle de un vencimiento vencido con sus avisos enviados" />
  <img src="docs/capturas/formulario.jpg" width="23%" alt="Formulario para crear un recordatorio" />
</p>

<p align="center">
  <img src="docs/capturas/notificacion.jpg" width="60%" alt="Notificación de la app en el teléfono: Renovar libreta del auto, vence hoy" />
</p>

Proyecto full stack hecho con TypeScript de punta a punta:

- **App móvil** — React Native + Expo (iPhone y Android)
- **API REST** — Node.js + Express
- **Base de datos** — MongoDB (Atlas) con Mongoose

## Qué hace

- Registro con nombre, email y contraseña (repetida para confirmar, con botón para mostrarla) e inicio de sesión. Cada persona ve solo sus recordatorios y la app la saluda por su nombre.
- Confirmación del email: al registrarse llega un código de 6 números y hasta escribirlo no se puede entrar. Así solo se aceptan emails reales.
- «¿Olvidaste tu contraseña?»: llega un código por email para elegir una contraseña nueva.
- Crear, editar y borrar recordatorios con categoría, fecha y avisos (30, 15, 7, 1 días antes o el mismo día).
- Contraseña segura al registrarse: la app va tildando los requisitos (largo, mayúscula, minúscula, número y símbolo).
- Mi cuenta: cambiar la contraseña y eliminar la cuenta (con todos sus datos).
- Renovar un vencimiento: la app propone una nueva fecha (un año más) que se puede ajustar, y los avisos se reprograman solos.
- Pantalla principal con el próximo vencimiento, un resumen y filtros (urgentes, próximos, más adelante).
- Estados por colores según cuánto falta: vencido, urgente (≤ 14 días), próximo (≤ 60 días), al día.
- Notificaciones locales programadas a las 9:00 en el teléfono. Al tocar una, se abre el detalle de ese recordatorio.
- Si el teléfono no dio permiso de notificaciones, la pantalla principal lo avisa (con un botón a los Ajustes) y el detalle marca los avisos como «Sin permiso».
- El formulario avisa cuando un aviso elegido ya pasó y no se va a enviar (por ejemplo, «30 días antes» de algo que vence en 20 días).

## Arquitectura

```
┌──────────────────────┐   HTTPS + JWT    ┌──────────────────────┐        ┌────────────┐
│  App móvil (Expo)    │ ───────────────► │  API (Express)       │ ─────► │  MongoDB   │
│  - pantallas         │                  │  - validación (zod)  │        │  (Atlas)   │
│  - estado (contexto) │ ◄─────────────── │  - auth (bcrypt/JWT) │ ◄───── │            │
│  - notificaciones    │      JSON        │  - repositorios      │        └────────────┘
└──────────────────────┘                  └──────────────────────┘
```

La app **nunca** habla directo con la base de datos: todo pasa por la API.

```
vencimientos/
├── server/                 API
│   ├── src/
│   │   ├── routes/         endpoints (auth, reminders)
│   │   ├── repositories/   acceso a datos (MongoDB y versión en memoria para tests)
│   │   ├── middleware/     autenticación y manejo de errores
│   │   ├── schemas.ts      validación de entradas con zod
│   │   └── app.ts          arma la app Express
│   └── tests/              tests de integración (Jest + Supertest)
└── mobile/                 app React Native + Expo (pantallas, estado, notificaciones, tests)
```

## Cómo correrlo

Necesitás Node.js 20 o más, una cuenta gratuita de [MongoDB Atlas](https://www.mongodb.com/atlas) (o un MongoDB local) y, para probar en el celular, la app **Expo Go** instalada en el iPhone.

### 1. Backend

```bash
cd server
npm install
cp .env.example .env        # en Windows: copy .env.example .env
```

Completá `.env`:

- `MONGODB_URI`: la cadena de conexión de tu cluster de Atlas. En Atlas creá un usuario de base de datos con permisos mínimos (solo lectura/escritura sobre esta base) y agregá tu IP a la lista de accesos.
- `JWT_SECRET`: un secreto aleatorio de 32+ caracteres. Generalo con
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `GMAIL_USER` y `GMAIL_APP_PASSWORD` (opcionales en tu computadora): la cuenta de Gmail que manda los códigos y una [contraseña de aplicación](https://myaccount.google.com/apppasswords) de esa cuenta. Si los dejás vacíos, los códigos aparecen en la consola donde corre la API.

Después:

```bash
npm run dev                 # API en http://localhost:4000
npm test                    # tests (no tocan tu base de Atlas; la primera vez descargan un MongoDB temporal de ~100 MB)
npm run typecheck           # revisión de tipos
```

### 2. App móvil

Con la API del paso anterior corriendo, en otra terminal:

```bash
cd mobile
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npx expo start
```

Abrí `mobile/.env` y poné la IP de tu computadora en la red local (ver abajo). Después escaneá el código QR con la cámara del iPhone para abrirla en **Expo Go** (hay que iniciar sesión con la misma cuenta de Expo en el teléfono y en la computadora con `npx expo login`).

**Importante:** en el teléfono, `localhost` es el propio teléfono. En `mobile/.env` poné la IP de tu computadora (por ejemplo `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000`). El teléfono y la computadora tienen que estar en la misma red. Si tu computadora tiene redes virtuales (Hyper-V, Docker) y el QR no conecta, arrancá Expo indicando la IP correcta, por ejemplo en PowerShell: `$env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.1.20"; npx expo start`.

Tests de la lógica de la app (fechas, estados y avisos):

```bash
cd mobile
npm test
npm run typecheck
```

## Demo en línea (Vercel)

La app también corre en el navegador (Expo para web) y la API se publica como función de Vercel, ambas desde este mismo repositorio. Son **dos proyectos de Vercel** que apuntan al mismo repo:

| Proyecto | Root Directory | Cómo se construye | Variables de entorno |
| --- | --- | --- | --- |
| API | `server` | Vercel detecta `server/server.ts` (Express) sin configuración | `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGINS` (la URL de la web), `TRUST_PROXY=1`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` |
| Web | `mobile` | `mobile/vercel.json` (`npx expo export -p web`, salida en `dist`) | `EXPO_PUBLIC_API_URL` (la URL de la API) |

Para probarla localmente en el navegador: `cd mobile`, `npx expo install react-dom react-native-web @expo/metro-runtime` (una sola vez) y `npx expo start --web`. Para poder iniciar sesión desde la web local, `mobile/.env` tiene que apuntar a tu API local (por ejemplo `http://TU-IP:4000`) y `server/.env` tiene que incluir `CORS_ORIGINS=http://localhost:8081` (el puerto que muestre el navegador): la API de Vercel solo acepta la web de la demo.

Diferencias de la versión web respecto al teléfono:

- **Sin notificaciones**: las programa el sistema del teléfono y el navegador no puede hacerlo sin la pestaña abierta. Las funciones quedan desactivadas en la web.
- **Sesión en `sessionStorage`**: el almacén seguro (Keychain) no existe en la web. El token se borra al cerrar la pestaña.
- **Calendario del navegador** (`<input type="date">`) y diálogos del navegador para confirmar y avisar (`lib/dialogs.ts`).

Notas de seguridad de la demo pública:

- En Atlas hay que permitir el acceso desde cualquier IP (`0.0.0.0/0`), porque Vercel usa direcciones dinámicas. Por eso el usuario de base de datos tiene permisos solo de lectura y escritura sobre `vencimientos` (no administrador), una contraseña larga y aleatoria, y un `JWT_SECRET` propio de producción.
- El límite de intentos guarda sus contadores en memoria de cada instancia. En una función serverless, con varias instancias, es una barrera parcial: para producción real haría falta un almacén compartido (Redis o Mongo) o el firewall de la plataforma.
- El registro está abierto: cualquiera puede crear una cuenta en la demo.
- Atlas pausa los clusters gratuitos que pasan tiempo sin conexiones. Para evitarlo, `server/vercel.json` programa una llamada diaria a `/health` (un cron de Vercel), que abre la conexión a la base.

## API

Todas las rutas de `/api/reminders` requieren el header `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/auth/register` | Crea la cuenta con `{ name, email, password }` y manda un código al email. Devuelve `{ verificationRequired: true, email }` (todavía sin sesión) |
| POST | `/api/auth/verify-email` | Confirma el email con `{ email, code }`. Devuelve `{ token, user }` |
| POST | `/api/auth/resend-verification` | Manda otro código de confirmación (`{ email }`); responde 204 exista o no la cuenta |
| POST | `/api/auth/login` | Inicia sesión. Devuelve `{ token, user }`. Si falta confirmar el email responde 403 con `code: EMAIL_NOT_VERIFIED` y manda un código |
| POST | `/api/auth/forgot-password` | Manda un código para cambiar la contraseña (`{ email }`); responde 204 exista o no la cuenta |
| POST | `/api/auth/reset-password` | Cambia la contraseña con `{ email, code, newPassword }`; cierra las demás sesiones y devuelve `{ token, user }` |
| GET | `/api/auth/me` | Datos de la cuenta: `{ user: { id, email, name } }` (requiere token) |
| POST | `/api/auth/logout` | Cierra sesión: el token deja de servir (requiere token) |
| POST | `/api/auth/change-password` | Cambia la contraseña con `{ currentPassword, newPassword }`; cierra las demás sesiones y devuelve un token nuevo |
| DELETE | `/api/auth/account` | Elimina la cuenta y sus recordatorios; pide `{ password }` |
| GET | `/api/reminders` | Lista los recordatorios del usuario, ordenados por fecha |
| POST | `/api/reminders` | Crea un recordatorio |
| PUT | `/api/reminders/:id` | Reemplaza un recordatorio |
| DELETE | `/api/reminders/:id` | Borra un recordatorio |
| GET | `/health` | Estado del servicio |

Ejemplo de cuerpo para crear un recordatorio:

```json
{
  "title": "Renovar libreta de conducir",
  "category": "licencia",
  "dueDate": "2026-12-15",
  "remindDaysBefore": [30, 7, 1]
}
```

Los errores tienen siempre la forma `{ "error": { "message": "...", "details": [...] } }`.

## Decisiones de seguridad

- **Contraseñas** guardadas con hash bcrypt (nunca en texto). Al crearlas o cambiarlas se exige un largo de 10 a 72 caracteres (72 es el límite de bcrypt, para no truncar en silencio) y que tengan mayúscula, minúscula, número y símbolo. La app muestra los requisitos tildándose mientras se escribe, y el servidor los vuelve a validar. Al ingresar no se aplican, así las cuentas anteriores siguen funcionando.
- **Códigos por email** (confirmar la cuenta y recuperar la contraseña): 6 números al azar con `crypto.randomInt`, guardados como HMAC-SHA256 (nunca en texto) y atados a la cuenta y a su propósito, así uno de confirmación no sirve para cambiar la contraseña. Vencen a los 15 minutos, se invalidan después de 5 intentos fallidos, sirven una sola vez y no se manda más de un email por minuto a la misma cuenta. Pedir un código responde igual exista o no la cuenta.
- **JWT** firmado con HS256, con el algoritmo fijado al verificar (se rechazan tokens `alg: none` o firmados con otro secreto) y con vencimiento.
- **Sin enumeración de usuarios**: login responde igual si el email no existe o si la contraseña está mal, y tarda lo mismo en ambos casos.
- **Sesiones revocables**: cada usuario tiene una versión de token que viaja dentro del JWT. Cerrar sesión o cambiar la contraseña la incrementa, así que los tokens anteriores dejan de funcionar aunque no hayan vencido (el servidor lo comprueba en cada pedido autenticado). Un token robado deja de servir al cambiar la contraseña.
- **Acciones sensibles piden la contraseña**: cambiar la contraseña y eliminar la cuenta exigen la actual. Si es incorrecta responde 403 (no 401, para no confundirlo con "sesión vencida").
- **Aislamiento entre usuarios**: el `userId` sale siempre del token, nunca del cuerpo ni de la URL. Pedir el recordatorio de otro usuario devuelve 404.
- **Validación estricta** de toda entrada con zod (`.strict()` rechaza campos extra) y límite de 10 KB por petición.
- **Inyección NoSQL**: filtros con tipos fijos, ids validados y `sanitizeFilter` activado en Mongoose.
- **Límite de intentos**: global y más estricto en login/registro (contra fuerza bruta).
- **Cabeceras de seguridad** con Helmet, CORS cerrado por defecto y errores internos sin detalles hacia afuera.
- **Secretos** solo en variables de entorno; el servidor no arranca si falta alguno o es débil.
- **En el teléfono**, el token se guarda en SecureStore (Keychain en iOS), no en almacenamiento común.

## Decisiones técnicas y límites conocidos

- **Repositorios con interfaz**: las rutas dependen de `UserRepo` y `ReminderRepo`, no de MongoDB. Los tests de la API usan una versión en memoria (rápidos) y producción usa Mongoose. Para que esa réplica sea confiable, hay tests de contrato que corren las mismas pruebas contra las dos versiones, la segunda sobre un MongoDB real temporal (`mongodb-memory-server`): índice único de email, aislamiento entre usuarios, ids inválidos e intentos de inyección de operadores.
- **Notificaciones locales** en lugar de push desde el servidor: las programa el propio sistema del teléfono, así que no necesitan conexión, ni que el servidor esté encendido, ni cuenta de desarrollador de Apple. Se reprograman cada vez que cambia la lista. iOS permite ~64 pendientes, por eso se programan las 60 más próximas. Límite: si creás un recordatorio desde otro dispositivo, este se entera (y programa el aviso) la próxima vez que abrís la app.
- **Avisos protegidos de dos problemas**: no se reprograman hasta que la lista se cargó bien al menos una vez (así una caída de red no borra los avisos que ya estaban programados) y las sincronizaciones se ponen en cola, de a una, para que no se pisen ni dejen avisos duplicados.
- **Expo Go**: con la app cerrada del todo, tocar un aviso abre Expo Go y no la app (es un límite de Expo Go); en una app instalada debería abrirse directo.
- **Fechas como texto `AAAA-MM-DD`**: un vencimiento es un día de calendario, no un instante; así se evitan errores de zona horaria.
- **Emails con Gmail** (SMTP con una contraseña de aplicación): gratis y sin dominio propio, con un límite de unos 500 emails por día. Para una app real convendría un servicio de envío con dominio propio (mejor entrega y menos riesgo de spam). Sin Gmail configurado, en desarrollo los códigos se muestran en la consola del servidor; en producción el servidor no arranca sin él.
- **Pedir un código no revela si la cuenta existe** por la respuesta, pero sí podría por el tiempo (mandar el email tarda). Es una pista menor: el registro ya responde 409 si el email está tomado.
- **Un solo token de sesión (7 días)**, sin refresh tokens. La revocación se resuelve con la versión de token (un dato más en el usuario y una lectura por pedido); a cambio no hace falta una lista de tokens revocados.

## Pruebas de calidad

- **178 tests automáticos** que corren en cada push con GitHub Actions, junto con la revisión de tipos de TypeScript:
  - **API (126)**: tests de integración con Jest + Supertest (registro, códigos por email, sesiones, permisos, validaciones, inyección NoSQL, límite de intentos) y tests de contrato que corren las mismas pruebas contra la versión en memoria y contra un MongoDB real.
  - **App (52)**: tests unitarios de la lógica (fechas, estados, plan de avisos, reglas de contraseña y del registro).
- **60 casos de prueba documentados** con pasos, resultado esperado y estado, en [docs/casos-de-prueba.md](docs/casos-de-prueba.md): 46 con test automático y 22 probados a mano en un iPhone (Expo Go) o en la web.
- **Recorridos en el navegador** con Playwright sobre la web local (registro, confirmación del email, recuperación de la contraseña, recarga de la página). Por ahora son scripts sueltos, no están en el repositorio ni en el CI.

Algunos hallazgos:

| Caso probado | Resultado | Estado |
| --- | --- | --- |
| Fecha de vencimiento de hace años (2023) | Se aceptaba cualquier fecha existente | Corregido: solo se permite desde 1 año atrás hasta 50 años adelante. Se valida en el servidor (con test) y el selector de fecha de la app ya no deja elegir fuera de ese rango |
| Fecha inexistente (`2026-02-31`) | Rechazada con 400 | Cubierto por test |
| Fecha del año 1900 o 9999 | Rechazada con 400 | Cubierto por test |
| Título vacío o de más de 120 caracteres | Rechazado con 400 | Cubierto por test |
| Pedir, editar o borrar el recordatorio de otro usuario | 404, sin revelar si existe | Cubierto por test |
| Token vencido, firmado con otro secreto o sin firma (`alg: none`) | 401 | Cubierto por test |
| Más de 20 intentos de login seguidos | 429 | Cubierto por test |
| Aviso a la hora programada con la app cerrada (iPhone, Expo Go, con hora de prueba) | Llegó a la hora configurada | Funciona |
| Tocar una notificación con Expo Go cerrado | Se abre la lista de proyectos de Expo Go y no la app; al abrir el proyecto aparece el detalle del recordatorio | Límite conocido de Expo Go; en una app instalada debería abrir directo (sin probar) |
| Elegir un aviso cuya hora ya pasó (vencimiento el 1 de diciembre con aviso «30 días antes», probado el 1 de noviembre después de las 9:00) | El aviso no se programaba, pero el formulario prometía una notificación en cada momento elegido | Corregido: el formulario muestra «Este aviso ya pasó y no se va a enviar». Cubierto por tests de borde (antes y después de las 9:00) |
| Abrir el formulario de un recordatorio nuevo | La fecha por defecto (hoy + 30 días) hizo crear por error un recordatorio con vencimiento un mes después al probar avisos del mismo día | Corregido: el formulario arranca con la fecha de hoy |
| La demo no dejaba registrarse («Error interno del servidor») | Atlas había pausado el cluster gratuito por inactividad: la API no podía conectarse a la base y respondía 500 en todo | Corregido: se reactivó el cluster y una tarea diaria de Vercel (`server/vercel.json`) llama a la API para que la base no vuelva a quedar inactiva |
| Varias personas probando la demo a la vez | Faltaba `TRUST_PROXY=1` en Vercel: la API no veía la IP real de cada visitante y el límite de 20 intentos de login y registro cada 15 minutos lo compartían todos, así que unos podían dejar bloqueados a otros. Se detectó por un aviso de `express-rate-limit` en los logs de Vercel | Corregido: variable agregada en Vercel. El código ya lo soportaba; faltaba la configuración |
| Registrarse con un email inventado (`cualquiera@inventado.com`) | Se aceptaba: solo se revisaba que tuviera forma de email | Corregido: al registrarse llega un código al email y sin escribirlo no se puede entrar |
| Registrarse en la web del celular y salir a buscar el código en Gmail | Al volver, el navegador recargó la página y quedó en el inicio, sin forma visible de escribir el código | Corregido: la app recuerda el código pendiente, vuelve sola a esa pantalla y el inicio muestra «¿Ya tenés el código?». Cubierto por test y probado en el navegador |
| Publicar la web en Vercel después de un mes sin cambios | El build falló: Vercel no instalaba las dependencias y dependía de un caché que venció, así que descargó otra versión de Expo | Corregido: `mobile/vercel.json` pide `npm ci` antes de compilar |
| Probar la web local contra la API de producción | El navegador bloqueó el login (CORS): la API de Vercel solo acepta la web de la demo | Comportamiento esperado, no un error. Para probar en local se usa la API local (ver «Demo en línea») |
| Abrir la app sin conexión teniendo avisos ya programados *(revisión de código)* | Se sincronizaba con la lista vacía y se cancelaban todos los avisos del teléfono | Corregido: los avisos solo se reprograman después de cargar la lista bien al menos una vez |
| Crear y editar recordatorios muy seguidos *(revisión de código)* | Dos sincronizaciones podían mezclarse y dejar avisos duplicados | Corregido: las sincronizaciones van en cola, de a una. Falta un test automático de la cola |

Las filas marcadas con *(revisión de código)* se detectaron leyendo el código y analizando el orden de las operaciones, no reproduciéndolas en el teléfono.

La lista completa, con pasos y resultado esperado de cada caso, está en [docs/casos-de-prueba.md](docs/casos-de-prueba.md).

Límite conocido: como el rango se cuenta desde hoy, un recordatorio que lleva más de un año vencido ya no se puede editar sin cambiar su fecha (se puede borrar o marcar como renovado).

## Qué mejoraría después

- Refresh tokens con rotación (hoy la sesión dura 7 días y se revoca en bloque).
- Bloqueo temporal por cuenta tras varios intentos fallidos (hoy el límite es por IP) y rechazo de contraseñas comunes.
- Notificaciones push desde el servidor (APNs/FCM) para sincronizar varios dispositivos.
- Modo sin conexión con cola de cambios pendientes.
- Tests de extremo a extremo en el repositorio y en el CI: los recorridos de Playwright para la web y Maestro para el teléfono.
- Adjuntar foto del documento y recordar el costo del trámite.

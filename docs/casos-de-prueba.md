# Casos de prueba — Vencimientos

Documento de pruebas de la app (API + app móvil). Tipo **Auto** = lo cubre un test automático (se corre en cada push con GitHub Actions); **Manual** = probado a mano en un iPhone (Expo Go) o en la demo web. Las pruebas manuales de la web local se hicieron recorriendo las pantallas en Chrome con un script de Playwright. Última revisión: 13 de diciembre de 2026.

Estados: **Pasó** (se comporta como se espera), **Corregido** (se encontró un error, se arregló y se volvió a probar), **Pendiente** (todavía no se probó).

## 1. Cuenta y sesión (API)

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-01 | Registro correcto | Registrarse con nombre, email y contraseña válidos y confirmar el código | Se crea la cuenta sin sesión y llega un código; con el código devuelve un token, sin exponer la contraseña, su hash ni el código | Auto | Pasó |
| CP-02 | Email repetido | Registrarse con un email ya confirmado | 409 | Auto | Pasó |
| CP-03 | Contraseña corta | Registrarse con menos de 10 caracteres | 400 con mensaje claro | Auto | Pasó |
| CP-03b | Contraseña débil | Registrarse o cambiarla sin mayúscula, minúscula, número o símbolo | 400 y el mensaje dice qué falta; con todo, se acepta | Auto | Pasó |
| CP-03c | Nombre inválido | Registrarse sin nombre, con una sola letra, con números o símbolos, o con más de 60 caracteres | 400; con espacios de más se guarda compactado | Auto | Pasó |
| CP-03d | Formulario de registro (web) | Escribir un nombre de una letra, un email incompleto y dos contraseñas distintas; después corregirlos | Cada campo muestra qué falta y «Crear cuenta» queda desactivado hasta que todo está bien; al registrarse, la pantalla principal saluda por el nombre | Manual | Pasó |
| CP-04 | Email inválido | Registrarse con `abc` como email | 400 | Auto | Pasó |
| CP-05 | Campos no esperados | Enviar un campo extra en el registro | 400 (el esquema es estricto) | Auto | Pasó |
| CP-06 | JSON roto | Enviar un cuerpo que no es JSON válido | 400, sin error interno | Auto | Pasó |
| CP-07 | Login con datos incorrectos | Contraseña mala / usuario inexistente | Mismo error en ambos casos (no revela si el email existe) | Auto | Pasó |
| CP-08 | Intentos de login excesivos | Más de 20 intentos seguidos | 429 | Auto | Pasó |
| CP-09 | Cerrar sesión | Cerrar sesión y reusar el token | El token viejo deja de servir; entrar de nuevo funciona | Auto | Pasó |
| CP-10 | Cambiar contraseña | Cambiarla con la actual correcta / incorrecta | Correcta: el token viejo se invalida y llega uno nuevo. Incorrecta: 403 y no cambia nada | Auto | Pasó |
| CP-11 | Eliminar cuenta | Eliminarla con contraseña correcta / incorrecta | Correcta: se borran cuenta y recordatorios. Incorrecta: 403 y no se borra nada. No toca datos de otros | Auto | Pasó |

## 1b. Confirmación del email y recuperación de contraseña

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-43 | Código al registrarse | Registrarse | No devuelve token; llega un email con un código de 6 números y el nombre de la persona (escapado en el HTML) | Auto | Pasó |
| CP-44 | Ingresar sin confirmar | Registrarse y, sin poner el código, intentar ingresar | Con la contraseña correcta: 403 `EMAIL_NOT_VERIFIED` y la app abre la pantalla del código. Con una incorrecta: 401, sin revelar que la cuenta existe | Auto + Manual | Pasó |
| CP-45 | Código incorrecto | Escribir un código equivocado; repetirlo 5 veces | 400 «El código es incorrecto o venció»; después de 5 fallos, ni el correcto sirve | Auto + Manual | Pasó |
| CP-46 | Código vencido | Usar el código 15 minutos después | 400 | Auto | Pasó |
| CP-47 | Código de un solo uso | Usar dos veces el mismo código (confirmación y recuperación) | La segunda vez, 400 | Auto | Pasó |
| CP-48 | Reenviar código | Pedir otro código enseguida | Responde igual pero no manda otro email antes de un minuto; el anterior sigue sirviendo. La app muestra la cuenta regresiva | Auto | Pasó |
| CP-49 | Falla el envío del email | Simular que Gmail no responde | 502 con mensaje claro; se puede pedir otro código sin esperar | Auto | Pasó |
| CP-50 | Recuperar la contraseña | «¿Olvidaste tu contraseña?», código y contraseña nueva | Entra con la nueva; la vieja da 401 y las otras sesiones se cierran | Auto + Manual | Pasó |
| CP-51 | Recuperar con un email que no existe | Pedir el código para un email sin cuenta | Misma respuesta y misma pantalla; no se manda nada | Auto + Manual | Pasó |
| CP-52 | Código cambiado de propósito | Usar el código de confirmación para cambiar la contraseña | 400 (cada código sirve solo para lo suyo) | Auto | Pasó |
| CP-53 | Cuentas anteriores a la verificación | Ingresar con una cuenta creada antes de este cambio | Entra normalmente (cuenta como confirmada) | Auto | Pasó |
| CP-54 | Email real en la demo | Registrarse en la demo con un Gmail real | Llega el email con el código | Manual | Pasó |
| CP-55 | Salir a buscar el código | Registrarse, ir a otra pestaña o app a buscar el email y volver (el navegador recarga la página) | Antes: volvía al inicio sin forma visible de escribir el código. Ahora vuelve sola a la pantalla del código y el inicio muestra «¿Ya tenés el código?» hasta confirmar (o 30 minutos) | Auto + Manual | Corregido |

## 2. Seguridad de acceso (API)

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-12 | Sin token | Pedir recordatorios sin autenticarse | 401 | Auto | Pasó |
| CP-13 | Token basura | Enviar un token inventado | 401 | Auto | Pasó |
| CP-14 | Token firmado con otro secreto | Enviar un token válido pero de otro firmante | 401 | Auto | Pasó |
| CP-15 | Token vencido | Enviar un token expirado | 401 | Auto | Pasó |
| CP-16 | Token sin firma (`alg: none`) | Enviar un token sin firma | 401 | Auto | Pasó |
| CP-17 | Datos de otro usuario | Ver, editar o borrar el recordatorio de otra persona | 404, sin revelar si existe | Auto | Pasó |
| CP-18 | `userId` en el cuerpo | Enviar un `userId` ajeno al crear | Se rechaza por campo no permitido | Auto | Pasó |

## 3. Recordatorios y fechas (API)

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-19 | Ciclo completo | Crear, listar, editar y borrar | Cada paso funciona; la lista viene ordenada por fecha | Auto | Pasó |
| CP-20 | Título vacío o de más de 120 caracteres | Guardar con esos títulos | 400 | Auto | Pasó |
| CP-21 | Fecha inexistente | Guardar `2026-02-31` | 400 | Auto | Pasó |
| CP-22 | Fecha extrema | Guardar año 1900 o 9999 | 400 | Auto | Pasó |
| CP-23 | Fecha de hace años | Guardar un vencimiento de 2023 | Se aceptaba cualquier fecha. **Error encontrado** → ahora solo se permite desde 1 año atrás hasta 50 años adelante | Auto | Corregido |
| CP-24 | Límite de un año atrás | Guardar justo la fecha límite | Se acepta | Auto | Pasó |
| CP-25 | Avisos repetidos | Enviar `[7, 7, 1]` | Se guardan sin duplicados | Auto | Pasó |
| CP-26 | Id inexistente | Pedir un id que no existe | 404 | Auto | Pasó |
| CP-27 | Inyección de operadores de MongoDB | Enviar un id de usuario con operadores | No se deja engañar | Auto | Pasó |

## 4. App móvil: pantallas y estados

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-28 | Estados por color | Cargar recordatorios a distintos días de hoy | Vencido (< 0), Urgente (0–14), Próximo (15–60), Al día (> 60), con el color y el texto de cada uno | Auto + Manual | Pasó |
| CP-29 | Filtros de la pantalla principal | Tocar Todos, Urgentes, Próximos, Más adelante | Cada filtro muestra solo los suyos, sin solaparse | Auto + Manual | Pasó |
| CP-30 | Resumen de la tarjeta principal | Mirar los contadores | Cuenta Vencidos, Urgentes y "Al día". **Observación:** "Al día" también suma los "Próximos" | Manual | Observación (sin corregir) |
| CP-31 | Fecha por defecto del formulario | Abrir "Nuevo" | Arrancaba un mes adelante. **Error encontrado** → ahora arranca con la fecha de hoy | Manual | Corregido |
| CP-32 | Aviso que ya pasó | Elegir fecha 1 de diciembre con aviso "30 días antes" estando el 1 de noviembre | El formulario avisa en naranja que ese aviso no se va a enviar | Auto + Manual | Pasó |
| CP-33 | Renovar un vencimiento | Tocar "Renovar con nueva fecha" | Propone un año más (o desde hoy si ya venció) y permite ajustarlo | Auto | Pasó |

## 5. Notificaciones (iPhone con Expo Go)

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-34 | Llega con la app cerrada | Programar un aviso y cerrar la app del todo | La notificación llega a la hora; el detalle marca el aviso como "Enviado" | Manual | Pasó |
| CP-35 | Tocar la notificación | Tocarla con la app abierta o en segundo plano | Abre el detalle de ese recordatorio | Manual | Pasó |
| CP-36 | Tocar con la app cerrada, en Expo Go | Tocarla con la app cerrada | Abre el lanzador de Expo Go en vez del proyecto. Es una limitación de Expo Go, no un error de la app | Manual | Limitación conocida |
| CP-37 | Sin duplicados | Crear y editar varios recordatorios seguidos | No se programan avisos repetidos (una cola ordena las operaciones) | Manual | Corregido |
| CP-38 | Falla la carga de la lista | La lista no carga al abrir la app | No se borran los avisos ya programados | Manual | Corregido |
| CP-39 | Permiso denegado | Negar el permiso de notificaciones | Aparece el aviso naranja "Notificaciones desactivadas" con botón a Ajustes, y el detalle marca "Sin permiso" | Manual | Pendiente |
| CP-40 | Máximo de notificaciones | Tener más de 60 avisos pendientes | Se programan los 60 más próximos (iOS permite 64) | Auto | Pasó |

## 6. Demo web

| ID | Caso | Pasos | Resultado esperado | Tipo | Estado |
| --- | --- | --- | --- | --- | --- |
| CP-41 | Registro e inicio de sesión en la demo | Entrar a la demo y crear una cuenta | Funciona y muestra los recordatorios | Manual | Pasó |
| CP-56 | Registrarse en la demo después de semanas sin uso | Entrar a la demo y crear una cuenta | Antes: «Error interno del servidor» en todo, porque Atlas pausó el cluster gratuito por inactividad. Ahora: se reactivó y una llamada diaria (cron de Vercel) evita que se vuelva a pausar | Manual | Corregido |
| CP-57 | Publicar la web en Vercel | Hacer push a `main` | Antes: el build fallaba porque Vercel no instalaba las dependencias y usaba las de un caché que venció. Ahora `mobile/vercel.json` pide `npm ci` | Manual | Corregido |
| CP-42 | Web local contra la API de Vercel | Abrir `localhost:8081` apuntando a la API en Vercel | Bloqueado por CORS. Es lo esperado (la API solo acepta el origen de la demo); desde el teléfono no aplica | Manual | Pasó (comportamiento esperado) |

## Resumen

- 60 casos: 46 tienen test automático (38 solo automáticos y 8 junto con prueba manual) y 22 se probaron a mano (14 solo manuales y 8 junto con test automático).
- Resultado: 50 pasaron (uno de ellos es un comportamiento esperado), 7 se corrigieron, 1 es una observación sin corregir, 1 es una limitación de Expo Go y 1 está pendiente de probar.
- Errores encontrados y corregidos: fechas de hace años aceptadas (CP-23), fecha por defecto un mes adelante (CP-31), avisos duplicados (CP-37), avisos perdidos cuando fallaba la carga (CP-38), la pantalla del código que se perdía al recargar (CP-55), la demo caída por la pausa de Atlas (CP-56) y el build de la web que fallaba en Vercel (CP-57).

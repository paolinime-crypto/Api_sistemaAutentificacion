# API de autenticación

Base URL local: `http://localhost:3000/api`

## Configuración

Copia `.env.example` a `.env` y configura MongoDB, un `JWT_SECRET` aleatorio y las credenciales de correo. En desarrollo puedes usar SMTP con `EMAIL_USER` y `EMAIL_APP_PASSWORD`; también se admite Gmail API OAuth. Inicia la API con `npm run dev` y ejecuta las pruebas con `npm test`.

Para despliegues de producción, establece `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` de al menos 32 caracteres, `CLIENT_URL`, `FRONTEND_URL`, `EMAIL_USER` y un proveedor de correo. `CLIENT_URL` admite los orígenes permitidos separados por comas; `FRONTEND_URL` debe ser una sola URL pública del frontend, usada para crear enlaces de recuperación. En Render, usa la URL HTTPS del servicio frontend (no `localhost`). La API valida estas variables al iniciar y se mantiene detrás de HTTPS.

## SMTP

En Gmail, configura `EMAIL_USER` y `EMAIL_APP_PASSWORD`. Para otro proveedor, configura `SMTP_HOST`, `SMTP_PORT` y `SMTP_SECURE`. En desarrollo local también puedes usar Mailpit mediante Docker Compose.

## Gmail API OAuth

Gmail API envía por HTTPS y evita los puertos SMTP bloqueados en los servicios Free de Render. Configura `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET` y `GMAIL_OAUTH_REFRESH_TOKEN`, además de `EMAIL_USER`, que debe ser la misma cuenta Gmail autorizada durante OAuth. Solicita solo el alcance `https://www.googleapis.com/auth/gmail.send`.

Para un prototipo, una app OAuth externa en estado Testing puede autorizar la cuenta remitente como usuario de prueba. Google hace que esos refresh tokens expiren después de 7 días; entonces hay que volver a autorizar y actualizar `GMAIL_OAUTH_REFRESH_TOKEN` en Render. Para uso público, el alcance `gmail.send` requiere verificación OAuth de Google. Consulta la [guía de envío de Gmail API](https://developers.google.com/gmail/api/guides/sending), los [alcances de Gmail API](https://developers.google.com/gmail/api/auth/scopes) y la [expiración de refresh tokens](https://developers.google.com/identity/protocols/oauth2#expiration).

## Docker Compose

Desde la raíz del proyecto:

1. Copia `.env.example` a `.env`.
2. Genera un secreto: `openssl rand -hex 32`.
3. Asigna ese valor a `JWT_SECRET`.
4. Ejecuta `docker compose up --build -d`.
5. Abre `http://localhost:8080`.
6. Consulta `http://localhost:8080/api/health` y `http://localhost:8080/api/ready`.
7. Abre `http://localhost:8025` para ver correos de Mailpit.

## Render y MongoDB Atlas

El archivo `render.yaml` configura un servicio web de Render que construye el frontend y el backend desde el Dockerfile de la raíz, y los sirve bajo el mismo origen. Para desplegar:

1. Crea un cluster de MongoDB Atlas y un usuario de base de datos con acceso solo a la base `sistema_autenticacion`.
2. Configura el acceso de red de Atlas para permitir conexiones desde Render. Los servicios gratuitos de Render no tienen IP de salida fija; para producción, usa una opción de red con IP de salida estática o evalúa el riesgo de permitir todas las IP (`0.0.0.0/0`) y limita estrictamente el usuario de base de datos.
3. En Render, crea un Blueprint desde este repositorio y configura `MONGODB_URI`, `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET` y `GMAIL_OAUTH_REFRESH_TOKEN` usando el panel seguro. No los agregues al repositorio.
4. Copia la URI de conexión de Atlas como `MONGODB_URI`; la aplicación selecciona la base `sistema_autenticacion`. Usa una contraseña del usuario de base de datos con caracteres URL-encoded si hace falta.
5. `CLIENT_URL` y `FRONTEND_URL` usan la URL externa de Render del propio servicio.
6. Espera a que el despliegue pase el chequeo `/api/ready` y prueba el registro, la verificación y la recuperación de contraseña en la URL de Render.

El plan gratuito de Render puede suspender el servicio cuando está inactivo y tardar en responder al primer acceso. El despliegue no copia automáticamente datos desde la base local; migra solo los datos que decidas conservar, con un respaldo antes de importarlos.

## Endpoints

| Método | Ruta | Acceso | Función |
| --- | --- | --- | --- |
| GET | `/health` | Público | Estado de la API |
| POST | `/auth/register` | Público | Crear cuenta (`name`, `email`, `password`); envía código de verificación |
| POST | `/auth/verify-email` | Público | Confirmar correo (`email`, `code`) |
| POST | `/auth/resend-verification` | Público | Solicitar otro código (`email`) |
| POST | `/auth/login` | Público | Iniciar sesión (`email`, `password`); requiere correo verificado |
| POST | `/auth/logout` | JWT | Revocar la sesión actual |
| POST | `/auth/logout-all` | JWT | Revocar todas las sesiones |
| POST | `/password/forgot-password` | Público | Solicitar enlace de recuperación (`email`) |
| POST | `/password/reset-password` | Público | Cambiar contraseña con enlace (`token`, `newPassword`) |
| GET | `/users/profile` | JWT | Consultar perfil |
| PATCH | `/users/profile` | JWT | Actualizar `name` y/o `email`; cambiar el correo requiere verificarlo de nuevo |
| PATCH | `/users/avatar` | JWT | Establecer o borrar la URL de fotografía (`avatarUrl`; `null` para borrar) |
| PATCH | `/users/password` | JWT | Cambiar contraseña (`currentPassword`, `newPassword`) |

Para rutas protegidas, envía `Authorization: Bearer <token>`. Los códigos de verificación vencen en 15 minutos y se limitan a cinco intentos. El registro, inicio de sesión, verificación y recuperación también tienen límites por IP.

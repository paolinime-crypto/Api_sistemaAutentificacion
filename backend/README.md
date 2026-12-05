# API de autenticación

Base URL local: `http://localhost:3000/api`

## Configuración

Copia `.env.example` a `.env` y configura MongoDB, un `JWT_SECRET` aleatorio y las credenciales de correo de Gmail (contraseña de aplicación). Inicia la API con `npm run dev` y ejecuta las pruebas con `npm test`.

Para despliegues de producción, establece `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` de al menos 32 caracteres, `CLIENT_URL`, `FRONTEND_URL` y las credenciales SMTP. `CLIENT_URL` admite los orígenes permitidos separados por comas; `FRONTEND_URL` debe ser una sola URL pública del frontend, usada para crear enlaces de recuperación. En Render, usa la URL HTTPS del servicio frontend (no `localhost`). La API valida estas variables al iniciar y se mantiene detrás de HTTPS.

## SMTP

En Gmail, configura `EMAIL_USER` y `EMAIL_APP_PASSWORD`. Para otro proveedor, configura `SMTP_HOST`, `SMTP_PORT` y `SMTP_SECURE`. En desarrollo local también puedes usar Mailpit mediante Docker Compose.

## Docker Compose

Desde la raíz del proyecto:

1. Copia `.env.example` a `.env`.
2. Genera un secreto: `openssl rand -hex 32`.
3. Asigna ese valor a `JWT_SECRET`.
4. Ejecuta `docker compose up --build -d`.
5. Abre `http://localhost:8080`.
6. Consulta `http://localhost:8080/api/health` y `http://localhost:8080/api/ready`.
7. Abre `http://localhost:8025` para ver correos de Mailpit.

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

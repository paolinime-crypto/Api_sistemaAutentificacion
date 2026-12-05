# API de autenticación

Base URL local: `http://localhost:3000/api`

## Configuración

Copia `.env.example` a `.env` y configura MongoDB y un `JWT_SECRET` aleatorio. Inicia la API con `npm run dev` y ejecuta las pruebas con `npm test`.

En producción, configura `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` de al menos 32 caracteres y `CLIENT_URL`. `CLIENT_URL` admite los orígenes permitidos separados por comas. No se envían correos ni se verifica la propiedad del email. La recuperación de contraseña por correo está desactivada; la contraseña solo se puede cambiar desde una sesión autenticada.

## Docker Compose

Desde la raíz del proyecto:

1. Copia `.env.example` a `.env`.
2. Genera un secreto: `openssl rand -hex 32`.
3. Asigna ese valor a `JWT_SECRET`.
4. Ejecuta `docker compose up --build -d`.
5. Abre `http://localhost:8080`.
6. Consulta `http://localhost:8080/api/health` y `http://localhost:8080/api/ready`.

## Render y MongoDB Atlas

El archivo `render.yaml` configura un servicio web de Render que construye el frontend y el backend desde el Dockerfile de la raíz, y los sirve bajo el mismo origen. Para desplegar:

1. Crea un cluster de MongoDB Atlas y un usuario de base de datos con acceso solo a la base `sistema_autenticacion`.
2. Configura el acceso de red de Atlas para permitir conexiones desde Render. Los servicios gratuitos de Render no tienen IP de salida fija; para producción, usa una opción de red con IP de salida estática o evalúa el riesgo de permitir todas las IP (`0.0.0.0/0`) y limita estrictamente el usuario de base de datos.
3. En Render, crea un Blueprint desde este repositorio y configura `MONGODB_URI` usando el panel seguro. No agregues credenciales al repositorio.
4. Copia la URI de conexión de Atlas como `MONGODB_URI`; la aplicación selecciona la base `sistema_autenticacion`. Usa una contraseña del usuario de base de datos con caracteres URL-encoded si hace falta.
5. `CLIENT_URL` usa la URL externa de Render del propio servicio.
6. Espera a que el despliegue pase el chequeo `/api/ready` y prueba el registro y el inicio de sesión en la URL de Render.

El plan gratuito de Render puede suspender el servicio cuando está inactivo y tardar en responder al primer acceso. El despliegue no copia automáticamente datos desde la base local; migra solo los datos que decidas conservar, con un respaldo antes de importarlos.

## Endpoints

| Método | Ruta | Acceso | Función |
| --- | --- | --- | --- |
| GET | `/health` | Público | Estado de la API |
| POST | `/auth/register` | Público | Crear cuenta (`name`, `email`, `password`) |
| POST | `/auth/login` | Público | Iniciar sesión (`email`, `password`) |
| POST | `/auth/logout` | JWT | Revocar la sesión actual |
| POST | `/auth/logout-all` | JWT | Revocar todas las sesiones |
| GET | `/users/profile` | JWT | Consultar perfil |
| PATCH | `/users/profile` | JWT | Actualizar `name` y/o `email` |
| PATCH | `/users/avatar` | JWT | Establecer o borrar la URL de fotografía (`avatarUrl`; `null` para borrar) |
| PATCH | `/users/password` | JWT | Cambiar contraseña (`currentPassword`, `newPassword`) |

Para rutas protegidas, envía `Authorization: Bearer <token>`. El registro y el inicio de sesión tienen límites por IP.

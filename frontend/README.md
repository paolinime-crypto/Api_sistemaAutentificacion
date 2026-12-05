# Cliente de autenticación

Interfaz React para registro, inicio de sesión y administración del perfil.

El acceso usa email y contraseña sin verificación por correo. La recuperación por email no está disponible; la contraseña puede cambiarse desde el perfil mientras la sesión esté activa.

## Desarrollo

1. Configura el backend y MongoDB siguiendo [su guía](../backend/README.md).
2. Copia `.env.example` a `.env` y ajusta `VITE_API_URL` si la API no está en `http://localhost:3000/api`.
3. Ejecuta `npm run dev`.

El backend debe permitir el origen del cliente mediante `CLIENT_URL` (por defecto `http://localhost:5173`). Para comprobar cambios ejecuta `npm run lint` y `npm run build`.

La aplicación usa una cookie `HttpOnly` para sesiones. En producción se marca como `Secure` y `SameSite=Strict`; no guardes el JWT en almacenamiento del navegador.

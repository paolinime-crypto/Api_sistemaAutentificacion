# Cliente de autenticación

Interfaz React para registro, inicio de sesión y administración del perfil.

El acceso usa email y contraseña sin verificación por correo. La recuperación por email no está disponible; la contraseña puede cambiarse desde el perfil mientras la sesión esté activa.

## Desarrollo

1. Configura el backend y MongoDB siguiendo [su guía](../backend/README.md).
2. Copia `.env.example` a `.env` y ajusta `VITE_API_URL` si la API no está en `http://localhost:3000/api`.
3. Ejecuta `npm run dev`.

El backend debe permitir el origen del cliente mediante `CLIENT_URL` (por defecto `http://localhost:5173`). Para comprobar cambios ejecuta `npm run lint` y `npm run build`.

La interfaz guarda el JWT en `sessionStorage` y lo envía como token Bearer para poder comunicarse con la API de Render desde GitHub Pages. El token se borra al cerrar sesión y al cerrar la pestaña; al estar disponible para JavaScript, esta opción ofrece menos protección frente a XSS que una cookie `HttpOnly`.

## GitHub Pages

El workflow de despliegue publica el frontend en `https://paolinime-crypto.github.io/Api_sistemaAutentificacion/` al hacer push a `main`. En GitHub, habilita **Settings → Pages → Build and deployment → GitHub Actions**. La URL pública de la API se configura en el workflow y `render.yaml` permite el origen de Pages junto con el frontend que aún sirve Render.

La API debe estar activa en Render y permitir el origen `https://paolinime-crypto.github.io` mediante `CLIENT_URL`.

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export async function apiRequest(
  path,
  { method = 'GET', token, body } = {},
) {
  let response

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token && token !== 'cookie-session'
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con la API. Comprueba que esté activa.')
    }
    throw error
  }

  const data = await response.json().catch(() => null)
  if (!data || typeof data !== 'object') {
    throw new Error('La API devolvió una respuesta no válida.')
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'La solicitud no pudo completarse.')
  }

  return data
}

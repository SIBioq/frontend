/**
 * Cierre de sesión del lado del SERVIDOR.
 *
 * Hasta ahora "salir" era `clearSession()`: borrar dos cookies del navegador.
 * El refresh token seguía siendo válido sus 8 horas completas, así que quien lo
 * hubiera capturado —una PC compartida del mostrador, el historial del
 * navegador— podía seguir emitiendo access tokens después de que la persona
 * apretó salir.
 *
 * El caso que más importa es el cierre por inactividad, porque ahí el token
 * está VIVO: la persona se fue del mostrador y la sesión se cerró sola. Sin
 * esta llamada, cerrarla no invalidaba nada.
 */

import { AUTH_ENDPOINTS } from "@/config/api"
import { SESSION_TRANSPORT_HEADERS, getCsrfToken, haySesion } from "@/lib/auth-storage"

/**
 * Le pide al backend que invalide el refresh token y borre las cookies.
 *
 * NO se espera el resultado y NO falla nunca: cerrar sesión en la pantalla no
 * puede quedar colgado de que la red conteste. Si el pedido no llega, lo que se
 * pierde es la invalidación del lado del servidor, no el cierre local.
 *
 * El refresh viaja solo, en su cookie HttpOnly; la página no lo ve. Lo que se
 * lee de forma síncrona, apenas se entra, es el CSRF que el backend exige:
 * quien llama a esto enseguida hace `clearSession()`, así que leerlo después de
 * un `await` sería leerlo cuando ya no está.
 */
export function cerrarSesionEnElServidor(): Promise<void> {
  const csrf = getCsrfToken()
  if (!haySesion() || !csrf) return Promise.resolve()

  return fetch(AUTH_ENDPOINTS.LOGOUT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": csrf,
      ...SESSION_TRANSPORT_HEADERS,
    },
    body: JSON.stringify({}),
    mode: "cors",
    credentials: "include",
    // La pestaña puede cerrarse justo después de apretar salir. `keepalive`
    // deja que el pedido sobreviva a la navegación.
    keepalive: true,
  })
    .then(() => undefined)
    .catch(() => undefined)
}

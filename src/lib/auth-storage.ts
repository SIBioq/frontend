/**
 * La sesión del navegador, sin tokens al alcance de JavaScript.
 *
 * DÓNDE ESTÁN LOS JWT
 * ===================
 * En cookies HttpOnly que pone el backend en su propio host (ver
 * `backend/authentication/cookies.py`). El navegador las manda solo en cada
 * pedido con `credentials: "include"`, y ningún script de la página puede
 * leerlas: un XSS ya no se lleva una sesión de ocho horas. Para recibirlas, los
 * pedidos que abren o renuevan la sesión mandan `X-Session-Transport: cookie`.
 *
 * App (gestion.labsalud.com.ar) y API (api.labsalud.com.ar) son orígenes
 * distintos del mismo sitio, así que las cookies `SameSite=Lax` viajan.
 *
 * QUÉ QUEDA ACÁ
 * =============
 * En sessionStorage, por pestaña:
 *   - una marca de que hay sesión abierta, para no tener que preguntarle al
 *     servidor al recargar la página;
 *   - el token CSRF, que el backend exige en toda escritura autenticada por
 *     cookie (`X-CSRFToken`). No sirve para autenticar: sólo prueba que el
 *     pedido lo armó esta app y no otro sitio;
 *   - el perfil del usuario, para dibujar la pantalla.
 */

const SESION_KEY = "sesion_por_cookie"
const CSRF_KEY = "csrf_token"
const USER_STORAGE_KEY = "user"

// Las cookies que esta app escribía desde JavaScript, con el JWT legible.
const COOKIES_VIEJAS = ["access_token", "refresh_token"]

export const SESSION_TRANSPORT_HEADERS: Record<string, string> = {
  "X-Session-Transport": "cookie",
}

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"])

const leer = (clave: string): string | null => {
  try {
    return sessionStorage.getItem(clave)
  } catch {
    return null
  }
}

const escribir = (clave: string, valor: string): void => {
  try {
    sessionStorage.setItem(clave, valor)
  } catch {
    // ignore
  }
}

const borrar = (clave: string): void => {
  try {
    sessionStorage.removeItem(clave)
  } catch {
    // ignore
  }
}

/**
 * Borra los JWT que la versión anterior dejaba en cookies legibles.
 *
 * Corre una vez, al cargar el módulo. Quien tenía la sesión abierta con la
 * versión anterior vuelve a iniciar sesión una vez: esos tokens no sirven para
 * el modo cookie y seguir guardándolos sería dejarlos a mano de un XSS.
 */
const borrarCookiesViejas = (): void => {
  if (typeof document === "undefined") return
  for (const nombre of COOKIES_VIEJAS) {
    document.cookie = `${nombre}=; Path=/; Max-Age=0; SameSite=Strict`
    borrar(nombre)
  }
}

borrarCookiesViejas()

// ============================================================================
// Sesión
// ============================================================================

/** Anota que el backend abrió la sesión y guarda el CSRF que entregó. */
export const guardarSesion = (csrfToken: string): void => {
  escribir(SESION_KEY, "1")
  escribir(CSRF_KEY, csrfToken)
}

/** Si esta pestaña tiene una sesión abierta. La valida el servidor en cada pedido. */
export const haySesion = (): boolean => leer(SESION_KEY) === "1"

export const getCsrfToken = (): string | null => leer(CSRF_KEY)

export const setCsrfToken = (csrfToken: string): void => {
  escribir(CSRF_KEY, csrfToken)
}

/**
 * Las cabeceras que lleva todo pedido a la API con la sesión puesta: el CSRF,
 * sólo en las escrituras, que son las únicas donde Django lo mira.
 */
export const cabecerasDeSesion = (method = "GET"): Record<string, string> => {
  const csrf = getCsrfToken()
  if (!csrf || METODOS_SEGUROS.has(method.toUpperCase())) return {}
  return { "X-CSRFToken": csrf }
}

// ============================================================================
// Usuario (no sensible: solo perfil para hidratación inicial de UI)
// ============================================================================

export const getStoredUser = <T = unknown>(): T | null => {
  try {
    const data = sessionStorage.getItem(USER_STORAGE_KEY)
    return data ? (JSON.parse(data) as T) : null
  } catch {
    return null
  }
}

export const setStoredUser = (user: unknown): void => {
  escribir(USER_STORAGE_KEY, JSON.stringify(user))
}

export const clearStoredUser = (): void => {
  borrar(USER_STORAGE_KEY)
}

// ============================================================================
// Limpieza completa de sesión (logout)
// ============================================================================

/**
 * Olvida la sesión en esta pestaña. Las cookies HttpOnly no se pueden borrar
 * desde acá: las borra el backend en `/auth/logout/` (ver `cierre-de-sesion.ts`).
 */
export const clearSession = (): void => {
  borrar(SESION_KEY)
  borrar(CSRF_KEY)
  clearStoredUser()
  borrarCookiesViejas()
}

/**
 * Puente con la extensión de Chrome que autoriza en Kitsun.
 *
 * La página y la extensión se hablan con `window.postMessage` dentro de la
 * misma pestaña: el content script de la extensión corre en esta página y
 * escucha acá. Nada sale de la pestaña por este canal.
 *
 * El contrato está repetido en `kitsun-extension/src/contrato.js`: si cambia uno,
 * cambia el otro.
 *
 *   página → extensión   { canal, de: "pagina", tipo: "autorizar", pedido, pase? }
 *   extensión → página   { canal, de: "extension", tipo: "lista", version }
 *                        { canal, de: "extension", tipo: "recibido" | "cancelado", protocolo }
 *                        { canal, de: "extension", tipo: "error", protocolo, mensaje }
 *                        { canal, de: "extension", tipo: "resultado", protocolo, resultado }
 *
 * `protocolo` es la clave que une el pedido con su resultado: el número del
 * protocolo, o `ingreso-…` cuando se autoriza desde el ingreso, antes de crearlo.
 *
 * La extensión no tiene credenciales de SIBIOQ: el resultado vuelve a la
 * página, y es la página la que lo manda al backend con su sesión.
 *
 * `pase` ({ valor, canje }) sirve para que la extensión inicie sesión sola en
 * Kitsun con la cuenta del laboratorio (Configuración › Autorizaciones). La
 * página NUNCA ve el usuario ni la clave: este mensaje lo puede leer cualquier
 * script de la pestaña. La página pide un pase de un solo uso
 * (`POST …/kitsun/pase/`) y la extensión lo canjea desde su service worker en
 * `canje`, con la cookie de sesión HttpOnly y su propio origen. El pase solo no
 * le sirve a nadie más. Va sólo si la extensión lo sabe usar (`VERSION_CON_PASE`).
 */

export const CANAL_KITSUN = "sibioq-kitsun"

/** Desde esta versión la extensión acepta pedidos de un ingreso sin crear. */
export const VERSION_PARA_EL_INGRESO = "0.2.0"

/**
 * Desde esta versión la extensión canjea el pase y entra sola a Kitsun. Las
 * 0.5 y 0.6 recibían el usuario y la clave por la página: ya no se mandan, y
 * con esas versiones se inicia sesión a mano.
 */
export const VERSION_CON_PASE = "0.7.0"

export type ClaveKitsun = number | `ingreso-${string}`

export interface PaseKitsun {
  /** El pase de un solo uso; vence en un par de minutos. */
  valor: string
  /** La URL donde la extensión lo canjea. */
  canje: string
}

/**
 * Lo que devuelven `GET /protocols/protocols/<id>/kitsun/` y, desde el
 * ingreso, `POST /protocols/protocols/kitsun-pedido/` (con `protocolo: null`,
 * que la página reemplaza por la clave del ingreso).
 */
export interface PedidoKitsun {
  protocolo: ClaveKitsun
  integracion: number
  obra_social: string
  nro_afiliado: string
  matricula: string
  practicas: {
    analysis_id: number
    codigo: string
    nombre: string
    codigo_kitsun: string
    lo_agrega_kitsun: boolean
  }[]
  no_se_mandan: { analysis_id: number; codigo: string; nombre: string }[]
}

/** Lo que la extensión leyó de Kitsun; es el cuerpo de `POST .../autorizacion-kitsun/`. */
export interface ResultadoKitsun {
  nro_autorizacion: string
  nro_control?: string
  estado?: string
  mensaje?: string
  coseguro?: string | null
  practicas: {
    codigo: string
    autorizada: boolean
    cantidad_solicitada?: number | null
    cantidad_aprobada?: number | null
    respuesta?: string
  }[]
  incluidas?: { codigo: string; en: string }[]
}

export type MensajeDeLaExtension =
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "lista"; version: string }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "recibido"; protocolo: ClaveKitsun }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "cancelado"; protocolo: ClaveKitsun }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "error"; protocolo: ClaveKitsun; mensaje: string }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "resultado"; protocolo: ClaveKitsun; resultado: ResultadoKitsun }

/** `true` si la versión `a` es igual o posterior a `b` («0.10.0» > «0.9.0»). */
export function versionAlMenos(a: string, b: string): boolean {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0
    const y = pb[i] || 0
    if (x !== y) return x > y
  }
  return true
}

/**
 * Qué análisis quedan autorizados según lo que respondió Kitsun.
 *
 * La misma regla que aplica el backend (`laboratory/protocols/kitsun.py`,
 * `registrar_autorizacion`): lo respondido como autorizado, sí; lo respondido
 * como rechazado, no; una práctica incluida en otra sigue a la otra; y lo que
 * no se mandó no aparece (queda como estaba).
 */
export function autorizadosSegunKitsun(pedido: PedidoKitsun, resultado: ResultadoKitsun): Map<number, boolean> {
  const autorizadas = new Set(resultado.practicas.filter((p) => p.autorizada).map((p) => String(p.codigo).trim()))
  const respondidas = new Set(resultado.practicas.map((p) => String(p.codigo).trim()))
  const incluidas = new Map((resultado.incluidas ?? []).map((i) => [String(i.codigo).trim(), String(i.en).trim()]))

  const decision = new Map<number, boolean>()
  for (const practica of pedido.practicas) {
    const codigo = practica.codigo_kitsun
    const en = incluidas.get(codigo)
    if (en !== undefined) decision.set(practica.analysis_id, autorizadas.has(en))
    else if (respondidas.has(codigo)) decision.set(practica.analysis_id, autorizadas.has(codigo))
  }
  return decision
}

/**
 * Si es un teléfono o una tableta. Ahí no hay extensiones de Chrome, así que
 * Kitsun no se puede completar desde SIBIOQ.
 */
export function esTelefono(): boolean {
  const datos = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData
  if (datos?.mobile) return true
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return true
  // El iPad se presenta como Mac; lo delata la pantalla táctil.
  return /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1
}

/** La versión de la extensión instalada, o null si no está. */
export function versionDeLaExtension(): string | null {
  return document.documentElement.dataset.sibioqKitsun || null
}

export function pedirAutorizacion(pedido: PedidoKitsun, pase: PaseKitsun | null = null) {
  window.postMessage(
    { canal: CANAL_KITSUN, de: "pagina", tipo: "autorizar", pedido, ...(pase ? { pase } : {}) },
    window.location.origin,
  )
}

/**
 * Escucha lo que manda la extensión. Sólo acepta mensajes de esta misma
 * ventana y este mismo origen: cualquier otra cosa se ignora.
 */
export function escucharLaExtension(alRecibir: (mensaje: MensajeDeLaExtension) => void): () => void {
  const manejador = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) return
    const datos = event.data as Partial<MensajeDeLaExtension> | null
    if (!datos || datos.canal !== CANAL_KITSUN || datos.de !== "extension") return
    alRecibir(datos as MensajeDeLaExtension)
  }
  window.addEventListener("message", manejador)
  return () => window.removeEventListener("message", manejador)
}

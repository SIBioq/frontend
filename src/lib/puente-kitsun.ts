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
 *   página → extensión   { canal, de: "pagina", tipo: "autorizar", pedido }
 *   extensión → página   { canal, de: "extension", tipo: "lista", version }
 *                        { canal, de: "extension", tipo: "recibido" | "cancelado", protocolo }
 *                        { canal, de: "extension", tipo: "error", protocolo, mensaje }
 *                        { canal, de: "extension", tipo: "resultado", protocolo, resultado }
 *
 * La extensión no tiene credenciales de SIBIOQ: el resultado vuelve a la
 * página, y es la página la que lo manda al backend con su sesión.
 */

export const CANAL_KITSUN = "sibioq-kitsun"

/** Lo que devuelve `GET /protocols/protocols/<id>/kitsun/`. */
export interface PedidoKitsun {
  protocolo: number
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
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "recibido"; protocolo: number }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "cancelado"; protocolo: number }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "error"; protocolo: number; mensaje: string }
  | { canal: typeof CANAL_KITSUN; de: "extension"; tipo: "resultado"; protocolo: number; resultado: ResultadoKitsun }

/** La versión de la extensión instalada, o null si no está. */
export function versionDeLaExtension(): string | null {
  return document.documentElement.dataset.sibioqKitsun || null
}

export function pedirAutorizacion(pedido: PedidoKitsun) {
  window.postMessage({ canal: CANAL_KITSUN, de: "pagina", tipo: "autorizar", pedido }, window.location.origin)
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

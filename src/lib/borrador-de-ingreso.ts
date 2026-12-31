/**
 * Persistencia del borrador de ingreso en `localStorage`.
 *
 * Por qué casi todo son ids: lo que queda en el disco del cliente es PHI
 * por asociación (paciente + análisis pedidos), así que se guarda el mínimo
 * posible. Al restaurar el borrador, la pantalla vuelve a pedir esas
 * entidades al backend con los ids guardados acá.
 *
 * La excepción es `pacienteNuevo`: el paciente que se está dando de alta
 * porque el DNI no existía todavía no tiene id, y lo que se tipeó en su
 * formulario sólo puede recuperarse guardándolo tal cual. Se decidió así a
 * pedido del laboratorio (2026-09-25): perder ese formulario a medias era
 * peor. Vive en la misma clave, por usuario, y se borra con el borrador.
 *
 * Nadie más que este archivo toca `localStorage` para el borrador de
 * ingreso: es la única Fabricación Pura que conoce la clave y el esquema.
 */

import type { PreauthStatus, UnplannedTransactionInput } from "@/types"
import { TRAJO_ORDEN_OPTIONS, type TrajoOrdenStatus } from "@/lib/protocol-order"

export const VERSION_DEL_BORRADOR = 1
export const EVENTO_BORRADOR_DE_INGRESO = "sibioq:borrador-de-ingreso"

const PREFIJO_DE_CLAVE = "sibioq:borrador-ingreso:v1"

const PREAUTH_STATUS_VALIDOS: PreauthStatus[] = ["not_required", "no_trajo", "incompleta", "completa"]

/** Lo que se venía tipeando en el alta de un paciente que no se encontró. */
export type PacienteNuevoDelBorrador = {
  dni: string
  sexo: "M" | "F" | ""
  anonimo: boolean
  datos: Record<string, string>
}

/** Ids y montos, salvo `pacienteNuevo` (ver el encabezado). */
export type InstantaneaDeIngreso = {
  pacienteId: number | null
  medicoId: number | null
  obraSocialId: number | null
  metodoDeEnvioId: number | null
  /** `duplicadoConfirmado`: ya se aceptó el cartel, no se vuelve a preguntar. */
  analisis: Array<{ id: number; autorizado: boolean; duplicadoConfirmado: boolean }>
  pagoEfectivo: string
  pagoTransferencia: string
  numeroDeAfiliado: string
  entidadFacturacionId: string
  cuentaDeCobroId: string
  trajoOrden: TrajoOrdenStatus | ""
  preauthStatus: PreauthStatus | ""
  materialDescartable: string
  derivacion: string
  coseguro: string
  transaccionesNoPlanificadas: UnplannedTransactionInput[]
  pacienteNuevo: PacienteNuevoDelBorrador | null
}

export type BorradorDeIngreso = InstantaneaDeIngreso & {
  version: number
  /** ISO. Se usa para decirle al usuario cuándo lo dejó. */
  guardadoEn: string
}

export function claveDelBorrador(usuarioId: number): string {
  return `${PREFIJO_DE_CLAVE}:${usuarioId}`
}

function avisar(): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(EVENTO_BORRADOR_DE_INGRESO))
}

function comoStringSano(valor: unknown): string {
  return typeof valor === "string" ? valor : ""
}

function comoIdSano(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null
}

function comoAnalisisSano(valor: unknown): InstantaneaDeIngreso["analisis"] {
  if (!Array.isArray(valor)) return []

  return valor
    .filter((item): item is { id: unknown; autorizado?: unknown; duplicadoConfirmado?: unknown } => typeof item === "object" && item !== null)
    .filter((item) => typeof item.id === "number" && Number.isFinite(item.id))
    .map((item) => ({
      id: item.id as number,
      autorizado: Boolean(item.autorizado),
      duplicadoConfirmado: item.duplicadoConfirmado === true,
    }))
}

function comoTransaccionesSanas(valor: unknown): UnplannedTransactionInput[] {
  // Un borrador viejo podía traer devoluciones: en el ingreso ya no se cargan.
  if (!Array.isArray(valor)) return []
  return (valor as UnplannedTransactionInput[]).filter((item) => item?.kind === "charge")
}

function comoPacienteNuevoSano(valor: unknown): PacienteNuevoDelBorrador | null {
  if (typeof valor !== "object" || valor === null) return null

  const objeto = valor as Record<string, unknown>
  const datosCrudos = typeof objeto.datos === "object" && objeto.datos !== null ? objeto.datos : {}
  const datos = Object.fromEntries(
    Object.entries(datosCrudos as Record<string, unknown>).filter(
      (entrada): entrada is [string, string] => typeof entrada[1] === "string",
    ),
  )
  const sexo = objeto.sexo === "M" || objeto.sexo === "F" ? objeto.sexo : ""

  return { dni: comoStringSano(objeto.dni), sexo, anonimo: Boolean(objeto.anonimo), datos }
}

function comoTrajoOrdenSano(valor: unknown): TrajoOrdenStatus | "" {
  const esValido = TRAJO_ORDEN_OPTIONS.some((opcion) => opcion.value === valor)
  return esValido ? (valor as TrajoOrdenStatus) : ""
}

function comoPreauthStatusSano(valor: unknown): PreauthStatus | "" {
  return PREAUTH_STATUS_VALIDOS.includes(valor as PreauthStatus) ? (valor as PreauthStatus) : ""
}

/** Sanea un valor leído de `localStorage`: cualquier campo con forma rara
 *  degrada a su valor vacío en vez de romper la restauración. */
function sanear(crudo: unknown): BorradorDeIngreso | null {
  if (typeof crudo !== "object" || crudo === null) return null

  const objeto = crudo as Record<string, unknown>

  if (objeto.version !== VERSION_DEL_BORRADOR) return null

  const instantanea: InstantaneaDeIngreso = {
    pacienteId: comoIdSano(objeto.pacienteId),
    medicoId: comoIdSano(objeto.medicoId),
    obraSocialId: comoIdSano(objeto.obraSocialId),
    metodoDeEnvioId: comoIdSano(objeto.metodoDeEnvioId),
    analisis: comoAnalisisSano(objeto.analisis),
    pagoEfectivo: comoStringSano(objeto.pagoEfectivo),
    pagoTransferencia: comoStringSano(objeto.pagoTransferencia),
    numeroDeAfiliado: comoStringSano(objeto.numeroDeAfiliado),
    entidadFacturacionId: comoStringSano(objeto.entidadFacturacionId),
    cuentaDeCobroId: comoStringSano(objeto.cuentaDeCobroId),
    trajoOrden: comoTrajoOrdenSano(objeto.trajoOrden),
    preauthStatus: comoPreauthStatusSano(objeto.preauthStatus),
    materialDescartable: comoStringSano(objeto.materialDescartable),
    derivacion: comoStringSano(objeto.derivacion),
    coseguro: comoStringSano(objeto.coseguro),
    transaccionesNoPlanificadas: comoTransaccionesSanas(objeto.transaccionesNoPlanificadas),
    // Los borradores guardados antes de este campo no lo traen: quedan en null.
    pacienteNuevo: comoPacienteNuevoSano(objeto.pacienteNuevo),
  }

  if (!tieneDatosSignificativos(instantanea)) return null

  return {
    ...instantanea,
    version: VERSION_DEL_BORRADOR,
    guardadoEn: comoStringSano(objeto.guardadoEn),
  }
}

export function leerBorrador(usuarioId: number | null): BorradorDeIngreso | null {
  if (usuarioId == null) return null

  try {
    const crudo = localStorage.getItem(claveDelBorrador(usuarioId))
    if (crudo == null) return null

    const saneado = sanear(JSON.parse(crudo))
    if (saneado == null) {
      localStorage.removeItem(claveDelBorrador(usuarioId))
      return null
    }

    return saneado
  } catch {
    // JSON corrupto o localStorage no disponible: no hay borrador que ofrecer.
    try {
      localStorage.removeItem(claveDelBorrador(usuarioId))
    } catch {
      /* nada más para hacer */
    }
    return null
  }
}

export function guardarBorrador(usuarioId: number | null, instantanea: InstantaneaDeIngreso): void {
  if (usuarioId == null) return

  if (!tieneDatosSignificativos(instantanea)) {
    borrarBorrador(usuarioId)
    return
  }

  try {
    const borrador: BorradorDeIngreso = {
      ...instantanea,
      version: VERSION_DEL_BORRADOR,
      guardadoEn: new Date().toISOString(),
    }
    localStorage.setItem(claveDelBorrador(usuarioId), JSON.stringify(borrador))
  } catch {
    /* cuota llena o localStorage no disponible: degradar en silencio */
  }

  avisar()
}

export function borrarBorrador(usuarioId: number | null): void {
  if (usuarioId == null) return

  try {
    localStorage.removeItem(claveDelBorrador(usuarioId))
  } catch {
    /* localStorage no disponible: nada que borrar */
  }

  avisar()
}

export function hayBorrador(usuarioId: number | null): boolean {
  return leerBorrador(usuarioId) != null
}

/**
 * ¿El formulario tiene aunque sea un cambio respecto del vacío?
 *
 * Alcanza con uno: elegir un médico, tipear un monto o haber buscado un DNI
 * que no existía ya es trabajo que no se quiere perder. Material descartable
 * y derivación arrancan con el monto de la configuración, así que la pantalla
 * los manda vacíos mientras no se toquen (ver `ingreso-page.tsx`).
 */
export function tieneDatosSignificativos(instantanea: InstantaneaDeIngreso | null): boolean {
  if (instantanea == null) return false

  const { analisis, transaccionesNoPlanificadas, pacienteNuevo, ...resto } = instantanea
  if (analisis.length > 0 || transaccionesNoPlanificadas.length > 0 || pacienteNuevo != null) return true

  return Object.values(resto).some((valor) =>
    typeof valor === "string" ? valor.trim() !== "" : valor != null,
  )
}

/** Suscripción pensada para `useSyncExternalStore`: se entera de los cambios
 *  propios (evento custom) y de los que hace otra pestaña (`storage`). */
export function suscribirseAlBorrador(avisarCambio: () => void): () => void {
  if (typeof window === "undefined") return () => {}

  window.addEventListener(EVENTO_BORRADOR_DE_INGRESO, avisarCambio)
  window.addEventListener("storage", avisarCambio)

  return () => {
    window.removeEventListener(EVENTO_BORRADOR_DE_INGRESO, avisarCambio)
    window.removeEventListener("storage", avisarCambio)
  }
}

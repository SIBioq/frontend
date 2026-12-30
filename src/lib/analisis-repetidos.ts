/**
 * EL MISMO ANÁLISIS, MÁS DE UNA VEZ
 * =================================
 * Un protocolo puede llevar dos hemocultivos: dos muestras, dos resultados, dos
 * cobros. El id y el código son iguales en los dos, así que en la pantalla
 * nada puede buscarse por `analysis.id`: quitar uno quitaría los dos. Cada fila
 * tiene su `clave`, que vive sólo en la pantalla.
 *
 * El número definitivo lo pone el servidor. Acá se calcula con la misma regla
 * (el orden de la lista) para mostrarlo antes de guardar.
 */

type Fila = {
  clave: string
  id: number
  /** Ya guardado en el protocolo: el número no se calcula, se respeta. */
  numero_repeticion?: number
  confirmar_duplicado?: boolean
}

let ultimaClave = 0

export const nuevaClaveDeFila = (): string => {
  ultimaClave += 1
  return `fila-${ultimaClave}`
}

export const nombreConRepeticion = (nombre: string, numero: number): string =>
  numero > 1 ? `${nombre} (${numero})` : nombre

/** Qué número de repetición le toca a cada fila, por su `clave`. */
export function numerosPorFila(filas: Fila[]): Map<string, number> {
  const numeros = new Map<string, number>()
  const topes = new Map<number, number>()

  // Primero los guardados: su número no se mueve y los nuevos van después.
  for (const fila of filas) {
    if (!fila.numero_repeticion) continue
    numeros.set(fila.clave, fila.numero_repeticion)
    topes.set(fila.id, Math.max(topes.get(fila.id) ?? 0, fila.numero_repeticion))
  }
  for (const fila of filas) {
    if (fila.numero_repeticion) continue
    const numero = (topes.get(fila.id) ?? 0) + 1
    numeros.set(fila.clave, numero)
    topes.set(fila.id, numero)
  }
  return numeros
}

/** El número que tendría otro `analysisId` si se agregara ahora. */
export function siguienteNumero(filas: Fila[], analysisId: number): number {
  const numeros = numerosPorFila(filas)
  return filas
    .filter((fila) => fila.id === analysisId)
    .reduce((tope, fila) => Math.max(tope, numeros.get(fila.clave) ?? 1), 0) + 1
}

/**
 * Cada fila con SU línea de la cotización.
 *
 * La cotización responde por `analysis_id` y en el orden en que se pidió: al
 * primer hemocultivo le toca la primera línea de hemocultivo, al segundo la
 * segunda. Uno puede ir cubierto y el otro no, y entonces valen distinto.
 */
export function cotizacionPorFila<L extends { analysis_id: number }>(
  filas: Array<{ clave: string; id: number }>,
  lineas: L[] | undefined,
): Record<string, L> {
  const pendientes = new Map<number, L[]>()
  for (const linea of lineas ?? []) {
    pendientes.set(linea.analysis_id, [...(pendientes.get(linea.analysis_id) ?? []), linea])
  }
  const porFila: Record<string, L> = {}
  for (const fila of filas) {
    const linea = pendientes.get(fila.id)?.shift()
    if (linea) porFila[fila.clave] = linea
  }
  return porFila
}

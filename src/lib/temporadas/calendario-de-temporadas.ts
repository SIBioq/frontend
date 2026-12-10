import { AnioNuevo } from "./anio-nuevo"
import { Navidad } from "./navidad"
import type { Temporada } from "./temporada"

/**
 * EL CALENDARIO.
 * ==============
 * Sabe qué temporadas hay y cuál corre en una fecha. Es el único lugar donde se
 * enumeran: para sumar una, se agrega a la lista de `calendarioDeTemporadas`.
 */
export class CalendarioDeTemporadas {
  private readonly temporadas: readonly Temporada[]

  constructor(temporadas: readonly Temporada[]) {
    this.temporadas = temporadas
  }

  /** La temporada de `fecha`, o `null` si no hay fiestas ese día. */
  vigente(fecha: Date): Temporada | null {
    return this.temporadas.find((temporada) => temporada.estaVigente(fecha)) ?? null
  }

  /** Busca por clave. Sirve para forzar una temporada al probar. */
  porClave(clave: string): Temporada | null {
    return this.temporadas.find((temporada) => temporada.clave === clave) ?? null
  }
}

export const calendarioDeTemporadas = new CalendarioDeTemporadas([new Navidad(), new AnioNuevo()])

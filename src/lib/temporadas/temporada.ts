import type { RangoDeDias } from "./rango-de-dias"

/** Lo que lleva puesto el avatar del usuario en la barra. */
export type AdornoDelAvatar = "gorro" | "copas"

/** El dibujo que acompaña el aviso al iniciar sesión. */
export type IconoDelAviso = "estrella" | "copas"

/**
 * UNA TEMPORADA DE FIESTAS.
 * =========================
 * Cada temporada sabe cuándo empieza y termina, cómo saluda y qué adornos
 * lleva. Los componentes no preguntan «¿es Navidad?»: le piden a la temporada
 * vigente lo que tienen que dibujar. Así, sumar una temporada (Reyes, por
 * ejemplo) es escribir una clase nueva y anotarla en el calendario, sin tocar
 * la barra, el login ni el avatar.
 */
export abstract class Temporada {
  /** Identificador estable: se usa para recordar avisos y en la URL de prueba. */
  readonly clave: string
  readonly rango: RangoDeDias

  protected constructor(clave: string, rango: RangoDeDias) {
    this.clave = clave
    this.rango = rango
  }

  /** Si `fecha` cae dentro de la temporada. */
  estaVigente(fecha: Date): boolean {
    return this.rango.contiene(fecha)
  }

  /** El saludo del aviso: «¡Felices fiestas, Laura!». */
  abstract saludar(nombre: string): string

  abstract readonly adornoDelAvatar: AdornoDelAvatar

  abstract readonly iconoDelAviso: IconoDelAviso

  /** Los colores de los foquitos del login, en el orden en que se repiten. */
  abstract readonly coloresDeLasLuces: readonly string[]

  /**
   * El Niño se pone en el pesebre a la medianoche del 24: hasta entonces están
   * María y José esperando.
   */
  abstract hayNinoEnElPesebre(fecha: Date): boolean
}

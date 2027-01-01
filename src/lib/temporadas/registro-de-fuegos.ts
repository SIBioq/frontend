import type { AlmacenDeTexto } from "./registro-de-avisos"

/** El año que festejan los fuegos: antes y después no aparecen. */
export const ANIO_DE_LOS_FUEGOS = 2027

/** Cuántos inicios de sesión de ese año los muestran, por usuario. */
const INGRESOS_CON_FUEGOS = 2

const PREFIJO = "fuegos-de-anio-nuevo"

const anioEnArgentina = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric",
})

/**
 * Lleva, en este navegador, cuántas veces vio los fuegos cada usuario. Guarda
 * sólo el año, el id del usuario y la cuenta: ningún dato personal.
 */
export class RegistroDeFuegos {
  private readonly almacen: AlmacenDeTexto

  constructor(almacen: AlmacenDeTexto) {
    this.almacen = almacen
  }

  /**
   * Qué ingreso con fuegos sería este (1 o 2), o `null` si no corresponde
   * mostrarlos: no es 2027 en Argentina o el usuario ya los vio dos veces.
   */
  ingresoQueToca(usuario: number | string, fecha: Date): number | null {
    if (Number(anioEnArgentina.format(fecha)) !== ANIO_DE_LOS_FUEGOS) return null
    const vistos = this.vistos(usuario)
    return vistos < INGRESOS_CON_FUEGOS ? vistos + 1 : null
  }

  /** Devuelve si se pudo guardar: sin eso, los fuegos saldrían en cada ingreso. */
  anotar(usuario: number | string, ingreso: number): boolean {
    try {
      this.almacen.setItem(this.clave(usuario), String(ingreso))
      return true
    } catch {
      return false
    }
  }

  private vistos(usuario: number | string): number {
    try {
      return Number(this.almacen.getItem(this.clave(usuario))) || 0
    } catch {
      return INGRESOS_CON_FUEGOS
    }
  }

  private clave(usuario: number | string): string {
    return `${PREFIJO}:${ANIO_DE_LOS_FUEGOS}:${usuario}`
  }
}

/**
 * Recuerda, en esta PC, a quién ya se saludó hoy. El aviso de fiestas sale una
 * vez por día y por usuario: más seguido cansa.
 */
export interface AlmacenDeTexto {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
}

const PREFIJO = "aviso-de-temporada"

/** La fecha local como `AAAA-MM-DD`: el día cambia a la medianoche de la PC. */
const diaLocal = (fecha: Date): string =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`

export class RegistroDeAvisos {
  private readonly almacen: AlmacenDeTexto

  constructor(almacen: AlmacenDeTexto) {
    this.almacen = almacen
  }

  yaSaludo(usuario: string, temporada: string, fecha: Date): boolean {
    try {
      return this.almacen.getItem(this.clave(usuario, temporada)) === diaLocal(fecha)
    } catch {
      return false
    }
  }

  anotar(usuario: string, temporada: string, fecha: Date): void {
    try {
      this.almacen.setItem(this.clave(usuario, temporada), diaLocal(fecha))
    } catch {
      /* localStorage lleno o bloqueado: a lo sumo se saluda de nuevo */
    }
  }

  private clave(usuario: string, temporada: string): string {
    return `${PREFIJO}:${temporada}:${usuario}`
  }
}

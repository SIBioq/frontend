/**
 * Un tramo del calendario que se repite todos los años: «del 8 de diciembre al
 * 25 de diciembre» o «del 26 de diciembre al 1 de enero». Los dos extremos
 * cuentan. Si el final cae antes que el principio en el año, el tramo cruza el
 * año nuevo.
 *
 * Es un valor: no cambia después de creado y no sabe de ninguna temporada.
 */
export interface DiaDelAnio {
  /** 1 a 31. */
  dia: number
  /** 1 a 12. */
  mes: number
}

/** El día del año como un número ordenable: 1208 es el 8 de diciembre. */
const comoNumero = ({ dia, mes }: DiaDelAnio): number => mes * 100 + dia

export class RangoDeDias {
  readonly desde: DiaDelAnio
  readonly hasta: DiaDelAnio

  constructor(desde: DiaDelAnio, hasta: DiaDelAnio) {
    this.desde = desde
    this.hasta = hasta
  }

  /** Si `fecha` (en la hora local de la PC) cae adentro del tramo. */
  contiene(fecha: Date): boolean {
    const hoy = comoNumero({ dia: fecha.getDate(), mes: fecha.getMonth() + 1 })
    const desde = comoNumero(this.desde)
    const hasta = comoNumero(this.hasta)
    return this.cruzaElAnio() ? hoy >= desde || hoy <= hasta : hoy >= desde && hoy <= hasta
  }

  cruzaElAnio(): boolean {
    return comoNumero(this.hasta) < comoNumero(this.desde)
  }
}

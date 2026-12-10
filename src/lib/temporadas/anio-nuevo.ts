import { RangoDeDias } from "./rango-de-dias"
import { Temporada } from "./temporada"

/** Del 26 de diciembre al 1 de enero. */
export class AnioNuevo extends Temporada {
  readonly adornoDelAvatar = "copas" as const
  readonly iconoDelAviso = "copas" as const
  /** Dorado, blanco, plateado y blanco: tonos de champaña. */
  readonly coloresDeLasLuces = ["#E8B949", "#F4F1E8", "#C9CED6", "#F4F1E8"] as const

  constructor() {
    super("anio-nuevo", new RangoDeDias({ dia: 26, mes: 12 }, { dia: 1, mes: 1 }))
  }

  saludar(nombre: string): string {
    return `¡Feliz Año Nuevo, ${nombre}!`
  }

  /** Pasada la Navidad, el Niño ya está en el pesebre. */
  hayNinoEnElPesebre(): boolean {
    return true
  }
}

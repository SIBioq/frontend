import { RangoDeDias } from "./rango-de-dias"
import { Temporada } from "./temporada"

/** Del armado del arbolito (8 de diciembre) a Navidad (25 de diciembre). */
export class Navidad extends Temporada {
  readonly adornoDelAvatar = "gorro" as const
  readonly iconoDelAviso = "estrella" as const
  /** Dorado, rojo, dorado y verde. */
  readonly coloresDeLasLuces = ["#E8B949", "#C62F3A", "#E8B949", "#2E8B57"] as const

  constructor() {
    super("navidad", new RangoDeDias({ dia: 8, mes: 12 }, { dia: 25, mes: 12 }))
  }

  saludar(nombre: string): string {
    return `¡Felices fiestas, ${nombre}!`
  }

  hayNinoEnElPesebre(fecha: Date): boolean {
    return fecha.getMonth() === 11 && fecha.getDate() >= 25
  }
}

/**
 * Por dónde pasa el cable de las luces y dónde va cada foquito, para un panel
 * que cuelga de arriba: lados rectos y esquinas de abajo redondeadas.
 *
 * El cable baja por un costado pegado al borde, dobla la esquina, recorre el
 * borde de abajo en guirnaldas (una cada ~46 px) y sube por el otro costado.
 * Los foquitos cuelgan del punto más bajo de cada guirnalda y, en los costados
 * y las esquinas, apuntan hacia afuera.
 */
export interface Foco {
  x: number
  y: number
  /** Grados: 0 cuelga hacia abajo, 90 apunta a la izquierda, -90 a la derecha. */
  angulo: number
}

export interface TrazadoDeLuces {
  cable: string
  focos: Foco[]
}

const PASO_DE_LA_GUIRNALDA = 46
/** Cuánto baja cada guirnalda por debajo del borde. */
const CAIDA = 13
/** El cable va apenas por fuera del borde. */
const AFUERA = 1.5
/** Arriba de esto no se ven luces: el panel nace en el borde de la pantalla. */
const DESDE_ARRIBA = 6
/** Separación de los foquitos en los costados. */
const PASO_EN_LOS_COSTADOS = 40

const r1 = (n: number) => Math.round(n * 10) / 10

export function trazarLuces(ancho: number, alto: number, radio: number): TrazadoDeLuces {
  const R = Math.max(0, Math.min(radio, alto / 2, ancho / 2))
  const enDiagonal = (R + AFUERA) / Math.SQRT2
  const focos: Foco[] = []

  // Costado izquierdo: de arriba hasta la esquina.
  for (let y = DESDE_ARRIBA + 10; y < alto - R - 6; y += PASO_EN_LOS_COSTADOS) focos.push({ x: -AFUERA, y, angulo: 90 })
  focos.push({ x: r1(R - enDiagonal), y: r1(alto - R + enDiagonal), angulo: 45 })

  let cable = `M${-AFUERA} ${DESDE_ARRIBA} V${r1(alto - R)} A${R + AFUERA} ${R + AFUERA} 0 0 0 ${R} ${alto + AFUERA}`
  const largo = ancho - 2 * R
  const tramos = Math.max(1, Math.round(largo / PASO_DE_LA_GUIRNALDA))
  const paso = largo / tramos
  for (let i = 0; i < tramos; i++) {
    const medio = R + paso * (i + 0.5)
    const fin = R + paso * (i + 1)
    cable += ` Q${r1(medio)} ${alto + CAIDA} ${r1(fin)} ${alto + AFUERA}`
    // El punto más bajo de una curva cuadrática es el promedio ponderado 1-2-1.
    focos.push({ x: r1(medio), y: r1(alto + (2 * AFUERA + 2 * CAIDA) / 4), angulo: 0 })
  }
  cable += ` A${R + AFUERA} ${R + AFUERA} 0 0 0 ${ancho + AFUERA} ${r1(alto - R)} V${DESDE_ARRIBA}`

  // Costado derecho, de la esquina para arriba.
  focos.push({ x: r1(ancho - R + enDiagonal), y: r1(alto - R + enDiagonal), angulo: -45 })
  for (let y = DESDE_ARRIBA + 10; y < alto - R - 6; y += PASO_EN_LOS_COSTADOS) focos.push({ x: ancho + AFUERA, y, angulo: -90 })

  return { cable, focos }
}

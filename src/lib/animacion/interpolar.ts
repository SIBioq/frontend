/**
 * LLEVAR UN NÚMERO DE UN VALOR A OTRO EN EL TIEMPO
 * ================================================
 * Para animar lo que no es una caja del DOM: el avance de la silueta de la
 * barra, que se redibuja en cada cuadro. Una transición de CSS no sirve, porque
 * lo que cambia es el `d` de un `path` calculado a mano.
 *
 * Va con `requestAnimationFrame` y una curva `cubic-bezier` propia, sin sumar
 * una librería de animación por un solo número.
 */

export type Curva = (t: number) => number

/**
 * La curva de un `cubic-bezier(x1, y1, x2, y2)` de CSS: dado el tiempo (0 a 1)
 * devuelve el avance. Con `y1` o `y2` mayor que 1 el avance se pasa de 1 y
 * vuelve, que es el rebote de la apertura del menú.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Curva {
  // Coeficientes del polinomio de cada coordenada: B(s) = ((a·s + b)·s + c)·s.
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by

  const x = (s: number) => ((ax * s + bx) * s + cx) * s
  const y = (s: number) => ((ay * s + by) * s + cy) * s
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx

  // El `s` del bezier que cae en el tiempo `t`: Newton, y si no converge,
  // bisección (siempre converge, porque x crece de 0 a 1).
  const sDelTiempo = (t: number) => {
    let s = t
    for (let i = 0; i < 8; i++) {
      const error = x(s) - t
      if (Math.abs(error) < 1e-6) return s
      const pendiente = dx(s)
      if (Math.abs(pendiente) < 1e-6) break
      s -= error / pendiente
    }
    let desde = 0
    let hasta = 1
    s = t
    while (hasta - desde > 1e-6) {
      if (x(s) < t) desde = s
      else hasta = s
      s = (desde + hasta) / 2
    }
    return s
  }

  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : y(sDelTiempo(t)))
}

/** Las curvas del menú, las mismas del panel de AVIZOR. */
export const CURVAS = {
  /** Abre con un rebote chico: se pasa un poco y vuelve. */
  apertura: cubicBezier(0.22, 1.2, 0.36, 1),
  /** Cierra acelerando, sin rebote. */
  cierre: cubicBezier(0.4, 0, 1, 1),
} as const

/** Las mismas, para la Web Animations API (el contenido del menú). */
export const CURVAS_CSS = {
  entrada: "cubic-bezier(0.2, 0.7, 0.2, 1)",
  cierre: "cubic-bezier(0.4, 0, 1, 1)",
} as const

export interface Interpolacion {
  /** Resuelve al llegar al final y también si se corta antes. */
  terminada: Promise<void>
  /** Frena en el valor actual; no vuelve atrás. */
  cortar(): void
}

/** Lleva un número de `desde` a `hasta` en `duracion` ms, avisando en cada cuadro. */
export function interpolar(
  desde: number,
  hasta: number,
  { duracion, curva, alCambiar }: { duracion: number; curva: Curva; alCambiar: (valor: number) => void },
): Interpolacion {
  let cuadro = 0
  let resolver: () => void = () => {}
  const terminada = new Promise<void>((r) => {
    resolver = r
  })
  const inicio = performance.now()

  const paso = (ahora: number) => {
    const t = Math.min(1, (ahora - inicio) / duracion)
    alCambiar(desde + (hasta - desde) * curva(t))
    if (t < 1) cuadro = requestAnimationFrame(paso)
    else resolver()
  }
  cuadro = requestAnimationFrame(paso)

  return {
    terminada,
    cortar() {
      cancelAnimationFrame(cuadro)
      resolver()
    },
  }
}

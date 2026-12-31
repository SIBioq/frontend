/**
 * EL CIELO QUE ESCRIBE «FELIZ 2027».
 * ==================================
 * Dibuja los fuegos en un canvas. La posición de cada chispa es una función del
 * tiempo, sin estado entre cuadros: si la máquina es lenta se saltean cuadros,
 * pero el espectáculo dura lo mismo y termina siempre en `DURACION`.
 *
 * No sabe de React ni de usuarios: sólo pinta el instante que le piden.
 */

/** Segundos que dura todo, desde que oscurece hasta que vuelve la pantalla. */
export const DURACION = 9.4

/**
 * Lo que se ve con «reducir movimiento»: el texto ya escrito y ningún cohete
 * subiendo, que en un celular le pasaría por encima.
 */
export const INSTANTE_QUIETO = 4.49

/** Lo que tarda un cohete en subir. */
const SUBIDA = 0.65
/** Cuándo se empieza a caer el texto. */
const CAIDA = 6.9
/** Más píxeles que esto no se notan y hacen lenta una pantalla grande. */
const MAXIMO_DE_PIXELES = 3_500_000
const TODO = Math.PI * 2

const NOCHE = "#0A1633"
const COHETE = "#FFE2A8"
const ORO = "#FFC95C"
const BLANCO = "#FFF1D6"
const CELESTE = "#8FC8FF"
const CORAL = "#FF8A73"
const VERDE = "#8FE3B5"

interface Punto {
  x: number
  y: number
}

/** Una chispa del texto: estalla hacia `estallido` y se acomoda en `lugar`. */
interface ChispaDeLetra {
  lugar: Punto
  estallido: Punto
  tamanio: number
  fase: number
  demora: number
  deriva: number
}

interface Cohete {
  sale: number
  desde: number
  centro: Punto
  color: string
}

interface Letra extends Cohete {
  radio: number
  chispas: ChispaDeLetra[]
}

interface ChispaSuelta {
  vx: number
  vy: number
  vive: number
  fase: number
}

interface Estallido extends Cohete {
  chispas: ChispaSuelta[]
}

/** Avance de `t` entre `desde` y `hasta`, de 0 a 1. */
const tramo = (t: number, desde: number, hasta: number) => Math.min(1, Math.max(0, (t - desde) / (hasta - desde)))
const frenando = (x: number) => 1 - Math.pow(1 - x, 3)
const entrandoYSaliendo = (x: number) => x * x * (3 - 2 * x)

/** Azar repetible: al cambiar el tamaño de la ventana el dibujo es el mismo. */
const crearAzar = (semilla: number) => {
  let s = semilla
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Cuándo sale, dónde estalla (en proporción de la pantalla) y de qué color. */
type Tiro = readonly [sale: number, x: number, y: number, color: string]

/** En una pantalla ancha, a los costados del texto. */
const TIROS_ANCHA: readonly Tiro[] = [
  [0.15, 0.24, 0.3, CELESTE],
  [0.4, 0.78, 0.24, CORAL],
  [3.4, 0.1, 0.2, VERDE],
  [3.8, 0.9, 0.3, CELESTE],
  [4.5, 0.09, 0.62, CORAL],
  [5, 0.91, 0.66, VERDE],
  [5.6, 0.12, 0.24, CELESTE],
  [6, 0.89, 0.2, CORAL],
]

/** En un celular no hay costados: van arriba y abajo del texto. */
const TIROS_ANGOSTA: readonly Tiro[] = [
  [0.15, 0.24, 0.3, CELESTE],
  [0.4, 0.78, 0.24, CORAL],
  [3.4, 0.24, 0.66, VERDE],
  [3.8, 0.76, 0.74, CELESTE],
  [4.5, 0.5, 0.14, CORAL],
  [5, 0.24, 0.66, VERDE],
  [5.6, 0.76, 0.74, CELESTE],
  [6, 0.5, 0.14, CORAL],
]

export class CieloDeFuegos {
  private readonly lienzo: HTMLCanvasElement
  private readonly pincel: CanvasRenderingContext2D
  private readonly anio: string
  private ancho = 0
  private alto = 0
  private escala = 1
  private letras: Letra[] = []
  private estallidos: Estallido[] = []

  /** `null` si el navegador no da un canvas donde dibujar. */
  static crear(lienzo: HTMLCanvasElement, anio: number): CieloDeFuegos | null {
    const pincel = lienzo.getContext("2d")
    return pincel ? new CieloDeFuegos(lienzo, pincel, anio) : null
  }

  private constructor(lienzo: HTMLCanvasElement, pincel: CanvasRenderingContext2D, anio: number) {
    this.lienzo = lienzo
    this.pincel = pincel
    this.anio = String(anio)
    this.medir()
  }

  /** Toma el tamaño del canvas y reparte las chispas. Se llama al redimensionar. */
  medir(): void {
    this.ancho = this.lienzo.clientWidth
    this.alto = this.lienzo.clientHeight
    const pixeles = Math.max(1, this.ancho * this.alto)
    this.escala = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAXIMO_DE_PIXELES / pixeles))
    this.lienzo.width = Math.round(this.ancho * this.escala)
    this.lienzo.height = Math.round(this.alto * this.escala)

    const azar = crearAzar(2027)
    const numero = Math.min(this.ancho * 0.35, this.alto * 0.375)
    const palabra = numero * 0.75
    const arriba = this.alto * 0.27
    this.letras = [
      ...this.escribir("Feliz", palabra, arriba, BLANCO, 0.7, 0.16, azar),
      ...this.escribir(this.anio, numero, arriba + (palabra + numero) * 0.465, ORO, 1.7, 0.2, azar),
    ]
    this.estallidos = this.repartirEstallidos(azar)
  }

  /** Pinta el instante `t`, en segundos desde el comienzo. */
  pintar(t: number): void {
    const g = this.pincel
    g.setTransform(this.escala, 0, 0, this.escala, 0, 0)
    g.globalCompositeOperation = "source-over"
    g.globalAlpha = 1
    g.clearRect(0, 0, this.ancho, this.alto)

    g.globalAlpha = 0.9 * frenando(tramo(t, 0, 0.6)) * (1 - tramo(t, DURACION - 1.1, DURACION - 0.1))
    g.fillStyle = NOCHE
    g.fillRect(0, 0, this.ancho, this.alto)

    g.globalCompositeOperation = "lighter"
    g.lineCap = "round"
    for (const estallido of this.estallidos) this.pintarEstallido(estallido, t)
    for (const letra of this.letras) this.pintarLetra(letra, t)
  }

  /** Una letra por cohete. Los puntos salen de dibujarla aparte y muestrearla. */
  private escribir(
    texto: string,
    tamanio: number,
    y: number,
    color: string,
    sale: number,
    cada: number,
    azar: () => number,
  ): Letra[] {
    const borrador = document.createElement("canvas")
    borrador.width = Math.max(1, Math.ceil(tamanio * 1.2))
    borrador.height = Math.max(1, Math.ceil(tamanio * 1.3))
    const g = borrador.getContext("2d", { willReadFrequently: true })
    if (!g) return []
    g.font = `800 ${tamanio}px Inter, system-ui, sans-serif`
    g.textBaseline = "middle"

    const paso = Math.max(4, tamanio * 0.025)
    const margen = 4
    const izquierda = this.ancho / 2 - g.measureText(texto).width / 2

    return [...texto].map((caracter, i) => {
      const x0 = izquierda + g.measureText(texto.slice(0, i)).width
      const centro = { x: x0 + g.measureText(caracter).width / 2, y }
      const radio = tamanio * 0.85
      g.clearRect(0, 0, borrador.width, borrador.height)
      g.fillText(caracter, margen, borrador.height / 2)
      const { data } = g.getImageData(0, 0, borrador.width, borrador.height)

      const chispas: ChispaDeLetra[] = []
      for (let py = 1; py < borrador.height; py += paso) {
        for (let px = 1; px < borrador.width; px += paso) {
          const opacidad = data[(Math.floor(py) * borrador.width + Math.floor(px)) * 4 + 3]
          if (opacidad < 128) continue
          const angulo = azar() * TODO
          const lejos = radio * (0.45 + 0.6 * Math.sqrt(azar()))
          chispas.push({
            lugar: { x: x0 + px - margen, y: y + py - borrador.height / 2 },
            estallido: { x: centro.x + Math.cos(angulo) * lejos, y: centro.y + Math.sin(angulo) * lejos },
            tamanio: paso * (0.25 + azar() * 0.14),
            fase: azar() * TODO,
            demora: azar() * 0.7,
            deriva: (azar() - 0.5) * 50,
          })
        }
      }
      return { sale: sale + i * cada, desde: centro.x + (azar() - 0.5) * 80, centro, color, radio, chispas }
    })
  }

  private repartirEstallidos(azar: () => number): Estallido[] {
    const angosta = this.ancho < 640
    const tiros = angosta ? TIROS_ANGOSTA : TIROS_ANCHA
    return tiros.map(([sale, x, y, color], i) => {
      const centro = { x: x * this.ancho, y: y * this.alto }
      const fuerza = (i < 2 ? 500 : 340) * (angosta ? 0.5 : 1)
      const chispas = Array.from({ length: angosta ? 90 : 170 }, () => {
        const angulo = azar() * TODO
        const v = fuerza * Math.sqrt(1 - Math.pow(azar() * 2 - 1, 2)) * (0.88 + azar() * 0.16)
        return { vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v, vive: 1.4 + azar() * 0.6, fase: azar() * TODO }
      })
      return { sale, desde: centro.x + (azar() - 0.5) * 60, centro, color, chispas }
    })
  }

  private pintarSubida({ desde, centro }: Cohete, edad: number): void {
    const g = this.pincel
    const piso = this.alto + 10
    g.fillStyle = COHETE
    for (let k = 0; k < 9; k++) {
      const p = frenando(Math.max(0, edad - k * 0.016) / SUBIDA)
      g.globalAlpha = (1 - k / 9) * 0.9
      this.punto(desde + (centro.x - desde) * p, piso + (centro.y - piso) * p, 2.4 - k * 0.2)
    }
  }

  private pintarDestello({ centro, color }: Cohete, radio: number, edad: number): void {
    if (edad > 0.35) return
    const g = this.pincel
    const luz = g.createRadialGradient(centro.x, centro.y, 0, centro.x, centro.y, radio)
    luz.addColorStop(0, color)
    luz.addColorStop(1, `${color}00`)
    g.globalAlpha = 0.55 * (1 - edad / 0.35)
    g.fillStyle = luz
    g.fillRect(centro.x - radio, centro.y - radio, radio * 2, radio * 2)
  }

  private pintarEstallido(estallido: Estallido, t: number): void {
    const edad = t - estallido.sale
    if (edad < 0) return
    if (edad < SUBIDA) return this.pintarSubida(estallido, edad)

    const g = this.pincel
    const d = edad - SUBIDA
    this.pintarDestello(estallido, 180, d)
    g.strokeStyle = estallido.color
    for (const chispa of estallido.chispas) {
      if (d > chispa.vive) continue
      const queda = 1 - d / chispa.vive
      const titila = queda < 0.4 ? 0.55 + 0.45 * Math.sin(t * 32 + chispa.fase) : 1
      let antes = this.lugarSuelta(estallido.centro, chispa, d)
      for (let k = 1; k <= 4; k++) {
        const cola = this.lugarSuelta(estallido.centro, chispa, Math.max(0, d - 0.06 * k))
        g.globalAlpha = Math.max(0, Math.sqrt(queda) * titila * (1 - k / 5) * 0.8)
        g.lineWidth = 2.8 - k * 0.45
        this.raya(antes, cola)
        antes = cola
      }
    }
  }

  private lugarSuelta(centro: Punto, { vx, vy }: ChispaSuelta, d: number): Punto {
    const roce = 2.6
    const avance = (1 - Math.exp(-roce * d)) / roce
    return { x: centro.x + vx * avance, y: centro.y + vy * avance + 30 * d * d }
  }

  private pintarLetra(letra: Letra, t: number): void {
    const edad = t - letra.sale
    if (edad < 0) return
    if (edad < SUBIDA) return this.pintarSubida(letra, edad)

    const g = this.pincel
    this.pintarDestello(letra, letra.radio * 0.95, edad - SUBIDA)
    g.strokeStyle = letra.color
    g.fillStyle = letra.color
    for (const chispa of letra.chispas) {
      const cayendo = Math.max(0, t - CAIDA - chispa.demora)
      const queda = 1 - tramo(cayendo, 0.5, 1.5)
      if (queda <= 0) continue
      const ahora = this.lugarDeLetra(letra, chispa, t)
      const cola = this.lugarDeLetra(letra, chispa, t - (cayendo > 0 ? 0.16 : 0.07))
      const brillo = 0.86 + 0.14 * Math.sin(t * 9 + chispa.fase)
      if (Math.abs(ahora.x - cola.x) + Math.abs(ahora.y - cola.y) > 0.8) {
        g.globalAlpha = 0.45 * queda
        g.lineWidth = chispa.tamanio * 1.3
        this.raya(ahora, cola)
      }
      g.globalAlpha = 0.2 * queda * brillo
      this.punto(ahora.x, ahora.y, chispa.tamanio * 2.4)
      g.globalAlpha = queda * brillo
      this.punto(ahora.x, ahora.y, chispa.tamanio)
    }
  }

  private lugarDeLetra(letra: Letra, { lugar, estallido, demora, deriva }: ChispaDeLetra, t: number): Punto {
    const d = Math.max(0, t - letra.sale - SUBIDA)
    const cae = Math.max(0, t - CAIDA - demora)
    const abre = frenando(tramo(d, 0, 0.55))
    const junta = entrandoYSaliendo(tramo(d, 0.4, 1.25))
    const x = letra.centro.x + (estallido.x - letra.centro.x) * abre
    const y = letra.centro.y + (estallido.y - letra.centro.y) * abre
    return { x: x + (lugar.x - x) * junta + deriva * cae, y: y + (lugar.y - y) * junta + 110 * cae * cae }
  }

  private punto(x: number, y: number, radio: number): void {
    this.pincel.beginPath()
    this.pincel.arc(x, y, radio, 0, TODO)
    this.pincel.fill()
  }

  private raya(a: Punto, b: Punto): void {
    this.pincel.beginPath()
    this.pincel.moveTo(a.x, a.y)
    this.pincel.lineTo(b.x, b.y)
    this.pincel.stroke()
  }
}

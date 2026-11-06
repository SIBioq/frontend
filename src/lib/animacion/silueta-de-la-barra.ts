/**
 * LA SILUETA DE LA BARRA CON EL MENÚ DE USUARIO
 * =============================================
 * La barra y el menú son UNA sola figura: al abrir, la barra se deforma y le
 * crece una «gota» hacia abajo en el tramo del usuario, como en el panel de
 * AVIZOR. Acá sólo se calcula el `d` del `path` que la pinta; es una función
 * pura, sin DOM.
 *
 * La barra está pegada arriba de la pantalla: esquinas de arriba rectas y las
 * de abajo redondeadas (`radio`). La gota tiene dos formas, según dónde
 * arranque el borde izquierdo del menú:
 * - con escalón (computadora): cuelga del borde derecho, con su esquina de
 *   abajo a la izquierda redondeada y una unión cóncava con el borde de abajo
 *   de la barra, así el blanco fluye en vez de cortar en ángulo;
 * - ancha (celular): el menú va de borde a borde y es la barra entera la que
 *   crece hacia abajo.
 *
 * `avance` va de 0 (la barra sola) a 1 (la gota del alto del menú). La curva
 * de apertura rebota y lo pasa un poco de 1: la gota se estira de más y vuelve.
 * Con `avance` 0 el trazo es exactamente el de la barra sola, sin saltos.
 * Coordenadas relativas a la esquina de arriba a la izquierda de la barra.
 */

export interface MedidasDeLaSilueta {
  /** Ancho y alto de la barra, px. */
  ancho: number
  alto: number
  /** Radio de las esquinas de abajo de la barra, px. */
  radio: number
  /** Borde izquierdo del menú respecto del de la barra, px. 0 en el celular. */
  izquierdaDelMenu: number
  /** Alto del menú con todo a la vista, px. */
  altoDelMenu: number
}

/** Radio máximo de la unión cóncava entre la barra y la gota. */
export const RADIO_DE_LA_UNION = 18
/** Hasta dónde se admite el avance: el rebote de la apertura pasa de 1. */
export const AVANCE_MAXIMO = 1.15

const redondear = (n: number) => String(Math.round(n * 100) / 100)
const c = (letra: string, ...numeros: number[]) => [letra, ...numeros.map(redondear)].join(" ")
/** Arco de radio `r` hasta (x, y); `horario` 1 gira en sentido horario. */
const arco = (r: number, horario: 0 | 1, x: number, y: number) => c("A", r, r, 0, 0, horario, x, y)

/** La barra sola: arriba recta, abajo con las dos esquinas redondeadas. */
function trazarBarra(ancho: number, alto: number, radio: number): string {
  return [
    c("M", 0, 0),
    c("H", ancho),
    c("V", alto - radio),
    arco(radio, 1, ancho - radio, alto),
    c("H", radio),
    arco(radio, 1, 0, alto - radio),
    "Z",
  ].join(" ")
}

/**
 * La barra con la gota colgando del borde derecho. En sentido horario desde
 * arriba a la izquierda: borde de arriba, lado derecho (baja recto hasta el
 * fondo de la gota), fondo de la gota, su lado izquierdo (sube), la unión
 * cóncava, el borde de abajo de la barra y la esquina de abajo a la izquierda.
 *
 * Con la gota en 0 la esquina de la gota y la unión miden 0 y el fondo cae en
 * el borde de abajo de la barra: queda igual que `trazarBarra`.
 */
function trazarConEscalon(m: MedidasDeLaSilueta, altoDeLaGota: number): string {
  const { ancho, alto, radio } = m
  const izquierda = Math.min(m.izquierdaDelMenu, ancho - 2 * radio)
  const fondo = alto + altoDeLaGota
  const radioDeLaEsquina = Math.min(radio, altoDeLaGota / 2)
  const radioDeLaUnion = Math.max(0, Math.min(RADIO_DE_LA_UNION, altoDeLaGota / 2, izquierda - radio))
  return [
    c("M", 0, 0),
    c("H", ancho),
    c("V", fondo - radio),
    arco(radio, 1, ancho - radio, fondo),
    c("H", izquierda + radioDeLaEsquina),
    arco(radioDeLaEsquina, 1, izquierda, fondo - radioDeLaEsquina),
    c("V", alto + radioDeLaUnion),
    arco(radioDeLaUnion, 0, izquierda - radioDeLaUnion, alto),
    c("H", radio),
    arco(radio, 1, 0, alto - radio),
    "Z",
  ].join(" ")
}

/** La gota de borde a borde: la barra entera crece hacia abajo. */
function trazarAncha(m: MedidasDeLaSilueta, altoDeLaGota: number): string {
  return trazarBarra(m.ancho, m.alto + altoDeLaGota, m.radio)
}

/** El `d` de la silueta para un avance; `""` si las medidas no sirven. */
export function trazarSilueta(m: MedidasDeLaSilueta, avance: number): string {
  if (!(m.ancho > 0) || !(m.alto > 0)) return ""
  const radio = Math.max(0, Math.min(m.radio, m.alto / 2, m.ancho / 2))
  const medidas = { ...m, radio }
  const altoDeLaGota = Math.max(0, m.altoDelMenu) * Math.min(Math.max(avance, 0), AVANCE_MAXIMO)
  if (!Number.isFinite(altoDeLaGota) || altoDeLaGota < 0.01) return trazarBarra(m.ancho, m.alto, radio)
  if (m.izquierdaDelMenu <= radio) return trazarAncha(medidas, altoDeLaGota)
  return trazarConEscalon(medidas, altoDeLaGota)
}

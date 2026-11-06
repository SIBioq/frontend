import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react"

import { menosMovimiento } from "@/lib/menos-movimiento"
import { CURVAS, CURVAS_CSS, interpolar, type Interpolacion } from "@/lib/animacion/interpolar"
import { AVANCE_MAXIMO, trazarSilueta, type MedidasDeLaSilueta } from "@/lib/animacion/silueta-de-la-barra"

/**
 * LA BARRA SE DEFORMA PARA ABRIR EL MENÚ DE USUARIO
 * =================================================
 * Como en el panel de AVIZOR: la barra y el menú son una sola silueta SVG
 * (`trazarSilueta`) y lo que se anima es cuánto le crece la «gota» de abajo.
 * La barra deja de pintar su fondo y su sombra; los pinta la silueta.
 *
 * Abrir: la gota crece en 320 ms con un rebote chico (se pasa y vuelve) y,
 * cuando ya se ve la forma, el contenido entra de a uno: cada renglón baja 8 px
 * y aparece, 40 ms después del anterior.
 * Cerrar: el contenido se funde en 120 ms y la gota se repliega en 200 ms.
 *
 * Se puede revertir a mitad de camino: el avance es un número y la forma vuelve
 * desde donde está, sin saltos. Con «menos movimiento» abre y cierra de golpe.
 */

const DURACION_DE_APERTURA = 320
const DURACION_DE_CIERRE = 200
/** Una apertura o un cierre que ya viene casi hecho dura por lo menos esto. */
const APERTURA_MINIMA = 80
const CIERRE_MINIMO = 60
/** Al cerrar desde abierta, la forma espera a que el contenido empiece a irse. */
const DEMORA_DEL_REPLIEGUE = 60
/** El contenido entra cuando la forma ya creció. */
const DEMORA_DEL_CONTENIDO = 180
const ESCALON_DE_LOS_ITEMS = 40
const DURACION_DE_LOS_ITEMS = 200
const DURACION_DE_LA_SALIDA = 120
/** Por debajo de este avance, abrir es «desde cerrada» y los renglones entran de a uno. */
const AVANCE_DE_APERTURA_NUEVA = 0.3

const opacidad = (el: Element) => {
  const valor = Number.parseFloat(getComputedStyle(el).opacity)
  return Number.isFinite(valor) ? valor : 1
}

const esperar = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

interface Opciones {
  abierto: boolean
  /** La barra de la que cuelga el menú. */
  barra: RefObject<HTMLElement | null>
  /** La caja del menú; adentro tiene la lista `role="menu"`. */
  menu: RefObject<HTMLElement | null>
  /** Radio de las esquinas de abajo de la barra. */
  radio: number
}

export function useGotaDelMenu({ abierto, barra, menu, radio }: Opciones) {
  const svg = useRef<SVGSVGElement>(null)
  const trazo = useRef<SVGPathElement>(null)
  const avance = useRef(abierto ? 1 : 0)
  const medidas = useRef<MedidasDeLaSilueta | null>(null)
  const forma = useRef<Interpolacion | null>(null)
  const contenido = useRef<Animation[]>([])
  /** Cuenta las órdenes: un cierre que termina tarde mira si le pasaron por encima. */
  const orden = useRef(0)
  const primeraVez = useRef(true)

  const dibujar = useCallback(() => {
    const m = medidas.current
    if (!m || !svg.current || !trazo.current) return
    trazo.current.setAttribute("d", trazarSilueta(m, avance.current))
    svg.current.setAttribute("width", String(Math.ceil(m.ancho)))
    svg.current.setAttribute("height", String(Math.ceil(m.alto + m.altoDelMenu * AVANCE_MAXIMO)))
  }, [])

  // MEDIR. La barra cambia de alto con su forma y el menú con los permisos:
  // se vuelve a medir cada vez que cualquiera de los dos cambia de tamaño.
  // Es `useEffect` y no de layout: la barra es el padre, y React le asigna la
  // referencia después de correr los efectos de layout de los hijos. Hasta que
  // se mide, la barra se pinta sola con su fondo blanco.
  useEffect(() => {
    const laBarra = barra.current
    const elMenu = menu.current
    if (!laBarra || !elMenu) return
    const medir = () => {
      const b = laBarra.getBoundingClientRect()
      const m = elMenu.getBoundingClientRect()
      medidas.current = {
        ancho: b.width,
        alto: b.height,
        radio,
        izquierdaDelMenu: m.left - b.left,
        altoDelMenu: m.height,
      }
      dibujar()
    }
    medir()
    // Con medidas, el fondo y la sombra de la barra los pinta la silueta.
    laBarra.style.backgroundColor = "transparent"
    laBarra.style.boxShadow = "none"
    const observador = new ResizeObserver(medir)
    observador.observe(laBarra)
    observador.observe(elMenu)
    return () => {
      observador.disconnect()
      laBarra.style.backgroundColor = ""
      laBarra.style.boxShadow = ""
    }
  }, [barra, menu, radio, dibujar])

  const cortarContenido = () => {
    for (const animacion of contenido.current) animacion.cancel()
    contenido.current = []
  }

  const animarForma = (hasta: number, duracion: number, curva: (t: number) => number) => {
    forma.current = interpolar(avance.current, hasta, {
      duracion,
      curva,
      alCambiar: (valor) => {
        avance.current = valor
        dibujar()
      },
    })
    return forma.current.terminada
  }

  // ABRIR Y CERRAR. En un efecto de layout: la caja tiene que estar visible
  // antes de que el menú le pase el foco al primer renglón (abierto con teclado).
  useLayoutEffect(() => {
    const elMenu = menu.current
    if (!elMenu) return
    const lista = elMenu.querySelector<HTMLElement>('[role="menu"]')
    const estaOrden = ++orden.current
    forma.current?.cortar()
    forma.current = null

    const saltar = () => {
      cortarContenido()
      avance.current = abierto ? 1 : 0
      elMenu.style.visibility = abierto ? "visible" : "hidden"
      dibujar()
    }
    if (primeraVez.current || menosMovimiento() || !medidas.current || !lista || typeof lista.animate !== "function") {
      primeraVez.current = false
      saltar()
      return
    }

    if (abierto) {
      // La opacidad se lee antes de cortar: al cancelar el fundido de un
      // cierre a medias la lista volvería a verse entera de golpe.
      const desdeOpacidad = opacidad(lista)
      cortarContenido()
      elMenu.style.visibility = "visible"
      const desde = avance.current
      void animarForma(1, Math.max(APERTURA_MINIMA, DURACION_DE_APERTURA * (1 - desde)), CURVAS.apertura)
      contenido.current =
        desde < AVANCE_DE_APERTURA_NUEVA
          ? Array.from(lista.children).map((renglon, i) =>
              renglon.animate(
                [
                  { opacity: 0, transform: "translateY(-8px)" },
                  { opacity: 1, transform: "translateY(0)" },
                ],
                {
                  duration: DURACION_DE_LOS_ITEMS,
                  delay: DEMORA_DEL_CONTENIDO + i * ESCALON_DE_LOS_ITEMS,
                  easing: "ease-out",
                  fill: "backwards",
                },
              ),
            )
          : [
              lista.animate([{ opacity: desdeOpacidad }, { opacity: 1 }], {
                duration: 160,
                easing: CURVAS_CSS.entrada,
                fill: "forwards",
              }),
            ]
      return
    }

    // Cerrar: los renglones que venían entrando terminan debajo del fundido.
    const desde = avance.current
    contenido.current.push(
      lista.animate([{ opacity: opacidad(lista) }, { opacity: 0 }], {
        duration: DURACION_DE_LA_SALIDA,
        easing: CURVAS_CSS.cierre,
        fill: "forwards",
      }),
    )
    void (async () => {
      if (desde >= 0.99) await esperar(DEMORA_DEL_REPLIEGUE)
      if (orden.current !== estaOrden) return
      await animarForma(0, Math.max(CIERRE_MINIMO, DURACION_DE_CIERRE * Math.min(desde, 1)), CURVAS.cierre)
      if (orden.current !== estaOrden) return
      forma.current = null
      saltar()
    })()
    // `dibujar`, `menu` y los helpers son estables: sólo importa `abierto`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto])

  // Al desmontar no queda nada corriendo.
  useLayoutEffect(
    () => () => {
      orden.current++
      forma.current?.cortar()
      for (const animacion of contenido.current) animacion.cancel()
    },
    [],
  )

  return { svg, trazo }
}

"use client"

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"

import { menosMovimiento } from "@/lib/menos-movimiento"
import "./adornos.css"

/** Hacia dónde sale cada chispa, en píxeles. */
const CHISPAS: ReadonlyArray<readonly [number, number]> = [
  [0, -30], [22, -22], [30, 0], [22, 22], [0, 30], [-22, 22], [-30, 0], [-22, -22],
]
const DURACION_DEL_DESTELLO = 1200

interface EstrellaDeBelenProps {
  /** Ancho en píxeles; el alto es 1,25 veces el ancho (la cola es más larga). */
  ancho?: number
  /** Si no trae una posición (`absolute`, `fixed`…), la estrella es `relative`. */
  className?: string
  style?: CSSProperties
}

/**
 * LA ESTRELLA DE BELÉN.
 * =====================
 * Cuatro puntas con la de abajo más larga, como la que guió a los Reyes.
 * Brilla despacio y, al tocarla, suelta chispas doradas. Es un botón de verdad
 * (se llega con Tab y se activa con Enter), pero no hace nada más que brillar.
 */
export function EstrellaDeBelen({ ancho = 24, className = "", style }: EstrellaDeBelenProps) {
  const [destello, setDestello] = useState(0)
  const reloj = useRef<number | null>(null)

  useEffect(() => () => {
    if (reloj.current !== null) window.clearTimeout(reloj.current)
  }, [])

  const brillar = (e: MouseEvent<HTMLButtonElement>) => {
    // Vive al lado del logo: que el toque no navegue ni abra la búsqueda.
    e.preventDefault()
    e.stopPropagation()
    if (menosMovimiento()) return
    if (reloj.current !== null) window.clearTimeout(reloj.current)
    // Un número nuevo en cada toque remonta las chispas y la animación arranca de cero.
    setDestello((n) => n + 1)
    reloj.current = window.setTimeout(() => setDestello(0), DURACION_DEL_DESTELLO)
  }

  return (
    <button
      type="button"
      onClick={brillar}
      aria-label="Estrella de Belén"
      title="Estrella de Belén"
      className={`cursor-pointer border-0 bg-transparent p-0 ${className || "relative"}`}
      style={{ width: ancho, height: Math.round(ancho * 1.25), ...style }}
    >
      <svg className="adorno-estrella block h-full w-full" viewBox="0 0 24 30" aria-hidden="true">
        <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 30 L9.8 14.2 L0 12 L9.8 9.8 Z" fill="#E8B949" />
        <path d="M12 4 L13 11 L20 12 L13 13 L12 22 L11 13 L4 12 L11 11 Z" fill="#FFF6D8" />
      </svg>
      {destello > 0
        ? CHISPAS.map(([dx, dy], i) => (
            <svg
              key={`${destello}-${i}`}
              className="adorno-chispa"
              viewBox="0 0 10 10"
              aria-hidden="true"
              style={{ "--dx": `${dx}px`, "--dy": `${dy}px` } as CSSProperties}
            >
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#E8B949" />
            </svg>
          ))
        : null}
    </button>
  )
}

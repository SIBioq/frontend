"use client"

import "./adornos.css"

/** Una copa de champaña, de 8 × 21 en el sistema de coordenadas del dibujo. */
function Copa({ lado }: { lado: "izquierda" | "derecha" }) {
  return (
    <g className="adorno-copa" data-lado={lado}>
      <path
        d="M1.2 0.6 H6.8 L6.3 9.4 C6.1 11.2 5.1 12.2 4 12.2 C2.9 12.2 1.9 11.2 1.7 9.4 Z"
        fill="#FFFFFF"
        fillOpacity=".92"
        stroke="#8A6A1E"
        strokeWidth=".7"
      />
      <path d="M1.6 3.6 H6.4 L6.1 9.3 C5.9 10.9 5 11.7 4 11.7 C3 11.7 2.1 10.9 1.9 9.3 Z" fill="#EFC75E" />
      <circle cx="3.3" cy="7" r=".45" fill="#FFFFFF" />
      <circle cx="4.6" cy="5.4" r=".4" fill="#FFFFFF" />
      <path d="M4 12.2 V20.4 M1.8 21 H6.2" stroke="#8A6A1E" strokeWidth="1" strokeLinecap="round" />
    </g>
  )
}

interface CopasBrindandoProps {
  /** Ancho en píxeles; el alto es apenas mayor. */
  ancho?: number
  className?: string
}

/**
 * DOS COPAS QUE BRINDAN.
 * ======================
 * Chocan cada cuatro segundos y salta una chispita dorada. Sin fondo ni
 * círculo: van sueltas, con una sombrita para leerse sobre cualquier color.
 */
export function CopasBrindando({ ancho = 24, className = "" }: CopasBrindandoProps) {
  return (
    <svg
      width={ancho}
      height={Math.round(ancho * 1.08)}
      viewBox="0 0 22 24"
      aria-hidden="true"
      className={`pointer-events-none overflow-visible ${className}`}
      style={{ filter: "drop-shadow(0 1px 1.5px rgba(15,23,42,.35))" }}
    >
      <g transform="translate(1.5 1.5)">
        <Copa lado="izquierda" />
      </g>
      <g transform="translate(12.5 1.5)">
        <Copa lado="derecha" />
      </g>
      <path
        className="adorno-chispita"
        d="M11 -3 L11.7 -0.8 L14 0 L11.7 0.8 L11 3 L10.3 0.8 L8 0 L10.3 -0.8 Z"
        fill="#E8B949"
      />
    </svg>
  )
}

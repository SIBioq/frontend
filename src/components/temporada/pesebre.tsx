"use client"

import "./adornos.css"

const FIGURAS = "#1B3D6E"
const MADERA = "#C9972B"

interface PesebreProps {
  /** Alto en píxeles. El ancho sale solo: es una vez y media el alto. */
  alto: number
  conNino: boolean
  /** El haz de luz que baja de la estrella al pesebre (en el login, que es grande). */
  conHaz?: boolean
  className?: string
}

/**
 * EL PESEBRE, EN SILUETA.
 * =======================
 * María arrodillada, José de pie con su bastón y el pesebre en el medio, bajo
 * el techo del establo. Sin caras ni detalles: a 38 px de alto se tiene que
 * leer igual. La estrella no está acá: la pone quien lo usa, porque se toca.
 */
export function Pesebre({ alto, conNino, conHaz = false, className = "" }: PesebreProps) {
  return (
    <svg
      width={Math.round(alto * 1.5)}
      height={alto}
      viewBox="0 0 120 80"
      aria-hidden="true"
      className={className}
    >
      {conHaz ? <path d="M58.4 12 L53 66 H67 L61.6 12 Z" fill="#F5D27A" opacity=".28" /> : null}
      <path d="M12 36 L60 13 L108 36" fill="none" stroke={MADERA} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 32 V77 M99 32 V77 M8 77.5 H112" stroke={FIGURAS} strokeWidth="2" strokeLinecap="round" opacity=".55" />
      {/* María */}
      <path
        d="M37.2 51.5 C36.6 45.4 44.6 44.2 46.4 49.6 C47 51.6 46.4 53.6 45 55 C48.4 57.6 49.6 61.8 49 65.4 L53.6 71 C54.6 73.4 53.4 76.6 50.6 76.6 H33.4 C32.2 68.6 33 59.6 37.2 51.5 Z"
        fill={FIGURAS}
      />
      {/* José */}
      <path
        d="M76.6 41.6 C76 35.8 85.2 34.6 86.2 40.6 C86.6 43 85.6 45 84 46 C88.4 49.4 90 58 90 76.6 H73.4 C73.4 60.6 74.4 50.6 78.6 46.2 C77.4 45.2 76.8 43.6 76.6 41.6 Z"
        fill={FIGURAS}
      />
      <path d="M93.4 36.5 V76.6" stroke={FIGURAS} strokeWidth="2" strokeLinecap="round" />
      <path d="M93.4 36.5 C93.4 33.6 90.2 33.4 89.8 35.6" fill="none" stroke={FIGURAS} strokeWidth="2" strokeLinecap="round" />
      {/* El pesebre */}
      <path d="M51 66 H69 L65.4 71 H54.6 Z" fill={MADERA} />
      <path d="M53 66 L58 77 M67 66 L62 77" stroke={MADERA} strokeWidth="1.8" strokeLinecap="round" />
      {conNino ? (
        <g>
          <circle cx="60" cy="63.4" r="7" fill="#F5D27A" opacity=".55" style={{ filter: "blur(2.5px)" }} />
          <ellipse cx="60" cy="64.2" rx="5.6" ry="2.4" fill="#FFFDF5" />
          <circle cx="64.4" cy="63.4" r="1.6" fill="#FFFDF5" />
        </g>
      ) : null}
    </svg>
  )
}

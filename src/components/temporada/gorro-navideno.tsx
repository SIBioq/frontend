"use client"

import { useId } from "react"

/**
 * EL GORRITO, PUESTO.
 * ===================
 * Se dibuja sobre un avatar de 32 px: el ala le tapa la frente y le hace
 * sombra, y la punta cae al costado con el pompón. Las coordenadas son las del
 * avatar a escala: el círculo de la cabeza está en (20, 29) con radio 16.
 */
export function GorroNavideno() {
  // Los degradados necesitan ids únicos: puede haber más de un avatar en pantalla.
  const id = useId().replace(/:/g, "")
  const tela = `tela-${id}`
  const pliegue = `pliegue-${id}`
  const piel = `piel-${id}`
  const pompon = `pompon-${id}`
  const cabeza = `cabeza-${id}`

  return (
    <svg
      width="44"
      height="46"
      viewBox="0 0 44 46"
      aria-hidden="true"
      className="pointer-events-none absolute -left-1 -top-[13px]"
    >
      <defs>
        <clipPath id={cabeza}>
          <circle cx="20" cy="29" r="16" />
        </clipPath>
        <linearGradient id={tela} x1="0" y1="0" x2="1" y2=".6">
          <stop offset="0" stopColor="#D8323F" />
          <stop offset=".55" stopColor="#B21E2C" />
          <stop offset="1" stopColor="#7E1220" />
        </linearGradient>
        <linearGradient id={pliegue} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6B0F1B" stopOpacity="0" />
          <stop offset="1" stopColor="#6B0F1B" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id={piel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".6" stopColor="#F1F3F7" />
          <stop offset="1" stopColor="#D3D8E1" />
        </linearGradient>
        <radialGradient id={pompon} cx=".38" cy=".35" r=".7">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".7" stopColor="#EEF0F4" />
          <stop offset="1" stopColor="#C9CFD9" />
        </radialGradient>
      </defs>
      {/* La sombra del ala sobre la cabeza, recortada al círculo del avatar. */}
      <g clipPath={`url(#${cabeza})`}>
        <ellipse cx="19" cy="21.5" rx="17" ry="4.2" fill="#0B1B33" opacity=".45" style={{ filter: "blur(1.6px)" }} />
      </g>
      <path
        d="M5.2 17.2 C6.4 8.6 12.6 2.6 21.4 2.2 C29.4 1.8 35.6 5.4 38.4 12.4 C39.6 15.6 39.8 19.4 39 23.2 C37.4 19.2 35 16.6 32 15.8 C30 15.6 28.6 16.4 28.2 18.2 Z"
        fill={`url(#${tela})`}
      />
      <path
        d="M28.2 18.2 C28.6 16.4 30 15.6 32 15.8 C35 16.6 37.4 19.2 39 23.2 C36.6 20.6 33.4 18.4 28.2 18.2 Z"
        fill={`url(#${pliegue})`}
      />
      <path d="M9 14.6 C10.6 9 14.8 5.4 20.4 4.6" fill="none" stroke="#FFFFFF" strokeOpacity=".32" strokeWidth="1.3" strokeLinecap="round" />
      {/* El ala de piel, con el borde esponjoso. */}
      <path
        d="M3.4 19.2 C3 16.8 4.6 15.4 6.6 15.6 C8 14.6 9.8 14.8 11 15.6 C12.4 14.8 14.2 14.8 15.4 15.6 C16.8 14.8 18.6 14.8 19.8 15.6 C21.2 14.8 23 14.8 24.2 15.6 C25.6 14.8 27.4 14.8 28.6 15.6 C30.4 15.2 32.2 16.6 31.8 18.8 C32.8 20.6 31.8 22.6 29.8 22.6 C28.6 23.4 26.8 23.4 25.6 22.6 C24.2 23.4 22.4 23.4 21.2 22.6 C19.8 23.4 18 23.4 16.8 22.6 C15.4 23.4 13.6 23.4 12.4 22.6 C11 23.4 9.2 23.4 8 22.6 C5.8 23.2 3.4 21.8 3.4 19.2 Z"
        fill={`url(#${piel})`}
        stroke="#C3C9D3"
        strokeWidth=".35"
      />
      <path d="M7 18.2 C12 17.4 22 17.2 28.6 18" fill="none" stroke="#FFFFFF" strokeWidth=".9" strokeLinecap="round" opacity=".9" />
      <circle cx="39.2" cy="25.6" r="3.9" fill={`url(#${pompon})`} stroke="#C3C9D3" strokeWidth=".35" />
      <circle cx="38.2" cy="24.4" r="1.1" fill="#FFFFFF" opacity=".9" />
    </svg>
  )
}

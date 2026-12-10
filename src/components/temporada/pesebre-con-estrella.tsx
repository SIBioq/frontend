"use client"

import { useTemporada } from "@/contexts/temporada-context"
import { EstrellaDeBelen } from "./estrella-de-belen"
import { Pesebre } from "./pesebre"

interface PesebreConEstrellaProps {
  alto: number
  conHaz?: boolean
  className?: string
}

/** Ancho de la estrella según el alto del pesebre: más chica en el login, que es grande. */
const anchoDeLaEstrella = (alto: number) => Math.round(Math.min(24, Math.max(16, alto * 0.3)))

/**
 * El pesebre con la estrella encima del techo. Sólo se dibuja si hay una
 * temporada con los adornos prendidos; si no, no ocupa lugar.
 */
export function PesebreConEstrella({ alto, conHaz = false, className = "" }: PesebreConEstrellaProps) {
  const { adornos, hayNinoEnElPesebre } = useTemporada()
  if (!adornos) return null

  const ancho = anchoDeLaEstrella(alto)
  // La punta del techo está en x = 60 de 120 e y = 13 de 80: la cola de la
  // estrella apoya justo ahí.
  const centro = Math.round(alto * 0.75)
  const punta = Math.round((alto * 13) / 80)
  const altoDeLaEstrella = Math.round(ancho * 1.25)

  return (
    <span className={`relative inline-flex flex-shrink-0 ${className}`}>
      <Pesebre alto={alto} conNino={hayNinoEnElPesebre} conHaz={conHaz} />
      <EstrellaDeBelen
        ancho={ancho}
        className="absolute"
        style={{ left: centro - ancho / 2, top: punta - altoDeLaEstrella * 0.8 }}
      />
    </span>
  )
}

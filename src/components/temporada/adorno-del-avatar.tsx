"use client"

import type { ComponentType } from "react"

import { useTemporada } from "@/contexts/temporada-context"
import type { AdornoDelAvatar as TipoDeAdorno } from "@/lib/temporadas"
import { CopasBrindando } from "./copas-brindando"
import { GorroNavideno } from "./gorro-navideno"

/** Las copas van abajo a la izquierda del avatar, apoyadas. */
function CopasDelAvatar() {
  return (
    <span className="pointer-events-none absolute -bottom-[9px] -left-[13px] flex">
      <CopasBrindando ancho={24} />
    </span>
  )
}

/** Qué se dibuja para cada adorno. Un adorno nuevo es una línea más acá. */
const DIBUJOS: Record<TipoDeAdorno, ComponentType> = {
  gorro: GorroNavideno,
  copas: CopasDelAvatar,
}

/**
 * Lo que lleva puesto el avatar en la temporada. Va adentro de un contenedor
 * `relative` del tamaño del avatar; fuera de temporada no dibuja nada.
 */
export function AdornoDelAvatar() {
  const { adornos } = useTemporada()
  if (!adornos) return null
  const Dibujo = DIBUJOS[adornos.adornoDelAvatar]
  return <Dibujo />
}

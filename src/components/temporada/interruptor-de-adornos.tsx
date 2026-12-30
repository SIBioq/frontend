"use client"

import { Sparkles } from "lucide-react"

import { useTemporada } from "@/contexts/temporada-context"

interface InterruptorDeAdornosProps {
  className?: string
  onDone?: () => void
}

/**
 * Prende y apaga los adornos de temporada desde el menú de usuario. Sólo
 * aparece cuando hay una temporada corriendo. La preferencia es de esta PC.
 */
export function InterruptorDeAdornos({ className = "", onDone }: InterruptorDeAdornosProps) {
  const { temporada, adornosEncendidos, alternarAdornos } = useTemporada()
  if (!temporada) return null

  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={adornosEncendidos}
      data-item=""
      onClick={() => {
        alternarAdornos()
        onDone?.()
      }}
      className={className}
    >
      <Sparkles className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      <span>{adornosEncendidos ? "Quitar adornos" : "Poner adornos"}</span>
    </button>
  )
}

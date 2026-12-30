"use client"

import { useLayoutEffect, useState, type RefObject } from "react"

import { useTemporada } from "@/contexts/temporada-context"
import { trazarLuces } from "./geometria-de-las-luces"
import "./adornos.css"

interface Medidas {
  izquierda: number
  arriba: number
  ancho: number
  alto: number
  radio: number
}

interface LucesDelPanelProps {
  /** El panel que se adorna. Las luces se dibujan en su contenedor, encima de su borde. */
  panel: RefObject<HTMLElement | null>
  /** Se apagan cuando el panel se va (al iniciar sesión se convierte en la barra). */
  visibles: boolean
}

const CABLE = "#2F4A3A"
const ZOCALO = "#3B4A3F"

/**
 * LOS FOQUITOS DEL LOGIN.
 * =======================
 * Un solo cable que abraza el borde del panel blanco, esquinas incluidas. El
 * panel tiene `overflow-hidden`, así que las luces no pueden ir adentro: se
 * dibujan en el contenedor, en el mismo lugar, y se miden con un
 * ResizeObserver porque el panel cambia de alto al pasar entre sus pasos.
 *
 * Aparecen cuando el panel ya bajó (la entrada dura dos segundos) y se apagan
 * de golpe cuando el ingreso sale bien.
 */
export function LucesDelPanel({ panel, visibles }: LucesDelPanelProps) {
  const { adornos } = useTemporada()
  const [medidas, setMedidas] = useState<Medidas | null>(null)

  useLayoutEffect(() => {
    const elemento = panel.current
    if (!elemento || !adornos) return
    const medir = () =>
      setMedidas({
        izquierda: elemento.offsetLeft,
        arriba: elemento.offsetTop,
        ancho: elemento.offsetWidth,
        alto: elemento.offsetHeight,
        radio: Number.parseFloat(getComputedStyle(elemento).borderBottomLeftRadius) || 0,
      })
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [panel, adornos])

  if (!adornos || !medidas) return null

  const { cable, focos } = trazarLuces(medidas.ancho, medidas.alto, medidas.radio)
  const colores = adornos.coloresDeLasLuces

  return (
    <svg
      aria-hidden="true"
      width={medidas.ancho}
      height={medidas.alto}
      viewBox={`0 0 ${medidas.ancho} ${medidas.alto}`}
      className={`pointer-events-none absolute z-20 overflow-visible transition-opacity ${
        visibles ? "opacity-100 delay-1000 duration-700" : "opacity-0 duration-150"
      }`}
      style={{ left: medidas.izquierda, top: medidas.arriba }}
    >
      <path d={cable} fill="none" stroke={CABLE} strokeWidth="1.2" strokeLinejoin="round" />
      {focos.map(({ x, y, angulo }, i) => {
        const color = colores[i % colores.length]
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${angulo})`}>
            <ellipse
              className="adorno-foco"
              data-turno={i % 4}
              cx="0"
              cy="8"
              rx="5.6"
              ry="7"
              fill={color}
              style={{ filter: "blur(3px)" }}
            />
            <rect x="-1.9" y="-0.6" width="3.8" height="3.6" rx="0.9" fill={ZOCALO} />
            <ellipse cx="0" cy="7.6" rx="3.3" ry="4.8" fill={color} />
            <ellipse cx="-1.1" cy="6.2" rx=".9" ry="1.8" fill="#FFFFFF" opacity=".6" />
          </g>
        )
      })}
    </svg>
  )
}

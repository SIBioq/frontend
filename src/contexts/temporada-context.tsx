"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

import { usePersistedState } from "@/hooks/use-persisted-state"
import { calendarioDeTemporadas, type Temporada } from "@/lib/temporadas"

/**
 * LA TEMPORADA DE FIESTAS, PARA TODA LA APP.
 * ==========================================
 * Mira la fecha de la PC una vez por minuto (así el Niño aparece en el pesebre
 * a la medianoche del 24 sin recargar) y le pregunta al calendario qué
 * temporada corre. Los adornos se pueden apagar desde el menú de usuario: la
 * preferencia queda guardada en esta PC.
 *
 * Para probar fuera de fecha, en desarrollo: `?temporada=navidad`,
 * `?temporada=anio-nuevo` o `?temporada=ninguna` en la URL. Queda puesto hasta
 * cerrar la pestaña.
 */

interface ValorDeLaTemporada {
  /** La temporada que corre hoy, aunque el usuario haya apagado los adornos. */
  temporada: Temporada | null
  /** La temporada a dibujar: `null` si no hay fiestas o si se apagaron los adornos. */
  adornos: Temporada | null
  hayNinoEnElPesebre: boolean
  adornosEncendidos: boolean
  alternarAdornos: () => void
}

const ContextoDeTemporada = createContext<ValorDeLaTemporada | null>(null)

const CADA_MINUTO = 60_000
const CLAVE_DE_PRUEBA = "temporada-de-prueba"

/** La temporada forzada para probar, sólo en desarrollo. `undefined`: sin forzar. */
const temporadaDePrueba = (): Temporada | null | undefined => {
  if (!import.meta.env.DEV || typeof window === "undefined") return undefined
  const deLaUrl = new URLSearchParams(window.location.search).get("temporada")
  if (deLaUrl) sessionStorage.setItem(CLAVE_DE_PRUEBA, deLaUrl)
  const clave = deLaUrl ?? sessionStorage.getItem(CLAVE_DE_PRUEBA)
  if (!clave) return undefined
  return clave === "ninguna" ? null : (calendarioDeTemporadas.porClave(clave) ?? undefined)
}

const useFechaQueAvanza = (): Date => {
  const [fecha, setFecha] = useState(() => new Date())
  useEffect(() => {
    const reloj = window.setInterval(() => setFecha(new Date()), CADA_MINUTO)
    return () => window.clearInterval(reloj)
  }, [])
  return fecha
}

export function TemporadaProvider({ children }: { children: ReactNode }) {
  const fecha = useFechaQueAvanza()
  const [adornosEncendidos, setAdornosEncendidos] = usePersistedState("adornos-de-temporada", true)
  const [forzada] = useState(temporadaDePrueba)

  const alternarAdornos = useCallback(() => setAdornosEncendidos((antes) => !antes), [setAdornosEncendidos])

  const valor = useMemo<ValorDeLaTemporada>(() => {
    const temporada = forzada === undefined ? calendarioDeTemporadas.vigente(fecha) : forzada
    const adornos = adornosEncendidos ? temporada : null
    return {
      temporada,
      adornos,
      hayNinoEnElPesebre: adornos?.hayNinoEnElPesebre(fecha) ?? false,
      adornosEncendidos,
      alternarAdornos,
    }
  }, [fecha, forzada, adornosEncendidos, alternarAdornos])

  return <ContextoDeTemporada.Provider value={valor}>{children}</ContextoDeTemporada.Provider>
}

export function useTemporada(): ValorDeLaTemporada {
  const valor = useContext(ContextoDeTemporada)
  if (!valor) throw new Error("useTemporada se usa adentro de <TemporadaProvider>")
  return valor
}

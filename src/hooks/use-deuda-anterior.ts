import { useCallback, useEffect, useRef, useState } from "react"

import { PROTOCOL_ENDPOINTS } from "@/config/api"
import { useApi } from "@/hooks/use-api"

export type ProtocoloConDeuda = {
  id: number
  created_at: string
  /** Decimal de la API, como texto: "1000.50". */
  debe: string
}

export type DeudaAnterior = {
  total: string
  protocolos: ProtocoloConDeuda[]
}

/**
 * Qué debe el paciente de protocolos anteriores.
 *
 * Se vuelve a preguntar al volver a la pestaña: el protocolo se abre en otra,
 * se cobra ahí, y el aviso no puede seguir diciendo que debe.
 */
export function useDeudaAnterior(patientId: number) {
  const { apiRequest } = useApi()
  const [deuda, setDeuda] = useState<DeudaAnterior | null>(null)
  const [fallo, setFallo] = useState(false)
  const [consultando, setConsultando] = useState(false)
  // Sólo vale la última consulta: una respuesta vieja no pisa a la nueva, ni
  // muestra la deuda de un paciente sobre la ficha de otro.
  const ultima = useRef(0)

  const consultar = useCallback(async () => {
    const esta = ++ultima.current
    setConsultando(true)
    try {
      const response = await apiRequest(PROTOCOL_ENDPOINTS.DEUDA_ANTERIOR(patientId))
      if (!response.ok) throw new Error("No se pudo consultar la deuda")
      const datos: DeudaAnterior = await response.json()
      if (esta !== ultima.current) return
      setDeuda(datos)
      setFallo(false)
    } catch {
      if (esta !== ultima.current) return
      setDeuda(null)
      setFallo(true)
    } finally {
      if (esta === ultima.current) setConsultando(false)
    }
  }, [apiRequest, patientId])

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") void consultar()
    }

    void consultar()
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      ultima.current += 1
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [consultar])

  return { deuda, fallo, consultando, reintentar: consultar }
}

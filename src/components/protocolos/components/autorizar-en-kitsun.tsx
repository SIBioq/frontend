"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ExternalLink, Loader2 } from "lucide-react"

import { Button } from "../../ui/button"
import { useApi } from "@/hooks/use-api"
import { PROTOCOL_ENDPOINTS, TOAST_DURATION } from "@/config/api"
import { getErrorMessage, readApiError } from "@/lib/api-error"
import {
  escucharLaExtension,
  pedirAutorizacion,
  versionDeLaExtension,
  type PedidoKitsun,
} from "@/lib/puente-kitsun"
import type { ProtocolDetailResponse } from "./protocol-card"

/** Si la extensión no acusa recibo en este tiempo, no está escuchando. */
const ESPERA_DEL_ACUSE_MS = 4000

type Paso = "libre" | "pidiendo" | "en-kitsun" | "guardando"

interface AutorizarEnKitsunProps {
  protocolId: number
  /** Con el protocolo como quedó después de registrar lo que autorizó Kitsun. */
  onAutorizado: (protocolo: ProtocolDetailResponse) => void
}

/**
 * «Autorizar en Kitsun»: le pasa el protocolo a la extensión de Chrome, que
 * completa Kitsun en su pestaña, y registra acá lo que vuelve.
 *
 * La secretaria completa el token y lo que el ingreso no tiene en la ventanita
 * de la extensión, del lado de Kitsun. Esta parte sólo espera.
 */
export function AutorizarEnKitsun({ protocolId, onAutorizado }: AutorizarEnKitsunProps) {
  const { apiRequest } = useApi()
  const [extension, setExtension] = useState<string | null>(() => versionDeLaExtension())
  const [paso, setPaso] = useState<Paso>("libre")
  const acuse = useRef<number | null>(null)
  // El listener se arma una sola vez; lo que cambia se lee de acá.
  const vivo = useRef({ paso, onAutorizado, apiRequest })
  useEffect(() => {
    vivo.current = { paso, onAutorizado, apiRequest }
  }, [paso, onAutorizado, apiRequest])

  useEffect(() => {
    const cortarAcuse = () => {
      if (acuse.current !== null) window.clearTimeout(acuse.current)
      acuse.current = null
    }

    const quitar = escucharLaExtension(async (mensaje) => {
      if (mensaje.tipo === "lista") {
        setExtension(mensaje.version)
        return
      }
      if (mensaje.protocolo !== protocolId) return

      if (mensaje.tipo === "recibido") {
        cortarAcuse()
        return
      }
      if (mensaje.tipo === "cancelado") {
        cortarAcuse()
        setPaso("libre")
        toast.info("Se canceló la autorización en Kitsun.", { duration: TOAST_DURATION })
        return
      }
      if (mensaje.tipo === "error") {
        cortarAcuse()
        setPaso("libre")
        toast.error(mensaje.mensaje || "Kitsun no autorizó la orden.", { duration: TOAST_DURATION })
        return
      }

      // "resultado": se registra con la sesión de la página, no la de la extensión.
      if (vivo.current.paso === "guardando") return
      cortarAcuse()
      setPaso("guardando")
      try {
        const respuesta = await vivo.current.apiRequest(PROTOCOL_ENDPOINTS.KITSUN_AUTORIZACION(protocolId), {
          method: "POST",
          body: mensaje.resultado,
        })
        if (!respuesta.ok) {
          throw new Error(await readApiError(respuesta, "No se pudo registrar lo que autorizó Kitsun"))
        }
        const datos: {
          resumen: { autorizados: number[]; particulares: number[] }
          protocolo: ProtocolDetailResponse
        } = await respuesta.json()
        vivo.current.onAutorizado(datos.protocolo)
        const { autorizados, particulares } = datos.resumen
        toast.success(
          particulares.length
            ? `Kitsun autorizó ${autorizados.length} y ${particulares.length} quedan particulares.`
            : `Kitsun autorizó ${autorizados.length === 1 ? "el análisis" : `los ${autorizados.length} análisis`}.`,
          { duration: TOAST_DURATION },
        )
      } catch (error) {
        toast.error(getErrorMessage(error, "No se pudo registrar lo que autorizó Kitsun"), {
          duration: TOAST_DURATION,
          description: "Quedó autorizada en Kitsun: cargala a mano con el número de autorización.",
        })
      } finally {
        setPaso("libre")
      }
    })

    return () => {
      quitar()
      cortarAcuse()
    }
  }, [protocolId])

  const autorizar = async () => {
    setPaso("pidiendo")
    try {
      const respuesta = await apiRequest(PROTOCOL_ENDPOINTS.KITSUN_PEDIDO(protocolId))
      if (!respuesta.ok) {
        throw new Error(await readApiError(respuesta, "No se pudo preparar el pedido para Kitsun"))
      }
      const pedido: PedidoKitsun = await respuesta.json()
      if (!pedido.practicas.some((p) => !p.lo_agrega_kitsun)) {
        throw new Error("Este protocolo no tiene análisis del nomenclador para autorizar en Kitsun.")
      }
      setPaso("en-kitsun")
      pedirAutorizacion(pedido)
      acuse.current = window.setTimeout(() => {
        acuse.current = null
        setPaso("libre")
        toast.error("La extensión de Kitsun no respondió. Recargá esta página y probá de nuevo.", {
          duration: TOAST_DURATION,
        })
      }, ESPERA_DEL_ACUSE_MS)
    } catch (error) {
      setPaso("libre")
      toast.error(getErrorMessage(error, "No se pudo preparar el pedido para Kitsun"), { duration: TOAST_DURATION })
    }
  }

  if (!extension) {
    return (
      <p className="py-1 text-xs text-gray-500">
        Para autorizar en Kitsun desde acá hace falta la extensión de SIBIOQ en Chrome.
      </p>
    )
  }

  if (paso === "en-kitsun" || paso === "guardando") {
    return (
      <div className="mt-1 flex items-start gap-2 rounded-lg bg-blue-50 p-2.5 text-xs text-[#204983]">
        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
        <div className="min-w-0 flex-1">
          {paso === "guardando"
            ? "Guardando lo que autorizó Kitsun…"
            : "Completá el token y los datos que faltan en la pestaña de Kitsun."}
        </div>
        {paso === "en-kitsun" && (
          <button
            type="button"
            className="shrink-0 font-medium underline-offset-2 hover:underline"
            onClick={() => setPaso("libre")}
          >
            Dejar
          </button>
        )}
      </div>
    )
  }

  return (
    <Button
      size="sm"
      variant="outline"
      className="mt-1 w-full text-[#204983]"
      onClick={autorizar}
      disabled={paso === "pidiendo"}
    >
      {paso === "pidiendo" ? (
        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
      ) : (
        <ExternalLink className="mr-1.5 h-4 w-4" />
      )}
      Autorizar en Kitsun
    </Button>
  )
}

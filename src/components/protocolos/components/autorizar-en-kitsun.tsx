"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ExternalLink, Loader2, Smartphone } from "lucide-react"

import { Button } from "../../ui/button"
import { useApi } from "@/hooks/use-api"
import { MEDICAL_ENDPOINTS, PROTOCOL_ENDPOINTS, TOAST_DURATION } from "@/config/api"
import { getErrorMessage, readApiError } from "@/lib/api-error"
import {
  escucharLaExtension,
  esTelefono,
  pedirAutorizacion,
  versionAlMenos,
  versionDeLaExtension,
  VERSION_CON_PASE,
  type ClaveKitsun,
  type PaseKitsun,
  type PedidoKitsun,
  type ResultadoKitsun,
} from "@/lib/puente-kitsun"
import type { ProtocolDetailResponse } from "./protocol-card"

/** Si la extensión no acusa recibo en este tiempo, no está escuchando. */
const ESPERA_DEL_ACUSE_MS = 4000

type Paso = "libre" | "pidiendo" | "en-kitsun" | "guardando"

interface BotonKitsunProps {
  /** Une el pedido con su resultado: el número del protocolo o `ingreso-…`. */
  clave: ClaveKitsun
  /** Arma el pedido; si tira un error, se muestra y no se manda nada. */
  armarPedido: () => Promise<PedidoKitsun>
  /** Qué hacer con lo que autorizó Kitsun. Si tira un error, se muestra. */
  alVolver: (resultado: ResultadoKitsun, pedido: PedidoKitsun) => Promise<void>
  /**
   * `true` mientras se espera a Kitsun. Quien lo contiene no se tiene que
   * desmontar en ese rato: el resultado vuelve a este componente, y si no está
   * se pierde.
   */
  onOcupado?: (ocupado: boolean) => void
  /** La versión de la extensión que hace falta, si no alcanza cualquiera. */
  versionMinima?: string
  disabled?: boolean
  className?: string
}

/**
 * «Autorizar en Kitsun»: le pasa un pedido a la extensión de Chrome, que
 * completa Kitsun en su pestaña, y le entrega a `alVolver` lo que vuelve.
 *
 * La secretaria completa el token y lo que el ingreso no tiene en la ventanita
 * de la extensión, del lado de Kitsun. Esta parte sólo espera.
 */
export function BotonKitsun({
  clave,
  armarPedido,
  alVolver,
  onOcupado,
  versionMinima,
  disabled,
  className,
}: BotonKitsunProps) {
  const { apiRequest } = useApi()
  const [extension, setExtension] = useState<string | null>(() => versionDeLaExtension())
  const [telefono] = useState(esTelefono)
  const [paso, setPaso] = useState<Paso>("libre")
  const acuse = useRef<number | null>(null)
  const pedidoEnCurso = useRef<PedidoKitsun | null>(null)
  // El pase de un solo uso para que la extensión entre sola a Kitsun. Se
  // manda una vez; «Abrir Kitsun» pide otro.
  const pase = useRef<PaseKitsun | null>(null)
  // El listener se arma una sola vez por clave; lo que cambia se lee de acá.
  const vivo = useRef({ paso, alVolver })
  useEffect(() => {
    vivo.current = { paso, alVolver }
  }, [paso, alVolver])

  const ocupado = paso === "en-kitsun" || paso === "guardando"
  // El «false» va en la limpieza: en el ingreso, lo que vuelve de Kitsun
  // reemplaza este botón por el resumen, y se desmonta todavía guardando. Sin
  // esto el ingreso se quedaba esperando a Kitsun para siempre.
  useEffect(() => {
    if (!ocupado) return
    onOcupado?.(true)
    return () => onOcupado?.(false)
  }, [ocupado, onOcupado])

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
      if (mensaje.protocolo !== clave) return

      if (mensaje.tipo === "recibido") {
        cortarAcuse()
        return
      }
      if (mensaje.tipo === "cancelado") {
        cortarAcuse()
        pase.current = null
        setPaso("libre")
        toast.info("Se canceló la autorización en Kitsun.", { duration: TOAST_DURATION })
        return
      }
      if (mensaje.tipo === "error") {
        cortarAcuse()
        pase.current = null
        setPaso("libre")
        toast.error(mensaje.mensaje || "Kitsun no autorizó la orden.", { duration: TOAST_DURATION })
        return
      }

      if (vivo.current.paso === "guardando" || !pedidoEnCurso.current) return
      cortarAcuse()
      setPaso("guardando")
      try {
        await vivo.current.alVolver(mensaje.resultado, pedidoEnCurso.current)
      } catch (error) {
        toast.error(getErrorMessage(error, "No se pudo registrar lo que autorizó Kitsun"), {
          duration: TOAST_DURATION,
          description: `Quedó autorizada en Kitsun (N° ${mensaje.resultado.nro_autorizacion}): cargala a mano.`,
        })
      } finally {
        pedidoEnCurso.current = null
        pase.current = null
        setPaso("libre")
      }
    })

    return () => {
      quitar()
      cortarAcuse()
    }
  }, [clave])

  /** Le pasa el pedido a la extensión; si no acusa recibo, no está escuchando. */
  const mandar = (pedido: PedidoKitsun) => {
    if (acuse.current !== null) window.clearTimeout(acuse.current)
    pedirAutorizacion(pedido, pase.current)
    pase.current = null
    acuse.current = window.setTimeout(() => {
      acuse.current = null
      pedidoEnCurso.current = null
      pase.current = null
      setPaso("libre")
      toast.error("La extensión de Kitsun no respondió. Recargá esta página y probá de nuevo.", {
        duration: TOAST_DURATION,
      })
    }, ESPERA_DEL_ACUSE_MS)
  }

  /**
   * Un pase para que la extensión entre sola a Kitsun con la cuenta del
   * laboratorio, si está cargada y la extensión lo sabe canjear. El usuario y
   * la clave nunca pasan por esta página. Sin pase se sigue igual: se inicia
   * sesión a mano.
   */
  const traerPase = async (): Promise<PaseKitsun | null> => {
    if (!extension || !versionAlMenos(extension, VERSION_CON_PASE)) return null
    try {
      const respuesta = await apiRequest(MEDICAL_ENDPOINTS.PASE_DE_AUTORIZACION("kitsun"), { method: "POST" })
      if (!respuesta.ok) return null
      const datos: { pase: string | null } = await respuesta.json()
      return datos.pase ? { valor: datos.pase, canje: MEDICAL_ENDPOINTS.CANJE_DE_AUTORIZACION("kitsun") } : null
    } catch {
      return null
    }
  }

  const autorizar = async () => {
    setPaso("pidiendo")
    try {
      const pedido = { ...(await armarPedido()), protocolo: clave }
      if (!pedido.practicas.some((p) => !p.lo_agrega_kitsun)) {
        throw new Error("No hay análisis del nomenclador para autorizar en Kitsun.")
      }
      pase.current = await traerPase()
      pedidoEnCurso.current = pedido
      setPaso("en-kitsun")
      mandar(pedido)
    } catch (error) {
      setPaso("libre")
      toast.error(getErrorMessage(error, "No se pudo preparar el pedido para Kitsun"), { duration: TOAST_DURATION })
    }
  }

  if (telefono) {
    return (
      <p className="flex items-start gap-1.5 py-1 text-xs text-gray-600">
        <Smartphone className="mt-px h-3.5 w-3.5 shrink-0" />
        Desde el teléfono no es posible autorizar en Kitsun: hace falta la PC, con Chrome y la extensión de Labsalud.
      </p>
    )
  }

  if (!extension) {
    return (
      <p className="py-1 text-xs text-gray-500">
        Para autorizar en Kitsun desde acá hace falta la extensión de Labsalud en Chrome.
      </p>
    )
  }

  if (versionMinima && !versionAlMenos(extension, versionMinima)) {
    return (
      <p className="py-1 text-xs text-gray-500">
        Para autorizar en Kitsun desde acá hay que actualizar la extensión de Labsalud (tiene la {extension}, hace falta
        la {versionMinima}).
      </p>
    )
  }

  if (ocupado) {
    return (
      <div className="mt-1 flex items-start gap-2 rounded-lg bg-blue-50 p-2.5 text-xs text-[#204983]">
        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
        <div className="min-w-0 flex-1">
          {paso === "guardando"
            ? "Guardando lo que autorizó Kitsun…"
            : "Completá el token y los datos que faltan en la pestaña de Kitsun."}
        </div>
        {paso === "en-kitsun" && (
          <div className="flex shrink-0 gap-3">
            {/* Por si se cerró la pestaña de Kitsun o el panel no apareció
                (por ejemplo, después de iniciar sesión): la vuelve a abrir con
                el mismo pedido. */}
            <button
              type="button"
              className="font-medium underline-offset-2 hover:underline"
              onClick={async () => {
                if (!pedidoEnCurso.current) return
                pase.current = await traerPase()
                if (pedidoEnCurso.current) mandar(pedidoEnCurso.current)
              }}
            >
              Abrir Kitsun
            </button>
            <button
              type="button"
              className="font-medium underline-offset-2 hover:underline"
              onClick={() => {
                pedidoEnCurso.current = null
                pase.current = null
                setPaso("libre")
              }}
            >
              Dejar
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={className ?? "mt-1 w-full text-[#204983]"}
      onClick={autorizar}
      disabled={disabled || paso === "pidiendo"}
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

interface AutorizarEnKitsunProps {
  protocolId: number
  /** Con el protocolo como quedó después de registrar lo que autorizó Kitsun. */
  onAutorizado: (protocolo: ProtocolDetailResponse) => void
}

/** Desde un protocolo ya creado: lo que vuelve se registra en el backend. */
export function AutorizarEnKitsun({ protocolId, onAutorizado }: AutorizarEnKitsunProps) {
  const { apiRequest } = useApi()

  const armarPedido = useCallback(async () => {
    const respuesta = await apiRequest(PROTOCOL_ENDPOINTS.KITSUN_PEDIDO(protocolId))
    if (!respuesta.ok) {
      throw new Error(await readApiError(respuesta, "No se pudo preparar el pedido para Kitsun"))
    }
    return (await respuesta.json()) as PedidoKitsun
  }, [apiRequest, protocolId])

  // Se registra con la sesión de la página, no la de la extensión.
  const alVolver = useCallback(
    async (resultado: ResultadoKitsun) => {
      const respuesta = await apiRequest(PROTOCOL_ENDPOINTS.KITSUN_AUTORIZACION(protocolId), {
        method: "POST",
        body: resultado,
      })
      if (!respuesta.ok) {
        throw new Error(await readApiError(respuesta, "No se pudo registrar lo que autorizó Kitsun"))
      }
      const datos: {
        resumen: { autorizados: number[]; particulares: number[] }
        protocolo: ProtocolDetailResponse
      } = await respuesta.json()
      onAutorizado(datos.protocolo)
      const { autorizados, particulares } = datos.resumen
      toast.success(
        particulares.length
          ? `Kitsun autorizó ${autorizados.length} y ${particulares.length} quedan particulares.`
          : `Kitsun autorizó ${autorizados.length === 1 ? "el análisis" : `los ${autorizados.length} análisis`}.`,
        { duration: TOAST_DURATION },
      )
    },
    [apiRequest, protocolId, onAutorizado],
  )

  return <BotonKitsun clave={protocolId} armarPedido={armarPedido} alVolver={alVolver} />
}

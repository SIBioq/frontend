"use client"

import { useState } from "react"
import { CheckCircle2, ShieldCheck } from "lucide-react"

import { BotonKitsun } from "../../protocolos/components/autorizar-en-kitsun"
import { VERSION_PARA_EL_INGRESO, type PedidoKitsun, type ResultadoKitsun } from "@/lib/puente-kitsun"

/** Lo que autorizó Kitsun antes de crear el protocolo, con el pedido que lo explica. */
export interface AutorizacionDelIngreso {
  pedido: PedidoKitsun
  resultado: ResultadoKitsun
}

interface KitsunDelIngresoProps {
  autorizacion: AutorizacionDelIngreso | null
  /** Lo que falta en el formulario para poder pedir, o null si está todo. */
  falta: string | null
  armarPedido: () => Promise<PedidoKitsun>
  alVolver: (resultado: ResultadoKitsun, pedido: PedidoKitsun) => Promise<void>
  onOcupado: (ocupado: boolean) => void
  onQuitar: () => void
}

/**
 * «Autorizar en Kitsun» en el ingreso, antes de crear el protocolo.
 *
 * Va debajo de la tabla porque lo que vuelve la tilda: autorizado lo que
 * Kitsun autorizó, particular lo que rechazó. Los tildes quedan editables; lo
 * que se crea es lo que diga la tabla.
 */
export function KitsunDelIngreso({
  autorizacion,
  falta,
  armarPedido,
  alVolver,
  onOcupado,
  onQuitar,
}: KitsunDelIngresoProps) {
  // Una clave por formulario: une este pedido con su resultado en la extensión.
  const [clave] = useState(() => `ingreso-${crypto.randomUUID()}` as const)

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5 text-[#204983]" />
        <h3 className="text-base sm:text-lg font-semibold text-[#204983]">Autorización en Kitsun</h3>
      </div>
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 space-y-2">
        {autorizacion ? (
          <Resumen autorizacion={autorizacion} onQuitar={onQuitar} />
        ) : (
          <>
            <p className="text-xs text-blue-800">
              Manda la obra social, el afiliado, el médico y los análisis a Kitsun. Lo que autorice queda tildado en la
              tabla.
            </p>
            <BotonKitsun
              clave={clave}
              armarPedido={armarPedido}
              alVolver={alVolver}
              onOcupado={onOcupado}
              versionMinima={VERSION_PARA_EL_INGRESO}
              disabled={falta !== null}
              className="w-full bg-white text-[#204983]"
            />
            {falta && <p className="text-xs text-gray-600">Para autorizar falta {falta}.</p>}
          </>
        )}
      </div>
    </div>
  )
}

function Resumen({ autorizacion, onQuitar }: { autorizacion: AutorizacionDelIngreso; onQuitar: () => void }) {
  const { resultado } = autorizacion
  const autorizadas = resultado.practicas.filter((p) => p.autorizada).map((p) => p.codigo)
  const rechazadas = resultado.practicas.filter((p) => !p.autorizada).map((p) => p.codigo)

  return (
    <>
      <div className="flex items-start gap-2 text-sm text-emerald-700">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <span className="font-medium">Autorizado en Kitsun</span>
          <span className="tabular-nums">
            {" "}
            · N° {resultado.nro_autorizacion}
            {resultado.nro_control && resultado.nro_control !== resultado.nro_autorizacion
              ? ` · control ${resultado.nro_control}`
              : ""}
          </span>
          {resultado.estado && <span className="text-emerald-800/80"> · {resultado.estado}</span>}
        </div>
      </div>
      <div className="space-y-0.5 pl-6 text-xs text-gray-700 tabular-nums">
        {autorizadas.length > 0 && <p>Autorizó: {autorizadas.join(", ")}</p>}
        {rechazadas.length > 0 && <p>No autorizó: {rechazadas.join(", ")}</p>}
        {(resultado.incluidas ?? []).map((i) => (
          <p key={i.codigo}>
            {i.codigo} va incluida en {i.en}
          </p>
        ))}
      </div>
      <p className="pl-6 text-xs text-blue-800">
        La tabla ya quedó tildada así. Si corregís algo, se crea como quede en la tabla.
      </p>
      <div className="pl-6">
        <button
          type="button"
          onClick={onQuitar}
          className="text-xs font-medium text-gray-600 underline-offset-2 hover:underline"
        >
          No usar esta autorización
        </button>
      </div>
    </>
  )
}

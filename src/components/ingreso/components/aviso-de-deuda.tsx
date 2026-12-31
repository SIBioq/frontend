import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ChevronUp, CircleAlert, ExternalLink } from "lucide-react"

import { useDeudaAnterior } from "@/hooks/use-deuda-anterior"
import { formatUtcDate } from "@/lib/format-utils"
import { formatMonto } from "@/lib/montos"

const VISIBLES = 3

/**
 * Avisa que el paciente debe de protocolos anteriores. Sólo avisa: no frena el
 * ingreso ni suma nada a lo que se cobra en el protocolo nuevo.
 *
 * "Abrir" va a otra pestaña para no perder el ingreso a medio cargar. Lleva
 * `rel="opener"` a propósito: la marca de sesión vive en `sessionStorage`, que
 * la pestaña nueva sólo hereda así; sin eso cae en el login. Es un enlace
 * interno, al mismo origen.
 */
export function AvisoDeDeuda({ patientId }: { patientId: number }) {
  const { deuda, fallo, consultando, reintentar } = useDeudaAnterior(patientId)
  const [verTodos, setVerTodos] = useState(false)

  if (fallo) {
    return (
      <div role="status" className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 sm:text-sm">
        <p>No se pudo revisar si el paciente debe de antes. Podés seguir con el ingreso.</p>
        <button
          type="button"
          onClick={() => void reintentar()}
          disabled={consultando}
          className="mt-1 min-h-11 font-medium text-[#204983] underline underline-offset-2 disabled:opacity-60"
        >
          {consultando ? "Revisando…" : "Reintentar"}
        </button>
      </div>
    )
  }

  if (!deuda || deuda.protocolos.length === 0) return null

  const { protocolos, total } = deuda
  const ocultos = protocolos.length - VISIBLES
  const aLaVista = verTodos ? protocolos : protocolos.slice(0, VISIBLES)

  return (
    <section
      aria-label="Deuda de protocolos anteriores"
      className="rounded-xl border border-red-300 bg-red-50 p-3"
    >
      <div role="status" className="flex items-start gap-2">
        <CircleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-700" />
        <div>
          <p className="text-sm text-red-900">
            Debe <strong>${formatMonto(total)}</strong> de{" "}
            {protocolos.length === 1
              ? "un protocolo anterior"
              : `${protocolos.length} protocolos anteriores`}
          </p>
          <p className="mt-0.5 text-xs text-red-800">No se suma a lo que se cobra en este ingreso.</p>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-red-100 rounded-lg border border-red-200 bg-white">
        {aLaVista.map((protocolo) => (
          <li key={protocolo.id} className="flex items-center gap-2 py-1 pl-3 pr-1">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-semibold text-[#204983]">#{protocolo.id}</p>
              <p className="text-xs text-gray-600">{formatUtcDate(protocolo.created_at)}</p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-red-700">
              ${formatMonto(protocolo.debe)}
            </span>
            <Link
              to={`/protocolos/${protocolo.id}`}
              target="_blank"
              rel="opener"
              aria-label={`Abrir el protocolo ${protocolo.id} en otra pestaña`}
              className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-[#204983] hover:bg-blue-50"
            >
              Abrir
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </li>
        ))}
      </ul>

      {ocultos > 0 && (
        <button
          type="button"
          aria-expanded={verTodos}
          onClick={() => setVerTodos((antes) => !antes)}
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-red-900 hover:underline"
        >
          {verTodos ? "Ver menos" : ocultos === 1 ? "Ver el otro" : `Ver los otros ${ocultos}`}
          {verTodos ? (
            <ChevronUp aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ChevronDown aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      )}
    </section>
  )
}

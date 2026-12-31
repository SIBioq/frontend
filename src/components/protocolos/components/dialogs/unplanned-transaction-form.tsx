"use client"

import { useState } from "react"
import { Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "../../../ui/button"
import { Input } from "../../../ui/input"
import { Label } from "../../../ui/label"
import { TOAST_DURATION } from "@/config/api"
import { cn } from "@/lib/utils"
import { PRESENTACION, plata, type TipoDeMovimiento } from "./unplanned-kind"

export interface MovimientoNuevo {
  kind: TipoDeMovimiento
  description: string
  amount: string
}

interface UnplannedTransactionFormProps {
  /** Total a pagar del protocolo; sin él no se muestra la previsión. */
  totalAPagar?: string
  puedeDevolver: boolean
  enviando: boolean
  /** Devuelve `true` si se guardó, para recién ahí limpiar lo cargado. */
  onSubmit: (movimiento: MovimientoNuevo) => Promise<boolean>
}

const TIPOS: TipoDeMovimiento[] = ["charge", "refund"]

const ACTIVO: Record<TipoDeMovimiento, string> = {
  charge: "border-rose-600 bg-rose-600 text-white hover:bg-rose-700 hover:text-white",
  refund: "border-amber-600 bg-amber-600 text-white hover:bg-amber-700 hover:text-white",
}

const enCentavos = (valor: string) => Math.round((Number.parseFloat(valor) || 0) * 100)

export function UnplannedTransactionForm({
  totalAPagar,
  puedeDevolver,
  enviando,
  onSubmit,
}: UnplannedTransactionFormProps) {
  const [elegido, setElegido] = useState<TipoDeMovimiento>("charge")
  const [motivo, setMotivo] = useState("")
  const [monto, setMonto] = useState("")

  const tipo: TipoDeMovimiento = puedeDevolver ? elegido : "charge"
  const esDevolucion = tipo === "refund"
  const hayTotal = totalAPagar !== undefined
  const total = enCentavos(totalAPagar ?? "0")
  const importe = enCentavos(monto)
  const superaElTotal = esDevolucion && hayTotal && importe > total
  const { signo, texto } = PRESENTACION[tipo]

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const description = motivo.trim()
    if (!description) {
      toast.error("Falta el motivo", { duration: TOAST_DURATION })
      return
    }
    if (importe <= 0) {
      toast.error("Monto inválido", { duration: TOAST_DURATION })
      return
    }
    if (superaElTotal) return
    const guardado = await onSubmit({ kind: tipo, description, amount: (importe / 100).toFixed(2) })
    if (guardado) {
      setMotivo("")
      setMonto("")
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-3">
      {puedeDevolver && (
        <div className="grid grid-cols-2 gap-2">
          {TIPOS.map((opcion) => (
            <Button
              key={opcion}
              type="button"
              variant="outline"
              aria-pressed={tipo === opcion}
              onClick={() => setElegido(opcion)}
              className={cn(
                "h-auto min-h-9 whitespace-normal text-xs sm:text-sm",
                tipo === opcion ? ACTIVO[opcion] : "bg-white",
              )}
            >
              {PRESENTACION[opcion].etiqueta}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
        <div className="space-y-1.5">
          <Label htmlFor="unplanned-desc" className="text-xs">Motivo</Label>
          <Input
            id="unplanned-desc"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={esDevolucion ? "Ej: análisis cobrado de más" : "Ej: envío a domicilio"}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="unplanned-amount" className="text-xs">Monto</Label>
          <Input
            id="unplanned-amount"
            type="number"
            min="0"
            step="0.01"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0.00"
            aria-invalid={superaElTotal}
            className="bg-white"
          />
        </div>
      </div>

      {superaElTotal && (
        <p role="alert" className="text-xs font-medium text-red-600">
          No puede superar el total a pagar del protocolo.
        </p>
      )}

      {hayTotal && (
        <dl className="space-y-1 rounded-md border border-gray-200 bg-white p-3 text-sm tabular-nums">
          <div className="flex justify-between gap-3">
            <dt className="text-gray-600">Total a pagar hoy</dt>
            <dd className="font-medium text-gray-900">{plata(total / 100)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-gray-600">{esDevolucion ? "Devolución" : "Cargo"}</dt>
            <dd className={cn("font-medium", texto)}>{signo}{plata(importe / 100)}</dd>
          </div>
          {/* Sólo en devoluciones: con el mínimo particular, un cargo puede no
              subir el total peso por peso y la previsión sería falsa. */}
          {esDevolucion && !superaElTotal && (
            <div className="flex justify-between gap-3 border-t border-gray-100 pt-1">
              <dt className="font-semibold text-gray-700">Total después</dt>
              <dd className="font-semibold text-gray-900">{plata((total - importe) / 100)}</dd>
            </div>
          )}
        </dl>
      )}

      <Button
        type="submit"
        disabled={enviando || superaElTotal}
        className={cn("w-full", ACTIVO[tipo])}
      >
        {enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
        {esDevolucion ? "Agregar devolución" : "Agregar cargo"}
      </Button>
    </form>
  )
}

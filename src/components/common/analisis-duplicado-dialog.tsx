"use client"

import { useMemo } from "react"
import { Banknote, Copy, FlaskConical } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useProtocolQuote } from "@/hooks/use-protocol-quote"
import { nombreConRepeticion } from "@/lib/analisis-repetidos"
import type { Analysis } from "@/types"

/**
 * El cartel de «este análisis ya está».
 *
 * Es el mismo en el ingreso y al agregar análisis a un protocolo. Frena porque
 * repetir se cobra: el foco arranca en Cancelar, así un Enter de más —el que
 * agregó el análisis desde el buscador— no suma un cobro.
 */

type Props = {
  open: boolean
  analysis: Analysis | null
  /** El número que le tocaría a éste: 2 es «Hemocultivo (2)». */
  numero: number
  /** Cuántas veces se factura si se agrega, contando las que ya están. */
  veces: number
  insuranceId: number | null
  onCancelar: () => void
  onConfirmar: () => void
  /** Al cerrar, para devolver el foco al buscador. */
  onCerrado?: () => void
}

const pesos = (valor: string) =>
  `$\u00a0${Number.parseFloat(valor).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function AnalisisDuplicadoDialog({
  open,
  analysis,
  numero,
  veces,
  insuranceId,
  onCancelar,
  onConfirmar,
  onCerrado,
}: Props) {
  // Entra como particular, igual que todo análisis recién agregado.
  const pedido = useMemo(
    () => (open && analysis ? [{ analysis_id: analysis.id, is_authorized: false }] : []),
    [open, analysis],
  )
  const { quote } = useProtocolQuote(insuranceId, pedido)
  // La cotización anterior sigue en memoria hasta que llega la nueva: sin este
  // control se mostraría el precio de otro análisis.
  const linea = quote?.details.find((detalle) => detalle.analysis_id === analysis?.id)

  // El «primero» puede no estar más: si se quitó, el que queda es el (2).
  const aparteDe = veces > 2 ? "aparte de los otros." : numero === 2 ? "aparte del primero." : "aparte del otro."

  return (
    <AlertDialog open={open} onOpenChange={(abierto) => { if (!abierto) onCancelar() }}>
      <AlertDialogContent
        onCloseAutoFocus={(evento) => {
          if (!onCerrado) return
          evento.preventDefault()
          onCerrado()
        }}
        className="block max-w-[540px] rounded-[12px] border-0 p-0 sm:max-w-[540px]"
      >
        <div className="flex items-center gap-4 bg-[#fbbf24] px-5 py-4 text-[#451a03] sm:px-6 sm:py-5">
          <span
            aria-hidden="true"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-[#451a03] text-[#fbbf24]"
          >
            <Copy className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Análisis duplicado</p>
            <AlertDialogTitle className="break-words text-xl font-bold leading-tight sm:text-[22px]">
              {analysis?.name} ya está en este protocolo
            </AlertDialogTitle>
          </div>
        </div>

        <div className="px-5 py-5 sm:px-6">
          <AlertDialogDescription asChild>
            <div className="text-base text-slate-700">
              <p>Si seguís, se agrega otra vez como</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
                <span className="min-w-0 break-words text-xl font-bold text-slate-900">
                  {nombreConRepeticion(analysis?.name ?? "", numero)}
                </span>
                <span className="font-mono text-sm text-[#475569]">{analysis?.code}</span>
              </p>
              <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                <p className="flex items-start gap-2.5">
                  <Banknote aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
                  <span>
                    <strong className="font-bold text-slate-900">
                      Se factura {veces === 2 ? "dos" : veces} veces.
                    </strong>
                    {linea ? ` Este suma ${pesos(linea.patient_amount)} particular.` : ""}
                  </span>
                </p>
                {analysis?.lleva_resultado !== false && (
                  <p className="flex items-start gap-2.5">
                    <FlaskConical aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
                    <span>
                      <strong className="font-bold text-slate-900">Lleva su propio resultado,</strong>{" "}
                      {aparteDe}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </AlertDialogDescription>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              type="button"
              className="mt-0 h-11 border-[#d1d5db] bg-white px-5 text-base text-slate-800 hover:bg-slate-50"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              onClick={onConfirmar}
              className="h-11 bg-[#b45309] px-5 text-base text-white hover:bg-[#92400e]"
            >
              <Copy aria-hidden="true" className="h-4 w-4" />
              Agregar duplicado
            </AlertDialogAction>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

import type { UnplannedTransaction } from "@/types"

/** Lo que se puede cargar hoy. "payment" sólo existe en movimientos históricos. */
export type TipoDeMovimiento = "charge" | "refund"

interface PresentacionDelTipo {
  etiqueta: string
  signo: "+" | "−"
  fila: string
  texto: string
}

export const PRESENTACION: Record<UnplannedTransaction["kind"], PresentacionDelTipo> = {
  charge: {
    etiqueta: "Cargo al paciente",
    signo: "+",
    fila: "border-rose-200 bg-rose-50/50",
    texto: "text-rose-700",
  },
  refund: {
    etiqueta: "Devolución al paciente",
    signo: "−",
    fila: "border-amber-200 bg-amber-50/50",
    texto: "text-amber-700",
  },
  payment: {
    etiqueta: "Pago histórico recibido",
    signo: "+",
    fila: "border-emerald-200 bg-emerald-50/50",
    texto: "text-emerald-700",
  },
}

export const plata = (valor: string | number) => {
  const numero = typeof valor === "number" ? valor : Number.parseFloat(valor || "0")
  if (Number.isNaN(numero)) return "$0.00"
  return `$${numero.toFixed(2)}`
}

import { Loader2, Trash2 } from "lucide-react"
import { Button } from "../../../ui/button"
import { Skeleton } from "../../../ui/skeleton"
import { LAB_TIME_ZONE } from "@/lib/format-utils"
import type { UnplannedTransaction } from "@/types"
import { PRESENTACION, plata } from "./unplanned-kind"

interface UnplannedTransactionListProps {
  items: UnplannedTransaction[]
  cargando: boolean
  anulandoId: number | null
  puedeAnular: (tx: UnplannedTransaction) => boolean
  onAnular: (txId: number) => void
}

export function UnplannedTransactionList({
  items,
  cargando,
  anulandoId,
  puedeAnular,
  onAnular,
}: UnplannedTransactionListProps) {
  if (cargando) {
    return (
      <div className="space-y-2">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-14 rounded" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-gray-200 p-4 text-center text-sm text-gray-500">
        Sin movimientos cargados.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {items.map((tx) => {
        const { etiqueta, signo, fila, texto } = PRESENTACION[tx.kind]
        const autor = tx.created_by?.first_name || tx.created_by?.username
        const fecha = tx.created_at
          ? new Date(tx.created_at).toLocaleString("es-AR", { timeZone: LAB_TIME_ZONE })
          : ""
        return (
          <div key={tx.id} className={`rounded-md border p-2 ${fila}`}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase">
                  <span className={texto}>{etiqueta}</span>
                  <span className="tabular-nums text-gray-900">{signo}{plata(tx.amount)}</span>
                </div>
                <p className="break-words text-sm text-gray-800">{tx.description}</p>
                {(autor || fecha) && (
                  <p className="mt-1 text-[10px] text-gray-500">
                    {[autor, fecha].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              {puedeAnular(tx) && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Anular ${etiqueta.toLowerCase()}`}
                  className="h-7 shrink-0 self-end px-2 text-xs text-red-700 hover:bg-red-100 sm:self-start"
                  onClick={() => onAnular(tx.id)}
                  disabled={anulandoId === tx.id}
                >
                  {anulandoId === tx.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                </Button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

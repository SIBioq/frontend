"use client"

import { useCallback, useEffect, useState } from "react"
import { Receipt } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../ui/dialog"
import { Button } from "../../../ui/button"
import { toast } from "sonner"
import { useApi } from "../../../../hooks/use-api"
import { PROTOCOL_ENDPOINTS, TOAST_DURATION } from "@/config/api"
import type { ProtocolStatus, UnplannedTransaction } from "@/types"
import { formatApiError, getErrorMessage } from "@/lib/api-error"
import { useAuth } from "@/contexts/auth-context"
import { PERMISSIONS } from "@/config/permissions"
import { UnplannedTransactionForm, type MovimientoNuevo } from "./unplanned-transaction-form"
import { UnplannedTransactionList } from "./unplanned-transaction-list"

interface UnplannedTransactionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  protocolId: number
  isEditable: boolean
  /** Total a pagar actual del protocolo, si quien abre el diálogo lo tiene. */
  totalAPagar?: string
  onChanged: () => void
  /** La transacción puede cambiar el estado del protocolo (recalcula pagos);
   * si la respuesta lo trae, se aplica directo sin esperar el refresh de fondo. */
  onStatusChange?: (status: ProtocolStatus | null) => void
}

export function UnplannedTransactionsDialog({
  open,
  onOpenChange,
  protocolId,
  isEditable,
  totalAPagar,
  onChanged,
  onStatusChange,
}: UnplannedTransactionsDialogProps) {
  const { apiRequest } = useApi()
  const [items, setItems] = useState<UnplannedTransaction[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const { hasPermission } = useAuth()
  const puedeDevolver = Boolean(hasPermission(PERMISSIONS.MANAGE_UNPLANNED_REFUNDS.codename))

  const fetchItems = useCallback(async () => {
    setLoading(true)
    try {
      const response = await apiRequest(PROTOCOL_ENDPOINTS.UNPLANNED_LIST(protocolId))
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(formatApiError(errorData, "No se pudieron cargar los movimientos."))
      }
      const data: UnplannedTransaction[] = await response.json()
      setItems(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error("Error", { description: getErrorMessage(err), duration: TOAST_DURATION })
    } finally {
      setLoading(false)
    }
  }, [apiRequest, protocolId])

  useEffect(() => {
    if (open) {
      void fetchItems()
    }
  }, [open, fetchItems])

  const handleAdd = async (movimiento: MovimientoNuevo) => {
    try {
      setSubmitting(true)
      // Sin forma de pago ni cuenta: ninguno de los dos mueve plata.
      const response = await apiRequest(PROTOCOL_ENDPOINTS.UNPLANNED_LIST(protocolId), {
        method: "POST",
        body: movimiento,
      })
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(formatApiError(errorData, "No se pudo agregar el movimiento."))
      }
      const data = await response.json().catch(() => ({}))
      toast.success(movimiento.kind === "refund" ? "Devolución agregada" : "Cargo agregado", {
        duration: TOAST_DURATION,
      })
      if (data.protocol_status !== undefined) onStatusChange?.(data.protocol_status)
      await fetchItems()
      onChanged()
      return true
    } catch (err) {
      toast.error("Error al agregar", { description: getErrorMessage(err), duration: TOAST_DURATION })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (txId: number) => {
    try {
      setDeletingId(txId)
      const response = await apiRequest(PROTOCOL_ENDPOINTS.UNPLANNED_ITEM(protocolId, txId), {
        method: "DELETE",
      })
      if (!response.ok && response.status !== 204) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(formatApiError(errorData, "No se pudo anular el movimiento."))
      }
      toast.success("Movimiento anulado", { duration: TOAST_DURATION })
      await fetchItems()
      onChanged()
    } catch (err) {
      toast.error("Error al anular", { description: getErrorMessage(err), duration: TOAST_DURATION })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-[560px] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex min-w-0 items-start gap-2 text-left">
            <Receipt className="h-5 w-5 text-violet-600" />
            <span className="break-words">Movimientos no contemplados — Protocolo #{protocolId}</span>
          </DialogTitle>
          <DialogDescription>
            Cambian sólo el total de este protocolo. No se facturan a ARCA.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {isEditable && (
            <UnplannedTransactionForm
              totalAPagar={totalAPagar}
              puedeDevolver={puedeDevolver}
              enviando={submitting}
              onSubmit={handleAdd}
            />
          )}

          <div className="space-y-2">
            <p className="text-xs text-gray-600">
              {items.length} movimiento{items.length === 1 ? "" : "s"}
            </p>
            <UnplannedTransactionList
              items={items}
              cargando={loading}
              anulandoId={deletingId}
              puedeAnular={(tx) => isEditable && (tx.kind !== "refund" || puedeDevolver)}
              onAnular={handleDelete}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

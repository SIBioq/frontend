"use client"

import { useMemo, useState } from "react"
import { Loader2, Minus, Plus } from "lucide-react"

import { AnalysisSearch } from "@/components/ingreso/components/analysis-search"
import { EtiquetaDuplicado } from "@/components/common/etiqueta-duplicado"
import { usePreciosFijos } from "@/hooks/use-precios-fijos"
import { useProtocolQuote } from "@/hooks/use-protocol-quote"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cotizacionPorFila, nombreConRepeticion, numerosPorFila } from "@/lib/analisis-repetidos"
import type { SelectedAnalysis } from "@/types"

/**
 * Agregar análisis a un protocolo que ya existe.
 *
 * USA EL MISMO BUSCADOR QUE EL INGRESO
 * ====================================
 * No es sólo por no repetir código: el buscador ya sabe filtrar obsoletos,
 * mostrar los módulos y preguntar antes de repetir uno. Un segundo buscador
 * distinto acá terminaría con otras reglas, y agregar un análisis desde el
 * detalle no debería comportarse distinto que cargarlo al principio.
 *
 * QUÉ SE MANDA
 * ============
 * Solo los ids, y si se confirmó la repetición. Las UB, los precios y la autorización los resuelve el backend
 * con el nomenclador de la obra social del protocolo — que es el mismo cálculo
 * de siempre, y no algo que la pantalla pueda adivinar.
 *
 * EL ACTO BIOQUÍMICO TAMBIÉN SE PUEDE AGREGAR
 * ===========================================
 * En el ingreso se pone solo con la primera práctica, pero se puede quitar —y
 * el protocolo que se quedó sin acto hay que poder arreglarlo desde acá.
 * Cobrarlo dos veces sin querer no es un riesgo: el buscador avisa y pregunta
 * con los que el protocolo ya tiene, y el backend rebota el que no se confirmó.
 *
 * Acá el acto NO se agrega solo: eso pasa cuando el protocolo arranca vacío, y
 * uno que ya existe nunca lo está.
 */

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  insuranceId: number | null
  /**
   * Los que el protocolo ya tiene.
   *
   * `id` es el del análisis y es el que mira el buscador para avisar que ya
   * está; `detalle` es la fila del protocolo, porque un análisis repetido está
   * dos veces. El código lo usa el buscador para dejar los actos bioquímicos
   * arriba de la lista.
   */
  yaEstan: { detalle: number; id: number; code: string; numero_repeticion?: number }[]
  /** Devuelve las POSICIONES que el servidor no pudo agregar, para conservarlas en la revisión. */
  onAgregar: (items: { analysis: number; confirmar_duplicado?: boolean }[]) => Promise<number[]>
}

const formatNumber = (value: string | null | undefined) =>
  Number.parseFloat(value ?? "0").toLocaleString("es-AR", { maximumFractionDigits: 2 })

const ubLabel = (value: string | null | undefined, source: string) => {
  const quantity = Number.parseFloat(value ?? "")
  return Number.isFinite(quantity) && quantity > 0
    ? `${formatNumber(value)} UB ${source}`
    : "UB no disponible"
}

const formatMoney = (value: string | null | undefined) =>
  `$${Number.parseFloat(value ?? "0").toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function AgregarAnalisisDialog({ open, onOpenChange, insuranceId, yaEstan, onAgregar }: Props) {
  const [elegidos, setElegidos] = useState<SelectedAnalysis[]>([])
  const [guardando, setGuardando] = useState(false)
  const { habilitados: preciosFijosHabilitados } = usePreciosFijos()
  const quoteInput = useMemo(
    () => (open ? elegidos.map((a) => ({ analysis_id: a.id, is_authorized: false })) : []),
    [elegidos, open],
  )
  const { quote, loading: cotizando, error: errorDeCotizacion } = useProtocolQuote(insuranceId, quoteInput)
  const cotizacion = cotizacionPorFila(elegidos, quote?.details)

  const cerrar = (abierto: boolean) => {
    if (!abierto) setElegidos([])
    onOpenChange(abierto)
  }

  const confirmar = async () => {
    if (elegidos.length === 0) return
    setGuardando(true)
    try {
      const noAgregados = await onAgregar(
        elegidos.map((a) => ({
          analysis: a.id,
          ...(a.confirmar_duplicado ? { confirmar_duplicado: true } : {}),
        })),
      )
      if (noAgregados.length === 0) {
        setElegidos([])
        onOpenChange(false)
      } else {
        setElegidos((actuales) => actuales.filter((_, posicion) => noAgregados.includes(posicion)))
      }
    } catch {
      // El contenedor informa el error; el diálogo conserva la selección.
    } finally {
      setGuardando(false)
    }
  }

  // El buscador recibe los que el protocolo ya tiene MÁS los elegidos, así sabe
  // cuáles son una repetición y qué número les toca.
  const guardados = yaEstan.map(
    (a) =>
      ({
        clave: `detalle-${a.detalle}`,
        id: a.id,
        code: a.code,
        numero_repeticion: a.numero_repeticion ?? 1,
      }) as SelectedAnalysis,
  )
  const clavesGuardadas = new Set(guardados.map((a) => a.clave))
  const paraElBuscador: SelectedAnalysis[] = [...guardados, ...elegidos]
  const numeros = numerosPorFila(paraElBuscador)

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      {/* `overflow-visible` a propósito: el desplegable del buscador se posiciona
          absoluto y con el `overflow-y-auto` que trae el diálogo por defecto
          quedaba recortado abajo — se veían dos resultados y había que
          scrollear el diálogo entero para ver el resto. La altura igual está
          acotada: el desplegable tiene su tope y la lista de elegidos también. */}
      <DialogContent className="max-w-2xl overflow-visible">
        <DialogHeader>
          <DialogTitle>Agregar análisis</DialogTitle>
          <DialogDescription>
            Se agregan al final como particulares. Podés cambiar la cobertura
            después; el importe y el saldo definitivos se actualizan al guardar.
          </DialogDescription>
        </DialogHeader>

        <AnalysisSearch
          insuranceId={insuranceId}
          selectedAnalyses={paraElBuscador}
          onAnalysisChange={(todos) =>
            // El buscador devuelve la lista entera; acá interesan solo los que
            // no estaban en el protocolo.
            setElegidos(todos.filter((a) => !clavesGuardadas.has(a.clave)))
          }
        />

        {elegidos.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Para agregar</h3>
              <span className="text-xs tabular-nums text-slate-500">{elegidos.length} análisis</span>
            </div>
            {/* CADA UNO SE PUEDE SACAR DE ACÁ
                ==============================
                Agregar el análisis equivocado es de las cosas más fáciles de
                hacer en esta pantalla: se busca por código y un dígito de más
                trae otra práctica. Sin esto había que cancelar el diálogo
                entero y volver a cargar los que sí estaban bien. */}
            <ul className="max-h-[25dvh] divide-y divide-slate-100 overflow-y-auto sm:max-h-56">
              {elegidos.map((a) => {
                const precio = cotizacion[a.clave]
                const numero = numeros.get(a.clave) ?? 1
                const nombre = nombreConRepeticion(a.name, numero)
                const precioFijo = precio?.precio_fijo != null || (preciosFijosHabilitados && a.cobra_precio_fijo)
                return <li key={a.clave} className="flex items-start gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-[13px] font-medium text-slate-600">{a.code}</span>
                      <span className="min-w-0 break-words text-sm font-semibold text-slate-800">{nombre}</span>
                      {numero > 1 && <EtiquetaDuplicado />}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                      {precioFijo && precio && !cotizando ? (
                        <span className="font-medium tabular-nums text-slate-800">
                          Precio fijo particular estimado {formatMoney(precio.patient_amount)}
                        </span>
                      ) : (
                        <>
                          <span>
                            {precioFijo
                              ? `Precio fijo de catálogo${a.precio_particular ? ` ${formatMoney(a.precio_particular)}` : ""}`
                              : precio?.private_ub ? ubLabel(precio.private_ub, "aplicadas") : ubLabel(a.bio_unit, "de catálogo")}
                          </span>
                          {cotizando ? (
                            <span className="text-slate-400">Calculando importe…</span>
                          ) : precio ? (
                            <span className="font-medium tabular-nums text-slate-800">Particular estimado {formatMoney(precio.patient_amount)}</span>
                          ) : errorDeCotizacion ? (
                            <span className="text-amber-700">No se pudo estimar</span>
                          ) : (
                            <span className="text-slate-400">Cotización pendiente</span>
                          )}
                        </>
                      )}
                      {precio && Number.parseFloat(precio.descuento ?? "0") > 0 && (
                        <span className="text-emerald-700">Descuento incluido</span>
                      )}
                    </div>
                    {(a.is_urgent || a.is_obsolete || a.requires_derivacion) && (
                      <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] font-medium">
                        {a.is_urgent && <span className="text-rose-700">Urgente</span>}
                        {a.is_obsolete && <span className="text-amber-700">En desuso</span>}
                        {a.requires_derivacion && <span className="text-slate-600">Requiere derivación</span>}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setElegidos((previos) => previos.filter((e) => e.clave !== a.clave))}
                    disabled={guardando}
                    aria-label={`Quitar ${nombre} de la lista`}
                    title="Quitar de la lista"
                    className="h-7 w-7 shrink-0 p-0 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                </li>
              })}
            </ul>
            <p className="border-t border-slate-100 px-3 py-2 text-[11px] leading-snug text-slate-500">
              {errorDeCotizacion
                ? "No se pudo cotizar: el servidor podría omitir un análisis al guardar. Revisá el resultado del agregado."
                : "Los importes son estimaciones por análisis con precios actuales; no representan el nuevo total ni el saldo del protocolo."}
            </p>
          </section>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => cerrar(false)} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            onClick={confirmar}
            disabled={elegidos.length === 0 || guardando}
            className="bg-[#204983] hover:bg-[#1a3d6f]"
          >
            {guardando ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Agregar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { Copy } from "lucide-react"

/** Marca las repeticiones de un análisis en el protocolo. No sale en el informe. */
export function EtiquetaDuplicado() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#f59e0b] bg-[#fffbeb] px-1.5 py-0.5 align-middle text-xs font-semibold leading-none text-[#92400e]">
      <Copy aria-hidden="true" className="h-3 w-3" />
      Duplicado
    </span>
  )
}

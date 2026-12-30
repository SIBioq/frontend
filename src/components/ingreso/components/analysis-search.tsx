"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Search, TestTube, Plus } from "lucide-react"
import { Input } from "../../ui/input"
import { Button } from "../../ui/button"
import { useApi } from "../../../hooks/use-api"
import { useDebounce } from "../../../hooks/use-debounce"
import { useInfiniteScroll } from "../../../hooks/use-infinite-scroll"
import { toast } from "sonner"
import type { Analysis, SelectedAnalysis } from "../../../types"
import { CATALOG_ENDPOINTS } from "../../../config/api"
import {
  ACTO_BIOQUIMICO,
  candidatosDeCodigo,
  compararCodigos,
  esActoDeIngreso,
  mismoCodigo,
} from "../../../lib/codigos-analisis"
import { usePreciosFijos } from "@/hooks/use-precios-fijos"
import { AnalisisDuplicadoDialog } from "@/components/common/analisis-duplicado-dialog"
import { nombreConRepeticion, nuevaClaveDeFila, siguienteNumero } from "@/lib/analisis-repetidos"
import { traerActo } from "../traer-acto"


interface AnalysisSearchProps {
  selectedAnalyses: SelectedAnalysis[]
  onAnalysisChange: (analyses: SelectedAnalysis[]) => void
  /**
   * El código del acto que se suma solo con la primera práctica. Lo decide la
   * obra social (`actoDeIngresoPara`); sin decir nada, el común.
   */
  actoQueCorresponde?: string
  /** Para decir en el cartel cuánto suma repetir un análisis. */
  insuranceId?: number | null
}

interface PaginatedResponse<T> {
  next: string | null
  results: T[]
}

/**
 * EL DESPLEGABLE SE MIDE CONTRA LA PANTALLA, NO CONTRA SÍ MISMO
 * ============================================================
 * Un alto fijo funciona en el ingreso, que tiene toda la página abajo, y se
 * desborda en el diálogo de agregar análisis a un protocolo: ahí el buscador
 * cae cerca del medio de la pantalla y la lista se iba abajo del borde — los
 * últimos resultados quedaban fuera de vista y sin forma de llegar.
 *
 * Así que el alto sale del espacio que hay debajo del campo en ese momento,
 * acotado entre estos dos: menos que el mínimo no vale la pena mostrarlo, y
 * más que el máximo tapa media pantalla sin necesidad.
 */
const ALTO_MINIMO_DEL_DESPLEGABLE = 176
const ALTO_MAXIMO_DEL_DESPLEGABLE = 352
const AIRE_CONTRA_EL_BORDE = 16

const formatMoney = (value?: string) =>
  `$${Number.parseFloat(value ?? "0").toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const formatCatalogUb = (value?: string) => {
  const quantity = Number.parseFloat(value ?? "")
  return Number.isFinite(quantity) && quantity > 0
    ? `${quantity.toLocaleString("es-AR", { maximumFractionDigits: 2 })} UB de catálogo`
    : "UB no disponible"
}

const buscarCoincidenciaDeCodigo = (analyses: Analysis[], code: string): Analysis | null => {
  for (const candidato of candidatosDeCodigo(code)) {
    const encontrado = analyses.find((analysis) => mismoCodigo(analysis.code, candidato))
    if (encontrado) return encontrado
  }
  return null
}

export function AnalysisSearch({
  selectedAnalyses,
  onAnalysisChange,
  actoQueCorresponde = ACTO_BIOQUIMICO,
  insuranceId = null,
}: AnalysisSearchProps) {
  // Un análisis con precio cargado pero la función deshabilitada se cobra
  // por UB: anunciarle el precio a quien lo elige sería mentirle.
  const { habilitados: preciosFijosHabilitados } = usePreciosFijos()
  const { apiRequest } = useApi()
  const [searchTerm, setSearchTerm] = useState("")
  const [searchResults, setSearchResults] = useState<Analysis[]>([])
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [isSearching, setIsSearching] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [nextUrl, setNextUrl] = useState<string | null>(null)
  const [frequentAnalyses, setFrequentAnalyses] = useState<Analysis[]>([])
  const latestSearchId = useRef(0)
  const exactCodeInFlight = useRef(new Map<string, Promise<Analysis | null>>())

  const debouncedSearchTerm = useDebounce(searchTerm, 300)
  const resultsRef = useRef<HTMLDivElement>(null)
  // El campo, no el contenedor: el contenedor incluye al desplegable, así que
  // medirlo a él haría que el alto dependiera del alto que acaba de fijarse.
  const campoRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Queda puesto al cerrar: el cartel se va con una transición, y vaciarlo o
  // recalcular el número ahí se vería. Quien manda es `cartelAbierto`.
  const [porDuplicar, setPorDuplicar] = useState<{ analysis: Analysis; numero: number; veces: number } | null>(null)
  const [cartelAbierto, setCartelAbierto] = useState(false)
  const [altoDelDesplegable, setAltoDelDesplegable] = useState(ALTO_MAXIMO_DEL_DESPLEGABLE)
  // Dónde estaba el puntero la última vez que se movió de verdad. Ver el
  // `onMouseMove` de las filas.
  const ultimoPuntero = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    let vigente = true
    const cargarAnalisisFrecuentes = async () => {
      const acumulados: Analysis[] = []
      let url: string | null = `${CATALOG_ENDPOINTS.ANALYSIS}?frequent=true&is_active=true&limit=200&offset=0`
      while (vigente && url) {
        const response = await apiRequest(url)
        if (!response.ok) return
        const data: PaginatedResponse<Analysis> = await response.json()
        acumulados.push(...(data.results || []))
        url = data.next
      }
      if (vigente) {
        setFrequentAnalyses(acumulados)
        setSearchResults(acumulados)
      }
    }
    void cargarAnalisisFrecuentes()
      .catch((error) => console.error("Error precargando análisis frecuentes:", error))
    return () => {
      vigente = false
    }
  }, [apiRequest])

  const loadMoreAnalyses = () => {
    if (nextUrl && !isLoadingMore) {
      searchAnalyses(debouncedSearchTerm, false)
    }
  }

  const setLastElementRef = useInfiniteScroll({
    loading: isLoadingMore,
    hasMore,
    onLoadMore: loadMoreAnalyses,
  })

  // Resuelve en una sola petición el código escrito y su posible forma NBU.
  // El backend devuelve ambos si existen; acá siempre gana el literal.
  const fetchByCodeOrSuffix = async (code: string): Promise<Analysis | null> => {
    const pendiente = exactCodeInFlight.current.get(code)
    if (pendiente) return pendiente

    const request = (async () => {
      try {
        const url = `${CATALOG_ENDPOINTS.ANALYSIS}?code_or_suffix=${encodeURIComponent(code)}&is_active=true`
        const response = await apiRequest(url)
        if (response.ok) {
          const data: PaginatedResponse<Analysis> = await response.json()
          return buscarCoincidenciaDeCodigo(data.results, code)
        }
      } catch (error) {
        console.error(`Error fetching analysis by code ${code}:`, error)
      }
      return null
    })()
    exactCodeInFlight.current.set(code, request)
    try {
      return await request
    } finally {
      if (exactCodeInFlight.current.get(code) === request) exactCodeInFlight.current.delete(code)
    }
  }

  const searchAnalyses = async (term: string, isNewSearch = false) => {
    if (!term.trim()) {
      setSearchResults([])
      setShowResults(false)
      setHasMore(false)
      setNextUrl(null)
      return
    }

    try {
      if (isNewSearch) {
        setIsSearching(true)
        setSearchResults([])
      } else {
        setIsLoadingMore(true)
      }

      const url = isNewSearch
        ? `${CATALOG_ENDPOINTS.ANALYSIS}?search=${encodeURIComponent(term.trim())}&is_active=true&limit=20&offset=0`
        : nextUrl

      if (!url) return

      const searchId = ++latestSearchId.current
      const response = await apiRequest(url)

      if (response.ok) {
        const data: PaginatedResponse<Analysis> = await response.json()
        const newResults = data.results || []

        // Con latencia, una respuesta de una búsqueda vieja puede llegar
        // después de la nueva. Nunca dejamos que pise lo que el usuario acaba
        // de escribir.
        if (searchId !== latestSearchId.current) return

        if (isNewSearch) {
          setSearchResults(newResults)
        } else {
          setSearchResults((prev) => [...prev, ...newResults])
        }

        setHasMore(!!data.next)
        setNextUrl(data.next)
        setShowResults(newResults.length > 0 || searchResults.length > 0)
      } else {
        console.error("Search failed with status:", response.status)
      }
    } catch (error) {
      console.error("Error searching analyses:", error)
    } finally {
      setIsSearching(false)
      setIsLoadingMore(false)
    }
  }

  useEffect(() => {
    if (!showResults) return

    const medir = () => {
      const campo = campoRef.current?.getBoundingClientRect()
      if (!campo) return
      const espacioAbajo = window.innerHeight - campo.bottom - AIRE_CONTRA_EL_BORDE
      setAltoDelDesplegable(
        Math.max(ALTO_MINIMO_DEL_DESPLEGABLE, Math.min(ALTO_MAXIMO_DEL_DESPLEGABLE, espacioAbajo)),
      )
    }

    medir()
    window.addEventListener("resize", medir)
    // `true` para agarrar también el scroll de un contenedor de adentro: el
    // diálogo scrollea por su cuenta y el campo se mueve con él.
    window.addEventListener("scroll", medir, true)
    return () => {
      window.removeEventListener("resize", medir)
      window.removeEventListener("scroll", medir, true)
    }
  }, [showResults])

  /*
   * EL RESALTADO SIEMPRE A LA VISTA
   * ===============================
   * Con las flechas se puede bajar más allá de lo que muestra el desplegable,
   * y el resaltado seguía avanzando por abajo, fuera de vista: había que
   * soltar el teclado y scrollear con el mouse para ver qué iba a agregar el
   * Enter. Ahora la lista se corre sola lo justo para mostrarlo: si ya se ve,
   * no se mueve. Al llegar al último, el scroll infinito trae los siguientes
   * como si se hubiera bajado con la rueda.
   *
   * Se corre la LISTA y nada más, a mano, y no con `scrollIntoView`: ése
   * también corre la página si el desplegable queda cerca del borde de abajo,
   * y la página corrida pasa la lista por debajo del mouse quieto. Ver el
   * `onMouseMove` de las filas.
   *
   * Se busca por `data-indice` y no con un ref por fila: el último ítem ya
   * lleva el ref del scroll infinito, y una función nueva en cada render lo
   * volvería a observar a cada tecla.
   */
  useEffect(() => {
    const lista = resultsRef.current
    const fila = lista?.querySelector<HTMLElement>(`[data-indice="${highlightedIndex}"]`)
    if (!showResults || !lista || !fila) return
    // `offsetTop` es contra la lista: es `absolute`, así que es la que
    // posiciona a sus filas.
    const arriba = fila.offsetTop
    const abajo = arriba + fila.offsetHeight
    if (arriba < lista.scrollTop) lista.scrollTop = arriba
    else if (abajo > lista.scrollTop + lista.clientHeight) lista.scrollTop = abajo - lista.clientHeight
  }, [highlightedIndex, showResults])

  useEffect(() => {
    setHighlightedIndex(0)
    latestSearchId.current += 1
    if (debouncedSearchTerm.trim()) {
      const coincidenciaPrecargada = buscarCoincidenciaDeCodigo(frequentAnalyses, debouncedSearchTerm)
      if (coincidenciaPrecargada) {
        setSearchResults([coincidenciaPrecargada])
        setShowResults(true)
        setHasMore(false)
        setNextUrl(null)
      } else {
        searchAnalyses(debouncedSearchTerm, true)
      }
    } else {
      setSearchResults(frequentAnalyses)
      setShowResults(false)
      setHasMore(false)
      setNextUrl(null)
    }
  }, [debouncedSearchTerm, frequentAnalyses])

  /**
   * Agrega el análisis elegido, actos bioquímicos incluidos.
   *
   * EL ACTO VIENE CON LA PRIMERA PRÁCTICA
   * =====================================
   * Todo protocolo lleva un acto, así que hacerlo tipear siempre es hacer
   * tipear siempre lo mismo. Se agrega junto con la primera práctica y UNA
   * SOLA VEZ: si quien atiende lo saca —porque este caso no lo lleva— no
   * vuelve al agregar la siguiente.
   *
   * Cuál, lo dice `actoQueCorresponde`: con una obra social de internación es
   * el ABI (661001) y no el común. Se agregaba siempre el común, y el
   * protocolo del internado salía facturado con el acto equivocado si nadie
   * se acordaba de cambiarlo.
   *
   * Se pide al catálogo recién acá y no al montar: la mayoría de las veces la
   * pantalla se abre y se cierra sin cargar nada, y sería un viaje al
   * servidor por cada protocolo que no se llegó a empezar.
   *
   * Es la diferencia con cómo funcionaba antes, que lo reponía en cada
   * agregado: sacarlo era imposible, volvía solo y había que borrarlo al final
   * de todo, cuando ya nadie se acordaba.
   *
   * SI YA HAY UN ACTO, NO SE TOCA
   * =============================
   * Al paciente anónimo se le carga el ABI (661001) al elegirlo, porque casi
   * siempre es un internado. Ese protocolo YA tiene su acto: sumarle el común
   * sería cobrar dos veces por lo mismo. Lo mismo si alguien eligió uno a mano.
   *
   * Los actos se siguen pudiendo elegir del buscador como cualquier práctica:
   * cuál corresponde lo sabe quien atiende, no el código del análisis.
   */
  const agregar = async (analysis: Analysis, confirmarDuplicado = false) => {
    const selectedAnalysis: SelectedAnalysis = {
      ...analysis,
      clave: nuevaClaveDeFila(),
      is_authorized: false,
      ...(confirmarDuplicado ? { confirmar_duplicado: true } : {}),
    }

    // La primera práctica del protocolo, sin ningún acto todavía: se suma el
    // que corresponde. Se mira que no haya NINGÚN acto y no solo ese, para no
    // pisarle el ABI al anónimo ni el que alguien eligió a mano.
    const yaHayActo = selectedAnalyses.some((a) => esActoDeIngreso(a.code))
    const yaHayPractica = selectedAnalyses.some((a) => !esActoDeIngreso(a.code))
    const esLaPrimeraPractica =
      !esActoDeIngreso(analysis.code) && !yaHayActo && !yaHayPractica

    const actoAutomatico = esLaPrimeraPractica ? await traerActo(apiRequest, actoQueCorresponde) : null

    // Los actos van arriba de todo y ordenados por código: son el ítem de
    // facturación del protocolo, no una práctica más en el medio de la lista.
    const conElNuevo = [...selectedAnalyses, selectedAnalysis]
    if (actoAutomatico) {
      conElNuevo.push({ ...actoAutomatico, clave: nuevaClaveDeFila(), is_authorized: false })
    }
    const actos = conElNuevo
      .filter((a) => esActoDeIngreso(a.code))
      .sort((a, b) => compararCodigos(a.code, b.code))
    const practicas = conElNuevo.filter((a) => !esActoDeIngreso(a.code))

    onAnalysisChange([...actos, ...practicas])

    if (actoAutomatico) {
      toast.success(`${actoAutomatico.name} (${actoAutomatico.code}) agregado`, {
        description: "Si este protocolo no lo lleva, se puede quitar.",
      })
    }

    if (analysis.is_obsolete) {
      toast.warning(`"${analysis.name}" está marcado como en desuso (sin UB vigente). Verificá antes de continuar.`)
    } else {
      const nombre = nombreConRepeticion(analysis.name, siguienteNumero(selectedAnalyses, analysis.id))
      toast.success(`Análisis "${nombre}" agregado`)
    }

    setSearchTerm("")
    setShowResults(false)
  }

  /**
   * REPETIR SE PUEDE, PERO PREGUNTANDO
   * ==================================
   * Los que ya están se siguen ofreciendo, avisando: un hemocultivo se pide dos
   * veces a propósito. Como la repetición se cobra, antes de sumarla se abre el
   * cartel, venga del botón o del Enter.
   */
  const yaEsta = (analysis: Analysis) => selectedAnalyses.some((a) => a.id === analysis.id)

  const handleAddAnalysis = async (analysis: Analysis) => {
    if (yaEsta(analysis)) {
      setPorDuplicar({
        analysis,
        numero: siguienteNumero(selectedAnalyses, analysis.id),
        veces: selectedAnalyses.filter((a) => a.id === analysis.id).length + 1,
      })
      setCartelAbierto(true)
      return
    }
    await agregar(analysis)
  }

  // El código exacto queda primero; después viene su posible forma NBU. Así
  // Enter no toma un resultado parcial mientras el usuario escribe rápido.
  const codigosCandidatos = candidatosDeCodigo(searchTerm)
  const orderedResults = codigosCandidatos.length === 0
    ? searchResults
    : [...searchResults].sort(
        (a, b) => {
          const posicionA = codigosCandidatos.findIndex((code) => mismoCodigo(a.code, code))
          const posicionB = codigosCandidatos.findIndex((code) => mismoCodigo(b.code, code))
          const prioridadA = posicionA === -1 ? codigosCandidatos.length : posicionA
          const prioridadB = posicionB === -1 ? codigosCandidatos.length : posicionB
          return prioridadA - prioridadB
        },
      )

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setHighlightedIndex((i) => Math.min(i + 1, orderedResults.length - 1))
      return
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      setHighlightedIndex((i) => Math.max(i - 1, 0))
      return
    }
    if (e.key === "Enter") {
      e.preventDefault()
      const term = searchTerm.trim()

      const coincidenciaFrecuente = buscarCoincidenciaDeCodigo(frequentAnalyses, term)
      if (coincidenciaFrecuente) {
        handleAddAnalysis(coincidenciaFrecuente)
        return
      }

      // Si el código literal o su abreviatura ya están visibles, no esperamos
      // ninguna petición.
      const coincidenciaVisible = buscarCoincidenciaDeCodigo(orderedResults, term)
      if (coincidenciaVisible) {
        handleAddAnalysis(coincidenciaVisible)
        return
      }
      // No está entre los resultados visibles (debounce o paginación): se
      // resuelve el código y su posible abreviatura antes de usar el resaltado.
      //
      // Solo si el término puede ser un código. Un código no tiene espacios y
      // tiene al menos un dígito (`660001`, `A15`), así que buscar por nombre
      // no paga un viaje al servidor antes de agregar el resaltado.
      if (/^[\w.-]+$/.test(term) && /\d/.test(term)) {
        const fetched = await fetchByCodeOrSuffix(term)
        if (fetched) {
          handleAddAnalysis(fetched)
        }
        // Un código escrito no puede caer silenciosamente en el primer
        // resultado parcial mientras la búsqueda exacta todavía responde.
        if (!fetched) toast.error(`No encontramos el análisis con código o abreviatura "${term}"`)
        return
      }

      // Si Enter llega antes del debounce o mientras responde el servidor,
      // `orderedResults` todavía contiene frecuentes o una búsqueda anterior.
      // Nunca agregar el primer ítem de esa lista para un texto nuevo.
      if (term && (term !== debouncedSearchTerm || isSearching)) {
        latestSearchId.current += 1
        try {
          const response = await apiRequest(
            `${CATALOG_ENDPOINTS.ANALYSIS}?search=${encodeURIComponent(term)}&is_active=true&limit=20&offset=0`,
          )
          if (!response.ok) throw new Error("Búsqueda no disponible")
          const data: PaginatedResponse<Analysis> = await response.json()
          const first = data.results[0]
          if (first) await handleAddAnalysis(first)
          else toast.error(`No encontramos un análisis disponible para "${term}"`)
        } catch {
          toast.error("No se pudo buscar el análisis. Intentá de nuevo.")
        }
        return
      }

      // Texto: agregar el análisis resaltado.
      if (orderedResults.length > 0) {
        handleAddAnalysis(orderedResults[highlightedIndex] ?? orderedResults[0])
      }
    }
  }

  return (
    <div className="relative">
      <div className="relative" ref={campoRef}>
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <Input
          ref={inputRef}
          placeholder="Buscar por nombre o código... (↑↓ para elegir, Enter agrega)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={handleKeyDown}
          className="pl-10 border-gray-300 focus:border-[#204983] focus:ring-[#204983]"
          onFocus={() => searchTerm && setShowResults(true)}
          // Cerrar al perder el foco, pero NO cuando el foco se va a la propia
          // lista: eso lo frena el `onMouseDown` del desplegable, que impide el
          // blur. Ver el comentario de ahí abajo.
          onBlur={() => setShowResults(false)}
        />
        {isSearching && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#204983]" />
          </div>
        )}
      </div>

      {showResults && orderedResults.length > 0 && (
        <div
          ref={resultsRef}
          // EL CLICK EN EL + NO TIENE QUE CERRAR LA LISTA ANTES DE LLEGAR
          // ==============================================================
          // Antes esto se resolvía con `onBlur` + `setTimeout(200)`: se cerraba
          // la lista 200 ms después de perder el foco, esperando que el click
          // llegara primero. Un click normal entra; uno en el que se aprieta y
          // se suelta con calma —o el de un touchpad con la mano apoyada— tarda
          // más que eso, y ahí el `+` se desmontaba entre el mousedown y el
          // mouseup: el click no ocurría nunca y el botón parecía roto.
          //
          // `preventDefault` en el mousedown evita que el input pierda el foco,
          // así no hay blur, no hay carrera y no hace falta adivinar cuánto
          // tarda una persona en soltar el botón.
          onMouseDown={(event) => event.preventDefault()}
          style={{ maxHeight: altoDelDesplegable }}
          className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-y-auto"
        >
          {orderedResults.map((analysis, index) => (
            <div
              key={`analysis-${analysis.id}`}
              data-indice={index}
              ref={index === orderedResults.length - 1 ? setLastElementRef : null}
              // EL MOUSE RESALTA SÓLO SI SE MUEVE
              // ================================
              // Con `onMouseEnter`, bajar con las flechas corría la lista por
              // debajo del mouse quieto, el navegador avisaba que ahora estaba
              // sobre otra fila, y el resaltado volvía a esa: una de cada dos
              // flechas se perdía. Ahora cuenta sólo si el puntero cambió de
              // lugar; la lista moviéndose debajo no.
              onMouseMove={(event) => {
                const antes = ultimoPuntero.current
                if (antes && antes.x === event.clientX && antes.y === event.clientY) return
                ultimoPuntero.current = { x: event.clientX, y: event.clientY }
                if (index !== highlightedIndex) setHighlightedIndex(index)
              }}
              // El nombre de un análisis puede ser largo ("Perfil tiroideo
              // (TSH, T3, T4 libre)"). Sin `min-w-0` el bloque de la izquierda
              // no achica, y en un teléfono el botón de agregar se iba afuera
              // del desplegable: el resultado se veía pero no se podía elegir.
              className={`flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2.5 last:border-b-0 ${
                index === highlightedIndex ? "bg-blue-50" : "hover:bg-slate-50"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-[13px] font-medium text-slate-600">{analysis.code || "Sin código"}</span>
                  <span className="min-w-0 break-words text-sm font-semibold text-slate-800">{analysis.name}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-600">
                  <span>
                    {preciosFijosHabilitados && analysis.cobra_precio_fijo
                      ? `Precio fijo de catálogo: ${formatMoney(analysis.precio_particular)}`
                      : formatCatalogUb(analysis.bio_unit)}
                  </span>
                  {analysis.is_urgent && <span className="font-medium text-rose-700">Urgente</span>}
                  {analysis.is_obsolete && <span className="font-medium text-amber-700">En desuso</span>}
                  {analysis.requires_derivacion && <span>Requiere derivación</span>}
                  {yaEsta(analysis) && (
                    <span className="font-semibold text-[#92400e]">Ya está en el protocolo</span>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddAnalysis(analysis)}
                aria-label={yaEsta(analysis) ? `Agregar ${analysis.name} otra vez` : `Agregar ${analysis.name}`}
                className="h-8 w-8 shrink-0 border-slate-300 p-0 text-[#204983] hover:border-[#204983] hover:bg-blue-50"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ))}

          {isLoadingMore && (
            <div className="flex items-center justify-center p-3 text-sm text-gray-500">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#204983] mr-2" />
              Cargando más análisis...
            </div>
          )}

          {!hasMore && searchResults.length > 0 && (
            <div className="text-center p-2 text-xs text-gray-400">No hay más resultados</div>
          )}
        </div>
      )}

      {showResults && searchTerm && searchResults.length === 0 && !isSearching && (
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-4 text-center text-gray-500">
          <TestTube className="h-8 w-8 mx-auto mb-2 text-gray-300" />
          <p className="text-sm">No se encontraron análisis para "{searchTerm}"</p>
        </div>
      )}

      <AnalisisDuplicadoDialog
        open={cartelAbierto}
        analysis={porDuplicar?.analysis ?? null}
        numero={porDuplicar?.numero ?? 2}
        veces={porDuplicar?.veces ?? 2}
        insuranceId={insuranceId}
        onCancelar={() => setCartelAbierto(false)}
        onConfirmar={() => {
          setCartelAbierto(false)
          if (porDuplicar) void agregar(porDuplicar.analysis, true)
        }}
        onCerrado={() => inputRef.current?.focus()}
      />
    </div>
  )
}

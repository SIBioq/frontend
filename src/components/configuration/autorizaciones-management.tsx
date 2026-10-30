"use client"

import { useCallback, useEffect, useState } from "react"
import { ExternalLink, KeyRound, Loader2, Plus, Save, ShieldCheck, Trash2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { MEDICAL_ENDPOINTS } from "@/config/api"
import { PERMISSIONS } from "@/config/permissions"
import useAuth from "@/contexts/auth-context"
import { useApi } from "@/hooks/use-api"
import { useDebounce } from "@/hooks/use-debounce"
import { useToast } from "@/hooks/use-toast"
import { formatApiError, getErrorMessage } from "@/lib/api-error"

/**
 * Configuración › Autorizaciones: los sitios donde se autorizan órdenes y qué
 * obras sociales van a cada uno. Hoy sólo Kitsun.
 *
 * El usuario y la clave son del laboratorio. La extensión de Chrome los usa
 * para iniciar sesión sola cuando abre Kitsun. La clave se guarda cifrada en el
 * servidor y nunca vuelve a esta pantalla: se ve si hay una, no cuál es.
 */

interface IntegracionKitsun {
  id: number
  nombre: string
  se_puede: boolean
  motivo?: string
}

interface ObraSocialDeLaPagina {
  id: number
  name: string
  kitsun_integracion: number | null
  is_active: boolean
}

interface PaginaDeAutorizacion {
  id: number
  tipo: string
  nombre: string
  url: string
  usuario: string
  activa: boolean
  tiene_clave: boolean
  clave_ilegible: boolean
  actualizada_at: string
  actualizada_por: string | null
  obras_sociales: ObraSocialDeLaPagina[]
  integraciones: IntegracionKitsun[]
}

export function AutorizacionesManagement() {
  const { apiRequest } = useApi()
  const toastActions = useToast()
  const { hasPermission } = useAuth()
  const puedeEditar = hasPermission(PERMISSIONS.MANAGE_AUTHORIZATIONS.codename)

  const [paginas, setPaginas] = useState<PaginaDeAutorizacion[] | null>(null)

  const cargar = useCallback(async () => {
    try {
      const respuesta = await apiRequest(MEDICAL_ENDPOINTS.PAGINAS_DE_AUTORIZACION)
      if (!respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}))
        throw new Error(formatApiError(data, "No se pudieron cargar las páginas de autorización."))
      }
      setPaginas(await respuesta.json())
    } catch (err) {
      toastActions.error("Error", { description: getErrorMessage(err, "No se pudieron cargar las autorizaciones.") })
      setPaginas([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiRequest])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const reemplazar = (pagina: PaginaDeAutorizacion) =>
    setPaginas((antes) => (antes ?? []).map((p) => (p.tipo === pagina.tipo ? pagina : p)))

  if (paginas === null) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#204983]" />
          <div>
            <h4 className="text-sm font-semibold text-gray-800">Autorizaciones</h4>
            <p className="text-xs text-gray-500">
              Las páginas donde se autorizan las órdenes y qué obras sociales van a cada una. Con el usuario y la clave
              cargados, la extensión de Labsalud abre la página, inicia sesión y completa la autorización sola.
            </p>
          </div>
        </div>
        {!puedeEditar && (
          <p className="mt-3 rounded-md bg-gray-50 p-2 text-xs text-gray-600">
            Para cambiar el usuario, la clave o las obras sociales hace falta el permiso «
            {PERMISSIONS.MANAGE_AUTHORIZATIONS.name}».
          </p>
        )}
      </div>

      {paginas.map((pagina) => (
        <Pagina key={pagina.tipo} pagina={pagina} puedeEditar={puedeEditar} onCambio={reemplazar} onRecargar={cargar} />
      ))}
    </div>
  )
}

function Pagina({
  pagina,
  puedeEditar,
  onCambio,
  onRecargar,
}: {
  pagina: PaginaDeAutorizacion
  puedeEditar: boolean
  onCambio: (pagina: PaginaDeAutorizacion) => void
  onRecargar: () => Promise<void>
}) {
  const estado = pagina.clave_ilegible
    ? { texto: "Hay que volver a cargar la clave", clase: "bg-amber-50 text-amber-800" }
    : pagina.usuario && pagina.tiene_clave
      ? { texto: "Inicia sesión sola", clase: "bg-emerald-50 text-emerald-700" }
      : { texto: "Sin usuario o clave: se inicia sesión a mano", clase: "bg-gray-100 text-gray-600" }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 className="text-base font-semibold text-gray-800">{pagina.nombre}</h4>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estado.clase}`}>{estado.texto}</span>
        <a
          href={pagina.url}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-xs text-[#204983] underline-offset-2 hover:underline"
        >
          {new URL(pagina.url).host}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Credenciales pagina={pagina} puedeEditar={puedeEditar} onCambio={onCambio} />
        <ObrasSociales pagina={pagina} puedeEditar={puedeEditar} onRecargar={onRecargar} />
      </div>
    </div>
  )
}

function Credenciales({
  pagina,
  puedeEditar,
  onCambio,
}: {
  pagina: PaginaDeAutorizacion
  puedeEditar: boolean
  onCambio: (pagina: PaginaDeAutorizacion) => void
}) {
  const { apiRequest } = useApi()
  const toastActions = useToast()
  const [usuario, setUsuario] = useState(pagina.usuario)
  const [clave, setClave] = useState("")
  const [guardando, setGuardando] = useState(false)

  useEffect(() => setUsuario(pagina.usuario), [pagina.usuario])

  const guardar = async (cuerpo: Record<string, unknown>, aviso: string) => {
    setGuardando(true)
    try {
      const respuesta = await apiRequest(MEDICAL_ENDPOINTS.PAGINA_DE_AUTORIZACION(pagina.tipo), {
        method: "PATCH",
        body: cuerpo,
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) throw new Error(formatApiError(data, "No se pudo guardar."))
      onCambio(data as PaginaDeAutorizacion)
      setClave("")
      toastActions.success(aviso)
    } catch (err) {
      toastActions.error("Error", { description: getErrorMessage(err, "No se pudo guardar.") })
    } finally {
      setGuardando(false)
    }
  }

  const enviar = (event: React.FormEvent) => {
    event.preventDefault()
    const cuerpo: Record<string, unknown> = { usuario: usuario.trim() }
    if (clave) cuerpo.clave = clave
    void guardar(cuerpo, `Se guardó el usuario${clave ? " y la clave" : ""} de ${pagina.nombre}.`)
  }

  const cambio = usuario.trim() !== pagina.usuario || clave !== ""

  return (
    <form onSubmit={enviar} className="space-y-3" autoComplete="off">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
        <KeyRound className="h-4 w-4 text-[#204983]" />
        Cuenta del laboratorio
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`usuario-${pagina.tipo}`} className="text-sm text-gray-700">
          Usuario
        </label>
        <Input
          id={`usuario-${pagina.tipo}`}
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
          disabled={!puedeEditar || guardando}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`clave-${pagina.tipo}`} className="text-sm text-gray-700">
          Clave
        </label>
        <Input
          id={`clave-${pagina.tipo}`}
          type="password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          disabled={!puedeEditar || guardando}
          // Que el navegador no la ofrezca guardar ni la complete con la de SIBIOQ.
          autoComplete="new-password"
          placeholder={pagina.tiene_clave && !pagina.clave_ilegible ? "Guardada · escribí otra para cambiarla" : ""}
        />
        <p className="text-xs text-gray-500">
          {pagina.clave_ilegible
            ? "La clave guardada no se puede leer (cambió la llave del servidor). Volvé a escribirla."
            : "Se guarda cifrada y no se vuelve a mostrar. Cada vez que alguien la usa para autorizar queda en la auditoría."}
        </p>
      </div>
      {puedeEditar && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            size="sm"
            className="bg-[#204983] hover:bg-[#1a3d6f]"
            disabled={guardando || !cambio}
          >
            {guardando ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
            Guardar
          </Button>
          {pagina.tiene_clave && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={guardando}
              onClick={() => void guardar({ borrar_clave: true }, `Se borró la clave de ${pagina.nombre}.`)}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Borrar la clave
            </Button>
          )}
        </div>
      )}
      {pagina.actualizada_por && (
        <p className="text-xs text-gray-400">
          Última modificación: {pagina.actualizada_por},{" "}
          {new Date(pagina.actualizada_at).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}
        </p>
      )}
    </form>
  )
}

function ObrasSociales({
  pagina,
  puedeEditar,
  onRecargar,
}: {
  pagina: PaginaDeAutorizacion
  puedeEditar: boolean
  onRecargar: () => Promise<void>
}) {
  const { apiRequest } = useApi()
  const toastActions = useToast()
  const [trabajando, setTrabajando] = useState<number | null>(null)
  const [agregando, setAgregando] = useState(false)

  const integracion = (id: number | null) => pagina.integraciones.find((i) => i.id === id)

  const asignar = async (obraSocialId: number, kitsun: number | null, aviso: string) => {
    setTrabajando(obraSocialId)
    try {
      const respuesta = await apiRequest(MEDICAL_ENDPOINTS.INSURANCE_DETAIL(obraSocialId), {
        method: "PATCH",
        body: { kitsun_integracion: kitsun },
      })
      if (!respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}))
        throw new Error(formatApiError(data, "No se pudo cambiar la obra social."))
      }
      await onRecargar()
      toastActions.success(aviso)
      return true
    } catch (err) {
      toastActions.error("Error", { description: getErrorMessage(err, "No se pudo cambiar la obra social.") })
      return false
    } finally {
      setTrabajando(null)
    }
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="text-sm font-medium text-gray-700">Obras sociales que se autorizan en {pagina.nombre}</div>
      {pagina.obras_sociales.length === 0 ? (
        <p className="rounded-md bg-gray-50 p-3 text-xs text-gray-500">Ninguna todavía.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
          {pagina.obras_sociales.map((obra) => {
            const i = integracion(obra.kitsun_integracion)
            return (
              <li key={obra.id} className="flex items-start gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm text-gray-800">
                    <span className="font-medium">{obra.name}</span>
                    {!obra.is_active && <span className="text-xs text-gray-400">(inactiva)</span>}
                  </div>
                  <div className="text-xs text-gray-500">
                    En {pagina.nombre}: {i ? i.nombre : "integración desconocida"}{" "}
                    <span className="tabular-nums">· id {obra.kitsun_integracion}</span>
                  </div>
                  {i && !i.se_puede && <div className="text-xs text-amber-700">A mano: {i.motivo}</div>}
                </div>
                {puedeEditar && (
                  <button
                    type="button"
                    title={`Sacar ${obra.name} de ${pagina.nombre}`}
                    aria-label={`Sacar ${obra.name} de ${pagina.nombre}`}
                    className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                    disabled={trabajando !== null}
                    onClick={() => void asignar(obra.id, null, `${obra.name} ya no se autoriza en ${pagina.nombre}.`)}
                  >
                    {trabajando === obra.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {puedeEditar &&
        (agregando ? (
          <AgregarObraSocial
            pagina={pagina}
            ocupado={trabajando !== null}
            onCancelar={() => setAgregando(false)}
            onAgregar={async (obra, kitsun) => {
              const ok = await asignar(obra.id, kitsun, `${obra.name} se autoriza en ${pagina.nombre}.`)
              if (ok) setAgregando(false)
            }}
          />
        ) : (
          <Button type="button" size="sm" variant="outline" onClick={() => setAgregando(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Agregar obra social
          </Button>
        ))}
    </div>
  )
}

function AgregarObraSocial({
  pagina,
  ocupado,
  onCancelar,
  onAgregar,
}: {
  pagina: PaginaDeAutorizacion
  ocupado: boolean
  onCancelar: () => void
  onAgregar: (obra: { id: number; name: string }, kitsun: number) => Promise<void>
}) {
  const { apiRequest } = useApi()
  const [busqueda, setBusqueda] = useState("")
  const buscado = useDebounce(busqueda, 250)
  const [resultados, setResultados] = useState<{ id: number; name: string }[]>([])
  const [elegida, setElegida] = useState<{ id: number; name: string } | null>(null)
  const [integracion, setIntegracion] = useState("")

  useEffect(() => {
    if (elegida) return
    let vigente = true
    const params = new URLSearchParams({ limit: "8", offset: "0", is_active: "true" })
    if (buscado.trim()) params.set("search", buscado.trim())
    apiRequest(`${MEDICAL_ENDPOINTS.INSURANCES}?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!vigente || !data) return
        const ya = new Set(pagina.obras_sociales.map((o) => o.id))
        setResultados(
          (data.results as { id: number; name: string }[])
            .filter((o) => !ya.has(o.id))
            .map((o) => ({ id: o.id, name: o.name })),
        )
      })
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [apiRequest, buscado, elegida, pagina.obras_sociales])

  return (
    <div className="space-y-3 rounded-md border border-blue-100 bg-blue-50/60 p-3">
      <div className="space-y-1.5">
        <label htmlFor={`agregar-ooss-${pagina.tipo}`} className="text-sm text-gray-700">
          Obra social de Labsalud
        </label>
        {elegida ? (
          <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium">{elegida.name}</span>
            <button type="button" className="text-xs text-gray-500 hover:underline" onClick={() => setElegida(null)}>
              Cambiar
            </button>
          </div>
        ) : (
          <>
            <Input
              id={`agregar-ooss-${pagina.tipo}`}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre"
              autoComplete="off"
              autoFocus
            />
            <ul className="max-h-48 overflow-y-auto rounded-md border border-gray-200 bg-white">
              {resultados.length === 0 ? (
                <li className="px-3 py-2 text-xs text-gray-500">Sin resultados.</li>
              ) : (
                resultados.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left text-sm hover:bg-blue-50"
                      onClick={() => setElegida(o)}
                    >
                      {o.name}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </>
        )}
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`agregar-integracion-${pagina.tipo}`} className="text-sm text-gray-700">
          Cómo figura en {pagina.nombre}
        </label>
        <select
          id={`agregar-integracion-${pagina.tipo}`}
          value={integracion}
          onChange={(e) => setIntegracion(e.target.value)}
          className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-sm"
        >
          <option value="">Elegí…</option>
          {pagina.integraciones.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre}
              {i.se_puede ? "" : " (se autoriza a mano)"}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-[#204983] hover:bg-[#1a3d6f]"
          disabled={!elegida || !integracion || ocupado}
          onClick={() => elegida && void onAgregar(elegida, Number(integracion))}
        >
          {ocupado ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
          Agregar
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"

import useAuth from "@/contexts/auth-context"
import { useTemporada } from "@/contexts/temporada-context"
import { ANIO_DE_LOS_FUEGOS, RegistroDeAvisos, RegistroDeFuegos } from "@/lib/temporadas"
import { CieloDeFuegos, DURACION, INSTANTE_QUIETO } from "./cielo-de-fuegos"

/** Un poco después de entrar, cuando la barra y la pantalla ya terminaron de llegar. */
const ESPERA_AL_ENTRAR = 900
/** Con «reducir movimiento» el texto queda quieto este rato y se va. */
const DURACION_QUIETA = 5000

const registro = new RegistroDeFuegos(window.localStorage)
const avisos = new RegistroDeAvisos(window.localStorage)

interface EspectaculoProps {
  conBoton: boolean
  alTerminar: () => void
}

/** Los fuegos en pantalla. Al desmontarse no queda nada corriendo. */
function Espectaculo({ conBoton, alTerminar }: EspectaculoProps) {
  const refLienzo = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cielo = refLienzo.current && CieloDeFuegos.crear(refLienzo.current, ANIO_DE_LOS_FUEGOS)
    if (!cielo) {
      alTerminar()
      return
    }

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const comienzo = performance.now()
    let cuadro = 0
    const pintar = () => cielo.pintar(quieto ? INSTANTE_QUIETO : (performance.now() - comienzo) / 1000)
    const avanzar = () => {
      pintar()
      cuadro = requestAnimationFrame(avanzar)
    }
    if (quieto) pintar()
    else avanzar()

    // El final lo marca un reloj y no el último cuadro: con la pestaña de
    // fondo el navegador deja de pedir cuadros.
    const reloj = window.setTimeout(alTerminar, quieto ? DURACION_QUIETA : DURACION * 1000)
    const alRedimensionar = () => {
      cielo.medir()
      pintar()
    }
    const alApretar = (e: KeyboardEvent) => {
      if (e.key === "Escape") alTerminar()
    }
    window.addEventListener("resize", alRedimensionar)
    window.addEventListener("keydown", alApretar)
    return () => {
      cancelAnimationFrame(cuadro)
      window.clearTimeout(reloj)
      window.removeEventListener("resize", alRedimensionar)
      window.removeEventListener("keydown", alApretar)
    }
  }, [alTerminar])

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      <canvas ref={refLienzo} aria-hidden="true" className="h-full w-full" />
      <p role="status" className="sr-only">
        ¡Feliz {ANIO_DE_LOS_FUEGOS}!
      </p>
      {conBoton ? (
        <button
          type="button"
          onClick={alTerminar}
          className="pointer-events-auto absolute bottom-8 left-1/2 h-11 -translate-x-1/2 rounded-[10px] bg-white px-6 text-[15px] font-semibold text-[#204983] shadow-lg transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Cerrar
        </button>
      ) : null}
    </div>
  )
}

/**
 * LOS FUEGOS DE AÑO NUEVO.
 * ========================
 * En los dos primeros inicios de sesión de 2027 de cada usuario, el cielo
 * escribe «Feliz 2027». El segundo trae un botón para cerrarlo. Los clics pasan
 * de largo: se puede trabajar mientras dura.
 *
 * Va adentro del Router y afuera de las rutas: así cambiar de pantalla no corta
 * ni repite el espectáculo. Recargar o renovar la sesión no lo dispara, porque
 * depende de `ingreso`, que sólo cambia al iniciar sesión.
 */
export function FuegosDeAnioNuevo() {
  const { user, ingreso } = useAuth()
  const { temporada } = useTemporada()
  const enElLogin = useLocation().pathname === "/login"
  const [enCurso, setEnCurso] = useState<{ ingreso: number; conBoton: boolean } | null>(null)
  const ultimoAtendido = useRef(0)

  const usuario = user?.id
  const nombreDeUsuario = user?.username
  // Con la contraseña prestada primero va ese diálogo; en el login, los códigos
  // de recuperación del segundo factor. Los fuegos esperan.
  const listo = !enElLogin && !user?.must_change_password
  const claveDeTemporada = temporada?.clave

  useEffect(() => {
    if (!listo || usuario === undefined || !nombreDeUsuario) return
    if (ingreso === 0 || ingreso === ultimoAtendido.current) return
    const cual = registro.ingresoQueToca(usuario, new Date())
    if (cual === null) return

    // Los fuegos ya saludan: hoy no hace falta además el aviso de temporada.
    if (claveDeTemporada) avisos.anotar(nombreDeUsuario, claveDeTemporada, new Date())

    const reloj = window.setTimeout(() => {
      ultimoAtendido.current = ingreso
      if (registro.anotar(usuario, cual)) setEnCurso({ ingreso, conBoton: cual > 1 })
    }, ESPERA_AL_ENTRAR)
    return () => window.clearTimeout(reloj)
  }, [listo, usuario, nombreDeUsuario, ingreso, claveDeTemporada])

  const [terminar] = useState(() => () => setEnCurso(null))

  // Si la sesión se cerró en el medio, los fuegos se van con ella.
  if (!enCurso || !user || enCurso.ingreso !== ingreso) return null
  return <Espectaculo conBoton={enCurso.conBoton} alTerminar={terminar} />
}

"use client"

import { useEffect, type ReactNode } from "react"
import { toast } from "sonner"

import useAuth from "@/contexts/auth-context"
import { useTemporada } from "@/contexts/temporada-context"
import { RegistroDeAvisos, type IconoDelAviso } from "@/lib/temporadas"
import { CopasBrindando } from "./copas-brindando"

/** Un poco después de entrar, cuando la barra y la pantalla ya terminaron de llegar. */
const ESPERA_AL_ENTRAR = 900
const DURACION = 6000

function EstrellaChica() {
  return (
    <svg width="16" height="20" viewBox="0 0 24 30" aria-hidden="true">
      <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 30 L9.8 14.2 L0 12 L9.8 9.8 Z" fill="#E8B949" />
    </svg>
  )
}

const ICONOS: Record<IconoDelAviso, () => ReactNode> = {
  estrella: () => <EstrellaChica />,
  copas: () => <CopasBrindando ancho={20} />,
}

const registro = new RegistroDeAvisos(window.localStorage)

/**
 * EL SALUDO DE LAS FIESTAS.
 * =========================
 * Un aviso, abajo a la derecha como todos los de la app: «¡Felices fiestas,
 * Laura!». Sale una vez por día y por usuario en esta PC, al entrar. Va
 * montado en el Layout, que existe sólo con la sesión iniciada; no dibuja nada.
 */
export function AvisoDeTemporada() {
  const { user } = useAuth()
  const { adornos } = useTemporada()

  useEffect(() => {
    if (!user || !adornos) return
    const hoy = new Date()
    if (registro.yaSaludo(user.username, adornos.clave, hoy)) return

    const reloj = window.setTimeout(() => {
      // Se vuelve a mirar: los fuegos de Año Nuevo pueden haber saludado recién.
      if (registro.yaSaludo(user.username, adornos.clave, hoy)) return
      registro.anotar(user.username, adornos.clave, hoy)
      const nombre = user.first_name?.trim() || user.username
      toast(adornos.saludar(nombre), { icon: ICONOS[adornos.iconoDelAviso](), duration: DURACION })
    }, ESPERA_AL_ENTRAR)
    return () => window.clearTimeout(reloj)
  }, [user, adornos])

  return null
}

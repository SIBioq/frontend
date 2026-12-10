"use client"

import { forwardRef, useCallback, useEffect, useRef, type KeyboardEvent, type MouseEvent, type RefObject } from "react"
import { Link } from "react-router-dom"
import { LogOut } from "lucide-react"

import useAuth from "@/contexts/auth-context"
import { getVisibleUserMenuItems } from "@/config/user-menu-items"
import { SessionNotificationToggle } from "@/components/session-notification-toggle"
import { AdornoDelAvatar, InterruptorDeAdornos } from "@/components/temporada"
import { useGotaDelMenu } from "@/hooks/use-gota-del-menu"
import type { User } from "@/types"

/**
 * EL USUARIO EN LA BARRA.
 * =======================
 * Se ve con su nombre, no con el usuario: «MG María». Sin flechita: al tocarlo
 * se despliega el menú y el botón queda marcado en gris mientras está abierto.
 * El nombre crece hasta 120 px y si no entra se corta con «…». La barra se
 * mide con el nombre en su mínimo (40 px), así los cortes entre los tres
 * estados no dependen de quién inició sesión.
 *
 * Se abre con un clic, un toque, Enter o espacio —nunca al pasar el mouse—,
 * así anda igual con el dedo y con el teclado.
 */

const nombreVisible = (user: User) => user.first_name?.trim() || user.username

const inicialesDe = (user: User) => {
  const nombre = user.first_name?.trim()
  const apellido = user.last_name?.trim()
  if (nombre && apellido) return `${nombre[0]}${apellido[0]}`.toUpperCase()
  if (nombre) return nombre.slice(0, 2).toUpperCase()
  return user.username.slice(0, 2).toUpperCase()
}

function Avatar({ user }: { user: User }) {
  return (
    // `relative`: en las fiestas el avatar lleva puesto su adorno (gorrito, copas).
    <span className="relative h-8 w-8 flex-shrink-0">
      {user.photo ? (
        <img src={user.photo} alt="" className="h-8 w-8 rounded-full border border-gray-300 object-cover" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#204983] text-[13px] font-semibold tracking-[0.02em] text-white">
          {inicialesDe(user)}
        </span>
      )}
      <AdornoDelAvatar />
    </span>
  )
}

interface BotonDeUsuarioProps {
  user: User
  abierto: boolean
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void
  /** En la copia que se usa para medir la barra el nombre va en su mínimo. */
  paraMedir?: boolean
  celular?: boolean
  controla?: string
}

export const BotonDeUsuario = forwardRef<HTMLButtonElement, BotonDeUsuarioProps>(function BotonDeUsuario(
  { user, abierto, onClick, paraMedir = false, celular = false, controla },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      tabIndex={paraMedir ? -1 : undefined}
      aria-haspopup="menu"
      aria-expanded={abierto}
      aria-controls={controla}
      aria-label={`Menú de ${nombreVisible(user)}`}
      className={`flex h-10 min-w-0 flex-shrink items-center rounded-[10px] text-sm font-medium text-gray-700 transition-colors duration-150 hover:bg-slate-100 ${
        abierto ? "bg-slate-100" : ""
      } ${celular ? "w-10 flex-shrink-0 justify-center" : "gap-2 pl-1 pr-2.5"}`}
    >
      <Avatar user={user} />
      {/* En el celular va sólo el avatar: el nombre está adentro del menú. */}
      {celular ? null : (
        <span
          className={`overflow-hidden text-ellipsis whitespace-nowrap ${paraMedir ? "w-10" : "min-w-10 max-w-[120px]"}`}
        >
          {nombreVisible(user)}
        </span>
      )}
    </button>
  )
})

interface MenuDeUsuarioProps {
  id: string
  abierto: boolean
  celular: boolean
  /** Se abrió con el teclado: el foco va al primer ítem. */
  conTeclado: boolean
  onCerrar: (devolverFoco?: boolean) => void
  onCerrarSesion: () => void
  /** La barra de la que cuelga: se deforma para abrir el menú. */
  barra: RefObject<HTMLElement | null>
  /** Radio de las esquinas de abajo de la barra. */
  radioDeLaBarra: number
}

/** La sombra de la barra (`shadow-lg`), para la silueta: un SVG no tiene `box-shadow`. */
const SOMBRA_DE_LA_SILUETA = "drop-shadow(0 8px 10px rgb(0 0 0 / 0.08)) drop-shadow(0 3px 4px rgb(0 0 0 / 0.07))"

/**
 * El menú, como parte de la barra: la barra se deforma y le crece una gota
 * hacia abajo en el borde derecho, como en el panel de AVIZOR (ver
 * `useGotaDelMenu`). La forma la pinta una silueta SVG detrás de la barra y del
 * menú; la caja del menú es transparente y sólo lleva el contenido. En el
 * celular va a todo el ancho, con ítems de 48 px.
 */
export const MenuDeUsuario = forwardRef<HTMLDivElement, MenuDeUsuarioProps>(function MenuDeUsuario(
  { id, abierto, celular, conTeclado, onCerrar, onCerrarSesion, barra, radioDeLaBarra },
  ref,
) {
  const { user, hasPermission } = useAuth()
  const lista = useRef<HTMLDivElement>(null)
  const caja = useRef<HTMLDivElement | null>(null)
  const { svg, trazo } = useGotaDelMenu({ abierto, barra, menu: caja, radio: radioDeLaBarra })

  // La caja la usan la barra (clic afuera) y la gota (medir y animar).
  const refDeLaCaja = useCallback(
    (el: HTMLDivElement | null) => {
      caja.current = el
      if (typeof ref === "function") ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )

  useEffect(() => {
    if (!abierto || !conTeclado) return
    lista.current?.querySelector<HTMLElement>("[data-item]")?.focus()
  }, [abierto, conTeclado])

  if (!user) return null
  const items = getVisibleUserMenuItems({ user, hasPermission })

  // Las flechas recorren los ítems; Esc cierra y devuelve el foco al botón.
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const todos = Array.from(lista.current?.querySelectorAll<HTMLElement>("[data-item]:not(:disabled)") ?? [])
    const actual = todos.indexOf(document.activeElement as HTMLElement)
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      const paso = e.key === "ArrowDown" ? 1 : -1
      todos[(actual + paso + todos.length) % todos.length]?.focus()
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault()
      todos[e.key === "Home" ? 0 : todos.length - 1]?.focus()
    } else if (e.key === "Escape") {
      e.preventDefault()
      onCerrar(true)
    }
  }

  const alto = celular ? "min-h-12 text-[15px]" : "min-h-10 text-sm"
  // La entrada de a uno y la salida las anima `useGotaDelMenu`.
  const claseDeItem = `flex w-full items-center gap-3 rounded-lg px-3 text-left text-gray-700 no-underline outline-none transition-colors duration-100 hover:bg-slate-100 focus-visible:bg-slate-100 ${alto}`

  return (
    <>
      {/* La silueta: barra + gota en un solo trazo, detrás de los dos. */}
      <svg
        ref={svg}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 -z-10 overflow-visible"
        style={{ filter: SOMBRA_DE_LA_SILUETA }}
      >
        <path ref={trazo} fill="#fff" />
      </svg>
      <div
        ref={refDeLaCaja}
        id={id}
        // `inert` cerrado: sigue en el DOM para poder medir y animar, pero no
        // se tabula. La visibilidad la maneja `useGotaDelMenu`.
        inert={!abierto}
        className={`absolute top-full z-40 ${celular ? "inset-x-0" : "right-0 w-60"}`}
      >
        <div
          ref={lista}
          role="menu"
          aria-label="Menú de usuario"
          onKeyDown={alTeclear}
          className={`flex flex-col gap-0.5 p-2 ${celular ? "max-h-[70dvh] overflow-y-auto overscroll-contain" : ""}`}
        >
          <div className="px-3 pb-2.5 pt-1.5">
            <p className="m-0 truncate text-sm font-medium text-gray-900">
              {[user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}
            </p>
            <p className="m-0 truncate text-xs text-gray-500">{user.username}</p>
          </div>
          {items.map(({ id: clave, to, label, icon: Icono }) => (
            <Link
              key={clave}
              to={to}
              role="menuitem"
              data-item=""
              onClick={() => onCerrar()}
              className={claseDeItem}
            >
              <Icono className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
          <hr className="mx-2 my-1.5 border-slate-100" />
          <InterruptorDeAdornos onDone={() => onCerrar()} className={claseDeItem} />
          <SessionNotificationToggle
            itemDeMenu
            onDone={() => onCerrar()}
            className={`${claseDeItem} !space-x-0 !px-3 !py-0`}
          />
          <button
            type="button"
            role="menuitem"
            data-item=""
            onClick={onCerrarSesion}
            className={`${claseDeItem} !text-red-700 hover:!bg-red-50 focus-visible:!bg-red-50`}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </>
  )
})

# Adornos de temporada: Navidad y Año Nuevo

| | |
|---|---|
| **Fecha** | 2026-12-10 |
| **Rama** | claude/ecstatic-thompson-joc6rt |
| **Estado** | hecho, sin desplegar |
| **Tipo** | feature (solo frontend) |

## Qué se pidió

Algo de Navidad en la página, llevado para el lado del Nacimiento y pensado
para Argentina (nada invernal). Se diseñó en un canvas y se eligió:

- La barra con el logo **solo texto** (sin el matraz), el **pesebre** a la
  izquierda y la **estrella de Belén** sobre el techo.
- El **avatar** con un gorrito en Navidad y dos copas brindando en Año Nuevo.
- Un **aviso** al iniciar sesión: «¡Felices fiestas, Laura!» o «¡Feliz Año
  Nuevo, Laura!», sin más texto.
- El **login** con el pesebre arriba de «Bienvenido» y foquitos de colores
  sobre el borde del panel.
- Sin luces en la barra y sin versículo.

## Qué se hizo

### Dominio (`src/lib/temporadas/`)

| Archivo | Responsabilidad |
|---|---|
| `rango-de-dias.ts` | `RangoDeDias`: un tramo del año que se repite (cruza el año si hace falta). |
| `temporada.ts` | `Temporada` (abstracta): rango, saludo, adorno del avatar, ícono del aviso, colores de las luces y si el Niño está en el pesebre. |
| `navidad.ts` | `Navidad`: 8/12 al 25/12. Gorrito. El Niño aparece a las 00:00 del 25. |
| `anio-nuevo.ts` | `AnioNuevo`: 26/12 al 1/1. Copas. El Niño ya está en el pesebre. |
| `calendario-de-temporadas.ts` | `CalendarioDeTemporadas`: cuál corre en una fecha. Único lugar donde se enumeran. |
| `registro-de-avisos.ts` | `RegistroDeAvisos`: recuerda en esta PC a quién se saludó hoy. |

### Estado compartido (`src/contexts/temporada-context.tsx`)

`TemporadaProvider` mira la fecha una vez por minuto (el Niño aparece a la
medianoche sin recargar), le pregunta al calendario y guarda en `localStorage`
(`adornos-de-temporada`) si el usuario quiere ver los adornos. `useTemporada()`
devuelve `temporada`, `adornos` (null si no hay fiestas o están apagados),
`hayNinoEnElPesebre` y `alternarAdornos`.

En desarrollo se puede forzar con `?temporada=navidad`, `?temporada=anio-nuevo`
o `?temporada=ninguna` (queda hasta cerrar la pestaña).

### Adornos (`src/components/temporada/`)

| Componente | Dónde va |
|---|---|
| `Pesebre`, `EstrellaDeBelen`, `PesebreConEstrella` | Barra (38 px; 22 px en celular) y login (84 px, con haz de luz). La estrella brilla y suelta chispas al tocarla, sin navegar. |
| `GorroNavideno`, `CopasBrindando`, `AdornoDelAvatar` | Avatar del botón de usuario. El adorno sale de un registro `adorno → componente`. |
| `LucesDelPanel` + `geometria-de-las-luces.ts` | Login: un cable que abraza el borde del panel. Se dibuja fuera del panel (que tiene `overflow-hidden`) y se mide con `ResizeObserver`. Se apaga cuando el panel se convierte en la barra. |
| `AvisoDeTemporada` | Montado en el `Layout`. Un toast de sonner, una vez por día y por usuario. |
| `InterruptorDeAdornos` | Ítem «Quitar adornos» / «Poner adornos» del menú de usuario, solo en temporada. |
| `adornos.css` | Animaciones. Con «reducir movimiento» quedan quietas. |

### Cambios en pantallas existentes

- `navbar.tsx`: el logo y su copia de medición usan `contenidoDelLogo`, que en
  temporada pone el pesebre y `public/logo_texto.svg` (nuevo: el logo sin el
  ícono). La medición de las tres formas de la barra sigue funcionando.
- `user-dropdown.tsx`: el avatar es `relative` y lleva `AdornoDelAvatar`; el
  menú suma el interruptor.
- `login.tsx`: pesebre arriba del saludo y `LucesDelPanel`.
- `layout.tsx`: monta `AvisoDeTemporada`. `App.tsx`: monta `TemporadaProvider`.

Fuera de temporada (del 2 de enero al 7 de diciembre) todo se ve como antes.

## Requerimientos

### Funcionales

| Id | Requerimiento |
|---|---|
| RF1 | Del 8/12 al 25/12 rige la temporada Navidad; del 26/12 al 1/1, Año Nuevo; el resto del año, ninguna. |
| RF2 | En temporada, la barra muestra el logo sin ícono, el pesebre a su izquierda y la estrella de Belén sobre el techo. |
| RF3 | El Niño aparece en el pesebre desde las 00:00 del 25/12 y sigue en Año Nuevo. |
| RF4 | Tocar la estrella la hace brillar con chispas; no navega ni abre la búsqueda. |
| RF5 | El avatar lleva gorrito en Navidad y copas brindando (abajo a la izquierda) en Año Nuevo. |
| RF6 | Al entrar, sale un aviso «¡Felices fiestas, {nombre}!» o «¡Feliz Año Nuevo, {nombre}!», una vez por día y por usuario. |
| RF7 | El login muestra el pesebre arriba de «Bienvenido» y foquitos sobre el borde del panel, con los colores de la temporada. |
| RF8 | El usuario puede quitar y volver a poner los adornos desde su menú; la preferencia queda en esa PC. |

### No funcionales

| Id | Requerimiento |
|---|---|
| RNF1 | Con «reducir movimiento» del sistema, ningún adorno se anima. |
| RNF2 | Ningún adorno tapa un acceso ni recibe clics, salvo la estrella, que es un botón accesible (Tab + Enter). |
| RNF3 | Agregar una temporada no obliga a tocar la barra, el login ni el avatar (OCP). |
| RNF4 | Sin backend nuevo: todo se decide con la fecha de la PC. |
| RNF5 | La barra sigue eligiendo bien entre sus tres formas con el logo de temporada. |

## Casos de uso

```plantuml
@startuml
left to right direction
actor Usuario
actor "Reloj de la PC" as Reloj
rectangle "LabSalud (frontend)" {
  usecase "CU1 Ver adornos de temporada" as CU1
  usecase "CU2 Recibir el saludo de fiestas" as CU2
  usecase "CU3 Hacer brillar la estrella" as CU3
  usecase "CU4 Quitar o poner los adornos" as CU4
  usecase "CU5 Cambiar de temporada" as CU5
}
Usuario --> CU1
Usuario --> CU2
Usuario --> CU3
Usuario --> CU4
Reloj --> CU5
CU2 ..> CU1 : <<include>>
@enduml
```

| Caso | Actor | Flujo principal | Alternativas |
|---|---|---|---|
| CU1 Ver adornos | Usuario | 1. Abre el login o una pantalla. 2. El sistema consulta la temporada vigente. 3. Dibuja pesebre, estrella, logo de texto, adorno del avatar y, en el login, las luces. | 2a. No hay temporada o están apagados: se ve todo como siempre. |
| CU2 Saludo | Usuario | 1. Inicia sesión. 2. El sistema ve que hoy no lo saludó. 3. Muestra el aviso y lo anota. | 2a. Ya lo saludó hoy: no muestra nada. |
| CU3 Estrella | Usuario | 1. Toca la estrella. 2. El sistema dibuja chispas durante 1,2 s. | 1a. Reducir movimiento: no hay chispas. |
| CU4 Quitar/poner | Usuario | 1. Abre su menú. 2. Elige «Quitar adornos». 3. El sistema guarda la preferencia y saca los adornos. | 2a. «Poner adornos»: vuelven. |
| CU5 Cambio de temporada | Reloj | 1. Pasa un minuto. 2. El sistema recalcula la temporada y si el Niño está en el pesebre. 3. Redibuja si cambió. | — |

## Diagrama de clases

```plantuml
@startuml
class RangoDeDias {
  +desde: DiaDelAnio
  +hasta: DiaDelAnio
  +contiene(fecha: Date): boolean
  +cruzaElAnio(): boolean
}
abstract class Temporada {
  +clave: string
  +rango: RangoDeDias
  +estaVigente(fecha: Date): boolean
  +{abstract} saludar(nombre: string): string
  +{abstract} adornoDelAvatar: AdornoDelAvatar
  +{abstract} iconoDelAviso: IconoDelAviso
  +{abstract} coloresDeLasLuces: string[]
  +{abstract} hayNinoEnElPesebre(fecha: Date): boolean
}
class Navidad
class AnioNuevo
class CalendarioDeTemporadas {
  -temporadas: Temporada[]
  +vigente(fecha: Date): Temporada | null
  +porClave(clave: string): Temporada | null
}
class RegistroDeAvisos {
  -almacen: AlmacenDeTexto
  +yaSaludo(usuario, temporada, fecha): boolean
  +anotar(usuario, temporada, fecha): void
}
class TemporadaProvider <<React context>> {
  +temporada: Temporada | null
  +adornos: Temporada | null
  +hayNinoEnElPesebre: boolean
  +alternarAdornos(): void
}
Temporada <|-- Navidad
Temporada <|-- AnioNuevo
Temporada *-- RangoDeDias
CalendarioDeTemporadas o-- "1..*" Temporada
TemporadaProvider --> CalendarioDeTemporadas
AvisoDeTemporada --> TemporadaProvider
AvisoDeTemporada --> RegistroDeAvisos
PesebreConEstrella --> TemporadaProvider
AdornoDelAvatar --> TemporadaProvider
LucesDelPanel --> TemporadaProvider
InterruptorDeAdornos --> TemporadaProvider
@enduml
```

Patrones: **Experto en información** (cada `Temporada` sabe su rango, saludo y
adornos; `RangoDeDias` sabe si contiene una fecha), **Polimorfismo** (los
componentes piden a la temporada qué dibujar, sin `if` por temporada),
**Fabricación pura** (`RegistroDeAvisos`, `geometria-de-las-luces`),
**Indirección** (el contexto entre la UI y el calendario) y **Abierto/cerrado**
(una temporada nueva es una clase y una línea en el calendario).

## Máquina de estados

```plantuml
@startuml
[*] --> SinTemporada
SinTemporada --> Navidad : 8/12 00:00
state Navidad {
  [*] --> EsperandoAlNino
  EsperandoAlNino --> ConElNino : 25/12 00:00
}
Navidad --> AnioNuevo : 26/12 00:00
AnioNuevo --> SinTemporada : 2/1 00:00

state "Adornos" as Adornos {
  [*] --> Puestos
  Puestos --> Quitados : «Quitar adornos»
  Quitados --> Puestos : «Poner adornos»
}
@enduml
```

## Secuencia: entrar y recibir el saludo

```plantuml
@startuml
actor Usuario
participant Login
participant "TemporadaProvider" as TP
participant "CalendarioDeTemporadas" as Cal
participant Layout
participant "AvisoDeTemporada" as Aviso
participant "RegistroDeAvisos" as Reg
participant "sonner (toast)" as Toast

TP -> Cal : vigente(ahora)
Cal --> TP : Navidad
Usuario -> Login : usuario y contraseña
Login --> Usuario : panel → barra (las luces se apagan)
Layout -> Aviso : monta
Aviso -> TP : adornos
Aviso -> Reg : yaSaludo(laura, navidad, hoy)
Reg --> Aviso : false
Aviso -> Reg : anotar(laura, navidad, hoy)
Aviso -> Toast : «¡Felices fiestas, Laura!»
@enduml
```

## Cómo probarlo

1. `npm run dev` y abrir `http://localhost:5173/login?temporada=navidad`.
2. Probar también `?temporada=anio-nuevo` y `?temporada=ninguna`.
3. Con la sesión iniciada: el aviso sale una sola vez por día. Para verlo de
   nuevo, borrar las claves `aviso-de-temporada:*` de `localStorage`.
4. Menú de usuario → «Quitar adornos» y «Poner adornos».

## Pendiente o fuera de alcance

- Reyes (2 al 6 de enero) quedó fuera: sería una clase `Reyes` más en el
  calendario.
- La fecha es la de la PC; no hay forma de prender los adornos desde el backend.

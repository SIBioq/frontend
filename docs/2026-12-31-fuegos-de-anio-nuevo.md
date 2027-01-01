# Fuegos artificiales de Año Nuevo

## Pedido

Que al iniciar sesión por primera vez en 2027 haya fuegos artificiales. El
usuario eligió, entre tres diseños dibujados, el que oscurece la pantalla y
escribe «Feliz 2027», y ajustó:

- salen sólo en los **dos primeros inicios de sesión de 2027** de cada usuario;
- el primero va sin botón y el segundo trae **«Cerrar»**.

## Qué hace

- A los 0,9 s de entrar, la pantalla se hace de noche y los cohetes escriben
  «Feliz 2027». Dura 9,4 s y se va solo.
- Los clics pasan de largo: se puede trabajar mientras dura. Escape también lo
  cierra, en los dos ingresos.
- Con «reducir movimiento» del sistema se ve una imagen quieta durante 5 s.
- Recargar la página o renovar la sesión no lo dispara; tampoco el año 2028.
- Si el ingreso es el 1 de enero, reemplaza al saludo «¡Feliz Año Nuevo…!» de
  [los adornos de temporada](2026-12-10-adornos-de-temporada.md) de ese día. No
  depende del interruptor de adornos ni de la fecha de la temporada: el primer
  ingreso de alguien puede ser el 4 de enero o más tarde.

## Decisiones

- **La cuenta vive en el navegador** (`localStorage`), no en el backend, que no
  tiene dónde guardar preferencias por usuario. En otra computadora, o si se
  borran los datos del navegador, la cuenta empieza de nuevo. La clave es
  `fuegos-de-anio-nuevo:2027:<id de usuario>` y el valor, `1` o `2`: sin datos
  personales. Si el navegador no deja guardar, los fuegos no salen, para que no
  se repitan en cada ingreso.
- **El año se mira en hora de Argentina**, no en la de la máquina ni en UTC.
- **`ingreso` en el contexto de sesión** cuenta los inicios de sesión desde que
  cargó la página. Se suma en `completeSession`, por donde pasan el ingreso
  directo y el de segundo factor.
- **Montado fuera de las rutas**: cambiar de pantalla no lo corta. Espera a que
  se cierren el cambio de contraseña obligatorio y los códigos de recuperación.
- **Sin dependencias nuevas.** Las chispas son una función del tiempo: en una
  máquina lenta se saltean cuadros, pero dura lo mismo.

## Archivos

- `src/lib/temporadas/registro-de-fuegos.ts`: a quién le toca y la cuenta.
- `src/components/temporada/cielo-de-fuegos.ts`: el dibujo.
- `src/components/temporada/fuegos-de-anio-nuevo.tsx`: cuándo sale y el botón.
- `src/contexts/auth-context.tsx` (`ingreso`), `src/App.tsx` y
  `aviso-de-temporada.tsx`.

## Pruebas

En el navegador, con el reloj simulado y una API de prueba:

| Caso | Resultado |
|---|---|
| 31/12/2026 23:30 de Argentina (ya 2027 en UTC) | no sale |
| Primer ingreso, 4/1/2027 | sale sin botón y termina solo a los 9,4 s |
| Recargar después del primero | no sale |
| Segundo ingreso | sale con «Cerrar», que lo quita |
| Tercer ingreso | no sale |
| Otro usuario en la misma computadora | sale |
| 1/1/2027 | sale, sin el saludo de temporada encima |
| 1/1/2028 | no sale; vuelve el saludo de temporada |
| Movimiento reducido (simulado) | imagen quieta, se va a los 5 s |
| Celular, 375 × 812 | entra completo y los botones de abajo se alcanzan |

No se probó el ingreso con segundo factor ni un celular físico.

## Pendiente

Pasado 2027 se puede borrar: los tres archivos, `ingreso` y la línea de `App.tsx`.

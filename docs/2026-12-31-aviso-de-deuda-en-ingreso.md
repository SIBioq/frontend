# Aviso de deuda en el ingreso

**Fecha:** 2026-12-31 · **Rama:** `feature/aviso-de-deuda` (backend y frontend)

## Qué se pidió

Al elegir un paciente en la creación de protocolos, avisar si debe de protocolos
anteriores: total y, por cada uno, número, fecha, importe y acceso para abrirlo.

## Cómo se usa

El cartel rojo aparece dentro de «Información del Paciente», debajo del DNI. Se
ven los tres protocolos más nuevos y el resto se despliega. «Abrir» lleva al
protocolo en otra pestaña; al volver al ingreso el importe se actualiza solo.

- Sólo avisa: no frena el ingreso ni suma la deuda a lo que se cobra ahora.
- Sin deuda no aparece nada.
- Si no se pudo consultar, lo dice y ofrece «Reintentar».
- Lo ve cualquier usuario con sesión, igual que los saldos de la ficha del paciente.

## Decisiones

- **Dentro de la ficha** y no debajo del buscador: opción elegida por el usuario
  sobre el diseño dibujado. Mientras se edita el paciente la ficha se reemplaza
  por el formulario, y el aviso vuelve al terminar.
- **`rel="opener"` en «Abrir»**: la marca de sesión vive en `sessionStorage`, y una
  pestaña abierta con `noopener` (lo que hace `_blank` por defecto) no la hereda y
  cae en el login. Es un enlace interno, del mismo origen.
- **Sólo vale la última consulta**: una respuesta atrasada no pisa a la nueva ni
  muestra la deuda de un paciente en la ficha de otro.

## Archivos

- `src/hooks/use-deuda-anterior.ts`: consulta, relectura al volver y reintento.
- `src/components/ingreso/components/aviso-de-deuda.tsx`: el cartel.
- `src/components/ingreso/components/patient-info.tsx`: lo muestra.
- `src/config/api.ts`: `PROTOCOL_ENDPOINTS.DEUDA_ANTERIOR`.

Qué cuenta como deuda lo decide el backend: ver el documento del mismo nombre en
`backend/docs/`.

## Cómo se probó

`npx tsc -b` y eslint sin errores. En el navegador, con pacientes inventados en una
base temporal: uno, muchos y sin deuda; cambio de paciente; «Abrir» en otra pestaña
con la sesión puesta; falla y reintento; borrador restaurado; celular de 375 px.

La relectura al volver se probó disparando `visibilitychange` a mano: el navegador
automatizado no lo emite al cambiar de pestaña.

## Pendiente

- El frontend no tiene tests automáticos; lo de arriba se verificó a mano.

# Análisis duplicado: cartel, etiqueta y filas por detalle

Rama `feature/analisis-duplicado`, junto con la del mismo nombre en `backend`. El
manual, las decisiones y lo que falta verificar están en
`backend/docs/2026-12-30-analisis-duplicado.md`.
Diseño aprobado: https://claude.ai/artifact/Rjq4v3FdJtMAwRFim76BGM

## Qué se hizo

- `components/common/analisis-duplicado-dialog.tsx`: el cartel, igual en el ingreso y
  en «Agregar análisis». Abre con el foco en Cancelar.
- `components/common/etiqueta-duplicado.tsx`: etiqueta ámbar «Duplicado».
- `lib/analisis-repetidos.ts`: clave por fila, número y cotización por fila. El
  `id` del análisis ya no identifica una fila, tampoco en el borrador del ingreso.
- `use-protocol-results.ts`: resultados y submódulos agrupados por
  `protocol_detail_id`.
- `lib/result-formulas.ts`: `resolveComponent` busca primero en el mismo detalle y no
  elige entre repetidos de otro análisis. Es espejo de `dependencias.py` del backend:
  si cambia uno, cambia el otro.
- `protocol-card.tsx`: el informe se pide con `detail_ids`.

## Al desplegar

El backend va primero: el anterior ignora `detail_ids` y mandaría todos los análisis.

## Cómo se probó

`tsc -b` limpio y eslint sin errores. Seis pruebas de fórmulas corridas aparte, no
versionadas porque el repo no tiene framework de tests. Recorrido en navegador con
datos inventados: ingreso, borrador, agregar, quitar, resultados, validación e
informe. En tamaño de celular sólo se vio
«Agregar análisis» con su cartel.

# Fórmulas: cálculo sin `Function()` para convivir con la CSP

## Pedido
En producción el hemograma no calculaba VCM, HCM ni CHCM: los componentes
estaban cargados (por ejemplo Hematocrito 42 y GR 5), la explicación de la
fórmula los mostraba, pero el resultado quedaba en `= –` y la fila con el badge
"fórmula pendiente". Había que confirmar si afectaba a todas las fórmulas.

## Causa
Afectaba a **todas** las fórmulas, sólo en producción.

- `evaluateExpression` (`src/lib/result-formulas.ts`) ejecutaba la expresión
  con `Function(...)`.
- El commit `354d8dc` (2026-12-13, cabeceras de seguridad en Vercel) agregó en
  `vercel.json` una Content-Security-Policy con `script-src` sin
  `'unsafe-eval'`. El navegador bloquea `Function()`, el `catch` devolvía
  `null` y ninguna fórmula llegaba a un valor.
- En `npm run dev` no se ve: Vite no manda las cabeceras de `vercel.json`.

## Cambio
`evaluateExpression` ahora resuelve la cuenta con un parser de descenso
recursivo propio. Acepta lo mismo que aceptaba el filtro anterior —números,
`+ - * /`, potencia `**`, signo unario y paréntesis— y devuelve `null` ante
cualquier otra cosa, una expresión mal formada o un resultado no finito
(división por cero). Precedencia: paréntesis > potencia (asocia a la derecha)
> signo unario > `* /` > `+ -`.

La CSP queda como está: no se agrega `'unsafe-eval'`.

## Archivos
- `src/lib/result-formulas.ts`

## Pruebas
- Motor ejecutado con node, con `Function` y `eval` reemplazados por funciones
  que lanzan (simula la CSP), contra todas las determinaciones de los análisis
  con fórmula del catálogo (base `labsalud_copia`): calculan las que usan
  códigos (hemograma, bicarbonato, exceso de base, bilirrubina indirecta).
- Caso de la captura: `(42 * 10) / 5` → `84.00`.
- 20000 expresiones aleatorias comparadas contra la evaluación de JavaScript:
  0 diferencias.
- `eslint` del archivo y `tsc -p tsconfig.app.json --noEmit`: limpios.

## Pendientes
- Cinco fórmulas del catálogo están escritas en texto, sin referencias
  `[código]`, y nunca calculan: Clearance de creatinina, Clearance de agua
  libre, HOMA, LDL (Friedewald) e Índice PSA L / PSA. Es un problema de datos
  del catálogo, no del motor.
- Un GR cargado como recuento absoluto (`4500000`) deja VCM y HCM en `0.00`:
  las fórmulas esperan GR en millones.

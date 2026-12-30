/**
 * Fórmulas de determinaciones calculadas.
 *
 * EL CÓDIGO VIENE DE LA BASE, NO DE LA POSICIÓN
 * =============================================
 * Una fórmula referencia a sus componentes por código: `([660475_003] * 10) /
 * [660475_001]`. Ese código lo genera el backend al crear la determinación y no
 * cambia nunca — ni al arrastrarla a otro lugar, ni al dar de baja a una
 * hermana.
 *
 * Hasta ahora el endpoint de resultados no mandaba `determination.code`, así
 * que acá se deducía de la POSICIÓN en la lista. Mientras nadie tocara el
 * análisis coincidía; apenas se reordenaba o se daba de baja una determinación,
 * las de abajo se corrían un lugar y pasaban a responder por el código de la
 * vecina. La fórmula seguía calculando —sin error, sin aviso— con el valor
 * equivocado.
 *
 * `inferredCodeForIndex` quedó SOLO como red para un backend viejo. Si el
 * código viene, manda el código.
 */

type FormulaDetermination = {
  id: number
  code?: string
  name: string
  formula?: string
  /**
   * Decimales fijos para el resultado calculado. Vacío/null = se usa la
   * regla automática (`formatFormulaNumber`). Ver el comentario de esa
   * función: existe para cocientes como VCM, HCM y CHCM, que por cifras
   * significativas van sin decimales (o con 1), y la regla automática los
   * infla a un piso de dos.
   */
  decimales?: number | null
}

type FormulaAnalysis = {
  code: string
  /** De qué fila del protocolo es: con el análisis repetido, `code` no alcanza. */
  protocol_detail_id?: number
}

export type FormulaResult = {
  id: number
  determination: FormulaDetermination
  analysis: FormulaAnalysis
  /** Con esto encendido la fórmula no vuelve a pisar el valor. */
  carga_manual?: boolean
  /**
   * "No corresponde" en ESTE protocolo: la fila conserva su valor pero sale de
   * la cuenta. Ni se le calcula la fórmula ni sirve como componente de otra.
   */
  excluido?: boolean
}

export type FormulaValue = {
  value: string
  notes: string
}

export type FormulaCalculation = {
  value: string
  missingCodes: string[]
  /** Los faltantes que faltan porque su fila salió del protocolo —excluida, o
   *  vaciada en cascada por una exclusión—, no porque todavía no se cargaron. */
  codigosNoDisponibles: string[]
}

/** El número que hay adentro de lo que se escribió, tal cual se escribió. */
const extraerNumero = (value?: string): string | null => {
  if (value === undefined || value === null) return null
  const normalized = String(value).trim().replace(",", ".")
  if (!normalized) return null
  const match = normalized.match(/-?\d+(?:\.\d+)?/)
  return match ? match[0] : null
}

const toFormulaNumber = (value?: string): number | null => {
  const crudo = extraerNumero(value)
  if (crudo === null) return null
  const parsed = Number(crudo)
  return Number.isFinite(parsed) ? parsed : null
}

const decimalesDe = (crudo: string): number => {
  const punto = crudo.indexOf(".")
  return punto === -1 ? 0 : crudo.length - punto - 1
}

/**
 * LOS DECIMALES LOS PONEN LOS COMPONENTES, NO LA FÓRMULA
 * ======================================================
 * Antes toda fórmula salía con cuatro decimales fijos. Un índice calculado
 * sobre dos valores de dos decimales terminaba informado como `0.8571`, que
 * dice más precisión de la que se midió: los dos últimos dígitos los inventó la
 * división.
 *
 * Ahora se toma el componente con más decimales de los que entraron en la
 * cuenta —tres y dos dan tres— con un piso de dos, que es lo que se acostumbra
 * leer en el informe cuando los componentes son enteros. El techo está para que
 * un valor cargado con diez decimales no arrastre a la fórmula.
 *
 * Esa cantidad de decimales se respeta tal cual, sin recortar ceros: si los
 * componentes tienen dos decimales, `0.3` sale `"0.30"` y `3` sale `"3.00"`,
 * porque son las cifras que se leyeron en esos componentes, no un capricho de
 * formato. Antes se le sacaban los ceros de la derecha (`"3.00"` -> `"3"`) y
 * eso hacía perder esa cantidad de cifras que la usuaria quiere ver siempre.
 *
 * EXCEPCIÓN: DETERMINACIONES CON `decimales` FIJO
 * ================================================
 * Esta regla automática no le sirve a un cociente como VCM, HCM o CHCM: por
 * cifras significativas van sin decimales (o con uno), y la regla de arriba
 * los infla igual al piso de dos. Para esos casos la determinación calculada
 * trae su propio `decimales` (0 a 6, cargado en el catálogo) y ese valor pisa
 * a la regla automática entera —sin piso ni techo—, incluido el caso
 * `decimales: 0`. Si la determinación no tiene `decimales` cargado
 * (`null`/`undefined`), se sigue usando la regla automática tal cual está
 * descripta arriba.
 */
const DECIMALES_MINIMOS = 2
const DECIMALES_MAXIMOS = 6

/**
 * `toFixed` deja un `"-0.00"` cuando el resultado redondea a cero pero venía
 * de un cálculo negativo (por ejemplo `-0.001` con dos decimales). Un cero no
 * tiene signo en un informe de laboratorio.
 */
const normalizarCeroNegativo = (texto: string): string =>
  /^-0(\.0+)?$/.test(texto) ? texto.slice(1) : texto

const formatFormulaNumber = (
  value: number,
  decimalesDeLosComponentes: number[],
  decimalesFijos?: number | null,
): string => {
  if (!Number.isFinite(value)) return ""
  if (decimalesFijos !== undefined && decimalesFijos !== null) {
    return normalizarCeroNegativo(value.toFixed(decimalesFijos))
  }
  const pedidos = decimalesDeLosComponentes.length ? Math.max(...decimalesDeLosComponentes) : 0
  const decimales = Math.min(Math.max(pedidos, DECIMALES_MINIMOS), DECIMALES_MAXIMOS)
  return normalizarCeroNegativo(value.toFixed(decimales))
}

const normalizeExpression = (formula: string): string => {
  const expression = formula.includes("=") ? formula.slice(formula.indexOf("=") + 1) : formula

  return expression
    .replace(/[×·]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/[−–—]/g, "-")
    .replace(/,/g, ".")
    .replace(/\^/g, "**")
}

const inferredCodeForIndex = (analysisCode: string, index: number): string =>
  `${analysisCode}_${String(index + 1).padStart(3, "0")}`

const buildResultCodeMap = (results: FormulaResult[]): Map<number, string> => {
  // Por detalle: si el análisis está repetido, cada uno cuenta desde uno.
  const byDetail = new Map<string, FormulaResult[]>()

  results.forEach((result) => {
    const key = `${result.analysis.protocol_detail_id ?? ""}-${result.analysis.code}`
    const list = byDetail.get(key) || []
    list.push(result)
    byDetail.set(key, list)
  })

  const resultCodes = new Map<number, string>()
  byDetail.forEach((detailResults) => {
    detailResults.forEach((result, index) => {
      // El código real primero. La posición solo si no vino ninguno.
      resultCodes.set(result.id, result.determination.code || inferredCodeForIndex(result.analysis.code, index))
    })
  })

  return resultCodes
}

type ComponenteResuelto<T> = {
  /** `undefined`: no está en el protocolo, o hay varios y no se puede elegir. */
  componente: T | undefined
  /** Es de otro análisis que está más de una vez. */
  repetido: boolean
  nombre: string
}

/**
 * QUÉ FILA ES EL COMPONENTE, CUANDO EL ANÁLISIS ESTÁ REPETIDO
 * ==========================================================
 * Con dos hemogramas hay dos hematocritos con el mismo código. Cada fórmula usa
 * el de SU hemograma: tomar el del otro da un número creíble y equivocado, sin
 * ningún error a la vista.
 *
 * Si la fórmula apunta a otro análisis y ése está repetido, no hay forma de
 * saber a cuál se refería: no se elige uno en silencio. Queda como faltante,
 * diciendo por qué, y el valor se carga a mano.
 *
 * El backend tiene la misma regla en `laboratory/results/dependencias.py`.
 */
export const resolveComponent = <T extends FormulaResult>(
  code: string,
  result: FormulaResult,
  allResults: T[],
  codeByResult: Map<number, string>,
): ComponenteResuelto<T> => {
  const candidatos = allResults.filter((r) => codeByResult.get(r.id) === code)
  const nombre = candidatos[0]?.determination.name ?? code
  const detalle = result.analysis.protocol_detail_id

  // Sin el detalle (backend viejo) no hay repetidos: gana el último, como siempre.
  if (detalle === undefined) {
    return { componente: candidatos[candidatos.length - 1], repetido: false, nombre }
  }
  // Del propio análisis, la fila de este detalle y ninguna otra: si acá falta,
  // falta, aunque la repetición la tenga.
  if (candidatos.some((r) => r.analysis.code === result.analysis.code)) {
    return {
      componente: candidatos.find((r) => r.analysis.protocol_detail_id === detalle),
      repetido: false,
      nombre,
    }
  }
  return candidatos.length > 1
    ? { componente: undefined, repetido: true, nombre }
    : { componente: candidatos[0], repetido: false, nombre }
}

/**
 * Los códigos del análisis indexados por su número: `1 → "660475_001"`.
 *
 * Es lo que hace que `[cod_1]` encuentre a su determinación sin depender de
 * cómo esté escrito el código. Los 1519 que ya están cargados usan tres
 * dígitos, pero las que se crearon desde la app quedaron con dos
 * (`660475_07`), y rellenar a mano hasta tres no las encontraba nunca.
 */
const buildCodesByNumber = (
  results: FormulaResult[],
  analysisCode: string,
): Map<number, string> => {
  const porNumero = new Map<number, string>()

  results.forEach((result) => {
    if (result.analysis.code !== analysisCode) return
    const code = result.determination.code
    if (!code) return
    const sufijo = code.split("_").pop()
    if (!sufijo || !/^\d+$/.test(sufijo)) return
    porNumero.set(Number(sufijo), code)
  })

  return porNumero
}

const resolveRelativeCode = (
  code: string,
  currentAnalysisCode: string,
  codesByNumber: Map<number, string>,
): string => {
  const relativeMatch = code.match(/^cod_(\d+)$/i)
  if (!relativeMatch) return code

  const real = codesByNumber.get(Number(relativeMatch[1]))
  if (real) return real

  // Sin código real a la vista (backend viejo): se arma como se armaba antes.
  return `${currentAnalysisCode}_${relativeMatch[1].padStart(3, "0")}`
}

/**
 * LA CUENTA SE RESUELVE ACÁ, SIN `Function()`
 * ==========================================
 * Antes la expresión ya reemplazada se ejecutaba con `Function(...)`. La
 * Content-Security-Policy de producción (`vercel.json`) no permite
 * `'unsafe-eval'`, así que el navegador lo bloqueaba, el `catch` devolvía
 * `null` y TODAS las fórmulas quedaban como "pendientes" en producción, aunque
 * en `npm run dev` —que no manda esas cabeceras— funcionaban.
 *
 * En vez de abrir la CSP, la cuenta se resuelve con un parser de descenso
 * recursivo que acepta exactamente lo que podía aceptar antes: números,
 * `+ - * /`, potencia `**`, signo unario y paréntesis. Cualquier otra cosa
 * devuelve `null`, igual que el filtro anterior.
 *
 * Precedencia: paréntesis > potencia (asocia a la derecha) > signo unario >
 * `* /` > `+ -`. `-2 ** 2` da -4, como en la notación matemática.
 */
const TOKEN_ARITMETICO = /\s*(?:(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|(\*\*|[+\-*/()]))/iy

const tokenizarExpresion = (expression: string): string[] | null => {
  const tokens: string[] = []
  TOKEN_ARITMETICO.lastIndex = 0
  while (TOKEN_ARITMETICO.lastIndex < expression.length) {
    if (/^\s*$/.test(expression.slice(TOKEN_ARITMETICO.lastIndex))) break
    const match = TOKEN_ARITMETICO.exec(expression)
    if (!match) return null
    tokens.push(match[1] ?? match[2])
  }
  return tokens
}

const evaluateExpression = (expression: string): number | null => {
  const tokens = tokenizarExpresion(expression)
  if (!tokens || tokens.length === 0) return null
  let posicion = 0

  const ver = (): string | undefined => tokens[posicion]
  const consumir = (): string | undefined => tokens[posicion++]

  // Cada nivel devuelve `null` ante algo mal formado y corta hacia arriba.
  const suma = (): number | null => {
    let acumulado = producto()
    while (acumulado !== null && (ver() === "+" || ver() === "-")) {
      const operador = consumir()
      const derecha = producto()
      if (derecha === null) return null
      acumulado = operador === "+" ? acumulado + derecha : acumulado - derecha
    }
    return acumulado
  }

  const producto = (): number | null => {
    let acumulado = unario()
    while (acumulado !== null && (ver() === "*" || ver() === "/")) {
      const operador = consumir()
      const derecha = unario()
      if (derecha === null) return null
      acumulado = operador === "*" ? acumulado * derecha : acumulado / derecha
    }
    return acumulado
  }

  const unario = (): number | null => {
    if (ver() === "-" || ver() === "+") {
      const signo = consumir()
      const valor = unario()
      if (valor === null) return null
      return signo === "-" ? -valor : valor
    }
    return potencia()
  }

  const potencia = (): number | null => {
    const base = primario()
    if (base === null) return null
    if (ver() !== "**") return base
    consumir()
    const exponente = unario()
    return exponente === null ? null : base ** exponente
  }

  const primario = (): number | null => {
    const token = consumir()
    if (token === undefined) return null
    if (token === "(") {
      const valor = suma()
      if (valor === null || consumir() !== ")") return null
      return valor
    }
    const numero = Number(token)
    return /^[\d.]/.test(token) && Number.isFinite(numero) ? numero : null
  }

  const result = suma()
  if (posicion !== tokens.length) return null
  return result !== null && Number.isFinite(result) ? result : null
}

/**
 * UN FALTANTE NO ES IGUAL A OTRO
 * ==============================
 * "Todavía no se cargó" y "salió del protocolo" llegaban los dos como un código
 * en `missingCodes`, y quien llamaba no podía distinguirlos: el primero tiene
 * que dejar el valor que haya en pantalla (se está tipeando), el segundo tiene
 * que vaciarlo. Por eso los indisponibles van también en `codigosNoDisponibles`.
 *
 * `idsNoDisponibles` son las filas que, sin estar `excluido`, dejaron de tener
 * valor por una exclusión: las fórmulas vaciadas en cascada. Quien recorre las
 * pasadas las va juntando y las vuelve a pasar acá.
 */
export const calculateFormulaValue = (
  result: FormulaResult,
  allResults: FormulaResult[],
  values: Record<number, FormulaValue>,
  opciones: { idsNoDisponibles?: ReadonlySet<number> } = {},
): FormulaCalculation | null => {
  const formula = result.determination.formula?.trim()
  if (!formula) return null

  const codeByResult = buildResultCodeMap(allResults)

  const missingCodes: string[] = []
  const codigosNoDisponibles: string[] = []
  const decimalesDeLosComponentes: number[] = []
  const codesByNumber = buildCodesByNumber(allResults, result.analysis.code)
  // Un componente excluido es un componente que no está: la fórmula no aplica
  // en este protocolo, igual que para el backend cuando descarta el submódulo.
  // A los excluidos se suman los que quien llama ya sabe fuera de juego.
  const noDisponibles = new Set(allResults.filter((r) => r.excluido).map((r) => r.id))
  opciones.idsNoDisponibles?.forEach((id) => noDisponibles.add(id))
  let expression = normalizeExpression(formula)

  expression = expression.replace(/\[([^\]]+)\]/g, (_match, rawCode: string) => {
    const code = resolveRelativeCode(rawCode.trim(), result.analysis.code, codesByNumber)
    const dependencyId = resolveComponent(code, result, allResults, codeByResult).componente?.id
    const fueraDelProtocolo = dependencyId !== undefined && noDisponibles.has(dependencyId)
    const crudo = dependencyId !== undefined && !fueraDelProtocolo
      ? extraerNumero(values[dependencyId]?.value)
      : null
    const dependencyValue = crudo === null ? null : toFormulaNumber(crudo)

    if (crudo === null || dependencyValue === null) {
      missingCodes.push(code)
      if (fueraDelProtocolo) codigosNoDisponibles.push(code)
      return "NaN"
    }

    // Los decimales salen del texto que se cargó y no del número parseado:
    // `Number("1.250")` ya perdió el tercero.
    decimalesDeLosComponentes.push(decimalesDe(crudo))
    return String(dependencyValue)
  })

  if (missingCodes.length > 0) {
    return { value: "", missingCodes, codigosNoDisponibles }
  }

  const calculated = evaluateExpression(expression)
  if (calculated === null) return null

  return {
    value: formatFormulaNumber(calculated, decimalesDeLosComponentes, result.determination.decimales),
    missingCodes: [],
    codigosNoDisponibles: [],
  }
}

/**
 * Recalcula en pantalla todas las fórmulas, tantas pasadas como haga falta para
 * que una fórmula de fórmula quede resuelta.
 *
 * POR QUÉ LA CASCADA NECESITA UN `Set`
 * ====================================
 * Cuando un componente sale del protocolo, su fórmula queda vacía. Pero un
 * valor vacío en `nextValues` es indistinguible de "todavía no se cargó", y ese
 * caso a propósito deja el número viejo en pantalla (no se vacía un cálculo a
 * mitad de tipeo). Así, el dependiente del dependiente se quedaba con su número
 * viejo calculado sobre algo que ya no existe.
 *
 * `vaciadosPorExclusion` guarda qué filas quedaron sin valor POR la exclusión y
 * se pasa como `idsNoDisponibles`: la pasada siguiente las trata igual que a una
 * excluida y la cascada llega hasta el final. El `Set` sólo crece, así que el
 * `for` de pasadas termina igual que antes.
 */
export const applyFormulaCalculations = <T extends FormulaResult>(
  results: T[],
  values: Record<number, FormulaValue>,
): Record<number, FormulaValue> => {
  let nextValues = values
  const vaciadosPorExclusion = new Set<number>()

  for (let pass = 0; pass < results.length; pass += 1) {
    let changed = false

    results.forEach((result) => {
      // Puesta a mano: el valor es de quien lo escribió, no del cálculo. Sigue
      // sirviendo como componente de OTRAS fórmulas —está en `nextValues`—,
      // que es lo que se quiere cuando una fórmula quedó mal y el resto no.
      if (result.carga_manual) return
      // "No corresponde": la determinación no aplica en este protocolo, así que
      // no se le calcula nada. Lo que tenga cargado queda tal cual.
      if (result.excluido) return

      const calculation = calculateFormulaValue(result, results, nextValues, {
        idsNoDisponibles: vaciadosPorExclusion,
      })
      if (!calculation) return

      if (calculation.missingCodes.length > 0) {
        // Todavía no cargado: se deja lo que haya en pantalla.
        if (calculation.codigosNoDisponibles.length === 0) return
        // Un componente que salió del protocolo: la fórmula no tiene valor, y su
        // propio valor tampoco está disponible para las fórmulas que la usan.
        if (!vaciadosPorExclusion.has(result.id)) {
          vaciadosPorExclusion.add(result.id)
          changed = true
        }
        const actual = nextValues[result.id] || { value: "", notes: "" }
        if (actual.value === "") return
        nextValues = { ...nextValues, [result.id]: { ...actual, value: "" } }
        changed = true
        return
      }

      const current = nextValues[result.id] || { value: "", notes: "" }
      if (current.value === calculation.value) return

      nextValues = {
        ...nextValues,
        [result.id]: {
          ...current,
          value: calculation.value,
        },
      }
      changed = true
    })

    if (!changed) break
  }

  return nextValues
}


export type FormulaGuardable = FormulaResult & {
  /** Lo que hay guardado en el servidor. */
  value?: string
  is_valid?: boolean
  is_wrong?: boolean
}

/**
 * Cuáles de las fórmulas ya calculadas hay que mandar al servidor.
 *
 * QUÉ RESUELVE
 * ============
 * Una determinación con fórmula muestra su valor apenas están los
 * componentes, pero ese valor vivía solo en la pantalla: alguien tenía que ir
 * a la fila y apretar Enter. Son dos o tres por hemograma, todas con el número
 * ya a la vista, y si nadie las apretaba el resultado quedaba sin cargar de
 * verdad — no se podía validar ni salía en el informe.
 *
 * QUÉ NO SE MANDA
 * ===============
 * - Lo que está en carga a mano: la fórmula quedó de lado a propósito.
 * - Lo excluido ("no corresponde"): el backend rechaza escribir esa fila.
 * - Lo ya validado: se invalida primero y recién ahí se toca.
 * - Lo que todavía no calculó nada.
 * - Con `soloVacias`, lo que ya tiene un valor guardado. Es el modo de cuando
 *   se abre el protocolo: completa lo que falta y no pisa lo que alguien
 *   decidió.
 */
export function formulasParaGuardar<T extends FormulaGuardable>(
  resultados: T[],
  valores: Record<number, FormulaValue>,
  { soloVacias = false }: { soloVacias?: boolean } = {},
): T[] {
  return resultados.filter((resultado) => {
    if (!resultado.determination.formula?.trim()) return false
    if (resultado.carga_manual) return false
    if (resultado.excluido) return false
    if (resultado.is_valid && !resultado.is_wrong) return false

    const calculado = valores[resultado.id]?.value ?? ""
    if (!calculado) return false

    const guardado = resultado.value ?? ""
    if (soloVacias && guardado !== "") return false
    return calculado !== guardado
  })
}

export type TokenFormula =
  | { tipo: "operador"; texto: string }
  | { tipo: "numero"; texto: string }
  | { tipo: "componente"; codigo: string; nombre: string; valor: string | null }

export type ComponenteFaltante = { codigo: string; nombre: string }

export type ExplicacionFormula = {
  /** La fórmula original, tal cual vino de la base. */
  formula: string
  tokens: TokenFormula[]
  faltantes: ComponenteFaltante[]
  /** Valor calculado; `null` si falta un componente o la expresión no evalúa. */
  resultado: string | null
}

const SIGNOS_TIPOGRAFICOS: Record<string, string> = {
  "*": "×",
  "/": "÷",
  "-": "−",
  "+": "+",
}

// Referencia primero (puede contener cualquier cosa entre corchetes), después
// número, después la potencia de dos caracteres (tiene que ganarle al `*`
// suelto) y por último un operador o paréntesis de un carácter. Lo que no
// entra en ninguno de los cuatro grupos —espacios, algo raro que se coló—
// simplemente no genera match y `matchAll` lo salta solo.
const TOKEN_PATTERN = /\[([^\]]+)\]|(\d+(?:\.\d+)?)|(\*\*)|([+\-*/()])/g

/**
 * Arma la fórmula "explicada": cada token con el nombre de la determinación y
 * el valor cargado en vez del código crudo, más la lista de lo que falta.
 *
 * POR QUÉ ES UNA FUNCIÓN PURA APARTE
 * ===================================
 * `calculateFormulaValue` ya sabe resolver códigos y evaluar la expresión,
 * pero sólo devuelve el resultado final: para mostrarle al usuario "esto no
 * calculó porque falta [Hematocrito]" hace falta el detalle de CADA término,
 * no sólo si al final faltó algo. Separarla del render deja esa traducción
 * —código a nombre, referencia a valor cargado— testeable y reutilizable sin
 * arrastrar JSX ni estado de componente; la pantalla sólo la recorre y pinta.
 *
 * POR QUÉ EL VALOR ES TEXTO Y NO NÚMERO
 * ======================================
 * Mismo motivo que en `calculateFormulaValue`: lo que se muestra es lo que la
 * persona cargó, con sus decimales tal cual los escribió. `Number("1.250")`
 * da `1.25` y se comió un decimal que en un resultado de laboratorio puede
 * importar.
 */
export const describirFormula = (
  result: FormulaResult,
  allResults: FormulaResult[],
  values: Record<number, FormulaValue>,
): ExplicacionFormula | null => {
  const formula = result.determination.formula?.trim()
  if (!formula) return null

  const codeByResult = buildResultCodeMap(allResults)

  const codesByNumber = buildCodesByNumber(allResults, result.analysis.code)
  // Mismo criterio que `calculateFormulaValue`: un componente excluido es un
  // componente que no está.
  const excluidos = new Set(allResults.filter((r) => r.excluido).map((r) => r.id))

  const expression = normalizeExpression(formula)

  const tokens: TokenFormula[] = []
  const faltantes: ComponenteFaltante[] = []
  const codigosFaltantesVistos = new Set<string>()

  for (const match of expression.matchAll(TOKEN_PATTERN)) {
    const [, referencia, numero, potencia, operador] = match

    if (referencia !== undefined) {
      const codigo = resolveRelativeCode(referencia.trim(), result.analysis.code, codesByNumber)
      const { componente, repetido, nombre } = resolveComponent(codigo, result, allResults, codeByResult)
      const dependencyId = componente?.id
      const disponible = dependencyId !== undefined && !excluidos.has(dependencyId)
      const textoCargado = disponible ? values[dependencyId as number]?.value : undefined
      const valor = textoCargado !== undefined && extraerNumero(textoCargado) !== null ? textoCargado : null

      tokens.push({ tipo: "componente", codigo, nombre, valor })

      if (valor === null && !codigosFaltantesVistos.has(codigo)) {
        codigosFaltantesVistos.add(codigo)
        faltantes.push({
          codigo,
          nombre: repetido
            ? `${nombre} (está en más de un análisis del protocolo: cargá el valor a mano)`
            : nombre,
        })
      }
      continue
    }

    if (numero !== undefined) {
      tokens.push({ tipo: "numero", texto: numero })
      continue
    }

    if (potencia !== undefined) {
      tokens.push({ tipo: "operador", texto: "^" })
      continue
    }

    if (operador !== undefined) {
      const texto = operador === "(" || operador === ")" ? operador : SIGNOS_TIPOGRAFICOS[operador]
      tokens.push({ tipo: "operador", texto })
    }
  }

  const calculation = calculateFormulaValue(result, allResults, values)
  const resultado = calculation && calculation.missingCodes.length === 0 ? calculation.value : null

  return { formula, tokens, faltantes, resultado }
}

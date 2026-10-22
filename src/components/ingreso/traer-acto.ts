import { CATALOG_ENDPOINTS } from "@/config/api"
import { mismoCodigo } from "@/lib/codigos-analisis"
import type { Analysis, PaginatedResponse } from "@/types"

/**
 * Trae del catálogo el acto bioquímico con ese código, o `null` si no está o
 * el catálogo no contesta: el acto se puede buscar a mano como cualquier otro
 * análisis, así que no saberlo no puede frenar la carga del protocolo.
 */
export async function traerActo(
  apiRequest: (url: string) => Promise<Response>,
  codigo: string,
): Promise<Analysis | null> {
  try {
    const response = await apiRequest(`${CATALOG_ENDPOINTS.ANALYSIS}?code=${codigo}&is_active=true`)
    if (!response.ok) return null
    const data: PaginatedResponse<Analysis> = await response.json()
    return (data.results || []).find((a) => mismoCodigo(a.code, codigo)) ?? null
  } catch (error) {
    console.error("Error trayendo el acto bioquímico:", error)
    return null
  }
}

// Compatibilidad con código previo. Los tokens viven en cookies HttpOnly del backend.
// Ver `auth-storage.ts` para el módulo canónico.
export { getStoredUser, setStoredUser } from "./auth-storage"
export { clearSession as clearStoredUser } from "./auth-storage"

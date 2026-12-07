// Registro de uso (accesos + acciones clave). Best-effort: NUNCA debe romper el
// request principal (todo va en try/catch). Se escribe con adminDb (owner).
import { adminDb } from '@/src/db/admin'
import { sesionActual } from '@/src/auth/session'

export type TipoUso = 'ACCESO' | 'RELEER_HIOPOS' | 'RELEER_CLOVER' | 'VER_DETALLE' | 'CONFIG_REGLAS'

interface Evento {
  tipo: TipoUso
  tenantId?: string | null
  usuarioId?: string | null
  email?: string | null
  rol?: string | null
  via?: string | null
  detalle?: string | null
}

/** Escribe un evento con los campos dados (para el login/SSO, que aún no tienen cookie). */
export async function registrarUso(e: Evento): Promise<void> {
  try {
    await adminDb.eventoUso.create({
      data: {
        tipo: e.tipo,
        tenantId: e.tenantId ?? null,
        usuarioId: e.usuarioId ?? null,
        email: e.email ?? null,
        rol: e.rol ?? null,
        via: e.via ?? null,
        detalle: e.detalle ?? null,
      },
    })
  } catch {
    // tracking best-effort: si falla, no pasa nada
  }
}

/** Registra un evento tomando los datos de la sesión actual (para endpoints ya autenticados). */
export async function registrarUsoSesion(
  tipo: TipoUso,
  o?: { tenantId?: string | null; detalle?: string | null },
): Promise<void> {
  try {
    const s = await sesionActual()
    if (!s) return
    await registrarUso({
      tipo,
      // Para acciones de super admin usamos el tenant resuelto (el cliente sobre
      // el que opera); el cliente usa el suyo.
      tenantId: o?.tenantId ?? s.tenantId,
      usuarioId: s.userId,
      email: s.email,
      rol: s.rol,
      via: s.via ?? null,
      detalle: o?.detalle ?? null,
    })
  } catch {
    // best-effort
  }
}

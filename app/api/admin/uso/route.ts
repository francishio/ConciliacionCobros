// Panel super admin — uso por cliente. Agrega los eventos de uso (solo del CLIENTE,
// no de super admin) de una ventana de días: accesos (y por qué vía), último acceso
// y acciones clave (releer HIOPOS/Clover, ver detalle, configurar reglas).
import { NextResponse } from 'next/server'
import { adminDb } from '@/src/db/admin'
import { sesionActual } from '@/src/auth/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Clave de día en hora Argentina (UTC-3) para agrupar bien los accesos.
function diaAr(d: Date): string {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10)
}

export async function GET(req: Request): Promise<Response> {
  const s = await sesionActual()
  if (s?.rol !== 'SUPERADMIN') return NextResponse.json({ error: 'Requiere super admin.' }, { status: 403 })
  try {
    const dias = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get('dias')) || 30))
    const desde = new Date(Date.now() - dias * 86_400_000)

    const [eventos, tenants] = await Promise.all([
      adminDb.eventoUso.findMany({
        where: { fechaHora: { gte: desde }, rol: 'CLIENTE' }, // solo uso del cliente
        select: { tenantId: true, tipo: true, via: true, fechaHora: true },
      }),
      adminDb.tenant.findMany({ select: { id: true, nombre: true } }),
    ])
    const nombreDe = new Map(tenants.map((t) => [t.id, t.nombre]))

    type Fila = {
      tenantId: string | null
      nombre: string
      accesos: number
      viaHio: number
      viaPropio: number
      releerHiopos: number
      releerClover: number
      verDetalle: number
      configReglas: number
      ultimoAcceso: string | null
    }
    const porCliente = new Map<string, Fila>()
    const porDia = new Map<string, number>()

    for (const e of eventos) {
      const k = e.tenantId ?? 'sin'
      let f = porCliente.get(k)
      if (!f) {
        f = { tenantId: e.tenantId, nombre: nombreDe.get(e.tenantId ?? '') ?? '(sin cliente)', accesos: 0, viaHio: 0, viaPropio: 0, releerHiopos: 0, releerClover: 0, verDetalle: 0, configReglas: 0, ultimoAcceso: null }
        porCliente.set(k, f)
      }
      switch (e.tipo) {
        case 'ACCESO':
          f.accesos++
          if (e.via === 'hio') f.viaHio++
          else f.viaPropio++
          if (!f.ultimoAcceso || e.fechaHora.toISOString() > f.ultimoAcceso) f.ultimoAcceso = e.fechaHora.toISOString()
          porDia.set(diaAr(e.fechaHora), (porDia.get(diaAr(e.fechaHora)) ?? 0) + 1)
          break
        case 'RELEER_HIOPOS': f.releerHiopos++; break
        case 'RELEER_CLOVER': f.releerClover++; break
        case 'VER_DETALLE': f.verDetalle++; break
        case 'CONFIG_REGLAS': f.configReglas++; break
      }
    }

    const clientes = [...porCliente.values()].sort((a, b) => (b.ultimoAcceso ?? '').localeCompare(a.ultimoAcceso ?? ''))

    // Serie diaria de accesos (rellena ceros) para el gráfico.
    const serie: { dia: string; accesos: number }[] = []
    for (let i = dias - 1; i >= 0; i--) {
      const d = diaAr(new Date(Date.now() - i * 86_400_000))
      serie.push({ dia: d, accesos: porDia.get(d) ?? 0 })
    }

    return NextResponse.json({ dias, clientes, serie, totalEventos: eventos.length })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

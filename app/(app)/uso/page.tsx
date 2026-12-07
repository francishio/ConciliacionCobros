'use client'

// Uso por cliente (super admin): accesos + acciones clave en una ventana de días.
// Mide cuánto usa cada cliente la app (y por qué vía entra: HIOFFICE vs login propio).
import { Fragment, useEffect, useMemo, useState } from 'react'

interface Conteo {
  accesos: number
  viaHio: number
  viaPropio: number
  releerHiopos: number
  releerClover: number
  verDetalle: number
  configReglas: number
  ultimoAcceso: string | null
}
interface Usuario extends Conteo {
  email: string
}
interface Cliente extends Conteo {
  tenantId: string | null
  nombre: string
  usuarios: Usuario[]
}
interface Datos {
  dias: number
  clientes: Cliente[]
  serie: { dia: string; accesos: number }[]
  totalEventos: number
}

function fmtFechaHora(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  const f = (n: number) => String(n).padStart(2, '0')
  return `${f(d.getDate())}/${f(d.getMonth() + 1)} ${f(d.getHours())}:${f(d.getMinutes())}`
}

// El SSO de HIOFFICE entra con un usuario técnico (hioffice-<id>@sso.hioffice).
function etiquetaUsuario(email: string): string {
  return /^hioffice-.*@sso\.hioffice$/i.test(email) ? 'HIOFFICE (SSO)' : email
}

export default function UsoPage() {
  const [dias, setDias] = useState(30)
  const [data, setData] = useState<Datos | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [abierto, setAbierto] = useState<Set<string>>(new Set())
  const toggle = (k: string) => setAbierto((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })

  useEffect(() => {
    let vivo = true
    setCargando(true)
    fetch(`/api/admin/uso?dias=${dias}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!vivo) return
        if (!ok) setError(j.error ?? 'Error al cargar')
        else { setData(j); setError(null) }
      })
      .catch((e) => vivo && setError((e as Error).message))
      .finally(() => vivo && setCargando(false))
    return () => { vivo = false }
  }, [dias])

  const maxDia = useMemo(() => Math.max(1, ...(data?.serie ?? []).map((s) => s.accesos)), [data])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-[15px] font-semibold">Uso por cliente</h1>
        <div className="ml-auto flex items-center gap-1">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDias(d)}
              className="rounded-md border px-2.5 py-1 text-[11px] font-semibold"
              style={dias === d ? { background: 'var(--hio)', color: '#fff', borderColor: 'var(--hio)' } : { borderColor: 'var(--border2)', color: 'var(--muted2)' }}
            >
              {d} días
            </button>
          ))}
        </div>
      </div>

      {error && <div className="pc-error mb-4 px-4 py-2.5 text-[12px]">{error}</div>}
      {cargando ? (
        <div className="pc-panel px-4 py-12 text-center text-[12.5px]" style={{ color: 'var(--muted)' }}>Cargando…</div>
      ) : !data ? null : (
        <>
          {/* Gráfico de accesos por día */}
          <div className="pc-panel mb-4 p-4">
            <div className="mb-2 text-[11px] font-semibold" style={{ color: 'var(--muted2)' }}>
              Accesos de clientes por día ({data.totalEventos} eventos en {data.dias} días)
            </div>
            <div className="flex items-end gap-[2px]" style={{ height: 80 }}>
              {data.serie.map((s) => (
                <div
                  key={s.dia}
                  title={`${s.dia}: ${s.accesos} acceso(s)`}
                  className="flex-1 rounded-t"
                  style={{ height: `${(s.accesos / maxDia) * 100}%`, minHeight: s.accesos ? 3 : 0, background: 'var(--hio)' }}
                />
              ))}
            </div>
          </div>

          {/* Tabla por cliente */}
          <div className="pc-panel overflow-x-auto">
            <table className="pc-tabla w-full text-[12px]">
              <thead className="pc-thead">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Cliente</th>
                  <th className="px-2.5 py-2 font-semibold">Accesos</th>
                  <th className="px-2.5 py-2 font-semibold" title="Entró embebido desde HIOFFICE">HIOFFICE</th>
                  <th className="px-2.5 py-2 font-semibold" title="Entró por login propio (usuario/Google)">Propio</th>
                  <th className="px-2.5 py-2 font-semibold">Releer HIO</th>
                  <th className="px-2.5 py-2 font-semibold">Releer Clover</th>
                  <th className="px-2.5 py-2 font-semibold">Ver detalle</th>
                  <th className="px-2.5 py-2 font-semibold">Config reglas</th>
                  <th className="px-3 py-2 text-right font-semibold">Último acceso</th>
                </tr>
              </thead>
              <tbody>
                {data.clientes.length === 0 ? (
                  <tr><td colSpan={9} className="px-3 py-10 text-center" style={{ color: 'var(--muted)' }}>Sin uso de clientes en el período.</td></tr>
                ) : (
                  data.clientes.map((c) => {
                    const k = c.tenantId ?? c.nombre
                    const open = abierto.has(k)
                    return (
                      <Fragment key={k}>
                        <tr
                          onClick={() => c.usuarios.length && toggle(k)}
                          style={{ borderTop: '1px solid var(--border)', cursor: c.usuarios.length ? 'pointer' : 'default' }}
                        >
                          <td className="px-3 py-2 font-semibold">
                            <span className="mr-1 inline-block w-3 text-[10px]" style={{ color: 'var(--muted)' }}>
                              {c.usuarios.length ? (open ? '▾' : '▸') : ''}
                            </span>
                            {c.nombre}
                            {c.usuarios.length > 1 && (
                              <span className="ml-1.5 text-[10px] font-normal" style={{ color: 'var(--muted)' }}>· {c.usuarios.length} usuarios</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2 text-center font-semibold" style={{ color: 'var(--hio)' }}>{c.accesos}</td>
                          <td className="px-2.5 py-2 text-center">{c.viaHio || '—'}</td>
                          <td className="px-2.5 py-2 text-center">{c.viaPropio || '—'}</td>
                          <td className="px-2.5 py-2 text-center">{c.releerHiopos || '—'}</td>
                          <td className="px-2.5 py-2 text-center">{c.releerClover || '—'}</td>
                          <td className="px-2.5 py-2 text-center">{c.verDetalle || '—'}</td>
                          <td className="px-2.5 py-2 text-center">{c.configReglas || '—'}</td>
                          <td className="px-3 py-2 text-right" style={{ color: 'var(--muted2)' }}>{fmtFechaHora(c.ultimoAcceso)}</td>
                        </tr>
                        {open &&
                          c.usuarios.map((u) => (
                            <tr key={k + '|' + u.email} style={{ background: 'var(--surface2)' }}>
                              <td className="py-1.5 pl-8 pr-3 text-[11.5px]" style={{ color: 'var(--muted2)' }}>{etiquetaUsuario(u.email)}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.accesos}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.viaHio || '—'}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.viaPropio || '—'}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.releerHiopos || '—'}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.releerClover || '—'}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.verDetalle || '—'}</td>
                              <td className="px-2.5 py-1.5 text-center text-[11.5px]">{u.configReglas || '—'}</td>
                              <td className="px-3 py-1.5 text-right text-[11.5px]" style={{ color: 'var(--muted)' }}>{fmtFechaHora(u.ultimoAcceso)}</td>
                            </tr>
                          ))}
                      </Fragment>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px]" style={{ color: 'var(--muted)' }}>
            Solo cuenta el uso de los clientes (no el de super admin). "HIOFFICE" = accesos embebidos; "Propio" = login con usuario o Google.
          </p>
        </>
      )}
    </div>
  )
}

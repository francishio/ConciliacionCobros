-- Registro de uso (accesos + acciones clave) para medir el uso por cliente.
-- Aditiva. Se escribe/lee vía adminDb (owner); RLS por defensa, igual que el resto.
CREATE TABLE "evento_uso" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "usuarioId" TEXT,
    "email" TEXT,
    "rol" TEXT,
    "via" TEXT,
    "tipo" TEXT NOT NULL,
    "detalle" TEXT,
    "fechaHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evento_uso_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "evento_uso_tenantId_fechaHora_idx" ON "evento_uso"("tenantId", "fechaHora");
CREATE INDEX "evento_uso_tipo_fechaHora_idx" ON "evento_uso"("tipo", "fechaHora");

ALTER TABLE "evento_uso" ADD CONSTRAINT "evento_uso_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS: aislamiento por tenant (solo aplica si se leyera vía app_runtime; el panel usa adminDb/owner).
ALTER TABLE "evento_uso" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_aislamiento ON "evento_uso"
  USING ("tenantId" = current_setting('app.current_tenant', true))
  WITH CHECK ("tenantId" = current_setting('app.current_tenant', true));

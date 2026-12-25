-- =============================================================================
-- PHASE 2 CONTRACT SCRIPT (LOCK NOT NULL & COMPOSITE UNIQUE CONSTRAINTS)
--
-- PERINGATAN KRITIS:
-- JALANKAN HANYA SETELAH PRODUCTION STABIL 24–72 JAM!
-- Pastikan:
--   1. Seluruh kode multi-tenant sudah berjalan stabil di production.
--   2. Hasil audit backfill-legacy-tenant.sql menunjukkan 0 baris NULL pada
--      kolom "tenantId" di seluruh 9 tabel operasional.
--   3. Backup pg_dump terbaru sudah diambil sebelum menjalankan script ini.
-- =============================================================================

BEGIN;

-- Guard: Batalkan transaksi otomatis jika masih ada baris dengan tenantId IS NULL
DO $$
DECLARE
  v_null_total BIGINT;
BEGIN
  SELECT
    (SELECT COUNT(*) FROM "categories"     WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "products"       WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "product_levels" WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "raw_materials"  WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "recipe_items"   WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "orders"         WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "order_items"    WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "inventory_logs" WHERE "tenantId" IS NULL) +
    (SELECT COUNT(*) FROM "cashflow_logs"  WHERE "tenantId" IS NULL)
  INTO v_null_total;

  IF v_null_total > 0 THEN
    RAISE EXCEPTION 'ABORTED: Masih ditemukan % baris dengan tenantId IS NULL. Jalankan backfill-legacy-tenant.sql terlebih dahulu!', v_null_total;
  END IF;
END $$;

-- 1. Kunci kolom tenantId menjadi NOT NULL pada seluruh 9 tabel operasional
ALTER TABLE "categories"     ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "products"       ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "product_levels" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "raw_materials"  ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "recipe_items"   ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "orders"         ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "order_items"    ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "inventory_logs" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "cashflow_logs"  ALTER COLUMN "tenantId" SET NOT NULL;

-- 2. Hapus unique constraint / unique index global lama pada categories & orders
ALTER TABLE "categories" DROP CONSTRAINT IF EXISTS "categories_name_key";
DROP INDEX IF EXISTS "categories_name_key";

ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_orderNumber_key";
DROP INDEX IF EXISTS "orders_orderNumber_key";

-- 3. Buat composite unique constraint per tenant
CREATE UNIQUE INDEX IF NOT EXISTS "categories_tenantId_name_key"
  ON "categories" ("tenantId", "name");

CREATE UNIQUE INDEX IF NOT EXISTS "orders_tenantId_orderNumber_key"
  ON "orders" ("tenantId", "orderNumber");

COMMIT;

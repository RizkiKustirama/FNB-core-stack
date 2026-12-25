-- =============================================================================
-- ONE-TIME LEGACY BACKFILL SCRIPT (Phase 1: Expand)
-- Tujuan: Memigrasikan data single-tenant legacy (CwieMie Mbah Kakung) ke
--         arsitektur Multi-Tenant SaaS secara idempoten dan aman.
--
-- CARA PAKAI:
--   Jalankan MANUAL setelah `npx prisma migrate deploy` (atau schema push Phase 1)
--   pada database Neon staging / production.
-- =============================================================================

BEGIN;

-- 1. Insert Tenant #1 (Legacy Tenant: CwieMie Mbah Kakung)
INSERT INTO "tenants" (
  "id",
  "slug",
  "name",
  "tagline",
  "address",
  "phone",
  "footerMessage",
  "footerSubMessage",
  "socialMedia",
  "paperWidth",
  "timezone",
  "status",
  "activeUntil",
  "createdAt",
  "updatedAt"
)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'cwiemie-mbah-kakung',
  'CwieMie Mbah Kakung',
  '',
  'Jl. KH. A. Dahlan No.18, Jombatan, Kec. Jombang, Kab. Jombang, Jawa Timur 61419',
  '+62 819-1928-1755',
  'Terima kasih atas kunjungan Anda!',
  'Simpan nota ini sebagai bukti pembayaran.',
  '',
  32,
  'Asia/Jakarta',
  'ACTIVE'::"TenantStatus",
  NULL,
  NOW(),
  NOW()
)
ON CONFLICT ("id") DO NOTHING;

-- 2. Backfill tenantId pada seluruh 9 tabel operasional untuk baris yang masih NULL
UPDATE "categories"     SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "products"       SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "product_levels" SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "raw_materials"  SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "recipe_items"   SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "orders"         SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "order_items"    SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "inventory_logs" SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;
UPDATE "cashflow_logs"  SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL;

-- 3. Migrasi semua users existing ke tenant_members
--    Admin pertama (createdAt paling awal) otomatis ditandai isPrimaryAdmin = true
WITH ranked_users AS (
  SELECT
    u."id" AS user_id,
    u."role" AS user_role,
    CASE
      WHEN u."role" = 'ADMIN'::"Role"
       AND ROW_NUMBER() OVER (PARTITION BY u."role" ORDER BY u."createdAt" ASC, u."id" ASC) = 1
      THEN TRUE
      ELSE FALSE
    END AS is_primary_admin
  FROM "users" u
  WHERE u."isSuperAdmin" = FALSE
)
INSERT INTO "tenant_members" (
  "id",
  "tenantId",
  "userId",
  "role",
  "isPrimaryAdmin",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  '00000000-0000-4000-8000-000000000001',
  ru.user_id,
  ru.user_role,
  ru.is_primary_admin,
  TRUE,
  NOW(),
  NOW()
FROM ranked_users ru
ON CONFLICT ("tenantId", "userId") DO NOTHING;

-- 4. Seed order_counters untuk hari ini (Asia/Jakarta) berdasarkan jumlah order legacy hari ini
INSERT INTO "order_counters" ("tenantId", "dateKey", "lastSeq")
SELECT
  '00000000-0000-4000-8000-000000000001',
  to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD'),
  COUNT(*)::int
FROM "orders"
WHERE "tenantId" = '00000000-0000-4000-8000-000000000001'
  AND to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')
      = to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')
ON CONFLICT ("tenantId", "dateKey")
DO UPDATE SET "lastSeq" = GREATEST("order_counters"."lastSeq", EXCLUDED."lastSeq");

COMMIT;

-- =============================================================================
-- 5. QUERY AUDIT (WAJIB 0 di semua baris null_tenant_count!)
-- =============================================================================
SELECT 'categories'     AS table_name, COUNT(*) AS null_tenant_count FROM "categories"     WHERE "tenantId" IS NULL
UNION ALL
SELECT 'products'       AS table_name, COUNT(*) AS null_tenant_count FROM "products"       WHERE "tenantId" IS NULL
UNION ALL
SELECT 'product_levels' AS table_name, COUNT(*) AS null_tenant_count FROM "product_levels" WHERE "tenantId" IS NULL
UNION ALL
SELECT 'raw_materials'  AS table_name, COUNT(*) AS null_tenant_count FROM "raw_materials"  WHERE "tenantId" IS NULL
UNION ALL
SELECT 'recipe_items'   AS table_name, COUNT(*) AS null_tenant_count FROM "recipe_items"   WHERE "tenantId" IS NULL
UNION ALL
SELECT 'orders'         AS table_name, COUNT(*) AS null_tenant_count FROM "orders"         WHERE "tenantId" IS NULL
UNION ALL
SELECT 'order_items'    AS table_name, COUNT(*) AS null_tenant_count FROM "order_items"    WHERE "tenantId" IS NULL
UNION ALL
SELECT 'inventory_logs' AS table_name, COUNT(*) AS null_tenant_count FROM "inventory_logs" WHERE "tenantId" IS NULL
UNION ALL
SELECT 'cashflow_logs'  AS table_name, COUNT(*) AS null_tenant_count FROM "cashflow_logs"  WHERE "tenantId" IS NULL;

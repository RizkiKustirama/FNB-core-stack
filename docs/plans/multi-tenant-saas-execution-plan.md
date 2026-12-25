# Execution Plan: Konversi **EZ Kasir** (`fnb-stack`) ke Multi-Tenant SaaS

> **Product Name:** **EZ Kasir** (bagian dari ekosistem **EZ Studio**)
> **Target Executor:** Antigravity CLI (`agy`)
> **Workspace:** `fnb-stack/` (Next.js 16 App Router + Prisma 6 + PostgreSQL/Neon + NextAuth v5)
> **Live Production Constraint:** Database production saat ini aktif dipakai oleh klien pertama (**CwieMie Mbah Kakung**) dan sudah terisi data transaksi.

---

## 0. Keputusan Arsitektur Terkunci & Aturan Keamanan (WAJIB DIPATUHI)

1. **Model Tenant:** `1 Tenant = 1 Resto` (Shared Database, Shared Schema dengan kolom `tenantId`).
2. **Model Bisnis & Onboarding:**
   - **1 paket flat (all-in)** tanpa tabel `Plan` / `Subscription` dan tanpa payment gateway.
   - Cukup simpan `status` (`TRIAL` | `ACTIVE` | `SUSPENDED`) dan `activeUntil` (`DateTime?`) langsung di tabel `Tenant`.
   - **Tidak ada halaman `/register` publik.** Klien baru mendaftar lewat WhatsApp, lalu **Super Admin** membuatkan Resto + akun `ADMIN` utama di panel `/superadmin`, kemudian klien login dan edit profil/struk/staff sendiri.
3. **Role & Hierarki:**
   - Platform level: `User.isSuperAdmin` (akses `/superadmin`).
   - Tenant level: **2 role saja (`ADMIN` dan `CASHIER`)**, dengan flag `TenantMember.isPrimaryAdmin` untuk melindungi Admin Utama agar tidak bisa diubah/dinonaktifkan/di-reset password-nya oleh Admin ke-2.
4. **Routing & Domain:** `1 Domain Bersama` (`/login`, `/pos`, `/dashboard`, `/superadmin`). Resolusi tenant dari JWT session (`activeTenantId`), bukan subdomain.
5. **Hosting & Upload Gambar:**
   - Vercel (Serverless) + Neon PostgreSQL.
   - **Upload gambar dinonaktifkan sementara:** endpoint `/api/v1/upload` return `410 Gone`, form produk tanpa input upload/URL gambar, dan card menu di POS menggunakan placeholder tipografi bersih berisi nama menu, kategori, & harga.
6. **Struk Thermal:**
   - Tanpa pajak (`taxRate`) dulu — fokus ke identitas toko (nama, tagline, alamat, telepon, footer) + pilihan ukuran kertas **`58mm (32 char)` / `80mm (42 char)`** di Pengaturan Toko.
7. **Aturan Migrasi Live DB (CRITICAL):**
   - **DILARANG KERAS** menjalankan `prisma db push --force-reset` atau `prisma migrate reset` pada database Neon staging/production.
   - Gunakan pola **Expand-and-Contract**: pada migrasi Fase 1, kolom `tenantId` **WAJIB NULLABLE (`String?`)** terlebih dahulu dan constraint unik lama belum dihapus, agar rollback aplikasi tetap kompatibel 100%.
   - Penguncian (`NOT NULL` + composite unique constraint) dipisahkan ke script Fase 2 yang baru dijalankan setelah production stabil 24–72 jam.
8. **Aturan Keamanan:**
   - Semua route `/api/v1/*` wajib memanggil `requireTenantSession()` (atau `requireSuperAdmin()` untuk `/api/v1/superadmin/*`).
   - `tenantId` **HANYA** boleh diambil dari session server-side, **TIDAK PERNAH** dari request body/query.
   - Harga item saat checkout di `pos.service.ts` **WAJIB** diambil dari database berdasarkan `productId` / `productLevelId` milik `tenantId` aktif (jangan percaya `item.price` dari client).

---

## Phase 0 — Git Branch & Environment Hygiene

### Task 0.1: Buat Branch Kerja
- Buat dan pindah ke branch baru:
  ```bash
  git checkout -b feat/multi-tenant
  ```

### Task 0.2: Bersihkan `.env.example`
- **Edit:** `fnb-stack/.env.example`
- Hapus connection string Neon yang mengandung kredensial asli dan ganti dengan placeholder:
  ```env
  # DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.region.aws.neon.tech/neondb?sslmode=require"
  # DIRECT_URL="postgresql://USER:PASSWORD@HOST.region.aws.neon.tech/neondb?sslmode=require"
  ```

---

## Phase 1 — Database Schema (Fase 1: Expand) & Legacy Backfill Script

### Task 1.1: Update `fnb-stack/prisma/schema.prisma`
- **Tambahkan Enum baru:**
  - `TenantStatus`: `TRIAL`, `ACTIVE`, `SUSPENDED`
- **Tambahkan Model baru:**
  1. `Tenant` (`@@map("tenants")`):
     - `id String @id @default(uuid())`
     - `slug String @unique`
     - `name String`
     - `tagline String?`
     - `address String @default("")`
     - `phone String @default("")`
     - `footerMessage String @default("Terima kasih atas kunjungan Anda!")`
     - `footerSubMessage String?`
     - `socialMedia String?`
     - `paperWidth Int @default(32)` (`32` = 58mm, `42` = 80mm)
     - `timezone String @default("Asia/Jakarta")`
     - `status TenantStatus @default(TRIAL)`
     - `activeUntil DateTime?`
     - `createdAt`, `updatedAt`
     - Relasi ke `members`, `categories`, `products`, `productLevels`, `rawMaterials`, `recipeItems`, `orders`, `orderItems`, `inventoryLogs`, `cashflowLogs`, `orderCounters`.
  2. `TenantMember` (`@@map("tenant_members")`):
     - `id String @id @default(uuid())`
     - `tenantId String`
     - `userId String`
     - `role Role @default(CASHIER)` (pakai enum `Role` existing: `ADMIN` | `CASHIER`)
     - `isPrimaryAdmin Boolean @default(false)`
     - `isActive Boolean @default(true)`
     - `createdAt`, `updatedAt`
     - `@@unique([tenantId, userId])`
     - `@@index([userId])`
  3. `OrderCounter` (`@@map("order_counters")`):
     - `tenantId String`
     - `dateKey String` (format `YYYYMMDD` berdasarkan timezone tenant)
     - `lastSeq Int @default(0)`
     - `@@id([tenantId, dateKey])`
- **Update Model `User`:**
  - Tambah `isSuperAdmin Boolean @default(false)` dan relasi `memberships TenantMember[]`.
  - Pertahankan kolom `role Role @default(CASHIER)` untuk kompatibilitas mundur selama Fase 1.
- **Update 9 Model Operasional** (`Category`, `Product`, `ProductLevel`, `RawMaterial`, `RecipeItem`, `Order`, `OrderItem`, `InventoryLog`, `CashflowLog`):
  - Tambah kolom `tenantId String?` (**nullable dulu di Fase 1!**) dan relasi `tenant Tenant? @relation(fields: [tenantId], references: [id], onDelete: Cascade)`.
  - Tambah composite index performa:
    - `Category`: `@@index([tenantId])`
    - `Product`: `@@index([tenantId, isActive, categoryId])`
    - `ProductLevel`: `@@index([tenantId, productId])`
    - `RawMaterial`: `@@index([tenantId, name])`
    - `RecipeItem`: `@@index([tenantId, productId])`
    - `Order`: `@@index([tenantId, createdAt])`, `@@index([tenantId, status])`
    - `OrderItem`: `@@index([tenantId, orderId])`
    - `InventoryLog`: `@@index([tenantId, rawMaterialId, createdAt])`
    - `CashflowLog`: `@@index([tenantId, type, createdAt])`

### Task 1.2: Buat One-Time Legacy Backfill & Contract SQL
> **PENTING untuk Executor (`agy`):** Pada Task ini **HANYA BUAT kedua file `.sql` di bawah ini — JANGAN dieksekusi otomatis** ke database mana pun. Kedua file ini akan dijalankan manual oleh user saat testing di Neon staging dan saat cutover production.

- **Buat:** `fnb-stack/prisma/scripts/backfill-legacy-tenant.sql`
  - One-time idempotent SQL dalam `BEGIN ... COMMIT` (hanya dijalankan sekali saat migrasi data single-tenant legacy → SaaS):
    1. Insert Tenant #1 (legacy tenant dari `RECEIPT_CONFIG` existing: `id = '00000000-0000-4000-8000-000000000001'`, `slug = 'cwiemie-mbah-kakung'`, `name = 'CwieMie Mbah Kakung'`, alamat & telepon persis dari `src/lib/receipt-config.ts`, `status = 'ACTIVE'`, `paperWidth = 32`).
    2. `UPDATE` semua 9 tabel operasional `SET "tenantId" = '00000000-0000-4000-8000-000000000001' WHERE "tenantId" IS NULL`.
    3. `INSERT INTO tenant_members` dari semua `users` existing (set `isPrimaryAdmin = true` untuk user `ADMIN` pertama yang `createdAt`-nya paling awal, lainnya `false`) dengan `ON CONFLICT DO NOTHING`.
    4. Seed `order_counters` untuk tanggal hari ini berdasarkan jumlah order legacy hari ini.
    5. Sertakan query audit di akhir (cek `COUNT(*) WHERE "tenantId" IS NULL` di semua 9 tabel — wajib `0`).
- **Buat:** `fnb-stack/prisma/scripts/contract-phase2.sql`
  - Script SQL terpisah (dengan komentar peringatan: **JALANKAN HANYA SETELAH PRODUCTION STABIL 24–72 JAM**):
    - `ALTER TABLE ... ALTER COLUMN "tenantId" SET NOT NULL` pada 9 tabel operasional.
    - Drop unique constraint lama (`categories_name_key`, `orders_orderNumber_key`) dan buat composite unique (`categories_tenantId_name_key`, `orders_tenantId_orderNumber_key`).

### Task 1.3: Update `fnb-stack/prisma/seed.ts`
- Sesuaikan seed untuk DB lokal agar membuat:
  - 1 akun Super Admin (`superadmin@ezstudio.id`),
  - 1 Tenant demo + akun `ADMIN` (`isPrimaryAdmin: true`) + akun `CASHIER`,
  - Kategori, bahan baku, produk, dan resep yang terhubung ke `tenantId` tenant demo.

### Verifikasi Phase 1
- Jalankan `npx prisma validate` dan `npx prisma generate` di `fnb-stack/`.

---

## Phase 2 — Auth, Middleware & Tenant Guard

### Task 2.1: Update `fnb-stack/src/auth.ts`
- Hapus hardcoded fallback secret di `NODE_ENV === 'production'` (throw error jika `AUTH_SECRET` & `NEXTAUTH_SECRET` kosong di prod).
- Di `authorize()`:
  - Query `user` beserta `memberships` (include `tenant`, filter `isActive: true`).
  - Tolak login jika user bukan `isSuperAdmin` dan tidak punya membership aktif.
  - Tolak login jika tenant berstatus `SUSPENDED` atau `activeUntil` sudah terlewat (tampilkan pesan jelas: akun resto sedang dinonaktifkan / masa aktif habis).
  - Return `activeTenantId`, `tenantSlug`, `tenantName`, `role` (`ADMIN` | `CASHIER`), `isPrimaryAdmin`, `isSuperAdmin`.
- Di callback `jwt({ token, user })`:
  - Simpan field tenant ke `token`.
  - **Lazy Hydration (Mitigasi JWT lama kasir yang sedang login):** Jika `!user && token.id && !token.activeTenantId && !token.isSuperAdmin`, query `prisma.tenantMember.findFirst({ where: { userId: token.id, isActive: true }, include: { tenant: true } })` dan isi `token.activeTenantId`, `token.tenantSlug`, `token.tenantName`, `token.role`, `token.isPrimaryAdmin`.
- Di callback `session({ session, token })`: ekspos `activeTenantId`, `tenantSlug`, `tenantName`, `role`, `isPrimaryAdmin`, `isSuperAdmin` pada `session.user`.

### Task 2.2: Buat `fnb-stack/src/lib/tenant-auth.ts`
- Export tipe `TenantContext = { tenantId: string; userId: string; role: 'ADMIN' | 'CASHIER'; isPrimaryAdmin: boolean; isSuperAdmin: boolean }`.
- Export `requireTenantSession(allowedRoles?: Array<'ADMIN' | 'CASHIER'>)`:
  - Panggil `await auth()`.
  - Jika belum login → return error response `401`.
  - Jika `activeTenantId` kosong → return `403`.
  - Cek status tenant di DB tidak `SUSPENDED` (dan `activeUntil` belum lewat jika terisi) → jika tidak aktif return `403`.
  - Jika `allowedRoles` diset dan role tidak termasuk → return `403`.
  - Return `{ ok: true, ctx: TenantContext }`.
- Export `requireSuperAdmin()` untuk endpoint `/api/v1/superadmin/*`.

### Task 2.3: Update `fnb-stack/src/middleware.ts`
- Perluas `config.matcher` menjadi:
  `['/dashboard/:path*', '/pos/:path*', '/superadmin/:path*', '/login', '/api/v1/:path*']`
- Untuk `/api/v1/:path*`: jika `!isLoggedIn`, return `NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })`.
- Untuk `/dashboard/:path*`: izinkan hanya `role === 'ADMIN'` (jika `CASHIER`, redirect ke `/pos`; jika `isSuperAdmin` tanpa tenant, redirect ke `/superadmin`).
- Untuk `/superadmin/:path*`: izinkan hanya `isSuperAdmin === true`.
- Untuk `/login` jika sudah login: redirect sesuai role (`isSuperAdmin -> /superadmin`, `ADMIN -> /dashboard`, `CASHIER -> /pos`).

---

## Phase 3 — Multi-Tenant Service Layer & API Routes Refactor

### Task 3.1: Buat `fnb-stack/src/services/tenant.service.ts`
- `getTenantSettings(tenantId: string)` → ambil profil resto & config struk.
- `updateTenantSettings(tenantId: string, data)` → update `name`, `tagline`, `address`, `phone`, `footerMessage`, `footerSubMessage`, `socialMedia`, `paperWidth` (`32` atau `42`), `timezone`.
- Helper timezone `getTenantDateKey(timezone: string)` (return `YYYYMMDD` sesuai timezone tenant, default `Asia/Jakarta`) & `getTenantDayRange(startDate, endDate, timezone)`.

### Task 3.2: Refactor 5 Service Existing (Wajib Scoped per `tenantId`)
1. **`fnb-stack/src/services/pos.service.ts`:**
   - Terima `tenantId` wajib di `CheckoutInput`.
   - Fetch produk & `ProductLevel` dari DB dengan `where: { id: { in: productIds }, tenantId, isActive: true }`. Tolak jika ada produk yang bukan milik `tenantId` atau tidak aktif.
   - Hitung `price` & `subtotal` dari harga DB (bukan dari `input.items[].price`).
   - Hitung `orderNumber` menggunakan atomic upsert pada `tx.orderCounter`:
     `upsert({ where: { tenantId_dateKey: { tenantId, dateKey } }, create: { tenantId, dateKey, lastSeq: 1 }, update: { lastSeq: { increment: 1 } } })`.
   - Sertakan `tenantId` saat membuat `Order`, `OrderItem`, `InventoryLog`, dan `CashflowLog`, serta saat query `RecipeItem` & update `RawMaterial` (`where: { id, tenantId }`).
2. **`fnb-stack/src/services/order.service.ts`:**
   - `getOrders(tenantId, filter)` — wajib `where.tenantId = tenantId`, gunakan timezone tenant untuk filter tanggal, dan beri batas aman `take: 200` jika tidak ada `startDate`/`endDate`.
   - `getOrderDetail(tenantId, id)` — gunakan `findFirst({ where: { id, tenantId } })`.
3. **`fnb-stack/src/services/product.service.ts`:**
   - `getProducts(tenantId, categoryId?, activeOnly?)` — filter `tenantId`.
   - `getCategories(tenantId)` & `createCategory(tenantId, name)` — cek duplikat per `(tenantId, name)`.
   - `createProduct(tenantId, input)` — verifikasi `categoryId` & `rawMaterialId` milik `tenantId`, isi `tenantId` pada `Product`, `ProductLevel`, `RecipeItem`.
   - `updateProduct(tenantId, id, input)` & `deleteProduct(tenantId, id)` — verifikasi produk milik `tenantId` terlebih dahulu sebelum mutate.
4. **`fnb-stack/src/services/inventory.service.ts`:**
   - `getRawMaterials(tenantId)` — filter `tenantId`.
   - `createRawMaterial(tenantId, data)` — simpan dengan `tenantId`.
   - `adjustStock(tenantId, data)` — gunakan `findFirst({ where: { id: data.rawMaterialId, tenantId } })`, isi `tenantId` pada `InventoryLog`.
5. **`fnb-stack/src/services/cashflow.service.ts`:**
   - `getCashflowLogs(tenantId, type?, startDate?, endDate?)` — filter `tenantId`, gunakan timezone tenant, dan beri batas aman `take: 200` jika tanpa filter tanggal.
   - `createExpense(tenantId, data)` — simpan dengan `tenantId`.
   - `getProfitAndLossReport(tenantId, startDate?, endDate?)` — filter `tenantId` + timezone tenant.

### Task 3.3: Proteksi Seluruh 11 API Routes (`fnb-stack/src/app/api/v1/*`)
- Update semua route agar memanggil `requireTenantSession(...)` dan meneruskan `ctx.tenantId`:
  - `GET /api/v1/products`, `GET /api/v1/categories`, `POST /api/v1/orders/checkout`, `GET /api/v1/orders`, `GET /api/v1/orders/[id]` → `['ADMIN', 'CASHIER']`
  - `POST /api/v1/products`, `PUT/DELETE /api/v1/products/[id]`, `POST /api/v1/categories`, `GET/POST /api/v1/raw-materials`, `POST /api/v1/inventory/adjust`, `GET/POST /api/v1/cashflow`, `GET /api/v1/reports/profit-loss` → `['ADMIN']`
- **Update `fnb-stack/src/app/api/v1/upload/route.ts`:** return `410 Gone` dengan pesan `'Fitur upload gambar sedang dinonaktifkan.'`.
- **Update `fnb-stack/src/app/(dashboard)/dashboard/page.tsx`:** ambil `session = await auth()` → `tenantId`, lalu teruskan ke `getProfitAndLossReport(tenantId)` & `getRawMaterials(tenantId)`.

---

## Phase 4 — Dinamisasi Struk per Tenant & Placeholder Card POS

### Task 4.1: API & Halaman Pengaturan Toko/Struk
- **Buat:** `fnb-stack/src/app/api/v1/tenant/settings/route.ts`:
  - `GET` → `['ADMIN', 'CASHIER']` (dibutuhkan POS untuk cetak struk).
  - `PUT` → `['ADMIN']`.
- **Buat:** `fnb-stack/src/app/(dashboard)/dashboard/settings/page.tsx` — form edit nama resto, tagline, alamat, telepon, pesan footer struk, dan dropdown ukuran kertas thermal (**`58mm (32 karakter)`** / **`80mm (42 karakter)`**).

### Task 4.2: Refactor Struk & Printer Bluetooth agar Dinamis
- **Update `fnb-stack/src/lib/receipt-config.ts`:** ubah `RECEIPT_CONFIG` menjadi `DEFAULT_RECEIPT_CONFIG` (fallback generik tanpa teks hardcoded klien tertentu).
- **Update `fnb-stack/src/lib/receipt-formatter.ts` & `fnb-stack/src/lib/bluetooth-printer.ts`:**
  - Terima parameter opsional `config: ReceiptTemplateConfig = DEFAULT_RECEIPT_CONFIG` pada `formatPlainTextReceipt`, `buildWhatsAppShareUrl`, `generateEscPosReceipt`, `printReceiptBluetooth`, dan `testPrintBluetooth`.
  - Ganti sample test print `'Cwie Mie Special'` menjadi `'Menu Contoh 1'`.
- **Update `fnb-stack/src/components/pos/ThermalReceiptModal.tsx`, `PosHeader.tsx`, `src/app/layout.tsx`, `src/app/(auth)/login/page.tsx`, dan `src/app/(dashboard)/layout.tsx`:**
  - Fetch `/api/v1/tenant/settings` dan teruskan `receiptConfig` ke modal struk, CSS `@media print` (`width: 58mm` atau `80mm` sesuai `paperWidth`), tombol WA, dan tombol Bluetooth print.
  - Perbarui branding aplikasi menjadi **EZ Kasir** (footer/sub-brand: **by EZ Studio**) di `layout.tsx`, `login/page.tsx`, `PosHeader.tsx`, dan `(dashboard)/layout.tsx`.
  - Tampilkan nama resto aktif (`session.user.tenantName`) di `PosHeader.tsx` dan `(dashboard)/layout.tsx`.

### Task 4.3: Nonaktifkan Upload Gambar & Rapikan Placeholder Card POS
- **Update `fnb-stack/src/app/(dashboard)/dashboard/products/page.tsx`:**
  - Hapus/sembunyikan input upload file gambar dan input URL gambar dari form Tambah/Edit Menu.
  - Di daftar menu dashboard, tampilkan badge inisial/ikon bersih tanpa kotak gambar kosong.
- **Update `fnb-stack/src/components/pos/ProductCatalog.tsx`:**
  - Ganti area gambar produk dengan card placeholder tipografi yang rapi (menampilkan badge kategori, nama menu tebal, harga, dan indikator level jika `hasLevels === true`) agar ringkas dan cepat disentuh di tablet/HP kasir.

---

## Phase 5 — Manajemen Staff Tenant & Panel Super Admin

### Task 5.1: Manajemen Staff/Kasir per Tenant (`/dashboard/staff`)
- **Buat:** `fnb-stack/src/app/api/v1/staff/route.ts` (`GET`, `POST` — hanya `ADMIN`) & `fnb-stack/src/app/api/v1/staff/[id]/route.ts` (`PUT` ubah role/status/reset password, `DELETE` nonaktifkan).
- **Aturan Proteksi Hierarki (WAJIB):**
  - Target member dengan `isPrimaryAdmin === true` **TIDAK BOLEH** diubah role, dinonaktifkan, dihapus, atau di-reset password-nya oleh `ADMIN` lain (`isPrimaryAdmin === false`).
  - User tidak boleh menonaktifkan/menghapus dirinya sendiri.
  - User dengan `isSuperAdmin === true` tidak boleh disentuh dari endpoint tenant.
- **Buat:** `fnb-stack/src/app/(dashboard)/dashboard/staff/page.tsx` + tambah menu `Kelola Staff` & `Pengaturan Toko` di `fnb-stack/src/app/(dashboard)/layout.tsx`.
- **Tambah fitur Ganti Password Sendiri:** endpoint `PUT /api/v1/auth/change-password` + form singkat di halaman Pengaturan agar admin resto bisa mengganti password awal yang diberikan Super Admin.

### Task 5.2: Panel Super Admin (`/superadmin`)
- **Buat:** `fnb-stack/src/app/api/v1/superadmin/tenants/route.ts`:
  - `GET`: daftar semua resto (`Tenant`) beserta `status`, `activeUntil`, jumlah staff aktif, jumlah order bulan berjalan, dan info admin utama.
  - `POST`: buat Resto baru + akun `ADMIN` utama (`isPrimaryAdmin: true`) + 2 kategori default (`Makanan`, `Minuman`) dalam 1 `prisma.$transaction`.
- **Buat:** `fnb-stack/src/app/api/v1/superadmin/tenants/[id]/route.ts`:
  - `PATCH`: ubah `status` (`TRIAL` | `ACTIVE` | `SUSPENDED`), perpanjang/set `activeUntil` (misal shortcut `+30 hari`), dan aksi `resetAdminPassword` untuk admin utama resto tersebut.
- **Buat:** `fnb-stack/src/app/(superadmin)/superadmin/page.tsx` — dashboard bersih khusus `isSuperAdmin === true` dengan tombol *Tambah Resto Baru*, *Perpanjang +30 Hari*, *Aktifkan/Suspend*, dan *Reset Password Admin*.

---

## Phase 6 — Verifikasi Lokal & Checklist Cutover Staging/Production

### Task 6.1: Verifikasi Build & Typecheck Lokal
Jalankan di dalam `fnb-stack/`:
```bash
npx prisma validate
npx prisma generate
npm run lint
npm run build
```

### Task 6.2: Checklist Tes Isolasi Multi-Tenant (Lokal / Neon Staging)
1. Di Neon `staging-multitenant`: jalankan `npx prisma migrate deploy` + `prisma/scripts/backfill-legacy-tenant.sql`.
2. Pastikan query audit backfill menghasilkan `0` baris `tenantId IS NULL`.
3. Login sebagai akun lama klien pertama → pastikan seluruh menu, bahan baku, riwayat order, laporan laba rugi, dan struk tampil identik 100%.
4. Login sebagai Super Admin (`/superadmin`) → buat resto kedua (`Resto Test B`) → login sebagai Admin `Resto Test B`, buat menu & transaksi.
5. Verifikasi keamanan:
   - Request tanpa cookie ke `/api/v1/orders`, `/api/v1/products`, `/api/v1/reports/profit-loss` → **wajib `401`**.
   - Login sebagai `Resto Test B`, coba akses `GET /api/v1/orders/<orderId-milik-tenant-1>` atau `PUT /api/v1/products/<productId-milik-tenant-1>` → **wajib `404` / ditolak**.
   - Login sebagai Admin ke-2 (`isPrimaryAdmin: false`), coba ubah/nonaktifkan Admin Utama (`isPrimaryAdmin: true`) → **wajib `403`**.
   - Login sebagai kasir (`CASHIER`), coba akses `/dashboard` atau `POST /api/v1/products` → **wajib redirect / `403`**.
   - Suspend `Resto Test B` dari `/superadmin` → akun `Resto Test B` otomatis tertolak saat login/akses API.

### Task 6.3: Cutover Production (Di Luar Jam Operasional Klien)
1. Ambil backup `pg_dump` dari Neon `main` ke lokal (jaga-jaga).
2. Jalankan `npx prisma migrate deploy` + `backfill-legacy-tenant.sql` di Neon `main`.
3. Merge `feat/multi-tenant` → `main` (Vercel auto-deploy production).
4. Uji login, checkout, dan cetak struk klien pertama.
5. Setelah 24–72 jam operasional stabil tanpa error, jalankan `contract-phase2.sql` untuk mengunci `NOT NULL` dan composite unique constraint.

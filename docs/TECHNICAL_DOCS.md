# Dokumentasi Teknis — EZ Kasir (Multi-Tenant F&B POS & ERP SaaS)

Dokumen ini merupakan panduan teknis lengkap untuk pengembang dan operator sistem **EZ Kasir** (`fnb-stack/`).

---

## 1. Arsitektur & Tech Stack

| Layer | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Framework** | Next.js `16.3.5` (App Router, `output: "standalone"`) | React `19.2.8`, TypeScript `5`, Tailwind CSS `v4` |
| **Database** | PostgreSQL 16 (Neon / Docker) | Shared Database, Shared Schema (`tenantId` isolation) |
| **ORM** | Prisma `6.4.0` | Schema di `prisma/schema.prisma` |
| **Autentikasi** | NextAuth v5 (`5.0.0-beta.32`) | JWT Strategy + `CredentialsProvider` (`bcryptjs`) |
| **State POS** | Zustand `5.0.15` | Keranjang kasir client-side (`src/store/useCartStore.ts`) |
| **Printing** | Web Bluetooth API (ESC/POS) + `window.print()` + WA Share | Mendukung kertas thermal `58mm` (32 char) & `80mm` (42 char) |

---

## 2. Struktur Direktori Utama (`fnb-stack/`)

```text
fnb-stack/
├── prisma/
│   ├── schema.prisma                       # Skema DB Multi-Tenant (13 model)
│   ├── seed.ts                             # Seeder khusus DB lokal (jangan jalankan di prod!)
│   └── scripts/
│       ├── backfill-legacy-tenant.sql      # One-time backfill data legacy -> Tenant #1
│       └── contract-phase2.sql             # Kunci NOT NULL + composite unique (pasca-stabil)
├── src/
│   ├── auth.ts                             # Konfigurasi NextAuth v5 + Lazy JWT Hydration
│   ├── middleware.ts                       # Edge guard: /api/v1/*, /dashboard/*, /pos/*, /superadmin/*
│   ├── lib/
│   │   ├── prisma.ts                       # Singleton PrismaClient
│   │   ├── tenant-auth.ts                  # requireTenantSession() & requireSuperAdmin()
│   │   ├── receipt-config.ts               # Default config & mapper pengaturan struk tenant
│   │   ├── receipt-formatter.ts            # Format teks struk & link share WhatsApp
│   │   ├── bluetooth-printer.ts            # Driver Web Bluetooth ESC/POS thermal
│   │   └── utils.ts                        # Helper formatCurrency & utilitas
│   ├── services/
│   │   ├── tenant.service.ts               # Pengaturan resto & helper timezone tenant
│   │   ├── pos.service.ts                  # Checkout atomik, harga DB, OrderCounter, potong BoM
│   │   ├── order.service.ts                # Rekap & detail pesanan scoped per tenant
│   │   ├── product.service.ts              # CRUD kategori, produk, level, & resep BoM
│   │   ├── inventory.service.ts            # CRUD bahan baku & stok opname
│   │   └── cashflow.service.ts             # Log arus kas, pengeluaran manual, & laba rugi
│   ├── store/
│   │   └── useCartStore.ts                 # Zustand cart state
│   ├── components/pos/                     # Komponen UI Kasir Web POS & Modal Struk
│   └── app/
│       ├── (auth)/login/                   # Halaman login bersama (1 domain)
│       ├── (pos)/pos/                      # Workspace kasir Web POS
│       ├── (dashboard)/dashboard/          # Back-office Admin Resto (ERP, Staff, Settings)
│       ├── (superadmin)/superadmin/        # Panel Pengelola Platform (Kelola semua resto)
│       └── api/v1/                         # REST API Endpoints terproteksi
└── docs/
    ├── TECHNICAL_DOCS.md                   # Dokumen ini
    ├── MANUAL_BOOK.md                      # Buku panduan pengguna (Super Admin, Admin, Kasir)
    └── plans/                              # Blueprint & rencana eksekusi
```

---

## 3. Skema Database Multi-Tenant (13 Tabel)

Model isolasi: **Shared Database, Shared Schema** (`1 Tenant = 1 Resto`).

### Tabel Platform & Multi-Tenancy
| Tabel | Fungsi |
| :--- | :--- |
| `tenants` | Profil resto, identitas struk (`paperWidth`: 32/42, alamat, telp, footer), `timezone`, `status` (`TRIAL`/`ACTIVE`/`SUSPENDED`), dan `activeUntil`. |
| `users` | Akun login global (`email @unique`, `passwordHash`, `isSuperAdmin`). |
| `tenant_members` | Relasi `User ↔ Tenant`, role (`ADMIN` / `CASHIER`), `isPrimaryAdmin`, dan `isActive`. |
| `order_counters` | Counter atomik nomor struk harian per `(tenantId, dateKey)` mencegah *race condition*. |

### Tabel Operasional (Seluruhnya Scoped by `tenantId`)
`categories`, `products`, `product_levels`, `raw_materials`, `recipe_items`, `orders`, `order_items`, `inventory_logs`, `cashflow_logs`.

---

## 4. Arsitektur Keamanan & Isolasi Data

1. **Edge Guard (`src/middleware.ts`):**
   - Memblokir akses tanpa sesi ke `/api/v1/*` (`401 Unauthorized`), `/dashboard/*`, `/pos/*`, dan `/superadmin/*`.
   - Memisahkan akses berdasarkan role (`isSuperAdmin` → `/superadmin`, `ADMIN` → `/dashboard` & `/pos`, `CASHIER` → `/pos`).
2. **Server-Side Session & Tenant Guard (`src/lib/tenant-auth.ts`):**
   - `requireTenantSession(allowedRoles)` memverifikasi ke DB pada setiap request: sesi valid, `tenant.status !== 'SUSPENDED'`, `activeUntil` belum lewat, `membership.isActive === true`, dan role sesuai.
   - `tenantId` **hanya diambil dari JWT session server-side**, tidak pernah dari request body/query.
   - `requireSuperAdmin()` memverifikasi ulang `user.isSuperAdmin === true` langsung ke DB.
3. **Proteksi Hierarki Staff (`src/app/api/v1/staff/[id]/route.ts`):**
   - Admin ke-2 (`isPrimaryAdmin: false`) tidak dapat mengubah, menonaktifkan, atau me-reset password Admin Utama (`isPrimaryAdmin: true`).
   - Tidak ada Admin yang dapat menyentuh akun `isSuperAdmin` maupun menonaktifkan/menurunkan role dirinya sendiri.
4. **Integritas Checkout (`src/services/pos.service.ts`):**
   - Harga item **selalu diambil dari DB** berdasarkan `productId` / `productLevelId` milik `tenantId` aktif (mengabaikan `price` dari client).
   - Nomor struk menggunakan `UPSERT` atomik pada `order_counters` dengan format `INV-<TENANT4>-<YYMMDD>-<SEQ4>`.
5. **Lazy JWT Hydration (`src/auth.ts`):**
   - Mendukung transisi mulus dari sistem single-tenant lama: jika token JWT lama belum memiliki `activeTenantId`, callback `jwt` otomatis mengambil membership aktif dari DB tanpa memaksa kasir crash.
6. **Upload Gambar Dinonaktifkan:**
   - `POST /api/v1/upload` mengembalikan `410 Gone`. Card POS menggunakan tampilan placeholder tipografi bersih.

---

## 5. Daftar REST API Endpoints (`/api/v1/*`)

| Endpoint | Method | Role Diizinkan | Keterangan |
| :--- | :---: | :--- | :--- |
| `/api/v1/products` | `GET` / `POST` | `GET`: ADMIN, CASHIER · `POST`: ADMIN | Daftar & tambah menu (beserta level & resep BoM) |
| `/api/v1/products/[id]` | `PUT` / `DELETE` | ADMIN | Update & soft/hard delete menu milik tenant |
| `/api/v1/categories` | `GET` / `POST` | `GET`: ADMIN, CASHIER · `POST`: ADMIN | Daftar & tambah kategori menu |
| `/api/v1/raw-materials` | `GET` / `POST` | ADMIN | Daftar & tambah bahan baku |
| `/api/v1/inventory/adjust` | `POST` | ADMIN | Penyesuaian stok / stok opname (`IN`/`OUT`, `qty > 0`) |
| `/api/v1/orders` | `GET` | ADMIN, CASHIER | Rekap pesanan (filter tanggal timezone tenant, metode, status) |
| `/api/v1/orders/[id]` | `GET` | ADMIN, CASHIER | Detail 1 pesanan milik tenant |
| `/api/v1/orders/checkout` | `POST` | ADMIN, CASHIER | Proses transaksi POS + potong BoM + auto cash-in |
| `/api/v1/cashflow` | `GET` / `POST` | ADMIN | Log arus kas & catat pengeluaran manual (`amount > 0`) |
| `/api/v1/reports/profit-loss` | `GET` | ADMIN | Laporan Laba Rugi per rentang tanggal |
| `/api/v1/tenant/settings` | `GET` / `PUT` | `GET`: ADMIN, CASHIER · `PUT`: ADMIN | Ambil & simpan profil resto & pengaturan struk (58/80mm) |
| `/api/v1/staff` | `GET` / `POST` | ADMIN | Daftar & tambah staff (`ADMIN`/`CASHIER`) |
| `/api/v1/staff/[id]` | `PUT` / `DELETE` | ADMIN | Update/reset password/nonaktifkan staff (dengan proteksi Primary Admin) |
| `/api/v1/auth/change-password` | `PUT` | User aktif (Tenant/SuperAdmin) | Ganti password akun sendiri |
| `/api/v1/superadmin/tenants` | `GET` / `POST` | Super Admin | Daftar semua resto & buat resto baru + Admin Utama |
| `/api/v1/superadmin/tenants/[id]` | `PATCH` | Super Admin | Ubah status, perpanjang masa aktif, & reset password Admin Utama |
| `/api/v1/upload` | `POST` | Dinonaktifkan | Mengembalikan `410 Gone` |

---

## 6. Environment Variables

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL (di Neon: **Pooled** `-pooler`) |
| `DIRECT_URL` | Ya | Connection string langsung PostgreSQL (di Neon: **Direct** tanpa `-pooler`) |
| `AUTH_SECRET` | Ya | Random string kuat (wajib di production — app akan *fail-fast* jika kosong) |
| `AUTH_TRUST_HOST` | Ya | Set `"true"` agar NextAuth bekerja di Vercel Preview & reverse proxy |
| `NEXTAUTH_URL` | Prod saja | URL domain production utama (kosongkan di Vercel Preview) |

---

## 7. Setup Lokal & Runbook Migrasi Production

### 7.1 Setup Development Lokal
```powershell
cd fnb-stack
npm install
docker compose up -d postgres
npx prisma db push
npx prisma db seed
npm run dev
```

### 7.2 Cutover Production dari Single-Tenant ke Multi-Tenant (Zero Data Loss)
Jalankan di luar jam operasional klien:
1. **Backup DB Production** (`pg_dump` ke lokal).
2. **Phase 1 — Expand Schema:** Set `$env:DATABASE_URL` & `$env:DIRECT_URL` ke DB Production, lalu jalankan `npx prisma db push` (**tanpa** `--force-reset` / `--accept-data-loss`).
3. **Backfill Data Legacy:** Jalankan `prisma/scripts/backfill-legacy-tenant.sql` di SQL Editor dan pastikan seluruh 9 baris query audit bernilai `0`.
4. **Buat Akun Super Admin:** Jalankan script upsert Super Admin (jangan jalankan `prisma db seed` di production!).
5. **Deploy Aplikasi:** Merge branch `feat/multi-tenant` → `main` (Vercel auto-deploy).
6. **Monitoring 24–72 Jam:** Jika ada kendala, rollback instan cukup re-deploy commit sebelumnya di Vercel.
7. **Phase 2 — Contract Schema (Lock):** Setelah 24–72 jam stabil dan sebelum mendaftarkan Resto ke-2, jalankan `prisma/scripts/contract-phase2.sql` untuk mengunci `tenantId NOT NULL` dan mengubah unique constraint menjadi per tenant.

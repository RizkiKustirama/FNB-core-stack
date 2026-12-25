# Buku Panduan Pengguna (Manual Book) — EZ Kasir

Selamat datang di **EZ Kasir**, sistem kasir (Point of Sale) dan manajemen operasional (Back-Office ERP) yang dirancang khusus untuk usaha kuliner & UMKM.

Panduan ini dibagi menjadi 3 peran utama:
1. **Super Admin** — Pengelola platform EZ Kasir
2. **Admin / Pemilik Resto** — Pengelola menu, bahan baku, laporan keuangan, & staff
3. **Kasir** — Operator transaksi harian di meja kasir

---

## Bagian 1: Panduan Super Admin (Pengelola EZ Kasir)

Halaman khusus: **`/superadmin`**

### 1.1 Login Super Admin
1. Buka halaman `/login` lalu masukkan email dan kata sandi akun Super Admin.
2. Sistem akan otomatis mengarahkan Anda ke panel **`/superadmin`**.

### 1.2 Mendaftarkan Resto Baru (Onboarding Klien)
Alur standar setelah klien melakukan konfirmasi langganan via WhatsApp:
1. Klik tombol **`+ Tambah Resto Baru`**.
2. Isi formulir:
   - **Data Resto:** Nama Resto, Slug (otomatis terisi), Nomor Telepon, Alamat, Status awal (`ACTIVE` / `TRIAL`), dan Durasi Masa Aktif (misal `30` hari).
   - **Akun Admin Utama:** Nama Pemilik, Email Login, dan Kata Sandi Sementara (minimal 6 karakter).
3. Klik **Simpan**. Sistem otomatis membuatkan resto, akun Admin Utama, dan 2 kategori awal (*Makanan* & *Minuman*).
4. Kirimkan **URL Login, Email, dan Kata Sandi Sementara** ke pemilik resto via WhatsApp, dan sarankan mereka mengganti kata sandi di menu **Pengaturan Toko**.

### 1.3 Mengelola Masa Aktif, Status, & Lupa Password Klien
Pada daftar resto di `/superadmin`, Anda dapat melakukan:
- **Perpanjang Masa Aktif (`+30 Hari` / tanggal manual):** Klik tombol perpanjang saat klien memperpanjang langganan. Status resto otomatis aktif kembali.
- **Aktifkan / Suspend:** Klik **Suspend** jika resto menunggak atau ingin dibekukan sementara. Seluruh akun Admin & Kasir resto tersebut langsung tidak bisa login maupun mengakses sistem.
- **Reset Password Admin Utama:** Jika pemilik resto lupa kata sandi, klik tombol **Reset Password** pada baris resto tersebut dan masukkan kata sandi sementara baru.

---

## Bagian 2: Panduan Admin / Pemilik Resto

Halaman utama: **`/dashboard`** (Admin juga dapat membuka kasir di **`/pos`**)

### 2.1 Langkah Pertama Setelah Menerima Akun
1. Login di `/login` dengan email & kata sandi dari tim EZ Kasir.
2. Buka menu **Pengaturan Toko** (`/dashboard/settings`):
   - **Ganti Kata Sandi:** Ubah kata sandi sementara menjadi kata sandi pribadi Anda.
   - **Identitas Toko & Struk:** Isi **Nama Resto**, **Tagline** (opsional), **Alamat**, **Nomor Telepon**, dan **Pesan Footer Struk**.
   - **Ukuran Kertas Printer Thermal:** Pilih **`58mm (32 karakter)`** untuk printer Bluetooth saku/standar UMKM, atau **`80mm (42 karakter)`** untuk printer thermal ukuran besar.
   - Klik **Simpan Pengaturan**.

### 2.2 Mengelola Staff & Kasir (`/dashboard/staff`)
1. Klik **Tambah Staff** untuk membuat akun **Kasir** atau **Admin Tambahan**.
2. Anda dapat mengubah nama, role, me-reset kata sandi, atau menonaktifkan staff yang sudah tidak bekerja.
3. **Catatan Keamanan:** Akun **Admin Utama** (pemilik resto) dilindungi — Admin tambahan tidak dapat mengubah, menonaktifkan, atau me-reset kata sandi Admin Utama.

### 2.3 Mengelola Bahan Baku & Stok (`/dashboard/inventory`)
1. Klik **Tambah Bahan Baku** untuk mendaftarkan bahan mentah (misal: *Mi Mentah*, *Ayam*, *Gula*, *Kemasan*) beserta satuan (`GRAM`, `ML`, `PCS`), stok awal, dan **batas stok minimum** (untuk peringatan stok menipis di Dashboard).
2. Gunakan tombol **Stok Opname / Sesuaikan Stok** untuk mencatat:
   - **Tambah Stok (`IN`):** saat belanja stok baru dari pasar/supplier.
   - **Kurangi Stok (`OUT`):** saat ada bahan rusak (*Waste*), kedaluwarsa (*Expired*), atau penyesuaian opname.

### 2.4 Mengelola Kategori, Menu, & Resep BoM (`/dashboard/products`)
1. Buat **Kategori** (misal: *Makanan*, *Minuman*, *Topping*).
2. Klik **Tambah Menu Baru**, lalu isi:
   - **Nama Menu**, **Kategori**, dan **Harga Jual**.
   - **Sistem Level / Varian (Opsional):** Aktifkan jika menu memiliki variasi harga (misal: *Level 0*, *Level 1*, *Level 2* atau *Regular/Jumbo*).
   - **Resep Bahan Baku (BoM — Opsional):** Pilih bahan baku dan takaran per 1 porsi. Jika diisi, **setiap transaksi di kasir akan otomatis memotong stok bahan baku** sesuai takaran resep.
3. Jika sebuah menu sudah pernah terjual dan Anda klik **Hapus**, sistem otomatis mengubahnya menjadi **Non-Aktif** (bukan dihapus permanen) agar riwayat penjualan lama tetap utuh.

### 2.5 Rekap Pesanan, Arus Kas, & Laporan Laba Rugi
- **Rekap & Riwayat Pesanan (`/dashboard/orders`):** Filter pesanan berdasarkan rentang tanggal, metode pembayaran (*Tunai/QRIS/Transfer*), atau cari nomor struk. Anda juga bisa mencetak ulang struk dari sini.
- **Arus Kas & Pengeluaran (`/dashboard/cashflow`):** Pemasukan dari transaksi kasir tercatat otomatis. Gunakan tombol **Catat Pengeluaran** untuk mencatat belanja bahan, listrik/air, gaji karyawan, dan biaya operasional lainnya.
- **Laporan Laba Rugi (`/dashboard/reports`):** Pilih periode tanggal (harian/mingguan/bulanan) untuk melihat total pemasukan, total pengeluaran per kategori, dan **Laba Bersih (Net Profit)**.

---

## Bagian 3: Panduan Kasir (Web POS)

Halaman utama: **`/pos`**

### 3.1 Menyambungkan Printer Bluetooth (Opsional)
> *Fitur cetak Bluetooth langsung hanya didukung di browser **Google Chrome / Edge** (Android, Windows, atau macOS) dan memerlukan koneksi HTTPS.*

1. Nyalakan printer thermal Bluetooth dan pastikan Bluetooth HP/tablet/laptop aktif.
2. Klik tombol **Sambung Printer** di pojok kanan atas layar Kasir.
3. Pilih nama perangkat printer Bluetooth Anda, lalu klik **Pair / Pasangkan**.
4. Status tombol akan berubah menjadi hijau (terhubung). Anda dapat menekan menu printer → **Test Cetak Struk** untuk memastikan hasil cetak rapi.

### 3.2 Melakukan Transaksi Penjualan
1. Cari atau pilih kategori menu di bagian atas, lalu klik **kartu menu** untuk menambahkannya ke keranjang.
2. Jika menu memiliki **Level / Varian**, pilih varian yang diinginkan terlebih dahulu.
3. Di panel **Keranjang** (kanan pada layar besar, atau tombol biru di bawah pada HP):
   - Ubah jumlah (`+` / `-`) atau tambahkan **Catatan Pesanan** (misal: *"tanpa bawang"*, *"bungkus"*).
4. Klik tombol **Bayar / Checkout**:
   - Pilih metode pembayaran: **CASH (Tunai)**, **QRIS**, atau **TRANSFER**.
   - Untuk **CASH**, masukkan nominal uang yang diterima dari pelanggan (kembalian dihitung otomatis).
5. Klik **Konfirmasi & Bayar**.

### 3.3 Mencetak atau Mengirim Struk
Setelah transaksi berhasil, jendela **Struk Pembayaran** akan muncul dengan 3 pilihan:
- **Cetak Cepat Bluetooth:** Langsung mencetak ke printer thermal yang tersambung.
- **Cetak Biasa:** Mencetak lewat dialog print browser (atau simpan sebagai PDF).
- **Struk WA:** Membuka WhatsApp dengan nota transaksi yang sudah terformat rapi untuk langsung dikirim ke pelanggan.

---

## Bagian 4: Pemecahan Masalah Cepat (FAQ)

| Kendala | Penyebab Umum & Solusi |
| :--- | :--- |
| **Muncul pesan *"Akun resto sedang dinonaktifkan / masa aktif berakhir"*** | Masa aktif langganan resto sudah habis atau di-suspend. Hubungi pengelola **EZ Kasir** via WhatsApp untuk perpanjangan. |
| **Kasir / Admin lupa kata sandi** | • Jika **Kasir** lupa: minta **Admin Resto** mereset kata sandi di menu *Kelola Staff*.<br>• Jika **Admin Utama** lupa: hubungi pengelola **EZ Kasir** (Super Admin) untuk reset kata sandi. |
| **Tombol "Sambung Printer" tidak muncul** | Pastikan Anda membuka EZ Kasir menggunakan **Google Chrome** (bukan Safari iOS / browser bawaan) dan alamat web diawali **`https://`**. |
| **Hasil cetak struk terpotong / terlalu sempit** | Masuk ke **Pengaturan Toko** (`/dashboard/settings`) → sesuaikan **Ukuran Kertas Thermal** (`58mm` untuk kertas kecil, `80mm` untuk kertas lebar). |
| **Kasir tidak bisa membuka menu Dashboard** | Akun dengan role `CASHIER` memang dibatasi hanya untuk halaman Kasir (`/pos`). Gunakan akun `ADMIN` untuk membuka laporan & pengaturan. |

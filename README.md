# 🛒 PoS Zia Mart - Point of Sales Kedai Zia Mart

Sistem Kasir dan Manajemen Persediaan Toko Fisik berbasis Web Full-stack untuk **Kedai Zia Mart**. Didesain dengan prinsip _offline-first_ dan antarmuka responsif ramah kasir.

Proyek Tugas Akhir / Proyek Semester 5 - D4 Teknologi Rekayasa Perangkat Lunak, Jurusan Teknologi Informasi, Politeknik Negeri Padang.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router, JavaScript)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4
- **Basis Data**: MySQL 8.0 / MariaDB (XAMPP / Laragon / Standalone)
- **ORM / Driver**: [Prisma ORM](https://www.prisma.io/) v6
- **Keamanan Kredensial**: `bcryptjs`
- **Ikon UI**: `lucide-react`
- **Utilitas**: `clsx`, `tailwind-merge`

---

## 📁 Struktur Direktori Proyek

```text
PoS-ZiaMart/
├── prisma/
│   ├── schema.prisma       # Definisi skema 7 entitas database (3NF)
│   └── seed.mjs            # Seeder data awal (Owner, Kasir, Kategori, Supplier)
├── public/                 # Aset statis & logo
├── src/
│   ├── app/                # Next.js App Router (Halaman & API Routes)
│   │   ├── (auth)/         # Halaman autentikasi (login)
│   │   ├── (dashboard)/    # Halaman dashboard & manajemen owner
│   │   ├── (pos)/          # Antarmuka kasir & transaksi penjualan
│   │   ├── api/            # Route handler REST API Next.js
│   │   ├── globals.css     # Tailwind CSS setup
│   │   ├── layout.js       # Root layout aplikasi
│   │   └── page.js         # Halaman gateway utama
│   ├── components/         # Komponen UI modular
│   │   ├── common/         # Komponen umum reusable
│   │   ├── layout/         # Header, Navbar, Sidebar
│   │   └── ui/             # Button, Input, Modal, Badge, Table
│   ├── lib/
│   │   ├── prisma.js       # Prisma Client singleton
│   │   └── utils.js        # Helper rupiah, format tanggal, cn classnames
│   └── services/           # Abstraksi business logic & query database
├── .env                    # Variabel environment lokal
├── .env.example            # Template variabel environment
├── jsconfig.json           # Path alias (@/*)
├── next.config.mjs         # Konfigurasi Next.js
└── package.json            # Daftar pustaka dependensi & scripts
```

---

## 🗄️ Entitas Basis Data (ERD)

Sesuai dokumen SRS dan rancangan ERD, basis data terdiri atas 7 tabel yang saling terintegrasi:

1. **`users`**: Akun pengguna dengan hak akses (Owner & Kasir)
2. **`shift`**: Sesi kerja kasir (buka shift, saldo awal kas laci, tutup shift, selisih)
3. **`kategori`**: Klasifikasi jenis barang dagangan
4. **`supplier`**: Pemasok barang (Biasa / Konsinyasi bagi hasil)
5. **`barang`**: Master data produk (harga modal, harga jual, barcode, stok, alert batas minimum, tanggal kadaluarsa)
6. **`transaksi`**: Rekam header penjualan kasir (no faktur unik, metode pembayaran, total bayar, kembalian)
7. **`detail_transaksi`**: Rincian item per transaksi dengan snapshot `harga_modal` dan `harga_satuan` saat transaksi berlangsung

---

## 🚀 Panduan Memulai (Quickstart)

### 1. Prasyarat Sistem

- **Node.js**: v18.x atau lebih baru (Disarankan LTS)
- **MySQL / MariaDB**: Melalui XAMPP, Laragon, atau MySQL Server mandiri

### 2. Konfigurasi Basis Data

Nyalakan Apache & MySQL pada kontrol panel XAMPP / Laragon.
Buat database baru bernama `db_pos_ziamart`:

```sql
CREATE DATABASE db_pos_ziamart;
```

Pastikan variabel `DATABASE_URL` pada file `.env` sudah mengarah ke database Anda:

```env
DATABASE_URL="mysql://root:@localhost:3306/pos_ziamart"
```

### 3. Migrasi & Seeding Data

Jalankan perintah berikut untuk membuat seluruh tabel secara otomatis dan mengisi data awal:

```bash
# Generate Prisma Client
npm run db:generate

# Terapkan skema tabel ke database MySQL
npm run db:push

# Isi data awal (Owner, Kasir, Kategori, Supplier)
npm run db:seed
```

### 4. Menjalankan Server Pengembangan

```bash
npm run dev
```

Buka peramban di [http://localhost:3000](http://localhost:3000).

---

## 🔑 Kredensial Default (Hasil Seeding)

| Role      | Username | Password      |
| --------- | -------- | ------------- |
| **Owner** | `owner`  | `password123` |
| **Kasir** | `kasir1` | `password123` |

---

## 📜 Perintah Berguna (NPM Scripts)

- `npm run dev` : Menjalankan server development Next.js
- `npm run build` : Mengompilasi proyek untuk rilis produksi
- `npm run start` : Menjalankan server produksi
- `npm run db:generate` : Memperbarui Prisma Client setelah mengubah `schema.prisma`
- `npm run db:push` : Mendorong perubahan skema langsung ke MySQL
- `npm run db:seed` : Menjalankan skrip seeder (`prisma/seed.mjs`)
- `npm run db:studio` : Membuka antarmuka grafis Prisma Studio di browser untuk melihat data

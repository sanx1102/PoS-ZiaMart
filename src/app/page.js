import Link from "next/link";
import { Store, ShoppingCart, ShieldCheck, Database, CheckCircle2, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Header */}
      <header className="border-b bg-white border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-sm font-bold">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-slate-900 leading-tight">PoS Zia Mart</h1>
              <p className="text-xs text-slate-500">Sistem Kasir & Manajemen Toko</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Framework Siap
          </span>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-6xl mx-auto px-4 py-12 flex-1 flex flex-col items-center justify-center text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-300 text-xs text-slate-700 font-medium mb-6">
          <span className="font-semibold text-emerald-700">Next.js 16 Full-stack</span> • Tailwind CSS • Prisma ORM • MySQL
        </div>

        <h2 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight max-w-3xl leading-tight">
          Setup Proyek <span className="text-emerald-600">PoS Zia Mart</span> Berhasil Dikonfigurasi
        </h2>
        <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl">
          Arsitektur modular, skema basis data MySQL 3NF sesuai ERD, dan integrasi Next.js telah disiapkan untuk pengembangan fitur aplikasi kasir dan owner.
        </p>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12 w-full text-left">
          {/* Card Kasir */}
          <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Modul Kasir</h3>
            <p className="text-sm text-slate-600 mt-2">
              Katalog produk, pembacaan barcode, kalkulasi total belanja & kembalian, cetak struk thermal, dan buka/tutup shift kasir.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center text-xs text-emerald-700 font-semibold gap-1">
              Role: Kasir <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Card Owner / Admin */}
          <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Dashboard Owner</h3>
            <p className="text-sm text-slate-600 mt-2">
              Ringkasan pendapatan, manajemen stok barang, alert kadaluarsa & stok minimum, kelola akun kasir, dan laporan penjualan berkala.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center text-xs text-blue-700 font-semibold gap-1">
              Role: Owner <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Card Database */}
          <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-4">
              <Database className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Prisma & MySQL</h3>
            <p className="text-sm text-slate-600 mt-2">
              7 entitas terelasi (Users, Shift, Kategori, Supplier, Barang, Transaksi, Detail Transaksi) dengan integritas referensial dan snapshot modal.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center text-xs text-purple-700 font-semibold gap-1">
              Status: Validated <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* Action Guide */}
        <div className="mt-10 p-5 bg-emerald-50/60 border border-emerald-200 rounded-xl text-left max-w-2xl w-full text-sm text-slate-700">
          <p className="font-semibold text-emerald-900 mb-2">Langkah Selanjutnya untuk Memulai:</p>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-600 text-xs sm:text-sm">
            <li>Pastikan MySQL di XAMPP / Laragon menyala dan buat basis data <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono text-emerald-800">pos_ziamart</code>.</li>
            <li>Jalankan migrasi database: <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono text-emerald-800">npx prisma migrate dev --name init</code></li>
            <li>Jalankan seeding data dummy: <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono text-emerald-800">npm run db:seed</code></li>
            <li>Mulai server pengembangan: <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono text-emerald-800">npm run dev</code></li>
          </ol>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        PoS Zia Mart © 2026 • D4 Teknologi Rekayasa Perangkat Lunak, Politeknik Negeri Padang
      </footer>
    </div>
  );
}

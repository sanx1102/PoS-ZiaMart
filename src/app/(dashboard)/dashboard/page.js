import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Store, Tags, Truck, Users } from "lucide-react";
import prisma from "@/lib/prisma";
import { formatRupiah } from "@/lib/utils";
import Badge from "@/components/ui/Badge";

export const metadata = {
  title: "Dashboard Overview | PoS Zia Mart",
};

async function OwnerSummaryContent() {
  await connection();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    kasirAktif,
    totalKasir,
    shiftBerjalan,
    totalBarang,
    totalKategori,
    totalSupplier,
    transaksiHariIniAgg,
    daftarPetugas,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "KASIR", is_active: true } }),
    prisma.user.count({ where: { role: "KASIR" } }),
    prisma.shift.count({ where: { status: "AKTIF" } }),
    prisma.barang.count({ where: { is_active: true } }),
    prisma.kategori.count(),
    prisma.supplier.count(),
    prisma.transaksi.aggregate({
      where: { tanggal_transaksi: { gte: startOfToday } },
      _count: { _all: true },
      _sum: { total_harga: true },
    }),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { created_at: "desc" }],
      take: 6,
      select: {
        id_user: true,
        nama_lengkap: true,
        username: true,
        role: true,
        is_active: true,
        shifts: {
          where: { status: "AKTIF" },
          select: { id_shift: true },
        },
      },
    }),
  ]);

  const omzetHariIni = Number(transaksiHariIniAgg._sum.total_harga ?? 0);
  const jumlahTransaksiHariIni = transaksiHariIniAgg._count._all;

  return (
    <div className="w-full space-y-6">
      {/* 4 Kartu Ringkasan Operasional (Data Real DB) */}
      <section
        aria-label="Ringkasan Operasional Toko Hari Ini"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
      >
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Penjualan Hari Ini</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums truncate">
              {formatRupiah(omzetHariIni)}
            </p>
            <p className="text-[11px] font-semibold text-[#166534] mt-2 tabular-nums">
              {jumlahTransaksiHariIni} transaksi hari ini
            </p>
          </div>
          <Badge tone="green" className="px-2.5 py-1 text-[11px] font-bold">
            IDR
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Kasir Aktif</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums">
              {kasirAktif}
            </p>
            <p className="text-[11px] font-semibold text-[#4353C9] mt-2 tabular-nums">
              {totalKasir} akun kasir terdaftar
            </p>
          </div>
          <Badge tone="indigo" className="px-2.5 py-1 text-[11px] font-bold">
            KSR
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Shift Berjalan</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums">
              {shiftBerjalan}
            </p>
            <p className="text-[11px] font-semibold text-[#9A4205] mt-2">
              {shiftBerjalan > 0 ? "Meja kasir sedang bertugas" : "Belum ada shift terbuka"}
            </p>
          </div>
          <Badge tone="amber" className="px-2.5 py-1 text-[11px] font-bold">
            SHIFT
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Total Produk</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums">
              {totalBarang}
            </p>
            <p className="text-[11px] font-semibold text-[#5F637A] mt-2 tabular-nums">
              {totalKategori} kategori &bull; {totalSupplier} supplier
            </p>
          </div>
          <Badge tone="neutral" className="px-2.5 py-1 text-[11px] font-bold">
            SKU
          </Badge>
        </div>
      </section>

      {/* Grid Operasional: Daftar Petugas & Pintasan Toko */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-bold text-[#131523]">
              Daftar Petugas Kedai Zia Mart
            </h2>
            <Link
              href="/dashboard/kasir"
              className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
            >
              <span>Kelola Semua Akun</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {daftarPetugas.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#131523]">
                Belum ada akun petugas terdaftar.
              </p>
              <Link
                href="/dashboard/kasir"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-[#4353C9] text-white text-sm font-semibold hover:bg-[#3745B3]"
              >
                Tambah Akun Kasir
              </Link>
            </div>
          ) : (
            <>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEEEEE] bg-[#FAFAFD] text-xs font-bold text-[#5F637A]">
                      <th className="py-3 px-5">Nama Petugas</th>
                      <th className="py-3 px-5">Username</th>
                      <th className="py-3 px-5">Peran</th>
                      <th className="py-3 px-5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F8] text-sm">
                    {daftarPetugas.map((akun) => {
                      const sedangShift = akun.shifts.length > 0;
                      return (
                        <tr key={akun.id_user} className="hover:bg-[#FAFAFD]">
                          <td className="py-3.5 px-5 font-semibold text-[#131523]">
                            {akun.nama_lengkap}
                          </td>
                          <td className="py-3.5 px-5 font-mono text-xs text-[#4353C9] font-semibold">
                            @{akun.username}
                          </td>
                          <td className="py-3.5 px-5">
                            <Badge tone={akun.role === "OWNER" ? "amber" : "indigo"}>
                              {akun.role}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-5">
                            {!akun.is_active ? (
                              <Badge pill tone="red">Nonaktif</Badge>
                            ) : sedangShift ? (
                              <Badge pill tone="green">Aktif Bertugas</Badge>
                            ) : (
                              <Badge pill tone="green">Aktif</Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="sm:hidden divide-y divide-[#F3F4F8]">
                {daftarPetugas.map((akun) => {
                  const sedangShift = akun.shifts.length > 0;
                  return (
                    <li
                      key={akun.id_user}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#131523] truncate">
                          {akun.nama_lengkap}
                        </p>
                        <p className="font-mono text-xs text-[#4353C9] font-semibold truncate">
                          @{akun.username}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge tone={akun.role === "OWNER" ? "amber" : "indigo"}>
                          {akun.role}
                        </Badge>
                        {!akun.is_active ? (
                          <Badge pill tone="red">Nonaktif</Badge>
                        ) : sedangShift ? (
                          <Badge pill tone="green">Bertugas</Badge>
                        ) : (
                          <Badge pill tone="green">Aktif</Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        <aside
          aria-label="Akses Cepat Operasional Toko"
          className="xl:col-span-4 bg-white rounded-xl border border-[#E5E7EB] p-5 flex flex-col justify-between gap-5"
        >
          <div className="space-y-2">
            <h2 className="text-[15px] font-bold text-[#131523]">
              Akses Cepat Operasional
            </h2>
            <p className="text-sm text-[#5F637A] leading-relaxed">
              Kelola akun kasir toko, perbarui password petugas, atau buka layar meja kasir untuk
              keperluan operasional Kedai Zia Mart.
            </p>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/dashboard/kategori"
              className="flex items-center justify-between gap-3 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#4353C9] text-white text-sm font-semibold hover:bg-[#3745B3] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Tags className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kategori Barang</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/dashboard/supplier"
              className="flex items-center justify-between gap-3 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-sm font-semibold hover:bg-[#E0E7FF] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kelola Supplier</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/dashboard/kasir"
              className="flex items-center justify-between gap-3 min-h-[44px] px-4 py-2.5 rounded-lg bg-white text-[#131523] border border-[#E5E7EB] text-sm font-semibold hover:bg-[#F5F6FA] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4 shrink-0 text-[#5F637A]" aria-hidden="true" />
                <span>Kelola Akun Kasir</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 text-[#5F637A]" aria-hidden="true" />
            </Link>

            <Link
              href="/pos"
              className="flex items-center justify-between gap-3 min-h-[44px] px-4 py-2.5 rounded-lg bg-white text-[#131523] border border-[#E5E7EB] text-sm font-semibold hover:bg-[#F5F6FA] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Store className="w-4 h-4 shrink-0 text-[#5F637A]" aria-hidden="true" />
                <span>Buka Meja Kasir</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0 text-[#5F637A]" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-[#5F637A]">Memuat ringkasan dashboard toko...</div>
      }
    >
      <OwnerSummaryContent />
    </Suspense>
  );
}

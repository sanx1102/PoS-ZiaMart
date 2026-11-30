import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ShieldCheck, Users } from "lucide-react";
import prisma from "@/lib/prisma";
import Badge from "@/components/ui/Badge";

export const metadata = {
  title: "Dashboard Owner | PoS Zia Mart",
};

async function OwnerSummaryContent() {
  await connection();
  const [kasirAktif, totalAkun, shiftBerjalan] = await Promise.all([
    prisma.user.count({ where: { role: "KASIR", is_active: true } }),
    prisma.user.count(),
    prisma.shift.count({ where: { status: "AKTIF" } }),
  ]);

  return (
    <div className="space-y-6 max-w-[1160px]">
      <section className="bg-white rounded-xl border border-[#E5E7EB] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge tone="indigo">Fase 1 Aktif</Badge>
            <span className="text-xs font-medium text-[#5F637A]">
              Autentikasi, RBAC &amp; Manajemen Akun
            </span>
          </div>
          <h2 className="text-lg font-bold text-[#131523]">
            Panel Administrator Kedai Zia Mart
          </h2>
          <p className="text-sm text-[#5F637A]">
            Gunakan menu Akun Kasir untuk mendaftarkan petugas kasir, mengatur kata sandi, dan
            mengelola status aktif akun.
          </p>
        </div>

        <Link
          href="/dashboard/kasir"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#4353C9] text-white text-sm font-semibold hover:bg-[#3745B3] shrink-0"
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Kelola Akun Kasir</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </section>

      <section aria-label="Status Data Pengguna Saat Ini" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-semibold text-[#5F637A]">Kasir Aktif</p>
          <p className="text-2xl font-extrabold text-[#131523] mt-1 tabular-nums">
            {kasirAktif} Kasir
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-semibold text-[#5F637A]">Total Akun Terdaftar</p>
          <p className="text-2xl font-extrabold text-[#131523] mt-1 tabular-nums">
            {totalAkun} Akun
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-semibold text-[#5F637A]">Shift Berjalan</p>
          <p className="text-2xl font-extrabold text-[#131523] mt-1 tabular-nums">
            {shiftBerjalan} Shift
          </p>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#4353C9] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-[#374151] space-y-1">
          <p className="font-semibold text-[#131523]">Modul Fase Berikutnya</p>
          <p className="text-xs text-[#5F637A]">
            Ringkasan omzet, estimasi laba kotor, alert stok menipis, dan grafik penjualan 7 hari
            terakhir akan diaktifkan bertahap pada Fase 2 hingga Fase 7 sesuai rencana implementasi.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-[#5F637A]">Memuat ringkasan panel Owner...</div>
      }
    >
      <OwnerSummaryContent />
    </Suspense>
  );
}

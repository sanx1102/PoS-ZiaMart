import { Suspense } from "react";
import Link from "next/link";
import { LayoutDashboard, Store } from "lucide-react";
import { requirePageAuth } from "@/lib/auth";
import Badge from "@/components/ui/Badge";
import LogoutButton from "@/components/layout/LogoutButton";

export const metadata = {
  title: "Meja Kasir PoS | PoS Zia Mart",
};

async function PosContent() {
  const user = await requirePageAuth(["KASIR", "OWNER"]);

  return (
    <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
      <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg bg-[#4353C9] text-white font-extrabold text-base flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            Z
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#131523] truncate">Zia Mart POS</h1>
            <p className="text-xs text-[#5F637A] truncate">
              {user.nama_lengkap} (@{user.username})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {user.role === "OWNER" ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF]"
            >
              <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Dashboard</span>
            </Link>
          ) : null}
          <LogoutButton label="Logout" />
        </div>
      </header>

      <main id="main-content" className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone={user.role === "OWNER" ? "amber" : "indigo"}>{user.role}</Badge>
            <Badge tone="green">Sesi Terautentikasi</Badge>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F0F4FF] text-[#4353C9] flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#131523]">
                Selamat bertugas, {user.nama_lengkap}
              </h2>
              <p className="text-sm text-[#5F637A]">
                Autentikasi dan pembatasan hak akses (RBAC) sudah aktif. Antarmuka transaksi kasir
                dan pengelolaan shift akan diimplementasikan pada Fase 4 dan Fase 5.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center text-sm text-[#5F637A]">
          Memverifikasi sesi kasir...
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}

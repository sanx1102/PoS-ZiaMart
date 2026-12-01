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
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
        <header className="h-[68px] bg-white border-b border-[#EAEAEA] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-[38px] h-[38px] rounded-lg bg-[#4353C9] text-white font-bold text-[17px] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              Z
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold text-[#131523] truncate">Zia Mart POS</h1>
              <p className="text-[11px] text-[#5F637A] truncate">
                Terminal Kasir &bull; Kedai Zia Mart
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user.role === "OWNER" ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>Kembali ke Dashboard</span>
              </Link>
            ) : null}
            <LogoutButton label="Logout" variant="light" />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 flex items-center justify-center p-4 sm:p-6"
        >
          <section className="w-full max-w-xl bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={user.role === "OWNER" ? "amber" : "indigo"}>
                {user.role === "OWNER" ? "Owner" : "Kasir"}
              </Badge>
              <Badge pill tone="green">
                Petugas Aktif
              </Badge>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#F0F4FF] text-[#4353C9] flex items-center justify-center shrink-0">
                <Store className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-lg font-bold text-[#131523]">
                  Selamat bertugas, {user.nama_lengkap}
                </h2>
                <p className="text-xs font-mono font-semibold text-[#4353C9]">
                  @{user.username}
                </p>
                <p className="text-sm text-[#5F637A] leading-relaxed pt-1">
                  Meja kasir Kedai Zia Mart aktif untuk operasional terminal petugas. Hubungi Owner
                  toko apabila diperlukan pembaruan akun atau penyesuaian akses kasir.
                </p>
              </div>
            </div>

            {user.role === "OWNER" ? (
              <div className="pt-4 border-t border-[#EAEAEA] flex justify-end">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#4353C9] text-white text-sm font-semibold hover:bg-[#3745B3] transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                  <span>Buka Dashboard Owner</span>
                </Link>
              </div>
            ) : null}
          </section>
        </main>
      </div>
    </>
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center text-sm text-[#5F637A]">
          Memuat halaman meja kasir...
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}

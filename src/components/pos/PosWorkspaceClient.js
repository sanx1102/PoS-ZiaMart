"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Store,
  Wallet,
} from "lucide-react";
import LogoutButton from "@/components/layout/LogoutButton";
import BukaShiftModal from "@/components/shift/BukaShiftModal";
import TutupShiftModal from "@/components/shift/TutupShiftModal";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import FeedbackBanner from "@/components/ui/FeedbackBanner";
import { formatDate, formatRupiah } from "@/lib/utils";

function getInitials(nama) {
  const parts = String(nama || "KS")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "KS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatJamWib(dateValue) {
  if (!dateValue) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateValue)) + " WIB"
  );
}

export default function PosWorkspaceClient({ user, initialShiftData }) {
  const [shiftData, setShiftData] = useState(initialShiftData);
  const [bukaModalOpen, setBukaModalOpen] = useState(!initialShiftData?.shift);
  const [tutupModalOpen, setTutupModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [refreshError, setRefreshError] = useState("");

  const activeShift = shiftData?.shift || null;
  const ringkasan = shiftData?.ringkasan || null;
  const initials = getInitials(user?.nama_lengkap);

  const refreshActiveShift = useCallback(async () => {
    setRefreshing(true);
    setRefreshError("");
    try {
      const res = await fetch("/api/shift/aktif", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal memuat status shift kasir.");
      }
      setShiftData(data?.shift ? data : null);
      if (!data?.shift) {
        setBukaModalOpen(true);
      }
    } catch (err) {
      setRefreshError(err?.message || "Gagal memuat status shift kasir.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  function handleBukaSuccess(createdShift) {
    setBukaModalOpen(false);
    setFeedback("Shift kasir berhasil dibuka. Meja kasir siap digunakan.");
    setShiftData({
      shift: createdShift,
      ringkasan: {
        id_shift: createdShift.id_shift,
        waktu_buka: createdShift.waktu_buka,
        saldo_awal: createdShift.saldo_awal,
        total_penjualan_tunai: 0,
        total_qris: 0,
        total_transfer: 0,
        total_non_tunai: 0,
        total_penjualan: 0,
        jumlah_transaksi: 0,
        jumlah_transaksi_tunai: 0,
        jumlah_transaksi_non_tunai: 0,
        ekspektasi_kas: createdShift.saldo_awal,
        catatan: createdShift.catatan,
      },
    });
  }

  function handleShiftClosed() {
    setTutupModalOpen(false);
    setShiftData(null);
    setFeedback("Shift kasir telah ditutup dan direkap.");
    setBukaModalOpen(true);
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen bg-[#F5F6FA] flex flex-col print:hidden">
        <header className="h-[68px] bg-white border-b border-[#EAEAEA] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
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
            {activeShift ? (
              <Badge pill tone="green" className="hidden sm:inline-flex">
                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" aria-hidden="true" />
                <span>Shift Aktif &bull; {formatJamWib(activeShift.waktu_buka)}</span>
              </Badge>
            ) : (
              <Badge pill tone="amber" className="hidden sm:inline-flex">
                <span>Belum Buka Shift</span>
              </Badge>
            )}

            {user?.role === "OWNER" ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            ) : null}

            {!activeShift ? <LogoutButton label="Logout" variant="light" /> : null}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 flex flex-col p-4 sm:p-6 gap-4"
        >
          <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />

          {refreshError ? (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm font-medium"
            >
              {refreshError}
            </div>
          ) : null}

          {!activeShift ? (
            <div className="flex-1 flex items-center justify-center">
              <section className="w-full max-w-md bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 space-y-5 text-center">
                <div className="w-12 h-12 rounded-xl bg-[#F0F4FF] text-[#4353C9] mx-auto flex items-center justify-center">
                  <Lock className="w-6 h-6" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-[#131523]">
                    Shift Kasir Belum Dibuka
                  </h2>
                  <p className="text-sm text-[#5F637A] leading-relaxed">
                    Masukkan modal awal laci kasir terlebih dahulu untuk membuka terminal
                    operasional Kedai Zia Mart.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                  <Button
                    variant="primary"
                    onClick={() => setBukaModalOpen(true)}
                    className="flex-1"
                  >
                    <Store className="w-4 h-4" aria-hidden="true" />
                    <span>Buka Kasir</span>
                  </Button>
                  {user?.role === "OWNER" ? (
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-white text-[#374151] border border-[#D1D5DB] text-sm font-semibold hover:bg-[#F5F6FA] transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Kembali</span>
                    </Link>
                  ) : null}
                </div>
              </section>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-5 max-w-6xl w-full mx-auto">
              <section
                aria-label="Ringkasan Shift Aktif"
                className="space-y-5"
              >
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#F0F4FF] text-[#4353C9] flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-[#131523]">
                          Shift Kasir Sedang Berjalan
                        </h2>
                        <Badge pill tone="green">
                          Aktif
                        </Badge>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5F637A] flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Dibuka {formatDate(activeShift.waktu_buka)}</span>
                        </span>
                        {activeShift.catatan ? (
                          <span className="truncate">
                            &bull; Catatan: {activeShift.catatan}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                      variant="secondary"
                      onClick={refreshActiveShift}
                      disabled={refreshing}
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{refreshing ? "Memuat..." : "Muat Ulang"}</span>
                    </Button>
                    <Button
                      variant="dangerOutline"
                      onClick={() => setTutupModalOpen(true)}
                    >
                      <span>Tutup Kasir</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                  <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-5">
                    <p className="text-xs font-medium text-[#5F637A]">Modal Awal Laci</p>
                    <p className="text-xl font-bold text-[#131523] mt-1.5">
                      {formatRupiah(ringkasan?.saldo_awal ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#5F637A] mt-1.5">
                      Uang kembalian awal shift
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-5">
                    <p className="text-xs font-medium text-[#5F637A]">Penjualan Tunai</p>
                    <p className="text-xl font-bold text-[#166534] mt-1.5">
                      {formatRupiah(ringkasan?.total_penjualan_tunai ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#5F637A] mt-1.5">
                      {ringkasan?.jumlah_transaksi_tunai ?? 0} transaksi tunai
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-5">
                    <p className="text-xs font-medium text-[#5F637A]">
                      Non-Tunai (QRIS &amp; Transfer)
                    </p>
                    <p className="text-xl font-bold text-[#131523] mt-1.5">
                      {formatRupiah(ringkasan?.total_non_tunai ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#5F637A] mt-1.5">
                      {ringkasan?.jumlah_transaksi_non_tunai ?? 0} transaksi non-tunai
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] p-4 sm:p-5">
                    <p className="text-xs font-medium text-[#4353C9]">
                      Kas Seharusnya di Laci
                    </p>
                    <p className="text-xl font-bold text-[#4353C9] mt-1.5">
                      {formatRupiah(ringkasan?.ekspektasi_kas ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#5F637A] mt-1.5">
                      Total {ringkasan?.jumlah_transaksi ?? 0} transaksi tercatat
                    </p>
                  </div>
                </div>
              </section>

              {/* Bottom Bar sesuai CashierFooterBar pada 5. Kasir POS */}
              <footer className="bg-white rounded-xl border border-[#EAEAEA] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg bg-[#4353C9] text-white font-bold text-xs flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#131523] truncate">
                      {user?.nama_lengkap}
                    </p>
                    <p className="text-xs text-[#5F637A] truncate tabular-nums">
                      @{user?.username} &bull; Mulai {formatJamWib(activeShift.waktu_buka)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Badge pill tone="green">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" aria-hidden="true" />
                    <span>Kasir Aktif</span>
                  </Badge>

                  <Button
                    variant="dangerOutline"
                    onClick={() => setTutupModalOpen(true)}
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Tutup Kasir</span>
                  </Button>
                </div>
              </footer>
            </div>
          )}
        </main>
      </div>

      <BukaShiftModal
        isOpen={bukaModalOpen && !activeShift}
        onClose={() => setBukaModalOpen(false)}
        user={user}
        onSuccess={handleBukaSuccess}
        cancelLabel={user?.role === "OWNER" ? "Kembali" : "Batal"}
      />

      <TutupShiftModal
        isOpen={tutupModalOpen && Boolean(activeShift)}
        onClose={() => setTutupModalOpen(false)}
        user={user}
        initialRingkasan={ringkasan}
        onShiftClosed={handleShiftClosed}
      />
    </>
  );
}

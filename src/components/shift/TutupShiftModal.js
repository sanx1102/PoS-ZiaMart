"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  LogOut,
  Printer,
  RefreshCw,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import {
  formatDate,
  formatRupiah,
  handleIntegerKeyDown,
  sanitizeIntegerInput,
} from "@/lib/utils";

const LABEL_CLASS = "block text-xs font-medium text-gray-700 mb-1.5";
const INPUT_BASE_CLASS =
  "w-full h-10 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 font-normal placeholder:text-gray-400 focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

function formatJamWib(dateValue) {
  if (!dateValue) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateValue)) + " WIB"
  );
}

function getSelisihStatus(selisih) {
  if (selisih === 0) {
    return {
      tone: "green",
      label: "Saldo Klop",
      detail: "Saldo klop • Tidak ada selisih (Rp 0)",
      boxClass: "bg-[#E8F5E9] border-[#BBF7D0] text-[#166534]",
      Icon: CheckCircle2,
    };
  }
  if (selisih < 0) {
    return {
      tone: "red",
      label: "Selisih Kurang",
      detail: `Selisih kurang • ${formatRupiah(Math.abs(selisih))}`,
      boxClass: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
      Icon: AlertTriangle,
    };
  }
  return {
    tone: "amber",
    label: "Selisih Lebih",
    detail: `Selisih lebih • +${formatRupiah(selisih)}`,
    boxClass: "bg-[#FFF7EB] border-[#FCD9A8] text-[#9A4205]",
    Icon: Info,
  };
}

function TutupShiftModalBody({
  user,
  initialRingkasan,
  closedResult,
  submitting,
  loggingOut,
  onSubmittingChange,
  onClosed,
  onReadyChange,
}) {
  const [ringkasan, setRingkasan] = useState(initialRingkasan);
  const [loadingRingkasan, setLoadingRingkasan] = useState(!initialRingkasan);
  const [loadError, setLoadError] = useState("");
  const [saldoFisik, setSaldoFisik] = useState(
    initialRingkasan ? String(initialRingkasan.ekspektasi_kas ?? 0) : ""
  );
  const [catatan, setCatatan] = useState("");
  const [submitError, setSubmitError] = useState("");

  const applyRingkasanResponse = useCallback(
    (data) => {
      const nextRingkasan = data?.ringkasan || null;
      setRingkasan(nextRingkasan);
      setSaldoFisik((prev) =>
        prev === "" && nextRingkasan ? String(nextRingkasan.ekspektasi_kas ?? 0) : prev
      );
      setLoadError("");
      setLoadingRingkasan(false);
      onReadyChange?.(Boolean(nextRingkasan));
    },
    [onReadyChange]
  );

  useEffect(() => {
    if (closedResult) return undefined;
    const controller = new AbortController();

    fetch("/api/shift/aktif", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat ringkasan shift aktif.");
        }
        applyRingkasanResponse(data);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setLoadError(err?.message || "Gagal memuat ringkasan shift aktif.");
        setLoadingRingkasan(false);
      });

    return () => controller.abort();
  }, [closedResult, applyRingkasanResponse]);

  async function handleReloadRingkasan() {
    setLoadingRingkasan(true);
    setLoadError("");
    try {
      const res = await fetch("/api/shift/aktif", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal memuat ringkasan shift aktif.");
      }
      applyRingkasanResponse(data);
    } catch (err) {
      setLoadError(err?.message || "Gagal memuat ringkasan shift aktif.");
      setLoadingRingkasan(false);
    }
  }

  const parsedSaldoFisik = /^\d+$/.test(saldoFisik.trim())
    ? Number.parseInt(saldoFisik.trim(), 10)
    : null;

  const ekspektasiKas = ringkasan ? Number(ringkasan.ekspektasi_kas ?? 0) : 0;
  const selisihRealtime =
    parsedSaldoFisik !== null ? parsedSaldoFisik - ekspektasiKas : null;
  const selisihInfo =
    selisihRealtime !== null ? getSelisihStatus(selisihRealtime) : null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || loggingOut || !ringkasan) return;
    setSubmitError("");

    const trimmed = saldoFisik.trim();
    if (!/^\d+$/.test(trimmed)) {
      setSubmitError("Uang tunai di laci wajib diisi dengan nominal angka minimal Rp 0.");
      return;
    }

    const nominal = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(nominal) || nominal < 0) {
      setSubmitError("Nominal uang tunai di laci tidak valid.");
      return;
    }

    onSubmittingChange(true);
    try {
      const response = await fetch("/api/shift/tutup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_shift: ringkasan.id_shift,
          saldo_fisik: nominal,
          catatan: catatan.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSubmitError(data?.message || "Gagal menutup shift kasir.");
        onSubmittingChange(false);
        return;
      }

      onSubmittingChange(false);
      onClosed(data.ringkasan);
    } catch {
      setSubmitError("Terjadi kesalahan jaringan saat menutup shift.");
      onSubmittingChange(false);
    }
  }

  if (closedResult) {
    const closedSelisihInfo = getSelisihStatus(Number(closedResult.selisih ?? 0));

    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#E8F5E9] border border-[#BBF7D0] text-[#166534] text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Shift kasir berhasil ditutup dan direkap.</span>
        </div>

        <div className="bg-[#F8F9FC] border border-gray-200 rounded-xl p-4 space-y-2.5 text-sm tabular-nums">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-200">
            <div>
              <p className="font-bold text-[#131523]">{closedResult.nama_kasir}</p>
              <p className="text-xs text-[#5F637A]">
                {formatJamWib(closedResult.waktu_buka)} -{" "}
                {formatJamWib(closedResult.waktu_tutup)}
              </p>
            </div>
            <Badge tone={closedSelisihInfo.tone}>{closedSelisihInfo.label}</Badge>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[#5F637A]">Modal awal laci</span>
            <span className="font-medium text-[#131523]">
              {formatRupiah(closedResult.saldo_awal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#5F637A]">
              Penjualan tunai ({closedResult.jumlah_transaksi_tunai} transaksi)
            </span>
            <span className="font-semibold text-[#166534]">
              + {formatRupiah(closedResult.total_penjualan_tunai)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#5F637A]">
              Non-tunai (QRIS {formatRupiah(closedResult.total_qris)} &bull; Transfer{" "}
              {formatRupiah(closedResult.total_transfer)})
            </span>
            <span className="font-medium text-[#5F637A]">
              {formatRupiah(closedResult.total_non_tunai)}
            </span>
          </div>

          <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-3">
            <span className="font-medium text-[#374151]">Kas seharusnya di laci</span>
            <span className="font-semibold text-[#131523]">
              {formatRupiah(closedResult.ekspektasi_kas)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-[#374151]">Uang fisik di laci</span>
            <span className="font-bold text-[#131523]">
              {formatRupiah(closedResult.saldo_fisik)}
            </span>
          </div>
          <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-3">
            <span className="font-bold text-[#131523]">Selisih kas</span>
            <span className="font-bold text-[#4353C9]">
              {closedResult.selisih > 0
                ? `+${formatRupiah(closedResult.selisih)}`
                : closedResult.selisih < 0
                  ? `-${formatRupiah(Math.abs(closedResult.selisih))}`
                  : "Rp 0"}
            </span>
          </div>

          {closedResult.catatan ? (
            <div className="pt-2 border-t border-gray-200 text-xs text-[#5F637A]">
              <span className="font-semibold text-[#374151]">Catatan: </span>
              {closedResult.catatan}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form id="tutup-shift-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F637A]">
        <span className="font-semibold text-[#131523]">
          {user?.nama_lengkap || "Petugas Kasir"}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mulai {ringkasan ? formatJamWib(ringkasan.waktu_buka) : "-"}</span>
        </span>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <span className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </span>
          <button
            type="button"
            onClick={handleReloadRingkasan}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-[#FECACA] text-[#B91C1C] font-semibold shrink-0 hover:bg-[#FEE2E2]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loadingRingkasan && !ringkasan ? (
        <div className="p-6 rounded-xl bg-[#F8F9FC] border border-gray-200 text-center text-xs text-[#5F637A]">
          Menghitung ringkasan transaksi shift...
        </div>
      ) : ringkasan ? (
        <>
          <div className="bg-[#F8F9FC] border border-gray-200 rounded-xl p-3.5 space-y-2 text-sm tabular-nums">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5F637A]">Modal awal laci</span>
              <span className="font-semibold text-[#131523]">
                {formatRupiah(ringkasan.saldo_awal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5F637A]">
                Penjualan tunai ({ringkasan.jumlah_transaksi_tunai} transaksi)
              </span>
              <span className="font-semibold text-[#166534]">
                + {formatRupiah(ringkasan.total_penjualan_tunai)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-[#5F637A]">
                Non-tunai (QRIS {formatRupiah(ringkasan.total_qris)} &bull; Transfer{" "}
                {formatRupiah(ringkasan.total_transfer)})
              </span>
              <span className="font-medium text-[#5F637A]">
                {formatRupiah(ringkasan.total_non_tunai)}
              </span>
            </div>
            <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-3">
              <span className="font-bold text-[#131523]">Total kas seharusnya di laci</span>
              <span className="font-bold text-[#4353C9] text-base">
                {formatRupiah(ringkasan.ekspektasi_kas)}
              </span>
            </div>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          ) : null}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="tutup-shift-saldo-fisik"
                className="text-xs font-medium text-gray-700"
              >
                Uang Tunai di Laci *
              </label>
              <span className="text-xs font-semibold text-[#4353C9] tabular-nums">
                {parsedSaldoFisik !== null ? formatRupiah(parsedSaldoFisik) : "Rp 0"}
              </span>
            </div>
            <div className="relative">
              <span
                className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5F637A] pointer-events-none select-none"
                aria-hidden="true"
              >
                Rp
              </span>
              <input
                id="tutup-shift-saldo-fisik"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                autoComplete="off"
                value={saldoFisik}
                onKeyDown={handleIntegerKeyDown}
                onChange={(e) => {
                  if (submitError) setSubmitError("");
                  setSaldoFisik(sanitizeIntegerInput(e.target.value));
                }}
                placeholder="0"
                className={`${INPUT_BASE_CLASS} pl-9 font-semibold tabular-nums`}
              />
            </div>

            {selisihInfo ? (
              <div
                role="status"
                aria-live="polite"
                className={`mt-2 flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold tabular-nums ${selisihInfo.boxClass}`}
              >
                <selisihInfo.Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{selisihInfo.detail}</span>
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="tutup-shift-catatan" className={LABEL_CLASS}>
              Catatan (Opsional)
            </label>
            <input
              id="tutup-shift-catatan"
              type="text"
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan selisih kas atau serah terima"
              className={INPUT_BASE_CLASS}
            />
          </div>
        </>
      ) : (
        <div className="p-5 rounded-xl bg-[#F8F9FC] border border-gray-200 text-center space-y-2">
          <p className="text-sm font-semibold text-[#131523]">
            Tidak ada shift aktif untuk ditutup.
          </p>
          <p className="text-xs text-[#5F637A]">
            Silakan buka shift baru terlebih dahulu sebelum melakukan rekonsiliasi.
          </p>
        </div>
      )}
    </form>
  );
}

export default function TutupShiftModal({
  isOpen,
  onClose,
  user,
  initialRingkasan = null,
  onShiftClosed,
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [ready, setReady] = useState(Boolean(initialRingkasan));
  const [closedResult, setClosedResult] = useState(null);

  function handleDismiss() {
    if (submitting || loggingOut) return;
    if (closedResult) {
      const result = closedResult;
      setClosedResult(null);
      onShiftClosed?.(result);
    } else {
      onClose?.();
    }
  }

  async function handleLogoutAfterClose() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  const closedSelisihInfo = closedResult
    ? getSelisihStatus(Number(closedResult.selisih ?? 0))
    : null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleDismiss}
        title={closedResult ? "Ringkasan Penutupan Shift" : "Tutup Kasir"}
        maxWidth="max-w-[480px]"
        bodyClassName="p-5 sm:p-6"
        footer={
          closedResult ? (
            <>
              <Button
                variant="secondary"
                onClick={() => window.print()}
                disabled={loggingOut}
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Cetak Rekap</span>
              </Button>
              <Button
                variant="secondary"
                onClick={handleDismiss}
                disabled={loggingOut}
              >
                Selesai
              </Button>
              <Button
                variant="primary"
                onClick={handleLogoutAfterClose}
                disabled={loggingOut}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{loggingOut ? "Keluar..." : "Logout"}</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={handleDismiss}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="tutup-shift-form"
                variant="primary"
                disabled={submitting || !ready}
              >
                {submitting ? "Menyimpan..." : "Tutup Shift"}
              </Button>
            </>
          )
        }
      >
        {isOpen ? (
          <TutupShiftModalBody
            user={user}
            initialRingkasan={initialRingkasan}
            closedResult={closedResult}
            submitting={submitting}
            loggingOut={loggingOut}
            onSubmittingChange={setSubmitting}
            onClosed={setClosedResult}
            onReadyChange={setReady}
          />
        ) : null}
      </Modal>

      {closedResult ? (
        <div className="print-only-rekap hidden print:block p-4 text-xs text-black font-mono">
          <div className="text-center border-b border-dashed border-black pb-2 mb-3">
            <p className="font-bold text-sm">KEDAI ZIA MART</p>
            <p>REKAP PENUTUPAN SHIFT KASIR</p>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Kasir</span>
              <span>{closedResult.nama_kasir}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu Buka</span>
              <span>{formatDate(closedResult.waktu_buka)}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu Tutup</span>
              <span>{formatDate(closedResult.waktu_tutup)}</span>
            </div>
            <div className="flex justify-between">
              <span>Transaksi</span>
              <span>{closedResult.jumlah_transaksi}</span>
            </div>
            <div className="border-t border-dashed border-black my-2" />
            <div className="flex justify-between">
              <span>Modal Awal</span>
              <span>{formatRupiah(closedResult.saldo_awal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Penjualan Tunai</span>
              <span>{formatRupiah(closedResult.total_penjualan_tunai)}</span>
            </div>
            <div className="flex justify-between">
              <span>Non-Tunai (QRIS/TF)</span>
              <span>{formatRupiah(closedResult.total_non_tunai)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Kas Seharusnya</span>
              <span>{formatRupiah(closedResult.ekspektasi_kas)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Uang Fisik Laci</span>
              <span>{formatRupiah(closedResult.saldo_fisik)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Selisih ({closedSelisihInfo?.label})</span>
              <span>
                {closedResult.selisih > 0
                  ? `+${formatRupiah(closedResult.selisih)}`
                  : closedResult.selisih < 0
                    ? `-${formatRupiah(Math.abs(closedResult.selisih))}`
                    : "Rp 0"}
              </span>
            </div>
            {closedResult.catatan ? (
              <p className="pt-2 border-t border-dashed border-black">
                Catatan: {closedResult.catatan}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

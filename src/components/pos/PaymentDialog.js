"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Landmark,
  Plus,
  QrCode,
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

const PAYMENT_METHODS = [
  { id: "Tunai", label: "Tunai", shortcut: "F1", badge: "CASH", Icon: Banknote },
  { id: "QRIS", label: "QRIS", shortcut: "F2", badge: "QR", Icon: QrCode },
  { id: "Transfer", label: "Transfer", shortcut: "F3", badge: "BANK", Icon: Landmark },
];

function buildQuickCashOptions(totalHarga) {
  const candidates = [totalHarga];
  if (totalHarga > 0) {
    const round10k = Math.ceil(totalHarga / 10000) * 10000;
    const round50k = Math.ceil(totalHarga / 50000) * 50000;
    candidates.push(round10k, round50k, 50000, 100000, 200000, 500000);
  } else {
    candidates.push(10000, 50000, 100000);
  }

  const unique = [];
  for (const value of candidates) {
    if (value >= totalHarga && !unique.includes(value)) {
      unique.push(value);
    }
    if (unique.length === 4) break;
  }
  return unique;
}

function PaymentDialogBody({
  items,
  totalHarga,
  totalQty,
  idShift,
  submitting,
  completedTx,
  onSubmittingChange,
  onCompleted,
  onCanSubmitChange,
}) {
  const [metode, setMetode] = useState("Tunai");
  const [uangDiterima, setUangDiterima] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const parsedUang = /^\d+$/.test(uangDiterima.trim())
    ? Number.parseInt(uangDiterima.trim(), 10)
    : null;

  const isTunaiValid = parsedUang !== null && parsedUang >= totalHarga;
  const canSubmit = !completedTx && items.length > 0 && (metode !== "Tunai" || isTunaiValid);

  useEffect(() => {
    onCanSubmitChange?.(canSubmit);
  }, [canSubmit, onCanSubmitChange]);

  useEffect(() => {
    if (completedTx) return undefined;

    function handleShortcut(event) {
      if (event.key === "F1") {
        event.preventDefault();
        setMetode("Tunai");
        setErrorMessage("");
      } else if (event.key === "F2") {
        event.preventDefault();
        setMetode("QRIS");
        setErrorMessage("");
      } else if (event.key === "F3") {
        event.preventDefault();
        setMetode("Transfer");
        setErrorMessage("");
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [completedTx]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || completedTx) return;
    setErrorMessage("");

    if (items.length === 0) {
      setErrorMessage("Keranjang belanja masih kosong.");
      return;
    }

    let totalBayarValue = totalHarga;
    if (metode === "Tunai") {
      if (parsedUang === null || parsedUang < totalHarga) {
        setErrorMessage("Nominal uang tunai belum mencukupi total tagihan.");
        return;
      }
      totalBayarValue = parsedUang;
    }

    onSubmittingChange(true);
    try {
      const response = await fetch("/api/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_shift: idShift,
          metode_pembayaran: metode,
          total_bayar: totalBayarValue,
          items: items.map((item) => ({
            id_barang: item.id_barang,
            jumlah: item.jumlah,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.message || "Gagal memproses transaksi pembayaran.");
        onSubmittingChange(false);
        return;
      }

      onSubmittingChange(false);
      onCompleted(data.transaksi);
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat menyimpan transaksi.");
      onSubmittingChange(false);
    }
  }

  if (completedTx) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#E8F5E9] border border-[#BBF7D0] text-[#166534] text-sm font-semibold"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Transaksi berhasil disimpan dan stok telah diperbarui.</span>
        </div>

        <div className="bg-[#F8F9FC] border border-gray-200 rounded-xl p-4 space-y-2.5 text-sm tabular-nums">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
            <span className="text-xs font-medium text-[#5F637A]">Nomor Faktur</span>
            <span className="font-mono font-bold text-[#4353C9]">{completedTx.no_faktur}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#5F637A]">
            <span>Waktu Transaksi</span>
            <span>{formatDate(completedTx.tanggal_transaksi)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5F637A]">Metode Bayar</span>
            <Badge tone="indigo">{completedTx.metode_pembayaran}</Badge>
          </div>
          <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-2">
            <span className="text-[#5F637A]">Total Tagihan</span>
            <span className="font-bold text-[#131523]">
              {formatRupiah(completedTx.total_harga)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5F637A]">Dibayar</span>
            <span className="font-semibold text-[#131523]">
              {formatRupiah(completedTx.total_bayar)}
            </span>
          </div>
          <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-2">
            <span className="font-bold text-[#131523]">Kembalian</span>
            <span className="text-lg font-bold text-[#166534]">
              {formatRupiah(completedTx.kembalian)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const quickOptions = buildQuickCashOptions(totalHarga);
  const kembalian = parsedUang !== null ? parsedUang - totalHarga : null;

  return (
    <form id="payment-checkout-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="bg-[#F0F4FF] border border-[#C7D2FE] rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5F637A]">Total Tagihan Belanja</p>
          <p className="text-2xl font-bold text-[#4353C9] tabular-nums mt-0.5">
            {formatRupiah(totalHarga)}
          </p>
        </div>
        <Badge tone="indigo" className="px-3 py-1.5 text-xs font-bold tabular-nums">
          {totalQty} Item
        </Badge>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-semibold text-gray-700 mb-2">Pilih Metode Pembayaran</p>
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Metode pembayaran">
          {PAYMENT_METHODS.map((item) => {
            const Icon = item.Icon;
            const active = metode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setMetode(item.id);
                  setErrorMessage("");
                }}
                className={
                  active
                    ? "min-h-[64px] px-2.5 py-2 rounded-xl bg-[#4353C9] text-white border border-[#4353C9] flex flex-col items-center justify-center gap-1 transition-colors"
                    : "min-h-[64px] px-2.5 py-2 rounded-xl bg-[#F8F9FC] text-[#374151] border border-gray-200 hover:bg-[#F0F4FF] hover:border-[#C7D2FE] flex flex-col items-center justify-center gap-1 transition-colors"
                }
              >
                <div className="flex items-center gap-1.5">
                  <Icon
                    className={`w-4 h-4 ${active ? "text-white" : "text-[#4353C9]"}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      active ? "bg-white/20 text-white" : "bg-[#E0E7FF] text-[#4353C9]"
                    }`}
                  >
                    {item.shortcut}
                  </span>
                </div>
                <span className="text-xs font-bold">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {metode === "Tunai" ? (
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="payment-uang-diterima" className="text-xs font-medium text-gray-700">
                Uang Diterima Pelanggan *
              </label>
              <span className="text-xs font-semibold text-[#4353C9] tabular-nums">
                {parsedUang !== null ? formatRupiah(parsedUang) : "Rp 0"}
              </span>
            </div>
            <div className="relative">
              <span
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5F637A] pointer-events-none select-none"
                aria-hidden="true"
              >
                Rp
              </span>
              <input
                id="payment-uang-diterima"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                autoComplete="off"
                value={uangDiterima}
                onKeyDown={handleIntegerKeyDown}
                onChange={(e) => {
                  if (errorMessage) setErrorMessage("");
                  setUangDiterima(sanitizeIntegerInput(e.target.value));
                }}
                placeholder="0"
                className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white border border-gray-200 text-base font-bold text-[#131523] tabular-nums placeholder:text-gray-400 focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15"
              />
            </div>

            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5"
              role="group"
              aria-label="Pilihan pecahan uang tunai"
            >
              {quickOptions.map((amount, index) => {
                const isSelected = parsedUang === amount;
                const label = index === 0 ? "Uang Pas" : formatRupiah(amount);
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => {
                      setErrorMessage("");
                      setUangDiterima(String(amount));
                    }}
                    aria-pressed={isSelected}
                    className={
                      isSelected
                        ? "min-h-[44px] px-2 rounded-lg bg-[#4353C9] text-white border border-[#4353C9] text-xs font-semibold tabular-nums transition-colors"
                        : "min-h-[44px] px-2 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] hover:bg-[#E0E7FF] text-xs font-semibold tabular-nums transition-colors"
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {kembalian === null ? (
            <div className="px-4 py-3 rounded-xl bg-[#F8F9FC] border border-gray-200 text-xs text-[#5F637A]">
              Masukkan nominal uang tunai yang diserahkan pelanggan atau pilih pecahan cepat.
            </div>
          ) : kembalian >= 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-3 rounded-xl bg-[#E8F5E9] border border-[#BBF7D0] flex items-center justify-between gap-3 tabular-nums"
            >
              <div>
                <p className="text-xs font-semibold text-[#166534]">Uang Kembalian</p>
                <p className="text-xl font-bold text-[#166534] mt-0.5">
                  {formatRupiah(kembalian)}
                </p>
              </div>
              <Badge tone="green">Uang Cukup</Badge>
            </div>
          ) : (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-between gap-3 tabular-nums"
            >
              <div>
                <p className="text-xs font-semibold text-[#B91C1C]">Kurang Bayar</p>
                <p className="text-xl font-bold text-[#B91C1C] mt-0.5">
                  {formatRupiah(Math.abs(kembalian))}
                </p>
              </div>
              <Badge tone="red">Uang Kurang</Badge>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#F8F9FC] border border-gray-200 rounded-xl p-4 space-y-2 text-sm">
          <p className="font-bold text-[#131523]">
            {metode === "QRIS" ? "Verifikasi Pembayaran QRIS Statis" : "Verifikasi Transfer Bank"}
          </p>
          <p className="text-xs text-[#5F637A] leading-relaxed">
            {metode === "QRIS"
              ? `Minta pelanggan memindai kode QRIS toko dengan nominal ${formatRupiah(totalHarga)}. Pastikan notifikasi atau bukti pembayaran berhasil diterima sebelum menyelesaikan transaksi.`
              : `Pastikan dana transfer sebesar ${formatRupiah(totalHarga)} telah masuk ke rekening Kedai Zia Mart sebelum menyelesaikan transaksi.`}
          </p>
        </div>
      )}
    </form>
  );
}

export default function PaymentDialog({
  isOpen,
  onClose,
  items,
  totalHarga,
  totalQty,
  idShift,
  onTransactionSuccess,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [canSubmit, setCanSubmit] = useState(false);
  const [completedTx, setCompletedTx] = useState(null);

  function handleDismiss() {
    if (submitting) return;
    if (completedTx) {
      const savedTx = completedTx;
      setCompletedTx(null);
      onTransactionSuccess?.(savedTx);
      onClose?.();
    } else {
      onClose?.();
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleDismiss}
      title={completedTx ? "Transaksi Selesai" : "Pembayaran Transaksi"}
      maxWidth="max-w-[540px]"
      bodyClassName="p-5 sm:p-6"
      footer={
        completedTx ? (
          <Button variant="primary" onClick={handleDismiss} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Transaksi Baru</span>
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleDismiss} disabled={submitting}>
              Batal
            </Button>
            <Button
              type="submit"
              form="payment-checkout-form"
              variant="primary"
              disabled={submitting || !canSubmit}
            >
              {submitting ? "Memproses..." : "Proses Transaksi"}
            </Button>
          </>
        )
      }
    >
      {isOpen ? (
        <PaymentDialogBody
          items={items}
          totalHarga={totalHarga}
          totalQty={totalQty}
          idShift={idShift}
          submitting={submitting}
          completedTx={completedTx}
          onSubmittingChange={setSubmitting}
          onCompleted={setCompletedTx}
          onCanSubmitChange={setCanSubmit}
        />
      ) : null}
    </Modal>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Landmark,
  Plus,
  Printer,
  QrCode,
} from "lucide-react";
import ReceiptPreview from "@/components/pos/ReceiptPreview";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import {
  formatRupiah,
  handleIntegerKeyDown,
  sanitizeIntegerInput,
} from "@/lib/utils";

const PAYMENT_METHODS = [
  { id: "Tunai", label: "Tunai", shortcut: "F1", Icon: Banknote },
  { id: "QRIS", label: "QRIS", shortcut: "F2", Icon: QrCode },
  { id: "Transfer", label: "Transfer", shortcut: "F3", Icon: Landmark },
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

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(12);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  }
  return `tx-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function PaymentDialogBody({
  items,
  totalHarga,
  totalQty,
  idShift,
  submitting,
  completedTx,
  printStatus,
  printError,
  onSubmittingChange,
  onCompleted,
  onCanSubmitChange,
}) {
  const [metode, setMetode] = useState("Tunai");
  const [uangDiterima, setUangDiterima] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const idempotencyKeyRef = useRef(null);

  useEffect(() => {
    idempotencyKeyRef.current = null;
  }, [items, totalHarga, idShift, metode, uangDiterima]);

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

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = createIdempotencyKey();
    }

    onSubmittingChange(true);
    try {
      const response = await fetch("/api/transaksi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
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
        idempotencyKeyRef.current = null;
        setErrorMessage(data?.message || "Gagal memproses transaksi pembayaran.");
        onSubmittingChange(false);
        return;
      }

      idempotencyKeyRef.current = null;
      onSubmittingChange(false);
      onCompleted(data.transaksi);
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat menyimpan transaksi.");
      onSubmittingChange(false);
    }
  }

  if (completedTx) {
    return (
      <div className="space-y-3.5">
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#E8F5E9] border border-[#BBF7D0] text-[#166534] text-xs font-semibold"
        >
          <span className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Transaksi berhasil disimpan dan stok telah diperbarui.</span>
          </span>
          <span className="font-mono shrink-0">{completedTx.no_faktur}</span>
        </div>

        {printStatus === "error" && printError ? (
          <div
            role="alert"
            className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{printError}</span>
          </div>
        ) : printStatus === "triggered" ? (
          <p
            role="status"
            className="px-3.5 py-2 rounded-lg bg-[#F8F9FC] border border-gray-200/80 text-[#5F637A] text-xs"
          >
            Perintah cetak struk telah dikirim. Jika printer terlepas, kertas habis, atau cetak
            dibatalkan, periksa sambungan printer lalu tekan Cetak Ulang Struk.
          </p>
        ) : null}

        <ReceiptPreview transaksi={completedTx} />
      </div>
    );
  }

  const quickOptions = buildQuickCashOptions(totalHarga);
  const kembalian = parsedUang !== null ? parsedUang - totalHarga : null;

  return (
    <form id="payment-checkout-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="bg-gray-50/70 border border-gray-200/80 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-500">Total Tagihan</p>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-0.5">
            {formatRupiah(totalHarga)}
          </p>
        </div>
        <span className="text-xs font-medium bg-white border border-gray-200 text-gray-700 px-2.5 py-1 rounded-full tabular-nums">
          {totalQty} item
        </span>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-medium text-gray-700 mb-2">Metode Pembayaran</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Metode pembayaran">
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
                    ? "h-14 px-2.5 rounded-lg bg-[#4353C9] text-white border border-[#4353C9] flex flex-col items-center justify-center gap-1 transition-colors"
                    : "h-14 px-2.5 rounded-lg bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 flex flex-col items-center justify-center gap-1 transition-colors"
                }
              >
                <div className="flex items-center gap-1.5">
                  <Icon
                    className={`w-3.5 h-3.5 ${active ? "text-white" : "text-gray-500"}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold">{item.label}</span>
                </div>
                <span
                  className={`text-[10px] font-medium ${
                    active ? "text-white/85" : "text-gray-500"
                  }`}
                >
                  {item.shortcut}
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
                Uang Diterima *
              </label>
              <span className="text-xs font-semibold text-[#4353C9] tabular-nums">
                {parsedUang !== null ? formatRupiah(parsedUang) : "Rp 0"}
              </span>
            </div>
            <div className="relative">
              <span
                className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-500 pointer-events-none select-none"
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
                className="w-full h-11 sm:h-10 pl-9 pr-3 rounded-lg bg-white border border-gray-200 text-sm font-semibold text-gray-900 tabular-nums placeholder:text-[#5F637A] focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15"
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
                        ? "min-h-[40px] px-2 rounded-lg bg-[#4353C9] text-white border border-[#4353C9] text-xs font-medium tabular-nums transition-colors"
                        : "min-h-[40px] px-2 rounded-lg bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 text-xs font-medium tabular-nums transition-colors"
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {kembalian === null ? (
            <div className="px-3.5 py-2.5 rounded-lg bg-gray-50/70 border border-gray-200/80 text-xs text-gray-500">
              Masukkan nominal uang diterima atau pilih pecahan cepat.
            </div>
          ) : kembalian >= 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="px-3.5 py-2.5 rounded-lg bg-[#E8F5E9] border border-[#BBF7D0] flex items-center justify-between gap-3 tabular-nums"
            >
              <div>
                <p className="text-xs font-medium text-[#166534]">Kembalian</p>
                <p className="text-lg font-bold text-[#166534]">{formatRupiah(kembalian)}</p>
              </div>
              <Badge tone="green">Uang Cukup</Badge>
            </div>
          ) : (
            <div
              role="status"
              aria-live="polite"
              className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-3 tabular-nums"
            >
              <div>
                <p className="text-xs font-medium text-[#B91C1C]">Kurang Bayar</p>
                <p className="text-lg font-bold text-[#B91C1C]">
                  {formatRupiah(Math.abs(kembalian))}
                </p>
              </div>
              <Badge tone="red">Uang Kurang</Badge>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-gray-50/70 border border-gray-200/80 rounded-xl p-4 space-y-1.5 text-sm">
          <p className="font-semibold text-gray-900">
            {metode === "QRIS" ? "Verifikasi QRIS Statis" : "Verifikasi Transfer Bank"}
          </p>
          <p className="text-xs text-gray-600 leading-relaxed">
            {metode === "QRIS"
              ? `Minta pelanggan memindai QRIS toko sebesar ${formatRupiah(totalHarga)} dan pastikan bukti pembayaran masuk sebelum konfirmasi.`
              : `Pastikan dana transfer sebesar ${formatRupiah(totalHarga)} telah diterima di rekening toko sebelum konfirmasi.`}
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
  const [printStatus, setPrintStatus] = useState("idle");
  const [printError, setPrintError] = useState("");
  const autoPrintedTxIdRef = useRef(null);

  const triggerThermalPrint = useCallback(() => {
    if (typeof window === "undefined" || typeof window.print !== "function") {
      setPrintStatus("error");
      setPrintError(
        "Perangkat cetak browser tidak tersedia. Periksa sambungan printer thermal lalu coba cetak ulang."
      );
      return;
    }

    try {
      setPrintError("");
      window.print();
      setPrintStatus("triggered");
    } catch {
      setPrintStatus("error");
      setPrintError(
        "Printer tidak merespons atau gagal membuka dialog cetak. Periksa kabel USB dan kertas thermal, lalu tekan Cetak Ulang Struk."
      );
    }
  }, []);

  // SKPL-NF-03: picu cetak otomatis <= 2 detik setelah portal struk terpasang.
  useEffect(() => {
    if (!isOpen || !completedTx?.id_transaksi) return undefined;
    if (autoPrintedTxIdRef.current === completedTx.id_transaksi) return undefined;

    autoPrintedTxIdRef.current = completedTx.id_transaksi;
    const timer = window.setTimeout(() => {
      triggerThermalPrint();
    }, 180);

    return () => window.clearTimeout(timer);
  }, [isOpen, completedTx, triggerThermalPrint]);

  function handleDismiss() {
    if (submitting) return;
    if (completedTx) {
      const savedTx = completedTx;
      setCompletedTx(null);
      setPrintStatus("idle");
      setPrintError("");
      autoPrintedTxIdRef.current = null;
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
      title={completedTx ? "Transaksi Selesai" : "Pembayaran"}
      maxWidth="max-w-lg"
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
      footer={
        completedTx ? (
          <>
            <Button
              variant="secondary"
              onClick={triggerThermalPrint}
              className="w-full sm:w-auto"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak Ulang Struk</span>
            </Button>
            <Button
              variant="primary"
              onClick={handleDismiss}
              className="w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Transaksi Baru</span>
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
          printStatus={printStatus}
          printError={printError}
          onSubmittingChange={setSubmitting}
          onCompleted={setCompletedTx}
          onCanSubmitChange={setCanSubmit}
        />
      ) : null}
    </Modal>
  );
}

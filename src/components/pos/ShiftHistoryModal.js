"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Printer, Receipt, RefreshCw } from "lucide-react";
import ReceiptPreview from "@/components/pos/ReceiptPreview";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { formatDate, formatRupiah } from "@/lib/utils";

function ShiftHistoryBody({
  idShift,
  selectedTxId,
  previewTx,
  previewLoading,
  previewError,
  printStatus,
  printError,
  onSelectPrint,
  onRetryPreview,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transaksis, setTransaksis] = useState([]);
  const [summary, setSummary] = useState({ totalTransaksi: 0, totalNominal: 0 });
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = idShift ? `?id_shift=${idShift}&limit=50` : "?limit=50";

    fetch(`/api/transaksi${query}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat riwayat transaksi shift.");
        }
        setTransaksis(data?.transaksis || []);
        setSummary(data?.summary || { totalTransaksi: 0, totalNominal: 0 });
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Gagal memuat riwayat transaksi shift.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [idShift, reloadNonce]);

  if (selectedTxId) {
    if (previewLoading) {
      return (
        <div className="py-10 text-center text-sm text-[#5F637A]">
          Memuat detail struk transaksi...
        </div>
      );
    }

    if (previewError) {
      return (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{previewError}</span>
          </span>
          <Button variant="secondary" onClick={onRetryPreview}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </Button>
        </div>
      );
    }

    if (!previewTx) return null;

    return (
      <div className="space-y-3.5">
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
            Dialog cetak dibuka. Jika printer belum merespons atau cetak dibatalkan, periksa
            printer lalu tekan Cetak Ulang Struk.
          </p>
        ) : null}

        <ReceiptPreview transaksi={previewTx} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-10 text-center text-sm text-[#5F637A]">
        Memuat riwayat transaksi shift...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
      >
        <span className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </span>
        <Button
          variant="secondary"
          onClick={() => {
            setLoading(true);
            setReloadNonce((n) => n + 1);
          }}
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Muat Ulang</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <div className="rounded-xl bg-gray-50/70 border border-gray-200/80 px-4 py-3">
          <p className="text-xs text-[#5F637A]">Total Transaksi</p>
          <p className="text-lg font-bold text-gray-900 mt-0.5">{summary.totalTransaksi}</p>
        </div>
        <div className="rounded-xl bg-gray-50/70 border border-gray-200/80 px-4 py-3">
          <p className="text-xs text-[#5F637A]">Total Penjualan Shift</p>
          <p className="text-lg font-bold text-gray-900 mt-0.5">
            {formatRupiah(summary.totalNominal)}
          </p>
        </div>
      </div>

      {transaksis.length === 0 ? (
        <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-gray-200">
          <Receipt className="w-7 h-7 text-[#5F637A] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">
            Belum ada transaksi pada shift ini
          </p>
          <p className="text-xs text-[#5F637A]">
            Transaksi yang selesai diproses akan tampil di daftar ini.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 border border-gray-200/80 rounded-xl max-h-[50vh] overflow-y-auto">
          {transaksis.map((tx) => {
            const totalItem = tx.detail_transaksis.reduce(
              (sum, detail) => sum + detail.jumlah,
              0
            );
            const itemSummary = tx.detail_transaksis
              .map((detail) => `${detail.barang?.nama_barang || "Produk"} (${detail.jumlah})`)
              .join(", ");

            return (
              <li key={tx.id_transaksi} className="p-3.5 space-y-2 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-semibold text-[#4353C9]">
                      {tx.no_faktur}
                    </span>
                    <Badge
                      tone={
                        tx.metode_pembayaran === "Tunai"
                          ? "green"
                          : tx.metode_pembayaran === "QRIS"
                            ? "indigo"
                            : "amber"
                      }
                    >
                      {tx.metode_pembayaran}
                    </Badge>
                  </div>
                  <span className="text-sm font-semibold text-gray-900 tabular-nums">
                    {formatRupiah(tx.total_harga)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F637A]">
                      <span>{formatDate(tx.tanggal_transaksi)}</span>
                      <span className="tabular-nums">&bull; {totalItem} item</span>
                    </div>
                    {itemSummary ? (
                      <p className="text-xs text-gray-600 line-clamp-2">{itemSummary}</p>
                    ) : null}
                  </div>

                  <Button
                    variant="secondary"
                    onClick={() => onSelectPrint(tx.id_transaksi)}
                    className="shrink-0 text-xs px-3"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cetak Struk</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ShiftHistoryModal({ isOpen, onClose, idShift }) {
  const [selectedTxId, setSelectedTxId] = useState(null);
  const [previewTx, setPreviewTx] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [printStatus, setPrintStatus] = useState("idle");
  const [printError, setPrintError] = useState("");
  const [previewNonce, setPreviewNonce] = useState(0);
  const pendingPrintTxIdRef = useRef(null);

  const triggerThermalPrint = useCallback(() => {
    if (typeof window === "undefined" || typeof window.print !== "function") {
      setPrintStatus("error");
      setPrintError(
        "Perangkat cetak browser tidak tersedia. Periksa sambungan printer thermal lalu coba lagi."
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

  useEffect(() => {
    if (!isOpen || !selectedTxId) return undefined;
    const controller = new AbortController();

    fetch(`/api/transaksi/${selectedTxId}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat detail struk transaksi.");
        }
        setPreviewTx(data?.transaksi || null);
        setPreviewError("");
        setPreviewLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setPreviewError(err?.message || "Gagal memuat detail struk transaksi.");
        setPreviewLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, selectedTxId, previewNonce]);

  // Picu cetak otomatis setelah detail transaksi dari GET /api/transaksi/[id] terpasang di portal.
  useEffect(() => {
    if (!isOpen || !previewTx?.id_transaksi) return undefined;
    if (pendingPrintTxIdRef.current !== previewTx.id_transaksi) return undefined;

    pendingPrintTxIdRef.current = null;
    const timer = window.setTimeout(() => {
      triggerThermalPrint();
    }, 180);

    return () => window.clearTimeout(timer);
  }, [isOpen, previewTx, triggerThermalPrint]);

  function handleSelectPrint(txId) {
    setSelectedTxId(txId);
    setPreviewTx(null);
    setPreviewError("");
    setPrintStatus("idle");
    setPrintError("");
    setPreviewLoading(true);
    pendingPrintTxIdRef.current = txId;
    setPreviewNonce((n) => n + 1);
  }

  function handleBackToList() {
    pendingPrintTxIdRef.current = null;
    setSelectedTxId(null);
    setPreviewTx(null);
    setPreviewLoading(false);
    setPreviewError("");
    setPrintStatus("idle");
    setPrintError("");
  }

  function handleCloseModal() {
    handleBackToList();
    onClose?.();
  }

  const isPreviewMode = Boolean(selectedTxId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title={isPreviewMode ? "Cetak Ulang Struk" : "Riwayat Shift"}
      maxWidth={isPreviewMode ? "max-w-lg" : "max-w-2xl"}
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
      footer={
        isPreviewMode ? (
          <>
            <Button variant="secondary" onClick={handleBackToList}>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali</span>
            </Button>
            <Button
              variant="primary"
              onClick={triggerThermalPrint}
              disabled={previewLoading || !previewTx}
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak Ulang Struk</span>
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={handleCloseModal}>
            Tutup
          </Button>
        )
      }
    >
      {isOpen ? (
        <ShiftHistoryBody
          idShift={idShift}
          selectedTxId={selectedTxId}
          previewTx={previewTx}
          previewLoading={previewLoading}
          previewError={previewError}
          printStatus={printStatus}
          printError={printError}
          onSelectPrint={handleSelectPrint}
          onRetryPreview={() => {
            if (!selectedTxId) return;
            setPreviewLoading(true);
            setPreviewError("");
            setPreviewNonce((n) => n + 1);
          }}
        />
      ) : null}
    </Modal>
  );
}

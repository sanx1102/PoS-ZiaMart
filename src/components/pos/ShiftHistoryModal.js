"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Receipt, RefreshCw } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { formatDate, formatRupiah } from "@/lib/utils";

function ShiftHistoryBody({ idShift }) {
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

  if (loading) {
    return (
      <div className="py-10 text-center text-sm text-gray-500">
        Memuat riwayat transaksi shift...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-sm"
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
          className="min-h-0 h-9 px-3"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Muat Ulang</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <div className="rounded-xl bg-gray-50/70 border border-gray-200/80 px-4 py-3">
          <p className="text-xs text-gray-500">Total Transaksi</p>
          <p className="text-lg font-bold text-gray-900 mt-0.5">{summary.totalTransaksi}</p>
        </div>
        <div className="rounded-xl bg-gray-50/70 border border-gray-200/80 px-4 py-3">
          <p className="text-xs text-gray-500">Total Penjualan Shift</p>
          <p className="text-lg font-bold text-gray-900 mt-0.5">
            {formatRupiah(summary.totalNominal)}
          </p>
        </div>
      </div>

      {transaksis.length === 0 ? (
        <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-gray-200">
          <Receipt className="w-7 h-7 text-gray-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">
            Belum ada transaksi pada shift ini
          </p>
          <p className="text-xs text-gray-500">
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
              <li key={tx.id_transaksi} className="p-3.5 space-y-1 bg-white">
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

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                  <span>{formatDate(tx.tanggal_transaksi)}</span>
                  <span className="tabular-nums">{totalItem} item</span>
                </div>

                {itemSummary ? (
                  <p className="text-xs text-gray-600 line-clamp-2 pt-1">{itemSummary}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ShiftHistoryModal({ isOpen, onClose, idShift }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Riwayat Shift"
      maxWidth="max-w-2xl"
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5"
      footer={
        <Button variant="secondary" onClick={onClose} className="min-h-0 h-10 px-4">
          Tutup
        </Button>
      }
    >
      {isOpen ? <ShiftHistoryBody idShift={idShift} /> : null}
    </Modal>
  );
}

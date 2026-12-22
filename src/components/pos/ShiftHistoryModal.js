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
      <div className="py-10 text-center text-sm text-[#5F637A]">
        Memuat riwayat transaksi shift berjalan...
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
        <div className="rounded-xl bg-[#F8F9FC] border border-gray-200 px-4 py-3">
          <p className="text-xs text-[#5F637A]">Total Transaksi</p>
          <p className="text-lg font-bold text-[#131523] mt-0.5">
            {summary.totalTransaksi}
          </p>
        </div>
        <div className="rounded-xl bg-[#F0F4FF] border border-[#C7D2FE] px-4 py-3">
          <p className="text-xs text-[#4353C9]">Total Penjualan Shift</p>
          <p className="text-lg font-bold text-[#4353C9] mt-0.5">
            {formatRupiah(summary.totalNominal)}
          </p>
        </div>
      </div>

      {transaksis.length === 0 ? (
        <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-gray-200">
          <Receipt className="w-8 h-8 text-[#5F637A] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#131523]">
            Belum ada transaksi pada shift ini
          </p>
          <p className="text-xs text-[#5F637A]">
            Transaksi yang selesai diproses akan tercatat di daftar ini.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
          {transaksis.map((tx) => {
            const totalItem = tx.detail_transaksis.reduce(
              (sum, detail) => sum + detail.jumlah,
              0
            );
            const itemSummary = tx.detail_transaksis
              .map((detail) => `${detail.barang?.nama_barang || "Produk"} (${detail.jumlah})`)
              .join(", ");

            return (
              <li
                key={tx.id_transaksi}
                className="rounded-xl border border-gray-200 bg-white p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#4353C9]">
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
                  <span className="text-sm font-bold text-[#131523] tabular-nums">
                    {formatRupiah(tx.total_harga)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F637A]">
                  <span>{formatDate(tx.tanggal_transaksi)}</span>
                  <span className="tabular-nums">{totalItem} item</span>
                </div>

                {itemSummary ? (
                  <p className="text-xs text-[#374151] line-clamp-2 pt-1 border-t border-gray-100">
                    {itemSummary}
                  </p>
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
      title="Riwayat Transaksi Shift"
      maxWidth="max-w-2xl"
      bodyClassName="p-5 sm:p-6"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {isOpen ? <ShiftHistoryBody idShift={idShift} /> : null}
    </Modal>
  );
}

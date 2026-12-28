"use client";

import { useState } from "react";
import { AlertCircle, ShieldAlert } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { formatDate, formatRupiah } from "@/lib/utils";

function VoidConfirmFields({
  transaksi,
  submitting,
  serverError,
  onClearError,
  onConfirmVoid,
}) {
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setValidationError("");

    if (!password) {
      setValidationError("Masukkan kata sandi akun Owner untuk konfirmasi pembatalan.");
      return;
    }

    onConfirmVoid(password);
  }

  const activeError = validationError || serverError;

  return (
    <form id="void-transaksi-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 text-xs text-[#7F1D1D]">
          <p className="font-bold text-sm text-[#991B1B]">
            Konfirmasi Pembatalan Transaksi
          </p>
          <p>
            Faktur <span className="font-mono font-bold">{transaksi.no_faktur}</span> senilai{" "}
            <span className="font-bold">{formatRupiah(transaksi.total_harga)}</span> akan
            dihapus permanen, stok seluruh barang dikembalikan, dan kas shift akan disesuaikan.
          </p>
        </div>
      </div>

      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="void-owner-password"
          className="block text-xs font-medium text-gray-700 mb-1.5"
        >
          Kata Sandi Owner *
        </label>
        <input
          id="void-owner-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            if (validationError) setValidationError("");
            if (serverError) onClearError?.();
            setPassword(e.target.value);
          }}
          placeholder="Masukkan kata sandi Owner untuk verifikasi"
          className="w-full h-11 sm:h-10 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 placeholder:text-[#5F637A] focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15"
        />
      </div>
    </form>
  );
}

export default function TransaksiDetailVoidModal({
  isOpen,
  transaksi,
  initialMode = "detail",
  onClose,
  onVoidSuccess,
}) {
  const [confirmVoidMode, setConfirmVoidMode] = useState(initialMode === "void");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  function handleClose() {
    if (submitting) return;
    setServerError("");
    setConfirmVoidMode(false);
    onClose?.();
  }

  async function handleConfirmVoid(password) {
    if (!transaksi) return;
    setSubmitting(true);
    setServerError("");

    try {
      const res = await fetch(`/api/transaksi/${transaksi.id_transaksi}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data?.message || "Gagal membatalkan transaksi.");
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setServerError("");
      setConfirmVoidMode(false);
      onVoidSuccess?.(
        data?.message || `Transaksi ${transaksi.no_faktur} berhasil dibatalkan.`
      );
    } catch {
      setServerError("Tidak dapat terhubung ke server saat membatalkan transaksi.");
      setSubmitting(false);
    }
  }

  if (!transaksi) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        confirmVoidMode
          ? `Batalkan Transaksi ${transaksi.no_faktur}`
          : `Detail Transaksi ${transaksi.no_faktur}`
      }
      maxWidth={confirmVoidMode ? "max-w-md" : "max-w-2xl"}
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
      footer={
        confirmVoidMode ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setServerError("");
                setConfirmVoidMode(false);
              }}
              disabled={submitting}
            >
              Kembali
            </Button>
            <Button
              type="submit"
              form="void-transaksi-form"
              variant="danger"
              disabled={submitting}
            >
              {submitting ? "Memproses..." : "Ya, Batalkan Transaksi"}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="dangerOutline"
              onClick={() => {
                setServerError("");
                setConfirmVoidMode(true);
              }}
            >
              Batalkan Transaksi (Void)
            </Button>
            <Button variant="secondary" onClick={handleClose}>
              Tutup
            </Button>
          </>
        )
      }
    >
      {confirmVoidMode ? (
        <VoidConfirmFields
          key={transaksi.id_transaksi}
          transaksi={transaksi}
          submitting={submitting}
          serverError={serverError}
          onClearError={() => setServerError("")}
          onConfirmVoid={handleConfirmVoid}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F8F9FC] border border-gray-200/80 p-4 text-xs">
            <div className="space-y-1">
              <p className="text-[#5F637A]">No. Faktur</p>
              <p className="font-mono font-semibold text-gray-700 text-sm">
                {transaksi.no_faktur}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[#5F637A]">Waktu Transaksi</p>
              <p className="font-semibold text-[#131523]">
                {formatDate(transaksi.tanggal_transaksi)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[#5F637A]">Petugas Kasir</p>
              <p className="font-semibold text-[#131523]">
                {transaksi.user?.nama_lengkap || "-"}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[#5F637A]">Metode Pembayaran</p>
              <div>
                <Badge
                  tone={
                    transaksi.metode_pembayaran === "Tunai"
                      ? "green"
                      : transaksi.metode_pembayaran === "QRIS"
                        ? "indigo"
                        : "amber"
                  }
                >
                  {transaksi.metode_pembayaran}
                </Badge>
              </div>
            </div>
          </div>

          <div className="border border-gray-200/80 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                    <th className="py-2.5 px-4">Produk</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Harga</th>
                    <th className="py-2.5 px-3 text-right">Modal</th>
                    <th className="py-2.5 px-4 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {(transaksi.detail_transaksis || []).map((detail) => (
                    <tr key={detail.id_detail}>
                      <td className="py-2.5 px-4 font-medium text-[#131523]">
                        {detail.nama_barang}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[#374151] whitespace-nowrap">
                        {detail.jumlah} {detail.satuan}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[#374151] whitespace-nowrap">
                        {formatRupiah(detail.harga_satuan)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[#5F637A] whitespace-nowrap">
                        {formatRupiah(detail.harga_modal)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-[#131523] whitespace-nowrap">
                        {formatRupiah(detail.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-gray-50/80 border border-gray-200/80 p-3.5 text-xs tabular-nums">
            <div>
              <p className="text-[#5F637A]">Total Belanja</p>
              <p className="font-bold text-sm text-[#131523] mt-0.5">
                {formatRupiah(transaksi.total_harga)}
              </p>
            </div>
            <div>
              <p className="text-[#5F637A]">Dibayar</p>
              <p className="font-semibold text-sm text-[#131523] mt-0.5">
                {formatRupiah(transaksi.total_bayar)}
              </p>
            </div>
            <div>
              <p className="text-[#5F637A]">Kembalian</p>
              <p className="font-semibold text-sm text-[#374151] mt-0.5">
                {formatRupiah(transaksi.kembalian)}
              </p>
            </div>
            <div>
              <p className="text-[#5F637A]">Laba Kotor</p>
              <p className="font-bold text-sm text-gray-900 mt-0.5">
                {formatRupiah(transaksi.laba_kotor)}
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

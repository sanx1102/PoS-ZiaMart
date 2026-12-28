"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";
import RestockModal from "@/components/barang/RestockModal";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/DataState";
import FloatingToast from "@/components/ui/FloatingToast";
import { formatDate, formatRupiah } from "@/lib/utils";

function formatShortTime(isoDate) {
  if (!isoDate) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate)) + " WIB"
  );
}

export default function DashboardOverviewClient({ initialData }) {
  const [data, setData] = useState(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ message: "", tone: "success" });

  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockSessionKey, setRestockSessionKey] = useState(0);
  const [restockTarget, setRestockTarget] = useState(null);

  const dismissToast = useCallback(() => {
    setToast({ message: "", tone: "success" });
  }, []);

  const refreshDashboard = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/ringkasan", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setToast({
          message: json?.message || "Gagal memuat ulang ringkasan dashboard.",
          tone: "error",
        });
        setRefreshing(false);
        return;
      }
      setData(json);
      setRefreshing(false);
    } catch {
      setToast({ message: "Tidak dapat terhubung ke server lokal.", tone: "error" });
      setRefreshing(false);
    }
  }, []);

  function openRestockModal(item) {
    setRestockTarget(item);
    setRestockSessionKey((k) => k + 1);
    setRestockModalOpen(true);
  }

  const kpi = data?.kpi || {
    omzetHariIni: 0,
    modalHariIni: 0,
    labaKotorHariIni: 0,
    jumlahTransaksiHariIni: 0,
    shiftAktifCount: 0,
    totalProdukAktif: 0,
    totalKategori: 0,
    totalSupplier: 0,
    stokMenipisCount: 0,
    stokHabisCount: 0,
  };
  const tren7Hari = data?.tren7Hari || [];
  const topProduk = data?.topProduk || [];
  const stokMenipis = data?.stokMenipis || [];
  const transaksiTerbaru = data?.transaksiTerbaru || [];
  const daftarPetugas = data?.daftarPetugas || [];

  const maxOmzet7Hari = Math.max(
    1,
    ...tren7Hari.map((day) => Number(day.totalOmzet || 0))
  );
  const hasSales7Hari = tren7Hari.some((day) => Number(day.totalOmzet || 0) > 0);

  return (
    <div className="w-full space-y-6">
      <FloatingToast
        message={toast.message}
        tone={toast.tone}
        onDismiss={dismissToast}
      />

      {/* 4 Kartu KPI Minimalis */}
      <section
        aria-label="Ringkasan Operasional Toko Hari Ini"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
      >
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-medium text-gray-500">Penjualan Hari Ini</p>
          <p className="text-2xl font-bold text-gray-900 mt-2 tabular-nums truncate">
            {formatRupiah(kpi.omzetHariIni)}
          </p>
          <p className="text-xs text-gray-500 mt-1.5 tabular-nums">
            {kpi.jumlahTransaksiHariIni} transaksi hari ini
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-medium text-gray-500">Laba Kotor Hari Ini</p>
          <p className="text-2xl font-bold text-gray-900 mt-2 tabular-nums truncate">
            {formatRupiah(kpi.labaKotorHariIni)}
          </p>
          <p className="text-xs text-gray-500 mt-1.5 tabular-nums">
            Modal {formatRupiah(kpi.modalHariIni)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-medium text-gray-500">Shift Berjalan</p>
          <p className="text-2xl font-bold text-gray-900 mt-2 tabular-nums">
            {kpi.shiftAktifCount}
          </p>
          <p className="text-xs text-gray-500 mt-1.5">
            {kpi.shiftAktifCount > 0
              ? "Meja kasir sedang bertugas"
              : "Belum ada shift terbuka"}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <p className="text-xs font-medium text-gray-500">Stok Menipis</p>
          <p className="text-2xl font-bold text-gray-900 mt-2 tabular-nums">
            {kpi.stokMenipisCount}
          </p>
          <p
            className={`text-xs mt-1.5 tabular-nums ${
              kpi.stokMenipisCount > 0
                ? "font-medium text-amber-700"
                : "text-gray-500"
            }`}
          >
            {kpi.stokMenipisCount > 0
              ? `${kpi.stokHabisCount} habis · ${kpi.totalProdukAktif} produk aktif`
              : `Semua aman · ${kpi.totalProdukAktif} produk aktif`}
          </p>
        </div>
      </section>

      {/* Grid Utama: Tren + Terlaris (Kiri) & Peringatan Stok + Status Shift & Petugas (Kanan) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          {/* Grafik Penjualan 7 Hari Terakhir */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#131523]">
                Penjualan 7 Hari Terakhir
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={refreshDashboard}
                  disabled={refreshing}
                  className="min-h-[44px] lg:min-h-[36px] lg:h-9 px-3 text-xs"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>Muat Ulang</span>
                </Button>
                <Link
                  href="/dashboard/laporan"
                  className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-[36px] px-2 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
                >
                  <span>Laporan Lengkap</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {!hasSales7Hari ? (
              <div className="rounded-lg border border-dashed border-[#E5E7EB] py-6 px-4 text-center">
                <p className="text-sm font-medium text-gray-900">
                  Belum ada transaksi dalam 7 hari terakhir
                </p>
              </div>
            ) : (
              <div className="pt-1">
                <div
                  className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 pt-4 border-b border-[#EEEEEE]"
                  role="img"
                  aria-label="Grafik batang omzet penjualan tujuh hari terakhir"
                >
                  {tren7Hari.map((day) => {
                    const heightPct =
                      day.totalOmzet > 0
                        ? Math.max(10, Math.round((day.totalOmzet / maxOmzet7Hari) * 100))
                        : 4;
                    const isPeak = day.totalOmzet > 0 && day.totalOmzet === maxOmzet7Hari;

                    return (
                      <div
                        key={day.dateKey}
                        className="flex flex-col items-center justify-end h-full gap-1.5"
                        title={`${day.dateLabel}: ${formatRupiah(day.totalOmzet)} (${day.jumlahTransaksi} transaksi)`}
                      >
                        <span className="text-[10px] font-medium text-gray-500 tabular-nums hidden sm:inline">
                          {day.totalOmzet > 0
                            ? `${Math.round(day.totalOmzet / 1000)}rb`
                            : "0"}
                        </span>
                        <div className="w-full max-w-[44px] flex-1 flex items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-md transition-all ${
                              day.totalOmzet === 0
                                ? "bg-[#E5E7EB]"
                                : isPeak
                                  ? "bg-[#313B96]"
                                  : "bg-[#667EEA]"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-2 text-center">
                  {tren7Hari.map((day) => (
                    <div key={day.dateKey} className="min-w-0">
                      <p className="text-xs font-semibold text-gray-900">{day.dayLabel}</p>
                      <p className="text-[10px] text-gray-500 truncate">{day.dateLabel}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top 5 Barang Terlaris */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#131523]">
                5 Barang Terlaris
              </h2>
              <Link
                href="/dashboard/laporan"
                className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-[36px] px-1 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Lihat Detail</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {topProduk.length === 0 ? (
              <EmptyState title="Belum ada produk terjual" />
            ) : (
              <ul className="divide-y divide-[#F3F4F8]">
                {topProduk.map((item) => (
                  <li
                    key={item.id_barang}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFAFD]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                          item.peringkat === 1
                            ? "bg-[#4353C9] text-white"
                            : "bg-[#F0F4FF] text-[#4353C9]"
                        }`}
                      >
                        {item.peringkat}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {item.nama_barang}
                          </p>
                          {item.is_konsinyasi ? (
                            <Badge tone="amber" className="px-1.5 py-0.5 text-[10px]">
                              Konsinyasi
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-gray-500 tabular-nums mt-0.5">
                          {item.totalTerjual} {item.satuan} terjual &bull; Sisa stok: {item.stok}{" "}
                          {item.satuan}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 tabular-nums text-right shrink-0">
                      {formatRupiah(item.totalOmzet)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* Peringatan Stok Menipis */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#131523]">
                Peringatan Stok Menipis
              </h2>
              <Link
                href="/dashboard/barang"
                className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-[36px] px-1 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Master Barang</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {stokMenipis.length === 0 ? (
              <div className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-gray-600">
                  Semua stok produk aman di atas batas minimum.
                </span>
                <span className="font-medium text-gray-900 tabular-nums shrink-0">
                  {kpi.totalProdukAktif} SKU
                </span>
              </div>
            ) : (
              <ul className="divide-y divide-[#F3F4F8]">
                {stokMenipis.map((item) => (
                  <li
                    key={item.id_barang}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {item.nama_barang}
                      </p>
                      <p className="text-xs text-gray-500 tabular-nums mt-0.5">
                        Sisa{" "}
                        <span
                          className={`font-semibold ${
                            item.is_stok_habis ? "text-red-700" : "text-amber-700"
                          }`}
                        >
                          {item.stok} {item.satuan}
                        </span>{" "}
                        &bull; Min. {item.stok_minimum} {item.satuan}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      onClick={() => openRestockModal(item)}
                      className="min-h-[44px] lg:min-h-[36px] lg:h-9 px-3 text-xs shrink-0"
                    >
                      Restock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Status Shift & Petugas Terpadu (Tanpa Duplikasi) */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#131523]">
                Status Shift &amp; Petugas
              </h2>
              <Link
                href="/dashboard/kasir"
                className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-[36px] px-1 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Kelola Akun</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {daftarPetugas.length === 0 ? (
              <div className="px-5 py-4 text-xs text-gray-500">
                Belum ada akun petugas terdaftar.
              </div>
            ) : (
              <ul className="divide-y divide-[#F3F4F8]">
                {daftarPetugas.map((akun) => {
                  let statusTone = "neutral";
                  let statusLabel = "Siap";

                  if (!akun.is_active) {
                    statusTone = "red";
                    statusLabel = "Nonaktif";
                  } else if (akun.role === "OWNER") {
                    statusTone = "amber";
                    statusLabel = "Owner";
                  } else if (akun.sedangShift) {
                    statusTone = "green";
                    statusLabel = "Bertugas";
                  }

                  return (
                    <li
                      key={akun.id_user}
                      className="px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {akun.nama_lengkap}
                          </p>
                          <span className="font-mono text-xs text-gray-500 shrink-0">
                            @{akun.username}
                          </span>
                        </div>
                        {akun.activeShift ? (
                          <p className="text-xs text-gray-500 tabular-nums mt-0.5 truncate">
                            Shift {formatShortTime(akun.activeShift.waktu_buka)} &bull; Tunai{" "}
                            {formatRupiah(akun.activeShift.total_penjualan_tunai)} (
                            {akun.activeShift.jumlah_transaksi} trx)
                          </p>
                        ) : null}
                      </div>
                      <Badge pill tone={statusTone} className="shrink-0">
                        {statusLabel}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Transaksi Penjualan Terbaru */}
      <section className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-[#131523]">
            Transaksi Penjualan Terbaru
          </h2>
          <Link
            href="/dashboard/laporan"
            className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[36px] px-1 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
          >
            <span>Buka Laporan Penjualan</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {transaksiTerbaru.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi tercatat"
            description="Transaksi yang diselesaikan di kasir akan muncul secara otomatis di sini."
          />
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEEEEE] bg-[#FAFAFD] text-xs font-bold text-[#5F637A]">
                    <th className="py-3 px-5">No. Faktur</th>
                    <th className="py-3 px-5">Waktu</th>
                    <th className="py-3 px-5">Kasir</th>
                    <th className="py-3 px-5 text-right">Item</th>
                    <th className="py-3 px-5">Metode</th>
                    <th className="py-3 px-5 text-right">Total Bayar</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F8] text-sm">
                  {transaksiTerbaru.map((tx) => (
                    <tr key={tx.id_transaksi} className="hover:bg-[#FAFAFD]">
                      <td className="py-3.5 px-5 font-mono text-xs text-gray-700 whitespace-nowrap">
                        {tx.no_faktur}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(tx.tanggal_transaksi)}
                      </td>
                      <td className="py-3.5 px-5 text-sm text-gray-900">
                        {tx.user?.nama_lengkap || "-"}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-gray-700 whitespace-nowrap">
                        {tx.jumlah_item} item
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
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
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums font-semibold text-gray-900 whitespace-nowrap">
                        {formatRupiah(tx.total_harga)}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <Badge pill tone="green">
                          Lunas
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-[#F3F4F8]">
              {transaksiTerbaru.map((tx) => (
                <li key={tx.id_transaksi} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-gray-700">
                      {tx.no_faktur}
                    </span>
                    <span className="text-sm font-semibold text-gray-900 tabular-nums">
                      {formatRupiah(tx.total_harga)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                    <span>
                      {tx.user?.nama_lengkap || "-"} &bull; {tx.jumlah_item} item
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
                  <p className="text-[11px] text-gray-500">{formatDate(tx.tanggal_transaksi)}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <RestockModal
        isOpen={restockModalOpen}
        sessionKey={restockSessionKey}
        initialItem={restockTarget}
        onClose={() => {
          setRestockModalOpen(false);
          setRestockTarget(null);
        }}
        onRestocked={(_barang, message) => {
          setRestockModalOpen(false);
          setRestockTarget(null);
          setToast({ message, tone: "success" });
          refreshDashboard();
        }}
      />
    </div>
  );
}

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
  const shiftAktif = data?.shiftAktif || [];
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

      {/* 4 Kartu KPI Real-Time */}
      <section
        aria-label="Ringkasan Operasional Toko Hari Ini"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
      >
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Penjualan Hari Ini</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums truncate">
              {formatRupiah(kpi.omzetHariIni)}
            </p>
            <p className="text-[11px] font-semibold text-[#166534] mt-2 tabular-nums">
              {kpi.jumlahTransaksiHariIni} transaksi hari ini
            </p>
          </div>
          <Badge tone="green" className="px-2.5 py-1 text-[11px] font-bold">
            IDR
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Laba Kotor Hari Ini</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums truncate">
              {formatRupiah(kpi.labaKotorHariIni)}
            </p>
            <p className="text-[11px] font-semibold text-[#4353C9] mt-2 tabular-nums">
              Modal {formatRupiah(kpi.modalHariIni)}
            </p>
          </div>
          <Badge tone="indigo" className="px-2.5 py-1 text-[11px] font-bold">
            LABA
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Shift Berjalan</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums">
              {kpi.shiftAktifCount}
            </p>
            <p className="text-[11px] font-semibold text-[#9A4205] mt-2">
              {kpi.shiftAktifCount > 0
                ? "Meja kasir sedang bertugas"
                : "Belum ada shift terbuka"}
            </p>
          </div>
          <Badge tone="amber" className="px-2.5 py-1 text-[11px] font-bold">
            SHIFT
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Stok Menipis</p>
            <p className="text-2xl font-bold text-[#131523] mt-2 tabular-nums">
              {kpi.stokMenipisCount}
            </p>
            <p
              className={`text-[11px] font-semibold mt-2 tabular-nums ${
                kpi.stokMenipisCount > 0 ? "text-[#B91C1C]" : "text-[#166534]"
              }`}
            >
              {kpi.stokMenipisCount > 0
                ? `${kpi.stokHabisCount} habis · ${kpi.totalProdukAktif} SKU aktif`
                : `Semua aman · ${kpi.totalProdukAktif} SKU aktif`}
            </p>
          </div>
          <Badge
            tone={kpi.stokMenipisCount > 0 ? "red" : "green"}
            className="px-2.5 py-1 text-[11px] font-bold"
          >
            {kpi.stokMenipisCount > 0 ? "LOW" : "AMAN"}
          </Badge>
        </div>
      </section>

      {/* Grid Utama: Tren + Terlaris (Kiri) & Peringatan Stok + Shift (Kanan) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          {/* Grafik Penjualan 7 Hari Terakhir */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[#131523]">
                  Penjualan 7 Hari Terakhir
                </h2>
                <p className="text-xs text-[#5F637A] mt-0.5">
                  Akumulasi omzet harian dari transaksi lunas
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={refreshDashboard}
                  disabled={refreshing}
                  className="min-h-0 h-9 px-3 text-xs"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>Muat Ulang</span>
                </Button>
                <Link
                  href="/dashboard/laporan"
                  className="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
                >
                  <span>Laporan Lengkap</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {!hasSales7Hari ? (
              <div className="rounded-xl border border-dashed border-[#E5E7EB] py-10 px-4 text-center">
                <p className="text-sm font-semibold text-[#131523]">
                  Belum ada transaksi dalam 7 hari terakhir
                </p>
                <p className="text-xs text-[#5F637A] mt-1">
                  Grafik harian akan terisi otomatis setelah transaksi kasir tercatat.
                </p>
              </div>
            ) : (
              <div className="pt-2">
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
                        className="flex flex-col items-center justify-end h-full gap-1.5 group"
                        title={`${day.dateLabel}: ${formatRupiah(day.totalOmzet)} (${day.jumlahTransaksi} transaksi)`}
                      >
                        <span className="text-[10px] font-medium text-[#5F637A] tabular-nums hidden sm:inline">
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
                      <p className="text-xs font-semibold text-[#131523]">{day.dayLabel}</p>
                      <p className="text-[10px] text-[#5F637A] truncate">{day.dateLabel}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top 5 Barang Terlaris */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[#131523]">
                  5 Barang Terlaris
                </h2>
                <p className="text-xs text-[#5F637A] mt-0.5">
                  Peringkat produk berdasarkan total kuantitas terjual
                </p>
              </div>
              <Link
                href="/dashboard/laporan"
                className="inline-flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Lihat Detail</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {topProduk.length === 0 ? (
              <EmptyState
                title="Belum ada produk terjual"
                description="Peringkat barang terlaris akan muncul setelah transaksi penjualan berlangsung."
              />
            ) : (
              <ul className="divide-y divide-[#F3F4F8]">
                {topProduk.map((item) => (
                  <li
                    key={item.id_barang}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFD]"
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
                          <p className="text-sm font-semibold text-[#131523] truncate">
                            {item.nama_barang}
                          </p>
                          {item.is_konsinyasi ? (
                            <Badge tone="amber" className="px-1.5 py-0.5 text-[10px]">
                              Konsinyasi
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#5F637A] tabular-nums mt-0.5">
                          {item.totalTerjual} {item.satuan} terjual &bull; Sisa stok: {item.stok}{" "}
                          {item.satuan}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-[#166534] tabular-nums text-right shrink-0">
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
            <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[#131523]">
                  Peringatan Stok Menipis
                </h2>
                <p className="text-xs text-[#5F637A] mt-0.5">
                  Produk dengan sisa stok di bawah atau sama dengan batas minimum
                </p>
              </div>
              <Link
                href="/dashboard/barang"
                className="inline-flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Master Barang</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {stokMenipis.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-[#166534]">
                  Semua persediaan barang dalam kondisi aman
                </p>
                <p className="text-xs text-[#5F637A]">
                  Tidak ada produk aktif yang berada di bawah batas stok minimum.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F3F4F8]">
                {stokMenipis.map((item) => (
                  <li
                    key={item.id_barang}
                    className="px-5 py-3 flex items-center justify-between gap-3 bg-[#FFFDFD]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.is_stok_habis ? "bg-[#B91C1C]" : "bg-[#B45309]"
                          }`}
                          aria-hidden="true"
                        />
                        <p className="text-sm font-semibold text-[#131523] truncate">
                          {item.nama_barang}
                        </p>
                      </div>
                      <p className="text-xs text-[#5F637A] tabular-nums mt-0.5">
                        Sisa{" "}
                        <span
                          className={`font-bold ${
                            item.is_stok_habis ? "text-[#B91C1C]" : "text-[#9A4205]"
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
                      className="min-h-0 h-9 px-3 text-xs shrink-0"
                    >
                      Restock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Ringkasan Shift & Petugas */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#131523]">
                Status Shift &amp; Petugas
              </h2>
              <Link
                href="/dashboard/kasir"
                className="inline-flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
              >
                <span>Kelola Akun</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="p-5 space-y-4">
              {shiftAktif.length === 0 ? (
                <div className="rounded-lg bg-[#F8F9FC] border border-[#E5E7EB] px-4 py-3 text-xs text-[#5F637A]">
                  Belum ada shift kasir yang sedang aktif saat ini.
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#5F637A]">Shift Sedang Bertugas</p>
                  <ul className="space-y-2">
                    {shiftAktif.map((shift) => (
                      <li
                        key={shift.id_shift}
                        className="rounded-lg bg-[#F8F9FC] border border-[#E5E7EB] px-3.5 py-2.5 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#131523] truncate">
                            {shift.user?.nama_lengkap || "Kasir"}
                          </span>
                          <Badge pill tone="green" className="px-2 py-0.5 text-[10px]">
                            AKTIF &bull; {formatShortTime(shift.waktu_buka)}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[#5F637A] tabular-nums">
                          <span>{shift.jumlah_transaksi} transaksi</span>
                          <span className="font-semibold text-[#166534]">
                            Tunai {formatRupiah(shift.total_penjualan_tunai)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#5F637A]">Petugas Terdaftar</p>
                {daftarPetugas.length === 0 ? (
                  <p className="text-xs text-[#5F637A]">Belum ada akun petugas.</p>
                ) : (
                  <ul className="divide-y divide-[#F3F4F8] border border-[#E5E7EB] rounded-lg">
                    {daftarPetugas.map((akun) => (
                      <li
                        key={akun.id_user}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#131523] truncate">
                            {akun.nama_lengkap}
                          </p>
                          <p className="font-mono text-[11px] text-[#4353C9] truncate">
                            @{akun.username}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge
                            tone={akun.role === "OWNER" ? "amber" : "indigo"}
                            className="px-2 py-0.5 text-[10px]"
                          >
                            {akun.role}
                          </Badge>
                          {!akun.is_active ? (
                            <Badge pill tone="red" className="px-2 py-0.5 text-[10px]">
                              Nonaktif
                            </Badge>
                          ) : akun.sedangShift ? (
                            <Badge pill tone="green" className="px-2 py-0.5 text-[10px]">
                              Bertugas
                            </Badge>
                          ) : (
                            <Badge pill tone="neutral" className="px-2 py-0.5 text-[10px]">
                              Siap
                            </Badge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transaksi Penjualan Terbaru */}
      <section className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEEEEE] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#131523]">
              Transaksi Penjualan Terbaru
            </h2>
            <p className="text-xs text-[#5F637A] mt-0.5">
              Daftar transaksi terakhir yang tercatat di meja kasir
            </p>
          </div>
          <Link
            href="/dashboard/laporan"
            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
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
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#4353C9] whitespace-nowrap">
                        {tx.no_faktur}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#5F637A] whitespace-nowrap">
                        {formatDate(tx.tanggal_transaksi)}
                      </td>
                      <td className="py-3.5 px-5 text-sm text-[#131523]">
                        {tx.user?.nama_lengkap || "-"}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-[#374151] whitespace-nowrap">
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
                      <td className="py-3.5 px-5 text-right tabular-nums font-bold text-[#131523] whitespace-nowrap">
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
                    <span className="font-mono text-xs font-semibold text-[#4353C9]">
                      {tx.no_faktur}
                    </span>
                    <span className="text-sm font-bold text-[#131523] tabular-nums">
                      {formatRupiah(tx.total_harga)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F637A]">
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
                  <p className="text-[11px] text-[#5F637A]">{formatDate(tx.tanggal_transaksi)}</p>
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

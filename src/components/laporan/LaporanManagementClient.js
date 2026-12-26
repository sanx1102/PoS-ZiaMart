"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Database, Download, Eye, RotateCcw } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import FloatingToast from "@/components/ui/FloatingToast";
import { formatDate, formatRupiah } from "@/lib/utils";
import ShiftRekapDetailModal from "./ShiftRekapDetailModal";
import TransaksiDetailVoidModal from "./TransaksiDetailVoidModal";

const CONTROL_CLASS =
  "h-11 sm:h-9 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

function toLocalYmd(date) {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getPresetRange(preset) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (preset === "7_hari") {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { startDate: toLocalYmd(start), endDate: toLocalYmd(today) };
  }

  if (preset === "bulan_ini") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { startDate: toLocalYmd(start), endDate: toLocalYmd(today) };
  }

  return { startDate: toLocalYmd(today), endDate: toLocalYmd(today) };
}

function formatSelisihText(selisih) {
  if (selisih === null || selisih === undefined) return "-";
  if (selisih > 0) return `+${formatRupiah(selisih)}`;
  if (selisih < 0) return `-${formatRupiah(Math.abs(selisih))}`;
  return "Rp 0";
}

function getSelisihBadgeProps(statusSelisih) {
  if (statusSelisih === "KLOP") return { tone: "green", label: "Klop" };
  if (statusSelisih === "KURANG") return { tone: "red", label: "Kurang" };
  if (statusSelisih === "LEBIH") return { tone: "amber", label: "Lebih" };
  return { tone: "neutral", label: "Berjalan" };
}

export default function LaporanManagementClient() {
  const initialToday = getPresetRange("hari_ini");

  const [activeTab, setActiveTab] = useState("keuangan");
  const [toast, setToast] = useState({ message: "", tone: "success" });

  // Filter tanggal bersama untuk Tab Keuangan & Konsinyasi
  const [preset, setPreset] = useState("hari_ini");
  const [startDate, setStartDate] = useState(initialToday.startDate);
  const [endDate, setEndDate] = useState(initialToday.endDate);

  // State Tab 1: Keuangan & Penjualan
  const [metodeFilter, setMetodeFilter] = useState("Semua");
  const [keuanganData, setKeuanganData] = useState(null);
  const [keuanganLoading, setKeuanganLoading] = useState(true);
  const [keuanganError, setKeuanganError] = useState("");
  const [keuanganNonce, setKeuanganNonce] = useState(0);
  const keuanganReqIdRef = useRef(0);
  const keuanganSilentRef = useRef(false);

  // State Tab 2: Bagi Hasil Konsinyasi
  const [idSupplierFilter, setIdSupplierFilter] = useState("");
  const [konsinyasiData, setKonsinyasiData] = useState(null);
  const [konsinyasiLoading, setKonsinyasiLoading] = useState(true);
  const [konsinyasiError, setKonsinyasiError] = useState("");
  const [konsinyasiNonce, setKonsinyasiNonce] = useState(0);
  const konsinyasiReqIdRef = useRef(0);
  const konsinyasiSilentRef = useRef(false);

  // State Tab 3: Riwayat Shift
  const [shiftStatusFilter, setShiftStatusFilter] = useState("ALL");
  const [shiftData, setShiftData] = useState(null);
  const [shiftLoading, setShiftLoading] = useState(true);
  const [shiftError, setShiftError] = useState("");
  const [shiftNonce, setShiftNonce] = useState(0);
  const shiftReqIdRef = useRef(0);
  const shiftSilentRef = useRef(false);

  // State Modal Detail / Void Transaksi
  const [selectedTx, setSelectedTx] = useState(null);
  const [txModalMode, setTxModalMode] = useState("detail");
  const [txModalOpen, setTxModalOpen] = useState(false);

  // State Modal Detail Rekap Shift
  const [selectedShiftId, setSelectedShiftId] = useState(null);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);

  // State unduh CSV & Backup SQL
  const [exportingCsv, setExportingCsv] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const dismissToast = useCallback(() => {
    setToast({ message: "", tone: "success" });
  }, []);

  function handlePresetClick(nextPreset) {
    const range = getPresetRange(nextPreset);
    const isSameRange = range.startDate === startDate && range.endDate === endDate;
    setPreset(nextPreset);

    if (activeTab === "keuangan") {
      if (isSameRange && !keuanganError && keuanganData !== null) {
        // Silent refresh tanpa mengosongkan layar saat filter tanggal sama.
        keuanganSilentRef.current = true;
        setKeuanganNonce((n) => n + 1);
        return;
      }
      keuanganSilentRef.current = false;
      setKeuanganError("");
      setKeuanganLoading(true);
      if (isSameRange) {
        setKeuanganNonce((n) => n + 1);
      } else {
        setStartDate(range.startDate);
        setEndDate(range.endDate);
      }
      return;
    }

    if (activeTab === "konsinyasi") {
      if (isSameRange && !konsinyasiError && konsinyasiData !== null) {
        konsinyasiSilentRef.current = true;
        setKonsinyasiNonce((n) => n + 1);
        return;
      }
      konsinyasiSilentRef.current = false;
      setKonsinyasiError("");
      setKonsinyasiLoading(true);
      if (isSameRange) {
        setKonsinyasiNonce((n) => n + 1);
      } else {
        setStartDate(range.startDate);
        setEndDate(range.endDate);
      }
    }
  }

  // Muat data Keuangan & Penjualan saat tab aktif
  useEffect(() => {
    if (activeTab !== "keuangan") return undefined;

    const controller = new AbortController();
    const requestId = ++keuanganReqIdRef.current;
    keuanganSilentRef.current = false;

    const params = new URLSearchParams({
      startDate,
      endDate,
      metode: metodeFilter,
    });

    (async () => {
      try {
        const res = await fetch(`/api/laporan/keuangan?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat laporan keuangan.");
        }
        if (requestId === keuanganReqIdRef.current) {
          setKeuanganData(data);
          setKeuanganError("");
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (requestId === keuanganReqIdRef.current) {
          setKeuanganError(err?.message || "Gagal memuat laporan keuangan.");
        }
      } finally {
        if (requestId === keuanganReqIdRef.current) {
          setKeuanganLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [activeTab, startDate, endDate, metodeFilter, keuanganNonce]);

  // Muat data Konsinyasi saat tab aktif
  useEffect(() => {
    if (activeTab !== "konsinyasi") return undefined;

    const controller = new AbortController();
    const requestId = ++konsinyasiReqIdRef.current;
    konsinyasiSilentRef.current = false;

    const params = new URLSearchParams({
      startDate,
      endDate,
    });
    if (idSupplierFilter) {
      params.set("id_supplier", idSupplierFilter);
    }

    (async () => {
      try {
        const res = await fetch(`/api/laporan/konsinyasi?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat laporan bagi hasil konsinyasi.");
        }
        if (requestId === konsinyasiReqIdRef.current) {
          setKonsinyasiData(data);
          setKonsinyasiError("");
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (requestId === konsinyasiReqIdRef.current) {
          setKonsinyasiError(err?.message || "Gagal memuat laporan bagi hasil konsinyasi.");
        }
      } finally {
        if (requestId === konsinyasiReqIdRef.current) {
          setKonsinyasiLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [activeTab, startDate, endDate, idSupplierFilter, konsinyasiNonce]);

  // Muat data Riwayat Shift saat tab aktif
  useEffect(() => {
    if (activeTab !== "shift") return undefined;

    const controller = new AbortController();
    const requestId = ++shiftReqIdRef.current;
    shiftSilentRef.current = false;

    const params = new URLSearchParams({
      status: shiftStatusFilter,
      limit: "50",
    });

    (async () => {
      try {
        const res = await fetch(`/api/shift?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat riwayat shift kasir.");
        }
        if (requestId === shiftReqIdRef.current) {
          setShiftData(data);
          setShiftError("");
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (requestId === shiftReqIdRef.current) {
          setShiftError(err?.message || "Gagal memuat riwayat shift kasir.");
        }
      } finally {
        if (requestId === shiftReqIdRef.current) {
          setShiftLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [activeTab, shiftStatusFilter, shiftNonce]);

  async function triggerFileDownload(url, fallbackFilename, successMessage, setBusy) {
    setBusy(true);
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Gagal mengunduh berkas dari server.");
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = /filename="([^"]+)"/i.exec(disposition);
      const filename = match?.[1] || fallbackFilename;

      const objectUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(objectUrl);

      setToast({ message: successMessage, tone: "success" });
    } catch (err) {
      setToast({
        message: err?.message || "Gagal mengunduh berkas.",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv(type) {
    const params = new URLSearchParams({
      type,
      startDate,
      endDate,
    });
    if (type === "keuangan") {
      params.set("metode", metodeFilter);
    } else if (idSupplierFilter) {
      params.set("id_supplier", idSupplierFilter);
    }

    const fallbackName =
      type === "konsinyasi"
        ? `laporan-konsinyasi-${startDate}.csv`
        : `laporan-keuangan-${startDate}.csv`;
    const successText =
      type === "konsinyasi"
        ? "Laporan bagi hasil konsinyasi berhasil diekspor ke CSV."
        : "Laporan keuangan dan penjualan berhasil diekspor ke CSV.";

    triggerFileDownload(
      `/api/laporan/export?${params.toString()}`,
      fallbackName,
      successText,
      setExportingCsv
    );
  }

  function handleDownloadBackup() {
    triggerFileDownload(
      "/api/backup/sql",
      "backup-pos-ziamart.sql",
      "Backup database SQL berhasil diunduh.",
      setDownloadingBackup
    );
  }

  function openTransactionModal(tx, mode = "detail") {
    setSelectedTx(tx);
    setTxModalMode(mode);
    setTxModalOpen(true);
  }

  function handleTabChange(nextTab) {
    if (nextTab === activeTab) return;

    if (nextTab === "keuangan") {
      if (keuanganData === null || keuanganError) {
        setKeuanganError("");
        setKeuanganLoading(true);
      } else {
        keuanganSilentRef.current = true;
      }
    } else if (nextTab === "konsinyasi") {
      if (konsinyasiData === null || konsinyasiError) {
        setKonsinyasiError("");
        setKonsinyasiLoading(true);
      } else {
        konsinyasiSilentRef.current = true;
      }
    } else if (nextTab === "shift") {
      if (shiftData === null || shiftError) {
        setShiftError("");
        setShiftLoading(true);
      } else {
        shiftSilentRef.current = true;
      }
    }

    setActiveTab(nextTab);
  }

  const tabs = [
    { id: "keuangan", label: "Keuangan & Penjualan" },
    { id: "konsinyasi", label: "Bagi Hasil Konsinyasi" },
    { id: "shift", label: "Riwayat Shift" },
  ];

  const ringkasanKeuangan = keuanganData?.ringkasan || {
    totalOmzet: 0,
    totalModal: 0,
    labaKotor: 0,
    marginPersen: 0,
    jumlahTransaksi: 0,
    rataRataTransaksi: 0,
  };
  const breakdownMetode = keuanganData?.breakdownMetode || [];
  const rekapPerItem = keuanganData?.rekapPerItem || [];
  const transaksis = keuanganData?.transaksis || [];

  const ringkasanKonsinyasi = konsinyasiData?.ringkasan || {
    totalOmzetKonsinyasi: 0,
    totalHakSetoran: 0,
    totalMarginToko: 0,
    totalQtyTerjual: 0,
    jumlahMitra: 0,
    jumlahProduk: 0,
  };
  const suppliersKonsinyasi = konsinyasiData?.suppliersKonsinyasi || [];
  const rekapSupplier = konsinyasiData?.rekapSupplier || [];
  const itemsKonsinyasi = konsinyasiData?.items || [];

  const shifts = shiftData?.shifts || [];
  const shiftStats = shiftData?.stats || { shiftAktif: 0, totalShift: 0 };

  return (
    <div className="w-full space-y-5">
      <FloatingToast
        message={toast.message}
        tone={toast.tone}
        onDismiss={dismissToast}
      />

      {/* Kontainer Utama Terpadu */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        {/* Header Halaman & Tombol Sekunder Backup SQL */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#131523]">
              Rekapitulasi Keuangan, Konsinyasi &amp; Shift
            </h2>
            <p className="text-xs text-[#5F637A] mt-0.5">
              Pantau omzet penjualan, laba kotor, hak setoran mitra konsinyasi, dan riwayat shift kasir.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleDownloadBackup}
            disabled={downloadingBackup}
            className="min-h-0 h-11 sm:h-9 px-3.5 text-xs font-semibold shrink-0"
          >
            <Database className="w-4 h-4 text-[#4353C9]" aria-hidden="true" />
            <span>{downloadingBackup ? "Menyiapkan SQL..." : "Unduh Backup SQL (.sql)"}</span>
          </Button>
        </div>

        {/* Underline Tabs */}
        <div
          role="tablist"
          aria-label="Kategori Laporan"
          className="flex items-center gap-6 px-4 sm:px-6 border-b border-gray-100 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`relative py-3.5 text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
                  isActive
                    ? "text-[#4353C9] font-semibold"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                <span>{tab.label}</span>
                {isActive ? (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4353C9] rounded-full"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Toolbar Filter Tanggal untuk Tab Keuangan & Konsinyasi */}
        {activeTab !== "shift" ? (
          <div className="p-4 sm:px-6 border-b border-gray-100 flex flex-wrap items-end justify-between gap-3 bg-[#FAFAFD]">
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="flex items-center gap-1.5">
                {[
                  { id: "hari_ini", label: "Hari Ini" },
                  { id: "7_hari", label: "7 Hari" },
                  { id: "bulan_ini", label: "Bulan Ini" },
                ].map((item) => {
                  const selected = preset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePresetClick(item.id)}
                      className={`h-11 sm:h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                        selected
                          ? "bg-[#4353C9] text-white"
                          : "bg-white text-[#374151] border border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="laporan-start-date"
                  className="block text-[11px] font-medium text-[#5F637A] mb-1"
                >
                  Dari Tanggal
                </label>
                <input
                  id="laporan-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val || val === startDate) return;
                    setPreset("kustom");
                    if (activeTab === "keuangan") {
                      setKeuanganError("");
                      setKeuanganLoading(true);
                    }
                    if (activeTab === "konsinyasi") {
                      setKonsinyasiError("");
                      setKonsinyasiLoading(true);
                    }
                    setStartDate(val);
                    if (val > endDate) {
                      setEndDate(val);
                    }
                  }}
                  className={CONTROL_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="laporan-end-date"
                  className="block text-[11px] font-medium text-[#5F637A] mb-1"
                >
                  Sampai Tanggal
                </label>
                <input
                  id="laporan-end-date"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val || val === endDate) return;
                    setPreset("kustom");
                    if (activeTab === "keuangan") {
                      setKeuanganError("");
                      setKeuanganLoading(true);
                    }
                    if (activeTab === "konsinyasi") {
                      setKonsinyasiError("");
                      setKonsinyasiLoading(true);
                    }
                    setEndDate(val);
                  }}
                  className={CONTROL_CLASS}
                />
              </div>

              {activeTab === "keuangan" ? (
                <div>
                  <label
                    htmlFor="laporan-metode-filter"
                    className="block text-[11px] font-medium text-[#5F637A] mb-1"
                  >
                    Metode Pembayaran
                  </label>
                  <select
                    id="laporan-metode-filter"
                    value={metodeFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === metodeFilter) return;
                      setKeuanganError("");
                      setKeuanganLoading(true);
                      setMetodeFilter(val);
                    }}
                    className={CONTROL_CLASS}
                  >
                    <option value="Semua">Semua Metode</option>
                    <option value="Tunai">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="laporan-supplier-filter"
                    className="block text-[11px] font-medium text-[#5F637A] mb-1"
                  >
                    Mitra Konsinyasi
                  </label>
                  <select
                    id="laporan-supplier-filter"
                    value={idSupplierFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === idSupplierFilter) return;
                      setKonsinyasiError("");
                      setKonsinyasiLoading(true);
                      setIdSupplierFilter(val);
                    }}
                    className={CONTROL_CLASS}
                  >
                    <option value="">Semua Mitra Konsinyasi</option>
                    {suppliersKonsinyasi.map((sup) => (
                      <option key={sup.id_supplier} value={sup.id_supplier}>
                        {sup.nama_supplier}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <Button
              variant="primary"
              disabled={exportingCsv}
              onClick={() => handleExportCsv(activeTab)}
              className="min-h-0 h-11 sm:h-9 px-4 text-xs font-semibold shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{exportingCsv ? "Mengekspor..." : "Ekspor CSV"}</span>
            </Button>
          </div>
        ) : (
          <div className="p-4 sm:px-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFD]">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: "ALL", label: "Semua Shift" },
                { id: "AKTIF", label: "Aktif Berjalan" },
                { id: "TUTUP", label: "Sudah Ditutup" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (shiftStatusFilter === item.id) {
                      if (!shiftError && shiftData !== null) {
                        shiftSilentRef.current = true;
                        setShiftNonce((n) => n + 1);
                      } else {
                        setShiftError("");
                        setShiftLoading(true);
                        setShiftNonce((n) => n + 1);
                      }
                      return;
                    }
                    setShiftError("");
                    setShiftLoading(true);
                    setShiftStatusFilter(item.id);
                  }}
                  className={`h-11 sm:h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    shiftStatusFilter === item.id
                      ? "bg-[#4353C9] text-white"
                      : "bg-white text-[#374151] border border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#5F637A] tabular-nums">
              {shiftStats.shiftAktif} shift aktif &bull; {shiftStats.totalShift} total shift
              tercatat
            </p>
          </div>
        )}

        {/* Konten Tab 1: Keuangan & Penjualan */}
        {activeTab === "keuangan" ? (
          keuanganLoading && keuanganData === null ? (
            <LoadingState message="Menghitung laporan keuangan dan penjualan..." />
          ) : keuanganError ? (
            <ErrorState
              message={keuanganError}
              onRetry={() => {
                setKeuanganError("");
                setKeuanganLoading(true);
                setKeuanganNonce((n) => n + 1);
              }}
            />
          ) : keuanganLoading ? (
            <LoadingState message="Menghitung laporan keuangan dan penjualan..." />
          ) : (
            <div className="p-4 sm:p-6 space-y-6">
              {/* Kartu Ringkasan Keuangan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E5E7EB] p-4 bg-white">
                  <p className="text-xs font-medium text-[#5F637A]">Total Omzet</p>
                  <p className="text-2xl font-bold text-[#131523] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKeuangan.totalOmzet)}
                  </p>
                  <p className="text-xs text-[#5F637A] mt-1.5 tabular-nums">
                    {ringkasanKeuangan.jumlahTransaksi} transaksi &bull; Rata-rata{" "}
                    {formatRupiah(ringkasanKeuangan.rataRataTransaksi)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] p-4 bg-white">
                  <p className="text-xs font-medium text-[#5F637A]">Total HPP / Modal</p>
                  <p className="text-2xl font-bold text-[#131523] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKeuangan.totalModal)}
                  </p>
                  <p className="text-xs text-[#5F637A] mt-1.5">
                    Berdasarkan snapshot harga modal saat transaksi
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] p-4 bg-white">
                  <p className="text-xs font-medium text-[#5F637A]">Laba Kotor</p>
                  <p className="text-2xl font-bold text-[#166534] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKeuangan.labaKotor)}
                  </p>
                  <p className="text-xs font-semibold text-[#166534] mt-1.5 tabular-nums">
                    Margin kotor {ringkasanKeuangan.marginPersen}%
                  </p>
                </div>
              </div>

              {/* Rincian Metode Pembayaran & Top Item Ringkas */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 rounded-xl border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
                  <h3 className="text-sm font-bold text-[#131523]">
                    Rincian Metode Pembayaran
                  </h3>
                  <div className="space-y-3.5">
                    {breakdownMetode.map((row) => {
                      const barColor =
                        row.metode === "Tunai"
                          ? "bg-[#4353C9]"
                          : row.metode === "QRIS"
                            ? "bg-[#313B96]"
                            : "bg-[#166534]";
                      const textColor =
                        row.metode === "Transfer" ? "text-[#166534]" : "text-[#4353C9]";

                      return (
                        <div key={row.metode} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#131523]">
                              {row.metode}{" "}
                              <span className="font-normal text-[#5F637A] tabular-nums">
                                ({row.jumlahTransaksi} trx)
                              </span>
                            </span>
                            <span className="font-bold text-[#131523] tabular-nums">
                              {formatRupiah(row.nominal)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-2.5 rounded-full bg-[#F0F1F7] overflow-hidden">
                              <div
                                style={{ width: `${Math.min(100, row.persentase)}%` }}
                                className={`h-full rounded-full ${barColor}`}
                              />
                            </div>
                            <span
                              className={`text-xs font-bold tabular-nums w-12 text-right ${textColor}`}
                            >
                              {row.persentase}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rekap Penjualan per Item */}
                <div className="lg:col-span-7 rounded-xl border border-[#E5E7EB] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#131523]">
                      Rekap Penjualan per Item ({rekapPerItem.length})
                    </h3>
                    <span className="text-xs text-[#5F637A]">Urut kuantitas terbanyak</span>
                  </div>

                  {rekapPerItem.length === 0 ? (
                    <EmptyState
                      title="Belum ada penjualan item pada periode ini"
                      description="Ubah rentang tanggal atau metode pembayaran untuk melihat rekapitulasi produk."
                    />
                  ) : (
                    <div className="max-h-72 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                            <th className="py-2.5 px-4">Produk</th>
                            <th className="py-2.5 px-3 text-right">Qty</th>
                            <th className="py-2.5 px-3 text-right">Omzet</th>
                            <th className="py-2.5 px-4 text-right">Laba Kotor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {rekapPerItem.map((item) => (
                            <tr key={item.id_barang} className="hover:bg-gray-50/60">
                              <td className="py-2.5 px-4">
                                <p className="font-semibold text-[#131523]">
                                  {item.nama_barang}
                                </p>
                                <p className="text-[11px] text-[#5F637A]">
                                  {item.nama_kategori} &bull; {item.nama_supplier}
                                </p>
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-[#374151]">
                                {item.qtyTerjual} {item.satuan}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap font-medium text-[#131523]">
                                {formatRupiah(item.totalOmzet)}
                              </td>
                              <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap font-semibold text-[#166534]">
                                {formatRupiah(item.labaKotor)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Tabel Daftar Transaksi Lengkap */}
              <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#131523]">
                    Daftar Transaksi ({transaksis.length})
                  </h3>
                  <span className="text-xs text-[#5F637A]">
                    Klik Detail untuk rincian item atau pembatalan transaksi
                  </span>
                </div>

                {transaksis.length === 0 ? (
                  <EmptyState
                    title="Belum ada riwayat transaksi pada periode yang dipilih"
                    description="Nilai metrik menampilkan Rp 0 karena belum ada transaksi kasir pada rentang tanggal ini."
                  />
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                            <th className="py-3 px-4">No. Faktur</th>
                            <th className="py-3 px-4">Waktu</th>
                            <th className="py-3 px-4">Kasir</th>
                            <th className="py-3 px-3 text-right">Item</th>
                            <th className="py-3 px-4">Metode</th>
                            <th className="py-3 px-4 text-right">Total Omzet</th>
                            <th className="py-3 px-4 text-right">Laba Kotor</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                          {transaksis.map((tx) => (
                            <tr
                              key={tx.id_transaksi}
                              className="hover:bg-gray-50/60 transition-colors"
                            >
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-[#4353C9] whitespace-nowrap">
                                {tx.no_faktur}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#5F637A] whitespace-nowrap">
                                {formatDate(tx.tanggal_transaksi)}
                              </td>
                              <td className="py-3 px-4 text-sm text-[#131523]">
                                {tx.user?.nama_lengkap || "-"}
                              </td>
                              <td className="py-3 px-3 text-right tabular-nums text-xs text-[#374151] whitespace-nowrap">
                                {tx.jumlah_item} item
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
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
                              <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#131523] whitespace-nowrap">
                                {formatRupiah(tx.total_harga)}
                              </td>
                              <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#166534] whitespace-nowrap">
                                {formatRupiah(tx.laba_kotor)}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openTransactionModal(tx, "detail")}
                                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-semibold text-[#4353C9] hover:bg-[#F0F4FF] transition-colors"
                                  >
                                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Detail</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openTransactionModal(tx, "void")}
                                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Void</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <ul className="md:hidden divide-y divide-gray-100">
                      {transaksis.map((tx) => (
                        <li key={tx.id_transaksi} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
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
                          <div className="flex items-center justify-between gap-2 text-xs text-[#5F637A]">
                            <span>
                              {tx.user?.nama_lengkap || "-"} &bull; {tx.jumlah_item} item
                            </span>
                            <span>{formatDate(tx.tanggal_transaksi)}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-50 border border-gray-200/70 px-3 py-2 text-xs tabular-nums">
                            <div>
                              <p className="text-[#5F637A]">Total Omzet</p>
                              <p className="font-bold text-[#131523] mt-0.5">
                                {formatRupiah(tx.total_harga)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[#5F637A]">Laba Kotor</p>
                              <p className="font-bold text-[#166534] mt-0.5">
                                {formatRupiah(tx.laba_kotor)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              variant="secondary"
                              onClick={() => openTransactionModal(tx, "detail")}
                              className="min-h-0 h-11 px-3 text-xs"
                            >
                              Detail
                            </Button>
                            <Button
                              variant="dangerOutline"
                              onClick={() => openTransactionModal(tx, "void")}
                              className="min-h-0 h-11 px-3 text-xs"
                            >
                              Void
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          )
        ) : null}

        {/* Konten Tab 2: Bagi Hasil Konsinyasi */}
        {activeTab === "konsinyasi" ? (
          konsinyasiLoading && konsinyasiData === null ? (
            <LoadingState message="Menghitung bagi hasil produk konsinyasi..." />
          ) : konsinyasiError ? (
            <ErrorState
              message={konsinyasiError}
              onRetry={() => {
                setKonsinyasiError("");
                setKonsinyasiLoading(true);
                setKonsinyasiNonce((n) => n + 1);
              }}
            />
          ) : konsinyasiLoading ? (
            <LoadingState message="Menghitung bagi hasil produk konsinyasi..." />
          ) : (
            <div className="p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E5E7EB] p-4 bg-white">
                  <p className="text-xs font-medium text-[#5F637A]">Omzet Konsinyasi</p>
                  <p className="text-2xl font-bold text-[#131523] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKonsinyasi.totalOmzetKonsinyasi)}
                  </p>
                  <p className="text-xs text-[#5F637A] mt-1.5 tabular-nums">
                    {ringkasanKonsinyasi.totalQtyTerjual} unit terjual &bull;{" "}
                    {ringkasanKonsinyasi.jumlahProduk} produk
                  </p>
                </div>

                <div className="rounded-xl border border-[#C7D2FE] p-4 bg-[#F8FAFF]">
                  <p className="text-xs font-semibold text-[#4353C9]">
                    Hak Setoran Supplier
                  </p>
                  <p className="text-2xl font-bold text-[#4353C9] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKonsinyasi.totalHakSetoran)}
                  </p>
                  <p className="text-xs text-[#5F637A] mt-1.5 tabular-nums">
                    Dana wajib disetor ke {ringkasanKonsinyasi.jumlahMitra} mitra UMKM
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] p-4 bg-white">
                  <p className="text-xs font-medium text-[#5F637A]">Margin Toko</p>
                  <p className="text-2xl font-bold text-[#166534] mt-1.5 tabular-nums">
                    {formatRupiah(ringkasanKonsinyasi.totalMarginToko)}
                  </p>
                  <p className="text-xs text-[#5F637A] mt-1.5">
                    Selisih omzet dikurangi hak setoran supplier
                  </p>
                </div>
              </div>

              {rekapSupplier.length > 0 ? (
                <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100">
                    <h3 className="text-sm font-bold text-[#131523]">
                      Rekap Setoran per Mitra Supplier
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                          <th className="py-2.5 px-4">Mitra Supplier</th>
                          <th className="py-2.5 px-3 text-right">Produk</th>
                          <th className="py-2.5 px-3 text-right">Qty Terjual</th>
                          <th className="py-2.5 px-4 text-right">Omzet</th>
                          <th className="py-2.5 px-4 text-right">Hak Setoran</th>
                          <th className="py-2.5 px-4 text-right">Margin Toko</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-sm">
                        {rekapSupplier.map((sup) => (
                          <tr key={sup.id_supplier} className="hover:bg-gray-50/60">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#131523]">
                                {sup.nama_supplier}
                              </p>
                              <p className="text-xs text-[#5F637A]">{sup.no_telp || "-"}</p>
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-xs text-[#374151]">
                              {sup.jumlahProduk}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-xs text-[#374151]">
                              {sup.qtyTerjual}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-[#374151] whitespace-nowrap">
                              {formatRupiah(sup.totalOmzet)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-bold text-[#4353C9] whitespace-nowrap">
                              {formatRupiah(sup.hakSetoranSupplier)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#166534] whitespace-nowrap">
                              {formatRupiah(sup.marginToko)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100">
                  <h3 className="text-sm font-bold text-[#131523]">
                    Rincian Penjualan Barang Titipan Konsinyasi ({itemsKonsinyasi.length})
                  </h3>
                </div>

                {itemsKonsinyasi.length === 0 ? (
                  <EmptyState
                    title="Belum ada penjualan produk konsinyasi pada periode ini"
                    description="Barang titipan yang berhasil terjual di kasir akan dihitung otomatis hak setorannya di sini."
                  />
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                            <th className="py-3 px-4">Mitra Supplier</th>
                            <th className="py-3 px-4">Nama Barang</th>
                            <th className="py-3 px-3 text-right">Qty Terjual</th>
                            <th className="py-3 px-4 text-right">Omzet</th>
                            <th className="py-3 px-4 text-right">Hak Setoran Supplier</th>
                            <th className="py-3 px-4 text-right">Margin Toko</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                          {itemsKonsinyasi.map((item) => (
                            <tr key={item.id_barang} className="hover:bg-gray-50/60">
                              <td className="py-3 px-4 font-medium text-[#131523]">
                                {item.nama_supplier}
                              </td>
                              <td className="py-3 px-4 text-[#374151]">{item.nama_barang}</td>
                              <td className="py-3 px-3 text-right tabular-nums text-[#374151] whitespace-nowrap">
                                {item.qtyTerjual} {item.satuan}
                              </td>
                              <td className="py-3 px-4 text-right tabular-nums text-[#374151] whitespace-nowrap">
                                {formatRupiah(item.totalOmzet)}
                              </td>
                              <td className="py-3 px-4 text-right tabular-nums font-bold text-[#4353C9] whitespace-nowrap">
                                {formatRupiah(item.hakSetoranSupplier)}
                              </td>
                              <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#166534] whitespace-nowrap">
                                {formatRupiah(item.marginToko)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <ul className="md:hidden divide-y divide-gray-100">
                      {itemsKonsinyasi.map((item) => (
                        <li key={item.id_barang} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sm text-[#131523]">
                                {item.nama_barang}
                              </p>
                              <p className="text-xs text-[#5F637A]">{item.nama_supplier}</p>
                            </div>
                            <span className="text-xs font-semibold text-[#374151] tabular-nums">
                              {item.qtyTerjual} {item.satuan}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-50 border border-gray-200/70 px-3 py-2 text-xs tabular-nums">
                            <div>
                              <p className="text-[#5F637A]">Omzet</p>
                              <p className="font-semibold text-[#131523] mt-0.5">
                                {formatRupiah(item.totalOmzet)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[#5F637A]">Hak Setor</p>
                              <p className="font-bold text-[#4353C9] mt-0.5">
                                {formatRupiah(item.hakSetoranSupplier)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[#5F637A]">Margin</p>
                              <p className="font-semibold text-[#166534] mt-0.5">
                                {formatRupiah(item.marginToko)}
                              </p>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          )
        ) : null}

        {/* Konten Tab 3: Riwayat Shift */}
        {activeTab === "shift" ? (
          shiftLoading && shiftData === null ? (
            <LoadingState message="Memuat riwayat shift kasir..." />
          ) : shiftError ? (
            <ErrorState
              message={shiftError}
              onRetry={() => {
                setShiftError("");
                setShiftLoading(true);
                setShiftNonce((n) => n + 1);
              }}
            />
          ) : shiftLoading ? (
            <LoadingState message="Memuat riwayat shift kasir..." />
          ) : shifts.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat shift kasir"
              description="Data buka dan tutup shift kasir akan tercatat di sini."
            />
          ) : (
            <div className="p-4 sm:p-6">
              <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-semibold text-[#5F637A]">
                        <th className="py-3 px-4">Shift</th>
                        <th className="py-3 px-4">Kasir</th>
                        <th className="py-3 px-4">Waktu Buka / Tutup</th>
                        <th className="py-3 px-4 text-right">Modal Awal</th>
                        <th className="py-3 px-4 text-right">Tunai Sistem</th>
                        <th className="py-3 px-4 text-right">Kas Fisik</th>
                        <th className="py-3 px-4">Selisih</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {shifts.map((shift) => {
                        const selisihBadge = getSelisihBadgeProps(shift.status_selisih);
                        return (
                          <tr key={shift.id_shift} className="hover:bg-gray-50/60">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-[#4353C9] whitespace-nowrap">
                              #{shift.id_shift}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#131523]">
                                {shift.user?.nama_lengkap || "-"}
                              </p>
                              <p className="text-xs text-[#5F637A] tabular-nums">
                                {shift.jumlah_transaksi ?? 0} transaksi
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#5F637A] whitespace-nowrap">
                              <p>Buka: {formatDate(shift.waktu_buka)}</p>
                              <p className="mt-0.5">
                                Tutup:{" "}
                                {shift.waktu_tutup ? formatDate(shift.waktu_tutup) : "Masih aktif"}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-[#374151] whitespace-nowrap">
                              {formatRupiah(shift.saldo_awal)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-medium text-[#131523] whitespace-nowrap">
                              {formatRupiah(shift.total_penjualan_tunai)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-[#131523] whitespace-nowrap">
                              {shift.saldo_fisik !== null
                                ? formatRupiah(shift.saldo_fisik)
                                : "-"}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {shift.status === "TUTUP" ? (
                                <div className="space-y-0.5">
                                  <Badge tone={selisihBadge.tone}>{selisihBadge.label}</Badge>
                                  <p className="text-xs text-[#5F637A] tabular-nums">
                                    {formatSelisihText(shift.selisih)}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-xs text-[#5F637A]">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <Badge pill tone={shift.status === "AKTIF" ? "green" : "neutral"}>
                                {shift.status}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedShiftId(shift.id_shift);
                                  setShiftModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-semibold text-[#4353C9] hover:bg-[#F0F4FF] transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="md:hidden divide-y divide-gray-100">
                  {shifts.map((shift) => {
                    const selisihBadge = getSelisihBadgeProps(shift.status_selisih);
                    return (
                      <li key={shift.id_shift} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#131523]">
                              #{shift.id_shift} &bull; {shift.user?.nama_lengkap || "-"}
                            </p>
                            <p className="text-xs text-[#5F637A]">
                              Buka: {formatDate(shift.waktu_buka)}
                            </p>
                          </div>
                          <Badge pill tone={shift.status === "AKTIF" ? "green" : "neutral"}>
                            {shift.status}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-50 border border-gray-200/70 px-3 py-2 text-xs tabular-nums">
                          <div>
                            <p className="text-[#5F637A]">Modal</p>
                            <p className="font-semibold text-[#131523] mt-0.5">
                              {formatRupiah(shift.saldo_awal)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#5F637A]">Tunai</p>
                            <p className="font-semibold text-[#131523] mt-0.5">
                              {formatRupiah(shift.total_penjualan_tunai)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[#5F637A]">Kas Fisik</p>
                            <p className="font-semibold text-[#131523] mt-0.5">
                              {shift.saldo_fisik !== null
                                ? formatRupiah(shift.saldo_fisik)
                                : "-"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            {shift.status === "TUTUP" ? (
                              <Badge tone={selisihBadge.tone}>
                                {selisihBadge.label} ({formatSelisihText(shift.selisih)})
                              </Badge>
                            ) : (
                              <span className="text-xs text-[#5F637A]">
                                {shift.jumlah_transaksi ?? 0} transaksi
                              </span>
                            )}
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setSelectedShiftId(shift.id_shift);
                              setShiftModalOpen(true);
                            }}
                            className="min-h-0 h-11 px-3 text-xs"
                          >
                            Detail Rekap
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )
        ) : null}
      </div>

      <TransaksiDetailVoidModal
        key={selectedTx ? `${selectedTx.id_transaksi}-${txModalMode}` : "empty-tx"}
        isOpen={txModalOpen}
        transaksi={selectedTx}
        initialMode={txModalMode}
        onClose={() => {
          setTxModalOpen(false);
          setSelectedTx(null);
        }}
        onVoidSuccess={(message) => {
          setTxModalOpen(false);
          setSelectedTx(null);
          setToast({ message, tone: "success" });
          setKeuanganError("");
          setKeuanganLoading(true);
          setKeuanganNonce((n) => n + 1);
          setKonsinyasiNonce((n) => n + 1);
          setShiftNonce((n) => n + 1);
        }}
      />

      <ShiftRekapDetailModal
        key={selectedShiftId || "empty-shift"}
        isOpen={shiftModalOpen}
        idShift={selectedShiftId}
        onClose={() => {
          setShiftModalOpen(false);
          setSelectedShiftId(null);
        }}
      />
    </div>
  );
}

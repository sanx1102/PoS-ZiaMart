"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import Modal from "@/components/ui/Modal";
import BarangFormModal from "./BarangFormModal";
import RestockModal from "./RestockModal";
import { formatRupiah } from "@/lib/utils";

const PAGE_LIMIT = 15;

const INITIAL_STATS = {
  totalProduk: 0,
  totalReguler: 0,
  totalKonsinyasi: 0,
  totalStokMenipis: 0,
  totalStokHabis: 0,
  totalMendekatiKadaluarsa: 0,
};

const INITIAL_PAGINATION = {
  page: 1,
  limit: PAGE_LIMIT,
  totalItems: 0,
  totalPages: 1,
};

const CONTROL_CLASS =
  "h-11 sm:h-9 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

function formatShortDate(isoDate) {
  if (!isoDate) return null;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(isoDate));
}

function FloatingToast({ message, onDismiss }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, 3500);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] sm:w-auto bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 flex items-center justify-between gap-3"
    >
      <span className="flex items-center gap-2.5 min-w-0 text-sm font-medium text-gray-900">
        <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
        <span className="break-words">{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup pemberitahuan"
        className="inline-flex items-center justify-center w-11 h-11 sm:w-7 sm:h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 shrink-0 transition-colors"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function TipeBadge({ isKonsinyasi }) {
  if (isKonsinyasi) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80 whitespace-nowrap">
        Konsinyasi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80 whitespace-nowrap">
      Toko
    </span>
  );
}

export default function BarangManagementClient() {
  const [barangs, setBarangs] = useState([]);
  const [stats, setStats] = useState(INITIAL_STATS);
  const [pagination, setPagination] = useState(INITIAL_PAGINATION);
  const [kategoris, setKategoris] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [idKategoriFilter, setIdKategoriFilter] = useState("");
  const [tipeFilter, setTipeFilter] = useState("Semua");
  const [statusStokFilter, setStatusStokFilter] = useState("Semua");
  const [page, setPage] = useState(1);
  const [refreshToken, setRefreshToken] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  // State modal tambah / ubah barang
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formSessionKey, setFormSessionKey] = useState(0);
  const [editingItem, setEditingItem] = useState(null);

  // State modal stok masuk cepat
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockSessionKey, setRestockSessionKey] = useState(0);
  const [restockTarget, setRestockTarget] = useState(null);

  // State modal konfirmasi hapus (soft-delete)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const dismissFeedback = useCallback(() => setFeedback(""), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Muat master kategori & supplier untuk dropdown filter dan modal form barang.
  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetch("/api/kategori", { cache: "no-store", signal: controller.signal }).then((r) =>
        r.json()
      ),
      fetch("/api/supplier", { cache: "no-store", signal: controller.signal }).then((r) =>
        r.json()
      ),
    ])
      .then(([katData, supData]) => {
        setKategoris(katData?.kategoris || []);
        setSuppliers(supData?.suppliers || []);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
      });

    return () => controller.abort();
  }, []);

  const buildQueryString = useCallback(
    (targetPage) => {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (idKategoriFilter) params.set("id_kategori", idKategoriFilter);
      if (tipeFilter && tipeFilter !== "Semua") params.set("tipe", tipeFilter);
      if (statusStokFilter && statusStokFilter !== "Semua") {
        params.set("status_stok", statusStokFilter);
      }
      params.set("page", String(targetPage));
      params.set("limit", String(PAGE_LIMIT));
      return `?${params.toString()}`;
    },
    [debouncedSearch, idKategoriFilter, tipeFilter, statusStokFilter]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/barang${buildQueryString(page)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat katalog data barang.");
        }
        setBarangs(data?.barangs || []);
        setStats(data?.stats || INITIAL_STATS);
        setPagination(data?.pagination || INITIAL_PAGINATION);
        setErrorMessage("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setErrorMessage(err?.message || "Tidak dapat terhubung ke server lokal.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [buildQueryString, page, refreshToken]);

  function reloadCatalog() {
    setLoading(true);
    setRefreshToken((prev) => prev + 1);
  }

  function resetAllFilters() {
    setLoading(true);
    setSearch("");
    setDebouncedSearch("");
    setIdKategoriFilter("");
    setTipeFilter("Semua");
    setStatusStokFilter("Semua");
    setPage(1);
  }

  function openCreateModal() {
    setEditingItem(null);
    setFormSessionKey((prev) => prev + 1);
    setFormModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setFormSessionKey((prev) => prev + 1);
    setFormModalOpen(true);
  }

  function openRestockModal(item = null) {
    setRestockTarget(item);
    setRestockSessionKey((prev) => prev + 1);
    setRestockModalOpen(true);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    setDeleting(true);

    try {
      const res = await fetch(`/api/barang/${deleteTarget.id_barang}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data?.message || "Gagal menonaktifkan barang.");
        setDeleting(false);
        return;
      }

      const deletedName = deleteTarget.nama_barang;
      setDeleteTarget(null);
      setDeleting(false);
      setFeedback(`Barang "${deletedName}" berhasil dinonaktifkan.`);
      reloadCatalog();
    } catch {
      setDeleteError("Gagal menghubungi server saat menonaktifkan barang.");
      setDeleting(false);
    }
  }

  const hasActiveFilter = Boolean(
    debouncedSearch.trim() ||
      idKategoriFilter ||
      tipeFilter !== "Semua" ||
      statusStokFilter !== "Semua"
  );

  const showingFrom =
    pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = Math.min(pagination.page * pagination.limit, pagination.totalItems);

  return (
    <div className="w-full">
      <FloatingToast message={feedback} onDismiss={dismissFeedback} />

      {/* Kontainer Terpadu: Tab Filter, Toolbar, Tabel, dan Paginasi */}
      <section
        aria-label="Katalog Master Barang"
        className="bg-white border border-gray-200/80 rounded-xl shadow-xs overflow-hidden"
      >
        {/* Tab Underline Filter Tipe Produk & Ringkasan Alert Stok */}
        <div className="border-b border-gray-200 px-4 flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Filter tipe produk" className="flex items-center gap-5">
            {[
              { key: "Semua", label: "Semua", count: stats.totalProduk },
              { key: "Reguler", label: "Reguler Toko", count: stats.totalReguler },
              { key: "Konsinyasi", label: "Konsinyasi", count: stats.totalKonsinyasi },
            ].map((tab) => {
              const active = tipeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setLoading(true);
                    setTipeFilter(tab.key);
                    setPage(1);
                  }}
                  className={
                    active
                      ? "inline-flex items-center gap-2 py-3 px-0.5 text-sm font-semibold text-[#4353C9] border-b-2 border-[#4353C9] -mb-px whitespace-nowrap"
                      : "inline-flex items-center gap-2 py-3 px-0.5 text-sm font-medium text-gray-600 hover:text-gray-900 border-b-2 border-transparent -mb-px whitespace-nowrap transition-colors"
                  }
                >
                  <span>{tab.label}</span>
                  <span
                    className={
                      active
                        ? "px-1.5 py-0.5 text-xs font-medium rounded-full bg-[#4353C9]/10 text-[#4353C9] tabular-nums"
                        : "px-1.5 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-600 tabular-nums"
                    }
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {stats.totalStokMenipis > 0 || stats.totalMendekatiKadaluarsa > 0 ? (
            <div className="flex flex-wrap items-center gap-2 py-2">
              {stats.totalStokMenipis > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setStatusStokFilter((prev) => (prev === "MENIPIS" ? "Semua" : "MENIPIS"));
                    setPage(1);
                  }}
                  className={
                    statusStokFilter === "MENIPIS"
                      ? "px-2.5 py-1 rounded-md text-xs font-medium bg-[#B91C1C] text-white tabular-nums"
                      : "px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-[#B91C1C] border border-red-200/80 hover:bg-red-100/80 tabular-nums transition-colors"
                  }
                >
                  {stats.totalStokMenipis} Stok Menipis
                </button>
              ) : null}
              {stats.totalMendekatiKadaluarsa > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setStatusStokFilter((prev) =>
                      prev === "KADALUARSA" ? "Semua" : "KADALUARSA"
                    );
                    setPage(1);
                  }}
                  className={
                    statusStokFilter === "KADALUARSA"
                      ? "px-2.5 py-1 rounded-md text-xs font-medium bg-amber-700 text-white tabular-nums"
                      : "px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100/80 tabular-nums transition-colors"
                  }
                >
                  {stats.totalMendekatiKadaluarsa} Mendekati Kadaluarsa
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Toolbar Pencarian, Filter & Aksi Utama */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-100">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="search-barang" className="sr-only">
                Cari barcode atau nama barang
              </label>
              <Search
                className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="search-barang"
                type="search"
                value={search}
                onChange={(e) => {
                  setLoading(true);
                  setSearch(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setLoading(true);
                    setDebouncedSearch(search);
                    setPage(1);
                  }
                }}
                placeholder="Cari barcode atau nama barang..."
                className={`w-full pl-9 ${CONTROL_CLASS}`}
              />
            </div>

            <div className="w-full sm:w-44">
              <label htmlFor="filter-kategori-barang" className="sr-only">
                Filter kategori barang
              </label>
              <select
                id="filter-kategori-barang"
                value={idKategoriFilter}
                onChange={(e) => {
                  setLoading(true);
                  setIdKategoriFilter(e.target.value);
                  setPage(1);
                }}
                className={`w-full ${CONTROL_CLASS} text-gray-700`}
              >
                <option value="">Semua Kategori</option>
                {kategoris.map((kat) => (
                  <option key={kat.id_kategori} value={kat.id_kategori}>
                    {kat.nama_kategori}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-44">
              <label htmlFor="filter-status-stok" className="sr-only">
                Filter status stok barang
              </label>
              <select
                id="filter-status-stok"
                value={statusStokFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStatusStokFilter(e.target.value);
                  setPage(1);
                }}
                className={`w-full ${CONTROL_CLASS} text-gray-700`}
              >
                <option value="Semua">Semua Status Stok</option>
                <option value="MENIPIS">Stok Menipis (&le; Min)</option>
                <option value="HABIS">Stok Habis (0)</option>
                <option value="KADALUARSA">Mendekati Kadaluarsa</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <Button
              variant="secondary"
              onClick={() => openRestockModal(null)}
              className="min-h-0 h-11 sm:h-9 px-3.5 text-xs sm:text-sm flex-1 sm:flex-initial"
            >
              Stok Masuk
            </Button>
            <Button
              onClick={openCreateModal}
              className="min-h-0 h-11 sm:h-9 px-4 text-xs sm:text-sm flex-1 sm:flex-initial"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Barang</span>
            </Button>
          </div>
        </div>

        {/* Konten Data: Loading / Error / Empty / Tabel */}
        {loading ? (
          <LoadingState message="Memuat katalog master barang..." />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={reloadCatalog} />
        ) : barangs.length === 0 ? (
          <EmptyState
            title={
              hasActiveFilter
                ? "Tidak ada barang yang sesuai dengan filter atau pencarian."
                : "Belum ada barang terdaftar di katalog."
            }
            description={
              hasActiveFilter
                ? "Ubah kata kunci pencarian, kategori, atau tab tipe produk untuk melihat data lainnya."
                : "Tambahkan barang baru beserta harga beli, harga jual, dan batas stok minimum toko."
            }
            actionLabel={hasActiveFilter ? "Reset Filter" : "Tambah Barang Pertama"}
            actionVariant={hasActiveFilter ? "secondary" : "primary"}
            onAction={() => {
              if (hasActiveFilter) {
                resetAllFilters();
              } else {
                openCreateModal();
              }
            }}
          />
        ) : (
          <>
            {/* Tabel Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/70 border-b border-gray-200/80 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Barcode</th>
                    <th className="py-3 px-4">Nama Barang</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Satuan</th>
                    <th className="py-3 px-4 text-right">Harga Beli</th>
                    <th className="py-3 px-4 text-right">Harga Jual</th>
                    <th className="py-3 px-4 text-right">Stok</th>
                    <th className="py-3 px-4">Tipe</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {barangs.map((item) => {
                    const expDateLabel = formatShortDate(item.tanggal_kadaluarsa);
                    const stokColorClass = item.is_stok_habis
                      ? "text-red-600 font-semibold"
                      : item.is_stok_menipis
                      ? "text-amber-700 font-semibold"
                      : "text-gray-900 font-semibold";

                    return (
                      <tr key={item.id_barang} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-3 px-4 align-middle whitespace-nowrap">
                          {item.barcode ? (
                            <span className="font-mono text-xs text-gray-600">{item.barcode}</span>
                          ) : (
                            <span
                              className="font-mono text-xs text-gray-500"
                              aria-label="Tanpa barcode"
                            >
                              -
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-gray-900">{item.nama_barang}</span>
                            {expDateLabel ? (
                              <span
                                className={
                                  item.is_expired
                                    ? "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-red-50 text-red-700 border border-red-200/80"
                                    : item.is_mendekati_kadaluarsa
                                    ? "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80"
                                    : "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-600"
                                }
                              >
                                {item.is_expired ? "Kadaluarsa" : "Exp"} {expDateLabel}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {item.supplier?.nama_supplier || "-"}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-middle text-gray-700 whitespace-nowrap">
                          {item.kategori?.nama_kategori || "-"}
                        </td>
                        <td className="py-3 px-4 align-middle text-gray-600 whitespace-nowrap">
                          {item.satuan}
                        </td>
                        <td className="py-3 px-4 align-middle text-right tabular-nums text-gray-600 whitespace-nowrap">
                          {formatRupiah(item.harga_modal)}
                        </td>
                        <td className="py-3 px-4 align-middle text-right tabular-nums font-medium text-gray-900 whitespace-nowrap">
                          {formatRupiah(item.harga_jual)}
                        </td>
                        <td className="py-3 px-4 align-middle text-right tabular-nums whitespace-nowrap">
                          <span className={stokColorClass}>{item.stok}</span>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              item.is_stok_habis
                                ? "text-red-600"
                                : item.is_stok_menipis
                                ? "text-amber-700"
                                : "text-gray-500"
                            }`}
                          >
                            {item.is_stok_habis
                              ? `Habis · Min. ${item.stok_minimum}`
                              : item.is_stok_menipis
                              ? `Menipis · Min. ${item.stok_minimum}`
                              : `Min. ${item.stok_minimum}`}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-middle">
                          <TipeBadge isKonsinyasi={item.is_konsinyasi} />
                        </td>
                        <td className="py-3 px-4 align-middle">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openRestockModal(item)}
                              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#4353C9] hover:bg-[#4353C9]/10 transition-colors whitespace-nowrap"
                            >
                              + Stok
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Edit barang"
                              aria-label={`Edit ${item.nama_barang}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError("");
                                setDeleteTarget(item);
                              }}
                              title="Hapus barang"
                              aria-label={`Hapus ${item.nama_barang}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Daftar Kartu Mobile */}
            <ul className="md:hidden divide-y divide-gray-100">
              {barangs.map((item) => {
                const expDateLabel = formatShortDate(item.tanggal_kadaluarsa);
                const stokColorClass = item.is_stok_habis
                  ? "text-red-600 font-semibold"
                  : item.is_stok_menipis
                  ? "text-amber-700 font-semibold"
                  : "text-gray-900 font-semibold";

                return (
                  <li key={item.id_barang} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-gray-900">{item.nama_barang}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          <span className="font-mono">{item.barcode || "-"}</span> &middot;{" "}
                          {item.kategori?.nama_kategori || "-"} &middot;{" "}
                          {item.supplier?.nama_supplier || "-"}
                        </p>
                      </div>
                      <TipeBadge isKonsinyasi={item.is_konsinyasi} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-50 border border-gray-200/70 px-3 py-2 text-xs">
                      <div>
                        <p className="text-gray-500">Harga Beli</p>
                        <p className="font-medium text-gray-700 tabular-nums mt-0.5">
                          {formatRupiah(item.harga_modal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Harga Jual</p>
                        <p className="font-medium text-gray-900 tabular-nums mt-0.5">
                          {formatRupiah(item.harga_jual)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-gray-500">Stok ({item.satuan})</p>
                        <p className={`tabular-nums mt-0.5 ${stokColorClass}`}>
                          {item.stok}{" "}
                          <span className="font-normal text-[11px] text-gray-500">
                            (Min. {item.stok_minimum})
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.is_stok_habis ? (
                          <span className="text-xs font-medium text-red-600">Stok Habis</span>
                        ) : item.is_stok_menipis ? (
                          <span className="text-xs font-medium text-amber-700">Stok Menipis</span>
                        ) : null}
                        {expDateLabel ? (
                          <span
                            className={
                              item.is_expired
                                ? "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-red-50 text-red-700 border border-red-200/80"
                                : item.is_mendekati_kadaluarsa
                                ? "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80"
                                : "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-600"
                            }
                          >
                            {item.is_expired ? "Kadaluarsa" : "Exp"} {expDateLabel}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openRestockModal(item)}
                          className="h-11 px-3 rounded-md text-xs font-medium text-[#4353C9] hover:bg-[#4353C9]/10 transition-colors"
                        >
                          + Stok
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit barang"
                          aria-label={`Edit ${item.nama_barang}`}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(item);
                          }}
                          title="Hapus barang"
                          aria-label={`Hapus ${item.nama_barang}`}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Footer Paginasi Ringkas */}
            <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-xs text-gray-500 tabular-nums">
                Menampilkan {showingFrom}-{showingTo} dari {pagination.totalItems} barang
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((prev) => Math.max(1, prev - 1));
                  }}
                  className="min-h-0 h-11 sm:h-8 px-3 text-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <span className="text-xs font-medium text-gray-700 px-1.5 tabular-nums">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((prev) => Math.min(pagination.totalPages, prev + 1));
                  }}
                  className="min-h-0 h-11 sm:h-8 px-3 text-xs"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Modal Tambah / Edit Barang */}
      <BarangFormModal
        isOpen={formModalOpen}
        sessionKey={formSessionKey}
        onClose={() => setFormModalOpen(false)}
        editingItem={editingItem}
        kategoris={kategoris}
        suppliers={suppliers}
        onSaved={(_savedBarang, successMessage) => {
          setFormModalOpen(false);
          setFeedback(successMessage);
          reloadCatalog();
        }}
      />

      {/* Modal Stok Masuk */}
      <RestockModal
        isOpen={restockModalOpen}
        sessionKey={restockSessionKey}
        onClose={() => setRestockModalOpen(false)}
        initialItem={restockTarget}
        onRestocked={(_updatedBarang, successMessage) => {
          setRestockModalOpen(false);
          setFeedback(successMessage);
          reloadCatalog();
        }}
      />

      {/* Modal Konfirmasi Nonaktifkan / Hapus Barang (Soft Delete) */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Nonaktifkan Barang"
        maxWidth="max-w-[440px]"
        headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
        bodyClassName="px-6 py-4"
        footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="min-h-0 h-11 sm:h-10 px-4"
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="min-h-0 h-11 sm:h-10 px-4"
            >
              {deleting ? "Memproses..." : "Ya, Nonaktifkan"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-gray-700">
          {deleteError ? (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              {deleteError}
            </div>
          ) : null}

          <p>
            Apakah Anda yakin ingin menonaktifkan <strong>{deleteTarget?.nama_barang}</strong> dari
            katalog aktif toko?
          </p>
          <p className="text-xs text-gray-500">
            Riwayat transaksi penjualan sebelumnya tetap tersimpan aman di laporan.
          </p>
        </div>
      </Modal>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, PackagePlus, Plus, Search } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import FeedbackBanner from "@/components/ui/FeedbackBanner";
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

function formatShortDate(isoDate) {
  if (!isoDate) return null;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(isoDate));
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
      setFeedback(`Barang "${deletedName}" berhasil dinonaktifkan dari katalog aktif.`);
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
    <div className="w-full space-y-5">
      <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />

      {/* Peringatan Stok Menipis & Kadaluarsa (BR-09, SKPL-F-18) */}
      {stats.totalStokMenipis > 0 || stats.totalMendekatiKadaluarsa > 0 ? (
        <section
          aria-label="Peringatan Inventaris Toko"
          className="rounded-xl border border-[#FCD9A8] bg-[#FFF7EB] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#9A4205] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm text-[#131523] space-y-0.5">
              <p className="font-bold text-[#9A4205]">Peringatan Batas Stok &amp; Kadaluarsa</p>
              <p className="text-[#374151]">
                {stats.totalStokMenipis > 0 ? (
                  <span>
                    <strong>{stats.totalStokMenipis} barang</strong> memiliki stok menipis atau
                    habis ({stats.totalStokHabis} habis).{" "}
                  </span>
                ) : null}
                {stats.totalMendekatiKadaluarsa > 0 ? (
                  <span>
                    <strong>{stats.totalMendekatiKadaluarsa} barang</strong> mendekati atau melewati
                    tanggal kadaluarsa.
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {stats.totalStokMenipis > 0 ? (
              <Button
                variant={statusStokFilter === "MENIPIS" ? "primary" : "secondary"}
                onClick={() => {
                  setLoading(true);
                  setStatusStokFilter((prev) => (prev === "MENIPIS" ? "Semua" : "MENIPIS"));
                  setPage(1);
                }}
                className="text-xs"
              >
                {statusStokFilter === "MENIPIS" ? "Tampilkan Semua" : "Lihat Stok Menipis"}
              </Button>
            ) : null}
            {stats.totalMendekatiKadaluarsa > 0 ? (
              <Button
                variant={statusStokFilter === "KADALUARSA" ? "primary" : "secondary"}
                onClick={() => {
                  setLoading(true);
                  setStatusStokFilter((prev) => (prev === "KADALUARSA" ? "Semua" : "KADALUARSA"));
                  setPage(1);
                }}
                className="text-xs"
              >
                {statusStokFilter === "KADALUARSA" ? "Semua Status" : "Cek Kadaluarsa"}
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Toolbar Pencarian, Filter & Aksi Utama */}
      <section className="bg-white rounded-[10px] border border-[#E5E7EB] p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1">
            <div className="relative">
              <label htmlFor="search-barang" className="sr-only">
                Cari barcode atau nama barang
              </label>
              <Search
                className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
            </div>

            <div>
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
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#F5F6FA] border border-[#E2E6F0] text-sm font-medium text-[#131523] focus:bg-white focus:border-[#4353C9]"
              >
                <option value="">Semua Kategori</option>
                {kategoris.map((kat) => (
                  <option key={kat.id_kategori} value={kat.id_kategori}>
                    {kat.nama_kategori}
                  </option>
                ))}
              </select>
            </div>

            <div>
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
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#F5F6FA] border border-[#E2E6F0] text-sm font-medium text-[#131523] focus:bg-white focus:border-[#4353C9]"
              >
                <option value="Semua">Semua Status Stok</option>
                <option value="MENIPIS">Stok Menipis (&le; Min)</option>
                <option value="HABIS">Stok Habis (0)</option>
                <option value="KADALUARSA">Mendekati Kadaluarsa</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <Button variant="subtle" onClick={() => openRestockModal(null)} className="px-4">
              <PackagePlus className="w-4 h-4" aria-hidden="true" />
              <span>Stok Masuk</span>
            </Button>
            <Button onClick={openCreateModal} className="px-5">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Barang</span>
            </Button>
          </div>
        </div>

        {/* Tab Filter Tipe Produk (Semua / Reguler Toko / Konsinyasi) */}
        <div
          role="tablist"
          aria-label="Filter tipe produk"
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0F1F7]"
        >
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
                    ? "inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#4353C9] text-white text-xs sm:text-sm font-semibold transition-colors"
                    : "inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#F5F6FA] text-[#374151] hover:bg-[#E5E7EB] text-xs sm:text-sm font-medium transition-colors"
                }
              >
                <span>{tab.label}</span>
                <span
                  className={
                    active
                      ? "px-2 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold tabular-nums"
                      : "px-2 py-0.5 rounded-full bg-white text-[#5F637A] text-[11px] font-bold tabular-nums"
                  }
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tabel Katalog Master Barang */}
      <section
        aria-label="Daftar Katalog Barang"
        className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden"
      >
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
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEEEEE] bg-[#FAFAFD] text-xs font-bold text-[#5F637A]">
                    <th className="py-3.5 px-4">Barcode / Kode</th>
                    <th className="py-3.5 px-4">Nama Barang</th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Satuan</th>
                    <th className="py-3.5 px-4 text-right">H. Beli</th>
                    <th className="py-3.5 px-4 text-right">H. Jual</th>
                    <th className="py-3.5 px-4">Stok</th>
                    <th className="py-3.5 px-4">Tipe</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F8] text-sm">
                  {barangs.map((item) => {
                    const expDateLabel = formatShortDate(item.tanggal_kadaluarsa);
                    return (
                      <tr key={item.id_barang} className="hover:bg-[#FAFAFD]">
                        <td className="py-3.5 px-4 align-top">
                          {item.barcode ? (
                            <span className="font-mono text-xs font-semibold text-[#4353C9] whitespace-nowrap">
                              {item.barcode}
                            </span>
                          ) : (
                            <span className="text-xs text-[#5F637A] whitespace-nowrap">
                              Tanpa barcode
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-bold text-[#131523]">{item.nama_barang}</p>
                          <p className="text-xs text-[#5F637A] mt-0.5">
                            {item.supplier?.nama_supplier || "-"}
                          </p>
                          {expDateLabel ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {item.is_expired ? (
                                <Badge tone="red">Kadaluarsa: {expDateLabel}</Badge>
                              ) : item.is_mendekati_kadaluarsa ? (
                                <Badge tone="amber">Exp segera: {expDateLabel}</Badge>
                              ) : (
                                <span className="text-[11px] text-[#5F637A]">
                                  Exp: {expDateLabel}
                                </span>
                              )}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4 align-top text-[#374151]">
                          {item.kategori?.nama_kategori || "-"}
                        </td>
                        <td className="py-3.5 px-4 align-top text-[#374151] whitespace-nowrap">
                          {item.satuan}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right text-[#5F637A] tabular-nums whitespace-nowrap">
                          {formatRupiah(item.harga_modal)}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-bold text-[#131523] tabular-nums whitespace-nowrap">
                          {formatRupiah(item.harga_jual)}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`font-bold tabular-nums ${
                                item.is_stok_habis || item.is_stok_menipis
                                  ? "text-[#B91C1C]"
                                  : "text-[#166534]"
                              }`}
                            >
                              {item.stok}
                            </span>
                            {item.is_stok_habis ? (
                              <Badge tone="red">Habis (Min: {item.stok_minimum})</Badge>
                            ) : item.is_stok_menipis ? (
                              <Badge tone="red">Stok Menipis (Min: {item.stok_minimum})</Badge>
                            ) : (
                              <span className="text-[11px] text-[#5F637A] tabular-nums">
                                Min: {item.stok_minimum}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {item.is_konsinyasi ? (
                            <Badge tone="dark">Konsinyasi</Badge>
                          ) : (
                            <Badge tone="green">Toko</Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="secondary"
                              onClick={() => openRestockModal(item)}
                              className="px-3 text-xs"
                            >
                              Restock
                            </Button>
                            <Button
                              variant="subtle"
                              onClick={() => openEditModal(item)}
                              className="px-3 text-xs"
                            >
                              Edit
                            </Button>
                            <Button
                              variant="dangerOutline"
                              onClick={() => {
                                setDeleteError("");
                                setDeleteTarget(item);
                              }}
                              className="px-3 text-xs"
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="md:hidden divide-y divide-[#E5E7EB]">
              {barangs.map((item) => {
                const expDateLabel = formatShortDate(item.tanggal_kadaluarsa);
                return (
                  <li key={item.id_barang} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#131523]">{item.nama_barang}</p>
                        <p className="text-xs text-[#5F637A] mt-0.5">
                          {item.barcode || "Tanpa barcode"} &bull;{" "}
                          {item.kategori?.nama_kategori || "-"}
                        </p>
                      </div>
                      {item.is_konsinyasi ? (
                        <Badge tone="dark">Konsinyasi</Badge>
                      ) : (
                        <Badge tone="green">Toko</Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F8F9FC] border border-[#E5E7EB] p-3 text-xs">
                      <div>
                        <p className="text-[#5F637A]">H. Beli</p>
                        <p className="font-semibold text-[#374151] tabular-nums mt-0.5">
                          {formatRupiah(item.harga_modal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5F637A]">H. Jual</p>
                        <p className="font-bold text-[#131523] tabular-nums mt-0.5">
                          {formatRupiah(item.harga_jual)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5F637A]">Stok ({item.satuan})</p>
                        <p
                          className={`font-bold tabular-nums mt-0.5 ${
                            item.is_stok_habis || item.is_stok_menipis
                              ? "text-[#B91C1C]"
                              : "text-[#166534]"
                          }`}
                        >
                          {item.stok} (Min {item.stok_minimum})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.is_stok_habis ? (
                        <Badge tone="red">Stok Habis</Badge>
                      ) : item.is_stok_menipis ? (
                        <Badge tone="red">Stok Menipis</Badge>
                      ) : null}
                      {expDateLabel ? (
                        item.is_expired ? (
                          <Badge tone="red">Kadaluarsa: {expDateLabel}</Badge>
                        ) : item.is_mendekati_kadaluarsa ? (
                          <Badge tone="amber">Exp segera: {expDateLabel}</Badge>
                        ) : (
                          <span className="text-xs text-[#5F637A]">Exp: {expDateLabel}</span>
                        )
                      ) : null}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <Button
                        variant="secondary"
                        onClick={() => openRestockModal(item)}
                        className="text-xs px-2"
                      >
                        Restock
                      </Button>
                      <Button
                        variant="subtle"
                        onClick={() => openEditModal(item)}
                        className="text-xs px-2"
                      >
                        Edit
                      </Button>
                      <Button
                        variant="dangerOutline"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(item);
                        }}
                        className="text-xs px-2"
                      >
                        Hapus
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Paginasi */}
            <div className="px-4 py-3.5 border-t border-[#EEEEEE] bg-[#FAFAFD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#5F637A] tabular-nums">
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
                  className="px-3 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <span className="text-xs font-semibold text-[#131523] px-2 tabular-nums">
                  Halaman {pagination.page} / {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((prev) => Math.min(pagination.totalPages, prev + 1));
                  }}
                  className="px-3 text-xs"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Modal Tambah / Ubah Master Barang */}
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

      {/* Modal Stok Masuk Cepat */}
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
        title="Nonaktifkan Barang dari Katalog"
        maxWidth="max-w-[440px]"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Batal
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? "Memproses..." : "Ya, Nonaktifkan"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#374151]">
          {deleteError ? (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              {deleteError}
            </div>
          ) : null}

          <p>
            Apakah Anda yakin ingin menghapus <strong>{deleteTarget?.nama_barang}</strong> dari
            katalog aktif toko?
          </p>
          <p className="text-xs text-[#5F637A] bg-[#F8F9FC] border border-[#E5E7EB] rounded-lg p-3">
            Barang yang dinonaktifkan tidak akan muncul di katalog dan kasir, tetapi riwayat
            transaksi penjualan sebelumnya tetap tersimpan aman di laporan.
          </p>
        </div>
      </Modal>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Plus, Search, ShieldAlert } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import FeedbackBanner from "@/components/ui/FeedbackBanner";
import Modal from "@/components/ui/Modal";

export default function KategoriManagementClient() {
  const [kategoris, setKategoris] = useState([]);
  const [stats, setStats] = useState({
    totalKategori: 0,
    totalBarangTerkategori: 0,
    kategoriTerbanyak: null,
  });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  // State modal tambah / ubah kategori
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [namaKategori, setNamaKategori] = useState("");
  const [formError, setFormError] = useState("");
  const [savingForm, setSavingForm] = useState(false);

  // State modal konfirmasi hapus kategori
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchKategoris = useCallback(async (queryText) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const params = queryText ? `?search=${encodeURIComponent(queryText)}` : "";
      const res = await fetch(`/api/kategori${params}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.message || "Gagal memuat data kategori barang.");
        setLoading(false);
        return;
      }
      setKategoris(data.kategoris || []);
      setStats(
        data.stats || {
          totalKategori: 0,
          totalBarangTerkategori: 0,
          kategoriTerbanyak: null,
        }
      );
      setLoading(false);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server lokal.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : "";

    fetch(`/api/kategori${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat data kategori barang.");
        }
        setKategoris(data.kategoris || []);
        setStats(
          data.stats || {
            totalKategori: 0,
            totalBarangTerkategori: 0,
            kategoriTerbanyak: null,
          }
        );
        setErrorMessage("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setErrorMessage(err?.message || "Tidak dapat terhubung ke server lokal.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedSearch]);

  function openCreateModal() {
    setEditingItem(null);
    setNamaKategori("");
    setFormError("");
    setFormModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setNamaKategori(item.nama_kategori || "");
    setFormError("");
    setFormModalOpen(true);
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormError("");

    const trimmed = namaKategori.trim();
    if (trimmed.length < 2) {
      setFormError("Nama kategori wajib diisi minimal 2 karakter.");
      return;
    }
    if (trimmed.length > 100) {
      setFormError("Nama kategori maksimal 100 karakter.");
      return;
    }

    setSavingForm(true);
    try {
      const endpoint = editingItem ? `/api/kategori/${editingItem.id_kategori}` : "/api/kategori";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama_kategori: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.message || "Gagal menyimpan kategori barang.");
        setSavingForm(false);
        return;
      }

      setFormModalOpen(false);
      setSavingForm(false);
      setFeedback(
        editingItem
          ? `Kategori "${data.kategori?.nama_kategori || trimmed}" berhasil diperbarui.`
          : `Kategori "${data.kategori?.nama_kategori || trimmed}" berhasil ditambahkan.`
      );
      await fetchKategoris(debouncedSearch);
    } catch {
      setFormError("Gagal menghubungi server saat menyimpan kategori.");
      setSavingForm(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    setDeleting(true);

    try {
      const res = await fetch(`/api/kategori/${deleteTarget.id_kategori}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data?.message || "Gagal menghapus kategori barang.");
        setDeleting(false);
        return;
      }

      const deletedName = deleteTarget.nama_kategori;
      setDeleteTarget(null);
      setDeleting(false);
      setFeedback(`Kategori "${deletedName}" berhasil dihapus.`);
      await fetchKategoris(debouncedSearch);
    } catch {
      setDeleteError("Gagal menghubungi server saat menghapus kategori.");
      setDeleting(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />

      {/* 3 Kartu Metrik Kategori (Data Real DB) */}
      <section
        aria-label="Ringkasan Statistik Kategori Barang"
        className="grid grid-cols-1 sm:grid-cols-3 gap-5"
      >
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Total Kategori</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalKategori} Kategori
            </p>
          </div>
          <Badge tone="indigo" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            KAT
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Barang Terkategori</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalBarangTerkategori} Barang
            </p>
          </div>
          <Badge tone="green" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            SKU
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5F637A]">Kategori Terbanyak</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 truncate">
              {stats.kategoriTerbanyak ? stats.kategoriTerbanyak.nama_kategori : "Belum ada produk"}
            </p>
            {stats.kategoriTerbanyak ? (
              <p className="text-[11px] font-semibold text-[#9A4205] mt-1 tabular-nums">
                {stats.kategoriTerbanyak.jumlahProduk} barang terdaftar
              </p>
            ) : null}
          </div>
          <Badge tone="amber" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            TOP
          </Badge>
        </div>
      </section>

      {/* Toolbar Pencarian & Tambah Kategori */}
      <section className="bg-white rounded-[10px] border border-[#E5E7EB] p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="search-kategori" className="sr-only">
            Cari nama kategori barang
          </label>
          <Search
            className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="search-kategori"
            type="search"
            value={search}
            onChange={(e) => {
              setLoading(true);
              setSearch(e.target.value);
            }}
            placeholder="Cari nama kategori..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
        </div>

        <Button onClick={openCreateModal} className="w-full sm:w-auto px-5">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Kategori</span>
        </Button>
      </section>

      {/* Tabel Kategori Barang */}
      <section
        aria-label="Daftar Kategori Barang"
        className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden"
      >
        {loading ? (
          <LoadingState message="Memuat daftar kategori barang..." />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={() => fetchKategoris(debouncedSearch)} />
        ) : kategoris.length === 0 ? (
          <EmptyState
            title={
              debouncedSearch
                ? `Tidak ada kategori yang cocok dengan "${debouncedSearch}".`
                : "Belum ada kategori barang terdaftar."
            }
            description={
              debouncedSearch
                ? "Ubah kata kunci pencarian atau reset filter untuk melihat seluruh kategori."
                : "Tambahkan kategori produk untuk mengelompokkan barang dagangan Kedai Zia Mart."
            }
            actionLabel={debouncedSearch ? "Reset Pencarian" : "Tambah Kategori Baru"}
            actionVariant={debouncedSearch ? "secondary" : "primary"}
            onAction={() => {
              if (debouncedSearch) {
                setLoading(true);
                setSearch("");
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
                    <th className="py-3.5 px-5 w-16">No</th>
                    <th className="py-3.5 px-5">Nama Kategori</th>
                    <th className="py-3.5 px-5">Jumlah Barang Terkait</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F8] text-sm">
                  {kategoris.map((item, idx) => (
                    <tr key={item.id_kategori} className="hover:bg-[#FAFAFD]">
                      <td className="py-4 px-5 text-[#5F637A] tabular-nums">{idx + 1}</td>
                      <td className="py-4 px-5 font-bold text-[#131523] text-[15px]">
                        {item.nama_kategori}
                      </td>
                      <td className="py-4 px-5">
                        <Badge pill tone="indigo" className="tabular-nums">
                          {item.jumlahProduk} Barang
                        </Badge>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="subtle"
                            onClick={() => openEditModal(item)}
                            className="px-3.5 text-xs"
                          >
                            Edit
                          </Button>
                          <Button
                            variant="dangerOutline"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(item);
                            }}
                            className="px-3.5 text-xs"
                          >
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="md:hidden divide-y divide-[#E5E7EB]">
              {kategoris.map((item) => (
                <li key={item.id_kategori} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#131523]">{item.nama_kategori}</p>
                    <Badge pill tone="indigo" className="tabular-nums">
                      {item.jumlahProduk} Barang
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="subtle" onClick={() => openEditModal(item)} className="text-xs">
                      Edit
                    </Button>
                    <Button
                      variant="dangerOutline"
                      onClick={() => {
                        setDeleteError("");
                        setDeleteTarget(item);
                      }}
                      className="text-xs"
                    >
                      Hapus
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Modal Tambah / Ubah Kategori */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => !savingForm && setFormModalOpen(false)}
        title={editingItem ? "Ubah Kategori Barang" : "Tambah Kategori Baru"}
        maxWidth="max-w-[460px]"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormModalOpen(false)}
              disabled={savingForm}
            >
              Batal
            </Button>
            <Button type="submit" form="kategori-form" disabled={savingForm}>
              {savingForm
                ? "Menyimpan..."
                : editingItem
                ? "Simpan Perubahan"
                : "Simpan Kategori"}
            </Button>
          </>
        }
      >
        <form id="kategori-form" onSubmit={handleFormSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="nama-kategori" className="block text-xs font-bold text-[#374151] mb-1.5">
              Nama Kategori Produk *
            </label>
            <input
              id="nama-kategori"
              type="text"
              required
              maxLength={100}
              value={namaKategori}
              onChange={(e) => setNamaKategori(e.target.value)}
              placeholder="Contoh: Perlengkapan Mandi"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus Kategori */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus Kategori Barang"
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
              {deleting ? "Menghapus..." : "Konfirmasi Hapus"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#374151]">
          {deleteError ? (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
          ) : null}

          <p>
            Apakah Anda yakin ingin menghapus kategori{" "}
            <strong>{deleteTarget?.nama_kategori}</strong>?
          </p>
          {deleteTarget?.jumlahProduk > 0 ? (
            <p className="text-xs text-[#9A4205] bg-[#FFF7EB] border border-[#FCD9A8] rounded-lg p-3">
              Kategori ini masih terhubung dengan {deleteTarget.jumlahProduk} produk. Pindahkan
              produk ke kategori lain terlebih dahulu sebelum menghapus.
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

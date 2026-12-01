"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Plus, Search, ShieldAlert } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import FeedbackBanner from "@/components/ui/FeedbackBanner";
import Modal from "@/components/ui/Modal";

const EMPTY_FORM = {
  nama_supplier: "",
  no_telp: "",
  alamat: "",
  jenis_supplier: "Biasa",
};

export default function SupplierManagementClient() {
  const [suppliers, setSuppliers] = useState([]);
  const [stats, setStats] = useState({ totalMitra: 0, totalBiasa: 0, totalKonsinyasi: 0 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [jenisFilter, setJenisFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  // State modal tambah / ubah supplier
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [savingForm, setSavingForm] = useState(false);

  // State modal konfirmasi hapus supplier
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const buildQueryString = useCallback((queryText, jenisValue) => {
    const params = new URLSearchParams();
    if (queryText) params.set("search", queryText);
    if (jenisValue) params.set("jenis", jenisValue);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  }, []);

  const fetchSuppliers = useCallback(
    async (queryText, jenisValue) => {
      setLoading(true);
      setErrorMessage("");
      try {
        const res = await fetch(`/api/supplier${buildQueryString(queryText, jenisValue)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMessage(data?.message || "Gagal memuat data mitra supplier.");
          setLoading(false);
          return;
        }
        setSuppliers(data.suppliers || []);
        setStats(data.stats || { totalMitra: 0, totalBiasa: 0, totalKonsinyasi: 0 });
        setLoading(false);
      } catch {
        setErrorMessage("Tidak dapat terhubung ke server lokal.");
        setLoading(false);
      }
    },
    [buildQueryString]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/supplier${buildQueryString(debouncedSearch, jenisFilter)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat data mitra supplier.");
        }
        setSuppliers(data.suppliers || []);
        setStats(data.stats || { totalMitra: 0, totalBiasa: 0, totalKonsinyasi: 0 });
        setErrorMessage("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setErrorMessage(err?.message || "Tidak dapat terhubung ke server lokal.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [buildQueryString, debouncedSearch, jenisFilter]);

  function openCreateModal() {
    setEditingItem(null);
    setFormValues(EMPTY_FORM);
    setFormError("");
    setFormModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setFormValues({
      nama_supplier: item.nama_supplier || "",
      no_telp: item.no_telp || "",
      alamat: item.alamat || "",
      jenis_supplier: item.jenis_supplier === "Konsinyasi" ? "Konsinyasi" : "Biasa",
    });
    setFormError("");
    setFormModalOpen(true);
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormError("");

    const nama = formValues.nama_supplier.trim();
    const telp = formValues.no_telp.trim();
    const alamat = formValues.alamat.trim();
    const jenis = formValues.jenis_supplier;

    if (nama.length < 2) {
      setFormError("Nama supplier wajib diisi minimal 2 karakter.");
      return;
    }
    if (nama.length > 150) {
      setFormError("Nama supplier maksimal 150 karakter.");
      return;
    }
    if (telp.length > 20) {
      setFormError("Nomor telepon maksimal 20 karakter.");
      return;
    }
    if (jenis !== "Biasa" && jenis !== "Konsinyasi") {
      setFormError('Pilih jenis supplier: "Biasa" atau "Konsinyasi".');
      return;
    }

    setSavingForm(true);
    try {
      const endpoint = editingItem ? `/api/supplier/${editingItem.id_supplier}` : "/api/supplier";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_supplier: nama,
          no_telp: telp,
          alamat,
          jenis_supplier: jenis,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.message || "Gagal menyimpan data supplier.");
        setSavingForm(false);
        return;
      }

      setFormModalOpen(false);
      setSavingForm(false);
      setFeedback(
        editingItem
          ? `Data supplier "${data.supplier?.nama_supplier || nama}" berhasil diperbarui.`
          : `Mitra supplier "${data.supplier?.nama_supplier || nama}" berhasil ditambahkan.`
      );
      await fetchSuppliers(debouncedSearch, jenisFilter);
    } catch {
      setFormError("Gagal menghubungi server saat menyimpan supplier.");
      setSavingForm(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    setDeleting(true);

    try {
      const res = await fetch(`/api/supplier/${deleteTarget.id_supplier}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data?.message || "Gagal menghapus data supplier.");
        setDeleting(false);
        return;
      }

      const deletedName = deleteTarget.nama_supplier;
      setDeleteTarget(null);
      setDeleting(false);
      setFeedback(`Supplier "${deletedName}" berhasil dihapus.`);
      await fetchSuppliers(debouncedSearch, jenisFilter);
    } catch {
      setDeleteError("Gagal menghubungi server saat menghapus supplier.");
      setDeleting(false);
    }
  }

  const hasFilter = Boolean(debouncedSearch || jenisFilter);

  return (
    <div className="w-full space-y-5">
      <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />

      {/* 3 Banner Statistik Supplier (Data Real DB) */}
      <section
        aria-label="Ringkasan Statistik Mitra Supplier"
        className="grid grid-cols-1 sm:grid-cols-3 gap-5"
      >
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Total Rekanan Supplier</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalMitra} Mitra
            </p>
          </div>
          <Badge tone="indigo" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            MITRA
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Supplier Biasa (Distributor)</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalBiasa} Rekanan
            </p>
          </div>
          <Badge tone="green" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            DIST
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Mitra Konsinyasi (UMKM)</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalKonsinyasi} Produsen
            </p>
          </div>
          <Badge tone="amber" className="px-3 py-1.5 text-[11px] font-bold shrink-0">
            UMKM
          </Badge>
        </div>
      </section>

      {/* Toolbar Pencarian, Filter Tipe & Tambah Supplier */}
      <section className="bg-white rounded-[10px] border border-[#E5E7EB] p-3 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="search-supplier" className="sr-only">
              Cari nama supplier atau kontak
            </label>
            <Search
              className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="search-supplier"
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setSearch(e.target.value);
              }}
              placeholder="Cari nama supplier atau kontak..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div className="sm:w-56">
            <label htmlFor="filter-jenis-supplier" className="sr-only">
              Filter jenis supplier
            </label>
            <select
              id="filter-jenis-supplier"
              value={jenisFilter}
              onChange={(e) => {
                setLoading(true);
                setJenisFilter(e.target.value);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#F5F6FA] border border-[#E2E6F0] text-sm font-medium text-[#131523] focus:bg-white focus:border-[#4353C9]"
            >
              <option value="">Semua Jenis Supplier</option>
              <option value="Biasa">Biasa (Distributor)</option>
              <option value="Konsinyasi">Konsinyasi (UMKM)</option>
            </select>
          </div>
        </div>

        <Button onClick={openCreateModal} className="w-full lg:w-auto px-5 shrink-0">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Supplier</span>
        </Button>
      </section>

      {/* Tabel Daftar Mitra Supplier */}
      <section
        aria-label="Daftar Mitra Supplier"
        className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden"
      >
        {loading ? (
          <LoadingState message="Memuat daftar mitra supplier..." />
        ) : errorMessage ? (
          <ErrorState
            message={errorMessage}
            onRetry={() => fetchSuppliers(debouncedSearch, jenisFilter)}
          />
        ) : suppliers.length === 0 ? (
          <EmptyState
            title={
              hasFilter
                ? "Tidak ada mitra supplier yang sesuai dengan filter saat ini."
                : "Belum ada mitra supplier terdaftar."
            }
            description={
              hasFilter
                ? "Ubah kata kunci pencarian atau pilih semua jenis supplier untuk menampilkan seluruh mitra."
                : "Daftarkan distributor atau produsen titipan UMKM untuk memudahkan pendataan stok dan bagi hasil."
            }
            actionLabel={hasFilter ? "Reset Filter" : "Tambah Supplier Baru"}
            actionVariant={hasFilter ? "secondary" : "primary"}
            onAction={() => {
              if (hasFilter) {
                setLoading(true);
                setSearch("");
                setJenisFilter("");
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
                    <th className="py-3.5 px-5 w-14">No</th>
                    <th className="py-3.5 px-5">Nama Supplier / Mitra</th>
                    <th className="py-3.5 px-5">Jenis Supplier</th>
                    <th className="py-3.5 px-5">No. Telepon / Kontak</th>
                    <th className="py-3.5 px-5">Alamat Kantor / Toko</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F8] text-sm">
                  {suppliers.map((item, idx) => (
                    <tr key={item.id_supplier} className="hover:bg-[#FAFAFD]">
                      <td className="py-4 px-5 text-[#5F637A] tabular-nums">{idx + 1}</td>
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#131523]">{item.nama_supplier}</p>
                        {item.jumlahProduk > 0 ? (
                          <p className="text-xs text-[#5F637A] mt-0.5 tabular-nums">
                            {item.jumlahProduk} produk terhubung
                          </p>
                        ) : null}
                      </td>
                      <td className="py-4 px-5">
                        {item.jenis_supplier === "Konsinyasi" ? (
                          <Badge tone="dark">Konsinyasi (UMKM)</Badge>
                        ) : (
                          <Badge tone="green">Biasa (Distributor)</Badge>
                        )}
                      </td>
                      <td className="py-4 px-5 text-[#374151] tabular-nums whitespace-nowrap">
                        {item.no_telp || "-"}
                      </td>
                      <td className="py-4 px-5 text-[#5F637A] text-xs max-w-xs">
                        {item.alamat || "-"}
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
              {suppliers.map((item) => (
                <li key={item.id_supplier} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#131523]">{item.nama_supplier}</p>
                      <p className="text-xs text-[#5F637A] mt-0.5 tabular-nums">
                        Telp: {item.no_telp || "-"}
                      </p>
                    </div>
                    {item.jenis_supplier === "Konsinyasi" ? (
                      <Badge tone="dark">Konsinyasi (UMKM)</Badge>
                    ) : (
                      <Badge tone="green">Biasa (Distributor)</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#5F637A]">{item.alamat || "Alamat belum diisi"}</p>
                  {item.jumlahProduk > 0 ? (
                    <p className="text-xs font-medium text-[#4353C9] tabular-nums">
                      {item.jumlahProduk} produk terhubung
                    </p>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2 pt-1">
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

      {/* Modal Tambah / Ubah Supplier */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => !savingForm && setFormModalOpen(false)}
        title={editingItem ? "Ubah Data Supplier" : "Tambah Supplier Baru"}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormModalOpen(false)}
              disabled={savingForm}
            >
              Batal
            </Button>
            <Button type="submit" form="supplier-form" disabled={savingForm}>
              {savingForm
                ? "Menyimpan..."
                : editingItem
                ? "Simpan Perubahan"
                : "Simpan Supplier"}
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleFormSubmit} noValidate className="space-y-4">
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
            <label htmlFor="supplier-nama" className="block text-xs font-bold text-[#374151] mb-1.5">
              Nama Supplier / Mitra Perusahaan *
            </label>
            <input
              id="supplier-nama"
              type="text"
              required
              maxLength={150}
              value={formValues.nama_supplier}
              onChange={(e) =>
                setFormValues((prev) => ({ ...prev, nama_supplier: e.target.value }))
              }
              placeholder="Contoh: Dapur Mama Roti (UMKM Bu Sari)"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="supplier-telp" className="block text-xs font-bold text-[#374151] mb-1.5">
              No. Telepon / Kontak WhatsApp
            </label>
            <input
              id="supplier-telp"
              type="tel"
              maxLength={20}
              value={formValues.no_telp}
              onChange={(e) => setFormValues((prev) => ({ ...prev, no_telp: e.target.value }))}
              placeholder="Contoh: 081377889900"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="supplier-alamat" className="block text-xs font-bold text-[#374151] mb-1.5">
              Alamat Lengkap Kantor / Toko
            </label>
            <textarea
              id="supplier-alamat"
              rows={3}
              value={formValues.alamat}
              onChange={(e) => setFormValues((prev) => ({ ...prev, alamat: e.target.value }))}
              placeholder="Contoh: Jl. Belanti Indah No. 15, Padang Barat"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="supplier-jenis" className="block text-xs font-bold text-[#374151] mb-1.5">
              Jenis Hubungan Supplier *
            </label>
            <select
              id="supplier-jenis"
              value={formValues.jenis_supplier}
              onChange={(e) =>
                setFormValues((prev) => ({ ...prev, jenis_supplier: e.target.value }))
              }
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] focus:bg-white focus:border-[#4353C9]"
            >
              <option value="Biasa">Biasa (Distributor / Kulakan Toko)</option>
              <option value="Konsinyasi">Konsinyasi (Mitra Titip Jual Produk UMKM)</option>
            </select>
            {formValues.jenis_supplier === "Konsinyasi" ? (
              <p className="text-xs text-[#9A4205] bg-[#FFF7EB] border border-[#FCD9A8] rounded-lg p-3 mt-2">
                Produk dari mitra ini akan dicatat sebagai titipan konsinyasi. Setoran bagi hasil
                dihitung sesuai kuantitas riil produk yang terjual.
              </p>
            ) : null}
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus Supplier */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus Mitra Supplier"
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
            Apakah Anda yakin ingin menghapus supplier{" "}
            <strong>{deleteTarget?.nama_supplier}</strong>?
          </p>
          {deleteTarget?.jumlahProduk > 0 ? (
            <p className="text-xs text-[#9A4205] bg-[#FFF7EB] border border-[#FCD9A8] rounded-lg p-3">
              Supplier ini masih memasok {deleteTarget.jumlahProduk} produk di katalog. Alihkan
              supplier produk terkait terlebih dahulu sebelum menghapus.
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

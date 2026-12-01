"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

const EMPTY_FORM = {
  nama_lengkap: "",
  no_telp: "",
  username: "",
  password: "",
  confirmPassword: "",
};

export default function KasirManagementClient() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ kasirAktif: 0, totalAkun: 0, shiftBerjalan: 0 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  // State modal tambah/ubah akun
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [savingForm, setSavingForm] = useState(false);

  // State modal nonaktifkan/aktifkan akun
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchUsers = useCallback(async (queryText) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const params = queryText ? `?search=${encodeURIComponent(queryText)}` : "";
      const res = await fetch(`/api/users${params}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.message || "Gagal memuat data akun pengguna.");
        setLoading(false);
        return;
      }
      setUsers(data.users || []);
      setStats(data.stats || { kasirAktif: 0, totalAkun: 0, shiftBerjalan: 0 });
      setErrorMessage("");
      setLoading(false);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server lokal.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : "";

    fetch(`/api/users${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat data akun pengguna.");
        }
        setUsers(data.users || []);
        setStats(data.stats || { kasirAktif: 0, totalAkun: 0, shiftBerjalan: 0 });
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
    setEditingUser(null);
    setFormValues(EMPTY_FORM);
    setFormError("");
    setFormModalOpen(true);
  }

  function openEditModal(user) {
    setEditingUser(user);
    setFormValues({
      nama_lengkap: user.nama_lengkap || "",
      no_telp: user.no_telp || "",
      username: user.username || "",
      password: "",
      confirmPassword: "",
    });
    setFormError("");
    setFormModalOpen(true);
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormError("");

    const nama = formValues.nama_lengkap.trim();
    const uname = formValues.username.trim().toLowerCase();
    const pass = formValues.password;
    const confirm = formValues.confirmPassword;

    if (nama.length < 2) {
      setFormError("Nama lengkap minimal 2 karakter.");
      return;
    }

    if (!editingUser) {
      if (uname.length < 3 || !/^[a-z0-9_.-]+$/.test(uname)) {
        setFormError(
          "Username minimal 3 karakter dan hanya boleh huruf kecil, angka, titik, strip, atau underscore."
        );
        return;
      }
      if (pass.length < 6) {
        setFormError("Password kasir minimal 6 karakter.");
        return;
      }
      if (pass !== confirm) {
        setFormError("Konfirmasi password tidak cocok.");
        return;
      }
    } else if (pass.length > 0) {
      if (pass.length < 6) {
        setFormError("Password baru minimal 6 karakter.");
        return;
      }
      if (pass !== confirm) {
        setFormError("Konfirmasi password baru tidak cocok.");
        return;
      }
    }

    setSavingForm(true);
    try {
      const endpoint = editingUser ? `/api/users/${editingUser.id_user}` : "/api/users";
      const method = editingUser ? "PATCH" : "POST";
      const payload = editingUser
        ? {
            nama_lengkap: nama,
            no_telp: formValues.no_telp.trim(),
            ...(pass ? { password: pass } : {}),
          }
        : {
            nama_lengkap: nama,
            no_telp: formValues.no_telp.trim(),
            username: uname,
            password: pass,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.message || "Gagal menyimpan data akun.");
        setSavingForm(false);
        return;
      }

      setFormModalOpen(false);
      setSavingForm(false);
      setFeedback(
        editingUser
          ? `Data akun ${data.user?.nama_lengkap || ""} berhasil diperbarui.`
          : `Akun kasir ${data.user?.nama_lengkap || ""} berhasil didaftarkan.`
      );
      await fetchUsers(debouncedSearch);
    } catch {
      setFormError("Gagal menghubungi server saat menyimpan akun.");
      setSavingForm(false);
    }
  }

  async function handleConfirmToggleStatus() {
    if (!statusTarget) return;
    setStatusError("");
    setUpdatingStatus(true);
    const nextActive = !statusTarget.is_active;

    try {
      const res = await fetch(`/api/users/${statusTarget.id_user}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data?.message || "Gagal memperbarui status akun.");
        setUpdatingStatus(false);
        return;
      }

      setStatusTarget(null);
      setUpdatingStatus(false);
      setFeedback(
        nextActive
          ? `Akun ${data.user?.nama_lengkap || ""} diaktifkan kembali.`
          : `Akun ${data.user?.nama_lengkap || ""} telah dinonaktifkan.`
      );
      await fetchUsers(debouncedSearch);
    } catch {
      setStatusError("Gagal menghubungi server saat mengubah status akun.");
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#E8F5E9] border border-[#BBF7D0] text-[#166534] text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback("")}
            aria-label="Tutup pemberitahuan"
            className="inline-flex items-center justify-center w-11 h-11 rounded-md hover:bg-[#DCFCE7]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* 3 Stat Cards (Data Real DB) */}
      <section aria-label="Ringkasan Akun Pengguna" className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Kasir Aktif</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.kasirAktif} Kasir
            </p>
          </div>
          <Badge tone="green" className="px-3 py-1.5 text-[11px] font-bold">
            AKTIF
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Total Akun Terdaftar</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.totalAkun} Akun
            </p>
          </div>
          <Badge tone="indigo" className="px-3 py-1.5 text-[11px] font-bold">
            TOTAL
          </Badge>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5F637A]">Shift Berjalan</p>
            <p className="text-xl font-bold text-[#131523] mt-1.5 tabular-nums">
              {stats.shiftBerjalan} Shift
            </p>
          </div>
          <Badge tone="amber" className="px-3 py-1.5 text-[11px] font-bold">
            SHIFT
          </Badge>
        </div>
      </section>

      {/* Toolbar Pencarian & Tambah Kasir */}
      <section className="bg-white rounded-[10px] border border-[#E5E7EB] p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="search-kasir" className="sr-only">
            Cari nama kasir atau username
          </label>
          <Search
            className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="search-kasir"
            type="search"
            value={search}
            onChange={(e) => {
              setLoading(true);
              setSearch(e.target.value);
            }}
            placeholder="Cari nama kasir atau username..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
        </div>

        <Button onClick={openCreateModal} className="w-full sm:w-auto px-5">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Kasir</span>
        </Button>
      </section>

      {/* Tabel Daftar Akun */}
      <section
        aria-label="Daftar Akun Kasir dan Owner"
        className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden"
      >
        {loading ? (
          <div className="p-8 text-center space-y-2" role="status" aria-live="polite">
            <RefreshCw className="w-6 h-6 text-[#4353C9] animate-spin mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#5F637A]">Memuat daftar akun pengguna...</p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 text-center space-y-3" role="alert">
            <AlertCircle className="w-7 h-7 text-[#B91C1C] mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#131523]">{errorMessage}</p>
            <Button variant="secondary" onClick={() => fetchUsers(debouncedSearch)}>
              Coba Lagi
            </Button>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#131523]">
              {debouncedSearch
                ? `Tidak ada akun yang cocok dengan kata kunci "${debouncedSearch}".`
                : "Belum ada akun kasir terdaftar."}
            </p>
            <p className="text-xs text-[#5F637A]">
              {debouncedSearch
                ? "Ubah kata kunci pencarian atau reset filter untuk melihat semua akun."
                : "Daftarkan akun kasir baru agar petugas dapat masuk ke meja kasir."}
            </p>
            {debouncedSearch ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setLoading(true);
                  setSearch("");
                }}
              >
                Reset Pencarian
              </Button>
            ) : (
              <Button onClick={openCreateModal}>Tambah Kasir Baru</Button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEEEEE] bg-[#FAFAFD] text-xs font-bold text-[#5F637A]">
                    <th className="py-3.5 px-5 w-14">No</th>
                    <th className="py-3.5 px-5">Nama Lengkap</th>
                    <th className="py-3.5 px-5">Username</th>
                    <th className="py-3.5 px-5">No. Telepon / WA</th>
                    <th className="py-3.5 px-5">Role Sistem</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F8] text-sm">
                  {users.map((item, idx) => (
                    <tr key={item.id_user} className="hover:bg-[#FAFAFD]">
                      <td className="py-4 px-5 text-[#5F637A] tabular-nums">{idx + 1}</td>
                      <td className="py-4 px-5 font-bold text-[#131523]">
                        {item.nama_lengkap}
                      </td>
                      <td className="py-4 px-5 font-mono text-xs text-[#4353C9] font-semibold">
                        @{item.username}
                      </td>
                      <td className="py-4 px-5 text-[#374151] tabular-nums">
                        {item.no_telp || "-"}
                      </td>
                      <td className="py-4 px-5">
                        <Badge tone={item.role === "OWNER" ? "amber" : "indigo"}>
                          {item.role}
                        </Badge>
                      </td>
                      <td className="py-4 px-5">
                        {!item.is_active ? (
                          <Badge pill tone="red">
                            <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Nonaktif</span>
                          </Badge>
                        ) : item.sedang_shift ? (
                          <Badge pill tone="green">
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Aktif Bertugas</span>
                          </Badge>
                        ) : (
                          <Badge pill tone="green">
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Aktif</span>
                          </Badge>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          {item.role === "OWNER" ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F637A] px-2.5 py-2">
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Terkunci</span>
                            </span>
                          ) : (
                            <>
                              <Button
                                variant="subtle"
                                onClick={() => openEditModal(item)}
                                className="px-3.5 text-xs"
                              >
                                Edit
                              </Button>
                              <Button
                                variant={item.is_active ? "dangerOutline" : "secondary"}
                                onClick={() => {
                                  setStatusError("");
                                  setStatusTarget(item);
                                }}
                                className="px-3.5 text-xs"
                              >
                                {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="md:hidden divide-y divide-[#E5E7EB]">
              {users.map((item) => (
                <li key={item.id_user} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#131523]">{item.nama_lengkap}</p>
                      <p className="font-mono text-xs text-[#4353C9] font-semibold">
                        @{item.username}
                      </p>
                    </div>
                    <Badge tone={item.role === "OWNER" ? "amber" : "indigo"}>{item.role}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F637A]">
                    <span>Telp: {item.no_telp || "-"}</span>
                    {!item.is_active ? (
                      <Badge pill tone="red">Nonaktif</Badge>
                    ) : item.sedang_shift ? (
                      <Badge pill tone="green">Aktif Bertugas</Badge>
                    ) : (
                      <Badge pill tone="green">Aktif</Badge>
                    )}
                  </div>
                  {item.role !== "OWNER" ? (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button variant="subtle" onClick={() => openEditModal(item)} className="text-xs">
                        Edit
                      </Button>
                      <Button
                        variant={item.is_active ? "dangerOutline" : "secondary"}
                        onClick={() => {
                          setStatusError("");
                          setStatusTarget(item);
                        }}
                        className="text-xs"
                      >
                        {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5F637A] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Akun Master Owner (Terkunci)</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Modal Tambah / Edit Akun Kasir */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => !savingForm && setFormModalOpen(false)}
        title={editingUser ? "Ubah Data Akun Kasir" : "Tambah Akun Kasir Baru"}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormModalOpen(false)}
              disabled={savingForm}
            >
              Batal
            </Button>
            <Button type="submit" form="kasir-form" disabled={savingForm}>
              {savingForm
                ? "Menyimpan..."
                : editingUser
                ? "Simpan Perubahan"
                : "Simpan Kasir"}
            </Button>
          </>
        }
      >
        <form id="kasir-form" onSubmit={handleFormSubmit} noValidate className="space-y-4">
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
            <label htmlFor="kasir-nama" className="block text-xs font-bold text-[#374151] mb-1.5">
              Nama Lengkap Kasir *
            </label>
            <input
              id="kasir-nama"
              type="text"
              required
              value={formValues.nama_lengkap}
              onChange={(e) =>
                setFormValues((prev) => ({ ...prev, nama_lengkap: e.target.value }))
              }
              placeholder="Contoh: Siti Rahmawati"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="kasir-telp" className="block text-xs font-bold text-[#374151] mb-1.5">
              No. Telepon / WhatsApp
            </label>
            <input
              id="kasir-telp"
              type="tel"
              value={formValues.no_telp}
              onChange={(e) => setFormValues((prev) => ({ ...prev, no_telp: e.target.value }))}
              placeholder="Contoh: 081234567890"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="kasir-username" className="block text-xs font-bold text-[#374151] mb-1.5">
              Username Login *
            </label>
            <input
              id="kasir-username"
              type="text"
              required
              disabled={Boolean(editingUser)}
              value={formValues.username}
              onChange={(e) => setFormValues((prev) => ({ ...prev, username: e.target.value }))}
              placeholder="Contoh: kasir_siti"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm font-mono text-[#131523] placeholder:text-[#5F637A] disabled:bg-[#F3F4F6] disabled:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="kasir-password" className="block text-xs font-bold text-[#374151] mb-1.5">
              {editingUser ? "Password Baru (Opsional)" : "Password Akun *"}
            </label>
            <input
              id="kasir-password"
              type="password"
              required={!editingUser}
              value={formValues.password}
              onChange={(e) => setFormValues((prev) => ({ ...prev, password: e.target.value }))}
              placeholder={
                editingUser ? "Kosongkan jika tidak mengubah password" : "Minimal 6 karakter"
              }
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <label htmlFor="kasir-confirm" className="block text-xs font-bold text-[#374151] mb-1.5">
              {editingUser ? "Konfirmasi Password Baru" : "Konfirmasi Password *"}
            </label>
            <input
              id="kasir-confirm"
              type="password"
              required={!editingUser || formValues.password.length > 0}
              value={formValues.confirmPassword}
              onChange={(e) =>
                setFormValues((prev) => ({ ...prev, confirmPassword: e.target.value }))
              }
              placeholder="Ulangi password"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
            />
          </div>

          <div>
            <p className="block text-xs font-bold text-[#374151] mb-1.5">
              Role Hak Akses Sistem
            </p>
            <div className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] flex items-center justify-between gap-2">
              <span className="font-medium">KASIR (Akses Kasir POS &amp; Transaksi)</span>
              <Badge tone="indigo">KASIR</Badge>
            </div>
            <p className="text-xs text-[#5F637A] mt-1.5">
              Akun kasir dapat melayani transaksi penjualan, buka/tutup shift, dan catat stok masuk harian tanpa akses ke harga modal maupun laporan laba.
            </p>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Nonaktifkan / Aktifkan Akun */}
      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={() => !updatingStatus && setStatusTarget(null)}
        title={statusTarget?.is_active ? "Nonaktifkan Akun Kasir" : "Aktifkan Akun Kasir"}
        maxWidth="max-w-[440px]"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setStatusTarget(null)}
              disabled={updatingStatus}
            >
              Batal
            </Button>
            <Button
              variant={statusTarget?.is_active ? "danger" : "primary"}
              onClick={handleConfirmToggleStatus}
              disabled={updatingStatus}
            >
              {updatingStatus
                ? "Memproses..."
                : statusTarget?.is_active
                ? "Konfirmasi Nonaktifkan"
                : "Aktifkan Akun"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#374151]">
          {statusError ? (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{statusError}</span>
            </div>
          ) : null}

          <p>
            {statusTarget?.is_active ? (
              <>
                Akun <strong>{statusTarget?.nama_lengkap}</strong> (@{statusTarget?.username}) akan
                dinonaktifkan dan tidak bisa masuk ke meja kasir. Riwayat transaksi terdahulu tetap
                tersimpan aman.
              </>
            ) : (
              <>
                Aktifkan kembali akun <strong>{statusTarget?.nama_lengkap}</strong> (@
                {statusTarget?.username}) agar dapat masuk ke antarmuka kasir?
              </>
            )}
          </p>
        </div>
      </Modal>
    </div>
  );
}

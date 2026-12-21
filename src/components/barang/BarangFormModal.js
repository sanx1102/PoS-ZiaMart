"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Barcode } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { formatRupiah, handleIntegerKeyDown, sanitizeIntegerInput } from "@/lib/utils";

const SATUAN_SUGGESTIONS = [
  "Pcs",
  "Btl",
  "Pack",
  "Sachet",
  "Kg",
  "Karung",
  "Bungkus",
  "Pouch",
  "Dus",
  "Renteng",
  "Kaleng",
];

function toDateInputValue(isoString) {
  if (!isoString) return "";
  return String(isoString).slice(0, 10);
}

function parseCentsFromNumericInput(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [wholePart, fracPart = ""] = trimmed.split(".");
  const paddedFrac = (fracPart + "00").slice(0, 2);
  return BigInt(wholePart) * 100n + BigInt(paddedFrac);
}

function formatStoredPrice(value) {
  if (value === undefined || value === null || value === "") return "";
  return sanitizeIntegerInput(String(value).split(".")[0]);
}

function createInitialForm(editingItem, kategoris, suppliers) {
  if (editingItem) {
    return {
      barcode: editingItem.barcode || "",
      nama_barang: editingItem.nama_barang || "",
      id_kategori: String(editingItem.id_kategori || ""),
      id_supplier: String(editingItem.id_supplier || ""),
      satuan: editingItem.satuan || "Pcs",
      harga_modal: formatStoredPrice(editingItem.harga_modal),
      harga_jual: formatStoredPrice(editingItem.harga_jual),
      stok: sanitizeIntegerInput(editingItem.stok ?? "0") || "0",
      stok_minimum: sanitizeIntegerInput(editingItem.stok_minimum ?? "5") || "0",
      tanggal_kadaluarsa: toDateInputValue(editingItem.tanggal_kadaluarsa),
    };
  }

  return {
    barcode: "",
    nama_barang: "",
    id_kategori: kategoris[0] ? String(kategoris[0].id_kategori) : "",
    id_supplier: suppliers[0] ? String(suppliers[0].id_supplier) : "",
    satuan: "Pcs",
    harga_modal: "",
    harga_jual: "",
    stok: "0",
    stok_minimum: "5",
    tanggal_kadaluarsa: "",
  };
}

function BarangFormFields({
  values,
  editingItem,
  kategoris,
  suppliers,
  activeError,
  onUpdateField,
  onSubmitForm,
}) {
  const namaInputRef = useRef(null);

  const selectedSupplier = suppliers.find(
    (s) => String(s.id_supplier) === String(values.id_supplier)
  );
  const isKonsinyasi = selectedSupplier?.jenis_supplier === "Konsinyasi";

  const modalCents = parseCentsFromNumericInput(values.harga_modal);
  const jualCents = parseCentsFromNumericInput(values.harga_jual);
  const isHargaJualDiBawahModal =
    modalCents !== null && jualCents !== null && jualCents < modalCents;

  const missingPrerequisites = kategoris.length === 0 || suppliers.length === 0;

  return (
    <form id="barang-form" onSubmit={onSubmitForm} noValidate className="space-y-4">
      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      {missingPrerequisites ? (
        <div
          role="alert"
          className="p-3 rounded-lg bg-[#FFF7EB] border border-[#FCD9A8] text-[#9A4205] text-xs space-y-2"
        >
          <p className="font-semibold">
            Kategori dan supplier wajib tersedia sebelum menambahkan barang baru.
          </p>
          <div className="flex flex-wrap gap-3">
            {kategoris.length === 0 ? (
              <Link href="/dashboard/kategori" className="font-bold underline">
                Tambah Kategori Barang
              </Link>
            ) : null}
            {suppliers.length === 0 ? (
              <Link href="/dashboard/supplier" className="font-bold underline">
                Tambah Mitra Supplier
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div>
        <label htmlFor="barang-barcode" className="block text-xs font-bold text-[#374151] mb-1.5">
          Kode Barcode Produk (Opsional)
        </label>
        <div className="relative">
          <Barcode
            className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="barang-barcode"
            type="text"
            maxLength={100}
            value={values.barcode}
            onChange={(e) => onUpdateField("barcode", e.target.value)}
            onKeyDown={(e) => {
              // Cegah karakter Enter dari USB barcode scanner memicu submit form prematur.
              if (e.key === "Enter") {
                e.preventDefault();
                namaInputRef.current?.focus();
              }
            }}
            placeholder="Scan atau ketik kode barcode produk..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm font-mono text-[#131523] placeholder:font-sans placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
        </div>
        <p className="text-[11px] text-[#5F637A] mt-1">
          Kosongkan jika produk belum memiliki barcode. Pemindaian dengan scanner USB otomatis
          berpindah ke nama barang.
        </p>
      </div>

      <div>
        <label htmlFor="barang-nama" className="block text-xs font-bold text-[#374151] mb-1.5">
          Nama Barang / Produk *
        </label>
        <input
          ref={namaInputRef}
          id="barang-nama"
          type="text"
          required
          maxLength={200}
          value={values.nama_barang}
          onChange={(e) => onUpdateField("nama_barang", e.target.value)}
          placeholder="Contoh: Indomie Goreng Special 85g"
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="barang-kategori" className="block text-xs font-bold text-[#374151] mb-1.5">
            Kategori Produk *
          </label>
          <select
            id="barang-kategori"
            value={values.id_kategori}
            onChange={(e) => onUpdateField("id_kategori", e.target.value)}
            disabled={kategoris.length === 0}
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] focus:bg-white focus:border-[#4353C9]"
          >
            {kategoris.length === 0 ? (
              <option value="">Belum ada kategori</option>
            ) : (
              kategoris.map((kat) => (
                <option key={kat.id_kategori} value={kat.id_kategori}>
                  {kat.nama_kategori}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label htmlFor="barang-supplier" className="block text-xs font-bold text-[#374151] mb-1.5">
            Supplier Mitra *
          </label>
          <select
            id="barang-supplier"
            value={values.id_supplier}
            onChange={(e) => onUpdateField("id_supplier", e.target.value)}
            disabled={suppliers.length === 0}
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] focus:bg-white focus:border-[#4353C9]"
          >
            {suppliers.length === 0 ? (
              <option value="">Belum ada supplier</option>
            ) : (
              suppliers.map((sup) => (
                <option key={sup.id_supplier} value={sup.id_supplier}>
                  {sup.nama_supplier}
                  {sup.jenis_supplier === "Konsinyasi" ? " (Konsinyasi)" : ""}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {isKonsinyasi ? (
        <div className="rounded-lg bg-[#FFF7EB] border border-[#FCD9A8] border-l-4 border-l-[#9A4205] p-3 text-xs space-y-1">
          <p className="font-bold text-[#9A4205]">Keterangan Sistem Konsinyasi</p>
          <p className="text-[#374151]">
            Karena supplier bertipe Konsinyasi, barang ini otomatis berlabel Konsinyasi dan
            setorannya dihitung berdasarkan kuantitas terjual.
          </p>
        </div>
      ) : null}

      <div>
        <label htmlFor="barang-satuan" className="block text-xs font-bold text-[#374151] mb-1.5">
          Satuan Barang (Pcs, Kg, Btl, Pack, dll.) *
        </label>
        <input
          id="barang-satuan"
          type="text"
          list="satuan-barang-options"
          required
          maxLength={50}
          value={values.satuan}
          onChange={(e) => onUpdateField("satuan", e.target.value)}
          placeholder="Pilih atau ketik satuan (misal: Pcs)"
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
        />
        <datalist id="satuan-barang-options">
          {SATUAN_SUGGESTIONS.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="barang-harga-modal"
            className="block text-xs font-bold text-[#374151] mb-1.5"
          >
            Harga Modal / Beli (Rp) *
          </label>
          <input
            id="barang-harga-modal"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            value={values.harga_modal}
            onKeyDown={handleIntegerKeyDown}
            onChange={(e) => onUpdateField("harga_modal", sanitizeIntegerInput(e.target.value))}
            placeholder="Contoh: 2800"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm tabular-nums text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
          {modalCents !== null ? (
            <p className="text-[11px] text-[#5F637A] mt-1 tabular-nums">
              {formatRupiah(Number(values.harga_modal))}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="barang-harga-jual"
            className="block text-xs font-bold text-[#374151] mb-1.5"
          >
            Harga Jual Kasir (Rp) *
          </label>
          <input
            id="barang-harga-jual"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            value={values.harga_jual}
            onKeyDown={handleIntegerKeyDown}
            onChange={(e) => onUpdateField("harga_jual", sanitizeIntegerInput(e.target.value))}
            placeholder="Contoh: 3500"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm font-semibold tabular-nums text-[#4353C9] placeholder:font-normal placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
          {jualCents !== null ? (
            <p
              className={`text-[11px] mt-1 tabular-nums ${
                isHargaJualDiBawahModal ? "text-[#B91C1C] font-semibold" : "text-[#5F637A]"
              }`}
            >
              {formatRupiah(Number(values.harga_jual))}
              {isHargaJualDiBawahModal ? " (Di bawah harga modal)" : ""}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="barang-stok" className="block text-xs font-bold text-[#374151] mb-1.5">
            {editingItem ? "Jumlah Stok Saat Ini *" : "Jumlah Stok Awal *"}
          </label>
          <input
            id="barang-stok"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            value={values.stok}
            onKeyDown={handleIntegerKeyDown}
            onChange={(e) => onUpdateField("stok", sanitizeIntegerInput(e.target.value))}
            placeholder="0"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm tabular-nums text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
        </div>

        <div>
          <label htmlFor="barang-stok-min" className="block text-xs font-bold text-[#374151] mb-1.5">
            Batas Min. Stok (Peringatan)
          </label>
          <input
            id="barang-stok-min"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={values.stok_minimum}
            onKeyDown={handleIntegerKeyDown}
            onChange={(e) => onUpdateField("stok_minimum", sanitizeIntegerInput(e.target.value))}
            placeholder="5"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm font-semibold tabular-nums text-[#B91C1C] placeholder:font-normal placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="barang-kadaluarsa"
          className="block text-xs font-bold text-[#374151] mb-1.5"
        >
          Tanggal Kadaluarsa (Opsional)
        </label>
        <input
          id="barang-kadaluarsa"
          type="date"
          value={values.tanggal_kadaluarsa}
          onChange={(e) => onUpdateField("tanggal_kadaluarsa", e.target.value)}
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] focus:bg-white focus:border-[#4353C9]"
        />
      </div>
    </form>
  );
}

// Menyimpan state form selama sesi modal terbuka agar "Periksa Kembali" tidak me-reset input.
function BarangFormSession({ editingItem, kategoris, suppliers, onClose, onSaved }) {
  const [values, setValues] = useState(() =>
    createInitialForm(editingItem, kategoris, suppliers)
  );
  const [validationError, setValidationError] = useState("");
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmLowPriceOpen, setConfirmLowPriceOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);

  const missingPrerequisites = kategoris.length === 0 || suppliers.length === 0;

  function updateField(field, nextValue) {
    if (validationError) setValidationError("");
    if (serverError) setServerError("");
    setValues((prev) => ({ ...prev, [field]: nextValue }));
  }

  function handleClose() {
    if (saving) return;
    onClose?.();
  }

  async function submitPayload(payload) {
    setSaving(true);
    setServerError("");

    try {
      const endpoint = editingItem ? `/api/barang/${editingItem.id_barang}` : "/api/barang";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data?.message || "Gagal menyimpan data barang.");
        setSaving(false);
        setConfirmLowPriceOpen(false);
        return;
      }

      setSaving(false);
      onSaved?.(
        data?.barang,
        editingItem
          ? `Data barang "${data?.barang?.nama_barang || payload.nama_barang}" berhasil diperbarui.`
          : `Barang "${data?.barang?.nama_barang || payload.nama_barang}" berhasil ditambahkan.`
      );
    } catch {
      setServerError("Gagal menghubungi server saat menyimpan data barang.");
      setSaving(false);
      setConfirmLowPriceOpen(false);
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setValidationError("");
    setServerError("");

    const barcodeTrimmed = values.barcode.trim();
    const namaTrimmed = values.nama_barang.trim();
    const satuanTrimmed = values.satuan.trim();

    if (barcodeTrimmed.length > 100) {
      setValidationError("Kode barcode maksimal 100 karakter.");
      return;
    }
    if (namaTrimmed.length < 2) {
      setValidationError("Nama barang wajib diisi minimal 2 karakter.");
      return;
    }
    if (namaTrimmed.length > 200) {
      setValidationError("Nama barang maksimal 200 karakter.");
      return;
    }
    if (!values.id_kategori) {
      setValidationError("Pilih kategori produk terlebih dahulu.");
      return;
    }
    if (!values.id_supplier) {
      setValidationError("Pilih supplier mitra terlebih dahulu.");
      return;
    }
    if (!satuanTrimmed) {
      setValidationError("Satuan barang wajib diisi (misalnya: Pcs, Btl, Kg).");
      return;
    }
    if (satuanTrimmed.length > 50) {
      setValidationError("Satuan barang maksimal 50 karakter.");
      return;
    }

    const hargaModalCents = parseCentsFromNumericInput(values.harga_modal);
    if (hargaModalCents === null) {
      setValidationError("Harga modal wajib diisi angka non-negatif yang valid.");
      return;
    }

    const hargaJualCents = parseCentsFromNumericInput(values.harga_jual);
    if (hargaJualCents === null) {
      setValidationError("Harga jual wajib diisi angka non-negatif yang valid.");
      return;
    }

    const stokTrimmed = values.stok.trim();
    if (!/^\d+$/.test(stokTrimmed)) {
      setValidationError("Jumlah stok harus berupa bilangan bulat non-negatif.");
      return;
    }

    const stokMinTrimmed = values.stok_minimum.trim();
    if (!/^\d+$/.test(stokMinTrimmed)) {
      setValidationError("Batas minimum stok harus berupa bilangan bulat non-negatif.");
      return;
    }

    const payload = {
      barcode: barcodeTrimmed || null,
      nama_barang: namaTrimmed,
      id_kategori: Number(values.id_kategori),
      id_supplier: Number(values.id_supplier),
      satuan: satuanTrimmed,
      harga_modal: values.harga_modal.trim(),
      harga_jual: values.harga_jual.trim(),
      stok: Number.parseInt(stokTrimmed, 10),
      stok_minimum: Number.parseInt(stokMinTrimmed, 10),
      tanggal_kadaluarsa: values.tanggal_kadaluarsa.trim() || null,
    };

    // UC-O-02 alur 4b: tampilkan konfirmasi eksplisit jika harga jual < harga modal.
    if (hargaJualCents < hargaModalCents) {
      setPendingPayload(payload);
      setConfirmLowPriceOpen(true);
      return;
    }

    await submitPayload(payload);
  }

  return (
    <>
      <Modal
        isOpen={!confirmLowPriceOpen}
        onClose={handleClose}
        title={editingItem ? "Ubah Data Barang" : "Tambah Data Barang Baru"}
        maxWidth="max-w-[560px]"
        footer={
          <>
            <Button variant="secondary" onClick={handleClose} disabled={saving}>
              Batal
            </Button>
            <Button
              type="submit"
              form="barang-form"
              disabled={saving || missingPrerequisites}
            >
              {saving
                ? "Menyimpan..."
                : editingItem
                ? "Simpan Perubahan"
                : "Simpan Barang"}
            </Button>
          </>
        }
      >
        <BarangFormFields
          values={values}
          editingItem={editingItem}
          kategoris={kategoris}
          suppliers={suppliers}
          activeError={validationError || serverError}
          onUpdateField={updateField}
          onSubmitForm={handleFormSubmit}
        />
      </Modal>

      {/* Dialog Peringatan Harga Jual di Bawah Harga Modal (UC-O-02 alur 4b) */}
      <Modal
        isOpen={confirmLowPriceOpen}
        onClose={() => !saving && setConfirmLowPriceOpen(false)}
        title="Konfirmasi Harga Jual"
        maxWidth="max-w-[460px]"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmLowPriceOpen(false)}
              disabled={saving}
            >
              Periksa Kembali
            </Button>
            <Button
              variant="danger"
              onClick={() => pendingPayload && submitPayload(pendingPayload)}
              disabled={saving}
            >
              {saving ? "Menyimpan..." : "Ya, Tetap Simpan"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#374151]">
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FFF7EB] border border-[#FCD9A8] text-[#9A4205]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-sm">Harga jual lebih rendah dari harga modal</p>
              <p>
                Harga jual ({formatRupiah(Number(pendingPayload?.harga_jual || 0))}) berada di bawah
                harga modal ({formatRupiah(Number(pendingPayload?.harga_modal || 0))}). Penjualan
                produk ini akan menghasilkan margin negatif.
              </p>
            </div>
          </div>
          <p className="text-sm text-[#374151]">
            Apakah Anda yakin tetap ingin menyimpan data barang{" "}
            <strong>{pendingPayload?.nama_barang}</strong> dengan harga tersebut?
          </p>
        </div>
      </Modal>
    </>
  );
}

export default function BarangFormModal({
  isOpen,
  sessionKey,
  onClose,
  editingItem,
  kategoris,
  suppliers,
  onSaved,
}) {
  if (!isOpen) return null;

  return (
    <BarangFormSession
      key={sessionKey}
      editingItem={editingItem}
      kategoris={kategoris}
      suppliers={suppliers}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

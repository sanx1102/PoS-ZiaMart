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

const LABEL_CLASS = "block text-xs font-medium text-gray-700 mb-1.5";
const INPUT_BASE_CLASS =
  "w-full h-11 sm:h-10 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 font-normal placeholder:text-[#5F637A] focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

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
    <form id="barang-form" onSubmit={onSubmitForm} noValidate className="space-y-3.5">
      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      {missingPrerequisites ? (
        <div
          role="alert"
          className="px-3 py-2.5 rounded-lg bg-[#FFF7EB] border border-[#FCD9A8] text-[#9A4205] text-xs space-y-1.5"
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

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-4 gap-y-3.5">
        {/* Baris 1: Barcode (5) + Nama Barang (7) */}
        <div className="sm:col-span-5">
          <label htmlFor="barang-barcode" className={LABEL_CLASS}>
            Barcode
          </label>
          <div className="relative">
            <Barcode
              className="w-4 h-4 text-[#5F637A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
              placeholder="Scan atau ketik kode"
              className={`${INPUT_BASE_CLASS} pl-9 font-mono placeholder:font-sans`}
            />
          </div>
        </div>

        <div className="sm:col-span-7">
          <label htmlFor="barang-nama" className={LABEL_CLASS}>
            Nama Barang *
          </label>
          <input
            ref={namaInputRef}
            id="barang-nama"
            type="text"
            required
            maxLength={200}
            value={values.nama_barang}
            onChange={(e) => onUpdateField("nama_barang", e.target.value)}
            placeholder="Indomie Goreng 85g"
            className={INPUT_BASE_CLASS}
          />
        </div>

        {/* Baris 2: Kategori (4) + Supplier (5) + Satuan (3) */}
        <div className="sm:col-span-4">
          <label htmlFor="barang-kategori" className={LABEL_CLASS}>
            Kategori *
          </label>
          <select
            id="barang-kategori"
            value={values.id_kategori}
            onChange={(e) => onUpdateField("id_kategori", e.target.value)}
            disabled={kategoris.length === 0}
            className={INPUT_BASE_CLASS}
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

        <div className="sm:col-span-5">
          <label htmlFor="barang-supplier" className={LABEL_CLASS}>
            Supplier *
          </label>
          <select
            id="barang-supplier"
            value={values.id_supplier}
            onChange={(e) => onUpdateField("id_supplier", e.target.value)}
            disabled={suppliers.length === 0}
            className={INPUT_BASE_CLASS}
          >
            {suppliers.length === 0 ? (
              <option value="">Belum ada supplier</option>
            ) : (
              suppliers.map((sup) => {
                const alreadyLabeled = sup.nama_supplier.toLowerCase().includes("konsinyasi");
                return (
                  <option key={sup.id_supplier} value={sup.id_supplier}>
                    {sup.nama_supplier}
                    {sup.jenis_supplier === "Konsinyasi" && !alreadyLabeled
                      ? " (Konsinyasi)"
                      : ""}
                  </option>
                );
              })
            )}
          </select>
          {isKonsinyasi ? (
            <p className="mt-1 text-xs text-amber-700 leading-snug">
              Produk konsinyasi: setoran dihitung otomatis dari item terjual.
            </p>
          ) : null}
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="barang-satuan" className={LABEL_CLASS}>
            Satuan *
          </label>
          <input
            id="barang-satuan"
            type="text"
            list="satuan-barang-options"
            required
            maxLength={50}
            value={values.satuan}
            onChange={(e) => onUpdateField("satuan", e.target.value)}
            placeholder="Pcs, Kg, Btl"
            className={INPUT_BASE_CLASS}
          />
          <datalist id="satuan-barang-options">
            {SATUAN_SUGGESTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>

        {/* Baris 3: Harga Modal (6) + Harga Jual (6) */}
        <div className="sm:col-span-6">
          <label htmlFor="barang-harga-modal" className={LABEL_CLASS}>
            Harga Modal *
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-500"
              aria-hidden="true"
            >
              Rp
            </span>
            <input
              id="barang-harga-modal"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              value={values.harga_modal}
              onKeyDown={handleIntegerKeyDown}
              onChange={(e) => onUpdateField("harga_modal", sanitizeIntegerInput(e.target.value))}
              placeholder="0"
              className={`${INPUT_BASE_CLASS} pl-9 tabular-nums`}
            />
          </div>
        </div>

        <div className="sm:col-span-6">
          <label htmlFor="barang-harga-jual" className={LABEL_CLASS}>
            Harga Jual *
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-500"
              aria-hidden="true"
            >
              Rp
            </span>
            <input
              id="barang-harga-jual"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              value={values.harga_jual}
              onKeyDown={handleIntegerKeyDown}
              onChange={(e) => onUpdateField("harga_jual", sanitizeIntegerInput(e.target.value))}
              placeholder="0"
              className={`${INPUT_BASE_CLASS} pl-9 tabular-nums`}
            />
          </div>
          <p
            aria-live="polite"
            className="mt-1 min-h-[16px] text-xs text-red-600 leading-tight"
          >
            {isHargaJualDiBawahModal ? "Harga jual berada di bawah harga modal." : ""}
          </p>
        </div>

        {/* Baris 4: Stok Awal/Saat Ini (4) + Stok Minimum (4) + Kadaluarsa (4) */}
        <div className="sm:col-span-4">
          <label htmlFor="barang-stok" className={LABEL_CLASS}>
            {editingItem ? "Stok Saat Ini *" : "Stok Awal *"}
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
            className={`${INPUT_BASE_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="barang-stok-min" className={LABEL_CLASS}>
            Stok Minimum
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
            className={`${INPUT_BASE_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="barang-kadaluarsa" className={LABEL_CLASS}>
            Kadaluarsa
          </label>
          <input
            id="barang-kadaluarsa"
            type="date"
            value={values.tanggal_kadaluarsa}
            onChange={(e) => onUpdateField("tanggal_kadaluarsa", e.target.value)}
            className={INPUT_BASE_CLASS}
          />
        </div>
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
      setValidationError("Stok minimum harus berupa bilangan bulat non-negatif.");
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
        title={editingItem ? "Edit Barang" : "Tambah Barang"}
        maxWidth="max-w-2xl"
        headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
        bodyClassName="px-6 py-4"
        footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={handleClose}
              disabled={saving}
              className="min-h-0 h-11 sm:h-10 px-4"
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="barang-form"
              disabled={saving || missingPrerequisites}
              className="min-h-0 h-11 sm:h-10 px-5"
            >
              {saving ? "Menyimpan..." : "Simpan"}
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
              className="min-h-0 h-11 sm:h-10 px-4"
            >
              Periksa Kembali
            </Button>
            <Button
              variant="danger"
              onClick={() => pendingPayload && submitPayload(pendingPayload)}
              disabled={saving}
              className="min-h-0 h-11 sm:h-10 px-4"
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

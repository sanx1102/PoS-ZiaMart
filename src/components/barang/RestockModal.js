"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Search } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { handleIntegerKeyDown, sanitizeIntegerInput } from "@/lib/utils";

const QUICK_QTY_STEPS = [5, 10, 20, 50];

const LABEL_CLASS = "block text-xs font-medium text-gray-700 mb-1.5";
const INPUT_BASE_CLASS =
  "w-full h-11 sm:h-10 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 font-normal placeholder:text-[#5F637A] focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

function RestockFormFields({
  initialItem,
  submitting,
  serverError,
  onClearServerError,
  onReadyStateChange,
  onSubmitRestock,
}) {
  const [options, setOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(!initialItem);
  const [optionsError, setOptionsError] = useState("");
  const [searchItem, setSearchItem] = useState("");
  const [selectedId, setSelectedId] = useState(
    initialItem ? String(initialItem.id_barang) : ""
  );
  const [qtyMasuk, setQtyMasuk] = useState("1");
  const [validationError, setValidationError] = useState("");
  const qtyInputRef = useRef(null);

  useEffect(() => {
    if (initialItem) {
      onReadyStateChange?.(true);
      return undefined;
    }

    const controller = new AbortController();
    onReadyStateChange?.(false);

    fetch("/api/barang?limit=100", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat daftar produk untuk restock.");
        }
        const items = data?.barangs || [];
        setOptions(items);
        setSelectedId(items[0] ? String(items[0].id_barang) : "");
        setLoadingOptions(false);
        onReadyStateChange?.(items.length > 0);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setOptionsError(err?.message || "Gagal memuat daftar produk.");
        setLoadingOptions(false);
        onReadyStateChange?.(false);
      });

    return () => controller.abort();
  }, [initialItem, onReadyStateChange]);

  const filteredOptions = initialItem
    ? [initialItem]
    : options.filter((item) => {
        const q = searchItem.trim().toLowerCase();
        if (!q) return true;
        return (
          item.nama_barang.toLowerCase().includes(q) ||
          (item.barcode && item.barcode.toLowerCase().includes(q))
        );
      });

  const activeItem =
    initialItem || options.find((item) => String(item.id_barang) === String(selectedId)) || null;

  const parsedQty = /^\d+$/.test(qtyMasuk.trim()) ? Number.parseInt(qtyMasuk.trim(), 10) : 0;
  const estimasiStokAkhir = activeItem ? activeItem.stok + (parsedQty > 0 ? parsedQty : 0) : 0;
  const stillLowAfterRestock = activeItem
    ? estimasiStokAkhir <= activeItem.stok_minimum
    : false;

  function handleQuickAdd(amount) {
    if (validationError) setValidationError("");
    if (serverError) onClearServerError?.();
    const current = /^\d+$/.test(qtyMasuk.trim()) ? Number.parseInt(qtyMasuk.trim(), 10) : 0;
    setQtyMasuk(String(current + amount));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setValidationError("");

    if (!activeItem) {
      setValidationError("Pilih barang yang akan ditambah stoknya terlebih dahulu.");
      return;
    }

    const trimmedQty = qtyMasuk.trim();
    if (!/^\d+$/.test(trimmedQty) || Number.parseInt(trimmedQty, 10) <= 0) {
      setValidationError("Jumlah stok masuk harus berupa bilangan bulat lebih dari 0.");
      return;
    }

    onSubmitRestock(activeItem, Number.parseInt(trimmedQty, 10));
  }

  const activeError = validationError || serverError || optionsError;

  return (
    <form id="restock-form" onSubmit={handleSubmit} noValidate className="space-y-3.5">
      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      {!initialItem ? (
        <div className="space-y-3">
          <div>
            <label htmlFor="restock-search" className={LABEL_CLASS}>
              Cari Barang
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5F637A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="restock-search"
                type="search"
                value={searchItem}
                onChange={(e) => {
                  const nextQuery = e.target.value;
                  setSearchItem(nextQuery);
                  const q = nextQuery.trim().toLowerCase();
                  const exactMatch = options.find(
                    (item) => item.barcode && item.barcode.toLowerCase() === q
                  );
                  const firstMatch =
                    exactMatch ||
                    options.find(
                      (item) =>
                        !q ||
                        item.nama_barang.toLowerCase().includes(q) ||
                        (item.barcode && item.barcode.toLowerCase().includes(q))
                    );
                  if (firstMatch) {
                    setSelectedId(String(firstMatch.id_barang));
                    onReadyStateChange?.(true);
                  } else {
                    setSelectedId("");
                    onReadyStateChange?.(false);
                  }
                }}
                onKeyDown={(e) => {
                  // Cegah karakter Enter dari USB barcode scanner men-submit form prematur.
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (activeItem) {
                      qtyInputRef.current?.focus();
                    }
                  }
                }}
                placeholder="Scan barcode atau cari nama barang..."
                className={`${INPUT_BASE_CLASS} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="restock-barang" className={LABEL_CLASS}>
              Pilih Barang *
            </label>
            <select
              id="restock-barang"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                onReadyStateChange?.(Boolean(e.target.value));
              }}
              disabled={loadingOptions || filteredOptions.length === 0}
              className={INPUT_BASE_CLASS}
            >
              {loadingOptions ? (
                <option value="">Memuat daftar barang...</option>
              ) : filteredOptions.length === 0 ? (
                <option value="">Tidak ada barang yang cocok</option>
              ) : (
                filteredOptions.map((item) => (
                  <option key={item.id_barang} value={item.id_barang}>
                    {item.nama_barang} (Stok: {item.stok} {item.satuan})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      ) : null}

      {activeItem ? (
        <div className="bg-gray-50/80 border border-gray-200/80 rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-gray-900 truncate">
                {activeItem.nama_barang}
              </p>
              {activeItem.is_konsinyasi ? (
                <Badge tone="dark" className="px-2 py-0.5 text-[11px]">
                  Konsinyasi
                </Badge>
              ) : (
                <Badge tone="green" className="px-2 py-0.5 text-[11px]">
                  Toko
                </Badge>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5 truncate">
              {activeItem.barcode || "Tanpa barcode"} &bull;{" "}
              {activeItem.supplier?.nama_supplier || "-"}
            </p>
          </div>
          <p className="text-xs font-medium text-gray-600 tabular-nums shrink-0">
            Stok: {activeItem.stok} {activeItem.satuan} &middot; Min: {activeItem.stok_minimum}{" "}
            {activeItem.satuan}
          </p>
        </div>
      ) : null}

      <div>
        <label htmlFor="restock-qty" className={LABEL_CLASS}>
          Jumlah Masuk *
        </label>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 min-w-[140px]">
            <input
              ref={qtyInputRef}
              id="restock-qty"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              value={qtyMasuk}
              onKeyDown={handleIntegerKeyDown}
              onChange={(e) => {
                if (validationError) setValidationError("");
                if (serverError) onClearServerError?.();
                setQtyMasuk(sanitizeIntegerInput(e.target.value));
              }}
              placeholder="0"
              className={`${INPUT_BASE_CLASS} pr-16 tabular-nums`}
            />
            <span
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-500"
              aria-hidden="true"
            >
              {activeItem?.satuan || "Pcs"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {QUICK_QTY_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => handleQuickAdd(step)}
                className="h-11 sm:h-10 px-3 rounded-lg bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 active:bg-gray-100 transition-colors tabular-nums"
              >
                +{step}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeItem ? (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-gray-50 border border-gray-200/80">
          <span className="text-xs font-medium text-gray-700">Stok Setelah Restock</span>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-sm font-semibold text-gray-900 tabular-nums">
              {activeItem.stok} &rarr; {estimasiStokAkhir} {activeItem.satuan}
            </span>
            <Badge
              pill
              tone={stillLowAfterRestock ? "amber" : "green"}
              className="px-2 py-0.5 text-[11px]"
            >
              {stillLowAfterRestock ? "Menipis" : "Aman"}
            </Badge>
          </div>
        </div>
      ) : null}
    </form>
  );
}

export default function RestockModal({ isOpen, sessionKey, onClose, initialItem, onRestocked }) {
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hasSelectableItem, setHasSelectableItem] = useState(Boolean(initialItem));

  function handleClose() {
    if (submitting) return;
    setServerError("");
    onClose?.();
  }

  async function handleSubmitRestock(activeItem, qtyValue) {
    setSubmitting(true);
    setServerError("");

    try {
      const res = await fetch(`/api/barang/${activeItem.id_barang}/restock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qtyMasuk: qtyValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data?.message || "Gagal memperbarui stok masuk.");
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setServerError("");
      onRestocked?.(
        data?.barang,
        data?.message ||
          `Stok "${activeItem.nama_barang}" berhasil ditambah ${qtyValue} ${activeItem.satuan}.`
      );
    } catch {
      setServerError("Gagal menghubungi server saat memproses stok masuk.");
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Stok Masuk"
      maxWidth="max-w-lg"
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
            className="min-h-0 h-11 sm:h-10 px-4"
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="restock-form"
            disabled={submitting || (!initialItem && !hasSelectableItem)}
            className="min-h-0 h-11 sm:h-10 px-5"
          >
            {submitting ? "Menyimpan..." : "Simpan Stok"}
          </Button>
        </>
      }
    >
      {isOpen ? (
        <RestockFormFields
          key={sessionKey}
          initialItem={initialItem}
          submitting={submitting}
          serverError={serverError}
          onClearServerError={() => setServerError("")}
          onReadyStateChange={setHasSelectableItem}
          onSubmitRestock={handleSubmitRestock}
        />
      ) : null}
    </Modal>
  );
}

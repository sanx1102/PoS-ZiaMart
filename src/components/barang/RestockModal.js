"use client";

import { useEffect, useState } from "react";
import { AlertCircle, PackagePlus, Search } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { handleIntegerKeyDown, sanitizeIntegerInput } from "@/lib/utils";

const QUICK_QTY_STEPS = [5, 10, 20, 50];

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
    <form id="restock-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      ) : null}

      {!initialItem ? (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="restock-search"
              className="block text-xs font-bold text-[#374151] mb-1.5"
            >
              Cari Barang (Nama atau Barcode)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  const firstMatch = options.find(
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
                placeholder="Ketik nama barang atau scan barcode..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="restock-barang"
              className="block text-xs font-bold text-[#374151] mb-1.5"
            >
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
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm text-[#131523] focus:bg-white focus:border-[#4353C9]"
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
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FC] p-4 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#131523]">{activeItem.nama_barang}</p>
              <p className="text-xs text-[#5F637A] mt-0.5">
                {activeItem.barcode ? `Barcode: ${activeItem.barcode}` : "Tanpa barcode"} &bull;{" "}
                {activeItem.supplier?.nama_supplier || "-"}
              </p>
            </div>
            {activeItem.is_konsinyasi ? (
              <Badge tone="dark">Konsinyasi</Badge>
            ) : (
              <Badge tone="green">Toko</Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#E5E7EB]">
            <div>
              <p className="text-[11px] font-medium text-[#5F637A]">Stok Saat Ini</p>
              <p className="text-base font-bold text-[#131523] tabular-nums">
                {activeItem.stok} {activeItem.satuan}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#5F637A]">Batas Min. Stok</p>
              <p className="text-base font-bold text-[#5F637A] tabular-nums">
                {activeItem.stok_minimum} {activeItem.satuan}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div>
        <label htmlFor="restock-qty" className="block text-xs font-bold text-[#374151] mb-1.5">
          Jumlah Kuantitas Masuk ({activeItem?.satuan || "Unit"}) *
        </label>
        <input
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
          placeholder="Masukkan jumlah stok masuk"
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#FAFAFD] border border-[#E2E6F0] text-sm font-bold tabular-nums text-[#131523] placeholder:font-normal placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
        />

        <div className="flex flex-wrap gap-2 mt-2.5">
          {QUICK_QTY_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => handleQuickAdd(step)}
              className="min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-bold hover:bg-[#E0E7FF] transition-colors tabular-nums"
            >
              +{step}
            </button>
          ))}
        </div>
      </div>

      {activeItem ? (
        <div className="rounded-xl border border-[#C7D2FE] bg-[#F0F4FF] p-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#4353C9]">Estimasi Stok Akhir</p>
            <p className="text-lg font-bold text-[#131523] tabular-nums mt-0.5">
              {estimasiStokAkhir} {activeItem.satuan}
            </p>
          </div>
          <Badge pill tone={stillLowAfterRestock ? "amber" : "green"}>
            {stillLowAfterRestock ? "Masih Menipis" : "Stok Aman"}
          </Badge>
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
      title="Stok Masuk Cepat (Restock)"
      maxWidth="max-w-[500px]"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            type="submit"
            form="restock-form"
            disabled={submitting || (!initialItem && !hasSelectableItem)}
          >
            <PackagePlus className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "Memproses..." : "Tambah Stok Masuk"}</span>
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

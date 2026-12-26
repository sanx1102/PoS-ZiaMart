"use client";

import ThermalPrintPortal, {
  PaperSizeSelector,
  useReceiptPaperSize,
} from "@/components/pos/ThermalPrintPortal";
import {
  formatPlainRupiah,
  formatReceiptDateTime,
  normalizePaperSize,
  STORE_RECEIPT_INFO,
} from "@/lib/receipt";
import { formatRupiah } from "@/lib/utils";

function ReceiptPaperContent({ transaksi, paperSize, isPrintMode = false }) {
  const is58mm = normalizePaperSize(paperSize) === "58mm";
  const items = Array.isArray(transaksi?.detail_transaksis)
    ? transaksi.detail_transaksis
    : [];

  const kasirName = transaksi?.user?.nama_lengkap || "-";
  const kasirLine = transaksi?.id_shift
    ? `${kasirName} (Shift ${transaksi.id_shift})`
    : kasirName;

  const totalHarga = Number(transaksi?.total_harga ?? 0);
  const totalBayar = Number(transaksi?.total_bayar ?? 0);
  const kembalian = Number(transaksi?.kembalian ?? 0);
  const metode = transaksi?.metode_pembayaran || "Tunai";

  const widthClass = isPrintMode
    ? "w-full max-w-full box-border"
    : is58mm
      ? "w-[58mm] max-w-full box-border px-3 py-3.5"
      : "w-[80mm] max-w-full box-border px-4 py-4";

  const baseTextClass = isPrintMode
    ? is58mm
      ? "text-[10px] leading-[1.35] text-black"
      : "text-[11px] leading-[1.4] text-black"
    : is58mm
      ? "text-[11px] leading-[1.4] text-[#131523]"
      : "text-xs leading-[1.45] text-[#131523]";

  const mutedTextClass = isPrintMode ? "text-black" : "text-[#5F637A]";
  const dividerClass = "border-t border-dashed border-gray-400 my-2";
  const doubleDividerClass = isPrintMode
    ? "border-t-2 border-double border-black my-2"
    : "border-t-2 border-double border-gray-500 my-2.5";

  return (
    <div
      className={`${widthClass} ${baseTextClass} mx-auto tabular-nums ${
        isPrintMode
          ? "bg-white font-sans"
          : "bg-[#FAFAFD] border border-[#E5E7EB] rounded-xl shadow-xs transition-[width] duration-150"
      }`}
    >
      {/* Header Toko */}
      <div className="text-center space-y-0.5">
        <p
          className={`font-bold tracking-wide break-words ${
            is58mm ? "text-sm" : "text-base"
          } ${isPrintMode ? "text-black" : "text-[#131523]"}`}
        >
          {STORE_RECEIPT_INFO.name}
        </p>
        <p className={`break-words ${is58mm ? "text-[10px]" : "text-[11px]"} ${mutedTextClass}`}>
          {STORE_RECEIPT_INFO.address}
        </p>
        <p className={`break-words ${is58mm ? "text-[10px]" : "text-[11px]"} ${mutedTextClass}`}>
          Telp: {STORE_RECEIPT_INFO.phone}
        </p>
      </div>

      <div className={dividerClass} />

      {/* Metadata Faktur */}
      <dl className={`space-y-0.5 ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>No. Faktur</dt>
          <dd className="shrink-0 font-mono font-semibold tabular-nums text-right max-w-[65%] break-all">
            {transaksi?.no_faktur || "-"}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>Tanggal</dt>
          <dd className="shrink-0 tabular-nums text-right">
            {formatReceiptDateTime(transaksi?.tanggal_transaksi)}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words shrink-0 ${mutedTextClass}`}>Kasir</dt>
          <dd className="min-w-0 break-words text-right tabular-nums">{kasirLine}</dd>
        </div>
      </dl>

      <div className={dividerClass} />

      {/* Daftar Item Belanja */}
      <ul className="space-y-1.5">
        {items.map((item, index) => {
          const itemName = item.nama_barang || item.barang?.nama_barang || "Produk";
          const satuan = item.satuan || item.barang?.satuan || "";
          const qtyLabel = satuan
            ? `${item.jumlah} ${satuan} x ${formatPlainRupiah(item.harga_satuan)}`
            : `${item.jumlah} x ${formatPlainRupiah(item.harga_satuan)}`;

          return (
            <li key={item.id_detail || `${item.id_barang}-${index}`} className="space-y-0.5">
              <p className="font-semibold break-words leading-snug">{itemName}</p>
              <div className="flex justify-between items-start gap-2">
                <span
                  className={`min-w-0 break-words ${
                    is58mm ? "text-[10px]" : "text-[11px]"
                  } ${mutedTextClass}`}
                >
                  {qtyLabel}
                </span>
                <span className="shrink-0 tabular-nums text-right font-semibold whitespace-nowrap">
                  {formatPlainRupiah(item.subtotal)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <div className={doubleDividerClass} />

      {/* Ringkasan Pembayaran */}
      <div className="space-y-1">
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Subtotal</span>
          <span className="shrink-0 tabular-nums text-right font-semibold whitespace-nowrap">
            {formatRupiah(totalHarga)}
          </span>
        </div>

        <div
          className={`flex justify-between items-start gap-2 font-bold ${
            is58mm ? "text-xs" : "text-sm"
          }`}
        >
          <span className="min-w-0 break-words">TOTAL AKHIR</span>
          <span
            className={`shrink-0 tabular-nums text-right whitespace-nowrap ${
              isPrintMode ? "text-black" : "text-[#4353C9]"
            }`}
          >
            {formatRupiah(totalHarga)}
          </span>
        </div>

        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Bayar {metode}</span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(totalBayar)}
          </span>
        </div>

        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Kembalian</span>
          <span
            className={`shrink-0 tabular-nums text-right font-bold whitespace-nowrap ${
              isPrintMode ? "text-black" : "text-[#166534]"
            }`}
          >
            {formatRupiah(kembalian)}
          </span>
        </div>
      </div>

      <div className={dividerClass} />

      {/* Catatan Kaki */}
      <div className="text-center space-y-0.5">
        <p className={`font-medium break-words ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
          Terima Kasih Atas Kunjungan Anda!
        </p>
        <p className={`break-words ${is58mm ? "text-[9px]" : "text-[10px]"} ${mutedTextClass}`}>
          Barang yang dibeli tidak dapat ditukar
        </p>
      </div>
    </div>
  );
}

export default function ReceiptPreview({
  transaksi,
  paperSize: controlledPaperSize,
  onPaperSizeChange,
  showPaperSelector = true,
  enablePrintPortal = true,
}) {
  const [savedPaperSize, setSavedPaperSize] = useReceiptPaperSize();
  const activePaperSize = normalizePaperSize(controlledPaperSize || savedPaperSize);

  function handleChangePaper(nextSize) {
    setSavedPaperSize(nextSize);
    onPaperSizeChange?.(nextSize);
  }

  if (!transaksi) return null;

  return (
    <div className="space-y-3">
      {showPaperSelector ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#5F637A]">
            Preview Struk Thermal ({activePaperSize})
          </span>
          <PaperSizeSelector value={activePaperSize} onChange={handleChangePaper} />
        </div>
      ) : null}

      <div className="rounded-xl bg-[#F3F4F8] border border-gray-200/80 p-3 sm:p-4 overflow-x-auto">
        <ReceiptPaperContent
          transaksi={transaksi}
          paperSize={activePaperSize}
          isPrintMode={false}
        />
      </div>

      {enablePrintPortal ? (
        <ThermalPrintPortal paperSize={activePaperSize}>
          <ReceiptPaperContent
            transaksi={transaksi}
            paperSize={activePaperSize}
            isPrintMode
          />
        </ThermalPrintPortal>
      ) : null}
    </div>
  );
}

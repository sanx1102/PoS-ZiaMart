"use client";

import ThermalPrintPortal, {
  PaperSizeSelector,
  useReceiptPaperSize,
} from "@/components/pos/ThermalPrintPortal";
import {
  formatReceiptDateTime,
  normalizePaperSize,
  STORE_RECEIPT_INFO,
} from "@/lib/receipt";
import { formatRupiah } from "@/lib/utils";

function formatSelisihSigned(selisih) {
  if (selisih === null || selisih === undefined) return "-";
  if (selisih > 0) return `+${formatRupiah(selisih)}`;
  if (selisih < 0) return `-${formatRupiah(Math.abs(selisih))}`;
  return "Rp 0";
}

function getSelisihLabel(selisih) {
  if (selisih === 0) return "Saldo Klop";
  if (selisih < 0) return "Selisih Kurang";
  return "Selisih Lebih";
}

function ShiftRekapPaperContent({ rekap, paperSize, isPrintMode = false }) {
  const is58mm = normalizePaperSize(paperSize) === "58mm";
  const widthClass = isPrintMode
    ? "w-full"
    : is58mm
      ? "w-[220px] max-w-full px-3 py-3.5"
      : "w-[304px] max-w-full px-4 py-4";

  const baseTextClass = isPrintMode
    ? is58mm
      ? "text-[10px] leading-[1.35] text-black"
      : "text-[11px] leading-[1.4] text-black"
    : is58mm
      ? "text-[11px] leading-[1.4] text-[#131523]"
      : "text-xs leading-[1.45] text-[#131523]";

  const mutedTextClass = isPrintMode ? "text-black" : "text-[#5F637A]";
  const dividerClass = isPrintMode
    ? "border-t border-dashed border-black my-2"
    : "border-t border-dashed border-[#D1D5DB] my-2.5";
  const doubleDividerClass = isPrintMode
    ? "border-t-2 border-double border-black my-2"
    : "border-t-2 border-double border-[#9CA3AF] my-2.5";

  const selisihVal = rekap?.selisih ?? 0;
  const selisihLabel = getSelisihLabel(selisihVal);

  return (
    <div
      className={`${widthClass} ${baseTextClass} mx-auto tabular-nums ${
        isPrintMode
          ? "bg-white font-sans"
          : "bg-[#FAFAFD] border border-[#E5E7EB] rounded-xl shadow-xs transition-[width] duration-150"
      }`}
    >
      <div className="text-center space-y-0.5">
        <p className={`font-bold tracking-wide ${is58mm ? "text-sm" : "text-base"}`}>
          {STORE_RECEIPT_INFO.name}
        </p>
        <p className={`${is58mm ? "text-[10px]" : "text-[11px]"} ${mutedTextClass}`}>
          {STORE_RECEIPT_INFO.address}
        </p>
        <p className={`font-bold pt-0.5 ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
          REKAP PENUTUPAN SHIFT
        </p>
      </div>

      <div className={dividerClass} />

      <dl className={`space-y-0.5 ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
        <div className="flex items-start justify-between gap-2">
          <dt className={`shrink-0 ${mutedTextClass}`}>Shift</dt>
          <dd className="font-semibold text-right">#{rekap?.id_shift || "-"}</dd>
        </div>
        <div className="flex items-start justify-between gap-2">
          <dt className={`shrink-0 ${mutedTextClass}`}>Kasir</dt>
          <dd className="text-right break-words min-w-0">{rekap?.nama_kasir || "-"}</dd>
        </div>
        <div className="flex items-start justify-between gap-2">
          <dt className={`shrink-0 ${mutedTextClass}`}>Buka</dt>
          <dd className="text-right">{formatReceiptDateTime(rekap?.waktu_buka)}</dd>
        </div>
        <div className="flex items-start justify-between gap-2">
          <dt className={`shrink-0 ${mutedTextClass}`}>Tutup</dt>
          <dd className="text-right">{formatReceiptDateTime(rekap?.waktu_tutup)}</dd>
        </div>
        <div className="flex items-start justify-between gap-2">
          <dt className={`shrink-0 ${mutedTextClass}`}>Transaksi</dt>
          <dd className="text-right">{rekap?.jumlah_transaksi ?? 0} transaksi</dd>
        </div>
      </dl>

      <div className={dividerClass} />

      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>Modal Awal</span>
          <span className="whitespace-nowrap shrink-0">{formatRupiah(rekap?.saldo_awal)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>
            Tunai ({rekap?.jumlah_transaksi_tunai ?? 0})
          </span>
          <span className="whitespace-nowrap shrink-0">
            {formatRupiah(rekap?.total_penjualan_tunai)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>QRIS</span>
          <span className="whitespace-nowrap shrink-0">{formatRupiah(rekap?.total_qris)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>Transfer</span>
          <span className="whitespace-nowrap shrink-0">
            {formatRupiah(rekap?.total_transfer)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>Total Non-Tunai</span>
          <span className="whitespace-nowrap shrink-0">
            {formatRupiah(rekap?.total_non_tunai)}
          </span>
        </div>
      </div>

      <div className={doubleDividerClass} />

      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>Kas Seharusnya</span>
          <span className="font-semibold whitespace-nowrap shrink-0">
            {formatRupiah(rekap?.ekspektasi_kas)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className={mutedTextClass}>Uang Fisik Laci</span>
          <span className="font-bold whitespace-nowrap shrink-0">
            {rekap?.saldo_fisik !== null && rekap?.saldo_fisik !== undefined
              ? formatRupiah(rekap.saldo_fisik)
              : "-"}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 font-bold">
          <span>Selisih ({selisihLabel})</span>
          <span
            className={`whitespace-nowrap shrink-0 ${
              isPrintMode
                ? "text-black"
                : selisihVal === 0
                  ? "text-[#166534]"
                  : selisihVal < 0
                    ? "text-[#B91C1C]"
                    : "text-[#9A4205]"
            }`}
          >
            {formatSelisihSigned(rekap?.selisih)}
          </span>
        </div>
      </div>

      {rekap?.catatan ? (
        <>
          <div className={dividerClass} />
          <p className={`${is58mm ? "text-[10px]" : "text-[11px]"} break-words`}>
            <span className="font-semibold">Catatan: </span>
            {rekap.catatan}
          </p>
        </>
      ) : null}

      <div className={dividerClass} />

      <p className={`text-center ${is58mm ? "text-[9px]" : "text-[10px]"} ${mutedTextClass}`}>
        Dicetak dari PoS Kedai Zia Mart
      </p>
    </div>
  );
}

export default function ShiftRekapPreview({
  rekap,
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

  if (!rekap) return null;

  return (
    <div className="space-y-3">
      {showPaperSelector ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#5F637A]">
            Preview Rekap Thermal ({activePaperSize})
          </span>
          <PaperSizeSelector value={activePaperSize} onChange={handleChangePaper} />
        </div>
      ) : null}

      <div className="rounded-xl bg-[#F3F4F8] border border-gray-200/80 p-3 sm:p-4 overflow-x-auto">
        <ShiftRekapPaperContent
          rekap={rekap}
          paperSize={activePaperSize}
          isPrintMode={false}
        />
      </div>

      {enablePrintPortal ? (
        <ThermalPrintPortal paperSize={activePaperSize}>
          <ShiftRekapPaperContent
            rekap={rekap}
            paperSize={activePaperSize}
            isPrintMode
          />
        </ThermalPrintPortal>
      ) : null}
    </div>
  );
}

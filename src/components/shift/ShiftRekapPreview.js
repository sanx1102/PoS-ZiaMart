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
        <p className={`font-bold tracking-wide break-words ${is58mm ? "text-sm" : "text-base"}`}>
          {STORE_RECEIPT_INFO.name}
        </p>
        <p className={`break-words ${is58mm ? "text-[10px]" : "text-[11px]"} ${mutedTextClass}`}>
          {STORE_RECEIPT_INFO.address}
        </p>
        <p className={`font-bold pt-0.5 break-words ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
          REKAP PENUTUPAN SHIFT
        </p>
      </div>

      <div className={dividerClass} />

      <dl className={`space-y-0.5 ${is58mm ? "text-[10px]" : "text-[11px]"}`}>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>Shift</dt>
          <dd className="shrink-0 font-semibold tabular-nums text-right">
            #{rekap?.id_shift || "-"}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words shrink-0 ${mutedTextClass}`}>Kasir</dt>
          <dd className="min-w-0 break-words text-right tabular-nums">
            {rekap?.nama_kasir || "-"}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>Buka</dt>
          <dd className="shrink-0 tabular-nums text-right">
            {formatReceiptDateTime(rekap?.waktu_buka)}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>Tutup</dt>
          <dd className="shrink-0 tabular-nums text-right">
            {formatReceiptDateTime(rekap?.waktu_tutup)}
          </dd>
        </div>
        <div className="flex justify-between items-start gap-2">
          <dt className={`min-w-0 break-words ${mutedTextClass}`}>Transaksi</dt>
          <dd className="shrink-0 tabular-nums text-right">
            {rekap?.jumlah_transaksi ?? 0} transaksi
          </dd>
        </div>
      </dl>

      <div className={dividerClass} />

      <div className="space-y-1">
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Modal Awal</span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(rekap?.saldo_awal)}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>
            Tunai ({rekap?.jumlah_transaksi_tunai ?? 0})
          </span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(rekap?.total_penjualan_tunai)}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>QRIS</span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(rekap?.total_qris)}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Transfer</span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(rekap?.total_transfer)}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Total Non-Tunai</span>
          <span className="shrink-0 tabular-nums text-right whitespace-nowrap">
            {formatRupiah(rekap?.total_non_tunai)}
          </span>
        </div>
      </div>

      <div className={doubleDividerClass} />

      <div className="space-y-1">
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Kas Seharusnya</span>
          <span className="shrink-0 tabular-nums text-right font-semibold whitespace-nowrap">
            {formatRupiah(rekap?.ekspektasi_kas)}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2">
          <span className={`min-w-0 break-words ${mutedTextClass}`}>Uang Fisik Laci</span>
          <span className="shrink-0 tabular-nums text-right font-bold whitespace-nowrap">
            {rekap?.saldo_fisik !== null && rekap?.saldo_fisik !== undefined
              ? formatRupiah(rekap.saldo_fisik)
              : "-"}
          </span>
        </div>
        <div className="flex justify-between items-start gap-2 font-bold">
          <span className="min-w-0 break-words">Selisih ({selisihLabel})</span>
          <span
            className={`shrink-0 tabular-nums text-right whitespace-nowrap ${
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

      <p className={`text-center break-words ${is58mm ? "text-[9px]" : "text-[10px]"} ${mutedTextClass}`}>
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

"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_PAPER_SIZE,
  normalizePaperSize,
  PAPER_SIZE_OPTIONS,
  readSavedPaperSize,
  savePaperSize,
} from "@/lib/receipt";

const PAPER_SIZE_EVENT = "ziamart:paper-size-change";

function subscribeClientMount() {
  return () => {};
}

function subscribePaperSize(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(PAPER_SIZE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PAPER_SIZE_EVENT, callback);
  };
}

export function useReceiptPaperSize() {
  const paperSize = useSyncExternalStore(
    subscribePaperSize,
    readSavedPaperSize,
    () => DEFAULT_PAPER_SIZE
  );

  const setPaperSize = useCallback((nextSize) => {
    const normalized = normalizePaperSize(nextSize);
    savePaperSize(normalized);
    window.dispatchEvent(new Event(PAPER_SIZE_EVENT));
  }, []);

  return [paperSize, setPaperSize];
}

export function PaperSizeSelector({ value, onChange, className = "" }) {
  return (
    <div
      role="group"
      aria-label="Ukuran kertas printer thermal"
      className={`inline-flex items-center gap-1 rounded-lg bg-[#F0F1F7] p-1 border border-gray-200/80 ${className}`}
    >
      {PAPER_SIZE_OPTIONS.map((size) => {
        const active = value === size;
        return (
          <button
            key={size}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(size)}
            className={
              active
                ? "min-h-[36px] px-3 rounded-md bg-[#4353C9] text-white text-xs font-semibold tabular-nums shadow-xs transition-colors"
                : "min-h-[36px] px-3 rounded-md text-[#374151] hover:bg-white/80 text-xs font-medium tabular-nums transition-colors"
            }
          >
            {size}
          </button>
        );
      })}
    </div>
  );
}

export default function ThermalPrintPortal({ paperSize = DEFAULT_PAPER_SIZE, children }) {
  const isClient = useSyncExternalStore(
    subscribeClientMount,
    () => true,
    () => false
  );

  if (!isClient || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="thermal-print-sheet hidden print:block"
      data-paper={normalizePaperSize(paperSize)}
    >
      {children}
    </div>,
    document.body
  );
}

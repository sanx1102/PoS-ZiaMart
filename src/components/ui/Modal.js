"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const INITIAL_INPUT_SELECTOR =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth = "max-w-[500px]",
  headerClassName = "",
  bodyClassName = "",
  footerClassName = "",
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  // Simpan referensi onClose terbaru tanpa memicu ulang effect fokus saat parent re-render.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const container = dialogRef.current;
    if (!container) return undefined;

    previousFocusRef.current = document.activeElement;

    if (!container.contains(document.activeElement)) {
      const firstInput = container.querySelector(INITIAL_INPUT_SELECTOR);
      if (firstInput) {
        firstInput.focus();
      } else {
        container.focus();
      }
    }

    const getFocusable = () => container.querySelectorAll(FOCUSABLE_SELECTOR);

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          document.activeElement === container ||
          !container.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !container.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131523]/60 p-4 print:hidden"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current?.();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${maxWidth} bg-white rounded-2xl border border-[#E5E7EB] shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden focus:outline-none`}
      >
        <div
          className={cn(
            "flex items-center justify-between px-6 py-4 bg-[#FAFAFD] border-b border-[#EAEAEA]",
            headerClassName
          )}
        >
          <h2 id={titleId} className="text-base font-bold text-[#131523]">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => onCloseRef.current?.()}
            aria-label="Tutup dialog"
            className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#F0F1F7] text-[#374151] hover:bg-[#E5E7EB] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className={cn("p-6 overflow-y-auto flex-1", bodyClassName)}>{children}</div>

        {footer ? (
          <div
            className={cn(
              "px-6 py-4 bg-[#FAFAFD] border-t border-[#EAEAEA] flex flex-wrap items-center justify-end gap-3",
              footerClassName
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export default function FloatingToast({
  message,
  tone = "success",
  duration = 3500,
  onDismiss,
}) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onDismiss]);

  if (!message) return null;

  const isError = tone === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`fixed top-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] sm:w-auto bg-white rounded-xl shadow-lg px-4 py-3 flex items-center justify-between gap-3 border ${
        isError ? "border-red-200" : "border-gray-200"
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0 text-sm font-medium text-gray-900">
        {isError ? (
          <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
        )}
        <span className="break-words">{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup pemberitahuan"
        className="inline-flex items-center justify-center w-11 h-11 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 shrink-0 transition-colors"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

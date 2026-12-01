"use client";

import { CheckCircle2, X } from "lucide-react";

export default function FeedbackBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#E8F5E9] border border-[#BBF7D0] text-[#166534] text-sm font-medium"
    >
      <span className="flex items-center gap-2 min-w-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="break-words">{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup pemberitahuan"
        className="inline-flex items-center justify-center w-11 h-11 rounded-md hover:bg-[#DCFCE7] shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

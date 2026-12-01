"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import Button from "./Button";

export function LoadingState({ message = "Memuat data..." }) {
  return (
    <div className="p-8 text-center space-y-2" role="status" aria-live="polite">
      <RefreshCw className="w-6 h-6 text-[#4353C9] animate-spin mx-auto" aria-hidden="true" />
      <p className="text-sm font-medium text-[#5F637A]">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="p-8 text-center space-y-3" role="alert">
      <AlertCircle className="w-7 h-7 text-[#B91C1C] mx-auto" aria-hidden="true" />
      <p className="text-sm font-semibold text-[#131523]">{message}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Coba Lagi
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, actionVariant = "primary", onAction }) {
  return (
    <div className="p-10 text-center space-y-3">
      <p className="text-sm font-semibold text-[#131523]">{title}</p>
      {description ? <p className="text-xs text-[#5F637A] max-w-md mx-auto">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant={actionVariant} onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
